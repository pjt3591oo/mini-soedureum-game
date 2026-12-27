// 풀무잡이: 불덩이, 불담, 불비.
import { BRANCH_C } from '../../../data/branches.ts'
import { EMBER_RAIN, FIRE_WALL, FIREBALL, JOB_SKILL_DEFS } from '../../../data/jobSkills.ts'
import { UNIQUE } from '../../../data/uniques.ts'
import { TICKS_PER_SEC } from '../../../shared/constants.ts'
import { angleTo, distance, TAU, toRadians } from '../../../shared/math.ts'
import type { Shape, Vec2 } from '../../../shared/types.ts'
import { isCovered } from '../../ai/bellowsYard.ts'
import { strikeMoths } from '../../ai/moths.ts'
import type { SimContext } from '../../context.ts'
import type { JobFieldState, ProjectileState } from '../../entities.ts'
import { uniqueWorn } from '../../growth/gear.ts'
import type { Cast } from '../../player/playerState.ts'
import { tellArt } from '../branches.ts'
import { damageEnemy, playerPower, takenFactor } from '../damage.ts'
import { branchOf } from '../effects.ts'
import { lightOil } from '../oil.ts'
import { kindleFields } from '../setWork.ts'
import { skillShare } from '../skillShare.ts'
import { shove } from '../status.ts'
import { tellUnique } from '../uniqueWork.ts'
import { heatedBurn, heatedMul, setAlight, spotAt, strikeShape } from './blows.ts'
import { placeJobField } from './jobFields.ts'
import { fireOwn, markMet, passed } from './shots.ts'

const STEP = FIREBALL.speed / TICKS_PER_SEC

// ── 불덩이 ──

export function throwBall(ctx: SimContext, { heated, facing }: Cast): void {
  const id = 'skill.fireball'
  const branch = branchOf(ctx.state.run, id)
  const { three, radius, reach } = FIREBALL
  const isThree = branch === 'a'
  const count = isThree ? three.count : 1
  const gap = toRadians(three.degrees) / (three.count - 1)
  const power = JOB_SKILL_DEFS[id].power * heatedMul(heated) * (isThree ? three.share : 1)
  for (let i = 0; i < count; i++) {
    const toward = facing + (i - (count - 1) / 2) * gap
    const left = Math.round(reach / STEP)
    fireOwn(ctx, { id, radius, facing: toward, left, heated, branch, power })
  }
}

/** 8단계(세계 틱). 첫 적이나 벽, 끝에서 터진다. 꿰뚫는 덩이는 지나가며 한 번씩 치고 끝에서 터진다 */
export function flyBall(ctx: SimContext, index: number, ball: ProjectileState): void {
  const { state, world } = ctx
  if (ball.split) {
    tossCoal(ctx, index, ball)
    return
  }
  const { x, z, facing, radius, heated = false, power = 0 } = ball
  const { share, gone: most } = passed(world, ball, STEP)
  let gone = most
  const lane = (length: number): Shape => ({ kind: 'lane', length, width: 2 * radius })
  const pierces = ball.branch === 'b'
  let met = false
  if (pierces) {
    strikeShape(ctx, {
      ...{ skill: 'skill.fireball', shape: lane(gone), x, z, facing, quiet: true },
      power: FIREBALL.pierce.power * heatedMul(heated),
      burning: heatedBurn(heated),
      among: (each) => markMet(ctx, ball, each),
    })
  } else {
    const found: number[] = []
    ctx.bodies.queryShape(lane(gone), x, z, facing, found)
    for (const each of found) {
      const enemy = state.enemies.items[each]
      const along = (enemy.x - x) * Math.cos(facing) + (enemy.z - z) * Math.sin(facing)
      gone = Math.min(gone, Math.max(along - enemy.radius, 0))
      met = true
    }
    if (strikeMoths(ctx, lane(gone), x, z, facing, 'skill') > 0) state.player.hitAt = state.tick
  }
  ball.x = x + gone * Math.cos(facing)
  ball.z = z + gone * Math.sin(facing)
  if (world.land) ball.y += world.land.heightAt(ball.x, ball.z) - world.land.heightAt(x, z)
  ball.left -= 1
  if (!met && share === 1 && ball.left > 0) return
  const at = { x: ball.x, z: ball.z }
  const { gen } = ball
  state.projectiles.release(index)
  const attack = 'skill.fireball'
  ctx.emit({ type: 'projectileEnded', projectile: { index, gen }, attack, ...at })
  const { shape } = JOB_SKILL_DEFS[attack]
  strikeShape(ctx, {
    ...{ skill: attack, shape, ...at, facing, power, burning: heatedBurn(heated) },
  })
  // 불덩이는 달구지 않아도 불이다
  lightOil(ctx, shape, at.x, at.z, facing)
  kindleFields(ctx, at, shape.radius)
  splitBall(ctx, at, { facing, heated, power, bursts: ball.branch === 'c' })
}

/** 갈라지는 숯주머니와 갈라지는 불(갈래 c). 작은 덩이는 벽에서만 멈추고, 다시 갈라지지 않는다 */
function splitBall(
  ctx: SimContext,
  from: Vec2,
  shot: { facing: number; heated: boolean; power: number; bursts: boolean },
): void {
  const { facing, heated, power, bursts } = shot
  const isWorn = uniqueWorn(ctx.state.run, 'unique.splitCoal')
  if (!isWorn && !bursts) return
  const own = BRANCH_C.fireball
  const { power: share, reach, radius } = bursts ? own : UNIQUE.splitCoal
  const count = bursts ? own.count + (isWorn ? own.more : 0) : UNIQUE.splitCoal.count
  if (isWorn) tellUnique(ctx, 'unique.splitCoal', from)
  if (bursts) tellArt(ctx, { skill: 'skill.fireball', step: 1, ...from, facing, heated, count })
  for (let i = 0; i < count; i++) {
    fireOwn(ctx, {
      ...{ id: 'skill.fireball', from, split: true, heated, power: power * share },
      ...{ facing: facing + ((i + 0.5) * TAU) / count, left: Math.round(reach / STEP) },
      ...{ radius: radius / 6, branch: bursts ? 'c' : null },
    })
  }
}

/** 적을 넘어 날아가 끝에서 터진다 */
function tossCoal(ctx: SimContext, index: number, coal: ProjectileState): void {
  const { state, world } = ctx
  const { x, z, facing, heated = false, power = 0, gen } = coal
  const { share, gone } = passed(world, coal, STEP)
  coal.x = x + gone * Math.cos(facing)
  coal.z = z + gone * Math.sin(facing)
  if (world.land) coal.y += world.land.heightAt(coal.x, coal.z) - world.land.heightAt(x, z)
  coal.left -= 1
  if (share === 1 && coal.left > 0) return
  const at = { x: coal.x, z: coal.z }
  delete coal.split
  state.projectiles.release(index)
  const skill = 'skill.fireball'
  ctx.emit({ type: 'projectileEnded', projectile: { index, gen }, attack: skill, ...at })
  const { radius } = coal.branch === 'c' ? BRANCH_C.fireball : UNIQUE.splitCoal
  const shape = { kind: 'circle', radius } as const
  strikeShape(ctx, { skill, shape, ...at, facing, power, burning: heatedBurn(heated) })
  lightOil(ctx, shape, at.x, at.z, facing)
}

// ── 불담 ──

export function raiseWall(ctx: SimContext, { heated, facing: toward }: Cast): void {
  const { run } = ctx.state
  const skill = 'skill.fireWall'
  const { shape: plain, power } = JOB_SKILL_DEFS[skill]
  const branch = branchOf(run, skill)
  const facing = toward + Math.PI / 2
  const { x, z } = spotAt(ctx, FIRE_WALL.reach, toward)
  const length = branch === 'a' ? FIRE_WALL.long : plain.length
  const radius = branch === 'b' ? FIRE_WALL.ring : length / 2
  const walks = uniqueWorn(run, 'unique.walkingWall')
  const isPushed = branch === 'c'
  placeJobField(ctx, {
    ...{ skill, heated, branch, x, z, facing, radius },
    total: isPushed ? BRANCH_C.fireWall.ticks : FIRE_WALL.ticks,
    power: power * heatedMul(heated) * (isPushed ? BRANCH_C.fireWall.power : 1),
    ...(walks && { unique: 'unique.walkingWall' }),
  })
  const { shape, from } = wallShape({ branch, x, z, facing, radius })
  ctx.emit({ type: 'skillStruck', skill, shape, facing, ...from })
  if (walks) ctx.emit({ type: 'uniqueFired', unique: 'unique.walkingWall', x, z, facing: toward })
}

/** 걷는 불담과 밀려가는 담(갈래 c). 겨눈 쪽으로 나아가고 가운데가 벽에 닿으면 선다 */
export function walkWall({ world }: SimContext, field: JobFieldState): void {
  const toward = field.facing - Math.PI / 2
  const { speed, fast } = BRANCH_C.fireWall
  const own = field.unique ? fast : speed
  const step = (field.branch === 'c' ? own : UNIQUE.walkingWall.speed) / TICKS_PER_SEC
  const { share, gone } = passed(world, { x: field.x, z: field.z, facing: toward }, step)
  if (share < 1) return
  field.x += gone * Math.cos(toward)
  field.z += gone * Math.sin(toward)
}

/** 담의 띠와 그 한쪽 끝. 고리는 바깥 테두리의 원이다 */
function wallShape(field: Pick<JobFieldState, 'branch' | 'x' | 'z' | 'facing' | 'radius'>) {
  const { width } = JOB_SKILL_DEFS['skill.fireWall'].shape
  const { branch, x, z, facing, radius } = field
  if (branch === 'b') {
    const shape: Shape = { kind: 'circle', radius: radius + width / 2 }
    return { shape, from: { x, z } }
  }
  const shape: Shape = { kind: 'lane', length: 2 * radius, width }
  return { shape, from: { x: x - radius * Math.cos(facing), z: z - radius * Math.sin(facing) } }
}

/** 장판이라 열기도 유예도 치명타도 없다. 놓은 다음 틱에 첫 번을 태운다 */
export function burnWall(ctx: SimContext, field: JobFieldState): void {
  const pushes = field.branch === 'c'
  const every = pushes ? BRANCH_C.fireWall.everyTicks : FIRE_WALL.everyTicks
  if ((field.total - field.left) % every !== 1) return
  const { player, enemies } = ctx.state
  const { heated, facing, radius, branch } = field
  const { shape, from } = wallShape(field)
  strikeMoths(ctx, shape, from.x, from.z, facing, 'field')
  lightOil(ctx, shape, from.x, from.z, facing)
  const found: number[] = []
  ctx.bodies.queryShape(shape, from.x, from.z, facing, found)
  const { width } = JOB_SKILL_DEFS['skill.fireWall'].shape
  const each = field.power * skillShare(ctx.state, 'skill.fireWall') * playerPower(player)
  for (const index of found) {
    const enemy = enemies.items[index]
    // 고리의 안쪽은 비어 있다
    const isInside = branch === 'b' && distance(enemy, field) + enemy.radius < radius - width / 2
    if (isInside || isCovered(ctx, index)) continue
    const amount = each * takenFactor(player, enemy)
    const away = angleTo(player, enemy)
    const hit = { amount, source: 'field', step: 0, critical: false, facing: away } as const
    if (damageEnemy(ctx, index, hit)) continue
    setAlight(ctx, enemy, heatedBurn(heated))
    if (pushes) shove(enemy, facing - Math.PI / 2, BRANCH_C.fireWall.push, every)
  }
}

// ── 불비 ──

export function callRain(ctx: SimContext, { heated, facing }: Cast): void {
  const { run } = ctx.state
  const skill = 'skill.emberRain'
  const { shape: plain, power } = JOB_SKILL_DEFS[skill]
  const branch = branchOf(run, skill)
  const { x, z } = branch === 'c' ? ctx.state.player : spotAt(ctx, EMBER_RAIN.reach, facing)
  const isDense = branch === 'b'
  const radius = isDense ? EMBER_RAIN.dense.radius : plain.radius
  const total = branch === 'a' ? EMBER_RAIN.long.ticks : EMBER_RAIN.ticks
  const follows = uniqueWorn(run, 'unique.rainFollower')
  placeJobField(ctx, {
    ...{ skill, heated, branch, x, z, facing, radius, total },
    power: power * heatedMul(heated) * (isDense ? EMBER_RAIN.dense.power : 1),
    ...(follows && { unique: 'unique.rainFollower' }),
  })
  ctx.emit({ type: 'skillStruck', skill, shape: { kind: 'circle', radius }, facing, x, z })
  if (follows) ctx.emit({ type: 'uniqueFired', unique: 'unique.rainFollower', x, z, facing })
}

/** 비를 이끄는 두건은 커서 쪽으로, 따라오는 비(갈래 c)는 나를 따라 옮겨 간다. 처음 놓을 때처럼 닿는 거리와 벽을 넘지 못한다 */
export function leadRain(ctx: SimContext, field: JobFieldState): void {
  const { player } = ctx.state
  if (field.branch === 'c') {
    field.x = player.x
    field.z = player.z
    return
  }
  if (!player.aim || player.health <= 0) return
  const spot = spotAt(ctx, EMBER_RAIN.reach, angleTo(player, player.aim))
  const away = distance(field, spot)
  if (away === 0) return
  const share = Math.min(UNIQUE.rainFollower.speed / TICKS_PER_SEC / away, 1)
  field.x += (spot.x - field.x) * share
  field.z += (spot.z - field.z) * share
}

/** 잎차례의 각. 빈 땅에 고르게 떨어진다 */
const TURN = Math.PI * (3 - Math.sqrt(5))

/** 자리 안에 적이 있으면 차례로 하나씩 그 위에 떨어지고, 없으면 자리에 고르게 떨어진다 */
export function dropEmber(ctx: SimContext, field: JobFieldState): void {
  const count = field.branch === 'a' ? EMBER_RAIN.long.count : EMBER_RAIN.count
  const every = field.total / count
  const turn = Math.round((field.total - field.left) / every)
  if (field.total - field.left !== Math.round(turn * every) || turn === 0) return
  const found: number[] = []
  ctx.bodies.queryCircle(field.x, field.z, field.radius, found)
  const open = found.filter((index) => !isCovered(ctx, index)).sort((a, b) => a - b)
  const foe = open.length > 0 ? ctx.state.enemies.items[open[turn % open.length]] : null
  const out = field.radius * Math.sqrt((turn - 0.5) / count)
  const x = foe ? foe.x : field.x + out * Math.cos(turn * TURN)
  const z = foe ? foe.z : field.z + out * Math.sin(turn * TURN)
  const shape = { kind: 'circle', radius: EMBER_RAIN.drop } as const
  strikeShape(ctx, {
    ...{ skill: 'skill.emberRain', shape, x, z, facing: field.facing, power: field.power },
    burning: heatedBurn(field.heated),
  })
  lightOil(ctx, shape, x, z, field.facing)
}
