import { expect, test } from 'vitest'
import type { GrowthData, StatLineData } from '../../shared/growth.ts'
import type { Item } from '../../shared/types.ts'
import { raiseCost } from '../../sim/growth/forge.ts'
import { ENGRAVING_TIERS, rattleRings } from '../../sim/save/catalog.ts'
import { createNewSave } from '../../sim/save/schema.ts'
import type { RunView } from '../../sim/view.ts'
import { pointsOn, TIDY_TABS } from '../openTabs.ts'
import { dropCommands } from './dragItem.ts'
import { ENGRAVING_PAIRS, passiveValues, skillNumbers } from './skillFacts.ts'
import {
  canPay,
  goodLimit,
  headChanges,
  openRings,
  raiseOf,
  regionMaterial,
  rerollCost,
  salvageMany,
  sheetChanges,
} from './tidyModel.ts'

const item = (over: Partial<Item> = {}): Item => ({
  ...{ slot: 'slot.apron', tier: 'blackIron', itemLevel: 1, affixes: [] },
  ...over,
})
/** 화면이 읽는 칸만 채운 회차 */
function runWith(over: Partial<RunView> = {}, growth: Partial<GrowthData> = {}): RunView {
  const { equipped } = createNewSave(1)
  const base = {
    ...{ level: 1, skills: [], rattles: [], bells: [], done: [], chests: [], wedgesDriven: 0 },
    ...{ scrap: 0, bag: Array(24).fill(null), equipped, threatened: false },
    growth: {
      ...{ goods: {}, worn: {}, stash: Array(48).fill(null), quick: [null, null, null, null] },
      ...{
        atBell: false,
        atForge: false,
        atStash: false,
        points: { attribute: 0, skill: 0 },
        canRank: [],
        nextEngraving: null,
      },
      ...growth,
    },
  }
  return { ...base, ...over } as unknown as RunView
}

test('첫 장비만 든 회차에도 일곱 탭이 모두 있다', () => {
  expect(TIDY_TABS).toEqual([
    ...['gear', 'attributes', 'skills', 'engravings', 'map', 'records', 'feats'],
  ])
  const total = TIDY_TABS.reduce((sum, tab) => sum + pointsOn(tab, runWith()), 0)
  expect(total).toBe(0)
})

test('올릴 것이 없으면 스킬 점수를 부르지 않는다', () => {
  const points = { attribute: 3, skill: 2 }
  expect(pointsOn('attributes', runWith({}, { points }))).toBe(3)
  expect(pointsOn('skills', runWith({}, { points }))).toBe(0)
  expect(pointsOn('skills', runWith({}, { points, canRank: ['passive.callus'] }))).toBe(2)
})

test('끌어 놓기: 부위가 맞는 자리에만 끼고, 보관함은 곁종 곁에서만 쓴다', () => {
  const bag = [item(), item({ slot: 'slot.boots' }), null]
  const run = runWith({ bag })
  const from = { in: 'bag', index: 0 } as const
  expect(dropCommands(from, { in: 'worn', slot: 'slot.apron' }, run)).toEqual([
    { type: 'equip', index: 0 },
  ])
  expect(dropCommands(from, { in: 'worn', slot: 'slot.boots' }, run)).toBeNull()
  expect(dropCommands(from, { in: 'bag', index: 2 }, run)).toHaveLength(1)
  expect(dropCommands(from, { in: 'bag', index: 0 }, run)).toBeNull()
  expect(dropCommands(from, { in: 'stash', index: 0 }, run)).toBeNull()
  expect(
    dropCommands(from, { in: 'stash', index: 0 }, runWith({ bag }, { atStash: true })),
  ).toEqual([{ type: 'moveItem', from, to: { in: 'stash', index: 0 } }])
  // 옛 세 부위는 벗을 수 없다
  const apron = { in: 'worn', slot: 'slot.apron' } as const
  expect(dropCommands(apron, { in: 'bag', index: 2 }, run)).toBeNull()
  expect(dropCommands({ in: 'worn', slot: 'slot.boots' }, { in: 'bag', index: 2 }, run)).toEqual([
    { type: 'unequip', slot: 'slot.boots' },
  ])
  // 적이 가까우면 장비는 못 바꾸고 빠른 칸만 바꾼다
  const skill = { in: 'skill', skill: 'skill.ringIron' } as const
  expect(dropCommands(skill, { in: 'skillSlot', index: 1 }, run)).toHaveLength(1)
  const boss = runWith({ bag, skillLock: 'boss' })
  expect(dropCommands(skill, { in: 'skillSlot', index: 1 }, boss)).toBeNull()
  expect(dropCommands(from, { in: 'worn', slot: 'slot.apron' }, boss)).toHaveLength(1)
  const near = runWith({ bag, threatened: true })
  expect(dropCommands(from, { in: 'worn', slot: 'slot.apron' }, near)).toBeNull()
  expect(dropCommands({ in: 'good', good: 'good.salve' }, { in: 'quick', index: 1 }, near)).toEqual(
    [{ type: 'setQuick', slot: 1, good: 'good.salve' }],
  )
})

test('열린 방울 고리의 수는 sim이 받는 수와 같다', () => {
  for (const wedgesDriven of [0, 1, 2, 3] as const) {
    expect(openRings({ wedgesDriven })).toBe(rattleRings(wedgesDriven))
  }
})

test('한꺼번에 분해는 잠근 것과 이름쇠를 남긴다', () => {
  const bag = [
    item(),
    item({ locked: true }),
    item({ tier: 'brass' }),
    item({ tier: 'named', unique: 'unique.sootApron' }),
    null,
  ]
  // 처음의 앞치마보다 낫지 않은 것만 없어진다
  const run = runWith({ bag })
  expect(salvageMany(run, 'blackIron').indices).toEqual([0])
  expect(salvageMany(run, 'brass')).toMatchObject({ indices: [0, 2], scales: 1 })
})

test('벼림의 값은 내 레벨과 되울림의 단계를 따르고, 지역 재료는 가장 많은 것에서 낸다', () => {
  expect(rerollCost(item(), runWith())).toBeNull()
  expect(rerollCost(item({ tier: 'brass', itemLevel: 3 }), runWith({ level: 11 }))?.scrap).toBe(200)
  const goods = { 'material.slagGlass': 7, 'material.ridgeSalt': 7, 'material.ironScale': 6 }
  expect(regionMaterial(goods)).toBe('material.slagGlass')
  const run = runWith({ level: 5, scrap: 420 }, { goods })
  const raise = raiseOf(item({ tier: 'brass' }), run)
  expect(raise?.to).toBe('quenchSteel')
  // 03의 k는 플레이어 레벨이다. sim이 받는 값과 같아야 한다
  expect(raise?.cost.scrap).toBe(raiseCost(item({ tier: 'brass' }), 5, goods)?.scrap)
  expect(raise && canPay(run, raise.cost)).toBe(true)
  // 되울림에서는 그 단계의 일반 적 레벨이다(3단계 15)
  const echo = { tier: 3 } as RunView['echo']
  expect(rerollCost(item({ tier: 'brass' }), runWith({ level: 12, echo }))?.scrap).toBe(240)
  expect(raiseOf(item({ tier: 'named', itemLevel: 14 }), runWith({ level: 12, echo }))?.to).toBe(
    'named',
  )
  // 이름쇠는 내 레벨에 닿으면 더 벼리지 않는다
  expect(raiseOf(item({ tier: 'named', itemLevel: 5 }), run)).toBeNull()
  expect(raiseOf(item({ tier: 'named', itemLevel: 4 }), run)?.to).toBe('named')
})

test('일곱 주머니를 차면 두 개씩 더 가진다', () => {
  const belt = item({ slot: 'slot.belt', tier: 'named', unique: 'unique.sevenPouches' })
  expect(goodLimit('good.salve', runWith())).toBe(5)
  expect(goodLimit('good.returnCord', runWith({}, { worn: { 'slot.belt': belt } }))).toBe(4)
})

test('견주기의 차이는 보이는 두 숫자의 차와 같다', () => {
  const line = (value: number, unit: StatLineData['unit'] = 'percent'): StatLineData => ({
    ...{ id: 'sheet.critChance', value, unit, parts: [] },
  })
  expect(sheetChanges([line(0.0504)], [line(0.0496)])).toEqual([])
  expect(sheetChanges([line(0.05)], [line(0.082)])).toMatchObject([
    { was: '5%', next: '8.2%', by: '3.2%', up: true },
  ])
  const sheet: StatLineData[] = [{ id: 'sheet.power', value: 10, unit: 'number', parts: [] }]
  const twin = headChanges(sheet, sheet, 'head.pick', 'head.twin')
  expect(twin.map(({ id, up }) => [id, up])).toEqual([
    ['stat.damage', false],
    ['stat.rate', true],
    ['stat.heat', false],
  ])
})

test('화면에 적는 스킬과 문양의 수가 규칙의 표와 같다', () => {
  expect(ENGRAVING_PAIRS).toEqual(ENGRAVING_TIERS)
  const sheet = { power: 10, skillPower: 0.1, cooldown: 0.1 }
  expect(skillNumbers('skill.ringIron', 1, sheet)).toEqual({
    ...{ cooldown: 2.3, damage: 22, extend: null },
  })
  expect(skillNumbers('skill.ringIron', 5, sheet).damage).toBe(28)
  expect(skillNumbers('skill.addedTemper', 2, sheet)).toMatchObject({ damage: null, extend: 6 })
  expect(passiveValues('passive.longArm', 2)).toEqual([0.6, 2])
})
