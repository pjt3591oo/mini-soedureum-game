// 음악의 악기. 짧은 음 몇 개만 만들고 사이의 음은 재생 속도로 채운다(06의 15.1절).
// 바탕은 여럿이 함께 켜고 부는 합주다. 한 음 안에 조금씩 어긋난 여러 대를 겹쳐 두텁고 넓게 만든다.
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat, type RngState } from '../../shared/rng.ts'
import { bell } from './bell.ts'
import {
  addBody,
  addNoise,
  addPartials,
  addPluck,
  addShards,
  addSweep,
  addVoices,
  type Clip,
  type Curve,
  createWave,
  filterWave,
  finish,
  finishPair,
  glide,
  halfRate,
  mixInto,
  mono,
  SAMPLE_RATE,
  saturate,
  struck,
  type Wave,
} from './dsp.ts'

/**
 * 줄 합주 / 짧게 켜는 줄 / 어두운 나팔 무리 / 밝은 나팔 무리 / 남성 합창 / 여성 합창 /
 * 쇠줄 / 풀무 풍금 / 큰 종 / 작은 종
 */
export const PITCHED = [
  ...(['strings', 'spiccato', 'horn', 'brass', 'choirLow', 'choirHigh'] as const),
  ...(['wire', 'reed', 'ironBell', 'smallBell'] as const),
] as const
/** 큰북 / 가죽북 무리 / 작은 북 / 모루 / 사슬 / 쇳조각 / 부풀어 오르는 쇠판 / 터지는 쇠판 */
export const STRUCK = [
  ...(['bigDrum', 'warDrum', 'smallDrum', 'anvil', 'chain', 'scrap'] as const),
  ...(['plateSwell', 'plateCrash'] as const),
] as const
export type PitchedId = (typeof PITCHED)[number]
export type StruckId = (typeof STRUCK)[number]
export type InstrumentId = PitchedId | StruckId

/** 만들어 두는 음 하나. 북과 쇠는 `midi`가 0이다 */
export interface NoteRequest {
  instrument: InstrumentId
  midi: number
  take: number
}
export const noteKey = ({ instrument, midi, take }: NoteRequest): string =>
  `${instrument}/${midi}/${take}`

/** 악기마다 만들어 두는 음(MIDI). 악보의 음에서 가장 가까운 것을 3반음 안에서 옮겨 쓴다 */
export const ROOTS: Readonly<Record<PitchedId, readonly number[]>> = {
  strings: [26, 31, 36, 41, 46, 51, 56, 61, 67, 73],
  spiccato: [28, 33, 38, 43, 48, 53, 58, 63],
  horn: [32, 37, 42, 47, 52, 57, 62],
  brass: [38, 43, 48, 53, 58, 63],
  choirLow: [42, 47, 52, 57, 62],
  choirHigh: [57, 62, 67, 72],
  wire: [51, 57, 63, 69],
  reed: [45, 51, 57, 63],
  ironBell: [45, 50, 56],
  smallBell: [63, 69, 75],
}
/** 북과 쇠의 벌. 쇠판의 긴 울림은 한 번만 만든다 */
export const STRUCK_TAKES = 3
export const takesOf = (instrument: StruckId): number =>
  instrument === 'plateSwell' || instrument === 'plateCrash' ? 1 : STRUCK_TAKES

/** 모든 음. 제목 화면이 먼저 쓰는 악기부터다 */
export function noteRequests(): NoteRequest[] {
  const first = ['strings', 'horn', 'choirLow', 'bigDrum', 'brass', 'choirHigh', 'warDrum'] as const
  const all: readonly InstrumentId[] = [...new Set<InstrumentId>([...first, ...STRUCK, ...PITCHED])]
  return all.flatMap((instrument): NoteRequest[] =>
    isStruck(instrument)
      ? Array.from({ length: takesOf(instrument) }, (_, take) => ({ instrument, midi: 0, take }))
      : ROOTS[instrument].map((midi) => ({ instrument, midi, take: 0 })),
  )
}

export const hzOf = (midi: number): number => 440 * 2 ** ((midi - 69) / 12)

const flat =
  (value: number): Curve =>
  () =>
    value

const scaled =
  (size: number, curve: Curve): Curve =>
  (t) =>
    size * curve(t)

/** 이어 켜는 음의 크기. 악기끼리 같은 세기로 담아 악보의 `gain`이 곧 균형이 되게 한다 */
const HELD_RMS = 0.13
/** 되풀이가 시작하는 초, 이음매를 겹치는 초, 뒤에 남기는 초 */
const HOLD = { from: 0.4, seam: 0.3, spare: 0.04 }

/** 5 kHz 위가 없는 어두운 소리를 12 kHz로 담는다. `halfRate`의 자르는 높이는 속도에 비례한다 */
function quarterRate(clip: Clip): Clip {
  const { channels } = halfRate({ ...halfRate(clip), rate: SAMPLE_RATE })
  return { ...clip, rate: SAMPLE_RATE / 4, channels }
}

/** 이음매를 지운다. 구간의 끝에서 구간 바로 앞의 결로 옮겨 가므로 되돌아가는 자리의 파형이 이어진다 */
function closeLoop(out: Wave, from: number, span: number): void {
  const seam = Math.round(HOLD.seam * SAMPLE_RATE)
  // 두 결이 닮은 만큼 겹칠 때 커지므로 닮은 정도를 재어 세기를 고르게 한다
  let [both, left, right] = [0, 1e-9, 1e-9]
  for (let i = from - seam; i < from; i++) {
    both += out[i] * out[i + span]
    left += out[i] ** 2
    right += out[i + span] ** 2
  }
  const alike = Math.max(-0.9, both / Math.sqrt(left * right))
  for (let i = 0; i < seam; i++) {
    const turn = (0.5 * Math.PI * i) / seam
    const [near, far] = [Math.sin(turn), Math.cos(turn)]
    const at = from - seam + i
    out[at + span] = (near * out[at] + far * out[at + span]) / Math.sqrt(1 + 2 * alike * near * far)
  }
  for (let i = from + span; i < out.length; i++) out[i] = out[i - span]
}

interface Held {
  hz: number
  /** 되풀이의 길이쯤(초). 파장의 정수배로 맞춘다 */
  length: number
  /** 12 kHz로 담아도 되는 어두운 소리 */
  dark: boolean
  /** 한 줄이면 하나, 넓으면 둘 */
  sides: 1 | 2
}

/** 이어 켜는 음. 가운데 구간을 끝없이 되풀이할 수 있게 다듬는다 */
function held(
  { hz, length, dark, sides }: Held,
  draw: (waves: readonly Wave[], loop: number) => void,
): Clip {
  const loop = Math.round(length * hz) / hz
  const waves = Array.from({ length: sides }, () => createWave(HOLD.from + loop + HOLD.spare))
  draw(waves, loop)
  const from = Math.round(HOLD.from * SAMPLE_RATE)
  const span = Math.round(loop * SAMPLE_RATE)
  let power = 0
  for (const out of waves) {
    closeLoop(out, from, span)
    for (let i = from; i < from + span; i++) power += out[i] ** 2 / span / sides
  }
  const scale = HELD_RMS / Math.sqrt(power)
  for (const out of waves)
    for (let i = 0; i < out.length; i++) out[i] *= scale * Math.min(1, i / 48)
  const [left = createWave(0), right] = waves
  const clip: Clip = { rate: SAMPLE_RATE, channels: right ? [left, right] : [left] }
  return {
    ...(dark ? quarterRate(clip) : halfRate(clip)),
    hold: { from: HOLD.from, to: HOLD.from + loop },
  }
}

interface Crowd {
  hz: number
  loop: number
  /** 사람 수와 어긋난 폭(센트) */
  count: number
  cents: number
  /** 떨림의 폭(센트). 사람마다 빠르기와 때가 다르다 */
  sway: number
  cutoff: Curve
  hollow?: number
  /** 아래에서 음을 잡아 올리는 폭(반음의 몫) */
  scoop?: number
}

interface Member {
  /** 되풀이 한 번에 가운데 소리보다 몇 바퀴 더 도는가 */
  turns: number
  size: number
  shares: readonly number[]
}

/**
 * 시작하는 위상을 고르는 씨. 아무렇게나 겹치면 맥놀이가 한꺼번에 몰려, 되풀이마다 소리가 꺼졌다 커진다.
 * 여러 번 뽑아 바탕과 둘째·셋째 배음의 크기가 가장 고른 것을 쓴다. `addVoices`는 첫 난수를 위상으로 쓴다
 */
function settleCrowd(members: readonly Member[], salt: number): number[] {
  const sides = members[0]?.shares.length ?? 0
  let best: number[] = []
  let least = Number.POSITIVE_INFINITY
  for (let draw = 0; draw < 160; draw++) {
    const seeds = members.map((_, k) => hash('crowd', salt, draw, k))
    const phases = seeds.map((seed) => nextFloat(createRng(seed)))
    let swing = 0
    for (let side = 0; side < sides; side++) {
      for (const [harmonic, weight] of [
        [1, 1],
        [2, 0.6],
        [3, 0.35],
      ]) {
        let [low, high] = [Number.POSITIVE_INFINITY, 0]
        for (let step = 0; step < 32; step++) {
          let [re, im] = [0, 0]
          for (const [k, { turns, size, shares }] of members.entries()) {
            const angle = 2 * Math.PI * harmonic * ((phases[k] ?? 0) + (turns * step) / 32)
            re += size * (shares[side] ?? 0) * Math.cos(angle)
            im += size * (shares[side] ?? 0) * Math.sin(angle)
          }
          const power = re * re + im * im
          low = Math.min(low, power)
          high = Math.max(high, power)
        }
        swing += weight * Math.log(high / (low + 1e-6))
      }
    }
    if (swing < least) [least, best] = [swing, seeds]
  }
  return best
}

/**
 * 한 음을 함께 내는 여러 사람. 저마다 높이와 떨림이 다르고 왼쪽부터 오른쪽까지 늘어선다.
 * 어긋남과 떨림을 모두 되풀이의 길이에 맞춰, 두터운 맥놀이가 이음매에서 끊기지 않는다
 */
function addCrowd(waves: readonly Wave[], rng: RngState, crowd: Crowd): void {
  const { hz, loop, count, cents, sway, cutoff, hollow = 0, scoop = 0.012 } = crowd
  const members = Array.from({ length: count }, (_, k) => {
    const place = count > 1 ? (2 * k) / (count - 1) - 1 : 0
    // 어긋난 차례와 앉은 자리를 섞어 한쪽이 늘 높지 않게 한다
    const seat = count > 1 ? (2 * ((k * 3) % count)) / (count - 1) - 1 : 0
    const angle = (Math.PI / 4) * (1 + 0.65 * seat)
    return {
      turns: Math.round(place * cents * hz * 0.000578 * loop),
      size: 1 - 0.45 * Math.abs(place),
      shares: waves.length > 1 ? [Math.cos(angle), Math.sin(angle)] : [1],
    }
  })
  const seeds = settleCrowd(members, Math.floor(nextFloat(rng) * 1e9))
  for (const [k, { turns, size, shares }] of members.entries()) {
    const off = turns / loop
    const speed = (2 * Math.PI * Math.round((4.6 + 1.6 * nextFloat(rng)) * loop)) / loop
    const phase = 2 * Math.PI * nextFloat(rng)
    const depth = sway * 0.000578 * (0.6 + 0.8 * nextFloat(rng))
    const pitch: Curve = (t) =>
      (hz + off) * (1 + depth * Math.sin(speed * t + phase) - scoop * Math.max(0, 1 - t / 0.12))
    const one = createWave((waves[0]?.length ?? 0) / SAMPLE_RATE)
    const voice = { hz: pitch, gain: flat(size), cutoff, count: 1, hollow }
    addVoices(one, createRng(seeds[k] ?? 0), voice)
    for (const [side, out] of waves.entries()) mixInto(out, one, shares[side])
  }
}

type Spot = readonly [hz: number, q: number, gain: number]

/** 몸통이 붙잡는 높이를 덧댄다. `dry`는 거르지 않은 소리의 양이다 */
function resonate(out: Wave, spots: readonly Spot[], dry = 1) {
  const plain = out.slice()
  for (let i = 0; i < out.length; i++) out[i] *= dry
  for (const [hz, q, gain] of spots) {
    const wave = plain.slice()
    filterWave(wave, { hz: flat(hz), q, pass: 'band' })
    mixInto(out, wave, gain)
  }
}

/** 크기를 `size`에 맞춘다. 찌그러뜨리기 전에 쓴다 */
function level(out: Wave, size: number) {
  let power = 0
  for (const value of out) power += value * value
  const scale = size / Math.sqrt(power / out.length + 1e-12)
  for (let i = 0; i < out.length; i++) out[i] *= scale
}

/** 입의 모양. 남성은 "오", 여성은 "아"에 가깝다 */
const VOWELS = {
  low: [
    [430, 4, 1],
    [780, 5, 0.75],
    [2450, 5, 0.8],
  ],
  high: [
    [760, 3.5, 1],
    [1160, 5, 0.6],
    [2850, 5, 0.8],
  ],
} as const satisfies Record<string, readonly Spot[]>

function drawPitched(instrument: PitchedId, midi: number, rng: RngState): Clip {
  const hz = hzOf(midi)
  switch (instrument) {
    case 'strings': {
      const deep = midi < 50
      const size = { hz, length: deep ? 2.05 : 1.45, dark: deep, sides: 2 } as const
      return held(size, (waves, loop) => {
        const cutoff = deep ? 1500 + 6 * hz : 2900 + 4 * hz
        addCrowd(waves, rng, {
          ...{ hz, loop, count: 7, cents: deep ? 8 : 11, sway: deep ? 3 : 8 },
          cutoff: (t) => cutoff * (0.65 + 0.35 * Math.min(1, t / 0.3)),
        })
        for (const out of waves) {
          // 활털이 줄에 쓸리는 결
          addNoise(out, rng, { hz: flat(500 + 2 * hz), gain: flat(0.09), q: 0.8, pass: 'band' })
          resonate(out, [
            [150, 2.5, 0.35],
            [320, 3.5, 0.45],
            [620, 4, 0.4],
          ])
        }
      })
    }
    case 'spiccato': {
      // 여럿이 활을 던지듯 짧게 켠다. 달리는 되풀이꼴의 몸이다
      const out = createWave(0.75)
      for (const [k, bend] of [0.9955, 0.998, 1, 1.0022, 1.0048].entries()) {
        const at = 0.004 * k * nextFloat(rng)
        const gain = scaled(0.4, struck(0.007, 0.75))
        const cutoff = glide(4200 + 8 * hz, 800 + 3 * hz, 0.25)
        addVoices(out, rng, { hz: flat(hz * bend), gain, cutoff, count: 1, at })
      }
      addNoise(out, rng, {
        hz: flat(900),
        gain: scaled(0.5, struck(0.002, 0.06)),
        q: 0.8,
        pass: 'band',
      })
      resonate(out, [
        [130, 2.5, 0.5],
        [290, 3, 0.45],
      ])
      saturate(out, 1.3, 0.1)
      return halfRate(mono(finish(out, { peakDb: -6, lowCut: 30, fadeOut: 0.25 })))
    }
    case 'horn':
      return held({ hz, length: 1.9, dark: true, sides: 1 }, ([out], loop) => {
        if (!out) return
        const cutoff: Curve = (t) => (560 + 3 * hz) * (0.5 + 0.6 * Math.min(1, t / 0.28))
        addCrowd([out], rng, { hz, loop, count: 4, cents: 7, sway: 2.5, cutoff, scoop: 0.02 })
        level(out, 0.3)
        saturate(out, 1.4, 0.3)
        resonate(out, [
          [230, 2.5, 0.45],
          [480, 3, 0.35],
        ])
      })
    case 'brass':
      return held({ hz, length: 1.1, dark: false, sides: 1 }, ([out], loop) => {
        if (!out) return
        // 숨이 차면서 쇠가 찢어질 듯 밝아진다
        const cutoff: Curve = (t) => (2300 + 8 * hz) * (0.35 + 0.75 * Math.min(1, t / 0.14))
        addCrowd([out], rng, { hz, loop, count: 5, cents: 10, sway: 3, cutoff, scoop: 0.025 })
        level(out, 0.42)
        saturate(out, 2.2, 0.25)
        resonate(out, [
          [260, 2, 0.4],
          [560, 2.5, 0.4],
          [1250, 2.5, 0.6],
          [2200, 2.5, 0.35],
        ])
        filterWave(out, { hz: flat(5200), pass: 'low' })
      })
    case 'choirLow':
    case 'choirHigh': {
      const low = instrument === 'choirLow'
      const size = { hz, length: low ? 1.8 : 1.35, dark: low, sides: 2 } as const
      return held(size, (waves, loop) => {
        const cutoff = flat(low ? 2400 + 5 * hz : 3800 + 3 * hz)
        const crowd = { hz, loop, count: low ? 6 : 7, cents: 15, sway: low ? 13 : 19, scoop: 0.03 }
        addCrowd(waves, rng, { ...crowd, cutoff })
        for (const out of waves) {
          // 목마다 새는 숨
          addNoise(out, rng, { hz: flat(1400), gain: flat(0.14), q: 0.7, pass: 'band' })
          resonate(out, low ? VOWELS.low : VOWELS.high, 0.22)
        }
      })
    }
    case 'reed':
      return held({ hz, length: 1.4, dark: true, sides: 1 }, ([out], loop) => {
        if (!out) return
        const cutoff: Curve = (t) => (700 + 2.6 * hz) * (0.6 + 0.4 * Math.min(1, t / 0.12))
        addCrowd([out], rng, { hz, loop, count: 3, cents: 8, sway: 0, cutoff, hollow: 0.55 })
        const below = { hz: flat(hz / 2), gain: flat(0.5), count: 1, hollow: 1 }
        addVoices(out, rng, { ...below, cutoff: flat(300 + hz) })
        // 풀무의 바람이 샌다
        addNoise(out, rng, { hz: flat(560), gain: flat(0.18), q: 0.7, pass: 'band' })
        resonate(out, [
          [430, 3, 0.3],
          [900, 4, 0.3],
        ])
      })
    case 'wire': {
      // 굵은 쇠줄 두 가닥을 뼈로 뜯는다. 낮은 줄일수록 오래 운다
      const out = createWave(1.5)
      const decay = 3.2 * (110 / hz) ** 0.35
      addPluck(out, rng, { hz, gain: 0.8, decay, bright: 0.26 })
      addPluck(out, rng, { hz: hz * 1.0022, gain: 0.5, decay: decay * 0.8, bright: 0.2, at: 0.006 })
      // 고리에 넣은 잡음에 따라 바탕음의 크기가 달라지므로 아래 세 울림을 받친다
      addPartials(out, [
        { hz, gain: 0.26, decay: decay * 0.8 },
        { hz: 2 * hz, gain: 0.15, decay: decay * 0.55 },
        { hz: 3.003 * hz, gain: 0.07, decay: decay * 0.35 },
      ])
      const nail = scaled(0.4, struck(0.001, 0.025))
      addNoise(out, rng, { hz: flat(1300), gain: nail, q: 1.2, pass: 'band' })
      addBody(out, rng, { material: 'plate', hz: 172, gain: 0.1, decay: 0.14, bright: 0.3 })
      filterWave(out, { hz: glide(2200, 700 + 1.4 * hz, 0.35), pass: 'low' })
      saturate(out, 1.2)
      return halfRate(mono(finish(out, { peakDb: -6, lowCut: 30, fadeOut: 0.7 })))
    }
    case 'ironBell': {
      // 금 간 종의 조각. 맥놀이가 느리다
      const out = createWave(3.2)
      const body = { material: 'bell', hz, gain: 1, decay: 6, damp: 0.8, bright: 0.72 } as const
      addBody(out, rng, { ...body, contact: 0.004, jitter: 0.003 })
      addPartials(out, bell(hz, 0.35, 5, 0.6, 0.25))
      addNoise(out, rng, { hz: flat(1100), gain: struck(0.001, 0.05), q: 1, pass: 'band' })
      // 아래 옥타브가 음높이를 덮지 않게 던다
      filterWave(out, { hz: flat(0.95 * hz), q: 0.9, pass: 'high' })
      return quarterRate(mono(finish(out, { peakDb: -6, lowCut: 30, fadeOut: 1.6 })))
    }
    case 'smallBell': {
      const out = createWave(2.4)
      const body = { material: 'bell', hz, gain: 1, decay: 3.4, damp: 0.9, bright: 0.36 } as const
      addBody(out, rng, { ...body, contact: 0.0025, jitter: 0.002 })
      addPartials(out, bell(hz, 0.25, 3, 0.9, 0.12))
      filterWave(out, { hz: flat(0.9 * hz), q: 0.9, pass: 'high' })
      return quarterRate(mono(finish(out, { peakDb: -6, fadeOut: 1.1 })))
    }
  }
}

/** 큰 쇠판을 천으로 싼 채로 문지르듯 울린 소리. 좌우를 따로 그려 넓다 */
function drawPlates(rng: RngState, seconds: number, decay: number): [Wave, Wave] {
  const side = (): Wave => {
    const out = createWave(seconds)
    for (const hz of [96, 187, 371, 560, 830]) {
      const body = { material: 'plate', hz, gain: 0.4, decay, damp: 0.35 } as const
      addBody(out, rng, { ...body, bright: 0.85, contact: 0.002, jitter: 0.045 })
    }
    addNoise(out, rng, {
      ...{ hz: glide(3000, 1100, seconds), gain: scaled(2.4, struck(0.004, 0.8 * decay)) },
      ...{ q: 0.6, pass: 'band' },
    })
    filterWave(out, { hz: glide(5200, 1600, seconds), pass: 'low' })
    return out
  }
  return [side(), side()]
}

/** 부풀어 오르는 쇠판이 꼭대기에 닿는 초. 악보가 이만큼 앞서 친다 */
export const SWELL_SECONDS = 2.4

function drawStruck(instrument: StruckId, take: number, rng: RngState): Clip {
  // 벌마다 때린 자리와 세기가 다르다
  const lean = 1 + 0.035 * (take - 1)
  switch (instrument) {
    case 'bigDrum': {
      const out = createWave(1.7)
      const low = 52 * lean
      addSweep(out, { hz: glide(2.1 * low, low, 0.08), gain: struck(0.002, 1.4), edge: 0.35 })
      addBody(out, rng, {
        ...{ material: 'drum', hz: 1.3 * low, gain: 0.7, decay: 1, bright: 0.55 },
        ...{ contact: 0.007, jitter: 0.02 },
      })
      addNoise(out, rng, { hz: flat(620), gain: struck(0.001, 0.07), q: 0.8, pass: 'band' })
      addNoise(out, rng, { hz: flat(170), gain: struck(0.004, 0.45), q: 0.7, pass: 'low' })
      return quarterRate(mono(finish(out, { peakDb: -5, drive: 3, lowCut: 28, fadeOut: 0.5 })))
    }
    case 'warDrum': {
      // 가죽북 여섯이 한꺼번에. 손마다 조금 늦고 자리가 다르다
      const waves = [createWave(1.1), createWave(1.1)] as const
      for (let k = 0; k < 6; k++) {
        const one = createWave(1.1)
        const low = (74 + 11 * ((k * 5) % 6)) * lean
        const at = k === 0 ? 0 : 0.016 * nextFloat(rng)
        addSweep(one, { hz: glide(1.7 * low, low, 0.05), gain: struck(0.002, 0.6), edge: 0.3, at })
        addBody(one, rng, {
          ...{ material: 'drum', hz: 1.35 * low, gain: 0.7, decay: 0.55, bright: 0.6 },
          ...{ contact: 0.004, jitter: 0.04, at },
        })
        addNoise(one, rng, { hz: flat(850), gain: struck(0.001, 0.06), q: 0.8, pass: 'band', at })
        const angle = (Math.PI / 4) * (1 + 0.8 * (0.4 * k - 1))
        mixInto(waves[0], one, Math.cos(angle))
        mixInto(waves[1], one, Math.sin(angle))
      }
      const [left, right] = waves
      return halfRate(finishPair(left, right, { peakDb: -5, drive: 2.8, lowCut: 34, fadeOut: 0.3 }))
    }
    case 'plateSwell': {
      // 때린 쇠판을 거꾸로 돌리면 고요에서 부풀어 오른다
      const [left, right] = drawPlates(rng, SWELL_SECONDS, 3.4)
      const turned = (wave: Wave): Wave => {
        const out = createWave(SWELL_SECONDS + 0.2)
        out.set(wave.toReversed())
        // 꼭대기 뒤는 짧게 사그라진다. 끊긴 자국은 터지는 쇠판이 덮는다
        for (let i = 0; i < out.length - wave.length; i++) {
          out[wave.length + i] = (wave[i] ?? 0) * (1 - i / (out.length - wave.length)) ** 2
        }
        return out
      }
      return quarterRate(finishPair(turned(left), turned(right), { peakDb: -6, fadeOut: 0.1 }))
    }
    case 'plateCrash': {
      const [left, right] = drawPlates(rng, 2.5, 3)
      for (const out of [left, right]) {
        addSweep(out, { hz: glide(120, 48, 0.09), gain: scaled(1.6, struck(0.003, 0.9)) })
      }
      return halfRate(finishPair(left, right, { peakDb: -5, drive: 1.2, fadeOut: 1.2 }))
    }
    case 'smallDrum': {
      const out = createWave(0.55)
      const low = 128 * lean
      addSweep(out, { hz: glide(1.6 * low, low, 0.04), gain: struck(0.001, 0.32), edge: 0.3 })
      addBody(out, rng, {
        ...{ material: 'drum', hz: 1.3 * low, gain: 0.7, decay: 0.34, bright: 0.55 },
        ...{ contact: 0.003, jitter: 0.03 },
      })
      addNoise(out, rng, { hz: flat(1100), gain: struck(0.001, 0.07), q: 0.9, pass: 'band' })
      return thin(out, { peakDb: -6, drive: 1.1, fadeOut: 0.15 })
    }
    case 'anvil': {
      // A4의 막대. 높은 울림은 빨리 죽여 타격음의 자리를 비운다
      const out = createWave(1)
      addBody(out, rng, {
        ...{ material: 'bar', hz: 440, gain: 1, decay: 0.95, damp: 1.1, bright: 0.72 },
        ...{ contact: 0.0012, jitter: 0.004 },
      })
      addBody(out, rng, { material: 'plate', hz: 146.8 * lean, gain: 0.5, decay: 0.3, bright: 0.4 })
      addNoise(out, rng, { hz: flat(1500), gain: struck(0.0008, 0.03), q: 1, pass: 'band' })
      addSweep(out, { hz: glide(150, 70, 0.05), gain: struck(0.002, 0.2) })
      return thin(out, { peakDb: -6, drive: 0.9, fadeOut: 0.35 })
    }
    case 'chain': {
      const out = createWave(0.8)
      // 고리들이 어긋나게 부딪힌다. 사이는 갈수록 벌어진다
      const beats = [
        [0, 0.045, 0.083, 0.19, 0.31],
        [0, 0.03, 0.11, 0.15, 0.36],
        [0, 0.062, 0.1, 0.24, 0.27],
      ][take % 3]
      for (const [i, at] of beats.entries()) {
        addBody(out, rng, {
          ...{ material: 'bar', hz: 330 * (1 + 0.23 * ((i * 2 + take) % 4)), gain: 0.8 ** i },
          ...{ decay: 0.16, damp: 0.7, bright: 0.4, contact: 0.002, jitter: 0.03, at },
        })
        const click = { hz: flat(1700), gain: struck(0.0008, 0.025), q: 1.2, pass: 'band' } as const
        addNoise(out, rng, { ...click, at })
      }
      addNoise(out, rng, { hz: flat(420), gain: struck(0.004, 0.2), q: 0.8, pass: 'band' })
      return thin(out, { peakDb: -6, fadeOut: 0.25 })
    }
    case 'scrap': {
      const out = createWave(0.9)
      const plate = { material: 'plate', hz: 176 * lean ** 3, decay: 0.55, bright: 0.45 } as const
      addBody(out, rng, { ...plate, gain: 1, contact: 0.004, jitter: 0.05 })
      addShards(out, rng, { count: 5, spread: 0.4, hz: 620, gain: 0.12, decay: 0.14 })
      addNoise(out, rng, {
        hz: glide(900, 300, 0.4),
        gain: struck(0.01, 0.4),
        q: 0.9,
        pass: 'band',
      })
      filterWave(out, { hz: flat(2600), pass: 'low' })
      return thin(out, { peakDb: -6, fadeOut: 0.3 })
    }
  }
}

/** 한 줄짜리 때림의 끝맺음 */
const thin = (out: Wave, options: Parameters<typeof finish>[1]): Clip =>
  halfRate(mono(finish(out, options)))

export const isStruck = (instrument: InstrumentId): instrument is StruckId =>
  (STRUCK as readonly string[]).includes(instrument)

/** 음 하나. 높은 결이 없어 24 kHz나 12 kHz로 담는다 */
export function renderNote(note: NoteRequest): Clip {
  const rng = createRng(hash(noteKey(note)))
  const { instrument, midi, take } = note
  return isStruck(instrument)
    ? drawStruck(instrument, take, rng)
    : drawPitched(instrument, midi, rng)
}
