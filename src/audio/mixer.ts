// 버스와 발음(06의 15.1·15.3절). 소리마다: 발음 → 갈래의 음량 → (낮춤) → 전체 음량 → 리미터 → 넘침 막이 → 출력.
// 발음마다 `wet`만큼 갈라져 공간의 울림을 지나고, 음악은 제 방의 울림과 낮춤을 지나 갈래에 든다.
import { CUE_BUSES, type CueBus, type CueId, SOUND_CUES } from '../data/soundCues.ts'
import { makeRoom } from './voices.ts'

/** 끊을 때 이만큼에 걸쳐 줄인다(초) */
const CUT = 0.03
/** 이보다 큰 합만 누른다. 가장 큰 큐 하나는 거의 그대로 지난다 */
const LIMITER = { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.12 } as const
/** 여기까지는 그대로 두고, 넘으면 1에 닿지 않게 굽힌다 */
const SAFE_LEVEL = 0.9
/** 자리가 바뀌면 공간의 울림이 이만큼에 걸쳐 옮겨 간다(초) */
const ROOM_FADE = 1.5
/** 울리는 동안 음악만 물러나는 양(dB). 신호가 가락에 묻히지 않게 한다 */
const MUSIC_DIPS: Partial<Record<CueId, number>> = {
  'cue.telegraph': -9,
  'cue.boilStart': -8,
  'cue.boilTighten': -4,
  'cue.offscreenAim': -8,
  'cue.perfectDodge': -6,
  'cue.playerHurt': -6,
  'cue.shieldBlock': -4,
}
/**
 * 묵직한 때림 동안 음악의 낮은 힘만 비우는 양(dB)과 ms. 음악의 큰북과 베이스가 같은 데서 울리면
 * 둘 다 뭉개지고 합이 넘친다. 가락과 화음은 그대로 남는다
 */
const LOW_DIPS: Partial<Record<CueId, { db: number; holdMs: number }>> = {
  'cue.lightHit': { db: -5, holdMs: 100 },
  'cue.shieldBlock': { db: -5, holdMs: 110 },
  'cue.playerHurt': { db: -7, holdMs: 200 },
  'cue.airBurst': { db: -7, holdMs: 280 },
  'cue.ringPulse': { db: -7, holdMs: 280 },
  'cue.plateBreak': { db: -7, holdMs: 280 },
  'cue.anvilParry': { db: -8, holdMs: 260 },
  'cue.heavyLanding': { db: -9, holdMs: 340 },
  'cue.execute': { db: -9, holdMs: 400 },
  'cue.heavyHit': { db: -10, holdMs: 340 },
  'cue.quench': { db: -12, holdMs: 600 },
}
/** 이 아래를 비운다(Hz) */
const LOW_SHELF = 150
/** 음악이 물러나고 돌아오는 초 */
const DIP = { down: 0.08, up: 0.4 }
/** 슬로모 동안 음악의 높은 결을 덮는 거르개(Hz) */
const TONE = { open: 20_000, slow: 1200 }

interface Voice {
  cue: CueId
  key: string | null
  world: boolean
  rate: number
  source: AudioBufferSourceNode
  gain: GainNode
  pan: StereoPannerNode
  /** 공간의 울림으로 가는 길. 울리지 않는 큐는 없다 */
  send: GainNode | null
}

interface PlayOptions {
  gain: number
  rate: number
  pan: number
  delay: number
  key: string | null
  world: boolean
  /** 이만큼만 들려준다. 이어 도는 소리를 맛보일 때 쓴다(초) */
  seconds?: number | undefined
}

/** 이어 도는 소리 하나. `key`가 같으면 같은 소리다 */
export interface MixerLoop {
  key: string
  cue: CueId
  buffer: AudioBuffer
  gain: number
  rate: number
  pan: number
  /** 켜지고 꺼지고 고쳐지는 데 걸리는 초 */
  fade: number
}

/** 음악이 들어오는 문. 연주기마다 하나씩 연다 */
export interface MusicPort {
  readonly dry: AudioNode
  /** 음악의 방으로 가는 길 */
  readonly wet: AudioNode
  /** `seconds`에 걸쳐 여닫는다 */
  setOpen(open: boolean, seconds?: number): void
  /** 다 쓴 문을 뗀다 */
  close(): void
}

export interface Mixer {
  /** 0~1. 귀에 고르게 들리도록 제곱해 쓴다 */
  setVolume(volume: number): void
  /** 갈래마다의 음량 0~1 */
  setBuses(levels: Readonly<Record<CueBus, number>>): void
  play(cue: CueId, buffer: AudioBuffer, options: PlayOptions): void
  /** 이름이 같은 소리를 끊는다 */
  stop(key: string): void
  stopAll(): void
  /** 적의 시간이 흐르는 빠르기. 슬로모면 3분의 1이다 */
  setWorldRate(rate: number): void
  /** 멈춘 화면에서 싸움의 소리를 붙잡는다. 적의 소리는 그 자리에 얼었다가 풀면 이어지고, 몸의 고리는 끊긴다 */
  hold(on: boolean): void
  /** 지금 돌아야 할 고리 전부. 없던 것은 켜고, 있던 것은 고치고, 빠진 것은 끈다 */
  setLoops(loops: readonly MixerLoop[]): void
  /** 선 자리의 울림. 프레임마다 불러도 되고, 바뀌면 천천히 옮겨 간다. 아직 없으면 앞의 것을 잇는다 */
  setRoom(response: AudioBuffer | undefined): void
  /** 음악의 방. 한 번만 정한다 */
  setMusicRoom(response: AudioBuffer): void
  openMusic(): MusicPort
  /** 울리는 소리의 수. 이어 도는 것은 세지 않는다 */
  readonly voiceCount: number
}

/** 소리를 재는 데서도 쓰도록 `OfflineAudioContext`도 받는다 */
export function createMixer(context: BaseAudioContext): Mixer {
  const volume = context.createGain()
  const limiter = context.createDynamicsCompressor()
  for (const key of ['threshold', 'knee', 'ratio', 'attack', 'release'] as const) {
    limiter[key].value = LIMITER[key]
  }
  // 압축기는 규격대로 소리를 스스로 키운다. 그만큼 되돌려 문턱 아래의 소리는 그대로 둔다
  const makeup = context.createGain()
  const fullDb = LIMITER.threshold - LIMITER.threshold / LIMITER.ratio
  makeup.gain.value = 10 ** ((0.6 * fullDb) / 20)
  const guard = context.createWaveShaper()
  guard.curve = guardCurve()
  /** 급하지 않은 소리가 지나는 곳. 큰 소리 뒤에 잠깐 낮아진다 */
  const ducked = context.createGain()
  ducked.connect(volume)
  /** 공간의 울림으로 가는 소리가 모두 모인다 */
  const roomIn = context.createGain()
  /** 갈래마다 낮춤을 지나는 길, 지나지 않는 길, 울림으로 가는 길. 화면의 소리는 싸움의 큰 소리에 묻히지 않는다 */
  const buses = Object.fromEntries(
    CUE_BUSES.map((bus) => {
      const [soft, loud, wet] = [context.createGain(), context.createGain(), context.createGain()]
      soft.connect(bus === 'ui' ? volume : ducked)
      loud.connect(volume)
      wet.connect(roomIn)
      return [bus, { soft, loud, wet }]
    }),
  ) as Record<CueBus, Record<'soft' | 'loud' | 'wet', GainNode>>
  const convolve = (response: AudioBuffer | null) => {
    const node = context.createConvolver()
    // 울림의 세기는 만들 때 맞췄다. `buffer`보다 먼저 꺼야 한다
    node.normalize = false
    node.buffer = response
    return node
  }
  /** 음악: 문 → 슬로모의 거르개 → 낮은 힘의 비움 → 음악만의 낮춤 → 갈래 */
  const musicIn = context.createGain()
  const tone = context.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = TONE.open
  // 저역 거르개의 Q는 dB다. 꺾이는 곳이 솟지 않는 값이다
  tone.Q.value = -3
  const low = context.createBiquadFilter()
  low.type = 'lowshelf'
  low.frequency.value = LOW_SHELF
  const musicDip = context.createGain()
  const musicRoom = convolve(null)
  musicRoom.connect(musicIn).connect(tone).connect(low).connect(musicDip).connect(buses.music.soft)
  volume.connect(limiter).connect(makeup).connect(guard).connect(context.destination)

  let voices: Voice[] = []
  const loops = new Map<string, Voice & { level: MixerLoop }>()
  let worldRate = 1
  let held = false
  /** 지금 걸려 있는 낮춤 */
  let duck = { until: 0, level: 1 }
  let lowDip = { until: 0, db: 0 }
  /** 지금 음악이 물러난 양(dB) */
  let dip = 0
  interface Room {
    response: AudioBuffer
    node: ConvolverNode
    out: GainNode
  }
  let room: Room | null = null
  let leaving: { room: Room; until: number } | null = null

  /** 울리는 것 가운데 가장 깊은 낮춤을 따른다. 끊긴 예고는 음악을 바로 놓아준다 */
  const dipMusic = () => {
    let least = 0
    for (const { cue, world } of [...voices, ...loops.values()]) {
      if (!(held && world)) least = Math.min(least, MUSIC_DIPS[cue] ?? 0)
    }
    if (least === dip) return
    const seconds = least < dip ? DIP.down : DIP.up
    dip = least
    const now = context.currentTime
    musicDip.gain.cancelScheduledValues(now)
    musicDip.gain.setTargetAtTime(10 ** (least / 20), now, seconds / 3)
  }
  const unplug = ({ source, gain, pan, send }: Voice) => {
    for (const node of [source, gain, pan, send]) node?.disconnect()
  }
  const cut = (voice: Voice, seconds = CUT) => {
    const now = context.currentTime
    voice.gain.gain.cancelScheduledValues(now)
    voice.gain.gain.setTargetAtTime(0, now, seconds / 6)
    voice.source.stop(now + seconds)
  }
  const speedOf = ({ rate, world }: Pick<Voice, 'rate' | 'world'>) =>
    world ? (held ? 0 : rate * worldRate) : rate
  const setSpeeds = () => {
    for (const voice of voices) {
      if (!voice.world) continue
      voice.source.playbackRate.setTargetAtTime(speedOf(voice), context.currentTime, 0.01)
    }
  }
  const drop = (gone: readonly Voice[]) => {
    for (const voice of gone) cut(voice)
    if (gone.length === 0) return
    voices = voices.filter((voice) => !gone.includes(voice))
    dipMusic()
  }
  const start = (cue: CueId, buffer: AudioBuffer, options: Omit<PlayOptions, 'delay'>) => {
    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = SOUND_CUES[cue].loop
    source.playbackRate.value = speedOf(options)
    const gain = context.createGain()
    const pan = context.createStereoPanner()
    pan.pan.value = options.pan
    const { priority, duck: ducks, bus, wet } = SOUND_CUES[cue]
    const isLoud = priority === 'danger' || ducks !== null
    source
      .connect(gain)
      .connect(pan)
      .connect(buses[bus][isLoud ? 'loud' : 'soft'])
    let send: GainNode | null = null
    if (wet > 0) {
      send = context.createGain()
      send.gain.value = wet
      pan.connect(send).connect(buses[bus].wet)
    }
    const { key, world, rate } = options
    return { cue, key, world, rate, source, gain, pan, send }
  }
  const startDuck = ({ db, holdMs }: { db: number; holdMs: number }, at: number) => {
    const level = 10 ** (db / 20)
    // 더 깊은 낮춤이 걸려 있으면 그대로 둔다
    if (at < duck.until && duck.level < level) return
    duck = { until: at + holdMs / 1000, level }
    ducked.gain.cancelScheduledValues(at)
    ducked.gain.setTargetAtTime(level, at, 0.008)
    ducked.gain.setTargetAtTime(1, duck.until, 0.12)
  }
  const clearLow = ({ db, holdMs }: { db: number; holdMs: number }, at: number) => {
    if (at < lowDip.until && lowDip.db < db) return
    lowDip = { until: at + holdMs / 1000, db }
    low.gain.cancelScheduledValues(at)
    low.gain.setTargetAtTime(db, at, 0.006)
    low.gain.setTargetAtTime(0, lowDip.until, 0.08)
  }
  /** 슬로모에서 음악은 느려지지 않고 물속처럼 어두워진다. 멈춘 화면에서는 걷는다 */
  const setTone = () => {
    const [hz, ease] = worldRate < 1 && !held ? [TONE.slow, 0.05] : [TONE.open, 0.2]
    tone.frequency.setTargetAtTime(hz, context.currentTime, ease)
  }

  return {
    setVolume(value) {
      volume.gain.setTargetAtTime(value * value, context.currentTime, 0.01)
    },
    setBuses(levels) {
      for (const bus of CUE_BUSES) {
        for (const { gain } of Object.values(buses[bus])) {
          gain.setTargetAtTime(levels[bus] ** 2, context.currentTime, 0.02)
        }
      }
    },
    play(cue, buffer, options) {
      const room = makeRoom(voices, cue)
      if (!room) return
      drop(room)
      const at = context.currentTime + options.delay
      const voice = start(cue, buffer, options)
      voice.gain.gain.value = options.gain * centred(buffer)
      voice.source.onended = () => {
        voices = voices.filter((each) => each !== voice)
        unplug(voice)
        dipMusic()
      }
      voice.source.start(at)
      const { seconds } = options
      if (seconds !== undefined) {
        // 고리는 처음과 끝이 0이 아니다
        const { gain } = voice.gain
        const top = gain.value
        gain.setValueAtTime(0, at)
        gain.linearRampToValueAtTime(top, at + 0.15)
        gain.setValueAtTime(top, at + seconds - 0.4)
        gain.linearRampToValueAtTime(0, at + seconds)
        voice.source.stop(at + seconds)
      }
      voices.push(voice)
      dipMusic()
      const { duck: ducks } = SOUND_CUES[cue]
      if (ducks) startDuck(ducks, at)
      const lows = LOW_DIPS[cue]
      if (lows) clearLow(lows, at)
    },
    stop(key) {
      drop(voices.filter((voice) => voice.key === key))
    },
    stopAll() {
      drop(voices)
      for (const voice of loops.values()) cut(voice)
      loops.clear()
      dipMusic()
    },
    setWorldRate(rate) {
      if (rate === worldRate) return
      worldRate = rate
      setSpeeds()
      setTone()
    },
    hold(on) {
      if (on === held) return
      held = on
      setSpeeds()
      setTone()
      for (const [key, voice] of on ? loops : []) {
        if (SOUND_CUES[voice.cue].bus !== 'sfx') continue
        cut(voice, 0.15)
        loops.delete(key)
      }
      dipMusic()
    },
    setLoops(wanted) {
      const now = context.currentTime
      for (const [key, voice] of loops) {
        if (wanted.some((each) => each.key === key)) continue
        cut(voice, voice.level.fade)
        loops.delete(key)
      }
      for (const level of wanted) {
        const { key, cue, buffer, gain, rate, pan, fade } = level
        const playing = loops.get(key)
        // 지수로 다가가므로 `fade`의 3분의 1이면 그동안 95%를 간다
        const ease = fade / 3
        if (!playing) {
          const voice = start(cue, buffer, { ...level, key: null, world: false })
          voice.gain.gain.value = 0
          voice.gain.gain.setTargetAtTime(gain * centred(buffer), now, ease)
          voice.source.start(now)
          voice.source.onended = () => unplug(voice)
          loops.set(key, { ...voice, level: { ...level } })
          continue
        }
        const last = playing.level
        // 프레임마다 예약을 쌓지 않는다. 고친 것에서 이만큼 벗어나야 다시 고친다
        if (
          Math.abs(gain - last.gain) < 0.02 &&
          Math.abs(rate - last.rate) < 0.005 &&
          Math.abs(pan - last.pan) < 0.03
        ) {
          continue
        }
        playing.level = { ...level }
        playing.gain.gain.setTargetAtTime(gain * centred(buffer), now, ease)
        playing.source.playbackRate.setTargetAtTime(rate, now, 0.05)
        playing.pan.pan.setTargetAtTime(pan, now, 0.08)
      }
      dipMusic()
    },
    setRoom(response) {
      const now = context.currentTime
      if (leaving) {
        // 살아 있는 울림은 둘까지다. 옮겨 가는 동안의 새 자리는 끝난 뒤의 프레임에서 받는다
        if (now < leaving.until) return
        roomIn.disconnect(leaving.room.node)
        leaving.room.node.disconnect()
        leaving.room.out.disconnect()
        leaving = null
      }
      if (!response || response === room?.response) return
      const next = { response, node: convolve(response), out: context.createGain() }
      roomIn.connect(next.node).connect(next.out).connect(ducked)
      if (room) {
        const until = now + ROOM_FADE
        next.out.gain.setValueAtTime(0, now)
        next.out.gain.linearRampToValueAtTime(1, until)
        room.out.gain.setValueAtTime(1, now)
        room.out.gain.linearRampToValueAtTime(0, until)
        leaving = { room, until }
      }
      room = next
    },
    setMusicRoom(response) {
      musicRoom.buffer = response
    },
    openMusic() {
      const [dry, wet] = [context.createGain(), context.createGain()]
      dry.connect(musicIn)
      wet.connect(musicRoom)
      return {
        dry,
        wet,
        setOpen(open, seconds = CUT) {
          const now = context.currentTime
          for (const { gain } of [dry, wet]) {
            gain.cancelScheduledValues(now)
            gain.setTargetAtTime(open ? 1 : 0, now, seconds / 5)
          }
        },
        close() {
          dry.disconnect()
          wet.disconnect()
        },
      }
    },
    get voiceCount() {
      return voices.length
    },
  }
}

/** 가운데로 놓은 모노가 3 dB 작아지는 것을 되돌린다. 스테레오는 줄지 않는다 */
const centred = ({ numberOfChannels }: AudioBuffer) => (numberOfChannels === 1 ? Math.SQRT2 : 1)

/** 입력 −1~1을 넘는 값은 양 끝의 값이 된다. 그래서 출력은 1을 넘지 않는다 */
function guardCurve(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(4097)
  const room = 1 - SAFE_LEVEL
  for (let i = 0; i < curve.length; i++) {
    const x = (2 * i) / (curve.length - 1) - 1
    const over = Math.abs(x) - SAFE_LEVEL
    const level = over <= 0 ? Math.abs(x) : SAFE_LEVEL + room * Math.tanh(over / room)
    curve[i] = Math.sign(x) * level
  }
  return curve
}
