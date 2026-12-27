// 접사 10종(02의 12.2절, 03의 4절 A3). 값은 모두 정수다.
import type { AffixId, SlotId } from '../shared/ids.ts'

export interface AffixDef {
  /** 규칙형. 못골에서는 나오지 않고, 같은 것이 둘이면 큰 값 하나만 듣는다. 효과는 `rebuildRules`에 있다 */
  rule: boolean
  slots: readonly SlotId[]
  /** 아이템 레벨 1과 12의 최소·최대. 사이는 곧은 선이다 */
  ends: readonly [low: Range, high: Range]
}
type Range = readonly [min: number, max: number]

export const AFFIXES: Readonly<Record<AffixId, AffixDef>> = {
  /** W +% */
  'affix.damage': {
    rule: false,
    slots: ['slot.head', 'slot.tongGloves'],
    ends: [
      [3, 5],
      [6, 10],
    ],
  },
  /** 공격 속도 +%. 합의 상한은 `AFFIX_SPEED_CAP` */
  'affix.attackSpeed': {
    rule: false,
    slots: ['slot.head', 'slot.tongGloves'],
    ends: [
      [2, 4],
      [5, 8],
    ],
  },
  /** 최대 생명 +% */
  'affix.health': {
    rule: false,
    slots: ['slot.apron', 'slot.tongGloves'],
    ends: [
      [4, 6],
      [8, 12],
    ],
  },
  /** 방어 + */
  'affix.armor': {
    rule: false,
    slots: ['slot.apron'],
    ends: [
      [3, 5],
      [9, 14],
    ],
  },
  /** 치명타 확률 +%p */
  'affix.crit': {
    rule: false,
    slots: ['slot.head', 'slot.tongGloves'],
    ends: [
      [2, 4],
      [5, 8],
    ],
  },
  /** 이동 속도 +%. 빛길과 더한다 */
  'affix.moveSpeed': {
    rule: false,
    slots: ['slot.apron'],
    ends: [
      [3, 4],
      [5, 8],
    ],
  },
  /** 나방이 아닌 적을 처치할 때마다 생명 + */
  'affix.healOnKill': {
    rule: false,
    slots: ['slot.head', 'slot.apron'],
    ends: [
      [1, 2],
      [3, 5],
    ],
  },
  /** 처치로 얻는 쇳조각 +% */
  'affix.scrapGain': {
    rule: false,
    slots: ['slot.tongGloves'],
    ends: [
      [10, 15],
      [20, 30],
    ],
  },
  /** 강공격의 적중 열기 +. 0.1 단위가 아니라 화면의 단위다 */
  'affix.heavyHeat': {
    rule: true,
    slots: ['slot.head', 'slot.tongGloves'],
    ends: [
      [2, 3],
      [4, 6],
    ],
  },
  /** 매질 장판의 지속 시간 +% */
  'affix.fieldDuration': {
    rule: true,
    slots: ['slot.apron', 'slot.tongGloves'],
    ends: [
      [15, 20],
      [30, 45],
    ],
  },
}
export const AFFIX_IDS = Object.keys(AFFIXES) as AffixId[]

/** 되울림의 장비는 레벨 12를 넘지만 접사는 거기서 멈춘다. 상한은 `ends`의 오른쪽이다 */
export const affixLevel = (itemLevel: number): number => Math.min(itemLevel, 12)

export function affixRange(id: AffixId, itemLevel: number): Range {
  const [low, high] = AFFIXES[id].ends
  const level = affixLevel(itemLevel)
  const at = (i: 0 | 1) => Math.round(low[i] + ((high[i] - low[i]) * (level - 1)) / 11)
  return [at(0), at(1)]
}
