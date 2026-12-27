// 곁종에서 하는 벼림의 값과 분해로 나오는 재료(spec/growth.md의 2.6, 2.7절).
import type { GearTier } from '../shared/growthIds.ts'

/** 플레이어의 레벨이 값에 곱하는 수 */
export const forgeScale = (playerLevel: number) => (9 + playerLevel) / 10

/** 접사 하나를 다시 굴리는 값. 쇳조각은 `forgeScale`을 곱해 반올림하고, 쇠비늘은 그대로다 */
export const REROLL_COST: Readonly<Partial<Record<GearTier, { scrap: number; scales: number }>>> = {
  redCopper: { scrap: 70, scales: 0 },
  brass: { scrap: 100, scales: 0 },
  quenchSteel: { scrap: 150, scales: 0 },
  named: { scrap: 200, scales: 2 },
}

export interface RaiseCost {
  to: GearTier
  scrap: number
  scales: number
  /** 세 지역의 재료 가운데 가장 많이 가진 한 종류에서 낸다 */
  region: number
}
/** 한 등급 올리는 값 */
export const RAISE_COST: Readonly<Partial<Record<GearTier, RaiseCost>>> = {
  blackIron: { to: 'redCopper', scrap: 60, scales: 3, region: 0 },
  redCopper: { to: 'brass', scrap: 150, scales: 6, region: 0 },
  brass: { to: 'quenchSteel', scrap: 300, scales: 6, region: 6 },
}
/** 이름쇠를 내 레벨로 되벼리는 값. 레벨을 곱하지 않는다 */
export const RENEW_COST = { scrap: 400, cores: 1 } as const

/** 분해하면 나오는 쇠비늘 */
export const SALVAGE_SCALES: Readonly<Record<GearTier, number>> = {
  blackIron: 0,
  redCopper: 0,
  brass: 1,
  quenchSteel: 2,
  named: 3,
}
