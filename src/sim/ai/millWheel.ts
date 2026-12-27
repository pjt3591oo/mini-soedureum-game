// 굴림바퀴의 싸움(02의 10.7절). 띠를 보이고 굴러 벽에서 튕기고, 세 번째 벽에서 넘어져 헛돈다.
import { bossAttackOf } from '../../data/bosses.ts'
import { MILL_WHEEL } from '../../data/millWheel.ts'
import { PLAYER_RADIUS } from '../../data/player.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { angleDelta, angleTo, clamp, distance, TAU, toRadians } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { hitPlayer } from '../player/hurt.ts'
import { castWalls } from '../world/collide.ts'
import { enterMode, insideFrame, startEnemyMotion } from './attacks.ts'
import {
  begin,
  holdYard,
  passStage,
  placeHazard,
  stayGroggy,
  tickBody,
  turnPhase,
} from './bossMoves.ts'
import type { EnemyState } from './enemyState.ts'
import type { ForemanState, WheelState } from './foremanState.ts'
import { cancelHazard, strengthOf } from './hazards.ts'
import { launch } from './projectiles.ts'
import { removeEnemy, spawnEnemy } from './spawn.ts'
import { approach, stand } from './steer.ts'

const { roll: ROLL, halves: HALVES } = MILL_WHEEL
const LANE = bossAttackOf('attack.wheelRoll')
const STEP = ROLL.speed / TICKS_PER_SEC
/** 이보다 짧은 띠로는 굴러 나가지 않는다(m) */
const LEAST = 6

const stateOf = (foreman: ForemanState): WheelState => {
  foreman.wheel ??= {
    ...{ rollAt: 0, wallsLeft: 0, left: 0, facing: 0, lane: null, met: false, halves: [] },
  }
  return foreman.wheel
}

/** 5단계(세계 틱) */
export function thinkWheel(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const wheel = stateOf(foreman)
  if (stayGroggy(ctx, foreman, enemy)) {
    enemy.push.left = 0
    delete enemy.open
    wheel.lane = null
    wheel.left = 0
    return
  }
  if (enemy.frozen) return
  tickBody(enemy)
  if (foreman.attack && !advance(ctx, foreman, wheel, enemy)) return

  if (foreman.phase === 0) {
    turnPhase(ctx, foreman, enemy)
    if (enemy.health01 <= 0.5) split(ctx, foreman, wheel, enemy)
  }
  if (ctx.state.player.health <= 0) {
    stand(enemy)
    return
  }
  if (enemy.restLeft === 0 && startAttack(ctx, foreman, wheel, enemy)) return
  approach(ctx, foreman.target.index, MILL_WHEEL.stopGap)
  holdYard(foreman, enemy, MILL_WHEEL.yardRadius)
}

function startAttack(
  ctx: SimContext,
  foreman: ForemanState,
  wheel: WheelState,
  enemy: EnemyState,
): boolean {
  const { player } = ctx.state
  if (!insideFrame(player, enemy)) return false
  if (foreman.clock >= wheel.rollAt) {
    let facing = angleTo(enemy, player)
    if (roomAt(ctx, foreman, enemy, enemy, facing) < LEAST) facing = angleTo(enemy, foreman)
    wheel.wallsLeft = ROLL.bounces
    wheel.facing = facing
    begin(foreman, enemy, 'attack.wheelRoll')
    enemy.facing = facing
    layLane(ctx, foreman, wheel, enemy, enemy)
    return true
  }
  if (distance(enemy, player) - enemy.radius > MILL_WHEEL.grindReach) return false
  begin(foreman, enemy, 'attack.wheelGrind')
  placeHazard(ctx, foreman, 'attack.wheelGrind', enemy, enemy.facing)
  return true
}

/** (at)에서 `facing`으로 터의 가장자리나 벽까지 구를 수 있는 거리(m) */
function roomAt(
  { world }: SimContext,
  foreman: ForemanState,
  { radius }: EnemyState,
  at: Readonly<Vec2>,
  facing: number,
): number {
  const room = MILL_WHEEL.yardRadius - ROLL.inside
  const x = at.x - foreman.x
  const z = at.z - foreman.z
  const dx = Math.cos(facing)
  const dz = Math.sin(facing)
  const along = x * dx + z * dz
  const inside = along * along - (x * x + z * z - room * room)
  const length = inside > 0 ? Math.max(-along + Math.sqrt(inside), 0) : 0
  if (length === 0) return 0
  return length * castWalls(world, at.x, at.z, dx * length, dz * length, radius - 0.1)
}

/** 다음 튕김까지의 띠를 놓는다. 풀이 가득 찼으면 띠 없이 구르지 않게 다음 틱에 다시 놓는다 */
function layLane(
  ctx: SimContext,
  foreman: ForemanState,
  wheel: WheelState,
  enemy: EnemyState,
  at: Readonly<Vec2>,
): void {
  const { facing } = wheel
  const length = Math.max(roomAt(ctx, foreman, enemy, at, facing), 1)
  const shape = { kind: 'lane', length, width: 3.2 } as const
  wheel.lane = placeHazard(ctx, foreman, 'attack.wheelRoll', at, facing, undefined, { shape })
}

/** 튕겨 나갈 쪽. 터의 가운데 쪽에서 정한 각도까지만 플레이어를 좇는다 */
function bounceFrom(ctx: SimContext, foreman: ForemanState, at: Readonly<Vec2>): number {
  const inward = angleTo(at, foreman)
  const most = toRadians(ROLL.swingDegrees)
  return inward + clamp(angleDelta(inward, angleTo(at, ctx.state.player)), -most, most)
}

function advance(
  ctx: SimContext,
  foreman: ForemanState,
  wheel: WheelState,
  enemy: EnemyState,
): boolean {
  if (foreman.attack !== 'attack.wheelRoll') {
    const wasUp = enemy.mode === 'windup'
    const done = passStage(foreman, enemy)
    if (wasUp && enemy.mode === 'strike' && foreman.phase === 1) scatter(ctx, foreman, enemy)
    return done
  }
  if (enemy.mode === 'windup') wait(ctx, foreman, wheel, enemy)
  else if (enemy.mode === 'strike') follow(ctx, foreman, wheel, enemy)
  else if (enemy.motionTick > enemy.motionTicks) {
    delete enemy.open
    wheel.rollAt = foreman.clock + ROLL.everyTicks
    return passStage(foreman, enemy)
  }
  return false
}

/** 띠가 다 찰 때까지 제자리에서 헛돌다 굴러 나간다 */
function wait(ctx: SimContext, foreman: ForemanState, wheel: WheelState, enemy: EnemyState): void {
  enemy.facing = wheel.facing
  const lane = wheel.lane && ctx.state.hazards.get(wheel.lane)
  if (!wheel.lane || lane?.shape?.kind !== 'lane') {
    layLane(ctx, foreman, wheel, enemy, enemy)
    startEnemyMotion(enemy, enemy.motion, LANE.windupTicks)
    return
  }
  if (lane.elapsed < lane.total - 1) return
  const ticks = Math.max(Math.round(lane.shape.length / STEP), 1)
  ctx.state.hazards.release(wheel.lane.index)
  wheel.lane = null
  wheel.met = false
  wheel.left = ticks
  enemy.push.x = STEP * Math.cos(wheel.facing)
  enemy.push.z = STEP * Math.sin(wheel.facing)
  enemy.push.left = ticks
  enterMode(enemy, 'strike')
  startEnemyMotion(enemy, 'attack.wheelRoll.strike', ticks)
}

/** 구르는 동안. 벽이 먼저 세웠으면 거기가 튕기는 자리다(moveAll이 `push.left`를 0으로 만든다) */
function follow(
  ctx: SimContext,
  foreman: ForemanState,
  wheel: WheelState,
  enemy: EnemyState,
): void {
  wheel.left -= 1
  const stopped = enemy.push.left < wheel.left
  if (stopped) wheel.left = 0
  if (wheel.left > 0) {
    if (wheel.lane || wheel.wallsLeft <= 1 || wheel.left > ROLL.aheadTicks) return
    const end = {
      x: enemy.x + enemy.push.x * wheel.left,
      z: enemy.z + enemy.push.z * wheel.left,
    }
    wheel.facing = bounceFrom(ctx, foreman, end)
    layLane(ctx, foreman, wheel, enemy, end)
    return
  }
  enemy.push.left = 0
  wheel.wallsLeft -= 1
  const { x, z } = enemy
  scatter(ctx, foreman, enemy)
  if (wheel.wallsLeft === 0) {
    if (wheel.lane) cancelHazard(ctx, wheel.lane)
    wheel.lane = null
    ctx.emit({ type: 'wheelBounced', facing: enemy.facing, left: 0, x, z })
    enterMode(enemy, 'recover')
    startEnemyMotion(enemy, 'attack.wheelRoll.recover', LANE.recoverTicks)
    enemy.open = LANE.recoverTicks
    ctx.emit({ type: 'bossOpened', boss: foreman.boss, ticks: enemy.open, x, z })
    return
  }
  const lane = wheel.lane && ctx.state.hazards.get(wheel.lane)
  // 기둥에 일찍 멈춰 미리 보인 띠의 자리가 아니면 새로 놓는다
  if (!lane || distance(lane, enemy) > 0.5) {
    if (wheel.lane) cancelHazard(ctx, wheel.lane)
    wheel.facing = bounceFrom(ctx, foreman, enemy)
    layLane(ctx, foreman, wheel, enemy, enemy)
  }
  const next = wheel.lane && ctx.state.hazards.get(wheel.lane)
  ctx.emit({ type: 'wheelBounced', facing: wheel.facing, left: wheel.wallsLeft, x, z })
  enterMode(enemy, 'windup')
  startEnemyMotion(
    enemy,
    'attack.wheelRoll.bounce',
    next ? next.total - next.elapsed : LANE.windupTicks,
  )
}

/** 살 사이로 불똥 고리를 뿌린다. 사이로 비켜설 수 있다 */
function scatter(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { radius, x, z } = enemy
  for (let i = 0; i < MILL_WHEEL.sparks; i++) {
    const facing = enemy.facing + ((i + 0.5) / MILL_WHEEL.sparks) * TAU
    const at = { x: x + radius * Math.cos(facing), z: z + radius * Math.sin(facing) }
    launch(ctx, enemy, 'attack.wheelSpark', at, facing, foreman.target)
  }
}

/** 2막에 들 때 한 번, 작은 바퀴 둘이 양옆으로 갈라져 나온다 */
function split(ctx: SimContext, foreman: ForemanState, wheel: WheelState, enemy: EnemyState): void {
  const { x, z } = enemy
  for (let i = 0; i < HALVES.count; i++) {
    const angle = enemy.facing + Math.PI / 2 + (i / HALVES.count) * TAU
    const index = spawnEnemy(ctx, {
      ...{ id: 'enemy.wheelet', medium: MILL_WHEEL.medium, level: foreman.level },
      ...{ x: x + HALVES.away * Math.cos(angle), z: z + HALVES.away * Math.sin(angle) },
      ...{ aware: true, passive: false, fuel: true },
    })
    if (index < 0) break
    wheel.halves.push({ index, gen: ctx.state.enemies.items[index].gen })
  }
  const count = wheel.halves.length
  if (count === 0) return
  ctx.emit({ type: 'bossShed', boss: foreman.boss, piece: 'enemy.wheelet', count, x, z })
}

/** 10단계(세계 틱). 띠를 채우고, 구르는 몸이 플레이어를 친다. 한 번 구를 때 한 번이다 */
export function tickWheel(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { player, hazards } = ctx.state
  const wheel = stateOf(foreman)
  if (player.health <= 0) return
  foreman.clock += 1
  if (enemy.frozen) return
  const lane = wheel.lane && hazards.get(wheel.lane)
  if (lane) lane.elapsed = Math.min(lane.elapsed + 1, lane.total - 1)
  if (foreman.attack !== 'attack.wheelRoll' || enemy.mode !== 'strike' || wheel.met) return
  if (distance(enemy, player) > enemy.radius + PLAYER_RADIUS + 0.1) return
  const facing = enemy.facing
  // 옆으로 비껴 밀려나게 구르는 쪽과 바깥쪽의 가운데로 민다
  const from = facing + clamp(angleDelta(facing, angleTo(enemy, player)), -1, 1)
  const { damageMul, knockback } = LANE
  const damage = strengthOf(enemy) * damageMul
  const by = foreman.target
  const attack = 'attack.wheelRoll' as const
  const blow = { damage, level: enemy.level, facing: from, ground: true, knockback, by, attack }
  const result = hitPlayer(ctx, blow)
  if (result === 'ignored') return
  wheel.met = true
  const shape = { kind: 'circle', radius: enemy.radius } as const
  const { x, z } = enemy
  ctx.emit({
    ...{ type: 'attackStruck', hazard: { ...by }, attack, shape, x, z, facing },
    ...{ ground: true, hit: result === 'hit' },
  })
}

export function leaveWheel(ctx: SimContext): void {
  const { boss, enemies } = ctx.state
  for (const each of boss?.wheel?.halves ?? []) {
    if (enemies.get(each)) removeEnemy(ctx, each.index)
  }
}
