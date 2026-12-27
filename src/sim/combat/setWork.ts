// 벌의 효과(02의 12.7절). 이름쇠처럼 여기서 주는 피해는 치명타도 열기도 유예도 없고 이름쇠와 벌의 훅을 부르지 않는다.
// 처치와 담금과 다친 틱에는 적어 두기만 하고, 모두 다음 플레이어 틱의 `tickSets`에서 터뜨린다. 틱마다 터지는 수에 상한이 있다.

import { BURNING, PUSH_TICKS } from '../../data/mediums.ts'
import { SET } from '../../data/sets.ts'
import type { SetStoreData } from '../../shared/growth.ts'
import type { SetId } from '../../shared/growthIds.ts'
import { isJobSkill, type JobSkillId } from '../../shared/jobs.ts'
import { angleTo, distance } from '../../shared/math.ts'
import type { Shape, Vec2 } from '../../shared/types.ts'
import { isCovered } from '../ai/bellowsYard.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import type { SimContext } from '../context.ts'
import { setActive } from '../growth/gear.ts'
import { atMotionTick } from '../player/motion.ts'
import type { Cast, SetWait, SetWork } from '../player/playerState.ts'
import type { SimState } from '../state.ts'
import { damageEnemy, playerPower, takenFactor } from './damage.ts'
import { effectOf, raiseBarrier } from './effects.ts'
import { holdEnemy } from './jobSkills/blows.ts'
import { skillShare } from './skillShare.ts'
import { addStatus, shove, statusLeft } from './status.ts'
import { hitShape, workOf } from './uniqueWork.ts'

type Pieces = 2 | 4

const has = ({ state: { run } }: SimContext, set: SetId, pieces: Pieces): boolean =>
  setActive(run, set) >= pieces

/** 셀 것이 처음 생길 때 만든다. 쓰러지거나 직업을 바꾸면 이름쇠의 것과 함께 없어진다 */
function setWorkOf(ctx: SimContext): SetWork {
  const work = workOf(ctx)
  work.sets ??= { wait: {}, queue: [], pools: [], paths: [], cuts: [], bounces: [] }
  return work.sets
}

/** 쉬는 중이 아니면 이만큼 쉬게 하고 true다 */
function ready(work: SetWork, id: SetWait, ticks: number): boolean {
  if (work.wait[id]) return false
  work.wait[id] = ticks
  return true
}

interface Blow {
  shape: Readonly<Shape>
  x: number
  z: number
  facing: number
  /** W의 배수 */
  power: number
  source?: 'skill' | 'field'
}

function strikeSet(ctx: SimContext, set: SetId, pieces: Pieces, blow: Blow): void {
  const { shape, x, z, facing } = blow
  ctx.emit({ type: 'setFired', set, pieces, x, z, shape, facing })
  hitShape(ctx, { source: 'skill', ...blow })
}

/** 적 하나만 친다. `from`에서 튀어 온 것이다 */
function strikeOne(
  ctx: SimContext,
  set: SetId,
  pieces: Pieces,
  { from, index, power }: { from: Vec2; index: number; power: number },
): void {
  const { player, enemies } = ctx.state
  const enemy = enemies.items[index]
  const { x, z, gen } = enemy
  const facing = angleTo(from, enemy)
  ctx.emit({
    ...{ type: 'setFired', set, pieces, x, z, facing },
    ...{ from: { x: from.x, z: from.z }, target: { index, gen } },
  })
  const amount = power * playerPower(player) * takenFactor(player, enemy)
  damageEnemy(ctx, index, { amount, source: 'skill', step: 0, critical: false, facing })
}

/** 가까운 것부터. 거리가 같으면 번호가 앞인 것이다 */
export function nearest(
  ctx: SimContext,
  from: Readonly<Vec2>,
  reach: number,
  count: number,
  fits: (enemy: EnemyState, index: number) => boolean = () => true,
): number[] {
  const { items } = ctx.state.enemies
  const found: number[] = []
  ctx.bodies.queryCircle(from.x, from.z, reach, found)
  return found
    .filter((index) => items[index].isTarget && !isCovered(ctx, index) && fits(items[index], index))
    .sort((a, b) => distance(from, items[a]) - distance(from, items[b]) || a - b)
    .slice(0, count)
}

// ── 적어 두는 곳 ──

/** 담금을 꽂은 틱에 부른다 */
export function noteQuench(ctx: SimContext, { x, z }: Readonly<Vec2>): void {
  const set = 'set.twiceQuenched'
  if (!has(ctx, set, 2)) return
  const { pool, again } = SET.twiceQuenched
  const work = setWorkOf(ctx)
  work.pools = [...work.pools, { left: pool.ticks, x, z }].slice(-pool.most)
  if (has(ctx, set, 4)) work.charges = again.charges
}

const MOST_QUEUED = {
  ember: SET.liveEmber.spread.perTick,
  pass: SET.longChain.pass.perTick,
  shard: SET.pastEdge.shard.perTick,
} as const

function queue(ctx: SimContext, kind: keyof typeof MOST_QUEUED, { x, z }: Readonly<Vec2>): void {
  const { queue: waiting } = setWorkOf(ctx)
  if (waiting.filter((each) => each.kind === kind).length < MOST_QUEUED[kind]) {
    waiting.push({ kind, x, z })
  }
}

/** 13단계에서 죽은 적마다 부른다. 처치 수단은 따지지 않는다 */
export function countSetKill(ctx: SimContext, enemy: EnemyState): void {
  if (has(ctx, 'set.liveEmber', 2) && statusLeft(enemy, 'status.burning') > 0) {
    queue(ctx, 'ember', enemy)
  }
  if (has(ctx, 'set.longChain', 2) && (enemy.bound || statusLeft(enemy, 'status.stagger') > 0)) {
    queue(ctx, 'pass', enemy)
  }
  if (!has(ctx, 'set.hundredRings', 2)) return
  const work = setWorkOf(ctx)
  const { kills } = SET.hundredRings.sparks
  work.kills = Math.min((work.kills ?? 0) + 1, kills)
}

/** 직접 친 것이 치명타로 죽였다 */
export function noteCriticalKill(ctx: SimContext, enemy: EnemyState): void {
  if (has(ctx, 'set.pastEdge', 2)) queue(ctx, 'shard', enemy)
}

/** 다친 틱에 부른다. `damage`는 방벽이 막은 몫까지다 */
export function noteHurt(ctx: SimContext, damage: number): void {
  const { hurt } = SET.standingAnvil.guard
  if (damage < hurt * ctx.state.player.healthMax || !has(ctx, 'set.standingAnvil', 2)) return
  setWorkOf(ctx).guard = true
}

// ── 바로 터지는 것 ──

/** 강공격이 맞은 틱에 부른다 */
export function ringShield(ctx: SimContext): void {
  const set = 'set.standingAnvil'
  if (!effectOf(ctx.state.run, 'boon.barrier') || !has(ctx, set, 4)) return
  const { radius, power, everyTicks } = SET.standingAnvil.ring
  if (!ready(setWorkOf(ctx), 'ring', everyTicks)) return
  const { x, z, facing } = ctx.state.player
  strikeSet(ctx, set, 4, { shape: { kind: 'circle', radius }, x, z, facing, power })
}

/** 불덩이가 터진 자리에 불담이나 불비가 있으면 그 자리를 통째로 터뜨린다 */
export function kindleFields(ctx: SimContext, at: Readonly<Vec2>, blast: number): void {
  const set = 'set.liveEmber'
  const { jobFields } = ctx.state
  if (!jobFields || !has(ctx, set, 4)) return
  const { power, width, everyTicks } = SET.liveEmber.kindle
  const touched = jobFields.items.filter(({ alive, skill, branch, x, z, facing, radius }) => {
    if (!alive || (skill !== 'skill.fireWall' && skill !== 'skill.emberRain')) return false
    const away = distance({ x, z }, at)
    // 두른 담과 비는 원이고 나머지 담은 띠다
    if (skill === 'skill.emberRain' || branch === 'b') return away <= radius + blast
    const along = (at.x - x) * Math.cos(facing) + (at.z - z) * Math.sin(facing)
    const side = Math.sqrt(Math.max(away * away - along * along, 0))
    return Math.abs(along) <= radius + blast && side <= width / 2 + blast
  })
  if (touched.length === 0 || !ready(setWorkOf(ctx), 'kindle', everyTicks)) return
  for (const { skill, branch, x, z, facing, radius } of touched) {
    const isRound = skill === 'skill.emberRain' || branch === 'b'
    const shape: Shape = isRound
      ? { kind: 'circle', radius: radius + (skill === 'skill.fireWall' ? width / 2 : 0) }
      : { kind: 'lane', length: 2 * radius, width }
    strikeSet(ctx, set, 4, {
      ...{ shape, facing, power: power * skillShare(ctx.state, skill) },
      x: isRound ? x : x - radius * Math.cos(facing),
      z: isRound ? z : z - radius * Math.sin(facing),
    })
  }
}

// ── 틱마다 ──

/** 8단계(플레이어 틱). `tickUniques`가 부른다 */
export function tickSets(ctx: SimContext): void {
  const { player } = ctx.state
  const { cast } = player
  if (cast && !cast.back && isJobSkill(cast.skill) && atMotionTick(player, 'skill', cast.hitTick)) {
    landSkill(ctx, cast, cast.skill)
  }
  const work = player.uniqueWork?.sets
  if (!work) return
  for (const id of Object.keys(work.wait) as SetWait[]) {
    const left = (work.wait[id] ?? 0) - 1
    if (left > 0) work.wait[id] = left
    else delete work.wait[id]
  }
  tickQueue(ctx, work)
  tickPools(ctx, work)
  tickGhost(ctx, work)
  tickPaths(ctx, work)
  tickSparks(ctx, work)
  tickGuard(ctx, work)
}

/** 고유 스킬의 판정 틱. 그 스킬이 치기 바로 앞이다 */
function landSkill(ctx: SimContext, cast: Cast, skill: JobSkillId): void {
  const { player, run } = ctx.state
  const { x, z, facing } = player
  const chain = SET.longChain.ghost
  if (has(ctx, 'set.twiceQuenched', 4)) {
    const { radius, power, everyTicks } = SET.twiceQuenched.again
    const work = setWorkOf(ctx)
    if (work.charges && ready(work, 'again', everyTicks)) {
      work.charges -= 1
      const shape = { kind: 'circle', radius } as const
      strikeSet(ctx, 'set.twiceQuenched', 4, { shape, x, z, facing, power })
    }
  }
  if (
    (skill === 'skill.weightPull' || skill === 'skill.ironBind') &&
    has(ctx, 'set.longChain', 4)
  ) {
    setWorkOf(ctx).ghost = { more: chain.count, left: chain.firstTicks }
  }
  if (has(ctx, 'set.pastEdge', 4)) {
    const { most, ticks, gapTicks } = SET.pastEdge.path
    const work = setWorkOf(ctx)
    if (skill === 'skill.edgeDash') {
      const from = { x: cast.work?.fromX ?? x, z: cast.work?.fromZ ?? z }
      const length = distance(from, player)
      if (length > 1) {
        const path = { left: ticks, ...from, facing: angleTo(from, player), length }
        work.paths = [...work.paths, path].slice(-most)
      }
    } else {
      work.cuts.push(...work.paths.map((path, i) => ({ ...path, left: 1 + i * gapTicks })))
      work.paths = []
    }
  }
  if (has(ctx, 'set.hundredRings', 4)) setWorkOf(ctx).kills = SET.hundredRings.sparks.kills
  if (run && has(ctx, 'set.standingAnvil', 4)) {
    const { barrier, everyTicks } = SET.standingAnvil.renew
    if (ready(setWorkOf(ctx), 'renew', everyTicks)) {
      raiseBarrier(ctx, run, barrier)
      ctx.emit({ type: 'setFired', set: 'set.standingAnvil', pieces: 4, x, z })
    }
  }
}

function tickQueue(ctx: SimContext, work: SetWork): void {
  const due = work.queue
  if (due.length === 0) return
  work.queue = []
  const { enemies, player } = ctx.state
  for (const { kind, ...from } of due) {
    if (kind === 'shard') {
      const { reach, power } = SET.pastEdge.shard
      for (const index of nearest(ctx, from, reach, 1)) {
        strikeOne(ctx, 'set.pastEdge', 2, { from, index, power })
      }
      continue
    }
    const isEmber = kind === 'ember'
    const reach = isEmber ? SET.liveEmber.spread.reach : SET.longChain.pass.reach
    const [index = -1] = nearest(ctx, from, reach, 1, (enemy) =>
      isEmber ? statusLeft(enemy, 'status.burning') === 0 : !enemy.bound,
    )
    if (index < 0) continue
    const enemy = enemies.items[index]
    if (isEmber) {
      const { ticks } = SET.liveEmber.spread
      addStatus(enemy, 'status.burning', ticks, BURNING.power * playerPower(player))
    } else enemy.bound = holdEnemy(enemy, SET.longChain.pass.ticks)
    const { x, z, gen } = enemy
    const set = isEmber ? 'set.liveEmber' : 'set.longChain'
    ctx.emit({ type: 'setFired', set, pieces: 2, x, z, from, target: { index, gen } })
  }
}

function tickPools(ctx: SimContext, work: SetWork): void {
  if (work.pools.length === 0) return
  const { radius, everyTicks, power } = SET.twiceQuenched.pool
  for (const pool of work.pools) {
    pool.left -= 1
    if (pool.left % everyTicks !== 0) continue
    const { x, z } = pool
    strikeSet(ctx, 'set.twiceQuenched', 2, {
      ...{ shape: { kind: 'circle', radius }, x, z, facing: 0, power, source: 'field' },
    })
  }
  work.pools = work.pools.filter(({ left }) => left > 0)
}

function tickGhost(ctx: SimContext, work: SetWork): void {
  const { ghost } = work
  if (!ghost) return
  ghost.left -= 1
  if (ghost.left > 0) return
  const { radius, power, everyTicks } = SET.longChain.ghost
  const { x, z, facing } = ctx.state.player
  ghost.more -= 1
  ghost.left = everyTicks
  if (ghost.more <= 0) delete work.ghost
  const share = skillShare(ctx.state, 'skill.chainWhirl')
  const shape = { kind: 'circle', radius } as const
  strikeSet(ctx, 'set.longChain', 4, { shape, x, z, facing, power: power * share })
}

function tickPaths(ctx: SimContext, work: SetWork): void {
  if (work.paths.length > 0) {
    for (const path of work.paths) path.left -= 1
    work.paths = work.paths.filter(({ left }) => left > 0)
  }
  if (work.cuts.length === 0) return
  const { width, power } = SET.pastEdge.path
  for (const cut of work.cuts) {
    cut.left -= 1
    if (cut.left > 0) continue
    const { x, z, facing, length } = cut
    const share = skillShare(ctx.state, 'skill.edgeDash')
    const shape = { kind: 'lane', length, width } as const
    strikeSet(ctx, 'set.pastEdge', 4, { shape, x, z, facing, power: power * share })
  }
  work.cuts = work.cuts.filter(({ left }) => left > 0)
}

function tickSparks(ctx: SimContext, work: SetWork): void {
  const set = 'set.hundredRings'
  const { sparks, bounce } = SET.hundredRings
  const { player, enemies } = ctx.state
  if (work.bounces.length > 0) {
    for (const each of work.bounces) {
      each.left -= 1
      if (each.left > 0) continue
      const { target } = each
      const isOther = ({ gen }: EnemyState, index: number) =>
        index !== target.index || gen !== target.gen
      for (const index of nearest(ctx, each, bounce.reach, 1, isOther)) {
        strikeOne(ctx, set, 4, { from: { x: each.x, z: each.z }, index, power: bounce.power })
      }
    }
    work.bounces = work.bounces.filter(({ left }) => left > 0)
  }
  if ((work.kills ?? 0) < sparks.kills || work.wait.sparks) return
  // 닿을 적이 없으면 찬 채로 기다린다
  const found = nearest(ctx, player, sparks.reach, sparks.count)
  if (found.length === 0) return
  work.wait.sparks = sparks.everyTicks
  delete work.kills
  const bounces = has(ctx, set, 4)
  for (const index of found) {
    const { x, z, gen } = enemies.items[index]
    strikeOne(ctx, set, 2, { from: player, index, power: sparks.power })
    if (bounces) work.bounces.push({ left: bounce.delayTicks, x, z, target: { index, gen } })
  }
}

function tickGuard(ctx: SimContext, work: SetWork): void {
  if (!work.guard) return
  delete work.guard
  const { player, run, enemies } = ctx.state
  const { barrier, radius, power, push, everyTicks } = SET.standingAnvil.guard
  if (!run || player.health <= 0 || !ready(work, 'guard', everyTicks)) return
  raiseBarrier(ctx, run, barrier)
  const { x, z, facing } = player
  strikeSet(ctx, 'set.standingAnvil', 2, {
    ...{ shape: { kind: 'circle', radius }, x, z, facing, power },
  })
  for (const index of nearest(ctx, player, radius, enemies.items.length)) {
    const enemy = enemies.items[index]
    shove(enemy, angleTo(player, enemy), push, PUSH_TICKS)
  }
}

/** 화면에 보일, 모으고 있는 것 */
export function setStores({ player, run }: Pick<SimState, 'player' | 'run'>): SetStoreData[] {
  const work = player.uniqueWork?.sets
  const stores: SetStoreData[] = []
  const add = (set: SetId, pieces: Pieces, now: number, most: number) => {
    if (setActive(run, set) >= pieces) stores.push({ set, now, most })
  }
  add('set.twiceQuenched', 4, work?.charges ?? 0, SET.twiceQuenched.again.charges)
  add('set.pastEdge', 4, work?.paths.length ?? 0, SET.pastEdge.path.most)
  add('set.hundredRings', 2, work?.kills ?? 0, SET.hundredRings.sparks.kills)
  return stores
}
