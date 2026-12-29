// 도전 굴 "깊은 거푸집"의 입구, 조건, 방마다의 무리, 보상(02의 8.5절, 03의 15절). 값은 모두 [가설]이다. 시간은 틱, 거리는 m다.
import type {
  DelveBonusId,
  DelveCondId,
  DelveGateId,
  DelveHardId,
  DelveHelpId,
} from '../shared/delve.ts'
import type { DeepBossId, EnemyId, PoiId, RegionId } from '../shared/ids.ts'
import type { Vec2 } from '../shared/types.ts'
import { moduleAt, type Structure } from './world/structures.ts'
import type { PoiDef } from './world/worldDef.ts'

export interface DelveGateDef extends Vec2 {
  id: DelveGateId
  /** 가까운 곁종. 쓰는 것의 `poi`다 */
  bell: PoiId
  region: RegionId
  /** 입구 구조물의 폭이 뻗는 방향. 앞은 여기에 90도를 더한 쪽이다 */
  facing: number
}
/** 앞면이 카메라를 본다 */
const FACE = Math.PI / 4
export const DELVE_GATES: readonly DelveGateDef[] = [
  {
    ...{ id: 'delve.village', bell: 'poi.sluiceBell', region: 'region.pondVillage' },
    ...{ x: 387, z: 857, facing: FACE },
  },
  {
    ...{ id: 'delve.charWood', bell: 'poi.stokeBell', region: 'region.charWood' },
    ...{ x: 327, z: 501, facing: FACE },
  },
  {
    ...{ id: 'delve.slagFlat', bell: 'poi.stackBell', region: 'region.slagFlat' },
    ...{ x: 723, z: 514, facing: FACE },
  },
  {
    ...{ id: 'delve.coldRidge', bell: 'poi.stepBell', region: 'region.coldRidge' },
    ...{ x: 516, z: 290, facing: FACE },
  },
]
/** 그 지역의 입구 구조물. 골짜기의 배치가 넣는다 */
export const mouthsIn = (region: RegionId): Structure[] =>
  DELVE_GATES.filter((each) => each.region === region).map((each) =>
    moduleAt('delveMouth', { x: each.x, z: each.z }, each.facing),
  )
/** 이 종을 울려야 열린다. 숯막 숲에 들 수 있는 때다 */
export const DELVE_OPENS_AT: PoiId = 'poi.gateBell'
/** 입구 앞에 서는 자리는 구조물의 가운데에서 앞으로 이만큼이다 */
export const DELVE_MOUTH = { ahead: 3.1, radius: 1.6 } as const
export const frontOf = (
  { x, z, facing }: DelveGateDef,
  ahead: number = DELVE_MOUTH.ahead,
): Vec2 => ({
  x: x - ahead * Math.sin(facing),
  z: z + ahead * Math.cos(facing),
})

// ── 방 ──

export const DELVE = {
  /** 끝 방 앞의 싸움 방 */
  rooms: [5, 6] as const,
  /** 방마다 두 물결. 첫째는 미리 서 있고, 남은 수가 `callAt` 이하면 둘째가 온다 */
  waves: [23, 20] as const,
  callAt: 8,
  /** 뒤의 방일수록 방마다 이만큼 는다 */
  morePerRoom: 2,
  /** 되울림에서 곱하는 마릿수 */
  echoMul: 1.35,
  /** 졸개의 비율 */
  minorShare: 0.55,
  /** 방에 정예가 설 확률(%). 첫 방에는 없다 */
  eliteChance: 60,
  /** 끝 방의 정예 떼 */
  end: { elites: 3, waves: [26, 22] as const },
  /** 끝 방에 이만큼 들어서면 뒤의 문이 닫힌다 */
  shutAt: 3,
  /** 제한 시간. 싸움 방마다와 끝 방 */
  par: { room: 3_000, last: 5_400, echoMul: 1.15 },
} as const

/** 방에 섞이는 원형의 비중. 이야기의 초반에 아직 만나지 않은 것도 나온다 */
export const DELVE_FOES: Readonly<Partial<Record<EnemyId, number>>> = {
  'enemy.shambler': 14,
  'enemy.lunger': 12,
  'enemy.needler': 7,
  'enemy.lidbearer': 7,
  'enemy.sparker': 12,
  'enemy.kindler': 4,
  'enemy.ashUrn': 4,
}
/**
 * 방의 주인공. 방마다 다른 것이 비중 `weight`로 가장 많이 서고, 곁들이가 `side`로 따른다. 첫 방부터 한 방 걸러 입구가 있는
 * 지역의 것이 서고, 그 사이와 나머지는 다른 지역의 것이다. 저마다의 차례는 굴의 시드가 정한다
 */
export const DELVE_STARS: readonly { star: EnemyId; side: EnemyId; home: RegionId }[] = [
  { star: 'enemy.mudHopper', side: 'enemy.gaffer', home: 'region.pondVillage' },
  { star: 'enemy.gaffer', side: 'enemy.mireLurker', home: 'region.pondVillage' },
  { star: 'enemy.mireLurker', side: 'enemy.mudHopper', home: 'region.pondVillage' },
  { star: 'enemy.netCaster', side: 'enemy.mudHopper', home: 'region.pondVillage' },
  { star: 'enemy.charHound', side: 'enemy.logThrower', home: 'region.charWood' },
  { star: 'enemy.stumpling', side: 'enemy.charHound', home: 'region.charWood' },
  { star: 'enemy.branchHorn', side: 'enemy.stumpling', home: 'region.charWood' },
  { star: 'enemy.slagCrab', side: 'enemy.spewer', home: 'region.slagFlat' },
  { star: 'enemy.oilLeech', side: 'enemy.slagCrab', home: 'region.slagFlat' },
  { star: 'enemy.spewer', side: 'enemy.oilLeech', home: 'region.slagFlat' },
  { star: 'enemy.slagRoller', side: 'enemy.slagCrab', home: 'region.slagFlat' },
  { star: 'enemy.galeKite', side: 'enemy.icicleBack', home: 'region.coldRidge' },
  { star: 'enemy.frostBell', side: 'enemy.galeKite', home: 'region.coldRidge' },
  { star: 'enemy.rimeStilt', side: 'enemy.frostBell', home: 'region.coldRidge' },
  { star: 'enemy.castGuard', side: 'enemy.sledger', home: 'region.greatFoundry' },
  { star: 'enemy.craneHook', side: 'enemy.castGuard', home: 'region.greatFoundry' },
  { star: 'enemy.moldMaw', side: 'enemy.craneHook', home: 'region.greatFoundry' },
]
export const DELVE_STAR_SHARE = { weight: 75, side: 18 } as const
/** 한 물결에 이보다 많이 서지 않는 원형 */
export const DELVE_FOE_MOST: Readonly<Partial<Record<EnemyId, number>>> = {
  'enemy.needler': 3,
  'enemy.lidbearer': 3,
  'enemy.kindler': 1,
  'enemy.ashUrn': 1,
  'enemy.sparker': 5,
  'enemy.logThrower': 4,
  'enemy.spewer': 8,
  'enemy.frostBell': 9,
  'enemy.sledger': 2,
  'enemy.icicleBack': 4,
  'enemy.netCaster': 4,
  'enemy.branchHorn': 8,
  'enemy.slagRoller': 4,
}
/** 졸개로 서는 원형. 나머지는 온전하다 */
export const DELVE_MINORS: readonly EnemyId[] = [
  ...(['enemy.shambler', 'enemy.lunger', 'enemy.mudHopper', 'enemy.gaffer'] as const),
  ...(['enemy.charHound', 'enemy.logThrower', 'enemy.slagCrab', 'enemy.spewer'] as const),
  ...(['enemy.frostBell', 'enemy.galeKite', 'enemy.castGuard', 'enemy.mireLurker'] as const),
  ...(['enemy.stumpling', 'enemy.oilLeech', 'enemy.icicleBack', 'enemy.craneHook'] as const),
  ...(['enemy.netCaster', 'enemy.branchHorn', 'enemy.slagRoller', 'enemy.rimeStilt'] as const),
  'enemy.moldMaw',
]
/** 정예로 서는 원형. 무쇠 수레는 스스로 정예급이다 */
export const DELVE_ELITES: readonly EnemyId[] = [
  ...(['enemy.shambler', 'enemy.lidbearer', 'enemy.lunger', 'enemy.ironCart'] as const),
]

// ── 조건 ──

export const DELVE_HARD = {
  sparkers: { count: 5 },
  /** 싸우는 동안 플레이어를 지나 방을 가로지른다. 보스의 방에서는 `bossEvery`로 드물다 */
  meltLines: { every: 270, bossEvery: 540, ticks: 72, width: 2.4, damageMul: 0.9 },
  lastEmbers: { chance: 45, ticks: 66, radius: 1.7, damageMul: 0.8, most: 10 },
  narrowLight: { mul: 0.55 },
  moreElites: { mul: 2 },
  bigPacks: { mul: 1.4 },
} as const
export const DELVE_HELP = {
  lightFoes: { health: 0.65, speed: 1.2 },
  /** `every`틱마다 이만큼(0.1 단위) */
  risingHeat: { every: 6, heat: 6 },
  quickHands: { ticks: 18 },
  /** 처치마다의 확률(%)에 더한다 */
  moreOrbs: { chance: 14 },
  roomFlask: { charges: 1 },
  /** 이 틱마다 한 번은 줄지 않는다 */
  longSpree: { every: 2 },
} as const satisfies Record<string, object>

/** 함께 나오지 않는 짝 */
export const DELVE_CLASH: readonly (readonly [DelveHardId, DelveHelpId])[] = [
  ['hard.dryFlask', 'help.roomFlask'],
]
export const isHard = (id: DelveCondId): id is DelveHardId => id.startsWith('hard.')

// ── 보상 ──

export const DELVE_REWARD = {
  /** 끝 상자의 장비 수와 등급 */
  gear: 6,
  extraGear: 3,
  tiers: { blackIron: 0, redCopper: 35, brass: 65 },
  /** 이름쇠가 나올 확률(천분율). 되울림은 단계마다 더한다 */
  named: { story: 220, echo: 380, perTier: 40, extra: 0.4 },
  /** 처치 하나의 경험치와 쇳조각에 대한 등급. 정예 열둘쯤이다 */
  xpGrade: 26,
  scrapGrade: 30,
  goods: { scales: 6, region: 3, usable: 2 },
  /** 되울림에서만 나오는 도편수의 심 */
  core: 1,
} as const
/** 고른 카드의 덤 */
export const DELVE_BONUS: Readonly<Record<DelveBonusId, number>> = {
  /** 장비 셋 더 */
  'bonus.gear': 3,
  /** 이름쇠의 확률에 더한다(천분율) */
  'bonus.named': 250,
  /** 곱한다 */
  'bonus.scrap': 2.5,
  'bonus.goods': 2.5,
  'bonus.xp': 2,
}

// ── 들판의 터 ──

/** 되울림 2단계부터 새 보스가 서는 터. 지형이 반경 17 m쯤 비고 무리가 적은 자리다 */
const deepYard = (id: PoiId, boss: DeepBossId, region: RegionId, x: number, z: number): PoiDef => ({
  ...{ id, boss, region, kind: 'foremanYard', district: null, at: { x, z } },
  ...{ facing: Math.PI / 4, template: '', main: false },
})
export const DEEP_YARDS: readonly PoiDef[] = [
  deepYard('poi.anvilYard', 'boss.anvilBack', 'region.slagFlat', 676, 500),
  deepYard('poi.wheelYard', 'boss.millWheel', 'region.pondVillage', 364, 948),
]
