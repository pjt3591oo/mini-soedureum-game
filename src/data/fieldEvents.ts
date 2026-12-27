// 들판에서 저절로 벌어지는 사건 셋(02의 8.6절). 값은 모두 [가설]이다. 시간은 틱, 거리는 m다.
import type { FieldEventId } from '../shared/delve.ts'

export const FIELD_EVENT = {
  /** 처음까지, 그리고 사건 사이에 걷는 시간. 마을과 터에서는 줄지 않는다 */
  first: [5_400, 9_000] as const,
  between: [7_200, 13_200] as const,
  /** 자리를 못 찾으면 이만큼 뒤에 다시 본다 */
  retry: 120,
  /** 끝난 뒤 결과를 보이는 시간 */
  shown: 240,
  /** 플레이어에게서 떨어져 나는 거리 */
  away: [12, 20] as const,
  /** 이만큼 멀어지면 그만둔다 */
  leave: 55,
  /** 끝난 뒤 이만큼 멀어진 적은 사라진다 */
  forget: 34,
  /** 이 둘레에서는 나지 않는다 */
  clear: { village: 48, yard: 62, gate: 16, altar: 24 },
  /** 새 무리를 위해 남겨 두는 칸 */
  spare: 60,
} as const

export const FIELD_EVENT_TICKS: Readonly<Record<FieldEventId, number>> = {
  'event.thief': 1_500,
  'event.siege': 4_800,
  'event.surge': 3_600,
}

export const THIEF = {
  /** 길을 다시 고르는 간격과 내다보는 거리 */
  turnEvery: 10,
  look: 9,
  ways: 16,
  /** 이보다 앞서면 늦춰 준다 */
  ahead: 13,
  slow: 0.7,
  /** 맞을 때마다 흘리는 쇳조각의 등급과, 흘리는 간격 */
  spill: { grade: 1.2, every: 8 },
  /** 잡으면 */
  scrapGrade: 14,
} as const

export const SIEGE = {
  health: 100,
  waves: [10, 11, 13] as const,
  /** 다음 물결은 남은 수가 이 이하이거나 시간이 되면 온다 */
  callAt: 3,
  every: 1_200,
  /** 수레만 보고 가는 비율 */
  siegers: 0.6,
  /** 곁에 붙은 적 하나가 초마다 깎는 버팀 */
  gnaw: 1,
  /** 수레의 가장자리에서 이만큼 안이면 붙은 것이다 */
  reach: 1.5,
  /** 나오는 자리 */
  ring: [11, 15] as const,
  tell: 20,
} as const

export const SURGE = {
  every: 70,
  count: 7,
  most: 42,
  ring: [1.5, 6] as const,
  /** 등급마다 드는 처치 수 */
  marks: [20, 45, 75] as const,
} as const

export const EVENT_REWARD = {
  /** 쏟아지는 떼의 등급마다의 장비 수와 쇳조각의 등급 */
  surge: [
    { gear: 2, scrapGrade: 6 },
    { gear: 4, scrapGrade: 12 },
    { gear: 6, scrapGrade: 20 },
  ],
  /** 덤 하나 */
  gift: [
    { good: 'good.returnCord', count: 1 },
    { good: 'material.ironScale', count: 4 },
  ],
  giftsMost: 5,
} as const
