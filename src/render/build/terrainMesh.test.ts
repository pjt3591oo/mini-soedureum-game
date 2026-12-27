import { describe, expect, test } from 'vitest'
import { buildTerrainMesh, terrainY } from './terrainMesh.ts'

const heightAt = (x: number, z: number) => Math.sin(x * 1.7) * 0.6 + Math.cos(z * 2.3 + x) * 0.5

describe('지형 메시', () => {
  const mesh = buildTerrainMesh(64, 128, heightAt, (x) => x < 80)
  const vertex = (i: number) => [...mesh.position.subarray(i * 3, i * 3 + 3)]

  test('삼각형 8,192개가 모두 위를 본다', () => {
    expect(mesh.index.length).toBe(8192 * 3)
    for (let t = 0; t < mesh.index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => vertex(mesh.index[t + k]))
      const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])
      expect(up).toBeGreaterThan(0)
    }
  })

  test('삼각형 위의 점과 terrainY의 차이가 0이다', () => {
    const weights = [
      [0.2, 0.3, 0.5],
      [0.7, 0.1, 0.2],
      [0.34, 0.33, 0.33],
    ]
    for (let t = 0; t < mesh.index.length; t += 3 * 37) {
      const corners = [0, 1, 2].map((k) => vertex(mesh.index[t + k]))
      for (const w of weights) {
        const [x, y, z] = [0, 1, 2].map((axis) =>
          corners.reduce((sum, corner, k) => sum + corner[axis] * w[k], 0),
        )
        // 정점은 32비트 실수라 그만큼의 오차만 남는다
        expect(Math.abs(terrainY(heightAt, 64 + x, 128 + z) - y)).toBeLessThan(1e-6)
      }
    }
  })

  test('넷째 성분은 보행 경계까지의 거리이고 걸을 수 없는 정점만 0.498을 넘는다', () => {
    const edge = (x: number) => mesh.normal[(x - 64) * 4 + 3] / 127
    expect([75, 79, 80, 82].map((x) => edge(x) > 0.498)).toEqual([false, false, true, true])
    expect(edge(70)).toBe(0)
    expect((edge(79) - 0.5) * 8).toBeCloseTo(0, 1)
    expect((edge(77) - 0.5) * 8).toBeCloseTo(-2, 1)
    expect((edge(82) - 0.5) * 8).toBeCloseTo(3, 1)
    expect(edge(100)).toBe(1)
  })
})
