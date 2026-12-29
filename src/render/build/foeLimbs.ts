// 적의 팔다리 네 벌(04의 10.7절). 헝겊을 감은 마른 다리, 쇠판을 댄 다리, 짐승의 다리, 굳은 덩이의 다리다.
// 관절에서 −y로 1 m이고 +x가 무릎 쪽이다. 색은 인스턴스에서 받으므로 명암만으로 감은 띠와 판을 가른다.
import { hull } from './delveFoesMesh.ts'
import { TINTED } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { PartBuilder } from './partBuilder.ts'
import type { Workshop } from './regionFoesMesh.ts'

/** 팔다리에 두른 띠 하나. 앞뒤로 기울어 감긴다 */
function wrap(part: PartBuilder, y: number, half: number, tilt: number, x = 0): void {
  if (part.detail === 'shell') return
  part.at([x, y, 0], [0, tilt, 0], () => {
    hull(part, [
      { y: -0.05, hx: half, hz: half * 0.96, cut: 0.4 * half, tone: 0.5 },
      { y: 0.05, hx: half * 1.06, hz: half * 1.02, cut: 0.4 * half, tone: 0.62 },
    ])
  })
}
/** 발가락이나 발톱. 뿌리에서 끝으로 좁아진다 */
function claws(part: PartBuilder, from: Point, reach: number, half: number, spread: number): void {
  for (const side of [-1, 0, 1]) {
    const z = from[2] + side * spread
    part.spike(
      [from[0], from[1], z],
      [from[0] + reach * (side ? 0.9 : 1), -0.095, z + side * 0.03],
      half,
      4,
      1.1,
    )
  }
}

export const FOE_LIMB_SHAPES = {
  // ── 헝겊을 감은 마른 팔다리 ─────────────────────
  ragUpper({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -1.02, hx: 0.055, hz: 0.055, cut: 0.022, tone: 0.7 },
      { y: -0.62, x: 0.008, hx: 0.074, hz: 0.07, cut: 0.03, tone: 0.9 },
      { y: -0.24, x: 0.012, hx: 0.096, hz: 0.088, cut: 0.036 },
      { y: 0.06, hx: 0.07, hz: 0.07, cut: 0.028 },
    ])
    wrap(part, -0.44, 0.09, 0.2, 0.01)
    wrap(part, -0.7, 0.078, -0.16, 0.008)
  },
  ragLower({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -1, hx: 0.044, hz: 0.044, cut: 0.018, tone: 0.65 },
      { y: -0.66, x: -0.008, hx: 0.054, hz: 0.054, cut: 0.022, tone: 0.85 },
      { y: -0.32, x: -0.026, hx: 0.082, hz: 0.074, cut: 0.032 },
      { y: 0.05, hx: 0.06, hz: 0.06, cut: 0.024 },
    ])
    // 무릎뼈
    hull(part, [
      { y: -0.1, x: 0.045, hx: 0.036, hz: 0.045, cut: 0.018, tone: 1.15 },
      { y: 0.09, x: 0.04, hx: 0.04, hz: 0.05, cut: 0.018 },
    ])
    wrap(part, -0.5, 0.072, 0.22, -0.016)
    wrap(part, -0.74, 0.06, -0.18, -0.004)
    wrap(part, -0.92, 0.056, 0.12)
  },
  ragFoot({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -0.1, x: 0.055, hx: 0.15, hz: 0.078, cut: 0.04, tone: 0.6 },
      { y: -0.05, x: 0.045, hx: 0.135, hz: 0.074, cut: 0.036, tone: 0.95 },
      { y: 0.07, x: -0.005, hx: 0.062, hz: 0.06, cut: 0.026 },
    ])
    claws(part, [0.165, -0.07, 0], 0.085, 0.03, 0.045)
  },
  /** 자루를 쥔 손. 마디 넷과 엄지 */
  ragFist({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -0.12, x: 0.012, hx: 0.052, hz: 0.07, cut: 0.024, tone: 0.8 },
      { y: -0.03, x: 0.004, hx: 0.066, hz: 0.078, cut: 0.028 },
      { y: 0.05, hx: 0.044, hz: 0.046, cut: 0.018, tone: 0.7 },
    ])
    for (const z of [-0.05, 0, 0.05]) {
      hull(part, [
        { y: -0.13, x: 0.068, z, hx: 0.022, hz: 0.021, cut: 0.008, tone: 0.75 },
        { y: -0.04, x: 0.078, z, hx: 0.026, hz: 0.022, cut: 0.009, tone: 1.12 },
      ])
    }
  },

  // ── 쇠판을 댄 굵은 팔다리 ───────────────────────
  ironUpper({ part }: Workshop) {
    part.use(TINTED)
    // 판 사이로 드러난 어두운 속심
    hull(part, [
      { y: -1.02, hx: 0.056, hz: 0.056, cut: 0.02, tone: 0.32 },
      { y: 0.05, hx: 0.06, hz: 0.06, cut: 0.02, tone: 0.32 },
    ])
    hull(part, [
      { y: -0.84, x: 0.008, hx: 0.072, hz: 0.07, cut: 0.024, tone: 0.8 },
      { y: -0.4, x: 0.012, hx: 0.092, hz: 0.088, cut: 0.03 },
      { y: -0.36, x: 0.012, hx: 0.084, hz: 0.08, cut: 0.028, tone: 0.45 },
    ])
    hull(part, [
      { y: -0.4, x: 0.008, hx: 0.094, hz: 0.09, cut: 0.03, tone: 1.05 },
      { y: 0.02, hx: 0.104, hz: 0.1, cut: 0.034, tone: 1.1 },
      { y: 0.09, hx: 0.07, hz: 0.07, cut: 0.026 },
    ])
  },
  ironLower({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -0.99, hx: 0.052, hz: 0.052, cut: 0.018, tone: 0.32 },
      { y: 0.05, hx: 0.058, hz: 0.058, cut: 0.02, tone: 0.32 },
    ])
    // 종아리를 감싼 판. 발목에서 다시 벌어진다
    hull(part, [
      { y: -0.94, x: 0.006, hx: 0.082, hz: 0.078, cut: 0.026, tone: 0.8 },
      { y: -0.76, x: 0.004, hx: 0.062, hz: 0.062, cut: 0.022, tone: 0.95 },
      { y: -0.3, x: -0.006, hx: 0.09, hz: 0.082, cut: 0.03 },
      { y: -0.14, x: 0.004, hx: 0.084, hz: 0.078, cut: 0.028, tone: 0.5 },
    ])
    // 모난 무릎덮개
    hull(part, [
      { y: -0.2, x: 0.066, hx: 0.022, hz: 0.036, cut: 0.012, tone: 0.9 },
      { y: -0.04, x: 0.076, hx: 0.044, hz: 0.076, cut: 0.024, tone: 1.2 },
      { y: 0.13, x: 0.056, hx: 0.032, hz: 0.054, cut: 0.02 },
    ])
  },
  ironFoot({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -0.1, x: 0.05, hx: 0.17, hz: 0.092, cut: 0.045, tone: 0.55 },
      { y: -0.045, x: 0.04, hx: 0.16, hz: 0.088, cut: 0.042 },
      { y: 0.0, x: 0.015, hx: 0.11, hz: 0.08, cut: 0.034, tone: 0.7 },
      { y: 0.09, x: -0.012, hx: 0.07, hz: 0.07, cut: 0.028, tone: 1.1 },
    ])
    // 겹친 발등의 판
    hull(part, [
      { y: -0.075, x: 0.135, hx: 0.062, hz: 0.082, cut: 0.03, tone: 0.75 },
      { y: -0.015, x: 0.105, hx: 0.048, hz: 0.07, cut: 0.024, tone: 1.2 },
    ])
  },
  ironFist({ part }: Workshop) {
    part.use(TINTED)
    // 벌어진 소매 판과 네모난 주먹
    hull(part, [
      { y: -0.14, x: 0.012, hx: 0.066, hz: 0.084, cut: 0.024, tone: 0.85 },
      { y: -0.02, x: 0.006, hx: 0.078, hz: 0.09, cut: 0.028 },
      { y: 0.01, hx: 0.06, hz: 0.066, cut: 0.022, tone: 0.4 },
    ])
    hull(part, [
      { y: 0.0, hx: 0.064, hz: 0.068, cut: 0.024, tone: 0.9 },
      { y: 0.11, hx: 0.09, hz: 0.092, cut: 0.032, tone: 1.15 },
    ])
    hull(part, [
      { y: -0.12, x: 0.08, hx: 0.02, hz: 0.072, cut: 0.008, tone: 0.8 },
      { y: -0.05, x: 0.088, hx: 0.022, hz: 0.078, cut: 0.008, tone: 1.2 },
    ])
  },

  // ── 짐승의 다리 ───────────────────────────────
  beastUpper({ part }: Workshop) {
    part.use(TINTED)
    // 뒤로 부푼 넓적다리
    hull(part, [
      { y: -1.03, x: 0.006, hx: 0.05, hz: 0.046, cut: 0.02, tone: 0.7 },
      { y: -0.72, x: -0.006, hx: 0.068, hz: 0.056, cut: 0.026, tone: 0.85 },
      { y: -0.34, x: -0.03, hx: 0.12, hz: 0.082, cut: 0.036 },
      { y: 0.0, x: -0.016, hx: 0.118, hz: 0.084, cut: 0.036, tone: 1.1 },
      { y: 0.13, hx: 0.06, hz: 0.05, cut: 0.022 },
    ])
  },
  beastLower({ part }: Workshop) {
    part.use(TINTED)
    // 뼈마디와 힘줄. 가운데가 가늘고 발목이 다시 굵다
    hull(part, [
      { y: -1.02, x: 0.03, hx: 0.062, hz: 0.056, cut: 0.024, tone: 0.6 },
      { y: -0.86, x: 0.006, hx: 0.046, hz: 0.044, cut: 0.018, tone: 0.85 },
      { y: -0.44, x: -0.012, hx: 0.044, hz: 0.04, cut: 0.018 },
      { y: -0.14, x: -0.016, hx: 0.066, hz: 0.054, cut: 0.024, tone: 1.1 },
      { y: 0.06, hx: 0.052, hz: 0.048, cut: 0.02 },
    ])
    // 뒤로 솟은 며느리뼈
    part.spike([-0.03, -0.1, 0], [-0.13, 0.03, 0], 0.036, 4, 1.15)
    for (const z of [-0.032, 0.032]) {
      part.spike([0.06, -0.95, z], [0.15, -1.04, z * 1.5], 0.026, 4, 1.25)
    }
  },
  beastFoot({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -0.1, x: 0.04, hx: 0.12, hz: 0.09, cut: 0.045, tone: 0.65 },
      { y: -0.03, x: 0.03, hx: 0.11, hz: 0.082, cut: 0.04 },
      { y: 0.07, x: -0.01, hx: 0.056, hz: 0.052, cut: 0.024 },
    ])
    claws(part, [0.12, -0.05, 0], 0.15, 0.036, 0.055)
  },
  beastFist({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -0.1, x: 0.01, hx: 0.056, hz: 0.082, cut: 0.03, tone: 0.75 },
      { y: 0.0, hx: 0.066, hz: 0.08, cut: 0.03 },
      { y: 0.07, hx: 0.05, hz: 0.05, cut: 0.022 },
    ])
    // 갈퀴처럼 굽은 손톱
    for (const z of [-0.058, 0, 0.058]) {
      part.spike([0.026, -0.08, z], [0.085, -0.25, z * 1.35], 0.032, 4, 1.15)
    }
  },

  // ── 흙과 찌꺼기가 굳은 덩이 ─────────────────────
  lumpUpper({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -1.03, x: 0.006, hx: 0.07, hz: 0.066, cut: 0.028, tone: 0.65 },
      { y: -0.74, x: 0.018, z: 0.006, hx: 0.098, hz: 0.09, cut: 0.04, tone: 0.95 },
      { y: -0.56, x: -0.004, hx: 0.078, hz: 0.08, cut: 0.03, tone: 0.7 },
      { y: -0.22, x: -0.012, z: -0.006, hx: 0.11, hz: 0.104, cut: 0.044, tone: 1.08 },
      { y: 0.08, hx: 0.076, hz: 0.076, cut: 0.03 },
    ])
  },
  lumpLower({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -1, hx: 0.092, hz: 0.088, cut: 0.036, tone: 0.55 },
      { y: -0.78, x: 0.004, hx: 0.074, hz: 0.072, cut: 0.03, tone: 0.85 },
      { y: -0.5, x: 0.014, hx: 0.094, hz: 0.088, cut: 0.036, tone: 1.05 },
      { y: -0.34, x: -0.004, hx: 0.076, hz: 0.078, cut: 0.03, tone: 0.75 },
      { y: 0.06, hx: 0.082, hz: 0.078, cut: 0.032, tone: 1.1 },
    ])
    if (part.detail === 'shell') return
    // 덧붙어 굳은 조각
    part.spike([0.05, -0.12, 0.03], [0.13, -0.02, 0.05], 0.05, 5, 1.2)
    part.spike([-0.03, -0.62, -0.05], [-0.1, -0.5, -0.09], 0.045, 5, 1.1)
  },
  lumpFoot({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -0.1, x: 0.03, hx: 0.16, hz: 0.125, cut: 0.06, tone: 0.55 },
      { y: -0.03, x: 0.03, hx: 0.145, hz: 0.115, cut: 0.055 },
      { y: 0.08, x: -0.005, hx: 0.084, hz: 0.082, cut: 0.036, tone: 1.1 },
    ])
    for (const z of [-0.06, 0.06]) {
      hull(part, [
        { y: -0.1, x: 0.165, z, hx: 0.045, hz: 0.046, cut: 0.02, tone: 0.7 },
        { y: -0.03, x: 0.15, z, hx: 0.036, hz: 0.04, cut: 0.018, tone: 1.12 },
      ])
    }
  },
  lumpFist({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -0.17, x: 0.014, hx: 0.074, hz: 0.086, cut: 0.038, tone: 0.7 },
      { y: -0.08, x: 0.014, hx: 0.108, hz: 0.116, cut: 0.05 },
      { y: 0.02, x: 0.0, hx: 0.092, hz: 0.096, cut: 0.042, tone: 1.1 },
      { y: 0.09, hx: 0.06, hz: 0.06, cut: 0.026 },
    ])
    for (const z of [-0.07, 0, 0.07]) {
      hull(part, [
        { y: -0.15, x: 0.1, z, hx: 0.026, hz: 0.03, cut: 0.012, tone: 0.75 },
        { y: -0.07, x: 0.118, z, hx: 0.03, hz: 0.032, cut: 0.013, tone: 1.15 },
      ])
    }
  },
}
