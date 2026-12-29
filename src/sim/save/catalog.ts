// 저장에 들어갈 수 있는 ID와 값의 범위. 여기 없는 것은 불러올 때 버리거나 고친다(06의 12.4절).
// 콘텐츠 표가 아니다. 장비·접사·POI의 표가 src/data에 생기면(M2-1, M2-7) 그 표에서 읽도록 바꾼다.

import { EXTRA_AFFIX_IDS, EXTRA_AFFIXES } from '../../data/gearExtra.ts'
import { MORE_POIS } from '../../data/world/stages/morePois.ts'
import type { ExtraAffixId, GearAffixId } from '../../shared/growthIds.ts'
import type {
  AffixId,
  EngravingId,
  ForemanId,
  HeadId,
  PoiId,
  RattleId,
  SkillId,
  SlotId,
} from '../../shared/ids.ts'

/** 유니온에 ID가 늘었는데 여기에 없으면 tsc가 막는다 */
const idsOf = <T extends string>(all: Record<T, true>) =>
  (Object.keys(all) as T[]).sort() as readonly T[]

export const HEAD_IDS = idsOf<HeadId>({ 'head.broad': true, 'head.pick': true, 'head.twin': true })
export const SKILL_IDS = idsOf<SkillId>({
  'skill.ringIron': true,
  'skill.bellowsBreath': true,
  'skill.sparkCast': true,
  'skill.anvilStance': true,
  'skill.runnerHook': true,
  'skill.echoStake': true,
  'skill.hammerRush': true,
  'skill.pinNail': true,
  'skill.slagThrow': true,
  'skill.quenchSplash': true,
  'skill.emberCloak': true,
  'skill.addedTemper': true,
  'skill.leapSlam': true,
  'skill.steamBurst': true,
  'skill.fullForge': true,
  'skill.fireball': true,
  'skill.fireWall': true,
  'skill.emberRain': true,
  'skill.chainWhirl': true,
  'skill.weightPull': true,
  'skill.ironBind': true,
  'skill.edgeDash': true,
  'skill.bladeFan': true,
  'skill.edgeFlurry': true,
})
export const RATTLE_IDS = idsOf<RattleId>({
  'rattle.emberIron': true,
  'rattle.counterRing': true,
  'rattle.downbeat': true,
  'rattle.firstCry': true,
  'rattle.twiceQuench': true,
  'rattle.farChain': true,
  'rattle.spreadingTemper': true,
  'rattle.reverseQuench': true,
  'rattle.oldTemperStone': true,
  'rattle.ashWindPouch': true,
  'rattle.boilingLug': true,
  'rattle.bellowsLung': true,
})

/** 도편수와 그의 터 */
export const FOREMAN_YARDS: Readonly<Record<ForemanId, PoiId>> = {
  'boss.charMother': 'poi.charMotherYard',
  'boss.cauldronKeeper': 'poi.keeperYard',
  'boss.greatBellows': 'poi.bellowsYard',
}
export const FOREMAN_IDS = (Object.keys(FOREMAN_YARDS) as ForemanId[]).sort()

/** 문양 칸마다 필요한 레벨과 두 선택지(02의 14절) */
export const ENGRAVING_TIERS: readonly { level: number; pair: readonly EngravingId[] }[] = [
  { level: 3, pair: ['engraving.afterglow', 'engraving.strongFire'] },
  { level: 5, pair: ['engraving.deepQuench', 'engraving.wideQuench'] },
  { level: 7, pair: ['engraving.longTemper', 'engraving.layeredTemper'] },
  { level: 9, pair: ['engraving.longBoil', 'engraving.evenBoil'] },
  { level: 11, pair: ['engraving.whiteMastery', 'engraving.redMastery'] },
]

/** 붙는 부위(02의 12.2절)와, 아이템 레벨을 가리지 않은 값의 최소와 최대(03의 A3) */
export const AFFIX_LIMITS: Readonly<
  Record<AffixId, { slots: readonly SlotId[]; min: number; max: number }>
> = {
  'affix.damage': { slots: ['slot.head', 'slot.tongGloves'], min: 3, max: 10 },
  'affix.attackSpeed': { slots: ['slot.head', 'slot.tongGloves'], min: 2, max: 8 },
  'affix.health': { slots: ['slot.apron', 'slot.tongGloves'], min: 4, max: 12 },
  'affix.armor': { slots: ['slot.apron'], min: 3, max: 14 },
  'affix.crit': { slots: ['slot.head', 'slot.tongGloves'], min: 2, max: 8 },
  'affix.moveSpeed': { slots: ['slot.apron'], min: 3, max: 8 },
  'affix.healOnKill': { slots: ['slot.head', 'slot.apron'], min: 1, max: 5 },
  'affix.scrapGain': { slots: ['slot.tongGloves'], min: 10, max: 30 },
  'affix.heavyHeat': { slots: ['slot.head', 'slot.tongGloves'], min: 2, max: 6 },
  'affix.fieldDuration': { slots: ['slot.apron', 'slot.tongGloves'], min: 15, max: 45 },
}
export const AFFIX_IDS = (Object.keys(AFFIX_LIMITS) as AffixId[]).sort()

/** 넓힌 접사까지의 모든 접사와 값의 범위. 붙는 부위는 `fitsSlot`이 본다 */
export const GEAR_AFFIX_IDS: readonly GearAffixId[] = [...AFFIX_IDS, ...EXTRA_AFFIX_IDS].sort()
export function gearAffixLimits(id: GearAffixId): { min: number; max: number } {
  if (Object.hasOwn(AFFIX_LIMITS, id)) return AFFIX_LIMITS[id as AffixId]
  const [low, high] = EXTRA_AFFIXES[id as ExtraAffixId]
  return { min: low[0], max: high[1] }
}

const poi = (names: string) =>
  names
    .trim()
    .split(/\s+/)
    .map((name): PoiId => `poi.${name}`)
    .sort()

/** 02의 3절. 곁종 28, 상자가 있는 곳 35, 나머지 42 */
export const BELL_IDS = poi(
  `sluiceBell jettyBell stokeBell ashBell stackBell mireBell stepBell leewardBell gateBell
   kilnTownBell heapTownBell leeTownBell lampTownBell gateTownBell
   ${MORE_POIS.bells.join(' ')}`,
)
export const CHEST_IDS = poi(
  `millCamp kilnCamp logCamp ladleCamp pipeCamp buttressCamp ribCamp frameCamp
   charPit slagPit ridgePit nearPit ${MORE_POIS.camps.join(' ')}`,
)
export const POI_IDS: readonly PoiId[] = [
  ...BELL_IDS,
  ...CHEST_IDS,
  ...poi(`oilVat eavesVat rainVat cinderVat bellVat
    pondAltar charAltar slagAltar ridgeAltar westPassAltar eastPassAltar
    washPlate ledgerPlate inspectPlate watchPlate
    charMotherYard keeperYard bellowsYard greatBell wheelYard ringerYard
    ${MORE_POIS.others.join(' ')}`),
].sort()

/** 보상을 주는 파도와 굴(02의 8.3절). 종의 혀의 파도는 보상이 없어 들지 않는다 */
export const WAVE_IDS: readonly string[] = [
  ...['pondAltar', 'charAltar', 'slagAltar', 'ridgeAltar', 'westPassAltar', 'eastPassAltar'],
  ...['nearPit', 'charPit', 'slagPit', 'ridgePit'],
].map((name) => `wave.${name}`)

/** 01의 17.8절 */
export const HINT_IDS: readonly string[] = [
  ...['move', 'lightAttack', 'roll', 'quench', 'execute', 'heavyAttack', 'sideBell', 'flask'],
  ...['boil', 'charge', 'medium', 'shield', 'temper', 'quenchVat', 'inventory', 'skill'],
  ...['rattle', 'engraving', 'map', 'guideLight', 'wedge', 'driveWedge', 'coolDrain', 'shellPlate'],
  ...['gateHeat', 'gateBreak', 'strikeWedge', 'ashWind', 'moths'],
]
  .map((name) => `hint.${name}`)
  .sort()

export const LEVEL_MAX = 12
/** 회차에 쓰러진 횟수를 세는 끝 */
export const FALLS_MAX = 9_999
/** 가방을 넓히기 전의 칸. 이 뒤가 모두 비었으면 옛 저장과 같은 글로 쓴다 */
export const OLD_BAG_SIZE = 16
export const SKILL_SLOTS = 3
/** 저장의 칸 수. 쓸 수 있는 고리는 `rattleRings`다 */
export const RATTLE_SLOTS = 3
/** 생성점 번호는 `청크 번호 × 64 + 청크 안 순번`이고 청크는 256개다 */
export const SPAWN_COUNT = 256 * 64

/** 방울 고리의 수(06의 12.1절) */
export const rattleRings = (wedgesDriven: number) => Math.min(1 + wedgesDriven, RATTLE_SLOTS)
