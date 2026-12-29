// 도편수와 쐐기의 규칙(01의 14.4절)을 스테이지의 배치 위에서 본다. 자리를 옮기고 도편수를 쓰러뜨리는 데만 디버그 명령을 쓴다.
// 여섯 땅을 차례로 잇는 것은 stageRun.test.ts가, 할 일의 차례는 src/ui/goals.test.ts가 본다.
import { describe, expect, test } from 'vitest'
import { FOREMAN } from '../../src/data/bosses.ts'
import { FOREMAN_RATTLES } from '../../src/data/chimes.ts'
import { type Journey, journeyOf, STORY_BOSSES } from '../../src/data/journey.ts'
import { STAGES } from '../../src/data/stages.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import type { GateDef } from '../../src/data/world/worldDef.ts'
import { AIM_STEPS_PER_METER } from '../../src/shared/constants.ts'
import type { ForemanId, RattleId } from '../../src/shared/ids.ts'
import type { StageId } from '../../src/shared/stages.ts'
import type { Command, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { createContext } from '../../src/sim/context.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { decodeSave } from '../../src/sim/save/codec.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import { createState } from '../../src/sim/state.ts'
import { setGate } from '../../src/sim/world/doors.ts'
import { reload } from './deepPlay.ts'
import { POND_SAVE_V1 } from './pondSaveV1.ts'
import { saveAt } from './questWalk.ts'
import { worldOf } from './stageSaves.ts'

const debug = (command: object) => ({ type: 'debug', ...command }) as Command
const of = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type)
const read = (text: string): SaveData => {
  const found = decodeSave(text)
  if (found.status !== 'ok') throw new Error(found.status)
  expect(found.repairs).toEqual([])
  return found.save
}

const WOOD = 'stage.charWood'
const SLAG = 'stage.slagFlat'
const RIDGE = 'stage.coldRidge'
const FOUNDRY = 'stage.greatFoundry'

/** 그 스테이지의 끝에 있는 것 */
function endOf(id: StageId) {
  const { boss, yard } = STAGES[id]
  const { gates } = STAGE_MAPS[id].layout
  const journey: Journey = journeyOf(STAGE_MAPS[id])
  const at = journey.steps.at(-1)?.at
  const mouth = gates.find((each) => each.yard === yard)
  const exit = gates.find(({ opens }) => opens.need === 'cleared')
  const { socket } = journey
  if (!at || !mouth || !exit || !socket) throw new Error(id)
  return { boss: boss as ForemanId, yard, at, mouth, exit, socket }
}
const outside = ({ at, facing }: GateDef, away: number): Vec2 => ({
  x: at.x + away * Math.cos(facing),
  z: at.z + away * Math.sin(facing),
})

function enter(save: SaveData) {
  const now = save.stage?.now ?? WOOD
  const world = worldOf(now)
  const problems: string[] = []
  const invariants = createInvariants(world)
  let state: Parameters<typeof invariants>[0] | null = null
  const sim = createSim({
    ...{ runSeed: 1, world, save },
    trace: (next) => {
      state = next
    },
  })
  const { run, player } = sim.view
  if (!run) throw new Error('회차가 없다')
  expect(run.stage?.now).toBe(now)
  const step = (...commands: Command[]): SimEvent[] => {
    sim.step(commands)
    const events = [...sim.drainEvents()]
    const forced = commands.some(({ type }) => type === 'debug')
    if (state) {
      const found = invariants(state, events)
      problems.push(...found.filter((each) => !forced || !each.includes('까닭')))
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
  const fight = () => {
    const { at } = endOf(now)
    return wait(4, debug({ op: 'teleport', x: at.x - 6, z: at.z + 10 }))
  }
  const slay = () => {
    const started = of(fight(), 'bossFightStarted')
    expect(started).toMatchObject([{ boss: endOf(now).boss }])
    return { level: started[0].level, events: step(debug({ op: 'kill' })) }
  }
  const seat = () => {
    const { x, z } = endOf(now).socket
    go({ x, z: z + 1.3 })
    return step({ type: 'use' })
  }
  const drive = () => {
    const { x, z } = endOf(now).socket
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
  const gates = () => sim.view.world.gates
  return { sim, run, player, problems, step, wait, go, fight, slay, seat, drive, die, gates }
}

test('세 땅의 쐐기를 차례로 박는다. 레벨, 방울, 그을음이 박은 수를 따르고, 멈췄다 이어도 같다', () => {
  let save = read(POND_SAVE_V1)
  STORY_BOSSES.forEach(({ stage, boss, yard }, index) => {
    save = saveAt(save, stage)
    let it = enter(save)
    const { mouth, exit } = endOf(stage)
    const rung = 3 - index
    expect(it.gates()).toMatchObject({ [mouth.id]: true, [exit.id]: false })
    const { level, events } = it.slay()
    // 적 레벨의 기준은 3 + 2 × 꺾은 수이고 도편수는 거기에 2를 더한다
    expect(level).toBe(5 + 2 * index)
    const rattle = FOREMAN_RATTLES[boss] as RattleId
    expect(of(events, 'rattleGained').map(({ id }) => id)).toEqual([rattle])
    expect(of(events, 'wedgeTaken')).toMatchObject([{ boss }])
    expect(it.run).toMatchObject({ wedge: 'held', wedgeFrom: boss, wedgesDriven: index })
    expect(it.run.done).toContain(yard)
    expect(it.sim.view.world.sootStage).toBe(rung)
    // 나갈 수 있게 꺾은 이의 터는 열려 있고, 박기 전이라 출구는 닫혀 있다
    expect(it.gates()).toMatchObject({ [mouth.id]: true, [exit.id]: false })

    // 쓰러져도, 저장을 이어도 누구의 쐐기인지까지 그대로다
    it.die()
    expect(it.run).toMatchObject({ wedge: 'held', wedgeFrom: boss })
    it = enter(reload(it.sim.exportSave()))
    expect(it.run).toMatchObject({ wedge: 'held', wedgeFrom: boss, wedgesDriven: index })
    expect(it.gates()).toMatchObject({ [mouth.id]: true, [exit.id]: false })

    expect(of(it.seat(), 'wedgeSeated')).toMatchObject([{ index }])
    // 끼우고 박지 않은 쐐기는 이어 하면 다시 손에 있다
    it = enter(reload(it.sim.exportSave()))
    expect(it.run).toMatchObject({ wedge: 'held', wedgeFrom: boss })
    it.seat()
    const driven = it.drive()
    expect(of(driven, 'wedgeDriven')).toMatchObject([{ index, sootStage: rung - 1 }])
    expect(of(driven, 'regionFinished')).toMatchObject([{ boss, index }])
    expect(of(driven, 'forestFinished')).toHaveLength(stage === WOOD ? 1 : 0)
    expect(of(driven, 'allWedgesDriven')).toHaveLength(index === 2 ? 1 : 0)
    expect(it.run).toMatchObject({ wedge: 'none', wedgeFrom: null, wedgesDriven: index + 1 })
    expect(it.sim.view.world.sootStage).toBe(rung - 1)
    expect(it.gates()).toMatchObject({ [mouth.id]: true, [exit.id]: true })
    expect(it.problems).toEqual([])

    // 깬 저장을 이어도 끝을 다시 알리지 않고, 출구가 열려 있고, 보스가 다시 서지 않는다
    save = reload(it.sim.exportSave())
    const again = enter(save)
    expect(again.gates()).toMatchObject({ [exit.id]: true })
    const later = again.fight().map(({ type }) => type)
    for (const type of ['wedgeDriven', 'allWedgesDriven', 'stageCleared', 'bossFightStarted']) {
      expect(later).not.toContain(type)
    }
    expect(again.sim.view.boss).toBeNull()
  })

  // 대주조당에서는 쐐기문과 안뜰의 둑이 이미 열려 있고, 걸어 들어가면 안뜰의 첫 무리가 깨어난다
  const last = enter(saveAt(save, FOUNDRY))
  expect(last.run.rings.every((each) => each !== null)).toBe(true)
  expect(last.sim.view.world.sootStage).toBe(0)
  expect(last.gates()['gate.wedge']).toBe(true)
  expect(last.sim.view.world.banks['bank.courtyard']).toBe(true)
  last.step(debug({ op: 'teleport', x: 512, z: 616 }))
  last.wait(120, { type: 'move', dir: 8 })
  expect(last.player.z).toBeLessThan(607)
  expect(last.sim.view.enemies.filter(({ alive }) => alive)).not.toEqual([])
  expect(last.problems).toEqual([])
})

/** 스테이지가 생기기 전에 찌끼벌부터 끝낸 저장. 숯막 숲과 식은 능선이 함께 열려 있다 */
const slagFirst = (now: StageId): SaveData => {
  const save = read(POND_SAVE_V1)
  const { yard, boss } = endOf(SLAG)
  save.foremen = { beaten: [boss], wedgesDriven: 1 }
  save.world.found = [...save.world.found, yard].sort()
  save.world.done = [...save.world.done, yard].sort()
  save.stage = { now, cleared: ['stage.pond', SLAG], away: {} }
  return reload(save)
}
/** 그 저장에서 숯어미를 꺾고 쐐기를 든 채 다른 땅으로 건너간다 */
const holding = (now: StageId): SaveData => {
  const it = enter(slagFirst(WOOD))
  it.slay()
  it.go(it.player)
  it.wait(400)
  expect(of(it.step({ type: 'goStage', to: now }), 'stageLeft')).toHaveLength(1)
  const save = reload(it.sim.exportSave())
  expect(save).toMatchObject({ stage: { now }, wedgeFrom: endOf(WOOD).boss })
  return save
}

describe('쐐기를 들고 다른 땅에 가면', () => {
  test('그 땅의 받침에는 끼울 수 없고, 제 땅으로 돌아와야 박는다', () => {
    const away = enter(holding(SLAG))
    expect(of(away.seat(), 'wedgeSeated')).toEqual([])
    expect(away.run).toMatchObject({ wedge: 'held', wedgeFrom: endOf(WOOD).boss, wedgesDriven: 1 })
    expect(of(away.step({ type: 'goStage', to: WOOD }), 'stageLeft')).toHaveLength(1)
    const back = enter(reload(away.sim.exportSave()))
    expect(of(back.seat(), 'wedgeSeated')).toHaveLength(1)
    expect(of(back.drive(), 'stageCleared')).toMatchObject([{ stage: WOOD }])
    expect([...away.problems, ...back.problems]).toEqual([])
  })

  test('꺾지 않은 도편수의 터가 닫혀 몸이 막힌다. 도편수는 문 밖에서 그대로 보인다', () => {
    const it = enter(holding(RIDGE))
    const { mouth, boss } = endOf(RIDGE)
    expect(it.gates()[mouth.id]).toBe(false)
    const { at, facing } = mouth
    const from = outside(mouth, 3)
    it.go(from)
    const away = () =>
      (it.player.x - at.x) * Math.cos(facing) + (it.player.z - at.z) * Math.sin(facing)
    for (let dir = 1; dir <= 8; dir++) {
      it.wait(60, { type: 'move', dir } as Command)
      expect(away()).toBeGreaterThan(0)
      it.wait(1, { type: 'move', dir: 0 })
      it.step(debug({ op: 'teleport', ...from }))
    }
    expect(it.run.wedge).toBe('held')
    it.wait(3, debug({ op: 'teleport', ...outside(mouth, 6) }))
    expect(it.sim.view.enemies.some(({ alive, id }) => alive && id === boss)).toBe(true)
    expect(it.sim.view.boss).toBeNull()
  })

  test('문을 지나도 도편수가 서지 않아 쐐기 둘을 들 수 없다', () => {
    const it = enter(holding(RIDGE))
    const { at } = endOf(RIDGE)
    const events = it.wait(120, debug({ op: 'teleport', x: at.x - 6, z: at.z + 10 }))
    expect(of(events, 'bossFightStarted')).toEqual([])
    expect(it.sim.view.boss).toBeNull()
    expect(it.sim.view.enemies.some(({ alive, id }) => alive && id.startsWith('boss.'))).toBe(false)
    it.step(debug({ op: 'kill' }))
    it.wait(30)
    expect(it.run).toMatchObject({ wedge: 'held', wedgeFrom: endOf(WOOD).boss, wedgesDriven: 1 })
    expect(it.problems).toEqual([])
  })
})

test('쓰러진 횟수는 도편수마다 따로 세고, 땅을 건너도 남는다', () => {
  let it = enter(slagFirst(WOOD))
  const open = () => {
    it.fight()
    const health = Math.round((it.sim.view.boss?.health01 ?? 0) * 100)
    it.die()
    return health
  }
  const cross = (to: StageId) => {
    it = enter(saveAt(it.sim.exportSave(), to))
  }
  const scarred = Math.round(100 * (1 - FOREMAN.scar.step))
  expect(open()).toBe(100)
  cross(RIDGE)
  expect([open(), open()]).toEqual([100, 100])
  expect(it.sim.exportSave()).toMatchObject({
    yardFalls: 1,
    otherFalls: { 'boss.greatBellows': 2 },
  })
  expect(open()).toBe(scarred)
  cross(WOOD)
  expect([open(), open()]).toEqual([100, scarred])
  // 하나를 꺾어도 다른 이에게 쓰러진 것은 남는다
  it.slay()
  const { yardFalls = 0, otherFalls } = it.sim.exportSave()
  expect({ yardFalls, otherFalls }).toEqual({
    yardFalls: 0,
    otherFalls: { 'boss.greatBellows': 3 },
  })
})

describe('저장', () => {
  /** 숲까지 끝낸 저장. `stage` 칸이 없는 앞 판의 모양이다 */
  const forestDone = (): SaveData => {
    const save = read(POND_SAVE_V1)
    const { boss, yard } = endOf(WOOD)
    save.foremen = { beaten: [boss], wedgesDriven: 1 }
    save.world.found = [...save.world.found, yard].sort()
    save.world.done = [...save.world.done, yard].sort()
    return reload(save)
  }

  test('숲만 끝낸 앞 판의 저장을 이으면 찌끼벌에 서고, 식은 능선은 아직 닫혀 있다', () => {
    const save = forestDone()
    expect(save).not.toHaveProperty('stage')
    const sim = createSim({ runSeed: 1, world: worldOf(SLAG), save })
    expect(sim.view.run?.stage).toMatchObject({
      ...{ now: SLAG, cleared: ['stage.pond', WOOD] },
      open: ['stage.pond', WOOD, SLAG],
    })
    const it = enter(reload(sim.exportSave()))
    expect(it.sim.exportSave()).not.toHaveProperty('wedgeFrom')
    expect(it.sim.exportSave()).not.toHaveProperty('otherFalls')
    // 둘째 쐐기는 숲의 끝을 다시 알리지 않는다
    it.slay()
    it.seat()
    const events = it.drive()
    expect(of(events, 'regionFinished')).toMatchObject([{ boss: endOf(SLAG).boss, index: 1 }])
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
  const world = worldOf(SLAG)
  const ctx = createContext(createState(1, world), world, () => {})
  const { id } = endOf(SLAG).mouth
  const isOpen = ctx.state.land?.gates[id] ?? false
  ctx.flow.stale = false
  setGate(ctx, id, isOpen)
  expect(ctx.flow.stale).toBe(false)
  setGate(ctx, id, !isOpen)
  expect(ctx.flow.stale).toBe(true)
  expect(setGate(ctx, 'gate.none', true)).toBe(false)
})
