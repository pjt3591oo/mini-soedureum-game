// 상점의 명령과 뷰(01의 12.7절). 값은 data/trade.ts가 정하고, 거절하면 상태는 그대로다.
import { craftLevel } from '../../data/echo.ts'
import { GEAR_SLOT_IDS } from '../../data/gearExtra.ts'
import {
  BUNDLE_SET_IN,
  BUNDLE_TIERS,
  bundlePrice,
  gearPrice,
  goodPrice,
  SHOP_GOODS,
  SHOP_MATERIALS,
  sellPrice,
  TRADE,
} from '../../data/trade.ts'
import type { GearSlotId, GoodId, MaterialId } from '../../shared/growthIds.ts'
import { nextInt } from '../../shared/rng.ts'
import type { TradeCommand, TradeView } from '../../shared/trade.ts'
import type { DeepReadonly, Item, RejectReason } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { tierOf } from '../echo/tier.ts'
import { earnScrap, requestSave, setRollOf, uniquesOf } from '../pond/rewards.ts'
import type { RunState } from '../pond/run.ts'
import { atNpc, canTidy } from '../pond/use.ts'
import { remember } from '../pond/view.ts'
import { bundleMul } from '../quests/state.ts'
import { noteFound } from './found.ts'
import { stow } from './gear.ts'
import { gainGoods, goodLimit } from './goodsWork.ts'
import { makeItem, pickWeighted, rollNamed } from './loot.ts'
import { rollPiece, setsOpen } from './setPool.ts'
import { stockOf } from './tradeState.ts'
import { pickUnique } from './uniquePool.ts'

const TYPES: readonly string[] = [
  ...(['buyGear', 'buyGood', 'buyBundle', 'sellItems', 'buyBack'] as const),
] satisfies TradeCommand['type'][]
export const isTradeCommand = (command: { type: string }): command is TradeCommand =>
  TYPES.includes(command.type)

/** 꾸러미의 값. 보따리장수의 부탁을 다 들으면 싸다 */
const bundleCost = (run: RunState, level: number): number =>
  Math.round(bundlePrice(level) * bundleMul(run))

/** 사들이고 되파는 셋 */
const atTrader = (ctx: Pick<SimContext, 'state' | 'world'>): boolean =>
  atNpc(ctx, 'smith', 'grocer', 'peddler')

export function applyTrade(
  ctx: SimContext,
  run: RunState,
  command: TradeCommand,
): RejectReason | null {
  if (!canTidy(ctx)) return 'foe'
  switch (command.type) {
    case 'buyGear':
      return atNpc(ctx, 'smith') ? buyGear(ctx, run, command.index) : 'unavailable'
    case 'buyGood':
      return atNpc(ctx, 'grocer') ? buyGood(ctx, run, command.good, command.count) : 'unavailable'
    case 'buyBundle':
      return atNpc(ctx, 'peddler') ? buyBundle(ctx, run, command.slot) : 'unavailable'
    case 'sellItems':
      return atTrader(ctx) ? sellItems(ctx, run, command.indices) : 'unavailable'
    case 'buyBack':
      return atTrader(ctx) ? buyBack(ctx, run, command.index) : 'unavailable'
  }
}

/** 값을 치를 수 있고 가방에 자리가 있는가 */
const lockOf = (run: RunState, price: number): RejectReason | null => {
  if (run.scrap < price) return 'materials'
  return run.bag.includes(null) ? null : 'full'
}

/** `lockOf`를 지난 뒤에만 부른다 */
function handOver(ctx: SimContext, run: RunState, item: DeepReadonly<Item>, price: number): null {
  const { x, z } = ctx.state.player
  run.scrap -= price
  run.bag = stow(run.bag, item) ?? run.bag
  noteFound(ctx, run, item)
  ctx.emit({ type: 'itemBought', tier: item.tier, scrap: price, x, z })
  requestSave(ctx, run, 'gear')
  return null
}

function buyGear(ctx: SimContext, run: RunState, index: number): RejectReason | null {
  const { trade } = run
  if (!Number.isInteger(index) || index < 0 || index >= TRADE.gear) return 'invalid'
  if (trade.soldOut.includes(index)) return 'unavailable'
  const item = stockOf(run.runSeed, trade)[index]
  const price = gearPrice(item.tier, item.itemLevel)
  const lock = lockOf(run, price)
  if (lock) return lock
  trade.soldOut = [...trade.soldOut, index].sort((a, b) => a - b)
  return handOver(ctx, run, item, price)
}

const isShopMaterial = (good: GoodId): good is MaterialId =>
  SHOP_MATERIALS.some((id) => id === good)

function buyGood(ctx: SimContext, run: RunState, good: GoodId, count: number): RejectReason | null {
  if (!SHOP_GOODS.includes(good) || !Number.isInteger(count) || count < 1) return 'invalid'
  const { trade, growth } = run
  if (isShopMaterial(good) && count > (trade.materials[good] ?? 0)) return 'unavailable'
  const price = goodPrice(good) * count
  if (run.scrap < price) return 'materials'
  if ((growth.goods[good] ?? 0) + count > goodLimit(run, good)) return 'cap'
  const { x, z } = ctx.state.player
  run.scrap -= price
  if (isShopMaterial(good)) {
    trade.materials = { ...trade.materials, [good]: (trade.materials[good] ?? 0) - count }
  }
  gainGoods(ctx, run, [{ good, count }])
  ctx.emit({ type: 'goodBought', good, amount: count, scrap: price, x, z })
  requestSave(ctx, run, 'gear')
  return null
}

/** 전리품의 난수를 쓴다. 저장을 다시 열어도 같은 것이 나온다 */
function buyBundle(ctx: SimContext, run: RunState, slot: GearSlotId): RejectReason | null {
  if (!GEAR_SLOT_IDS.includes(slot)) return 'invalid'
  const { rng, player, land } = ctx.state
  const level = craftLevel(player.level, tierOf(ctx.state))
  const price = bundleCost(run, level)
  const lock = lockOf(run, price)
  if (lock) return lock
  const tier = pickWeighted(rng.loot, BUNDLE_TIERS)
  // 벌이 열린 뒤에는 보따리의 담금강 셋 가운데 하나가 그 부위의 벌이다
  const roll = setRollOf(ctx, run)
  if (tier === 'quenchSteel' && setsOpen(roll) && nextInt(rng.loot, BUNDLE_SET_IN) === 0) {
    return handOver(ctx, run, rollPiece(rng.loot, { ...roll, slot }, level), price)
  }
  if (tier !== 'named') {
    return handOver(ctx, run, makeItem(rng.loot, slot, tier, level), price)
  }
  // 그 부위의, 갖지 않은 것만이다. 이야기에서는 도편수의 것이 그를 꺾은 뒤에만 나온다
  const owned = uniquesOf(run)
  const beaten = land?.beaten ?? []
  const name = pickUnique(rng.loot, { job: run.job, slot, tier: tierOf(ctx.state), owned, beaten })
  const item =
    name && !owned.includes(name)
      ? rollNamed(rng.loot, name, level)
      : makeItem(rng.loot, slot, 'quenchSteel', level)
  return handOver(ctx, run, item, price)
}

/** 잠근 것과 빈칸은 건너뛴다. 남는 것이 없으면 `locked`다. 이름쇠는 화면이 길게 눌러 묻는다 */
function sellItems(
  ctx: SimContext,
  run: RunState,
  indices: readonly number[],
): RejectReason | null {
  if (!Array.isArray(indices) || indices.length === 0 || indices.length > run.bag.length) {
    return 'invalid'
  }
  const isCell = (index: number) => Number.isInteger(index) && index >= 0 && index < run.bag.length
  if (!indices.every(isCell)) return 'invalid'
  let scrap = 0
  let count = 0
  for (const index of new Set(indices)) {
    const item = run.bag[index]
    if (!item || item.locked) continue
    const price = sellPrice(item.tier, item.itemLevel)
    scrap += price
    count += 1
    run.bag = run.bag.with(index, null)
    run.trade.sold = [{ item, price }, ...run.trade.sold].slice(0, TRADE.buyBack)
  }
  if (count === 0) return 'locked'
  earnScrap(ctx, run, scrap)
  const { x, z } = ctx.state.player
  ctx.emit({ type: 'itemsSold', count, scrap, x, z })
  requestSave(ctx, run, 'gear')
  return null
}

function buyBack(ctx: SimContext, run: RunState, index: number): RejectReason | null {
  const { trade } = run
  const found = Number.isInteger(index) ? trade.sold[index] : undefined
  if (!found) return 'invalid'
  const lock = lockOf(run, found.price)
  if (lock) return lock
  trade.sold = trade.sold.filter((_, i) => i !== index)
  return handOver(ctx, run, found.item, found.price)
}

/** 상점 셋 가운데 하나의 곁에 있을 때만 있다. 물건이 바뀔 때만 새 객체다. `restockIn`은 읽을 때마다 센다 */
export function createTradeView(
  ctx: Pick<SimContext, 'state' | 'world'>,
  run: RunState,
): () => TradeView | null {
  const { trade } = run
  const craft = () => craftLevel(ctx.state.player.level, tierOf(ctx.state))
  const stock = remember(
    () => [trade.round, trade.level],
    () => stockOf(run.runSeed, trade),
  )
  const shown = remember(
    () => [stock(), trade.soldOut, trade.materials, trade.sold, run.bag, craft(), bundleMul(run)],
    (): TradeView => ({
      get restockIn() {
        return TRADE.restockTicks - trade.age
      },
      gear: stock().map((item, i) =>
        trade.soldOut.includes(i) ? null : { item, price: gearPrice(item.tier, item.itemLevel) },
      ),
      goods: SHOP_GOODS.map((good) => ({
        good,
        price: goodPrice(good),
        left: isShopMaterial(good) ? (trade.materials[good] ?? 0) : null,
      })),
      bundlePrice: bundleCost(run, craft()),
      sold: trade.sold,
      offers: run.bag.map((item) =>
        item && !item.locked ? sellPrice(item.tier, item.itemLevel) : null,
      ),
    }),
  )
  return () => (atTrader(ctx) ? shown() : null)
}
