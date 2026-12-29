// 모든 ID의 유니온 타입(06의 8.1·8.2절). 한국어 이름과의 대응은 02의 용어집이 정본이다.
import type { HighTier, LearnedSkillId } from './growthIds.ts'
import type { JobSkillId } from './jobs.ts'

export type RegionId =
  | 'region.pondVillage'
  | 'region.charWood'
  | 'region.slagFlat'
  | 'region.coldRidge'
  | 'region.greatFoundry'
  /** 골짜기와 따로인 땅이다. 골짜기의 배치(`VALLEY_LAYOUT.regions`)에는 없다 */
  | 'region.sunkenStreet'
export type EnemyId =
  | 'enemy.shambler'
  | 'enemy.lidbearer'
  | 'enemy.lunger'
  | 'enemy.needler'
  | 'enemy.sootMoths'
  | 'enemy.lump'
  | 'enemy.sparker'
  | 'enemy.kindler'
  | 'enemy.ashUrn'
  | 'enemy.ironCart'
  | 'enemy.scrapThief'
  /** 굴림바퀴의 2막에 갈라져 나오는 작은 바퀴. 무리에는 섞이지 않는다 */
  | 'enemy.wheelet'
  /** 지역마다 둘씩. 못골, 숯막 숲, 찌끼벌, 식은 능선, 대주조당의 차례다 */
  | 'enemy.mudHopper'
  | 'enemy.gaffer'
  | 'enemy.charHound'
  | 'enemy.logThrower'
  | 'enemy.slagCrab'
  | 'enemy.spewer'
  | 'enemy.frostBell'
  | 'enemy.galeKite'
  | 'enemy.castGuard'
  | 'enemy.sledger'
  /** 지역마다 셋째. 차례는 위와 같다 */
  | 'enemy.mireLurker'
  | 'enemy.stumpling'
  | 'enemy.oilLeech'
  | 'enemy.icicleBack'
  | 'enemy.craneHook'
  /** 지역마다 넷째. 차례는 위와 같다 */
  | 'enemy.netCaster'
  | 'enemy.branchHorn'
  | 'enemy.slagRoller'
  | 'enemy.rimeStilt'
  | 'enemy.moldMaw'
  /** 가라앉은 거리의 다섯 */
  | 'enemy.crucibleRat'
  | 'enemy.lampBearer'
  | 'enemy.wallHand'
  | 'enemy.sootSweep'
  | 'enemy.sootSheet'
/** 굴의 끝과 되울림의 터에 나오는 보스. 이야기의 도편수(쐐기, 문)에는 들지 않는다 */
export type DeepBossId = 'boss.anvilBack' | 'boss.millWheel'
/** 가라앉은 거리의 끝에 선다. 쐐기도 문도 없고, 안 만나도 이야기가 끝난다 */
export type StreetBossId = 'boss.oldRinger'
export type BossId =
  | 'boss.charMother'
  | 'boss.cauldronKeeper'
  | 'boss.greatBellows'
  | 'boss.bellTongue'
  | DeepBossId
  | StreetBossId
export type ForemanId = Exclude<BossId, 'boss.bellTongue' | DeepBossId | StreetBossId>
export type EliteId = 'elite.chilling' | 'elite.echoing' | 'elite.plated' | 'elite.pulling'
export type HeadId = 'head.broad' | 'head.pick' | 'head.twin'
export type SlotId = 'slot.head' | 'slot.apron' | 'slot.tongGloves'
export type SkillId =
  | 'skill.ringIron'
  | 'skill.bellowsBreath'
  | 'skill.sparkCast'
  | 'skill.anvilStance'
  | 'skill.runnerHook'
  | 'skill.echoStake'
  | LearnedSkillId
  | JobSkillId
export type EngravingId =
  | 'engraving.afterglow'
  | 'engraving.strongFire'
  | 'engraving.deepQuench'
  | 'engraving.wideQuench'
  | 'engraving.longTemper'
  | 'engraving.layeredTemper'
  | 'engraving.longBoil'
  | 'engraving.evenBoil'
  | 'engraving.whiteMastery'
  | 'engraving.redMastery'
export type RattleId =
  | 'rattle.emberIron'
  | 'rattle.counterRing'
  | 'rattle.downbeat'
  | 'rattle.firstCry'
  | 'rattle.twiceQuench'
  | 'rattle.farChain'
  | 'rattle.spreadingTemper'
  | 'rattle.reverseQuench'
  | 'rattle.oldTemperStone'
  | 'rattle.ashWindPouch'
  | 'rattle.boilingLug'
  | 'rattle.bellowsLung'
export type AffixId =
  | 'affix.damage'
  | 'affix.attackSpeed'
  | 'affix.health'
  | 'affix.armor'
  | 'affix.crit'
  | 'affix.moveSpeed'
  | 'affix.healOnKill'
  | 'affix.scrapGain'
  | 'affix.heavyHeat'
  | 'affix.fieldDuration'

/** 뷰의 `statusMask`는 이 배열의 순번을 비트 자리로 쓴다 */
export const STATUS_IDS = [
  'status.stagger',
  'status.groggy',
  'status.stun',
  'status.slow',
  'status.burning',
  'status.wet',
  'status.displaced',
  'status.lured',
] as const
export type StatusId = (typeof STATUS_IDS)[number]

export type Medium = 'water' | 'oil' | 'ash'
export type HeatBand = 'black' | 'red' | 'yellow' | 'white'
export type Tier = 'blackIron' | 'redCopper' | 'brass' | 'silver' | HighTier
/** 뜨임. 물은 굳셈, 기름은 질김, 재는 날섬이다(01의 5.3절) */
export type TemperKind = 'hard' | 'tough' | 'keen'
export type FieldKind = 'fireFurrow' | 'firePool' | 'ashCloud' | 'wetPatch' | 'oilPatch'

/** 일반 적과 덩이쇠의 공격(02의 9.2절) */
export type AttackId =
  | 'attack.shamblerSwipe'
  | 'attack.shamblerSlam'
  | 'attack.lidShove'
  | 'attack.lidSlam'
  | 'attack.lungerClaw'
  | 'attack.lungerDash'
  | 'attack.needleVolley'
  | 'attack.needlerShove'
  | 'attack.chainPull'
  | 'attack.lumpSlam'
  | 'attack.lumpSweep'
  | 'attack.sparkerBurst'
  | 'attack.kindlerProd'
  | 'attack.urnShove'
  | 'attack.urnSlam'
  | 'attack.cartShove'
  | 'attack.cartCharge'
  | 'attack.wheeletDash'
  /** 굴림바퀴가 벽에서 튕길 때 살 사이로 뿌리는 불똥. 투사체다 */
  | 'attack.wheelSpark'
  | 'attack.mudStomp'
  | 'attack.gaffThrust'
  | 'attack.houndBite'
  | 'attack.logToss'
  | 'attack.crabSweep'
  | 'attack.spewCone'
  | 'attack.frostRing'
  | 'attack.kiteSwoop'
  | 'attack.guardThrust'
  | 'attack.sledgeFirst'
  | 'attack.sledgeSecond'
  | 'attack.lurkSweep'
  | 'attack.rootSlam'
  | 'attack.leechBite'
  | 'attack.icicleFan'
  | 'attack.hookDrop'
  | 'attack.netThrow'
  | 'attack.hornCharge'
  | 'attack.ballRoll'
  | 'attack.stiltStab'
  | 'attack.moldSnap'
  | 'attack.ratNip'
  | 'attack.lampSweep'
  | 'attack.handGrab'
  | 'attack.handSlam'
  | 'attack.sweepDrop'
  | 'attack.sootBrush'
  | 'attack.sheetWrap'
/** 도편수의 공격(02의 10절). 도편수마다 제 표를 갖는다(data/bosses.ts) */
export type CharMotherAttackId = 'attack.ashWind' | 'attack.skirtSweep' | 'attack.coalToss'
export type KeeperAttackId = 'attack.ladleSlam' | 'attack.oilPour' | 'attack.potCharge'
export type BellowsAttackId = 'attack.coldBlast' | 'attack.gust' | 'attack.bellowsPress'
export type TongueAttackId = 'attack.pendulum' | 'attack.pendulumReturn' | 'attack.tongueSlam'
export type AnvilAttackId =
  'attack.anvilLeap' | 'attack.anvilRing' | 'attack.anvilSwing' | 'attack.anvilStomp'
export type WheelAttackId = 'attack.wheelRoll' | 'attack.wheelGrind'
export type RingerAttackId =
  'attack.tollRing' | 'attack.bellSwing' | 'attack.bellCast' | 'attack.bellFall'
export type BossAttackId =
  | CharMotherAttackId
  | KeeperAttackId
  | BellowsAttackId
  | TongueAttackId
  | AnvilAttackId
  | WheelAttackId
  | RingerAttackId
/** 예고를 만드는 것. 되울림 정예의 터짐은 주인이 이미 죽어 공격 표에 없다 */
/** 굴의 어려운 조건이 내는 예고. 주인이 없다(sim/delve/hazards.ts) */
export type DelveHazardId = 'delve.meltLine' | 'delve.ember'
/** 찌끼게가 쓰러진 자리의 뜨거운 웅덩이. 주인이 없다(sim/ai/regionFoes.ts) */
export type FoeHazardId = 'foe.slagPuddle'
export type HazardId = AttackId | BossAttackId | 'elite.echoing' | DelveHazardId | FoeHazardId

/** 목록의 정본은 02의 POI 표 */
export type PoiId = `poi.${string}`
export type DistrictId = `district.${string}`
export type BankId = 'bank.charWood' | 'bank.slagFlat' | 'bank.coldRidge' | 'bank.courtyard'
/** 마을 사람(spec: docs/02의 물목 마을) */
export type NpcId =
  | ('npc.guide' | 'npc.elder' | 'npc.smith' | 'npc.grocer' | 'npc.peddler' | 'npc.keeper')
  | `npc.${TownKey}${'Elder' | 'Smith' | 'Grocer' | 'Keeper'}`
/** 둘째 스테이지부터의 마을. 숯막 숲, 찌끼벌, 식은 능선, 가라앉은 거리, 대주조당의 차례다 */
export type TownKey = 'kiln' | 'heap' | 'lee' | 'lamp' | 'gate'
