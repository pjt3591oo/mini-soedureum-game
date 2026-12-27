import { craftLevel } from '../../data/echo.ts'
import { GOOD_EFFECTS } from '../../data/goods.ts'
import { tickWaves } from '../arena/waves.ts'
import { effectOf } from '../combat/effects.ts'
import type { SimContext } from '../context.ts'
import { tickDelve } from '../delve/run.ts'
import { tickEcho } from '../echo/tier.ts'
import { tickFieldEvent } from '../events/fieldEvent.ts'
import { tickGoals } from '../goals/work.ts'
import { tickTrade } from '../growth/tradeState.ts'
import { tickAltar } from '../pond/altar.ts'
import { coolGates } from '../pond/gates.ts'
import { tickOrbs } from '../pond/orbs.ts'
import { tickAutosave, tickDrops } from '../pond/rewards.ts'
import { markTrail } from '../pond/run.ts'
import { tickSpree } from '../pond/spree.ts'
import { tickPlaces } from '../pond/use.ts'
import { coolWedge } from '../pond/wedge.ts'
import { tickQuests } from '../quests/tick.ts'

/** 14단계. 전투 방의 파도, 또는 회차의 줍기와 지점과 제단 */
export function updateWorld(ctx: SimContext): void {
  tickWaves(ctx)
  const { run, player } = ctx.state
  if (!run) return
  // 굴과 거리의 자리는 골짜기의 지도에 적지 않는다
  if (!run.delve && !run.street?.inside)
    markTrail(run, player, effectOf(run, 'boon.lampOil') ? GOOD_EFFECTS.lampOil.trail : 0)
  tickEcho(run)
  if (run.growth.goodCooldown > 0) run.growth.goodCooldown -= 1
  coolGates(ctx)
  coolWedge(ctx)
  tickDrops(ctx, run)
  tickOrbs(ctx, run)
  tickSpree(ctx, run)
  tickPlaces(ctx, run)
  tickAltar(ctx, run)
  tickDelve(ctx, run)
  tickFieldEvent(ctx, run)
  tickQuests(ctx, run)
  // 이 틱에 오른 레벨까지 본 뒤에 들인다
  tickTrade(run.trade, craftLevel(player.level, run.echo?.tier ?? 0))
  tickGoals(ctx, run)
  tickAutosave(ctx, run)
}
