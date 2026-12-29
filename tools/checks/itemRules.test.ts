// 장비와 물건의 명령을 진짜 월드에서 본다(spec/growth.md의 2.5~3절과 9.1절): 값, 거절, 가득 찬 가방, 겹친 물건,
// 저장 요청, 재생. 기대하는 수는 설계에서 손으로 옮겨 적었다. 자리를 옮기는 데만 디버그 명령을 쓴다.
import { describe, expect, test } from 'vitest'
import { STAGES, stageOfBoss } from '../../src/data/stages.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import type { GrowthSave } from '../../src/shared/growth.ts'
import type { GearAffixId, GearSlotId, GoodId } from '../../src/shared/growthIds.ts'
import type { PoiId } from '../../src/shared/ids.ts'
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import type { Command, DeepReadonly, Item, MenuCommand, SimEvent } from '../../src/shared/types.ts'
import { noAttributes } from '../../src/sim/growth/state.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import { FOREMAN_YARDS } from '../../src/sim/save/catalog.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import type { SimState } from '../../src/sim/state.ts'
import { openStage } from '../bots/storyRun.ts'

const SCALE = 'material.ironScale'
const make = (
  slot: GearSlotId,
  affixes: [GearAffixId, number][] = [],
  rest: Partial<Item> = {},
): Item => ({
  slot,
  ...(slot === 'slot.head' && { head: 'head.broad' as const }),
  tier: (['blackIron', 'redCopper', 'brass', 'quenchSteel'] as const)[affixes.length],
  itemLevel: 5,
  affixes: affixes.map(([id, value]) => ({ id, value })),
  ...rest,
})
const belt = make('slot.belt')
const NAMED: Item = make(
  'slot.belt',
  [
    ['affix.cooldown', 3],
    ['affix.flaskHeal', 8],
    ['affix.scrapGain', 15],
  ],
  { tier: 'named', unique: 'unique.sevenPouches', locked: true },
)

interface Setup {
  level?: number
  scrap?: number
  bag?: (Item | null)[]
  growth?: Partial<GrowthSave>
  /** 못골을 깼는가 */
  past?: boolean
  /** 선 땅. 앞의 것은 모두 깼다 */
  at?: StageId
}
/** 울린 곁종 곁에서 되살아난 회차. 레벨은 5다 */
function ready({ level = 5, scrap = 0, bag = [], growth = {}, past = true, at }: Setup): SaveData {
  const save = createNewSave(7)
  const now = at ?? 'stage.pond'
  const bell = STAGES[now].village
  save.level = level
  save.scrap = scrap
  save.bells = { rung: [bell], lastTouched: bell }
  save.world.found = [bell]
  save.world.done = [bell]
  save.world.coldGateOpen = true
  const before = STAGE_IDS.slice(0, STAGE_IDS.indexOf(now))
  save.stage = { now, cleared: at ? before : past ? ['stage.pond'] : [], away: {} }
  save.tutorial.boilUnlocked = true
  bag.forEach((item, i) => {
    save.bag[i] = item
  })
  save.growth = {
    ...{ attributes: noAttributes(), ranks: {}, branches: {}, passives: {}, worn: {} },
    ...{ stash: new Array(48).fill(null), goods: {}, quick: [null, null, null, null] },
    ...{ slot3: null, marks: [] },
    ...growth,
  }
  // 짜 둔 저장이 스스로 맞는지 먼저 본다
  expect(encodeSave(save).repairs).toEqual([])
  return save
}

function stage(setup: Setup) {
  let state: DeepReadonly<SimState> | null = null
  const save = ready(setup)
  const world = openStage(setup.at ?? 'stage.pond')
  const recorded = createRecordedSim({
    ...{ build: 'test', runSeed: 7, world, save },
    trace: (now) => {
      state = now
    },
  })
  const { sim } = recorded
  const invariants = createInvariants(world)
  const problems: string[] = []
  const step = (...commands: Command[]): SimEvent[] => {
    sim.step(commands)
    const events = [...sim.drainEvents()]
    if (state) problems.push(...invariants(state, events))
    return events
  }
  const wait = (ticks: number, ...commands: Command[]) => {
    const all = step(...commands)
    for (let i = 1; i < ticks; i++) all.push(...step())
    return all
  }
  wait(2)
  return {
    ...{ sim, recorded, problems, step, wait },
    get run() {
      if (!state?.run) throw new Error('회차가 없다')
      return state.run
    },
    get player() {
      if (!state) throw new Error('첫 틱이 없다')
      return state.player
    },
    /** 멈춘 화면의 명령. 거절이면 까닭, 아니면 이벤트의 이름이다 */
    menu(command: MenuCommand): string[] {
      sim.applyPaused([command])
      return [...sim.drainEvents()].map((event) =>
        event.type === 'commandRejected' ? `거절 ${event.reason}` : event.type,
      )
    },
    away: () => wait(3, { type: 'debug', op: 'teleport', x: 100, z: 850 }),
  }
}
type Stage = ReturnType<typeof stage>
const goodsOf = (it: Stage): Partial<Record<GoodId, number>> => ({ ...it.run.growth.goods })
const full = (item: Item) => new Array<Item>(24).fill(item)

describe('끼고 벗기', () => {
  test('새 부위를 끼면 수치가 바뀌고, 벗으면 돌아온다', () => {
    const hood = make('slot.hood', [['affix.health', 6]])
    const it = stage({ bag: [hood] })
    const before = it.player.healthMax
    expect(it.menu({ type: 'equip', index: 0 })).toEqual(['gearWorn', 'saveRequested'])
    // 두건 레벨 5는 2 + 2.5를 반올림해 5, 접사 6
    expect(it.player.healthMax).toBe(before + 11)
    expect([it.run.bag[0], it.run.growth.worn['slot.hood']]).toEqual([null, hood])
    expect(it.menu({ type: 'unequip', slot: 'slot.hood' })).toEqual(['gearWorn', 'saveRequested'])
    expect([it.player.healthMax, it.run.bag[0]]).toEqual([before, hood])
    expect(it.menu({ type: 'unequip', slot: 'slot.hood' })).toEqual(['거절 invalid'])
    expect(it.menu({ type: 'unequip', slot: 'slot.head' })).toEqual(['거절 invalid'])
  })

  test('가방이 가득 차면 벗지 못하지만 바꿔 끼는 것은 된다', () => {
    const it = stage({ bag: full(belt), growth: { worn: { 'slot.belt': NAMED } } })
    expect(it.menu({ type: 'unequip', slot: 'slot.belt' })).toEqual(['거절 full'])
    expect(it.menu({ type: 'equip', index: 23 })).toEqual(['gearWorn', 'saveRequested'])
    expect(it.run.bag[23]).toEqual(NAMED)
  })
})

describe('가방과 보관함', () => {
  test('두 칸을 바꾸고 보관함에 맡긴다. 보관함은 곁종 곁에서만 연다', () => {
    const it = stage({ bag: [belt, NAMED] })
    const move = (from: ['bag' | 'stash', number], to: ['bag' | 'stash', number]) =>
      it.menu({
        type: 'moveItem',
        from: { in: from[0], index: from[1] },
        to: { in: to[0], index: to[1] },
      })
    expect(move(['bag', 0], ['bag', 1])).toEqual(['saveRequested'])
    expect(it.run.bag.slice(0, 2)).toEqual([NAMED, belt])
    move(['bag', 0], ['stash', 47])
    expect([it.run.bag[0], it.run.growth.stash[47]]).toEqual([null, NAMED])
    expect(move(['bag', 0], ['bag', 1])).toEqual(['거절 invalid'])
    expect(move(['bag', 24], ['bag', 1])).toEqual(['거절 invalid'])
    expect(move(['bag', 1], ['stash', 48])).toEqual(['거절 invalid'])
    it.away()
    expect(move(['stash', 47], ['bag', 0])).toEqual(['거절 notAtBell'])
    expect(move(['bag', 1], ['bag', 5])).toEqual(['saveRequested'])
    expect(it.menu({ type: 'sortBag', by: 'tier', in: 'stash' })).toEqual(['거절 notAtBell'])
    expect(it.menu({ type: 'sortBag', by: 'tier', in: 'bag' })).toEqual([])
    expect(it.run.bag[0]).toEqual(belt)
    expect(it.problems).toEqual([])
  })

  test('잠근 것은 분해하지 않고, 여럿을 나눌 때 이름쇠는 잠그지 않았어도 건너뛴다', () => {
    const brass = make('slot.boots', [
      ['affix.armor', 6],
      ['affix.health', 6],
    ])
    const { locked: _, ...open } = NAMED
    const it = stage({ bag: [belt, brass, NAMED, open] })
    expect(it.menu({ type: 'lockItem', at: { in: 'bag', index: 0 }, locked: true })).toEqual([])
    expect(it.menu({ type: 'salvage', index: 0 })).toEqual(['거절 locked'])
    it.menu({ type: 'salvageMany', indices: [0, 1, 1, 2, 3, 9] })
    // 황동 레벨 5는 34, 쇠비늘 하나
    expect(it.run.scrap).toBe(34)
    expect(goodsOf(it)).toEqual({ [SCALE]: 1 })
    expect(it.run.bag.slice(0, 4)).toEqual([{ ...belt, locked: true }, null, NAMED, open])
    expect(it.menu({ type: 'salvageMany', indices: [0, 2, 3] })).toEqual(['거절 locked'])
    expect(it.menu({ type: 'salvageMany', indices: [24] })).toEqual(['거절 invalid'])
    // 하나를 골라 나누면 이름쇠도 된다. 90 × 1.4
    it.menu({ type: 'salvage', index: 3 })
    expect([it.run.scrap, goodsOf(it)[SCALE]]).toEqual([34 + 126, 4])
    it.menu({ type: 'lockItem', at: { in: 'bag', index: 0 }, locked: false })
    expect(it.run.bag[0]).toStrictEqual(belt)
  })
})

describe('벼림', () => {
  const copper = make('slot.belt', [['affix.cooldown', 3]])

  test('접사 하나만 바뀌고 값을 낸다', () => {
    const brass = make('slot.belt', [
      ['affix.cooldown', 3],
      ['affix.flaskHeal', 8],
    ])
    const it = stage({ scrap: 200, bag: [brass] })
    const reforge = (affix: number) => it.menu({ type: 'reforge', at: { bag: 0 }, affix })
    expect(reforge(1)).toEqual(['itemReforged', 'saveRequested'])
    // 100 × (9 + 5) / 10
    expect(it.run.scrap).toBe(60)
    const affixes = it.run.bag[0]?.affixes ?? []
    expect(affixes[0]).toEqual({ id: 'affix.cooldown', value: 3 })
    expect(['affix.cooldown', 'affix.flaskHeal']).not.toContain(affixes[1].id)
    expect(reforge(1)).toEqual(['거절 materials'])
    expect(reforge(2)).toEqual(['거절 invalid'])
    expect(it.run.scrap).toBe(60)
  })

  test('낀 장비의 등급을 올리면 접사가 하나 늘고 수치가 바로 바뀐다', () => {
    const it = stage({
      scrap: 1000,
      growth: { worn: { 'slot.belt': copper }, goods: { [SCALE]: 12, 'material.ridgeSalt': 6 } },
    })
    const raise = () => it.menu({ type: 'raiseTier', at: { worn: 'slot.belt' } })
    expect(raise()).toEqual(['tierRaised', 'saveRequested'])
    expect(it.run.growth.worn['slot.belt']).toMatchObject({ tier: 'brass' })
    // 150 × 1.4, 300 × 1.4
    expect(it.run.scrap).toBe(1000 - 210)
    raise()
    expect(it.run.scrap).toBe(1000 - 210 - 420)
    expect(goodsOf(it)).toEqual({})
    const now = it.run.growth.worn['slot.belt']
    expect([now?.tier, now?.affixes.length, now?.affixes[0]]).toEqual([
      ...['quenchSteel', 3],
      { id: 'affix.cooldown', value: 3 },
    ])
    expect(raise()).toEqual(['거절 cap'])
    expect(it.problems).toEqual([])
  })

  test('이름쇠를 내 레벨로 되벼린다', () => {
    const it = stage({
      ...{ level: 9, scrap: 900, bag: [NAMED] },
      growth: { goods: { 'material.foremanCore': 2 } },
    })
    const raise = () => it.menu({ type: 'raiseTier', at: { bag: 0 } })
    raise()
    expect(it.run.bag[0]).toEqual({ ...NAMED, itemLevel: 9 })
    expect([it.run.scrap, goodsOf(it)]).toEqual([500, { 'material.foremanCore': 1 }])
    expect(raise()).toEqual(['거절 cap'])
  })

  test('못골을 깨기 전과 곁종에서 먼 곳에서는 벼리지 못한다', () => {
    const early = stage({ scrap: 999, bag: [copper], past: false })
    const raise: MenuCommand = { type: 'reforge', at: { bag: 0 }, affix: 0 }
    expect(early.menu(raise)).toEqual(['거절 unavailable'])
    const far = stage({ scrap: 999, bag: [copper] })
    far.away()
    expect(far.menu(raise)).toEqual(['거절 notAtBell'])
    expect(far.run.scrap).toBe(999)
  })
})

describe('물건', () => {
  test('만들면 값을 내고, 처음 얻은 것은 빈 빠른 칸에 들고, 상한에서 막힌다', () => {
    const it = stage({ scrap: 400, growth: { goods: { [SCALE]: 9 } } })
    const craft = (good: 'good.salve' | 'good.returnCord', count: number) =>
      it.menu({ type: 'craftGood', good, count })
    expect(craft('good.salve', 3)).toEqual(['goodGained', 'saveRequested'])
    expect([it.run.scrap, it.run.growth.quick]).toEqual([310, ['good.salve', null, null, null]])
    expect(craft('good.salve', 3)).toEqual(['거절 cap'])
    craft('good.returnCord', 2)
    expect([it.run.scrap, goodsOf(it)]).toEqual([
      150,
      { [SCALE]: 1, 'good.salve': 3, 'good.returnCord': 2 },
    ])
    expect(craft('good.returnCord', 1)).toEqual(['거절 materials'])
    for (const count of [0, -1, 1.5]) expect(craft('good.salve', count)).toEqual(['거절 invalid'])
    it.away()
    expect(craft('good.salve', 1)).toEqual(['거절 notAtBell'])
  })

  test('일곱 주머니는 상한을 둘 늘리고 재사용을 반으로 줄인다. 벗어도 가진 것은 남는다', () => {
    const it = stage({
      scrap: 400,
      growth: {
        ...{ worn: { 'slot.belt': NAMED }, goods: { 'good.salve': 5 } },
        quick: ['good.salve', null, null, null],
      },
    })
    it.menu({ type: 'craftGood', good: 'good.salve', count: 2 })
    expect(goodsOf(it)['good.salve']).toBe(7)
    it.menu({ type: 'unequip', slot: 'slot.belt' })
    expect(goodsOf(it)['good.salve']).toBe(7)
    expect(it.menu({ type: 'craftGood', good: 'good.salve', count: 1 })).toEqual(['거절 cap'])
    it.wait(2)
    const { save, repairs } = roundTrip(it.sim.exportSave())
    expect([save.growth?.goods['good.salve'], repairs, it.problems]).toEqual([7, [], []])
  })

  test('빠른 칸은 겹치지 않고 자리를 바꾼다', () => {
    const it = stage({ growth: { quick: ['good.salve', 'good.lampOil', null, null] } })
    const set = (slot: 0 | 1 | 2 | 3, good: 'good.salve' | null) =>
      it.menu({ type: 'setQuick', slot, good })
    expect(set(1, 'good.salve')).toEqual([])
    expect(it.run.growth.quick).toEqual(['good.lampOil', 'good.salve', null, null])
    set(3, 'good.salve')
    expect(it.run.growth.quick).toEqual(['good.lampOil', null, null, 'good.salve'])
    set(3, null)
    expect(it.run.growth.quick).toEqual(['good.lampOil', null, null, null])
    expect(set(4 as 3, null)).toEqual(['거절 invalid'])
  })

  test('쓰면 하나 줄고 600틱 동안 다시 쓰지 못한다. 못 쓰면 줄지 않는다', () => {
    const it = stage({
      growth: {
        goods: { 'good.salve': 2, 'good.whetstone': 2 },
        quick: ['good.whetstone', 'good.salve', null, null],
      },
    })
    const denied = (events: SimEvent[]) =>
      events.flatMap((event) => (event.type === 'goodDenied' ? [event.reason] : []))
    // 생명이 가득하면 고약은 쓰지 않는다
    expect(denied(it.step({ type: 'useQuick', slot: 1 }))).toEqual(['pointless'])
    expect(denied(it.step({ type: 'useQuick', slot: 2 }))).toEqual(['empty'])
    const used = it.step({ type: 'useQuick', slot: 0 })
    expect(used.find(({ type }) => type === 'goodUsed')).toMatchObject({ left: 1 })
    expect(it.run.growth.effects.map(({ id }) => id)).toContain('boon.whetstone')
    expect(denied(it.step({ type: 'useGood', good: 'good.whetstone' }))).toEqual(['cooldown'])
    // 쓴 틱의 14단계에서 이미 하나 줄었다
    it.wait(597)
    expect(it.run.growth.goodCooldown).toBe(1)
    expect(denied(it.step({ type: 'useGood', good: 'good.whetstone' }))).toEqual(['cooldown'])
    expect(denied(it.step({ type: 'useGood', good: 'good.whetstone' }))).toEqual([])
    expect(goodsOf(it)).toEqual({ 'good.salve': 2 })
    expect(it.problems).toEqual([])
  })
})

describe('상자', () => {
  const POND = STAGE_MAPS['stage.pond'].layout
  const chestAt = (poi: PoiId) => {
    const found = POND.usables?.find((each) => each.poi === poi && each.kind === 'chest')
    if (!found) throw new Error(`${poi}에 상자가 없다`)
    return found
  }
  const chests = POND.usables?.filter(({ kind }) => kind === 'chest') ?? []
  const open = (it: Stage, poi: PoiId) => {
    const { x, z } = chestAt(poi)
    it.wait(3, { type: 'debug', op: 'teleport', x: x - 0.6, z: z + 1.4 })
    for (let i = 0; i < 900 && it.sim.view.run?.use?.locked !== null; i++) {
      it.step({ type: 'debug', op: 'kill' })
    }
    return it.step({ type: 'use' })
  }

  test('못골의 첫 상자는 흑철 장화를 덤으로, 못골 상자는 고약 둘을 준다', () => {
    const [first] = chests
    const it = stage({ bag: [], past: false })
    const events = open(it, first.poi)
    expect(events.map(({ type }) => type)).toContain('chestOpened')
    const items = it.run.bag.filter((item) => item !== null)
    expect(items.filter(({ slot }) => slot === 'slot.boots')).toEqual([
      { slot: 'slot.boots', tier: 'blackIron', itemLevel: 2, affixes: [] },
    ])
    expect(items).toHaveLength(5)
    expect(goodsOf(it)['good.salve']).toBe(2)
    expect(it.problems).toEqual([])
  })

  test('가방이 가득 차면 장비는 바닥에 남고, 넘친 물건은 쇳조각이 된다', () => {
    const [first] = chests
    const goods = { 'good.salve': 4 }
    const it = stage({ bag: full(belt), growth: { goods }, past: false })
    const events = open(it, first.poi)
    expect(events.filter(({ type }) => type === 'lootDropped')).toHaveLength(5)
    expect([goodsOf(it)['good.salve'], it.run.scrap]).toEqual([5, 10])
    expect(it.run.bag.every((item) => item?.slot === 'slot.belt')).toBe(true)
    expect(it.problems).toEqual([])
  })
})

describe('도편수의 보상', () => {
  const YARDS = {
    'boss.charMother': 'unique.motherVeil',
    'boss.cauldronKeeper': 'unique.ladleBuckle',
    'boss.greatBellows': 'unique.bellowsSoles',
  } as const
  const slay = (it: Stage, boss: keyof typeof YARDS) => {
    const yard = STAGE_MAPS[stageOfBoss(boss)].layout.pois.find(
      ({ id }) => id === FOREMAN_YARDS[boss],
    )
    if (!yard) throw new Error('터가 없다')
    it.wait(4, { type: 'debug', op: 'teleport', x: yard.at.x - 6, z: yard.at.z + 10 })
    return it.step({ type: 'debug', op: 'kill' })
  }

  test.each(Object.entries(YARDS))('%s을 꺾으면 제 이름쇠와 심쇠를 준다', (boss, unique) => {
    const it = stage({ level: 7, at: stageOfBoss(boss as keyof typeof YARDS) })
    const events = slay(it, boss as keyof typeof YARDS)
    expect(events.map(({ type }) => type)).toContain('bossSlain')
    const named = it.run.bag.filter((item) => item?.unique === unique)
    expect(named).toMatchObject([{ tier: 'named', locked: true }])
    expect(it.run.bag.filter((item) => item !== null).length).toBeGreaterThanOrEqual(4)
    expect(goodsOf(it)['material.foremanCore']).toBe(1)
    expect(it.problems.filter((each) => !each.includes('까닭'))).toEqual([])
  })

  test('가방이 가득 차면 이름쇠는 보관함으로 가고, 나머지만 쇳조각이 된다', () => {
    const it = stage({ at: 'stage.charWood', level: 7, bag: full(belt) })
    slay(it, 'boss.charMother')
    expect(it.run.growth.stash[0]?.unique).toBe('unique.motherVeil')
    expect(it.run.bag.every((item) => item?.slot === 'slot.belt')).toBe(true)
    expect(it.run.scrap).toBeGreaterThan(0)
  })

  test('가방과 보관함이 모두 차면 가장 낮은 것을 녹이고 넣는다. 바닥에는 두지 않는다', () => {
    const bag = full(NAMED)
    bag[4] = { ...belt, locked: true }
    bag[7] = make('slot.belt', [['affix.cooldown', 3]])
    const it = stage({
      at: 'stage.charWood',
      level: 7,
      bag,
      growth: { stash: new Array(48).fill(belt) },
    })
    const events = slay(it, 'boss.charMother')
    expect(it.run.bag[7]?.unique).toBe('unique.motherVeil')
    expect(it.run.bag[4]).toEqual({ ...belt, locked: true })
    expect(it.run.growth.stash.every((item) => item?.slot === 'slot.belt')).toBe(true)
    expect(events.map(({ type }) => type)).not.toContain('lootDropped')

    // 가방에 녹일 것이 없으면 보관함에서 고르고, 거기에도 없으면 제가 쇳조각이 된다
    const inStash = new Array<Item>(48).fill(NAMED)
    inStash[9] = belt
    const second = stage({
      at: 'stage.charWood',
      level: 7,
      bag: full(NAMED),
      growth: { stash: inStash },
    })
    slay(second, 'boss.charMother')
    expect(second.run.growth.stash[9]?.unique).toBe('unique.motherVeil')
    const third = stage({
      ...{ at: 'stage.charWood', level: 7, bag: full(NAMED) },
      growth: { stash: new Array(48).fill(NAMED) },
    })
    const more = slay(third, 'boss.charMother')
    expect(more.map(({ type }) => type)).not.toContain('lootDropped')
    expect(third.run.scrap).toBeGreaterThan(0)
    for (const { problems } of [it, second, third]) {
      expect(problems.filter((each) => !each.includes('까닭'))).toEqual([])
    }
  })
})

const roundTrip = (save: SaveData) => {
  const loaded = decodeSave(encodeSave(save).text)
  if (loaded.status !== 'ok') throw new Error('읽지 못했다')
  return loaded
}

test('저장을 왕복하고, 기록을 재생하면 해시가 같다', () => {
  const it = stage({
    ...{ level: 9, scrap: 3000, bag: [belt, NAMED, make('slot.nameTag')] },
    growth: { goods: { [SCALE]: 60, 'material.slagGlass': 12, 'good.salve': 1 } },
  })
  it.menu({ type: 'equip', index: 1 })
  it.menu({ type: 'raiseTier', at: { bag: 0 } })
  it.menu({ type: 'raiseTier', at: { bag: 0 } })
  it.menu({ type: 'reforge', at: { worn: 'slot.belt' }, affix: 0 })
  it.menu({ type: 'moveItem', from: { in: 'bag', index: 2 }, to: { in: 'stash', index: 3 } })
  it.menu({ type: 'craftGood', good: 'good.whetstone', count: 2 })
  it.wait(5, { type: 'useGood', good: 'good.whetstone' })
  it.wait(300, { type: 'move', dir: 2 })
  const saved = it.sim.exportSave()
  const loaded = roundTrip(saved)
  expect(loaded.repairs).toEqual([])
  expect(loaded.save).toStrictEqual(saved)
  expect(loaded.save.growth?.worn['slot.belt']?.unique).toBe('unique.sevenPouches')
  const replay = JSON.parse(JSON.stringify(it.recorded.exportReplay()))
  expect(playReplay(replay, openStage('stage.pond')).finalHash).toBe(it.sim.hash())
  expect(it.problems).toEqual([])
})
