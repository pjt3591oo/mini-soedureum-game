// 넓힌 장비의 규칙. 기대하는 수는 spec/growth.md의 1~3절에서 손으로 옮겨 적었다. 표를 읽어 견주지 않는다.
import { describe, expect, test } from 'vitest'
import {
  affixPool,
  EXTRA_AFFIX_IDS,
  GEAR_SLOT_IDS,
  gearAffixRange,
  WILD_SLOT_WEIGHTS,
} from '../../data/gearExtra.ts'
import { GOODS } from '../../data/goods.ts'
import { AFFIX_COUNTS } from '../../data/items.ts'
import { SALVAGE_SCALES } from '../../data/reforge.ts'
import { UNIQUE_IDS, UNIQUES } from '../../data/uniques.ts'
import type { AttributeId, GearAffixId, GearSlotId, GearTier } from '../../shared/growthIds.ts'
import { createRng } from '../../shared/rng.ts'
import type { DeepReadonly, Item } from '../../shared/types.ts'
import { createNewSave } from '../save/schema.ts'
import { sorted } from './bagWork.ts'
import { raiseCost, rerollCost, richestMaterial } from './forge.ts'
import { gearStats, type Worn, wearExtra } from './gear.ts'
import { rollBonus, rollDrops, rollGoods, rollItem, rollNamed, temperItems } from './loot.ts'
import { noAttributes } from './state.ts'

const { equipped } = createNewSave(1)
const make = (
  slot: GearSlotId,
  itemLevel: number,
  affixes: [GearAffixId, number][] = [],
  rest: Partial<Item> = {},
): Item => ({
  slot,
  ...(slot === 'slot.head' && { head: 'head.broad' as const }),
  tier: (['blackIron', 'redCopper', 'brass', 'quenchSteel'] as const)[affixes.length],
  itemLevel,
  affixes: affixes.map(([id, value]) => ({ id, value })),
  ...rest,
})
const stats = (level: number, worn: Worn = {}, points: Partial<Record<AttributeId, number>> = {}) =>
  gearStats(level, equipped, {
    worn,
    attributes: { ...noAttributes(), ...points },
    passives: {},
  })

function expectShare(hits: number, total: number, share: number, label = ''): void {
  const spread = Math.sqrt((share * (1 - share)) / total)
  expect(Math.abs(hits / total - share), `${label} ${hits}/${total}`).toBeLessThan(4 * spread)
}

describe('부위와 능력치의 합산', () => {
  test('빈 새 부위는 아무것도 더하지 않는다', () => {
    expect(stats(1)).toEqual(gearStats(1, equipped))
  })

  test('새 부위의 기본값', () => {
    const worn: Worn = {
      'slot.hood': make('slot.hood', 6),
      'slot.boots': make('slot.boots', 7),
      'slot.belt': make('slot.belt', 5),
      'slot.seal': make('slot.seal', 4),
      'slot.nameTag': make('slot.nameTag', 8),
    }
    const now = stats(1, worn)
    // 두건 2 + 6/2 = 5, 장화 내림(7/2) = 3과 3%, 띠 4 + 내림(5/2) = 6%, 인장 2 + 1 = 3%, 목패 2 + 2 = 4%
    expect(now.healthMax).toBe(109 + 5)
    expect(now.armor).toBe(12 + 3)
    expect(now.moveSpeed).toBeCloseTo(0.03, 9)
    expect(now.flaskHeal).toBeCloseTo(0.06, 9)
    expect(now.skillPower).toBeCloseTo(0.03, 9)
    expect(now.quenchPower).toBeCloseTo(0.04, 9)
  })

  test('능력치 한 점의 몫', () => {
    const now = stats(
      1,
      {},
      {
        ...{ 'attribute.might': 10, 'attribute.grit': 10, 'attribute.deft': 10 },
        ...{ 'attribute.ember': 10, 'attribute.quenching': 10 },
      },
    )
    expect(now.power).toBeCloseTo(12, 9)
    expect([now.healthMax, now.armor]).toEqual([139, 22])
    expect(now.crit).toBeCloseTo(0.08, 9)
    expect(now.critDamage).toBeCloseTo(0.2, 9)
    expect(now.attackSpeed).toBeCloseTo(0.03, 9)
    expect(now.skillPower).toBeCloseTo(0.2, 9)
    expect(now.heatGain).toBeCloseTo(0.1, 9)
    expect(now.cooldown).toBeCloseTo(0.05, 9)
    expect(now.quenchPower).toBeCloseTo(0.2, 9)
    expect(now.temperTime).toBeCloseTo(0.1, 9)
  })

  test('레벨은 W에 2%, 생명에 4%를 더한다', () => {
    expect(stats(12).power).toBeCloseTo(12.2, 9)
    expect(stats(12).healthMax).toBe(144 + 9)
  })

  test('상한에서 멈춘다', () => {
    const seal = make('slot.seal', 12, [
      ['affix.cooldown', 6],
      ['affix.critDamage', 10],
    ])
    const hood = make('slot.hood', 12, [
      ['affix.ailResist', 18],
      ['affix.heatGain', 6],
    ])
    const now = stats(
      12,
      { 'slot.seal': seal, 'slot.hood': hood },
      {
        ...{ 'attribute.deft': 60, 'attribute.ember': 60 },
      },
    )
    expect(now).toMatchObject({ attackSpeed: 0.18, critDamage: 0.7, heatGain: 0.3, cooldown: 0.3 })
    expect(now.ailResist).toBeCloseTo(0.18, 9)
    expect(stats(12, {}, { 'attribute.deft': 90 }).attackSpeed).toBe(0.2)
  })

  test('금 간 인장은 재사용이 10% 길다. 병 손질은 단계마다 8%다', () => {
    const worn = { 'slot.seal': rollNamed(createRng(1), 'unique.brokenSeal', 5) }
    const own = worn['slot.seal'].affixes.find(({ id }) => id === 'affix.cooldown')?.value ?? 0
    expect(stats(1, worn).cooldown).toBeCloseTo(own / 100 - 0.1, 9)
    const crafted = gearStats(1, equipped, {
      ...{ worn: {}, attributes: noAttributes(), passives: { 'passive.bottleCraft': 3 } },
    })
    expect(crafted.flaskHeal).toBeCloseTo(0.24, 9)
  })

  test('새 부위를 끼면 벗은 것이 그 칸에 오고, 빈 부위였으면 칸이 빈다', () => {
    const [old, next] = [make('slot.belt', 1), make('slot.belt', 3)]
    const bag = [next, null]
    expect(wearExtra({}, bag, 0)).toEqual({ worn: { 'slot.belt': next }, bag: [null, null] })
    expect(wearExtra({ 'slot.belt': old }, bag, 0)?.bag).toEqual([old, null])
    expect(wearExtra({}, [make('slot.head', 3)], 0)).toBeNull()
    expect(wearExtra({}, bag, 1)).toBeNull()
  })
})

describe('접사', () => {
  test('새 접사의 범위는 레벨 1과 12에서 설계와 같다', () => {
    const ends = EXTRA_AFFIX_IDS.map(
      (id) => `${id} ${gearAffixRange(id, 1).join('~')} ${gearAffixRange(id, 12).join('~')}`,
    )
    expect(ends).toEqual([
      'affix.skillPower 3~4 6~9',
      'affix.cooldown 2~3 4~6',
      'affix.quenchPower 3~4 6~9',
      'affix.heatGain 2~3 4~6',
      'affix.critDamage 3~5 6~10',
      'affix.ailResist 6~8 12~18',
      'affix.flaskHeal 6~8 12~18',
      'affix.eliteDamage 2~4 5~8',
    ])
  })

  test('어느 부위든 접사 셋을 겹치지 않게 뽑을 수 있다', () => {
    const rng = createRng(2)
    for (let i = 0; i < 2000; i++) {
      const { slot, affixes } = rollItem(rng, 'quenchSteel', 9)
      expect(new Set(affixes.map(({ id }) => id)).size).toBe(3)
      for (const { id, value } of affixes) {
        const [min, max] = gearAffixRange(id, 9)
        expect(affixPool(slot).includes(id) && value >= min && value <= max).toBe(true)
      }
    }
  })
})

describe('규칙형 접사', () => {
  const RULES = ['affix.heavyHeat', 'affix.fieldDuration']
  test('못골의 장비에는 없고, 밖에서는 수치형의 절반만큼 나온다', () => {
    const rng = createRng(4)
    const roll = (level: number) =>
      Array.from({ length: 30_000 }, () => rollItem(rng, 'redCopper', level)).filter(
        ({ slot }) => slot === 'slot.apron',
      )
    const ruled = (items: Item[]) =>
      items.filter(({ affixes }) => RULES.includes(affixes[0].id)).length
    expect(ruled(roll(2))).toBe(0)
    const wild = roll(5)
    const plain = affixPool('slot.apron').length - 1
    expectShare(ruled(wild), wild.length, 1 / (2 * plain + 1), '앞치마')
  })
})

describe('드롭', () => {
  test('못골 밖에서는 부위 여덟이 비중대로, 못골에서는 옛 셋만 나온다', () => {
    expect(Object.values(WILD_SLOT_WEIGHTS)).toEqual([24, 13, 13, 10, 10, 10, 10, 10])
    const rng = createRng(3)
    const wild = Array.from({ length: 10_000 }, () => rollDrops(rng, 'chest', 5)).flat()
    for (const slot of GEAR_SLOT_IDS) {
      const hits = wild.filter((item) => item.slot === slot).length
      expectShare(hits, wild.length, WILD_SLOT_WEIGHTS[slot] / 100, slot)
    }
    const pond = Array.from({ length: 1000 }, () => rollDrops(rng, 'chest', 2)).flat()
    expect(new Set(pond.map(({ slot }) => slot)).size).toBe(3)
  })

  test('일반 적은 14%로 준다', () => {
    const rng = createRng(4)
    let hits = 0
    for (let i = 0; i < 50_000; i++) hits += rollDrops(rng, 'common', 5).length
    expectShare(hits, 50_000, 0.14)
  })

  test('황동은 레벨 5부터 담금강으로 오르고 앞의 접사를 지킨다', () => {
    const rng = createRng(5)
    const brass = make('slot.boots', 5, [
      ['affix.armor', 5],
      ['affix.health', 5],
    ])
    for (const [source, share] of [
      ['common', 0.15],
      ['elite', 0.4],
      ['chest', 0.2],
      ['foreman', 0.3],
    ] as const) {
      const all = Array.from({ length: 5000 }, () => temperItems(rng, source, [brass])[0])
      const up = all.filter(({ tier }) => tier === 'quenchSteel')
      expectShare(up.length, all.length, share, source)
      for (const { affixes } of up) {
        expect(affixes.slice(0, 2)).toEqual(brass.affixes)
        expect(new Set(affixes.map(({ id }) => id)).size).toBe(3)
      }
    }
    const low = { ...brass, itemLevel: 4 }
    const copper = make('slot.boots', 9, [['affix.armor', 5]])
    for (let i = 0; i < 500; i++) {
      expect(temperItems(rng, 'foreman', [low, copper])).toEqual([low, copper])
    }
  })

  test('이름쇠는 레벨 4부터 정예 6%, 상자 4%다. 안 가진 것부터고 도편수 것은 꺾은 뒤에만 나온다', () => {
    const rng = createRng(6)
    const roll = (source: 'common' | 'elite' | 'chest', level: number) =>
      Array.from({ length: 20_000 }, () => rollBonus(rng, source, level, [], [])).filter(
        (item) => item !== null,
      )
    expect([roll('common', 9), roll('elite', 3), roll('chest', 3)]).toEqual([[], [], []])
    const elite = roll('elite', 4)
    expectShare(elite.length, 20_000, 0.06, '정예')
    const chest = roll('chest', 4)
    expectShare(chest.length, 20_000, 0.04, '상자')
    const free = UNIQUE_IDS.filter((id) => !UNIQUES[id].foreman)
    expect(new Set(chest.map(({ unique }) => unique))).toEqual(new Set(free))
    for (const { unique, tier, affixes, locked, slot } of chest) {
      if (!unique) throw new Error('이름이 없다')
      expect(UNIQUES[unique].foreman).toBeUndefined()
      expect([tier, affixes.length, locked, slot]).toEqual(['named', 3, true, UNIQUES[unique].slot])
    }
    const owned = UNIQUE_IDS.filter((id) => id !== 'unique.motherVeil')
    const last = Array.from({ length: 2000 }, () =>
      rollBonus(rng, 'chest', 9, owned, ['boss.charMother']),
    ).filter((item) => item !== null)
    expect(new Set(last.map(({ unique }) => unique))).toEqual(new Set(['unique.motherVeil']))
    const again = Array.from({ length: 5000 }, () => rollBonus(rng, 'chest', 9, UNIQUE_IDS, []))
    expect(again.some((item) => item !== null)).toBe(true)
  })

  test('재료와 물건', () => {
    const rng = createRng(7)
    const counts = (source: 'common' | 'elite' | 'chest', pond = false) => {
      const sums: Record<string, number> = {}
      for (let i = 0; i < 20_000; i++) {
        for (const { good, count } of rollGoods(rng, source, 'region.slagFlat', pond)) {
          sums[good] = (sums[good] ?? 0) + count
        }
      }
      return sums
    }
    const common = counts('common')
    expect(Object.keys(common).sort()).toEqual([
      'good.salve',
      'material.ironScale',
      'material.slagGlass',
    ])
    expectShare(common['material.ironScale'], 20_000, 0.12)
    expectShare(common['material.slagGlass'], 20_000, 0.06)
    expectShare(common['good.salve'], 20_000, 0.02)
    const elite = counts('elite')
    expect([elite['material.ironScale'], elite['material.slagGlass']]).toEqual([40_000, 20_000])
    const usable = (sums: Record<string, number>) =>
      Object.keys(GOODS).reduce((sum, id) => sum + (sums[id] ?? 0), 0)
    expectShare(usable(elite), 20_000, 0.25)
    const chest = counts('chest')
    expect([chest['material.slagGlass'], usable(chest)]).toEqual([40_000, 40_000])
    expect(chest['material.ironScale']).toBeUndefined()
    expect(rollGoods(rng, 'chest', 'region.pondVillage', true)).toEqual([
      { good: 'good.salve', count: 2 },
    ])
  })
})

describe('벼림과 분해의 값', () => {
  test('접사 다시 굴리기는 레벨 1과 11에서 이렇다', () => {
    const costs = (level: number) =>
      (['blackIron', 'redCopper', 'brass', 'quenchSteel', 'named'] as GearTier[]).map(
        (tier) => rerollCost(tier, level)?.scrap ?? null,
      )
    expect(costs(1)).toEqual([null, 70, 100, 150, 200])
    expect(costs(11)).toEqual([null, 140, 200, 300, 400])
    expect(rerollCost('named', 1)?.goods).toEqual([{ good: 'material.ironScale', count: 2 }])
    expect(rerollCost('brass', 1)?.goods).toEqual([])
  })

  test('등급 올리기는 가장 많이 가진 지역 재료로 낸다', () => {
    const scale = (count: number) => ({ good: 'material.ironScale', count })
    const goods = { 'material.slagGlass': 7, 'material.ridgeSalt': 7, 'material.charResin': 2 }
    const cost = (item: Item, level = 1) => raiseCost(item, level, goods)
    expect(cost(make('slot.belt', 3))).toEqual({ scrap: 60, goods: [scale(3)] })
    expect(cost(make('slot.belt', 3, [['affix.cooldown', 2]]))).toEqual({
      ...{ scrap: 150, goods: [scale(6)] },
    })
    const brass = make('slot.belt', 3, [
      ['affix.cooldown', 2],
      ['affix.flaskHeal', 7],
    ])
    expect(cost(brass, 6)).toEqual({
      ...{ scrap: 450, goods: [scale(6), { good: 'material.slagGlass', count: 6 }] },
    })
    expect(richestMaterial({})).toBe('material.charResin')
    expect(cost(make('slot.belt', 3, [], { tier: 'quenchSteel' }))).toBeNull()
  })

  test('이름쇠는 도편수의 심쇠와 쇳조각 400으로 내 레벨까지 오른다', () => {
    const named = rollNamed(createRng(8), 'unique.ashSoles', 5)
    expect(raiseCost(named, 9, {})).toEqual({
      ...{ scrap: 400, goods: [{ good: 'material.foremanCore', count: 1 }] },
    })
    expect(raiseCost(named, 5, {})).toBeNull()
  })

  test('분해는 황동부터 쇠비늘을 준다', () => {
    expect(SALVAGE_SCALES).toEqual({
      ...{ blackIron: 0, redCopper: 0, brass: 1, quenchSteel: 2, named: 3 },
    })
    expect(AFFIX_COUNTS).toEqual({
      ...{ blackIron: 0, redCopper: 1, brass: 2, quenchSteel: 3, named: 3 },
    })
  })
})

describe('정렬', () => {
  const belt = make('slot.belt', 9)
  const head = make('slot.head', 2, [['affix.damage', 3]])
  const boots = make('slot.boots', 4, [['affix.armor', 5]])
  const boots2 = make('slot.boots', 7)
  const box: DeepReadonly<(Item | null)[]> = [null, belt, boots2, null, head, boots]

  test('빈칸은 뒤로 가고 고른 것이 먼저다', () => {
    expect(sorted(box, 'slot')).toEqual([head, boots, boots2, belt, null, null])
    expect(sorted(box, 'tier')).toEqual([head, boots, boots2, belt, null, null])
    expect(sorted(box, 'level')).toEqual([belt, boots2, boots, head, null, null])
    expect(box[0]).toBeNull()
  })
  test('두 번 해도 같다', () => {
    for (const by of ['slot', 'tier', 'level'] as const) {
      expect(sorted(sorted(box, by), by)).toEqual(sorted(box, by))
    }
  })
})
