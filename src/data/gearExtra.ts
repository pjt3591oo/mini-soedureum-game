// 넓힌 장비의 표(spec/growth.md의 2.1~2.3절): 부위의 기본값과 비중, 새 접사 여덟, 높은 등급으로 오르는 확률.
import {
  EXTRA_SLOT_IDS,
  type ExtraAffixId,
  type ExtraSlotId,
  type GearAffixId,
  type GearSlotId,
} from '../shared/growthIds.ts'
import type { AffixId, SlotId } from '../shared/ids.ts'
import { AFFIX_IDS, AFFIXES, affixLevel, affixRange } from './affixes.ts'
import type { DropSource } from './drops.ts'

export const OLD_SLOT_IDS = [
  'slot.head',
  'slot.apron',
  'slot.tongGloves',
] as const satisfies SlotId[]
/** 화면과 정렬의 차례다 */
export const GEAR_SLOT_IDS: readonly GearSlotId[] = [...OLD_SLOT_IDS, ...EXTRA_SLOT_IDS]
export const isExtraSlot = (slot: GearSlotId): slot is ExtraSlotId =>
  EXTRA_SLOT_IDS.some((each) => each === slot)

/** 새 부위의 기본 수치. 비어 있으면 0이다. 비율은 0.1이 10%다 */
export const hoodHealth = (itemLevel: number) => Math.round(2 + itemLevel / 2)
export const BOOTS_SPEED = 0.03
export const bootsArmor = (itemLevel: number) => Math.floor(itemLevel / 2)
export const beltFlask = (itemLevel: number) => (4 + Math.floor(itemLevel / 2)) / 100
export const sealSkill = (itemLevel: number) => (2 + 0.25 * itemLevel) / 100
export const tagQuench = (itemLevel: number) => (2 + 0.25 * itemLevel) / 100

/** 못골 밖에서 떨어질 때 부위의 비중. 못골은 items.ts의 `SLOT_WEIGHTS`다 */
export const WILD_SLOT_WEIGHTS: Readonly<Record<GearSlotId, number>> = {
  'slot.head': 24,
  'slot.apron': 13,
  'slot.tongGloves': 13,
  'slot.hood': 10,
  'slot.boots': 10,
  'slot.belt': 10,
  'slot.seal': 10,
  'slot.nameTag': 10,
}

type Range = readonly [min: number, max: number]

/** 아이템 레벨 1과 12의 최소·최대. 사이는 곧은 선이다 */
export const EXTRA_AFFIXES: Readonly<Record<ExtraAffixId, readonly [low: Range, high: Range]>> = {
  'affix.skillPower': [
    [3, 4],
    [6, 9],
  ],
  'affix.cooldown': [
    [2, 3],
    [4, 6],
  ],
  'affix.quenchPower': [
    [3, 4],
    [6, 9],
  ],
  'affix.heatGain': [
    [2, 3],
    [4, 6],
  ],
  'affix.critDamage': [
    [3, 5],
    [6, 10],
  ],
  'affix.ailResist': [
    [6, 8],
    [12, 18],
  ],
  'affix.flaskHeal': [
    [6, 8],
    [12, 18],
  ],
  'affix.eliteDamage': [
    [2, 4],
    [5, 8],
  ],
}
export const EXTRA_AFFIX_IDS = Object.keys(EXTRA_AFFIXES) as ExtraAffixId[]
const isExtraAffix = (id: GearAffixId): id is ExtraAffixId => Object.hasOwn(EXTRA_AFFIXES, id)

/** 새 부위마다 붙는 접사. 옛 셋의 것은 affixes.ts의 `slots`다 */
const EXTRA_POOLS: Readonly<Record<ExtraSlotId, readonly GearAffixId[]>> = {
  'slot.hood': [
    'affix.health',
    'affix.armor',
    'affix.ailResist',
    'affix.heatGain',
    'affix.skillPower',
  ],
  'slot.boots': [
    'affix.armor',
    'affix.moveSpeed',
    'affix.ailResist',
    'affix.healOnKill',
    'affix.health',
  ],
  'slot.belt': [
    'affix.flaskHeal',
    'affix.cooldown',
    'affix.eliteDamage',
    'affix.scrapGain',
    'affix.healOnKill',
  ],
  'slot.seal': [
    'affix.skillPower',
    'affix.cooldown',
    'affix.quenchPower',
    'affix.crit',
    'affix.critDamage',
  ],
  'slot.nameTag': [
    'affix.quenchPower',
    'affix.heatGain',
    'affix.critDamage',
    'affix.eliteDamage',
    'affix.scrapGain',
  ],
}

/** 그 부위에서 뽑는 접사. 못골의 장비에는 규칙형(`rules`)이 없다. 옛 부위의 차례는 옛 뽑기와 같다 */
export const affixPool = (slot: GearSlotId, rules = true): readonly GearAffixId[] =>
  isExtraSlot(slot)
    ? EXTRA_POOLS[slot]
    : AFFIX_IDS.filter((id) => (rules || !AFFIXES[id].rule) && AFFIXES[id].slots.includes(slot))

/** 뽑는 비중. 규칙형은 수치형의 절반이다(02의 12.2절) */
export const affixWeight = (id: GearAffixId): number =>
  !isExtraAffix(id) && AFFIXES[id].rule ? 1 : 2

/** 그 부위에 붙어 있을 수 있는 접사인가. 저장의 검사가 읽는다 */
export const fitsSlot = (id: GearAffixId, slot: GearSlotId): boolean =>
  isExtraSlot(slot)
    ? EXTRA_POOLS[slot].includes(id)
    : !isExtraAffix(id) && AFFIXES[id].slots.includes(slot)

export function gearAffixRange(id: GearAffixId, itemLevel: number): Range {
  if (!isExtraAffix(id)) return affixRange(id satisfies AffixId, itemLevel)
  const [low, high] = EXTRA_AFFIXES[id]
  const level = affixLevel(itemLevel)
  const at = (i: 0 | 1) => Math.round(low[i] + ((high[i] - low[i]) * (level - 1)) / 11)
  return [at(0), at(1)]
}

/** 황동이 담금강으로 오르는 확률(%). 아이템 레벨 5부터다 */
export const HIGH_CHANCE: Readonly<Record<DropSource | 'foreman', number>> = {
  common: 15,
  elite: 40,
  chest: 20,
  foreman: 30,
}
export const HIGH_FROM_LEVEL = 5
/** 이름쇠가 덤으로 나오는 확률(%). 아이템 레벨 4부터다 */
export const NAMED_CHANCE: Readonly<Record<DropSource, number>> = { common: 0, elite: 6, chest: 4 }
export const NAMED_FROM_LEVEL = 4
