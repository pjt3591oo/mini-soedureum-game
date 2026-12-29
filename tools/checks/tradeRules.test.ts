// 마을 상점의 규칙을 진짜 월드에서 본다(01의 12.7절, 03의 10.1절). 기대하는 수는 문서에서 손으로 옮겨 적었다.
// 자리를 옮기고 적을 부르는 데만 디버그 명령을 쓴다.
import { beforeAll, describe, expect, test } from 'vitest'
import {
  BUNDLE_TIERS,
  bundlePrice,
  gearPrice,
  goodPrice,
  SHOP_MATERIALS,
  sellPrice,
  smithTiers,
  TRADE,
} from '../../src/data/trade.ts'
import { UNIQUE_IDS, UNIQUES } from '../../src/data/uniques.ts'
import { serviceOf } from '../../src/data/village.ts'
import { POND_FOLK } from '../../src/data/world/villageFolk.ts'
import type { UniqueId } from '../../src/shared/growthIds.ts'
import type { NpcId } from '../../src/shared/ids.ts'
import type { TradeSave } from '../../src/shared/trade.ts'
import type { Command, DeepReadonly, Item, MenuCommand, SimEvent } from '../../src/shared/types.ts'
import { stockOf } from '../../src/sim/growth/tradeState.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import type { SimState } from '../../src/sim/state.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { openStage } from '../bots/storyRun.ts'

let world: GeneratedWorld
beforeAll(() => {
  world = openStage('stage.pond')
})

const plain: Item = { slot: 'slot.belt', tier: 'blackIron', itemLevel: 5, affixes: [] }
const brass: Item = {
  ...{ slot: 'slot.boots', tier: 'brass', itemLevel: 5 },
  affixes: [
    { id: 'affix.armor', value: 6 },
    { id: 'affix.health', value: 6 },
  ],
}
const named = (unique: UniqueId): Item => {
  const { slot, head } = UNIQUES[unique]
  const affixes: Item['affixes'] =
    slot === 'slot.belt'
      ? [
          { id: 'affix.cooldown', value: 3 },
          { id: 'affix.flaskHeal', value: 8 },
          { id: 'affix.scrapGain', value: 15 },
        ]
      : []
  return { slot, ...(head && { head }), tier: 'named', itemLevel: 5, affixes, unique }
}

function ready(change: (save: SaveData) => void = () => {}): SaveData {
  const save = createNewSave(7)
  save.level = 5
  save.scrap = 5000
  save.bells = { rung: ['poi.sluiceBell'], lastTouched: 'poi.sluiceBell' }
  save.world.found = ['poi.sluiceBell']
  save.world.done = ['poi.sluiceBell']
  save.world.coldGateOpen = true
  save.stage = { now: 'stage.pond', cleared: [], away: {} }
  save.tutorial.boilUnlocked = true
  change(save)
  expect(encodeSave(save).repairs).toEqual([])
  return save
}

function stage(save: SaveData = ready()) {
  let state: DeepReadonly<SimState> | null = null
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
  const { run, player } = sim.view
  if (!run) throw new Error('회차가 없다')
  const it = {
    ...{ sim, run, player, recorded, problems, step },
    get trade() {
      if (!run.trade) throw new Error('상점 곁이 아니다')
      return run.trade
    },
    get lootRng() {
      return sim.exportSave().lootRng
    },
    menu(command: MenuCommand): string[] {
      sim.applyPaused([command])
      return [...sim.drainEvents()].map((event) =>
        event.type === 'commandRejected' ? `거절 ${event.reason}` : event.type,
      )
    },
    /** 그 사람의 카메라 쪽 앞에 선다 */
    meet(id: NpcId) {
      const at = POND_FOLK.find((each) => each.id === id) ?? { x: 0, z: 0 }
      step({ type: 'debug', op: 'teleport', x: at.x - 0.9, z: at.z + 0.9 })
      for (let i = 0; i < 5; i++) step()
    },
    away() {
      step({ type: 'debug', op: 'teleport', x: 100, z: 850 })
      step()
    },
  }
  step()
  return it
}
const reopened = (it: ReturnType<typeof stage>) => {
  const result = decodeSave(encodeSave(it.sim.exportSave()).text)
  if (result.status !== 'ok') throw new Error('읽지 못했다')
  expect(result.repairs).toEqual([])
  return result.save
}

describe('값', () => {
  test('분해의 16배에 팔고 1.5배에 사며, 꾸러미는 황동의 0.6배다', () => {
    // 레벨 1의 분해는 흑철 5, 적동 12, 황동 24, 담금강 60. 레벨 5의 황동은 34다
    expect([gearPrice('blackIron', 1), gearPrice('redCopper', 1)]).toEqual([80, 192])
    expect([gearPrice('brass', 5), sellPrice('brass', 5), bundlePrice(5)]).toEqual([544, 51, 326])
    expect(sellPrice('blackIron', 1)).toBe(8)
  })

  test('물건은 만드는 쇳조각의 세 배에 재료 하나마다 30, 재료는 50이다', () => {
    expect(
      (['good.salve', 'good.emberLump', 'good.returnCord', 'material.ridgeSalt'] as const).map(
        goodPrice,
      ),
    ).toEqual([90, 150, 360, 50])
  })

  test('꾸러미를 풀어 되팔면 평균 값의 절반도 건지지 못한다', () => {
    for (let level = 1; level <= 12; level++) {
      const mean = (['blackIron', 'redCopper', 'brass', 'quenchSteel', 'named'] as const).reduce(
        (sum, tier) => sum + (BUNDLE_TIERS[tier] / 100) * sellPrice(tier, level),
        0,
      )
      expect(mean).toBeLessThan(bundlePrice(level) / 2)
    }
  })
})

describe('진열', () => {
  test('부위가 서로 다른 여섯이고 레벨이 등급을 막는다. 등급의 몫이 표와 맞다', () => {
    for (const level of [1, 2, 3, 6, 7, 12]) {
      const seen: Record<string, number> = {}
      for (let round = 0; round < 400; round++) {
        const stock = stockOf(11, { round, level })
        expect(new Set(stock.map(({ slot }) => slot)).size).toBe(6)
        for (const { tier, itemLevel } of stock) {
          expect(itemLevel).toBe(level)
          seen[tier] = (seen[tier] ?? 0) + 1
        }
      }
      const weights = smithTiers(level)
      const sum = Object.values(weights).reduce((a, b) => a + b, 0)
      for (const tier of Object.keys(weights) as (keyof typeof weights)[]) {
        expect(Math.abs((seen[tier] ?? 0) / 2400 - weights[tier] / sum)).toBeLessThan(0.04)
        if (weights[tier] === 0) expect(seen[tier]).toBeUndefined()
      }
    }
    expect(smithTiers(6)).toMatchObject({ brass: 30, quenchSteel: 0 })
    expect(smithTiers(7)).toMatchObject({ brass: 25, quenchSteel: 5 })
  })

  test('저장을 다시 열어도 같고, 산 칸은 비어 있다. 전리품의 난수를 건드리지 않는다', () => {
    const it = stage()
    it.meet('npc.smith')
    const { gear } = it.trade
    const rng = it.lootRng
    expect(it.menu({ type: 'buyGear', index: 2 })).toEqual(['itemBought', 'saveRequested'])
    expect(it.run.bag[0]).toEqual(gear[2]?.item)
    expect(it.run.scrap).toBe(5000 - (gear[2]?.price ?? 0))
    expect(it.lootRng).toEqual(rng)
    expect(it.menu({ type: 'buyGear', index: 2 })).toEqual(['거절 unavailable'])
    expect(it.menu({ type: 'buyGear', index: 6 })).toEqual(['거절 invalid'])
    const again = stage(reopened(it))
    again.meet('npc.smith')
    expect(again.trade.gear).toEqual(gear.with(2, null))
    expect(it.problems).toEqual([])
  })

  test('10분이 지나거나 레벨이 오르면 새로 들인다. 되살 것은 남는다', () => {
    const late: TradeSave = {
      ...{ round: 3, level: 5, age: TRADE.restockTicks - 20, soldOut: [0, 5] },
      materials: { ...Object.fromEntries(SHOP_MATERIALS.map((id) => [id, 0])) },
    }
    const it = stage(
      ready((save) => {
        save.trade = late
        save.bag[0] = plain
      }),
    )
    it.meet('npc.smith')
    const before = it.trade
    expect([before.gear[0], before.gear[5], before.goods[8].left]).toEqual([null, null, 0])
    it.menu({ type: 'sellItems', indices: [0] })
    for (let i = 0; i < 20; i++) it.step()
    expect(it.sim.exportSave().trade).toMatchObject({ round: 4, level: 5, soldOut: [] })
    expect(it.trade.gear).not.toContain(null)
    expect(it.trade.gear[1]).not.toEqual(before.gear[1])
    expect(it.trade.goods[8].left).toBe(5)
    expect(it.trade.sold).toHaveLength(1)
    expect(it.trade.restockIn).toBeGreaterThan(TRADE.restockTicks - 20)

    // 저장의 레벨이 들인 때보다 높으면 다음 틱에 들인다
    const grown = stage(
      ready((save) => {
        save.trade = { ...late, level: 4, age: 10 }
      }),
    )
    grown.meet('npc.smith')
    expect(grown.sim.exportSave().trade).toMatchObject({ round: 4, level: 5 })
    expect(grown.trade.gear.every((each) => each?.item.itemLevel === 5)).toBe(true)
    expect(it.problems).toEqual([])
  })
})

describe('사고팔기', () => {
  test('쇳조각이 모자라거나 가방이 가득 차면 사지 못하고 아무것도 바뀌지 않는다', () => {
    const poor = stage(ready((save) => (save.scrap = 10)))
    poor.meet('npc.smith')
    expect(poor.menu({ type: 'buyGear', index: 0 })).toEqual(['거절 materials'])
    poor.meet('npc.peddler')
    const rng = poor.lootRng
    expect(poor.menu({ type: 'buyBundle', slot: 'slot.seal' })).toEqual(['거절 materials'])
    expect([poor.run.scrap, poor.lootRng]).toEqual([10, rng])
    poor.meet('npc.grocer')
    expect(poor.menu({ type: 'buyGood', good: 'good.salve', count: 1 })).toEqual(['거절 materials'])

    const full = stage(ready((save) => save.bag.fill(plain)))
    full.meet('npc.smith')
    expect(full.menu({ type: 'buyGear', index: 0 })).toEqual(['거절 full'])
    expect(full.trade.gear[0]).not.toBeNull()
    full.meet('npc.peddler')
    expect(full.menu({ type: 'buyBundle', slot: 'slot.seal' })).toEqual(['거절 full'])
    // 팔고 나서 다시 채우면 되살 수 없다
    full.menu({ type: 'sellItems', indices: [0] })
    full.menu({ type: 'buyBundle', slot: 'slot.seal' })
    expect(full.menu({ type: 'buyBack', index: 0 })).toEqual(['거절 full'])
  })

  test('잠근 것과 빈칸은 건너뛰고, 이름쇠도 풀려 있으면 판다. 겹친 번호는 한 번만 센다', () => {
    const it = stage(
      ready((save) => {
        save.scrap = 0
        save.bag[0] = { ...brass, locked: true }
        save.bag[1] = brass
        save.bag[2] = named('unique.sevenPouches')
      }),
    )
    it.meet('npc.grocer')
    // 이름쇠 레벨 5의 분해는 126, 그 1.5배는 189
    expect(it.trade.offers.slice(0, 4)).toEqual([null, 51, 189, null])
    expect(it.menu({ type: 'sellItems', indices: [0, 9] })).toEqual(['거절 locked'])
    expect(it.menu({ type: 'sellItems', indices: [24] })).toEqual(['거절 invalid'])
    expect(it.menu({ type: 'sellItems', indices: [] })).toEqual(['거절 invalid'])
    expect(it.menu({ type: 'sellItems', indices: [0, 1, 1, 2] })).toEqual([
      ...['scrapGained', 'itemsSold', 'saveRequested'],
    ])
    expect(it.run.scrap).toBe(240)
    expect(it.run.bag.slice(0, 3)).toEqual([{ ...brass, locked: true }, null, null])
    expect(it.trade.sold.map(({ price }) => price)).toEqual([189, 51])
  })

  test('마지막에 판 여덟만 판 값으로 되산다. 저장하지 않는다', () => {
    const it = stage(
      ready((save) => {
        save.scrap = 0
        for (let i = 0; i < 9; i++) save.bag[i] = { ...plain, itemLevel: i + 1 }
      }),
    )
    it.meet('npc.smith')
    it.menu({ type: 'sellItems', indices: [0, 1, 2, 3, 4, 5, 6, 7, 8] })
    expect(it.trade.sold.map(({ item }) => item.itemLevel)).toEqual([9, 8, 7, 6, 5, 4, 3, 2])
    const { scrap } = it.run
    // 다른 상인에게서도 되산다
    it.meet('npc.peddler')
    expect(it.menu({ type: 'buyBack', index: 1 })).toEqual(['itemBought', 'saveRequested'])
    expect(it.run.bag[0]).toEqual({ ...plain, itemLevel: 8 })
    // 흑철 레벨 8의 분해는 9, 그 1.5배는 14
    expect(it.run.scrap).toBe(scrap - 14)
    expect(it.trade.sold).toHaveLength(7)
    for (const index of [7, -1, 0.5]) {
      expect(it.menu({ type: 'buyBack', index })).toEqual(['거절 invalid'])
    }
    const again = stage(reopened(it))
    again.meet('npc.smith')
    expect(again.trade.sold).toEqual([])
  })

  test('물건은 늘 있고 재료는 남은 수까지다. 가질 수 있는 수를 넘지 못한다', () => {
    const it = stage()
    it.meet('npc.grocer')
    const buy = (good: Extract<MenuCommand, { type: 'buyGood' }>['good'], count: number) =>
      it.menu({ type: 'buyGood', good, count })
    expect(buy('good.salve', 5)).toEqual(['goodGained', 'goodBought', 'saveRequested'])
    expect(it.run.scrap).toBe(5000 - 450)
    expect(buy('good.salve', 1)).toEqual(['거절 cap'])
    expect(buy('material.ironScale', 6)).toEqual(['거절 unavailable'])
    buy('material.ironScale', 4)
    expect(it.run.scrap).toBe(5000 - 450 - 200)
    expect(it.trade.goods.find(({ good }) => good === 'material.ironScale')?.left).toBe(1)
    expect(it.run.growth?.goods).toEqual({ 'good.salve': 5, 'material.ironScale': 4 })
    expect(buy('material.foremanCore', 1)).toEqual(['거절 invalid'])
    for (const count of [0, -1, 1.5]) expect(buy('good.lampOil', count)).toEqual(['거절 invalid'])
    expect(it.problems).toEqual([])
  })

  test('꾸러미는 고른 부위만 나오고 등급의 몫이 표와 맞다. 가진 이름쇠는 다시 나오지 않는다', () => {
    const tiers: Record<string, number> = {}
    const it = stage(ready((save) => (save.scrap = 10_000_000)))
    it.meet('npc.peddler')
    const names: string[] = []
    const rounds = 1500
    for (let i = 0; i < rounds; i++) {
      it.menu({ type: 'buyBundle', slot: 'slot.belt' })
      const item = it.run.bag[0]
      if (!item) throw new Error('꾸러미가 비었다')
      expect([item.slot, item.itemLevel]).toEqual(['slot.belt', 5])
      tiers[item.tier] = (tiers[item.tier] ?? 0) + 1
      if (item.unique) {
        names.push(item.unique)
        // 보관함에 두어 가진 것으로 남긴다
        it.meet('npc.keeper')
        const to = { in: 'stash', index: names.length } as const
        expect(it.menu({ type: 'moveItem', from: { in: 'bag', index: 0 }, to })).toEqual([
          'saveRequested',
        ])
        it.meet('npc.peddler')
      } else it.menu({ type: 'sellItems', indices: [0] })
    }
    // 도편수의 것은 꺾기 전에 나오지 않는다
    const open = UNIQUE_IDS.filter((id) => UNIQUES[id].slot === 'slot.belt' && !UNIQUES[id].foreman)
    expect(names.sort()).toEqual([...open].sort())
    expect(tiers.blackIron / rounds).toBeCloseTo(0.3, 1)
    expect(tiers.redCopper / rounds).toBeCloseTo(0.45, 1)
    expect(tiers.brass / rounds).toBeCloseTo(0.18, 1)
    // 이름쇠를 다 가진 뒤에는 그 몫도 담금강이다
    expect((tiers.quenchSteel + tiers.named) / rounds).toBeCloseTo(0.07, 1)
    expect(it.menu({ type: 'buyBundle', slot: 'slot.none' as never })).toEqual(['거절 invalid'])
    expect(it.problems).toEqual([])
  })
})

describe('자리', () => {
  test('F로 말을 걸면 그 사람을 알린다. 상점의 뷰는 상점 셋 곁에만 있다', () => {
    const it = stage()
    for (const { id } of POND_FOLK) {
      const service = serviceOf(id)
      it.meet(id)
      expect(it.run.use).toEqual({ kind: 'npc', npc: id, poi: 'poi.sluiceBell', locked: null })
      expect(it.step({ type: 'use' })).toMatchObject([{ type: 'npcMet', npc: id }])
      expect(it.run.trade != null).toBe(['smith', 'grocer', 'peddler'].includes(service))
      const { growth } = it.run
      expect([growth?.atBell, growth?.atForge, growth?.atStash]).toEqual([
        ...[false, service === 'smith', service === 'keeper'],
      ])
    }
  })

  test('제 일을 하는 사람 곁이 아니면 사고팔지 못한다', () => {
    const it = stage(ready((save) => (save.bag[0] = plain)))
    const all: MenuCommand[] = [
      { type: 'buyGear', index: 0 },
      { type: 'buyGood', good: 'good.salve', count: 1 },
      { type: 'buyBundle', slot: 'slot.head' },
      { type: 'sellItems', indices: [0] },
      { type: 'buyBack', index: 0 },
    ]
    const refuse = () => all.flatMap((command) => it.menu(command))
    it.meet('npc.keeper')
    expect(refuse()).toEqual(new Array(5).fill('거절 unavailable'))
    it.away()
    expect(refuse()).toEqual(new Array(5).fill('거절 unavailable'))
    expect(it.run.trade).toBeNull()
    it.meet('npc.smith')
    expect(it.menu(all[1])).toEqual(['거절 unavailable'])
    expect(it.menu(all[2])).toEqual(['거절 unavailable'])
  })

  test('적이 가까우면 말을 걸지도 사지도 못한다', () => {
    const it = stage()
    it.meet('npc.smith')
    const { x, z } = it.player
    it.step({ type: 'debug', op: 'spawn', enemy: 'enemy.shambler', x: x + 8, z })
    for (let i = 0; i < 300 && !it.run.threatened; i++) it.step()
    expect(it.run.threatened).toBe(true)
    expect(it.menu({ type: 'buyGear', index: 0 })).toEqual(['거절 foe'])
    expect(it.step({ type: 'use' }).map(({ type }) => type)).toContain('useDenied')
  })

  test('대장장이 곁에서 만들고 벼리지만 다시 나누기는 종 곁만이다', () => {
    const it = stage()
    it.meet('npc.smith')
    expect(it.menu({ type: 'craftGood', good: 'good.salve', count: 1 })).toContain('goodGained')
    expect(it.menu({ type: 'resetAttributes' })).toEqual(['거절 notAtBell'])
    expect(it.menu({ type: 'sortBag', by: 'tier', in: 'stash' })).toEqual(['거절 notAtBell'])
    it.meet('npc.keeper')
    expect(it.menu({ type: 'sortBag', by: 'tier', in: 'stash' })).toEqual([])
    expect(it.menu({ type: 'craftGood', good: 'good.salve', count: 1 })).toEqual(['거절 notAtBell'])
  })
})

describe('저장과 재생', () => {
  test('옛 저장은 첫 들임으로 열리고, 갓 연 회차는 칸을 쓰지 않는다', () => {
    const old = ready()
    expect(old).not.toHaveProperty('trade')
    const result = decodeSave(encodeSave(old).text)
    expect(result).toMatchObject({ status: 'ok', repairs: [] })
    const it = stage(old)
    it.meet('npc.smith')
    expect(it.trade.gear).not.toContain(null)
    expect(reopened(it).trade).toMatchObject({ round: 0, level: 5, soldOut: [] })
  })

  test('깨진 칸은 그 항목만 고친다', () => {
    const read = (trade: unknown) => {
      const text = JSON.stringify({ ...JSON.parse(encodeSave(ready()).text), trade })
      const result = decodeSave(text)
      if (result.status !== 'ok') throw new Error('읽지 못했다')
      return [result.save.trade, result.repairs.sort()]
    }
    const full = Object.fromEntries(SHOP_MATERIALS.map((id) => [id, 5]))
    const good = { round: 2, level: 4, age: 9, soldOut: [1, 3], materials: full }
    expect(read(good)).toEqual([good, []])
    expect(read(7)).toEqual([undefined, ['trade']])
    expect(read({ ...good, level: 12, age: 1e9, soldOut: [3, 3, 1, 'a', 9] })).toEqual([
      { ...good, level: 5, age: TRADE.restockTicks - 1 },
      ['trade.age', 'trade.level', 'trade.soldOut'],
    ])
    expect(read({ ...good, materials: { ...full, 'material.ironScale': -1 } })).toEqual([
      { ...good, materials: { ...full, 'material.ironScale': 0 } },
      ['trade.materials.material.ironScale'],
    ])
    expect(read({ round: 'a' })[0]).toBeUndefined()
  })

  test('기록을 다시 틀면 상태가 같다', () => {
    const it = stage(ready((save) => (save.bag[0] = brass)))
    it.meet('npc.smith')
    it.menu({ type: 'buyGear', index: 1 })
    it.menu({ type: 'sellItems', indices: [0] })
    it.meet('npc.peddler')
    it.menu({ type: 'buyBundle', slot: 'slot.hood' })
    it.menu({ type: 'buyBack', index: 0 })
    it.meet('npc.grocer')
    it.menu({ type: 'buyGood', good: 'material.charResin', count: 2 })
    it.step({ type: 'use' })
    const replay = JSON.parse(JSON.stringify(it.recorded.exportReplay()))
    const { finalHash, sim } = playReplay(replay, world)
    expect(finalHash).toBe(it.sim.hash())
    expect(sim.exportSave()).toEqual(it.sim.exportSave())
    expect(it.problems).toEqual([])
  })
})
