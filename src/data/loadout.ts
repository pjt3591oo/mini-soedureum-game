// 시작 전에 고르는 것(07의 2.4절 M1). 장비와 가방이 생기는 M2에서 정비 화면으로 바뀐다.
import type { HeadId, RattleId } from '../shared/ids.ts'

export const LOADOUT_HEADS = ['head.pick', 'head.broad', 'head.twin'] as const satisfies HeadId[]
export const LOADOUT_RATTLES = [
  'rattle.downbeat',
  'rattle.twiceQuench',
  'rattle.spreadingTemper',
] as const satisfies RattleId[]

export interface Loadout {
  head: (typeof LOADOUT_HEADS)[number]
  rattle: (typeof LOADOUT_RATTLES)[number]
}
/** 고르지 않고 시작해도 되는 기본 조합. 담금의 규칙을 바꾸지 않는 방울이라 처음 배우기 쉽다 */
export const DEFAULT_LOADOUT: Loadout = { head: 'head.pick', rattle: 'rattle.downbeat' }
