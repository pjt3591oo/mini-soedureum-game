// 플레이어가 맞는 한 곳. 무적, 완벽 회피, 방어, 굳셈, 경직을 모두 여기서 정한다(06의 11.1절).
import { armorOf, armorReduction } from '../../data/balance.ts'
import { BELLOWS_LUNG } from '../../data/chimes.ts'
import { tierDamage } from '../../data/echo.ts'
import { SPARK_EYE_TICKS } from '../../data/effects.ts'
import { PUSH_TICKS, TEMPERS } from '../../data/mediums.ts'
import { PASSIVES } from '../../data/passives.ts'
import { ASSIST, HURT_STAGGER_TICKS, ROLL, STEADY_TICKS } from '../../data/player.ts'
import type { EliteId, HazardId } from '../../shared/ids.ts'
import type { EntityRef } from '../../shared/types.ts'
import { absorb, afflict, armorShare, setEffect, takenCut } from '../combat/effects.ts'
import { gainHeat } from '../combat/heat.ts'
import { parry } from '../combat/parry.ts'
import { noteHurt } from '../combat/setWork.ts'
import { wearTempers } from '../combat/tempers.ts'
import { counterRing, refillRoll, stepNight } from '../combat/uniques.ts'
import type { SimContext } from '../context.ts'
import { tierOf } from '../echo/tier.ts'
import { passiveRank } from '../growth/state.ts'
import { wears } from './build.ts'
import { startMotion } from './motion.ts'
import type { PlayerState } from './playerState.ts'

export interface EnemyBlow {
  /** 방어를 빼기 전의 피해. `HazardState.damage` */
  damage: number
  /** 때린 적의 레벨. 방어 경감에 쓴다 */
  level: number
  /** 때린 쪽에서 플레이어를 보는 방향 */
  facing: number
  /** 지면 예고가 있는 공격이면 경직시킨다 */
  ground: boolean
  /** 다친 플레이어를 때린 방향으로 미는 거리(m) */
  knockback?: number
  /** 모루 서기로 받을 수 있는 근접 공격과 투사체만 적는다. 때린 적이고, 이미 죽었으면 null이다 */
  by?: EntityRef | null
  /** 다치면 걸 상태를 이것으로 고른다(data/effects.ts) */
  attack?: HazardId
  elite?: EliteId | null
}

/** 도형이 플레이어에게 닿은 것을 확인한 뒤 부른다. 실제로 다쳤으면 'hit'이다 */
export function hitPlayer(
  ctx: SimContext,
  blow: EnemyBlow,
): 'hit' | 'dodged' | 'parried' | 'ignored' {
  const { player } = ctx.state
  if (player.health <= 0) return 'ignored'
  if (player.invulnerable) {
    if (player.motion !== 'roll') return 'ignored'
    const perfect = player.assist ? ASSIST.perfectTicks : ROLL.perfectTicks
    if (player.motionTick <= perfect && !player.dodged) perfectDodge(ctx)
    return 'dodged'
  }
  if (blow.by !== undefined && parry(ctx, blow.by, blow.facing)) return 'parried'
  // 여럿이 9틱 간격으로 때려도 굳은 채 연달아 맞지 않는다
  if (player.steadyLeft >= STEADY_TICKS) return 'ignored'
  const hard = player.tempers.some(({ kind }) => kind === 'hard')
  const damage = takeDamage(ctx, blow.damage, blow.level)
  const staggered = blow.ground && !hard && player.health > 0 && player.steadyLeft === 0
  const { x, z } = player
  ctx.emit({ type: 'playerHurt', x, z, damage, facing: blow.facing, staggered })
  if (staggered) {
    staggerPlayer(ctx, HURT_STAGGER_TICKS)
    player.steadyLeft = HURT_STAGGER_TICKS + STEADY_TICKS
  }
  wearTempers(ctx)
  afflict(ctx, blow.level, blow.attack, blow.elite ?? null)
  if (blow.knockback) shovePlayer(player, blow.facing, blow.knockback)
  return 'hit'
}

/** 굳셈과 방어를 뺀 피해를 준다. 준 피해를 돌려준다 */
function takeDamage(ctx: SimContext, raw: number, level: number): number {
  const { player, tick, run } = ctx.state
  const hard = player.tempers.find(({ kind }) => kind === 'hard')
  // 풀무 허파. 모으는 동안에는 더 아프다. 굳셈과 더해 셈한다
  const open = player.motion === 'charge' && wears(player, 'rattle.bellowsLung')
  const cut = takenCut(run, hard ? TEMPERS.hard[hard.stage - 1] : 0)
  const taken = 1 - cut + (open ? BELLOWS_LUNG.hurtMore : 0)
  const plain = player.gear?.armor ?? armorOf(player.itemLevel)
  const armor = armorReduction(plain * armorShare(run), level)
  const damage =
    raw *
    tierDamage(tierOf(ctx.state)) *
    (1 - armor) *
    (taken - (player.assist ? ASSIST.hurtLess : 0))
  // 방벽이 먼저 닳는다
  player.health -= absorb(ctx, damage)
  player.hurtAt = tick
  noteHurt(ctx, damage)
  return damage
}

/** 적의 불을 밟고 선 피해(02의 10.2절). 경직도 완벽 회피도 없고, 구르거나 담그는 동안은 타지 않는다. 막 맞은 몸도 탄다 */
export function burnPlayer(ctx: SimContext, raw: number, level: number): void {
  const { player } = ctx.state
  if (player.health <= 0 || player.invulnerable) return
  const damage = takeDamage(ctx, raw, level)
  const { x, z, facing } = player
  ctx.emit({ type: 'playerHurt', x, z, damage, facing, staggered: false })
}

/** 하던 동작은 그대로 두고 몸만 민다. 구르기와 담금의 이동은 덮지 않는다 */
function shovePlayer(player: PlayerState, facing: number, away: number): void {
  if (player.health <= 0 || player.motion === 'roll' || player.motion === 'quench') return
  player.glide.x = (away / PUSH_TICKS) * Math.cos(facing)
  player.glide.z = (away / PUSH_TICKS) * Math.sin(facing)
  player.glide.left = PUSH_TICKS
}

function perfectDodge(ctx: SimContext): void {
  const { state } = ctx
  const { player } = state
  player.dodged = true
  state.slowmoLeft = ROLL.slowmoTicks
  ctx.emit({ type: 'perfectDodge', x: player.x, z: player.z })
  gainHeat(ctx, player.rules.dodgeHeat)
  if (wears(player, 'rattle.counterRing')) counterRing(ctx)
  refillRoll(ctx)
  stepNight(ctx)
  const { run } = state
  if (run && PASSIVES.sparkEye[passiveRank(run, 'passive.sparkEye')] > 0) {
    setEffect(ctx, run, 'boon.sparkEye', SPARK_EYE_TICKS)
  }
}

/** 하던 동작을 끊고 경직시킨다. 구르는 중이면 구르기가 끝난 틱부터 센다(01의 경계 25번) */
export function staggerPlayer(ctx: SimContext, ticks: number): void {
  const { player } = ctx.state
  if (player.motion === 'dead') return
  if (player.motion === 'roll') {
    player.staggerLater = Math.max(player.staggerLater, ticks)
    return
  }
  // 남은 시간이 긴 쪽을 남긴다
  if (player.motion === 'stagger' && player.motionTicks - player.motionTick >= ticks) return
  startMotion(player, 'stagger', ticks)
  // 이 틱의 6단계는 이미 지났다. 다음 틱이 첫 틱이다
  player.motionTick = 0
}
