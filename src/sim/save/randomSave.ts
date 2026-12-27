// 시험과 봇이 쓰는 진행 상태. 게임에서 나올 수 있는 저장만 만든다.

import { itemLevelMost } from '../../data/echo.ts'
import { EVENT_REWARD } from '../../data/fieldEvents.ts'
import { affixPool, GEAR_SLOT_IDS } from '../../data/gearExtra.ts'
import { GOALS } from '../../data/goals.ts'
import { GOOD_IDS, USABLE_GOOD_IDS } from '../../data/goods.ts'
import {
  bountiesIn,
  DELVE_QUESTS,
  FAVOR_STEPS,
  HUNTS,
  QUEST,
  QUEST_REGIONS,
} from '../../data/quests.ts'
import { SET_IDS, SET_PIECES, SETS } from '../../data/sets.ts'
import { SHOP_MATERIALS, TRADE } from '../../data/trade.ts'
import { UNIQUE_IDS, UNIQUES } from '../../data/uniques.ts'
import { NPCS } from '../../data/village.ts'
import { DELVE_GATE_IDS } from '../../shared/delve.ts'
import { ECHO_TIERS } from '../../shared/echo.ts'
import { GOAL_COUNT_IDS, GOAL_IDS, type GoalsSave } from '../../shared/goals.ts'
import type { GrowthSave } from '../../shared/growth.ts'
import {
  ATTRIBUTE_IDS,
  EXTRA_SLOT_IDS,
  type GearSlotId,
  SKILL_BRANCHES,
  type SkillRank,
} from '../../shared/growthIds.ts'
import {
  attributeCapAt,
  attributePointsAt,
  BAG_SLOTS,
  BRANCH_RANK,
  boughtFrom,
  isLearned,
  LEARN_LEVELS,
  QUICK_SLOTS,
  RANK_LEVELS,
  STASH_SIZE,
  skillPointsAt,
  skillPointsSpent,
} from '../../shared/growthLimits.ts'
import { hash } from '../../shared/hash.ts'
import type { BossId, ForemanId, PoiId, RattleId, SkillId, SlotId } from '../../shared/ids.ts'
import { isJobSkill, JOB_IDS, JOB_SKILLS } from '../../shared/jobs.ts'
import { BOUNTY_IDS, type QuestCell, type QuestSave, type QuestSpec } from '../../shared/quests.ts'
import { createRng, nextFloat, nextInt, nextUint32, type RngState } from '../../shared/rng.ts'
import type { TradeSave } from '../../shared/trade.ts'
import { isFreshGrowth, noAttributes } from '../growth/state.ts'
import {
  AFFIX_IDS,
  AFFIX_LIMITS,
  BELL_IDS,
  CHEST_IDS,
  ENGRAVING_TIERS,
  FOREMAN_IDS,
  FOREMAN_YARDS,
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
import { createNewSave, type Item, jobPart, packRng, type SaveData } from './schema.ts'
import { STREET_CHESTS, STREET_ELITES } from './streetCodec.ts'
import { encodeTrail, TRAIL_BYTES } from './trail.ts'

export interface Progress {
  beaten: ForemanId[]
  wedgesDriven: 0 | 1 | 2 | 3
}

/** 진행 상태 15가지(01의 14.4절): 꺾은 도편수의 부분집합 8 × 쐐기를 들었는지 2 − 1 */
export const PROGRESS_STATES: readonly Progress[] = Array.from({ length: 8 }, (_, bits) =>
  FOREMAN_IDS.filter((_, i) => bits & (1 << i)),
).flatMap((beaten) =>
  [beaten.length - 1, beaten.length]
    .filter((wedges) => wedges >= 0)
    .map((wedges) => ({ beaten, wedgesDriven: wedges as Progress['wedgesDriven'] })),
)

const some = <T>(rng: RngState, ids: readonly T[], chance: number): T[] =>
  ids.filter(() => nextFloat(rng) < chance)

/** 가진 것에서 겹치지 않게 골라 칸을 채운다. 비워 둔 칸도 나온다 */
function wear<T>(rng: RngState, owned: readonly T[], usable: number, length: number): (T | null)[] {
  const left = [...owned]
  return Array.from({ length }, (_, i) => {
    if (i >= usable || left.length === 0 || nextInt(rng, 4) === 0) return null
    return left.splice(nextInt(rng, left.length), 1)[0]
  })
}

export function randomItem(rng: RngState, slot: SlotId): Item {
  const count = nextInt(rng, 3)
  const left = AFFIX_IDS.filter((id) => AFFIX_LIMITS[id].slots.includes(slot))
  const affixes = Array.from({ length: count }, () => {
    const [id] = left.splice(nextInt(rng, left.length), 1)
    const { min, max } = AFFIX_LIMITS[id]
    return { id, value: min + nextInt(rng, max - min + 1) }
  })
  return {
    slot,
    ...(slot === 'slot.head' ? { head: HEAD_IDS[nextInt(rng, HEAD_IDS.length)] } : {}),
    tier: (['blackIron', 'redCopper', 'brass'] as const)[count],
    itemLevel: 1 + nextInt(rng, LEVEL_MAX),
    affixes,
  }
}

/** 고유 스킬은 직업을 뽑은 뒤에 따로 준다 */
const SHARED_SKILLS = SKILL_IDS.filter((id) => !isJobSkill(id))

/** 시드가 같으면 같다. `progress`를 주면 그 진행에 맞춘다 */
export function randomSave(seed: number, progress?: Progress): SaveData {
  const rng = createRng(seed)
  const { beaten, wedgesDriven } = progress ?? PROGRESS_STATES[nextInt(rng, PROGRESS_STATES.length)]
  /** 갓 시작한 회차부터 다 모은 회차까지 고루 나오게 한다 */
  const reach = nextFloat(rng)
  const level = 1 + nextInt(rng, LEVEL_MAX)
  const slots = ['slot.head', 'slot.apron', 'slot.tongGloves'] as const

  const points = skillPointsAt(level, wedgesDriven)
  let learned = 0
  const skills: SkillId[] = some(rng, SHARED_SKILLS, reach).filter((id) => {
    if (!isLearned(id)) return true
    if (LEARN_LEVELS[id] > level || learned >= points) return false
    learned += 1
    return true
  })
  const slotted = wear(rng, skills, SKILL_SLOTS, SKILL_SLOTS)
  const rattles: RattleId[] = some(rng, RATTLE_IDS, reach)
  const rung: PoiId[] = some(rng, BELL_IDS, reach)
  const chests: PoiId[] = some(rng, CHEST_IDS, reach)
  const union = (...sets: PoiId[][]) => [...new Set(sets.flat())].sort()
  const others = POI_IDS.filter((id) => !BELL_IDS.includes(id) && !id.endsWith('Yard'))
  const done = union(
    rung,
    beaten.map((id) => FOREMAN_YARDS[id]),
    some(rng, others, reach / 2),
  )
  const elites = Array.from({ length: nextInt(rng, 27) }, () => nextInt(rng, SPAWN_COUNT))
  const marks = WAVE_IDS.flatMap((wave) => [0, 1, 2].map((step) => `${wave}:${step}:`)).flatMap(
    (mark) => Array.from({ length: 8 }, (_, i) => mark + i),
  )
  const bestBells = nextInt(rng, 3) === 0 ? nextInt(rng, BELL_IDS.length + 1) : null

  const save: SaveData = {
    ...createNewSave(nextUint32(rng)),
    playTicks: nextInt(rng, 3 * 3600 * 60),
    level,
    xp: nextInt(rng, 4000),
    scrap: nextInt(rng, 5000),
    equipped: {
      'slot.head': randomItem(rng, 'slot.head'),
      'slot.apron': randomItem(rng, 'slot.apron'),
      'slot.tongGloves': randomItem(rng, 'slot.tongGloves'),
    },
    bag: Array.from({ length: BAG_SLOTS }, (_, i) =>
      i < OLD_BAG_SIZE && nextFloat(rng) < reach ? randomItem(rng, slots[nextInt(rng, 3)]) : null,
    ),
    skills: { owned: skills, slots: slotted },
    engravings: ENGRAVING_TIERS.map(({ level: need, pair }) =>
      level >= need && nextInt(rng, 4) > 0 ? pair[nextInt(rng, 2)] : null,
    ),
    rattles: {
      owned: rattles,
      worn: wear(rng, rattles, rattleRings(wedgesDriven), RATTLE_SLOTS),
    },
    bells: { rung, lastTouched: rung.length > 0 ? rung[nextInt(rng, rung.length)] : null },
    foremen: { beaten: [...beaten], wedgesDriven },
    world: {
      found: union(done, chests, some(rng, POI_IDS, reach)),
      done,
      chests,
      coldGateOpen: done.length > 0 || chests.length > 0 || nextInt(rng, 2) === 0,
      deadElites: [...new Set(elites)].sort((a, b) => a - b),
      spentSpawns: some(rng, marks, reach / 2).sort(),
    },
    trail: encodeTrail(
      Uint8Array.from({ length: TRAIL_BYTES }, () =>
        nextFloat(rng) < reach ? nextInt(rng, 256) : 0,
      ),
    ),
    tutorial: {
      seen: some(rng, HINT_IDS, reach),
      boilUnlocked: rung.length > 0 || nextInt(rng, 2) === 0,
    },
    ending: { seen: bestBells !== null, bestBells },
    lootRng: packRng(createRng(nextUint32(rng))),
  }
  // 직업과 고유 스킬도 따로 뽑는다. 옛 칸의 값이 그대로 남는다
  addJob(createRng(hash(seed, 'job')), save, points - learned)
  addEcho(createRng(hash(seed, 'echo')), save)
  const deep = createRng(hash(seed, 'delve'))
  if (nextInt(deep, 3) === 0) {
    const entered = 1 + nextInt(deep, 60)
    const at = DELVE_GATE_IDS[nextInt(deep, 8)]
    save.delve = { entered, won: nextInt(deep, entered + 1), ...(at && { at }) }
  }
  const sunk = createRng(hash(seed, 'street'))
  if (nextInt(sunk, 3) === 0) {
    const chests = [...Array(STREET_CHESTS).keys()].filter(() => nextInt(sunk, 3) === 0)
    const elites = STREET_ELITES.filter(() => nextInt(sunk, 5) === 0)
    save.street = {
      entered: 1 + nextInt(sunk, 40),
      ...(nextInt(sunk, 2) === 0 && { rung: true }),
      ...(nextInt(sunk, 2) === 0 && { read: true }),
      ...(chests.length > 0 && { chests }),
      ...(elites.length > 0 && { elites }),
      ...(nextInt(sunk, 3) === 0 && !save.delve?.at && { inside: true }),
    }
  }
  if (nextInt(deep, 4) === 0) save.gifts = 1 + nextInt(deep, EVENT_REWARD.giftsMost)
  const goals = randomGoals(createRng(hash(seed, 'goals')))
  if (goals) save.goals = goals
  const quests = randomQuests(createRng(hash(seed, 'quests')))
  if (quests) save.quests = quests
  // 상점도 따로 뽑는다
  const shop = createRng(hash(seed, 'trade'))
  if (nextInt(shop, 3) > 0) save.trade = randomTrade(shop, level)
  // 넓힌 성장은 따로 뽑는다. 옛 칸의 값이 그대로 남는다
  const more = createRng(hash(seed, 'growth'))
  if (nextInt(more, 4) === 0) return save
  for (let i = OLD_BAG_SIZE; i < BAG_SLOTS; i++) {
    if (nextFloat(more) < reach) save.bag[i] = randomGear(more)
  }
  const growth = randomGrowth(more, save, reach)
  return isFreshGrowth(growth) ? save : { ...save, growth }
}

/** 직업 하나와, 남은 점수로 살 수 있는 고유 스킬. 직업이 생기기 전의 저장처럼 아무것도 없는 담금장이도 나온다 */
function addJob(rng: RngState, save: SaveData, spare: number): void {
  if (nextInt(rng, 5) === 0) return
  const job = JOB_IDS[nextInt(rng, JOB_IDS.length)]
  Object.assign(save, jobPart(job))
  const [first, ...bought] = JOB_SKILLS[job]
  const { owned, slots } = save.skills
  const own: SkillId[] = [first]
  for (const id of bought) {
    if (own.length > spare || (boughtFrom(id) ?? 1) > save.level || nextInt(rng, 3) === 0) continue
    own.push(id)
  }
  const all = [...owned, ...own]
  save.skills.owned = SKILL_IDS.filter((id) => all.includes(id))
  for (const id of own) {
    const empty = slots.indexOf(null)
    if (empty >= 0 && nextInt(rng, 3) > 0) slots[empty] = id
  }
}

/** 엔딩을 보고 쐐기 셋을 박은 저장이면 되울림의 어느 단계 */
function addEcho(rng: RngState, save: SaveData): void {
  const { ending, foremen } = save
  if (!ending.seen || foremen.wedgesDriven < FOREMAN_IDS.length || nextInt(rng, 3) === 0) return
  const open = 1 + nextInt(rng, ECHO_TIERS)
  const tier = 1 + nextInt(rng, open)
  const beaten: BossId[] = some(rng, FOREMAN_IDS, 0.7)
  if (beaten.length === FOREMAN_IDS.length && (tier < open || tier === ECHO_TIERS)) {
    beaten.unshift('boss.bellTongue')
  }
  save.echo = {
    ...{ tier, open, beaten, sites: some(rng, POI_IDS, 0.1) },
    named: some(rng, UNIQUE_IDS, 0.1),
    ...{ ticks: nextInt(rng, 90_000), kills: nextInt(rng, 900) },
  }
  save.equipped['slot.head'].itemLevel = 1 + nextInt(rng, itemLevelMost(open))
}

function randomTrade(rng: RngState, level: number): TradeSave {
  const cells = Array.from({ length: TRADE.gear }, (_, i) => i)
  return {
    round: 1 + nextInt(rng, 40),
    level: 1 + nextInt(rng, level),
    age: nextInt(rng, TRADE.restockTicks),
    soldOut: some(rng, cells, 0.3),
    materials: Object.fromEntries(
      SHOP_MATERIALS.map((id) => [id, nextInt(rng, TRADE.materialStock + 1)]),
    ),
  }
}

/** 새 부위, 담금강, 이름쇠까지 나오는 장비 */
export function randomGear(rng: RngState, only?: GearSlotId): Item {
  const names = UNIQUE_IDS.filter((id) => only === undefined || UNIQUES[id].slot === only)
  const unique =
    names.length > 0 && nextInt(rng, 5) === 0 ? names[nextInt(rng, names.length)] : undefined
  const slot = unique
    ? UNIQUES[unique].slot
    : (only ?? GEAR_SLOT_IDS[nextInt(rng, GEAR_SLOT_IDS.length)])
  const count = unique ? 3 : nextInt(rng, 4)
  const left = [...affixPool(slot)]
  const affixes = Array.from({ length: count }, () => {
    const [id] = left.splice(nextInt(rng, left.length), 1)
    const { min, max } = gearAffixLimits(id)
    return { id, value: min + nextInt(rng, max - min + 1) }
  })
  const head = unique ? UNIQUES[unique].head : HEAD_IDS[nextInt(rng, HEAD_IDS.length)]
  // 담금강의 셋에 하나는 벌이다. 난수의 차례는 접사를 뽑은 뒤라 다른 장비가 그대로다
  const sets = SET_IDS.filter((id) => SETS[id].slots.includes(slot))
  const set = !unique && count === 3 ? sets[affixes[0].value % (sets.length + 2)] : undefined
  return {
    slot,
    ...(slot === 'slot.head' && head ? { head } : {}),
    tier: unique ? 'named' : (['blackIron', 'redCopper', 'brass', 'quenchSteel'] as const)[count],
    itemLevel: 1 + nextInt(rng, LEVEL_MAX),
    affixes,
    ...(unique && { unique }),
    ...(set && { set }),
    ...(nextInt(rng, 3) === 0 && { locked: true as const }),
  }
}

/** 걸러 보기와 모음집. 둘 다 없는 저장도 나온다 */
function randomSift(rng: RngState, reach: number): Pick<GrowthSave, 'lootFilter' | 'found'> {
  const lootFilter = ([undefined, 'brass', 'high'] as const)[nextInt(rng, 3)]
  const uniques = some(rng, UNIQUE_IDS, reach / 2)
  const pieces = some(
    rng,
    SET_PIECES.map(({ id }) => id),
    reach / 2,
  )
  return {
    ...(lootFilter && { lootFilter }),
    ...(uniques.length + pieces.length > 0 && { found: { uniques, pieces } }),
  }
}

/** 레벨과 쐐기가 준 점수 안에서 고루 나눈 성장 */
function randomGrowth(rng: RngState, save: SaveData, reach: number): GrowthSave {
  const { level, skills, foremen } = save
  const attributes = noAttributes()
  for (let left = nextInt(rng, attributePointsAt(level) + 1); left > 0; left--) {
    const open = ATTRIBUTE_IDS.filter((id) => attributes[id] < attributeCapAt(level))
    attributes[open[nextInt(rng, open.length)]] += 1
  }
  const ranks: GrowthSave['ranks'] = {}
  const passives: GrowthSave['passives'] = {}
  for (const id of skills.owned) {
    const rank = Math.min(2 + nextInt(rng, 4), 5) as SkillRank
    const next = { ...ranks, [id]: rank }
    const fits =
      skillPointsSpent(skills.owned, next, passives) <= skillPointsAt(level, foremen.wedgesDriven)
    if (fits && RANK_LEVELS[rank] <= level) ranks[id] = rank
  }
  const branched = skills.owned.filter((id) => (ranks[id] ?? 1) >= BRANCH_RANK)
  const spare = skills.owned.filter((id) => !skills.slots.includes(id))
  const goods = some(rng, GOOD_IDS, reach)
  const quick: GrowthSave['quick'] = wear(rng, USABLE_GOOD_IDS, QUICK_SLOTS, QUICK_SLOTS)
  return {
    attributes,
    ranks,
    branches: Object.fromEntries(branched.map((id) => [id, SKILL_BRANCHES[nextInt(rng, 3)]])),
    passives,
    worn: Object.fromEntries(
      some(rng, EXTRA_SLOT_IDS, reach).map((slot) => [slot, randomGear(rng, slot)]),
    ),
    stash: Array.from({ length: STASH_SIZE }, () =>
      nextFloat(rng) < reach / 4 ? randomGear(rng) : null,
    ),
    goods: Object.fromEntries(goods.map((id) => [id, 1 + nextInt(rng, 2)])),
    quick: nextFloat(rng) < reach ? quick : quick.map(() => null),
    slot3: foremen.wedgesDriven > 0 && spare.length > 0 ? spare[nextInt(rng, spare.length)] : null,
    marks: Array.from({ length: nextInt(rng, 4) }, () => ({
      kind: 'star' as const,
      x: nextInt(rng, 1024),
      z: nextInt(rng, 1024),
    })),
    ...randomSift(rng, reach),
  }
}

/** 의뢰판과 부탁. 셋에 하나는 손대지 않은 판이라 칸이 없다 */
function randomQuests(rng: RngState): QuestSave | null {
  if (nextInt(rng, 3) === 0) return null
  const next = 5 + nextInt(rng, 300)
  const all: QuestSpec[] = QUEST_REGIONS.flatMap((region) => [
    ...(HUNTS[region] ?? []).map((row) => ({ no: 0, kind: 'hunt' as const, region, ...row })),
    ...bountiesIn(region).map((bounty) => ({
      ...{ no: 0, kind: 'bounty' as const, region, bounty, need: 1 },
    })),
  ])
  all.push({ no: 0, kind: 'event', region: null, need: 1 + nextInt(rng, 2) })
  all.push({
    no: 0,
    kind: 'delve',
    ...DELVE_QUESTS[nextInt(rng, 4)],
    need: 1,
    depth: 3,
    hurry: true,
  })
  const cells: QuestCell[] = Array.from({ length: QUEST.cells }, (_, i) => {
    const spec = { ...all[nextInt(rng, all.length)], no: next - QUEST.cells + i }
    if (i >= QUEST.limit || nextInt(rng, 2) === 0) return { ...spec, have: 0 }
    return { ...spec, have: nextInt(rng, spec.need + 1), taken: true }
  })
  const favors: QuestSave['favors'] = {}
  for (const { id } of NPCS) {
    const done = nextInt(rng, FAVOR_STEPS + 1)
    const isActive = done < FAVOR_STEPS && nextInt(rng, 2) === 0
    if (done > 0 || isActive) favors[id] = { done, ...(isActive && { have: 0 }) }
  }
  const caught = [...BOUNTY_IDS].sort().filter(() => nextInt(rng, 3) === 0)
  const counts = { tickets: nextInt(rng, 40), spent: nextInt(rng, 60), finished: nextInt(rng, 90) }
  return { next, cells, ...counts, caught, favors }
}

/** 공적. 셋에 하나는 칸이 없다 */
function randomGoals(rng: RngState): GoalsSave | null {
  if (nextInt(rng, 3) === 0) return null
  const goals: GoalsSave = {}
  const some = <K extends string>(ids: readonly K[], most: (id: K) => number) => {
    const picked = ids.filter(() => nextInt(rng, 4) === 0)
    return Object.fromEntries(picked.map((id) => [id, 1 + nextInt(rng, most(id))])) as Partial<
      Record<K, number>
    >
  }
  const counts = some(GOAL_COUNT_IDS, () => 5000)
  const done = some(GOAL_IDS, (id) => GOALS[id].steps.length)
  const floors = some(JOB_IDS, () => 40)
  if (Object.keys(counts).length > 0) goals.counts = counts
  if (Object.keys(done).length > 0) goals.done = done
  const earned = GOAL_IDS.filter((id) => done[id] === GOALS[id].steps.length)
  const title = earned.map((id) => GOALS[id].title).find((id) => id !== undefined)
  const glow = earned.map((id) => GOALS[id].glow).find((id) => id !== undefined)
  if (title) goals.title = title
  if (glow) goals.glow = glow
  if (Object.keys(floors).length > 0) {
    goals.records = { floors, spree: 10 + nextInt(rng, 400), delve: { ticks: 9000, depth: 0 } }
  }
  return Object.keys(goals).length > 0 ? goals : null
}
