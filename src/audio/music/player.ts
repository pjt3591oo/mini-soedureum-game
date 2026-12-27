// 악보를 앞서 예약해 친다(06의 15.1절). 겹마다 여닫고, 곡이 바뀌면 박자에 맞춰 갈아탄다.
// 스스로 타이머를 갖지 않는다. 시간은 `context.currentTime`이라 컨텍스트가 멈추면 연주도 함께 선다.
import { hash } from '../../shared/hash.ts'
import { type InstrumentId, isStruck, noteKey, ROOTS, takesOf } from '../synth/instruments.ts'
import { SCORES } from './scores.ts'
import {
  type CreateMusicPlayer,
  LAYERS,
  type LayerId,
  type MusicPlan,
  type Score,
  type ScoreNote,
  type ScorePart,
  type TuneId,
} from './types.ts'

/** 이만큼 앞의 음까지 예약한다(초) */
const AHEAD = 0.6
/** 이보다 늦은 음은 버리고 박자를 이어 간다(초) */
const LATE = 0.3
/** 처음을 예약할 틈(초) */
const LEAD = 0.06
/** 함께 우는 음의 상한 */
export const MOST_VOICES = 56
/** 겹을 켜고 끄는 초 */
const OPEN = 0.4
const CLOSE = 2.5
/** 멈출 때 줄이는 초 */
const STOP = 0.05
/** 이보다 낮은 결은 울림에 덜 보낸다(Hz). 베이스와 큰북이 뭉개지지 않는다 */
const WET_FLOOR = 150
/** 여기까지는 그대로 지나고, 북이 겹쳐 넘치면 `top`에 닿지 않게 굽힌다. 타격의 소리에 남길 자리다 */
const GLUE = { straight: 0.24, top: 0.355 }
/** 음마다 흔드는 양: 크기의 몫, 때(초) */
const HUMAN = { gain: 0.08, time: 0.008 }

/** 만들어 둔 음 가운데 쓸 것과, 옮길 반음 */
export function pickRoot(instrument: InstrumentId, midi: number): { root: number; shift: number } {
  if (isStruck(instrument)) return { root: 0, shift: 0 }
  let best = ROOTS[instrument][0] ?? midi
  for (const root of ROOTS[instrument]) {
    if (Math.abs(root - midi) < Math.abs(best - midi)) best = root
  }
  return { root: best, shift: midi - best }
}
interface Lane {
  /** 겹의 마른 길과 울림으로 가는 길 */
  readonly dry: GainNode
  readonly wet: GainNode
  level: number
  /** 이때부터 새 음을 예약하지 않는다. 켜져 있으면 끝이 없다 */
  until: number
}

interface Track {
  readonly part: ScorePart
  readonly lane: Lane
  readonly input: GainNode
  /** 다음에 칠 음과 몇 바퀴째인가 */
  index: number
  round: number
}

interface Song {
  readonly score: Score
  /** 첫 박의 때 */
  readonly start: number
  /** 한 박의 초 */
  readonly beat: number
  readonly dry: GainNode
  readonly wet: GainNode
  readonly floor: BiquadFilterNode
  readonly lanes: Readonly<Record<LayerId, Lane>>
  readonly tracks: Track[]
  /** 이때 사라진다. 치고 있으면 끝이 없다 */
  end: number
}

interface Sounding {
  readonly source: AudioBufferSourceNode
  readonly gain: GainNode
  readonly from: number
  readonly to: number
}

interface Due {
  readonly note: ScoreNote
  readonly track: Track
  readonly song: Song
  readonly at: number
  readonly salt: number
}

/** 한 바퀴의 박 수. 되풀이하지 않는 곡은 끝이 없다 */
const roundBeats = ({ bars, beatsPerBar, loopTo }: Score) =>
  loopTo === null ? Number.POSITIVE_INFINITY : (bars - loopTo) * beatsPerBar

export const createMusicPlayer: CreateMusicPlayer = (context, out) => {
  const songs: Song[] = []
  let sounding: Sounding[] = []
  let plan: MusicPlan | null = null
  /** 치고 있는 곡. 사라지는 곡은 `songs`에만 남는다 */
  let current: Song | null = null
  /** 때를 기다리는 새 계획. 그때까지는 앞의 곡을 그대로 친다 */
  let waiting: { plan: MusicPlan; at: number } | null = null

  const glue = context.createWaveShaper()
  glue.curve = glueCurve()
  glue.connect(out.dry)
  const gainNode = (value: number) => {
    const node = context.createGain()
    node.gain.value = value
    return node
  }
  const open = (id: TuneId, start: number, layers: MusicPlan['layers']): Song => {
    const score = SCORES[id]
    const [dry, wet, floor] = [gainNode(1), gainNode(1), context.createBiquadFilter()]
    floor.type = 'highpass'
    floor.frequency.value = WET_FLOOR
    floor.Q.value = -3
    dry.connect(glue)
    wet.connect(floor).connect(out.wet)
    const lanes = Object.fromEntries(
      LAYERS.map((layer): [LayerId, Lane] => {
        const level = layers[layer]
        const lane = { dry: gainNode(level), wet: gainNode(level), level }
        lane.dry.connect(dry)
        lane.wet.connect(wet)
        return [layer, { ...lane, until: level > 0 ? Number.POSITIVE_INFINITY : 0 }]
      }),
    ) as Record<LayerId, Lane>
    const tracks = score.parts.map((part): Track => {
      const lane = lanes[part.layer]
      const input = gainNode(1)
      const pan = context.createStereoPanner()
      pan.pan.value = part.pan
      const send = gainNode(part.wet)
      input.connect(pan).connect(lane.dry)
      pan.connect(send).connect(lane.wet)
      return { part, lane, input, index: 0, round: 0 }
    })
    const beat = 60 / score.bpm
    return { score, start, beat, dry, wet, floor, lanes, tracks, end: Number.POSITIVE_INFINITY }
  }
  const timeOf = ({ start, beat, score }: Song, note: ScoreNote, round: number) =>
    start + beat * (note.beat + (round > 0 ? round * roundBeats(score) : 0))

  /** 다음 음으로 넘긴다. 돌아가면 `loopTo` 앞의 음은 건너뛴다 */
  const step = (song: Song, track: Track) => {
    track.index += 1
    if (track.index < track.part.notes.length) return
    const { loopTo, beatsPerBar } = song.score
    if (loopTo === null) return
    track.round += 1
    const first = track.part.notes.findIndex(({ beat }) => beat >= loopTo * beatsPerBar)
    // 돌아갈 곳 뒤에 음이 없으면 끝에 머문다
    track.index = first < 0 ? track.part.notes.length : first
  }
  /** `at`부터 칠 자리로 옮긴다. 꺼진 동안 지나친 음이 있어 뒤로도 간다 */
  const seek = (song: Song, track: Track, at: number) => {
    const { score, start, beat } = song
    const beats = (at - start) / beat
    const whole = score.bars * score.beatsPerBar
    const loops = score.loopTo !== null && beats >= whole
    const round = loops ? 1 + Math.floor((beats - whole) / roundBeats(score)) : 0
    const { notes } = track.part
    track.round = round
    const from = round > 0 ? beats - round * roundBeats(score) : beats
    const found = notes.findIndex((note) => note.beat >= from - 1e-6)
    track.index = found < 0 ? notes.length - 1 : found
    if (found < 0 && notes.length > 0) step(song, track)
  }
  /** `at` 뒤의 첫 박이나 첫 마디 */
  const nextLine = ({ start, beat, score }: Song, at: number, unit: 'beat' | 'bar') => {
    const span = beat * (unit === 'bar' ? score.beatsPerBar : 1)
    return start + span * Math.max(0, Math.ceil((at - start) / span - 1e-6))
  }
  const setLanes = (song: Song, { layers, at, fade }: MusicPlan) => {
    const now = context.currentTime + LEAD
    for (const layer of LAYERS) {
      const lane = song.lanes[layer]
      const [last, next] = [lane.level, layers[layer]]
      if (last === next) continue
      const rises = next > last
      // `now`인 계획은 고요도 신호라 마디를 기다리지 않는다
      const from = at === 'now' && !rises ? now : nextLine(song, now, rises ? 'beat' : 'bar')
      const seconds = rises ? OPEN : at === 'now' ? Math.min(fade, CLOSE) : CLOSE
      lane.level = next
      for (const { gain } of [lane.dry, lane.wet]) {
        gain.cancelScheduledValues(context.currentTime)
        gain.setTargetAtTime(next, from, seconds / 4)
      }
      if (next === 0) {
        lane.until = from + seconds
      } else if (lane.until < Number.POSITIVE_INFINITY) {
        const quiet = lane.until
        lane.until = Number.POSITIVE_INFINITY
        // 사라지던 겹이 되살아나면 이미 예약한 음 뒤부터 잇는다
        if (quiet < context.currentTime + AHEAD) {
          const back = Math.max(from, quiet)
          for (const track of song.tracks) if (track.lane === lane) seek(song, track, back)
        }
      }
    }
  }
  const leave = (song: Song, at: number, fade: number) => {
    const seconds = Math.max(fade, STOP)
    song.end = at + seconds
    for (const { gain } of [song.dry, song.wet]) {
      gain.setValueAtTime(1, at)
      gain.linearRampToValueAtTime(0, at + seconds)
    }
  }
  const change = (next: MusicPlan, at: number) => {
    if (current) leave(current, at, next.fade)
    current = next.tune ? open(next.tune, at, next.layers) : null
    if (current) songs.push(current)
  }
  const unplug = ({ dry, wet, floor, lanes, tracks }: Song) => {
    for (const node of [dry, wet, floor]) node.disconnect()
    for (const lane of Object.values(lanes)) {
      lane.dry.disconnect()
      lane.wet.disconnect()
    }
    for (const { input } of tracks) input.disconnect()
  }

  /** `until` 앞에 시작하는 음을 모은다 */
  const gather = (song: Song, now: number, until: number): Due[] => {
    const due: Due[] = []
    for (const [lineage, track] of song.tracks.entries()) {
      const { part, lane } = track
      for (;;) {
        const note = part.notes[track.index]
        if (!note) break
        const at = timeOf(song, note, track.round)
        if (at >= Math.min(until, song.end)) break
        const salt = hash(song.score.id, lineage, track.index, track.round)
        if (at >= now - LATE && at < lane.until) due.push({ note, track, song, at, salt })
        step(song, track)
      }
    }
    return due
  }
  const strike = ({ note, track, song, at, salt }: Due, now: number) => {
    const { part, input } = track
    const { instrument, attack, release } = part
    const struck = isStruck(instrument)
    const { root, shift } = pickRoot(instrument, note.midi)
    const take = struck ? salt % takesOf(instrument) : 0
    const clip = out.clip(noteKey({ instrument, midi: root, take }))
    if (!clip) return
    const [sizeDrift, timeDrift] = [((salt >>> 4) % 201) / 100 - 1, ((salt >>> 14) % 201) / 100 - 1]
    // 첫 박보다 앞서 치지 않는다
    const from = Math.max(at + HUMAN.time * timeDrift, now, song.start)
    const size = note.gain * part.gain * (1 + HUMAN.gain * sizeDrift)
    const rate = 2 ** (shift / 12)
    const source = context.createBufferSource()
    source.buffer = clip.buffer
    source.playbackRate.value = rate
    const gain = context.createGain()
    let to = from + clip.buffer.duration / rate
    if (clip.hold) {
      source.loop = true
      source.loopStart = clip.hold.from
      source.loopEnd = clip.hold.to
    }
    if (clip.hold || release > 0) {
      const rise = Math.min(attack, note.beats * song.beat)
      const off = Math.max(at + note.beats * song.beat, from + rise)
      gain.gain.setValueAtTime(rise > 0 ? 0 : size, from)
      if (rise > 0) gain.gain.linearRampToValueAtTime(size, from + rise)
      const tail = Math.max(release, 0.03)
      gain.gain.setTargetAtTime(0, off, tail / 4)
      to = clip.hold ? off + 1.4 * tail : Math.min(to, off + 1.4 * tail)
    } else {
      gain.gain.value = size
    }
    source.connect(gain).connect(input)
    source.start(from)
    source.stop(to)
    const voice: Sounding = { source, gain, from, to }
    sounding.push(voice)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
      sounding = sounding.filter((each) => each !== voice)
    }
  }

  return {
    setPlan(next) {
      if (plan && samePlan(plan, next)) return
      plan = next
      const playing = current?.score.id ?? null
      if (next.tune === playing) {
        waiting = null
        if (current) setLanes(current, next)
        return
      }
      const now = context.currentTime + LEAD
      const at = current && next.at === 'bar' ? nextLine(current, now, 'bar') : now
      // 이미 기다리던 것이 더 이르면 그 마디를 지킨다
      waiting = { plan: next, at: waiting && next.at === 'bar' ? Math.min(waiting.at, at) : at }
      if (next.at === 'now') {
        change(next, now)
        waiting = null
      }
    },
    tick() {
      const now = context.currentTime
      const until = now + AHEAD
      if (waiting && waiting.at < until) {
        change(waiting.plan, Math.max(waiting.at, now))
        waiting = null
      }
      sounding = sounding.filter(({ to }) => to > now)
      const due = songs.flatMap((song) => gather(song, now, until))
      // 같은 때에는 큰 음부터 자리를 얻는다. 넘치면 여린 새 음이 빠진다
      due.sort(
        (a, b) => a.at - b.at || b.note.gain * b.track.part.gain - a.note.gain * a.track.part.gain,
      )
      for (const each of due) {
        const busy = sounding.reduce((sum, { to }) => sum + (to > each.at ? 1 : 0), 0)
        if (busy < MOST_VOICES) strike(each, now)
      }
      for (const song of songs.filter(({ end }) => end < now)) {
        songs.splice(songs.indexOf(song), 1)
        unplug(song)
      }
    },
    stop() {
      const now = context.currentTime
      for (const { source, gain, from } of sounding) {
        gain.gain.cancelScheduledValues(now)
        if (from <= now) gain.gain.setTargetAtTime(0, now, STOP / 5)
        source.stop(from <= now ? now + STOP : now)
      }
      for (const { dry, wet } of songs) {
        for (const { gain } of [dry, wet]) {
          gain.cancelScheduledValues(now)
          gain.setTargetAtTime(0, now, STOP / 5)
        }
      }
      songs.length = 0
      plan = null
      current = null
      waiting = null
    },
    get voiceCount() {
      const now = context.currentTime
      return sounding.reduce((sum, { to }) => sum + (to > now ? 1 : 0), 0)
    },
  }
}

const samePlan = (a: MusicPlan, b: MusicPlan) =>
  a.tune === b.tune && LAYERS.every((layer) => a.layers[layer] === b.layers[layer])

/** 입력 −1~1 밖은 양 끝의 값이 된다 */
function glueCurve(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(2049)
  const room = GLUE.top - GLUE.straight
  for (let i = 0; i < curve.length; i++) {
    const x = (2 * i) / (curve.length - 1) - 1
    const over = Math.abs(x) - GLUE.straight
    const level = over <= 0 ? Math.abs(x) : GLUE.straight + room * Math.tanh(over / room)
    curve[i] = Math.sign(x) * level
  }
  return curve
}
