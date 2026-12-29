import { KINDLE } from '../../data/deepFoes.ts'
import { DELVE_HELP } from '../../data/delve.ts'
import { enemyOf } from '../../data/enemies.ts'
import { WHIRL } from '../../data/jobSkills.ts'
import { BRIGHT_ROAD_SPEED } from '../../data/places.ts'
import { MOVE_FACTOR, PLAYER_RADIUS, PLAYER_SPEED } from '../../data/player.ts'
import { SLICK_SLOW } from '../../data/regionFoes.ts'
import { LAMP } from '../../data/streetFoes.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { onSlick } from '../ai/foeFields.ts'
import { moveMoths } from '../ai/moths.ts'
import { moveShots } from '../ai/projectiles.ts'
import { slowedBy } from '../combat/effects.ts'
import { statusPower } from '../combat/status.ts'
import { uniqueStride } from '../combat/uniqueWork.ts'
import type { SimContext } from '../context.ts'
import { DIRECTIONS } from '../player/directions.ts'
import type { PlayerState } from '../player/playerState.ts'
import { spreeOf } from '../pond/spree.ts'
import { POOL_SIZES } from '../pools.ts'
import { moveBody, settleBody } from '../world/collide.ts'
import { distanceToLine } from '../world/geometry.ts'
import { BANK, type BankSpot, probeBank } from '../world/land.ts'
import { neckNear } from '../world/spatialHash.ts'

const STEP = PLAYER_SPEED / TICKS_PER_SEC
/** 겹친 몸을 한 틱에 떼어 놓는 최대 거리(m). 구르기가 끝난 자리에서 튀지 않는다. 플레이어의 걸음이 이보다 빠르면 걸음에 맞춰 커져 뚫지 못한다 */
const PART_STEP = 0.15

/** 7단계. 플레이어 → 적 → 투사체 순으로 옮기고 충돌을 푼다 */
export function moveAll(ctx: SimContext): void {
  const { state } = ctx
  movePlayer(ctx, state.player)
  if (state.worldTicks) {
    for (const enemy of state.enemies.items) if (enemy.alive) moveEnemy(ctx, enemy)
    partEnemies(ctx)
    moveMoths(ctx)
    moveShots(ctx)
  }
  readGround(ctx)
  ctx.bodies.rebuild()
}

const spot: BankSpot = { depth: 0, inX: 0, inZ: 0 }

/** 옮긴 자리의 땅을 읽는다. 높이는 그림에만 쓰고 판정에는 쓰지 않는다(06의 10.1절) */
function readGround({ state, world }: SimContext): void {
  const { land } = world
  if (!land) return
  const { player } = state
  player.y = land.heightAt(player.x, player.z)
  player.bankDepth = probeBank(land, player.x, player.z, spot)
  if (!state.worldTicks) return
  for (const enemy of state.enemies.items) {
    if (enemy.alive) enemy.y = land.heightAt(enemy.x, enemy.z)
  }
}

/** 이어지면 안 되는 이동 뒤에 땅을 읽고 직전 값을 맞춘다. 화면이 두 자리 사이를 보간하지 않는다 */
export function landPlayer({ state: { player }, world: { land } }: SimContext): void {
  if (land) {
    player.y = land.heightAt(player.x, player.z)
    player.bankDepth = probeBank(land, player.x, player.z, spot)
  }
  player.px = player.x
  player.py = player.y
  player.pz = player.z
}

function movePlayer(ctx: SimContext, player: PlayerState): void {
  if (player.frozen || player.motion === 'dead') return
  const { state, world } = ctx
  const { glide } = player
  if (glide.left > 0) {
    glide.left -= 1
    walkPlayer(ctx, player, glide.x, glide.z)
    return
  }
  const [x, z] = DIRECTIONS[player.moveDir]
  const own = player.isWhirling ? WHIRL.walk : 0
  const factor = player.motion in MOVE_FACTOR ? MOVE_FACTOR[player.motion as 'idle'] : own
  const step = STEP * factor * strideOf(ctx, player)
  walkPlayer(ctx, player, x * step, z * step)
  const fromX = player.x
  const fromZ = player.z
  // 걷기는 적의 몸에 막힌다. 적은 밀리지 않는다
  for (const enemy of state.enemies.items) {
    if (enemy.isTarget && enemy.aloft01 === undefined)
      partFrom(player, enemy, PLAYER_RADIUS, Math.max(PART_STEP, 1.2 * step))
  }
  settleBody(world, player, PLAYER_RADIUS, fromX, fromZ)
}

/** 이동 속도의 배수. 접사와, 불이 들어온 구역의 탕도(빛길)와, 몰아치기의 단을 더하고 둔함이나 밟은 기름을 뺀다 */
function strideOf(ctx: SimContext, player: PlayerState): number {
  const { state, world } = ctx
  const { run } = state
  const { land } = world
  if (!run) return 1
  const district = land?.districtAt(player.x, player.z) ?? null
  const isBright =
    !!land &&
    district !== null &&
    run.districts[district] !== null &&
    land.layout.roads.some(
      ({ kind, points, closed, width }) =>
        kind === 'runner' && distanceToLine(player.x, player.z, points, closed) <= width / 2,
    )
  return (
    1 +
    (player.gear?.moveSpeed ?? 0) +
    (isBright ? BRIGHT_ROAD_SPEED : 0) -
    Math.max(slowedBy(run), onSlick(state) ? SLICK_SLOW : 0) +
    spreeOf(run).move +
    uniqueStride(ctx)
  )
}

/** 닫힌 둑에서는 안쪽으로 가는 성분만 깊이에 비례해 줄고, 나오는 쪽은 그대로다(06의 9.3절) */
function walkPlayer({ world }: SimContext, player: PlayerState, dx: number, dz: number): void {
  let x = dx
  let z = dz
  if (world.land && probeBank(world.land, player.x, player.z, spot) > 0) {
    const inward = Math.max(dx * spot.inX + dz * spot.inZ, 0)
    const lost = inward * Math.min(spot.depth / BANK.stop, 1)
    x -= spot.inX * lost
    z -= spot.inZ * lost
  }
  moveBody(world, player, x, z, PLAYER_RADIUS)
}

function moveEnemy({ world, state }: SimContext, enemy: EnemyState): void {
  if (enemy.frozen || !enemy.isTarget || enemyOf(enemy.id).hung) return
  const { push, radius } = enemy
  if (push.left > 0) {
    push.left -= 1
    // 벽에 막힌 돌진과 넉백은 거기서 끝난다
    if (moveBody(world, enemy, push.x, push.z, radius)) push.left = 0
    return
  }
  const light = state.run?.delve?.pick.help === 'help.lightFoes' && !enemyOf(enemy.id).boss
  const lit = (enemy.kindled ? KINDLE.speed : 1) * (enemy.lamplit ? LAMP.speed : 1)
  const heat = lit * (light ? DELVE_HELP.lightFoes.speed : 1)
  const scale = (heat * (1 - statusPower(enemy, 'status.slow'))) / TICKS_PER_SEC
  moveBody(world, enemy, enemy.moveX * scale, enemy.moveZ * scale, radius)
}

const before = new Float64Array(2 * POOL_SIZES.enemies)
const crowd = new Int32Array(POOL_SIZES.enemies)
const radii = new Float64Array(POOL_SIZES.enemies)
const rooted = new Uint8Array(POOL_SIZES.enemies)

/** 겹친 적끼리는 반씩, 플레이어와 겹친 적은 적만 물러난다. 돌진 중이거나 구르는 플레이어는 지나간다 */
function partEnemies({ state, world }: SimContext): void {
  const { items } = state.enemies
  // 떼어 놓기 전의 자리. 벽과 물가 사이로 밀린 몸이 돌아갈 곳이다
  for (let i = 0; i < items.length; i++) {
    before[2 * i] = items[i].x
    before[2 * i + 1] = items[i].z
  }
  const { player } = state
  const solid = player.glide.left === 0 && player.motion !== 'dead'
  // 쌍을 모두 견주므로 떼에서는 여기가 가장 무겁다. 겹칠 몸과 그 반경을 먼저 모은다
  let count = 0
  for (let i = 0; i < items.length; i++) {
    const enemy = items[i]
    if (!enemy.isTarget || enemy.push.left > 0) continue
    crowd[count] = i
    radii[count] = enemy.radius
    // 박히거나 넘어진 몸도 그 자리에 선다
    rooted[count++] = enemyOf(enemy.id).rooted || enemy.open !== undefined ? 1 : 0
  }
  for (let a = 0; a < count; a++) {
    const i = crowd[a]
    const enemy = items[i]
    for (let b = a + 1; b < count; b++) {
      const other = items[crowd[b]]
      // 박힌 몸은 밀리지 않는다. 겹친 쪽만 물러난다
      if (rooted[b]) partFrom(enemy, other, radii[a])
      else if (rooted[a]) partFrom(other, enemy, radii[b])
      else {
        const reach = radii[a] + radii[b]
        if (Math.abs(enemy.x - other.x) >= reach || Math.abs(enemy.z - other.z) >= reach) continue
        part(enemy, other, reach, 0.5)
      }
    }
    if (solid && !enemyOf(enemy.id).rooted) part(enemy, player, enemy.radius + PLAYER_RADIUS, 1)
    if (!enemyOf(enemy.id).hung)
      settleBody(world, enemy, enemy.radius, before[2 * i], before[2 * i + 1])
  }
}

/** 걷는 몸을 적의 몸과 목에서 떼어 놓는다 */
function partFrom(body: Vec2, enemy: EnemyState, radius: number, most?: number): void {
  part(body, enemy, radius + enemy.radius, 1, most)
  const { neck } = enemy
  if (neck) part(body, neckNear(enemy, neck, body.x, body.z), radius + neck.radius, 1, most)
}

/** `reach`보다 가까우면 `a`를 겹친 만큼의 `share`만, 나머지는 `b`를 민다 */
function part(a: Vec2, b: Vec2, reach: number, share: number, most = PART_STEP): void {
  const dx = a.x - b.x
  const dz = a.z - b.z
  const away = Math.hypot(dx, dz)
  if (away >= reach) return
  // 똑같은 자리면 방향이 없으므로 동서로 가른다
  const x = away > 0 ? dx / away : 1
  const z = away > 0 ? dz / away : 0
  const step = Math.min(reach - away, most)
  a.x += x * step * share
  a.z += z * step * share
  if (share === 1) return
  b.x -= x * step * (1 - share)
  b.z -= z * step * (1 - share)
}
