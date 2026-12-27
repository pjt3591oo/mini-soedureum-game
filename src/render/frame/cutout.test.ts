import { describe, expect, test } from 'vitest'
import type { HazardView } from '../../sim/view.ts'
import { hazardCenter, soonest } from './cutout.ts'

const hazard = (left: number, change: Partial<HazardView> = {}): HazardView => ({
  alive: true,
  gen: 0,
  attack: 'attack.test',
  shape: { kind: 'circle', radius: 2 },
  x: 1,
  z: 2,
  facing: 0,
  ground: true,
  elapsed: 0,
  total: left,
  ...change,
})

describe('컷아웃의 예고', () => {
  test('먼저 판정되는 넷을 차례로 고르고, 땅에 없는 것은 뺀다', () => {
    const out = new Int32Array(4)
    const list = [50, 10, 40, 5, 30, 20].map((left) => hazard(left))
    list[3] = hazard(5, { ground: false })
    expect(soonest(list, out)).toBe(4)
    expect([...out]).toEqual([1, 5, 4, 2])
    expect(soonest([], out)).toBe(0)
  })

  test('띠는 가운데, 부채꼴은 무게중심을 쓴다', () => {
    const at: [number, number] = [0, 0]
    hazardCenter(hazard(1, { shape: { kind: 'lane', length: 6, width: 1 } }), at)
    expect(at).toEqual([4, 2])
    hazardCenter(hazard(1, { shape: { kind: 'sector', radius: 3, degrees: 90 } }), at)
    expect(at[0]).toBeCloseTo(1 + 1.8006, 3)
  })
})
