// 되울림의 단계와 벼린 단의 수(03의 14절). 모두 [가설]이다. 단계 0은 이야기이고, 그때는 어느 식도 값을 바꾸지 않는다.
import { ECHO_TIERS, MASTERY_IDS, type MasteryId, type MasteryPoints } from '../shared/echo.ts'
import type { DropDef, DropSource } from './drops.ts'
import { LEVEL_MAX } from './levels.ts'

// ── 세기 ──

/** 단계마다 오르는 적의 레벨. 땅 어디나 같다. 이야기의 끝은 일반 9~10, 도편수 11이다 */
export const tierLevels = (tier: number) => {
  const base = 9 + 2 * tier
  return {
    common: [base, base + 1] as [number, number],
    elite: base + 1,
    foreman: base + 2,
    chest: base + 1,
  }
}
/** 레벨에 더해 단계마다 늘어나는 적의 생명 */
export const tierHealth = (tier: number): number => 1 + 0.08 * tier
/** 레벨에 더해 단계마다 늘어나는, 플레이어가 받는 피해 */
export const tierDamage = (tier: number): number => 1 + 0.12 * tier

/** `open` 단계까지 연 저장에 있을 수 있는 가장 높은 아이템 레벨. 0은 되울림을 시작한 적 없는 저장이다 */
export const itemLevelMost = (open: number): number =>
  open > 0 ? tierLevels(Math.min(open, ECHO_TIERS)).foreman : LEVEL_MAX

/** 상점의 진열과 보따리, 재벼림의 값, 되벼리는 레벨이 따르는 레벨. 되울림에서는 그 단계의 일반 적보다 낮지 않다 */
export const craftLevel = (playerLevel: number, tier: number): number =>
  tier > 0 ? Math.max(playerLevel, tierLevels(tier).common[0]) : playerLevel

// ── 무리 ──

export const TIER_PACK = {
  /** 단계마다 무리의 구성원이 이 비율만큼 는다. 올림한다 */
  more: 0.05,
  /** 한 무리의 상한. 죽은 구성원을 32비트로 적는다 */
  most: 28,
  /** 늘어난 적이 본디 자리에서 비껴 서는 거리(m) */
  aside: 0.7,
  /** 정예가 없는 무리의 하나가 정예로 서는 확률(%) */
  eliteBase: 10,
  elitePerTier: 4,
  /** 이 단계부터 정예가 성질을 둘 갖는다 */
  twoFrom: 4,
} as const

// ── 보상 ──

/** 되울림의 장비 등급. 떨어질 확률과 수는 못골 밖의 것(`WILD_DROPS`)을 쓴다 */
export const TIER_DROPS: Readonly<Record<DropSource | 'foreman', DropDef['tiers']>> = {
  common: { blackIron: 20, redCopper: 45, brass: 35 },
  elite: { blackIron: 0, redCopper: 40, brass: 60 },
  chest: { blackIron: 0, redCopper: 35, brass: 65 },
  foreman: { blackIron: 0, redCopper: 0, brass: 100 },
}
/** 황동이 담금강으로 오르는 확률(`HIGH_CHANCE`)에 단계마다 더하는 %p */
export const TIER_HIGH = 3

/** 이름쇠가 나오는 확률(천분율). 이야기는 정예 60, 상자 40이다 */
export const tierNamed = (source: DropSource, tier: number): number =>
  ({ common: 2 + tier, elite: 80 + 20 * tier, chest: 100 + 20 * tier })[source]
/** 도편수는 이름쇠 하나를 반드시 주고, 이 확률(%)로 하나를 더 준다. 종의 혀는 여기에 `tongue`을 더한다 */
export const foremanMore = (tier: number): number => 10 + 5 * tier
export const TIER_BOSS = { tongue: 30, cores: 2, tongueCores: 4, tongueGrade: 2 } as const
/** 이미 얻은 스킬이나 방울을 대신하는 상자의 수(`WILD_DROPS.chest`) */
export const SITE_CHESTS = 1

// ── 벼린 단 ──

/** 갈래마다의 상한 */
export const MASTERY_CAPS: MasteryPoints = {
  'mastery.edge': 15,
  'mastery.hide': 15,
  'mastery.haste': 15,
  'mastery.gather': 15,
}
export const MASTERY_MOST = MASTERY_IDS.reduce((sum, id) => sum + MASTERY_CAPS[id], 0)

/** 점수 하나의 효과. 0.1이 10%다. 능력치와 장비의 상한 밖에서 더한다 */
export const MASTERY_GAINS = {
  /** W에 곱한다 */
  edge: { power: 0.02 },
  /** 최대 생명에 곱하고 방어에 더한다 */
  hide: { health: 0.015, armor: 1 },
  haste: { attackSpeed: 0.005, moveSpeed: 0.004, cooldown: 0.005 },
  /** 줍는 거리(m)와 쇳조각(%) */
  gather: { reach: 0.1, scrap: 3 },
} as const satisfies Record<string, Record<string, number>>

/** 다음 단까지의 경험치. 다 찬 뒤에는 마지막 값이 이어진다 */
export const masteryXp = (rank: number): number => 3000 + 500 * Math.min(rank, MASTERY_MOST)
/** 갈래가 모두 찬 뒤 단마다 받는 쇳조각 */
export const MASTERY_SCRAP = 150

export const isMastery = (id: string): id is MasteryId =>
  (MASTERY_IDS as readonly string[]).includes(id)
