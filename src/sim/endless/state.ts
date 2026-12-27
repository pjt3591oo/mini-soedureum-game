import type { BlessingId, BlessingStack } from '../../shared/goals.ts'
import type { UniqueId } from '../../shared/growthIds.ts'
import type { EntityRef } from '../../shared/types.ts'

/** 다음 플레이어 틱이나 조금 뒤에 터질 덕. `target`이 있으면 그 적 하나의 것이다 */
export interface BlessingDue {
  id: BlessingId
  left: number
  x: number
  z: number
  facing: number
  target?: EntityRef
}
export interface BlessingWork {
  /** 덕마다 쉬는 틱 */
  wait: Partial<Record<BlessingId, number>>
  due: BlessingDue[]
  /** 터지는 주검과 쏟아지는 쇠의 셈 */
  corpses: number
  rain: number
}

/** 바닥 없는 거푸집 한 판. 층마다 `DelveState`는 새것이고 이것은 이어진다 */
export interface EndlessState {
  floor: number
  /** 몇 번째 판인가. 층과 덕의 시드다 */
  descent: number
  /** 얻은 차례. 바뀔 때마다 새 배열이다 */
  blessings: BlessingStack[]
  offer: BlessingStack[] | null
  /** 이 판에서 깬 층 */
  cleared: number
  /** 들어설 때의 가장 깊은 층 */
  before: number
  /** 앞의 층들에서 싸운 틱 */
  ticks: number
  from: { kills: number; items: number; scrap: number }
  named: UniqueId[]
  /** 못물병을 마셨거나 첫 층부터 내려오지 않았다 */
  wet?: true
  /** 마지막 숯이 버틴 횟수 */
  held?: number
  work: BlessingWork
}
