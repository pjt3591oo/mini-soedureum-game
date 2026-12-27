// 정예의 수식마다 다는 부품(04의 10.4절): 등의 종, 어깨의 고드름 쇠, 사슬 갈고리와 그 고리.
// 넷째 외피판은 덩이쇠의 판을 그대로 쓴다. 치수는 정예의 1.3배를 곱하기 전이다. +x가 앞이다.
import type { RngState } from '../../shared/rng.ts'
import { cut, plateFace, scorched } from './finishes.ts'
import type { PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

export const ELITE_SHAPES = {
  /** 1.3배 뒤 지름 0.45, 높이 0.5 m. 원점이 종의 어깨 위 고리다 */
  eliteBell({ part, colors }: Workshop) {
    part.use({ color: colors.brass, rough: 0.5, edge: 1.3 }).loft([
      { y: -0.36, hx: 0.173, hz: 0.173, cut: 0.1 },
      { y: -0.3, hx: 0.16, hz: 0.16, cut: 0.09, tone: 0.8 },
      { y: -0.14, hx: 0.118, hz: 0.118, cut: 0.065 },
      { y: -0.04, hx: 0.08, hz: 0.08, cut: 0.045 },
    ])
    part.use(cut(colors)).loft([
      { y: -0.05, hx: 0.03, hz: 0.05, cut: 0.01 },
      { y: 0.025, hx: 0.022, hz: 0.036, cut: 0.01 },
    ])
  },
  /** 1.3배 뒤 길이 0.45 m의 쇠 다섯. 두 어깨에 걸쳐 아래로 뾰족하다 */
  eliteIcicles({ part, colors }: Workshop) {
    part.use({ ...plateFace(colors), edge: 1.3 }).loft([
      { y: -0.03, hx: 0.05, hz: 0.38, cut: 0.02 },
      { y: 0.03, hx: 0.04, hz: 0.36, cut: 0.02 },
    ])
    part.use(cut(colors))
    for (const [z, long] of [
      [-0.36, 0.346],
      [-0.19, 0.26],
      [0, 0.3],
      [0.19, 0.26],
      [0.36, 0.346],
    ]) {
      part.spike([0, 0, z], [-0.03, -long, z * 1.12], 0.05)
    }
  },
  /** 사슬의 고리 하나. 원점이 가운데고 +x로 누웠다 */
  eliteLink({ part, colors }: Workshop) {
    part.use(cut(colors))
    for (const z of [-0.055, 0.055]) {
      part.loft([
        { y: -0.02, z, hx: 0.15, hz: 0.02, cut: 0.008 },
        { y: 0.02, z, hx: 0.15, hz: 0.02, cut: 0.008 },
      ])
    }
    for (const x of [-0.13, 0.13]) {
      part.loft([
        { y: -0.02, x, hx: 0.02, hz: 0.07, cut: 0.008 },
        { y: 0.02, x, hx: 0.02, hz: 0.07, cut: 0.008 },
      ])
    }
  },
  /** 늘어뜨린 사슬과 갈고리. 1.3배 뒤 길이 0.9 m, 갈고리 폭 0.3 m. 원점이 매단 자리다 */
  eliteHook({ part, colors }: Workshop) {
    part.use(cut(colors))
    for (const [i, y] of [-0.07, -0.2, -0.33].entries()) {
      const [hx, hz] = i % 2 === 0 ? [0.055, 0.02] : [0.02, 0.055]
      part.loft([
        { y: y - 0.075, hx, hz, cut: 0.012 },
        { y: y + 0.075, hx, hz, cut: 0.012 },
      ])
    }
    part.use({ ...scorched(colors), edge: 2 }).loft([
      { y: -0.69, hx: 0.115, hz: 0.028, cut: 0.02 },
      { y: -0.6, hx: 0.1, hz: 0.032, cut: 0.02 },
      { y: -0.4, x: -0.05, hx: 0.034, hz: 0.034, cut: 0.014 },
    ])
    part.spike([0.085, -0.65, 0], [0.1, -0.47, 0], 0.034)
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
