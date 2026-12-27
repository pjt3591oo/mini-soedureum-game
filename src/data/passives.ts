// 지속 효과 여섯(spec/growth.md의 5.4절). 단계마다의 값이고 0번은 익히지 않은 것이다. 칸 없이 모두 함께 듣는다.
import type { PassiveId } from '../shared/growthIds.ts'

type Steps = readonly [0, number, number, number]

/** 화면에 보이기 시작하는 레벨 */
export const PASSIVE_FROM: Readonly<Record<PassiveId, number>> = {
  'passive.callus': 3,
  'passive.evenBreath': 3,
  'passive.keenEye': 5,
  'passive.sparkEye': 5,
  'passive.longArm': 7,
  'passive.bottleCraft': 7,
}
export const PASSIVE_IDS = Object.keys(PASSIVE_FROM) as PassiveId[]

export const PASSIVES = {
  /** 받는 피해 */
  callus: [0, 0.02, 0.04, 0.06],
  /** 구르기가 차는 시간 */
  evenBreath: [0, 0.06, 0.12, 0.18],
  /** 금 가거나 젖은 적에게 주는 피해 */
  keenEye: [0, 0.03, 0.06, 0.09],
  /** 못물병 회복 */
  bottleCraft: [0, 0.08, 0.16, 0.24],
  /** 완벽 회피 뒤의 치명타 확률 */
  sparkEye: [0, 0.08, 0.16, 0.24],
  /** 담금 거리와 줍는 거리(m) */
  longArm: [0, 0.3, 0.6, 0.9],
  longArmReach: [0, 1, 2, 3],
} as const satisfies Record<string, Steps>
