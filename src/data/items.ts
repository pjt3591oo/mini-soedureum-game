// 장비의 등급과 부위, 분해(02의 12.3절, 03의 4절). 부위의 기본 수치는 식이라 balance.ts에 있다.
import type { SlotId, Tier } from '../shared/ids.ts'

/** 무작위로 떨어지는 등급. 백은은 방울 전용이다 */
export type ItemTier = Exclude<Tier, 'silver'>

export const AFFIX_COUNTS: Readonly<Record<ItemTier, number>> = {
  blackIron: 0,
  redCopper: 1,
  brass: 2,
  quenchSteel: 3,
  named: 3,
}

/** 떨어질 때 부위의 비중. 메머리의 계열 셋은 같다 */
export const SLOT_WEIGHTS: Readonly<Record<SlotId, number>> = {
  'slot.head': 40,
  'slot.apron': 30,
  'slot.tongGloves': 30,
}

/** 아이템 레벨 1의 분해 값. 레벨마다 10%씩 는다 */
const SALVAGE: Readonly<Record<ItemTier, number>> = {
  blackIron: 5,
  redCopper: 12,
  brass: 24,
  quenchSteel: 60,
  named: 90,
}
export const salvageOf = (tier: ItemTier, itemLevel: number) =>
  Math.round((SALVAGE[tier] * (9 + itemLevel)) / 10)
