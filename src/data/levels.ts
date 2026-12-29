// 레벨과 처치·지점의 보상(03의 3절 A1, 5.2절).
import type { ReadyEnemyId } from './enemies.ts'

/** 다음 레벨까지의 경험치. 첫 칸이 레벨 1에서 2까지다. 화면에는 비율만 보여 꺾임이 드러나지 않는다 */
export const XP_TO_NEXT = [410, 590, 2600, 2700, 3500, 4100, 4700, 5300, 2700, 3000, 5000] as const
export const LEVEL_MAX = XP_TO_NEXT.length + 1

/**
 * 이야기보다 앞선 레벨에서는 처치의 경험치가 준다. 떼를 다 잡아도 이야기 끝까지 오를 레벨이 남게 한다(03의 9.2절).
 * 이야기의 레벨은 `from`에서 꺾은 도편수마다 `perForeman`씩 오르고, 그보다 한 레벨 앞설 때마다 `mul`을 곱한다
 */
export const PACE = { from: 5, perForeman: 2, mul: 0.5 } as const
export const paceMul = (level: number, slain: number): number =>
  PACE.mul ** Math.max(level - PACE.from - PACE.perForeman * slain, 0)

/** 비틀쇠 하나를 1로 잰 보상. 덩이쇠에는 정예 배율이 이미 들어 있다 */
export const REWARD_GRADES = {
  'enemy.shambler': 1,
  'enemy.lidbearer': 1.5,
  'enemy.lunger': 1,
  /** 한 마리의 몫. 떼가 끝날 때 직접 죽인 수만큼 한꺼번에 준다 */
  'enemy.sootMoths': 0.1,
  'enemy.needler': 1.25,
  'enemy.lump': 6,
  /** 떼로 나온다. 스스로 터진 것은 아무것도 주지 않는다 */
  'enemy.sparker': 0.25,
  'enemy.kindler': 1.5,
  'enemy.ashUrn': 2,
  'enemy.ironCart': 6,
  /** 도둑의 보상은 들판의 사건이 준다 */
  'enemy.scrapThief': 1,
  'enemy.wheelet': 1,
  'enemy.mudHopper': 0.8,
  'enemy.gaffer': 1.1,
  'enemy.charHound': 1,
  'enemy.logThrower': 1.2,
  'enemy.slagCrab': 1.5,
  'enemy.spewer': 1.5,
  'enemy.frostBell': 1.25,
  'enemy.galeKite': 1,
  'enemy.castGuard': 1.1,
  'enemy.sledger': 2.5,
  'enemy.mireLurker': 1.25,
  'enemy.stumpling': 1.6,
  'enemy.oilLeech': 0.7,
  'enemy.icicleBack': 1.25,
  'enemy.craneHook': 1.1,
  'enemy.netCaster': 1.1,
  'enemy.branchHorn': 1.5,
  'enemy.slagRoller': 1.2,
  'enemy.rimeStilt': 1.1,
  'enemy.moldMaw': 1.2,
  'enemy.crucibleRat': 0.7,
  'enemy.lampBearer': 1.8,
  'enemy.wallHand': 2,
  'enemy.sootSweep': 1.2,
  'enemy.sootSheet': 0.9,
} as const satisfies Record<ReadyEnemyId, number>
/** 정예의 경험치와 쇳조각 */
export const ELITE_REWARD_MUL = 4

/** 1회성 지점의 경험치. 그때의 적 레벨 기준과 같은 레벨의 비틀쇠 몇 마리분인가. 도편수와 굴의 시렁은 M3에서 더한다 */
export const SITE_GRADES = { sideBell: 4, chest: 6, plate: 4, altar: 10 } as const
export type RewardSite = keyof typeof SITE_GRADES

/** 못골의 고정 레벨(01의 14.3절). `sites`는 1회성 지점의 경험치를 셈하는 레벨이다(03의 5.2절) */
export const POND_LEVELS = { common: [1, 2], elite: 2, chest: 2, sites: 1 } as const

export const xpOf = (enemyLevel: number, grade: number) =>
  Math.round((10 + 3 * (enemyLevel - 1)) * grade)
/** 쇳조각 접사를 더하기 전 */
export const scrapOf = (enemyLevel: number, grade: number) =>
  Math.round(((20 + 2 * (enemyLevel - 1)) * grade) / 10)
