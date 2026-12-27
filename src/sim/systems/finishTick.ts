import { SAFE } from '../../data/player.ts'
import { isThreatened } from '../ai/threat.ts'
import { endBoil } from '../combat/boil.ts'
import { dropBoons } from '../combat/learnedSkills.ts'
import { refreshQuenchView } from '../combat/quench.ts'
import type { SimContext } from '../context.ts'
import { holdLast } from '../endless/blessings.ts'
import { clearInput } from '../player/intent.ts'
import { startMotion } from '../player/motion.ts'
import { refreshUse } from '../pond/use.ts'
import { FALLS_MAX } from '../save/catalog.ts'

/** 15단계. 플레이어의 사망, 안전 상태, 담금과 상호작용의 표식 */
export function finishTick(ctx: SimContext): void {
  const { state } = ctx
  const { player } = state
  if (player.health <= 0 && player.motion !== 'dead' && !holdLast(ctx)) die(ctx)

  const quiet = state.tick - Math.max(player.hitAt, player.hurtAt) >= SAFE.ticks
  state.safe = quiet && !isThreatened(state)
  refreshQuenchView(ctx)
  if (state.run) refreshUse(ctx, state.run)
}

function die(ctx: SimContext): void {
  const { player } = ctx.state
  player.health = 0
  startMotion(player, 'dead', 0)
  player.freezeTicks = 0
  player.staggerLater = 0
  player.pulses = []
  const { run } = ctx.state
  if (run) {
    dropBoons(ctx, run)
    run.falls = Math.min((run.falls ?? 0) + 1, FALLS_MAX)
  }
  clearInput(player)
  const { x, z } = player
  player.tempers = []
  endBoil(ctx, 'death')
  ctx.emit({ type: 'playerDied', x, z })
}
