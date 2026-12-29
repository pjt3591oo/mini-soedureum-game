// 회차에 쌓이는 것(06의 12.1절). 저장에 들어가는 것과, 불러오면 처음으로 돌아가는 것이 함께 있다.
// 전투 방에는 이 상태가 없다.

import { PASSIVES } from '../../data/passives.ts'
import { DROP, USE } from '../../data/places.ts'
import { BOIL } from '../../data/player.ts'
import { ORBS } from '../../data/spree.ts'
import { UNIQUE } from '../../data/uniques.ts'
import type { WorldLayout } from '../../data/world/worldDef.ts'
import type { EchoSave } from '../../shared/echo.ts'
import type { GoalsSave } from '../../shared/goals.ts'
import type {
  DistrictId,
  EngravingId,
  ForemanId,
  NpcId,
  PoiId,
  RattleId,
  SkillId,
} from '../../shared/ids.ts'
import { DEFAULT_JOB, type JobId } from '../../shared/jobs.ts'
import type { StageId, StageSave } from '../../shared/stages.ts'
import type { DeepReadonly, EntityRef, Item, Vec2 } from '../../shared/types.ts'
import type { DelveLog, DelveState } from '../delve/state.ts'
import { withMastery } from '../echo/mastery.ts'
import { withBlessings } from '../endless/build.ts'
import type { FieldEventState } from '../events/state.ts'
import { copyGoals, packGoals } from '../goals/pack.ts'
import { fillGoals } from '../goals/stats.ts'
import { fillFound } from '../growth/found.ts'
import {
  type Bag,
  type Equipped,
  gearStats,
  meltsOnPickup,
  refitHealth,
  stow,
  uniqueWorn,
} from '../growth/gear.ts'
import {
  copyItem,
  createGrowth,
  type GrowthState,
  packGrowth,
  passiveRank,
} from '../growth/state.ts'
import { createTrade, packTrade, type TradeState } from '../growth/tradeState.ts'
import { rebuildRules, wearRattle } from '../player/build.ts'
import type { PlayerState } from '../player/playerState.ts'
import { Pool } from '../pools.ts'
import { createQuests, fitFlask, packQuests, type QuestState } from '../quests/state.ts'
import { SKILL_SLOTS } from '../save/catalog.ts'
import { jobPart, packRng, SAVE_VERSION, type SaveData } from '../save/schema.ts'
import { isOldMap, stageSaveOf } from '../save/stageCodec.ts'
import { decodeTrail, EMPTY_TRAIL, encodeTrail, TRAIL_BYTES } from '../save/trail.ts'
import { moveSave } from '../stage/stage.ts'
import type { SimState } from '../state.ts'
import { packStreet, type StreetState } from '../street/state.ts'
import type { DropData } from '../view.ts'
import type { LandProgress } from '../world/land.ts'
import { standOf } from '../world/place.ts'
import { OrbState } from './orbs.ts'
import { createSpree, type SpreeState } from './spree.ts'

/** 불러왔을 때 이미 울려 있던 구역의 점등 틱. 등이 퍼지는 연출이 끝난 뒤다 */
export const LIT_LONG_AGO = -100_000
/** 첫 끓음을 이미 겪었음을 저장에 남기는 힌트(01의 17.8절) */
const BOIL_HINT = 'hint.boil'

const NO_ITEM: Item = { slot: 'slot.apron', tier: 'blackIron', itemLevel: 1, affixes: [] }

/** 바닥에 떨어진 장비. 저장하지 않는다 */
export class DropState implements DropData {
  readonly id = 'drop'
  alive = false
  gen = 0
  item: DeepReadonly<Item> = NO_ITEM
  full = false
  declare better?: true
  declare hidden?: true
  /** 놓인 뒤의 틱 */
  age = 0
  x = 0
  y = 0
  z = 0
  facing = 0
  px = 0
  py = 0
  pz = 0
  pfacing = 0

  get tier(): Item['tier'] {
    return this.item.tier
  }
}

export interface AltarState {
  poi: PoiId
  /** `ALTAR_WAVES`의 키 */
  wave: string
  /** 0부터 세는 파도 */
  stage: number
  phase: 'rest' | 'fight'
  /** `rest`에서 다음 파도까지 */
  restLeft: number
  total: number
  /** 이 파도의 산 적. `slot`은 `spentSpawns`에 적는 이름이다 */
  members: { target: EntityRef; slot: string }[]
}

/** 받침에 끼운 쐐기. 번진 열과, 한 단 식기까지의 틱이다 */
export interface WedgeState {
  seated: boolean
  heat: 0 | 1 | 2 | 3
  left: number
}

export interface UsableRef {
  kind:
    | ('bell' | 'bellService' | 'vat' | 'chest' | 'altar' | 'rack' | 'wedge' | 'plate' | 'npc')
    | ('delve' | 'delveChest' | 'delveExit' | 'board' | 'street' | 'streetExit' | 'stageExit')
  poi: PoiId
  /** `npc`에만 있다 */
  npc?: NpcId
}

export interface RunState {
  runSeed: number
  // ── 저장한다. 레벨은 `player.level`, 자리에 든 스킬과 단 방울은 `player`에 있다 ──
  xp: number
  scrap: number
  equipped: Equipped
  bag: Bag
  /** 능력치, 단계, 새 부위, 보관함, 물건(growth/state.ts). 저장하지 않는 것도 섞여 있다 */
  growth: GrowthState
  /** 마을 상점의 들임(growth/tradeState.ts) */
  trade: TradeState
  /** ID 순 */
  skills: SkillId[]
  rattles: RattleId[]
  /** 직업. 저장에 없으면 담금장이다 */
  job: JobId
  engravings: (EngravingId | null)[]
  lastTouched: PoiId | null
  wedgesDriven: 0 | 1 | 2 | 3
  found: PoiId[]
  done: PoiId[]
  chests: PoiId[]
  spentSpawns: string[]
  /** 8 m 칸의 비트. `TRAIL_BYTES`개 */
  trail: number[]
  hints: string[]
  /** 곁종을 하나라도 울렸다. 열기 상한이 풀린다 */
  boilUnlocked: boolean
  ending: { seen: boolean; bestBells: number | null }
  kills: number
  itemsTaken: number
  /** 이번 회차에 쓰러진 횟수. 쓰러진 적이 없으면 칸도 없다 */
  falls?: number
  /** 숯어미와 싸우다 쓰러진 횟수. 꺾으면 0이다 */
  yardFalls: number
  /** 종의 혀 2막까지 갔다. 쓰러지면 2막부터 다시 한다(02의 10.4절). 저장하지 않아 이어 하면 1막부터다 */
  tongueAct?: true
  /** 다른 두 도편수와 종의 혀의 것. 쓰러진 적이 있는 이만 있다. 센 수는 도편수마다 따로다(01의 14.4절) */
  otherFalls?: SaveData['otherFalls']
  /** 박지 않은 쐐기의 주인. 둘 이상 꺾었을 때만 적는다. 읽을 때는 `wedgeOwner`를 쓴다 */
  wedgeFrom?: ForemanId
  /** 되울림. 시작한 적이 없으면 칸도 없다. 이야기의 진행(`done`, `beaten`, 쐐기)과 따로다 */
  echo?: EchoSave
  /** 굴에 들어간 횟수와 깬 횟수. 들어간 적이 없으면 칸도 없다 */
  delveLog?: DelveLog
  /** 지킨 수레가 약속한 덤의 수. 다음에 마을 상점에 말을 걸 때 받는다 */
  gifts?: number
  /** 의뢰판과 마을 사람의 부탁. 첫 곁종을 울린 뒤에 생긴다 */
  quests?: QuestState
  /** 공적의 셈, 이룬 단계, 단 칭호와 벼림빛, 기록판. 적을 것이 없으면 칸도 없다 */
  goals?: GoalsSave
  /** 옛 종지기를 꺾었다. 되울림의 것은 `echo.beaten`이다 */
  ringerDown?: true
  /** 지금 선 스테이지와 깬 것, 떠나 있는 스테이지의 자취 */
  stage: StageSave
  /** 다른 스테이지로 떠나는 중이다. 저장은 이미 그곳의 것이다 */
  leaving?: { to: StageId; bell: PoiId | null }
  /** 가라앉은 거리. 들어간 적이 없으면 칸도 없다. 무리의 상태는 저장하지 않는다 */
  street?: StreetState
  // ── 저장하지 않는다 ──
  /** 들어가 있는 굴. 있으면 땅은 굴의 것이다 */
  delve?: DelveState
  /** 옛 저장을 채운 것과 새 기록. 다음에 볼 때 알린다. 한 틱에 죽은 수도 여기서 센다 */
  goalsFilled?: { count: number; tickets: number }
  goalNews?: { record: 'floor' | 'echo' | 'delve' | 'spree'; value: number }[]
  goalKills?: { tick: number; count: number }
  /** 벌어진 들판의 사건과, 다음 사건까지의 시계 */
  fieldEvent?: FieldEventState
  eventClock?: { wait: number; count: number }
  /** 구역마다 불이 들어온 틱. 꺼져 있으면 null */
  districts: Record<DistrictId, number | null>
  /** 달구는 문마다 번진 열과, 한 단 식기까지의 틱 */
  gateHeat: Record<string, { heat: 0 | 1 | 2 | 3; left: number }>
  wedge: WedgeState
  /** 비운 담금통이 다시 차기까지의 틱. 차 있으면 0이다 */
  vats: Record<PoiId, number>
  altar: AltarState | null
  drops: Pool<DropState>
  /** 생명 방울과 몰아치기(orbs.ts, spree.ts) */
  orbs: Pool<OrbState>
  spree: SpreeState
  /** 가방이 가득 차 막힌 것을 이미 알렸다 */
  bagBlocked: boolean
  /** 마지막 저장 요청 뒤의 틱 */
  sinceSave: number
  /** 지금 F를 누르면 쓸 것. 15단계가 적는다 */
  use: UsableRef | null
}

const flags = <K extends string, V>(ids: readonly K[], make: (id: K) => V) =>
  Object.fromEntries(ids.map((id) => [id, make(id)])) as Record<K, V>

const copyEcho = (echo: DeepReadonly<EchoSave>): EchoSave => ({
  ...echo,
  ...{ beaten: [...echo.beaten], sites: [...echo.sites], named: [...echo.named] },
})

export function createRunState(layout: WorldLayout, save: DeepReadonly<SaveData>): RunState {
  const { rung, lastTouched } = save.bells
  const { found, done, chests, spentSpawns } = save.world
  const trail = decodeTrail(isOldMap(save) ? EMPTY_TRAIL : save.trail)
  if (!trail) throw new Error('자취를 읽을 수 없다')
  const vats = (layout.usables ?? []).filter(({ kind }) => kind === 'vat').map(({ poi }) => poi)
  const hot = layout.gates.filter(({ opens }) => opens.need === 'heatable').map(({ id }) => id)
  const run: RunState = {
    runSeed: save.runSeed,
    ...{ xp: save.xp, scrap: save.scrap, equipped: save.equipped, bag: save.bag },
    growth: createGrowth(save),
    trade: createTrade(save),
    skills: [...save.skills.owned],
    rattles: [...save.rattles.owned],
    job: save.job ?? DEFAULT_JOB,
    engravings: [...save.engravings],
    lastTouched,
    wedgesDriven: save.foremen.wedgesDriven,
    ...{ found: [...found], done: [...done], chests: [...chests] },
    spentSpawns: [...spentSpawns],
    trail: [...trail],
    hints: [...save.tutorial.seen],
    boilUnlocked: save.tutorial.boilUnlocked || rung.length > 0,
    ending: { ...save.ending },
    kills: save.tally?.kills ?? 0,
    itemsTaken: save.tally?.items ?? 0,
    districts: Object.fromEntries(
      layout.districts.map(({ id, bell }) => [id, rung.includes(bell) ? LIT_LONG_AGO : null]),
    ),
    gateHeat: flags(hot, () => ({ heat: 0 as const, left: 0 })),
    ...(save.falls && { falls: save.falls }),
    yardFalls: save.yardFalls ?? 0,
    ...(save.otherFalls && { otherFalls: { ...save.otherFalls } }),
    ...(save.wedgeFrom && { wedgeFrom: save.wedgeFrom }),
    ...(save.echo && { echo: copyEcho(save.echo) }),
    ...(save.delve && { delveLog: { ...save.delve } }),
    ...(save.gifts && { gifts: save.gifts }),
    ...(save.ringerDown && { ringerDown: true as const }),
    stage: stageSaveOf(save),
    ...(save.quests && { quests: createQuests(save.quests) }),
    ...(save.goals && { goals: copyGoals(save.goals) }),
    wedge: { seated: false, heat: 0, left: 0 },
    vats: flags(vats, () => 0),
    altar: null,
    drops: new Pool(DROP.pool, () => new DropState()),
    orbs: new Pool(ORBS.max, () => new OrbState()),
    spree: createSpree(),
    bagBlocked: false,
    sinceSave: 0,
    use: null,
  }
  fillFound(run)
  const { bells, foremen, level } = save
  fillGoals(run, { level, rung: bells.rung.length, beaten: foremen.beaten.length })
  return run
}

/** 저장의 진행을 땅이 읽는 모양으로 */
export function landProgressOf(save: DeepReadonly<SaveData>): LandProgress {
  const { foremen, world, bells, echo } = save
  const { now, cleared } = stageSaveOf(save)
  return {
    slain: foremen.beaten,
    holding: foremen.beaten.length > foremen.wedgesDriven,
    coldGateOpen: world.coldGateOpen,
    rung: bells.rung,
    deadElites: isOldMap(save) ? [] : world.deadElites,
    spentSpawns: world.spentSpawns,
    ...(echo && { tier: echo.tier }),
    ...(cleared.includes(now) && { cleared: true as const }),
  }
}

/** 되살아나고 불러오는 자리(01의 8.5절). 곁종 앞이거나, 울린 것이 없으면 시작 지점이다 */
export function returnSpot(layout: WorldLayout, lastTouched: PoiId | null): Vec2 {
  const bell = layout.pois.find(({ id }) => id === lastTouched)
  if (!bell) return layout.start
  const { x, z } = standOf(layout, bell)
  const use = layout.usables?.find(({ poi, kind }) => poi === bell.id && kind === 'bell')
  // 종틀 바로 앞에 선다. 배치에 쓰는 자리가 없으면 POI가 정한 자리다
  return use ? { x: use.x, z: use.z + use.radius + USE.reach / 2 } : { x, z }
}

/** 저장의 성장을 몸에 옮긴다 */
export function dressPlayer(player: PlayerState, run: RunState, save: DeepReadonly<SaveData>) {
  player.level = save.level
  refreshGear(player, run)
  player.health = player.healthMax
  // 넷째 칸은 첫 쐐기를 박으면 열린다
  const fourth = save.foremen.wedgesDriven > 0 ? [save.growth?.slot3 ?? null] : []
  player.skills = [...save.skills.slots, ...fourth].map((id) => ({
    ...{ id, cooldownLeft: 0, cooldownTicks: 0 },
  }))
  save.rattles.worn.forEach((id, ring) => {
    if (id) wearRattle(player, ring, id)
  })
  rebuildRules(player, run)
  fitFlask(player, run)
  player.wedgeInHand = save.foremen.beaten.length > save.foremen.wedgesDriven
  player.boilWait = run.hints.includes(BOIL_HINT) ? 0 : BOIL.firstWaitTicks
}

/** 레벨이나 장비가 바뀐 뒤에 부른다. 생명은 비율을 지킨다. 규칙형 접사가 있어 규칙 값도 다시 만든다 */
export function refreshGear(player: PlayerState, run: RunState): void {
  const { equipped, growth } = run
  const own = withMastery(gearStats(player.level, equipped, growth, run.job), growth.mastery)
  const gear = withBlessings(own, run.delve?.endless)
  const head = equipped['slot.head']
  player.gear = gear
  player.edge = {
    marked: PASSIVES.keenEye[passiveRank({ growth }, 'passive.keenEye')],
    burning: uniqueWorn({ equipped, growth }, 'unique.motherVeil')
      ? UNIQUE.motherVeil.burningMore
      : 0,
  }
  player.head = head.head ?? 'head.pick'
  player.itemLevel = head.itemLevel
  player.health = refitHealth(player.health, player.healthMax, gear.healthMax)
  player.healthMax = gear.healthMax
  rebuildRules(player, run)
}

/**
 * 바닥의 장비를 빈 칸에 넣어 본 가방. 줍기 전에 저장하고 닫아도 잃지 않게 저장에만 이렇게 적는다.
 * 줍자마자 분해할 것은 남은 칸에만 넣는다
 */
function withGround(run: DeepReadonly<RunState>): { bag: Bag; saved: number } {
  const { bag, drops } = run
  const lying = drops.items.filter(({ alive }) => alive).map(({ item }) => item)
  const melts = (item: DeepReadonly<Item>) => meltsOnPickup(run, item)

  let packed: Bag = bag
  let saved = 0
  for (const item of [...lying.filter((each) => !melts(each)), ...lying.filter(melts)]) {
    const next = stow(packed, item)
    if (!next) continue
    packed = next
    saved += 1
  }
  return { bag: packed, saved }
}

/** 지금을 저장으로 옮긴다. 상태를 바꾸지 않는다 */
export function exportRun(state: DeepReadonly<SimState>): SaveData {
  const save = exportHere(state)
  const leaving = state.run?.leaving
  return leaving ? moveSave(save, leaving.to, leaving.bell) : save
}

function exportHere(state: DeepReadonly<SimState>): SaveData {
  const { run, land, player, playTicks, rng } = state
  if (!run || !land) throw new Error('전투 방에는 저장할 회차가 없다')
  const { equipped } = run
  const { bag, saved } = withGround(run)
  const slots = player.skills.map(({ id }) => id)
  const growth = packGrowth(run.growth, slots[SKILL_SLOTS] ?? null)
  const trade = packTrade(run.trade, player.level)
  const quests = run.quests && packQuests(run.quests)
  const goals = packGoals(run.goals)
  return {
    version: SAVE_VERSION,
    ...{ runSeed: run.runSeed, playTicks, level: player.level, xp: run.xp, scrap: run.scrap },
    equipped: {
      'slot.head': copyItem(equipped['slot.head']),
      'slot.apron': copyItem(equipped['slot.apron']),
      'slot.tongGloves': copyItem(equipped['slot.tongGloves']),
    },
    bag: bag.map((item) => item && copyItem(item)),
    skills: { owned: [...run.skills], slots: slots.slice(0, SKILL_SLOTS) },
    ...jobPart(run.job),
    engravings: [...run.engravings],
    rattles: { owned: [...run.rattles], worn: [...player.rings] },
    bells: { rung: [...land.rung], lastTouched: run.lastTouched },
    foremen: { beaten: [...land.beaten], wedgesDriven: run.wedgesDriven },
    world: {
      ...{ found: [...run.found], done: [...run.done], chests: [...run.chests] },
      // 달구는 문은 첫 스테이지에만 있다. 다른 데 섰으면 이미 지나왔다
      coldGateOpen:
        Object.keys(run.gateHeat).length === 0 ||
        Object.keys(run.gateHeat).some((id) => land.gates[id]),
      deadElites: [...land.deadElites],
      spentSpawns: [...run.spentSpawns],
    },
    trail: encodeTrail(Uint8Array.from(run.trail)),
    tutorial: {
      // 첫 끓음 창이 닫혔으면 `boilWait`가 0이다
      seen:
        player.boilWait === 0 && !run.hints.includes(BOIL_HINT)
          ? [...run.hints, BOIL_HINT].sort()
          : [...run.hints],
      boilUnlocked: run.boilUnlocked,
    },
    ending: { ...run.ending },
    lootRng: packRng(rng.loot),
    tally: { kills: run.kills, items: run.itemsTaken + saved },
    ...(run.falls && { falls: run.falls }),
    ...(run.yardFalls > 0 && { yardFalls: run.yardFalls }),
    ...(run.otherFalls && { otherFalls: { ...run.otherFalls } }),
    ...(run.wedgeFrom && { wedgeFrom: run.wedgeFrom }),
    ...(growth && { growth }),
    ...(trade && { trade }),
    ...(run.echo && { echo: copyEcho(run.echo) }),
    ...((run.delveLog || run.delve) && {
      delve: {
        ...(run.delveLog ?? { entered: 0, won: 0 }),
        ...(run.delve && { at: run.delve.gate }),
      },
    }),
    ...(run.gifts && { gifts: run.gifts }),
    ...(run.ringerDown && { ringerDown: true as const }),
    stage: packStage(run.stage),
    ...(run.street && { street: packStreet(run.street) }),
    ...(quests && { quests }),
    ...(goals && { goals }),
  }
}

const packStage = ({ now, cleared, away }: DeepReadonly<StageSave>): StageSave => ({
  now,
  cleared: [...cleared],
  away: Object.fromEntries(
    Object.entries(away).map(([id, { trail, deadElites }]) => [
      id,
      { trail, deadElites: [...deadElites] },
    ]),
  ),
})

const TRAIL_CELL = 8
const TRAIL_ROW = 128

/** 지나온 8 m 칸을 적는다. `more`(m)를 주면 가운데가 그 안에 드는 둘레의 칸도 함께 켠다 */
export function markTrail({ trail }: RunState, { x, z }: Readonly<Vec2>, more = 0): void {
  const cell = Math.floor(z / TRAIL_CELL) * TRAIL_ROW + Math.floor(x / TRAIL_CELL)
  if (cell >= 0 && cell >> 3 < TRAIL_BYTES) trail[cell >> 3] |= 1 << (cell & 7)
  if (more === 0) return
  const span = (at: number) => [
    Math.max(Math.floor((at - more) / TRAIL_CELL), 0),
    Math.min(Math.floor((at + more) / TRAIL_CELL), TRAIL_ROW - 1),
  ]
  const [left, right] = span(x)
  const [top, bottom] = span(z)
  for (let row = top; row <= bottom; row++) {
    for (let column = left; column <= right; column++) {
      const away = Math.hypot((column + 0.5) * TRAIL_CELL - x, (row + 0.5) * TRAIL_CELL - z)
      if (away > more) continue
      const each = row * TRAIL_ROW + column
      trail[each >> 3] |= 1 << (each & 7)
    }
  }
}
