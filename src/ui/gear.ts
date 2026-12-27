// 장비의 이름과 접사를 화면의 글로 옮긴다. 견주기와 값은 tidy/tidyModel.ts에 있다.
import type { ItemTier } from '../data/items.ts'
import { SETS } from '../data/sets.ts'
import type { GearAffixId, GearSlotId, SetId, UniqueId } from '../shared/growthIds.ts'
import type { HeadId } from '../shared/ids.ts'
import { headName } from './jobs.tsx'
import { say } from './pondStrings.ko.ts'

/** 저장의 `Item`과 같은 모양이다. UI는 저장 형식을 가져오지 않는다 */
export interface GearItem {
  readonly slot: GearSlotId
  readonly head?: HeadId
  readonly tier: ItemTier
  readonly itemLevel: number
  readonly affixes: readonly { readonly id: GearAffixId; readonly value: number }[]
  readonly unique?: UniqueId
  /** 벌의 부위. 등급은 담금강이다 */
  readonly set?: SetId
  readonly locked?: true
}
/** 색과 표시를 고르는 이름. 벌은 등급보다 벌이 먼저다 */
export type LookTier = ItemTier | 'set'
export const lookOf = ({ tier, set }: Pick<GearItem, 'tier' | 'set'>): LookTier =>
  set ? 'set' : tier

/** 등급은 고리의 수로 알린다(04의 14.4절). 벌은 고리 대신 문장이다 */
export const TIER_RINGS: Readonly<Record<LookTier, number>> = {
  blackIron: 0,
  redCopper: 1,
  brass: 2,
  quenchSteel: 3,
  named: 3,
  set: 0,
}

export function itemName({ slot, head, tier, unique, set }: GearItem): string {
  if (unique) return say(unique)
  // 벌의 무기는 그 직업의 것이라, 다른 직업이 들고 있어도 제 이름으로 부른다
  if (set) return say(`${set}.piece`, head ? headName(head, SETS[set].job) : say(slot))
  return `${say(`tier.${tier}`)} ${head ? headName(head) : say(slot)}`
}

export const affixLines = ({ affixes }: GearItem): string[] =>
  affixes.map(({ id, value }) => say(id, value))
