// 쓰는 것과 줍는 것(01의 5.1·7.2·8.5·12.4절). 거리는 m, 시간은 틱이다.
import type { PoiId } from '../shared/ids.ts'

export const USE = {
  /** F가 닿는 거리. 쓰는 것의 가장자리부터 잰다 */
  reach: 2,
  /** 울린 곁종에 이만큼 다가가면 닿은 것이다. 되살아날 자리가 된다 */
  touch: 6,
  /** 쓴 담금통이 다시 차기까지. 5분 */
  vatRefillTicks: 18_000,
} as const

/** 달구는 문. 문서에는 열이 식는 때가 없다 */
export const HOT_GATE = { coolTicks: 240 } as const

/** 능선의 바람 구간(01의 5.4절). 초당 0.1 단위 열기다 */
export const WIND_ZONE = { coolPerSec: 30 } as const

/** 받침에 끼운 쐐기의 반경(m). 쓰는 거리와 때리는 판정이 함께 쓴다 */
export const WEDGE = {
  radius: 0.45,
  /** 받침이 딸린 곁종. 끼우거나 박으면 여기에 닿은 것이다 */
  bell: 'poi.gateBell' satisfies PoiId,
} as const

/** 상자를 열면 차는 못물병의 칸 */
export const CHEST_FLASKS = 1

export const DROP = {
  reach: 3,
  /** 바닥에 함께 놓이는 수. 가방이 찬 채로 떼를 잡아도 황동부터는 남을 만큼이다 */
  pool: 160,
  /** 떨어지는 것을 볼 틈. 문서에 없는 값이다 */
  settleTicks: 20,
  /** 이만큼 떨어진 청크의 것은 사라진다. 5×5다 */
  chunks: 2,
} as const

/** 되울림 정예가 죽은 자리의 터짐(02의 9.4절) */
export const ECHO = { radius: 3.5, ticks: 54, damageMul: 1.8 } as const

/** 불이 들어온 구역의 탕도에서 더 빠르다 */
export const BRIGHT_ROAD_SPEED = 0.2

/** 안전 상태에서 저장하는 간격. 60초 */
export const SAVE_EVERY_TICKS = 3_600
