// 걸러 보기와 한 번에 분해. 무엇이 나은지는 gear.ts의 어림값이 정한다.
import { salvageOf } from '../../data/items.ts'
import { SALVAGE_SCALES } from '../../data/reforge.ts'
import {
  type BulkSalvage,
  type BulkTier,
  LOOT_FILTERS,
  type LootFilter,
} from '../../shared/growth.ts'
import type { GearTier } from '../../shared/growthIds.ts'
import type { DeepReadonly, Item, RejectReason } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import type { DropState, RunState } from '../pond/run.ts'
import { type Equipped, isBetter } from './gear.ts'
import type { GrowthState } from './state.ts'

type Wearer = DeepReadonly<{ equipped: Equipped; growth: GrowthState }>

/** 낮은 등급부터 */
export const BULK_TIERS = [
  ...(['blackIron', 'redCopper', 'brass', 'quenchSteel'] as const),
] satisfies readonly BulkTier[]
const rankOfTier = (tier: GearTier): number => (BULK_TIERS as readonly GearTier[]).indexOf(tier)

/** 이 등급보다 낮은 것을 감춘다 */
const SHOWN_FROM: Readonly<Record<LootFilter, GearTier>> = {
  all: 'blackIron',
  brass: 'brass',
  high: 'quenchSteel',
}

/** 걸러 보기에 걸리는가. 벌, 이름쇠, 낀 것보다 나은 것은 걸리지 않는다 */
export function isSifted(run: Wearer, item: DeepReadonly<Item>): boolean {
  const { lootFilter } = run.growth
  if (!lootFilter || item.unique || item.set) return false
  return rankOfTier(item.tier) < rankOfTier(SHOWN_FROM[lootFilter]) && !isBetter(run, item)
}

/** 바닥의 표시를 지금의 장비와 거르기에 맞춘다 */
export function markDrop(run: Wearer, drop: DropState): void {
  if (isBetter(run, drop.item)) drop.better = true
  else delete drop.better
  if (isSifted(run, drop.item)) drop.hidden = true
  else delete drop.hidden
}

/** 저장은 부르지 않는다. 다음 저장에 실린다 */
export function setLootFilter(
  ctx: SimContext,
  run: RunState,
  show: LootFilter | 'next',
): RejectReason | null {
  const now = LOOT_FILTERS.indexOf(run.growth.lootFilter ?? 'all')
  const next = show === 'next' ? LOOT_FILTERS[(now + 1) % LOOT_FILTERS.length] : show
  if (!LOOT_FILTERS.includes(next)) return 'invalid'
  if (next === 'all') delete run.growth.lootFilter
  else run.growth.lootFilter = next
  for (const drop of run.drops.items) if (drop.alive) markDrop(run, drop)
  const { x, z } = ctx.state.player
  ctx.emit({ type: 'lootFilterSet', show: next, x, z })
  return null
}

/** 그 등급까지 한 번에 분해할 가방의 칸 */
export const bulkCells = (
  run: DeepReadonly<Pick<RunState, 'equipped' | 'growth' | 'bag'>>,
  upTo: BulkTier,
): number[] =>
  run.bag.flatMap((item, index) => {
    if (!item || item.locked || item.unique || item.set) return []
    const rank = rankOfTier(item.tier)
    return rank >= 0 && rank <= rankOfTier(upTo) && !isBetter(run, item) ? [index] : []
  })

/** 등급마다 얻을 것. 분해에는 쇳조각 접사가 듣지 않아 이 수가 그대로 들어온다 */
export const bulkOf = (
  run: DeepReadonly<Pick<RunState, 'equipped' | 'growth' | 'bag'>>,
): BulkSalvage[] =>
  BULK_TIERS.map((upTo) => {
    const items = bulkCells(run, upTo).flatMap((index) => run.bag[index] ?? [])
    return {
      upTo,
      count: items.length,
      scrap: items.reduce((sum, { tier, itemLevel }) => sum + salvageOf(tier, itemLevel), 0),
      scales: items.reduce((sum, { tier }) => sum + SALVAGE_SCALES[tier], 0),
    }
  })
