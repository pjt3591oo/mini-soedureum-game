// 굴 한 판의 들고 남과 방의 진행(02의 8.5절). 틱마다의 일은 14단계에서 한다.

import {
  DELVE,
  DELVE_GATES,
  DELVE_HARD,
  DELVE_HELP,
  DELVE_MOUTH,
  frontOf,
} from '../../data/delve.ts'
import { USE } from '../../data/places.ts'
import { PLAYER_RADIUS } from '../../data/player.ts'
import { STAGES } from '../../data/stages.ts'
import type { DelveGateId, DelvePick, DelveResult } from '../../shared/delve.ts'
import { distance } from '../../shared/math.ts'
import type { DeepReadonly, Vec2 } from '../../shared/types.ts'
import { raiseDeepBoss, resetForeman } from '../ai/foreman.ts'
import { removeEnemy } from '../ai/spawn.ts'
import { sleepAll } from '../ai/wake.ts'
import { dropBranchWork } from '../combat/branches.ts'
import { urnsAloft } from '../combat/fling.ts'
import { gainHeat } from '../combat/heat.ts'
import type { SimContext } from '../context.ts'
import { clearFloor, openLeft, resultOf } from '../endless/run.ts'
import { dropFieldEvent } from '../events/fieldEvent.ts'
import { copyItem } from '../growth/state.ts'
import { clearInput } from '../player/intent.ts'
import { endMotion } from '../player/motion.ts'
import { resetAltar } from '../pond/altar.ts'
import { giveItems, requestSave } from '../pond/rewards.ts'
import { type RunState, refreshGear } from '../pond/run.ts'
import type { SimState } from '../state.ts'
import { landPlayer } from '../systems/moveAll.ts'
import { placeBody } from '../world/collide.ts'
import { leaveMeltLine } from './hazards.ts'
import { insideRoom, LAST_DOOR } from './map.ts'
import { chestLevel, drawOf, gateDefOf, gateStand, levelAt } from './offer.ts'
import { payWin } from './reward.ts'
import { callWave, isLast, waveCount, waveSize } from './rooms.ts'
import { type DelveState, newDelve } from './state.ts'
import { delveMapOf } from './world.ts'

/** F를 쓸 수 있는 입구. 굴 안이면 없다 */
export function gateHere({ player, run }: DeepReadonly<SimState>): DelveGateId | null {
  if (!run || run.delve) return null
  const near = DELVE_GATES.find(
    (each) =>
      each.region === STAGES[run.stage.now].region &&
      distance(player, frontOf(each)) - DELVE_MOUTH.radius <= USE.reach,
  )
  return near?.id ?? null
}

/** 나와 있는 것을 모두 거둔다. 들어갈 때도 나올 때도 땅이 바뀐다 */
export function clearField(ctx: SimContext): void {
  const { state } = ctx
  const { enemies, hazards, fields, projectiles, player, run, jobFields } = state
  resetForeman(ctx)
  delete state.flights
  delete state.foeFields
  if (state.land) sleepAll(ctx, state.land)
  enemies.items.forEach((each, i) => {
    if (each.alive) removeEnemy(ctx, i)
  })
  for (const pool of [hazards, projectiles, ...(jobFields ? [jobFields] : [])]) {
    for (let i = 0; i < pool.items.length; i++) pool.release(i)
  }
  fields.items.forEach((field, index) => {
    if (!field.alive) return
    fields.release(index)
    const { kind, owner, x, z, gen } = field
    ctx.emit({ type: 'fieldEnded', field: { index, gen }, kind, owner, x, z })
  })
  if (run)
    run.orbs.items.forEach((_, index) => {
      run.orbs.release(index)
    })
  clearInput(player)
  // 쓰러진 몸은 `revivePlayer`가 일으킨다
  if (player.motion !== 'dead') {
    endMotion(player)
    player.motionTick = 0
  }
  player.glide.left = 0
  player.staggerLater = 0
  player.pulses = []
  player.quenchTarget = null
  delete player.stake
  delete player.rushBack
  dropBranchWork(ctx)
}

function standAt(ctx: SimContext, at: Readonly<Vec2>): void {
  const { player } = ctx.state
  player.x = at.x
  player.z = at.z
  placeBody(ctx.world, player, PLAYER_RADIUS)
  landPlayer(ctx)
  ctx.flow.stale = true
}

/** 들어간다. 거절할 까닭은 부르는 쪽(commands.ts)이 먼저 본다 */
export function enterDelve(
  ctx: SimContext,
  run: RunState,
  gate: DelveGateId,
  pick: DelvePick,
  depth: number,
): void {
  const { state } = ctx
  const { player } = state
  resetAltar(ctx, run)
  dropFieldEvent(ctx, run)
  clearField(ctx)
  // 바닥에 두고 가면 사라진다. 떠나는 길에 챙긴다
  takeGround(ctx, run)
  delete run.tongueAct
  const level = levelAt(state, depth)
  const { seed, end } = drawOf(run)
  const delve: DelveState = {
    ...newDelve(gate, seed, end, pick),
    ...{ depth, level, flask: player.flask.charges },
    from: { kills: run.kills, items: run.itemsTaken, scrap: run.scrap },
    named: [],
  }
  const par = (delveMapOf(delve).rooms.length - 1) * DELVE.par.room + DELVE.par.last
  delve.parTicks = Math.round(par * (depth > 0 ? DELVE.par.echoMul : 1))
  run.delveLog = { entered: (run.delveLog?.entered ?? 0) + 1, won: run.delveLog?.won ?? 0 }
  settleIn(ctx, run, delve)
  requestSave(ctx, run, 'delve')
}

/** 땅을 굴로 바꾸고 어귀에 선다. 바닥 없는 거푸집은 층마다 부른다 */
export function settleIn(ctx: SimContext, run: RunState, delve: DelveState): void {
  const { player } = ctx.state
  const { gate, depth, pick, endless } = delve
  const map = delveMapOf(delve)
  delve.rooms = map.rooms.map((_, i) => (i === 0 ? 'open' : 'shut'))
  delve.doors = map.doors.map(({ id }) => id === LAST_DOOR)
  run.delve = delve
  if (pick.hard === 'hard.narrowLight') player.dimmed = true
  standAt(ctx, map.start)
  player.facing = map.start.facing
  player.pfacing = player.facing
  const floor = endless && { floor: endless.floor }
  ctx.emit({ type: 'delveEntered', gate, depth, x: player.x, z: player.z, ...floor })
}

export function takeGround(ctx: SimContext, run: RunState): void {
  const lying = run.drops.items.flatMap(({ alive, item }) => (alive ? [copyItem(item)] : []))
  run.drops.items.forEach((_, index) => {
    run.drops.release(index)
  })
  // 자리가 없어 남는 것은 선 자리의 바닥에 놓인다
  if (lying.length > 0) giveItems(ctx, run, lying, ctx.state.player)
}

/** 판을 거두고 결과를 돌려준다. 이 뒤로 땅은 다시 골짜기다. 몸을 옮기는 것은 부르는 쪽이다 */
export function closeDelve(ctx: SimContext, run: RunState, fell: boolean): DelveResult | null {
  const { delve } = run
  if (!delve) return null
  const { gate, depth, pick, end, parTicks, rooms, named, endless } = delve
  const from = (endless ?? delve).from
  const ticks = delve.ticks + (endless?.ticks ?? 0)
  // 바닥이 없으니 이기고 나오는 일도 없다
  const won = delve.won && !endless
  clearField(ctx)
  delete run.delve
  delete ctx.state.player.dimmed
  if (endless) refreshGear(ctx.state.player, run)
  return {
    ...{ gate, depth, pick, end, ticks, parTicks },
    outcome: won ? 'won' : fell ? 'fell' : 'left',
    fast: won && ticks <= parTicks,
    kills: run.kills - from.kills,
    cleared: rooms.filter((each) => each === 'done').length,
    rooms: rooms.length,
    items: run.itemsTaken - from.items,
    scrap: Math.max(run.scrap - from.scrap, 0),
    named: [...named],
    ...(endless && { endless: resultOf(endless) }),
  }
}

export function leaveDelve(ctx: SimContext, run: RunState): void {
  if (!run.delve) return
  openLeft(ctx, run)
  const stand = gateStand(run.delve.gate)
  const result = closeDelve(ctx, run, false)
  if (!result) return
  standAt(ctx, stand)
  tellLeft(ctx, run, result)
}

/** 밖에 선 뒤에 부른다. 바닥에 두고 온 것을 챙기고 결과를 알린다 */
export function tellLeft(ctx: SimContext, run: RunState, result: DelveResult): void {
  const before = run.itemsTaken
  takeGround(ctx, run)
  const items = result.items + run.itemsTaken - before
  const { x, z } = ctx.state.player
  ctx.emit({ type: 'delveLeft', result: { ...result, items }, x, z })
  requestSave(ctx, run, 'delve')
}

// ── 틱마다 ──

const countFoes = ({ enemies, flights }: DeepReadonly<SimState>): number => {
  let count = 0
  for (const { alive } of enemies.items) if (alive) count += 1
  // 날아가는 재항아리에서는 곧 조각이 나온다
  return count + urnsAloft({ flights })
}

/** 아직 치우지 않은 첫 방. 다 치웠으면 -1이다 */
const frontRoom = ({ rooms }: DeepReadonly<DelveState>): number =>
  rooms.findIndex((each) => each !== 'done')

/** 싸우는 방에 남은 적. 아직 나오지 않은 물결까지 센다 */
export function leftIn(state: DeepReadonly<SimState>, delve: DeepReadonly<DelveState>): number {
  const room = frontRoom(delve)
  if (room < 0) return 0
  let left = countFoes(state)
  for (let i = delve.wave; i < waveCount(delve, room); i++) left += waveSize(delve, room, i)
  // 아직 서지 않은 보스
  if (isLast(delve, room) && delve.end !== 'elites' && delve.wave === 0) left += 1
  return left
}

/** 이어 연 자리에서 이만큼 떠나면 다시 종 앞에서 연다(m) */
const GATE_LEFT = 20
function forgetGate(run: RunState, player: Vec2): void {
  const { at, ...log } = run.delveLog ?? {}
  if (at && distance(gateStand(at), player) > GATE_LEFT)
    run.delveLog = { entered: 0, won: 0, ...log }
}

export function tickDelve(ctx: SimContext, run: RunState): void {
  const { delve } = run
  const { state } = ctx
  const { player } = state
  if (!delve) {
    forgetGate(run, player)
    return
  }
  if (player.health <= 0) return
  const map = delveMapOf(delve)
  if (delve.pick.hard === 'hard.dryFlask') {
    // 한 번 쓴 병은 굴에서 다시 차지 않는다
    player.flask.charges = Math.min(player.flask.charges, delve.flask)
    delve.flask = player.flask.charges
  }
  const here = map.rooms.findIndex((room) => insideRoom(room, player) >= 0)
  if (here >= 0) delve.room = here
  if (delve.won) return
  delve.ticks += 1

  const room = frontRoom(delve)
  const place = map.rooms[room]
  const ends = isLast(delve, room)
  if (delve.rooms[room] === 'open') {
    // 방의 무리는 문이 열릴 때 미리 서 있다
    if (delve.wave === 0 && waveCount(delve, room) > 0) stand(ctx, delve, room)
    const deep = insideRoom(place, player)
    const seen = !ends && state.enemies.items.some(({ alive, aware }) => alive && aware)
    if (deep < (ends ? DELVE.shutAt : 0.5) && !seen) return
    delve.rooms[room] = 'fight'
    ctx.emit({ type: 'delveRoomStarted', room, last: ends, x: place.x, z: place.z })
    if (ends) {
      setDoor(ctx, delve, map.doors.length - 1, false)
      gather(ctx, delve, room, true)
    }
  }
  if (ends) gather(ctx, delve, room, false)

  if (delve.pick.hard === 'hard.meltLines') {
    delve.lineIn -= 1
    if (delve.lineIn <= 0) {
      leaveMeltLine(ctx, delve, place)
      const { every, bossEvery } = DELVE_HARD.meltLines
      delve.lineIn = ends && delve.end !== 'elites' ? bossEvery : every
    }
  }
  const { every, heat } = DELVE_HELP.risingHeat
  if (delve.pick.help === 'help.risingHeat' && state.tick % every === 0) gainHeat(ctx, heat)

  if (ends && delve.end !== 'elites') {
    if (delve.wave === 0) {
      const { bell } = gateDefOf(delve.gate)
      const at = { poi: bell, x: place.x, z: place.z, level: bossLevel(delve) }
      if (raiseDeepBoss(ctx, delve.end, at)) {
        delve.wave = 1
        delve.total = 1
      }
      return
    }
    if (state.boss) return
    // 보스가 꺾이면 불러 낸 것들도 함께 무너진다
    for (const enemy of state.enemies.items) if (enemy.isTarget) enemy.health = 0
  }
  const foes = countFoes(state)
  if (delve.wave < waveCount(delve, room)) {
    if (foes <= DELVE.callAt) stand(ctx, delve, room)
    return
  }
  if (foes === 0) clearRoom(ctx, run, delve, room)
}

/** 문간으로 치는 거리(m)와, 닫힌 문에서 떼어 놓는 거리 */
const SILL = { near: 3, wide: 1.2, off: 0.6 }
/** 끝 방의 문 밖에 남은 적을 문 안쪽으로 들인다. 닫힌 문 너머에 남으면 방을 치울 수 없다. `shut`이면 문이 막 닫혀 그 자리에 묻힐 적까지 옮긴다 */
function gather(ctx: SimContext, delve: DelveState, room: number, shut: boolean): void {
  const { rooms, doors } = delveMapOf(delve)
  const place = rooms[room]
  const door = doors[doors.length - 1]
  const [inX, inZ] = place.enter === 'w' ? [1, 0] : [0, -1]
  for (const enemy of ctx.state.enemies.items) {
    // 나방은 벽과 문을 넘어 돌아온다
    if (!enemy.alive || enemy.id === 'enemy.sootMoths') continue
    const [dx, dz] = [enemy.x - door.x, enemy.z - door.z]
    const deep = dx * inX + dz * inZ
    const need = enemy.radius + SILL.off
    const blocked = shut && deep < need && distance(enemy, door) < SILL.near
    if (!blocked && insideRoom(place, enemy) >= -SILL.off) continue
    // 옆으로는 문의 너비 안에 둔다
    const side = Math.min(Math.max(dx * inZ + dz * inX, -SILL.wide), SILL.wide)
    const into = Math.max(deep, need)
    enemy.x = door.x + inX * into + inZ * side
    enemy.z = door.z + inZ * into + inX * side
    placeBody(ctx.world, enemy, enemy.radius)
  }
}

/** 보스는 상자와 같은 레벨이다 */
const bossLevel = ({ depth, level, endless }: DelveState): number =>
  endless ? level + 1 : chestLevel(depth, level)

function stand(ctx: SimContext, delve: DelveState, room: number): void {
  if (delve.wave === 0) {
    delve.total = 0
    for (let i = 0; i < waveCount(delve, room); i++) delve.total += waveSize(delve, room, i)
  }
  if (callWave(ctx, delve, room, delve.wave)) delve.wave += 1
}

function setDoor(ctx: SimContext, delve: DelveState, index: number, open: boolean): void {
  const { id, x, z } = delveMapOf(delve).doors[index]
  if (delve.doors[index] === open) return
  delve.doors[index] = open
  ctx.flow.stale = true
  ctx.emit({ type: open ? 'delveDoorOpened' : 'delveDoorShut', door: id, x, z })
}

function clearRoom(ctx: SimContext, run: RunState, delve: DelveState, room: number): void {
  const { player } = ctx.state
  const map = delveMapOf(delve)
  const { x, z } = map.rooms[room]
  delve.rooms[room] = 'done'
  ctx.emit({ type: 'delveRoomCleared', room, left: delve.rooms.length - 1 - room, x, z })
  if (delve.pick.help === 'help.roomFlask' && player.flask.charges < player.flask.max) {
    const more = player.flask.charges + DELVE_HELP.roomFlask.charges
    player.flask.charges = Math.min(more, player.flask.max)
    ctx.emit({ type: 'flaskCharged', left: player.flask.charges })
  }
  delve.wave = 0
  if (!isLast(delve, room)) {
    delve.rooms[room + 1] = 'open'
    setDoor(ctx, delve, room, true)
    if (waveCount(delve, room + 1) > 0) stand(ctx, delve, room + 1)
    return
  }
  delve.won = true
  delve.total = 0
  if (delve.endless) {
    setDoor(ctx, delve, map.doors.length - 1, true)
    clearFloor(ctx, run, delve, delve.endless, { x, z })
    return
  }
  const fast = delve.ticks <= delve.parTicks
  delve.chests = [{ x: x - (fast ? 2.2 : 0), z, open: false, extra: false }]
  if (fast) delve.chests.push({ x: x + 2.2, z, open: false, extra: true })
  if (run.delveLog) run.delveLog = { ...run.delveLog, won: run.delveLog.won + 1 }
  setDoor(ctx, delve, map.doors.length - 1, true)
  ctx.emit({ type: 'delveWon', fast, ticks: delve.ticks, x, z })
  payWin(ctx, run, delve)
  requestSave(ctx, run, 'delve')
}

/** 나가는 자리. 첫 방의 어귀와, 깬 뒤의 끝 방 */
export function exitsOf(delve: DeepReadonly<DelveState>): Vec2[] {
  const { start, rooms } = delveMapOf(delve)
  const end = rooms[rooms.length - 1]
  const from = { x: start.x, z: start.z }
  return delve.won ? [from, { x: end.x, z: end.z - 7 }] : [from]
}
