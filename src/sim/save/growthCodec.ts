// 저장의 선택 칸 `growth`를 검사해 고친다(spec/growth.md의 9.2절). 여기서는 무엇도 던지지 않는다.
// 틀이 깨졌으면 칸을 통째로 버리고, 나머지는 그 항목만 고친다. 모자란 점수를 짐작하지 않는다.
import { GOOD_IDS, GOODS, USABLE_GOOD_IDS } from '../../data/goods.ts'
import { PASSIVE_FROM, PASSIVE_IDS } from '../../data/passives.ts'
import { HELPS } from '../../data/quests.ts'
import { SET_PIECES } from '../../data/sets.ts'
import { UNIQUE, UNIQUE_IDS } from '../../data/uniques.ts'
import { CHUNK_SIZE } from '../../shared/constants.ts'
import { type FoundSave, type GrowthSave, LOOT_FILTERS, type MapMark } from '../../shared/growth.ts'
import {
  ATTRIBUTE_IDS,
  EXTRA_SLOT_IDS,
  type GearSlotId,
  type GoodId,
  type MapMarkKind,
  type PassiveRank,
  type SkillRank,
} from '../../shared/growthIds.ts'
import {
  attributeCapAt,
  attributePointsAt,
  BRANCH_RANK,
  boughtFrom,
  CORDS_MAX,
  GOODS_MAX,
  MARKS_MAX,
  MATERIALS_MAX,
  PASSIVE_LEVELS,
  QUICK_SLOTS,
  RANK_LEVELS,
  STASH_SIZE,
  skillPointsAt,
  skillPointsSpent,
} from '../../shared/growthLimits.ts'
import type { SkillId } from '../../shared/ids.ts'
import { type JobId, jobOfSkill } from '../../shared/jobs.ts'
import type { Item } from '../../shared/types.ts'
import { AUTO_TIERS } from '../growth/gear.ts'
import { isFreshGrowth, noAttributes } from '../growth/state.ts'
import { SKILL_IDS } from './catalog.ts'
import { inspectMastery } from './echoCodec.ts'
import type { SaveData } from './schema.ts'

type Raw = Readonly<Record<string, unknown>>
type Repair = (path: string) => void

const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const own = (raw: Raw, key: string): unknown => (Object.hasOwn(raw, key) ? raw[key] : undefined)

const MARK_KINDS: readonly MapMarkKind[] = ['cross', 'ring', 'square', 'wedge', 'star', 'flag']
/** 월드의 한 변(m). 청크는 16 × 16이다 */
const WORLD_SIZE = 16 * CHUNK_SIZE

/** 레벨이 허락하는 가장 높은 단계 */
const highest = (levels: readonly number[], level: number): number =>
  levels.reduce((best, need, rank) => (rank > 0 && need <= level ? rank : best), 0)

/** 범위 안의 정수로 맞춘다. 수가 아니면 null */
function whole(value: unknown, low: number, high: number, path: string, repair: Repair) {
  if (typeof value !== 'number' || Number.isNaN(value)) return null
  const fixed = Math.min(Math.max(Math.floor(value), low), high)
  if (fixed !== value) repair(path)
  return fixed
}

/** 묶음 하나를 읽는다. 없거나 객체가 아니면 비었다고 보고, 모르는 이름이 있으면 적는다 */
function group(raw: Raw, key: string, known: readonly string[], repair: Repair): Raw {
  const value = own(raw, key)
  if (!isObject(value)) {
    repair(`growth.${key}`)
    return {}
  }
  if (Object.keys(value).some((id) => !known.includes(id))) repair(`growth.${key}`)
  return value
}

export interface FitSkills {
  owned: SkillId[]
  ranks: GrowthSave['ranks']
  passives: GrowthSave['passives']
}

/** 스킬의 단계와 지속 효과. 쓴 점수가 가진 점수를 넘으면 모두 되돌리고 익힌 스킬도 거둔다 */
export function fitSkills(from: {
  root: Raw
  level: number
  wedges: number
  job: JobId
  owned: SkillId[]
  repair: Repair
}): FitSkills {
  const { root, level, wedges, job, repair } = from
  // 다른 직업의 고유 스킬은 가질 수 없다
  const owned = from.owned.filter(
    (id) => (jobOfSkill(id) ?? job) === job && (boughtFrom(id) ?? 1) <= level,
  )
  if (owned.length !== from.owned.length) repair('skills.owned')
  const ranks: GrowthSave['ranks'] = {}
  const passives: GrowthSave['passives'] = {}
  const raw = own(root, 'growth')
  if (isObject(raw)) {
    const rawRanks = group(raw, 'ranks', SKILL_IDS, repair)
    const most = highest(RANK_LEVELS, level)
    for (const id of SKILL_IDS) {
      if (!Object.hasOwn(rawRanks, id)) continue
      const path = `growth.ranks.${id}`
      const rank = owned.includes(id) ? whole(rawRanks[id], 1, most, path, repair) : null
      if (rank === null) repair(path)
      else ranks[id] = rank as SkillRank
    }
    const rawPassives = group(raw, 'passives', PASSIVE_IDS, repair)
    const top = highest(PASSIVE_LEVELS, level)
    for (const id of PASSIVE_IDS) {
      if (!Object.hasOwn(rawPassives, id)) continue
      const path = `growth.passives.${id}`
      const rank =
        top > 0 && level >= PASSIVE_FROM[id] ? whole(rawPassives[id], 1, top, path, repair) : null
      if (rank === null) repair(path)
      else passives[id] = rank as PassiveRank
    }
  }
  if (skillPointsSpent(owned, ranks, passives) <= skillPointsAt(level, wedges)) {
    return { owned, ranks, passives }
  }
  repair(isObject(raw) ? 'growth.ranks' : 'skills.owned')
  return { owned: owned.filter((id) => boughtFrom(id) === null), ranks: {}, passives: {} }
}

export function inspectGrowth(from: {
  root: Raw
  level: number
  wedges: number
  /** 나머지를 다 읽은 저장. 든 스킬을 본다 */
  save: SaveData
  skills: FitSkills
  repair: Repair
  itemOf(raw: unknown, path: string, only?: GearSlotId): Item | null
}): GrowthSave | null {
  const { root, level, wedges, save, skills, repair, itemOf } = from
  if (!Object.hasOwn(root, 'growth')) return null
  const raw = root.growth
  if (!isObject(raw)) {
    repair('growth')
    return null
  }

  const rawPoints = group(raw, 'attributes', ATTRIBUTE_IDS, repair)
  let attributes = noAttributes()
  for (const id of ATTRIBUTE_IDS) {
    const path = `growth.attributes.${id}`
    const points = whole(own(rawPoints, id), 0, attributeCapAt(level), path, repair)
    if (points === null) repair(path)
    attributes[id] = points ?? 0
  }
  const spent = Object.values(attributes).reduce((sum, each) => sum + each, 0)
  if (spent > attributePointsAt(level)) {
    // 무엇을 나눠 주었는지 짐작하지 않는다
    repair('growth.attributes')
    attributes = noAttributes()
  }

  const branches: GrowthSave['branches'] = {}
  const rawBranches = group(raw, 'branches', SKILL_IDS, repair)
  for (const id of SKILL_IDS) {
    if (!Object.hasOwn(rawBranches, id)) continue
    const branch = rawBranches[id]
    const isOpen = skills.owned.includes(id) && (skills.ranks[id] ?? 1) >= BRANCH_RANK
    if (isOpen && (branch === 'a' || branch === 'b' || branch === 'c')) branches[id] = branch
    else repair(`growth.branches.${id}`)
  }

  const worn: GrowthSave['worn'] = {}
  const rawWorn = group(raw, 'worn', EXTRA_SLOT_IDS, repair)
  for (const slot of EXTRA_SLOT_IDS) {
    if (!Object.hasOwn(rawWorn, slot)) continue
    const item = itemOf(rawWorn[slot], `growth.worn.${slot}`, slot)
    if (item) worn[slot] = item
    else repair(`growth.worn.${slot}`)
  }

  const list = (key: string): readonly unknown[] => {
    const value = own(raw, key)
    if (Array.isArray(value)) return value
    repair(`growth.${key}`)
    return []
  }
  const rawStash = list('stash')
  if (rawStash.length !== STASH_SIZE) repair('growth.stash')
  const stash = Array.from({ length: STASH_SIZE }, (_, i) => {
    const each = rawStash[i] ?? null
    const item = itemOf(each, `growth.stash.${i}`)
    if (!item && each !== null) repair(`growth.stash.${i}`)
    return item
  })

  const goods: GrowthSave['goods'] = {}
  const rawGoods = group(raw, 'goods', GOOD_IDS, repair)
  for (const id of GOOD_IDS) {
    if (!Object.hasOwn(rawGoods, id)) continue
    const count = whole(rawGoods[id], 0, mostOf(id), `growth.goods.${id}`, repair)
    if (count) goods[id] = count
    else repair(`growth.goods.${id}`)
  }

  const rawQuick = list('quick')
  if (rawQuick.length !== QUICK_SLOTS) repair('growth.quick')
  const quick: GrowthSave['quick'] = []
  for (let i = 0; i < QUICK_SLOTS; i++) {
    const each = rawQuick[i] ?? null
    const good = USABLE_GOOD_IDS.find((id) => id === each && !quick.includes(id)) ?? null
    if (good !== each) repair(`growth.quick.${i}`)
    quick.push(good)
  }

  const rawSlot = own(raw, 'slot3') ?? null
  const slot3 =
    skills.owned.find((id) => id === rawSlot && wedges > 0 && !save.skills.slots.includes(id)) ??
    null
  if (slot3 !== rawSlot) repair('growth.slot3')

  const marks: MapMark[] = []
  const rawMarks = list('marks')
  if (rawMarks.length > MARKS_MAX) repair('growth.marks')
  rawMarks.slice(0, MARKS_MAX).forEach((each, i) => {
    const mark = markOf(each)
    if (mark) marks.push(mark)
    else repair(`growth.marks.${i}`)
  })

  const rawAuto = own(raw, 'autoSalvage')
  const autoSalvage = AUTO_TIERS.find((tier) => tier === rawAuto)
  if (rawAuto !== undefined && !autoSalvage) repair('growth.autoSalvage')

  const rawFilter = own(raw, 'lootFilter')
  const lootFilter = LOOT_FILTERS.find((each) => each !== 'all' && each === rawFilter)
  if (rawFilter !== undefined && !lootFilter) repair('growth.lootFilter')
  const found = foundOf(raw, repair)

  const mastery = inspectMastery(raw, level, save.ending.seen, repair)
  const { ranks, passives } = skills
  const growth: GrowthSave = {
    ...{ attributes, ranks, branches, passives, worn, stash, goods, quick, slot3, marks },
    ...(autoSalvage && { autoSalvage }),
    ...(mastery && { mastery }),
    ...(lootFilter && lootFilter !== 'all' && { lootFilter }),
    ...(found && { found }),
  }
  return isFreshGrowth(growth) ? null : growth
}

/** 모음집. 모르는 이름과 겹친 것만 버린다. 가진 것이 빠졌어도 고침이 아니다. 회차를 열 때 채운다 */
function foundOf(raw: Raw, repair: Repair): FoundSave | null {
  if (!Object.hasOwn(raw, 'found')) return null
  const { found } = raw
  if (!isObject(found)) {
    repair('growth.found')
    return null
  }
  const listed = <T extends string>(key: string, known: readonly T[]): T[] => {
    const value = own(found, key)
    const names: readonly unknown[] = Array.isArray(value) ? value : []
    const kept = known.filter((id) => names.includes(id))
    if (!Array.isArray(value) || kept.length !== names.length) repair(`growth.found.${key}`)
    return kept
  }
  const uniques = listed('uniques', UNIQUE_IDS)
  const pieces = listed(
    'pieces',
    SET_PIECES.map(({ id }) => id),
  )
  return uniques.length + pieces.length > 0 ? { uniques, pieces } : null
}

/** 일곱 주머니를 벗어도 가진 것은 줄지 않으므로 늘 넓은 쪽으로 본다 */
function mostOf(good: GoodId): number {
  if (!Object.hasOwn(GOODS, good)) return MATERIALS_MAX
  return (
    (good === 'good.returnCord' ? CORDS_MAX : GOODS_MAX) +
    UNIQUE.sevenPouches.more +
    HELPS.grocer.more
  )
}

function markOf(raw: unknown): MapMark | null {
  if (!isObject(raw)) return null
  const kind = MARK_KINDS.find((each) => each === own(raw, 'kind'))
  const inside = (value: unknown): value is number =>
    Number.isInteger(value) && Number(value) >= 0 && Number(value) < WORLD_SIZE
  const x = own(raw, 'x')
  const z = own(raw, 'z')
  // −0은 0으로 읽는다
  return kind && inside(x) && inside(z) ? { kind, x: x + 0, z: z + 0 } : null
}
