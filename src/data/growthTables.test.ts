// 접사, 보상, 분해의 표가 03의 표와 같은지 본다. 문서의 줄을 그대로 옮겨 적었다.
import { expect, test } from 'vitest'
import type { AffixId } from '../shared/ids.ts'
import { AFFIX_LIMITS, ENGRAVING_TIERS, LEVEL_MAX as SAVE_LEVEL_MAX } from '../sim/save/catalog.ts'
import { AFFIX_IDS, AFFIXES, affixRange } from './affixes.ts'
import { FIRST_RACK_RATTLES, RACK_RATTLES } from './chimes.ts'
import { FOREMAN_DROPS, POND_DROPS, WILD_DROPS } from './drops.ts'
import { type ItemTier, SLOT_WEIGHTS, salvageOf } from './items.ts'
import { ELITE_REWARD_MUL, LEVEL_MAX, REWARD_GRADES, scrapOf, XP_TO_NEXT, xpOf } from './levels.ts'

const LEVELS = Array.from({ length: 12 }, (_, i) => i + 1)
const sum = (values: readonly number[]) => values.reduce((total, each) => total + each, 0)

test('누적 경험치가 A1과 같다', () => {
  expect(LEVELS.map((level) => sum(XP_TO_NEXT.slice(0, level - 1)))).toEqual([
    0, 410, 1000, 3600, 6300, 9800, 13900, 18600, 23900, 26600, 29600, 34600,
  ])
  expect(LEVEL_MAX).toBe(SAVE_LEVEL_MAX)
})

test('접사의 범위가 A3과 같다', () => {
  const A3: Record<AffixId, string> = {
    'affix.damage': '3~5 3~5 4~6 4~6 4~7 4~7 5~8 5~8 5~9 5~9 6~10 6~10',
    'affix.attackSpeed': '2~4 2~4 3~5 3~5 3~5 3~6 4~6 4~7 4~7 4~7 5~8 5~8',
    'affix.health': '4~6 4~7 5~7 5~8 5~8 6~9 6~9 7~10 7~10 7~11 8~11 8~12',
    'affix.armor': '3~5 4~6 4~7 5~7 5~8 6~9 6~10 7~11 7~12 8~12 8~13 9~14',
    'affix.crit': '2~4 2~4 3~5 3~5 3~5 3~6 4~6 4~7 4~7 4~7 5~8 5~8',
    'affix.moveSpeed': '3~4 3~4 3~5 4~5 4~5 4~6 4~6 4~7 4~7 5~7 5~8 5~8',
    'affix.healOnKill': '1~2 1~2 1~3 2~3 2~3 2~3 2~4 2~4 2~4 3~4 3~5 3~5',
    'affix.scrapGain': '10~15 11~16 12~18 13~19 14~20 15~22 15~23 16~25 17~26 18~27 19~29 20~30',
    'affix.heavyHeat': '2~3 2~3 2~4 3~4 3~4 3~4 3~5 3~5 3~5 4~5 4~6 4~6',
    'affix.fieldDuration':
      '15~20 16~22 18~25 19~27 20~29 22~31 23~34 25~36 26~38 27~40 29~43 30~45',
  }
  for (const id of AFFIX_IDS) {
    expect(LEVELS.map((level) => affixRange(id, level).join('~')).join(' '), id).toBe(A3[id])
  }
})

test('접사의 부위와 범위가 저장의 검사와 같다', () => {
  expect([...AFFIX_IDS].sort()).toEqual(Object.keys(AFFIX_LIMITS).sort())
  for (const id of AFFIX_IDS) {
    const { slots, ends } = AFFIXES[id]
    expect({ slots, min: ends[0][0], max: ends[1][1] }, id).toEqual(AFFIX_LIMITS[id])
  }
})

test('적의 경험치와 쇳조각이 A6과 같다', () => {
  const rows = [
    [1, '10/2 15/3 40/8'],
    [2, '13/2 20/3 52/9'],
    [3, '16/2 24/4 64/10'],
    [4, '19/3 29/4 76/10'],
    [7, '28/3 42/5 112/13'],
    [11, '40/4 60/6 160/16'],
  ] as const
  const grades = [REWARD_GRADES['enemy.shambler'], REWARD_GRADES['enemy.lidbearer']]
  for (const [level, row] of rows) {
    const cells = [...grades, ELITE_REWARD_MUL].map((g) => `${xpOf(level, g)}/${scrapOf(level, g)}`)
    expect(cells.join(' '), `레벨 ${level}`).toBe(row)
  }
})

test('분해 값이 A4와 같다', () => {
  const A4: Record<ItemTier, number[]> = {
    blackIron: [5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11],
    redCopper: [12, 13, 14, 16, 17, 18, 19, 20, 22, 23, 24, 25],
    brass: [24, 26, 29, 31, 34, 36, 38, 41, 43, 46, 48, 50],
    quenchSteel: [60, 66, 72, 78, 84, 90, 96, 102, 108, 114, 120, 126],
    named: [90, 99, 108, 117, 126, 135, 144, 153, 162, 171, 180, 189],
  }
  for (const tier of Object.keys(A4) as ItemTier[]) {
    expect(LEVELS.map((level) => salvageOf(tier, level))).toEqual(A4[tier])
  }
})

test('비중의 합은 100이고 못골에는 황동이 없다', () => {
  expect(sum(Object.values(SLOT_WEIGHTS))).toBe(100)
  for (const { tiers } of [
    ...Object.values(POND_DROPS),
    ...Object.values(WILD_DROPS),
    FOREMAN_DROPS,
  ]) {
    expect(sum(Object.values(tiers))).toBe(100)
  }
  for (const { tiers } of Object.values(POND_DROPS)) expect(tiers.brass).toBe(0)
  for (const { tiers } of Object.values(WILD_DROPS)) expect(tiers.brass).toBeGreaterThan(0)
  expect(FOREMAN_DROPS.tiers.blackIron).toBe(0)
})

test('첫 시렁의 셋은 시렁의 9종 안에 있다', () => {
  expect(new Set(RACK_RATTLES).size).toBe(9)
  for (const id of FIRST_RACK_RATTLES) expect(RACK_RATTLES).toContain(id)
  expect(ENGRAVING_TIERS.map(({ level }) => level)).toEqual([3, 5, 7, 9, 11])
})
