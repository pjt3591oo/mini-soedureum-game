// 싸움을 바꾸는 이름쇠(02의 12.5절)가 함께 쓰는 것: 뒤따르는 타격의 줄, 셈, 도형으로 치기, 처치의 훅.
// 여기서 주는 피해는 치명타도 열기도 유예도 없고 다른 이름쇠의 훅을 부르지 않는다. 그래서 효과가 효과를 부르지 않는다.
// 스킬을 바꾸는 것(구덩이 메, 갈라지는 숯주머니, 되튀는 날집)만 그 스킬의 규칙을 따른다.
import { BRANCH_C } from '../../data/branches.ts'
import { isElite } from '../../data/enemies.ts'
import { UNIQUE } from '../../data/uniques.ts'
import type { UniqueId } from '../../shared/growthIds.ts'
import type { SkillId } from '../../shared/ids.ts'
import { angleTo, distance } from '../../shared/math.ts'
import type { EntityRef, HitSource, Shape, Vec2 } from '../../shared/types.ts'
import { isCovered } from '../ai/bellowsYard.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { strikeMoths } from '../ai/moths.ts'
import type { SimContext } from '../context.ts'
import { uniqueWorn } from '../growth/gear.ts'
import type { UniqueWork } from '../player/playerState.ts'
import { canQuench } from './boil.ts'
import { damageEnemy, playerPower, takenFactor } from './damage.ts'
import { branchOf, effectOf, endEffect, setEffect } from './effects.ts'
import { countSetKill, tickSets } from './setWork.ts'

/** 이름쇠가 처음 셀 것이 생길 때 만든다. 쓰러지거나 되살아나면 없어진다 */
export const workOf = ({ state: { player } }: SimContext): UniqueWork => {
  player.uniqueWork ??= { follow: [], links: [] }
  return player.uniqueWork
}

/** 플레이어 자리의 표시 */
export function tellUnique(ctx: SimContext, unique: UniqueId, at?: Readonly<Vec2>): void {
  const { x, z } = at ?? ctx.state.player
  ctx.emit({ type: 'uniqueFired', unique, x, z })
}

interface Follow {
  unique: UniqueId
  shape: Readonly<Shape>
  x: number
  z: number
  facing: number
  /** W의 배수 */
  power: number
  source?: Extract<HitSource, 'skill' | 'field' | 'quench'>
  from?: Vec2
  target?: EntityRef
  /** 이 적만 친다 */
  among?: (enemy: EnemyState) => boolean
}

/** 도형에 든 적과 나방을 한 번 친다. 하나라도 죽였으면 true다 */
export function strikeFollow(ctx: SimContext, follow: Follow): boolean {
  const { unique, shape, x, z, facing, from, target } = follow
  ctx.emit({
    ...{ type: 'uniqueFired', unique, x, z, shape, facing },
    ...(from && { from }),
    ...(target && { target }),
  })
  return hitShape(ctx, follow)
}

/** 알리지 않고 치기만 한다. 벌의 효과도 이것으로 친다 */
export function hitShape(ctx: SimContext, follow: Omit<Follow, 'unique' | 'from' | 'target'>) {
  const { player, enemies } = ctx.state
  const { shape, x, z, facing, source = 'skill', among } = follow
  strikeMoths(ctx, shape, x, z, facing, source)
  const found: number[] = []
  ctx.bodies.queryShape(shape, x, z, facing, found)
  const power = follow.power * playerPower(player)
  let killed = false
  for (const index of found) {
    const enemy = enemies.items[index]
    if (isCovered(ctx, index) || (among && !among(enemy))) continue
    // 담금의 폭발은 외피판을 무시한다
    const taken =
      source === 'quench' ? takenFactor(player, enemy, true) : takenFactor(player, enemy)
    const amount = power * taken
    const away = shape.kind === 'circle' ? angleTo({ x, z }, enemy) : facing
    const hit = { amount, source, step: 0, critical: false, facing: away } as const
    if (damageEnemy(ctx, index, hit)) killed = true
  }
  return killed
}

// ── 틱마다 ──

/** 8단계(플레이어 틱). 뒤따르는 것을 터뜨리고 몰아치기의 단을 본다 */
export function tickUniques(ctx: SimContext): void {
  const { player, run } = ctx.state
  if (!run) return
  tickSets(ctx)
  ringSpree(ctx)
  if (effectOf(run, 'boon.fourthRing') && !uniqueWorn(run, 'unique.fourthRing')) {
    endEffect(ctx, run, 'boon.fourthRing', 'spent')
  }
  const work = player.uniqueWork
  if (!work) return
  if (work.follow.length > 0) tickFollow(ctx, work)
  if (work.links.length > 0) tickLinks(ctx, work)
}

function tickFollow(ctx: SimContext, work: UniqueWork): void {
  for (const each of work.follow) each.left -= 1
  const due = work.follow.filter(({ left }) => left <= 0)
  work.follow = work.follow.filter(({ left }) => left > 0)
  const { player, enemies } = ctx.state
  for (const { target, x, z, facing, power } of due) {
    // 실금은 처음 간 자리에서 터진다. 그 적이 이미 죽었어도 터진다
    if (!target) {
      const shape = { kind: 'circle', radius: UNIQUE.thinCrack.radius } as const
      strikeFollow(ctx, { unique: 'unique.thinCrack', shape, x, z, facing, power })
      continue
    }
    const enemy = enemies.get(target)
    if (!enemy?.isTarget || isCovered(ctx, target.index)) continue
    const at = { x: enemy.x, z: enemy.z }
    ctx.emit({ type: 'uniqueFired', unique: 'unique.mirrorEdge', ...at, facing, target })
    const amount = power * playerPower(player) * takenFactor(player, enemy)
    const hit = { amount, source: 'light', step: 0, critical: false, facing } as const
    damageEnemy(ctx, target.index, hit)
  }
}

/** 이어 담그는 장갑. 담금이 죽였으면 다음 폭발을 예약한다. `power`는 담금 폭발의 W다 */
export function linkQuench(ctx: SimContext, at: Vec2, radius: number, power: number): void {
  if (!uniqueWorn(ctx.state.run, 'unique.chainQuench')) return
  const { power: share, most, delayTicks } = UNIQUE.chainQuench
  const { x, z } = at
  workOf(ctx).links.push({ left: delayTicks, more: most, x, z, radius, power: power * share })
}

/** 이어진 폭발이 또 죽였을 때만 다음으로 간다. 뜨임, 열기, 끓음, 장판은 처음 담금의 것뿐이다 */
function tickLinks(ctx: SimContext, work: UniqueWork): void {
  const { enemies } = ctx.state
  const { reach, delayTicks } = UNIQUE.chainQuench
  const near: number[] = []
  for (const link of work.links) {
    link.left -= 1
    if (link.left > 0) continue
    const from = { x: link.x, z: link.z }
    ctx.bodies.queryCircle(from.x, from.z, reach, near)
    let next = -1
    for (const index of near) {
      const enemy = enemies.items[index]
      if (!canQuench(enemy) || isCovered(ctx, index)) continue
      if (next < 0 || distance(from, enemy) < distance(from, enemies.items[next])) next = index
    }
    link.more = next < 0 ? 0 : link.more - 1
    if (next < 0) continue
    const { x, z, gen } = enemies.items[next]
    const killed = strikeFollow(ctx, {
      ...{ unique: 'unique.chainQuench', source: 'quench', x, z, power: link.power },
      ...{ shape: { kind: 'circle', radius: link.radius }, facing: angleTo(from, { x, z }) },
      ...{ from, target: { index: next, gen } },
    })
    if (!killed) link.more = 0
    Object.assign(link, { x, z, left: delayTicks })
  }
  work.links = work.links.filter(({ more }) => more > 0)
}

/** 종을 인 두건. 단은 13단계에 오르므로 다음 틱에 안다. 끼기 전에 오른 단에는 울지 않는다 */
function ringSpree(ctx: SimContext): void {
  const { player, run } = ctx.state
  if (!run) return
  if (!uniqueWorn(run, 'unique.bellHood')) {
    if (player.uniqueWork?.step !== undefined) delete player.uniqueWork.step
    return
  }
  const work = workOf(ctx)
  const { step } = run.spree
  const before = work.step ?? step
  work.step = step
  if (step <= before || player.health <= 0) return
  const { radius, power } = UNIQUE.bellHood
  const { x, z, facing } = player
  const shape = { kind: 'circle', radius } as const
  strikeFollow(ctx, { unique: 'unique.bellHood', shape, x, z, facing, power })
}

// ── 치명타와 처치 ──

/** 치명타가 맞은 뒤에 부른다. 거울 끌날의 그림자를 예약한다. `power`는 치명타를 뺀 W의 배수다 */
export function castShadow(ctx: SimContext, index: number, power: number, facing: number): void {
  if (!uniqueWorn(ctx.state.run, 'unique.mirrorEdge')) return
  const { delayTicks: left, power: share, most } = UNIQUE.mirrorEdge
  const work = workOf(ctx)
  if (work.follow.length >= most) return
  const { gen, x, z } = ctx.state.enemies.items[index]
  work.follow.push({ left, x, z, facing, power: power * share, target: { index, gen } })
}

/** 실금 간 적이 치명타를 맞았다. 치는 도중에 터지면 셈이 섞이므로 다음 틱에 터진다 */
export function shatter(ctx: SimContext, enemy: EnemyState, facing: number): void {
  if (!enemy.thinCrack) return
  delete enemy.thinCrack
  const { x, z } = enemy
  workOf(ctx).follow.push({ left: 1, x, z, facing, power: UNIQUE.thinCrack.power })
}

/** 13단계에서 죽은 적마다 칸을 비우기 직전에 부른다. 처치 수단은 따지지 않는다 */
export function countUniqueKill(ctx: SimContext, enemy: EnemyState): void {
  const { player, run } = ctx.state
  if (!run || player.health <= 0) return
  countSetKill(ctx, enemy)
  stretchForge(ctx)
  stretchWhirl(ctx)
  if (uniqueWorn(run, 'unique.scrapEater')) {
    const { kills, heal } = UNIQUE.scrapEater
    const work = workOf(ctx)
    work.kills = ((work.kills ?? 0) + 1) % kills
    if (work.kills === 0) {
      player.health = Math.min(player.health + heal * player.healthMax, player.healthMax)
      tellUnique(ctx, 'unique.scrapEater')
    }
  }
  if (isElite(enemy) && uniqueWorn(run, 'unique.oldName')) {
    const { ticks, power } = UNIQUE.oldName
    setEffect(ctx, run, 'boon.oldName', ticks)
    player.bold = power
    tellUnique(ctx, 'unique.oldName', enemy)
  }
}

/** 꺼지지 않는 앞치마와 타오르는 화덕(갈래 c) */
function stretchForge(ctx: SimContext): void {
  const { run } = ctx.state
  const forge = effectOf(run, 'boon.fullForge')
  if (!forge || forge.left === null) return
  const isWorn = uniqueWorn(run, 'unique.endlessForge')
  const burns = branchOf(run, 'skill.fullForge') === 'c'
  if (!isWorn && !burns) return
  const work = workOf(ctx)
  const own = UNIQUE.endlessForge
  const branch = BRANCH_C.fullForge
  // 앞치마와 타오르는 화덕은 몫을 더하되 상한은 큰 것 하나다
  const ticks = (isWorn ? own.ticks : 0) + (burns ? branch.ticks : 0)
  const most = burns ? branch.most : own.most
  const more = Math.min(ticks, most - (work.forgeMore ?? 0))
  if (more <= 0) return
  work.forgeMore = (work.forgeMore ?? 0) + more
  forge.left += more
  forge.total = Math.max(forge.total, forge.left)
  if (isWorn) tellUnique(ctx, 'unique.endlessForge')
}

/** 맴도는 사슬띠. 다 돈 뒤의 회수에서는 늘지 않는다 */
function stretchWhirl(ctx: SimContext): void {
  const { player, run } = ctx.state
  const { cast } = player
  if (!cast?.work || !player.isWhirling || player.motionTick >= cast.hitTick) return
  if (!uniqueWorn(run, 'unique.roamingChain')) return
  const { ticks, most } = UNIQUE.roamingChain
  const more = Math.min(ticks, most - (cast.stretched ?? 0))
  if (more <= 0) return
  cast.stretched = (cast.stretched ?? 0) + more
  cast.hitTick += more
  cast.work.ticks += more
  player.motionTicks += more
  tellUnique(ctx, 'unique.roamingChain')
}

/** 이름쇠가 걸음에 더하는 비율 */
export function uniqueStride({ state: { run, player } }: SimContext): number {
  const whirls = player.isWhirling && uniqueWorn(run, 'unique.roamingChain')
  const bold = effectOf(run, 'boon.oldName') ? UNIQUE.oldName.move : 0
  return bold + (whirls ? UNIQUE.roamingChain.move : 0)
}

// ── 스킬을 쓸 때 ──

/** 넷째 울림. 쓴 스킬을 세고, 이것이 넷째라 재사용이 돌지 않으면 true다 */
export function countCast(ctx: SimContext): boolean {
  const { run } = ctx.state
  if (!run || !uniqueWorn(run, 'unique.fourthRing')) return false
  const now = effectOf(run, 'boon.fourthRing')
  if (!now) {
    setEffect(ctx, run, 'boon.fourthRing', null)
    return false
  }
  if (now.stacks < UNIQUE.fourthRing.casts - 1) {
    now.stacks += 1
    return false
  }
  endEffect(ctx, run, 'boon.fourthRing', 'spent')
  tellUnique(ctx, 'unique.fourthRing')
  return true
}

/**
 * 깊은 허파. 스킬의 첫 틱에, 달군 형의 값을 내기 전에 부른다. 더 낼 열기를 돌려준다. 그 스킬이 남긴 장판과 뒤따르는
 * 것까지 세지고, 같은 스킬을 다시 쓸 때 새로 정한다(`skillShare`가 읽는다). 끓음 중에는 열기가 닳지 않아 공짜다
 */
export function breatheDeep(ctx: SimContext, skill: SkillId, power: number): number {
  const { player, run } = ctx.state
  const { heatFrom, heatCost } = UNIQUE.deepLung
  const deep = power > 0 && player.heat >= heatFrom && uniqueWorn(run, 'unique.deepLung')
  const known = player.uniqueWork?.deep ?? []
  if (known.includes(skill)) workOf(ctx).deep = known.filter((each) => each !== skill)
  if (!deep) return 0
  const work = workOf(ctx)
  work.deep = [...(work.deep ?? []), skill]
  tellUnique(ctx, 'unique.deepLung')
  return heatCost
}

/** 무쇠 걸음. 구르기가 닿은 틱에 부른다 */
export function stampRoll(ctx: SimContext): void {
  const { run, player } = ctx.state
  if (!run || !uniqueWorn(run, 'unique.ironStep') || run.growth.timers['unique.ironStep']) return
  const { radius, power, everyTicks } = UNIQUE.ironStep
  run.growth.timers['unique.ironStep'] = everyTicks
  const { x, z, facing } = player
  const shape = { kind: 'circle', radius } as const
  strikeFollow(ctx, { unique: 'unique.ironStep', shape, x, z, facing, power })
}

// ── 강공격 ──

/** 모루 인장. 강공격이 맞은 틱에 부른다 */
export function ringAnvil(ctx: SimContext, facing: number): void {
  const { run, player } = ctx.state
  if (!run || !uniqueWorn(run, 'unique.anvilSeal') || run.growth.timers['unique.anvilSeal']) return
  const { length, width, power, everyTicks } = UNIQUE.anvilSeal
  run.growth.timers['unique.anvilSeal'] = everyTicks
  const { x, z } = player
  const shape = { kind: 'lane', length, width } as const
  strikeFollow(ctx, { unique: 'unique.anvilSeal', shape, x, z, facing, power })
}

/** 모아 치는 장갑. 끌려온 적의 수만큼 겹이 쌓인다 */
export function gatherForce(ctx: SimContext, pulled: number): void {
  const { run } = ctx.state
  if (!run || pulled === 0 || !uniqueWorn(run, 'unique.gatheredForce')) return
  const { stacks, ticks } = UNIQUE.gatheredForce
  setEffect(ctx, run, 'boon.gatheredForce', ticks, Math.min(pulled, stacks))
}
export const gatheredPower = ({ state: { run } }: SimContext): number =>
  1 + UNIQUE.gatheredForce.each * (effectOf(run, 'boon.gatheredForce')?.stacks ?? 0)
/** 강공격이 맞았다. 빗나가면 남는다 */
export function spendForce(ctx: SimContext): void {
  const { run } = ctx.state
  if (!run || !endEffect(ctx, run, 'boon.gatheredForce', 'spent')) return
  tellUnique(ctx, 'unique.gatheredForce')
}
