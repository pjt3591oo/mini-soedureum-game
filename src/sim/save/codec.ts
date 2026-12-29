// 저장을 글로 바꾸고, 믿을 수 없는 글을 검사해 되돌린다(06의 12.4절).
// 틀(필수 항목과 그 종류)이 다르면 깨진 것이고, 틀은 맞는데 ID나 값이 틀리면 그 항목만 고친다.
import { craftLevel, itemLevelMost } from '../../data/echo.ts'
import { fitsSlot, GEAR_SLOT_IDS } from '../../data/gearExtra.ts'
import { SET_IDS, SETS } from '../../data/sets.ts'
import { UNIQUES } from '../../data/uniques.ts'
import type { GearSlotId, GearTier, UniqueId } from '../../shared/growthIds.ts'
import { BAG_SLOTS } from '../../shared/growthLimits.ts'
import type { ForemanId, HeadId, PoiId, SkillId, SlotId } from '../../shared/ids.ts'
import { DEFAULT_JOB, JOB_IDS } from '../../shared/jobs.ts'
import { createLootRng } from '../../shared/rng.ts'
import {
  BELL_IDS,
  CHEST_IDS,
  ENGRAVING_TIERS,
  FALLS_MAX,
  FOREMAN_IDS,
  FOREMAN_YARDS,
  GEAR_AFFIX_IDS,
  gearAffixLimits,
  HEAD_IDS,
  HINT_IDS,
  LEVEL_MAX,
  OLD_BAG_SIZE,
  POI_IDS,
  RATTLE_IDS,
  RATTLE_SLOTS,
  rattleRings,
  SKILL_IDS,
  SKILL_SLOTS,
  SPAWN_COUNT,
  WAVE_IDS,
} from './catalog.ts'
import { inspectDelve, inspectGifts } from './delveCodec.ts'
import { inspectEcho } from './echoCodec.ts'
import { inspectGoals } from './goalsCodec.ts'
import { fitSkills, inspectGrowth } from './growthCodec.ts'
import { MIGRATIONS, type Migration, migrate } from './migrate.ts'
import { inspectQuests } from './questCodec.ts'
import {
  type Affix,
  type Item,
  jobPart,
  packRng,
  SAVE_VERSION,
  type SaveData,
  starterItem,
} from './schema.ts'
import { inspectStage } from './stageCodec.ts'
import { inspectStreet } from './streetCodec.ts'
import { inspectTrade } from './tradeCodec.ts'
import { decodeTrail, EMPTY_TRAIL } from './trail.ts'

export type BrokenReason =
  /** JSON이 아니거나 객체가 아니다 */
  | 'json'
  /** 버전이 1 이상의 정수가 아니다 */
  | 'version'
  /** 옛 버전에서 올리지 못했다 */
  | 'migration'
  /** 필수 항목이 없거나 종류가 다르다, 또는 진행의 앞뒤가 맞지 않는다 */
  | 'shape'
  /** 검사 코드의 결함. 나오면 고쳐야 한다 */
  | 'unexpected'

export type DecodeResult =
  | {
      status: 'ok'
      save: SaveData
      /** 고친 항목의 경로. 비었으면 그대로 읽었다 */
      repairs: string[]
      /** 옛 버전에서 올렸으면 그 버전 */
      migratedFrom: number | null
    }
  | { status: 'broken'; reason: BrokenReason; detail: string }
  /** 이 판보다 새 판이 쓴 저장. 불러오지도 덮어쓰지도 않는다 */
  | { status: 'newer'; version: number }

type Raw = Readonly<Record<string, unknown>>

const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

class BrokenSave extends Error {}

export interface EncodedSave {
  text: string
  /** 쓰려고 고친 항목의 경로. 살아 있는 게임의 상태면 비어 있어야 한다. 비지 않았으면 자료를 잃은 것이다 */
  repairs: string[]
}

/** 같은 상태는 같은 글이 된다. 읽을 수 없는 저장을 쓰지 않도록, 틀이 어긋난 자료는 던진다 */
export function encodeSave(save: SaveData): EncodedSave {
  const { save: checked, repairs } = inspect({ ...save })
  // 넓힌 칸이 비었으면 적지 않는다. 옛 저장은 한 글자도 바뀌지 않는다
  let length = checked.bag.length
  while (length > OLD_BAG_SIZE && checked.bag[length - 1] === null) length -= 1
  return { text: JSON.stringify({ ...checked, bag: checked.bag.slice(0, length) }), repairs }
}

/** 어떤 글을 받아도 던지지 않는다 */
export function decodeSave(
  text: string,
  steps: Readonly<Record<number, Migration>> = MIGRATIONS,
): DecodeResult {
  const broken = (reason: BrokenReason, detail: unknown): DecodeResult => ({
    status: 'broken',
    reason,
    // 받은 값을 글로 바꾸지 않는다. { "toString": 1 }은 바꾸는 것만으로 던진다
    detail: detail instanceof Error ? detail.message : typeof detail,
  })

  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    return broken('json', error)
  }
  if (!isObject(raw)) return broken('json', raw)

  const version = Object.hasOwn(raw, 'version') ? raw.version : undefined
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1) {
    return broken('version', version)
  }
  if (version > SAVE_VERSION) return { status: 'newer', version }

  let current: Raw
  try {
    current = migrate(raw, version, steps)
  } catch (error) {
    return broken('migration', error)
  }
  try {
    const { save, repairs } = inspect(current)
    return { status: 'ok', save, repairs, migratedFrom: version < SAVE_VERSION ? version : null }
  } catch (error) {
    return broken(error instanceof BrokenSave ? 'shape' : 'unexpected', error)
  }
}

/** 아는 항목만 골라 새 객체를 만든다. 키의 순서는 늘 같고 집합은 정렬한다 */
function inspect(root: Raw): { save: SaveData; repairs: string[] } {
  const repaired = new Set<string>()
  const repair = (path: string) => {
    repaired.add(path)
  }

  // ── 틀. 어긋나면 던진다 ──
  const field = (from: Raw, key: string, path: string): unknown => {
    if (!Object.hasOwn(from, key)) throw new BrokenSave(`${path}이(가) 없다`)
    return from[key]
  }
  const object = (from: Raw, key: string, path = key): Raw => {
    const value = field(from, key, path)
    if (!isObject(value)) throw new BrokenSave(`${path}이(가) 객체가 아니다`)
    return value
  }
  const array = (from: Raw, key: string, path = key): readonly unknown[] => {
    const value = field(from, key, path)
    if (!Array.isArray(value)) throw new BrokenSave(`${path}이(가) 배열이 아니다`)
    return value
  }
  const boolean = (from: Raw, key: string, path = key): boolean => {
    const value = field(from, key, path)
    if (typeof value !== 'boolean') throw new BrokenSave(`${path}이(가) 참거짓이 아니다`)
    return value
  }
  const number = (from: Raw, key: string, path = key): number => {
    const value = field(from, key, path)
    if (typeof value !== 'number' || Number.isNaN(value)) {
      throw new BrokenSave(`${path}이(가) 수가 아니다`)
    }
    return value
  }

  // ── 값. 어긋나면 고치고 적는다 ──
  /** 범위 안의 정수로 맞춘다. low가 0이면 −0도 0이 된다 */
  const toRange = (value: number, low: number, high: number, path: string): number => {
    const fixed = Math.min(Math.max(Math.floor(value), low), high)
    if (fixed !== value) repair(path)
    return fixed
  }
  const count = (key: string, low = 0, high = Number.MAX_SAFE_INTEGER) =>
    toRange(number(root, key), low, high, key)

  /** 정렬하고 겹친 것을 없앤 집합. 모르는 것은 버린다 */
  const setOf = <T extends string>(
    from: Raw,
    key: string,
    path: string,
    known: (value: string) => boolean,
  ): T[] => {
    const kept = new Set<string>()
    for (const value of array(from, key, path)) {
      if (typeof value === 'string' && known(value)) kept.add(value)
      else repair(path)
    }
    return [...kept].sort() as T[]
  }
  const oneOf = (ids: readonly string[]) => (value: string) => ids.includes(value)

  /** 길이가 정해진 칸. `allowed`가 아니거나 두 번 나온 것은 비운다 */
  const slotsOf = <T extends string>(
    values: readonly unknown[],
    length: number,
    path: string,
    allowed: (value: string, index: number) => boolean,
  ): (T | null)[] => {
    if (values.length !== length) repair(path)
    const slots: (T | null)[] = []
    for (let i = 0; i < length; i++) {
      const value = values[i] ?? null
      const fine =
        typeof value === 'string' && allowed(value, i) && !slots.includes(value as T)
          ? (value as T)
          : null
      if (fine !== value) repair(`${path}.${i}`)
      slots.push(fine)
    }
    return slots
  }

  // 되울림의 장비는 최고 레벨을 넘는다. 연 단계가 장비의 상한이라 먼저 읽는다
  const echo = inspectEcho(root, repair)
  const itemMost = itemLevelMost(echo?.open ?? 0)

  /** 쓸 수 없는 장비면 null */
  const itemOf = (raw: unknown, path: string, only?: GearSlotId): Item | null => {
    if (!isObject(raw)) return null
    const slot = own(raw, 'slot')
    if (!isSlot(slot) || (only !== undefined && slot !== only)) return null
    const head = own(raw, 'head')
    if (slot === 'slot.head' && !isHead(head)) return null
    if (slot !== 'slot.head' && head !== undefined) repair(path)

    const rawLevel = own(raw, 'itemLevel')
    const rawAffixes = own(raw, 'affixes')
    const rawTier = own(raw, 'tier')
    if (typeof rawLevel !== 'number' || Number.isNaN(rawLevel) || !Array.isArray(rawAffixes)) {
      return null
    }
    const isNamed = rawTier === 'named'
    const most = isNamed ? NAMED_AFFIXES : COUNTED_TIERS.indexOf(rawTier as GearTier)
    if (most < 0) return null

    const affixes: Affix[] = []
    // 접사는 세 개까지다. 터무니없이 긴 배열을 끝까지 돌지 않는다
    for (const each of rawAffixes.slice(0, most)) {
      const affix = affixOf(each, slot, path)
      if (affix && !affixes.some(({ id }) => id === affix.id)) affixes.push(affix)
    }
    // 접사를 버렸으면 등급도 남은 수에 맞춘다. 모자라는 접사를 지어내지 않는다
    if (affixes.length !== most || rawAffixes.length !== most) repair(path)
    const rawUnique = own(raw, 'unique')
    const unique =
      isNamed && affixes.length === most && isUniqueOf(rawUnique, slot, head) ? rawUnique : null
    // 이름을 잃은 이름쇠는 접사 수의 등급이 된다
    if (isNamed ? !unique : rawUnique !== undefined) repair(path)
    // 벌은 담금강에만 있다. 접사를 잃었거나 부위가 맞지 않으면 보통 장비가 된다
    const rawSet = own(raw, 'set')
    const set = SET_IDS.find(
      (id) => id === rawSet && SETS[id].slots.includes(slot) && !isNamed && affixes.length === 3,
    )
    if (rawSet !== undefined && !set) repair(path)
    const locked = own(raw, 'locked')
    if (locked !== undefined && locked !== true) repair(path)
    return {
      slot,
      ...(isHead(head) && slot === 'slot.head' ? { head } : {}),
      tier: unique ? 'named' : COUNTED_TIERS[affixes.length],
      itemLevel: toRange(rawLevel, 1, itemMost, path),
      affixes,
      ...(unique && { unique }),
      ...(set && { set }),
      ...(locked === true && { locked }),
    }
  }
  const affixOf = (raw: unknown, slot: GearSlotId, path: string): Affix | null => {
    if (!isObject(raw)) return null
    const id = GEAR_AFFIX_IDS.find((each) => each === own(raw, 'id'))
    const value = own(raw, 'value')
    if (id === undefined || typeof value !== 'number' || Number.isNaN(value)) return null
    const { min, max } = gearAffixLimits(id)
    return fitsSlot(id, slot) ? { id, value: toRange(value, min, max, path) } : null
  }

  // ── 묶음 ──
  const runSeed = number(root, 'runSeed')
  const seed = runSeed >>> 0
  if (seed !== runSeed) repair('runSeed')
  const level = count('level', 1, LEVEL_MAX)

  const rawEquipped = object(root, 'equipped')
  const equip = (slot: SlotId): Item => {
    const path = `equipped.${slot}`
    const item = itemOf(object(rawEquipped, slot, path), path, slot)
    if (!item) repair(path)
    return item ?? starterItem(slot)
  }

  const rawBag = array(root, 'bag')
  if (rawBag.length < OLD_BAG_SIZE || rawBag.length > BAG_SLOTS) repair('bag')
  const bag = Array.from({ length: BAG_SLOTS }, (_, i) => {
    const raw = rawBag[i] ?? null
    const item = itemOf(raw, `bag.${i}`)
    if (!item && raw !== null) repair(`bag.${i}`)
    return item
  })

  const rawSkills = object(root, 'skills')
  const knownSkills = setOf<SkillId>(rawSkills, 'owned', 'skills.owned', oneOf(SKILL_IDS))

  const rawForemen = object(root, 'foremen')
  const beaten = setOf<ForemanId>(rawForemen, 'beaten', 'foremen.beaten', oneOf(FOREMAN_IDS))
  // 진행은 짐작해 고치지 않는다. 앞뒤가 맞지 않으면 깨진 것이다
  const rawWedges = number(rawForemen, 'wedgesDriven', 'foremen.wedgesDriven')
  const wedges = WEDGE_COUNTS.find((each) => each === rawWedges)
  if (wedges === undefined || wedges > beaten.length || beaten.length > wedges + 1) {
    throw new BrokenSave(`박은 쐐기 ${rawWedges}, 꺾은 도편수 ${beaten.length}`)
  }

  // 점수로 익힌 스킬은 레벨과 쐐기가 준 점수 안에 있어야 한다
  const job = JOB_IDS.find((id) => id !== DEFAULT_JOB && id === own(root, 'job')) ?? DEFAULT_JOB
  // 담금장이는 칸을 쓰지 않는다. 모르는 직업도 담금장이로 읽는다
  if (Object.hasOwn(root, 'job') && job === DEFAULT_JOB) repair('job')
  const skills = fitSkills({ root, level, wedges, job, owned: knownSkills, repair })
  const ownedSkills = skills.owned

  const rawRattles = object(root, 'rattles')
  const ownedRattles = setOf<SaveData['rattles']['owned'][number]>(
    rawRattles,
    'owned',
    'rattles.owned',
    oneOf(RATTLE_IDS),
  )
  const rings = rattleRings(wedges)

  const rawBells = object(root, 'bells')
  const rung = setOf<PoiId>(rawBells, 'rung', 'bells.rung', oneOf(BELL_IDS))
  const rawTouched = field(rawBells, 'lastTouched', 'bells.lastTouched')
  // 닿을 수 있는 곁종은 울린 곁종뿐이다(01의 8.5절)
  const lastTouched = rung.find((id) => id === rawTouched) ?? null
  if (lastTouched !== rawTouched) repair('bells.lastTouched')

  const rawWorld = object(root, 'world')
  const pois = (key: string, ids: readonly string[]) =>
    setOf<PoiId>(rawWorld, key, `world.${key}`, oneOf(ids))
  /** 다른 항목이 이미 일어났다고 말하는 것을 채운다 */
  const including = (ids: PoiId[], implied: readonly PoiId[], path: string): PoiId[] => {
    const all = [...new Set([...ids, ...implied])].sort()
    if (all.length !== ids.length) repair(path)
    return all
  }
  const chests = pois('chests', CHEST_IDS)
  const rawDone = pois('done', POI_IDS)
  const unbeaten = FOREMAN_IDS.filter((id) => !beaten.includes(id)).map((id) => FOREMAN_YARDS[id])
  // 꺾지 않은 도편수의 터는 끝난 곳이 아니다
  const possible = rawDone.filter((id) => !unbeaten.includes(id))
  if (possible.length !== rawDone.length) repair('world.done')
  const done = including(
    possible,
    [...rung, ...beaten.map((id) => FOREMAN_YARDS[id])],
    'world.done',
  )
  const found = including(pois('found', POI_IDS), [...done, ...chests], 'world.found')
  // 식은 쇠문 앞에는 POI가 없다. 한 곳이라도 마쳤으면 문을 연 것이다
  const rawGateOpen = boolean(rawWorld, 'coldGateOpen', 'world.coldGateOpen')
  const coldGateOpen = rawGateOpen || done.length > 0 || chests.length > 0
  if (coldGateOpen !== rawGateOpen) repair('world.coldGateOpen')
  const elites = new Set<number>()
  for (const value of array(rawWorld, 'deadElites', 'world.deadElites')) {
    if (Number.isInteger(value) && Number(value) >= 0 && Number(value) < SPAWN_COUNT) {
      elites.add(Number(value) + 0)
    } else repair('world.deadElites')
  }

  const rawTrail = field(root, 'trail', 'trail')
  if (typeof rawTrail !== 'string') throw new BrokenSave('trail이 글이 아니다')
  const trail = decodeTrail(rawTrail) ? rawTrail : EMPTY_TRAIL
  if (trail !== rawTrail) repair('trail')

  const rawTutorial = object(root, 'tutorial')
  const rawUnlocked = boolean(rawTutorial, 'boilUnlocked', 'tutorial.boilUnlocked')
  const boilUnlocked = rawUnlocked || rung.length > 0
  if (boilUnlocked !== rawUnlocked) repair('tutorial.boilUnlocked')

  const rawEnding = object(root, 'ending')
  const rawSeen = boolean(rawEnding, 'seen', 'ending.seen')
  const bestBells =
    field(rawEnding, 'bestBells', 'ending.bestBells') === null
      ? null
      : toRange(
          number(rawEnding, 'bestBells', 'ending.bestBells'),
          0,
          BELL_IDS.length,
          'ending.bestBells',
        )
  const seen = rawSeen || bestBells !== null
  if (seen !== rawSeen) repair('ending.seen')

  const save: SaveData = {
    version: SAVE_VERSION,
    runSeed: seed,
    playTicks: count('playTicks'),
    level,
    xp: count('xp'),
    scrap: count('scrap'),
    equipped: {
      'slot.head': equip('slot.head'),
      'slot.apron': equip('slot.apron'),
      'slot.tongGloves': equip('slot.tongGloves'),
    },
    bag,
    skills: {
      owned: ownedSkills,
      slots: slotsOf(
        array(rawSkills, 'slots', 'skills.slots'),
        SKILL_SLOTS,
        'skills.slots',
        oneOf(ownedSkills),
      ),
    },
    ...jobPart(job),
    engravings: slotsOf(
      array(root, 'engravings'),
      ENGRAVING_TIERS.length,
      'engravings',
      (id, i) => level >= ENGRAVING_TIERS[i].level && oneOf(ENGRAVING_TIERS[i].pair)(id),
    ),
    rattles: {
      owned: ownedRattles,
      worn: slotsOf(
        array(rawRattles, 'worn', 'rattles.worn'),
        RATTLE_SLOTS,
        'rattles.worn',
        (id, i) => i < rings && oneOf(ownedRattles)(id),
      ),
    },
    bells: { rung, lastTouched },
    foremen: { beaten, wedgesDriven: wedges },
    world: {
      found,
      done,
      chests,
      coldGateOpen,
      deadElites: [...elites].sort((a, b) => a - b),
      spentSpawns: setOf(rawWorld, 'spentSpawns', 'world.spentSpawns', isSpawnMark),
    },
    trail,
    tutorial: {
      seen: setOf(rawTutorial, 'seen', 'tutorial.seen', oneOf(HINT_IDS)),
      boilUnlocked,
    },
    ending: { seen, bestBells },
    lootRng: [0, 0, 0, 0],
  }

  if (Object.hasOwn(root, 'tally')) {
    const tally = object(root, 'tally')
    const tallied = (key: string) =>
      toRange(number(tally, key, `tally.${key}`), 0, Number.MAX_SAFE_INTEGER, `tally.${key}`)
    save.tally = { kills: tallied('kills'), items: tallied('items') }
  }
  if (Object.hasOwn(root, 'falls')) {
    const falls = toRange(number(root, 'falls'), 0, FALLS_MAX, 'falls')
    if (falls > 0) save.falls = falls
    else repair('falls')
  }
  if (Object.hasOwn(root, 'yardFalls')) {
    save.yardFalls = toRange(number(root, 'yardFalls'), 0, YARD_FALLS_MAX, 'yardFalls')
  }
  if (Object.hasOwn(root, 'otherFalls')) {
    const raw = object(root, 'otherFalls')
    const falls: NonNullable<SaveData['otherFalls']> = {}
    for (const id of OTHER_FOREMEN) {
      if (!Object.hasOwn(raw, id)) continue
      const path = `otherFalls.${id}`
      const count = toRange(number(raw, id, path), 0, YARD_FALLS_MAX, path)
      if (count > 0) falls[id] = count
      else repair(path)
    }
    if (Object.keys(raw).some((id) => !oneOf(OTHER_FOREMEN)(id))) repair('otherFalls')
    if (Object.keys(falls).length > 0) save.otherFalls = falls
    else repair('otherFalls')
  }
  if (Object.hasOwn(root, 'wedgeFrom')) {
    // 하나만 꺾었거나 들지 않았으면 뜻이 없는 칸이다
    const holds = beaten.length > wedges && beaten.length > 1
    const owner = beaten.find((id) => holds && id === root.wedgeFrom)
    if (owner) save.wedgeFrom = owner
    else repair('wedgeFrom')
  }

  const growth = inspectGrowth({ root, level, wedges, save, skills, repair, itemOf })
  if (growth) save.growth = growth
  const trade = inspectTrade(root, level, craftLevel(level, echo?.open ?? 0), repair)
  if (trade) save.trade = trade
  if (echo) save.echo = echo
  const delve = inspectDelve(root, repair)
  if (delve) save.delve = delve
  const street = inspectStreet(root, !!delve?.at, repair)
  if (street) save.street = street
  if (root.ringerDown === true) save.ringerDown = true
  else if (Object.hasOwn(root, 'ringerDown')) repair('ringerDown')
  const stage = inspectStage(root, save, repair)
  if (stage) save.stage = stage
  const gifts = inspectGifts(root, repair)
  if (gifts > 0) save.gifts = gifts
  const quests = inspectQuests(root, repair)
  if (quests) save.quests = quests
  const goals = inspectGoals(root, repair)
  if (goals) save.goals = goals

  const words = array(root, 'lootRng')
  // 상태가 모두 0이면 난수가 영영 0만 낸다
  if (words.length === 4 && words.every(isUint32) && words.some((word) => word !== 0)) {
    save.lootRng = words.map((word) => Number(word) + 0) as SaveData['lootRng']
  } else {
    repair('lootRng')
    save.lootRng = packRng(createLootRng(seed))
  }
  return { save, repairs: [...repaired] }
}

/** 접사 수의 차례다 */
const COUNTED_TIERS: readonly GearTier[] = ['blackIron', 'redCopper', 'brass', 'quenchSteel']
const NAMED_AFFIXES = 3
/** 상처는 다섯 번에 다 차므로 그 위는 뜻이 없다 */
const YARD_FALLS_MAX = 999
/** 숯어미의 것은 `yardFalls`에 있다 */
const OTHER_FOREMEN = [
  ...(['boss.bellTongue', 'boss.cauldronKeeper', 'boss.greatBellows'] as const),
  ...(['boss.millWheel', 'boss.oldRinger'] as const),
]
const WEDGE_COUNTS = [0, 1, 2, 3] as const
const own = (raw: Raw, key: string): unknown => (Object.hasOwn(raw, key) ? raw[key] : undefined)
const isHead = (value: unknown): value is HeadId => HEAD_IDS.some((id) => id === value)
const isSlot = (value: unknown): value is GearSlotId => GEAR_SLOT_IDS.some((id) => id === value)
const isUniqueOf = (value: unknown, slot: GearSlotId, head: unknown): value is UniqueId =>
  typeof value === 'string' &&
  Object.hasOwn(UNIQUES, value) &&
  UNIQUES[value as UniqueId].slot === slot &&
  UNIQUES[value as UniqueId].head === (slot === 'slot.head' ? head : undefined)
const isUint32 = (value: unknown) => typeof value === 'number' && value >>> 0 === value

const SPAWN_MARK = /^(wave\.\w+):(?:0|[1-9]\d?):(?:0|[1-9]\d?)$/
function isSpawnMark(value: string): boolean {
  const wave = SPAWN_MARK.exec(value)?.[1]
  return wave !== undefined && WAVE_IDS.includes(wave)
}
