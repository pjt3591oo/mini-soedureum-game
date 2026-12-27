// 가라앉은 거리(02의 19절)의 저장, 명령, 이벤트의 모양. 규칙은 sim/street, 숫자는 data/street.ts, 지도는 data/world/streetMap.ts다.
import type { RegionId } from './ids.ts'

export const STREET_REGION = 'region.sunkenStreet' satisfies RegionId

/** 저장의 선택 칸 `street`. 한 번도 들어간 적이 없으면 없다. 처음 값인 칸은 적지 않는다 */
export interface StreetSave {
  /** 들어간 횟수 */
  entered: number
  /** 안의 곁종을 울렸다 */
  rung?: true
  /** 비문을 읽었다 */
  read?: true
  /** 연 상자의 번호 0~7 */
  chests?: number[]
  /** 처치한 정예의 `PackSpawn.id` */
  elites?: number[]
  /** 거리 안에서 저장했다. 울린 곁종이나 어귀에서 다시 연다 */
  inside?: true
}

export type StreetCommand =
  /** 골짜기의 입구에 F를 쓸 수 있는 자리에서만. F도 같은 일을 한다 */
  | { type: 'enterStreet' }
  /** 거리 안이면 언제나. 거절은 `boss`(보스와 싸우는 중), `unavailable`. 쓰러진 동안에는 `revive`가 대신한다 */
  | { type: 'leaveStreet' }

export type StreetEventBody =
  /** 도편수 둘을 꺾어 입구가 열렸다. x, z는 입구의 자리다 */
  | { type: 'streetOpened'; x: number; z: number }
  /** 거리에 들어섰다. x, z는 거리 안의 자리다. 이 틱부터 `run.street`가 있고 땅은 `street.map`의 것이다 */
  | { type: 'streetEntered'; first: boolean; x: number; z: number }
  /** 골짜기의 땅에 섰다. x, z는 들판의 자리다 */
  | { type: 'streetLeft'; x: number; z: number }
