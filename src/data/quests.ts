// 의뢰판과 마을 사람의 부탁의 값(01의 12.9절, 02의 3.3절, 03의 10.2절). 값은 모두 [가설]이다. 시간은 틱, 거리는 m다.
import type { DelveGateId } from '../shared/delve.ts'
import type { GearTier, GoodId, MaterialId } from '../shared/growthIds.ts'
import type { EliteId, Medium, NpcId, PoiId, RegionId } from '../shared/ids.ts'
import {
  BOUNTY_IDS,
  type BountyId,
  type FavorId,
  type FavorKind,
  type QuestItemId,
  type QuestKind,
} from '../shared/quests.ts'
import type { Vec2 } from '../shared/types.ts'
import type { ReadyEnemyId } from './enemies.ts'

export const QUEST = {
  /** 판에 붙는 수와 맡을 수 있는 수 */
  cells: 4,
  limit: 3,
  /** 맡지 않은 종이를 바꾸는 쇳조각. `forgeScale`을 곱한다 */
  redraw: 40,
  /** 되울림에서 사냥과 되찾기의 수에 곱한다. 사냥은 `huntMost`를 넘지 않는다 */
  echoMul: 1.4,
  huntMost: 120,
  /** 사냥의 수는 그 지역에 한 번에 서는 그 적의 이 몫을 넘지 않는다. `huntLeast`가 안 되면 붙지 않는다 */
  huntShare: 0.75,
  huntLeast: 20,
  /** 표의 값과 가질 수 있는 가장 많은 수 */
  prices: { named: 6, set: 8 },
  ticketsMost: 999,
  /** 어디에 가 본다: 이 안에 들면 간 것이다 */
  visit: 9,
} as const

/** 의뢰판. 앞면이 남서쪽(카메라)을 본다 */
export const QUEST_BOARD: Readonly<Vec2 & { facing: number; radius: number }> = {
  ...{ x: 380.8, z: 864.8, facing: Math.PI / 4, radius: 1 },
}

/** 이 종을 울린 뒤에 숯막 숲, 찌끼벌, 식은 능선의 의뢰가 섞인다. 대주조당은 안뜰의 둑이 걷힌 뒤다 */
export const QUEST_OUTER_BELL: PoiId = 'poi.gateBell'
/** 안뜰의 둑이 걷힌 그을음 단계. 쐐기를 박을 때마다 3에서 하나씩 내려간다 */
export const QUEST_COURTYARD_STAGE = 0

export const QUEST_REGIONS: readonly RegionId[] = [
  ...(['region.pondVillage', 'region.charWood', 'region.slagFlat'] as const),
  ...(['region.coldRidge', 'region.greatFoundry', 'region.sunkenStreet'] as const),
]

/** 종류의 비중과 판에 함께 붙을 수 있는 수 */
export const QUEST_KINDS: Readonly<Record<QuestKind, { weight: number; most: number }>> = {
  hunt: { weight: 34, most: 2 },
  bounty: { weight: 28, most: 2 },
  gather: { weight: 20, most: 2 },
  delve: { weight: 11, most: 1 },
  event: { weight: 7, most: 1 },
}

/** 지역마다 사냥할 적과 수. 그 지역에 많은 것만 둔다 */
export const HUNTS: Readonly<
  Partial<Record<RegionId, readonly { enemy: ReadyEnemyId; need: number }[]>>
> = {
  'region.pondVillage': [
    { enemy: 'enemy.shambler', need: 50 },
    { enemy: 'enemy.mudHopper', need: 50 },
    { enemy: 'enemy.gaffer', need: 40 },
    { enemy: 'enemy.mireLurker', need: 40 },
    { enemy: 'enemy.netCaster', need: 40 },
    // 되울림에서만 많다. 이야기에는 적어 붙지 않는다
    { enemy: 'enemy.sparker', need: 50 },
  ],
  'region.charWood': [
    { enemy: 'enemy.charHound', need: 80 },
    { enemy: 'enemy.shambler', need: 60 },
    { enemy: 'enemy.lunger', need: 60 },
    { enemy: 'enemy.logThrower', need: 50 },
    { enemy: 'enemy.stumpling', need: 50 },
    { enemy: 'enemy.branchHorn', need: 40 },
  ],
  'region.slagFlat': [
    { enemy: 'enemy.slagCrab', need: 70 },
    { enemy: 'enemy.shambler', need: 60 },
    { enemy: 'enemy.spewer', need: 50 },
    { enemy: 'enemy.oilLeech', need: 70 },
    { enemy: 'enemy.slagRoller', need: 40 },
    { enemy: 'enemy.needler', need: 40 },
  ],
  'region.coldRidge': [
    { enemy: 'enemy.galeKite', need: 80 },
    { enemy: 'enemy.frostBell', need: 60 },
    { enemy: 'enemy.icicleBack', need: 50 },
    { enemy: 'enemy.rimeStilt', need: 50 },
    { enemy: 'enemy.shambler', need: 60 },
    { enemy: 'enemy.lunger', need: 50 },
  ],
  'region.greatFoundry': [
    { enemy: 'enemy.castGuard', need: 90 },
    { enemy: 'enemy.craneHook', need: 50 },
    { enemy: 'enemy.moldMaw', need: 50 },
    { enemy: 'enemy.shambler', need: 60 },
    { enemy: 'enemy.needler', need: 40 },
  ],
  'region.sunkenStreet': [
    { enemy: 'enemy.crucibleRat', need: 100 },
    { enemy: 'enemy.shambler', need: 60 },
    { enemy: 'enemy.sootSweep', need: 40 },
    { enemy: 'enemy.sootSheet', need: 40 },
    { enemy: 'enemy.sparker', need: 60 },
  ],
}

/** 되찾기. 그 지역의 적이 `chance`%로 흘리고 정예는 늘 흘린다 */
export const GATHER = {
  need: 8,
  chance: 14,
  /** 바닥에 함께 있을 수 있는 수. 넘치면 가장 오래된 것이 없어진다 */
  most: 24,
  /** 이 안으로 걸어가면 줍는다 */
  reach: 2.2,
  /** 떨어진 뒤 이만큼 지나야 줍는다 */
  settle: 20,
} as const
export const QUEST_ITEMS: Readonly<Partial<Record<RegionId, QuestItemId>>> = {
  'region.pondVillage': 'questItem.floatTag',
  'region.charWood': 'questItem.kilnPlate',
  'region.slagFlat': 'questItem.potHandle',
  'region.coldRidge': 'questItem.valveKey',
  'region.greatFoundry': 'questItem.moldPin',
}

/** 굴의 의뢰가 가리키는 입구 */
export const DELVE_QUESTS: readonly { gate: DelveGateId; region: RegionId }[] = [
  { gate: 'delve.village', region: 'region.pondVillage' },
  { gate: 'delve.charWood', region: 'region.charWood' },
  { gate: 'delve.slagFlat', region: 'region.slagFlat' },
  { gate: 'delve.coldRidge', region: 'region.coldRidge' },
]

// ── 현상범 ──

export interface BountyDef {
  region: RegionId
  at: Vec2
  lead: ReadyEnemyId
  medium: Medium
  /** 성질 둘. 식힘은 늘 앞이고 겹껍질은 판이 있는 원형에만 듣는다 */
  marks: readonly [EliteId, EliteId]
  crowd: readonly { enemy: ReadyEnemyId; count: number }[]
}

export const BOUNTY = {
  /** 이 안에 들면 떼와 함께 선다. 화면 밖이다 */
  wake: 38,
  /** 정예의 생명에 곱한다 */
  healthMul: 3.4,
  /** 떼가 서는 고리 */
  ring: [2.5, 7.5] as const,
  /** 다섯에 하나만 온전하고 나머지는 졸개다 */
  wholeIn: 5,
  /** 새 무리를 위해 남겨 두는 칸 */
  spare: 30,
  /** 지도에 그리는 반경 */
  mark: 14,
} as const

const crowd = (...rows: (readonly [enemy: ReadyEnemyId, count: number])[]) =>
  rows.map(([enemy, count]) => ({ enemy, count }))
const at = (x: number, z: number): Vec2 => ({ x, z })

export const BOUNTIES: Readonly<Record<BountyId, BountyDef>> = {
  'bounty.mudJaw': {
    ...{ region: 'region.pondVillage', at: at(526, 880), lead: 'enemy.mudHopper' },
    ...{ medium: 'water', marks: ['elite.pulling', 'elite.echoing'] },
    crowd: crowd(['enemy.mudHopper', 14], ['enemy.mireLurker', 6]),
  },
  'bounty.sluiceHook': {
    ...{ region: 'region.pondVillage', at: at(562, 814), lead: 'enemy.gaffer' },
    ...{ medium: 'water', marks: ['elite.chilling', 'elite.pulling'] },
    crowd: crowd(['enemy.gaffer', 8], ['enemy.netCaster', 4], ['enemy.shambler', 8]),
  },
  'bounty.blackLid': {
    ...{ region: 'region.pondVillage', at: at(664, 862), lead: 'enemy.lidbearer' },
    ...{ medium: 'oil', marks: ['elite.echoing', 'elite.pulling'] },
    crowd: crowd(['enemy.lidbearer', 4], ['enemy.shambler', 10], ['enemy.lunger', 6]),
  },
  'bounty.sootMane': {
    ...{ region: 'region.charWood', at: at(184, 316), lead: 'enemy.charHound' },
    ...{ medium: 'ash', marks: ['elite.echoing', 'elite.pulling'] },
    crowd: crowd(['enemy.charHound', 22]),
  },
  'bounty.logBreaker': {
    ...{ region: 'region.charWood', at: at(154, 616), lead: 'enemy.logThrower' },
    ...{ medium: 'oil', marks: ['elite.chilling', 'elite.echoing'] },
    crowd: crowd(['enemy.logThrower', 8], ['enemy.stumpling', 6], ['enemy.shambler', 8]),
  },
  'bounty.nightKiln': {
    ...{ region: 'region.charWood', at: at(118, 538), lead: 'enemy.lump' },
    ...{ medium: 'ash', marks: ['elite.plated', 'elite.echoing'] },
    crowd: crowd(['enemy.branchHorn', 8], ['enemy.lunger', 6], ['enemy.sparker', 8]),
  },
  'bounty.coalNeedle': {
    ...{ region: 'region.charWood', at: at(184, 442), lead: 'enemy.needler' },
    ...{ medium: 'ash', marks: ['elite.chilling', 'elite.pulling'] },
    crowd: crowd(['enemy.needler', 6], ['enemy.charHound', 16]),
  },
  'bounty.redShell': {
    ...{ region: 'region.slagFlat', at: at(814, 622), lead: 'enemy.slagCrab' },
    ...{ medium: 'oil', marks: ['elite.chilling', 'elite.echoing'] },
    crowd: crowd(['enemy.slagCrab', 14], ['enemy.slagRoller', 5], ['enemy.sparker', 6]),
  },
  'bounty.slagThroat': {
    ...{ region: 'region.slagFlat', at: at(856, 550), lead: 'enemy.spewer' },
    ...{ medium: 'oil', marks: ['elite.echoing', 'elite.pulling'] },
    crowd: crowd(['enemy.spewer', 8], ['enemy.oilLeech', 16]),
  },
  'bounty.fullCart': {
    ...{ region: 'region.slagFlat', at: at(904, 484), lead: 'enemy.ironCart' },
    ...{ medium: 'water', marks: ['elite.echoing', 'elite.pulling'] },
    crowd: crowd(['enemy.shambler', 16], ['enemy.lidbearer', 4]),
  },
  'bounty.twinSpark': {
    ...{ region: 'region.slagFlat', at: at(862, 256), lead: 'enemy.kindler' },
    ...{ medium: 'oil', marks: ['elite.chilling', 'elite.pulling'] },
    crowd: crowd(['enemy.sparker', 14], ['enemy.slagCrab', 10]),
  },
  'bounty.whiteLid': {
    ...{ region: 'region.coldRidge', at: at(400, 166), lead: 'enemy.lidbearer' },
    ...{ medium: 'water', marks: ['elite.chilling', 'elite.echoing'] },
    crowd: crowd(['enemy.lidbearer', 5], ['enemy.needler', 5], ['enemy.shambler', 12]),
  },
  'bounty.windTorn': {
    ...{ region: 'region.coldRidge', at: at(634, 250), lead: 'enemy.galeKite' },
    ...{ medium: 'ash', marks: ['elite.echoing', 'elite.pulling'] },
    crowd: crowd(['enemy.galeKite', 22]),
  },
  'bounty.longBell': {
    ...{ region: 'region.coldRidge', at: at(484, 142), lead: 'enemy.frostBell' },
    ...{ medium: 'water', marks: ['elite.chilling', 'elite.pulling'] },
    crowd: crowd(['enemy.frostBell', 8], ['enemy.rimeStilt', 14]),
  },
  'bounty.coldStep': {
    ...{ region: 'region.coldRidge', at: at(652, 166), lead: 'enemy.lunger' },
    ...{ medium: 'ash', marks: ['elite.chilling', 'elite.echoing'] },
    crowd: crowd(['enemy.lunger', 16], ['enemy.galeKite', 8]),
  },
  'bounty.doorWarden': {
    ...{ region: 'region.greatFoundry', at: at(450, 528), lead: 'enemy.castGuard' },
    ...{ medium: 'water', marks: ['elite.echoing', 'elite.pulling'] },
    crowd: crowd(['enemy.castGuard', 24]),
  },
  'bounty.lastHammer': {
    ...{ region: 'region.greatFoundry', at: at(566, 532), lead: 'enemy.sledger' },
    ...{ medium: 'oil', marks: ['elite.chilling', 'elite.echoing'] },
    crowd: crowd(['enemy.castGuard', 14], ['enemy.craneHook', 8]),
  },
  'bounty.brokenMold': {
    ...{ region: 'region.greatFoundry', at: at(518, 560), lead: 'enemy.lump' },
    ...{ medium: 'ash', marks: ['elite.plated', 'elite.pulling'] },
    crowd: crowd(['enemy.moldMaw', 10], ['enemy.castGuard', 6], ['enemy.sparker', 6]),
  },
  'bounty.marketLamp': {
    ...{ region: 'region.sunkenStreet', at: at(497, 502), lead: 'enemy.lampBearer' },
    ...{ medium: 'ash', marks: ['elite.chilling', 'elite.echoing'] },
    crowd: crowd(['enemy.crucibleRat', 18], ['enemy.sootSheet', 8]),
  },
  'bounty.canalMaul': {
    ...{ region: 'region.sunkenStreet', at: at(552, 593), lead: 'enemy.sledger' },
    ...{ medium: 'water', marks: ['elite.chilling', 'elite.pulling'] },
    crowd: crowd(['enemy.crucibleRat', 14], ['enemy.sootSweep', 8]),
  },
}
export const bountiesIn = (region: RegionId): BountyId[] =>
  BOUNTY_IDS.filter((id) => BOUNTIES[id].region === region)

// ── 보상 ──

/** 비틀쇠 하나를 1로 잰 등급(`xpOf`, `scrapOf`). 사냥은 잡을 수에 곱한다. 쇳조각과 경험치를 고른 때만 받는다 */
export const QUEST_PAY: Readonly<
  Record<QuestKind, { xp: number; scrap: number; gear: number; goods: number; tickets: number }>
> = {
  hunt: { xp: 0.2, scrap: 1.8, gear: 2, goods: 1, tickets: 1 },
  gather: { xp: 14, scrap: 110, gear: 2, goods: 1, tickets: 1 },
  bounty: { xp: 20, scrap: 160, gear: 3, goods: 2, tickets: 2 },
  delve: { xp: 24, scrap: 180, gear: 3, goods: 2, tickets: 2 },
  event: { xp: 14, scrap: 120, gear: 2, goods: 1, tickets: 1 },
}
/** 장비의 가장 낮은 등급. 셋 가운데 하나는 한 등급 높을 수 있다 */
export function questTier(level: number, echo: number): GearTier {
  if (echo > 0) return 'quenchSteel'
  return level < 3 ? 'redCopper' : 'brass'
}
/** 그 아래 등급에서 한 등급 오를 확률(%). 이야기의 황동만 듣는다 */
export const QUEST_TIER_UP = 20
/** 물건과 재료 한 몫 */
export const QUEST_GOODS = { salve: 2, good: 1, scales: 4, region: 3 } as const
/** 되울림의 현상범과 굴은 심쇠도 하나 준다 */
export const QUEST_CORE: GoodId = 'material.foremanCore'

// ── 부탁 ──

export interface FavorDef {
  kind: FavorKind
  need: number
  region: RegionId
  enemy?: ReadyEnemyId
  bounty?: BountyId
  item?: QuestItemId
  poi?: PoiId
  good?: MaterialId
}
const hunt = (region: RegionId, enemy: ReadyEnemyId, need: number): FavorDef => ({
  ...{ kind: 'hunt', region, enemy, need },
})
const gather = (region: RegionId, item: QuestItemId, need: number): FavorDef => ({
  ...{ kind: 'gather', region, item, need },
})
const visit = (region: RegionId, poi: PoiId): FavorDef => ({ kind: 'visit', region, poi, need: 1 })
const bring = (region: RegionId, good: MaterialId, need: number): FavorDef => ({
  ...{ kind: 'bring', region, good, need },
})
const wanted = (bounty: BountyId): FavorDef => ({
  ...{ kind: 'bounty', region: BOUNTIES[bounty].region, bounty, need: 1 },
})

export const FAVORS: Readonly<Record<FavorId, FavorDef>> = {
  'favor.guide.1': visit('region.pondVillage', 'poi.washPlate'),
  'favor.guide.2': hunt('region.pondVillage', 'enemy.mudHopper', 30),
  'favor.guide.3': visit('region.coldRidge', 'poi.leewardBell'),
  'favor.elder.1': hunt('region.pondVillage', 'enemy.shambler', 30),
  'favor.elder.2': visit('region.charWood', 'poi.ledgerPlate'),
  'favor.elder.3': wanted('bounty.longBell'),
  'favor.smith.1': bring('region.pondVillage', 'material.ironScale', 10),
  'favor.smith.2': gather('region.slagFlat', 'questItem.potHandle', 6),
  'favor.smith.3': { kind: 'delve', region: 'region.pondVillage', need: 1 },
  'favor.grocer.1': bring('region.charWood', 'material.charResin', 4),
  'favor.grocer.2': hunt('region.charWood', 'enemy.logThrower', 40),
  'favor.grocer.3': bring('region.coldRidge', 'material.ridgeSalt', 6),
  'favor.peddler.1': gather('region.pondVillage', 'questItem.floatTag', 6),
  'favor.peddler.2': { kind: 'event', region: 'region.charWood', need: 1 },
  'favor.peddler.3': wanted('bounty.fullCart'),
  'favor.keeper.1': gather('region.charWood', 'questItem.kilnPlate', 6),
  'favor.keeper.2': visit('region.slagFlat', 'poi.inspectPlate'),
  'favor.keeper.3': wanted('bounty.whiteLid'),
}
/** 부탁의 차례마다 받는 것 */
export const FAVOR_PAY = [
  { xp: 10, scrap: 90, tickets: 1 },
  { xp: 14, scrap: 130, tickets: 1 },
  { xp: 20, scrap: 200, tickets: 2 },
] as const
export const FAVOR_STEPS = FAVOR_PAY.length
export const favorOf = (npc: NpcId, step: number): FavorId =>
  `favor.${npc.slice('npc.'.length)}.${step + 1}` as FavorId

/** 셋을 다 마친 사람의, 오래 남는 보탬 */
export const HELPS = {
  /** 대장장이: 다시 굴리기와 등급 올리기의 쇳조각 */
  smith: { scrapMul: 0.8 },
  /** 잡화상: 쓰는 물건의 한도 */
  grocer: { more: 2 },
  /** 보따리장수: 꾸러미의 값 */
  peddler: { priceMul: 0.75 },
  /** 촌장: 의뢰를 넷까지 맡는다 */
  elder: { more: 1 },
  /** 길잡이: 못물병이 한 칸 늘어난다. 살아날 때는 본디 가득 차므로 바꾸었다 */
  guide: { flask: 1 },
} as const
