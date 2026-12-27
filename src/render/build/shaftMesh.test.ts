import { expect, test } from 'vitest'
import { buildShafts, SHEETS } from './shaftMesh.ts'

test('달빛 줄기는 구멍에서 남동쪽으로 나아간 만큼 내려와 땅에 닿는다', () => {
  const { position: p, beam } = buildShafts([{ x: 10, z: 20, facing: 0, ground: 0 }])
  expect(p).toHaveLength(SHEETS * 9)
  for (let i = 0; i < p.length; i += 9) {
    const [x, y, z, , top] = p.subarray(i, i + 9)
    expect(Math.abs(x - 10)).toBeLessThan(1.1)
    expect([y, z]).toEqual([0, 20])
    expect(top).toBeGreaterThan(2.6)
    expect(top).toBeLessThan(4.6)
    expect(p[i + 7]).toBe(0)
    expect(p[i + 6] - x).toBeCloseTo(p[i + 8] - z, 5)
    expect(Math.hypot(p[i + 6] - x, p[i + 8] - z)).toBeCloseTo(top, 5)
    expect(beam[i + 8]).toBeCloseTo(top, 5)
  }
})

test('문틀이 선 땅이 높으면 줄기도 그만큼 올라가고 땅에서 잰 높이는 같다', () => {
  const low = buildShafts([{ x: 10, z: 20, facing: 0, ground: 0 }])
  const high = buildShafts([{ x: 10, z: 20, facing: 0, ground: 3 }])
  expect(high.position[1]).toBe(3)
  expect(high.position[4]).toBeCloseTo(low.position[4] + 3, 5)
  expect([...high.height]).toEqual([...low.height])
})
