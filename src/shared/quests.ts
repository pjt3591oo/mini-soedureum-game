// 마을 의뢰와 부탁의 ID, 명령, 이벤트, 뷰, 저장의 모양(01의 12.9절). 값은 data/quests.ts가 정한다.
import type { DelveGateId } from './delve.ts'
import type { GearSlotId, GearTier, GoodId, SetId, UniqueId } from './growthIds.ts'
import type { EnemyId, NpcId, PoiId, RegionId } from './ids.ts'
import type { DeepReadonly, EntityRef, Vec2 } from './types.ts'

/** 사냥, 현상범, 되찾기, 굴, 사건 */
export type QuestKind = 'hunt' | 'bounty' | 'gather' | 'delve' | 'event'
/** 부탁에만 있는 것: 어디에 가 본다, 무엇을 가져온다 */
export type FavorKind = QuestKind | 'visit' | 'bring'

/** 이름 붙은 정예. 지역의 차례다. 이름과 정의는 data/quests.ts */
export const BOUNTY_IDS = [
  'bounty.mudJaw',
  'bounty.sluiceHook',
  'bounty.blackLid',
  'bounty.sootMane',
  'bounty.logBreaker',
  'bounty.nightKiln',
  'bounty.coalNeedle',
  'bounty.redShell',
  'bounty.slagThroat',
  'bounty.fullCart',
  'bounty.twinSpark',
  'bounty.whiteLid',
  'bounty.windTorn',
  'bounty.longBell',
  'bounty.coldStep',
  'bounty.doorWarden',
  'bounty.lastHammer',
  'bounty.brokenMold',
  'bounty.marketLamp',
  'bounty.canalMaul',
] as const
export type BountyId = (typeof BOUNTY_IDS)[number]

/** 되찾기의 물건. 지역마다 하나다 */
export type QuestItemId =
  | 'questItem.floatTag'
  | 'questItem.kilnPlate'
  | 'questItem.potHandle'
  | 'questItem.valveKey'
  | 'questItem.moldPin'

/** 부탁과 보탬이 있는 사람. 물목 마을의 여섯뿐이고 화면에 놓는 차례다 */
export const FAVOR_NPCS = [
  'npc.guide',
  'npc.elder',
  'npc.smith',
  'npc.grocer',
  'npc.peddler',
  'npc.keeper',
] as const satisfies readonly NpcId[]
export type FavorNpc = (typeof FAVOR_NPCS)[number]
export const isFavorNpc = (npc: NpcId): npc is FavorNpc => FAVOR_NPCS.some((id) => id === npc)
/** 사람마다 셋씩 잇따른다 */
export type FavorId = FavorNpc extends `npc.${infer Name}` ? `favor.${Name}.${1 | 2 | 3}` : never

/** 셋 가운데 하나: 쇳조각과 경험치 / 장비 / 물건과 재료. 의뢰 표는 늘 붙는다 */
export type QuestReward = 'scrap' | 'gear' | 'goods'
export const QUEST_REWARDS: readonly QuestReward[] = ['scrap', 'gear', 'goods']
/** 의뢰 표로 얻는 것 */
export type TicketPrize = 'named' | 'set'

/** 의뢰 한 장. 붙을 때 정하고 바뀌지 않는다 */
export interface QuestSpec {
  /** 회차에서 하나뿐인 번호 */
  no: number
  kind: QuestKind
  /** 사건은 어디서나라 null이다 */
  region: RegionId | null
  need: number
  /** hunt에만 있다 */
  enemy?: EnemyId
  /** bounty에만 있다 */
  bounty?: BountyId
  /** gather에만 있다. 그 지역의 적이면 누구나 흘린다 */
  item?: QuestItemId
  /** delve에만 있다 */
  gate?: DelveGateId
  /** delve의 조건. 되울림에서만 붙는다. 이 깊이 이상, 제한 시간 안 */
  depth?: number
  hurry?: true
}
export interface QuestCell extends QuestSpec {
  have: number
  taken?: true
}

/** 의뢰판의 명령은 의뢰판 곁, 부탁의 명령은 그 사람 곁에서만 듣는다. 버리기와 보상은 어디서나다 */
export type QuestCommand =
  | { type: 'takeQuest'; no: number }
  /** 맡은 것을 놓는다. 모은 것은 없어지고 종이는 판에 남는다 */
  | { type: 'dropQuest'; no: number }
  /** 다 한 의뢰의 보상을 고른다 */
  | { type: 'claimQuest'; no: number; reward: QuestReward }
  /** 맡지 않은 종이를 모두 새것으로 바꾼다. 쇳조각이 든다 */
  | { type: 'redrawBoard' }
  | { type: 'spendTickets'; prize: TicketPrize; slot: GearSlotId }
  | { type: 'takeFavor'; npc: NpcId }
  /** 다 한 부탁을 알린다. 가져오는 것은 이때 건넨다 */
  | { type: 'finishFavor'; npc: NpcId }

/** 따로 적지 않으면 x, z는 플레이어의 자리다 */
export type QuestEventBody = Vec2 &
  (
    | { type: 'boardOpened' }
    | { type: 'questTaken'; no: number; kind: QuestKind }
    | { type: 'questDropped'; no: number; kind: QuestKind }
    /** x, z는 쓰러진 적이나 주운 물건의 자리다 */
    | { type: 'questProgress'; no: number; have: number; need: number }
    /** 다 했다. 그 자리에서 보상을 고를 수 있다 */
    | { type: 'questReady'; no: number; kind: QuestKind }
    | {
        type: 'questPaid'
        no: number
        kind: QuestKind
        reward: QuestReward
        scrap: number
        xp: number
        tickets: number
      }
    | { type: 'boardRedrawn'; scrap: number }
    /** `total`은 받은 뒤의 수다 */
    | { type: 'ticketsGained'; count: number; total: number }
    | { type: 'ticketsSpent'; count: number; unique?: UniqueId; set?: SetId }
    /** 현상범이 떼와 함께 섰다 / 쓰러졌다. x, z는 그의 자리다 */
    | { type: 'bountyStood'; bounty: BountyId; target: EntityRef }
    | { type: 'bountySlain'; bounty: BountyId }
    /** 되찾을 물건이 떨어졌다 / 주웠다. x, z는 물건의 자리다 */
    | { type: 'questItemDropped'; item: QuestItemId }
    | { type: 'questItemTaken'; item: QuestItemId }
    | { type: 'favorTaken'; favor: FavorId; npc: FavorNpc }
    /** 할 일을 다 했다. 그 사람에게 돌아가 알린다 */
    | { type: 'favorReady'; favor: FavorId; npc: FavorNpc }
    | {
        type: 'favorDone'
        favor: FavorId
        npc: FavorNpc
        scrap: number
        xp: number
        tickets: number
      }
    /** 셋을 다 마쳐 오래 남는 보탬을 얻었다 */
    | { type: 'helpGained'; npc: FavorNpc }
  )

export interface QuestMark extends Vec2 {
  /** 0이면 점이다 */
  radius: number
}
export interface QuestPay {
  scrap: { scrap: number; xp: number }
  /** 이 등급 이상의 장비 `count`개 */
  gear: { tier: GearTier; count: number; level: number }
  goods: { good: GoodId; count: number }[]
  tickets: number
}
export interface QuestCellData extends QuestSpec {
  have: number
  /** offer 붙어 있음, taken 맡음, ready 다 해서 보상을 고를 수 있음 */
  stage: 'offer' | 'taken' | 'ready'
  /** 갈 곳. 사냥과 되찾기는 가장 가까운 산 무리다. 정할 수 없으면 null */
  mark: QuestMark | null
  pay: QuestPay
}
export interface FavorData {
  npc: FavorNpc
  /** 지금의 부탁. 셋을 다 마쳤으면 마지막 것이다 */
  favor: FavorId
  /** 마친 수 0~3 */
  done: number
  /** shut 아직 갈 수 없는 일이라 말하지 않음, offer 맡을 수 있음, taken, ready 돌아가 알리면 됨, over 셋을 다 마침 */
  stage: 'shut' | 'offer' | 'taken' | 'ready' | 'over'
  kind: FavorKind
  have: number
  need: number
  region: RegionId | null
  enemy?: EnemyId
  item?: QuestItemId
  bounty?: BountyId
  poi?: PoiId
  good?: GoodId
  /** 할 일의 자리. `ready`와 `offer`면 그 사람의 자리다 */
  mark: QuestMark | null
  pay: { scrap: number; xp: number; tickets: number }
}
export interface QuestData {
  /** 의뢰판 곁이라 맡고 바꾸고 표를 쓸 수 있다 */
  atBoard: boolean
  /** 넷 */
  cells: QuestCellData[]
  taken: number
  /** 맡을 수 있는 수. 셋이고 촌장의 보탬이 있으면 넷이다 */
  limit: number
  redrawPrice: number
  tickets: number
  /** 표의 값. null이면 아직 얻을 수 없다(벌은 늦게 열린다) */
  prices: Record<TicketPrize, number | null>
  /** 이름쇠를 얻을 수 있는 부위. 그 부위에 나올 이름이 없으면 빠진다 */
  namedSlots: GearSlotId[]
  /** `FAVOR_NPCS`의 차례로 여섯 */
  favors: FavorData[]
  /** 얻은 보탬. 그 사람의 id다 */
  helps: FavorNpc[]
  /** 마친 의뢰의 수와 잡아 본 현상범 */
  finished: number
  caught: BountyId[]
  /** 바닥에 놓인 되찾을 물건 */
  items: { no: number; item: QuestItemId; x: number; z: number }[]
}
export type QuestView = DeepReadonly<QuestData>

/** 저장의 선택 칸 `quests`. 없으면 아직 판에 손대지 않은 것이다 */
export interface QuestSave {
  /** 다음 종이의 번호 */
  next: number
  /** 넷 */
  cells: QuestCell[]
  tickets: number
  /** 이제껏 쓴 표. 다음에 얻을 것의 시드다 */
  spent: number
  finished: number
  caught: BountyId[]
  /** 사람마다 마친 수와, 맡았으면 모은 수 */
  favors: Partial<Record<FavorNpc, { done: number; have?: number }>>
}
