import { expect, test } from 'vitest'
import { JOURNEY, WEDGE_SOCKETS } from '../data/journey.ts'
import { VALLEY_LAYOUT } from '../data/world/valleyLayout.ts'
import type { ForemanId, PoiId } from '../shared/ids.ts'
import type { SimView } from '../sim/view.ts'
import { aimOf, goalOfStep, goalWay, type PondProgress } from './goals.ts'
import { sayIfAny } from './pondStrings.ko.ts'

const START: PondProgress = {
  ...{ coldGateOpen: false, bells: [], chests: [], done: [], rackTaken: false },
  ...{ wedge: 'none', wedgesDriven: 0, wedgeFrom: null },
}
const pois = (...names: string[]) => names.map((name): PoiId => `poi.${name}`)
const GATE = { x: 530, z: 627.6 }
const goalOf = (now: PondProgress) => aimOf(now, GATE).goal
const OUT: PondProgress = {
  ...START,
  coldGateOpen: true,
  bells: pois('sluiceBell', 'gateBell'),
  done: pois('oilVat', 'pondAltar'),
  rackTaken: true,
}
/** 그 도편수들을 식힌 회차 */
const beaten = (now: PondProgress, ...bosses: ForemanId[]): PondProgress => ({
  ...now,
  done: [
    ...now.done,
    ...JOURNEY.flatMap(({ boss, steps }) => (bosses.includes(boss) ? [steps[6].poi] : [])),
  ],
})

test('못골의 할 일은 한 줄로 이어진다', () => {
  const steps: Partial<PondProgress>[] = [
    {},
    { coldGateOpen: true },
    { bells: pois('sluiceBell') },
    { done: pois('oilVat') },
    { chests: pois('millCamp') },
    { done: pois('pondAltar') },
    { rackTaken: true },
  ]
  let now = START
  const goals = steps.map((step) => {
    now = { ...now, ...step }
    return goalOf(now)
  })
  expect(goals).toEqual([
    ...['coldGate', 'sluiceBell', 'oilVat', 'millCamp', 'pondAltar', 'rack', 'gateBell'],
  ])
  expect(aimOf(START, GATE).regions).toEqual([])
})

test('담금통이나 야영지를 지나쳤으면 되돌리지 않고, 샛길의 종은 세지 않는다', () => {
  const open = { ...START, coldGateOpen: true }
  expect(goalOf({ ...open, done: pois('pondAltar') })).toBe('rack')
  expect(goalOf({ ...open, chests: pois('millCamp') })).toBe('pondAltar')
  expect(goalOf({ ...open, bells: pois('jettyBell') })).toBe('sluiceBell')
})

test('못골 뒤에는 권하는 곳을 겨누고, 고른 곳이 있으면 그곳을 겨눈다', () => {
  const free = aimOf(OUT, GATE)
  expect(free.regions.map(({ state }) => state)).toEqual(['open', 'open', 'open'])
  expect(free.region).toBe(free.suggested)
  for (const { region, steps } of JOURNEY) {
    expect(aimOf(OUT, GATE, region)).toMatchObject({ region, goal: goalOfStep(steps[0]) })
  }
})

test('쐐기를 들면 그 차례의 받침이 먼저고, 끝낸 지역을 골라 두었어도 남은 곳으로 넘어간다', () => {
  const held = { ...beaten(OUT, 'boss.greatBellows'), wedge: 'held' } as const
  const now = { ...held, wedgeFrom: 'boss.greatBellows' } as const
  expect(aimOf(now, GATE, 'region.charWood').goal).toBe('seatWedge')
  expect(aimOf({ ...now, wedge: 'seated' }, GATE).goal).toBe('driveWedge')
  const after = { ...beaten(OUT, 'boss.greatBellows'), wedgesDriven: 1 }
  const aim = aimOf(after, GATE, 'region.coldRidge')
  expect(aim.region).not.toBe('region.coldRidge')
  expect(aim.regions.find(({ region }) => region === 'region.coldRidge')?.state).toBe('done')
  const all = beaten(OUT, 'boss.greatBellows', 'boss.charMother', 'boss.cauldronKeeper')
  // 셋을 다 박으면 안뜰로 이어진다. 상자를 지나쳤으면 되돌리지 않는다
  const yard = { ...all, wedgesDriven: 3 }
  expect(goalOf(yard)).toBe('frameCamp')
  expect(goalOf({ ...yard, chests: pois('frameCamp') })).toBe('bellVat')
  expect(goalOf({ ...yard, done: [...yard.done, 'poi.bellVat'] })).toBe('greatBell')
})

test('쐐기문 종을 지나친 채 쐐기를 박으면 그 종을 가리키고, 울리면 남은 지역으로 이어진다', () => {
  const skipped = { ...OUT, bells: pois('sluiceBell') }
  const bosses = JOURNEY.map(({ boss }) => boss)
  for (const count of [1, 2]) {
    const now = { ...beaten(skipped, ...bosses.slice(0, count)), wedgesDriven: count }
    expect(goalOf(now)).toBe('gateBell')
    const view = { player: { x: 490, z: 615 }, run: now } as unknown as SimView
    expect(goalWay('gateBell', view)).not.toBe('')
    const rung = aimOf({ ...now, bells: OUT.bells }, GATE)
    expect(rung.goal).not.toBe('gateBell')
    expect(rung.region).toBe(rung.suggested)
  }
  const all = { ...beaten(skipped, ...bosses), wedgesDriven: 3 }
  expect(goalOf(all)).toBe('frameCamp')
})

test('모든 할 일에 글과 이름이 있다', () => {
  const keys = JOURNEY.flatMap(({ region, boss, steps }) => [
    ...[region, boss],
    ...steps.map((each) => `goal.${goalOfStep(each)}`),
    ...steps.flatMap(({ poi, use }) => (use === 'bell' ? [poi] : [])),
  ])
  expect(keys.filter((key) => sayIfAny(key) === null)).toEqual([])
})

test('할 일로 걷는 쪽을 화면의 각도로 가리키고, 가까우면 거둔다', () => {
  const bell = VALLEY_LAYOUT.usables?.find(
    ({ poi, kind }) => poi === 'poi.gateBell' && kind === 'bell',
  ) ?? { x: 0, z: 0 }
  const at = (x: number, z: number, wedgesDriven = 0) =>
    ({ player: { x, z }, run: { wedgesDriven } }) as unknown as SimView
  // 화면의 오른쪽은 (+x, +z), 위는 (+x, -z)다. 북쪽으로 난 길은 왼쪽 위로 보인다
  expect(goalWay('gateBell', at(512, 700))).toBe('-135:90')
  expect(goalWay('gateBell', at(bell.x + 4, bell.z + 4))).toBe('')
  expect(goalWay(null, at(0, 0))).toBe('')
  const rack = VALLEY_LAYOUT.usables?.find(({ kind }) => kind === 'rack') ?? { x: 0, z: 0 }
  expect(goalWay('rack', at(rack.x, rack.z))).toBe('')
  const [first, second] = WEDGE_SOCKETS
  expect(goalWay('seatWedge', at(first.x, first.z))).toBe('')
  expect(goalWay('seatWedge', at(first.x, first.z, 1))).not.toBe('')
  expect(goalWay('seatWedge', at(second.x, second.z, 1))).toBe('')
})
