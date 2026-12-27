// 새 적과 두 보스와 굴의 파형(02의 15.2절 22번의 변주). 큐를 늘리지 않고 무거운 쇠가 떨어지는 소리의 갈래로 둔다.
// 모두 낮은 쿵이 먼저 서고, 무엇이 부서졌는지는 뒤따르는 결이 가른다: 불길, 재, 쇠판, 구르는 바퀴, 돌.
import type { WeightKind } from '../../data/soundCues.ts'
import type { RngState } from '../../shared/rng.ts'
import { addForce } from './battleLayers.ts'
import { addBody, addNoise, type Clip, glide, mono, struck } from './dsp.ts'
import { addChime, addSteam, drawSketch, type Sketch } from './growCues.ts'
import {
  addBulk,
  addClick,
  addFlame,
  addScraps,
  addThump,
  between,
  drift,
  pin,
  quarterRate,
} from './placeLayers.ts'

const STONE = { material: 'drum', decay: 0.08 } as const
const PLATE = { material: 'plate', jitter: 0.03 } as const

const SKETCHES: Record<WeightKind, Sketch> = {
  /** 부싯돌이가 터진다. 짧고 두꺼운 폭발에 불길이 말린다. 스무 번 이어져도 귀가 아프지 않게 높은 날이 없다 */
  pop: {
    ...{ seconds: [0.5, 0.5], peakDb: -6.4 },
    draw(out, rng) {
      addClick(out, rng, { hz: 760, gain: 2.4, hold: 0.034 })
      addForce(out, { from: 170, to: 44, gain: 1.6, decay: 0.34, hold: 0.03, drive: 2.6 })
      addBulk(out, rng, { hz: 118, gain: 2.2, hold: 0.24 })
      addFlame(out, rng, { hz: 270, gain: 2, hold: 0.34, at: 0.012 })
      addScraps(out, rng, { ...STONE, count: 4, spread: 0.16, hz: 300, gain: 0.5, at: 0.04 })
    },
  },
  /** 항아리가 깨진다. 두꺼운 독이 쪼개지고 재가 쏟아진다 */
  urn: {
    ...{ seconds: [0.86, 0.86], peakDb: -6 },
    draw(out, rng) {
      addClick(out, rng, { hz: 980, gain: 3, hold: 0.034 })
      addThump(out, { hz: 52, gain: 1.6, hold: 0.42 })
      addBulk(out, rng, { hz: 150, gain: 2, hold: 0.2 })
      addBody(out, rng, { ...PLATE, hz: 174, gain: 1.1, decay: 0.14, damp: 0.4 })
      for (const at of [0.02, 0.06, 0.13]) {
        addClick(out, rng, { hz: 700, gain: 1.6 - 6 * at, hold: 0.03, at })
      }
      addScraps(out, rng, { ...STONE, count: 14, spread: 0.42, hz: 380, gain: 0.9, at: 0.03 })
      addSteam(out, rng, { hz: 700, gain: 1.1, hold: 0.62, at: 0.05 })
    },
  },
  /** 수레가 벽에 박힌다. 쇠상자가 통째로 울고 돌이 무너진다 */
  crash: {
    ...{ seconds: [0.92, 0.92], peakDb: -5.7 },
    draw(out, rng) {
      addClick(out, rng, { hz: 900, gain: 4, hold: 0.05 })
      addForce(out, { from: 150, to: 38, gain: 2, decay: 0.6, hold: 0.06, drive: 3 })
      addBulk(out, rng, { hz: 108, gain: 2.6, hold: 0.4 })
      for (const [hz, at] of [
        [92, 0],
        [139, 0.012],
        [207, 0.03],
      ]) {
        addBody(out, rng, { ...PLATE, hz, gain: 1.4, decay: 0.5, at })
      }
      addScraps(out, rng, { ...STONE, count: 16, spread: 0.6, hz: 260, gain: 1, at: 0.06 })
    },
  },
  /** 수레에 작은 몸이 치인다 */
  ram: {
    ...{ seconds: [0.36, 0.36], peakDb: -8 },
    draw(out, rng) {
      addClick(out, rng, { hz: 700, gain: 2.2, hold: 0.03 })
      addThump(out, { hz: 58, gain: 1.4, hold: 0.24 })
      addBulk(out, rng, { hz: 150, gain: 1.8, hold: 0.15 })
      addBody(out, rng, { ...PLATE, hz: 165, gain: 0.8, decay: 0.12 })
    },
  },
  /** 모루가 땅에 박힌다. 가장 무겁다. 땅이 꺼지고 모루가 낮게 오래 운다 */
  anvil: {
    ...{ seconds: [1, 1], peakDb: -5.7 },
    draw(out, rng) {
      addClick(out, rng, { hz: 1000, gain: 4.2, hold: 0.05 })
      addForce(out, { from: 160, to: 34, gain: 2.4, decay: 0.8, hold: 0.09, drive: 3.4 })
      addBulk(out, rng, { hz: 96, gain: 2.6, hold: 0.46 })
      addChime(out, rng, { hz: 98, gain: 1.4, decay: 1, beat: 3 })
      addChime(out, rng, { hz: 146.83, gain: 0.7, decay: 0.7, beat: 5 })
      addScraps(out, rng, { ...STONE, count: 14, spread: 0.55, hz: 250, gain: 1, at: 0.07 })
    },
  },
  /** 충격의 고리가 지나간다. 땅이 둘레로 우르르 솟는다 */
  wave: {
    ...{ seconds: [0.82, 0.82], peakDb: -6.8 },
    draw(out, rng) {
      addThump(out, { hz: 46, gain: 1.6, hold: 0.5 })
      for (let i = 0; i < 6; i++) {
        const at = 0.045 * i + between(rng, 0, 0.012)
        const gain = 1.2 - 0.14 * i
        addBulk(out, rng, { hz: 130 - 7 * i, gain, hold: 0.16, at })
        addScraps(out, rng, { ...STONE, count: 3, spread: 0.08, hz: 290, gain: 0.6 * gain, at })
      }
      const roll = drift(rng, 1, 19)
      addNoise(out, rng, {
        ...{ hz: glide(420, 130, 0.6), gain: (t) => 1.6 * struck(0.04, 0.75)(t) * (0.5 + roll(t)) },
        ...{ q: 0.7, pass: 'low' },
      })
    },
  },
  /** 바퀴가 벽에서 튕긴다. 나무 테와 쇠띠가 함께 삐걱인다 */
  bounce: {
    ...{ seconds: [0.78, 0.78], peakDb: -6 },
    draw(out, rng) {
      addClick(out, rng, { hz: 820, gain: 3.4, hold: 0.045 })
      addForce(out, { from: 160, to: 42, gain: 1.8, decay: 0.46, hold: 0.04, drive: 2.8 })
      addBulk(out, rng, { hz: 124, gain: 2.4, hold: 0.28 })
      addBody(out, rng, { ...PLATE, hz: 118, gain: 1.4, decay: 0.4 })
      // 물받이 판이 차례로 덜컥인다
      for (let i = 0; i < 5; i++) {
        addBulk(out, rng, {
          hz: 200 - 12 * i,
          gain: 0.8 - 0.1 * i,
          hold: 0.07,
          at: 0.1 + 0.075 * i,
        })
      }
    },
  },
  /** 바퀴가 옆으로 넘어진다. 큰 테가 땅을 치고 돌며 멎는다 */
  topple: {
    ...{ seconds: [0.94, 0.94], peakDb: -6 },
    draw(out, rng) {
      addClick(out, rng, { hz: 760, gain: 3, hold: 0.045 })
      addForce(out, { from: 140, to: 36, gain: 2, decay: 0.6, hold: 0.06, drive: 3 })
      addBulk(out, rng, { hz: 104, gain: 2.4, hold: 0.36 })
      // 엎어진 접시처럼 돌며 닿는 간격이 준다
      let [at, gap, gain] = [0.24, 0.17, 1.2]
      for (let i = 0; i < 6; i++) {
        addThump(out, { hz: 62, gain: 0.9 * gain, hold: 0.13, at })
        addBody(out, rng, { ...PLATE, hz: 124, gain, decay: 0.14, at })
        at += gap
        gap *= 0.78
        gain *= 0.78
      }
    },
  },
  /** 땅이 갈라진다. 먼 데서부터 우르르 올라와 한 번 크게 꺼진다 */
  quake: {
    ...{ seconds: [0.94, 0.94], peakDb: -6 },
    draw(out, rng) {
      const shake = drift(rng, 1, 23)
      const swell = (t: number) => (t < 0.4 ? (t / 0.4) ** 1.6 : 10 ** (-2.4 * (t - 0.4)))
      addNoise(out, rng, {
        ...{ hz: () => 150, gain: (t) => 3 * swell(t) * (0.35 + shake(t)), q: 0.8, pass: 'low' },
      })
      for (let i = 0; i < 7; i++) {
        const at = 0.05 * i + between(rng, 0, 0.03)
        addScraps(out, rng, { ...STONE, count: 2, spread: 0.06, hz: 240, gain: 0.3 + 0.1 * i, at })
      }
      addClick(out, rng, { hz: 640, gain: 2.6, hold: 0.05, at: 0.4 })
      addThump(out, { hz: 40, gain: 2.2, hold: 0.62, at: 0.4 })
      addBulk(out, rng, { hz: 100, gain: 2.2, hold: 0.36, at: 0.4 })
      addScraps(out, rng, { ...STONE, count: 10, spread: 0.4, hz: 270, gain: 0.8, at: 0.44 })
    },
  },
  /** 쇠문이 끌려 올라간다. 사슬이 톱니에 걸리며 돈다 */
  gate: {
    ...{ seconds: [1.06, 1.06], peakDb: -8 },
    draw(out, rng) {
      addThump(out, { hz: 54, gain: 1.1, hold: 0.26 })
      for (let i = 0; i < 7; i++) {
        const at = 0.115 * i + between(rng, 0, 0.012)
        addClick(out, rng, { hz: 760, gain: 0.9, hold: 0.022, at })
        addBody(out, rng, { ...PLATE, hz: 150 + 5 * i, gain: 0.7, decay: 0.1, at })
        addBulk(out, rng, { hz: 128, gain: 0.7, hold: 0.09, at })
      }
      const grind = drift(rng, 1, 31)
      addNoise(out, rng, {
        ...{
          hz: () => 260,
          gain: (t) => 0.9 * (t < 0.82 ? 0.3 + grind(t) : 0),
          q: 0.9,
          pass: 'low',
        },
      })
      addThump(out, { hz: 48, gain: 1.6, hold: 0.24, at: 0.82 })
      addBulk(out, rng, { hz: 118, gain: 1.4, hold: 0.18, at: 0.82 })
    },
  },
  /** 쇠문이 떨어져 닫힌다. 뒤가 막혔다 */
  gateShut: {
    ...{ seconds: [0.94, 0.94], peakDb: -6 },
    draw(out, rng) {
      for (let i = 0; i < 3; i++) {
        addClick(out, rng, { hz: 800, gain: 0.9, hold: 0.018, at: 0.035 * i })
      }
      addClick(out, rng, { hz: 900, gain: 3.6, hold: 0.05, at: 0.13 })
      addThump(out, { hz: 40, gain: 2.2, hold: 0.62, at: 0.13 })
      addBulk(out, rng, { hz: 104, gain: 2.4, hold: 0.36, at: 0.13 })
      addBody(out, rng, { ...PLATE, hz: 110, gain: 1.6, decay: 0.62, at: 0.13 })
      addScraps(out, rng, { ...STONE, count: 7, spread: 0.3, hz: 280, gain: 0.6, at: 0.2 })
    },
  },
}

/** 어두운 소리라 12 kHz로 줄여 담는다. 버퍼의 상한을 지킨다 */
export function weightStrike(kind: WeightKind, rng: RngState): Clip {
  const made = drawSketch(SKETCHES[kind], false, rng)
  return pin(quarterRate('channels' in made ? made : mono(made)))
}
