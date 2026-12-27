// 바닥 없는 거푸집의 보상(03의 17절). 층마다 경험치와 쇳조각을, 다섯 층마다 상자에서 확정 보상을 준다.
import { DELVE_REWARD } from '../../data/delve.ts'
import { TIER_DROPS } from '../../data/echo.ts'
import { ENDLESS } from '../../data/endless.ts'
import { REGION_MATERIALS } from '../../data/goods.ts'
import { scrapOf, xpOf } from '../../data/levels.ts'
import { nextInt } from '../../shared/rng.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { gateDefOf } from '../delve/offer.ts'
import type { DelveChestState, DelveState } from '../delve/state.ts'
import { noteNamed } from '../echo/tier.ts'
import { payTickets } from '../goals/tickets.ts'
import { gainGoods } from '../growth/goodsWork.ts'
import { pickWeighted, rollItem, rollNamed, temperItems } from '../growth/loot.ts'
import { rollPiece, setsOpen } from '../growth/setPool.ts'
import { pickUnique } from '../growth/uniquePool.ts'
import {
  earnScrap,
  earnXp,
  giveItems,
  giveKept,
  requestSave,
  setRollOf,
  uniquesOf,
} from '../pond/rewards.ts'
import type { RunState } from '../pond/run.ts'
import { lootLevel, lootTier } from './build.ts'
import type { EndlessState } from './state.ts'

export function payFloor(ctx: SimContext, run: RunState, delve: DelveState): void {
  const { xpGrade, scrapGrade, scales } = ENDLESS.pay
  const level = lootLevel(ctx.state, delve.level)
  earnXp(ctx, run, xpOf(level, xpGrade))
  earnScrap(ctx, run, scrapOf(level, scrapGrade))
  gainGoods(ctx, run, [{ good: 'material.ironScale', count: scales }])
}

export function openFloorChest(
  ctx: SimContext,
  run: RunState,
  delve: DelveState,
  endless: EndlessState,
  chest: DelveChestState,
): void {
  chest.open = true
  const at: Vec2 = { x: chest.x, z: chest.z }
  ctx.emit({ type: 'delveChestOpened', extra: false, ...at })
  const { loot } = ctx.state.rng
  const { beaten } = ctx.state.land ?? { beaten: [] }
  const { gear, cores, regional, setChance, setEvery, tickets } = ENDLESS.chest
  const tier = lootTier(ctx.state, delve.depth)
  const itemLevel = lootLevel(ctx.state, delve.level + 1)
  const tiers = tier > 0 ? TIER_DROPS.foreman : DELVE_REWARD.tiers
  const items = Array.from({ length: gear }, () =>
    rollItem(loot, pickWeighted(loot, tiers), itemLevel),
  )
  giveItems(ctx, run, temperItems(loot, 'chest', items, tier), at)
  const unique = pickUnique(loot, { job: run.job, tier, owned: uniquesOf(run), beaten })
  if (unique) {
    noteNamed(run, unique)
    giveKept(ctx, run, rollNamed(loot, unique, itemLevel), at)
  }
  const roll = { ...setRollOf(ctx, run), tier }
  const sure = endless.floor % setEvery === 0
  if (setsOpen(roll) && (nextInt(loot, 100) < setChance || sure)) {
    giveKept(ctx, run, rollPiece(loot, roll, itemLevel), at)
  }
  const { region } = gateDefOf(delve.gate)
  const own =
    REGION_MATERIALS.find(([id]) => id === region) ??
    REGION_MATERIALS[nextInt(loot, REGION_MATERIALS.length)]
  gainGoods(ctx, run, [
    { good: own[1], count: regional },
    { good: 'material.foremanCore', count: cores },
  ])
  payTickets(ctx, run, tickets)
  requestSave(ctx, run, 'delve')
}
