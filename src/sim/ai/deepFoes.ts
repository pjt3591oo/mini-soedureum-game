// 새 적의 규칙(02의 9.7절). 부싯돌이의 터짐과 사슬, 불돋이의 달굼, 재항아리의 조각, 무쇠 수레의 돌진. 모두 세계 틱이다.
import { enemyHealth } from '../../data/balance.ts'
import { CART, KINDLE, SPARK, URN } from '../../data/deepFoes.ts'
import { tierHealth } from '../../data/echo.ts'
import { enemyOf, isElite } from '../../data/enemies.ts'
import { PUSH_TICKS } from '../../data/mediums.ts'
import { PACK } from '../../data/packs.ts'
import type { EnemyId } from '../../shared/ids.ts'
import { angleTo, distance, TAU } from '../../shared/math.ts'
import type { EntityRef, Vec2 } from '../../shared/types.ts'
import { damageEnemy, takenFactor } from '../combat/damage.ts'
import { displace } from '../combat/status.ts'
import type { SimContext } from '../context.ts'
import { tierOf } from '../echo/tier.ts'
import type { SimState } from '../state.ts'
import { placeBody } from '../world/collide.ts'
import { enterMode, startEnemyMotion } from './attacks.ts'
import type { EnemyState } from './enemyState.ts'
import { removeEnemy, spawnEnemy } from './spawn.ts'

/** 쓰러진 부싯돌이가 남긴 터짐 하나. `left`틱 뒤에 터진다 */
export interface SparkPop {
  x: number
  z: number
  level: number
  left: number
  chain: number
}

// ── 5단계 ──

/** 달구는 이를 다시 정하고, 무리에 들지 않은 채 멀어진 적을 거둔다 */
export function readKindlers(ctx: SimContext): void {
  const { items } = ctx.state.enemies
  kindlers.length = 0
  for (let index = 0; index < items.length; index++) {
    const enemy = items[index]
    if (!enemy.alive) continue
    if (enemy.kindled) delete enemy.kindled
    if (enemy.loose && distance(enemy, ctx.state.player) > PACK.sleepDistance) {
      removeEnemy(ctx, index)
    } else if (enemy.id === 'enemy.kindler' && enemy.isTarget && enemy.aware) kindlers.push(enemy)
  }
  if (kindlers.length === 0) return
  for (const enemy of items) {
    // 불돋이끼리와 도편수는 달구지 못한다
    if (!enemy.isTarget || enemy.id === 'enemy.kindler' || enemyOf(enemy.id).boss) continue
    if (kindlers.some((each) => distance(each, enemy) <= KINDLE.radius)) enemy.kindled = true
  }
}
const kindlers: EnemyState[] = []

/** 벽에 박힌 수레를 묶는다. 묶었으면 true다 */
export function crashCart(ctx: SimContext, index: number): boolean {
  const enemy = ctx.state.enemies.items[index]
  if (!enemy.ram?.crashed || enemy.mode !== 'strike' || enemy.attack !== 'attack.cartCharge') {
    return false
  }
  delete enemy.ram
  const ticks = CART.crashTicks
  enemy.open = ticks
  enterMode(enemy, 'recover')
  startEnemyMotion(enemy, 'attack.cartCharge.crash', ticks)
  const { x, z, facing, gen } = enemy
  ctx.emit({ type: 'cartCrashed', target: { index, gen }, facing, ticks, x, z })
  return true
}

/** 도둑은 싸우지 않는다. 움직임은 들판의 사건이 정한다. 여기서는 걷는 자세만 맞춘다 */
export function poseThief(enemy: EnemyState): void {
  const motion = Math.hypot(enemy.moveX, enemy.moveZ) > 0.3 ? 'walk' : 'idle'
  if (enemy.motion !== motion) startEnemyMotion(enemy, motion, 0)
}

// ── 10단계 ──

/** 움직임이 끝난 뒤, 예고를 판정하기 전에 부른다 */
export function tickDeepFoes(ctx: SimContext): void {
  const { items } = ctx.state.enemies
  for (const enemy of items) {
    if (!enemy.isTarget || enemy.frozen) continue
    if (enemy.open !== undefined && --enemy.open <= 0) delete enemy.open
    if (enemy.ram && enemy.id === 'enemy.ironCart') followRam(ctx, enemy, enemy.ram)
  }
  popSparks(ctx)
}

/** 벽이 먼저 세웠으면 박힌 것이다(moveAll이 `push.left`를 0으로 만든다). 지나는 길의 작은 적을 옆으로 친다 */
function followRam(ctx: SimContext, cart: EnemyState, ram: NonNullable<EnemyState['ram']>): void {
  if (ram.crashed) return
  ram.left -= 1
  if (cart.push.left < ram.left) {
    ram.crashed = true
    return
  }
  const { items } = ctx.state.enemies
  const { power, reach, away, ticks } = CART.ram
  const amount = power * wholeHealth(ctx.state, cart.level)
  for (let index = 0; index < items.length; index++) {
    const enemy = items[index]
    if (enemy === cart || !enemy.isTarget || isElite(enemy) || enemyOf(enemy.id).boss) continue
    if (distance(cart, enemy) > cart.radius + enemy.radius + reach) continue
    if (ram.met.some((each) => each.index === index && each.gen === enemy.gen)) continue
    const target = { index, gen: enemy.gen }
    ram.met.push(target)
    const facing = angleTo(cart, enemy)
    const { x, z } = enemy
    ctx.emit({ type: 'cartRammed', target: { ...target }, facing, x, z })
    const hit = { amount, source: 'field', step: 0, critical: false, facing } as const
    if (damageEnemy(ctx, index, hit)) continue
    displace(enemy, away * Math.cos(facing), away * Math.sin(facing), ticks)
  }
  if (ram.left <= 0) delete cart.ram
}

/** 그 레벨 비틀쇠의 온 생명. 적끼리 다치는 힘의 자다 */
export const wholeHealth = (state: SimState, level: number): number =>
  enemyHealth(1, level) * tierHealth(tierOf(state))

/** 스스로 터진다. 예고가 다 찬 틱에 부른다. 13단계가 보상 없이 치운다 */
export function burstSparker(ctx: SimContext, enemy: EnemyState): void {
  enemy.spent = true
  enemy.health = 0
  enemy.lastHit.source = 'field'
  queuePop(ctx.state, enemy, 1)
}

/** 날아간 부싯돌이는 떨어진 다음 틱에 그 자리에서 터진다 */
export const popAt = (state: SimState, at: Vec2 & { level: number; lit: number }): void =>
  queuePop(state, at, 1)

function queuePop(
  state: SimState,
  { x, z, level, lit }: Vec2 & { level: number; lit?: number },
  left: number,
): void {
  state.pops ??= []
  if (state.pops.length < SPARK.most) state.pops.push({ x, z, level, left, chain: (lit ?? 0) + 1 })
}

/** 때가 된 것을 먼저 쓰러진 차례로 터뜨린다. 한 틱에 `perTick`까지고 나머지는 다음 틱으로 밀린다 */
function popSparks(ctx: SimContext): void {
  const { pops } = ctx.state
  if (!pops || pops.length === 0) return
  const due: SparkPop[] = []
  ctx.state.pops = pops.filter((pop) => {
    pop.left -= 1
    if (pop.left > 0 || due.length >= SPARK.perTick) return true
    due.push(pop)
    return false
  })
  for (const pop of due) popOne(ctx, pop)
}

function popOne(ctx: SimContext, { x, z, level, chain }: SparkPop): void {
  const { enemies, player } = ctx.state
  const { radius, power, bossShare } = SPARK
  const whole = power * wholeHealth(ctx.state, level)
  let hits = 0
  ctx.bodies.queryCircle(x, z, radius, near)
  for (const index of near) {
    const enemy = enemies.items[index]
    if (!enemy.isTarget) continue
    hits += 1
    const facing = angleTo({ x, z }, enemy)
    if (enemy.id === 'enemy.sparker') enemy.lit = Math.max(enemy.lit ?? 0, chain)
    const amount = whole * (enemyOf(enemy.id).boss ? bossShare : 1) * takenFactor(player, enemy)
    const hit = { amount, source: 'field', step: 0, critical: false, facing } as const
    if (!damageEnemy(ctx, index, hit) && !isElite(enemy))
      displace(enemy, 0.8 * Math.cos(facing), 0.8 * Math.sin(facing), PUSH_TICKS)
  }
  ctx.emit({ type: 'sparkPopped', radius, chain, hits, x, z })
}
const near: number[] = []

// ── 13단계 ──

/** 죽음이 남기는 것을 적어 둔다. 칸은 곧 다른 적이 쓰므로 자리를 옮겨 적는다 */
export interface Remains extends Vec2 {
  id: EnemyState['id']
  medium: EnemyState['medium']
  level: number
  fuel: boolean
}

/** 쓰러진 부싯돌이는 잠깐 뒤 그 자리에서 터진다. 스스로 터진 것이면 true다. 보상과 처치 수에 들지 않는다 */
export function leaveSpark(ctx: SimContext, enemy: EnemyState, isFlying: boolean): boolean {
  if (enemy.id !== 'enemy.sparker') return false
  if (enemy.spent) return true
  if (enemy.lastHit.source !== 'debug' && !isFlying) queuePop(ctx.state, enemy, SPARK.fuseTicks)
  return false
}

export const remainsOf = ({ id, medium, level, x, z, fuel }: EnemyState): Remains => ({
  ...{ id, medium, level, x, z, fuel: fuel === true },
})

/** 깨진 재항아리에서 졸개 넷이 나온다. 다시 갈라지지 않고 보상은 졸개의 것이다 */
export function breakUrn(ctx: SimContext, { id, medium, level, x, z, fuel }: Remains): void {
  if (id !== 'enemy.ashUrn') return
  // 자리마다 번갈아 나온다. 전투의 난수를 쓰지 않는다
  const piece: EnemyId =
    (Math.floor(x) + Math.floor(z)) % 2 === 0 ? 'enemy.sparker' : 'enemy.shambler'
  const pieces: EntityRef[] = []
  for (let i = 0; i < URN.pieces; i++) {
    const angle = ((i + 0.5) / URN.pieces) * TAU
    const index = spawnEnemy(ctx, {
      ...{ id: piece, medium, level, aware: true, passive: false, minor: true, loose: true, fuel },
      ...{ x: x + URN.apart * Math.cos(angle), z: z + URN.apart * Math.sin(angle) },
    })
    if (index < 0) break
    // 벽 모서리에서 깨지면 조각이 벽 사이에 난다
    const born = ctx.state.enemies.items[index]
    placeBody(ctx.world, born, born.radius)
    pieces.push({ index, gen: ctx.state.enemies.items[index].gen })
  }
  if (pieces.length > 0) ctx.emit({ type: 'urnBroken', piece, pieces, x, z })
}
