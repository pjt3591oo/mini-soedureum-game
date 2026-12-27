// 능력치 한 점의 효과와 세부 수치의 상한(spec/growth.md의 1절). 0.1이 10%다.
import type { AttributeId } from '../shared/growthIds.ts'

export const ATTRIBUTE_GAINS = {
  /** W의 레벨 괄호에 더한다 */
  might: { power: 0.02 },
  /** 최대 생명은 레벨 1의 비율이다 */
  grit: { health: 0.03, armor: 1 },
  deft: { crit: 0.008, critDamage: 0.02, attackSpeed: 0.003 },
  ember: { skillPower: 0.02, heatGain: 0.01, cooldown: 0.005 },
  quenching: { quenchPower: 0.02, temperTime: 0.01 },
} as const

/** 세부 수치의 상한. 치명타 피해는 기본 0.5를 뺀 것이다 */
export const STAT_CAPS = {
  attackSpeed: 0.2,
  critChance: 0.6,
  critDamage: 0.7,
  cooldown: 0.3,
  heatGain: 0.3,
  moveSpeed: 0.25,
  ailResist: 0.6,
  eliteDamage: 0.25,
} as const

/** 레벨마다 완력 1, 맷집 1을 권하고, 나머지 한 점은 이 차례로 돈다. 레벨 2가 첫째다 */
export const SUGGESTED_TURNS = [
  'attribute.deft',
  'attribute.ember',
  'attribute.quenching',
] as const satisfies AttributeId[]
