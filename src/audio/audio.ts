// 소리의 입구. app이 첫 조작에서 `unlock`을, 프레임마다 `consume`을 부른다.
import {
  type CueBus,
  lightHit,
  playVariants,
  SOUND_CUES,
  type TapKind,
  takeKey,
  variantKey,
} from '../data/soundCues.ts'
import { hash } from '../shared/hash.ts'
import type { HeadId } from '../shared/ids.ts'
import { DEFAULT_JOB, type JobId } from '../shared/jobs.ts'
import { createFxRng, createRng } from '../shared/rng.ts'
import type { SimEvent } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import type { SynthReply, SynthRequest } from '../workers/synth.worker.ts'
import { type CueCall, createCueMap } from './cueMap.ts'
import { createMixer, type Mixer, type MixerLoop, type MusicPort } from './mixer.ts'
import { createMusicDirector } from './music/director.ts'
import { createMusicPlayer } from './music/player.ts'
import type { MusicInput, MusicPlan, MusicPlayer, NoteClip } from './music/types.ts'
import { createOrders, type Orders } from './orders.ts'
import { createSoundscape, NO_PLACES, placeOf, type SoundPlaces } from './soundscape.ts'
import { SAMPLE_RATE } from './synth/dsp.ts'
import { noteRequests } from './synth/instruments.ts'
import { SPACE_IDS, type SpaceId } from './synth/space.ts'
import { createTakePicker } from './voices.ts'

/** 전체와 갈래의 음량 0~1(01의 17.5절) */
export interface SoundVolume extends Readonly<Record<'master' | CueBus, number>> {
  readonly muted: boolean
}

/**
 * 화면마다의 소리(06의 15.3절).
 * `play`는 모두 켠다. 엔딩의 도면도 이것이라야 화음이 제 크기로 들린다.
 * `menu`는 sim이 멈춘 화면이다. 싸움의 소리를 붙잡고 환경음을 낮추며, 단추와 정비의 소리는 듣는다.
 * `title`은 제목 화면이다. `menu`와 같되 제 곡이 제 크기로 울린다.
 * `silent`는 일시 정지다. 컨텍스트를 멈춘다
 */
export type SoundMode = 'play' | 'menu' | 'title' | 'silent'

/** 화면의 조작. 장비를 걸치고 문양을 새기는 소리는 sim의 사건이 낸다. 막힌 것까지 울리지 않는다 */
export type Tap = Exclude<TapKind, 'wear'>

export interface GameAudio {
  /** 사용자 동작 안에서 부른다. 처음이면 소리를 만들기 시작하고, 막혔던 적이 있으면 다시 켠다 */
  unlock(head: HeadId): void
  setMode(mode: SoundMode): void
  /** 창이 가려지거나 포커스를 잃었다. 어느 화면이든 멈추고, 돌아오면 이어진다 */
  setAway(away: boolean): void
  setVolume(volume: SoundVolume): void
  /** 고친 음량을 들려준다. 멈춘 화면이면 잠깐 켠다 */
  preview(changed?: 'master' | CueBus): void
  /** 메뉴를 옮기고 고르고 닫는 소리 */
  tap(kind: Tap): void
  consume(view: SimView, events: readonly SimEvent[]): void
}

/** 끄기 전에 이만큼 줄여 딸깍임을 없앤다 */
const FADE_MS = 30
/** 견본 곡이 줄어든 뒤에 문을 뗄 때까지. 연주를 멈추는 50 ms보다 길다 */
const CLOSE_MS = 80
/** 음악은 한 마디를 들어야 크기를 가늠한다 */
const PREVIEW_MS = { short: 700, ambience: 1600, music: 2600 }
/** 같은 조작의 소리는 이보다 자주 내지 않는다 */
const TAP_GAP_MS = 45
/** `menu`에서 갈래마다 남기는 크기 */
const MENU_LEVELS: Readonly<Record<CueBus, number>> = { sfx: 0.8, ambience: 0.6, music: 0.8, ui: 1 }

const PLAIN: Omit<CueCall, 'variant'> = {
  ...{ gain: 1, rate: 1, pan: 0, delay: 0, key: null, world: false },
}
const PREVIEW = 'preview'
type CueRequest = Pick<Extract<SynthRequest, { kind: 'cue' }>, 'variant' | 'take'>
/** 음악은 앞서 예약하므로 화면이 멈춰도 이만큼마다 이어 준다 */
const BEAT_MS = 100
/** 음악의 음량을 고칠 때 들려주는 곡 */
const PREVIEW_PLAN: MusicPlan = {
  tune: 'pond',
  layers: {
    ...{ base: 1, melody: 1, pulse: 1, battle: 0, peril: 0 },
    ...{ wedgeOne: 0, wedgeTwo: 0, wedgeThree: 0 },
  },
  at: 'now',
  fade: 0,
}
const PREVIEW_FADE_MS = 300
const TITLE: MusicInput = { scene: 'title', view: null, events: [], place: null }

const isMenu = (mode: SoundMode) => mode === 'menu' || mode === 'title'

export function createAudio(
  sessionSeed: number,
  firstVolume: SoundVolume,
  places: SoundPlaces = NO_PLACES,
): GameAudio {
  const cueMap = createCueMap(createFxRng(sessionSeed), places.lamps)
  const soundscape = createSoundscape(places)
  const director = createMusicDirector()
  const pickTake = createTakePicker(createRng(hash(sessionSeed, 'takes')))
  const buffers = new Map<string, AudioBuffer>()
  const notes = new Map<string, NoteClip>()
  const rooms = new Map<SpaceId, AudioBuffer>()
  const loops: MixerLoop[] = []
  let context: AudioContext | null = null
  let mixer: Mixer | null = null
  let orders: Orders<CueRequest> | null = null
  let music: { player: MusicPlayer; port: MusicPort } | null = null
  /** 음량을 고칠 때 잠깐 들려주는 연주. 하던 곡과 따로 돈다 */
  let sample: { player: MusicPlayer; port: MusicPort } | null = null
  let plan: MusicPlan | null = null
  /** 악기를 다 만들었다. 그 전에 치면 첫 마디에 음이 빈다 */
  let isTuned = false
  let head: HeadId | null = null
  let job: JobId | null = null
  let volume = firstVolume
  let mode: SoundMode = 'silent'
  let isAway = false
  let sleepTimer = 0
  let sampleTimer = 0
  let beatTimer = 0
  let tapped: { kind: Tap; at: number } | null = null

  const isAwake = () => mode !== 'silent' && !isAway
  const applyVolume = (awake: boolean) => {
    if (!mixer) return
    mixer.setVolume(awake && !volume.muted ? volume.master : 0)
    // 제목의 곡은 뒤로 물러날 까닭이 없다
    const isBack = (bus: CueBus) => isMenu(mode) && !(mode === 'title' && bus === 'music')
    const level = (bus: CueBus) => volume[bus] * (isBack(bus) ? MENU_LEVELS[bus] : 1)
    mixer.setBuses({
      sfx: level('sfx'),
      ambience: level('ambience'),
      music: level('music'),
      ui: level('ui'),
    })
  }
  const beat = () => {
    if (context?.state !== 'running') return
    // 일시 정지에서 견본을 듣는 동안에도 시간은 흐른다. 하던 곡은 문이 닫힌 채 따라가야 이어 할 때 음이 비지 않는다
    music?.player.tick()
    sample?.player.tick()
  }
  const wake = () => {
    clearTimeout(sleepTimer)
    applyVolume(true)
    if (beatTimer === 0) beatTimer = window.setInterval(beat, BEAT_MS)
    // 막혀 있으면 소리 없이 이어 하고 다음 조작에서 다시 부른다(06의 21.1절)
    context?.resume().catch(() => {})
  }
  const sleep = (after: number) => {
    clearTimeout(sleepTimer)
    sleepTimer = window.setTimeout(() => {
      applyVolume(false)
      sleepTimer = window.setTimeout(() => {
        clearInterval(beatTimer)
        beatTimer = 0
        context?.suspend().catch(() => {})
      }, FADE_MS)
    }, after)
  }
  const openPlayer = (audio: AudioContext, desk: Mixer) => {
    const port = desk.openMusic()
    const { dry, wet } = port
    return { port, player: createMusicPlayer(audio, { dry, wet, clip: (key) => notes.get(key) }) }
  }
  const stopSample = () => {
    clearTimeout(sampleTimer)
    if (!sample) return
    const { player, port } = sample
    sample = null
    port.setOpen(false)
    player.stop()
    // 바로 떼면 줄어드는 소리가 출력에 닿지 못하고 뚝 끊긴다
    window.setTimeout(port.close, CLOSE_MS)
  }
  /** 음량을 끄는 동안에는 처음으로 돌아가지 않고 이어진다 */
  const playSample = () => {
    if (!context || !mixer) return
    clearTimeout(sampleTimer)
    if (!sample) {
      sample = openPlayer(context, mixer)
      sample.player.setPlan(PREVIEW_PLAN)
    }
    sample.port.setOpen(true)
    beat()
    sampleTimer = window.setTimeout(() => {
      sample?.port.setOpen(false, PREVIEW_FADE_MS / 1000)
      sampleTimer = window.setTimeout(stopSample, PREVIEW_FADE_MS)
    }, PREVIEW_MS.music - PREVIEW_FADE_MS)
  }
  /** `isAwake`가 바뀌었을지 모를 때 부른다 */
  const settle = (wasAwake: boolean) => {
    if (isAwake()) {
      if (wasAwake) applyVolume(true)
      else {
        // 들려주던 것이 이어 흐르지 않게 한다
        mixer?.stop(PREVIEW)
        stopSample()
        music?.port.setOpen(true)
        wake()
      }
    } else if (wasAwake) {
      // 숨은 탭에서는 타이머가 늦으므로 먼저 줄여 둔다
      applyVolume(false)
      sleep(0)
    }
  }
  const prepare = (next: HeadId, nextJob: JobId) => {
    if (!orders || (head === next && job === nextJob)) return
    head = next
    job = nextJob
    const all = playVariants(next, nextJob).flatMap((variant) =>
      Array.from({ length: SOUND_CUES[variant.cue].takes }, (_, take) => ({ variant, take })),
    )
    // 모든 소리의 첫 벌부터 만든다. 나머지 벌은 되풀이를 덜 뿐이다
    orders.want([...all.filter(({ take }) => take === 0), ...all.filter(({ take }) => take)])
  }
  const play = ({ variant, ...options }: CueCall) => {
    const { takes } = SOUND_CUES[variant.cue]
    const isMade = (take: number) => buffers.has(takeKey(variant, take))
    const take = pickTake(variantKey(variant), takes, isMade)
    const buffer = buffers.get(takeKey(variant, take))
    if (buffer) mixer?.play(variant.cue, buffer, options)
  }
  const keep = ({ kind, key, clip }: SynthReply) => {
    const { rate, channels, hold = null } = clip
    const buffer = new AudioBuffer({
      ...{ length: channels[0].length, sampleRate: rate, numberOfChannels: channels.length },
    })
    for (const [i, wave] of channels.entries()) buffer.copyToChannel(wave, i)
    if (kind === 'cue') buffers.set(key, buffer)
    else if (kind === 'note') notes.set(key, { buffer, hold })
    else if (key === 'music') mixer?.setMusicRoom(buffer)
    else rooms.set(key as SpaceId, buffer)
  }
  const openOrders = () => {
    const maker = openWorker()
    const made = createOrders<CueRequest>(
      ({ variant, take }) => takeKey(variant, take),
      (each) => maker.postMessage([{ kind: 'cue', ...each }] satisfies SynthRequest[]),
    )
    maker.onmessage = ({ data }: MessageEvent<SynthReply>) => {
      keep(data)
      made.answered()
    }
    maker.onerror = (event) => {
      // 소리 하나가 잘못돼도 나머지는 이어 만든다
      event.preventDefault()
      console.warn('소리 하나를 만들지 못했다', event.message)
      made.answered()
    }
    return made
  }
  /** 효과음과 따로 도는 Worker가 음악의 방, 악기, 자리의 울림을 만든다. 한 번이면 되므로 다 만들면 끝낸다 */
  const prepareMusic = () => {
    const maker = openWorker()
    const notesToMake = noteRequests()
    const requests: SynthRequest[] = [
      { kind: 'space', space: 'music' },
      ...notesToMake.map((note) => ({ kind: 'note', note }) as const),
      ...SPACE_IDS.filter((id) => id !== 'music').map(
        (space) => ({ kind: 'space', space }) as const,
      ),
    ]
    let made = 0
    maker.onmessage = ({ data }: MessageEvent<SynthReply>) => {
      keep(data)
      made += 1
      if (made > notesToMake.length) isTuned = true
      if (made === requests.length) maker.terminate()
    }
    maker.onerror = (event) => {
      // 악기 하나가 잘못돼도 게임은 이어 간다. 없는 음은 건너뛴다
      event.preventDefault()
      console.warn('악기를 다 만들지 못했다', event.message)
      isTuned = true
      maker.terminate()
    }
    maker.postMessage(requests)
  }

  return {
    unlock(first) {
      if (!context) {
        try {
          // 울림의 버퍼는 컨텍스트와 샘플 속도가 같아야 한다
          context = new AudioContext({ latencyHint: 'interactive', sampleRate: SAMPLE_RATE })
        } catch {
          return
        }
        mixer = createMixer(context)
        mixer.hold(isMenu(mode))
        music = openPlayer(context, mixer)
        orders = openOrders()
        prepare(first, DEFAULT_JOB)
        prepareMusic()
        if (isAwake()) wake()
        else {
          applyVolume(false)
          sleep(0)
        }
      }
      if (isAwake() && context.state !== 'running') wake()
    },
    setMode(next) {
      if (next === mode) return
      const wasAwake = isAwake()
      mode = next
      // 일시 정지는 컨텍스트가 통째로 멈추므로 따로 붙잡지 않는다
      mixer?.hold(isMenu(next))
      settle(wasAwake)
    },
    setAway(next) {
      if (next === isAway) return
      const wasAwake = isAwake()
      isAway = next
      settle(wasAwake)
      if (next && !wasAwake) {
        // 일시 정지에서 음량을 들어 보던 중이다
        mixer?.stop(PREVIEW)
        stopSample()
        applyVolume(false)
        sleep(0)
      }
    },
    setVolume(next) {
      volume = next
      if (isAwake()) applyVolume(true)
    },
    preview(changed = 'master') {
      if (!mixer || volume.muted || isAway) return
      const isMusic = changed === 'music'
      // 깨어 있는 화면에서 이미 곡이 흐르면 그 곡의 크기가 바로 바뀐다. 다른 곡을 겹치지 않는다
      if (isMusic && isAwake() && music && music.player.voiceCount > 0) return
      const isAmbience = changed === 'ambience'
      const variant =
        changed === 'ui'
          ? ({ cue: 'cue.uiTap', kind: 'pick' } as const)
          : isAmbience
            ? ({ cue: 'cue.ambience', place: 'region.pondVillage' } as const)
            : lightHit(3, 'yellow', head ?? 'head.broad', false, 0)
      const buffer = buffers.get(variantKey(variant))
      if (!isMusic && !buffer) return
      if (!isAwake()) {
        // 얼어 있던 소리가 함께 흐르지 않게 지운다. 이어 도는 소리는 계속하면 다시 켜진다
        mixer.stopAll()
        music?.port.setOpen(false)
        wake()
        sleep(PREVIEW_MS[isMusic ? 'music' : isAmbience ? 'ambience' : 'short'])
      }
      mixer.stop(PREVIEW)
      if (isMusic) return playSample()
      stopSample()
      if (!buffer) return
      const seconds = isAmbience ? PREVIEW_MS.ambience / 1000 : undefined
      mixer.play(variant.cue, buffer, { ...PLAIN, delay: 0.05, key: PREVIEW, seconds })
    },
    tap(kind) {
      const now = performance.now()
      if (!isAwake() || (tapped?.kind === kind && now - tapped.at < TAP_GAP_MS)) return
      tapped = { kind, at: now }
      play({ ...PLAIN, variant: { cue: 'cue.uiTap', kind } })
    },
    consume(view, events) {
      // 소리가 꺼져 있어도 연속 적중은 센다
      const { plays, stops } = cueMap.read(events, view)
      const place = placeOf(view)
      // 전투와 고요도 소리가 꺼진 동안 센다
      plan = director.read(mode === 'title' ? TITLE : { scene: 'game', view, events, place })
      if (!mixer || !isAwake()) return
      prepare(view.player.head, view.run?.job ?? DEFAULT_JOB)
      if (isTuned) music?.player.setPlan(plan)
      mixer.setRoom(place ? rooms.get(place) : undefined)
      mixer.setWorldRate(1 / view.time.worldTickSpan)
      for (const key of stops) mixer.stop(key)
      if (context?.state !== 'running') return
      for (const call of plays) play(call)
      // 멈춘 화면에서는 자리의 소리만 그대로 돈다
      if (mode !== 'play') return
      loops.length = 0
      for (const { variant, ...level } of soundscape.read(view)) {
        const key = variantKey(variant)
        const buffer = buffers.get(key)
        if (buffer) loops.push({ ...level, key, cue: variant.cue, buffer })
      }
      mixer.setLoops(loops)
    },
  }
}

const openWorker = () =>
  new Worker(new URL('../workers/synth.worker.ts', import.meta.url), { type: 'module' })
