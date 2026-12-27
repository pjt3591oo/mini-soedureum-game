// 그을음나방 떼(02의 9.3절, 03의 5.1절). 거리는 m, 시간은 틱, 열기는 0.1 단위다.
import type { HeatBand } from '../shared/ids.ts'

export const MOTHS = {
  /** 떼 하나의 마리 수. 풀이 모자라면 남은 만큼만 깨운다 */
  perSwarm: 8,
  pool: 128,
  speed: 5,
  /** 떼의 반경과 한 마리의 반폭 */
  swarmRadius: 1.2,
  radius: 0.125,
  /** 나는 높이 */
  height: { min: 0.6, max: 1.6 },
  touchHeat: 30,
  killHeat: 20,
  // 아래는 문서에 없는 값이다
  /** 둘레를 도는 빠르기(라디안/틱)와, 도는 반경이 줄었다 느는 빠르기 */
  orbit: 0.045,
  weave: 0.028,
} as const

/** 열색마다 떼가 끌리는 거리와, 떼에서 따라오는 몫 */
export const MOTH_PULL: Readonly<Record<HeatBand, { distance: number; share: number }>> = {
  black: { distance: 6, share: 0.25 },
  red: { distance: 10, share: 0.5 },
  yellow: { distance: 14, share: 0.75 },
  white: { distance: 18, share: 1 },
}
