// F로 쓰는 것(01의 7.2절): 마을 사람, 곁종, 담금통, 상자, 모루 제단, 방울 시렁, 비문, 쐐기의 받침. 담글 적이 사거리에 있으면 담금이 먼저다.

import { FIRST_RACK } from '../../data/chimes.ts'
import { MEDIUMS } from '../../data/mediums.ts'
import { CHEST_FLASKS, USE, WEDGE } from '../../data/places.ts'
import { SAFE } from '../../data/player.ts'
import { nextStage, STAGES } from '../../data/stages.ts'
import { isTrader, NPCS, type NpcService } from '../../data/village.ts'
import type { UsableDef } from '../../data/world/worldDef.ts'
import type { SkillSlotIndex } from '../../shared/growth.ts'
import type { PoiId, RattleId, SkillId } from '../../shared/ids.ts'
import { distance } from '../../shared/math.ts'
import type { EntityRef, RejectReason, Vec2 } from '../../shared/types.ts'
import { insideWideFrame } from '../ai/attacks.ts'
import { isThreatened } from '../ai/threat.ts'
import { addSorted } from '../ai/wake.ts'
import { hasQuenchTarget } from '../combat/quench.ts'
import { gainTemper } from '../combat/tempers.ts'
import type { SimContext } from '../context.ts'
import { gateDefOf } from '../delve/offer.ts'
import { openDelveChest } from '../delve/reward.ts'
import { exitsOf, gateHere, leaveDelve } from '../delve/run.ts'
import type { DelveState } from '../delve/state.ts'
import { tierOf } from '../echo/tier.ts'
import { takeGift } from '../events/reward.ts'
import { salvageOne } from '../growth/bagWork.ts'
import { firstRackTaken, rackOffer } from '../growth/gains.ts'
import { equip, setActive, wearExtra } from '../growth/gear.ts'
import { isPond, rollDrops } from '../growth/loot.ts'
import { wearRattle, wearSkill } from '../player/build.ts'
import { rattleRings } from '../save/catalog.ts'
import { canGo, goStage } from '../stage/stage.ts'
import { enterStreet, leaveStreet } from '../street/run.ts'
import { isStreetOpen, streetIn } from '../street/state.ts'
import { landHere } from '../world/land.ts'
import { isPit } from '../world/pits.ts'
import { startAltar } from './altar.ts'
import { isPitCleared } from './pits.ts'
import {
  earnRattle,
  earnSite,
  enrich,
  finishPoi,
  giveItems,
  regionOfPoi,
  requestSave,
  siteLevelsOf,
} from './rewards.ts'
import { type RunState, refreshGear, type UsableRef } from './run.ts'
import { isHolding, nextSocket, seatWedge } from './wedge.ts'

export const rackTaken = ({ rattles, done }: RunState): boolean => firstRackTaken(rattles, done)

/** 시렁의 선택지. 고를 때가 아니면 빈다. 굴의 적이 남았는지는 부르는 쪽이 본다 */
export function offerOf(run: RunState, rack: PoiId): RattleId[] {
  if (isPit(rack)) return run.done.includes(rack) ? [] : rackOffer(run.runSeed, rack, run.rattles)
  if (rack !== FIRST_RACK || !run.done.includes(rack) || rackTaken(run)) return []
  return rackOffer(run.runSeed, rack, run.rattles)
}

/** 굴의 시렁은 그 굴의 적을 모두 쓰러뜨려야 쓴다 */
const isRackOpen = ({ state, world }: SimContext, rack: PoiId): boolean =>
  !isPit(rack) || (!!world.land && !!state.land && isPitCleared(world.land, state.land, rack))

/** 지금 쓸 수 있는 것인가. 다 쓴 것은 없는 것과 같다 */
function kindOf(
  ctx: SimContext,
  run: RunState,
  { kind, poi }: UsableDef,
): UsableRef['kind'] | null {
  switch (kind) {
    case 'bell':
      return landHere(ctx.state)?.rung.includes(poi) ? 'bellService' : 'bell'
    case 'chest':
      return (streetIn(run) ?? run).chests.includes(poi) ? null : 'chest'
    case 'vat':
      return run.vats[poi] > 0 ? null : 'vat'
    case 'altar':
      return (run.echo?.sites ?? run.done).includes(poi) || run.altar ? null : 'altar'
    case 'rack':
      return isRackOpen(ctx, poi) && offerOf(run, poi).length > 0 ? 'rack' : null
    case 'plate':
    case 'npc':
    case 'delve':
    case 'streetExit':
      return kind
    case 'stageExit': {
      const next = nextStage(run.stage.now)
      return next && canGo(run, next) ? 'stageExit' : null
    }
    case 'street':
      return isStreetOpen(run, ctx.state.land?.beaten.length ?? 0) ? 'street' : null
    case 'board':
      // 첫 곁종을 울리면 열린다
      return run.quests ? 'board' : null
  }
}

type Found = UsableRef & { at: Vec2 & { radius: number } }

/** 다음 쐐기를 끼울 받침. 들고 있을 때만 쓴다. 쐐기문 종의 지점에 딸린 것으로 친다 */
function socketOf({ state, world }: SimContext, run: RunState): Found | null {
  if (!state.land || run.wedge.seated || !isHolding(state.land.beaten, run.wedgesDriven))
    return null
  const at = world.land && nextSocket(world.land.layout, state.land.beaten, run)
  return at
    ? { kind: 'wedge', poi: STAGES[run.stage.now].village, at: { ...at, radius: WEDGE.radius } }
    : null
}

/** 굴 안의 것: 깬 뒤의 상자와 나가는 자리 */
function findInDelve({ state }: SimContext, delve: DelveState): Found | null {
  const { player } = state
  const poi = gateDefOf(delve.gate).bell
  const all: Found[] = [
    ...delve.chests
      .filter(({ open }) => !open)
      .map(({ x, z }) => ({ kind: 'delveChest' as const, poi, at: { x, z, radius: 0.7 } })),
    ...exitsOf(delve).map((at) => ({
      ...{ kind: 'delveExit' as const, poi, at: { ...at, radius: 0.6 } },
    })),
  ]
  const near = all.filter(({ at }) => distance(player, at) - at.radius <= USE.reach)
  const cursor = player.aim ?? player
  return near.reduce<Found | null>(
    (found, each) =>
      !found || distance(cursor, each.at) < distance(cursor, found.at) ? each : found,
    null,
  )
}

/** 2 m 안의 것 가운데 커서에 가장 가까운 것 */
function findUsable(ctx: SimContext, run: RunState): Found | null {
  if (run.delve) return findInDelve(ctx, run.delve)
  const { player } = ctx.state
  const cursor = player.aim ?? player
  let found: Found | null = null
  let nearest = Number.POSITIVE_INFINITY
  for (const at of ctx.world.land?.layout.usables ?? []) {
    if (distance(player, at) - at.radius > USE.reach) continue
    const away = distance(cursor, at)
    if (away >= nearest) continue
    const kind = kindOf(ctx, run, at)
    if (!kind) continue
    nearest = away
    found = { kind, poi: at.poi, ...(at.npc && { npc: at.npc }), at }
  }
  const socket = socketOf(ctx, run)
  if (socket && distance(player, socket.at) - WEDGE.radius <= USE.reach) {
    if (distance(cursor, socket.at) < nearest) found = socket
  }
  return found
}

/** 안전하지 못하게 하는 가장 가까운 적. 방금 치거나 맞은 것뿐이면 null이다 */
function blockerOf({ state: { player, enemies } }: SimContext): EntityRef | null {
  let found: EntityRef | null = null
  let nearest: number = SAFE.distance
  enemies.items.forEach((enemy, index) => {
    if (!enemy.isTarget || !enemy.aware || distance(enemy, player) > nearest) return
    nearest = distance(enemy, player)
    found = { index, gen: enemy.gen }
  })
  return found
}

/** 6단계. 담글 적이 없을 때 F가 여기로 온다. 쓸 것이 없으면 아무 일도 없다 */
export function interact(ctx: SimContext): boolean {
  const { run, safe } = ctx.state
  if (!run || hasQuenchTarget(ctx)) return false
  const target = findUsable(ctx, run)
  if (!target) return false
  if (!safe) {
    ctx.emit({ type: 'useDenied', intent: 'use', reason: 'locked', blocker: blockerOf(ctx) })
    return false
  }
  const { kind, poi, npc, at } = target
  const { x, z } = at
  switch (kind) {
    case 'bell':
      ringBell(ctx, run, poi, at)
      break
    case 'bellService':
      fillFlask(ctx)
      // 거리의 종은 골짜기로 돌아갈 자리가 아니다
      if (!streetIn(run)) run.lastTouched = poi
      ctx.emit({ type: 'bellServiceOpened', bell: poi, x, z })
      requestSave(ctx, run, 'bell')
      break
    case 'vat':
      drawVat(ctx, run, poi, at)
      break
    case 'chest':
      openChest(ctx, run, poi, at)
      break
    case 'altar':
      startAltar(ctx, run, poi)
      break
    case 'wedge':
      seatWedge(ctx, run, at)
      break
    case 'rack':
      ctx.emit({ type: 'rackOpened', rack: poi, x, z })
      break
    case 'plate':
      readPlate(ctx, run, poi, at)
      break
    case 'npc':
      if (!npc) break
      ctx.emit({ type: 'npcMet', npc, x, z })
      if (isTrader(npc)) takeGift(ctx, run)
      break
    case 'delve': {
      const gate = gateHere(ctx.state)
      if (gate) ctx.emit({ type: 'delveOpened', gate, x, z })
      break
    }
    case 'board':
      ctx.emit({ type: 'boardOpened', x, z })
      break
    case 'street':
      enterStreet(ctx, run)
      break
    case 'streetExit':
      leaveStreet(ctx, run)
      break
    case 'stageExit': {
      const next = nextStage(run.stage.now)
      if (next) goStage(ctx, run, { type: 'goStage', to: next })
      break
    }
    case 'delveChest':
      if (run.delve) openDelveChest(ctx, run, run.delve, at)
      break
    case 'delveExit':
      leaveDelve(ctx, run)
      break
  }
  return true
}

function fillFlask({ state: { player } }: SimContext): void {
  player.flask.charges = player.flask.max
}

/** 처음 읽을 때만 경험치를 준다(03의 5.2절). 읽은 비문도 다시 읽는다 */
function readPlate(ctx: SimContext, run: RunState, plate: PoiId, at: Readonly<Vec2>): void {
  ctx.emit({ type: 'plateRead', plate, x: at.x, z: at.z })
  const street = streetIn(run)
  if (street ? street.read : run.done.includes(plate)) return
  if (street) street.read = true
  finishPoi(ctx, run, plate, at)
  earnSite(ctx, run, 'plate', plate)
  requestSave(ctx, run, 'plate')
}

/** 이번에 연 것이 못골에서 처음 연 상자인가 */
const isFirstPondChest = (ctx: SimContext, run: RunState): boolean =>
  run.chests.filter((each) => isPond(siteLevelsOf(ctx, each).chest)).length === 1

/** 장비를 가방에 넣고 못물병을 채운 뒤에 저장한다. 앞서 저장하면 열린 상자만 남는다 */
function openChest(ctx: SimContext, run: RunState, chest: PoiId, at: Readonly<Vec2>): void {
  const { rng, player } = ctx.state
  const { flask } = player
  addSorted((streetIn(run) ?? run).chests, chest)
  ctx.emit({ type: 'chestOpened', chest, x: at.x, z: at.z })
  // 굴은 시렁에서 골라야 끝난다
  if (isPit(chest)) addSorted(run.found, chest)
  else finishPoi(ctx, run, chest, at)
  const itemLevel = siteLevelsOf(ctx, chest).chest
  const region = regionOfPoi(ctx, chest)
  const items = rollDrops(rng.loot, 'chest', itemLevel, tierOf(ctx.state))
  giveItems(ctx, run, enrich(ctx, run, 'chest', items, itemLevel, region), at)
  // 못골의 첫 상자는 새 부위 하나를 보여 준다(spec/growth.md의 2.2절). 레벨이 고정된 지역이 못골이다
  if (isPond(itemLevel) && isFirstPondChest(ctx, run)) {
    giveItems(ctx, run, [{ slot: 'slot.boots', tier: 'blackIron', itemLevel, affixes: [] }], at)
  }
  if (flask.charges < flask.max) {
    flask.charges = Math.min(flask.charges + CHEST_FLASKS, flask.max)
    ctx.emit({ type: 'flaskCharged', left: flask.charges })
  }
  earnSite(ctx, run, 'chest', chest)
  requestSave(ctx, run, 'chest')
}

function ringBell(ctx: SimContext, run: RunState, bell: PoiId, at: Readonly<Vec2>): void {
  const { state, world } = ctx
  const here = landHere(state)
  if (!here || !world.land) return
  const { x, z } = at
  addSorted(here.rung, bell)
  const district = world.land.layout.districts.find((each) => each.bell === bell)?.id ?? null
  if (district) run.districts[district] = state.tick
  if (!streetIn(run)) run.lastTouched = bell
  run.boilUnlocked = true
  fillFlask(ctx)
  ctx.emit({ type: 'bellRung', bell, district, x, z })
  finishPoi(ctx, run, bell, at)
  earnSite(ctx, run, 'sideBell', bell)
  requestSave(ctx, run, 'bell')
}

function drawVat(ctx: SimContext, run: RunState, vat: PoiId, at: Readonly<Vec2>): void {
  const { player } = ctx.state
  const medium = ctx.world.land?.layout.pois.find(({ id }) => id === vat)?.medium
  if (!medium) throw new Error(`매질이 없는 담금통이다: ${vat}`)
  run.vats[vat] = USE.vatRefillTicks
  ctx.emit({ type: 'vatUsed', vat, medium, x: at.x, z: at.z })
  gainTemper(ctx, MEDIUMS[medium].temper, 3)
  player.flask.charges = Math.min(player.flask.charges + 1, player.flask.max)
  if (!run.done.includes(vat)) finishPoi(ctx, run, vat, at)
}

// ── 틱마다 ──

/** 14단계. 담금통이 차고, 울린 곁종에 닿고, 새 지점이 보인다 */
export function tickPlaces(ctx: SimContext, run: RunState): void {
  const { land } = ctx.world
  const { player } = ctx.state
  if (!land || !ctx.state.land) return
  for (const id of Object.keys(run.vats) as PoiId[]) if (run.vats[id] > 0) run.vats[id] -= 1
  // 거리의 지점은 골짜기의 지도에 적지 않는다
  if (player.health <= 0 || streetIn(run)) return
  for (const { kind, poi, x, z } of land.layout.usables ?? []) {
    if (kind !== 'bell' || run.lastTouched === poi || !ctx.state.land.rung.includes(poi)) continue
    if (distance(player, { x, z }) > USE.touch) continue
    run.lastTouched = poi
    requestSave(ctx, run, 'bell')
  }
  for (const { id, at } of land.layout.pois) {
    if (run.found.includes(id) || !insideWideFrame(player, at)) continue
    addSorted(run.found, id)
    ctx.emit({ type: 'poiFound', poi: id, ...at })
  }
}

/** 15단계. 뷰의 `use`와 `wedgeInHand`를 고친다 */
export function refreshUse(ctx: SimContext, run: RunState): void {
  const target = ctx.state.player.health > 0 && !hasQuenchTarget(ctx) ? findUsable(ctx, run) : null
  if (target) {
    const { at: _, ...use } = target
    run.use = use
  } else run.use = null
  const { land } = ctx.state
  ctx.state.player.wedgeInHand =
    !!land && !run.wedge.seated && isHolding(land.beaten, run.wedgesDriven)
}

// ── 메뉴의 명령. 화면이 막지만 명령도 스스로 본다 ──

// 메뉴는 sim을 멈추므로 3초를 기다리게 하면 열어 둔 동안 풀리지 않는다. 그래서 적만 본다
export const canTidy = ({ state }: SimContext): boolean =>
  !isThreatened(state) && state.player.health > 0
/** 스킬 배치를 바꾸지 못하는 까닭. 도편수와 싸우는 동안에는 아무리 멀어도 바꾸지 못한다(01의 4.5절) */
export const skillLockOf = (state: SimContext['state']): 'boss' | 'foe' | null =>
  state.boss?.fighting ? 'boss' : isThreatened(state) ? 'foe' : null
const isBagIndex = (run: RunState, index: number) =>
  Number.isInteger(index) && index >= 0 && index < run.bag.length

export function equipFrom(ctx: SimContext, run: RunState, index: number): RejectReason | null {
  if (!isBagIndex(run, index)) return 'invalid'
  if (!canTidy(ctx)) return 'unavailable'
  const before = run.bag[index]?.set
  const pieces = before ? setActive(run, before) : 0
  const next = equip(run.equipped, run.bag, index)
  const extra = next ? null : wearExtra(run.growth.worn, run.bag, index)
  if (next) {
    run.equipped = next.equipped
    run.bag = next.bag
  } else if (extra) {
    run.growth.worn = extra.worn
    run.bag = extra.bag
  } else return 'unavailable'
  const { player } = ctx.state
  refreshGear(player, run)
  ctx.emit({ type: 'gearWorn', on: true, x: player.x, z: player.z })
  const now = before ? setActive(run, before) : 0
  if (before && now !== 0 && now > pieces) {
    ctx.emit({ type: 'setCompleted', set: before, pieces: now, x: player.x, z: player.z })
  }
  requestSave(ctx, run, 'gear')
  return null
}

export function salvageFrom(ctx: SimContext, run: RunState, index: number): RejectReason | null {
  return salvageOne(ctx, run, index)
}

/** 싸움 밖이면 어디서나 바꾼다(01의 10절) */
export function equipSkill(
  ctx: SimContext,
  run: RunState,
  slot: SkillSlotIndex,
  skill: SkillId,
): RejectReason | null {
  const { player } = ctx.state
  if (!run.skills.includes(skill) || !player.skills[slot]) return 'unavailable'
  // 가까운 도편수도 `boss`로 알리려고 `canTidy`보다 먼저 본다
  if (skillLockOf(ctx.state) === 'boss') return 'boss'
  if (!canTidy(ctx)) return 'unavailable'
  if (player.skills[slot].id === skill) return null
  wearSkill(player, slot, skill)
  requestSave(ctx, run, 'skill')
  return null
}

/** 그 지점의 것을 F로 쓸 수 있는 거리에 있는가 */
const isAt = (
  { state, world }: Pick<SimContext, 'state' | 'world'>,
  kind: UsableDef['kind'],
  poi?: PoiId,
): boolean =>
  // 굴의 좌표는 골짜기와 겹친다. 굴 안에서는 종도 사람도 곁에 없다
  !state.run?.delve &&
  (world.land?.layout.usables ?? []).some(
    (each) =>
      each.kind === kind &&
      (poi === undefined ? landHere(state)?.rung.includes(each.poi) : each.poi === poi) &&
      distance(state.player, each) - each.radius <= USE.reach,
  )

type Place = Pick<SimContext, 'state' | 'world'>

/** 울린 곁종 곁이다. 다시 나누기와 문양 다시 고르기가 읽는다 */
export const atBell = (ctx: Place): boolean => isAt(ctx, 'bell')

/** 그 일을 하는 마을 사람에게 F로 말을 걸 수 있는 거리에 있는가 */
export const atNpc = ({ state, world }: Place, ...services: NpcService[]): boolean =>
  !state.run?.delve &&
  (world.land?.layout.usables ?? []).some(
    ({ npc, radius, ...at }) =>
      npc !== undefined &&
      distance(state.player, at) - radius <= USE.reach &&
      NPCS.some(({ id, service }) => id === npc && services.includes(service)),
  )
/** 의뢰판 곁 */
export const atBoard = (ctx: Place): boolean => isAt(ctx, 'board')
/** 벼림, 물건 만들기, 방울. 대장장이 곁도 울린 곁종 곁으로 친다 */
export const atForge = (ctx: Place): boolean => atBell(ctx) || atNpc(ctx, 'smith')
/** 보관함. 보관지기 곁도 울린 곁종 곁으로 친다 */
export const atStash = (ctx: Place): boolean => atBell(ctx) || atNpc(ctx, 'keeper')

export function takeRattle(
  ctx: SimContext,
  run: RunState,
  rack: PoiId,
  rattle: RattleId,
): RejectReason | null {
  if (!canTidy(ctx) || !isAt(ctx, 'rack', rack) || !isRackOpen(ctx, rack)) return 'unavailable'
  if (!offerOf(run, rack).includes(rattle)) return 'unavailable'
  earnRattle(ctx, run, rattle)
  if (isPit(rack)) finishPoi(ctx, run, rack, ctx.state.player)
  requestSave(ctx, run, 'rattle')
  return null
}

/** 울린 곁종이나 대장장이 곁에서만, 가진 방울을 쓸 수 있는 고리에 단다 */
export function wearAtBell(
  ctx: SimContext,
  run: RunState,
  ring: number,
  rattle: RattleId | null,
): RejectReason | null {
  if (ring >= rattleRings(run.wedgesDriven)) return 'unavailable'
  if (rattle !== null && !run.rattles.includes(rattle)) return 'unavailable'
  if (!canTidy(ctx) || !atForge(ctx)) return 'unavailable'
  const { player } = ctx.state
  wearRattle(player, ring, rattle, run)
  ctx.emit({ type: 'gearWorn', on: rattle !== null, x: player.x, z: player.z })
  requestSave(ctx, run, 'rattle')
  return null
}
