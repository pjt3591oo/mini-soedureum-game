// 들판의 사건을 내고 끝낸다(02의 8.6절). 언제 무엇이 날지는 회차의 시드와 센 수로 정하고, 걷는 동안에만 시계가 간다.

import { DELVE_GATES } from '../../data/delve.ts'
import { FIELD_EVENT, FIELD_EVENT_TICKS, SIEGE, SURGE } from '../../data/fieldEvents.ts'
import { STAGES } from '../../data/stages.ts'
import { FIELD_EVENT_IDS, type FieldEventGrade, type FieldEventId } from '../../shared/delve.ts'
import { hash } from '../../shared/hash.ts'
import { distance, TAU } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { removeEnemy } from '../ai/spawn.ts'
import type { SimContext } from '../context.ts'
import { tierOf } from '../echo/tier.ts'
import { regionAt } from '../pond/rewards.ts'
import type { RunState } from '../pond/run.ts'
import { isPastPond } from '../stage/stage.ts'
import { canGo } from '../world/collide.ts'
import { insidePolygon } from '../world/geometry.ts'
import { inCourtyard } from '../world/packs.ts'
import { levelsAt } from '../world/progress.ts'
import { paySiege, paySurge, payThief } from './reward.ts'
import { startSiege, tickSiege } from './siege.ts'
import type { FieldEventState } from './state.ts'
import { tickSurge } from './surge.ts'
import { startThief, tickThief } from './thief.ts'

/** 14단계 */
export function tickFieldEvent(ctx: SimContext, run: RunState): void {
  const event = run.fieldEvent
  if (event) runEvent(ctx, run, event)
  else if (canStart(ctx, run)) tickClock(ctx, run)
}

const between = ([least, most]: readonly [number, number], seed: number): number =>
  least + (seed % (most - least + 1))

function tickClock(ctx: SimContext, run: RunState): void {
  run.eventClock ??= { count: 0, wait: between(FIELD_EVENT.first, hash(run.runSeed, 'event', 0)) }
  const clock = run.eventClock
  clock.wait -= 1
  if (clock.wait > 0) return
  // 셋을 한 바퀴씩 돈다
  const round = Math.floor(clock.count / FIELD_EVENT_IDS.length)
  const order = [...FIELD_EVENT_IDS].sort(
    (a, b) => hash(run.runSeed, round, a) - hash(run.runSeed, round, b),
  )
  if (!startFieldEvent(ctx, run, order[clock.count % order.length])) clock.wait = FIELD_EVENT.retry
}

/** 지금 이 자리에서 사건이 날 수 있는가. 마을, 도편수의 터, 굴의 입구, 제단, 안뜰에서는 나지 않는다 */
function canStart({ state, world }: SimContext, run: RunState): boolean {
  const { player, boss } = state
  const { land } = world
  if (!land || run.altar || run.street?.inside || boss || player.health <= 0) return false
  if (!isPastPond(run)) return false
  const { layout } = land
  if (inCourtyard(layout, player)) return false
  const { clear } = FIELD_EVENT
  if (
    DELVE_GATES.some(
      (gate) => gate.region === STAGES[run.stage.now].region && distance(gate, player) < clear.gate,
    )
  )
    return false
  if (layout.quietZones.some((zone) => insidePolygon(player.x, player.z, zone))) return false
  if (tierOf(state) > 0 && layout.deepYards?.some(({ at }) => distance(at, player) < clear.yard)) {
    return false
  }
  return layout.pois.every(({ id, kind, at }) => {
    const away = distance(at, player)
    if (id === STAGES[run.stage.now].village) return away >= clear.village
    if (kind === 'foremanYard' || kind === 'greatBell') return away >= clear.yard
    return kind !== 'anvilAltar' || away >= clear.altar
  })
}

/** 사건마다 비어 있어야 하는 둘레(m) */
const ROOM: Readonly<Record<FieldEventId, number>> = {
  'event.thief': 1.5,
  'event.siege': 5,
  'event.surge': 4,
}
const TRIES = 36

/** 플레이어가 곧장 걸어갈 수 있고 둘레가 빈 자리 */
function findSpot(ctx: SimContext, id: FieldEventId, seed: number): Vec2 | null {
  const { world, state } = ctx
  const { player } = state
  const [least, most] = FIELD_EVENT.away
  const room = ROOM[id]
  for (let i = 0; i < TRIES; i++) {
    const angle = ((hash(seed, i, 'angle') % 360) / 360) * TAU
    const away = least + (hash(seed, i, 'away') % ((most - least) * 10)) / 10
    const at = { x: player.x + away * Math.cos(angle), z: player.z + away * Math.sin(angle) }
    if (world.walk.clearanceAt(at.x, at.z) < 2) continue
    // 서 있는 적 위에 수레가 놓이면 끼인다
    if (state.enemies.items.some((each) => each.alive && distance(each, at) < room)) continue
    const open = [0, 1, 2, 3, 4, 5, 6, 7].every((turn) => {
      const x = at.x + room * Math.cos((turn / 8) * TAU)
      const z = at.z + room * Math.sin((turn / 8) * TAU)
      return world.walk.clearanceAt(x, z) > 0
    })
    if (open && canGo(world, player.x, player.z, at.x - player.x, at.z - player.z, 0.4)) return at
  }
  return null
}

/** 사건을 플레이어의 둘레에 낸다. 자리나 칸이 없으면 false이고 상태는 그대로다 */
export function startFieldEvent(ctx: SimContext, run: RunState, id: FieldEventId): boolean {
  const { state, world } = ctx
  const { land } = world
  if (
    run.fieldEvent ||
    run.delve ||
    run.street?.inside ||
    !land ||
    !state.land ||
    state.player.health <= 0
  )
    return false
  const free = state.enemies.items.filter(({ alive }) => !alive).length
  if (free < SURGE.most + FIELD_EVENT.spare) return false
  const count = run.eventClock?.count ?? 0
  const seed = hash(run.runSeed, 'event.spot', count, state.playTicks)
  const at = findSpot(ctx, id, seed)
  if (!at) return false
  const { regions } = land.layout
  const region = regions.findIndex((each) => each.id === regionAt(ctx, at))
  const { common } = levelsAt(
    land.layout,
    { ...at, region },
    state.land.beaten.length,
    state.player.level,
    tierOf(state),
  )
  const total = FIELD_EVENT_TICKS[id]
  const event: FieldEventState = {
    ...{ id, stage: 'run', ...at, level: common[1], left: total, total, kills: 0, grade: 0 },
    // 옆면이 카메라에 비스듬히 보이게 놓는다
    facing: id === 'event.siege' ? ((hash(seed, 'facing') % 60) / 360) * TAU : 0,
    ...{ members: [], health: SIEGE.health, wave: 0, next: 0, flee: null },
  }
  run.fieldEvent = event
  run.eventClock = {
    count: count + 1,
    wait: between(FIELD_EVENT.between, hash(run.runSeed, 'event', count + 1)),
  }
  // 수레는 길을 막는다(delve/world.ts)
  ctx.flow.stale = true
  if (id === 'event.thief' && !startThief(ctx, event)) {
    delete run.fieldEvent
    return false
  }
  if (id === 'event.siege') startSiege(ctx, event)
  ctx.emit({ type: 'fieldEventStarted', event: id, ticks: total, ...at })
  return true
}

/** 죽어 비운 칸을 센다. 이 단계의 앞에서 적을 치우는 것은 죽음뿐이다 */
function countFallen({ state }: SimContext, event: FieldEventState): void {
  const living = event.members.filter((each) => state.enemies.get(each))
  event.kills += event.members.length - living.length
  event.members = living
}

function runEvent(ctx: SimContext, run: RunState, event: FieldEventState): void {
  const { player, boss } = ctx.state
  if (boss?.fighting) {
    dropFieldEvent(ctx, run)
    return
  }
  countFallen(ctx, event)
  if (event.stage !== 'run') {
    fade(ctx, run, event)
    return
  }
  event.left -= 1
  if (player.health > 0 && event.id !== 'event.thief') {
    if (distance(player, event) > FIELD_EVENT.leave) {
      endEvent(ctx, event, 'left', 0)
      return
    }
  }
  switch (event.id) {
    case 'event.thief': {
      const caught = tickThief(ctx, run, event)
      if (caught) payThief(ctx, run, event)
      if (caught || event.left <= 0) endEvent(ctx, event, caught ? 'won' : 'lost', caught ? 3 : 0)
      return
    }
    case 'event.siege': {
      const kept = tickSiege(ctx, event)
      if (kept === null && event.left > 0) return
      const won = kept !== false
      if (won) paySiege(ctx, run, event)
      endEvent(ctx, event, won ? 'won' : 'lost', won ? 3 : 0)
      return
    }
    case 'event.surge': {
      tickSurge(ctx, event)
      if (event.left > 0) return
      if (event.grade > 0) paySurge(ctx, run, event)
      endEvent(ctx, event, event.grade > 0 ? 'won' : 'lost', event.grade)
    }
  }
}

function endEvent(
  ctx: SimContext,
  event: FieldEventState,
  outcome: 'won' | 'lost' | 'left',
  grade: FieldEventGrade,
): void {
  const { id, kills, x, z } = event
  event.stage = 'done'
  event.left = FIELD_EVENT.shown
  event.grade = grade
  ctx.emit({ type: 'fieldEventEnded', event: id, outcome, grade, kills, x, z })
  // 놓친 도둑은 땅으로 꺼진다
  if (id === 'event.thief') dismiss(ctx, event, () => true)
}

/** 결과를 보이고, 남은 적이 멀어지면 거둔다. 가까이 있는 적과는 끝까지 싸운다 */
function fade(ctx: SimContext, run: RunState, event: FieldEventState): void {
  const { player } = ctx.state
  if (event.left > 0) event.left -= 1
  else if (event.stage === 'done') {
    event.stage = 'gone'
    ctx.flow.stale = true
  }
  dismiss(ctx, event, (at) => distance(player, at) > FIELD_EVENT.forget)
  if (event.stage === 'gone' && event.members.length === 0) delete run.fieldEvent
}

function dismiss(ctx: SimContext, event: FieldEventState, when: (at: Vec2) => boolean): void {
  const { enemies } = ctx.state
  event.members = event.members.filter((each) => {
    const enemy = enemies.get(each)
    if (!enemy) return false
    // 생명이 다한 적은 13단계가 보상과 함께 치운다
    if (enemy.health <= 0 || !when(enemy)) return true
    removeEnemy(ctx, each.index)
    return false
  })
}

/** 사건을 그 자리에서 거둔다. 굴에 들거나 쓰러지거나 보스와 싸울 때다 */
export function dropFieldEvent(ctx: SimContext, run: RunState): void {
  const event = run.fieldEvent
  if (!event) return
  for (const each of event.members) {
    if (ctx.state.enemies.get(each)) removeEnemy(ctx, each.index)
  }
  delete run.fieldEvent
  ctx.flow.stale = true
  if (event.stage !== 'run') return
  const { id, kills, x, z } = event
  ctx.emit({ type: 'fieldEventEnded', event: id, outcome: 'left', grade: 0, kills, x, z })
}
