// 굴의 보상(03의 15절). 끝 방을 치우면 경험치와 쇳조각을, 상자에서 장비와 재료와 이름쇠를 준다.
import { DELVE_BONUS, DELVE_HARD, DELVE_HELP, DELVE_REWARD } from '../../data/delve.ts'
import { TIER_DROPS } from '../../data/echo.ts'
import { REGION_MATERIALS, USABLE_GOOD_IDS } from '../../data/goods.ts'
import { scrapOf, xpOf } from '../../data/levels.ts'
import type { DelveBonusId } from '../../shared/delve.ts'
import { hash } from '../../shared/hash.ts'
import { nextInt } from '../../shared/rng.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import type { SimContext } from '../context.ts'
import { noteNamed } from '../echo/tier.ts'
import { openFloorChest } from '../endless/reward.ts'
import { gainGoods } from '../growth/goodsWork.ts'
import { pickWeighted, rollItem, rollNamed, temperItems } from '../growth/loot.ts'
import { rollSet } from '../growth/setPool.ts'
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
import { leaveEmber } from './hazards.ts'
import { chestLevel, gateDefOf, namedChance } from './offer.ts'
import type { DelveState } from './state.ts'

const mulOf = ({ pick }: DelveState, bonus: DelveBonusId): number =>
  pick.bonus === bonus ? DELVE_BONUS[bonus] : 1
const moreOf = ({ pick }: DelveState, bonus: DelveBonusId): number =>
  pick.bonus === bonus ? DELVE_BONUS[bonus] : 0

export function payWin(ctx: SimContext, run: RunState, delve: DelveState): void {
  const { level } = delve
  earnXp(ctx, run, Math.round(xpOf(level, DELVE_REWARD.xpGrade) * mulOf(delve, 'bonus.xp')))
  const scrap = scrapOf(level, DELVE_REWARD.scrapGrade) * mulOf(delve, 'bonus.scrap')
  earnScrap(ctx, run, Math.round(scrap))
}

/** 상자 하나를 연다. 장비는 곧바로 가방에 든다 */
export function openDelveChest(
  ctx: SimContext,
  run: RunState,
  delve: DelveState,
  at: Readonly<Vec2>,
): void {
  const chest = delve.chests.find(({ open, x, z }) => !open && x === at.x && z === at.z)
  if (!chest) return
  if (delve.endless) {
    openFloorChest(ctx, run, delve, delve.endless, chest)
    return
  }
  chest.open = true
  const { extra } = chest
  ctx.emit({ type: 'delveChestOpened', extra, x: at.x, z: at.z })
  const { loot } = ctx.state.rng
  const { beaten } = ctx.state.land ?? { beaten: [] }
  const { depth, level } = delve
  const itemLevel = chestLevel(depth, level)
  const count = extra ? DELVE_REWARD.extraGear : DELVE_REWARD.gear + moreOf(delve, 'bonus.gear')
  const tiers = depth > 0 ? TIER_DROPS.foreman : DELVE_REWARD.tiers
  const items = Array.from({ length: count }, () =>
    rollItem(loot, pickWeighted(loot, tiers), itemLevel),
  )
  giveItems(ctx, run, temperItems(loot, 'chest', items, depth), at)

  const chance =
    (namedChance(depth) + moreOf(delve, 'bonus.named')) * (extra ? DELVE_REWARD.named.extra : 1)
  if (nextInt(loot, 1000) < chance) {
    const owned = uniquesOf(run)
    const unique = pickUnique(loot, { job: run.job, tier: depth, owned, beaten })
    if (unique) {
      noteNamed(run, unique)
      giveKept(ctx, run, rollNamed(loot, unique, itemLevel), at)
    }
  }
  const piece = rollSet(
    loot,
    'delve',
    itemLevel,
    { ...setRollOf(ctx, run), tier: depth },
    extra ? DELVE_REWARD.named.extra : 1,
  )
  if (piece) giveKept(ctx, run, piece, at)
  if (!extra) payGoods(ctx, run, delve)
  requestSave(ctx, run, 'delve')
}

function payGoods(ctx: SimContext, run: RunState, delve: DelveState): void {
  const { loot } = ctx.state.rng
  const { scales, region, usable } = DELVE_REWARD.goods
  const mul = mulOf(delve, 'bonus.goods')
  const { region: at } = gateDefOf(delve.gate)
  // 못골에는 제 재료가 없다. 셋 가운데 하나를 준다
  const own =
    REGION_MATERIALS.find(([id]) => id === at) ??
    REGION_MATERIALS[nextInt(loot, REGION_MATERIALS.length)]
  gainGoods(ctx, run, [
    { good: 'material.ironScale', count: Math.round(scales * mul) },
    { good: own[1], count: Math.round(region * mul) },
    ...(delve.depth > 0
      ? [{ good: 'material.foremanCore' as const, count: DELVE_REWARD.core }]
      : []),
    ...Array.from({ length: Math.round(usable * mul) }, () => ({
      good: USABLE_GOOD_IDS[nextInt(loot, USABLE_GOOD_IDS.length)],
      count: 1,
    })),
  ])
}

/** 13단계. 굴에서 죽은 적마다 조건의 일을 한다 */
export function settleDelveKill(ctx: SimContext, run: RunState, enemy: EnemyState): void {
  const { delve } = run
  if (!delve) return
  const { pick, seed } = delve
  const { player } = ctx.state
  if (pick.help === 'help.quickHands') {
    for (const skill of player.skills) {
      skill.cooldownLeft = Math.max(skill.cooldownLeft - DELVE_HELP.quickHands.ticks, 0)
    }
  }
  if (pick.hard === 'hard.lastEmbers') {
    if (hash(seed, run.kills, 'ember') % 100 < DELVE_HARD.lastEmbers.chance) leaveEmber(ctx, enemy)
  }
}
