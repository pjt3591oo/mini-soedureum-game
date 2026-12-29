// 가라앉은 거리의 적 다섯의 규칙(02의 9.9절). 쥐의 불씨, 등불, 솟는 손, 떨어지는 그을음꾼, 다가들며 빨라지는 그을음보. 모두 세계 틱이다.
import { ATTACKS, attackOf, enemyOf } from '../../data/enemies.ts'
import { DROP, FOE_FIELDS, HAND, LAMP, SHEET } from '../../data/streetFoes.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { angleTo, clamp, distance, toRadians, turnToward } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { damageEnemy } from '../combat/damage.ts'
import type { SimContext } from '../context.ts'
import { burnPlayer } from '../player/hurt.ts'
import { placeBody } from '../world/collide.ts'
import {
  beginAttack,
  enterMode,
  interruptAttack,
  startEnemyMotion,
  tokenLimit,
  wallBetween,
} from './attacks.ts'
import { wholeHealth } from './deepFoes.ts'
import type { EnemyState } from './enemyState.ts'
import { layFoeField } from './foeFields.ts'
import { strengthOf } from './hazards.ts'

// ── 5단계. 모두의 시계를 돌리기 전에 부른다 ──

/** 숨은 것을 깨우고, 등불을 다시 비추고, 떨어지던 몸의 높이를 지운다 */
export function readStreet(ctx: SimContext): void {
  const { items } = ctx.state.enemies
  lamps.length = 0
  for (let index = 0; index < items.length; index++) {
    const enemy = items[index]
    if (!enemy.alive) continue
    if (enemy.lamplit) delete enemy.lamplit
    if (enemy.id === 'enemy.lampBearer') {
      if (enemy.lamp === 'lit' && enemy.isTarget) lamps.push(enemy)
    } else if (enemy.id === 'enemy.wallHand') {
      if (enemy.hidden) riseHand(ctx, index)
      else if (enemy.lair) sinkHand(ctx, index)
    } else if (enemy.id === 'enemy.sootSweep') {
      if (enemy.hidden) looseSweep(ctx, index)
      else if (!enemy.frozen && enemy.aloft01 !== undefined) delete enemy.aloft01
    }
  }
  if (lamps.length === 0) return
  for (const enemy of items) {
    if (!enemy.isTarget || enemy.id === 'enemy.lampBearer' || enemyOf(enemy.id).boss) continue
    if (lamps.some((each) => distance(each, enemy) <= LAMP.radius)) enemy.lamplit = true
  }
}
const lamps: EnemyState[] = []

/** 플레이어를 모르는 채 무리의 자리에서 깨어난 것만 숨는다. 굴과 파도와 사건의 것은 처음부터 나와 있다 */
export function hideAtHome(enemy: EnemyState): void {
  const { id } = enemy
  if (id === 'enemy.mireLurker' || id === 'enemy.stumpling') {
    // 그루터기는 드러난 채 서 있어 때릴 수 있다
    if (id === 'enemy.stumpling') enemy.dormant = true
    else enemy.hidden = true
    enemy.lair = 1
    startEnemyMotion(enemy, 'sunk', 0)
    return
  }
  if (id !== 'enemy.wallHand' && id !== 'enemy.sootSweep') return
  enemy.hidden = true
  if (id === 'enemy.wallHand') enemy.lair = 1
  startEnemyMotion(enemy, id === 'enemy.wallHand' ? 'sunk' : 'cling', 0)
}

/** 숨은 동안에는 무리의 알림을 듣지 않는다. 가까이 온 플레이어만 본다 */
export function isNear(
  { state: { player } }: SimContext,
  enemy: EnemyState,
  within: number,
): boolean {
  enemy.aware = false
  return player.health > 0 && distance(player, enemy) <= within
}

function riseHand(ctx: SimContext, index: number): void {
  const enemy = ctx.state.enemies.items[index]
  if (isNear(ctx, enemy, HAND.rise)) emerge(ctx, index, HAND.riseTicks)
}

/** 숨은 자리에서 `ticks`에 걸쳐 일어난다. 벽손과 물밑이와 그루터기가 함께 쓴다 */
export function emerge(ctx: SimContext, index: number, ticks: number): void {
  const enemy = ctx.state.enemies.items[index]
  if (enemy.hidden) enemy.hidden = false
  delete enemy.dormant
  enemy.lair = 1
  enemy.aware = true
  enemy.facing = angleTo(enemy, ctx.state.player)
  enemy.restLeft = ticks
  enterMode(enemy, 'wake')
  startEnemyMotion(enemy, 'rise', ticks)
  const { id, x, z, facing, gen } = enemy
  const by = id === 'enemy.mireLurker' || id === 'enemy.stumpling' ? { by: id } : {}
  ctx.emit({ type: 'handRisen', target: { index, gen }, facing, ticks, x, z, ...by })
}

/** 오래 멀어지면 다친 채로 두지 않고 도로 든다 */
function sinkHand(ctx: SimContext, index: number): void {
  const enemy = ctx.state.enemies.items[index]
  const { player } = ctx.state
  if (player.health > 0 && distance(player, enemy) <= HAND.sink) {
    enemy.lair = 1
    return
  }
  enemy.lair = (enemy.lair ?? 0) + 1
  if (enemy.lair <= HAND.sinkTicks) return
  interruptAttack(ctx, index)
  enemy.health = enemy.healthMax
  enterMode(enemy, 'idle')
  hideAtHome(enemy)
  const { x, z, facing, gen } = enemy
  ctx.emit({ type: 'handSunk', target: { index, gen }, facing, x, z })
}

/** 솟는 동안은 아무 일도 하지 않는다 */
export const isRising = ({ motion, motionTick, motionTicks }: EnemyState): boolean =>
  motion === 'rise' && motionTick <= motionTicks

/** 토큰이 남았을 때만 떨어져 한꺼번에 덮치지 않는다 */
function looseSweep(ctx: SimContext, index: number): void {
  const { state, world } = ctx
  const enemy = state.enemies.items[index]
  if (!isNear(ctx, enemy, DROP.wake)) return
  if (state.tokens.melee >= tokenLimit(state, 'melee')) return
  if (state.hazards.items.every(({ alive }) => alive)) return
  const at = landingOf(ctx, enemy, index)
  enemy.hidden = false
  enemy.aware = true
  enemy.x = at.x
  enemy.z = at.z
  placeBody(world, enemy, enemy.radius)
  if (world.land) enemy.y = world.land.heightAt(enemy.x, enemy.z)
  // 두 자리 사이를 이어 그리지 않는다
  enemy.px = enemy.x
  enemy.py = enemy.y
  enemy.pz = enemy.z
  const attack = ATTACKS['attack.sweepDrop']
  if (!beginAttack(ctx, index, attack, enemy)) return
  enemy.loosed = true
  enemy.aloft01 = 1
  const { x, z, gen } = enemy
  ctx.emit({ type: 'sweepLoosed', target: { index, gen }, ticks: attack.windupTicks, x, z })
}

/** 플레이어의 곁에서 번호마다 다른 쪽. 붙어 있던 자리에서 너무 멀거나 벽 너머면 그 자리에 곧게 떨어진다 */
function landingOf(
  { state: { player }, world }: SimContext,
  enemy: EnemyState,
  index: number,
): Vec2 {
  const turn = index * 2.4
  const off = (DROP.spread * (index % 3)) / 2
  const to = { x: player.x + off * Math.cos(turn), z: player.z + off * Math.sin(turn) }
  const facing = angleTo(enemy, to)
  const away = Math.min(distance(enemy, to), DROP.reach)
  const at = { x: enemy.x + away * Math.cos(facing), z: enemy.z + away * Math.sin(facing) }
  return wallBetween(world, enemy, at, enemy.radius) ? { x: enemy.x, z: enemy.z } : at
}

/** 예고 중의 높이. 처음 떨어지는 몸은 위에서 시작하고, 그 뒤에는 떠올랐다가 내린다 */
export function tickSweep(enemy: EnemyState): void {
  if (enemy.attack !== 'attack.sweepDrop') return
  const { motionTick, motionTicks } = enemy
  if (enemy.loosed) {
    enemy.aloft01 = 1 - clamp(motionTick / motionTicks, 0, 1) ** 3
    if (motionTick >= motionTicks) delete enemy.loosed
    return
  }
  const { leadTicks } = ATTACKS['attack.sweepDrop'].travel
  const since = motionTick - (motionTicks - leadTicks)
  if (since > 0) enemy.aloft01 = Math.sin(Math.PI * clamp(since / leadTicks, 0, 1))
}

/** 정한 걸음을 고친다. 가까운 그을음보는 빨라진다 */
export function drift({ state }: SimContext, index: number): void {
  const enemy = state.enemies.items[index]
  if (enemy.id !== 'enemy.sootSheet') return
  if (distance(enemy, state.player) - enemy.radius > SHEET.within) return
  enemy.moveX *= SHEET.speed
  enemy.moveZ *= SHEET.speed
}

/** 박힌 손은 다가가지 않고 몸만 돌린다. 그랬으면 true다 */
export function turnHand(ctx: SimContext, index: number): boolean {
  const enemy = ctx.state.enemies.items[index]
  if (enemy.id !== 'enemy.wallHand') return false
  enemy.moveX = 0
  enemy.moveZ = 0
  if (enemy.motion !== 'idle') startEnemyMotion(enemy, 'idle', 0)
  const most = toRadians(enemyOf(enemy.id).turnDegPerSec) / TICKS_PER_SEC
  enemy.facing = turnToward(enemy.facing, angleTo(enemy, ctx.state.player), most)
  return true
}

/** 움켜쥔 손은 놓쳤더라도 곧바로 내리친다. 이었으면 true다 */
export function chainSlam(ctx: SimContext, index: number): boolean {
  const { enemies, player } = ctx.state
  const enemy = enemies.items[index]
  if (enemy.attack !== 'attack.handGrab' || player.health <= 0) return false
  enemy.facing = turnToward(enemy.facing, angleTo(enemy, player), toRadians(50))
  return beginAttack(ctx, index, attackOf('attack.handSlam'), player)
}

// ── 10단계 ──

/** 불씨를 흘리고, 남은 것의 시간을 줄이고, 밟은 몸을 태운다 */
export function tickStreetFoes(ctx: SimContext): void {
  shedEmbers(ctx)
  const { state } = ctx
  const { foeFields, player } = state
  if (!foeFields) return
  let burn: { damage: number; level: number } | null = null
  foeFields.items.forEach((field, index) => {
    if (!field.alive) return
    field.left -= 1
    if (field.left <= 0) {
      foeFields.release(index)
      return
    }
    if (field.kind === 'soot' || field.kind === 'oilSlick') return
    if (
      field.kind === 'lampFire' &&
      (field.total - field.left) % FOE_FIELDS.lampFire.tickEvery === 0
    )
      scorch(ctx, field)
    if (distance(field, player) <= field.radius && field.damage > (burn?.damage ?? 0)) {
      burn = { damage: field.damage, level: field.level }
    }
  })
  // 여럿이 겹쳐도 가장 센 것 하나만 태운다
  if (state.foeBurn) state.foeBurn -= 1
  else if (burn) {
    const { damage, level }: { damage: number; level: number } = burn
    burnPlayer(ctx, damage, level)
    state.foeBurn = FOE_FIELDS.ratEmber.tickEvery - 1
  }
}

/** 이보다 느리면 불씨를 흘리지 않는다(m/s) */
const RUNNING = 2

function shedEmbers(ctx: SimContext): void {
  const { state } = ctx
  const { every, damageMul } = FOE_FIELDS.ratEmber
  state.enemies.items.forEach((enemy, index) => {
    if (enemy.id !== 'enemy.crucibleRat' || !enemy.isTarget || enemy.frozen || !enemy.aware) return
    // 번호마다 때가 어긋난다
    if ((state.tick + index * 11) % every !== 0) return
    if (enemy.push.left > 0 || Math.hypot(enemy.moveX, enemy.moveZ) < RUNNING) return
    layFoeField(ctx, 'ratEmber', enemy, enemy.level, strengthOf(enemy) * damageMul)
  })
}

/** 쏟아진 불은 누구든 태운다. 도편수에게는 듣지 않는다 */
function scorch(
  ctx: SimContext,
  { x, z, radius, level }: Vec2 & { radius: number; level: number },
) {
  const { items } = ctx.state.enemies
  // 비틀쇠의 온 생명이 4W다
  const amount = (FOE_FIELDS.lampFire.power * wholeHealth(ctx.state, level)) / 4
  ctx.bodies.queryCircle(x, z, radius, near)
  for (const index of near) {
    const enemy = items[index]
    if (!enemy.isTarget || enemyOf(enemy.id).boss) continue
    const facing = angleTo({ x, z }, enemy)
    damageEnemy(ctx, index, { amount, source: 'field', step: 0, critical: false, facing })
  }
}
const near: number[] = []

/** 이 틱에 떨어진 그을음꾼의 자리에 그을음을 남긴다 */
export const layLanding = (ctx: SimContext, { x, z }: Readonly<Vec2>, level: number): void =>
  layFoeField(ctx, 'soot', { x, z }, level)

/** 끌려온 플레이어가 설 자리까지. 이미 가까우면 밀지 않는다 */
export const pullOf = (enemy: Readonly<Vec2>, player: Readonly<Vec2>): number =>
  Math.min(HAND.pullTo - distance(enemy, player), 0)
