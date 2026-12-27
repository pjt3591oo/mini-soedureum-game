// 모루등의 싸움(02의 10.6절). 뛰어 내리찍고 고리 둘을 퍼뜨린 뒤, 모루가 땅에 박혀 등이 드러난다.
import { ANVIL_BACK, ANVIL_BACK_BODY } from '../../data/anvilBack.ts'
import { bossAttackOf } from '../../data/bosses.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { angleDelta, angleTo, distance, TAU, toRadians, turnToward } from '../../shared/math.ts'
import { nextFloat } from '../../shared/rng.ts'
import type { Vec2 } from '../../shared/types.ts'
import { dryOil, layBlaze, tickBlaze } from '../combat/oil.ts'
import type { SimContext } from '../context.ts'
import { castWalls } from '../world/collide.ts'
import { insideFrame } from './attacks.ts'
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
import type { AnvilState, ForemanState } from './foremanState.ts'
import { removeEnemy, spawnEnemy } from './spawn.ts'
import { approach, stand } from './steer.ts'

const { leap: LEAP, rings: RINGS, shake: SHAKE, blaze: BLAZE } = ANVIL_BACK
const FLIGHT = bossAttackOf('attack.anvilLeap').windupTicks - LEAP.riseTicks

const stateOf = (foreman: ForemanState): AnvilState => {
  foreman.anvil ??= { leapAt: 0, to: { x: foreman.x, z: foreman.z }, sheds: [] }
  return foreman.anvil
}

/** 5단계(세계 틱) */
export function thinkAnvil(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const anvil = stateOf(foreman)
  if (stayGroggy(ctx, foreman, enemy)) {
    // 뜬 채로 주저앉으면 그 자리에 떨어진다
    enemy.push.left = 0
    delete enemy.aloft01
    delete enemy.open
    return
  }
  if (enemy.frozen) return
  tickBody(enemy)
  if (foreman.attack && !advance(ctx, foreman, anvil, enemy)) return

  turnPhase(ctx, foreman, enemy)
  if (ctx.state.player.health <= 0) {
    stand(enemy)
    return
  }
  if (enemy.restLeft === 0 && startAttack(ctx, foreman, anvil, enemy)) return
  approach(ctx, foreman.target.index, ANVIL_BACK.stopGap)
  holdYard(foreman, enemy, ANVIL_BACK.yardRadius)
}

function advance(
  ctx: SimContext,
  foreman: ForemanState,
  anvil: AnvilState,
  enemy: EnemyState,
): boolean {
  if (foreman.attack !== 'attack.anvilLeap') return passStage(foreman, enemy)
  const wasUp = enemy.mode === 'windup'
  if (wasUp) fly(ctx, foreman, anvil, enemy)
  const done = passStage(foreman, enemy)
  if (wasUp && enemy.mode === 'strike') land(ctx, foreman, enemy)
  // 모루를 뽑은 자리에 불이 남는다
  if (done) {
    delete enemy.open
    if (foreman.phase === 1) layBlaze(ctx, enemy, BLAZE.radius, BLAZE.ticks)
  }
  return done
}

/** 웅크린 동안 갈 곳을 보고, 다 웅크리면 떠서 예고가 다 차는 틱에 닿는다 */
function fly(ctx: SimContext, foreman: ForemanState, { to }: AnvilState, enemy: EnemyState): void {
  const gone = enemy.motionTick - LEAP.riseTicks
  if (gone <= 0) {
    const most = (3 * toRadians(ANVIL_BACK_BODY.turnDegPerSec)) / TICKS_PER_SEC
    if (distance(enemy, to) > 0.5) enemy.facing = turnToward(enemy.facing, angleTo(enemy, to), most)
    return
  }
  if (gone === 1) {
    enemy.push.x = (to.x - enemy.x) / FLIGHT
    enemy.push.z = (to.z - enemy.z) / FLIGHT
    enemy.push.left = FLIGHT
    if (foreman.phase === 1) shake(ctx, foreman, enemy)
  }
  const share = Math.min(gone / FLIGHT, 1)
  enemy.aloft01 = 4 * share * (1 - share)
}

/** 닿은 다음 틱. 고리 둘이 함께 뜨고 모루가 박혀 등이 드러난다 */
function land(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  enemy.push.left = 0
  delete enemy.aloft01
  for (const { inner, outer, ticks } of RINGS) {
    placeHazard(ctx, foreman, 'attack.anvilRing', enemy, 0, ticks, {
      ...{ shape: { kind: 'circle', radius: outer }, inner },
    })
  }
  const { strikeTicks, recoverTicks } = bossAttackOf('attack.anvilLeap')
  enemy.open = strikeTicks + recoverTicks
  const { x, z } = enemy
  ctx.emit({ type: 'bossOpened', boss: foreman.boss, ticks: enemy.open, x, z })
}

/** 뜨면서 등에 붙은 부싯돌이를 턴다. 터짐은 모루등에게도 듣는다. 보상은 없다 */
function shake(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void {
  const { enemies } = ctx.state
  const anvil = stateOf(foreman)
  anvil.sheds = anvil.sheds.filter((each) => enemies.get(each))
  const count = Math.min(SHAKE.count, SHAKE.most - anvil.sheds.length)
  let shed = 0
  for (let i = 0; i < count; i++) {
    const angle = enemy.facing + ((i + 0.5) / count) * TAU
    const index = spawnEnemy(ctx, {
      ...{ id: 'enemy.sparker', medium: ANVIL_BACK.medium, level: foreman.level },
      x: enemy.x + SHAKE.away * Math.cos(angle),
      z: enemy.z + SHAKE.away * Math.sin(angle),
      ...{ aware: true, passive: false, fuel: true },
    })
    if (index < 0) break
    anvil.sheds.push({ index, gen: enemies.items[index].gen })
    shed += 1
  }
  if (shed === 0) return
  const { x, z } = enemy
  ctx.emit({
    ...{ type: 'bossShed', boss: foreman.boss, piece: 'enemy.sparker', count: shed, x, z },
  })
}

/** 뛰어 내릴 자리. 터 안이고 벽에 막히지 않는 데까지다 */
function spotFor({ world }: SimContext, foreman: ForemanState, from: EnemyState, at: Vec2): Vec2 {
  const room = ANVIL_BACK.yardRadius - from.radius
  const out = distance(foreman, at)
  const pull = out > room ? room / out : 1
  const goal = {
    x: foreman.x + (at.x - foreman.x) * pull,
    z: foreman.z + (at.z - foreman.z) * pull,
  }
  const away = distance(from, goal)
  const share = away > LEAP.most ? LEAP.most / away : 1
  const dx = (goal.x - from.x) * share
  const dz = (goal.z - from.z) * share
  const free = castWalls(world, from.x, from.z, dx, dz, from.radius - 0.2)
  return { x: from.x + dx * free, z: from.z + dz * free }
}

function startAttack(
  ctx: SimContext,
  foreman: ForemanState,
  anvil: AnvilState,
  enemy: EnemyState,
): boolean {
  const { player, rng } = ctx.state
  // 굴에서는 멀리 달아난 이에게도 뛴다. 떨어질 자리의 그림자는 플레이어 곁에 뜬다
  if (!foreman.led && !insideFrame(player, enemy)) return false
  const gap = distance(enemy, player) - enemy.radius
  if (foreman.clock >= anvil.leapAt) {
    anvil.leapAt = foreman.clock + LEAP.everyTicks
    anvil.to = spotFor(ctx, foreman, enemy, player)
    begin(foreman, enemy, 'attack.anvilLeap')
    placeHazard(ctx, foreman, 'attack.anvilLeap', anvil.to, enemy.facing)
    return true
  }
  const off = Math.abs(angleDelta(enemy.facing, angleTo(enemy, player)))
  const behind = off > toRadians(2 * ANVIL_BACK.aimDegrees)
  const stomps = gap <= ANVIL_BACK.stompReach
  const swings = gap <= ANVIL_BACK.swingReach && off <= toRadians(ANVIL_BACK.aimDegrees)
  if (stomps && (behind || (swings && nextFloat(rng.ai) < 0.3))) {
    begin(foreman, enemy, 'attack.anvilStomp')
    placeHazard(ctx, foreman, 'attack.anvilStomp', enemy, enemy.facing)
    return true
  }
  if (!swings) return false
  begin(foreman, enemy, 'attack.anvilSwing')
  placeHazard(ctx, foreman, 'attack.anvilSwing', enemy, enemy.facing)
  return true
}

/** 10단계(세계 틱) */
export function tickAnvil(ctx: SimContext, foreman: ForemanState): void {
  if (ctx.state.player.health > 0) foreman.clock += 1
  tickBlaze(ctx, foreman.level)
}

/** 떨군 부싯돌이와 불을 거둔다 */
export function leaveAnvil(ctx: SimContext): void {
  const { boss, enemies } = ctx.state
  for (const each of boss?.anvil?.sheds ?? []) {
    if (enemies.get(each)) removeEnemy(ctx, each.index)
  }
  dryOil(ctx)
}
