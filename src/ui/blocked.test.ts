import { afterEach, expect, test } from 'vitest'
import { enterStage, stageHere } from '../data/world/stages/index.ts'
import { STAGE_IDS } from '../shared/stages.ts'
import type { Vec2 } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { blockOf } from './blocked.ts'

afterEach(() => enterStage('stage.pond'))

const spot = (id: string) =>
  stageHere().layout.gates.find((each) => each.id === id)?.at ?? { x: 0, z: 0 }
const at = (
  { x, z }: Readonly<Vec2>,
  gates: Record<string, boolean>,
  run: { wedge?: string; wedgesDriven?: number; done?: string[]; use?: object } = {},
) =>
  blockOf({
    ...{ player: { x, z: z + 4 }, world: { gates }, boss: null },
    run: { bells: [], chests: [], done: [], wedge: 'none', wedgesDriven: 0, ...run },
  } as unknown as SimView)

test('쐐기를 든 동안 닫힌 터 앞에서만 까닭을 알린다', () => {
  enterStage('stage.coldRidge')
  const yard = spot('gate.greatBellows')
  expect(at(yard, { 'gate.greatBellows': false }, { wedge: 'held' })?.id).toBe('yard')
  expect(at(yard, { 'gate.greatBellows': true })).toBe(null)
  expect(at({ x: yard.x - 30, z: yard.z + 40 }, { 'gate.greatBellows': false })).toBe(null)
})

test('다음 땅으로 가는 문은 쐐기가 있는 땅에서는 쐐기를, 없는 땅에서는 끝 보스를 까닭으로 댄다', () => {
  const shown = STAGE_IDS.map((id) => {
    enterStage(id)
    const gate = stageHere().layout.gates.find(({ opens }) => opens.need === 'cleared')
    if (!gate) return null
    expect(at(gate.at, { [gate.id]: true })).toBe(null)
    return at(gate.at, { [gate.id]: false })?.id
  })
  expect(shown).toEqual(['boss', 'wedge', 'wedge', 'wedge', 'boss', null])
})

test('둑은 걷히기까지 남은 쐐기를 세어 알리고, 걷힌 뒤에는 알리지 않는다', () => {
  let seen = 0
  for (const id of STAGE_IDS) {
    enterStage(id)
    for (const { id: bank, polygon, clearsAt } of stageHere().layout.banks) {
      if (bank === 'bank.courtyard') continue
      const [first] = polygon
      const left = 3 - clearsAt
      expect(at({ x: first.x, z: first.z - 4 }, {}), bank).toEqual({ id: 'bank', count: left })
      expect(at({ x: first.x, z: first.z - 4 }, {}, { wedgesDriven: left }), bank).toBe(null)
      seen += 1
    }
  }
  expect(seen).toBeGreaterThan(0)
})

test('굴의 시렁은 아직 고를 수 없을 때만 까닭을 알린다', () => {
  enterStage('stage.charWood')
  const rack = stageHere().layout.usables?.find(
    ({ kind, poi }) => kind === 'rack' && poi === 'poi.charPit',
  )
  if (!rack) throw new Error('시렁이 없다')
  const front = { x: rack.x, z: rack.z - 2 }
  expect(at(front, {})).toEqual({ id: 'rack', count: 0 })
  expect(at(front, {}, { use: { kind: 'rack', poi: rack.poi } })).toBe(null)
  expect(at(front, {}, { done: ['poi.charPit'] })).toBe(null)
})
