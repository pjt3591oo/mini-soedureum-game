// 싸움을 바꾸는 이름쇠의 파형(02의 15.2절 16·18·19·20·25·27번의 변주). 큐를 늘리지 않는다.
// 직업의 소리와 같은 재료로 만들되 저마다 한 가지가 다르다: 모루의 쨍, 들숨, 박히는 못, 뒤집힌 날, 종의 긴 울음.
import type { UniqueSoundKind } from '../../data/soundCues.ts'
import type { RngState } from '../../shared/rng.ts'
import { addForce } from './battleLayers.ts'
import { addBody, addNoise, addSweep, type Clip, glide, struck, type Wave } from './dsp.ts'
import { addChime, addSteam, drawSketch, type Sketch } from './growCues.ts'
import {
  addBulk,
  addClick,
  addFlame,
  addScraps,
  addThump,
  between,
  drift,
  hush,
} from './placeLayers.ts'

const STONE = { material: 'drum', decay: 0.07 } as const
const BLADE = { material: 'bar', contact: 0.001, jitter: 0.008, bright: 0.45 } as const

const SKETCHES: Record<UniqueSoundKind, Sketch> = {
  /** 모루 인장. 모루가 쨍 울고 땅이 앞으로 갈라져 나간다 */
  anvil: {
    ...{ seconds: [0.84, 0.84], peakDb: -5.6 },
    draw(out, rng) {
      addClick(out, rng, { hz: 1300, gain: 3.6, hold: 0.04 })
      addThump(out, { hz: 43, gain: 1.7, hold: 0.62 })
      addBulk(out, rng, { hz: 122, gain: 2, hold: 0.3 })
      addBody(out, rng, { ...BLADE, hz: 220, gain: 1.3, decay: 0.5, bright: 0.6 })
      addChime(out, rng, { hz: 146.83, gain: 0.8, decay: 0.7, beat: 5 })
      for (let i = 0; i < 5; i++) {
        const at = 0.07 + 0.055 * i
        addThump(out, { hz: 62 - 3 * i, gain: 0.8 - 0.1 * i, hold: 0.16, at })
        addScraps(out, rng, { ...STONE, count: 3, spread: 0.06, hz: 340, gain: 0.7, at })
      }
    },
  },
  /** 이어 담그는 장갑. 쇳물이 치익 건너가 다시 터진다 */
  leap: {
    ...{ seconds: [0.7, 0.7], peakDb: -6 },
    draw(out, rng) {
      addSteam(out, rng, { hz: 1500, gain: 1.2, hold: 0.14, at: 0 })
      hush(out, 0.08, 0.012)
      addClick(out, rng, { hz: 1100, gain: 3.2, hold: 0.04, at: 0.08 })
      addForce(out, { from: 180, to: 46, gain: 1.2, decay: 0.4, hold: 0.03, drive: 2 })
      addThump(out, { hz: 46, gain: 1.5, hold: 0.46, at: 0.08 })
      addBulk(out, rng, { hz: 135, gain: 1.6, hold: 0.26, at: 0.08 })
      addChime(out, rng, { hz: 196, gain: 0.7, decay: 0.5, beat: 6, at: 0.085 })
      addSteam(out, rng, { hz: 1100, gain: 1.8, hold: 0.55, at: 0.1 })
    },
  },
  /** 깊은 허파. 크게 들이쉬었다가 뿜는다 */
  lung: {
    ...{ seconds: [0.86, 0.86], peakDb: -6.2 },
    draw(out, rng) {
      const swell = (t: number) => Math.min(t / 0.28, 1) ** 2 * (t < 0.3 ? 1 : 0)
      addNoise(out, rng, {
        hz: (t) => 240 + 620 * Math.min(t / 0.3, 1),
        gain: (t) => 2 * swell(t),
        ...{ q: 1, pass: 'band' },
      })
      hush(out, 0.31, 0.02)
      addClick(out, rng, { hz: 850, gain: 2.6, hold: 0.045, at: 0.32 })
      addThump(out, { hz: 45, gain: 1.7, hold: 0.46, at: 0.32 })
      addBulk(out, rng, { hz: 125, gain: 1.6, hold: 0.28, at: 0.32 })
      addFlame(out, rng, { hz: 310, gain: 2.6, hold: 0.52, at: 0.32 })
    },
  },
  /** 걷는 불담. 불길이 땅을 긁으며 나아가기 시작한다 */
  march: {
    ...{ seconds: [0.86, 0.86], peakDb: -7.8 },
    draw(out, rng) {
      for (let i = 0; i < 4; i++) {
        const at = 0.17 * i
        addThump(out, { hz: 54, gain: 0.9 + 0.1 * i, hold: 0.2, at })
        addBulk(out, rng, { hz: 140, gain: 0.8, hold: 0.12, at })
        addScraps(out, rng, { ...STONE, count: 3, spread: 0.08, hz: 320, gain: 0.5, at })
      }
      const lick = drift(rng, 1, 17)
      addNoise(out, rng, {
        hz: glide(260, 520, 0.8),
        gain: (t) => 1.7 * struck(0.12, 0.8)(t) * (0.5 + 0.6 * lick(t)),
        ...{ q: 0.8, pass: 'low' },
      })
    },
  },
  /** 모아 치는 장갑. 모인 추가 한꺼번에 떨어진다 */
  force: {
    ...{ seconds: [0.88, 0.88], peakDb: -4.6 },
    draw(out, rng) {
      addClick(out, rng, { hz: 1100, gain: 4.4, hold: 0.045 })
      addThump(out, { hz: 40, gain: 2, hold: 0.7 })
      addBulk(out, rng, { hz: 112, gain: 2.4, hold: 0.4 })
      for (const [hz, at] of [
        [98, 0],
        [131, 0.018],
        [165, 0.04],
      ]) {
        addBody(out, rng, { material: 'plate', hz, gain: 1.3, decay: 0.45, jitter: 0.03, at })
      }
      addScraps(out, rng, { ...STONE, count: 14, spread: 0.45, hz: 300, gain: 0.9, at: 0.05 })
    },
  },
  /** 못 박은 그물옷. 박힌 못들이 한 번 조인다 */
  nails: {
    ...{ seconds: [0.4, 0.4], peakDb: -9.6 },
    draw(out, rng) {
      addThump(out, { hz: 60, gain: 1, hold: 0.24 })
      addBulk(out, rng, { hz: 150, gain: 1, hold: 0.14 })
      for (let i = 0; i < 6; i++) {
        const at = 0.018 * i + between(rng, 0, 0.012)
        addClick(out, rng, { hz: 1100, gain: 1.2, hold: 0.016, at })
        addBody(out, rng, { ...BLADE, hz: 300 + 45 * i, gain: 0.45, decay: 0.07, at })
      }
    },
  },
  /** 쇠를 디딘 밑창. 발을 구르자 쇠판이 운다 */
  stomp: {
    ...{ seconds: [0.6, 0.6], peakDb: -6.4 },
    draw(out, rng) {
      addClick(out, rng, { hz: 850, gain: 2.8, hold: 0.036 })
      addThump(out, { hz: 47, gain: 1.6, hold: 0.44 })
      addBulk(out, rng, { hz: 128, gain: 1.8, hold: 0.24 })
      addBody(out, rng, { material: 'plate', hz: 131, gain: 1.2, decay: 0.3, jitter: 0.03 })
      addScraps(out, rng, { ...STONE, count: 7, spread: 0.24, hz: 320, gain: 0.6, at: 0.04 })
    },
  },
  /** 거울 끌날. 앞선 베임이 거꾸로 되돌아온다. 뒤로 갈수록 커졌다가 뚝 끊긴다 */
  shade: {
    ...{ seconds: [0.32, 0.32], peakDb: -10.4 },
    draw(out, rng) {
      const back = (t: number) => (t < 0.11 ? (t / 0.11) ** 2.4 : 0)
      addNoise(out, rng, {
        hz: glide(500, 1700, 0.11),
        gain: (t) => 2.2 * back(t),
        ...{ q: 1.2, pass: 'band' },
      })
      addClick(out, rng, { hz: 1300, gain: 1.8, hold: 0.018, at: 0.11 })
      addThump(out, { hz: 70, gain: 1.2, hold: 0.18, at: 0.11 })
      addBulk(out, rng, { hz: 180, gain: 1, hold: 0.09, at: 0.11 })
      addBody(out, rng, { ...BLADE, hz: 196, gain: 0.5, decay: 0.12, at: 0.11 })
    },
  },
  /** 실금 장갑. 금이 간 쇠가 유리처럼 터진다 */
  shatter: {
    ...{ seconds: [0.5, 0.5], peakDb: -8.6 },
    draw(out, rng) {
      addClick(out, rng, { hz: 1700, gain: 3, hold: 0.024 })
      addThump(out, { hz: 58, gain: 1.4, hold: 0.32 })
      addBulk(out, rng, { hz: 165, gain: 1.4, hold: 0.16 })
      addScraps(out, rng, { count: 14, spread: 0.26, hz: 760, gain: 0.5, decay: 0.06, at: 0.01 })
      addBody(out, rng, { material: 'plate', hz: 247, gain: 0.8, decay: 0.16, jitter: 0.03 })
    },
  },
  /** 밤을 디딘 밑창. 소리가 한 겹 가라앉고 낮은 숨이 돈다 */
  night: {
    ...{ seconds: [0.8, 0.8], peakDb: -8 },
    draw(out, rng) {
      addClick(out, rng, { hz: 700, gain: 1.2, hold: 0.03 })
      addSweep(out, { hz: glide(190, 68, 0.4), gain: struck(0.03, 0.5), edge: 0.8 })
      addNoise(out, rng, {
        ...{ hz: glide(820, 180, 0.6), gain: (t) => 1.5 * struck(0.05, 0.6)(t) },
        ...{ q: 0.9, pass: 'low' },
      })
      addChime(out, rng, { hz: 130.81, gain: 0.7, decay: 0.7, beat: 3 })
      addThump(out, { hz: 56, gain: 0.7, hold: 0.35 })
    },
  },
  /** 불씨나 쇳조각이 몸으로 빨려 든다 */
  feed: {
    ...{ seconds: [0.42, 0.42], peakDb: -12 },
    draw(out, rng) {
      for (let i = 0; i < 5; i++) {
        const at = 0.05 * i + between(rng, 0, 0.02)
        const gain = 0.4 + 0.12 * i
        addClick(out, rng, { hz: 1100, gain, hold: 0.014, at })
        addBody(out, rng, { ...BLADE, hz: 330 + 40 * i, gain: 0.6 * gain, decay: 0.06, at })
      }
      addBulk(out, rng, { hz: 190, gain: 1.5, hold: 0.13, at: 0.26 })
      addThump(out, { hz: 116, gain: 1, hold: 0.14, at: 0.26 })
    },
  },
  /** 종을 인 두건. 머리 위의 종이 크게 한 번 운다 */
  bellToll: {
    ...{ seconds: [1.08, 1.08], peakDb: -5.4 },
    draw(out, rng) {
      addClick(out, rng, { hz: 1200, gain: 3, hold: 0.036 })
      addThump(out, { hz: 46, gain: 1.5, hold: 0.7 })
      addBulk(out, rng, { hz: 130, gain: 1.4, hold: 0.28 })
      addChime(out, rng, { hz: 98, gain: 1.5, decay: 1.2, beat: 2.5 })
      addChime(out, rng, { hz: 196, gain: 0.9, decay: 1, beat: 4 })
      addChime(out, rng, { hz: 293.66, gain: 0.45, decay: 0.7, beat: 5 })
    },
  },
  /** 옛 이름패. 새긴 이름이 낮은 두 음으로 불린다 */
  name: {
    ...{ seconds: [1.04, 1.04], peakDb: -7 },
    draw(out, rng) {
      addThump(out, { hz: 49, gain: 1.2, hold: 0.5 })
      addBulk(out, rng, { hz: 140, gain: 1, hold: 0.2 })
      addClick(out, rng, { hz: 1000, gain: 1.6, hold: 0.03 })
      addChime(out, rng, { hz: 146.83, gain: 1.1, decay: 0.9, beat: 3 })
      addChime(out, rng, { hz: 220, gain: 1, decay: 0.8, beat: 4, at: 0.17 })
      addThump(out, { hz: 55, gain: 0.9, hold: 0.4, at: 0.17 })
      addFlame(out, rng, { hz: 330, gain: 0.8, hold: 0.7, at: 0.05 })
    },
  },
  /** 넷째 울림. 네 번 울리고 마지막이 가장 낮고 굵다 */
  fourth: {
    ...{ seconds: [0.96, 0.96], peakDb: -7 },
    draw(out, rng) {
      for (const [i, hz] of [293.66, 246.94, 220, 146.83].entries()) {
        const at = 0.085 * i
        const last = i === 3
        addClick(out, rng, { hz: 1200, gain: last ? 2 : 0.9, hold: 0.022, at })
        addChime(out, rng, {
          ...{ hz, gain: last ? 1.2 : 0.55, decay: last ? 0.8 : 0.35, beat: 5, at },
        })
      }
      addThump(out, { hz: 48, gain: 1.4, hold: 0.5, at: 0.255 })
      addBulk(out, rng, { hz: 130, gain: 1.1, hold: 0.22, at: 0.255 })
    },
  },
}

export const uniqueStrike = (kind: UniqueSoundKind, rng: RngState): Wave | Clip =>
  drawSketch(SKETCHES[kind], false, rng)
