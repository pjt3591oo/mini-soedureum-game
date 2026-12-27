import { expect, test } from 'vitest'
import { buildChunks } from './chunks.ts'

test('한 면의 세 꼭짓점은 같은 덩이에 들고, 가까운 면끼리 뭉친다', () => {
  const near = [0.01, 0.01, 0.01, 0.05, 0.01, 0.01, 0.01, 0.05, 0.01]
  const position = Float32Array.from([
    ...near,
    ...near.map((v) => v + 0.03),
    ...near.map((v) => v + 1),
  ])
  const chunks = buildChunks(position)
  const at = (vertex: number) => [...chunks.subarray(vertex * 4, vertex * 4 + 4)]
  expect(at(1)).toEqual(at(0))
  expect(at(3)).toEqual(at(0))
  expect(at(6)).not.toEqual(at(0))
  expect(at(0)[3]).toBeGreaterThanOrEqual(0)
  expect(at(0)[3]).toBeLessThan(1)
})

test('통째는 한 덩이이고, 떨어진 물건은 저마다 한 덩이다', () => {
  // 한 변을 나눠 갖는 두 면과, 멀리 떨어진 한 면
  const position = Float32Array.from([
    ...[0, 0, 0, 1, 0, 0, 0, 1, 0],
    ...[1, 0, 0, 1, 1, 0, 0, 1, 0],
    ...[5, 0, 0, 6, 0, 0, 5, 1, 0],
  ])
  const seeds = (cut: 'whole' | 'solids') => {
    const chunks = buildChunks(position, cut)
    return [0, 3, 6].map((vertex) => chunks[vertex * 4 + 3])
  }
  expect(new Set(seeds('whole')).size).toBe(1)
  const [a, b, c] = seeds('solids')
  expect(b).toBe(a)
  expect(c).not.toBe(a)
})
