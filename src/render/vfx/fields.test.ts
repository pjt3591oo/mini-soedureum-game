import { describe, expect, test } from 'vitest'
import type { FieldView } from '../../sim/view.ts'
import { createFieldPicker } from './fields.ts'

const field = (over: Partial<FieldView> = {}): FieldView => ({
  alive: true,
  gen: 0,
  kind: 'fireFurrow',
  owner: 'player',
  x: 0,
  z: 0,
  facing: 0,
  shape: { kind: 'lane', length: 3, width: 0.8 },
  left01: 1,
  ...over,
})
const zeros = (shown: Float32Array, count: number) =>
  [...shown.subarray(0, count)].flatMap((each, i) => (each === 0 ? [i] : []))

describe('장판 고르기', () => {
  test('마지막 30틱에 사그라진다', () => {
    const shown = createFieldPicker().update(
      [field({ left01: 0.5 }), field({ left01: 15 / 180 }), field({ alive: false })],
      0,
    )
    expect(shown[0]).toBe(1)
    expect(shown[1]).toBeCloseTo(0.5, 6)
    expect(shown[2]).toBe(0)
  })

  test('32칸을 넘으면 남은 시간이 짧은 내 불을 0.2초에 걸쳐 빼고 되살리지 않는다', () => {
    const picker = createFieldPicker()
    const fields = [
      field({ owner: 'enemy', kind: 'firePool', left01: 0.2 }),
      field({ kind: 'wetPatch', left01: 0.2 }),
      // 불웅덩이 240틱의 0.4(96틱)는 불고랑 180틱의 0.5(90틱)보다 오래 남는다
      field({ kind: 'firePool', left01: 0.4 }),
      field({ left01: 0.5 }),
      ...Array.from({ length: 29 }, () => field({ left01: 0.9 })),
    ]
    expect(picker.update(fields, 0.1)[3]).toBeCloseTo(0.5, 6)
    expect(zeros(picker.update(fields, 0.1), 33)).toEqual([3])
    const fewer = fields.map((each, i) => (i > 20 ? field({ alive: false }) : each))
    expect(picker.update(fewer, 0.1)[3]).toBe(0)
    // 칸을 새 장판이 이어받으면 다시 그린다
    const reused = fewer.with(3, field({ gen: 1 }))
    expect(picker.update(reused, 0.1)[3]).toBe(1)
  })

  test('기름은 0.25초에 걸쳐 스민다. 불은 바로 켜진다', () => {
    const picker = createFieldPicker()
    const fields = [field({ owner: 'enemy', kind: 'oilPatch' }), field()]
    expect(picker.update(fields, 0.05)[0]).toBeCloseTo(0.2, 5)
    expect(picker.update(fields, 0.05)[1]).toBe(1)
    expect(picker.update(fields, 0.2)[0]).toBe(1)
  })

  test('해로운 장판은 넘쳐도 모두 그린다', () => {
    const fields = Array.from({ length: 40 }, () => field({ owner: 'enemy' }))
    const picker = createFieldPicker()
    picker.update(fields, 1)
    expect(zeros(picker.update(fields, 1), 40)).toEqual([])
  })
})
