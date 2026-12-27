// 예고의 시작과 취소(06의 6.2절). 진행과 판정은 10단계(systems/resolveEnemyHits.ts)가 한다.

import { enemyDamage } from '../../data/balance.ts'
import { KINDLE } from '../../data/deepFoes.ts'
import { attackOf, ELITE, hasEliteScale, MINOR } from '../../data/enemies.ts'
import { PLAYER_RADIUS } from '../../data/player.ts'
import type { AttackId } from '../../shared/ids.ts'
import { angleTo, clamp, distance } from '../../shared/math.ts'
import type { EntityRef, Vec2 } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import type { HazardState } from '../entities.ts'
import type { PlayerState } from '../player/playerState.ts'
import { overlapsShape } from '../world/shapes.ts'
import type { EnemyState } from './enemyState.ts'

/** 공격 계수에 곱할 피해. 정예는 세고 졸개는 약하다 */
export const strengthOf = (enemy: EnemyState): number =>
  enemyDamage(enemy.level) *
  (hasEliteScale(enemy) ? ELITE.damageMul : 1) *
  (enemy.minor ? MINOR.damageMul : 1) *
  (enemy.kindled ? KINDLE.damage : 1)

/** 적의 지금 자리와 방향에 예고를 놓는다. 던지고 뛰는 공격(`lob`)은 `aim`에 놓는다. 칸이 없으면 null이고 그 공격을 시작하지 않는다 */
export function startHazard(
  ctx: SimContext,
  index: number,
  attack: AttackId,
  aim: Readonly<Vec2> = ctx.state.player,
): EntityRef | null {
  const { enemies, hazards } = ctx.state
  const enemy = enemies.items[index]
  const slot = hazards.acquire()
  if (slot < 0) return null
  const def = attackOf(attack)
  const hazard = hazards.items[slot]
  hazard.attack = attack
  const { shape } = def
  hazard.shape = shape
  const { lob, inner } = def
  const facing = lob ? angleTo(enemy, aim) : enemy.facing
  const forward = lob ? clamp(distance(enemy, aim), lob.min, lob.max) : def.forward
  hazard.facing = facing
  hazard.x = enemy.x + forward * Math.cos(facing)
  hazard.z = enemy.z + forward * Math.sin(facing)
  if (inner !== undefined) hazard.inner = inner
  hazard.ground = def.groundTelegraph
  hazard.elapsed = 0
  hazard.total = def.windupTicks
  hazard.damage = strengthOf(enemy) * def.damageMul
  hazard.owner = { index, gen: enemy.gen }
  const ref = { index: slot, gen: hazard.gen }
  ctx.emit({
    type: 'telegraphStarted',
    hazard: ref,
    attack,
    shape,
    x: hazard.x,
    z: hazard.z,
    facing: hazard.facing,
    ground: hazard.ground,
    ticks: hazard.total,
    ...(inner !== undefined && { inner }),
  })
  return ref
}

/** 끊기거나 죽은 적의 예고를 판정 없이 지운다. 이미 사라졌으면 아무 일도 없다 */
export function cancelHazard(ctx: SimContext, ref: Readonly<EntityRef> | null): void {
  const hazard = ref && ctx.state.hazards.get(ref)
  if (!hazard) return
  ctx.state.hazards.release(ref.index)
  if (hazard.inner !== undefined) delete hazard.inner
  const { attack, x, z } = hazard
  ctx.emit({ type: 'telegraphCancelled', hazard: { ...ref }, attack, x, z })
}

/** 이 적이 놓은 예고를 모두 지운다. `keep`은 남긴다. 예고를 여럿 놓는 도편수가 쓴다 */
export function cancelOwned(
  ctx: SimContext,
  { index, gen }: Readonly<EntityRef>,
  keep: Readonly<EntityRef> | null = null,
): void {
  ctx.state.hazards.items.forEach(({ alive, owner, gen: own }, slot) => {
    if (!alive || owner?.index !== index || owner.gen !== gen || keep?.index === slot) return
    cancelHazard(ctx, { index: slot, gen: own })
  })
}

/**
 * 구르기로 막 도형을 빠져나갔는가. 구르기를 시작한 자리에 그대로 있었으면 맞았을 때 true다.
 * 옆으로 구르면 세 틱 만에 돌진의 띠를 벗어나므로, 겹침만 보면 가장 자연스러운 회피가 완벽 회피가 되지 않는다.
 */
export function rolledOut(
  player: PlayerState,
  { shape, x, z, facing }: Pick<HazardState, 'shape' | 'x' | 'z' | 'facing'>,
): boolean {
  if (!shape) return false
  const { motion, motionTick, invulnerable, glide } = player
  if (motion !== 'roll' || !invulnerable) return false
  const fromX = player.x - glide.x * motionTick
  const fromZ = player.z - glide.z * motionTick
  return overlapsShape(shape, x, z, facing, fromX, fromZ, PLAYER_RADIUS)
}
