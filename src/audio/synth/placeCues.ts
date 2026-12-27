// 세 지역, 종, 보상, 화면의 파형(02의 15.2절 12·17·20·23~27·29~35·37·39번). 환경음은 `ambience.ts`에 있다.
import { DRONE_NOTES, SIDE_BELLS } from '../../data/bellNotes.ts'
import type { CueVariant, SkillKind, StrikeJob } from '../../data/soundCues.ts'
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { ambience } from './ambience.ts'
import { bell } from './bell.ts'
import {
  addBody,
  addNoise,
  addPartials,
  addSweep,
  addVoices,
  type Clip,
  createLoop,
  createWave,
  filterWave,
  finish,
  finishLoop,
  finishPair,
  glide,
  halfRate,
  mixInto,
  mono,
  SAMPLE_RATE,
  struck,
  type Wave,
  widen,
} from './dsp.ts'
import {
  addBulk,
  addClick,
  addFlame,
  addScraps,
  addThump,
  between,
  drift,
  finishWide,
  grain,
  hush,
  lift,
  pin,
  press,
  quarterRate,
} from './placeLayers.ts'

type Variant<C extends CueVariant['cue']> = Extract<CueVariant, { cue: C }>

const TAU = 2 * Math.PI
/** 0에서 1로 올랐다 돌아온다. `turns`는 `seconds` 동안 도는 횟수 */
const swell =
  (turns: number, seconds: number, shift = 0) =>
  (t: number) =>
    0.5 - 0.5 * Math.cos(TAU * ((turns * t) / seconds + shift))

/** 쇠줄 시위가 걸렸다 미끄러지며 당겨지고, 끝에서 딸깍 걸린다. 방향이 정보라 모노다. 피할 틈을 주는 것은 당김이라 음악에 묻히지 않게 크다 */
function offscreenAim(rng: RngState) {
  const length = 0.5
  const latch = 0.41
  const out = createWave(length)
  const pull = (t: number) => (t < latch ? Math.min(1, t / 0.03) * (0.55 + 0.45 * (t / latch)) : 0)
  addVoices(out, rng, {
    hz: glide(440, 880, latch),
    gain: (t) => 1.5 * pull(t),
    ...{ cutoff: glide(1300, 2300, latch), cents: 14, hollow: 0.4 },
  })
  const grit = drift(rng, length, 37)
  addNoise(out, rng, {
    hz: glide(650, 1250, latch),
    gain: (t) => 1.6 * pull(t) * grit(t),
    ...{ q: 2.2, pass: 'band' },
  })
  let at = 0.01
  while (at < latch - 0.02) {
    const share = at / latch
    const slip = { material: 'bar', decay: 0.05, contact: 0.0008, bright: 0.35 } as const
    addBody(out, rng, { ...slip, hz: 430 * 1.8 ** share, gain: 0.7 + 0.8 * share, at })
    at += between(rng, 0.02, 0.05) * (1.3 - 0.6 * share)
  }
  hush(out, latch, 0.01)
  addBody(out, rng, { material: 'plate', hz: 420, gain: 1.2, decay: 0.12, at: latch })
  addThump(out, { hz: 110, gain: 0.8, hold: 0.08, at: latch })
  addClick(out, rng, { hz: 1700, gain: 1.1, hold: 0.018, at: latch })
  return finish(out, { peakDb: -8.5, drive: 2.2, lowCut: 170, fadeOut: 0.03 })
}

/** 장마다 다른 판이 쩍 하고 못이 빠진다. 마지막 장이면 크게 찢기고 몸통까지 무너진다 */
function plateBreak({ plates, last }: Variant<'cue.plateBreak'>, rng: RngState) {
  const starts = Array.from({ length: plates }, (_, i) => i * 0.1 + (i ? between(rng, 0, 0.02) : 0))
  const end = starts[plates - 1]
  const out = createWave(end + (last ? 0.95 : 0.36))
  for (const [i, at] of starts.entries()) {
    const hz = (196 - 24 * i) * between(rng, 0.94, 1.06)
    if (i) hush(out, at, 0.01)
    addClick(out, rng, { hz: 1500, gain: 2.4, hold: 0.03, at })
    addBulk(out, rng, { hz: 165 - 15 * i, gain: 0.9, hold: 0.2, at })
    addBody(out, rng, {
      ...{ material: 'plate', hz, gain: 1, decay: 0.32, damp: 0.8, bright: 0.74 },
      ...{ contact: 0.0015, jitter: 0.04, at },
    })
    addThump(out, { hz: 62, gain: 1.1, hold: 0.3, at })
    // 못이 튀어 나간다
    const nail = { material: 'bar', decay: 0.1, contact: 0.0006, bright: 0.3 } as const
    const pin = between(rng, 560, 840)
    addBody(out, rng, { ...nail, hz: pin, gain: 0.4, at: at + between(rng, 0.03, 0.06) })
  }
  if (!last) {
    addScraps(out, rng, { count: 3 * plates, spread: 0.12, hz: 560, gain: 0.25, decay: 0.09 })
    press(out, 0.25, 3)
    return finish(out, { peakDb: -7.6 + 0.6 * (plates - 1), drive: 3, lowCut: 38, fadeOut: 0.06 })
  }
  // 숨이 멎은 뒤 몸통째 무너진다
  const at = end + 0.05
  hush(out, at)
  // 이음매가 드드득 찢긴다. 뜯기는 간격이 고르지 않다
  const tear = drift(rng, 0.4, 31)
  addNoise(out, rng, {
    hz: glide(1150, 320, 0.36),
    gain: (t) => 5 * struck(0.004, 0.5)(t) * tear(t) ** 2,
    ...{ q: 0.9, pass: 'band', at },
  })
  addBody(out, rng, {
    ...{ material: 'plate', hz: 82, gain: 1.4, decay: 0.9, damp: 0.6, bright: 0.65 },
    ...{ contact: 0.004, jitter: 0.03, at },
  })
  addThump(out, { hz: 45, gain: 1.35, hold: 0.7, at })
  addClick(out, rng, { hz: 1300, gain: 2.6, hold: 0.04, at })
  addBulk(out, rng, { hz: 128, gain: 1.7, hold: 0.42, at })
  const scraps = { spread: 0.5, gain: 0.7, decay: 0.16 }
  addScraps(out, rng, { ...scraps, count: 13, hz: 440, at: at + 0.06 })
  press(out, 0.25, 3)
  const options = { peakDb: -5, drive: 3.4, lowCut: 32, fadeOut: 0.15 }
  return pin(halfRate(finishWide(out, rng, 0.55, options)))
}

/** 마른 재 같은 날개 여러 마리. 저마다 다른 빠르기로 떨다 쉬어 떼가 숨 쉬듯 움직인다 */
function mothWings(rng: RngState) {
  const length = 1.6
  return createLoop(length, 0.2, { peakDb: -22, lowCut: 260 }, (long) => {
    for (let i = 0; i < 6; i++) {
      const hz = between(rng, 520, 1500)
      const beats = between(rng, 17, 34)
      const near = drift(rng, length, 5)
      const slur = drift(rng, length, 7)
      const start = nextFloat(rng)
      addNoise(long, rng, {
        hz: (t) => hz * (0.9 + 0.2 * slur(t)),
        gain: (t) => (0.15 + near(t)) * swell(beats, 1, start + 0.5 * slur(t))(t) ** 3,
        ...{ q: 1.5, pass: 'band' },
      })
    }
    filterWave(long, { hz: () => 2000, pass: 'low' })
  })
}

/** 불길이 짧게 확 붙고 불똥이 고르지 않게 튄다. 달구면 오래 타닥인다 */
function sparkSpray({ heated }: Variant<'cue.sparkSpray'>, rng: RngState) {
  const length = heated ? 0.6 : 0.4
  const out = createWave(length)
  addNoise(out, rng, {
    hz: glide(1500, 420, 0.2),
    gain: struck(0.003, heated ? 0.4 : 0.26),
    ...{ q: 0.8, pass: 'band' },
  })
  addClick(out, rng, { hz: 1300, gain: 1.8, hold: 0.03 })
  addThump(out, { hz: 66, gain: 0.75, hold: heated ? 0.4 : 0.26 })
  addBulk(out, rng, { hz: 180, gain: 0.6, hold: 0.16 })
  for (let i = 0; i < (heated ? 54 : 30); i++) {
    const hz = between(rng, 1300, 5200)
    const hold = between(rng, 0.006, 0.03)
    const spark = grain(hold, (wave) =>
      addNoise(wave, rng, { hz: () => hz, gain: struck(0.0005, hold), q: 2.5, pass: 'band' }),
    )
    const at = 0.8 * length * nextFloat(rng) ** 1.7
    mixInto(out, spark, (0.6 + 3.2 * nextFloat(rng) ** 3) * (1 - at / length), at)
  }
  addFlame(out, rng, { hz: 360, gain: heated ? 2.2 : 1.3, hold: 0.9 * length })
  return finish(out, { peakDb: heated ? -8.2 : -10, drive: 1.9, lowCut: 38, fadeOut: 0.08 })
}

/** 모루의 정타. 막대의 때림 위로 큰 종이 서고 눌린 공기가 밀려난다. 달군 형은 한 옥타브가 더 깊다 */
function anvilParry({ heated }: Variant<'cue.anvilParry'>, rng: RngState) {
  const out = createWave(heated ? 1.05 : 0.8)
  addClick(out, rng, { hz: 1700, gain: 4, hold: 0.03 })
  addBulk(out, rng, { hz: 150, gain: 1.3, hold: 0.26 })
  addBody(out, rng, {
    ...{ material: 'bar', hz: 293.66, gain: 1.4, decay: 0.75, damp: 0.7, bright: 0.72 },
    ...{ contact: 0.0009, jitter: 0.004 },
  })
  addBody(out, rng, {
    ...{ material: 'bell', hz: 146.83, gain: 0.9, decay: heated ? 1.5 : 1.1, bright: 0.76 },
    ...{ contact: 0.002, jitter: 0.004 },
  })
  addPartials(out, bell(293.66, 0.3, heated ? 1.4 : 1, 5, 0.5))
  addThump(out, { hz: 52, gain: 1.2, hold: heated ? 0.7 : 0.5 })
  addNoise(out, rng, {
    hz: glide(900, 220, 0.14),
    gain: (t) => 1.1 * struck(0.006, 0.2)(t),
    ...{ q: 0.7, pass: 'band', at: 0.012 },
  })
  if (heated) {
    addBody(out, rng, {
      ...{ material: 'bell', hz: 73.42, gain: 0.9, decay: 1.6, bright: 0.6 },
      ...{ contact: 0.003, jitter: 0.004 },
    })
    addFlame(out, rng, { gain: 0.8, hold: 0.7, at: 0.02 })
  }
  press(out, 0.25, 3)
  return finish(out, { peakDb: heated ? -4.6 : -5.6, drive: 3.4, lowCut: 34, fadeOut: 0.16 })
}

/** 무거울수록 낮고 성기다. `links`는 부딪는 고리의 수 */
const CHAINS = {
  hook: { length: 0.44, links: 13, hz: 470, weight: 0.45, peakDb: -10 },
  hookHot: { length: 0.62, links: 20, hz: 400, weight: 0.8, peakDb: -8.6 },
  drag: { length: 0.66, links: 11, hz: 300, weight: 0.8, peakDb: -9 },
  pendulum: { length: 1, links: 11, hz: 190, weight: 1.2, peakDb: -7.8 },
} as const

/** 크기와 간격이 고르지 않은 고리들이 부딪히다, 줄이 팽팽해지며 한 번 크게 걸린다 */
function chainPull({ kind }: Variant<'cue.chainPull'>, rng: RngState) {
  const { length, links, hz, weight, peakDb } = CHAINS[kind]
  const out = createWave(length)
  const taut = 0.74 * length
  // 풀려 나갈 때는 촘촘하고, 당겨지며 벌어진다
  const gaps = Array.from({ length: links }, (_, i) => between(rng, 0.4, 1.6) * (0.6 + i / links))
  const total = gaps.reduce((sum, gap) => sum + gap, 0)
  let at = 0
  for (const gap of gaps) {
    const link = { material: 'bar', jitter: 0.03, contact: 0.0009 } as const
    const pitch = hz * between(rng, 0.72, 1.45)
    const gain = between(rng, 0.25, 0.8)
    addBody(out, rng, {
      ...link,
      hz: pitch,
      gain,
      decay: between(rng, 0.07, 0.17),
      bright: 0.5,
      at,
    })
    addClick(out, rng, { hz: Math.min(2200, 2.4 * pitch), gain: 0.7 * gain, hold: 0.014, at })
    // 고리의 다른 쪽이 곧바로 따라 부딪는다
    const echo = at + between(rng, 0.006, 0.02)
    const other = { gain: 0.5 * gain, decay: 0.07, bright: 0.4, at: echo }
    addBody(out, rng, { ...link, hz: 1.27 * pitch, ...other })
    at += (gap / total) * (taut - 0.03)
  }
  hush(out, taut, 0.012)
  addClick(out, rng, { hz: 2.4 * hz, gain: 1.6, hold: 0.028, at: taut })
  addBulk(out, rng, { hz: 140, gain: 0.7 + 0.6 * weight, hold: 0.22, at: taut })
  addBody(out, rng, {
    ...{ material: 'plate', hz: 0.62 * hz, gain: 0.7 + 0.5 * weight, decay: 0.24, damp: 0.9 },
    ...{ bright: 0.5, contact: 0.002, jitter: 0.03, at: taut },
  })
  addThump(out, {
    hz: 66 - 12 * weight,
    gain: 0.7 + 0.6 * weight,
    hold: 0.24 + 0.14 * weight,
    at: taut,
  })
  if (kind === 'hookHot') addFlame(out, rng, { gain: 0.9, hold: 0.5, at: 0.04 })
  press(out, 0.25, 3)
  return finish(out, { peakDb, drive: 3, lowCut: 36, fadeOut: 0.07 })
}

/** 낮은 불길이 고르지 않게 숨 쉬고 장작이 튄다. 기름은 더 낮고 걸쭉하게 꿀렁인다 */
function fireBurn({ fuel }: Variant<'cue.fireBurn'>, rng: RngState) {
  const oil = fuel === 'oil'
  const length = 4
  const out = createLoop(length, 0.5, { peakDb: -20, lowCut: 38 }, (long) => {
    const [slow, quick, licks] = [drift(rng, length, 7), drift(rng, length, 43), drift(rng, 4, 19)]
    addNoise(long, rng, {
      hz: (t) => (oil ? 110 : 150) + 130 * slow(t) + 60 * quick(t),
      gain: (t) => 0.4 + 0.7 * slow(t) + 0.5 * quick(t),
      ...{ q: 0.7, pass: 'band' },
    })
    addNoise(long, rng, {
      hz: () => 82,
      gain: (t) => 0.8 + 1.1 * slow(t + 0.6),
      ...{ q: 0.8, pass: 'low' },
    })
    addNoise(long, rng, {
      hz: (t) => (oil ? 420 : 560) + 340 * licks(t),
      gain: (t) => (oil ? 0.3 : 0.45) * licks(t) ** 2,
      ...{ q: 1, pass: 'band' },
    })
    let at = 0.05
    while (at < length + 0.35) {
      const size = (oil ? 0.25 : 0.22) * (0.2 + nextFloat(rng) ** 3)
      const pop = oil
        ? grain(0.14, (wave) => {
            const hz = between(rng, 62, 140)
            addSweep(wave, { hz: glide(hz, 2 * hz, 0.08), gain: struck(0.012, 0.13), edge: 0.7 })
          })
        : grain(0.07, (wave) => {
            const wood = { material: 'drum', gain: 0.8, decay: 0.05, jitter: 0.05 } as const
            addBody(wave, rng, { ...wood, hz: between(rng, 190, 480) })
            addClick(wave, rng, { hz: between(rng, 700, 1500), gain: 1, hold: 0.018 })
          })
      mixInto(long, pop, size, at)
      // 셋에 하나는 잇달아 튄다
      at += nextFloat(rng) < 0.35 ? between(rng, 0.02, 0.07) : between(rng, 0.1, oil ? 0.5 : 0.34)
    }
  })
  return halfRate(mono(out), true)
}

/** 재바람은 빨려 들며 오르다 뚝 멎고, 쏟아지며 꺼진다. 찬바람은 8초 동안 좌우를 휘돈다 */
function bellowsWind({ kind }: Variant<'cue.bellowsWind'>, rng: RngState) {
  if (kind === 'coldBlow') return coldBlow(rng)
  const length = { ashRise: 1, ashBlow: 1.6, travel: 1.3 }[kind]
  const out = createWave(length)
  if (kind === 'ashRise') {
    const pull = (t: number) => 0.08 + 0.92 * (t / length) ** 1.7
    const flutter = drift(rng, length, 31)
    addNoise(out, rng, {
      hz: glide(110, 760, length),
      gain: (t) => 1.1 * pull(t) * (0.7 + 0.3 * flutter(t)),
      ...{ q: 1.4, pass: 'band' },
    })
    addVoices(out, rng, {
      hz: glide(49, 165, length),
      gain: (t) => 0.9 * pull(t),
      ...{ cutoff: glide(200, 950, length), cents: 22, hollow: 0.5 },
    })
    // 가죽 주름이 점점 잦게 접힌다
    for (let at = 0.05; at < length - 0.04; at += between(rng, 0.7, 1.2) * (0.13 - 0.09 * at)) {
      addBody(out, rng, {
        ...{ material: 'drum', hz: 110 + 130 * at, gain: 0.25 + 0.6 * at, decay: 0.08 },
        ...{ bright: 0.4, jitter: 0.03, at },
      })
    }
    return finish(out, { peakDb: -8.4, drive: 1.7, lowCut: 36, fadeOut: 0.012 })
  }
  if (kind === 'ashBlow') {
    const roll = drift(rng, length, 23)
    addClick(out, rng, { hz: 600, gain: 1.4, hold: 0.06 })
    addThump(out, { hz: 44, gain: 0.9, hold: 0.7 })
    addBulk(out, rng, { hz: 130, gain: 1.5, hold: 0.42 })
    addNoise(out, rng, {
      hz: glide(1300, 210, 0.8 * length),
      gain: (t) => 3.4 * struck(0.03, 1.9)(t) * (0.55 + 0.6 * roll(t)),
      ...{ q: 0.7, pass: 'low' },
    })
    // 실려 온 재와 자갈
    for (let i = 0; i < 26; i++) {
      const at = between(rng, 0.05, 1.1)
      addClick(out, rng, { hz: between(rng, 480, 1500), gain: 0.6 * (1.2 - at), hold: 0.02, at })
    }
    press(out, 0.25, 3)
    const options = { peakDb: -7.2, drive: 2.6, lowCut: 30, fadeOut: 0.4 }
    return pin(halfRate(finishWide(out, rng, 0.6, options)))
  }
  // 한 번 크게 들렸다가 내려앉는다. 재바람보다 둥글고 거친 결이 없다
  const lift = (t: number) => Math.sin(Math.PI * Math.min(t / length, 1)) ** 1.6
  const sway = drift(rng, length, 9)
  addNoise(out, rng, {
    hz: (t) => 130 + 420 * lift(t),
    gain: (t) => 1.3 * lift(t) * (0.7 + 0.4 * sway(t)),
    ...{ q: 1, pass: 'band' },
  })
  addVoices(out, rng, {
    hz: (t) => 55 * (1 + 0.335 * lift(t)),
    gain: (t) => 1.1 * lift(t),
    ...{ cutoff: (t) => 180 + 500 * lift(t), cents: 16 },
  })
  addPartials(out, bell(146.83, 0.16, 1.4, 3, 0.3, 0.45))
  filterWave(out, { hz: (t) => 500 + 900 * lift(t), pass: 'low' })
  return pin(
    halfRate(finishWide(out, rng, 0.7, { peakDb: -8.2, drive: 1.4, lowCut: 36, fadeOut: 0.25 })),
  )
}

function coldBlow(rng: RngState): Clip {
  const length = 8
  // 앞뒤가 부드럽게 열리고 닫힌다. 센 쪽이 좌우를 오가 주둥이가 도는 느낌을 낸다
  const open = (t: number) => Math.min(1, t / 0.35) * Math.min(1, Math.max(0, length - t) / 0.5)
  const [gust, turn, fold] = [drift(rng, length, 13), drift(rng, length, 6), drift(rng, length, 71)]
  const low = createWave(length)
  addNoise(low, rng, {
    hz: () => 105,
    gain: (t) => 1.1 * open(t) * (0.5 + 0.6 * gust(t + 0.5)),
    ...{ q: 0.8, pass: 'low' },
  })
  addVoices(low, rng, {
    hz: (t) => 46 + 12 * gust(t),
    gain: (t) => 0.75 * open(t) * (0.35 + 0.65 * fold(t)),
    ...{ cutoff: () => 330, cents: 24 },
  })
  const side = (toward: number) => {
    const out = low.slice()
    const lean = (t: number) => 0.45 + 0.55 * (toward > 0 ? turn(t) : 1 - turn(t))
    addNoise(out, rng, {
      hz: (t) => 260 + 380 * gust(t),
      gain: (t) => 2.4 * open(t) * lean(t) * (0.45 + 0.6 * gust(t)),
      ...{ q: 1.1, pass: 'band' },
    })
    addNoise(out, rng, {
      hz: (t) => 640 + 520 * gust(t),
      gain: (t) => 0.5 * open(t) * lean(t) * gust(t) ** 2,
      ...{ q: 3.5, pass: 'band' },
    })
    return out
  }
  return pin(
    quarterRate(
      finishPair(side(-1), side(1), { peakDb: -10, drive: 1.8, lowCut: 34, fadeOut: 0.3 }),
    ),
  )
}

/** 쇠가 바닥에 떨어져 구른 뒤 등급만큼 종이 운다. 백은(방울)은 흔들린 작은 종이다 */
function lootDrop({ tier }: Variant<'cue.lootDrop'>, rng: RngState) {
  if (tier === 'silver') {
    const out = createWave(1.1)
    for (const [at, gain] of [
      [0, 1],
      [0.075, 0.5],
      [0.17, 0.75],
      [0.29, 0.35],
      [0.37, 0.45],
    ]) {
      addBody(out, rng, {
        ...{ material: 'bell', hz: 587.33, gain, decay: 0.9, bright: 0.4, contact: 0.0012 },
        ...{ jitter: 0.004, at },
      })
      addPartials(out, bell(293.66, 0.45 * gain, 0.9, 5, 0.4, at))
      addClick(out, rng, { hz: 1500, gain: 0.5 * gain, hold: 0.012, at })
    }
    addThump(out, { hz: 88, gain: 0.7, hold: 0.2 })
    return pin(halfRate(finishWide(out, rng, 0.6, { peakDb: -8.3, lowCut: 60, fadeOut: 0.25 })))
  }
  const rings = { blackIron: 1, redCopper: 2, brass: 3, quenchSteel: 4, named: 4 }[tier]
  const isNamed = tier === 'named'
  const first = 0.15
  const out = createWave(first + 0.34 + 0.14 * (rings - 1) + (isNamed ? 0.95 : 0))
  // 떨어지고, 튀고, 구른다
  for (const [at, gain] of [
    [0, 1],
    [0.062, 0.5],
    [0.1, 0.28],
  ]) {
    const hz = between(rng, 205, 245)
    const fall = { material: 'plate', decay: 0.12, contact: 0.0014, jitter: 0.04 } as const
    addBody(out, rng, { ...fall, hz, gain: 0.55 * gain, bright: 0.5, at })
    addClick(out, rng, { hz: 1100, gain: 0.7 * gain, hold: 0.022, at })
    addBulk(out, rng, { hz: 150, gain: 0.6 * gain, hold: 0.12, at })
  }
  addThump(out, { hz: 72, gain: isNamed ? 1.3 : 0.8, hold: isNamed ? 0.4 : 0.2 })
  const notes = [220, 293.66, 349.23, 440]
  if (isNamed) {
    const deep = { material: 'bell', gain: 0.8, decay: 1.3, contact: 0.003, jitter: 0.004 } as const
    addBody(out, rng, { ...deep, hz: 110, bright: 0.65, at: first })
    addThump(out, { hz: 49, gain: 1.2, hold: 0.7, at: first })
    // 낮은 종이 끝까지 버티고, 네 음이 다 오른 뒤 화음으로 한 번 더 운다
    addPartials(out, bell(73.42, 0.9, 1.5, 2, 0.35, first))
    const last = first + 0.58
    addThump(out, { hz: 44, gain: 1.1, hold: 0.7, at: last })
    for (const [hz, gain] of [
      [146.83, 0.8],
      [220, 0.6],
      [293.66, 0.5],
    ]) {
      addBody(out, rng, { ...deep, hz, gain, decay: 1, bright: 0.55, at: last })
      addPartials(out, bell(hz, 0.4 * gain, 1.1, 3, 0.4, last))
    }
  }
  for (let i = 0; i < rings; i++) {
    const at = first + 0.14 * i
    addBody(out, rng, {
      ...{ material: 'bell', hz: notes[i], gain: 0.8 + 0.08 * i, decay: 0.5 + 0.1 * i },
      ...{ bright: 0.66, contact: 0.0011, jitter: 0.004, at },
    })
    addPartials(out, bell(2 * notes[i], 0.2, 0.45 + 0.1 * i, 5, 0.4, at))
    addClick(out, rng, { hz: 1600, gain: 0.7, hold: 0.016, at })
  }
  const options = { peakDb: -13 + 1.1 * rings, drive: 1.2, fadeOut: 0.1 }
  lift(out, 1.7)
  if (!isNamed) return finish(out, { ...options, lowCut: 55 })
  return pin(halfRate(finishWide(out, rng, 0.5, { ...options, peakDb: -8.3, lowCut: 36 })))
}

/** 작은 쇠의 짤랑임. 쇳조각은 두세 번 가볍게, 장비는 가죽과 함께 한 번 묵직하게 */
/** 생명 방울. 걸쭉한 방울이 떨어져 몸에 스민다. 쇠의 짤랑임이 없어 전리품과 갈린다 */
function orb(rng: RngState) {
  const out = createWave(0.24)
  const low = between(rng, 150, 180)
  addSweep(out, { hz: glide(low, 2.1 * low, 0.07), gain: struck(0.006, 0.12), edge: 0.6 })
  addBulk(out, rng, { hz: 165, gain: 0.9, hold: 0.12 })
  const cup = { material: 'bell', contact: 0.002, jitter: 0.01, bright: 0.25 } as const
  addBody(out, rng, { ...cup, hz: 293.66, gain: 0.5, decay: 0.2, at: 0.05 })
  return finish(out, { peakDb: -16, drive: 1.4, lowCut: 95, fadeOut: 0.07 })
}

function pickup({ kind }: Variant<'cue.pickup'>, rng: RngState) {
  if (kind === 'orb') return orb(rng)
  const isScrap = kind === 'scrap'
  const out = createWave(isScrap ? 0.15 : 0.21)
  const jingle = { material: 'bar', contact: 0.0007, jitter: 0.03 } as const
  let at = 0
  for (let i = 0; i < (isScrap ? 3 : 2); i++) {
    const hz = isScrap ? between(rng, 460, 780) : between(rng, 280, 380) * (1 + 0.4 * i)
    const gain = (1 - 0.25 * i) * between(rng, 0.75, 1)
    addBody(out, rng, { ...jingle, hz, gain, decay: isScrap ? 0.09 : 0.14, bright: 0.35, at })
    addClick(out, rng, { hz: 1200, gain: 0.45 * gain, hold: 0.012, at })
    at += between(rng, 0.022, 0.05)
  }
  // 가죽 자루에 담긴다
  addBulk(out, rng, { hz: isScrap ? 210 : 150, gain: isScrap ? 0.5 : 1, hold: 0.09 })
  if (!isScrap) {
    addClick(out, rng, { hz: 460, gain: 1.1, hold: 0.06, q: 0.7 })
    addBody(out, rng, { material: 'plate', hz: 240, gain: 0.6, decay: 0.13, bright: 0.4 })
  }
  return finish(out, { peakDb: isScrap ? -17 : -15, drive: 1.5, lowCut: 95, fadeOut: 0.04 })
}

/** 바람이 종 아가리를 스친다. 좁은 숨이 음을 만들고 종의 배음은 받침이다 */
function sideBellHum({ bell: index }: Variant<'cue.sideBellHum'>, rng: RngState) {
  const length = 6
  const { hz } = SIDE_BELLS[index]
  const out = createLoop(length, 0.8, { peakDb: 0, lowCut: 60 }, (long) => {
    const [gust, waver] = [drift(rng, length, 5), drift(rng, length, 17)]
    const breath = (t: number) => 0.45 + 0.4 * gust(t) + 0.15 * waver(t)
    for (const [ratio, gain, q] of [
      [0.5, 3.4, 30],
      [1, 4.6, 36],
      [2, 1.5, 40],
      [3, 0.45, 34],
    ]) {
      addNoise(long, rng, {
        hz: (t) => hz * ratio * (1 + 0.006 * (waver(t) - 0.5)),
        gain: (t) => gain * breath(t + 0.3 * ratio),
        ...{ q, pass: 'band' },
      })
    }
    addNoise(long, rng, {
      hz: (t) => 170 + 260 * gust(t),
      gain: (t) => 0.45 * breath(t) ** 2,
      ...{ q: 0.9, pass: 'band' },
    })
  })
  // 1/6 Hz로 맞춘 받침이라 이음매가 없다. 가까운 두 음이 천천히 밀고 당긴다
  const snap = (tone: number) => Math.round(tone * length) / length
  const rest = drift(rng, length, 7)
  const tones = createWave(length)
  const held = (tone: number, gain: number) => ({ hz: tone, gain, decay: 1e6 })
  addPartials(tones, [held(snap(hz), 0.14), held(snap(hz) + 1 / 3, 0.09), held(snap(hz / 2), 0.13)])
  for (let i = 0; i < out.length; i++) out[i] += tones[i] * (0.4 + 0.6 * rest(i / SAMPLE_RATE))
  return quarterRate(mono(finishLoop(out, -16.6)), true)
}

/** 울린 곁종. 추가 때리고 길게 맥놀이한다. 낮은 종일수록 길다 */
function sideBellRing({ bell: index }: Variant<'cue.sideBellRing'>, rng: RngState) {
  if (index === 'region' || index === 'wedges') {
    const out = lift(drawTune(BELL_TUNES[index], { deep: index === 'wedges' }, rng), 1.8, 330)
    const sides = finishWide(out, rng, 0.6, { peakDb: -6.4, drive: 2, lowCut: 34, fadeOut: 0.9 })
    return pin(quarterRate(sides))
  }
  const { hz } = SIDE_BELLS[index]
  const length = 4.4 - 0.2 * index
  const out = createWave(length)
  const at = 0.002
  addClick(out, rng, { hz: 950, gain: 1.2, hold: 0.04, at })
  addThump(out, { hz: Math.min(66, Math.max(46, 0.25 * hz)), gain: 0.9, hold: 0.55, at })
  addBulk(out, rng, { hz: 130, gain: 0.8, hold: 0.24, at })
  // 한 옥타브 아래의 큰 몸이 받친다
  addBody(out, rng, {
    ...{ material: 'bell', hz: hz / 2, gain: 0.55, decay: length, damp: 0.6, bright: 0.5 },
    ...{ contact: 0.005, jitter: 0.003, at },
  })
  addBody(out, rng, {
    ...{ material: 'bell', hz, gain: 0.6, decay: 1.3 * length, damp: 0.7, bright: 0.72 },
    ...{ contact: 0.003, jitter: 0.003, at },
  })
  lift(out, 1.8, 330)
  const [left, right] = widen(out, rng, 0.45)
  // 좌우의 맥놀이가 어긋나 울음이 종 둘레를 돈다
  addPartials(left, bell(hz, 1.3, 1.2 * length, 1.1, 0.4, at))
  addPartials(right, bell(hz, 1.3, 1.2 * length, 1.7, 0.4, at))
  return pin(
    quarterRate(finishPair(left, right, { peakDb: -5.2, drive: 2, lowCut: 32, fadeOut: 1 })),
  )
}

/** 심지에 불이 붙는 작은 숨과 유리 등갓의 울림. 뒤로 갈수록 높다 */
function lampLight({ step }: Variant<'cue.lampLight'>, rng: RngState) {
  const out = createWave(0.3)
  const hz = [440, 523.25, 587.33, 698.46][step]
  const flicker = drift(rng, 0.3, 11)
  addNoise(out, rng, {
    hz: glide(260, 720, 0.12),
    gain: (t) => 1.5 * struck(0.018, 0.24)(t) * (0.6 + 0.5 * flicker(t)),
    ...{ q: 0.9, pass: 'band' },
  })
  const at = 0.02
  const glass = { material: 'plate', contact: 0.0012, jitter: 0.004, bright: 0.3 } as const
  addBody(out, rng, { ...glass, hz: hz / 2, gain: 0.6, decay: 0.3, at })
  addBody(out, rng, { ...glass, hz, gain: 0.3, decay: 0.24, at })
  addBulk(out, rng, { hz: 130, gain: 0.7, hold: 0.14 })
  addClick(out, rng, { hz: 1500, gain: 0.5, hold: 0.012, at })
  return finish(out, { peakDb: -17.5, lowCut: 70, fadeOut: 0.08 })
}

/**
 * 먼동종의 울음. 금 때문에 배음이 저마다 갈라져 거칠게 떨리고, 쐐기를 박을수록 떨림이 준다.
 * 엔딩에서는 금이 메워져 갈라지지 않고 길게 선다
 */
function greatBellCry({ wedges }: Variant<'cue.greatBellCry'>, rng: RngState) {
  const isClear = wedges === 'ending'
  const crack = isClear ? 0 : 1 - 0.27 * (wedges - 1)
  const length = isClear ? 8 : 4.4 + 0.7 * wedges
  const out = createWave(length)
  const [low] = DRONE_NOTES
  const at = 0.002
  addClick(out, rng, { hz: 560, gain: 1.7, hold: 0.1, at })
  addThump(out, { hz: 37, gain: 2.4, hold: 1.1, at })
  addBulk(out, rng, { hz: 92, gain: 1.6, hold: 0.6, at })
  addBody(out, rng, {
    ...{ material: 'bell', hz: 2 * low, gain: 1.2, decay: 1.25 * length, damp: 0.7 },
    ...{ bright: 0.62, contact: 0.006, jitter: 0.004 + 0.012 * crack, at },
  })
  // 울음: 풍금 같은 목이 음을 솟구쳤다 제자리로 처진다
  addVoices(out, rng, {
    hz: (t) => 2 * low * (1 + 0.1 * crack * Math.exp(-2.2 * t)),
    gain: (t) => (0.35 + 1.1 * crack) * Math.min(1, t / 0.15) * struck(0.001, 0.75 * length)(t),
    ...{ cutoff: glide(900 + 700 * crack, 300, 0.5 * length), cents: 4 + 22 * crack, at },
  })
  if (crack > 0) {
    // 금 간 자리가 불규칙하게 부딪으며 떤다
    const buzz = drift(rng, 1.9, 83)
    addNoise(out, rng, {
      hz: glide(820, 340, 1.8),
      gain: (t) => 2.6 * crack * struck(0.01, 2.1)(t) * Math.max(0, buzz(t) - 0.45),
      ...{ q: 1.6, pass: 'band', at },
    })
    addScraps(out, rng, {
      ...{ count: Math.round(9 * crack), spread: 1.1, hz: 520, gain: 0.2 * crack, decay: 0.2 },
      at: 0.12,
    })
  }
  const [left, right] = widen(out, rng, 0.5)
  for (const [side, off] of [
    [left, 1],
    [right, 1.45],
  ] as const) {
    addPartials(side, bell(low, 0.45, 1.3 * length, off * (0.35 + 3.8 * crack), 0.4, at))
    addPartials(side, bell(2 * low, 0.8, length, off * (0.3 + 5.4 * crack), 0.5, at))
    addPartials(side, bell(4 * low, 0.4, 0.7 * length, off * (0.6 + 7 * crack), 0.5, at))
  }
  return pin(
    quarterRate(
      finishPair(left, right, {
        peakDb: isClear ? -2.4 : -4.2 + 0.5 * (wedges - 1),
        ...{ drive: 1.6, lowCut: 24, fadeOut: isClear ? 2.4 : 1.4 },
      }),
    ),
  )
}

/** 마친 일의 가락. `gaps`는 음 사이의 초, `ring`은 마지막 음이 우는 초, `tap`은 망치의 크기다 */
interface Tune {
  notes: readonly number[]
  gaps: readonly number[]
  ring: number
  tap: number
}
const TUNES: Readonly<Record<Variant<'cue.levelUp'>['kind'], Tune>> = {
  /** 낮은 데서 다섯 음을 뛰어 오른다. 주제의 첫 도약이다 */
  level: { notes: [293.66, 440], gaps: [0.17], ring: 0.75, tap: 1 },
  /** 넓게 뛴다 */
  skill: { notes: [261.63, 523.25], gaps: [0.18], ring: 0.72, tap: 0.9 },
  /** 세 음을 새긴다 */
  engraving: { notes: [349.23, 440, 698.46], gaps: [0.14, 0.17], ring: 0.7, tap: 1.3 },
  /** 잔망치질 셋 뒤에 다른 음이 하나 선다 */
  reforge: {
    ...{ notes: [523.25, 523.25, 440, 698.46], gaps: [0.09, 0.11, 0.17] },
    ...{ ring: 0.62, tap: 2.4 },
  },
  /** 무겁게 세 번 올려 친다 */
  raise: {
    ...{ notes: [220, 293.66, 440, 880], gaps: [0.17, 0.18, 0.06] },
    ...{ ring: 0.72, tap: 2.8 },
  },
  /** 모루의 두 음이 셋으로 채워진다 */
  altar: { notes: [293.66, 440, 587.33], gaps: [0.14, 0.15], ring: 0.85, tap: 1.7 },
  /** 모루를 낮게 두 번 친다. 싸우는 가운데 나므로 짧고 무겁다 */
  spree: { notes: [110, 164.81], gaps: [0.11], ring: 0.6, tap: 2.6 },
  /** 막힌 방에서 낮게 풀리고 되울린다 */
  pit: { notes: [440, 293.66, 293.66], gaps: [0.19, 0.21], ring: 0.7, tap: 0.8 },
}
/** 큰일을 마친 종의 가락. 주제의 머리꼴(솟는 5도, 처지는 2도 둘)로 시작해 끝 음이 길게 운다 */
const BELL_TUNES: Readonly<Record<'region' | 'wedges', Tune>> = {
  region: {
    ...{ notes: [293.66, 440, 392, 349.23, 440], gaps: [0.2, 0.34, 0.17, 0.22] },
    ...{ ring: 2.1, tap: 0.9 },
  },
  /** 한 옥타브 아래가 받치고 한 음을 더 오른다 */
  wedges: {
    ...{ notes: [293.66, 440, 392, 349.23, 440, 587.33], gaps: [0.2, 0.34, 0.17, 0.2, 0.26] },
    ...{ ring: 2.9, tap: 1 },
  },
}

/** `pit`은 갈수록 작아지는 되울림이고, `deep`은 아래의 종이 더 크다 */
function drawTune(
  { notes, gaps, ring, tap }: Tune,
  { pit = false, deep = false },
  rng: RngState,
): Wave {
  const starts = notes.map((_, i) => 0.002 + gaps.slice(0, i).reduce((sum, gap) => sum + gap, 0))
  const out = createWave(starts[starts.length - 1] + ring)
  for (const [i, hz] of notes.entries()) {
    const at = starts[i]
    const isLast = i === notes.length - 1
    const gain = pit ? 0.95 / (i + 1) : 0.65 + 0.35 * (i / (notes.length - 1))
    const decay = isLast ? 1.3 * ring : 0.6
    const strike = { material: 'bell', contact: 0.0016, jitter: 0.004, at } as const
    addBody(out, rng, { ...strike, hz, gain: 0.65 * gain, decay, bright: pit ? 0.45 : 0.7 })
    addPartials(out, bell(hz, 0.95 * gain, decay, 3, 0.5, at))
    // 한 옥타브 아래의 큰 종이 언제나 받친다
    const under = { gain: (deep ? 0.95 : 0.7) * gain, decay, bright: 0.5, contact: 0.004 }
    addBody(out, rng, { ...strike, ...under, hz: hz / 2 })
    // 망치가 모루를 친다
    addClick(out, rng, { hz: pit ? 700 : 1300, gain: 0.8 * tap, hold: 0.022, at })
    const anvil = { material: 'bar', hz: 196, decay: 0.14, contact: 0.0016, jitter: 0.02 } as const
    addBody(out, rng, { ...anvil, gain: 0.3 * tap, bright: 0.5, at })
    const weight = (0.35 + 0.25 * tap) * (isLast ? 1.7 : 1)
    addThump(out, { hz: isLast ? 49 : 62, gain: weight, hold: isLast ? 0.55 : 0.2, at })
    addBulk(out, rng, { hz: 140, gain: 0.5 * weight, hold: isLast ? 0.26 : 0.14, at })
  }
  return out
}

/** 짧은 가락을 망치로 쳐 새긴다. 종류마다 음과 망치의 무게가 다르다 */
function levelUp({ kind }: Variant<'cue.levelUp'>, rng: RngState) {
  const out = lift(drawTune(TUNES[kind], { pit: kind === 'pit' }, rng), 1.8, 330)
  return pin(
    halfRate(finishWide(out, rng, 0.55, { peakDb: -8.3, drive: 2, lowCut: 36, fadeOut: 0.25 })),
  )
}

/** 손톱이 닿는 결과 쇠판, 가죽. 옮김은 가죽만 스쳐 거의 들리지 않는다 */
const TAPS = {
  move: { length: 0.04, nail: 800, skin: 0.8, plate: 0, hz: 300, peakDb: -23.6 },
  pick: { length: 0.1, nail: 1100, skin: 0.6, plate: 1, hz: 262, peakDb: -19 },
  back: { length: 0.09, nail: 620, skin: 1, plate: 0.55, hz: 175, peakDb: -20.5 },
  wear: { length: 0.13, nail: 850, skin: 1.1, plate: 0.8, hz: 208, peakDb: -18.5 },
} as const

function uiTap({ kind }: Variant<'cue.uiTap'>, rng: RngState) {
  const { length, nail, skin, plate, hz, peakDb } = TAPS[kind]
  const out = createWave(length)
  const off = between(rng, 0.94, 1.06)
  addClick(out, rng, { hz: nail * off, gain: 0.9, hold: 0.012 })
  addBody(out, rng, {
    ...{ material: 'drum', hz: 190 * off, gain: skin, decay: 0.06, bright: 0.5 },
    ...{ contact: 0.0015, jitter: 0.02 },
  })
  if (plate > 0) {
    const sheet = { material: 'plate', contact: 0.0008, jitter: 0.025, bright: 0.45 } as const
    addBody(out, rng, { ...sheet, hz: hz * off, gain: plate, decay: 0.8 * length })
  }
  if (kind === 'wear') {
    // 버클이 걸린다
    const at = 0.045
    addClick(out, rng, { hz: 1200, gain: 0.8, hold: 0.014, at })
    const buckle = { material: 'bar', contact: 0.0008, jitter: 0.03, bright: 0.35, at } as const
    addBody(out, rng, { ...buckle, hz: 370 * off, gain: 0.9, decay: 0.09 })
  }
  return finish(out, { peakDb, drive: 1.7, lowCut: 85, fadeOut: length * 0.35 })
}

export type PlaceVariant = Exclude<
  CueVariant,
  { cue: BattleCue } | { skill: SkillKind } | { blow: StrikeJob }
>
/** `cues.ts`가 만드는 것 */
type BattleCue =
  | 'cue.lightHit'
  | 'cue.heavyHit'
  | 'cue.swoosh'
  | 'cue.shieldBlock'
  | 'cue.heatBandUp'
  | 'cue.boilStart'
  | 'cue.boilTighten'
  | 'cue.fizzle'
  | 'cue.quench'
  | 'cue.denied'
  | 'cue.telegraph'
  | 'cue.perfectDodge'
  | 'cue.playerHurt'
  | 'cue.lowHealth'
  | 'cue.execute'
  | 'cue.sloughFall'
  | 'cue.heavyLanding'
  | 'cue.ringPulse'
  | 'cue.airBurst'
  | 'cue.flask'
  | 'cue.waveCall'

export function renderPlaceCue(variant: PlaceVariant, rng: RngState): Wave | Clip {
  switch (variant.cue) {
    case 'cue.offscreenAim':
      return offscreenAim(rng)
    case 'cue.plateBreak':
      return plateBreak(variant, rng)
    case 'cue.mothWings':
      return mothWings(rng)
    case 'cue.sparkSpray':
      return sparkSpray(variant, rng)
    case 'cue.anvilParry':
      return anvilParry(variant, rng)
    case 'cue.chainPull':
      return chainPull(variant, rng)
    case 'cue.fireBurn':
      return fireBurn(variant, rng)
    case 'cue.bellowsWind':
      return bellowsWind(variant, rng)
    case 'cue.lootDrop':
      return lootDrop(variant, rng)
    case 'cue.pickup':
      return pickup(variant, rng)
    case 'cue.sideBellHum':
      return sideBellHum(variant, rng)
    case 'cue.sideBellRing':
      return sideBellRing(variant, rng)
    case 'cue.lampLight':
      return lampLight(variant, rng)
    case 'cue.greatBellCry':
      return greatBellCry(variant, rng)
    case 'cue.levelUp':
      return levelUp(variant, rng)
    case 'cue.uiTap':
      return uiTap(variant, rng)
    case 'cue.ambience':
      return ambience(variant.place, rng)
  }
}
