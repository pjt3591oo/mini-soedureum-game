// 규칙 값의 기본(06의 8.4절). 문양·방울·접사가 이 숫자를 바꾼다. 열기는 0.1 단위다.
import type { HeatBand } from '../shared/ids.ts'

export interface RuleSet {
  decayGraceTicks: number
  decayFloor: number
  killHeat: number
  dodgeHeat: number
  heavyHeat: number
  quenchRange: number
  executeMul: number
  quenchHeatShare: number
  explosionMul: number
  explosionRadiusAdd: number
  temperTicks: number
  temperSlots: number
  temperStageCap: number
  temperWear: 'time' | 'hits'
  boilTicks: number
  /** 백열 효과가 시작되는 열색 */
  whiteFrom: HeatBand
  /** 달군 형이 열리는 열기와 그 비용 */
  heatedFrom: number
  heatedCost: number
  /** 매질 장판의 지속 시간 */
  mediumFieldMul: number
  /** 모으기가 공격 속도의 영향을 받지 않는가 */
  fixedCharge: boolean
}

export const BASE_RULES: Readonly<RuleSet> = {
  decayGraceTicks: 120,
  decayFloor: 0,
  killHeat: 80,
  dodgeHeat: 100,
  heavyHeat: 120,
  quenchRange: 3.3,
  executeMul: 1,
  quenchHeatShare: 1,
  explosionMul: 1,
  explosionRadiusAdd: 0,
  temperTicks: 1200,
  temperSlots: 2,
  temperStageCap: 3,
  temperWear: 'time',
  boilTicks: 360,
  whiteFrom: 'white',
  heatedFrom: 500,
  heatedCost: 100,
  mediumFieldMul: 1,
  fixedCharge: false,
}
