// 상점의 상태와 대장장이의 진열. 진열은 적지 않고 회차 시드와 들임 번호에서 늘 같게 만든다.
import { GEAR_SLOT_IDS } from '../../data/gearExtra.ts'
import { SHOP_MATERIALS, smithTiers, TRADE } from '../../data/trade.ts'
import type { MaterialId } from '../../shared/growthIds.ts'
import { hash } from '../../shared/hash.ts'
import { createRng, nextInt } from '../../shared/rng.ts'
import type { TradeSave } from '../../shared/trade.ts'
import type { DeepReadonly, Item } from '../../shared/types.ts'
import type { SaveData } from '../save/schema.ts'
import { makeItem, pickWeighted } from './loot.ts'

/** 되살 물건과 판 값 */
export type SoldItem = DeepReadonly<{ item: Item; price: number }>

/** 배열과 묶음은 고치지 않고 새 것으로 갈아 끼운다. 뷰가 같은 객체인지로 다시 만들지 정한다 */
export interface TradeState extends Readonly<TradeSave> {
  round: number
  level: number
  age: number
  soldOut: number[]
  /** `SHOP_MATERIALS` 모두가 있다 */
  materials: Partial<Record<MaterialId, number>>
  /** 방금 판 것이 앞이다. 저장하지 않는다 */
  sold: readonly SoldItem[]
}

export const fullShelf = (): TradeSave['materials'] =>
  Object.fromEntries(SHOP_MATERIALS.map((id) => [id, TRADE.materialStock]))

export const createTrade = ({ trade, level }: DeepReadonly<SaveData>): TradeState => ({
  round: trade?.round ?? 0,
  level: trade?.level ?? level,
  age: trade?.age ?? 0,
  soldOut: [...(trade?.soldOut ?? [])],
  materials: { ...fullShelf(), ...trade?.materials },
  sold: [],
})

/** 갓 시작한 첫 들임인가. 그러면 저장에 칸을 쓰지 않는다 */
export const isFreshTrade = (trade: DeepReadonly<TradeSave>, level: number): boolean =>
  trade.round === 0 &&
  trade.age === 0 &&
  trade.level === level &&
  trade.soldOut.length === 0 &&
  SHOP_MATERIALS.every((id) => (trade.materials[id] ?? TRADE.materialStock) === TRADE.materialStock)

export function packTrade(trade: DeepReadonly<TradeState>, level: number): TradeSave | undefined {
  if (isFreshTrade(trade, level)) return undefined
  const { round, age, soldOut, materials } = trade
  return { round, level: trade.level, age, soldOut: [...soldOut], materials: { ...materials } }
}

/** 이번 들임의 장비 여섯. 전투와 전리품의 난수를 건드리지 않는다 */
export function stockOf(runSeed: number, { round, level }: Pick<TradeSave, 'round' | 'level'>) {
  const rng = createRng(hash(runSeed, 'trade', round))
  const slots = [...GEAR_SLOT_IDS]
  const tiers = smithTiers(level)
  return Array.from({ length: TRADE.gear }, (): Item => {
    const [slot] = slots.splice(nextInt(rng, slots.length), 1)
    return makeItem(rng, slot, pickWeighted(rng, tiers), level)
  })
}

/** 레벨이 오르거나 10분이 지나면 새로 들인다. 되살 것은 남는다 */
export function tickTrade(trade: TradeState, playerLevel: number): void {
  trade.age += 1
  if (trade.level === playerLevel && trade.age < TRADE.restockTicks) return
  trade.round += 1
  trade.level = playerLevel
  trade.age = 0
  trade.soldOut = []
  trade.materials = fullShelf()
}
