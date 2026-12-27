import { expect, test } from 'vitest'
import { DELVE_HARD_IDS, DELVE_HELP_IDS, FIELD_EVENT_IDS } from '../../shared/delve.ts'
import type { SimEvent } from '../../shared/types.ts'
import type { DelveView, SimView } from '../../sim/view.ts'
import { say, sayIfAny } from '../pondStrings.ko.ts'
import { clock, delveNow, delveSpot, endName, straightWay, taskOf } from './delveNow.ts'
import { eventNow, eventOver, eventSpot } from './fieldHud.tsx'

const at = (x: number, z = 0) => ({ x, z })
const delve = (over: Partial<DelveView> = {}) =>
  ({
    ...{ level: 12, depth: 0, room: 0, left: 0, ticks: 3_650, parTicks: 16_200, won: false },
    ...{ pick: { hard: 'hard.bigPacks', help: 'help.lightFoes', bonus: 'bonus.gear' } },
    ...{ end: 'elites', rooms: ['open', 'shut', 'shut'], chests: [], exits: [at(0)] },
    map: { rooms: [at(10), at(50), at(90)], doors: [at(30), at(70)] },
    ...over,
  }) as unknown as DelveView

test('치운 방에 따라 다음에 갈 자리를 가리키고, 싸우는 동안에는 가리키지 않는다', () => {
  const spot = (over: Partial<DelveView>) => {
    const now = delve(over)
    return [taskOf(now), delveSpot(now, at(100))?.x ?? null]
  }
  expect(spot({})).toEqual(['toRoom', 10])
  expect(spot({ rooms: ['fight', 'shut', 'shut'] })).toEqual(['fight', null])
  expect(spot({ rooms: ['done', 'open', 'shut'] })).toEqual(['toDoor', 30])
  expect(spot({ rooms: ['done', 'done', 'open'] })).toEqual(['toLast', 70])
  const chests = [
    { ...at(92), open: true, extra: false },
    { ...at(88), open: false, extra: true },
  ]
  const rooms = ['done', 'done', 'done'] as const
  const exits = [at(0), at(95)]
  expect(spot({ rooms, won: true, chests, exits })).toEqual(['toChest', 88])
  expect(spot({ rooms, won: true, chests: chests.slice(0, 1), exits })).toEqual(['toExit', 95])
})

test('계기의 시간은 초로 바뀌고 가까운 자리에는 화살표가 없다', () => {
  expect(delveNow(delve())).toMatchObject({ seconds: 60, par: 270, task: 'toRoom' })
  expect([clock(65), clock(600)]).toEqual(['1:05', '10:00'])
  expect(straightWay(at(3), at(0))).toBe('')
  expect(straightWay(at(20, 20), at(0))).toBe('0:30')
  expect(straightWay(null, at(0))).toBe('')
})

test('조건과 사건마다 이름과 설명이 있다', () => {
  for (const id of [...DELVE_HARD_IDS, ...DELVE_HELP_IDS]) {
    expect(sayIfAny(id), id).toBeTruthy()
    expect(sayIfAny(`${id}.effect`), id).toBeTruthy()
  }
  for (const id of FIELD_EVENT_IDS) {
    for (const tail of ['', '.do', '.won', '.lost'])
      expect(sayIfAny(`${id}${tail}`), id).toBeTruthy()
  }
  expect(say(endName('elites'))).toBe('되울려진 정예 떼')
  expect(say(endName('boss.anvilBack'))).toBe('모루등')
})

const event = (over: object) =>
  ({
    ...{ player: at(0), enemies: [{ alive: true, ...at(40) }] },
    run: {
      fieldEvent: {
        ...{ id: 'event.thief', stage: 'run', ...at(10), left: 601, total: 1_500, kills: 0 },
        ...{ marks: [], health01: 1, wave: 0, waves: 0, thief: { index: 0, gen: 1 }, ...over },
      },
    },
  }) as unknown as SimView

test('도둑이 살아 있으면 도둑을, 아니면 사건의 자리를 가리킨다', () => {
  expect(eventSpot(event({}))?.x).toBe(40)
  expect(eventSpot(event({ thief: null }))?.x).toBe(10)
  expect(eventSpot(event({ stage: 'done' }))).toBeNull()
  expect(eventNow(event({}))).toMatchObject({ seconds: 11, id: 'event.thief' })
})

test('멀어져 그만둔 사건은 알리지 않는다', () => {
  const ended = (outcome: string) =>
    [
      { type: 'fieldEventEnded', event: 'event.surge', outcome, grade: 2, kills: 70 },
    ] as unknown as SimEvent[]
  expect(eventOver(ended('won'))).toEqual({ id: 'event.surge', won: true, grade: 2, kills: 70 })
  expect(eventOver(ended('left'))).toBeNull()
  expect(eventOver([])).toBeNull()
})
