// 넓힌 성장의 저장, 명령, 이벤트, 뷰의 모양. 뜻과 숫자의 정본은 spec/growth.md다.
import type { MasteryData, MasteryId, MasterySave } from './echo.ts'
import type {
  AttributeId,
  EffectId,
  FoeEffectId,
  GearSlotId,
  GoodId,
  MapMarkKind,
  PassiveId,
  PassiveRank,
  SetId,
  SetPieceId,
  SheetStatId,
  SkillBranch,
  SkillBranches,
  SkillRank,
  UniqueId,
  UsableGoodId,
} from './growthIds.ts'
import type { EngravingId, PoiId, SkillId } from './ids.ts'
import type { JobId } from './jobs.ts'
import type { EntityRef, Item, Shape, Vec2 } from './types.ts'

/** 넷째 칸은 첫째 쐐기를 박으면 열린다. 연습장은 늘 세 칸이다 */
export type SkillSlotIndex = 0 | 1 | 2 | 3
export type QuickIndex = 0 | 1 | 2 | 3

/** 가방과 보관함의 칸 하나 */
export interface ItemPlace {
  in: 'bag' | 'stash'
  index: number
}

/** 줍자마자 분해하는 가장 높은 등급. null이면 분해하지 않는다 */
export type AutoSalvage = 'blackIron' | 'redCopper' | 'brass' | null

/** 한 번에 분해할 수 있는 가장 높은 등급 */
export type BulkTier = 'blackIron' | 'redCopper' | 'brass' | 'quenchSteel'
/** 한 번에 분해하면 없어질 수와 얻을 것 */
export interface BulkSalvage {
  upTo: BulkTier
  count: number
  scrap: number
  scales: number
}

/** 걸러 보기. 바닥 장비의 이름표와 기둥을 이 등급부터 보인다. `high`는 담금강, 벌, 이름쇠다. 나은 것은 늘 보인다 */
export type LootFilter = 'all' | 'brass' | 'high'
export const LOOT_FILTERS: readonly LootFilter[] = ['all', 'brass', 'high']

/** 모음집에 적는, 한 번이라도 손에 넣은 것. 표의 차례다 */
export interface FoundSave {
  uniques: UniqueId[]
  pieces: SetPieceId[]
}

export interface MapMark {
  kind: MapMarkKind
  /** m. 정수다 */
  x: number
  z: number
}

/**
 * 저장의 선택 칸 `growth`. 없으면 모두 처음 값이다. 남은 점수는 적지 않는다. 레벨과 쐐기에서 쓴 것을 뺀다.
 * 그래서 옛 저장을 열면 그 레벨만큼의 점수가 저절로 남아 있다
 */
export interface GrowthSave {
  /** 나눠 준 점수. 0인 것도 적는다 */
  attributes: Record<AttributeId, number>
  /** 익힌 스킬의 단계. 제단에서 얻은 스킬은 없으면 1이다 */
  ranks: Partial<Record<SkillId, SkillRank>>
  branches: SkillBranches
  passives: Partial<Record<PassiveId, PassiveRank>>
  /** 새 부위 다섯에 낀 것 */
  worn: Partial<Record<Exclude<GearSlotId, 'slot.head' | 'slot.apron' | 'slot.tongGloves'>, Item>>
  /** `STASH_SIZE`칸 */
  stash: (Item | null)[]
  /** 0인 것은 적지 않는다 */
  goods: Partial<Record<GoodId, number>>
  quick: (UsableGoodId | null)[]
  /** 넷째 칸에 든 스킬. 앞의 셋은 옛 칸 `skills.slots`에 있다. 비었으면 null이다 */
  slot3: SkillId | null
  marks: MapMark[]
  /** null이면 적지 않는다. 이것이 없는 옛 저장은 null이다 */
  autoSalvage?: Exclude<AutoSalvage, null>
  /** 벼린 단. 없으면 얻은 것이 없다 */
  mastery?: MasterySave
  /** 없으면 `all`이다 */
  lootFilter?: Exclude<LootFilter, 'all'>
  /** 없으면 지금 가진 것으로 채운다 */
  found?: FoundSave
}

// ── 명령. 모두 멈춘 화면에서 `applyPaused`로 보낸다. `useQuick`만 `step`으로 보낸다 ──
export type GrowthCommand =
  // 능력치
  | { type: 'spendAttribute'; attribute: AttributeId; points: number }
  /** 남은 점수를 권하는 몫대로 나눈다 */
  | { type: 'spendSuggested' }
  /** 울린 곁종 곁에서만. 능력치 전부를 되돌린다 */
  | { type: 'resetAttributes' }
  // 스킬
  /** 새로 익히거나 한 단계 올린다 */
  | { type: 'rankSkill'; skill: SkillId }
  | { type: 'chooseBranch'; skill: SkillId; branch: SkillBranch }
  | { type: 'rankPassive'; passive: PassiveId }
  /** 울린 곁종 곁에서만. 단계, 갈래, 지속 효과의 점수를 모두 되돌린다. 제단의 스킬은 1단계로 남는다 */
  | { type: 'resetSkills' }
  | { type: 'unequipSkill'; slot: SkillSlotIndex }
  | { type: 'engrave'; engraving: EngravingId }
  /** 울린 곁종 곁에서만. 옛 직업의 고유 스킬은 잊고 그 점수를 돌려받는다 */
  | { type: 'changeJob'; job: JobId }
  // 장비와 가방
  | { type: 'unequip'; slot: GearSlotId }
  | { type: 'moveItem'; from: ItemPlace; to: ItemPlace }
  | { type: 'lockItem'; at: ItemPlace; locked: boolean }
  | { type: 'sortBag'; by: 'slot' | 'tier' | 'level'; in: ItemPlace['in'] }
  /** 잠근 것, 벌, 이름쇠는 건너뛴다 */
  | { type: 'salvageMany'; indices: number[] }
  /** 이 등급까지는 줍자마자 분해한다. 싸우는 동안에도 받는다 */
  | { type: 'setAutoSalvage'; upTo: AutoSalvage }
  /** 걸러 보기를 바꾼다. 싸우는 동안에도 받고 `step`으로도 보낸다. `next`면 다음 것으로 돈다 */
  | { type: 'setLootFilter'; show: LootFilter | 'next' }
  /** 가방에서 이 등급까지를 한 번에 분해한다. 잠근 것, 벌, 이름쇠, 낀 것보다 나은 것은 남긴다 */
  | { type: 'salvageTiers'; upTo: BulkTier }
  /** 가방의 장비나 낀 장비의 접사 하나를 다시 굴린다. 울린 곁종 곁에서만 */
  | { type: 'reforge'; at: { bag: number } | { worn: GearSlotId }; affix: number }
  | { type: 'raiseTier'; at: { bag: number } | { worn: GearSlotId } }
  | { type: 'craftGood'; good: UsableGoodId; count: number }
  | { type: 'setQuick'; slot: QuickIndex; good: UsableGoodId | null }
  | { type: 'useQuick'; slot: QuickIndex }
  | { type: 'useGood'; good: UsableGoodId }
  // 지도
  | { type: 'travel'; bell: PoiId }
  | { type: 'placeMark'; mark: MapMark }
  | { type: 'removeMark'; index: number }

/** 성장 명령을 거절한 까닭. 차례로 점수, 상한, 레벨, 재료나 쇳조각, 잠근 물건, 자리 없음, 곁종 밖, 적이 가까움 */
export type GrowthReject =
  'points' | 'cap' | 'level' | 'materials' | 'locked' | 'full' | 'notAtBell' | 'foe' | 'boss'

/** `tick`은 `SimEvent`에 합칠 때 붙는다 */
export type GrowthEventBody =
  | { type: 'effectStarted'; id: EffectId; stacks: number; ticks: number; x: number; z: number }
  | {
      type: 'effectEnded'
      id: EffectId
      reason: 'time' | 'spent' | 'cleansed' | 'death'
      x: number
      z: number
    }
  | { type: 'foeMarked'; target: EntityRef; id: FoeEffectId; stacks: number; x: number; z: number }
  | { type: 'goodGained'; good: GoodId; amount: number; x: number; z: number }
  | { type: 'goodUsed'; good: UsableGoodId; left: number; x: number; z: number }
  | {
      type: 'goodDenied'
      good: UsableGoodId | null
      reason: 'empty' | 'cooldown' | 'locked' | 'pointless'
      x: number
      z: number
    }
  | { type: 'skillLearned'; skill: SkillId; equipped: boolean; x: number; z: number }
  | { type: 'skillRanked'; skill: SkillId; rank: SkillRank; x: number; z: number }
  /** 이름쇠의 효과. `shape`가 있으면 (x, z)에서 `facing`으로 놓인 도형이 이 틱에 친 자리다. `from`은 이어 온 자리, `target`은 맞은 적이다 */
  | {
      type: 'uniqueFired'
      unique: UniqueId
      x: number
      z: number
      shape?: Shape
      facing?: number
      from?: Vec2
      target?: EntityRef
    }
  /**
   * 갈래 c가 제 꼴로 친 것. `skillStruck` 대신 온다. `step`은 그 스킬에서 몇째 꼴인가, `count`는 모은 수나 남은 수다.
   * `shape`가 있으면 (x, z)에서 `facing`으로 놓인 도형이 이 틱에 친 자리다
   */
  | {
      type: 'branchFired'
      skill: SkillId
      step: number
      x: number
      z: number
      facing: number
      heated: boolean
      shape?: Shape
      from?: Vec2
      count?: number
      target?: EntityRef
    }
  /** 벌의 효과. 칸의 뜻은 `uniqueFired`와 같다. `pieces`는 둘의 효과인가 넷의 효과인가다 */
  | {
      type: 'setFired'
      set: SetId
      pieces: 2 | 4
      x: number
      z: number
      shape?: Shape
      facing?: number
      from?: Vec2
      target?: EntityRef
    }
  /** 낀 벌의 수가 둘이나 넷이 되었다 */
  | { type: 'setCompleted'; set: SetId; pieces: 2 | 4; x: number; z: number }
  /** 모음집에 처음 적었다 */
  | { type: 'foundFirst'; unique?: UniqueId; piece?: SetPieceId; x: number; z: number }
  | { type: 'lootFilterSet'; show: LootFilter; x: number; z: number }
  | { type: 'jobChanged'; job: JobId; x: number; z: number }
  /** 장비나 방울을 끼거나(`on`) 뺐다 */
  | { type: 'gearWorn'; on: boolean; x: number; z: number }
  | { type: 'engraved'; engraving: EngravingId; x: number; z: number }
  | { type: 'itemReforged'; at: 'bag' | 'worn'; x: number; z: number }
  | { type: 'tierRaised'; at: 'bag' | 'worn'; x: number; z: number }
  /** x, z는 닿은 자리다 */
  | { type: 'travelled'; bell: PoiId; by: 'map' | 'cord'; x: number; z: number }

/** 세부 수치 하나가 어디서 왔는가 */
export type StatSource =
  | { from: 'base' }
  | { from: 'level' }
  | { from: 'attribute'; id: AttributeId }
  | { from: 'gear'; slot: GearSlotId }
  | { from: 'passive'; id: PassiveId }
  | { from: 'effect'; id: EffectId }
  /** 직업의 타고난 몫 */
  | { from: 'job'; id: JobId }
  /** 벼린 단의 갈래 */
  | { from: 'mastery'; id: MasteryId }
  | { from: 'cap' }
export interface StatPart {
  source: StatSource
  /** 더한 몫. 단위는 `value`와 같다 */
  amount: number
}
export interface StatLineData {
  id: SheetStatId
  value: number
  /** 화면에 적는 꼴. `percent`는 0.1이 10%다 */
  unit: 'number' | 'percent'
  /** 합이 `value`다. 상한에 걸린 만큼은 `cap`의 음수로 적는다 */
  parts: StatPart[]
}

export interface EffectData {
  id: EffectId
  /** 플레이어 틱. 끝이 없으면 null이다 */
  left: number | null
  left01: number
  stacks: number
  harmful: boolean
  /** 방벽의 남은 양, 뜨임의 단계처럼 설명에 넣을 수 */
  amount: number
}

export interface FoeEffectData {
  id: FoeEffectId
  /** 세계 틱 */
  left: number
  stacks: number
}
/** 상태를 띄울 적 하나. 커서에 가장 가까운 10 m 안의 적이고, 없으면 마지막으로 때린 적이다(120틱) */
export interface FoeData {
  target: EntityRef
  effects: FoeEffectData[]
}

export interface PointsData {
  attribute: number
  skill: number
}

/** 하나라도 낀 벌 */
export interface WornSetData {
  set: SetId
  count: number
  /** 지금 듣는 효과. 다른 직업의 벌이면 0이다 */
  active: 0 | 2 | 4
  /** 낀 부위 */
  slots: GearSlotId[]
}
/** 벌이 모으고 있는 것. 담근 힘(두 번 담근 벌), 남은 길(지나온 날의 벌), 처치(백 번 울린 벌) */
export interface SetStoreData {
  set: SetId
  now: number
  most: number
}
/** 모음집의 한 줄. 못 찾은 것은 화면이 그림자로 그린다 */
export interface CodexUnique {
  id: UniqueId
  found: boolean
}
export interface CodexSet {
  id: SetId
  pieces: { slot: GearSlotId; found: boolean }[]
}
export interface CodexData {
  uniques: CodexUnique[]
  sets: CodexSet[]
}

/** `run.growth`. 묶음은 바뀔 때만 새 객체가 된다. `effects`, `foe`, `goodCooldown01`만 틱마다 읽는다 */
export interface GrowthData {
  points: PointsData
  attributes: Record<AttributeId, number>
  /** 한 능력치에 넣을 수 있는 최대 */
  attributeCap: number
  suggested: Record<AttributeId, number>
  sheet: StatLineData[]
  /** 가진 스킬만 있다 */
  ranks: Partial<Record<SkillId, SkillRank>>
  branches: SkillBranches
  passives: Partial<Record<PassiveId, PassiveRank>>
  /** 지금 점수로 올리거나 익힐 수 있는 것 */
  canRank: (SkillId | PassiveId)[]
  engravings: (EngravingId | null)[]
  /** 다음에 고를 문양의 짝. 없으면 null이다 */
  nextEngraving: { level: number; pair: EngravingId[] } | null
  skillSlots: 3 | 4
  worn: GrowthSave['worn']
  stash: (Item | null)[]
  autoSalvage: AutoSalvage
  goods: Partial<Record<GoodId, number>>
  quick: (UsableGoodId | null)[]
  /** 쓰는 물건이 함께 쓰는 재사용의 남은 비율 */
  goodCooldown01: number
  effects: EffectData[]
  foe: FoeData | null
  /** 울린 곁종 곁이다. 다시 나누기와 문양 다시 고르기가 열린다 */
  atBell: boolean
  /** 울린 곁종이나 대장장이 곁이다. 벼림, 물건 만들기, 방울 바꿔 달기가 열린다 */
  atForge: boolean
  /** 울린 곁종이나 보관지기 곁이다. 보관함이 열린다 */
  atStash: boolean
  marks: MapMark[]
  /** 8 m 칸의 비트(128 × 128). 128 × z + x */
  trail: number[]
  /** 지도에서 이동할 수 없는 까닭. 되면 null이다 */
  travelLock: 'foe' | 'calm' | 'altar' | 'boss' | null
  /** 벼린 단. 아직 뜻이 없으면 null이다. 고정 장면에는 없을 수 있다 */
  mastery?: MasteryData | null
  // ── 벌, 걸러 보기, 모음집. 고정 장면에는 없을 수 있다 ──
  sets?: WornSetData[]
  /** 읽을 때마다 새로 만든다 */
  setStores?: SetStoreData[]
  lootFilter?: LootFilter
  /** 등급마다, 그 등급까지 한 번에 분해하면 얻을 것. 줄일 것이 없는 등급도 있다 */
  bulk?: BulkSalvage[]
  /** 가방이 가득 차 막혔는데 줍자마자 분해가 꺼져 있다. `setAutoSalvage`를 한 번에 켜라고 권할 때다 */
  offerAuto?: boolean
  codex?: CodexData
}
