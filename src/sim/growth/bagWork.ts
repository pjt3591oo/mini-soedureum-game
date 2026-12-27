// 가방과 보관함: 옮기기, 벗기, 잠그기, 정렬, 분해(spec/growth.md의 3절).
import { GEAR_SLOT_IDS, isExtraSlot } from '../../data/gearExtra.ts'
import { salvageOf } from '../../data/items.ts'
import { SALVAGE_SCALES } from '../../data/reforge.ts'
import type { AutoSalvage, BulkTier, ItemPlace } from '../../shared/growth.ts'
import type { GearSlotId, GearTier } from '../../shared/growthIds.ts'
import type { DeepReadonly, Item, RejectReason } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { earnScrap, requestSave } from '../pond/rewards.ts'
import { type RunState, refreshGear } from '../pond/run.ts'
import { atStash, canTidy } from '../pond/use.ts'
import { AUTO_TIERS, type Bag, stow } from './gear.ts'
import { gainGoods } from './goodsWork.ts'
import { BULK_TIERS, bulkCells } from './sift.ts'

const boxOf = (run: DeepReadonly<RunState>, where: ItemPlace['in']): Bag =>
  where === 'bag' ? run.bag : run.growth.stash

function setBox(run: RunState, where: ItemPlace['in'], box: Bag): void {
  if (where === 'bag') run.bag = box
  else run.growth.stash = box
}

const isPlace = (run: DeepReadonly<RunState>, at: ItemPlace): boolean =>
  (at?.in === 'bag' || at?.in === 'stash') &&
  Number.isInteger(at.index) &&
  at.index >= 0 &&
  at.index < boxOf(run, at.in).length

/** 두 칸을 바꾼다. 보관함이 끼면 곁종이나 보관지기 곁이어야 한다 */
export function moveItem(
  ctx: SimContext,
  run: RunState,
  from: ItemPlace,
  to: ItemPlace,
): RejectReason | null {
  if (!isPlace(run, from) || !isPlace(run, to)) return 'invalid'
  if (!canTidy(ctx)) return 'foe'
  if ((from.in === 'stash' || to.in === 'stash') && !atStash(ctx)) return 'notAtBell'
  const item = boxOf(run, from.in)[from.index]
  if (!item) return 'invalid'
  if (from.in === to.in && from.index === to.index) return null
  const other = boxOf(run, to.in)[to.index]
  setBox(run, from.in, boxOf(run, from.in).with(from.index, other))
  setBox(run, to.in, boxOf(run, to.in).with(to.index, item))
  requestSave(ctx, run, 'gear')
  return null
}

/** 새 부위 다섯만 벗는다 */
export function unequip(ctx: SimContext, run: RunState, slot: GearSlotId): RejectReason | null {
  if (!GEAR_SLOT_IDS.includes(slot) || !isExtraSlot(slot)) return 'invalid'
  if (!canTidy(ctx)) return 'foe'
  const { [slot]: item, ...rest } = run.growth.worn
  if (!item) return 'invalid'
  const bag = stow(run.bag, item)
  if (!bag) return 'full'
  run.bag = bag
  run.growth.worn = rest
  const { player } = ctx.state
  refreshGear(player, run)
  ctx.emit({ type: 'gearWorn', on: false, x: player.x, z: player.z })
  requestSave(ctx, run, 'gear')
  return null
}

const withLock = (item: DeepReadonly<Item>, locked: boolean): DeepReadonly<Item> => {
  const { locked: _, ...rest } = item
  return locked ? { ...rest, locked: true } : rest
}

export function lockItem(
  ctx: SimContext,
  run: RunState,
  at: ItemPlace,
  locked: boolean,
): RejectReason | null {
  if (!isPlace(run, at) || typeof locked !== 'boolean') return 'invalid'
  if (at.in === 'stash' && !atStash(ctx)) return 'notAtBell'
  const box = boxOf(run, at.in)
  const item = box[at.index]
  if (!item) return 'invalid'
  setBox(run, at.in, box.with(at.index, withLock(item, locked)))
  return null
}

/** 높은 등급부터 */
const TIERS: readonly GearTier[] = ['named', 'quenchSteel', 'brass', 'redCopper', 'blackIron']
const RANKS = {
  slot: ({ slot }: DeepReadonly<Item>) => GEAR_SLOT_IDS.indexOf(slot),
  tier: ({ tier }: DeepReadonly<Item>) => TIERS.indexOf(tier),
  level: ({ itemLevel }: DeepReadonly<Item>) => -itemLevel,
} as const
export type SortKey = keyof typeof RANKS
const SORT_KEYS: readonly SortKey[] = ['slot', 'tier', 'level']

/** 고른 것으로 먼저 가르고, 같으면 나머지 둘로 가른다. 모두 같으면 있던 차례다. 빈칸은 뒤로 간다 */
export function sorted(box: Bag, by: SortKey): Bag {
  const keys = [by, ...SORT_KEYS.filter((each) => each !== by)]
  const items = box.filter((item) => item !== null)
  items.sort((a, b) => keys.reduce((last, key) => last || RANKS[key](a) - RANKS[key](b), 0))
  return box.map((_, i) => items[i] ?? null)
}

export function sortBag(
  ctx: SimContext,
  run: RunState,
  by: SortKey,
  where: ItemPlace['in'],
): RejectReason | null {
  if (!SORT_KEYS.includes(by) || (where !== 'bag' && where !== 'stash')) return 'invalid'
  if (where === 'stash' && !atStash(ctx)) return 'notAtBell'
  setBox(run, where, sorted(boxOf(run, where), by))
  return null
}

/** 가방의 여러 칸을 쇳조각과 쇠비늘로 바꾼다. 부르는 쪽이 나눠도 되는 것만 넘긴다 */
function melt(ctx: SimContext, run: RunState, indices: readonly number[]): void {
  let scrap = 0
  let scales = 0
  for (const index of indices) {
    const item = run.bag[index]
    if (!item) continue
    scrap += salvageOf(item.tier, item.itemLevel)
    scales += SALVAGE_SCALES[item.tier]
    run.bag = run.bag.with(index, null)
  }
  earnScrap(ctx, run, scrap)
  if (scales > 0) gainGoods(ctx, run, [{ good: 'material.ironScale', count: scales }])
  requestSave(ctx, run, 'salvage')
}

export function salvageOne(ctx: SimContext, run: RunState, index: number): RejectReason | null {
  if (!isPlace(run, { in: 'bag', index })) return 'invalid'
  if (!canTidy(ctx) || !run.bag[index]) return 'unavailable'
  if (run.bag[index].locked) return 'locked'
  melt(ctx, run, [index])
  return null
}

/** 잠근 것, 벌, 이름쇠, 빈칸은 건너뛴다. 남는 것이 없으면 `locked`다 */
export function salvageMany(
  ctx: SimContext,
  run: RunState,
  indices: readonly number[],
): RejectReason | null {
  if (!Array.isArray(indices) || indices.length === 0 || indices.length > run.bag.length) {
    return 'invalid'
  }
  if (!indices.every((index) => isPlace(run, { in: 'bag', index }))) return 'invalid'
  if (!canTidy(ctx)) return 'foe'
  const able = [...new Set(indices)].filter((index) => {
    const item = run.bag[index]
    return item && !item.locked && !item.set && item.tier !== 'named'
  })
  if (able.length === 0) return 'locked'
  melt(ctx, run, able)
  return null
}

/** 그 등급까지 한 번에. 남길 것은 `bulkCells`가 고른다. 녹일 것이 없으면 `locked`다 */
export function salvageTiers(ctx: SimContext, run: RunState, upTo: BulkTier): RejectReason | null {
  if (!BULK_TIERS.includes(upTo)) return 'invalid'
  if (!canTidy(ctx)) return 'foe'
  const cells = bulkCells(run, upTo)
  if (cells.length === 0) return 'locked'
  melt(ctx, run, cells)
  return null
}

/** 저장은 부르지 않는다. 다음 저장에 실린다 */
export function setAutoSalvage(run: RunState, upTo: AutoSalvage): RejectReason | null {
  if (upTo !== null && !AUTO_TIERS.includes(upTo)) return 'invalid'
  run.growth.autoSalvage = upTo
  return null
}
