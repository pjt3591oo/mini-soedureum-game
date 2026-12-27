// 쓰는 물건 8과 재료 5(spec/growth.md의 2.5, 2.6절). 시간은 플레이어 틱, 열기는 0.1 단위다.
import type { GoodId, MaterialId, UsableGoodId } from '../shared/growthIds.ts'
import type { RegionId } from '../shared/ids.ts'
import type { DropSource } from './drops.ts'

export interface GoodCost {
  scrap: number
  material?: { id: MaterialId; count: number }
}

/** 만드는 값. 화면과 뽑기의 차례다 */
export const GOODS: Readonly<Record<UsableGoodId, GoodCost>> = {
  'good.salve': { scrap: 30 },
  'good.emberLump': { scrap: 40, material: { id: 'material.charResin', count: 1 } },
  'good.scaleOil': { scrap: 40, material: { id: 'material.ironScale', count: 3 } },
  'good.coldCloth': { scrap: 40, material: { id: 'material.ridgeSalt', count: 1 } },
  'good.whetstone': { scrap: 40, material: { id: 'material.slagGlass', count: 1 } },
  'good.washAsh': { scrap: 20, material: { id: 'material.charResin', count: 1 } },
  'good.lampOil': { scrap: 20, material: { id: 'material.ironScale', count: 2 } },
  'good.returnCord': { scrap: 80, material: { id: 'material.ironScale', count: 4 } },
}
export const USABLE_GOOD_IDS = Object.keys(GOODS) as UsableGoodId[]

/** 물건의 효과. 비율은 0.1이 10%다 */
export const GOOD_EFFECTS = {
  salve: { ticks: 300, heal: 0.2 },
  /** 990을 넘지 않아 끓음을 열지 못한다 */
  emberLump: { heat: 300, limit: 990 },
  scaleOil: { ticks: 1800, taken: 0.1 },
  coldCloth: { ticks: 1800, timeMul: 0.5 },
  whetstone: { ticks: 1800, crit: 0.08 },
  /** 넓어지는 빛과, 지도에서 함께 켜는 자취의 반경(m) */
  lampOil: { ticks: 3600, light: 2, trail: 16 },
} as const

/** 화면의 차례다 */
export const MATERIAL_IDS = [
  'material.ironScale',
  'material.charResin',
  'material.slagGlass',
  'material.ridgeSalt',
  'material.foremanCore',
] as const satisfies MaterialId[]
export const GOOD_IDS: readonly GoodId[] = [...USABLE_GOOD_IDS, ...MATERIAL_IDS]

/** 지역의 재료. 표의 차례가 등급을 올릴 때 고르는 차례다 */
export const REGION_MATERIALS = [
  ['region.charWood', 'material.charResin'],
  ['region.slagFlat', 'material.slagGlass'],
  ['region.coldRidge', 'material.ridgeSalt'],
] as const satisfies [RegionId, MaterialId][]
export type RegionMaterialId = (typeof REGION_MATERIALS)[number][1]

/** 처치와 상자가 주는 것. 확률은 %다 */
export const MATERIAL_DROPS: Readonly<Record<DropSource, { scale: Roll; region: Roll }>> = {
  common: { scale: { chance: 12, count: 1 }, region: { chance: 6, count: 1 } },
  elite: { scale: { chance: 100, count: 2 }, region: { chance: 100, count: 1 } },
  chest: { scale: { chance: 0, count: 0 }, region: { chance: 100, count: 2 } },
}
interface Roll {
  chance: number
  count: number
}
/** 일반 적은 고약만, 정예와 못골 밖의 상자는 아무거나 준다 */
export const GOOD_DROPS = {
  common: { chance: 2, count: 1 },
  elite: { chance: 25, count: 1 },
  chest: { chance: 100, count: 2 },
} as const satisfies Record<DropSource, Roll>
/** 못골의 상자마다 주는 고약 */
export const POND_CHEST_SALVES = 2

/** 상한을 넘긴 물건 하나가 바뀌는 쇳조각 */
export const SPILLED_GOOD_SCRAP = 10
