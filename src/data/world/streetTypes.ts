// 가라앉은 거리의 지도의 모양. 값은 data/world/streetMap.ts, 규칙은 sim/street, 그리는 쪽은 뷰의 `run.street.map`을 읽는다.
import type { Vec2 } from '../../shared/types.ts'
import type { Structure } from './structures.ts'

/** 구역의 표정: 어귀의 집들, 대장장이 골목, 장터, 물 없는 수로, 종루 마당 */
export type StreetQuarter = 'gate' | 'smith' | 'market' | 'canal' | 'belfry'
export type StreetLook = 'road' | 'lane' | 'plaza' | 'canal' | 'court' | 'belfry'

/** 걷는 바닥의 네모. 높이는 0이고, 서로 겹쳐 이어진다. 네모의 합이 걸을 수 있는 땅의 전부다 */
export interface StreetFloor extends Vec2 {
  id: string
  halfX: number
  halfZ: number
  look: StreetLook
  quarter: StreetQuarter
}
/** 걷지 못하는 덩이(굳은 쇳물과 집의 몸통). 바닥의 여집합이라 바닥과 겹치지 않는다 */
export interface StreetSolid extends Vec2 {
  halfX: number
  halfZ: number
}
export interface StreetSpot extends Vec2 {
  /** `poi.…` */
  id: string
  facing: number
}

/** 손으로 정한 하나의 지도. 언제나 같은 객체다 */
export interface StreetMap {
  /** 바닥이 모두 드는 네모 */
  area: { x: number; z: number; halfX: number; halfZ: number }
  /** 들어서는 자리와 보는 쪽 */
  start: Vec2 & { facing: number }
  floors: readonly StreetFloor[]
  solids: readonly StreetSolid[]
  /**
   * 그릴 구조물 모두. 바닥의 변을 따라 덩이 안에 선 집과 둔덕(`facades`)과, 바닥 안에 선 것(`props`)이다.
   * 막는 자리는 `solids`와 `props`에서 나온다
   */
  facades: readonly Structure[]
  props: readonly Structure[]
  /** 곁종 하나, 상자 여덟(차례가 번호다), 비문 하나, 나가는 계단 */
  bell: StreetSpot
  chests: readonly StreetSpot[]
  plate: StreetSpot
  exit: StreetSpot
  /** 종루 마당. 가운데와 반경, 매단 종 셋의 자리(차례가 `ringer.bells`의 번호다) */
  yard: Vec2 & { radius: number; bells: readonly Vec2[] }
}
