// 악보를 적는 말(06의 15.1절). 가락은 `음:박`, 되풀이꼴은 화음의 계단, 북은 점과 글자로 적는다.
// 주제는 한 번만 적고, 네 마디마다 어느 악기들이 옥타브로 겹쳐 부를지를 글자로 고른다.
// 모두 모듈을 읽을 때 한 번 펼치는 순수 데이터다.
import { type InstrumentId, type PitchedId, ROOTS, SWELL_SECONDS } from '../synth/instruments.ts'
import type { LayerId, Score, ScoreNote, ScorePart, TuneId } from './types.ts'

const PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, Bb: 10 } as const
/** 타격음의 다섯 음. 어디에나 쓴다 */
export const FIVE: readonly number[] = [0, 2, 5, 7, 9]
/** 타격음과 반음으로 부딪는 두 음은 이 높이까지만 쓴다. B♭3, E3 */
export const HIGHEST: ReadonlyMap<number, number> = new Map([
  [PITCH.Bb, 58],
  [PITCH.E, 52],
])
export const isAllowed = (midi: number): boolean =>
  FIVE.includes(midi % 12) || midi <= (HIGHEST.get(midi % 12) ?? 0)

/**
 * 화음. `steps`는 아래에서 위로 쌓은 계단(바탕, 3도, 5도, 7도 언저리, 옥타브, 10도, 12도)으로 되풀이꼴이
 * 순번으로 고른다. `low`는 옥타브로 겹친 베이스와 그 위의 음, `tones`는 화음의 음이다
 */
const CHORDS = {
  D: { steps: [38, 41, 45, 48, 50, 53, 57], low: [26, 38, 45], tones: [2, 5, 9] },
  F: { steps: [41, 45, 48, 50, 53, 57, 60], low: [29, 41, 48], tones: [5, 9, 0] },
  'F/A': { steps: [33, 36, 41, 43, 45, 48, 53], low: [33, 45, 53], tones: [5, 9, 0] },
  'F/C': { steps: [36, 41, 45, 48, 50, 53, 57], low: [24, 36, 41], tones: [5, 9, 0] },
  A: { steps: [33, 36, 40, 43, 45, 48, 52], low: [33, 45, 52], tones: [9, 0, 4] },
  C: { steps: [36, 40, 43, 45, 48, 52, 55], low: [24, 36, 43], tones: [0, 4, 7] },
  'C/E': { steps: [40, 43, 48, 50, 52, 55, 60], low: [28, 40, 48], tones: [0, 4, 7] },
  G: { steps: [31, 34, 38, 41, 43, 46, 50], low: [31, 43, 50], tones: [7, 10, 2] },
  Bb: { steps: [34, 38, 41, 43, 46, 50, 53], low: [34, 46, 53], tones: [10, 2, 5] },
} as const
export type Chord = keyof typeof CHORDS
export const chordTones = (chord: Chord): readonly number[] => CHORDS[chord].tones

/** 한 도막의 마디 */
export const SECTION = 8
/** 마디의 구간 [처음, 끝) */
type Span = readonly [from: number, to: number]

/** 파트의 소리. 적지 않은 것은 악기의 버릇을 따른다 */
export interface Voice {
  instrument: InstrumentId
  layer: LayerId
  gain: number
  pan?: number
  wet?: number
  attack?: number
  release?: number
}

/** 악기의 버릇: 방으로 보내는 양, 여닫는 초. 종과 북은 스스로 잦아들게 둔다 */
const MANNER: Readonly<Record<InstrumentId, Pick<ScorePart, 'wet' | 'attack' | 'release'>>> = {
  strings: { wet: 0.42, attack: 0.16, release: 0.5 },
  spiccato: { wet: 0.3, attack: 0, release: 0 },
  horn: { wet: 0.5, attack: 0.09, release: 0.4 },
  brass: { wet: 0.45, attack: 0.035, release: 0.3 },
  choirLow: { wet: 0.6, attack: 0.16, release: 0.6 },
  choirHigh: { wet: 0.65, attack: 0.16, release: 0.6 },
  wire: { wet: 0.45, attack: 0, release: 0.7 },
  reed: { wet: 0.4, attack: 0.07, release: 0.25 },
  ironBell: { wet: 0.55, attack: 0, release: 0 },
  smallBell: { wet: 0.65, attack: 0, release: 0 },
  bigDrum: { wet: 0.4, attack: 0, release: 0 },
  warDrum: { wet: 0.4, attack: 0, release: 0 },
  smallDrum: { wet: 0.3, attack: 0, release: 0 },
  anvil: { wet: 0.45, attack: 0, release: 0 },
  chain: { wet: 0.35, attack: 0, release: 0 },
  scrap: { wet: 0.5, attack: 0, release: 0 },
  plateSwell: { wet: 0.4, attack: 0, release: 0 },
  plateCrash: { wet: 0.5, attack: 0, release: 0 },
}

/** 주제를 부르는 무리. 글자 하나가 한 무리이고 `shift`는 옥타브다 */
const SINGERS = {
  h: { instrument: 'horn', shift: -12, gain: 1, pan: -0.22 },
  b: { instrument: 'brass', shift: -12, gain: 0.85, pan: 0.2 },
  /** 나팔 무리의 낮은 옥타브 */
  t: { instrument: 'horn', shift: -24, gain: 0.7, pan: 0.1 },
  s: { instrument: 'strings', shift: 0, gain: 0.8, pan: 0 },
  S: { instrument: 'strings', shift: -12, gain: 0.95, pan: 0 },
  w: { instrument: 'choirHigh', shift: 0, gain: 0.75, pan: 0.05 },
  m: { instrument: 'choirLow', shift: -12, gain: 0.85, pan: -0.05 },
  r: { instrument: 'reed', shift: -12, gain: 0.6, pan: 0.25 },
  d: { instrument: 'wire', shift: -12, gain: 1.2, pan: 0.3 },
  l: { instrument: 'smallBell', shift: 0, gain: 0.7, pan: 0.4 },
} as const satisfies Record<
  string,
  { instrument: InstrumentId; shift: number } & Record<'gain' | 'pan', number>
>
type Singer = keyof typeof SINGERS

/** 도막마다 하나. null이면 그 도막은 쉰다 */
type Lines = readonly (string | null)[]

const words = (text: string) => text.trim().split(/\s+/)
const barsOf = (text: string) => text.split('|')

export function midiOf(name: string): number {
  const [, letter = '', octave = ''] = /^(Bb|[A-G])(\d)$/.exec(name) ?? []
  if (!(letter in PITCH)) throw new Error(`쓰지 않는 음이다: ${name}`)
  return 12 * (Number(octave) + 1) + PITCH[letter as keyof typeof PITCH]
}

/** `D4:1 A4:2 r:1 | …`. 마디마다 박이 꼭 맞아야 한다 */
export function readLine(text: string, beatsPerBar: number): ScoreNote[] {
  const notes: ScoreNote[] = []
  for (const [bar, part] of barsOf(text).entries()) {
    let at = 0
    for (const word of words(part)) {
      const [name = '', size = ''] = word.split(':')
      const beats = Number(size)
      if (!(beats > 0)) throw new Error(`길이가 없다: ${word}`)
      if (name !== 'r') {
        // 마디의 머리가 가장 뚜렷하고 짧은 음은 지나간다
        const gain = 0.8 + (at === 0 ? 0.12 : 0) + (beats >= 2 ? 0.06 : beats < 1 ? -0.14 : 0)
        notes.push({ beat: bar * beatsPerBar + at, beats, midi: midiOf(name), gain })
      }
      at += beats
    }
    if (Math.abs(at - beatsPerBar) > 1e-6) throw new Error(`박이 맞지 않는다: ${part.trim()}`)
  }
  return notes
}

/** 한 마디의 화음. 둘이면 `turn`박에서 바뀐다 */
interface Harmony {
  first: Chord
  second: Chord
}
const readChord = (name = ''): Chord => {
  if (!(name in CHORDS)) throw new Error(`모르는 화음이다: ${name}`)
  return name as Chord
}

interface Frame {
  bpm: number
  beatsPerBar: number
  /** 소리가 시작하기 전의 빈 마디 */
  lead?: number
  loopTo?: number | null
  /** 곡 전체의 크기와, 전투 겹의 크기. 파형을 재어 맞춘 값이다 */
  trim: number
  battle?: number
  /** 도막마다 여덟 마디의 화음. `Bb+C`는 한 마디를 나눈다 */
  harmony: readonly string[]
  /** 곡의 오르내림. [마디, 크기]를 곧게 잇고, 같은 마디를 두 번 적으면 거기서 뛴다. 싸움의 겹은 따르지 않는다 */
  arc: readonly (readonly [bar: number, level: number])[]
}

const CALM_LAYERS: readonly LayerId[] = ['base', 'melody', 'pulse']

/** 곡 하나를 겹겹이 쌓는다. 파트의 마디는 `lead`를 뺀 뒤부터 센다 */
export function sheet(id: TuneId, frame: Frame) {
  const { bpm, beatsPerBar, lead = 0, loopTo = 0, trim, battle = 1, arc } = frame
  const turn = beatsPerBar === 3 ? 2 : Math.floor(beatsPerBar / 2)
  const chords = frame.harmony.flatMap((line) => {
    const names = words(line)
    if (names.length !== SECTION) throw new Error(`${id}: 화음이 여덟이 아니다: ${line}`)
    return names.map((name): Harmony => {
      const [first, second = first] = name.split('+')
      return { first: readChord(first), second: readChord(second) }
    })
  })
  const chordAt = (beat: number): Chord => {
    const bar = chords[Math.floor(beat / beatsPerBar)]
    return (beat % beatsPerBar >= turn ? bar?.second : bar?.first) ?? 'D'
  }
  /** 화음이 바뀌지 않는 구간들 */
  const spells = chords.flatMap(({ first, second }, bar) => {
    const beat = bar * beatsPerBar
    if (first === second) return [{ bar, beat, beats: beatsPerBar, chord: first }]
    return [
      { bar, beat, beats: turn, chord: first },
      { bar, beat: beat + turn, beats: beatsPerBar - turn, chord: second },
    ]
  })
  const everywhere: readonly Span[] = [[0, chords.length]]
  const isOn = (spans: readonly Span[], bar: number) =>
    spans.some(([from, to]) => bar >= from && bar < to)
  const levelAt = (bar: number): number => {
    const after = arc.findIndex(([at]) => at > bar)
    const [to, next] = arc.at(after) ?? [0, 1]
    const [from, last] = arc.at(after < 0 ? -1 : Math.max(0, after - 1)) ?? [0, 1]
    return to > from ? last + ((next - last) * Math.max(0, bar - from)) / (to - from) : last
  }
  const parts: ScorePart[] = []
  /** 다른 파트를 모두 적은 뒤에 자리를 고르는 것들. 화음, 그다음 peril */
  const later: { rank: number; settle: () => void }[] = []

  const shape = (layer: LayerId, note: ScoreNote): ScoreNote => ({
    ...note,
    beat: note.beat + lead * beatsPerBar,
    gain: note.gain * (CALM_LAYERS.includes(layer) ? levelAt(note.beat / beatsPerBar) : 1),
  })
  const add = (voice: Voice, notes: ScoreNote[]) => {
    const { instrument, layer, gain, pan = 0, ...manner } = voice
    const size = gain * trim * (layer === 'battle' || layer === 'peril' ? battle : 1)
    const inOrder = (list: ScoreNote[]) => list.sort((a, b) => a.beat - b.beat || a.midi - b.midi)
    const part = {
      ...{ instrument, layer, pan, gain: size, ...MANNER[instrument], ...manner },
      notes: inOrder(notes.map((note) => shape(layer, note))),
    }
    if (notes.length > 0) parts.push(part)
    return part
  }
  /** `midi`를 그 사이에 켜면 이미 있는 음과 부딪는 박. 반음을 무겁게, 낮은 온음을 그다음으로 센다 */
  const rub = (midi: number, beat: number, beats: number, self: ScorePart) => {
    let sum = 0
    for (const part of parts) {
      if (part === self || part.layer.startsWith('wedge')) continue
      for (const each of part.notes) {
        const gap = Math.abs(each.midi - midi)
        if (each.midi === 0 || gap === 0 || (gap > 2 && gap !== 13)) continue
        const both = Math.min(beat + beats, each.beat + each.beats) - Math.max(beat, each.beat)
        const weight = gap === 1 ? 6 : gap === 13 ? 1.5 : midi < 48 ? 2 : 1
        if (both > 0) sum += both * weight
      }
    }
    return sum
  }
  /** 줄이 있는 도막의 마디마다 부른다. 짧은 꼴은 되풀이한다 */
  const eachBar = (lines: Lines, write: (pattern: string, bar: number) => void) => {
    for (const [section, line] of lines.entries()) {
      if (line === null) continue
      const patterns = barsOf(line)
      for (let i = 0; i < SECTION; i++) {
        write(patterns[i % patterns.length] ?? '', section * SECTION + i)
      }
    }
  }
  const readLines = (lines: Lines, shift: number) =>
    lines.flatMap((line, section) => {
      if (line === null) return []
      const read = readLine(line, beatsPerBar)
      if (barsOf(line).length !== SECTION) throw new Error(`${id}: 여덟 마디가 아니다: ${line}`)
      const start = section * SECTION * beatsPerBar
      return read.map((note) => ({ ...note, beat: note.beat + start, midi: note.midi + shift }))
    })

  const song = {
    /** 가락 하나. `shift`는 옮길 반음(옥타브) */
    sing(voice: Voice, lines: Lines, shift = 0) {
      add(voice, readLines(lines, shift))
      return song
    },
    /**
     * 큰 가락. `who`는 네 마디마다 부르는 무리의 글자들이고 띄어쓰기로 나눈다. `-`는 쉼이다.
     * 가락은 여성 합창의 높이(D4~D5)로 적고 낮은 무리는 옥타브 아래에서 겹친다
     */
    theme(lines: Lines, who: string, { gain = 1, shift = 0 } = {}) {
      const groups = words(who)
      if (groups.length !== 2 * lines.length) throw new Error(`${id}: 무리의 수가 다르다: ${who}`)
      const notes = readLines(lines, shift)
      for (const letter of Object.keys(SINGERS) as Singer[]) {
        const { shift: octave, gain: own, ...voice } = SINGERS[letter]
        const mine = notes.filter(
          ({ beat, midi }) =>
            groups[Math.floor(beat / beatsPerBar / 4)]?.includes(letter) &&
            // 가장 낮은 나팔은 화음의 음만 짚는다. 지나가는 음까지 겹치면 베이스와 뭉갠다
            (octave > -24 || chordTones(chordAt(beat)).includes(midi % 12)),
        )
        const moved = mine.map((note) => ({ ...note, midi: note.midi + octave }))
        add({ ...voice, layer: 'melody', gain: own * gain }, moved)
      }
      return song
    },
    /** 화음의 계단을 순번으로 짚는다. `2+4`는 함께, `.`은 쉼, `-`는 앞의 음을 늘인다 */
    riff(voice: Voice, lines: Lines, shift = 0) {
      const notes: ScoreNote[] = []
      eachBar(lines, (pattern, bar) => {
        const steps = words(pattern)
        const size = beatsPerBar / steps.length
        for (const [i, step] of steps.entries()) {
          if (step === '.' || step === '-') continue
          let long = 1
          while (steps[i + long] === '-') long += 1
          const beat = bar * beatsPerBar + i * size
          const ladder = CHORDS[chordAt(beat)].steps
          const gain = i === 0 ? 1 : Number.isInteger(i * size) ? 0.82 : 0.68
          for (const each of step.split('+')) {
            const midi = (ladder[Number(each)] ?? ladder[0]) + shift
            // 옮겨서 너무 높아진 B♭과 E는 옥타브를 내린다
            const own = isAllowed(midi) ? midi : midi - 12
            notes.push({ beat, beats: long * size * 0.92, midi: own, gain })
          }
        }
      })
      add(voice, notes)
      return song
    },
    /** 싸움의 바닥. 달리는 줄과 옥타브 위의 줄이 같은 꼴을 켜고, 낮은 나팔이 마디마다 버틴다. `level`은 줄의 크기다 */
    gallop(lines: Lines, level = 1) {
      const horn = {
        instrument: 'horn',
        gain: 0.65,
        pan: -0.15,
        attack: 0.03,
        release: 0.25,
      } as const
      return song
        .riff({ instrument: 'spiccato', layer: 'battle', gain: 0.85 * level }, lines)
        .riff({ instrument: 'spiccato', layer: 'battle', gain: 1.1 * level, pan: 0.25 }, lines, 12)
        .riff(
          { ...horn, layer: 'battle' },
          lines.map(() => '0+4'),
        )
    },
    /** 북과 쇠. `X` 크게, `x` 보통, `o` 여리게, `.` 쉼 */
    hit(voice: Voice, lines: Lines) {
      const notes: ScoreNote[] = []
      eachBar(lines, (pattern, bar) => {
        const steps = [...pattern.replaceAll(/\s/g, '')]
        const size = beatsPerBar / steps.length
        for (const [i, step] of steps.entries()) {
          if (step === '.') continue
          const gain = step === 'X' ? 1 : step === 'x' ? 0.7 : 0.42
          notes.push({ beat: bar * beatsPerBar + i * size, beats: size, midi: 0, gain })
        }
      })
      add(voice, notes)
      return song
    },
    /** 꼭대기로 몰아가는 북. 마디의 구간마다 여리게 시작해 크게 끝난다. `split`은 한 박을 나누는 수다 */
    roll(voice: Voice, spans: readonly Span[], split = 4) {
      const notes = spans.flatMap(([from, to]) => {
        const count = Math.round((to - from) * beatsPerBar * split)
        return Array.from({ length: count }, (_, i): ScoreNote => {
          const accent = i % split === 0 ? 1 : 0.7
          const gain = accent * (0.15 + 0.85 * (i / count) ** 1.6)
          return { beat: from * beatsPerBar + i / split, beats: 1 / split, midi: 0, gain }
        })
      })
      add(voice, notes)
      return song
    },
    /** 마디의 머리에서 터지는 쇠판. 그 앞에서 부풀어 오른다 */
    burst(layer: LayerId, bars: readonly number[], gain = 1) {
      const early = (SWELL_SECONDS * bpm) / 60
      const at = (beat: number): ScoreNote => ({ beat, beats: 1, midi: 0, gain: 1 })
      const swells = bars.filter((bar) => bar * beatsPerBar >= early)
      const rise = swells.map((bar) => at(bar * beatsPerBar - early))
      add({ instrument: 'plateSwell', layer, gain: 0.55 * gain, pan: 0.1 }, rise)
      add(
        { instrument: 'plateCrash', layer, gain: 0.8 * gain },
        bars.map((bar) => at(bar * beatsPerBar)),
      )
      return song
    },
    /** 옥타브로 겹친 베이스. 같은 화음이 이어지면 다시 켜지 않고 늘인다. 가장 큰 것은 가운데 옥타브다 */
    ground(voice: Voice, on: readonly Span[] = everywhere) {
      const notes: ScoreNote[] = []
      const heard = spells.filter(({ bar }) => isOn(on, bar))
      for (const [i, { bar, beat, beats, chord }] of heard.entries()) {
        const isSame = (at: number, near: number) =>
          heard[at]?.chord === chord && heard[at]?.bar === near
        if (bar % 2 === 1 && isSame(i - 1, bar - 1)) continue
        const next = bar % 2 === 0 && isSame(i + 1, bar + 1) ? (heard[i + 1]?.beats ?? 0) : 0
        const [bottom, root, upper] = CHORDS[chord].low
        const size = { beat, beats: beats + next }
        notes.push({ ...size, midi: bottom, gain: 0.75 }, { ...size, midi: root, gain: 1 })
        notes.push({ ...size, midi: upper, gain: 0.6 })
      }
      add(voice, notes)
      return song
    },
    /** 위에 얹는 화음. 앞에서 가장 적게 움직이는 자리를 고른다. `low`~`high`는 음역이다 */
    pad(voice: Voice, { count = 3, low = 50, high = 65, on = everywhere } = {}) {
      const { instrument, layer, gain, pan = 0, ...manner } = voice
      const notes: ScoreNote[] = []
      const part: ScorePart = {
        ...{ instrument, layer, pan, ...MANNER[instrument], ...manner, notes },
        gain: gain * trim * (layer === 'peril' ? battle : 1),
      }
      parts.push(part)
      const settle = () => {
        let last = [0, 4, 8, 12].slice(0, count).map((up) => low + 2 + up)
        for (const { bar, beat, beats, chord } of spells) {
          if (!isOn(on, bar)) continue
          const cost = new Map<number, number>()
          for (let midi = low; midi <= high; midi++) {
            if (!chordTones(chord).includes(midi % 12) || !isAllowed(midi)) continue
            cost.set(midi, 4 * rub(midi, beat + lead * beatsPerBar, beats, part))
          }
          last = nearest(last, cost)
          const gain = bar % 4 === 0 ? 1 : 0.88
          for (const midi of last) notes.push(shape(layer, { beat, beats, midi, gain }))
        }
      }
      later.push({ rank: 0, settle })
      return song
    },
    /** peril의 큰 숨. 되풀이꼴로 적고, 다른 겹과 부딪는 음은 가까운 화음의 음으로 비킨다 */
    swell(voice: Omit<Voice, 'layer'> & { instrument: PitchedId }, pattern: string, shift = 0) {
      const floor = Math.max(36, (ROOTS[voice.instrument][0] ?? 0) - 3)
      const lines = frame.harmony.map(() => pattern)
      song.riff({ ...voice, layer: 'peril' }, lines, shift)
      const part = parts.pop()
      if (!part) return song
      const at = parts.push(part) - 1
      const settle = () => {
        const notes = part.notes.map((note) => {
          const chord = chordAt(note.beat - lead * beatsPerBar)
          let [best, least] = [note.midi, Number.POSITIVE_INFINITY]
          for (let midi = floor; midi <= Math.max(note.midi, floor) + 7; midi++) {
            if (!chordTones(chord).includes(midi % 12) || !isAllowed(midi)) continue
            const cost = 6 * rub(midi, note.beat, note.beats, part) + Math.abs(midi - note.midi)
            if (cost < least) [least, best] = [cost, midi]
          }
          return { ...note, midi: best }
        })
        parts[at] = { ...part, notes }
      }
      later.push({ rank: 1, settle })
      return song
    },
    /** 박은 쐐기마다 낮게 우는 종. `every`마디 가운데 그 음을 품은 화음에서 운다. 없으면 그 묶음은 쉰다 */
    wedges(every: number, gain = 1.3) {
      const bells = [
        ['wedgeOne', 45, 0, -0.35],
        ['wedgeTwo', 48, 0.5, 0.3],
        ['wedgeThree', 53, 0.75, 0],
      ] as const
      for (const [layer, midi, late, pan] of bells) {
        const notes: ScoreNote[] = []
        for (let start = 0; start < chords.length; start += every) {
          const beats = Array.from(
            { length: every },
            (_, i) => (start + i) * beatsPerBar + Math.floor(late * beatsPerBar),
          )
          const beat = beats.find((each) => chordTones(chordAt(each)).includes(midi % 12))
          if (beat !== undefined) notes.push({ beat, beats: beatsPerBar, midi, gain: 0.9 })
        }
        add({ instrument: 'ironBell', layer, gain, pan, wet: 0.7 }, notes)
      }
      return song
    },
    done(): Score {
      for (const { settle } of later.sort((a, b) => a.rank - b.rank)) settle()
      const clean = parts.map((part) => ({ ...part, notes: giveWay(part, parts) }))
      return { id, bpm, beatsPerBar, bars: lead + chords.length, loopTo, parts: clean }
    },
  }
  return song
}

/** 서로 3반음 넘게 떨어진 음 가운데 `last`에서 적게 움직이고 `cost`가 적은 묶음 */
function nearest(last: number[], cost: ReadonlyMap<number, number>): number[] {
  let best = last
  let least = Number.POSITIVE_INFINITY
  const pick = (chosen: number[], sum: number) => {
    if (chosen.length === last.length) {
      if (sum < least) [least, best] = [sum, chosen]
      return
    }
    const home = last[chosen.length] ?? 0
    for (const [midi, extra] of cost) {
      if (midi - (chosen.at(-1) ?? 0) < 3) continue
      pick([...chosen, midi], sum + extra + Math.abs(midi - home))
    }
  }
  pick([], 0)
  return best
}

/** 반음으로 부딪을 때 남는 차례. 가락이 먼저고 바탕이 다음이다 */
const claim = ({ layer }: ScorePart, { midi }: ScoreNote): number =>
  layer === 'melody' ? 3 : layer === 'base' ? (midi < 48 ? 4 : 2) : 1
/** 이보다 짧게 겹치는 것은 지나가는 음이다(박) */
export const PASSING = 0.25

/** 더 앞선 음과 반음으로 부딪는 음을 뺀다. 베이스와 가락은 언제나 남고 얹은 화음과 되풀이꼴이 비킨다 */
function giveWay(part: ScorePart, all: readonly ScorePart[]): ScoreNote[] {
  if (part.layer.startsWith('wedge')) return [...part.notes]
  return part.notes.filter((note) => {
    if (note.midi === 0) return true
    const own = claim(part, note)
    return !all.some(
      (other) =>
        !other.layer.startsWith('wedge') &&
        other.notes.some((each) => {
          if (each.midi === 0 || Math.abs(each.midi - note.midi) !== 1) return false
          const end = Math.min(note.beat + note.beats, each.beat + each.beats)
          if (end - Math.max(note.beat, each.beat) <= PASSING) return false
          const theirs = claim(other, each)
          return theirs > own || (theirs === own && each.midi < note.midi)
        }),
    )
  })
}
