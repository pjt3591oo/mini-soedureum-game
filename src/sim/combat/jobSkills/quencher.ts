// 담금장이: 뛰어 내리치기, 김 터뜨리기, 온 불 벼림.
import { BRANCH_C } from '../../../data/branches.ts'
import { FORGE, JOB_SKILL_DEFS, LEAP, STEAM } from '../../../data/jobSkills.ts'
import { WET } from '../../../data/mediums.ts'
import { UNIQUE } from '../../../data/uniques.ts'
import { distance, TAU } from '../../../shared/math.ts'
import type { EnemyState } from '../../ai/enemyState.ts'
import type { SimContext } from '../../context.ts'
import type { JobFieldState } from '../../entities.ts'
import { uniqueWorn } from '../../growth/gear.ts'
import { atMotionTick } from '../../player/motion.ts'
import type { Cast } from '../../player/playerState.ts'
import { offerAgain } from '../branchCasts.ts'
import { placeBranch, strikeArt } from '../branches.ts'
import { branchOf, effectOf, setEffect } from '../effects.ts'
import { crackEnemy } from '../marks.ts'
import { lightOil } from '../oil.ts'
import { skillShare } from '../skillShare.ts'
import { addStatus } from '../status.ts'
import { strikeFollow } from '../uniqueWork.ts'
import { carryBody, heatedBurn, heatedMul, setAlight, strikeShape } from './blows.ts'
import { placeJobField } from './jobFields.ts'

/** 뛰는 동안에는 무적이다(`PlayerState.invulnerable`). 몸은 벽에서 멈춘다 */
export function leapSlam(ctx: SimContext, cast: Cast): void {
  const { heated, facing, hitTick, turn = 1 } = cast
  const { player, run } = ctx.state
  const skill = 'skill.leapSlam'
  const { windup, strike, shape: plain, power, knockback } = JOB_SKILL_DEFS[skill]
  if (atMotionTick(player, 'skill', windup)) {
    const away = player.aim ? Math.min(distance(player, player.aim), LEAP.reach) : LEAP.reach
    carryBody(ctx, away * Math.cos(facing), away * Math.sin(facing), strike)
    return
  }
  if (!atMotionTick(player, 'skill', hitTick)) return
  const branch = branchOf(run, skill)
  const { x, z } = player
  const shape = { kind: 'circle', radius: branch === 'a' ? LEAP.wide : plain.radius } as const
  const isThrice = branch === 'c'
  const share = isThrice ? BRANCH_C.leapSlam.shares[turn - 1] : 1
  const strength = power * heatedMul(heated) * share
  const burning = heatedBurn(heated)
  // 앞의 두 번은 밀지 않는다. 밀면 다음 뛰기가 빈자리를 친다
  const push = isThrice && turn < 3 ? 0 : knockback
  const blow = { skill, shape, x, z, facing, power: strength, burning, knockback: push } as const
  if (isThrice) strikeArt(ctx, { ...blow, step: turn, heated })
  else strikeShape(ctx, blow)
  if (isThrice) offerAgain(ctx, cast, skill)
  if (heated) lightOil(ctx, shape, x, z, facing)
  // 세 번 뛰어도 구덩이는 마지막에만 패인다
  if (!isThrice || turn === 3) dropCraters(ctx, { heated, facing }, strength)
  if (branch !== 'b') return
  player.pulses.push({
    ...{ skill, left: LEAP.again.delay, radius: shape.radius, power: LEAP.again.share * strength },
    ...{ x, z, facing, ...(heated ? { burning } : { cold: true as const }) },
  })
}

/** 구덩이 메. 떨어진 자리의 둘레 세 곳을 차례로 내리친다. 처치 열기의 상한은 이 스킬의 것을 나눠 쓴다 */
function dropCraters(ctx: SimContext, cast: Pick<Cast, 'heated' | 'facing'>, strength: number) {
  const { player, run } = ctx.state
  const unique = 'unique.craterHead'
  if (!uniqueWorn(run, unique)) return
  const { heated, facing } = cast
  const { count, power, radius, away, firstTicks, everyTicks } = UNIQUE.craterHead
  for (let i = 0; i < count; i++) {
    const toward = facing + (i * TAU) / count
    player.pulses.push({
      ...{ skill: 'skill.leapSlam', unique, left: firstTicks + i * everyTicks, radius, facing },
      ...{ x: player.x + away * Math.cos(toward), z: player.z + away * Math.sin(toward) },
      power: power * strength,
      ...(heated ? { burning: heatedBurn(heated) } : { cold: true as const }),
    })
  }
}

export function steamBurst(ctx: SimContext, { heated, facing }: Cast): void {
  const { player, enemies, run } = ctx.state
  const skill = 'skill.steamBurst'
  const { shape, power } = JOB_SKILL_DEFS[skill]
  const branch = branchOf(run, skill)
  const { x, z } = player
  const { landed, alive } = strikeShape(ctx, {
    ...{ skill, shape, x, z, facing, power: power * heatedMul(heated) },
    burning: heatedBurn(heated),
  })
  for (const index of alive) {
    const enemy = enemies.items[index]
    addStatus(enemy, 'status.slow', STEAM.slow.ticks, STEAM.slow.power)
    if (branch !== 'b') continue
    addStatus(enemy, 'status.wet', STEAM.wet.ticks, WET)
    crackEnemy(ctx, index, STEAM.wet.cracks)
  }
  if (heated) lightOil(ctx, shape, x, z, facing)
  if (uniqueWorn(run, 'unique.lingeringSteam')) {
    placeJobField(ctx, {
      ...{ skill, heated, branch, x, z, facing, radius: shape.radius },
      ...{ total: UNIQUE.lingeringSteam.ticks, power: UNIQUE.lingeringSteam.power },
      unique: 'unique.lingeringSteam',
    })
  }
  if (branch === 'c') {
    const { ticks: total, radius, power: each } = BRANCH_C.steamBurst
    placeBranch(ctx, { skill, heated, x, z, facing, radius, total, power: each })
  }
  const warm = branch === 'a' ? STEAM.warm : 1
  const share = Math.min(landed * STEAM.heal.each, STEAM.heal.most) * warm
  player.health = Math.min(player.health + share * player.healthMax, player.healthMax)
}

/** 모든 피해가 세지고 열기가 시간으로 식지 않는다. 찬바람과 둑의 식힘은 그대로 듣는다 */
export function fullForge(ctx: SimContext, { heated, facing }: Cast): void {
  const { player, run } = ctx.state
  if (!run) return
  const skill = 'skill.fullForge'
  const { shape } = JOB_SKILL_DEFS[skill]
  const { x, z } = player
  const more = heated ? FORGE.heatedMore : FORGE.more
  const ticks = branchOf(run, skill) === 'a' ? FORGE.long : FORGE.ticks
  setEffect(ctx, run, 'boon.fullForge', ticks, 1, more)
  player.forged = more
  // 꺼지지 않는 앞치마가 늘릴 몫을 새로 센다
  if (player.uniqueWork) {
    delete player.uniqueWork.forgeMore
    delete player.uniqueWork.forgeKills
  }
  ctx.emit({ type: 'skillStruck', skill, shape, facing, x, z })
  if (!heated) return
  const found: number[] = []
  ctx.bodies.queryShape(shape, x, z, facing, found)
  for (const index of found) setAlight(ctx, ctx.state.enemies.items[index], heatedBurn(heated))
  lightOil(ctx, shape, x, z, facing)
}

/** 가시지 않는 김과 못 박은 그물옷. 장판이라 열기도 유예도 치명타도 없다. 그물은 묶인 적만 다친다 */
export function scaldField(
  ctx: SimContext,
  field: JobFieldState,
  unique: 'unique.lingeringSteam' | 'unique.nailedNet',
): void {
  const { power, everyTicks } =
    UNIQUE[unique === 'unique.nailedNet' ? 'nailedNet' : 'lingeringSteam']
  if ((field.total - field.left) % everyTicks !== 0) return
  const { skill, x, z, facing, radius } = field
  strikeFollow(ctx, {
    ...{ unique, source: 'field', shape: { kind: 'circle', radius }, x, z, facing },
    power: power * skillShare(ctx.state, skill),
    ...(unique === 'unique.nailedNet' && { among: (enemy: EnemyState) => !!enemy.bound }),
  })
}

/** 울리는 메. 온 불 벼림 동안 약공격의 판정 틱마다 앞으로 충격이 뻗는다. 빗나가도 뻗는다 */
export function ringForge(ctx: SimContext, facing: number): void {
  const { player, run } = ctx.state
  const skill = 'skill.fullForge'
  if (!effectOf(run, 'boon.fullForge') || branchOf(run, skill) !== 'b') return
  const { length, width, power } = FORGE.ring
  const shape = { kind: 'lane', length, width } as const
  strikeShape(ctx, { skill, shape, x: player.x, z: player.z, facing, power })
}
