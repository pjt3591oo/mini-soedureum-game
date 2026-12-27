// 넓힌 성장(지도, 아이템, 인벤토리, 능력치와 상태, 스킬)의 ID. 이름과 숫자의 정본은 spec/growth.md다.
// 연습장의 해시와 옛 저장을 지키려고 옛 합집합(SlotId, AffixId, Tier, StatusId)은 그대로 두고 여기서 더한다.
import type { AffixId, SkillId, SlotId, StatusId, TemperKind, Tier } from './ids.ts'

// ── 능력치 ──
/** 완력, 맷집, 손재주, 불씨, 담금새. 화면의 차례다 */
export const ATTRIBUTE_IDS = [
  'attribute.might',
  'attribute.grit',
  'attribute.deft',
  'attribute.ember',
  'attribute.quenching',
] as const
export type AttributeId = (typeof ATTRIBUTE_IDS)[number]

/** 능력치 화면의 세부 수치 */
export type SheetStatId =
  | 'sheet.power'
  | 'sheet.attackSpeed'
  | 'sheet.critChance'
  | 'sheet.critDamage'
  | 'sheet.skillPower'
  | 'sheet.quenchPower'
  | 'sheet.heatGain'
  | 'sheet.healthMax'
  | 'sheet.armor'
  | 'sheet.moveSpeed'
  | 'sheet.cooldown'
  | 'sheet.temperTime'
  | 'sheet.ailResist'
  | 'sheet.flaskHeal'
  | 'sheet.eliteDamage'
  | 'sheet.healOnKill'
  | 'sheet.scrapGain'

// ── 장비 ──
/** 두건, 장화, 공구띠, 인장, 목패. 비어 있을 수 있는 부위다 */
export const EXTRA_SLOT_IDS = [
  'slot.hood',
  'slot.boots',
  'slot.belt',
  'slot.seal',
  'slot.nameTag',
] as const
export type ExtraSlotId = (typeof EXTRA_SLOT_IDS)[number]
export type GearSlotId = SlotId | ExtraSlotId

/** 담금강은 접사 셋, 이름쇠는 접사 셋과 고유 효과 하나다 */
export type HighTier = 'quenchSteel' | 'named'
export type GearTier = Exclude<Tier, 'silver'> | HighTier

/** 새 부위 다섯에만 붙는다 */
export type ExtraAffixId =
  | 'affix.skillPower'
  | 'affix.cooldown'
  | 'affix.quenchPower'
  | 'affix.heatGain'
  | 'affix.critDamage'
  | 'affix.ailResist'
  | 'affix.flaskHeal'
  | 'affix.eliteDamage'
export type GearAffixId = AffixId | ExtraAffixId

export type UniqueId =
  | 'unique.ninthStroke'
  | 'unique.needleTip'
  | 'unique.twinEcho'
  | 'unique.sootApron'
  | 'unique.steadyHands'
  | 'unique.deafHood'
  | 'unique.motherVeil'
  | 'unique.ashSoles'
  | 'unique.bellowsSoles'
  | 'unique.sevenPouches'
  | 'unique.ladleBuckle'
  | 'unique.brokenSeal'
  | 'unique.blankTag'
  /** 담금장이의 것 */
  | 'unique.craterHead'
  | 'unique.lingeringSteam'
  | 'unique.chainQuench'
  | 'unique.endlessForge'
  | 'unique.anvilSeal'
  /** 풀무잡이의 것 */
  | 'unique.threeMouths'
  | 'unique.splitCoal'
  | 'unique.walkingWall'
  | 'unique.rainFollower'
  | 'unique.deepLung'
  /** 사슬꾼의 것 */
  | 'unique.twinWeights'
  | 'unique.roamingChain'
  | 'unique.gatheredForce'
  | 'unique.nailedNet'
  | 'unique.ironStep'
  /** 날벼림이의 것 */
  | 'unique.mirrorEdge'
  | 'unique.thinCrack'
  | 'unique.splitReturn'
  | 'unique.lastForge'
  | 'unique.nightSoles'
  /** 함께 쓰는 것 */
  | 'unique.bellHood'
  | 'unique.scrapEater'
  | 'unique.oldName'
  | 'unique.fourthRing'

// ── 벌 ──
/** 부위 넷으로 이루는 벌 여섯(data/sets.ts). 둘과 넷을 갖추면 싸움이 바뀐다 */
export type SetId =
  /** 담금장이, 풀무잡이, 사슬꾼, 날벼림이의 것 */
  | 'set.twiceQuenched'
  | 'set.liveEmber'
  | 'set.longChain'
  | 'set.pastEdge'
  /** 함께 쓰는 것 */
  | 'set.hundredRings'
  | 'set.standingAnvil'
/** 벌의 부위 하나. 모음집이 적는다 */
export type SetPieceId = `${SetId}/${GearSlotId}`

// ── 물건 ──
export type UsableGoodId =
  | 'good.salve'
  | 'good.emberLump'
  | 'good.scaleOil'
  | 'good.coldCloth'
  | 'good.whetstone'
  | 'good.washAsh'
  | 'good.lampOil'
  | 'good.returnCord'
export type MaterialId =
  | 'material.ironScale'
  | 'material.charResin'
  | 'material.slagGlass'
  | 'material.ridgeSalt'
  | 'material.foremanCore'
export type GoodId = UsableGoodId | MaterialId

// ── 스킬 ──
/** 점수로 익히는 여섯. 제단이 주는 여섯과 함께 `SkillId`를 이룬다 */
export type LearnedSkillId =
  | 'skill.hammerRush'
  | 'skill.pinNail'
  | 'skill.slagThrow'
  | 'skill.quenchSplash'
  | 'skill.emberCloak'
  | 'skill.addedTemper'
export type SkillRank = 1 | 2 | 3 | 4 | 5
/** c는 스킬의 쓰임을 바꾸는 갈래다(data/branches.ts) */
export type SkillBranch = 'a' | 'b' | 'c'
export const SKILL_BRANCHES: readonly SkillBranch[] = ['a', 'b', 'c']
export type SkillBranches = Partial<Record<SkillId, SkillBranch>>
/** 늘 듣는 지속 효과 */
export type PassiveId =
  | 'passive.callus'
  | 'passive.evenBreath'
  | 'passive.keenEye'
  | 'passive.sparkEye'
  | 'passive.longArm'
  | 'passive.bottleCraft'
export type PassiveRank = 1 | 2 | 3

// ── 상태 ──
/** 플레이어에게 걸리는 해로운 것 다섯 */
export type AilmentId =
  'ailment.burn' | 'ailment.chill' | 'ailment.slow' | 'ailment.cracked' | 'ailment.soaked'
/** 뜨임이 아닌 이로운 것 */
export type BoonId =
  | 'boon.barrier'
  | 'boon.emberCloak'
  | 'boon.salve'
  | 'boon.scaleOil'
  | 'boon.coldCloth'
  | 'boon.whetstone'
  | 'boon.lampOil'
  | 'boon.steadyHands'
  | 'boon.ninthStroke'
  | 'boon.sparkEye'
  /** 담금장이의 온 불 벼림 */
  | 'boon.fullForge'
  /** 이름쇠가 거는 것: 모아 치는 장갑, 옛 이름패, 밤을 디딘 밑창, 넷째 울림(겹이 쓴 스킬의 수) */
  | 'boon.gatheredForce'
  | 'boon.oldName'
  | 'boon.nightSoles'
  | 'boon.fourthRing'
export type EffectId = AilmentId | BoonId | `temper.${TemperKind}`
/** 적에게 새로 걸리는 것. `STATUS_IDS`에 넣으면 연습장의 해시가 바뀌므로 따로 둔다 */
export type FoeMarkId = 'mark.cracked'
export type FoeEffectId = StatusId | FoeMarkId

// ── 지도 ──
/** 직접 찍는 표식 여섯. 모양만 다르다 */
export type MapMarkKind = 'cross' | 'ring' | 'square' | 'wedge' | 'star' | 'flag'
