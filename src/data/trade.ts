// 물목 마을의 상점(02의 물목 마을 절, 03의 10.1절). 화폐는 쇳조각이다. 값은 모두 가설이다.
import type { GearTier, GoodId, MaterialId, UsableGoodId } from '../shared/growthIds.ts'
import { GOODS, MATERIAL_IDS, USABLE_GOOD_IDS } from './goods.ts'
import { salvageOf } from './items.ts'

export const TRADE = {
  /** 대장장이가 늘어놓는 장비. 부위가 서로 다르다 */
  gear: 6,
  /** 새 물건이 들어올 때까지. 10분 */
  restockTicks: 36_000,
  /** 재료는 들일 때마다 종류마다 이만큼이다 */
  materialStock: 5,
  materialPrice: 50,
  /** 되살 수 있는 마지막 물건의 수 */
  buyBack: 8,
  /** 분해로 얻는 쇳조각에 곱한다 */
  gearMul: 16,
  sellMul: 1.5,
  /** 그 레벨의 대장장이 황동 값에 곱한다 */
  bundleMul: 0.6,
  /** 쓰는 물건은 만드는 쇳조각의 세 배에 재료 하나마다 30이다 */
  goodMul: 3,
  goodMaterial: 30,
} as const

/** 심쇠는 도편수만 준다 */
export const SHOP_MATERIALS: readonly MaterialId[] = MATERIAL_IDS.filter(
  (id) => id !== 'material.foremanCore',
)
/** 화면의 차례다 */
export const SHOP_GOODS: readonly GoodId[] = [...USABLE_GOOD_IDS, ...SHOP_MATERIALS]

type Weights = Readonly<Record<GearTier, number>>
/** 대장장이의 등급. 레벨 2까지는 흑철과 적동만이고, 담금강은 레벨 7부터다. 이름쇠는 팔지 않는다 */
export function smithTiers(level: number): Weights {
  const weights = { blackIron: 25, redCopper: 45, brass: 25, quenchSteel: 5, named: 0 }
  if (level <= 2) return { ...weights, brass: 0, quenchSteel: 0 }
  return level < 7 ? { ...weights, brass: 30, quenchSteel: 0 } : weights
}
/** 보따리의 등급(%) */
export const BUNDLE_TIERS: Weights = {
  blackIron: 30,
  redCopper: 45,
  brass: 18,
  quenchSteel: 5,
  named: 2,
}

/** 벌이 열린 뒤 보따리의 담금강이 이만큼에 하나는 벌의 부위다 */
export const BUNDLE_SET_IN = 3

export const gearPrice = (tier: GearTier, itemLevel: number): number =>
  salvageOf(tier, itemLevel) * TRADE.gearMul
export const sellPrice = (tier: GearTier, itemLevel: number): number =>
  Math.round(salvageOf(tier, itemLevel) * TRADE.sellMul)
export const bundlePrice = (level: number): number =>
  Math.round(gearPrice('brass', level) * TRADE.bundleMul)
export function goodPrice(good: GoodId): number {
  if (!Object.hasOwn(GOODS, good)) return TRADE.materialPrice
  const { scrap, material } = GOODS[good as UsableGoodId]
  return scrap * TRADE.goodMul + (material?.count ?? 0) * TRADE.goodMaterial
}
