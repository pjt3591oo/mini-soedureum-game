// 못골에서 대주조당까지 여섯 스테이지를 차례로 깨고 건너간다(01의 14절). 자리를 옮기고 보스를 쓰러뜨리는 데만 디버그
// 명령을 쓴다. 떠날 때마다 저장을 글로 옮겼다가 다음 땅에서 다시 읽는다. app이 다시 여는 것과 같다.
import { expect, test } from 'vitest'
import { journeyOf, taskOf } from '../../src/data/journey.ts'
import { nextStage, STAGES } from '../../src/data/stages.ts'
import { enterStage, STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { STREET_LAYOUT } from '../../src/data/world/streetLayout.ts'
import { AIM_STEPS_PER_METER } from '../../src/shared/constants.ts'
import type { PoiId } from '../../src/shared/ids.ts'
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import type { Command, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { createStageWorld } from './stageWorld.ts'

const debug = (command: object) => ({ type: 'debug', ...command }) as Command
const worlds = new Map<StageId, GeneratedWorld>()
const worldOf = (id: StageId) => {
  const world = worlds.get(id) ?? createStageWorld(id)
  worlds.set(id, world)
  return world
}
const reload = (save: SaveData): SaveData => {
  const { text, repairs } = encodeSave(save)
  expect(repairs).toEqual([])
  const found = decodeSave(text)
  if (found.status !== 'ok') throw new Error(found.status)
  expect(found.repairs).toEqual([])
  return found.save
}

function enter(save: SaveData) {
  const now = save.stage?.now ?? 'stage.pond'
  enterStage(now)
  const world = worldOf(now)
  const invariants = createInvariants(world)
  const problems: string[] = []
  let state: Parameters<typeof invariants>[0] | null = null
  const sim = createSim({
    ...{ runSeed: 1, world, save },
    trace: (next) => {
      state = next
    },
  })
  const { run, player } = sim.view
  if (!run) throw new Error('회차가 없다')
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
  /** 보스가 설 때까지 기다렸다가 쓰러뜨린다 */
  const slay = ({ x, z }: Readonly<Vec2>) => {
    wait(4, debug({ op: 'teleport', x: x - 6, z: z + 10 }))
    const all: SimEvent[] = []
    for (let i = 0; i < 400 && !all.some(({ type }) => type === 'bossSlain'); i++) {
      all.push(...step(...(sim.view.boss ? [debug({ op: 'kill' })] : [])))
    }
    all.push(...wait(400))
    return all
  }
  const drive = ({ x, z }: Readonly<Vec2>) => {
    go({ x, z: z + 1.3 })
    const all = step({ type: 'use' })
    all.push(
      ...step(
        {
          ...{ type: 'aim', x: Math.round(x * AIM_STEPS_PER_METER) },
          z: Math.round(z * AIM_STEPS_PER_METER),
        },
        { type: 'heavy', phase: 'press' },
      ),
    )
    for (let i = 0; i < 90 && player.charge01 < 1; i++) all.push(...step())
    all.push(...step(debug({ op: 'heat', value: 850 })))
    all.push(...step({ type: 'heavy', phase: 'release' }), ...wait(40))
    return all
  }
  return { sim, run, player, problems, step, wait, go, slay, drive }
}
const typed = (events: readonly SimEvent[], type: SimEvent['type']) =>
  events.filter((each) => each.type === type)

const clearAll = (save: SaveData, upTo: StageId) => {
  let now = save
  for (const id of STAGE_IDS) {
    if (id === upTo) break
    now = clearOne(id, now)
  }
  return now
}

/** 스테이지 하나를 깨고 다음 땅에 선 저장을 돌려준다 */
function clearOne(id: StageId, save: SaveData): SaveData {
  const it = enter(save)
  const map = STAGE_MAPS[id]
  const { yard, village } = STAGES[id]
  const next = nextStage(id)
  const journey = journeyOf(map)
  expect(it.run.stage).toMatchObject({ now: id, lock: null })
  expect(it.run.stage?.open).not.toContain(next)

  // 처음 들어선 땅은 어귀에서 시작한다
  expect(
    Math.hypot(it.player.x - map.layout.start.x, it.player.z - map.layout.start.z),
  ).toBeLessThan(2)
  if (id === 'stage.pond') it.step(debug({ op: 'gate', id: 'gate.cold', open: true }))
  it.step(debug({ op: 'ring', bell: village }))
  // 깨기 전에는 다음 땅으로 가지 못한다
  if (next) {
    const tried = it.step({ type: 'goStage', to: next })
    expect(typed(tried, 'commandRejected')).toMatchObject([{ reason: 'unavailable' }])
  }
  const events: SimEvent[] = []
  const { pois } = id === 'stage.sunkenStreet' ? STREET_LAYOUT : map.layout
  const at = pois.find((poi) => poi.id === yard)?.at
  if (!at) throw new Error(yard)
  if (id === 'stage.sunkenStreet') {
    it.wait(4, debug({ op: 'street' }))
    events.push(...it.slay(at))
    it.wait(60, { type: 'leaveStreet' } as Command)
  } else events.push(...it.slay(at))
  if (journey.socket) {
    expect(typed(events, 'stageCleared')).toEqual([])
    expect(taskOf(journey, it.run)?.goal).toBe('seatWedge')
    events.push(...it.drive(journey.socket))
  }
  expect(typed(events, 'stageCleared')).toMatchObject([{ stage: id, next }])
  expect(it.run.stage?.cleared).toEqual(STAGE_IDS.slice(0, STAGE_IDS.indexOf(id) + 1))
  // 거리의 보스 터는 계단 아래에 있어 `ringerDown`으로만 남는다
  if (id !== 'stage.sunkenStreet') expect(it.run.done).toContain(yard)
  expect(taskOf(journey, it.run)?.goal).toBe('stageExit')
  if (!map.exit || !next) throw new Error(id)

  it.go(map.exit)
  it.wait(30)
  const left = it.step({ type: 'use' })
  expect(typed(left, 'stageLeft')).toMatchObject([{ from: id, to: next }])
  expect(it.problems).toEqual([])
  return reload(it.sim.exportSave())
}

test('여섯 땅을 차례로 깨고 건너간다', { timeout: 120_000 }, () => {
  const last = clearAll(createNewSave(7), 'stage.greatFoundry')
  expect(last.stage?.now).toBe('stage.greatFoundry')
  expect(last.foremen.wedgesDriven).toBe(3)
  const it = enter(last)
  it.step(debug({ op: 'ring', bell: STAGES['stage.greatFoundry'].village }))
  const { at } = STAGE_MAPS['stage.greatFoundry'].layout.pois.find(
    ({ id }) => id === 'poi.greatBell',
  ) as { at: Vec2 }
  it.wait(4, debug({ op: 'teleport', x: at.x - 6, z: at.z + 20 }))
  it.wait(60, debug({ op: 'teleport', x: at.x - 6, z: at.z + 14 }))
  expect(it.sim.view.boss?.id).toBe('boss.bellTongue')
  expect(it.problems).toEqual([])
})

test('깬 땅으로 되돌아가면 울린 종 앞에 서고, 떠난 땅의 자취가 남는다', { timeout: 60_000 }, () => {
  const second = enter(clearAll(createNewSave(7), 'stage.charWood'))
  const bell: PoiId = STAGES['stage.pond'].village
  second.go(second.player)
  const left = second.step({ type: 'travel', bell })
  expect(typed(left, 'stageLeft')).toMatchObject([{ from: 'stage.charWood', to: 'stage.pond' }])
  const save = reload(second.sim.exportSave())
  expect(save.stage).toMatchObject({ now: 'stage.pond', cleared: ['stage.pond'] })
  expect(Object.keys(save.stage?.away ?? {})).toEqual(['stage.charWood'])
  expect(save.bells.lastTouched).toBe(bell)
  const back = enter(save)
  const at = STAGE_MAPS['stage.pond'].layout.pois.find(({ id }) => id === bell)?.at as Vec2
  expect(Math.hypot(back.player.x - at.x, back.player.z - at.z)).toBeLessThan(8)
  // 깬 땅의 출구는 열려 있고 끝 보스는 다시 서지 않는다
  expect(back.run.stage?.open).toEqual(['stage.pond', 'stage.charWood'])
  for (const { id, opens } of STAGE_MAPS['stage.pond'].layout.gates) {
    if (opens.need === 'cleared') expect(back.sim.view.world.gates[id]).toBe(true)
  }
})
