// 갈래 c의 스킬을 쓰는 틱의 일. 남아 도는 것은 branches.ts에 있고, 고유 스킬의 것은 jobSkills에 있다.
import { BRANCH_C } from '../../data/branches.ts'
import { LEARNED } from '../../data/learnedSkills.ts'
import { skillOf } from '../../data/skills.ts'
import type { SkillSlotIndex } from '../../shared/growth.ts'
import type { SkillId } from '../../shared/ids.ts'
import { angleTo, distance } from '../../shared/math.ts'
import type { Shape } from '../../shared/types.ts'
import { wallBetween } from '../ai/attacks.ts'
import type { SimContext } from '../context.ts'
import { atMotionTick, startMotion } from '../player/motion.ts'
import type { Cast } from '../player/playerState.ts'
import { branchField, burstCloak, placeBranch, reachFrom, strikeArt, tellArt } from './branches.ts'
import { gainStruckHeat } from './heat.ts'
import { heatedMul, spotAt } from './jobSkills/blows.ts'
import { nearestIn, strikeAlong } from './laneHits.ts'
import { addStatus, displace } from './status.ts'

type Casting = Pick<Cast, 'facing' | 'heated'>

// ── 잇따라 누르기 ──

export type AgainSkill = 'skill.leapSlam' | 'skill.edgeDash'

/** 판정한 틱에 부른다. 셋째까지 다시 누를 수 있다 */
export function offerAgain({ state: { player } }: SimContext, cast: Cast, skill: AgainSkill): void {
  const turn = cast.turn ?? 1
  if (turn === 3) return
  const left =
    player.motionTicks -
    player.motionTick +
    BRANCH_C[skill === 'skill.leapSlam' ? 'leapSlam' : 'edgeDash'].ticks
  const next = turn === 1 ? 2 : 3
  player.again = { skill, left, total: left, turn: next, heated: cast.heated }
}

/** 잇따라 누를 수 있으면 시작한다. 재사용도 열기도 들지 않는다 */
export function startAgain(
  { state: { player }, emit }: SimContext,
  slot: SkillSlotIndex,
  skill: SkillId,
  { windup, strike, recover }: { windup: number; strike: number; recover: number },
): boolean {
  const { again, aim, x, z } = player
  if (again?.skill !== skill) return false
  const { heated, turn } = again
  const facing = aim && (aim.x !== x || aim.z !== z) ? angleTo(player, aim) : player.facing
  delete player.again
  startMotion(player, 'skill', windup + strike + recover)
  player.facing = facing
  player.cast = { skill, slot, heated, facing, hitTick: windup + strike, turn }
  emit({ type: 'skillUsed', skill, heated, slot, facing, x, z })
  return true
}

// ── 옛 넷 ──

export function sendWave(ctx: SimContext, { facing, heated }: Casting): void {
  const { x, z } = ctx.state.player
  const { length, width: plain, power: base, ticks: total, heated: hot } = BRANCH_C.ringIron
  const skill = 'skill.ringIron'
  const width = heated ? hot.width : plain
  const power = heated ? hot.power : base
  tellArt(ctx, { skill, step: 0, shape: { kind: 'lane', length, width }, x, z, facing, heated })
  placeBranch(ctx, { skill, heated, x, z, facing, radius: width / 2, total, power }, false)
}

/** 들숨. 끌려오는 동안과 잠시 뒤까지 공격하지 못한다 */
export function breatheIn(ctx: SimContext, { facing, heated }: Casting): void {
  const { player, enemies } = ctx.state
  const { radius, degrees, stop, pullTicks, holdTicks } = BRANCH_C.bellowsBreath
  const skill = 'skill.bellowsBreath'
  const { power, heatGain, heated: more } = skillOf(skill)
  const { x, z } = player
  const shape = { kind: 'sector', radius, degrees } as const
  const burning = heated ? more.burningTicks : 0
  const { alive } = strikeArt(ctx, { skill, step: 0, shape, x, z, facing, heated, power, burning })
  for (const index of alive) {
    const enemy = enemies.items[index]
    if (wallBetween(ctx.world, player, enemy)) continue
    drawTo(ctx, index, stop, pullTicks)
    enemy.restLeft = Math.max(enemy.restLeft, holdTicks)
  }
  gainStruckHeat(ctx, heatGain)
}

/** 플레이어에게서 `stop`의 자리까지 끈다. 이미 안이면 두고, 끌리지 않는 몸이면 false다 */
function drawTo(ctx: SimContext, index: number, stop: number, ticks: number): boolean {
  const { player, enemies } = ctx.state
  const enemy = enemies.items[index]
  const away = distance(player, enemy)
  const share = (away - stop - enemy.radius) / Math.max(away, 0.1)
  if (share <= 0) return false
  return displace(enemy, (player.x - enemy.x) * share, (player.z - enemy.z) * share, ticks)
}

export function ringSparks(ctx: SimContext, { facing, heated }: Casting): void {
  const { x, z } = ctx.state.player
  const { count, radius, ticks: total, power } = BRANCH_C.sparkCast
  const skill = 'skill.sparkCast'
  tellArt(ctx, { skill, step: 0, x, z, facing, heated, count })
  placeBranch(ctx, { skill, heated, x, z, facing, radius, total, count, power })
}

/** 버티고 부르기. 자세가 서면 부르고, 버틴 끝에 터뜨린다 */
export function standAndCall(ctx: SimContext, cast: Cast): void {
  const { player, enemies } = ctx.state
  const def = BRANCH_C.anvilStance
  const skill = 'skill.anvilStance'
  const { heated, facing, hitTick } = cast
  const { x, z } = player
  if (atMotionTick(player, 'skill', skillOf(skill).windup)) {
    const shape = { kind: 'circle', radius: def.call } as const
    tellArt(ctx, { skill, step: 0, shape, x, z, facing, heated })
    for (const index of nearestIn(ctx, shape, x, z, facing)) {
      const enemy = enemies.items[index]
      if (wallBetween(ctx.world, player, enemy)) continue
      enemy.aware = true
      // 부름을 들은 적은 곧바로 친다. 이미 치고 있는 적은 끊지 않는다
      enemy.restLeft = 0
      if (!enemy.attack) drawTo(ctx, index, def.stop, def.pullTicks)
    }
    placeBranch(ctx, { skill, heated, x, z, facing, radius: def.radius, total: def.strike })
    return
  }
  if (!atMotionTick(player, 'skill', hitTick)) return
  const count = Math.min(cast.held ?? 0, def.most)
  const radius = heated ? def.heatedRadius : def.radius
  strikeArt(ctx, {
    ...{ skill, step: 1, shape: { kind: 'circle', radius }, x, z, facing, heated, count },
    ...{ power: def.power + def.each * count, knockback: 2 },
  })
}

// ── 제단과 배움의 여덟 ──

/** 끌려가기. 띠의 첫 적 앞까지 날아간다. 나는 동안 무적이다 */
export function flyToFoe(ctx: SimContext, cast: Cast): void {
  const { player, enemies } = ctx.state
  const def = BRANCH_C.runnerHook
  const skill = 'skill.runnerHook'
  const { facing, heated } = cast
  const { x, z } = player
  const shape = LEARNED[skill].shape
  const [found] = nearestIn(ctx, shape, x, z, facing).filter(
    (index) => !wallBetween(ctx.world, player, enemies.items[index]),
  )
  const enemy = found === undefined ? null : enemies.items[found]
  const toward = enemy ? angleTo(player, enemy) : facing
  const away = enemy ? Math.max(distance(player, enemy) - enemy.radius - def.stop, 0) : def.empty
  const target = enemy ? { index: found, gen: enemy.gen } : undefined
  tellArt(ctx, { skill, step: 0, shape, x, z, facing, heated, target })
  player.facing = toward
  cast.facing = toward
  cast.flyTo = cast.hitTick + def.flyTicks
  const step = away / def.flyTicks
  player.glide = { x: step * Math.cos(toward), z: step * Math.sin(toward), left: def.flyTicks }
}

export function landOnFoe(ctx: SimContext, { heated, facing }: Casting): void {
  const { x, z } = ctx.state.player
  const { radius, power } = heated ? BRANCH_C.runnerHook.heated : BRANCH_C.runnerHook
  const shape = { kind: 'circle', radius } as const
  const skill = 'skill.runnerHook'
  strikeArt(ctx, { skill, step: 1, shape, x, z, facing, heated, power, knockback: 1.5 })
}

/** 맺은 말뚝. 새로 박기 전에 부른다. `player.stake`가 앞의 것이다 */
export function linkStakes(
  ctx: SimContext,
  to: { x: number; z: number },
  heated: boolean,
  total: number,
) {
  const { stake: old } = ctx.state.player
  const { most, power, width } = BRANCH_C.echoStake
  const skill = 'skill.echoStake'
  if (!old || distance(old, to) > most || distance(old, to) < 0.5) {
    const link = branchField(ctx, skill)
    if (link) link.left = 1
    if (link) delete link.to
    return
  }
  const { x, z } = old
  const facing = angleTo(old, to)
  const shape = { kind: 'lane', length: distance(old, to), width } as const
  const both = heated || old.heated
  tellArt(ctx, { skill, step: 0, shape, x, z, facing, heated: both, from: { x, z } })
  placeBranch(ctx, {
    skill,
    heated: both,
    x,
    z,
    facing,
    radius: width / 2,
    total,
    power,
    to: { ...to },
  })
}

/** 밀어붙이기. 달리는 동안 틱마다 부른다. 끌리지 않는 몸은 맞기만 한다 */
export function shoveAlong(ctx: SimContext, cast: Cast): void {
  const { player, enemies } = ctx.state
  const def = BRANCH_C.hammerRush
  const skill = 'skill.hammerRush'
  const { windup, strike } = LEARNED[skill]
  const { facing, heated, hitTick } = cast
  const { motionTick, x, z } = player
  const dirX = Math.cos(facing)
  const dirZ = Math.sin(facing)
  const step = def.length / strike
  if (motionTick === windup) {
    cast.rush = { fromX: x, fromZ: z, met: [] }
    player.glide = { x: step * dirX, z: step * dirZ, left: strike }
    const shape = { kind: 'lane', length: def.length, width: def.width } as const
    tellArt(ctx, { skill, step: 0, shape, x, z, facing, heated })
    return
  }
  const { rush } = cast
  if (!rush || motionTick > hitTick) return
  const from = { x: rush.fromX, z: rush.fromZ }
  const gone = distance(from, player)
  const front = Math.max(gone + def.ahead, 0.1)
  const shape: Shape = { kind: 'lane', length: front, width: def.width }
  strikeArtQuiet(ctx, cast, shape, from)
  let count = 0
  for (const target of rush.met) {
    const enemy = enemies.get(target)
    if (!enemy?.isTarget) continue
    const along = (enemy.x - from.x) * dirX + (enemy.z - from.z) * dirZ
    // 다음 틱에 내가 설 자리의 앞까지 민다. 앞서 있으면 그대로 두고 센다
    const less = front + (motionTick < hitTick ? step : 0) - along
    if (less <= 0 || displace(enemy, less * dirX, less * dirZ, 1)) count += 1
  }
  if (motionTick !== hitTick) return
  const at = reachFrom(ctx, player, facing, def.ahead)
  const most = Math.min(count, def.most)
  const { alive } = strikeArt(ctx, {
    ...{ skill, step: 1, shape: { kind: 'circle', radius: def.radius }, ...at, facing, heated },
    ...{ count: most, power: (def.crash + def.each * most) * heatedMul(heated) },
  })
  for (const index of alive) addStatus(enemies.items[index], 'status.stagger', def.staggerTicks)
}

/** 새로 만난 적만 한 번 친다 */
function strikeArtQuiet(ctx: SimContext, cast: Cast, shape: Shape, from: { x: number; z: number }) {
  const { enemies } = ctx.state
  const met = cast.rush?.met ?? []
  const fresh = nearestIn(ctx, shape, from.x, from.z, cast.facing).filter((index) => {
    const { gen } = enemies.items[index]
    return !met.some((each) => each.index === index && each.gen === gen)
  })
  const { power } = BRANCH_C.hammerRush
  const share = power * heatedMul(cast.heated)
  for (const index of fresh) {
    met.push({ index, gen: enemies.items[index].gen })
  }
  strikeAlong(ctx, 'skill.hammerRush', fresh, share)
}

/** 튀는 쇳물의 첫 던짐 */
export function skipSlag(ctx: SimContext, { facing, heated }: Casting): void {
  const { x, z } = ctx.state.player
  const { first, hopTicks: total, count, power: base, radius } = BRANCH_C.slagThrow
  const skill = 'skill.slagThrow'
  const power = base * heatedMul(heated)
  const to = spotAt(ctx, first, facing)
  tellArt(ctx, { skill, step: 0, x, z, facing, heated, count })
  placeBranch(ctx, { skill, heated, x, z, facing, radius, total, count, power, to }, false)
}

/** 터지는 못. 박힌 적에게 못을 남긴다 */
export function leaveNail(ctx: SimContext, index: number, { facing, heated }: Casting): void {
  const { x, z, gen } = ctx.state.enemies.items[index]
  const { firstTicks: total, radius, most, heatedMost } = BRANCH_C.pinNail
  const target = { index, gen }
  const count = heated ? heatedMost : most
  const start = {
    skill: 'skill.pinNail',
    heated,
    x,
    z,
    facing,
    radius,
    total,
    count,
    target,
  } as const
  placeBranch(ctx, start, false)
  const nail = ctx.state.branchFields?.items.findLast(
    (each) => each.alive && each.target?.index === index && each.target.gen === gen,
  )
  nail?.met.push({ ...target, at: 0 })
}

export function iceOver(ctx: SimContext, { facing, heated }: Casting): void {
  const { x, z } = ctx.state.player
  const { radius, ticks, heatedTicks } = BRANCH_C.quenchSplash
  const total = heated ? heatedTicks : ticks
  placeBranch(ctx, { skill: 'skill.quenchSplash', heated, x, z, facing, radius, total })
}

/** 익는 불씨. 아직 두르고 있으면 익은 것을 먼저 터뜨린다 */
export function kindleCloak(ctx: SimContext, { facing, heated }: Casting, total: number): void {
  const { x, z } = ctx.state.player
  const skill = 'skill.emberCloak'
  const before = branchField(ctx, skill)
  if (before) burstCloak(ctx, before)
  const { radius } = BRANCH_C.emberCloak
  placeBranch(ctx, { skill, heated, x, z, facing, radius, total })
}

/** 털어 내기. 걸린 뜨임이 차례로 터진다 */
export function shakeTempers(ctx: SimContext, { facing, heated }: Casting): void {
  const { player } = ctx.state
  const { firstTicks, everyTicks, radius, power, each } = BRANCH_C.addedTemper
  const { x, z } = player
  player.tempers.forEach(({ kind, stage }, i) => {
    player.pulses.push({
      ...{ skill: 'skill.addedTemper', left: firstTicks + i * everyTicks, radius, x, z, facing },
      ...{ power: (power + each * stage) * heatedMul(heated), own: true },
      art: { step: i + 1, count: stage },
      ...(heated ? { burning: 180 } : { cold: true as const }),
    })
    ctx.emit({ type: 'temperEnded', kind })
  })
  player.tempers = []
}
