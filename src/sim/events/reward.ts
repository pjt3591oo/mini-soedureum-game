// 들판의 사건이 주는 것. 되울림이면 장비의 레벨과 등급이 그 단계를 따른다.
import type { DropSource } from '../../data/drops.ts'
import { EVENT_REWARD, THIEF } from '../../data/fieldEvents.ts'
import { scrapOf } from '../../data/levels.ts'
import type { SimContext } from '../context.ts'
import { tierOf } from '../echo/tier.ts'
import { gainGoods } from '../growth/goodsWork.ts'
import { rollDrops } from '../growth/loot.ts'
import { earnScrap, enrich, giveItems, regionAt, requestSave } from '../pond/rewards.ts'
import type { RunState } from '../pond/run.ts'
import type { FieldEventState } from './state.ts'

function pay(
  ctx: SimContext,
  run: RunState,
  { x, z, level }: FieldEventState,
  { source, gear, scrapGrade }: { source: DropSource; gear?: number; scrapGrade: number },
): void {
  const { loot } = ctx.state.rng
  const items = rollDrops(loot, source, level, tierOf(ctx.state))
  // 상자의 표에서 모자란 만큼 더 뽑는다
  while (gear !== undefined && items.length < gear) {
    items.push(...rollDrops(loot, source, level, tierOf(ctx.state)))
  }
  const given = items.slice(0, gear ?? items.length)
  const region = regionAt(ctx, { x, z })
  giveItems(ctx, run, enrich(ctx, run, source, given, level, region), { x, z })
  earnScrap(ctx, run, scrapOf(level, scrapGrade))
  requestSave(ctx, run, 'fieldEvent')
}

export const payThief = (ctx: SimContext, run: RunState, event: FieldEventState): void =>
  pay(ctx, run, event, { source: 'elite', scrapGrade: THIEF.scrapGrade })

/** 상자 하나와, 다음에 상점에서 받을 덤 */
export function paySiege(ctx: SimContext, run: RunState, event: FieldEventState): void {
  run.gifts = Math.min((run.gifts ?? 0) + 1, EVENT_REWARD.giftsMost)
  pay(ctx, run, event, { source: 'chest', scrapGrade: 8 })
}

export function paySurge(ctx: SimContext, run: RunState, event: FieldEventState): void {
  const reward = EVENT_REWARD.surge[event.grade - 1]
  if (reward) pay(ctx, run, event, { source: 'chest', ...reward })
}

/** 마을 상점에 말을 걸면 약속한 덤을 모두 받는다 */
export function takeGift(ctx: SimContext, run: RunState): void {
  const { gifts } = run
  if (!gifts) return
  delete run.gifts
  const { x, z } = ctx.state.player
  ctx.emit({ type: 'giftTaken', x, z })
  gainGoods(
    ctx,
    run,
    EVENT_REWARD.gift.map(({ good, count }) => ({ good, count: count * gifts })),
  )
  requestSave(ctx, run, 'fieldEvent')
}
