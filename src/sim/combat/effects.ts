// 플레이어에게 걸린 것(spec/growth.md의 4절). 걸기, 흐르기, 지우기를 모두 여기서 한다. 회차에만 있고 시간은 플레이어 틱이다.
import {
  AILMENT,
  AILMENT_FROM_LEVEL,
  AILMENT_IDS,
  AILMENT_OF,
  AILMENT_OF_ELITE,
  AILMENTS,
  BARRIER_CAP,
  BARRIER_TICKS,
  TAKEN_CUT_CAP,
} from '../../data/effects.ts'
import { GOOD_EFFECTS } from '../../data/goods.ts'
import { JOBS } from '../../data/jobs.ts'
import { CLOAK } from '../../data/learnedSkills.ts'
import { PASSIVES } from '../../data/passives.ts'
import { UNIQUE } from '../../data/uniques.ts'
import type { AilmentId, SkillBranch } from '../../shared/growthIds.ts'
import { BRANCH_RANK } from '../../shared/growthLimits.ts'
import type { EliteId, HazardId } from '../../shared/ids.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { uniqueWorn } from '../growth/gear.ts'
import { type EffectState, passiveRank, rankOf } from '../growth/state.ts'
import type { RunState } from '../pond/run.ts'

type EffectKind = EffectState['id']
type EndReason = 'time' | 'spent' | 'cleansed' | 'death'

export const effectOf = (
  run: RunState | null | undefined,
  id: EffectKind,
): EffectState | undefined => run?.growth.effects.find((each) => each.id === id)

export const stacksOf = (run: RunState | null | undefined, id: EffectKind): number =>
  effectOf(run, id)?.stacks ?? 0

/** 새로 걸거나, 이미 걸린 것의 시간과 겹과 양을 바꾼다. `ticks`가 null이면 끝이 없다 */
export function setEffect(
  ctx: SimContext,
  run: RunState,
  id: EffectKind,
  ticks: number | null,
  stacks = 1,
  amount = 0,
): void {
  const found = effectOf(run, id)
  const next = { left: ticks, total: ticks ?? 0, stacks, amount }
  if (found) Object.assign(found, next)
  else run.growth.effects.push({ id, ...next })
  const { x, z } = ctx.state.player
  ctx.emit({ type: 'effectStarted', id, stacks, ticks: ticks ?? 0, x, z })
}

export function endEffect(
  ctx: SimContext,
  run: RunState,
  id: EffectKind,
  reason: EndReason,
): boolean {
  const { growth } = run
  if (!effectOf(run, id)) return false
  growth.effects = growth.effects.filter((each) => each.id !== id)
  const { player } = ctx.state
  if (id === 'boon.lampOil') delete player.lampMore
  if (id === 'boon.fullForge') delete player.forged
  if (id === 'boon.oldName') delete player.bold
  ctx.emit({ type: 'effectEnded', id, reason, x: player.x, z: player.z })
  return true
}

/** 모두 지운다. 쓰러지거나 되살아날 때 부른다 */
export function clearEffects(ctx: SimContext, run: RunState, reason: EndReason): void {
  for (const { id } of [...run.growth.effects]) endEffect(ctx, run, id, reason)
}

/** 해로운 것만 지운다. 하나라도 지웠으면 true다 */
export function cleanse(
  ctx: SimContext,
  run: RunState,
  ids: readonly AilmentId[] = AILMENT_IDS,
): boolean {
  let any = false
  for (const id of ids) any = endEffect(ctx, run, id, 'cleansed') || any
  return any
}

// ── 해로운 것 ──

/** 걸리는 시간. 접사와 젖은 헝겊이 줄인다 */
function lasting(ctx: SimContext, run: RunState, id: AilmentId): number {
  const cloth = !!effectOf(run, 'boon.coldCloth')
  const halved = cloth && (id === 'ailment.chill' || id === 'ailment.slow')
  const share = 1 - (ctx.state.player.gear?.ailResist ?? 0)
  return Math.round(AILMENTS[id].ticks * share * (halved ? GOOD_EFFECTS.coldCloth.timeMul : 1))
}

/** 하나를 건다. 시간을 새로 하고 겹을 더한다. 막혔거나 쓰러졌으면 아무 일도 없다 */
export function addAilment(ctx: SimContext, id: AilmentId, stacks: number): void {
  const { run, player } = ctx.state
  if (!run || player.health <= 0) return
  let more = stacks
  if (id === 'ailment.burn') {
    if (effectOf(run, 'boon.coldCloth') || uniqueWorn(run, 'unique.motherVeil')) return
    // 묻은 기름이 함께 탄다
    if (endEffect(ctx, run, 'ailment.soaked', 'spent')) more = AILMENT.soaked.burnStacks * stacks
  }
  const sum = Math.min(stacksOf(run, id) + more, AILMENTS[id].stacks)
  setEffect(ctx, run, id, lasting(ctx, run, id), sum)
}

/** 실제로 다친 공격이 거는 것. 레벨 4보다 낮은 적은 걸지 않는다 */
export function afflict(
  ctx: SimContext,
  level: number,
  attack: HazardId | undefined,
  elite: EliteId | null,
): void {
  if (!ctx.state.run || level < AILMENT_FROM_LEVEL) return
  const own = attack && AILMENT_OF[attack]
  if (own) addAilment(ctx, own.id, own.stacks)
  const more = elite && AILMENT_OF_ELITE[elite]
  if (more) addAilment(ctx, more, 1)
}

/** 구르면 화상이 한 겹 꺼진다 */
export function rollOutBurn(ctx: SimContext): void {
  const { run } = ctx.state
  const burn = effectOf(run, 'ailment.burn')
  if (!run || !burn) return
  burn.stacks -= 1
  if (burn.stacks === 0) endEffect(ctx, run, 'ailment.burn', 'cleansed')
}

// ── 이로운 것 ──

/** 방벽을 두른다. 더하지 않고 큰 쪽을 남긴다 */
export function raiseBarrier(ctx: SimContext, run: RunState, share: number): void {
  const { player } = ctx.state
  const amount = Math.min(share, BARRIER_CAP) * player.healthMax
  if ((effectOf(run, 'boon.barrier')?.amount ?? 0) > amount) return
  setEffect(ctx, run, 'boon.barrier', BARRIER_TICKS, 1, amount)
}

/** 방벽이 먼저 닳는다. 생명이 받을 나머지를 돌려준다 */
export function absorb(ctx: SimContext, damage: number): number {
  const { run } = ctx.state
  const barrier = effectOf(run, 'boon.barrier')
  if (!run || !barrier) return damage
  const held = Math.min(barrier.amount, damage)
  barrier.amount -= held
  if (barrier.amount <= 0) endEffect(ctx, run, 'boon.barrier', 'spent')
  return damage - held
}

/** 받는 피해가 줄어드는 몫. `hard`는 굳셈의 것이다. 모두 더하고 절반을 넘지 않는다 */
export function takenCut(run: RunState | null | undefined, hard: number): number {
  if (!run) return hard
  const cloak = effectOf(run, 'boon.emberCloak')
  const thick = cloak && branchOf(run, 'skill.emberCloak') === 'a' ? CLOAK.thick : 0
  const sum =
    hard +
    (effectOf(run, 'boon.scaleOil') ? GOOD_EFFECTS.scaleOil.taken : 0) +
    (effectOf(run, 'boon.steadyHands') ? UNIQUE.steadyHands.taken : 0) +
    PASSIVES.callus[passiveRank(run, 'passive.callus')] +
    JOBS[run.job].trait.hurtLess +
    thick
  return Math.min(sum, TAKEN_CUT_CAP)
}

/** 식힘이 줄이고 남은, 얻는 열기의 배수. 장비와 불씨의 몫도 더한다 */
export function heatShare({ state: { run, player } }: SimContext): number {
  if (!run) return 1
  const chill = AILMENT.chill.heatLess * stacksOf(run, 'ailment.chill')
  return 1 + (player.gear?.heatGain ?? 0) - chill
}

/** 해로운 것이 느리게 하는 걸음. 겹치면 큰 것 하나다 */
export const slowedBy = (run: RunState | null | undefined): number =>
  effectOf(run, 'ailment.slow')
    ? AILMENT.slow.move
    : effectOf(run, 'ailment.soaked')
      ? AILMENT.soaked.move
      : 0

/** 금 감이 깎고 남은 방어의 배수 */
export const armorShare = (run: RunState | null | undefined): number =>
  1 - AILMENT.cracked.armorLess * stacksOf(run, 'ailment.cracked')

/** 고른 갈래. 갈래를 고를 단계가 되기 전에는 없다 */
export const branchOf = (
  run: DeepReadonly<Pick<RunState, 'growth'>> | null | undefined,
  skill: Parameters<typeof rankOf>[1],
): SkillBranch | null =>
  run && rankOf(run, skill) >= BRANCH_RANK ? (run.growth.branches[skill] ?? null) : null

// ── 틱마다 ──

/** 2단계의 뒤(플레이어 틱). 남은 시간을 줄이고 화상과 고약을 흘린다. 슬로모와 히트스톱에도 흐른다 */
export function tickEffects(ctx: SimContext): void {
  const { run, player, tick } = ctx.state
  if (player.rushBack && --player.rushBack.left <= 0) delete player.rushBack
  if (player.again && --player.again.left <= 0) delete player.again
  if (!run || player.health <= 0) return
  holdSteady(ctx, run)
  tickTimers(ctx, run)
  if (
    player.drain === 'coldBlast' &&
    tick % AILMENT.chill.blastEvery === 0 &&
    (ctx.state.boss?.level ?? 0) >= AILMENT_FROM_LEVEL
  ) {
    addAilment(ctx, 'ailment.chill', 1)
  }
  for (const effect of [...run.growth.effects]) {
    if (effect.id === 'ailment.burn' && tick % AILMENT.burn.everyTicks === 0) {
      const { share, least } = AILMENT.burn
      const hurt = absorb(ctx, share * effect.stacks * player.healthMax)
      // 이것으로 쓰러지지는 않는다
      player.health = Math.max(player.health - hurt, Math.min(player.health, least))
    }
    if (effect.id === 'boon.salve') {
      const { heal, ticks } = GOOD_EFFECTS.salve
      player.health = Math.min(player.health + (heal * player.healthMax) / ticks, player.healthMax)
    }
    if (effect.left === null || --effect.left > 0) continue
    // 화상이 방벽을 다 깎았으면 이미 끝났다
    endEffect(ctx, run, effect.id, 'time')
  }
}

/** 이름쇠의 재사용과 셈이 준다. 아홉째의 셈은 다 줄면 잊는다 */
function tickTimers(ctx: SimContext, run: RunState): void {
  const { timers } = run.growth
  for (const id of Object.keys(timers) as (keyof typeof timers)[]) {
    const left = (timers[id] ?? 0) - 1
    if (left > 0) {
      timers[id] = left
      continue
    }
    delete timers[id]
    if (id === 'unique.ninthStroke') endEffect(ctx, run, 'boon.ninthStroke', 'time')
  }
}

/** 떨지 않는 손. 다 모으고 놓을 때까지 걸려 있다 */
function holdSteady(ctx: SimContext, run: RunState): void {
  const { player } = ctx.state
  const held =
    player.motion === 'charge' && player.charge01 >= 1 && uniqueWorn(run, 'unique.steadyHands')
  if (held === !!effectOf(run, 'boon.steadyHands')) return
  if (held) setEffect(ctx, run, 'boon.steadyHands', null)
  else endEffect(ctx, run, 'boon.steadyHands', 'spent')
}
