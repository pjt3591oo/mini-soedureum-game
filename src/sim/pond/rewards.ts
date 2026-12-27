// 얻는 것(01의 11·12절): 경험치, 쇳조각, 바닥의 장비와 줍기. 저장할 때를 알리는 것도 여기 있다.

import { isReadyBoss } from '../../data/bosses.ts'
import { DELVE_GATES } from '../../data/delve.ts'
import type { DropSource } from '../../data/drops.ts'
import { SITE_CHESTS } from '../../data/echo.ts'
import { isElite, MINOR } from '../../data/enemies.ts'
import { REGION_MATERIALS } from '../../data/goods.ts'
import { salvageOf } from '../../data/items.ts'
import {
  LEVEL_MAX,
  paceMul,
  REWARD_GRADES,
  type RewardSite,
  scrapOf,
  xpOf,
} from '../../data/levels.ts'
import { PASSIVES } from '../../data/passives.ts'
import { DROP, SAVE_EVERY_TICKS } from '../../data/places.ts'
import { SALVAGE_SCALES } from '../../data/reforge.ts'
import { STREET_LOOT } from '../../data/street.ts'
import { CHUNK_SIZE } from '../../shared/constants.ts'
import type { UniqueId } from '../../shared/growthIds.ts'
import type { PoiId, RattleId, RegionId } from '../../shared/ids.ts'
import { distance, TAU } from '../../shared/math.ts'
import { nextInt } from '../../shared/rng.ts'
import { STREET_REGION } from '../../shared/street.ts'
import type { DeepReadonly, Item, SaveReason, Vec2 } from '../../shared/types.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { addSorted } from '../ai/wake.ts'
import type { SimContext } from '../context.ts'
import { gainMastery, masteryScrap, reachMore } from '../echo/mastery.ts'
import { addSite, countEchoKill, noteNamed, tierOf } from '../echo/tier.ts'
import { lootLevel, lootTier } from '../endless/build.ts'
import { noteFound, piecesOf } from '../growth/found.ts'
import { gainRattle } from '../growth/gains.ts'
import { type Bag, isBetter, meltsOnPickup, stow } from '../growth/gear.ts'
import { gainGoods } from '../growth/goodsWork.ts'
import { gainXp } from '../growth/level.ts'
import {
  isPond,
  rewardKill,
  rollBonus,
  rollDrops,
  rollGoods,
  siteXp,
  temperItems,
} from '../growth/loot.ts'
import { rollSet, type SetRoll } from '../growth/setPool.ts'
import { markDrop } from '../growth/sift.ts'
import { passiveRank } from '../growth/state.ts'
import { wearRattle } from '../player/build.ts'
import { stashesDrops } from '../quests/state.ts'
import { streetIn } from '../street/state.ts'
import { placeBody } from '../world/collide.ts'
import { insidePolygon } from '../world/geometry.ts'
import { chunkAt } from '../world/packs.ts'
import { siteLevels } from '../world/progress.ts'
import { type DropState, type RunState, refreshGear } from './run.ts'
import { countKill, spreeOf } from './spree.ts'

/** 드롭이 차지하는 반경(m). 벽 속에 놓이지 않게만 한다 */
const DROP_RADIUS = 0.3
/** 여럿이 한자리에서 나올 때 가운데에서 벌리는 거리(m) */
const DROP_SPREAD = 1.1

const here = ({ state: { player } }: SimContext) => ({ x: player.x, z: player.z })

export function requestSave(ctx: SimContext, run: RunState, reason: SaveReason): void {
  // 종의 혀와 싸우는 동안과 엔딩에는 저장하지 않는다(06의 12.3절). 칸이 직전 상태로 남는다
  const { boss, ending } = ctx.state
  if (ending || (boss?.boss === 'boss.bellTongue' && boss.fighting)) return
  run.sinceSave = 0
  ctx.emit({ type: 'saveRequested', reason, ...here(ctx) })
}

/** 지점을 끝낸 것으로 적는다. 끝낸 곳은 본 곳이다 */
export function finishPoi(ctx: SimContext, run: RunState, poi: PoiId, at: Readonly<Vec2>): void {
  // 거리의 지점은 거리의 기록에만 남는다. 골짜기의 지도와 셈에 들지 않는다
  if (!streetIn(run)) {
    addSorted(run.found, poi)
    addSorted(run.done, poi)
  }
  ctx.emit({ type: 'poiDone', poi, x: at.x, z: at.z })
}

export function earnXp(ctx: SimContext, run: RunState, amount: number): void {
  const { player } = ctx.state
  if (run.ending.seen && player.level >= LEVEL_MAX) {
    earnMastery(ctx, run, amount)
    return
  }
  const { level, xp, reached } = gainXp({ level: player.level, xp: run.xp }, amount)
  run.xp = xp
  if (reached.length === 0) return
  player.level = level
  refreshGear(player, run)
  for (const each of reached) ctx.emit({ type: 'levelUp', level: each, ...here(ctx) })
  requestSave(ctx, run, 'level')
}

/** 최고 레벨 뒤의 경험치. 점수가 다 찼으면 단마다 쇳조각이다. 저장은 다음 저장에 함께 실린다 */
function earnMastery(ctx: SimContext, run: RunState, amount: number): void {
  const { mastery, ranked, scrapped } = gainMastery(run.growth.mastery, amount)
  run.growth.mastery = mastery
  for (const rank of ranked) {
    ctx.emit({ type: 'masteryGained', rank, point: true, scrap: 0, ...here(ctx) })
  }
  if (scrapped === 0) return
  const scrap = masteryScrap(scrapped)
  earnScrap(ctx, run, scrap)
  ctx.emit({ type: 'masteryGained', rank: mastery.rank, point: false, scrap, ...here(ctx) })
}

export function earnScrap(ctx: SimContext, run: RunState, amount: number): void {
  if (amount === 0) return
  run.scrap += amount
  ctx.emit({ type: 'scrapGained', amount, ...here(ctx) })
}

/** 1회성 지점의 경험치 */
export const earnSite = (ctx: SimContext, run: RunState, site: RewardSite, poi: PoiId): void =>
  earnXp(ctx, run, siteXp(site, siteLevelsOf(ctx, poi).xp))

export function siteLevelsOf({ state, world }: SimContext, poi: PoiId) {
  if (!state.land || !world.land) throw new Error('땅이 없는 월드에는 지점이 없다')
  const { land, player } = state
  return siteLevels(world.land.layout, poi, land.beaten.length, player.level, tierOf(state))
}

/** 방울을 얻는다. 쓸 수 있는 고리가 비어 있으면 바로 단다. 부르는 쪽이 저장을 부른다 */
export function earnRattle(ctx: SimContext, run: RunState, id: RattleId): void {
  const { player } = ctx.state
  const { owned, worn } = gainRattle(
    { owned: run.rattles, worn: player.rings },
    id,
    run.wedgesDriven,
  )
  run.rattles = owned
  const ring = worn.indexOf(id)
  if (ring >= 0) wearRattle(player, ring, id, run)
  ctx.emit({ type: 'rattleGained', id, equipped: ring >= 0, ...here(ctx) })
}

/** 처치의 경험치. 몰아치기의 단만큼 더하고, 이야기보다 앞선 만큼 던다. 쇳조각은 그대로다. 적어도 1이다 */
function earnKillXp(ctx: SimContext, run: RunState, xp: number): void {
  const { player, land } = ctx.state
  const pace = run.echo ? 1 : paceMul(player.level, land?.beaten.length ?? 0)
  earnXp(ctx, run, Math.max(Math.round(xp * (1 + spreeOf(run).xp) * pace), 1))
}

/** 처치 하나의 보상. 13단계가 풀의 번호 순으로 부른다. 이미 보상을 준 파도의 자리면 `paid`다 */
export function payKill(ctx: SimContext, run: RunState, enemy: EnemyState, paid: boolean): void {
  const { player, rng } = ctx.state
  const { gear } = player
  countKill(ctx, run, enemy)
  run.kills += 1
  countEchoKill(run)
  if (gear && player.health > 0) {
    player.health = Math.min(player.health + gear.healOnKill, player.healthMax)
  }
  if (paid) return
  // 졸개는 넷에 하나꼴로 온전한 보상을 준다. 바닥이 자잘한 것으로 덮이지 않는다
  if (enemy.minor && nextInt(rng.loot, MINOR.rewardOneIn) !== 0) return
  const { id, elite, x, z } = enemy
  if (isReadyBoss(id)) return
  const level = lootLevel(ctx.state, enemy.level)
  const tier = lootTier(ctx.state, tierOf(ctx.state))
  const kill = { id, level, elite: isElite({ id, elite }), tier }
  const { xp, scrap, items } = rewardKill(rng.loot, kill, gear?.scrapGain ?? 0)
  earnKillXp(ctx, run, xp)
  earnScrap(ctx, run, scrap)
  const source = kill.elite ? 'elite' : 'common'
  dropItems(ctx, run, enrich(ctx, run, source, items, level, regionAt(ctx, { x, z })), { x, z })
}

/** 가진 이름쇠. 낀 것, 가방, 보관함을 본다 */
export const uniquesOf = ({ equipped, bag, growth }: DeepReadonly<RunState>): UniqueId[] =>
  [...Object.values(equipped), ...bag, ...Object.values(growth.worn), ...growth.stash].flatMap(
    (item) => (item?.unique ? [item.unique] : []),
  )

/** 자리의 지역. 월드의 지역 칸처럼 원이 다각형보다 먼저고, 겹치면 뒤의 것이다 */
export function regionAt({ state, world }: SimContext, at: Readonly<Vec2>): RegionId | null {
  // 굴의 적은 입구가 있는 지역의 재료를 준다
  const gate = state.run?.delve?.gate
  if (gate) return DELVE_GATES.find(({ id }) => id === gate)?.region ?? null
  let found: RegionId | null = null
  for (const { id, area } of world.land?.layout.regions ?? []) {
    if ('polygon' in area) {
      if (insidePolygon(at.x, at.z, area.polygon)) found = id
    } else if (distance(area.circle, at) <= area.radius) return id
  }
  return found
}
export const regionOfPoi = ({ world }: SimContext, poi: PoiId): RegionId | null =>
  world.land?.layout.pois.find(({ id }) => id === poi)?.region ?? null

/** 옛 뽑기가 끝난 뒤의 새 뽑기. 담금강과 이름쇠를 더한 장비를 돌려주고, 재료와 물건은 곧바로 넣는다 */
export function enrich(
  ctx: SimContext,
  run: RunState,
  source: DropSource,
  items: readonly Item[],
  itemLevel: number,
  region: RegionId | null,
): Item[] {
  const { rng, land } = ctx.state
  const tier = lootTier(ctx.state, tierOf(ctx.state))
  const more = temperItems(rng.loot, source, items, tier)
  const beaten = land?.beaten ?? []
  const named = rollBonus(rng.loot, source, itemLevel, uniquesOf(run), beaten, {
    ...{ job: run.job, tier },
  })
  noteNamed(run, named?.unique)
  const isStreet = region === STREET_REGION
  // 거리의 적은 골짜기의 재료를 두루 지닌다
  const local = isStreet ? REGION_MATERIALS[nextInt(rng.loot, REGION_MATERIALS.length)][0] : region
  gainGoods(ctx, run, rollGoods(rng.loot, source, local, isPond(itemLevel)))
  const piece = rollSet(rng.loot, source, itemLevel, setRollOf(ctx, run))
  const found = [...more, ...(named ? [named] : []), ...(piece ? [piece] : [])]
  return isStreet ? [...found, ...rollStreet(ctx, run, source, itemLevel, found)] : found
}

/** 거리에서는 이름쇠와 벌을 한 번 더 굴린다. 이미 이번에 나온 이름은 가진 것으로 친다 */
function rollStreet(
  ctx: SimContext,
  run: RunState,
  source: DropSource,
  itemLevel: number,
  found: readonly Item[],
): Item[] {
  const { rng, land } = ctx.state
  if (nextInt(rng.loot, 100) >= STREET_LOOT[source].chance) return []
  const owned = [...uniquesOf(run), ...found.flatMap(({ unique }) => (unique ? [unique] : []))]
  const named = rollBonus(rng.loot, source, itemLevel, owned, land?.beaten ?? [], {
    ...{ job: run.job, tier: tierOf(ctx.state) },
  })
  noteNamed(run, named?.unique)
  const piece = rollSet(rng.loot, source, itemLevel, setRollOf(ctx, run))
  return [...(named ? [named] : []), ...(piece ? [piece] : [])]
}

/** 벌을 뽑을 때 보는 것 */
export const setRollOf = ({ state }: SimContext, run: RunState): SetRoll => ({
  ...{ job: run.job, tier: lootTier(state, tierOf(state)), beaten: state.land?.beaten.length ?? 0 },
  owned: piecesOf(run),
})

/** 되울림에서 이미 얻은 제단의 스킬이나 굴의 방울을 갈음한다. 한 단계에 한 번이다 */
export function paySite(ctx: SimContext, run: RunState, poi: PoiId, at: Readonly<Vec2>): void {
  const { echo } = run
  if (!echo || echo.sites.includes(poi)) return
  addSite(echo, poi)
  const itemLevel = siteLevelsOf(ctx, poi).chest
  const { loot } = ctx.state.rng
  const region = regionOfPoi(ctx, poi)
  for (let i = 0; i < SITE_CHESTS; i++) {
    const items = rollDrops(loot, 'chest', itemLevel, echo.tier)
    giveItems(ctx, run, enrich(ctx, run, 'chest', items, itemLevel, region), at)
  }
  ctx.emit({ type: 'echoSitePaid', poi, x: at.x, z: at.z })
  requestSave(ctx, run, 'echo')
}

/** 낮은 등급부터 */
const TIER_ORDER: readonly Item['tier'][] = [
  ...(['blackIron', 'redCopper', 'brass', 'quenchSteel', 'named'] as const),
]

/** 바닥에서 밀려나는 차례. 벌은 담금강과 이름쇠 사이다 */
const orderOf = ({ tier, set }: DeepReadonly<Item>): number =>
  TIER_ORDER.indexOf(tier) + (set ? 0.5 : 0)

/** 가장 아깝지 않은 칸. 잠그지 않은 것 가운데 등급이 가장 낮고, 같으면 레벨이 낮은 것이다. 벌과 이름쇠는 고르지 않는다 */
function cheapestIn(box: Bag): number {
  const worth = (item: Bag[number]) => {
    if (!item || item.locked || item.set || item.tier === 'named') return Number.POSITIVE_INFINITY
    return TIER_ORDER.indexOf(item.tier) * 100 + item.itemLevel
  }
  const least = Math.min(...box.map(worth))
  return least === Number.POSITIVE_INFINITY ? -1 : box.findIndex((item) => worth(item) === least)
}

/**
 * 다시 얻기 어려운 장비를 준다. 가방, 보관함의 차례로 자리를 찾는다. 바닥에 두면 떠날 때 사라지므로, 둘 다 찼으면
 * 가방에서(없으면 보관함에서) 가장 낮은 것 하나를 녹이고 그 칸에 넣는다. 녹일 것도 없으면 제가 쇳조각이 된다
 */
export function giveKept(ctx: SimContext, run: RunState, item: Item, at: Readonly<Vec2>): void {
  if (stowItems(ctx, run, [item], at).length === 0) return
  const { growth } = run
  if (!growth.stash.includes(null)) {
    const [inBag, inStash] = [cheapestIn(run.bag), cheapestIn(growth.stash)]
    const old = inBag >= 0 ? run.bag[inBag] : inStash >= 0 ? growth.stash[inStash] : item
    if (inBag >= 0) run.bag = run.bag.with(inBag, null)
    else if (inStash >= 0) growth.stash = growth.stash.with(inStash, null)
    ctx.emit({ type: 'bagFull', ...here(ctx) })
    if (old) {
      earnScrap(ctx, run, salvageOf(old.tier, old.itemLevel))
      const scales = SALVAGE_SCALES[old.tier]
      if (scales > 0) gainGoods(ctx, run, [{ good: 'material.ironScale', count: scales }])
    }
    if (old === item || stowItems(ctx, run, [item], at).length === 0) return
  }
  const stash = stow(growth.stash, item)
  if (!stash) return
  growth.stash = stash
  run.itemsTaken += 1
  noteFound(ctx, run, item)
  ctx.emit({ type: 'lootTaken', drop: null, item, ...at })
}

/** 나방 떼의 보상. 직접 죽인 수만큼이고 장비는 없다. 땔감 떼는 주지 않는다. 처치 회복과 처치 수도 세지 않는다 */
export function paySwarm(ctx: SimContext, run: RunState, enemy: EnemyState, paid: boolean): void {
  const { level, fuel, slain = 0 } = enemy
  if (paid || fuel || slain === 0) return
  const grade = slain * REWARD_GRADES['enemy.sootMoths']
  earnKillXp(ctx, run, xpOf(level, grade))
  earnScrap(ctx, run, scrapOf(level, grade))
}

interface Melted {
  scrap: number
  scales: number
}

/** 장비 하나를 가방에 넣는다. 줍자마자 분해할 것이면 `melted`에 더한다. 자리가 없으면 false다 */
function takeItem(run: RunState, item: DeepReadonly<Item>, melted: Melted): boolean {
  if (meltsOnPickup(run, item)) {
    melted.scrap += salvageOf(item.tier, item.itemLevel)
    melted.scales += SALVAGE_SCALES[item.tier]
  } else {
    const bag = stow(run.bag, item)
    if (!bag) return false
    run.bag = bag
  }
  run.itemsTaken += 1
  return true
}

/** 한꺼번에 준다. 여럿을 주워도 알림은 하나다 */
function payMelted(ctx: SimContext, run: RunState, { scrap, scales }: Melted): void {
  earnScrap(ctx, run, scrap)
  if (scales > 0) gainGoods(ctx, run, [{ good: 'material.ironScale', count: scales }])
}

/** 장비를 곧바로 가방에 넣고, 자리가 없어 넣지 못한 것을 돌려준다 */
export function stowItems(
  ctx: SimContext,
  run: RunState,
  items: readonly Item[],
  { x, z }: Readonly<Vec2>,
): Item[] {
  const melted = { scrap: 0, scales: 0 }
  const left = items.filter((item) => {
    const better = isBetter(run, item) && { better: true as const }
    if (!takeItem(run, item, melted)) return true
    ctx.emit({ type: 'lootTaken', drop: null, item, ...better, x, z })
    noteFound(ctx, run, item)
    return false
  })
  payMelted(ctx, run, melted)
  return left
}

/** 장비를 곧바로 가방에 넣는다. 저장과 겹쳐도 사라지지 않는다. 자리가 없는 것만 `at`의 둘레에 떨어뜨린다 */
export function giveItems(
  ctx: SimContext,
  run: RunState,
  items: readonly Item[],
  at: Readonly<Vec2>,
): void {
  const rest = stowItems(ctx, run, items, at)
  if (rest.length === 0) return
  dropItems(ctx, run, rest, at)
  if (!run.bagBlocked) ctx.emit({ type: 'bagFull', ...here(ctx) })
  run.bagBlocked = true
}

/** 장비를 바닥에 놓는다. 여럿이면 둘레에 벌린다 */
export function dropItems(
  ctx: SimContext,
  run: RunState,
  items: readonly Item[],
  at: Readonly<Vec2>,
): void {
  items.forEach((item, i) => {
    const index = takeSlot(run, item)
    if (index < 0) return
    const turn = (i / items.length) * TAU
    const away = items.length > 1 ? DROP_SPREAD : 0
    const spot = { x: at.x + away * Math.cos(turn), z: at.z + away * Math.sin(turn) }
    placeBody(ctx.world, spot, DROP_RADIUS)
    const drop = run.drops.items[index]
    const { x, z } = spot
    const y = ctx.world.land?.heightAt(x, z) ?? 0
    Object.assign(drop, { item, full: false, age: 0, x, y, z, px: x, py: y, pz: z })
    markDrop(run, drop)
    const { better, hidden, gen } = drop
    ctx.emit({
      ...{ type: 'lootDropped', drop: { index, gen }, tier: item.tier, x, z },
      ...(item.set && { set: item.set }),
      ...(better && { better }),
      ...(hidden && { hidden }),
    })
  })
}

/** 빈 칸. 가득 찼으면 등급이 가장 낮은 것 가운데 가장 오래된 것을 지운다. 새것이 그보다 낮으면 놓지 않고 -1이다 */
function takeSlot({ drops }: RunState, item: Item): number {
  const free = drops.acquire()
  if (free >= 0) return free
  const rank = (drop: DropState) => orderOf(drop.item)
  const out = drops.items.reduce((found, each) => {
    const lower = rank(each) - rank(found)
    return lower < 0 || (lower === 0 && each.age > found.age) ? each : found
  })
  if (orderOf(item) < rank(out)) return -1
  drops.release(drops.items.indexOf(out))
  return drops.acquire()
}

/** 14단계. `DROP.reach` 안으로 걸어가면 줍는다. 가방이 가득 차면 바닥에 남는다 */
export function tickDrops(ctx: SimContext, run: RunState): void {
  const { player } = ctx.state
  const { land } = ctx.world
  // 굴에는 청크가 없다. 놓인 것은 나갈 때까지 남는다
  const row = land ? land.layout.size / CHUNK_SIZE : 0
  const chunk = land ? chunkAt(land.layout, player) : 0
  const isFar = (drop: DropState) => {
    if (!land) return false
    const own = chunkAt(land.layout, drop)
    const columns = Math.abs((own % row) - (chunk % row))
    const rows = Math.abs(Math.floor(own / row) - Math.floor(chunk / row))
    return Math.max(columns, rows) > DROP.chunks
  }
  let blocked = false
  const melted = { scrap: 0, scales: 0 }
  const reach =
    DROP.reach +
    PASSIVES.longArmReach[passiveRank(run, 'passive.longArm')] +
    reachMore(run.growth.mastery)
  run.drops.items.forEach((drop, index) => {
    if (!drop.alive) return
    if (isFar(drop)) {
      run.drops.release(index)
      return
    }
    drop.age += 1
    markDrop(run, drop)
    const isOver = !run.bag.includes(null) && !meltsOnPickup(run, drop.item)
    // 보관지기의 부탁을 다 들었으면 넘치는 것은 보관함으로 간다
    const toStash = isOver && stashesDrops(run) && run.growth.stash.includes(null)
    drop.full = isOver && !toStash
    if (drop.age < DROP.settleTicks || player.health <= 0) return
    if (distance(drop, player) > reach) return
    if (toStash) {
      run.growth.stash = stow(run.growth.stash, drop.item) ?? run.growth.stash
      run.itemsTaken += 1
    } else if (!takeItem(run, drop.item, melted)) {
      blocked = true
      return
    }
    const { item, gen, x, z, better } = drop
    run.drops.release(index)
    ctx.emit({
      ...{ type: 'lootTaken', drop: { index, gen }, item, x, z },
      ...(better && { better }),
    })
    noteFound(ctx, run, item)
  })
  payMelted(ctx, run, melted)
  if (blocked && !run.bagBlocked) ctx.emit({ type: 'bagFull', ...here(ctx) })
  // 가득 찬 채로 물러났다 다시 와도 알리지 않는다. 자리가 나야 다시 알린다
  run.bagBlocked = run.bagBlocked ? !run.bag.includes(null) : blocked
}

/** 안전 상태의 저장(06의 12.3절). 60초가 지난 뒤 처음 안전한 틱에 한다 */
export function tickAutosave(ctx: SimContext, run: RunState): void {
  run.sinceSave += 1
  if (run.sinceSave >= SAVE_EVERY_TICKS && ctx.state.safe && ctx.state.player.health > 0) {
    requestSave(ctx, run, 'periodic')
  }
}
