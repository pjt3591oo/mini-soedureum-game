// 날벼림이: 베어 지나기, 끌날 뿌리기, 열두 번 벼림.
import { BRANCH_C } from '../../../data/branches.ts'
import { DASH, FAN, FLURRY, JOB_SKILL_DEFS } from '../../../data/jobSkills.ts'
import { UNIQUE } from '../../../data/uniques.ts'
import { TICKS_PER_SEC } from '../../../shared/constants.ts'
import { angleTo, distance, TAU, toRadians } from '../../../shared/math.ts'
import type { EntityRef, Shape } from '../../../shared/types.ts'
import { wallBetween } from '../../ai/attacks.ts'
import { isCovered } from '../../ai/bellowsYard.ts'
import type { SimContext } from '../../context.ts'
import type { BranchFieldState, ProjectileState } from '../../entities.ts'
import { uniqueWorn } from '../../growth/gear.ts'
import type { Cast, CastWork } from '../../player/playerState.ts'
import { offerAgain } from '../branchCasts.ts'
import { placeBranch, reachFrom, tellArt } from '../branches.ts'
import { branchOf } from '../effects.ts'
import { lightOil } from '../oil.ts'
import { tellUnique } from '../uniqueWork.ts'
import { carryBody, heatedBurn, heatedMul, strikeShape } from './blows.ts'
import { fireOwn, markMet, passed } from './shots.ts'

// ── 베어 지나기 ──

/** 틱마다 부른다. 지나온 띠의 적을 한 번씩 벤다. 지나는 동안에는 무적이다 */
export function dash(ctx: SimContext, cast: Cast): void {
  const { player, enemies, run } = ctx.state
  const skill = 'skill.edgeDash'
  const { windup, strike, shape: lane, power } = JOB_SKILL_DEFS[skill]
  const { facing, heated, hitTick, turn = 1 } = cast
  const { motionTick } = player
  const branch = branchOf(run, skill)
  const share = branch === 'c' ? BRANCH_C.edgeDash.shares[turn - 1] : 1
  if (motionTick === windup) {
    const { x, z } = player
    cast.work = { ticks: strike, radius: lane.length, fromX: x, fromZ: z, met: [] }
    carryBody(ctx, lane.length * Math.cos(facing), lane.length * Math.sin(facing), strike)
    if (branch === 'c') tellArt(ctx, { skill, step: turn, shape: lane, x, z, facing, heated })
    else ctx.emit({ type: 'skillStruck', skill, shape: lane, facing, x, z })
    return
  }
  const { work } = cast
  if (!work || motionTick > hitTick) return
  const met = work.met ?? []
  const from = { x: work.fromX, z: work.fromZ }
  const gone = Math.max(distance(from, player), 0.1)
  const shape: Shape = { kind: 'lane', length: gone, width: lane.width }
  const burning = heatedBurn(heated)
  const { killed, alive } = strikeShape(ctx, {
    ...{ skill, shape, ...from, facing, power: power * heatedMul(heated) * share },
    ...{ burning, quiet: true },
    among: (index) => {
      const { gen } = enemies.items[index]
      if (met.some((each) => each.target.index === index && each.target.gen === gen)) return false
      met.push({ target: { index, gen }, count: 1 })
      return true
    },
  })
  work.met = met
  // 실금 장갑. 벤 뒤에 가므로 이 베기의 치명타로는 터지지 않는다
  if (uniqueWorn(run, 'unique.thinCrack')) {
    for (const index of alive) enemies.items[index].thinCrack = UNIQUE.thinCrack.ticks
  }
  // 되벼림. 한 번 쓴 것은 한 번만 되돌린다
  if (branch === 'a' && killed > 0 && !work.paid) {
    work.paid = true
    const place = player.skills.find(({ id }) => id === skill)
    if (place) place.cooldownLeft = 0
  }
  if (motionTick !== hitTick) return
  if (heated) lightOil(ctx, shape, from.x, from.z, facing)
  if (branch === 'c') offerAgain(ctx, cast, skill)
  if (branch !== 'b') return
  const { delay, power: left } = DASH.edge
  player.pulses.push({
    ...{
      skill,
      left: delay,
      radius: gone,
      shape,
      power: left * heatedMul(heated),
      ...from,
      facing,
    },
    ...(heated ? { burning } : { cold: true as const }),
  })
}

// ── 끌날 뿌리기 ──

const STEP = FAN.speed / TICKS_PER_SEC

export function scatter(ctx: SimContext, { heated, facing }: Cast): void {
  const { player, run } = ctx.state
  const id = 'skill.bladeFan'
  const { shape: plain, power } = JOB_SKILL_DEFS[id]
  const branch = branchOf(run, id)
  if (branch === 'c') {
    const { count, radius, ticks: total, power: each } = BRANCH_C.bladeFan
    const { x, z } = player
    tellArt(ctx, { skill: id, step: 0, x, z, facing, heated, count })
    const mul = each * heatedMul(heated)
    placeBranch(ctx, { skill: id, heated, x, z, facing, radius, total, count, power: mul })
    return
  }
  const { degrees } = FAN.gather
  const isGathered = branch === 'a'
  const shape: Shape = isGathered ? { kind: 'sector', radius: plain.radius, degrees } : plain
  const { x, z } = player
  ctx.emit({ type: 'skillStruck', skill: id, shape, facing, x, z })
  player.bladeMarks = []
  const gap = toRadians(isGathered ? degrees : 360) / FAN.count
  const left = Math.round(plain.radius / STEP)
  for (let i = 0; i < FAN.count; i++) {
    // 둘레로 뿌릴 때도 하나는 겨눈 쪽으로 곧게 간다
    const toward = facing + (isGathered ? i - (FAN.count - 1) / 2 : i) * gap
    const more = { heated, branch, power: power * heatedMul(heated) }
    fireOwn(ctx, { id, radius: FAN.radius, facing: toward, left, ...more })
  }
}

/** 8단계(세계 틱). 꿰뚫고 지나간다. 돌아오는 날은 끝이나 벽에서 왔던 길을 되짚으며 다시 친다 */
export function flyBlade(ctx: SimContext, index: number, blade: ProjectileState): void {
  const { state, world } = ctx
  const { x, z, facing, radius, heated = false, power = 0, back = false } = blade
  const { share, gone } = passed(world, blade, STEP)
  const shape: Shape = { kind: 'lane', length: gone, width: 2 * radius }
  strikeShape(ctx, {
    ...{ skill: 'skill.bladeFan', shape, x, z, facing, power, quiet: true },
    burning: heatedBurn(heated),
    among: (each) => markMet(ctx, blade, each) && countBlade(ctx, each, back, blade.branch === 'a'),
  })
  if (heated) lightOil(ctx, shape, x, z, facing)
  blade.x = x + gone * Math.cos(facing)
  blade.z = z + gone * Math.sin(facing)
  if (world.land) blade.y += world.land.heightAt(blade.x, blade.z) - world.land.heightAt(x, z)
  blade.left -= 1
  if (share === 1 && blade.left > 0) return
  const flown = Math.round(JOB_SKILL_DEFS['skill.bladeFan'].shape.radius / STEP) - blade.left
  const splits = !blade.split && !back && uniqueWorn(state.run, 'unique.splitReturn')
  const again = { ...blade, back }
  if (blade.branch === 'b' && !back) {
    Object.assign(blade, { back: true, met: [], left: flown, facing: facing + Math.PI })
    if (splits) splitBlade(ctx, again, flown)
    return
  }
  const { gen } = blade
  delete blade.split
  state.projectiles.release(index)
  const attack = 'skill.bladeFan'
  ctx.emit({ type: 'projectileEnded', projectile: { index, gen }, attack, x: blade.x, z: blade.z })
  if (splits) splitBlade(ctx, again, flown)
}

type SplitFrom = Pick<
  ProjectileState,
  'x' | 'z' | 'facing' | 'radius' | 'heated' | 'branch' | 'power'
>

/** 되튀는 날집. 끝이나 벽에서 작은 날 둘이 비스듬히 되돌아온다. 다시 갈라지지 않고, 돌아오는 날로 센다 */
function splitBlade(ctx: SimContext, blade: SplitFrom, flown: number): void {
  const { degrees, power: share } = UNIQUE.splitReturn
  const { x, z, facing, radius, heated = false, branch = null, power = 0 } = blade
  tellUnique(ctx, 'unique.splitReturn', { x, z })
  for (const side of [-1, 1]) {
    fireOwn(ctx, {
      ...{ id: 'skill.bladeFan', from: { x, z }, split: true, radius, heated, branch },
      facing: facing + Math.PI + side * toRadians(degrees),
      ...{ left: Math.max(flown, 1), power: power * share },
    })
  }
}

/** 맴도는 날이 다 돌았다. 되튀는 날집을 끼었으면 저마다 둘로 갈라져 한 번 튄다 */
export function splitOrbit(ctx: SimContext, field: BranchFieldState): void {
  const { player, run } = ctx.state
  if (player.health <= 0 || !uniqueWorn(run, 'unique.splitReturn')) return
  const { x, z, facing, radius, count, heated } = field
  const { shape, power } = JOB_SKILL_DEFS['skill.bladeFan']
  player.bladeMarks = []
  for (let i = 0; i < count; i++) {
    const turn = facing + (i * TAU) / count
    const at = reachFrom(ctx, { x, z }, turn, radius)
    const blade = { ...at, facing: turn + Math.PI, radius: FAN.radius, heated, branch: null }
    splitBlade(ctx, { ...blade, power: power * heatedMul(heated) }, Math.round(shape.radius / STEP))
  }
}

/** 한 번 뿌린 날 가운데 이 적에게 아직 들을 것이 있는가. 갈 때와 올 때를 따로 센다 */
function countBlade(ctx: SimContext, index: number, back: boolean, gathered: boolean): boolean {
  const { player, enemies } = ctx.state
  const { gen } = enemies.items[index]
  player.bladeMarks ??= []
  const known = player.bladeMarks.find(
    (each) => each.target.index === index && each.target.gen === gen && each.back === back,
  )
  if (!known) {
    player.bladeMarks.push({ target: { index, gen }, back, count: 1 })
    return true
  }
  if (known.count >= (gathered ? FAN.gather.perTarget : FAN.perTarget)) return false
  known.count += 1
  return true
}

// ── 열두 번 벼림 ──

/** 틱마다 부른다. 덜 맞은 가까운 적의 곁으로 옮겨 가 하나씩 친다. 처음 선 자리에서 7 m를 벗어나지 않는다 */
export function flurry(ctx: SimContext, cast: Cast): void {
  const { player, run } = ctx.state
  const skill = 'skill.edgeFlurry'
  const { windup, strike, shape: range, power } = JOB_SKILL_DEFS[skill]
  const { heated, hitTick } = cast
  const age = player.motionTick - windup
  if (age < 0 || player.motionTick > hitTick) return
  const { x, z } = player
  cast.work ??= { ticks: strike, radius: range.radius, fromX: x, fromZ: z, met: [] }
  const branch = branchOf(run, skill)
  const count = branch === 'a' ? FLURRY.many : FLURRY.count
  const tickOf = (turn: number) => Math.round((turn * strike) / count)
  const turn = Math.round((age * count) / strike)
  if (tickOf(turn) !== age) return
  if (age > 0) {
    const killed = cut(ctx, cast, power * heatedMul(heated))
    coolFlurry(ctx, killed, cast.work)
    if (branch === 'c') danceOn(ctx, cast, killed, (more) => tickOf(count + more) - strike)
  }
  if (player.motionTick < cast.hitTick) {
    approachNext(ctx, cast.work, tickOf(turn + 1) - age)
    return
  }
  if (branch !== 'b') return
  const { radius, power: last } = FLURRY.last
  const shape = { kind: 'circle', radius } as const
  const { facing } = player
  const burning = heatedBurn(heated)
  const { killed } = strikeShape(ctx, {
    ...{ skill, shape, x: player.x, z: player.z, facing, power: last * heatedMul(heated), burning },
  })
  coolFlurry(ctx, killed, cast.work)
  if (heated) lightOil(ctx, shape, player.x, player.z, facing)
}

/** 끝없는 춤. 죽인 수만큼 더 벤다. `ticksOf`는 더한 수가 늘린 틱이다 */
function danceOn(
  ctx: SimContext,
  cast: Cast,
  killed: number,
  ticksOf: (more: number) => number,
): void {
  const { player } = ctx.state
  const { work, heated, facing } = cast
  if (!work || killed === 0) return
  const before = work.extra ?? 0
  const extra = Math.min(before + killed, BRANCH_C.edgeFlurry.most)
  if (extra === before) return
  const more = ticksOf(extra) - ticksOf(before)
  work.extra = extra
  work.ticks += more
  cast.hitTick += more
  player.motionTicks += more
  const { x, z } = player
  tellArt(ctx, { skill: cast.skill, step: 1, x, z, facing, heated, count: extra })
}

/** 마지막 벼림쇠. 이 스킬이 죽인 수만큼 제 재사용이 준다 */
function coolFlurry(ctx: SimContext, killed: number, work: CastWork): void {
  const { player, run } = ctx.state
  if (killed === 0 || !uniqueWorn(run, 'unique.lastForge')) return
  const place = player.skills.find(({ id }) => id === 'skill.edgeFlurry')
  if (!place || place.cooldownLeft === 0) return
  let less = killed * UNIQUE.lastForge.ticks
  // 끝없는 춤은 더 많이 죽이므로 온 재사용의 절반까지만 줄인다
  if (branchOf(run, 'skill.edgeFlurry') === 'c') {
    const most = place.cooldownTicks * BRANCH_C.edgeFlurry.coolMost
    less = Math.min(less, Math.max(Math.round(most) - (work.cooled ?? 0), 0))
    work.cooled = (work.cooled ?? 0) + less
    if (less === 0) return
  }
  place.cooldownLeft = Math.max(place.cooldownLeft - less, 0)
  tellUnique(ctx, 'unique.lastForge')
}

/** 죽인 수를 돌려준다 */
function cut(ctx: SimContext, { work, heated }: Cast, power: number): number {
  const { player, enemies } = ctx.state
  const target = work?.next
  const enemy = target && enemies.get(target)
  if (!work || !target || !enemy?.isTarget) return 0
  // 벽이나 둑에 막혀 닿지 못했다
  if (distance(player, enemy) - enemy.radius > FLURRY.reach) return 0
  const shape = { kind: 'circle', radius: FLURRY.splash } as const
  const { x, z } = enemy
  player.facing = angleTo(player, enemy)
  const burning = heatedBurn(heated)
  const { facing } = player
  const skill = 'skill.edgeFlurry'
  const { killed } = strikeShape(ctx, { skill, shape, x, z, facing, power, burning })
  if (heated) lightOil(ctx, shape, x, z, facing)
  return killed
}

function approachNext(ctx: SimContext, work: CastWork, ticks: number): void {
  const { player, enemies } = ctx.state
  delete work.next
  const found: number[] = []
  ctx.bodies.queryCircle(work.fromX, work.fromZ, work.radius, found)
  work.met ??= []
  const seen = (target: EntityRef) =>
    work.met?.find((each) => each.target.index === target.index && each.target.gen === target.gen)
  let best: { target: EntityRef; count: number; away: number } | null = null
  for (const index of found) {
    const enemy = enemies.items[index]
    if (isCovered(ctx, index) || wallBetween(ctx.world, player, enemy)) continue
    const target = { index, gen: enemy.gen }
    const count = seen(target)?.count ?? 0
    const away = distance(player, enemy)
    if (best && (count > best.count || (count === best.count && away >= best.away))) continue
    best = { target, count, away }
  }
  if (!best) return
  const { target } = best
  work.next = target
  const known = seen(target)
  if (known) known.count += 1
  else work.met.push({ target, count: 1 })
  const enemy = enemies.items[target.index]
  const toward = angleTo(player, enemy)
  const gap = Math.max(best.away - enemy.radius - FLURRY.standOff, 0)
  player.facing = toward
  carryBody(ctx, gap * Math.cos(toward), gap * Math.sin(toward), ticks)
}
