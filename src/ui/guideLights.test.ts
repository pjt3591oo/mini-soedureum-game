import { expect, test } from 'vitest'
import { journeyOf } from '../data/journey.ts'
import { enterStage, findPoi, stageHere } from '../data/world/stages/index.ts'
import type { PoiId } from '../shared/ids.ts'
import type { SimView } from '../sim/view.ts'
import { guideMarks } from './guideLights.tsx'

const ASPECT = 16 / 9
/** 그 지점이 있는 스테이지에 들어선다 */
const poi = (id: PoiId) => {
  const found = findPoi(id)
  if (!found) throw new Error(id)
  enterStage(found.stage)
  return found.poi
}
/** `at`에서 40 m 남쪽에 선다 */
function viewNear(id: PoiId, { run = {}, world = {}, ...more }: Record<string, object> = {}) {
  const { at } = poi(id)
  const banks = Object.fromEntries(stageHere().layout.banks.map((each) => [each.id, false]))
  const gates = Object.fromEntries(stageHere().layout.gates.map((each) => [each.id, true]))
  return {
    player: { x: at.x, z: at.z + 40 },
    boss: null,
    drops: [],
    run: { bells: ['poi.gateBell'], done: [], wedge: 'none', wedgesDriven: 0, altar: null, ...run },
    world: { banks, gates, ...world },
    ...more,
  } as unknown as SimView
}
const shapes = (view: SimView) => guideMarks(view, ASPECT).map(({ shape }) => shape)

test('곁종, 주 진행, 선택의 모양이 다르고 끝낸 곳은 사라진다', () => {
  expect(shapes(viewNear('poi.stokeBell'))).toContain('bell')
  expect(shapes(viewNear('poi.keeperYard'))).toContain('main')
  expect(shapes(viewNear('poi.watchPlate'))).toContain('side')
  const far = viewNear('poi.keeperYard', { run: { done: ['poi.keeperYard'] } })
  expect(guideMarks(far, ASPECT)).toEqual([])
})

test('모두 화면의 가장자리에 붙고 북쪽은 왼쪽 위다', () => {
  const marks = guideMarks(viewNear('poi.keeperYard'), ASPECT)
  for (const { x, y } of marks) expect(Math.max(Math.abs(x - 50), Math.abs(y - 50))).toBe(50)
  expect(marks[0].x).toBeLessThan(50)
  expect(marks[0].y).toBeLessThan(50)
})

test('닫힌 터의 문 너머는 알리지 않는다', () => {
  const { id } = poi('poi.keeperYard')
  const { gates, pois } = stageHere().layout
  const done = pois.filter((each) => each.id !== id).map((each) => each.id)
  const shut = Object.fromEntries(gates.map((each) => [each.id, false]))
  expect(shapes(viewNear(id, { run: { done } }))).toEqual(['main'])
  const hasGate = gates.some(({ yard }) => yard === id)
  expect(shapes(viewNear(id, { run: { done }, world: { gates: shut } }))).toEqual(
    hasGate ? [] : ['main'],
  )
})

test('쐐기를 들면 거리와 상관없이 받침 쪽에 큰 쐐기가 뜬다', () => {
  const view = viewNear('poi.keeperYard', { run: { wedge: 'held', done: ['poi.keeperYard'] } })
  expect(journeyOf(stageHere()).socket).not.toBeNull()
  expect(shapes(view)).toContain('wedge')
})

test('첫 종을 울리기 전과 싸우는 동안에는 비운다', () => {
  expect(shapes(viewNear('poi.stokeBell', { run: { bells: [] } }))).toEqual([])
  expect(shapes(viewNear('poi.stokeBell', { boss: {} }))).toEqual([])
  expect(shapes(viewNear('poi.stokeBell', { run: { altar: {} } }))).toEqual([])
})

test('들판의 사건은 종을 울리기 전에도 알리고, 굴 안에서는 바깥의 것을 비추지 않는다', () => {
  const { x, z } = poi('poi.stokeBell').at
  const fieldEvent = { stage: 'run', x, z, thief: null }
  expect(shapes(viewNear('poi.stokeBell', { run: { bells: [], fieldEvent } }))).toEqual(['event'])
  expect(shapes(viewNear('poi.stokeBell', { run: { fieldEvent, delve: {} } }))).toEqual([])
})

test('떨어진 이름쇠와 벌은 싸우는 동안과 굴 안에서도 알리고, 흔한 것과 거른 것은 알리지 않는다', () => {
  const { x, z } = poi('poi.stokeBell').at
  const drop = (tier: string, more = {}, item = {}) => ({
    ...{ alive: true, x: x + 40, z, tier, item: { slot: 'slot.belt', tier, ...item } },
    ...more,
  })
  const steel = 'quenchSteel'
  const drops = [
    drop('brass'),
    drop(steel),
    drop(steel, { hidden: true, z: z + 40 }),
    drop('named', { x: x - 40 }),
    drop(steel, { z: z - 30 }, { set: 'set.longChain' }),
  ]
  expect(shapes(viewNear('poi.stokeBell', { boss: {}, drops })).toSorted()).toEqual([
    'named',
    'set',
  ])
  const near = viewNear('poi.stokeBell', { run: { delve: {} }, drops: [drop('named')] })
  expect(shapes(near)).toEqual(['named'])
})
