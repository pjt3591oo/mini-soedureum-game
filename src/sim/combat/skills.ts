// 스킬(02의 11절)과 달군 형(01의 10절). 자리와 재사용은 `player.skills`에 있다.

import { BRANCH_C } from '../../data/branches.ts'
import { WHIRL } from '../../data/jobSkills.ts'
import { OLD_BRANCH, skillDefOf } from '../../data/learnedSkills.ts'
import { BURNING, PUSH_TICKS } from '../../data/mediums.ts'
import { KILL_HEAT, ROLL } from '../../data/player.ts'
import { type ReadySkillId, SKILLS } from '../../data/skills.ts'
import { UNIQUE } from '../../data/uniques.ts'
import type { SkillSlotIndex } from '../../shared/growth.ts'
import type { SkillBranch, UniqueId } from '../../shared/growthIds.ts'
import type { SkillId } from '../../shared/ids.ts'
import { isJobSkill } from '../../shared/jobs.ts'
import { angleTo } from '../../shared/math.ts'
import type { Shape } from '../../shared/types.ts'
import { strikeMoths } from '../ai/moths.ts'
import type { SimContext } from '../context.ts'
import { uniqueWorn } from '../growth/gear.ts'
import { atMotionTick, startMotion } from '../player/motion.ts'
import type { Pulse } from '../player/playerState.ts'
import { breatheIn, ringSparks, sendWave, standAndCall, startAgain } from './branchCasts.ts'
import { tellArt } from './branches.ts'
import { playerPower } from './damage.ts'
import { branchOf } from './effects.ts'
import { gainStruckHeat, loseHeat } from './heat.ts'
import { resolveJobSkill } from './jobSkills/resolve.ts'
import { resolveLearned, startRushBack, tickCloak } from './learnedSkills.ts'
import { lightOil } from './oil.ts'
import { cooldownOf, skillShare } from './skillShare.ts'
import { castSparks } from './sparks.ts'
import { addStatus, shove } from './status.ts'
import { strikeEnemy } from './strike.ts'
import { tickEchoes } from './uniques.ts'
import { breatheDeep, countCast, stampRoll, tickUniques } from './uniqueWork.ts'

/** 질의 결과. 틱마다 다시 쓴다 */
const hits: number[] = []

/** 표의 형 그대로 터지는 옛 넷 */
const isReady = (id: string): id is ReadySkillId => Object.hasOwn(SKILLS, id)

/** 갈래가 바꾼 타격 구간. 바꾸지 않았으면 null이다. 던진 회오리는 던지기만 해서 짧다 */
function heldFor(id: SkillId, branch: SkillBranch | null): number | null {
  if (id === 'skill.anvilStance') {
    if (branch === 'a') return OLD_BRANCH.anvilStance.a.strike
    return branch === 'c' ? BRANCH_C.anvilStance.strike : null
  }
  if (id !== 'skill.chainWhirl') return null
  return branch === 'a' ? WHIRL.long : branch === 'c' ? BRANCH_C.chainWhirl.strike : null
}

/** 6단계에서 스킬을 시작한다. 시작했으면 true다. 재사용은 쓴 틱부터 세고 2단계가 줄인다 */
export function startSkill(ctx: SimContext, slot: SkillSlotIndex): boolean {
  const { player } = ctx.state
  const place = player.skills[slot]
  if (!place?.id) return false
  const { id } = place
  if (id === 'skill.hammerRush' && startRushBack(ctx, slot)) return true
  if (startAgain(ctx, slot, id, skillDefOf(id))) return true
  if (place.cooldownLeft > 0) {
    ctx.emit({ type: 'useDenied', intent: 'skill', reason: 'cooldown', blocker: null })
    return false
  }
  const { windup, strike, recover, cooldownTicks } = skillDefOf(id)
  const held = heldFor(id, branchOf(ctx.state.run, id)) ?? strike
  const ticks = cooldownOf(ctx.state, id, cooldownTicks)
  const { aim, x, z } = player
  const facing = aim && (aim.x !== x || aim.z !== z) ? angleTo(player, aim) : player.facing
  const heated = player.heatedReady
  startMotion(player, 'skill', windup + held + recover)
  player.facing = facing
  player.cast = { skill: id, slot, heated, facing, hitTick: windup + held }
  player.killsLeft = KILL_HEAT.most.skill
  place.cooldownLeft = countCast(ctx) ? 0 : ticks
  place.cooldownTicks = ticks
  ctx.emit({ type: 'skillUsed', skill: id, heated, slot, facing, x, z })
  return true
}

/** 8단계. 뒤따르는 고리, 달군 비용, 판정의 순서다. 비용은 스킬이 주는 열기보다 먼저 뺀다 */
export function resolveSkill(ctx: SimContext): void {
  const { player } = ctx.state
  if (player.pulses.length > 0) tickPulses(ctx)
  tickCloak(ctx)
  tickEchoes(ctx)
  tickUniques(ctx)
  if (atMotionTick(player, 'roll', ROLL.moveTicks)) stampRoll(ctx)
  const { cast } = player
  if (!cast) return
  const { run } = ctx.state
  const { skill, heated, facing, hitTick } = cast
  const deep =
    !cast.back && !cast.turn && atMotionTick(player, 'skill', 1)
      ? breatheDeep(ctx, skill, skillDefOf(skill).power)
      : 0
  // 끓음 중에는 공짜다
  const isFree = cast.back || cast.turn || player.boil.state !== 'none'
  if (heated && !isFree && atMotionTick(player, 'skill', 1)) {
    const less = uniqueWorn(run, 'unique.brokenSeal') ? UNIQUE.brokenSeal.heatLess : 0
    loseHeat(ctx, Math.max(player.rules.heatedCost - less, 0))
  }
  if (deep > 0) loseHeat(ctx, deep)
  if (isJobSkill(skill)) {
    resolveJobSkill(ctx, cast)
    return
  }
  if (!isReady(skill)) {
    resolveLearned(ctx, cast)
    return
  }
  const branch = branchOf(run, skill)
  if (branch === 'c' && skill === 'skill.anvilStance') {
    standAndCall(ctx, cast)
    return
  }
  // 모루 서기는 맞는 쪽(player/hurt.ts)이 판정한다
  if (!atMotionTick(player, 'skill', hitTick) || skill === 'skill.anvilStance') return
  if (branch === 'c') {
    if (skill === 'skill.ringIron') sendWave(ctx, cast)
    else if (skill === 'skill.bellowsBreath') breatheIn(ctx, cast)
    else ringSparks(ctx, cast)
    return
  }
  if (skill === 'skill.sparkCast') {
    castSparks(ctx, facing, heated)
    return
  }

  const { shape, power, heatGain, knockback, more, wider } = shapeOf(skill, branch)
  if (!shape) return
  const { x, z } = player
  const burning = heated ? more.burningTicks : 0
  burst(ctx, { skill, shape, power, x, z, facing }, knockback, burning)
  if (heated) lightOil(ctx, shape, x, z, facing)
  if (heated) {
    for (const { delay, radius, power: share } of more.rings) {
      player.pulses.push({ skill, left: delay, radius: radius + wider, power: share, x, z, facing })
    }
  } else if (skill === 'skill.ringIron' && branch === 'b') {
    const { delay, radius, power: share } = OLD_BRANCH.ringIron.again
    player.pulses.push({ skill, left: delay, radius, power: share, x, z, facing, cold: true })
  }
  if (heatGain > 0) gainStruckHeat(ctx, heatGain)
}

/** 갈래가 바꾼 형. `wider`는 뒤따르는 고리에 더하는 반경이다 */
function shapeOf(skill: ReadySkillId, branch: SkillBranch | null) {
  const { shape, power, heatGain, knockback, heated: more } = skillDefOf(skill)
  const plain = { shape, power, heatGain, knockback, more, wider: 0 }
  if (skill === 'skill.ringIron' && branch === 'a' && shape?.kind === 'circle') {
    const wider = OLD_BRANCH.ringIron.radius
    return { ...plain, wider, shape: { ...shape, radius: shape.radius + wider } }
  }
  if (skill !== 'skill.bellowsBreath' || !branch || branch === 'c' || shape?.kind !== 'sector')
    return plain
  const { a, b } = OLD_BRANCH.bellowsBreath
  if (branch === 'b') return { ...plain, heatGain: heatGain + b.heat, knockback: b.knockback }
  return { ...plain, knockback: a.knockback, shape: { ...shape, degrees: a.degrees } }
}

/** 고리는 처음 터진 자리에서 번진다. 히트스톱으로도 멈추지 않는다 */
function tickPulses(ctx: SimContext): void {
  const { player } = ctx.state
  for (const pulse of player.pulses) {
    pulse.left -= 1
    if (pulse.left > 0) continue
    const { skill, radius, power, facing, burning = 0, stun = 0 } = pulse
    const { x, z } = pulse.own ? player : pulse
    const shape: Shape = pulse.shape ?? { kind: 'circle', radius }
    burst(ctx, { skill, shape, power, x, z, facing }, 0, burning, pulse.unique, {
      ...{ art: pulse.art, heated: !pulse.cold, stun },
    })
    // 겹울림의 고리는 달구지 않은 것이다
    if (!pulse.cold) lightOil(ctx, shape, x, z, facing)
  }
  player.pulses = player.pulses.filter(({ left }) => left > 0)
}

interface Burst {
  skill: SkillId
  shape: Shape
  power: number
  x: number
  z: number
  facing: number
}

/** `unique`가 있으면 이름쇠가 낸 것이라 스킬이 아니라 그것으로 알린다 */
export function burst(
  ctx: SimContext,
  each: Burst,
  knockback: number,
  burningTicks: number,
  unique?: UniqueId,
  { art, heated = false, stun = 0 }: { art?: Pulse['art']; heated?: boolean; stun?: number } = {},
): void {
  const { state } = ctx
  const { player } = state
  const { skill, shape, x, z, facing } = each
  const power = each.power * skillShare(state, skill)
  if (unique) ctx.emit({ type: 'uniqueFired', unique, shape, facing, x, z })
  else if (art) tellArt(ctx, { skill, ...art, shape, facing, x, z, heated })
  else ctx.emit({ type: 'skillStruck', skill, shape, facing, x, z })
  let landed = strikeMoths(ctx, shape, x, z, facing, 'skill') > 0
  ctx.bodies.queryShape(shape, x, z, facing, hits)
  for (const index of hits) {
    const enemy = state.enemies.items[index]
    const result = strikeEnemy(ctx, index, { power, source: 'skill', step: 0 })
    if (result === 'blocked') continue
    landed = true
    if (result === 'kill') continue
    if (knockback > 0) {
      const away = angleTo({ x, z }, enemy)
      shove(enemy, away, knockback, PUSH_TICKS)
    }
    if (stun > 0) addStatus(enemy, 'status.stagger', stun)
    if (burningTicks > 0) {
      addStatus(enemy, 'status.burning', burningTicks, BURNING.power * playerPower(player))
    }
  }
  // 처치 열기는 `strikeEnemy`가 준다. 여기서는 감쇠 유예만 새로 센다
  if (landed) player.hitAt = state.tick
}
