// 성장의 규칙: 경계 레벨, 드롭의 분포, 장비의 합산, 방울과 스킬, 저장 왕복, 결정성.
import { describe, expect, test } from 'vitest'
import { AFFIXES, affixRange } from '../../data/affixes.ts'
import { FIRST_RACK, FIRST_RACK_RATTLES, PIT_RACKS, RACK_RATTLES } from '../../data/chimes.ts'
import type { DropSource } from '../../data/drops.ts'
import { BAG_SLOTS } from '../../shared/growthLimits.ts'
import type { AffixId, RattleId, SlotId } from '../../shared/ids.ts'
import { createLootRng, createRng, type RngState } from '../../shared/rng.ts'
import { decodeSave, encodeSave } from '../save/codec.ts'
import { createNewSave, type Item, packRng, type SaveData, unpackRng } from '../save/schema.ts'
import { firstRackTaken, gainRattle, gainSkill, rackOffer } from './gains.ts'
import { type Bag, equip, gearStats, refitHealth, salvage, stow } from './gear.ts'
import { engrave, gainXp, nextEngraving, xp01 } from './level.ts'
import { rewardKill, rollDrops, rollForemanDrops, rollItem, siteXp } from './loot.ts'

const fresh = () => createNewSave(20261225)
const NO_ENGRAVING = fresh().engravings

/** 비율이 기대에서 4표준편차 안에 있다. 시드가 고정이라 흔들리지 않는다 */
function expectShare(hits: number, total: number, share: number, label = ''): void {
  const spread = Math.sqrt((share * (1 - share)) / total)
  expect(Math.abs(hits / total - share), `${label} ${hits}/${total}`).toBeLessThan(4 * spread)
}

describe('레벨', () => {
  test('문턱에 하나 모자라면 그대로고, 닿으면 오르고 0부터 센다', () => {
    expect(gainXp({ level: 1, xp: 0 }, 409)).toEqual({ level: 1, xp: 409, reached: [] })
    expect(gainXp({ level: 1, xp: 409 }, 1)).toEqual({ level: 2, xp: 0, reached: [2] })
    expect(gainXp({ level: 1, xp: 409 }, 4)).toEqual({ level: 2, xp: 3, reached: [2] })
  })
  test('한꺼번에 여러 레벨이 오르면 닿은 레벨을 모두 알린다', () => {
    expect(gainXp({ level: 1, xp: 0 }, 1000)).toEqual({ level: 3, xp: 0, reached: [2, 3] })
  })
  test('12에서 멈추고 경험치를 모으지 않는다', () => {
    expect(gainXp({ level: 11, xp: 4999 }, 0)).toEqual({ level: 11, xp: 4999, reached: [] })
    expect(gainXp({ level: 11, xp: 4999 }, 500)).toEqual({ level: 12, xp: 0, reached: [12] })
    expect(gainXp({ level: 12, xp: 0 }, 500)).toEqual({ level: 12, xp: 0, reached: [] })
    expect([xp01({ level: 1, xp: 205 }), xp01({ level: 12, xp: 0 })]).toEqual([0.5, 1])
  })
})

describe('문양', () => {
  test('레벨 3부터 둘 가운데 하나를 고른다', () => {
    expect(nextEngraving(2, NO_ENGRAVING)).toBeNull()
    expect(engrave(2, NO_ENGRAVING, 'engraving.afterglow', true)).toBeNull()
    expect(nextEngraving(3, NO_ENGRAVING)?.pair).toEqual([
      'engraving.afterglow',
      'engraving.strongFire',
    ])
    expect(engrave(3, NO_ENGRAVING, 'engraving.afterglow', false)).toEqual([
      'engraving.afterglow',
      ...[null, null, null, null],
    ])
  })
  test('다시 고르기는 곁종에서만 된다', () => {
    const chosen = engrave(3, NO_ENGRAVING, 'engraving.afterglow', false) ?? []
    expect(nextEngraving(3, chosen)).toBeNull()
    expect(engrave(3, chosen, 'engraving.strongFire', false)).toBeNull()
    expect(engrave(3, chosen, 'engraving.strongFire', true)?.[0]).toBe('engraving.strongFire')
  })
  test('레벨이 모자란 문양은 고를 수 없다', () => {
    const chosen = engrave(5, NO_ENGRAVING, 'engraving.strongFire', false) ?? []
    expect(nextEngraving(4, chosen)).toBeNull()
    expect(engrave(4, chosen, 'engraving.deepQuench', true)).toBeNull()
    expect(engrave(5, chosen, 'engraving.deepQuench', false)?.[1]).toBe('engraving.deepQuench')
  })
})

describe('보상과 드롭', () => {
  const rolled = (source: DropSource, runs: number, rng = createRng(1)): Item[] =>
    Array.from({ length: runs }, () => rollDrops(rng, source, 2)).flat()

  test('일반 적은 11%, 정예는 셋, 상자는 넷이다', () => {
    expectShare(rolled('common', 100_000).length, 100_000, 0.11)
    expect(rolled('elite', 500)).toHaveLength(1500)
    expect(rolled('chest', 500)).toHaveLength(2000)
  })

  test('등급, 부위, 계열이 비중대로 나온다', () => {
    const share = (items: Item[], test: (item: Item) => boolean, want: number, label: string) =>
      expectShare(items.filter(test).length, items.length, want, label)
    const common = rolled('common', 200_000)
    share(common, ({ tier }) => tier === 'redCopper', 0.3, '일반 적동')
    const chest = rolled('chest', 20_000)
    share(chest, ({ tier }) => tier === 'redCopper', 0.6, '상자 적동')
    share(chest, ({ slot }) => slot === 'slot.head', 0.4, '메머리')
    share(chest, ({ slot }) => slot === 'slot.apron', 0.3, '앞치마')
    const heads = chest.filter(({ slot }) => slot === 'slot.head')
    for (const id of ['head.broad', 'head.pick', 'head.twin']) {
      share(heads, ({ head }) => head === id, 1 / 3, id)
    }
    expect(chest.some(({ tier }) => tier === 'brass')).toBe(false)
  })

  test('접사는 부위에 붙는 수치형뿐이고, 종류와 값이 고르다', () => {
    const items = rolled('chest', 40_000).filter(({ tier }) => tier === 'redCopper')
    const apron = items.filter(({ slot }) => slot === 'slot.apron')
    const numeric = ['affix.health', 'affix.armor', 'affix.moveSpeed', 'affix.healOnKill']
    for (const { slot, affixes, itemLevel } of items) {
      expect(affixes).toHaveLength(1)
      const [{ value }] = affixes
      const id = affixes[0].id as AffixId
      const [min, max] = affixRange(id, itemLevel)
      expect(!AFFIXES[id].rule && AFFIXES[id].slots.includes(slot as SlotId)).toBe(true)
      expect(value >= min && value <= max && Number.isInteger(value)).toBe(true)
    }
    for (const id of numeric) {
      const same = apron.filter(({ affixes }) => affixes[0].id === id)
      expectShare(same.length, apron.length, 1 / numeric.length, id)
      const [min, max] = affixRange(same[0].affixes[0].id as AffixId, 2)
      for (let value = min; value <= max; value++) {
        const count = same.filter(({ affixes }) => affixes[0].value === value).length
        expectShare(count, same.length, 1 / (max - min + 1), `${id} ${value}`)
      }
    }
  })

  test('황동의 두 접사는 서로 다르다', () => {
    const rng = createRng(3)
    for (let i = 0; i < 2000; i++) {
      const { affixes } = rollItem(rng, 'brass', 12)
      expect(new Set(affixes.map(({ id }) => id)).size).toBe(2)
    }
  })

  test('처치와 지점의 값', () => {
    const rng = createRng(4)
    const lid = rewardKill(rng, { id: 'enemy.lidbearer', level: 2, elite: false }, 0)
    expect([lid.xp, lid.scrap]).toEqual([20, 3])
    const elite = rewardKill(rng, { id: 'enemy.shambler', level: 2, elite: true }, 0)
    expect([elite.xp, elite.scrap, elite.items.length]).toEqual([52, 9, 3])
    expect(elite.items[0].itemLevel).toBe(2)
    expect(
      (['sideBell', 'chest', 'plate', 'altar'] as const).map((site) => siteXp(site, 1)),
    ).toEqual([40, 60, 40, 100])
  })

  test('쇳조각 접사는 모자란 몫을 확률로 준다', () => {
    const rng = createRng(5)
    const kill = { id: 'enemy.shambler', level: 1, elite: false } as const
    let scrap = 0
    for (let i = 0; i < 50_000; i++) scrap += rewardKill(rng, kill, 12).scrap
    // 2 × 1.12 = 2.24. 하나 더 나올 확률이 24%다
    expectShare(scrap - 100_000, 50_000, 0.24)
  })
})

describe('장비', () => {
  const { equipped, bag } = fresh()
  const gloves: Item = {
    ...{ slot: 'slot.tongGloves', tier: 'redCopper', itemLevel: 2 },
    affixes: [{ id: 'affix.health', value: 7 }],
  }

  test('시작 장비의 능력치는 지금의 전투 값과 같다', () => {
    expect(gearStats(1, equipped)).toMatchObject({
      ...{ power: 10, attackSpeed: 0, crit: 0, healthMax: 109, armor: 12 },
      ...{ moveSpeed: 0, healOnKill: 0, scrapGain: 0 },
    })
  })

  test('같은 수치형 접사는 부위끼리 더하고, 공격 속도는 20%에서 멈춘다', () => {
    const worn: SaveData['equipped'] = {
      'slot.head': {
        ...{ slot: 'slot.head', head: 'head.pick', tier: 'brass', itemLevel: 4 },
        affixes: [
          { id: 'affix.damage', value: 4 },
          { id: 'affix.attackSpeed', value: 8 },
        ],
      },
      'slot.apron': {
        ...{ slot: 'slot.apron', tier: 'redCopper', itemLevel: 3 },
        affixes: [{ id: 'affix.armor', value: 5 }],
      },
      'slot.tongGloves': { ...gloves, affixes: [{ id: 'affix.attackSpeed', value: 8 }] },
    }
    const stats = gearStats(5, worn)
    // 11.2 × (1 + 레벨 넷의 8% + 접사 4%), 생명은 100 × 1.16 + 8 + 2
    expect(stats.power).toBeCloseTo(12.544, 9)
    expect([stats.attackSpeed, stats.armor, stats.healthMax]).toEqual([0.16, 21, 126])
    const more = { id: 'affix.attackSpeed', value: 8 } as const
    worn['slot.apron'].affixes.push(more)
    expect(gearStats(5, worn).attackSpeed).toBe(0.2)
    worn['slot.apron'].affixes.pop()
    worn['slot.tongGloves'].affixes[0] = { id: 'affix.damage', value: 5 }
    expect(gearStats(1, worn).power).toBeCloseTo(11.2 * 1.09, 9)
  })

  test('줍고, 끼고, 분해한다. 받은 가방은 바뀌지 않는다', () => {
    const picked = stow(bag, gloves)
    if (!picked) throw new Error('빈 칸이 있다')
    expect(bag.every((each) => each === null)).toBe(true)
    const worn = equip(equipped, picked, 0)
    if (!worn) throw new Error('장비가 있다')
    expect(worn.equipped['slot.tongGloves']).toEqual(gloves)
    expect(worn.bag[0]).toEqual(equipped['slot.tongGloves'])
    expect(gearStats(1, worn.equipped).healthMax).toBe(100 + 7 + 10)
    expect(salvage(worn.bag, 0)).toEqual({ bag, scrap: 5 })
    expect(salvage(picked, 0)?.scrap).toBe(13)
    expect([equip(equipped, picked, 1), salvage(picked, 1), salvage(picked, 99)]).toEqual([
      ...[null, null, null],
    ])
  })

  test('가방 24칸이 차면 더 줍지 못한다', () => {
    let full: Bag | null = bag
    for (let i = 0; i < BAG_SLOTS; i++) full = full && stow(full, gloves)
    expect(full?.every((each) => each !== null)).toBe(true)
    expect(full && stow(full, gloves)).toBeNull()
  })

  test('갈아 끼웠다 되돌려도 생명이 늘지 않는다', () => {
    const up = refitHealth(50, 109, 117)
    expect(up).toBeCloseTo((50 * 117) / 109, 9)
    expect(refitHealth(up, 117, 109)).toBeCloseTo(50, 9)
    expect(refitHealth(109, 109, 117)).toBe(117)
  })
})

describe('스킬과 방울', () => {
  test('빈 칸에 바로 들고, 다시 얻어도 늘지 않는다', () => {
    const once = gainSkill(fresh().skills, 'skill.ringIron')
    expect(once).toEqual({ owned: ['skill.ringIron'], slots: ['skill.ringIron', null, null] })
    expect(gainSkill(once, 'skill.ringIron')).toEqual(once)
  })

  test('고리가 하나면 둘째 방울은 갖기만 한다', () => {
    const one = gainRattle(fresh().rattles, 'rattle.twiceQuench', 0)
    expect(one.worn).toEqual(['rattle.twiceQuench', null, null])
    const two = gainRattle(one, 'rattle.downbeat', 0)
    expect(two.owned).toEqual(['rattle.downbeat', 'rattle.twiceQuench'])
    expect(two.worn).toEqual(one.worn)
    expect(gainRattle(one, 'rattle.downbeat', 1).worn[1]).toBe('rattle.downbeat')
  })

  test('첫 시렁은 늘 같은 셋이고 한 번만 고른다', () => {
    for (const seed of [0, 1, 99])
      expect(rackOffer(seed, FIRST_RACK, [])).toEqual(FIRST_RACK_RATTLES)
    expect(firstRackTaken([], [])).toBe(false)
    expect(firstRackTaken(['rattle.downbeat'], ['poi.pondAltar'])).toBe(true)
    // 첫 시렁을 두고 굴에서 먼저 얻었다. 도편수의 방울도 세지 않는다
    const owned: RattleId[] = ['rattle.downbeat', 'rattle.ashWindPouch']
    expect(firstRackTaken(owned, ['poi.nearPit'])).toBe(false)
    expect(rackOffer(1, FIRST_RACK, owned)).toEqual([
      'rattle.twiceQuench',
      'rattle.spreadingTemper',
    ])
  })

  test('굴의 시렁은 없는 것에서 셋을 뽑고, 보유 순서에 기대지 않는다', () => {
    const counts = new Map<RattleId, number>()
    const owned: RattleId[] = ['rattle.downbeat', 'rattle.firstCry']
    for (let seed = 0; seed < 7000; seed++) {
      const offer = rackOffer(seed, PIT_RACKS[seed % 4], owned)
      expect(new Set(offer).size).toBe(3)
      for (const id of offer) counts.set(id, (counts.get(id) ?? 0) + 1)
    }
    expect([...counts.keys()].sort()).toEqual(RACK_RATTLES.filter((id) => !owned.includes(id)))
    for (const [id, count] of counts) expectShare(count, 7000, 3 / 7, id)
    expect(rackOffer(7, 'poi.charPit', owned)).toEqual(
      rackOffer(7, 'poi.charPit', owned.toReversed()),
    )
  })
})

describe('저장과 결정성', () => {
  /** 못골에서 얻을 수 있는 것을 `kills`번의 처치로 모은다 */
  function play(save: SaveData, kills: number): SaveData {
    const rng: RngState = unpackRng(save.lootRng)
    let { level, xp, scrap } = save
    let bag: Bag = save.bag
    let equipped: ReturnType<typeof fresh>['equipped'] = save.equipped
    for (let i = 0; i < kills; i++) {
      const kill = { id: 'enemy.shambler', level: 1 + (i % 2), elite: i % 20 === 0 } as const
      const reward = rewardKill(rng, kill, gearStats(level, equipped).scrapGain)
      ;({ level, xp } = gainXp({ level, xp }, reward.xp))
      scrap += reward.scrap
      for (const item of reward.items) {
        const next = stow(bag, item)
        if (!next) {
          const melted = salvage(bag, i % BAG_SLOTS)
          bag = melted?.bag ?? bag
          scrap += melted?.scrap ?? 0
        } else bag = next
      }
      const worn = equip(equipped, bag, i % BAG_SLOTS)
      if (worn) {
        equipped = structuredClone(worn.equipped) as typeof equipped
        bag = worn.bag
      }
    }
    return {
      ...{ ...save, level, xp, scrap, equipped, lootRng: packRng(rng) },
      bag: structuredClone(bag) as SaveData['bag'],
      skills: gainSkill(save.skills, 'skill.ringIron'),
      rattles: gainRattle(save.rattles, 'rattle.spreadingTemper', 0),
      engravings: engrave(level, save.engravings, 'engraving.strongFire', true) ?? save.engravings,
    }
  }
  function roundTrip(save: SaveData): SaveData {
    const { text, repairs } = encodeSave(save)
    const loaded = decodeSave(text)
    if (loaded.status !== 'ok') throw new Error(JSON.stringify(loaded))
    expect([...repairs, ...loaded.repairs]).toEqual([])
    return loaded.save
  }

  test('모은 것이 고친 데 없이 저장을 왕복한다', () => {
    for (let seed = 0; seed < 40; seed++) {
      const save = play(createNewSave(seed), 25 * seed)
      expect(roundTrip(save)).toStrictEqual(save)
    }
  })

  test('중간에 저장하고 불러와도 이어 한 것과 같다', () => {
    const whole = play(play(createNewSave(7), 200), 200)
    expect(play(roundTrip(play(createNewSave(7), 200)), 200)).toStrictEqual(whole)
  })

  test('같은 시드는 같은 장비를 낸다', () => {
    const items = (seed: number) => {
      const rng = createLootRng(seed)
      return Array.from({ length: 50 }, () => rollDrops(rng, 'chest', 2)).flat()
    }
    expect(items(1)).toEqual(items(1))
    expect(items(1)).not.toEqual(items(2))
  })
})

test('못골 밖(레벨 3부터)의 상자와 정예에서는 황동이 섞여 나오고, 도편수는 흑철을 주지 않는다', () => {
  const rng = createLootRng(3)
  const tiers = (roll: () => { tier: string }[]) =>
    new Set(Array.from({ length: 200 }, roll).flatMap((all) => all.map(({ tier }) => tier)))
  for (const source of ['chest', 'elite'] as const) {
    expect(tiers(() => rollDrops(rng, source, 3))).toContain('brass')
    expect(tiers(() => rollDrops(rng, source, 2))).not.toContain('brass')
  }
  expect([...tiers(() => rollForemanDrops(rng, 5))].sort()).toEqual(['brass', 'redCopper'])
})
