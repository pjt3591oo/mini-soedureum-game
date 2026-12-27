import { ROLL } from '../../data/player.ts'
import { rollOutBurn } from '../combat/effects.ts'
import { cutAttacks } from '../combat/rattles.ts'
import { puffAsh } from '../combat/uniques.ts'
import type { SimContext } from '../context.ts'
import { DIRECTIONS } from './directions.ts'
import { startMotion } from './motion.ts'

/** 구르기(01의 8.6절). 이동 입력 쪽으로, 없으면 커서 쪽으로 간다. 충전이 없으면 false */
export function startRoll(ctx: SimContext): boolean {
  const { player } = ctx.state
  if (player.rollCharges === 0) {
    ctx.emit({ type: 'useDenied', intent: 'roll', reason: 'empty', blocker: null })
    return false
  }
  player.rollCharges -= 1
  if (player.rollRecharge === 0) player.rollRecharge = player.rollTicks ?? ROLL.rechargeTicks

  let x: number
  let z: number
  if (player.moveDir !== 0) [x, z] = DIRECTIONS[player.moveDir]
  else {
    const toX = player.aim ? player.aim.x - player.x : 0
    const toZ = player.aim ? player.aim.z - player.z : 0
    const away = Math.hypot(toX, toZ)
    x = away > 0 ? toX / away : Math.cos(player.facing)
    z = away > 0 ? toZ / away : Math.sin(player.facing)
  }
  startMotion(player, 'roll', ROLL.totalTicks)
  player.facing = Math.atan2(z, x)
  cutAttacks(ctx)
  const step = ROLL.distance / ROLL.moveTicks
  player.glide.x = x * step
  player.glide.z = z * step
  player.glide.left = ROLL.moveTicks
  player.dodged = false
  rollOutBurn(ctx)
  puffAsh(ctx)
  ctx.emit({
    type: 'rolled',
    x: player.x,
    z: player.z,
    facing: player.facing,
    chargesLeft: player.rollCharges,
  })
  return true
}
