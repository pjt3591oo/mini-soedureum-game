// 쓰는 물건과 재료를 얻고, 만들고, 쓴다(spec/growth.md의 2.5, 2.6절). 효과는 combat/goods.ts가 낸다.
import { GOODS, SPILLED_GOOD_SCRAP, USABLE_GOOD_IDS } from '../../data/goods.ts'
import { UNIQUE } from '../../data/uniques.ts'
import type { QuickIndex } from '../../shared/growth.ts'
import type { GoodId, UsableGoodId } from '../../shared/growthIds.ts'
import {
  CORDS_MAX,
  GOOD_COOLDOWN_TICKS,
  GOODS_MAX,
  MATERIALS_MAX,
  QUICK_SLOTS,
} from '../../shared/growthLimits.ts'
import type { DeepReadonly, RejectReason } from '../../shared/types.ts'
import { applyGood } from '../combat/goods.ts'
import type { SimContext } from '../context.ts'
import { earnScrap, requestSave } from '../pond/rewards.ts'
import type { RunState } from '../pond/run.ts'
import { atForge, canTidy } from '../pond/use.ts'
import { moreGoods } from '../quests/state.ts'
import { uniqueWorn } from './gear.ts'
import type { GoodGain } from './loot.ts'

export const isUsable = (good: GoodId): good is UsableGoodId => Object.hasOwn(GOODS, good)

/** 지금 가질 수 있는 최대. 일곱 주머니를 벗어도 이미 가진 것은 줄지 않는다 */
export function goodLimit(run: DeepReadonly<RunState>, good: GoodId): number {
  if (!isUsable(good)) return MATERIALS_MAX
  const pouches = uniqueWorn(run, 'unique.sevenPouches') ? UNIQUE.sevenPouches.more : 0
  const more = pouches + moreGoods(run)
  return (good === 'good.returnCord' ? CORDS_MAX : GOODS_MAX) + more
}

const countOf = ({ growth }: DeepReadonly<RunState>, good: GoodId): number =>
  growth.goods[good] ?? 0

/** 0인 것은 칸을 없앤다. 화면이 같은 객체인지로 다시 그릴지 정하므로 늘 새 객체로 바꾼다 */
function setCount({ growth }: RunState, good: GoodId, count: number): void {
  const { [good]: _, ...rest } = growth.goods
  growth.goods = count > 0 ? { ...rest, [good]: count } : rest
}

/** 낼 수 있는지는 부르는 쪽이 먼저 본다 */
export const spendGood = (run: RunState, good: GoodId, count: number): void =>
  setCount(run, good, countOf(run, good) - count)

/** 얻는다. 상한을 넘친 것은 쇳조각이 된다. 처음 얻은 쓰는 물건은 빈 빠른 칸에 든다 */
export function gainGoods(ctx: SimContext, run: RunState, gains: readonly GoodGain[]): void {
  const { x, z } = ctx.state.player
  const { growth } = run
  let spilled = 0
  for (const { good, count } of gains) {
    const before = countOf(run, good)
    const kept = Math.min(count, Math.max(goodLimit(run, good) - before, 0))
    if (isUsable(good)) spilled += count - kept
    if (kept === 0) continue
    setCount(run, good, before + kept)
    if (isUsable(good) && before === 0 && !growth.quick.includes(good)) {
      const empty = growth.quick.indexOf(null)
      if (empty >= 0) growth.quick = growth.quick.with(empty, good)
    }
    ctx.emit({ type: 'goodGained', good, amount: kept, x, z })
  }
  earnScrap(ctx, run, spilled * SPILLED_GOOD_SCRAP)
}

export function craftGood(
  ctx: SimContext,
  run: RunState,
  good: UsableGoodId,
  count: number,
): RejectReason | null {
  if (!USABLE_GOOD_IDS.includes(good) || !Number.isInteger(count) || count < 1) return 'invalid'
  if (!canTidy(ctx)) return 'foe'
  if (!atForge(ctx)) return 'notAtBell'
  const { scrap, material } = GOODS[good]
  if (run.scrap < scrap * count) return 'materials'
  if (material && countOf(run, material.id) < material.count * count) return 'materials'
  if (countOf(run, good) + count > goodLimit(run, good)) return 'cap'
  run.scrap -= scrap * count
  if (material) spendGood(run, material.id, material.count * count)
  gainGoods(ctx, run, [{ good, count }])
  requestSave(ctx, run, 'gear')
  return null
}

const isQuick = (slot: number): slot is QuickIndex =>
  Number.isInteger(slot) && slot >= 0 && slot < QUICK_SLOTS

/** 다른 빠른 칸에 있던 것이면 두 칸이 바뀐다 */
export function setQuick(
  run: RunState,
  slot: number,
  good: UsableGoodId | null,
): RejectReason | null {
  if (!isQuick(slot) || (good !== null && !USABLE_GOOD_IDS.includes(good))) return 'invalid'
  const { quick } = run.growth
  const from = good === null ? -1 : quick.indexOf(good)
  run.growth.quick = quick.map((each, i) => (i === slot ? good : i === from ? quick[slot] : each))
  return null
}

export function consumeQuick(ctx: SimContext, run: RunState, slot: number): RejectReason | null {
  if (!isQuick(slot)) return 'invalid'
  return consumeGood(ctx, run, run.growth.quick[slot])
}

/** 물건을 쓴다. 쓰지 못하면 `goodDenied`를 내고 아무것도 줄지 않는다 */
export function consumeGood(
  ctx: SimContext,
  run: RunState,
  good: UsableGoodId | null,
): RejectReason | null {
  if (good !== null && !USABLE_GOOD_IDS.includes(good)) return 'invalid'
  const { growth } = run
  const { x, z } = ctx.state.player
  const deny = (reason: 'empty' | 'cooldown' | 'locked' | 'pointless') => {
    ctx.emit({ type: 'goodDenied', good, reason, x, z })
    return null
  }
  if (good === null || countOf(run, good) === 0) return deny('empty')
  if (growth.goodCooldown > 0) return deny('cooldown')
  const result = applyGood(ctx, run, good)
  if (result !== 'ok') return deny(result)
  spendGood(run, good, 1)
  growth.goodCooldown = goodCooldownTicks(run)
  ctx.emit({ type: 'goodUsed', good, left: countOf(run, good), x, z })
  requestSave(ctx, run, 'gear')
  return null
}

/** 함께 쓰는 재사용의 전체 길이. 뷰의 비율도 이것으로 나눈다 */
export const goodCooldownTicks = (run: DeepReadonly<RunState>): number =>
  GOOD_COOLDOWN_TICKS *
  (uniqueWorn(run, 'unique.sevenPouches') ? UNIQUE.sevenPouches.cooldownMul : 1)
