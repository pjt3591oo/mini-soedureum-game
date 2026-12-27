import type { SkillSlotIndex } from '../../shared/growth.ts'
import type { PlayerIntent } from '../../shared/types.ts'
import { startFlask } from '../combat/flask.ts'
import { startQuench } from '../combat/quench.ts'
import { startSkill } from '../combat/skills.ts'
import { startCharge, startLight, tickCharge } from '../combat/swing.ts'
import type { SimContext } from '../context.ts'
import { staggerPlayer } from '../player/hurt.ts'
import { ageBuffer, takeIntent } from '../player/intent.ts'
import { advanceMotion, endMotion } from '../player/motion.ts'
import type { PlayerState } from '../player/playerState.ts'
import { startRoll } from '../player/roll.ts'
import { interact } from '../pond/use.ts'

/** 6단계. 플레이어의 동작을 1틱 진행하고 선입력을 꺼낸다 */
export function actPlayer(ctx: SimContext): void {
  const { player } = ctx.state
  if (!player.frozen && player.motion !== 'dead') act(ctx, player)
  ageBuffer(player)
}

function act(ctx: SimContext, player: PlayerState): void {
  if (player.steadyLeft > 0) player.steadyLeft -= 1
  const wasRolling = player.motion === 'roll'
  advanceMotion(player)
  if (wasRolling && player.staggerLater > 0 && !player.invulnerable) {
    endMotion(player)
    staggerPlayer(ctx, player.staggerLater)
    player.staggerLater = 0
    player.motionTick = 1
  }

  const next = takeIntent(player)
  if (next) start(ctx, next.intent, next.slot)
  if (player.motion === 'charge') tickCharge(ctx)

  // 구르고 일어나는 구간은 걷기로 끊는다
  if (player.motion === 'roll' && !player.invulnerable && player.moveDir !== 0) endMotion(player)
  if (player.motion === 'idle' || player.motion === 'run') walk(player)
  if (TURNS.has(player.motion)) lookAtAim(player)
}

function start(ctx: SimContext, intent: PlayerIntent, slot: SkillSlotIndex): boolean {
  switch (intent) {
    case 'light':
      return startLight(ctx)
    case 'heavy':
      return startCharge(ctx)
    case 'roll':
      return startRoll(ctx)
    case 'use':
      return startQuench(ctx) || interact(ctx)
    case 'flask':
      return startFlask(ctx)
    case 'skill':
      return startSkill(ctx, slot)
  }
}

function walk(player: PlayerState): void {
  const motion = player.moveDir === 0 ? 'idle' : 'run'
  player.motionTick = player.motion === motion ? player.motionTick + 1 : 0
  player.motion = motion
}

/** 커서를 따라 도는 동작. 나머지는 시작할 때 정한 방향을 지킨다 */
const TURNS: ReadonlySet<string> = new Set(['idle', 'run', 'charge', 'flask'])

function lookAtAim(player: PlayerState): void {
  if (!player.aim) return
  const dx = player.aim.x - player.x
  const dz = player.aim.z - player.z
  // 조준점이 발밑이면 방향이 없으므로 보던 쪽을 유지한다
  if (dx !== 0 || dz !== 0) player.facing = Math.atan2(dz, dx)
}
