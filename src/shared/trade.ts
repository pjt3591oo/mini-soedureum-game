// 마을 상점의 명령, 뷰, 저장의 모양. 화폐는 쇳조각이다.
import type { GearSlotId, GoodId, MaterialId } from './growthIds.ts'
import type { DeepReadonly, Item } from './types.ts'

/** 모두 멈춘 화면에서 `applyPaused`로 보낸다. 그 사람 곁에서만 듣는다 */
export type TradeCommand =
  /** 대장장이의 진열 0~5 */
  | { type: 'buyGear'; index: number }
  /** 잡화상. 재료는 남은 수까지만 */
  | { type: 'buyGood'; good: GoodId; count: number }
  /** 보따리장수. 그 부위의 장비 하나가 무작위로 나온다 */
  | { type: 'buyBundle'; slot: GearSlotId }
  /** 가방의 칸을 판다. 대장장이, 잡화상, 보따리장수 누구에게나. 잠근 것이 섞이면 그것만 건너뛴다 */
  | { type: 'sellItems'; indices: number[] }
  /** 되산다. `TradeView.sold`의 번호 */
  | { type: 'buyBack'; index: number }

export type TradeEventBody =
  /** 진열에서 사거나, 꾸러미를 풀거나, 되샀다 */
  | { type: 'itemBought'; tier: Item['tier']; scrap: number; x: number; z: number }
  | { type: 'goodBought'; good: GoodId; amount: number; scrap: number; x: number; z: number }
  | { type: 'itemsSold'; count: number; scrap: number; x: number; z: number }

/** 상점이 보여 줄 것. 값은 sim이 정한다. 화면은 셈하지 않는다 */
export interface TradeView {
  /** 새 물건이 들어올 때까지의 틱 */
  restockIn: number
  gear: readonly (DeepReadonly<{ item: Item; price: number }> | null)[]
  goods: readonly {
    good: GoodId
    price: number /** null이면 떨어지지 않는다 */
    left: number | null
  }[]
  bundlePrice: number
  /** 방금 판 것이 0번이다 */
  sold: readonly DeepReadonly<{ item: Item; price: number }>[]
  /** 가방의 칸마다 사들이는 값. 빈 칸과 잠근 것은 null */
  offers: readonly (number | null)[]
}

/** 저장의 선택 칸 `trade`. 없으면 첫 들임이다 */
export interface TradeSave {
  round: number
  level: number
  /** 들인 때부터 지난 틱 */
  age: number
  /** 팔린 진열의 번호. 작은 것부터 */
  soldOut: number[]
  /** 남은 수. 심쇠는 팔지 않는다 */
  materials: Partial<Record<MaterialId, number>>
}
