// 쏘는 적의 투사체(02의 9.3절, 06의 6.2절). 예고가 다 찬 틱에 첫 발, 정한 간격마다 다음 발이 같은 띠를 따라 난다.
// 모두 세계 틱이다. 이미 난 것은 쏜 적이 끊기거나 죽어도 끝까지 난다.
import { attackOf } from '../../data/enemies.ts'
import { PLAYER_RADIUS } from '../../data/player.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { AttackId } from '../../shared/ids.ts'
import { toRadians } from '../../shared/math.ts'
import type { EntityRef, Shape, Vec2 } from '../../shared/types.ts'
import { isOwnShot } from '../combat/sparks.ts'
import { isDisabled } from '../combat/status.ts'
import type { SimContext } from '../context.ts'
import { hitPlayer } from '../player/hurt.ts'
import { castWalls } from '../world/collide.ts'
import { overlapsShape } from '../world/shapes.ts'
import type { EnemyState } from './enemyState.ts'
import { strengthOf } from './hazards.ts'

/** 땅에서 뜬 높이(m). 그림에만 쓴다. 구르는 덩이는 공격이 제 높이를 정한다 */
const FLIGHT = 1.1

/** 한 발을 쏜다. 부채면 줄기 모두가 함께 난다. 풀이 가득 찼으면 쏘지 않는다 */
export function fireShot(ctx: SimContext, enemy: EnemyState, attack: AttackId): void {
  const index = ctx.state.enemies.items.indexOf(enemy)
  const { count, degrees } = attackOf(attack).projectile?.fan ?? { count: 1, degrees: 0 }
  for (let i = 0; i < count; i++) {
    const facing = enemy.facing + toRadians((i - (count - 1) / 2) * degrees)
    launch(ctx, enemy, attack, enemy, facing, { index, gen: enemy.gen })
  }
}

/** `at`에서 `facing`으로 한 발을 띄운다 */
export function launch(
  ctx: SimContext,
  enemy: EnemyState,
  attack: AttackId,
  { x, z }: Readonly<Vec2>,
  facing: number,
  owner: Readonly<EntityRef>,
): void {
  const { projectiles } = ctx.state
  const { projectile: def, shape, damageMul } = attackOf(attack)
  if (!def || shape.kind === 'circle') throw new Error(`쏘는 공격이 아니다: ${attack}`)
  const reach = shape.kind === 'lane' ? shape.length : shape.radius
  const index = projectiles.acquire()
  if (index < 0) return
  const shot = projectiles.items[index]
  const { level } = enemy
  const y = (ctx.world.land?.heightAt(x, z) ?? 0) + (def.height ?? FLIGHT)
  const { radius } = def
  Object.assign(shot, { id: attack, radius, x, y, z, facing, px: x, py: y, pz: z })
  shot.pfacing = facing
  shot.level = level
  shot.owner = { ...owner }
  shot.damage = strengthOf(enemy) * damageMul
  shot.left = Math.round((reach / def.speed) * TICKS_PER_SEC)
  ctx.emit({ type: 'projectileFired', projectile: { index, gen: shot.gen }, attack, x, z })
}

/** 10단계의 뒷부분. 쏘는 자세의 적이 다음 발을 쏜다. 첫 발은 예고가 다 찬 틱에 이미 났다 */
export function fireVolleys(ctx: SimContext): void {
  for (const enemy of ctx.state.enemies.items) {
    const { attack, mode, motionTick, frozen } = enemy
    if (!enemy.isTarget || mode !== 'strike' || !attack || frozen || isDisabled(enemy)) continue
    const { projectile } = attackOf(attack)
    if (!projectile || motionTick % projectile.gapTicks !== 0) continue
    if (motionTick / projectile.gapTicks < projectile.count) fireShot(ctx, enemy, attack)
  }
}

/** 7단계. 벽에 닿으면 거기서 멈추고 이 틱의 판정 뒤에 사라진다 */
export function moveShots(ctx: SimContext): void {
  const { state, world } = ctx
  for (const shot of state.projectiles.items) {
    if (!shot.alive || isOwnShot(shot)) continue
    const def = attackOf(shot.id as AttackId).projectile
    const step = (def?.speed ?? 0) / TICKS_PER_SEC
    const dx = step * Math.cos(shot.facing)
    const dz = step * Math.sin(shot.facing)
    const share = castWalls(world, shot.x, shot.z, dx, dz, 0.05)
    shot.x += dx * share
    shot.z += dz * share
    if (world.land) shot.y = world.land.heightAt(shot.x, shot.z) + (def?.height ?? FLIGHT)
    shot.left = share < 1 ? 0 : shot.left - 1
  }
}

/**
 * 10단계. 이 틱에 지나간 자리에 플레이어가 있으면 맞는다. 구르면 지나치고 완벽 회피가 된다.
 * 다친 침만 사라지고, 무적이거나 막 맞은 몸은 뚫고 간다
 */
export function resolveShots(ctx: SimContext): void {
  const { projectiles, player } = ctx.state
  for (let index = 0; index < projectiles.items.length; index++) {
    const shot = projectiles.items[index]
    if (!shot.alive || isOwnShot(shot)) continue
    const { x, z, px, pz, facing, radius, damage, level, id, gen, owner } = shot
    const length = Math.hypot(x - px, z - pz)
    const shape: Shape = { kind: 'lane', length, width: 2 * radius }
    const reached = overlapsShape(shape, px, pz, facing, player.x, player.z, PLAYER_RADIUS)
    const shooter = owner && ctx.state.enemies.get(owner)
    const by = shooter ? owner : null
    const from = { attack: id as AttackId, elite: shooter?.elite ?? null }
    const result = reached && hitPlayer(ctx, { damage, level, facing, ground: true, by, ...from })
    if (result !== 'hit' && result !== 'parried' && shot.left > 0) continue
    projectiles.release(index)
    ctx.emit({ type: 'projectileEnded', projectile: { index, gen }, attack: id, x, z })
  }
}
