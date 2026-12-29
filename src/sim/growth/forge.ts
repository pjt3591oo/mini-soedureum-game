// 곁종에서 하는 벼림: 접사 다시 굴리기, 등급 올리기, 이름쇠와 벌 되벼리기(spec/growth.md의 2.7절).

import { craftLevel } from '../../data/echo.ts'
import { GEAR_SLOT_IDS, isExtraSlot } from '../../data/gearExtra.ts'
import { REGION_MATERIALS, type RegionMaterialId } from '../../data/goods.ts'
import { forgeScale, RAISE_COST, RENEW_COST, REROLL_COST } from '../../data/reforge.ts'
import type { GrowthCommand } from '../../shared/growth.ts'
import type { GearTier, GoodId } from '../../shared/growthIds.ts'
import type { DeepReadonly, Item, RejectReason } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { tierOf } from '../echo/tier.ts'
import { requestSave } from '../pond/rewards.ts'
import { type RunState, refreshGear } from '../pond/run.ts'
import { atForge, canTidy } from '../pond/use.ts'
import { forgeMul } from '../quests/state.ts'
import { isPastPond } from '../stage/stage.ts'
import { spendGood } from './goodsWork.ts'
import { rollAffixes } from './loot.ts'

/** 벼릴 장비의 자리. 가방의 칸이거나 낀 부위다 */
export type ForgeSpot = Extract<GrowthCommand, { type: 'raiseTier' }>['at']

/** 낼 값. 화면도 이 함수로 미리 적는다 */
export interface ForgeCost {
  scrap: number
  goods: { good: GoodId; count: number }[]
}

/** 접사 하나를 다시 굴리는 값. 접사가 없는 등급이면 null이다 */
export function rerollCost(tier: GearTier, playerLevel: number): ForgeCost | null {
  const cost = REROLL_COST[tier]
  if (!cost) return null
  return {
    scrap: Math.round(cost.scrap * forgeScale(playerLevel)),
    goods: cost.scales > 0 ? [{ good: 'material.ironScale', count: cost.scales }] : [],
  }
}

/** 가장 많이 가진 지역 재료. 같으면 표의 차례다 */
export const richestMaterial = (
  goods: Readonly<Partial<Record<GoodId, number>>>,
): RegionMaterialId =>
  REGION_MATERIALS.map(([, id]) => id).reduce((best, id) =>
    (goods[id] ?? 0) > (goods[best] ?? 0) ? id : best,
  )

/** 등급을 올리거나 이름쇠와 벌을 되벼리는 값. 더 올릴 수 없으면 null이다 */
export function raiseCost(
  { tier, itemLevel, set }: DeepReadonly<Item>,
  playerLevel: number,
  goods: Readonly<Partial<Record<GoodId, number>>>,
): ForgeCost | null {
  if (tier === 'named' || set) {
    if (itemLevel >= playerLevel) return null
    const cores = { good: 'material.foremanCore', count: RENEW_COST.cores } as const
    return { scrap: RENEW_COST.scrap, goods: [cores] }
  }
  const cost = RAISE_COST[tier]
  if (!cost) return null
  return {
    scrap: Math.round(cost.scrap * forgeScale(playerLevel)),
    goods: [
      { good: 'material.ironScale', count: cost.scales },
      ...(cost.region > 0 ? [{ good: richestMaterial(goods), count: cost.region }] : []),
    ],
  }
}

/** 대장장이의 부탁을 다 들었으면 쇳조각이 덜 든다. 화면도 이 함수로 적는다 */
export const helped = (
  run: Parameters<typeof forgeMul>[0],
  cost: ForgeCost | null,
): ForgeCost | null => cost && { ...cost, scrap: Math.round(cost.scrap * forgeMul(run)) }

const levelOf = ({ state }: SimContext): number => craftLevel(state.player.level, tierOf(state))

function itemAt(run: DeepReadonly<RunState>, at: ForgeSpot): DeepReadonly<Item> | null {
  if (typeof at !== 'object' || at === null) return null
  if ('bag' in at) return Number.isInteger(at.bag) ? (run.bag[at.bag] ?? null) : null
  if (!GEAR_SLOT_IDS.includes(at.worn)) return null
  return isExtraSlot(at.worn) ? (run.growth.worn[at.worn] ?? null) : run.equipped[at.worn]
}

function putBack(ctx: SimContext, run: RunState, at: ForgeSpot, item: Item): void {
  if ('bag' in at) {
    run.bag = run.bag.with(at.bag, item)
    return
  }
  if (isExtraSlot(at.worn)) run.growth.worn = { ...run.growth.worn, [at.worn]: item }
  else run.equipped = { ...run.equipped, [at.worn]: item }
  refreshGear(ctx.state.player, run)
}

/** 벼릴 수 있는 자리인가. 벼림은 첫 스테이지를 깬 뒤에 열린다 */
function shut(ctx: SimContext, run: RunState): RejectReason | null {
  if (!canTidy(ctx)) return 'foe'
  if (!atForge(ctx)) return 'notAtBell'
  return isPastPond(run) ? null : 'unavailable'
}

function pay(run: RunState, { scrap, goods }: ForgeCost): boolean {
  const owns = goods.every(({ good, count }) => (run.growth.goods[good] ?? 0) >= count)
  if (run.scrap < scrap || !owns) return false
  run.scrap -= scrap
  for (const { good, count } of goods) spendGood(run, good, count)
  return true
}

/** 그 접사를 뺀, 이미 붙은 것과 겹치지 않는 것 가운데 새로 뽑는다. 자리는 그대로다 */
export function reforge(
  ctx: SimContext,
  run: RunState,
  at: ForgeSpot,
  affix: number,
): RejectReason | null {
  const item = itemAt(run, at)
  if (!item || !Number.isInteger(affix) || !item.affixes[affix]) return 'invalid'
  const reason = shut(ctx, run)
  if (reason) return reason
  const cost = helped(run, rerollCost(item.tier, levelOf(ctx)))
  if (!cost) return 'invalid'
  if (!pay(run, cost)) return 'materials'
  const taken = item.affixes.map(({ id }) => id)
  const [fresh] = rollAffixes(ctx.state.rng.loot, item.slot, item.itemLevel, 1, taken)
  putBack(ctx, run, at, { ...item, affixes: item.affixes.with(affix, fresh) as Item['affixes'] })
  return finish(ctx, run, 'itemReforged', at)
}

export function raiseTier(ctx: SimContext, run: RunState, at: ForgeSpot): RejectReason | null {
  const item = itemAt(run, at)
  if (!item) return 'invalid'
  const reason = shut(ctx, run)
  if (reason) return reason
  const level = levelOf(ctx)
  const cost = helped(run, raiseCost(item, level, run.growth.goods))
  if (!cost) return 'cap'
  if (!pay(run, cost)) return 'materials'
  const affixes = [...item.affixes]
  const to = RAISE_COST[item.tier]?.to
  if (to) {
    const taken = affixes.map(({ id }) => id)
    affixes.push(...rollAffixes(ctx.state.rng.loot, item.slot, item.itemLevel, 1, taken))
    putBack(ctx, run, at, { ...item, tier: to, affixes })
  } else putBack(ctx, run, at, { ...item, itemLevel: level, affixes })
  return finish(ctx, run, 'tierRaised', at)
}

function finish(
  ctx: SimContext,
  run: RunState,
  type: 'itemReforged' | 'tierRaised',
  at: ForgeSpot,
): null {
  const { x, z } = ctx.state.player
  ctx.emit({ type, at: 'bag' in at ? 'bag' : 'worn', x, z })
  requestSave(ctx, run, 'gear')
  return null
}
