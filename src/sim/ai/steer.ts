// 바라는 속도(06의 10.2절). 흐름장, 둘러서기, 분리 조향, 장애물 비켜 가기를 더해 moveX/moveZ를 정한다.
import { AI, enemyOf } from '../../data/enemies.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { angleDelta, angleTo, clamp, distance, toRadians, turnToward } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { canGo } from '../world/collide.ts'
import { type BankSpot, probeBank } from '../world/land.ts'
import { insideFrame } from './attacks.ts'
import type { EnemyState } from './enemyState.ts'

/** 곧장 갈 수 있는지를 적마다 이 틱에 한 번 잰다. 슬로모의 3틱과 서로소라 거르는 적이 없다 */
const LOOK_EVERY = 5
/** 곧장 갈 길을 재는 원의 반경이 몸보다 작은 만큼(m) */
const LOOK_SLACK = 0.15
/** 이 안의 적끼리만 둘레의 자리를 나눈다(m) */
const CROWD_DISTANCE = 7
/** 양옆 빈자리의 차이가 이보다 크면 넓은 쪽으로 돈다(라디안) */
const UNEVEN = 0.3
/** 싸우는 적은 이 안에서 몸을 플레이어 쪽으로 둔다(m) */
const WATCH_DISTANCE = 9

/** 쏘는 적이 나온 자리에서 물러날 수 있는 거리(m). 제단의 파도는 가운데서 12 m에 서고 24 m를 벗어나면 되돌아간다 */
const RETREAT = 8

const heading: Vec2 = { x: 0, z: 0 }

// ── 둘레의 자리 ──
const crowd: { index: number; angle: number }[] = []

/** 플레이어 둘레에 있는 적의 방위각을 적어 둔다. 5단계에서 한 번 부른다 */
export function surveyCrowd({ state }: SimContext): void {
  crowd.length = 0
  const { items } = state.enemies
  for (let index = 0; index < items.length; index++) {
    const enemy = items[index]
    if (!enemy.isTarget || !enemy.aware) continue
    if (distance(state.player, enemy) > CROWD_DISTANCE) continue
    crowd.push({ index, angle: angleTo(state.player, enemy) })
  }
}

/** 양옆의 빈자리를 견줘 돌 방향을 고친다. 한쪽이 뚜렷이 넓으면 true다 */
function chooseTurn(enemy: EnemyState, index: number, angle: number): boolean {
  let ahead = Math.PI
  let behind = Math.PI
  for (const other of crowd) {
    if (other.index === index) continue
    const off = angleDelta(angle, other.angle)
    if (off >= 0) ahead = Math.min(ahead, off)
    else behind = Math.min(behind, -off)
  }
  if (Math.abs(ahead - behind) < UNEVEN) return false
  enemy.turn = ahead > behind ? 1 : -1
  return true
}

// ── 움직임 ──

/** 공격할 거리까지 다가간다. 길이 막히면 흐름장을 따르고, 가까워지면 빈 쪽으로 돌아든다 */
export function approach(ctx: SimContext, index: number, stopGap: number): void {
  const { world } = ctx
  const { player } = ctx.state
  const enemy = ctx.state.enemies.items[index]
  // 같은 자리에 겹쳐 서면 0으로 나눠 방향이 NaN이 된다
  const away = Math.max(distance(enemy, player), 0.01)
  const direct = canGoStraight(ctx, enemy, index)
  if (direct && away - enemy.radius <= stopGap) {
    settle(ctx, index, 0, 0)
  } else if (direct) {
    const x = (player.x - enemy.x) / away
    const z = (player.z - enemy.z) / away
    const angle = Math.atan2(-z, -x)
    let side = away < CROWD_DISTANCE && chooseTurn(enemy, index, angle) ? 0.6 * enemy.turn : 0
    // 벽 쪽의 빈자리로는 돌아들 수 없다. 벽을 밀며 서 있지 않게 곧장 간다
    if (world.walk.clearanceAt(enemy.x + x + z * side, enemy.z + z - x * side) === 0) side = 0
    settle(ctx, index, x + z * side, z - x * side)
  } else {
    if (!ctx.flow.directionAt(enemy.x, enemy.z, enemy.radius, heading)) {
      // 창 밖이다. 곧장 가며 막힌 칸만 비켜 간다
      heading.x = (player.x - enemy.x) / away
      heading.z = (player.z - enemy.z) / away
      avoidWalls(ctx, enemy)
    }
    settle(ctx, index, heading.x, heading.z)
  }
  watch(enemy, player, direct)
}

/** `hold` m를 두고 옆으로 돈다. 물러설 때는 느리다 */
export function circle(ctx: SimContext, index: number, hold: number): void {
  const { player } = ctx.state
  const enemy = ctx.state.enemies.items[index]
  const away = Math.max(distance(enemy, player), 0.01)
  const x = (player.x - enemy.x) / away
  const z = (player.z - enemy.z) / away
  const hurry = chooseTurn(enemy, index, Math.atan2(-z, -x))
  const inward = clamp((away - enemy.radius - hold) * 1.5, -0.5, 0.8)
  const side = enemy.turn * (hurry ? 0.6 : 0.25)
  heading.x = x * inward + z * side
  heading.z = z * inward - x * side
  // 벽에 막히면 다음부터 반대로 돈다
  if (avoidWalls(ctx, enemy)) enemy.turn = enemy.turn === 1 ? -1 : 1
  settle(ctx, index, heading.x, heading.z)
  watch(enemy, player, true)
}

/**
 * 쏘는 적은 `min`~`max` m를 두고 플레이어를 바라본다. 붙으면 물러나고, 멀거나 벽에 가리면 다가간다.
 * 화면 안쪽을 벗어나면 쏠 수 없으므로 거기까지는 물러나지 않는다. 나온 자리에서 멀어지는 쪽으로는 `RETREAT` m까지만
 * 물러난다. 좇던 사람을 제단이나 무리의 자리 밖으로 끌어내지 않는다
 */
export function keepRange(
  ctx: SimContext,
  index: number,
  { min, max, near }: { min: number; max: number; near: number },
): void {
  const { player } = ctx.state
  const enemy = ctx.state.enemies.items[index]
  const away = Math.max(distance(enemy, player), 0.01)
  const gap = away - enemy.radius
  const direct = canGoStraight(ctx, enemy, index)
  if (gap > max || !direct || !insideFrame(player, enemy)) {
    approach(ctx, index, near)
    return
  }
  const x = (enemy.x - player.x) / away
  const z = (enemy.z - player.z) / away
  chooseTurn(enemy, index, Math.atan2(z, x))
  const outX = enemy.x - enemy.homeX
  const outZ = enemy.z - enemy.homeZ
  const far = Math.hypot(outX, outZ) > RETREAT
  const spent = far && x * outX + z * outZ > 0
  // 멀리 왔으면 옆걸음도 나온 자리 쪽으로 딛는다
  if (far) enemy.turn = x * outZ - z * outX > 0 ? -1 : 1
  const aside = 0.25 * enemy.turn
  heading.x = -z * aside
  heading.z = x * aside
  const back = { x: enemy.x + x, z: enemy.z + z }
  if (!spent && (gap < near || (gap < min && insideFrame(player, back)))) {
    const speed = gap < near ? 1 : 0.7
    heading.x += x * speed
    heading.z += z * speed
  }
  if (avoidWalls(ctx, enemy)) enemy.turn = enemy.turn === 1 ? -1 : 1
  const { facing } = enemy
  settle(ctx, index, heading.x, heading.z)
  // 멀리서도 물러나면서도 겨눈다
  const most = toRadians(enemyOf(enemy.id).turnDegPerSec) / TICKS_PER_SEC
  enemy.facing = turnToward(facing, angleTo(enemy, player), most)
}

/** 정한 자리로 곧장 간다. 귀환이 쓴다 */
export function walkTo(ctx: SimContext, index: number, to: Readonly<Vec2>): void {
  const enemy = ctx.state.enemies.items[index]
  const away = distance(enemy, to)
  heading.x = away > 0 ? (to.x - enemy.x) / away : 0
  heading.z = away > 0 ? (to.z - enemy.z) / away : 0
  avoidWalls(ctx, enemy)
  settle(ctx, index, heading.x, heading.z)
  watch(enemy, to, false)
}

/** `hold` m를 두고 빠르게 빙 돈다. 쉬는 동안에는 달리는 쪽을, 덮칠 때가 되면 플레이어를 본다 */
export function prowl(ctx: SimContext, index: number, hold: number): void {
  const { player } = ctx.state
  const enemy = ctx.state.enemies.items[index]
  const away = Math.max(distance(enemy, player), 0.01)
  const gap = away - enemy.radius
  if (gap > hold + 3 || !canGoStraight(ctx, enemy, index)) {
    approach(ctx, index, hold)
    return
  }
  const x = (player.x - enemy.x) / away
  const z = (player.z - enemy.z) / away
  const inward = clamp(gap - hold, -1, 1)
  const side = enemy.turn * 0.8 * (1 - 0.5 * Math.abs(inward))
  heading.x = x * inward + z * side
  heading.z = z * inward - x * side
  if (avoidWalls(ctx, enemy)) enemy.turn = enemy.turn === 1 ? -1 : 1
  settle(ctx, index, heading.x, heading.z)
  watch(enemy, player, enemy.restLeft < PROWL_LOOK)
}
/** 덮치기 이만큼 앞서 플레이어 쪽으로 몸을 돌린다(틱) */
const PROWL_LOOK = 24

/** 줄의 제 칸으로 걷고 닿으면 선다. 몸은 늘 플레이어를 본다 */
export function takeSlot(ctx: SimContext, index: number, slot: Readonly<Vec2>): void {
  const enemy = ctx.state.enemies.items[index]
  const away = distance(enemy, slot)
  const speed = away < 0.15 ? 0 : Math.min(away * 1.5, 1) / away
  heading.x = (slot.x - enemy.x) * speed
  heading.z = (slot.z - enemy.z) * speed
  avoidWalls(ctx, enemy)
  settle(ctx, index, heading.x, heading.z)
  watch(enemy, ctx.state.player, true)
}

/** 나타난 자리의 둘레 1.5 m를 천천히 돈다 */
export function wander(ctx: SimContext, index: number): void {
  const enemy = ctx.state.enemies.items[index]
  const dx = enemy.x - enemy.homeX
  const dz = enemy.z - enemy.homeZ
  const away = Math.hypot(dx, dz)
  const x = away > 0.1 ? dx / away : Math.cos(enemy.facing)
  const z = away > 0.1 ? dz / away : Math.sin(enemy.facing)
  const outward = clamp(1.5 - away, -1, 1)
  heading.x = 0.25 * (x * outward - z * enemy.turn)
  heading.z = 0.25 * (z * outward + x * enemy.turn)
  if (avoidWalls(ctx, enemy)) enemy.turn = enemy.turn === 1 ? -1 : 1
  settle(ctx, index, heading.x, heading.z)
  watch(enemy, enemy, false)
}

export function stand(enemy: EnemyState): void {
  enemy.moveX = 0
  enemy.moveZ = 0
  pose(enemy)
}

export function canGoStraight(
  { state, world }: SimContext,
  enemy: EnemyState,
  index: number,
): boolean {
  if ((state.tick + index) % LOOK_EVERY === 0) {
    const { player } = state
    const dx = player.x - enemy.x
    const dz = player.z - enemy.z
    enemy.direct = canGo(world, enemy.x, enemy.z, dx, dz, enemy.radius - LOOK_SLACK)
  }
  return enemy.direct
}

/** 1 m 앞이 막힌 칸이면 빈 쪽으로 `heading`을 돌린다. 돌렸으면 true다 */
function avoidWalls({ world }: SimContext, enemy: EnemyState): boolean {
  const speed = Math.hypot(heading.x, heading.z)
  if (speed === 0) return false
  const angle = Math.atan2(heading.z, heading.x)
  for (const degrees of [0, 40, -40, 80, -80, 120, -120]) {
    const turned = angle + toRadians(degrees) * enemy.turn
    const x = Math.cos(turned)
    const z = Math.sin(turned)
    if (world.walk.clearanceAt(enemy.x + x, enemy.z + z) === 0) continue
    heading.x = x * speed
    heading.z = z * speed
    return degrees !== 0
  }
  return false
}

// ── 분리 조향과 마무리 ──
const around: number[] = []
const gaps: number[] = []

/** (x, z)는 걷는 속도의 비율이다. 가까운 이웃 여섯에게서 밀려나는 힘을 더하고 빠르기를 자른다 */
function settle(ctx: SimContext, index: number, goX: number, goZ: number): void {
  const { state, bodies, world } = ctx
  const { items } = state.enemies
  const enemy = items[index]
  let x = goX
  let z = goZ
  // 둑 안으로 밀려난 적은 먼저 나온다
  if (world.land && probeBank(world.land, enemy.x, enemy.z, inBank) > 0) {
    x = -inBank.inX
    z = -inBank.inZ
  }
  bodies.queryCircle(enemy.x, enemy.z, enemy.radius + AI.separationDistance, around)
  // 가까운 여섯을 앞에 모은다. 거리가 같으면 번호가 작은 쪽이 남는다
  let count = 0
  for (const other of around) {
    if (other === index) continue
    const gap = distance(enemy, items[other]) - enemy.radius - items[other].radius
    let at = Math.min(count, AI.separationNeighbors - 1)
    if (count === AI.separationNeighbors && gap >= gaps[at]) continue
    if (count < AI.separationNeighbors) count += 1
    for (; at > 0 && gaps[at - 1] > gap; at--) {
      gaps[at] = gaps[at - 1]
      nearest[at] = nearest[at - 1]
    }
    gaps[at] = gap
    nearest[at] = other
  }
  let pushX = 0
  let pushZ = 0
  for (let i = 0; i < count; i++) {
    const other = items[nearest[i]]
    const away = distance(enemy, other)
    if (away === 0) continue
    const force = clamp(1 - gaps[i] / AI.separationDistance, 0, 1)
    pushX += ((enemy.x - other.x) / away) * force
    pushZ += ((enemy.z - other.z) / away) * force
  }
  let toX = x + 0.8 * pushX
  let toZ = z + 0.8 * pushZ
  const wanted = Math.hypot(toX, toZ)
  if (wanted > 1) {
    toX /= wanted
    toZ /= wanted
  }
  // 거의 비긴 힘에 떨지 않게 한다
  const speed = wanted < 0.12 ? 0 : enemyOf(enemy.id).speed
  enemy.moveX = toX * speed
  enemy.moveZ = toZ * speed
  pose(enemy)
}
const nearest: number[] = []
const inBank: BankSpot = { depth: 0, inX: 0, inZ: 0 }

/** 걷기와 서기의 문턱(m/s)을 달리 두어 동작이 깜박이지 않는다 */
function pose(enemy: EnemyState): void {
  const speed = Math.hypot(enemy.moveX, enemy.moveZ)
  const motion = speed > (enemy.motion === 'walk' ? 0.1 : 0.35) ? 'walk' : 'idle'
  if (enemy.motion === motion) return
  enemy.motion = motion
  enemy.motionTick = 1
  enemy.motionTicks = 0
}

/** 가까이서는 상대를, 멀거나 벽을 돌아갈 때는 가는 쪽을 본다 */
function watch(enemy: EnemyState, at: Readonly<Vec2>, inSight: boolean): void {
  let to = enemy.facing
  if (inSight && distance(enemy, at) < WATCH_DISTANCE) to = angleTo(enemy, at)
  else if (enemy.moveX !== 0 || enemy.moveZ !== 0) to = Math.atan2(enemy.moveZ, enemy.moveX)
  const most = toRadians(enemyOf(enemy.id).turnDegPerSec) / TICKS_PER_SEC
  enemy.facing = turnToward(enemy.facing, to, most)
}
