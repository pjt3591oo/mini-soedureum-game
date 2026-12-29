// 선택 자리의 규칙(02의 8.1~8.3·16.1절): 거푸집 굴 넷, 비문 넷, 고개 제단 둘. 자리를 옮기고 적을 부수는 데만
// 디버그 명령을 쓴다. 닿는지는 `stages.test.ts`가 본다.
import { describe, expect, test } from 'vitest'
import { PACK } from '../../src/data/packs.ts'
import { ALTAR, ALTAR_WAVES } from '../../src/data/waves.ts'
import { PLATES } from '../../src/data/world/outerPlaces.ts'
import { PITS, type PitName } from '../../src/data/world/outerTerrain.ts'
import { findPoi, STAGE_MAPS, stageOfPoi } from '../../src/data/world/stages/index.ts'
import type { PoiId } from '../../src/shared/ids.ts'
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import type { Command, DeepReadonly, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import type { SimState } from '../../src/sim/state.ts'
import { sayIfAny } from '../../src/ui/pondStrings.ko.ts'
import { worldOf } from './stageSaves.ts'

/** 그 자리가 있는 스테이지 */
const stageOf = (poi: PoiId): StageId => {
  const id = stageOfPoi(poi)
  if (!id) throw new Error(poi)
  return id
}

const FOREMEN = ['boss.charMother', 'boss.cauldronKeeper', 'boss.greatBellows'] as const
/** 쇠문을 열고 도편수 셋을 꺾어 쐐기를 모두 박은 저장. 그 자리가 있는 스테이지에 선다 */
function driven(poi: PoiId): SaveData {
  const save = createNewSave(7)
  save.world.coldGateOpen = true
  save.bells = { rung: ['poi.sluiceBell'], lastTouched: 'poi.sluiceBell' }
  save.world.found = ['poi.sluiceBell']
  save.world.done = ['poi.sluiceBell']
  save.foremen = { beaten: [...FOREMEN].sort(), wedgesDriven: 3 }
  save.stage = { now: stageOf(poi), cleared: STAGE_IDS.slice(0, 4), away: {} }
  return save
}

function stage(save: SaveData) {
  const world = worldOf(save.stage?.now ?? 'stage.pond')
  let state: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'test', runSeed: 7, world, save },
    trace: (now) => {
      state = now
    },
  })
  const { sim } = recorded
  const { run, player } = sim.view
  if (!run) throw new Error('회차가 없다')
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
  return {
    ...{ sim, run, player, problems, recorded, step, wait },
    get state() {
      if (!state) throw new Error('첫 틱이 없다')
      return state
    },
    /** 옮겨 서서 깨어난 것을 모두 부수고 안전해질 때까지 기다린다 */
    clear({ x, z }: Vec2): SimEvent[] {
      const all = wait(3, { type: 'debug', op: 'teleport', x, z })
      for (let i = 0; i < 900; i++) {
        all.push(...step({ type: 'debug', op: 'kill' }))
        if (run.safe && i > 5) break
      }
      expect(run.safe).toBe(true)
      return all
    },
    menu(command: Parameters<typeof sim.applyPaused>[0][number]): SimEvent[] {
      sim.applyPaused([command])
      return [...sim.drainEvents()]
    },
  }
}
const typesOf = (events: readonly SimEvent[]) => events.map(({ type }) => type)
const usable = (poi: PoiId, kind: string): Vec2 => {
  const { usables } = STAGE_MAPS[stageOf(poi)].layout
  const found = usables?.find((each) => each.poi === poi && each.kind === kind)
  if (!found) throw new Error(`${poi}에 ${kind}이 없다`)
  return found
}

describe.each(Object.keys(PITS) as PitName[])('%s', (name) => {
  const poi = `poi.${name}` as PoiId
  const world = worldOf(stageOf(poi))
  const packs = () => world.spawns.filter(({ place }) => place === poi)

  test('칸을 모두 치워야 시렁이 열리고, 고르면 끝나며, 다시 와도 나오지 않는다', () => {
    const it = stage(driven(poi))
    const rack = usable(poi, 'rack')
    const rooms = PITS[name].rooms
    // 적이 남아 있으면 시렁이 열리지 않는다. 문 앞의 첫 칸만 치우고 시렁으로 간다
    it.wait(5, { type: 'debug', op: 'teleport', x: rack.x - 0.6, z: rack.z + 1.6 })
    expect(it.run.use?.kind === 'rack' && it.run.use.locked === null).toBe(false)
    const events = rooms.flatMap((room) => it.clear(room))
    const count = packs().reduce((sum, { members }) => sum + members.length, 0)
    const { spentSpawns } = it.sim.exportSave().world
    expect(spentSpawns.filter((each) => each.startsWith(`wave.${name}:`))).toHaveLength(count)
    expect(typesOf(events)).toContain('enemyDied')
    // 마지막 적이 쓰러진 때 한 번만 알린다
    const told = typesOf(events).filter((type) => type === 'pitCleared' || type === 'enemyDied')
    expect(told.filter((type) => type === 'pitCleared')).toHaveLength(1)
    expect(told.at(-1)).toBe('pitCleared')

    it.wait(5, { type: 'debug', op: 'teleport', x: rack.x - 0.6, z: rack.z + 1.6 })
    expect(it.run.use).toMatchObject({ kind: 'rack', poi, locked: null })
    expect(it.sim.view.world.facilities?.rattlesLeft[poi]).toBe(3)
    const opened = it.step({ type: 'use' })
    expect(opened).toContainEqual(expect.objectContaining({ type: 'rackOpened', rack: poi }))
    expect(it.run.rackOffer).toHaveLength(3)
    const rattle = it.run.rackOffer[0]
    const taken = it.menu({ type: 'takeRattle', rack: poi, rattle })
    expect(typesOf(taken)).toEqual(expect.arrayContaining(['rattleGained', 'saveRequested']))
    expect(it.run.done).toContain(poi)
    expect(it.run.rattles).toContain(rattle)
    expect(it.menu({ type: 'takeRattle', rack: poi, rattle })).toMatchObject([
      { reason: 'unavailable' },
    ])

    const chest = usable(poi, 'chest')
    it.wait(5, { type: 'debug', op: 'teleport', x: chest.x - 1.4, z: chest.z + 0.6 })
    expect(it.run.use).toMatchObject({ kind: 'chest', poi })
    expect(typesOf(it.step({ type: 'use' }))).toContain('chestOpened')
    expect(it.sim.view.world.facilities?.rattlesLeft[poi]).toBe(0)

    // 저장했다 불러와도, 되살아날 시간이 지나도 비어 있다
    const read = decodeSave(encodeSave(it.sim.exportSave()).text)
    if (read.status !== 'ok') throw new Error('저장을 읽지 못했다')
    const again = stage(read.save)
    for (const room of rooms) {
      again.wait(3, { type: 'debug', op: 'teleport', ...room })
      expect(again.sim.view.enemies.filter(({ alive }) => alive)).toHaveLength(0)
    }
    expect(again.problems).toEqual([])
    expect(it.problems).toEqual([])
    const replay = JSON.parse(JSON.stringify(it.recorded.exportReplay()))
    expect(playReplay(replay, world).finalHash).toBe(it.sim.hash())
  })
})

test('굴의 일부만 치우고 저장하면 치운 만큼만 비어 있다', () => {
  const world = worldOf(stageOf('poi.nearPit'))
  const it = stage(driven('poi.nearPit'))
  it.clear(PITS.nearPit.rooms[0])
  const save = it.sim.exportSave()
  const gone = save.world.spentSpawns.filter((each) => each.startsWith('wave.nearPit:'))
  expect(gone.length).toBeGreaterThan(0)
  const again = stage(save)
  again.wait(1)
  const dead = world.spawns.map(({ place }, pack) =>
    place === 'poi.nearPit' ? (again.state.land?.packs[pack].dead ?? 0) : 0,
  )
  const bits = dead.reduce((sum, each) => sum + each.toString(2).replaceAll('0', '').length, 0)
  expect(bits).toBe(gone.length)
  expect(PACK.respawnTicks).toBeGreaterThan(0)
})

describe.each(Object.entries(PLATES))('%s', (id, at) => {
  test('읽을 때마다 글이 뜨고 경험치는 처음 한 번이다', () => {
    const poi = id as PoiId
    const it = stage(driven(poi))
    it.clear({ x: at.x - 0.9, z: at.z + 0.9 })
    expect(it.run.use).toMatchObject({ kind: 'plate', poi, locked: null })
    const total = () => it.run.level * 100_000 + it.run.xp
    const before = total()
    const first = it.step({ type: 'use' })
    expect(typesOf(first)).toEqual(expect.arrayContaining(['plateRead', 'saveRequested']))
    expect(it.run.done).toContain(poi)
    const after = total()
    expect(after).toBeGreaterThan(before)
    it.wait(60)
    expect(typesOf(it.step({ type: 'use' }))).toContain('plateRead')
    expect(total()).toBe(after)
    expect(it.problems).toEqual([])
    for (const line of ['kind', '1', '2', '3']) {
      expect(sayIfAny(`${id.replace('poi.', 'plate.')}.${line}`), line).toBeTruthy()
    }
  })
})

describe.each([
  ['poi.westPassAltar', 'wave.westPassAltar', [4, 4, 8]],
  ['poi.eastPassAltar', 'wave.eastPassAltar', [4, 4, 9]],
] as const)('%s', (poi, wave, counts) => {
  test('파도 셋을 버티면 스킬을 주고 끝난다', () => {
    const { stages } = ALTAR_WAVES[wave]
    expect(stages.map(({ length }) => length)).toEqual(counts)
    const { x, z } = usable(poi, 'altar')
    const it = stage(driven(poi))
    it.clear({ x: x - 1.2, z: z + 1.2 })
    expect(typesOf(it.step({ type: 'use' }))).toContain('altarStarted')
    const all: SimEvent[] = []
    for (const count of counts) {
      for (let i = 0; i < ALTAR.restTicks + 5 && it.run.altar?.phase !== 'fight'; i++) {
        all.push(...it.step())
      }
      expect(it.run.altar?.left).toBe(count)
      all.push(...it.step({ type: 'debug', op: 'kill' }), ...it.step())
    }
    expect(typesOf(all)).toEqual(expect.arrayContaining(['altarCleared', 'skillGained']))
    expect(it.run.done).toContain(poi)
    const gives = findPoi(poi)?.poi.gives
    expect(it.run.skills).toContain(gives)

    // 앞의 세 칸이 찼고 넷째가 비었으면 거기에 든다. 저장에도 남는다
    const loaded = driven(poi)
    const worn = ['skill.ringIron', 'skill.bellowsBreath', 'skill.sparkCast'] as const
    loaded.skills = { owned: [...worn].sort(), slots: [...worn] }
    const full = stage(loaded)
    full.clear({ x: x - 1.2, z: z + 1.2 })
    full.step({ type: 'use' })
    for (let i = 0; i < 3 * (ALTAR.restTicks + 5) && !full.run.done.includes(poi); i++) {
      full.step({ type: 'debug', op: 'kill' })
    }
    expect(full.run.skills).toContain(gives)
    expect(full.sim.view.player.skills[3].id).toBe(gives)
    expect(full.sim.exportSave().growth?.slot3).toBe(gives)
    expect(it.problems).toEqual([])
  })
})
