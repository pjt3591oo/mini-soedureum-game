import { expect, test } from 'vitest'
import { STRINGS_KO } from '../data/strings.ko.ts'
import type { SlotId } from '../shared/ids.ts'
import type { Item } from '../sim/save/schema.ts'
import { affixLines, itemName } from './gear.ts'
import { POND_STRINGS } from './pondStrings.ko.ts'

const make = (slot: SlotId, over: Partial<Item> = {}): Item => ({
  slot,
  tier: 'blackIron',
  itemLevel: 1,
  affixes: [],
  ...over,
})

test('이름은 등급과 계열이나 부위다', () => {
  expect(itemName(make('slot.head', { tier: 'redCopper', head: 'head.twin' }))).toBe('적동 쌍메')
  expect(itemName(make('slot.apron'))).toBe('흑철 앞치마')
  const affixes: Item['affixes'] = [{ id: 'affix.damage', value: 4 }]
  expect(affixLines(make('slot.head', { affixes }))).toEqual(['피해 +4%'])
})

test('두 문자열 표의 이름이 겹치지 않고, 문체를 지킨다', () => {
  expect(Object.keys(POND_STRINGS).filter((key) => key in STRINGS_KO)).toEqual([])
  for (const { text } of Object.values(POND_STRINGS)) expect(text).not.toMatch(/[!！]|니다|세요/)
})
