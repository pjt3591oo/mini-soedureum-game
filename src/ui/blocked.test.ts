import { expect, test } from 'vitest'
import { VALLEY_LAYOUT } from '../data/world/valleyLayout.ts'
import type { Vec2 } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { blockOf } from './blocked.ts'

const spot = (id: string) =>
  VALLEY_LAYOUT.gates.find((each) => each.id === id)?.at ?? { x: 0, z: 0 }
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
  const yard = spot('gate.greatBellows')
  expect(at(yard, { 'gate.greatBellows': false }, { wedge: 'held' })?.id).toBe('yard')
  expect(at(yard, { 'gate.greatBellows': true })).toBe(null)
  expect(at({ x: yard.x - 30, z: yard.z + 40 }, { 'gate.greatBellows': false })).toBe(null)
})

test('쐐기문은 모자란 쐐기를 세어 알리고, 다 박으면 알리지 않는다', () => {
  const gate = spot('gate.wedge')
  const shut = { 'gate.wedge': false }
  expect(at(gate, shut, { wedgesDriven: 1 })).toEqual({ id: 'wedges', count: 2 })
  expect(at(gate, shut, { wedgesDriven: 3 })).toBe(null)
  expect(at(gate, { 'gate.wedge': true }, { wedgesDriven: 3 })).toBe(null)
})

test('둑은 걷히기까지 남은 쐐기를 세어 알리고, 걷힌 뒤에는 알리지 않는다', () => {
  const [wood, , ridge] = VALLEY_LAYOUT.banks.filter(({ id }) => id !== 'bank.courtyard')
  const edge = ({ polygon: [first] }: typeof wood) => ({ x: first.x, z: first.z - 4 })
  expect(at(edge(wood), {})).toEqual({ id: 'bank', count: 1 })
  expect(at(edge(ridge), {})).toEqual({ id: 'bank', count: 2 })
  expect(at(edge(wood), {}, { wedgesDriven: 1 })).toBe(null)
})

test('굴의 시렁은 아직 고를 수 없을 때만 까닭을 알린다', () => {
  const rack = VALLEY_LAYOUT.usables?.find(
    ({ kind, poi }) => kind === 'rack' && poi === 'poi.nearPit',
  )
  if (!rack) throw new Error('시렁이 없다')
  const front = { x: rack.x, z: rack.z - 2 }
  expect(at(front, {})).toEqual({ id: 'rack', count: 0 })
  expect(at(front, {}, { use: { kind: 'rack', poi: rack.poi } })).toBe(null)
  expect(at(front, {}, { done: ['poi.nearPit'] })).toBe(null)
})
