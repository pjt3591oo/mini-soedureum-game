// 큐마다의 파형(02의 15.2절). 때린 소리는 때림, 몸통, 꼬리, 낮은 힘의 네 겹이다. 열기가 오를수록 길고 밝다.
import {
  type CueVariant,
  HIT_NOTES,
  isJobKind,
  isUniqueKind,
  takeKey,
} from '../../data/soundCues.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { hash } from '../../shared/hash.ts'
import type { HeadId, HeatBand, Medium } from '../../shared/ids.ts'
import { createRng, nextFloat, type RngState } from '../../shared/rng.ts'
import {
  about,
  addDebris,
  addDent,
  addForce,
  addSparks,
  addStrike,
  between,
  clearLow,
  finishAround,
  placeAt,
  thicken,
  waver,
} from './battleLayers.ts'
import { bell } from './bell.ts'
import { weightStrike } from './delveCues.ts'
import {
  addBody,
  addNoise,
  addPartials,
  addSweep,
  addVoices,
  type Clip,
  createLoop,
  createWave,
  finish,
  finishLoop,
  finishPair,
  glide,
  halfRate,
  type Material,
  mixInto,
  mono,
  SAMPLE_RATE,
  saturate,
  struck,
  type Wave,
  widen,
} from './dsp.ts'
import { goodUse, skillStrike } from './growCues.ts'
import { jobBlow, jobSkillStrike } from './jobCues.ts'
import { renderPlaceCue } from './placeCues.ts'
import { uniqueStrike } from './uniqueCues.ts'

type Variant<C extends CueVariant['cue']> = Extract<CueVariant, { cue: C }>

const BAND: Record<HeatBand, number> = { black: 0, red: 1, yellow: 2, white: 3 }

/**
 * 메머리마다의 몸집. `click`은 닿는 소리의 높이, `contact`는 닿아 있는 밀리초, `force`는 낮은 힘,
 * `slab`과 `dull`은 메머리 자신이 우는 높이(Hz)와 크기, `more`는 더 긴 초, `second`는 두 번째 머리가 뒤따르는 초다
 */
const HEAD_BODY: Record<
  HeadId,
  Record<'click' | 'contact' | 'force' | 'slab' | 'dull' | 'more' | 'second', number>
> = {
  'head.broad': {
    click: 0.8,
    contact: 2.6,
    force: 1.1,
    slab: 172,
    dull: 0.75,
    more: 0.018,
    second: 0,
  },
  'head.pick': { click: 1.25, contact: 1, force: 0.85, slab: 268, dull: 1, more: 0, second: 0 },
  'head.twin': {
    click: 1.05,
    contact: 1.7,
    force: 0.9,
    slab: 214,
    dull: 0.8,
    more: -0.012,
    second: 0.024,
  },
}

/** 약공격의 최고값(dB). 달궈질수록 몸통이 두꺼워져 커진다. 강공격에 자리를 남기려고 최고값은 조금만 올린다 */
const LIGHT_PEAKS = [-8.8, -8.7, -7.8, -7.25]
/** 약공격에서 쿵이 박히고 쩡이 서기까지의 초 */
const CLANG_AT = 0.009

/**
 * 무거운 쇠망치가 박힌다. 낮은 쿵이 먼저 서고 달군 막대의 쩡이 뒤따라 음을 정한다.
 * 식은 쇠는 짧고 둔하게, 백열은 길고 밝게 울며 불티가 튄다
 */
function lightHit({ note, band, head, critical }: Variant<'cue.lightHit'>, rng: RngState) {
  const heat = BAND[band]
  const { click, contact, force, slab, dull, more, second } = HEAD_BODY[head]
  const hz = HIT_NOTES[note]
  const out = createWave(0.245 + 0.045 * heat + more)
  const decay = 0.2 + 0.09 * heat
  // 높은 음도 낮은 음과 같은 크기로 서게 한다
  const lift = (hz / HIT_NOTES[0]) ** 0.8
  // 쿵. 다음 타와 큰북에 자리를 내주려고 90 ms 안에 비킨다. 벌마다 떨어지는 폭이 다르다
  const thud = (gain: number, at: number) => {
    addStrike(out, rng, {
      hz: about(rng, (1050 + 260 * heat) * click, 0.18),
      ...{ gain: gain * (1.3 + 0.25 * heat), ms: 11 + 1.5 * heat, at },
    })
    addForce(out, {
      ...{ from: about(rng, 205, 0.12), to: about(rng, 70, 0.1), at },
      ...{ gain: gain * force, decay: 0.15 },
    })
    // 메머리와 맞은 쇠가 함께 내는 둔한 덩이. 벌마다 가장 크게 달라진다
    addBody(out, rng, {
      ...{ material: 'plate', hz: about(rng, slab, 0.12), gain: about(rng, dull, 0.3) * gain, at },
      ...{ decay: 0.11, damp: 0.5, bright: 0.4, contact: contact / 1000, jitter: 0.03 },
    })
  }
  thud(1, 0)
  if (second > 0) thud(0.6, about(rng, second, 0.12))
  // 쩡. 음을 정하는 막대와 그 한 옥타브 아래의 몸통
  addBody(out, rng, {
    ...{ material: 'bar', hz, gain: 1.2 * lift, decay, at: CLANG_AT },
    ...{ damp: 0.8, bright: 0.4 + 0.1 * heat, jitter: 0.004 },
    // 닿는 때가 음의 한 주기보다 길면 음이 울리지 않는다
    contact: Math.min(contact / 1000, 0.7 / hz),
  })
  addBody(out, rng, {
    ...{ material: 'bar', hz: hz / 2, gain: 0.7 * lift, decay: 0.75 * decay, at: CLANG_AT },
    ...{ damp: 1, bright: 0.2, contact: 0.003, jitter: 0.004 },
  })
  if (second === 0) {
    // 메가 튕기며 두 번 더 떤다. 간격이 줄고 여려진다
    let [at, gap, left] = [CLANG_AT, about(rng, 0.034, 0.2), 0.34]
    for (let i = 0; i < 2; i++) {
      at += gap
      addStrike(out, rng, { hz: about(rng, 1100 * click, 0.2), gain: left, ms: 9, at })
      addBody(out, rng, {
        ...{ material: 'plate', hz: about(rng, 1.3 * slab, 0.12), gain: left, decay: 0.06, at },
        ...{ damp: 0.5, bright: 0.45, contact: contact / 1000, jitter: 0.03 },
      })
      gap *= between(rng, 0.5, 0.75)
      left *= between(rng, 0.4, 0.65)
    }
  }
  // 달궈질수록 종의 옥타브가 서고 맥놀이가 낀다
  const ring = 0.18 + 0.15 * heat
  addPartials(out, [
    { hz: hz * 2, gain: ring, decay: 0.8 * decay, at: CLANG_AT },
    { hz: hz * 2 + 5, gain: 0.5 * ring, decay: 0.8 * decay, at: CLANG_AT },
    { hz: hz * 3.01, gain: 0.09 * heat, decay: 0.5 * decay, at: CLANG_AT },
    { hz: hz * 4.17, gain: 0.06 * heat, decay: 0.35 * decay, at: CLANG_AT },
  ])
  if (heat > 0) {
    addSparks([out], rng, {
      ...{ count: 2 + 5 * heat, from: 0.016, spread: 0.1 + 0.05 * heat },
      ...{ hz: 4200, gain: 0.26 + 0.1 * heat },
    })
  }
  if (critical) {
    // 금이 간다. 쪼개지는 때림 셋과 튀는 조각
    for (const at of [0.008, 0.028, 0.057]) {
      const late = about(rng, at, 0.2)
      addStrike(out, rng, { hz: 1900, gain: 2 - 14 * at, ms: 8, at: late })
    }
    addDebris([out], rng, { count: 10, from: 0.02, spread: 0.13, hz: 620, gain: 0.8, decay: 0.06 })
    addPartials(out, bell(hz, 0.5, 0.5, 7, 0.5, CLANG_AT))
  }
  thicken([out], 0.45 + 0.05 * heat)
  return halve(
    finish(out, {
      peakDb: critical ? -5.1 : LIGHT_PEAKS[heat],
      ...{ drive: 2.2 + 0.25 * heat, lowCut: 50, fadeOut: 0.05 },
    }),
  )
}

/** 닿는 소리와 무게가 실리기까지의 틈(초). 짧은 빈자리가 뒤의 힘을 더 크게 느끼게 한다 */
const HUSH = 0.014

/** 무거운 것이 닿는 순간의 짧은 딱. 뒤에 `HUSH`만큼 비고 나서 몸이 온다 */
const addTouch = (out: Wave, rng: RngState, gain: number) =>
  addStrike(out, rng, { hz: 1100, gain, ms: 2.5 })

/** 틈을 두고 낮은 큰 종을 북이 밀어 친다. 돌 부스러기가 흩어지고 맥놀이가 느리게 흔들린다 */
function heavyHit({ note, band }: Variant<'cue.heavyHit'>, rng: RngState): Clip {
  const heat = BAND[band]
  const hz = HIT_NOTES[note] / 4
  const out = createWave(0.98 + 0.12 * heat)
  const decay = 1.25 + 0.3 * heat
  const bright = 0.36 + 0.09 * heat
  const at = HUSH
  addTouch(out, rng, 1.6)
  addStrike(out, rng, { hz: 1050 + 170 * heat, gain: 3, ms: 14, at })
  addStrike(out, rng, { hz: 460, gain: 3.6, ms: 32, at })
  addBody(out, rng, {
    ...{ material: 'bell', hz: hz * 2, gain: 1.6, decay, damp: 0.75, bright },
    ...{ contact: 0.003, jitter: 0.004, at },
  })
  // 작은 스피커에서도 종으로 들리게 한 옥타브 위를 받친다. 두 맥놀이의 빠르기가 달라 흔들림이 고르지 않다
  addPartials(out, bell(hz * 2, 0.5, decay, 2.3, bright, at))
  addPartials(out, bell(hz * 4, 3.4, 0.7 * decay, 3.7, bright + 0.1, at))
  // 금 간 판이 처음에만 덜컹인다
  addBody(out, rng, {
    ...{ material: 'plate', hz: about(rng, 205, 0.05), gain: 1.9, decay: 0.2 },
    ...{ damp: 0.5, bright: 0.42, contact: 0.002, jitter: 0.03, at },
  })
  addBody(out, rng, {
    ...{ material: 'drum', hz: about(rng, 66, 0.04), gain: 1, decay: 0.42 },
    ...{ damp: 0.7, bright: 0.45, contact: 0.004, jitter: 0.02, at },
  })
  addForce(out, {
    ...{ from: 165, to: about(rng, 49, 0.08), gain: 1.7, decay: 0.62, hold: 0.07, drive: 3, at },
  })
  addDebris([out], rng, {
    ...{ count: 9 + 2 * heat, from: 0.06, spread: 0.36, hz: 330, gain: 0.7, decay: 0.055 },
    material: 'drum',
  })
  addNoise(out, rng, {
    hz: glide(620, 150, 0.4),
    gain: (t) => 1.1 * struck(0.02, 0.6)(t),
    ...{ q: 0.7, pass: 'low', at },
  })
  if (heat > 0) {
    const flame = waver(rng, 1.4, 17, 0.7)
    addNoise(out, rng, {
      hz: glide(850, 340, 0.4),
      gain: (t) => 0.4 * heat * struck(0.015, 0.7)(t) * flame(t),
      ...{ q: 0.8, pass: 'band', at },
    })
  }
  thicken([out], 0.8 + 0.08 * heat, 1000)
  clearLow([out], 0.2)
  // 가장 낮은 음은 같은 최고값에서도 더 크게 들려 담금을 넘본다
  const peakDb = -4.9 + 0.4 * heat + Math.min(0.5, 0.25 * note)
  return halve(finish(out, { peakDb, drive: 3.4, fadeOut: 0.2, lowCut: 34 }))
}

/**
 * 샘플 속도를 반으로 줄인다. 거르개가 앞으로 번진 만큼 머리를 다시 0에 붙이고,
 * 거르며 튀어나온 봉우리는 처음의 최고값 아래로 둥글린다.
 * 10 kHz 위가 없는 소리에 쓴다
 */
function halve(made: Wave | Clip): Clip {
  const whole = 'channels' in made ? made : mono(made)
  const clip = halfRate(whole)
  for (const side of clip.channels) for (let i = 0; i < 8; i++) side[i] *= i / 8
  let top = 1e-9
  for (const side of whole.channels) for (const value of side) top = Math.max(top, Math.abs(value))
  for (const side of clip.channels) {
    for (let i = 0; i < side.length; i++) {
      const over = Math.abs(side[i]) / top - 0.8
      if (over > 0) side[i] = Math.sign(side[i]) * top * (0.8 + 0.2 * Math.tanh(over / 0.2))
    }
  }
  return clip
}

/** 공기를 가른다. 두 대역의 바람이 어긋나 지나고, 음이 없어 빗나감이 적중과 갈린다 */
function swoosh({ kind }: Variant<'cue.swoosh'>, rng: RngState) {
  const [length, low, top, peakDb] = (
    {
      light: [0.18, 300, 1250, -15.4],
      heavy: [0.3, 170, 760, -14.1],
      roll: [0.28, 210, 720, -15],
      // 풀무가 뿜는 것은 낮고 굵고, 추는 길게 돌고, 끌날은 짧고 가늘다
      jet: [0.27, 150, 620, -14.2],
      jetHeavy: [0.3, 120, 520, -14],
      chain: [0.29, 150, 640, -14.4],
      chainHeavy: [0.3, 110, 480, -14],
      edge: [0.12, 420, 1500, -15.8],
      edgeHeavy: [0.2, 260, 1100, -14.4],
    } as const
  )[kind]
  const out = createWave(length)
  const gust = (from: number, until: number, hz: number, wide: number, gain: number, q: number) => {
    const span = until - from
    const rough = waver(rng, span, 45, 0.45)
    const peak = between(rng, 0.42, 0.62)
    const wind = createWave(span)
    addNoise(wind, rng, {
      // 다가올 때 오르고 지나가며 처진다
      hz: (t) => hz + wide * Math.sin(Math.PI * Math.min(1, t / span) ** (0.7 / peak)) ** 2,
      gain: (t) => gain * rough(t) * Math.sin(Math.PI * (t / span) ** (0.7 / peak)) ** 2,
      ...{ q, pass: 'band' },
    })
    mixInto(out, wind, 1, from)
  }
  gust(0, 0.8 * length, low, 0.55 * top, 1, 0.9)
  gust(0.22 * length, length, 1.7 * low, about(rng, top, 0.12), 0.75, 1.5)
  if (kind === 'heavy' || kind === 'chain' || kind === 'chainHeavy') {
    // 자루가 휘감는 낮은 맴돌이
    const whirl = glide(190, 96, length)
    addSweep(out, { hz: whirl, gain: (t) => 0.13 * Math.sin((Math.PI * t) / length) ** 2, edge: 1 })
  }
  if (kind === 'roll') {
    // 가죽이 바닥에 눌리고 옷자락이 펄럭인다
    for (const at of [0.03, 0.115, 0.175]) {
      const flap = createWave(0.05)
      addNoise(flap, rng, {
        hz: glide(900, 320, 0.03),
        gain: struck(0.006, 0.05),
        ...{ q: 0.8, pass: 'band' },
      })
      mixInto(out, flap, between(rng, 0.6, 1.1), about(rng, at, 0.15))
    }
    addBody(out, rng, {
      ...{ material: 'drum', hz: 118, gain: 0.13, decay: 0.11, bright: 0.4, contact: 0.006 },
      at: 0.09,
    })
  }
  return finish(out, {
    peakDb,
    lowCut: kind === 'light' || kind === 'edge' ? 130 : 75,
    fadeOut: 0.04,
  })
}

/** 울림이 없는 두꺼운 판. 깨지면 찢기고 조각이 떨어진다 */
function shieldBlock({ broken }: Variant<'cue.shieldBlock'>, rng: RngState) {
  const out = createWave(broken ? 0.32 : 0.16)
  addStrike(out, rng, { hz: 780, gain: 2, ms: 12 })
  for (const [hz, gain, decay] of [
    [168, 1.4, 0.1],
    // 약공격의 D4와 F4 사이라 때린 음으로 들리지 않는다
    [320, 2.1, 0.09],
  ]) {
    addBody(out, rng, {
      ...{ material: 'plate', hz: about(rng, hz, 0.05), gain, decay },
      ...{ damp: 0.35, bright: 0.5, contact: 0.0025, jitter: 0.03 },
    })
  }
  // 배음이 어긋난 짧은 '깡'. 전투 음악 위로 막혔다는 것을 알린다
  addBody(out, rng, {
    ...{ material: 'plate', hz: about(rng, 930, 0.05), gain: 3.5, decay: 0.08 },
    ...{ damp: 0.5, bright: 0.35, contact: 0.0009, jitter: 0.03 },
  })
  addForce(out, { from: 185, to: about(rng, 74, 0.1), gain: 0.95, decay: broken ? 0.2 : 0.13 })
  if (broken) {
    // 찢김은 톱니처럼 걸렸다 풀리는 잡음이다
    const snag = waver(rng, 0.2, 140, 1)
    addNoise(out, rng, {
      hz: glide(1400, 380, 0.16),
      gain: (t) => (t < 0.18 ? 2.6 * snag(t) ** 2 * (1 - t / 0.18) : 0),
      ...{ q: 1, pass: 'band', at: 0.012 },
    })
    addDent(out, rng, { hz: 300, drop: 0.55, fall: 0.12, gain: 0.5, decay: 0.22, at: 0.01 })
    addDebris([out], rng, { count: 11, from: 0.09, spread: 0.17, hz: 390, gain: 0.8, decay: 0.1 })
  }
  thicken([out], 0.7, 1200)
  return finish(out, { peakDb: broken ? -6.1 : -6.4, drive: 3.8, lowCut: 55, fadeOut: 0.05 })
}

/** 불길이 확 붙고 달군 막대가 두 음을 오른다 */
function heatBandUp({ band }: Variant<'cue.heatBandUp'>, rng: RngState) {
  const step = BAND[band]
  const out = createWave(0.32 + 0.04 * step)
  const [low, high] = [
    [293.66, 440],
    [349.23, 587.33],
    [440, 698.46],
  ][step - 1]
  for (const [hz, gain, at] of [
    [low, 0.9, 0.02],
    [high, 1.35, 0.095],
  ]) {
    addBody(out, rng, {
      ...{ material: 'bar', hz, gain, at, decay: 0.24 + 0.05 * step },
      ...{ damp: 0.8, bright: 0.3 + 0.07 * step, contact: 0.0013, jitter: 0.003 },
    })
    addPartials(out, [{ hz: hz * 2, gain: 0.3 * gain, decay: 0.2, at }])
  }
  // 불길이 확 붙으며 공기를 민다
  addForce(out, { from: 130, to: 84, gain: 0.22 + 0.05 * step, decay: 0.26, at: 0.012 })
  const flame = waver(rng, 0.5, 26, 0.65)
  addNoise(out, rng, {
    hz: (t) => 300 + (560 + 200 * step) * Math.sin(Math.PI * Math.min(1, t / 0.3)) ** 2,
    gain: (t) => 0.95 * Math.min(1, t / 0.05) * struck(0.001, 0.55)(t) * flame(t),
    ...{ q: 1.2, pass: 'band' },
  })
  addSparks([out], rng, { count: 5 * step, from: 0.05, spread: 0.22, hz: 2600, gain: 0.2 })
  return finish(out, { peakDb: -14.2 + step * 0.7, drive: 2, lowCut: 70, fadeOut: 0.08 })
}

/** 뚜껑이 세 번 들썩이고 김이 뿜으며 높은 D의 종이 선다 */
function boilStart(rng: RngState) {
  const core = createWave(0.78)
  const sides = [createWave(0.78), createWave(0.78)] as const
  for (const [at, gain, hz, side] of [
    [0, 1, 262, -0.5],
    [0.068, 0.7, 318, 0.55],
    [0.117, 0.85, 235, -0.2],
  ]) {
    const lid = createWave(0.16)
    addStrike(lid, rng, { hz: 1900, gain: 2.2, ms: 7 })
    addBody(lid, rng, {
      ...{ material: 'plate', hz, gain: 1, decay: 0.13, damp: 0.6, bright: 0.6 },
      ...{ contact: 0.001, jitter: 0.025 },
    })
    placeAt(sides, lid, side, gain, at)
  }
  addForce(core, { from: 200, to: 78, gain: 0.9, decay: 0.2 })
  const [strike, tail] = [0.165, 1.1]
  addBody(core, rng, {
    ...{ material: 'bell', hz: 1174.66, gain: 1, decay: tail, damp: 0.8, bright: 0.3 },
    ...{ contact: 0.0012, jitter: 0.002, at: strike },
  })
  addPartials(core, bell(587.33, 1.15, tail, 6, 0.5, strike))
  // 큰 솥이 함께 운다
  addBody(core, rng, {
    ...{ material: 'bell', hz: 293.66, gain: 0.6, decay: 0.9, damp: 0.8, bright: 0.3 },
    ...{ contact: 0.003, jitter: 0.003, at: strike },
  })
  addForce(core, { from: 170, to: 73, gain: 0.45, decay: 0.3, at: strike })
  addPartials(core, [{ hz: 1181, gain: 0.4, decay: tail, at: strike }])
  for (const out of sides) {
    const spit = waver(rng, 0.8, 30, 0.5)
    addNoise(out, rng, {
      hz: glide(1100, 3400, 0.3),
      gain: (t) => 1.2 * Math.min(1, t / 0.05) * struck(0.001, 0.9)(t) * spit(t),
      ...{ q: 0.8, pass: 'band', at: 0.09 },
    })
  }
  return finishAround(widen(core, rng, 0.35), sides, {
    peakDb: -5.1,
    press: 0.35,
    drive: 2.4,
    lowCut: 60,
    fadeOut: 0.18,
  })
}

/** 고리의 끝을 넘은 꼬리가 머리로 돌아오게 얹는다 */
function mixAround(loop: Wave, piece: Wave, gain: number, at: number) {
  const start = Math.round(at * SAMPLE_RATE)
  for (let i = 0; i < piece.length; i++) loop[(start + i) % loop.length] += gain * piece[i]
}

/** 끓는 거품과 떨리는 뚜껑. 1초의 고리이고 조이는 것은 재생 속도로 한다 */
function boilTighten(rng: RngState) {
  // 솥 안의 눌린 김. 반음으로 부딪는 두 리드가 뚜껑 밑에서 버틴다
  const out = createLoop(1, 0.2, { peakDb: -8, lowCut: 120 }, (long) => {
    const press = waver(rng, 1.2, 9, 0.45)
    for (const hz of [293.66, 311.13]) {
      addVoices(long, rng, {
        ...{ hz: () => hz, gain: (t) => 0.5 * press(t), cutoff: () => 1500 },
        ...{ count: 2, cents: 6, hollow: 0.6 },
      })
    }
    addNoise(long, rng, {
      hz: (t) => 1500 + 500 * press(t),
      gain: (t) => 0.55 * press(t),
      ...{ q: 1.4, pass: 'band' },
    })
  })
  // 뚜껑은 여섯 번 남짓 떤다. 간격과 크기가 고르지 않다
  for (const [at, gain, hz] of [
    [0.03, 1, 590],
    [0.17, 0.6, 655],
    [0.29, 0.8, 560],
    [0.47, 1, 610],
    [0.6, 0.5, 680],
    [0.7, 0.75, 575],
    [0.86, 0.85, 635],
  ]) {
    const lid = createWave(0.1)
    addStrike(lid, rng, { hz: 1700, gain: 1.2, ms: 5 })
    addBody(lid, rng, {
      ...{ material: 'plate', hz, gain: 0.8, decay: 0.085, damp: 0.5, bright: 0.5 },
      ...{ contact: 0.001, jitter: 0.02 },
    })
    mixAround(out, lid, 0.34 * gain, at)
  }
  for (let i = 0; i < 16; i++) {
    mixAround(out, bubble(rng, 260, 620), between(rng, 0.1, 0.24), nextFloat(rng))
  }
  // 봉우리를 눌러 여린 데서도 이어 들리게 한다
  saturate(out, 2.6)
  return halfRate(mono(finishLoop(out, -10)), true)
}

/** 김이 새고 쇠가 식으며 처진다. 아쉬움만 남긴다 */
function fizzle(rng: RngState) {
  const length = 0.95
  const out = createWave(length)
  const leak = waver(rng, length, 24, 0.8)
  const fade = (t: number) => Math.min(1, t / 0.012) * (1 - t / length) ** 1.5
  addNoise(out, rng, {
    hz: glide(1500, 200, 0.6),
    gain: (t) => 1.5 * fade(t) * leak(t),
    ...{ q: 0.9, pass: 'band' },
  })
  // 좁은 틈으로 새는 숨이 음을 처뜨린다
  addNoise(out, rng, {
    hz: glide(420, 120, 0.7),
    gain: (t) => 1.8 * fade(t),
    ...{ q: 14, pass: 'band' },
  })
  addDent(out, rng, { hz: 236, drop: 0.5, fall: 0.5, gain: 0.5, decay: 0.75 })
  addBody(out, rng, {
    ...{ material: 'drum', hz: 104, gain: 0.6, decay: 0.2, bright: 0.45, contact: 0.005 },
  })
  addForce(out, { from: 140, to: 62, gain: 0.55, decay: 0.3 })
  addDebris([out], rng, {
    ...{ count: 6, from: 0.25, spread: 0.5, hz: 620, gain: 0.3, decay: 0.06 },
    material: 'bar',
  })
  return finish(out, { peakDb: -9.2, drive: 1.6, lowCut: 60, fadeOut: 0.2 })
}

/** 증기는 쿵이 선 뒤에 터진다 */
const STEAM_AT = HUSH + 0.03

/** 매질마다 증기의 높이와 결이 다르다. 어둡게 끝난다 */
const STEAM: Record<Medium, { top: number; end: number; gain: number; rough: number }> = {
  water: { top: 4600, end: 380, gain: 1.15, rough: 0.35 },
  oil: { top: 2900, end: 210, gain: 1.75, rough: 0.8 },
  ash: { top: 3700, end: 270, gain: 1.4, rough: 0.55 },
}

/**
 * 이 게임에서 가장 큰 소리. 닿고, 잠깐 비고, 꽂는 쿵, 좌우로 터지는 증기, 매질의 결, 식는 쇠의 틱틱이 차례로 온다.
 * 완전 담금은 D의 종 셋이 증기를 뚫는다
 */
function quench({ stage, medium, perfect }: Variant<'cue.quench'>, rng: RngState): Clip {
  const length = perfect ? 1.9 : 0.95 + 0.18 * stage
  const core = createWave(length)
  const sides = [createWave(length), createWave(length)] as const
  const hit = createWave(length)
  plunge(hit, rng, stage)
  // 완전 담금은 증기와 종도 커진다. 쿵이 그 사이에서 밀리지 않게 함께 키운다
  mixInto(core, hit, perfect ? 2.7 : 1)
  // 증기. 밝은 겹이 시원함을, 낮은 겹이 부피를 맡는다. 좌우가 따로 끓어 넓다
  const { top, end, gain, rough } = STEAM[medium]
  const press = (0.85 + 0.12 * stage) * (perfect ? 1.5 : 1)
  for (const out of sides) {
    // 쿵이 먼저 서고 증기가 뒤따라 터진다. 한 번 숨을 고르고 다시 뿜는 때가 좌우에서 다르다
    const again = about(rng, 0.3 * length, 0.2)
    const surge = (t: number) => (t < again ? 0 : struck(0.06, 0.9 * length)(t - again))
    const steam = (t: number) =>
      struck(0.045, 1.15 * length)(t) + 0.55 * surge(t) + 0.1 * Math.max(0, 1 - t / length)
    const churn = waver(rng, length, 28, rough)
    const billow = waver(rng, length, 9, 0.6)
    addNoise(out, rng, {
      hz: (t) => glide(top, end * 1.6, length * 0.6)(t) * (1 + 0.8 * surge(t)),
      gain: (t) => 8.2 * gain * press * steam(t) * churn(t),
      ...{ q: 0.65, pass: 'band', at: STEAM_AT },
    })
    // 좁은 틈으로 뿜는 쉿 소리가 매질의 높이를 가른다
    addNoise(out, rng, {
      hz: (t) => glide(0.45 * top, 1.2 * end, length * 0.8)(t) * (0.8 + 0.4 * billow(t)),
      gain: (t) => 4.4 * gain * press * steam(t),
      ...{ q: 5, pass: 'band', at: STEAM_AT },
    })
    addNoise(out, rng, {
      hz: glide(900, 0.6 * end, length * 0.6),
      gain: (t) => 4.2 * gain * press * steam(t) * billow(t),
      ...{ q: 0.7, pass: 'low', at: STEAM_AT },
    })
  }
  mediumTail(sides, rng, medium, stage, length)
  // 식는 쇠가 오그라들며 틱틱거린다
  addDebris(sides, rng, {
    ...{ count: 5 + 2 * stage, from: 0.3 * length, spread: 0.55 * length },
    ...{ hz: 800, gain: 0.7, decay: 0.07, material: 'bar' },
  })
  if (perfect) {
    // 쿵이 먼저 제 크기로 서고 종은 그 뒤에 들어온다. 함께 치면 종이 낮은 힘을 밀어낸다
    for (const [hz, size, at] of [
      [73.42, 1.2, 0.085],
      [146.83, 1.1, 0.085],
      [293.66, 2.8, 0.1],
      [587.33, 3.6, 0.12],
    ]) {
      addBody(core, rng, {
        ...{ material: 'bell', hz, gain: size, decay: 2.6, damp: 0.6, bright: 0.5 },
        ...{ contact: 0.0015, jitter: 0.003, at },
      })
      addPartials(core, bell(hz, 0.45 * size, 2.6, 2 + hz / 200, 0.5, at))
    }
  }
  return halve(
    finishAround([core, core], sides, {
      peakDb: perfect ? -2.05 : -4 + 0.6 * stage,
      ...{ press: 0.4, lowUntil: 0.32 + 0.05 * stage },
      ...{ drive: perfect ? 5 : 2.5 + 0.3 * stage, lowCut: 34, fadeOut: 0.3 },
    }),
  )
}

/** 달군 메를 꽂는 순간. 북과 떨어지는 힘, 짧게 우는 막대 */
function plunge(out: Wave, rng: RngState, stage: number) {
  const at = HUSH
  addTouch(out, rng, 2.4)
  addStrike(out, rng, { hz: 1150, gain: 3.4, ms: 14, at })
  addStrike(out, rng, { hz: 380, gain: 4, ms: 40, at })
  addBody(out, rng, {
    ...{ material: 'bar', hz: 146.83, gain: 1.2 + 0.2 * stage, decay: 0.6 },
    ...{ bright: 0.45, contact: 0.002, jitter: 0.004, at },
  })
  // 메를 받은 큰 통이 배를 울린다
  addBody(out, rng, {
    ...{ material: 'plate', hz: about(rng, 188, 0.04), gain: 1.5, decay: 0.3, at },
    ...{ damp: 0.6, bright: 0.4, contact: 0.003, jitter: 0.03 },
  })
  addBody(out, rng, {
    ...{ material: 'drum', hz: 62, gain: 1.6, decay: 0.5, bright: 0.45, contact: 0.004, at },
  })
  addForce(out, {
    ...{ from: 210, to: 46, gain: 2.9, decay: 0.7 + 0.08 * stage, hold: 0.06 + 0.02 * stage },
    ...{ drive: 3.2, at },
  })
}

/** 물은 거품, 기름은 튀는 불티와 으르렁이는 불길, 재는 마른 알갱이 */
function mediumTail(
  sides: readonly [Wave, Wave],
  rng: RngState,
  medium: Medium,
  stage: number,
  length: number,
) {
  if (medium === 'water') {
    for (let i = 0; i < 14 + 7 * stage; i++) {
      const at = 0.07 + (length - 0.25) * nextFloat(rng) ** 1.3
      placeAt(sides, bubble(rng, 180, 900), between(rng, -0.9, 0.9), between(rng, 0.6, 1.8), at)
    }
    return
  }
  const oil = medium === 'oil'
  addSparks(sides, rng, {
    ...{ count: (oil ? 26 : 40) + 12 * stage, from: 0.03, spread: 0.8 * length },
    ...{ hz: oil ? 3000 : 1900, gain: oil ? 4.5 : 2.6, ms: oil ? 4 : 6 },
  })
  if (!oil) return
  for (const out of sides) {
    const flame = waver(rng, length, 19, 0.85)
    addNoise(out, rng, {
      hz: () => 330,
      gain: (t) => 2 * Math.min(1, t / 0.09) * Math.max(0, 1 - t / length) ** 1.3 * flame(t),
      ...{ q: 0.8, pass: 'band' },
    })
  }
}

/** 거품 하나. 작을수록 높고, 터지며 음이 솟는다 */
function bubble(rng: RngState, low: number, high: number): Wave {
  const from = low * (high / low) ** nextFloat(rng)
  const span = Math.min(0.085, 26 / from)
  const drop = createWave(span)
  addSweep(drop, {
    hz: glide(from, from * between(rng, 1.3, 1.9), span),
    gain: (t) => struck(0.003, 1.3 * span)(t) * (1 - t / span),
    edge: 0.3,
  })
  return drop
}

/** 부족은 둔한 북, 잠김은 자물쇠 두 번, 빈 병은 속이 빈 쇠컵이다. 셋이 귀로 갈려야 한다 */
function denied({ reason }: Variant<'cue.denied'>, rng: RngState) {
  if (reason === 'low') {
    const out = createWave(0.17)
    addStrike(out, rng, { hz: 700, gain: 1, ms: 12 })
    addBody(out, rng, {
      ...{ material: 'drum', hz: 128, gain: 0.65, decay: 0.15, bright: 0.5, contact: 0.004 },
    })
    addBody(out, rng, {
      ...{ material: 'plate', hz: 262, gain: 1.3, decay: 0.09, bright: 0.4, contact: 0.003 },
    })
    // 전투 음악에 묻히지 않게 북통이 한 번 툭 받친다
    addBody(out, rng, {
      ...{ material: 'drum', hz: 470, gain: 2.4, decay: 0.08, bright: 0.5, contact: 0.0015 },
    })
    return finish(out, { peakDb: -10.2, drive: 3, lowCut: 95, fadeOut: 0.05 })
  }
  if (reason === 'locked') {
    const out = createWave(0.2)
    for (const [at, hz, gain] of [
      [0, 455, 0.8],
      [0.088, 368, 1],
    ]) {
      addStrike(out, rng, { hz: 1350, gain: 1.3 * gain, ms: 7, at })
      addBody(out, rng, {
        ...{ material: 'plate', hz, gain, decay: 0.05, damp: 0.4, bright: 0.55, at },
        ...{ contact: 0.0008, jitter: 0.02 },
      })
    }
    return finish(out, { peakDb: -11, drive: 2.2, lowCut: 120 })
  }
  const out = createWave(0.24)
  addStrike(out, rng, { hz: 1700, gain: 0.8, ms: 6 })
  addBody(out, rng, {
    ...{ material: 'bell', hz: 880, gain: 1, decay: 0.24, damp: 0.7, bright: 0.45 },
    ...{ contact: 0.001, jitter: 0.02 },
  })
  addNoise(out, rng, {
    hz: () => 760,
    gain: (t) => 1.2 * struck(0.01, 0.16)(t),
    ...{ q: 7, pass: 'band' },
  })
  return finish(out, { peakDb: -11.5, drive: 1.6, lowCut: 200, fadeOut: 0.07 })
}

/** 도형마다의 높이. 원은 한 덩이로, 부채꼴은 쓸리듯, 띠는 곧고 높게 오른다 */
const TELEGRAPH_TOP = { circle: 700, sector: 620, lane: 830 } as const

/**
 * 쇠가 끌리며 커지고 오른다. 끊기는 순간이 맞는 순간이라 꼬리를 두지 않는다. 음계 밖에서 미끄러져 종과 갈린다.
 * 원은 종의 아가리를 문지르고, 부채꼴은 판을 긁고, 띠는 줄을 켠다. 보스는 낮고 크다
 */
function telegraph({ ticks, shape, boss }: Variant<'cue.telegraph'>, rng: RngState) {
  const length = ticks / TICKS_PER_SEC
  const out = createWave(length)
  const swell = (t: number) => 0.1 + 0.9 * (t / length) ** 1.7
  const low = boss ? 0.72 : 1
  const rise = glide(215 * low, TELEGRAPH_TOP[shape] * low, length)
  const rub = waver(rng, length, 32, 0.35)
  // 거친 결은 끝으로 갈수록 가라앉아 가장 큰 때가 끝에 온다
  const rough = (t: number) => rub(t) + (1 - rub(t)) * (t / length) ** 2
  // 맞는 순간으로 갈수록 빨라지는 떨림. 마지막 봉우리가 꼭 맞는 순간에 선다
  const crest = length - 0.024
  const haste = (t: number) => 5 * (t - crest) + (6.5 * (t * t - crest * crest)) / length
  const pulse = (t: number) => (0.74 + 0.26 * Math.cos(2 * Math.PI * haste(t))) * rough(t)
  // 어긋난 톱니들이 서로 지우는 때에도 오르는 음이 끊기지 않게 받친다
  addSweep(out, { hz: rise, gain: (t) => (boss ? 0.8 : 0.4) * swell(t) * pulse(t), edge: 1.1 })
  if (shape === 'circle') {
    addVoices(out, rng, {
      ...{ hz: rise, gain: (t) => 0.55 * swell(t) * pulse(t), cutoff: (t) => 3 * rise(t) },
      ...{ count: 3, cents: 14, hollow: 0.85 },
    })
    // 문질린 종의 배음은 잡음이 좁게 우는 소리다
    for (const [ratio, gain] of [
      [1, 1.1],
      [1.506, 0.9],
      [2.662, 0.8],
    ]) {
      addNoise(out, rng, {
        hz: (t) => ratio * rise(t),
        gain: (t) => gain * swell(t) * pulse(t),
        ...{ q: 16, pass: 'band' },
      })
    }
  } else if (shape === 'sector') {
    addVoices(out, rng, {
      ...{ hz: rise, gain: (t) => 1.1 * swell(t) * pulse(t), cutoff: (t) => 2.5 * rise(t) },
      ...{ count: 3, cents: 20 },
    })
    // 걸렸다 풀리는 긁힘이 갈수록 촘촘해진다
    let snag = 0
    let grip = 1
    addNoise(out, rng, {
      hz: (t) => 2.4 * rise(t),
      gain: (t) => {
        snag += (34 + (60 * t) / length) / SAMPLE_RATE
        if (snag >= 1) {
          snag -= 1
          grip = 1 - 0.5 * Math.abs(Math.sin(977 * t))
        }
        return 2 * grip * swell(t) * Math.min(1, snag * 8) * (1 - snag) ** 1.4
      },
      ...{ q: 1.8, pass: 'band' },
    })
  } else {
    addVoices(out, rng, {
      ...{ hz: rise, gain: (t) => swell(t) * pulse(t), cutoff: (t) => 700 + 2.2 * rise(t) },
      ...{ count: 3, cents: 13, q: 1.3 },
    })
    addNoise(out, rng, {
      hz: (t) => 2 * rise(t),
      gain: (t) => 0.5 * swell(t),
      ...{ q: 3, pass: 'band' },
    })
  }
  if (boss) {
    addVoices(out, rng, {
      ...{ hz: (t) => 0.5 * rise(t), gain: (t) => 0.55 * swell(t) * rough(t), cutoff: () => 520 },
      ...{ count: 3, cents: 12 },
    })
  }
  return halve(
    finish(out, {
      peakDb: boss ? -8.6 : -9.8,
      ...{ drive: 1.5, lowCut: boss ? 90 : 130, fadeOut: 0.012 },
    }),
  )
}

/** 작은 종이 맑게 서고 바람이 좌우로 물러난다 */
function perfectDodge(rng: RngState): Clip {
  const length = 0.62
  const core = createWave(length)
  const sides = [createWave(length), createWave(length)] as const
  addStrike(core, rng, { hz: 1600, gain: 0.8, ms: 7 })
  // 낮은 종이 바닥을 받치고 비껴간 무게가 공기를 누른다
  addBody(core, rng, {
    ...{ material: 'bell', hz: 293.66, gain: 0.45, decay: 0.8, damp: 0.8, bright: 0.35 },
    ...{ contact: 0.003, jitter: 0.003 },
  })
  addForce(core, { from: 150, to: 74, gain: 0.35, decay: 0.24 })
  addBody(core, rng, {
    ...{ material: 'bell', hz: 1174.66, gain: 0.95, decay: 0.95, damp: 0.8, bright: 0.3 },
    ...{ contact: 0.0009, jitter: 0.002 },
  })
  addPartials(core, [
    { hz: 1178.5, gain: 0.35, decay: 0.9 },
    { hz: 587.33, gain: 0.75, decay: 0.8 },
    { hz: 880, gain: 0.4, decay: 0.5, at: 0.035 },
  ])
  for (const out of sides) {
    const rough = waver(rng, length, 30, 0.5)
    addNoise(out, rng, {
      hz: glide(2100, 330, 0.42),
      gain: (t) => 1.2 * Math.min(1, 0.2 + t / 0.05) * struck(0.001, 0.75)(t) * rough(t),
      ...{ q: 1, pass: 'band' },
    })
  }
  return finishAround(widen(core, rng, 0.15), sides, {
    peakDb: -7,
    press: 0.3,
    drive: 1.8,
    lowCut: 90,
    fadeOut: 0.18,
  })
}

/** 우그러지는 쇠판과 눌린 가죽. 음이 처지고 거칠어 내 타격의 맑은 종과 갈린다 */
function playerHurt({ heavy }: Variant<'cue.playerHurt'>, rng: RngState) {
  const out = createWave(heavy ? 0.46 : 0.29)
  const decay = heavy ? 0.36 : 0.22
  addStrike(out, rng, { hz: 900, gain: 2.2, ms: 14 })
  addDent(out, rng, { hz: heavy ? 255 : 320, drop: 0.42, fall: 0.13, gain: 1.8, decay })
  addBody(out, rng, {
    ...{ material: 'plate', hz: about(rng, 268, 0.08), gain: 1, decay: 0.12 },
    ...{ damp: 0.4, bright: 0.5, contact: 0.002, jitter: 0.04 },
  })
  addNoise(out, rng, {
    hz: glide(1300, 190, 0.1),
    gain: (t) => 2.2 * struck(0.0015, 0.13)(t),
    ...{ q: 0.7, pass: 'low' },
  })
  addForce(out, {
    ...{ from: 170, to: heavy ? 50 : 66, gain: heavy ? 1.2 : 1.1 },
    ...{ decay: heavy ? 0.5 : 0.26, hold: heavy ? 0.03 : 0 },
  })
  if (heavy) {
    addDent(out, rng, { hz: 190, drop: 0.6, fall: 0.1, gain: 0.45, decay: 0.2, at: 0.06 })
    addDebris([out], rng, { count: 6, from: 0.1, spread: 0.2, hz: 480, gain: 0.45, decay: 0.07 })
  }
  thicken([out], 0.5)
  return finish(out, { peakDb: heavy ? -4.3 : -5.6, drive: 2.6, lowCut: 42, fadeOut: 0.07 })
}

/** 가죽북으로 뛰는 심장. 1초에 두 번 치고 고리의 양 끝은 조용하다 */
function lowHealth(rng: RngState) {
  const out = createWave(1)
  for (const [at, gain, hz] of [
    [0.02, 1, 76],
    [0.27, 0.6, 87],
  ]) {
    addBody(out, rng, {
      ...{ material: 'drum', hz, gain, at, decay: 0.34 },
      ...{ damp: 0.7, bright: 0.75, contact: 0.006, jitter: 0.01 },
    })
    addForce(out, { from: 118, to: 62, gain: 1.5 * gain, decay: 0.32, drive: 3.4, at })
    addNoise(out, rng, {
      hz: () => 240,
      gain: (t) => 1.6 * gain * struck(0.008, 0.12)(t),
      ...{ q: 0.8, pass: 'low', at },
    })
  }
  return halve(finish(out, { peakDb: -14.1, drive: 1.8, lowCut: 45, fadeOut: 0.25 }))
}

/** 닿고 비었다가 돌이 세 번 쩍 갈라지고 낮게 무너지며 조각이 좌우로 흩어진다 */
function execute(rng: RngState): Clip {
  const length = 0.8
  const core = createWave(length)
  const sides = [createWave(length), createWave(length)] as const
  for (const [at, gain, hz] of [
    [HUSH, 1, 214],
    [0.066, 0.6, 268],
    [0.139, 0.8, 176],
  ]) {
    const late = at === HUSH ? at : about(rng, at, 0.1)
    addStrike(core, rng, { hz: 1700, gain: 15 * gain, ms: 20, at: late })
    // 돌은 울리지 않는다. 판의 높은 비율을 아주 짧게 끊어 쓴다
    addBody(core, rng, {
      ...{ material: 'plate', hz: about(rng, hz, 0.08), gain: 3.6 * gain, decay: 0.09 },
      ...{ damp: 0.3, bright: 0.55, contact: 0.0012, jitter: 0.05, at: late },
    })
  }
  addTouch(core, rng, 2.6)
  addForce(core, { from: 190, to: 46, gain: 2.4, decay: 0.75, hold: 0.09, drive: 3.2, at: HUSH })
  const grind = waver(rng, length, 38, 0.9)
  addNoise(core, rng, {
    hz: glide(560, 110, 0.5),
    gain: (t) => 2 * struck(0.04, 0.75)(t) * grind(t),
    ...{ q: 0.7, pass: 'low', at: 0.1 },
  })
  addDebris(sides, rng, {
    ...{ count: 26, from: 0.06, spread: 0.52, hz: 520, gain: 2.2, decay: 0.05, bright: 0.6 },
  })
  addSparks(sides, rng, { count: 34, from: 0.03, spread: 0.6, hz: 1500, gain: 4, ms: 7 })
  return finishAround(widen(core, rng, 0.4), sides, {
    peakDb: -4.2,
    press: 0.6,
    drive: 3,
    lowCut: 36,
    fadeOut: 0.16,
  })
}

/** 매질마다의 바닥. 물은 젖어 울리고, 기름은 끈끈해 먹먹하고, 재는 바로 죽는다 */
const FLOOR: Record<Medium, { hz: number; decay: number; bright: number; bounces: number }> = {
  water: { hz: 520, decay: 0.2, bright: 0.6, bounces: 4 },
  oil: { hz: 330, decay: 0.1, bright: 0.4, bounces: 2 },
  ash: { hz: 430, decay: 0.065, bright: 0.55, bounces: 3 },
}

/** 크기가 다른 쇳조각이 떨어져 튄다. 큰 것이 먼저 닿고 작은 것이 오래 구른다 */
function sloughFall({ medium }: Variant<'cue.sloughFall'>, rng: RngState) {
  const out = createWave(0.85)
  const { hz, decay, bright, bounces } = FLOOR[medium]
  for (let piece = 0; piece < 7; piece++) {
    const size = 1 - 0.11 * piece
    const pitch = about(rng, (0.42 * hz) / size ** 1.9, 0.12)
    let at = piece === 0 ? 0 : 0.02 + 0.05 * piece * between(rng, 0.4, 1.3)
    let gap = between(rng, 0.09, 0.17)
    let force = size
    for (let hop = 0; hop < bounces && at < 0.7; hop++) {
      const clank = createWave(1.05 * decay)
      addStrike(clank, rng, { hz: 1150, gain: 0.8, ms: 6 })
      addBody(clank, rng, {
        ...{ material: 'plate', hz: about(rng, pitch, 0.02), gain: 1, decay, damp: 0.5, bright },
        ...{ contact: 0.0015, jitter: 0.02 },
      })
      mixInto(out, clank, 0.8 * force, at)
      at += gap
      gap *= between(rng, 0.45, 0.7)
      force *= between(rng, 0.35, 0.6)
    }
  }
  addForce(out, { from: 190, to: 82, gain: 0.75, decay: 0.2 })
  if (medium === 'water') {
    for (let i = 0; i < 9; i++) {
      mixInto(out, bubble(rng, 260, 800), between(rng, 0.2, 0.6), between(rng, 0.03, 0.6))
    }
  }
  const [dust, hold] = { water: [0.7, 0.25], oil: [0.8, 0.2], ash: [1.6, 0.55] }[medium]
  addNoise(out, rng, {
    hz: glide(medium === 'oil' ? 700 : 1300, 320, 0.3),
    gain: (t) => dust * struck(0.004, hold)(t),
    ...{ q: 0.8, pass: 'band' },
  })
  return halve(finish(out, { peakDb: -10.6, drive: 2, lowCut: 65, fadeOut: 0.15 }))
}

/** 무거운 쇠가 돌바닥을 북처럼 울리고 돌가루가 뒤따른다 */
function heavyLanding({ size }: { size: 'small' | 'large' }, rng: RngState) {
  const large = size === 'large'
  const length = large ? 0.85 : 0.5
  const out = createWave(length)
  // 큰 것은 발이 닿고 나서 몸이 내려앉는다
  const at = large ? HUSH : 0
  if (large) addTouch(out, rng, 1.8)
  addStrike(out, rng, { hz: large ? 620 : 850, gain: 3.2, ms: 16, at })
  addBody(out, rng, {
    ...{ material: 'drum', hz: about(rng, large ? 54 : 82, 0.05), gain: 1.5 },
    ...{ decay: large ? 0.5 : 0.28, bright: 0.6, contact: 0.004, jitter: 0.02, at },
  })
  addBody(out, rng, {
    ...{ material: 'plate', hz: about(rng, large ? 148 : 190, 0.05), gain: 1.5, decay: 0.24 },
    ...{ damp: 0.6, bright: 0.45, contact: 0.003, jitter: 0.03, at },
  })
  addForce(out, {
    ...{ from: large ? 145 : 175, to: about(rng, large ? 44 : 62, 0.1), gain: 1.9, at },
    ...{ decay: large ? 0.8 : 0.34, hold: large ? 0.08 : 0.02, drive: 3.4 },
  })
  const dust = waver(rng, length, 30, 0.7)
  addNoise(out, rng, {
    hz: glide(780, 220, 0.6 * length),
    gain: (t) => 2 * struck(0.025, 0.95 * length)(t) * dust(t),
    ...{ q: 0.7, pass: 'low', at },
  })
  addSparks([out], rng, {
    ...{ count: large ? 30 : 15, from: 0.05, spread: 0.7 * length, hz: 900, gain: 1.1, ms: 8 },
  })
  thicken([out], 0.6)
  return halve(finish(out, { peakDb: large ? -5.1 : -7, drive: 2.6, lowCut: 32, fadeOut: 0.15 }))
}

/**
 * 몰아치기의 쇳울림. 큰 종의 낮은 배음만 남겨 땅에서 운다.
 * 때리는 소리와 겹치므로 맑은 윗배음을 덜고 울림쇠보다 조금 여리게 둔다
 */
function toll(rng: RngState) {
  const length = 1.08
  const out = createWave(length)
  addStrike(out, rng, { hz: 620, gain: 1.6, ms: 20 })
  addForce(out, { from: 130, to: 52, gain: 1.25, decay: 0.6, hold: 0.04 })
  addBody(out, rng, {
    ...{ material: 'bell', hz: 110, gain: 0.9, decay: 1.3, damp: 0.8, bright: 0.3 },
    ...{ contact: 0.004, jitter: 0.004 },
  })
  addPartials(out, bell(110, 0.8, 1.5, 1.9, 0.22))
  addPartials(out, bell(164.81, 0.3, 1.1, 2.6, 0.15))
  const rough = waver(rng, length, 14, 0.5)
  addNoise(out, rng, {
    hz: glide(620, 150, 0.6 * length),
    gain: (t) => 1.3 * Math.min(1, t / 0.09) * struck(0.001, 0.9)(t) * rough(t),
    ...{ q: 0.7, pass: 'low' },
  })
  thicken([out], 0.5)
  return halve(finish(out, { peakDb: -7.4, drive: 2.4, lowCut: 45, fadeOut: 0.3 }))
}

/** 둥글게 퍼지는 큰 종과 뒤따르는 공기. 뒤의 고리일수록 낮고 길다 */
function ringPulse({ ring }: Variant<'cue.ringPulse'>, rng: RngState) {
  if (ring === 'toll') return toll(rng)
  const length = 0.75 + 0.1 * ring
  const out = createWave(length)
  const hz = [293.66, 220, 146.83][ring]
  const decay = 1.1 + 0.2 * ring
  addStrike(out, rng, { hz: 1300, gain: 1.1, ms: 11 })
  addBody(out, rng, {
    ...{ material: 'bell', hz, gain: 1, decay, damp: 0.7, bright: 0.5 },
    ...{ contact: 0.002, jitter: 0.004 },
  })
  addPartials(out, bell(hz, 0.45, decay, 3.1, 0.6))
  if (ring === 2) addPartials(out, bell(2 * hz, 0.7, 0.8 * decay, 4.3, 0.5))
  addForce(out, { from: 190, to: 58, gain: 1.3 - 0.2 * ring, decay: 0.42, hold: 0.02 })
  // 고리가 넓어지는 만큼 바람이 늦게 부풀었다 멀어진다
  const rough = waver(rng, length, 22, 0.5)
  addNoise(out, rng, {
    hz: glide(1300, 240, 0.5 * length),
    gain: (t) => 1.5 * Math.min(1, t / 0.07) * struck(0.001, 0.75)(t) * rough(t),
    ...{ q: 0.8, pass: 'band' },
  })
  thicken([out], 0.4)
  return halve(
    finish(out, {
      peakDb: -5.6 - 0.8 * ring,
      drive: 2.2,
      lowCut: 45,
      fadeOut: 0.22,
    }),
  )
}

/** 가죽이 퍽 터지고 바람이 쏟아진다. 달구면 불길이 으르렁이며 따라 나온다 */
function airBurst({ heated }: Variant<'cue.airBurst'>, rng: RngState) {
  const length = heated ? 0.78 : 0.54
  const out = createWave(length)
  addStrike(out, rng, { hz: 700, gain: 7, ms: 18 })
  addBody(out, rng, {
    ...{ material: 'drum', hz: about(rng, 96, 0.06), gain: 1.3, decay: 0.2 },
    ...{ bright: 0.5, contact: 0.003, jitter: 0.03 },
  })
  addBody(out, rng, {
    ...{ material: 'plate', hz: about(rng, 176, 0.06), gain: 1.9, decay: 0.14 },
    ...{ damp: 0.7, bright: 0.4, contact: 0.004, jitter: 0.03 },
  })
  addForce(out, { from: 170, to: about(rng, 54, 0.1), gain: 1.5, decay: 0.45, hold: 0.03 })
  // 접힌 주름이 펄럭이며 바람을 끊는다
  const folds = waver(rng, length, 26, 0.6)
  addNoise(out, rng, {
    hz: glide(1100, 200, 0.6 * length),
    gain: (t) => 6 * struck(0.006, 0.95 * length)(t) * folds(t),
    ...{ q: 0.7, pass: 'band' },
  })
  if (heated) {
    const flame = waver(rng, length, 21, 0.85)
    addNoise(out, rng, {
      hz: glide(300, 520, 0.4),
      gain: (t) => 4 * Math.min(1, t / 0.06) * struck(0.001, 1.1)(t) * flame(t),
      ...{ q: 0.8, pass: 'low' },
    })
    addSparks([out], rng, { count: 16, from: 0.05, spread: 0.5, hz: 2600, gain: 1 })
  }
  thicken([out], 0.6)
  return halve(finish(out, { peakDb: heated ? -5.2 : -6.2, drive: 2.4, lowCut: 38, fadeOut: 0.15 }))
}

/** 못물을 쇠컵에 따른다. 채워질 때는 한 방울이 컵을 울린다 */
function flask(kind: 'use' | 'charge', rng: RngState) {
  const use = kind === 'use'
  const out = createWave(use ? 0.56 : 0.4)
  const cup = (hz: number, gain: number, at: number) =>
    addBody(out, rng, {
      ...{ material: 'bell', hz, gain, at, decay: use ? 0.24 : 0.42 },
      ...{ damp: 0.7, bright: 0.4, contact: 0.0015, jitter: 0.01 },
    })
  if (use) {
    // 꿀렁이며 쏟아진다. 컵이 찰수록 거품이 높아진다
    for (const [i, at] of [0, 0.095, 0.17, 0.275].entries()) {
      const late = at === 0 ? 0 : about(rng, at, 0.08)
      mixInto(out, bubble(rng, 240 + 60 * i, 330 + 80 * i), 1.2, late)
      mixInto(out, bubble(rng, 480 + 90 * i, 760 + 120 * i), 0.7, late + 0.022)
    }
    const pour = waver(rng, 0.6, 28, 0.75)
    addNoise(out, rng, {
      hz: glide(700, 1500, 0.4),
      gain: (t) => 1.5 * Math.min(1, t / 0.03) * Math.max(0, 1 - t / 0.42) * pour(t),
      ...{ q: 1.1, pass: 'band' },
    })
    cup(349.23, 0.6, 0.01)
    cup(440, 0.5, 0.3)
  } else {
    mixInto(out, bubble(rng, 560, 640), 1.2, 0)
    cup(440, 1, 0.012)
    cup(587.33, 0.5, 0.07)
    mixInto(out, bubble(rng, 760, 900), 0.4, 0.1)
  }
  return finish(out, { peakDb: use ? -10.8 : -11.6, drive: 1.9, lowCut: 110, fadeOut: 0.12 })
}

/** 큰 모루를 두 번 두드리고 먼 뿔나팔이 숨을 싣는다. 시작은 오르고, 끝나면 바탕음으로 내려앉는다 */
function waveCall({ kind }: Variant<'cue.waveCall'>, rng: RngState): Clip {
  const length = 1.2
  const sides = [createWave(length), createWave(length)] as const
  const notes = kind === 'start' ? [293.66, 440] : [440, 293.66]
  for (const [i, hz] of notes.entries()) {
    const anvil = createWave(0.95)
    addStrike(anvil, rng, { hz: 1250, gain: 2.6, ms: 11 })
    for (const [material, size, decay] of [
      ['bar', 0.9, 0.5],
      ['bell', 0.45, 0.8],
    ] as [Material, number, number][]) {
      addBody(anvil, rng, {
        ...{ material, hz, gain: size, decay: decay + 0.2 * i, damp: 0.7, bright: 0.5 },
        ...{ contact: 0.0012, jitter: 0.004 },
      })
    }
    addForce(anvil, { from: 180, to: 62, gain: 1.7, decay: 0.42, hold: 0.02 })
    addBody(anvil, rng, {
      ...{ material: 'bar', hz: hz / 2, gain: 0.8, decay: 0.6, damp: 0.8, bright: 0.35 },
      ...{ contact: 0.003, jitter: 0.004 },
    })
    placeAt(sides, anvil, i === 0 ? -0.25 : 0.25, 0.8 + 0.2 * i, 0.2 * i)
  }
  const horn = createWave(length)
  const [from, to] = [notes[0] / 2, notes[1] / 2]
  const breath = (t: number) =>
    Math.min(1, t / 0.18) ** 1.5 * Math.min(1, Math.max(0, (0.9 - t) / 0.45))
  addVoices(horn, rng, {
    ...{ hz: (t) => (t < 0.12 ? from : to), gain: (t) => 0.8 * breath(t) },
    ...{ cutoff: (t) => 240 + 460 * breath(t), count: 5, cents: 13, at: 0.24 },
  })
  addNoise(horn, rng, {
    hz: () => to * 3,
    gain: (t) => 0.5 * breath(t),
    ...{ q: 2, pass: 'band', at: 0.24 },
  })
  const [left, right] = widen(horn, rng, 0.8)
  mixInto(sides[0], left)
  mixInto(sides[1], right)
  thicken(sides, 0.4)
  return halve(finishPair(...sides, { peakDb: -7.2, drive: 2.6, lowCut: 45, fadeOut: 0.2 }))
}

/** 소리 하나를 만든다. 같은 변주의 같은 벌은 언제나 같은 값이다 */
export function renderCue(variant: CueVariant, take = 0): Clip {
  const made = draw(variant, createRng(hash(takeKey(variant, take))))
  return 'channels' in made ? made : mono(made)
}

/** 한 줄이면 `Wave`를, 스테레오나 낮은 샘플 속도면 `Clip`을 돌려준다 */
function draw(variant: CueVariant, rng: RngState): Wave | Clip {
  if ('blow' in variant) return halve(jobBlow(variant, rng))
  if ('skill' in variant) {
    const { skill, heated } = variant
    if (isUniqueKind(skill)) return halve(uniqueStrike(skill, rng))
    return isJobKind(skill)
      ? halve(jobSkillStrike(skill, heated, rng))
      : halve(skillStrike(skill, heated, rng))
  }
  switch (variant.cue) {
    case 'cue.lightHit':
      return lightHit(variant, rng)
    case 'cue.heavyHit':
      return heavyHit(variant, rng)
    case 'cue.swoosh':
      return halve(swoosh(variant, rng))
    case 'cue.shieldBlock':
      return shieldBlock(variant, rng)
    case 'cue.heatBandUp':
      return heatBandUp(variant, rng)
    case 'cue.boilStart':
      return boilStart(rng)
    case 'cue.boilTighten':
      return boilTighten(rng)
    case 'cue.fizzle':
      return halve(fizzle(rng))
    case 'cue.quench':
      return quench(variant, rng)
    case 'cue.denied':
      return denied(variant, rng)
    case 'cue.telegraph':
      // 피하는 신호라 줄이지 않는다. 버퍼가 모자라면 다른 큐를 줄인다
      return telegraph(variant, rng)
    case 'cue.perfectDodge':
      return perfectDodge(rng)
    case 'cue.playerHurt':
      return playerHurt(variant, rng)
    case 'cue.lowHealth':
      return lowHealth(rng)
    case 'cue.execute':
      return halve(execute(rng))
    case 'cue.sloughFall':
      return sloughFall(variant, rng)
    case 'cue.heavyLanding':
      return 'kind' in variant ? weightStrike(variant.kind, rng) : heavyLanding(variant, rng)
    case 'cue.ringPulse':
      return halve(ringPulse(variant, rng))
    case 'cue.airBurst':
      return halve(airBurst(variant, rng))
    case 'cue.flask':
      return variant.kind === 'use' || variant.kind === 'charge'
        ? flask(variant.kind, rng)
        : halve(goodUse(variant.kind, rng))
    case 'cue.waveCall':
      return waveCall(variant, rng)
    default:
      return renderPlaceCue(variant, rng)
  }
}
