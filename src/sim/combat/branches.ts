// 갈래 c가 함께 쓰는 것과, 땅이나 몸에 남아 세계 틱마다 도는 것(`state.branchFields`). 수는 data/branches.ts에 있다.
// 잇따르는 것은 모두 센 수에 상한이 있다. 처치 열기는 마지막에 쓴 스킬의 상한을 나눠 쓴다.
import { BRANCH_C } from '../../data/branches.ts'
import { UNIQUE } from '../../data/uniques.ts'
import type { SkillId } from '../../shared/ids.ts'
import { angleTo, distance, TAU } from '../../shared/math.ts'
import type { EntityRef, Shape, Vec2 } from '../../shared/types.ts'
import { isCovered } from '../ai/bellowsYard.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { strikeMoths } from '../ai/moths.ts'
import type { SimContext } from '../context.ts'
import { BranchFieldState } from '../entities.ts'
import { uniqueWorn } from '../growth/gear.ts'
import { Pool } from '../pools.ts'
import { castWalls } from '../world/collide.ts'
import { damageEnemy, playerPower, takenFactor } from './damage.ts'
import { branchOf, effectOf } from './effects.ts'
import { startField } from './fields.ts'
import {
  heatedBurn,
  heatedMul,
  type JobBlow,
  type JobStruck,
  setAlight,
  strikeShape,
} from './jobSkills/blows.ts'
import { splitOrbit } from './jobSkills/edge.ts'
import { crackEnemy } from './marks.ts'
import { lightOil } from './oil.ts'
import { skillShare } from './skillShare.ts'
import { addStatus, shove } from './status.ts'
import { tellUnique, workOf } from './uniqueWork.ts'

/** 하나씩만 서는 것이 여섯, 겹칠 수 있는 셋(물결, 못, 쇳물)이 재사용을 다 줄여도 둘씩이다 */
const SIZE = 16

type Start = Pick<
  BranchFieldState,
  'skill' | 'heated' | 'x' | 'z' | 'facing' | 'radius' | 'total'
> &
  Partial<Pick<BranchFieldState, 'count' | 'power' | 'to' | 'target'>>

/** 하나를 놓는다. `alone`이면 앞의 것을 거두고 놓는다 */
export function placeBranch({ state }: SimContext, start: Start, alone = true): void {
  state.branchFields ??= new Pool(SIZE, () => new BranchFieldState())
  const { items } = state.branchFields
  if (alone) {
    items.forEach((each, index) => {
      if (each.alive && each.skill === start.skill) state.branchFields?.release(index)
    })
  }
  const index = state.branchFields.acquire()
  if (index < 0) return
  const field = items[index]
  delete field.to
  delete field.target
  delete field.stretched
  Object.assign(field, { count: 0, power: 0 }, start, { left: start.total, met: [], due: [] })
}

export const branchField = ({ state }: SimContext, skill: SkillId): BranchFieldState | undefined =>
  state.branchFields?.items.find((each) => each.alive && each.skill === skill)

/** 쓰러지거나 되살아나거나 직업을 바꾸거나 땅이 바뀔 때 거둔다 */
export function dropBranchWork({ state }: SimContext): void {
  state.branchFields?.items.forEach((each, index) => {
    if (each.alive) state.branchFields?.release(index)
  })
  delete state.player.again
  delete state.player.tangle
}

export interface ArtBlow extends Omit<JobBlow, 'quiet'> {
  step: number
  heated: boolean
  from?: Vec2
  count?: number
  target?: EntityRef
}

/** 알리고 친다. 달군 것은 불을 붙인다 */
export function strikeArt(ctx: SimContext, blow: ArtBlow): JobStruck {
  const { step, heated, from, count, target, ...rest } = blow
  const { skill, shape, x, z, facing } = blow
  tellArt(ctx, { skill, step, shape, x, z, facing, heated, from, count, target })
  const struck = strikeShape(ctx, { burning: heatedBurn(heated), ...rest, quiet: true })
  if (heated) lightOil(ctx, shape, x, z, facing)
  return struck
}

type Told = Pick<ArtBlow, 'skill' | 'step' | 'x' | 'z' | 'facing' | 'heated'> &
  Partial<Pick<ArtBlow, 'shape' | 'from' | 'count' | 'target'>>

export function tellArt(ctx: SimContext, { shape, from, count, target, ...told }: Told): void {
  ctx.emit({
    ...{ type: 'branchFired', ...told },
    ...(shape && { shape }),
    ...(from && { from }),
    ...(count !== undefined && { count }),
    ...(target && { target }),
  })
}

/** 장판처럼 태운다. 치명타도 열기도 유예도 없다. 맞고 산 적마다 `after`를 부른다 */
function sear(
  ctx: SimContext,
  { skill, x, z, power }: Pick<BranchFieldState, 'skill' | 'x' | 'z' | 'power'>,
  shape: Shape,
  facing: number,
  after: (enemy: EnemyState) => void,
): void {
  const { player, enemies } = ctx.state
  strikeMoths(ctx, shape, x, z, facing, 'field')
  const found: number[] = []
  ctx.bodies.queryShape(shape, x, z, facing, found)
  const each = power * skillShare(ctx.state, skill) * playerPower(player)
  for (const index of found) {
    if (isCovered(ctx, index)) continue
    const enemy = enemies.items[index]
    const amount = each * takenFactor(player, enemy)
    const away = angleTo({ x, z }, enemy)
    const hit = { amount, source: 'field', step: 0, critical: false, facing: away } as const
    if (!damageEnemy(ctx, index, hit)) after(enemy)
  }
}

/** 벽에 막히면 거기까지다 */
export function reachFrom({ world }: SimContext, from: Vec2, facing: number, away: number): Vec2 {
  const dx = away * Math.cos(facing)
  const dz = away * Math.sin(facing)
  const share = castWalls(world, from.x, from.z, dx, dz, 0.3)
  return { x: from.x + dx * share, z: from.z + dz * share }
}

// ── 세계 틱마다 ──

type Tick = (ctx: SimContext, field: BranchFieldState, age: number) => void

const TICKS: Partial<Record<SkillId, Tick>> = {
  'skill.ringIron': runWave,
  'skill.sparkCast': (ctx, field, age) => orbit(ctx, field, age, BRANCH_C.sparkCast),
  'skill.bladeFan': (ctx, field, age) => {
    orbit(ctx, field, age, BRANCH_C.bladeFan)
    if (field.left > 0) return
    splitOrbit(ctx, field)
  },
  'skill.anvilStance': holdStance,
  'skill.echoStake': burnLink,
  'skill.pinNail': tickNail,
  'skill.slagThrow': bounce,
  'skill.quenchSplash': freeze,
  'skill.emberCloak': ripen,
  'skill.steamBurst': steam,
  'skill.chainWhirl': spin,
}

/** 11단계(세계 틱) */
export function tickBranches(ctx: SimContext): void {
  if (ctx.state.player.tangle) shareTangle(ctx)
  const { branchFields } = ctx.state
  if (!branchFields) return
  branchFields.items.forEach((field, index) => {
    if (!field.alive) return
    field.left -= 1
    TICKS[field.skill]?.(ctx, field, field.total - field.left)
    if (field.left <= 0) branchFields.release(index)
  })
}

function follow({ state: { player } }: SimContext, field: BranchFieldState): void {
  field.x = player.x
  field.z = player.z
}

const isMet = (field: BranchFieldState, index: number, gen: number) =>
  field.met.some((each) => each.index === index && each.gen === gen)

/** 뻗는 울림. 이 틱에 지난 띠에 든 적을 처음 한 번만 친다 */
function runWave(ctx: SimContext, field: BranchFieldState, age: number): void {
  const { enemies } = ctx.state
  const { length, ticks, push } = BRANCH_C.ringIron
  const { x, z, facing, heated, power, radius } = field
  const step = length / ticks
  const to = reachFrom(ctx, field, facing, step)
  const shape: Shape = { kind: 'lane', length: step, width: 2 * radius }
  const { alive } = strikeShape(ctx, {
    ...{ skill: field.skill, shape, x, z, facing, power, quiet: true },
    burning: heatedBurn(heated),
    among: (index) => {
      const { gen } = enemies.items[index]
      if (isMet(field, index, gen)) return false
      field.met.push({ index, gen, at: age })
      return true
    },
  })
  for (const index of alive) shove(enemies.items[index], facing, push, 10)
  if (heated) lightOil(ctx, shape, x, z, facing)
  if (distance(field, to) < step - 1e-6) field.left = 0
  field.x = to.x
  field.z = to.z
}

type Orbit = typeof BRANCH_C.sparkCast | typeof BRANCH_C.bladeFan

/** 도는 불똥과 맴도는 날. 낱개에 닿은 적은 `gap`틱에 한 번만 맞는다 */
function orbit(ctx: SimContext, field: BranchFieldState, age: number, def: Orbit): void {
  const { player, enemies } = ctx.state
  follow(ctx, field)
  field.facing = (field.facing + TAU / def.turn) % TAU
  field.met = field.met.filter(({ at }) => age - at < def.gap)
  const { x, z, facing, heated, skill, power, count, radius } = field
  const spots = Array.from({ length: count }, (_, i) => {
    const turn = facing + (i * TAU) / count
    return { x: x + radius * Math.cos(turn), z: z + radius * Math.sin(turn) }
  })
  strikeShape(ctx, {
    ...{ skill, shape: { kind: 'circle', radius: radius + def.size }, x, z, power, quiet: true },
    ...{ facing: player.facing, burning: heatedBurn(heated) },
    among: (index) => {
      const enemy = enemies.items[index]
      const { gen } = enemy
      if (!spots.some((spot) => distance(spot, enemy) <= def.size + enemy.radius)) return false
      if (isMet(field, index, gen)) return false
      field.met.push({ index, gen, at: age })
      return true
    },
  })
  if (heated && age % def.gap === 0) {
    for (const spot of spots) {
      lightOil(ctx, { kind: 'circle', radius: def.size }, spot.x, spot.z, 0)
    }
  }
}

/** 버티는 동안을 비춘다. 터뜨리는 것은 자세의 마지막 틱이 한다 */
function holdStance(ctx: SimContext, field: BranchFieldState): void {
  const { cast, motion, motionTick } = ctx.state.player
  const isHeld = motion === 'skill' && cast?.skill === field.skill
  follow(ctx, field)
  field.left = isHeld ? cast.hitTick - motionTick : 0
  field.count = cast?.held ?? 0
}

/** 맺은 말뚝의 줄. 새 말뚝과 함께 사라진다 */
function burnLink(ctx: SimContext, field: BranchFieldState, age: number): void {
  const { stake } = ctx.state.player
  const { everyTicks, width } = BRANCH_C.echoStake
  const { to } = field
  if (!stake || !to) {
    field.left = 0
    return
  }
  if (age % everyTicks !== 0) return
  const shape = { kind: 'lane', length: distance(field, to), width } as const
  sear(ctx, field, shape, field.facing, (enemy) => setAlight(ctx, enemy, field.heated ? 60 : 0))
  if (field.heated) lightOil(ctx, shape, field.x, field.z, field.facing)
}

/** 박힌 못은 적을 따라가고, 적이 죽으면 그 자리에 남는다 */
function tickNail(ctx: SimContext, field: BranchFieldState): void {
  const { enemies } = ctx.state
  const { radius, blast, cracks, reach, nextTicks } = BRANCH_C.pinNail
  const held = field.target && enemies.get(field.target)
  if (held?.isTarget) {
    field.x = held.x
    field.z = held.z
  }
  if (field.left > 0) return
  const { skill, x, z, facing, heated, count } = field
  const { alive } = strikeArt(ctx, {
    ...{ skill, step: 1, shape: { kind: 'circle', radius }, x, z, facing, heated, count },
    power: blast * heatedMul(heated),
  })
  for (const index of alive) crackEnemy(ctx, index, cracks)
  if (count === 0) return
  const near: number[] = []
  ctx.bodies.queryCircle(x, z, reach, near)
  let next = -1
  for (const index of near) {
    const enemy = enemies.items[index]
    if (!enemy.isTarget || !enemy.cracked || isCovered(ctx, index)) continue
    if (isMet(field, index, enemy.gen)) continue
    if (next < 0 || distance(field, enemy) < distance(field, enemies.items[next])) next = index
  }
  if (next < 0) return
  const enemy = enemies.items[next]
  const target = { index: next, gen: enemy.gen }
  field.met.push({ ...target, at: 0 })
  const at = { x: enemy.x, z: enemy.z }
  const toward = angleTo(field, enemy)
  tellArt(ctx, { skill, step: 2, ...at, facing: toward, heated, from: { x, z }, target })
  Object.assign(field, { ...at, facing: toward, target, count: count - 1 })
  Object.assign(field, { left: nextTicks, total: nextTicks })
}

/** 튀는 쇳물. `count`는 이번까지 남은 터짐의 수다 */
function bounce(ctx: SimContext, field: BranchFieldState): void {
  const { count: most, hop, hopTicks, radius, heatedRadius, pool } = BRANCH_C.slagThrow
  const { to, skill, heated, facing, count, power } = field
  if (field.left > 0 || !to) return
  const shape = { kind: 'circle', radius: heated ? heatedRadius : radius } as const
  const from = { x: field.x, z: field.z }
  strikeArt(ctx, { skill, step: most - count + 1, shape, ...to, facing, heated, from, power })
  const strength = pool.power * skillShare(ctx.state, skill)
  startField(ctx, 'firePool', to.x, to.z, 0, shape, { ticks: pool.ticks, power: strength })
  if (count <= 1) return
  Object.assign(field, { x: to.x, z: to.z, to: reachFrom(ctx, to, facing, hop) })
  Object.assign(field, { count: count - 1, left: hopTicks, total: hopTicks })
}

/** 얼음 마당. `count`는 이미 터진 조각의 수다 */
function freeze(ctx: SimContext, field: BranchFieldState): void {
  const { slow, shard } = BRANCH_C.quenchSplash
  const { skill, x, z, radius, facing, heated } = field
  const inside: number[] = []
  ctx.bodies.queryCircle(x, z, radius, inside)
  for (const index of inside) addStatus(ctx.state.enemies.items[index], 'status.slow', 2, slow)
  if (field.due.length === 0) return
  for (const each of field.due) each.left -= 1
  const due = field.due.filter(({ left }) => left <= 0)
  field.due = field.due.filter(({ left }) => left > 0)
  const shape = { kind: 'circle', radius: shard.radius } as const
  for (const at of due) {
    const spot = { x: at.x, z: at.z }
    tellArt(ctx, { skill, step: 1, shape, ...spot, facing, heated })
    sear(ctx, { skill, ...spot, power: shard.power }, shape, 0, () => {})
  }
}

/** 익는 불씨. 두른 것이 끝나면 터진다 */
function ripen(ctx: SimContext, field: BranchFieldState): void {
  const cloak = effectOf(ctx.state.run, 'boon.emberCloak')
  follow(ctx, field)
  field.left = Math.max(cloak?.left ?? 0, 0)
  field.total = Math.max(cloak?.total ?? field.total, 1)
  if (!cloak) burstCloak(ctx, field)
}

/** 센 수만큼 크게 터뜨린다 */
export function burstCloak(ctx: SimContext, field: BranchFieldState): void {
  const { power, each } = BRANCH_C.emberCloak
  const { skill, x, z, facing, heated, count, radius } = field
  if (ctx.state.player.health <= 0) return
  strikeArt(ctx, {
    ...{ skill, step: 1, shape: { kind: 'circle', radius }, x, z, facing, heated, count },
    power: power + each * count,
  })
}

/** 두른 김 */
function steam(ctx: SimContext, field: BranchFieldState, age: number): void {
  const { everyTicks, slow } = BRANCH_C.steamBurst
  follow(ctx, field)
  if (age % everyTicks !== 0) return
  const shape = { kind: 'circle', radius: field.radius } as const
  sear(ctx, field, shape, 0, (enemy) => {
    addStatus(enemy, 'status.slow', slow.ticks, slow.power)
    setAlight(ctx, enemy, field.heated ? 60 : 0)
  })
}

/** 던진 회오리. 날아가며 돌고 닿은 자리에 선다 */
function spin(ctx: SimContext, field: BranchFieldState, age: number): void {
  const { everyTicks, flyTicks } = BRANCH_C.chainWhirl
  const { to, skill, heated, facing, power, radius } = field
  if (to && age <= flyTicks) {
    const share = 1 / (flyTicks - age + 1)
    field.x += (to.x - field.x) * share
    field.z += (to.z - field.z) * share
  }
  if (age % everyTicks !== 0) return
  const shape = { kind: 'circle', radius } as const
  strikeArt(ctx, { skill, step: 1, shape, x: field.x, z: field.z, facing, heated, power })
}

// ── 얽힌 그물 ──

/** 묶인 적이 다쳤다. 이 틱에 가장 크게 다친 하나만 적는다(`damageEnemy`가 부른다) */
export function shareTangle(ctx: SimContext): void {
  const { player, enemies } = ctx.state
  const { tangle } = player
  delete player.tangle
  if (!tangle || branchOf(ctx.state.run, 'skill.ironBind') !== 'c') return
  const { share, most } = BRANCH_C.ironBind
  const amount = Math.min(tangle.amount * share, most * playerPower(player))
  const hub = enemies.items[tangle.target.index]
  const at = { x: hub.x, z: hub.z }
  let count = 0
  enemies.items.forEach((enemy, index) => {
    if (!enemy.isTarget || !enemy.bound || index === tangle.target.index) return
    if (isCovered(ctx, index)) return
    const facing = angleTo(at, enemy)
    const hit = { amount, source: 'field', step: 0, critical: false, facing } as const
    damageEnemy(ctx, index, { ...hit, shared: true })
    count += 1
  })
  if (count === 0) return
  const { target } = tangle
  tellArt(ctx, { skill: 'skill.ironBind', step: 1, ...at, facing: 0, heated: false, count, target })
}

// ── 처치 ──

/** 13단계에서 죽은 적마다 칸을 비우기 직전에 부른다. 처치 수단은 따지지 않는다 */
export function countBranchKill(ctx: SimContext, enemy: EnemyState): void {
  const { player, run, branchFields } = ctx.state
  if (!run || player.health <= 0) return
  flareForge(ctx)
  for (const field of branchFields?.items ?? []) {
    if (!field.alive) continue
    if (field.skill === 'skill.quenchSplash') {
      const { delay, most } = BRANCH_C.quenchSplash.shard
      if (field.count >= most || distance(field, enemy) > field.radius + enemy.radius) continue
      field.count += 1
      field.due.push({ left: delay, x: enemy.x, z: enemy.z })
    } else if (field.skill === 'skill.emberCloak') {
      const { radius, wider, most } = BRANCH_C.emberCloak
      field.count = Math.min(field.count + 1, most)
      field.radius = radius + wider * field.count
    } else if (field.skill === 'skill.chainWhirl' && uniqueWorn(run, 'unique.roamingChain')) {
      const { ticks, most } = UNIQUE.roamingChain
      const more = Math.min(ticks, most - (field.stretched ?? 0))
      if (more <= 0) continue
      field.stretched = (field.stretched ?? 0) + more
      field.left += more
      field.total += more
      tellUnique(ctx, 'unique.roamingChain')
    }
  }
}

/** 타오르는 화덕. 늘어나는 시간은 `stretchForge`(uniqueWork.ts)가 앞치마와 함께 센다 */
function flareForge(ctx: SimContext): void {
  const { player, run } = ctx.state
  const skill = 'skill.fullForge'
  if (!effectOf(run, 'boon.fullForge') || branchOf(run, skill) !== 'c') return
  const { kills, flare } = BRANCH_C.fullForge
  const work = workOf(ctx)
  work.forgeKills = ((work.forgeKills ?? 0) + 1) % kills
  if (work.forgeKills !== 0) return
  const { x, z, facing } = player
  player.pulses.push({
    ...{ skill, left: 1, radius: flare.radius, power: flare.power, x, z, facing },
    ...{ burning: 120, art: { step: 1 }, own: true },
  })
}
