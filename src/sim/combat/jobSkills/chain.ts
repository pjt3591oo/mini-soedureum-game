// 사슬꾼: 사슬 돌리기, 추 끌기, 쇠그물.
import { BRANCH_C } from '../../../data/branches.ts'
import { BIND, JOB_SKILL_DEFS, PULL, WHIRL } from '../../../data/jobSkills.ts'
import { distance } from '../../../shared/math.ts'
import type { Shape } from '../../../shared/types.ts'
import { wallBetween } from '../../ai/attacks.ts'
import { isCovered } from '../../ai/bellowsYard.ts'
import type { SimContext } from '../../context.ts'
import type { JobFieldState } from '../../entities.ts'
import { uniqueWorn } from '../../growth/gear.ts'
import type { Cast } from '../../player/playerState.ts'
import { placeBranch, reachFrom, tellArt } from '../branches.ts'
import { branchOf } from '../effects.ts'
import { lightOil } from '../oil.ts'
import { displace } from '../status.ts'
import { gatherForce } from '../uniqueWork.ts'
import { heatedBurn, heatedMul, holdEnemy, spotAt, strikeShape } from './blows.ts'
import { placeJobField } from './jobFields.ts'

// ── 사슬 돌리기 ──

/** 틱마다 부른다. 걸으며 돌고, 구르면 끊긴다(`canStart`) */
export function whirl(ctx: SimContext, cast: Cast): void {
  const { player, enemies, run } = ctx.state
  const skill = 'skill.chainWhirl'
  const { windup, shape, power } = JOB_SKILL_DEFS[skill]
  const { heated, hitTick } = cast
  if (branchOf(run, skill) === 'c') {
    if (player.motionTick === hitTick) castWhirl(ctx, cast)
    return
  }
  const turned = player.motionTick - windup
  if (turned < 0 || player.motionTick > hitTick) return
  cast.work ??= { ticks: hitTick - windup, radius: shape.radius, fromX: player.x, fromZ: player.z }
  if (turned === 0 || turned % WHIRL.everyTicks !== 0) return
  const { x, z, facing } = player
  const { alive } = strikeShape(ctx, {
    ...{ skill, shape, x, z, facing, power: power * heatedMul(heated) },
    burning: heatedBurn(heated),
  })
  if (heated) lightOil(ctx, shape, x, z, facing)
  if (branchOf(run, skill) !== 'b') return
  for (const index of alive) {
    const enemy = enemies.items[index]
    const away = distance(player, enemy)
    const drag = Math.min(WHIRL.pull, away - enemy.radius - 1)
    if (drag <= 0) continue
    const share = drag / away
    displace(enemy, (x - enemy.x) * share, (z - enemy.z) * share, WHIRL.everyTicks / 2)
  }
}

/** 던진 회오리. 커서로 날아가 거기서 돈다 */
function castWhirl(ctx: SimContext, { heated, facing }: Cast): void {
  const { x, z } = ctx.state.player
  const skill = 'skill.chainWhirl'
  const { reach, ticks: total, radius } = BRANCH_C.chainWhirl
  const power = JOB_SKILL_DEFS[skill].power * heatedMul(heated)
  const to = spotAt(ctx, reach, facing)
  tellArt(ctx, { skill, step: 0, ...to, facing, heated, from: { x, z } })
  placeBranch(ctx, { skill, heated, x, z, facing, radius, total, power, to })
}

// ── 추 끌기 ──

export function pullWeight(ctx: SimContext, { heated, facing }: Cast): void {
  const { player, enemies, run } = ctx.state
  const skill = 'skill.weightPull'
  const { shape: plain, power } = JOB_SKILL_DEFS[skill]
  const branch = branchOf(run, skill)
  const shape: Shape = branch === 'a' ? { kind: 'circle', radius: PULL.round } : plain
  const { x, z } = player
  const burning = heatedBurn(heated)
  const { alive } = strikeShape(ctx, {
    ...{ skill, shape, x, z, facing, power: power * heatedMul(heated), burning },
    // 사슬은 벽을 넘지 못한다
    among: (index) => !wallBetween(ctx.world, player, enemies.items[index]),
  })
  if (heated) lightOil(ctx, shape, x, z, facing)
  gatherForce(ctx, alive.length)
  if (branch === 'c') {
    throwOver(ctx, alive, { heated, facing })
    return
  }
  for (const index of alive) {
    const enemy = enemies.items[index]
    const away = distance(player, enemy)
    const drag = (away - PULL.stop) / Math.max(away, PULL.stop)
    if (drag > 0) displace(enemy, (x - enemy.x) * drag, (z - enemy.z) * drag, PULL.pullTicks)
    holdEnemy(enemy, PULL.holdTicks)
  }
  if (branch !== 'b') return
  const { radius, power: crash } = PULL.crash
  player.pulses.push({
    ...{ skill, left: PULL.pullTicks, radius, power: crash * heatedMul(heated), facing },
    ...{ x: x + PULL.stop * Math.cos(facing), z: z + PULL.stop * Math.sin(facing) },
    ...(heated ? { burning } : { cold: true as const }),
  })
}

/** 메어치기. 끌려오던 적이 머리 위를 넘어 뒤에 떨어진다 */
function throwOver(
  ctx: SimContext,
  alive: number[],
  { heated, facing }: Pick<Cast, 'heated' | 'facing'>,
): void {
  const { player, enemies } = ctx.state
  const { away, throwTicks, radius, power, staggerTicks } = BRANCH_C.weightPull
  const to = reachFrom(ctx, player, facing + Math.PI, away)
  let count = 0
  for (const index of alive) {
    const enemy = enemies.items[index]
    if (displace(enemy, to.x - enemy.x, to.z - enemy.z, throwTicks)) count += 1
  }
  if (count === 0) return
  player.pulses.push({
    ...{ skill: 'skill.weightPull', left: throwTicks, radius, ...to, facing: facing + Math.PI },
    ...{ power: power * heatedMul(heated), stun: staggerTicks, art: { step: 1, count } },
    ...(heated ? { burning: heatedBurn(heated) } : { cold: true as const }),
  })
}

// ── 쇠그물 ──

export function throwNet(ctx: SimContext, { heated, facing }: Cast): void {
  const { enemies, run } = ctx.state
  const skill = 'skill.ironBind'
  const { shape, power } = JOB_SKILL_DEFS[skill]
  const branch = branchOf(run, skill)
  const { x, z } = spotAt(ctx, BIND.reach, facing)
  const total = branch === 'a' ? BIND.tough : BIND.ticks
  strikeShape(ctx, {
    ...{ skill, shape, x, z, facing, power: power * heatedMul(heated) },
    burning: heatedBurn(heated),
  })
  if (heated) lightOil(ctx, shape, x, z, facing)
  // 방패로 막은 적도 그물에는 걸린다
  const found: number[] = []
  ctx.bodies.queryShape(shape, x, z, facing, found)
  for (const index of found) {
    if (isCovered(ctx, index)) continue
    const enemy = enemies.items[index]
    enemy.bound = Math.max(enemy.bound ?? 0, holdEnemy(enemy, total))
  }
  placeJobField(ctx, {
    ...{ skill, heated, branch, x, z, facing, radius: shape.radius, total },
    power: BIND.burst.power * heatedMul(heated),
    ...(uniqueWorn(run, 'unique.nailedNet') && { unique: 'unique.nailedNet' }),
  })
}

/** 그물이 풀리는 틱. 터지는 그물만 터진다 */
export function endNet(ctx: SimContext, field: JobFieldState): void {
  if (field.branch !== 'b') return
  const { heated, x, z, facing, radius, power } = field
  const shape = { kind: 'circle', radius } as const
  const burning = heatedBurn(heated)
  strikeShape(ctx, { skill: 'skill.ironBind', shape, x, z, facing, power, burning })
  if (heated) lightOil(ctx, shape, x, z, facing)
}
