// 세 지역의 진행 규칙(01의 14.4절)을 실제 배치 위에서 본다. 자리를 옮기고 도편수를 쓰러뜨리는 데만 디버그 명령을 쓴다.
// 명령만으로 끝까지 가는 것은 bots/journeyRun.test.ts가 본다.
import { beforeAll, describe, expect, test } from 'vitest'
import { FOREMAN } from '../../src/data/bosses.ts'
import { FOREMAN_RATTLES } from '../../src/data/chimes.ts'
import { JOURNEY, type JourneyRegionId, journeyOf, WEDGE_SOCKETS } from '../../src/data/journey.ts'
import { VALLEY_LAYOUT } from '../../src/data/world/valleyLayout.ts'
import { AIM_STEPS_PER_METER } from '../../src/shared/constants.ts'
import type { ForemanId, PoiId, RattleId } from '../../src/shared/ids.ts'
import type { Command, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { createContext } from '../../src/sim/context.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import { createState } from '../../src/sim/state.ts'
import { setGate } from '../../src/sim/world/doors.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { POND_SAVE_V1 } from './pondSaveV1.ts'
import { createPondWorld } from './pondWorld.ts'

let world: GeneratedWorld
beforeAll(() => {
  world = createPondWorld()
})

const debug = (command: object) => ({ type: 'debug', ...command }) as Command
const of = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type)
const read = (text: string): SaveData => {
  const found = decodeSave(text)
  if (found.status !== 'ok') throw new Error(found.status)
  expect(found.repairs).toEqual([])
  return found.save
}
const reload = (save: SaveData): SaveData => {
  const { text, repairs } = encodeSave(save)
  expect(repairs).toEqual([])
  const again = read(text)
  expect(again).toStrictEqual(save)
  return again
}
const regionOf = (id: JourneyRegionId) => {
  const found = JOURNEY.find(({ region }) => region === id)
  if (!found) throw new Error(id)
  return found
}
const bossOf = (id: JourneyRegionId) => regionOf(id).boss
const yardOf = (id: JourneyRegionId) => {
  const yard = regionOf(id).steps.at(-1)
  if (!yard) throw new Error(id)
  return yard
}
const gateOf = (id: JourneyRegionId) => {
  const gate = VALLEY_LAYOUT.gates.find(({ yard }) => yard === yardOf(id).poi)
  if (!gate) throw new Error(id)
  return gate
}

const CHAR = 'region.charWood'
const SLAG = 'region.slagFlat'
const RIDGE = 'region.coldRidge'
const ORDERS: readonly (readonly [JourneyRegionId, JourneyRegionId, JourneyRegionId])[] = [
  [CHAR, SLAG, RIDGE],
  [CHAR, RIDGE, SLAG],
  [SLAG, CHAR, RIDGE],
  [SLAG, RIDGE, CHAR],
  [RIDGE, CHAR, SLAG],
  [RIDGE, SLAG, CHAR],
]

function enter(save: SaveData = read(POND_SAVE_V1)) {
  const problems: string[] = []
  const invariants = createInvariants(world)
  let now: Parameters<typeof invariants>[0] | null = null
  const sim = createSim({
    ...{ runSeed: 1, world, save },
    trace: (state) => {
      now = state
    },
  })
  const { run, player } = sim.view
  if (!run) throw new Error('회차가 없다')
  const step = (...commands: Command[]): SimEvent[] => {
    sim.step(commands)
    const events = [...sim.drainEvents()]
    const forced = commands.some(({ type }) => type === 'debug')
    if (now) {
      problems.push(...invariants(now, events).filter((each) => !forced || !each.includes('까닭')))
    }
    return events
  }
  const wait = (ticks: number, ...commands: Command[]) => {
    const all = step(...commands)
    for (let i = 1; i < ticks; i++) all.push(...step())
    return all
  }
  const go = ({ x, z }: Readonly<Vec2>) => {
    step(debug({ op: 'teleport', x, z }))
    for (let i = 0; i < 600 && !run.safe; i++) step(debug({ op: 'kill' }))
    expect(run.safe).toBe(true)
  }
  /** 도편수의 앞에 서서 싸움을 연다 */
  const fight = (region: JourneyRegionId) => {
    const { at } = yardOf(region)
    return wait(4, debug({ op: 'teleport', x: at.x - 6, z: at.z + 10 }))
  }
  const slay = (region: JourneyRegionId) => {
    const started = of(fight(region), 'bossFightStarted')
    expect(started).toMatchObject([{ boss: bossOf(region) }])
    return { level: started[0].level, events: step(debug({ op: 'kill' })) }
  }
  const seat = () => {
    const { x, z } = WEDGE_SOCKETS[run.wedgesDriven]
    go({ x, z: z + 1.3 })
    return step({ type: 'use' })
  }
  const drive = () => {
    const { x, z } = WEDGE_SOCKETS[run.wedgesDriven]
    const all = step(
      {
        ...{ type: 'aim', x: Math.round(x * AIM_STEPS_PER_METER) },
        z: Math.round(z * AIM_STEPS_PER_METER),
      },
      { type: 'heavy', phase: 'press' },
    )
    for (let i = 0; i < 90 && player.charge01 < 1; i++) all.push(...step())
    all.push(...step(debug({ op: 'heat', value: 850 })))
    all.push(...step({ type: 'heavy', phase: 'release' }), ...wait(40))
    return all
  }
  const die = () => {
    step(debug({ op: 'health', value: 0 }))
    return step({ type: 'revive' })
  }
  const journey = () => journeyOf(run, player)
  return { sim, run, player, problems, step, wait, go, fight, slay, seat, drive, die, journey }
}

describe('여섯 차례', () => {
  test.each(ORDERS)('%s, %s, %s: 쐐기 셋을 모두 박는다', (...order) => {
    let it = enter()
    let rung = 3
    order.forEach((region, index) => {
      const boss = bossOf(region)
      const { gates } = it.sim.view.world
      expect(gates[gateOf(region).id]).toBe(true)
      const { level, events } = it.slay(region)
      // 적 레벨의 기준은 3 + 2 × 꺾은 수이고 도편수는 거기에 2를 더한다
      expect(level).toBe(5 + 2 * index)
      const rattle = FOREMAN_RATTLES[boss] as RattleId
      expect(of(events, 'rattleGained').map(({ id }) => id)).toEqual([rattle])
      expect(of(events, 'wedgeTaken')).toMatchObject([{ boss }])
      expect(it.run).toMatchObject({ wedge: 'held', wedgeFrom: boss, wedgesDriven: index })
      expect(it.sim.view.world.sootStage).toBe(rung)

      // 쐐기를 든 동안에는 꺾지 않은 도편수의 터만 닫힌다
      for (const each of JOURNEY) {
        const beaten = it.run.done.includes(yardOf(each.region).poi)
        expect(gates[gateOf(each.region).id], each.region).toBe(beaten)
      }
      expect(gates['gate.wedge']).toBe(false)
      expect(it.journey()).toMatchObject({ wedge: { task: 'seat', index, boss }, suggested: null })

      // 쓰러져도, 저장을 이어도 누구의 쐐기인지까지 그대로다
      it.die()
      expect(it.run).toMatchObject({ wedge: 'held', wedgeFrom: boss })
      it = enter(reload(it.sim.exportSave()))
      expect(it.run).toMatchObject({ wedge: 'held', wedgeFrom: boss, wedgesDriven: index })
      for (const each of JOURNEY) {
        const beaten = it.run.done.includes(yardOf(each.region).poi)
        expect(it.sim.view.world.gates[gateOf(each.region).id], each.region).toBe(beaten)
      }

      expect(of(it.seat(), 'wedgeSeated')).toMatchObject([{ index }])
      expect(it.journey().wedge).toMatchObject({ task: 'drive', index, at: WEDGE_SOCKETS[index] })
      const driven = it.drive()
      rung -= 1
      expect(of(driven, 'wedgeDriven')).toMatchObject([{ index, sootStage: rung }])
      expect(of(driven, 'regionFinished')).toMatchObject([{ boss, index }])
      expect(of(driven, 'forestFinished')).toHaveLength(region === CHAR ? 1 : 0)
      expect(of(driven, 'allWedgesDriven')).toHaveLength(index === 2 ? 1 : 0)
      expect(it.run).toMatchObject({ wedge: 'none', wedgeFrom: null, wedgesDriven: index + 1 })
      expect(it.sim.view.world.sootStage).toBe(rung)
      for (const { id } of VALLEY_LAYOUT.gates.filter(({ kind }) => kind === 'yardGate')) {
        expect(it.sim.view.world.gates[id]).toBe(true)
      }
      expect(it.problems).toEqual([])
    })
    // 쐐기문과 안뜰의 둑이 함께 열린다
    expect(it.sim.view.world.gates['gate.wedge']).toBe(true)
    expect(it.sim.view.world.banks['bank.courtyard']).toBe(true)
    expect(it.sim.view.world.facilities?.wedges).toEqual(['driven', 'driven', 'driven'])
    expect(it.run.rings.every((each) => each !== null)).toBe(true)
    expect(it.journey()).toMatchObject({ finished: true, wedge: null, suggested: null })

    // 끝낸 저장을 이어도 끝을 다시 알리지 않는다
    const again = enter(reload(it.sim.exportSave()))
    expect(again.wait(5).map(({ type }) => type)).not.toContain('allWedgesDriven')
    expect(again.journey().finished).toBe(true)
    expect(again.sim.view.world.sootStage).toBe(0)

    // 문을 걸어 들어가면 안뜰의 첫 무리가 깨어난다
    again.step(debug({ op: 'teleport', x: 512, z: 616 }))
    again.wait(120, { type: 'move', dir: 8 })
    expect(again.player.z).toBeLessThan(607)
    expect(again.sim.view.enemies.filter(({ alive }) => alive)).not.toEqual([])
    expect(again.problems).toEqual([])
  })
})

describe('터', () => {
  test('쐐기를 들고 다른 터의 문 앞에 가면 몸이 막힌다', () => {
    const it = enter()
    it.slay(CHAR)
    const { at, facing } = gateOf(SLAG)
    const outside = { x: at.x + 3 * Math.cos(facing), z: at.z + 3 * Math.sin(facing) }
    it.go(outside)
    const away = () =>
      (it.player.x - at.x) * Math.cos(facing) + (it.player.z - at.z) * Math.sin(facing)
    // 문은 남서쪽을 본다. 북동쪽으로 민다
    for (let dir = 1; dir <= 8; dir++) {
      it.wait(60, { type: 'move', dir } as Command)
      expect(away()).toBeGreaterThan(0)
      it.wait(1, { type: 'move', dir: 0 })
      it.step(debug({ op: 'teleport', ...outside }))
    }
    expect(it.sim.view.boss).toBeNull()
    expect(it.run.wedge).toBe('held')
  })

  test('쐐기를 든 채 문을 지나도 도편수가 서지 않아 쐐기 둘을 들 수 없고, 박으면 싸움이 열린다', () => {
    for (const [first, second] of ORDERS) {
      const it = enter()
      it.slay(first)
      const { at } = yardOf(second)
      const events = it.wait(120, debug({ op: 'teleport', x: at.x - 6, z: at.z + 10 }))
      expect(of(events, 'bossFightStarted')).toEqual([])
      expect(it.sim.view.boss).toBeNull()
      expect(it.sim.view.enemies.some(({ alive, id }) => alive && id.startsWith('boss.'))).toBe(
        false,
      )
      it.step(debug({ op: 'kill' }))
      it.wait(30)
      expect(it.run).toMatchObject({ wedge: 'held', wedgeFrom: bossOf(first), wedgesDriven: 0 })
      expect(it.problems).toEqual([])
      it.seat()
      it.drive()
      it.slay(second)
      expect(it.problems).toEqual([])
    }
  })

  test('싸우지 않는 도편수는 문 밖에서 그대로 보인다', () => {
    const it = enter()
    it.slay(CHAR)
    const { at, facing } = gateOf(SLAG)
    it.wait(
      3,
      debug({ op: 'teleport', x: at.x + 6 * Math.cos(facing), z: at.z + 6 * Math.sin(facing) }),
    )
    expect(it.sim.view.enemies.some(({ alive, id }) => alive && id === bossOf(SLAG))).toBe(true)
  })

  test('쓰러진 횟수는 도편수마다 따로 센다', () => {
    let it = enter()
    const open = (region: JourneyRegionId) => {
      it.fight(region)
      const health = Math.round((it.sim.view.boss?.health01 ?? 0) * 100)
      it.die()
      return health
    }
    expect([open(SLAG), open(SLAG), open(RIDGE)]).toEqual([100, 100, 100])
    expect(open(CHAR)).toBe(100)
    it = enter(reload(it.sim.exportSave()))
    expect(it.sim.exportSave()).toMatchObject({
      yardFalls: 1,
      otherFalls: { 'boss.cauldronKeeper': 2, 'boss.greatBellows': 1 },
    })
    expect(open(SLAG)).toBe(Math.round(100 * (1 - FOREMAN.scar.step)))
    expect(open(RIDGE)).toBe(100)
    // 하나를 꺾어도 다른 이에게 쓰러진 것은 남는다
    it.slay(SLAG)
    expect(it.sim.exportSave().otherFalls).toEqual({ 'boss.greatBellows': 2 })
    expect(it.sim.exportSave().yardFalls).toBe(1)
  })
})

describe('저장', () => {
  /** 숲까지 끝낸 저장. 새 칸이 없는 앞 판의 모양이다 */
  const forestDone = (): SaveData => {
    const save = read(POND_SAVE_V1)
    save.foremen = { beaten: ['boss.charMother'], wedgesDriven: 1 }
    const yard: PoiId = 'poi.charMotherYard'
    save.world.found = [...save.world.found, yard].sort()
    save.world.done = [...save.world.done, yard].sort()
    return reload(save)
  }

  test('숲만 끝낸 저장을 이으면 남은 두 지역이 열려 있다', () => {
    const it = enter(forestDone())
    expect(it.sim.exportSave()).not.toHaveProperty('wedgeFrom')
    expect(it.sim.exportSave()).not.toHaveProperty('otherFalls')
    const { regions, suggested, finished } = it.journey()
    expect(regions.map(({ state }) => state)).toEqual(['done', 'open', 'open'])
    expect(regions.some(({ yardShut }) => yardShut)).toBe(false)
    expect([SLAG, RIDGE]).toContain(suggested)
    expect(finished).toBe(false)
    expect(it.sim.view.world.gates[gateOf(SLAG).id]).toBe(true)
    expect(it.sim.view.world.gates[gateOf(RIDGE).id]).toBe(true)
    // 둘째 쐐기는 숲의 끝을 다시 알리지 않는다
    it.slay(RIDGE)
    it.seat()
    const events = it.drive()
    expect(of(events, 'regionFinished')).toMatchObject([{ boss: 'boss.greatBellows', index: 1 }])
    expect(of(events, 'forestFinished')).toEqual([])
  })

  test('뜻이 어긋난 새 칸은 버리고 나머지는 그대로 읽는다', () => {
    const broken = (change: object) => {
      const found = decodeSave(JSON.stringify({ ...forestDone(), ...change }))
      if (found.status !== 'ok') throw new Error(found.status)
      expect(found.save).toStrictEqual(forestDone())
      return found.repairs
    }
    expect(broken({ wedgeFrom: 'boss.charMother' })).toEqual(['wedgeFrom'])
    expect(broken({ wedgeFrom: 7 })).toEqual(['wedgeFrom'])
    expect(broken({ otherFalls: {} })).toEqual(['otherFalls'])
    expect(broken({ otherFalls: { 'boss.charMother': 2 } })).toEqual(['otherFalls'])
  })
})

test('문이 바뀌면 흐름장을 다시 만들게 하고, 그대로면 두지 않는다', () => {
  const ctx = createContext(createState(1, world), world, () => {})
  const { id } = gateOf(SLAG)
  const isOpen = ctx.state.land?.gates[id] ?? false
  ctx.flow.stale = false
  setGate(ctx, id, isOpen)
  expect(ctx.flow.stale).toBe(false)
  setGate(ctx, id, !isOpen)
  expect(ctx.flow.stale).toBe(true)
  expect(setGate(ctx, 'gate.none', true)).toBe(false)
})

describe('할 일', () => {
  const now = (change: Partial<Parameters<typeof journeyOf>[0]> = {}) => ({
    ...{ bells: ['poi.gateBell'] as PoiId[], chests: [] as PoiId[], done: [] as PoiId[] },
    ...{ wedge: 'none' as const, wedgesDriven: 0, wedgeFrom: null as ForemanId | null },
    ...change,
  })
  const gate = { x: 512, z: 640 }

  test('못골을 지나기 전에는 권하지 않고, 지난 뒤에는 가까운 곳을 권한다', () => {
    const before = journeyOf(now({ bells: [] }), gate)
    expect(before.regions.map(({ state }) => state)).toEqual(['closed', 'closed', 'closed'])
    expect(before.suggested).toBeNull()
    for (const { region, steps } of JOURNEY) {
      expect(journeyOf(now(), steps[0].at).suggested).toBe(region)
    }
    // 재는 법을 주면 그것으로 고른다
    const [, , ridge] = JOURNEY
    const byRoad = journeyOf(now(), gate, (_, to) => (to === ridge.steps[0].at ? 1 : 900))
    expect(byRoad.suggested).toBe(RIDGE)
  })

  test('한 번 권한 곳은 다른 곳이 뚜렷이 가까워지거나 끝날 때까지 붙든다', () => {
    const [wood, slag] = JOURNEY
    // 숲까지 100 m, 벌까지는 `away`다
    const at = (away: number, kept: Parameters<typeof journeyOf>[3], change = {}) =>
      journeyOf(
        now(change),
        gate,
        (_, to) => (to === wood.steps[0].at ? 100 : to === slag.steps[0].at ? away : 900),
        kept,
      ).suggested
    expect(at(90, null)).toBe(SLAG)
    expect(at(90, CHAR)).toBe(CHAR)
    expect(at(61, CHAR)).toBe(CHAR)
    expect(at(60, CHAR)).toBe(SLAG)
    expect(at(110, SLAG)).toBe(SLAG)
    // 끝냈거나 다른 곳을 시작했으면 바로 넘긴다
    expect(at(110, CHAR, { done: ['poi.charMotherYard'] })).toBe(SLAG)
    expect(at(110, CHAR, { bells: ['poi.gateBell', 'poi.mireBell'] })).toBe(SLAG)
  })

  test('하던 지역을 먼저 권하고, 지나친 일은 남은 일에만 남는다', () => {
    const { regions, suggested } = journeyOf(
      now({ bells: ['poi.gateBell', 'poi.mireBell'] }),
      regionOf(CHAR).steps[0].at,
    )
    expect(suggested).toBe(SLAG)
    expect(regions[1].next?.poi).toBe('poi.slagAltar')
    expect(regions[1].left.map(({ poi }) => poi)).toEqual([
      ...['poi.stackBell', 'poi.ladleCamp', 'poi.slagAltar', 'poi.rainVat', 'poi.pipeCamp'],
      'poi.keeperYard',
    ])
  })

  test('쐐기를 들면 받침이 먼저이고, 다른 터가 닫힌 것을 알린다', () => {
    const { regions, wedge, suggested } = journeyOf(
      now({ done: ['poi.keeperYard'], wedge: 'held', wedgeFrom: 'boss.cauldronKeeper' }),
      gate,
    )
    expect(wedge).toEqual({
      ...{ task: 'seat', index: 0, at: WEDGE_SOCKETS[0], boss: 'boss.cauldronKeeper' },
    })
    expect(suggested).toBeNull()
    expect(regions.map(({ state, yardShut }) => [state, yardShut])).toEqual([
      ['open', true],
      ['wedge', false],
      ['open', true],
    ])
  })
})
