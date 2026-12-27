// 무엇이 장비를 몇 점, 어떤 등급으로 떨어뜨리는가(01의 12.3절, 02의 12.3절).
import type { HighTier } from '../shared/growthIds.ts'
import type { ItemTier } from './items.ts'

export interface DropDef {
  /** 떨어뜨릴 확률(%) */
  chance: number
  count: number
  /** 등급의 비중. 합이 100이다 */
  tiers: Readonly<Record<Exclude<ItemTier, HighTier>, number>>
}

/** 떼를 쓸어버리는 전투에 맞춘 값이다(02의 12.3절). 못골. 황동과 규칙형 접사가 없다 */
export const POND_DROPS = {
  common: { chance: 11, count: 1, tiers: { blackIron: 70, redCopper: 30, brass: 0 } },
  elite: { chance: 100, count: 3, tiers: { blackIron: 40, redCopper: 60, brass: 0 } },
  chest: { chance: 100, count: 4, tiers: { blackIron: 40, redCopper: 60, brass: 0 } },
} as const satisfies Record<string, DropDef>
/** 못골 밖(02의 12.3절). 규칙형 접사는 아직 없다 */
export const WILD_DROPS = {
  common: { chance: 14, count: 1, tiers: { blackIron: 46, redCopper: 38, brass: 16 } },
  elite: { chance: 100, count: 3, tiers: { blackIron: 15, redCopper: 50, brass: 35 } },
  chest: { chance: 100, count: 4, tiers: { blackIron: 10, redCopper: 45, brass: 45 } },
} as const satisfies Record<DropSource, DropDef>
export const FOREMAN_DROPS = {
  chance: 100,
  count: 6,
  tiers: { blackIron: 0, redCopper: 40, brass: 60 },
} as const satisfies DropDef
export type DropSource = keyof typeof POND_DROPS
