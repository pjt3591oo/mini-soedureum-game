// 넓힌 성장의 상태(spec/growth.md의 9.3절). 회차에만 있고 연습장에는 없다.
import type { MasterySave } from '../../shared/echo.ts'
import type {
  AutoSalvage,
  FoundSave,
  GrowthSave,
  LootFilter,
  MapMark,
} from '../../shared/growth.ts'
import {
  ATTRIBUTE_IDS,
  type AttributeId,
  type EffectId,
  type GoodId,
  type PassiveId,
  type PassiveRank,
  type SkillBranches,
  type SkillRank,
  type UniqueId,
  type UsableGoodId,
} from '../../shared/growthIds.ts'
import { QUICK_SLOTS, STASH_SIZE } from '../../shared/growthLimits.ts'
import type { SkillId, TemperKind } from '../../shared/ids.ts'
import { DEFAULT_JOB, type JobId } from '../../shared/jobs.ts'
import type { Affix, DeepReadonly, Item } from '../../shared/types.ts'
import type { SaveData } from '../save/schema.ts'

/** 플레이어에게 걸린 것 하나. 시간은 플레이어 틱이다 */
export interface EffectState {
  id: Exclude<EffectId, `temper.${TemperKind}`>
  /** 끝이 없으면 null이다 */
  left: number | null
  total: number
  stacks: number
  /** 방벽의 남은 양처럼 그 상태가 쓰는 수 */
  amount: number
}

export interface GrowthState {
  attributes: Record<AttributeId, number>
  ranks: Partial<Record<SkillId, SkillRank>>
  branches: SkillBranches
  passives: Partial<Record<PassiveId, PassiveRank>>
  /** 장비는 고치지 않고 새 것으로 갈아 끼운다. 화면이 같은 객체인지로 다시 그릴지 정한다 */
  worn: DeepReadonly<GrowthSave['worn']>
  stash: DeepReadonly<GrowthSave['stash']>
  goods: Partial<Record<GoodId, number>>
  quick: (UsableGoodId | null)[]
  marks: MapMark[]
  /** 줍자마자 분해하는 가장 높은 등급 */
  autoSalvage: AutoSalvage
  /** 벼린 단. 모은 것이 없으면 칸도 없다. 새 객체로 갈아 끼운다 */
  mastery?: MasterySave
  /** 걸러 보기. 모두 보이면 칸도 없다 */
  lootFilter?: Exclude<LootFilter, 'all'>
  /** 모음집. 찾은 것이 없으면 칸도 없다. 새 객체로 갈아 끼운다 */
  found?: DeepReadonly<FoundSave>
  // ── 저장하지 않는다 ──
  /** 쓰는 물건이 함께 쓰는 재사용(플레이어 틱) */
  goodCooldown: number
  /** 뜨임은 넣지 않는다. 뷰에서 합친다 */
  effects: EffectState[]
  /** 이름쇠마다의 재사용이나 셈 */
  timers: Partial<Record<UniqueId, number>>
}

/** 이 상태가 읽는 회차의 칸. `RunState`를 가져오면 서로 물린다 */
export interface GrowthHolder {
  growth: GrowthState
}

export const noAttributes = (): Record<AttributeId, number> =>
  Object.fromEntries(ATTRIBUTE_IDS.map((id) => [id, 0])) as Record<AttributeId, number>

export const copyItem = ({ affixes, ...rest }: DeepReadonly<Item>): Item => ({
  ...rest,
  affixes: affixes.map((each): Affix => ({ ...each })),
})

export const copyWorn = (worn: DeepReadonly<GrowthSave['worn']>): GrowthSave['worn'] =>
  Object.fromEntries(
    Object.entries(worn).map(([slot, item]) => [slot, copyItem(item)]),
  ) as GrowthSave['worn']

export function createGrowth({ growth }: DeepReadonly<SaveData>): GrowthState {
  return {
    attributes: { ...noAttributes(), ...growth?.attributes },
    ranks: { ...growth?.ranks },
    branches: { ...growth?.branches },
    passives: { ...growth?.passives },
    worn: copyWorn(growth?.worn ?? {}),
    stash: Array.from({ length: STASH_SIZE }, (_, i) => {
      const item = growth?.stash[i]
      return item ? copyItem(item) : null
    }),
    goods: { ...growth?.goods },
    quick: Array.from({ length: QUICK_SLOTS }, (_, i) => growth?.quick[i] ?? null),
    marks: (growth?.marks ?? []).map((mark) => ({ ...mark })),
    autoSalvage: growth?.autoSalvage ?? null,
    ...(growth?.mastery && {
      mastery: { ...growth.mastery, points: { ...growth.mastery.points } },
    }),
    ...(growth?.lootFilter && { lootFilter: growth.lootFilter }),
    ...(growth?.found && { found: growth.found }),
    goodCooldown: 0,
    effects: [],
    timers: {},
  }
}

/** 지금의 직업. 회차가 없는 연습장은 담금장이다 */
export const jobOf = ({ run }: { run?: { job: JobId } | null }): JobId => run?.job ?? DEFAULT_JOB

/** 스킬의 단계. 적어 둔 것이 없으면 1이다 */
export const rankOf = ({ growth }: DeepReadonly<GrowthHolder>, skill: SkillId): SkillRank =>
  growth.ranks[skill] ?? 1

export const passiveRank = (
  run: DeepReadonly<GrowthHolder> | null | undefined,
  id: PassiveId,
): 0 | 1 | 2 | 3 => run?.growth.passives[id] ?? 0

/** 모두 처음 값인가. 그러면 저장에 칸을 쓰지 않는다 */
export const isFreshGrowth = (growth: DeepReadonly<GrowthSave>): boolean => {
  const { attributes, ranks, branches, passives, worn, stash, goods, quick, slot3, marks } = growth
  return (
    Object.values(attributes).every((points) => points === 0) &&
    [ranks, branches, passives, worn, goods].every((each) => Object.keys(each).length === 0) &&
    [...stash, ...quick, slot3].every((each) => each === null) &&
    marks.length === 0 &&
    !growth.autoSalvage &&
    !growth.mastery &&
    !growth.lootFilter &&
    !growth.found
  )
}

/** 저장에 적을 성장. 모두 처음 값이면 칸을 쓰지 않는다. `slot3`은 넷째 칸에 든 스킬이다 */
export function packGrowth(
  growth: DeepReadonly<GrowthState>,
  slot3: SkillId | null,
): GrowthSave | undefined {
  const { attributes, ranks, branches, passives, worn, stash, goods, quick, marks } = growth
  const { autoSalvage: upTo, ...rest } = growth
  const { mastery, lootFilter, found } = growth
  if (isFreshGrowth({ ...rest, slot3, ...(upTo && { autoSalvage: upTo }) })) return undefined
  return {
    attributes: { ...attributes },
    ranks: { ...ranks },
    branches: { ...branches },
    passives: { ...passives },
    worn: copyWorn(worn),
    stash: stash.map((item) => item && copyItem(item)),
    goods: { ...goods },
    quick: [...quick],
    slot3,
    marks: marks.map((mark) => ({ ...mark })),
    ...(upTo && { autoSalvage: upTo }),
    ...(mastery && { mastery: { ...mastery, points: { ...mastery.points } } }),
    ...(lootFilter && { lootFilter }),
    ...(found && { found: { uniques: [...found.uniques], pieces: [...found.pieces] } }),
  }
}
