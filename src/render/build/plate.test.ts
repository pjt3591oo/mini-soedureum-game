import { describe, expect, test } from 'vitest'
import { buildPlateMesh, PLATE_SIZES, type PlateSpot, placePlate, tilePlates } from './plate.ts'
import { terrainY } from './terrainMesh.ts'

const spot = (): PlateSpot => ({ size: 0, x: 0, z: 0 })

describe('표식 판', () => {
  test('울퉁불퉁한 지형에서도 삼각형이 지형 면 위에 놓인다', () => {
    const heightAt = (x: number, z: number) => Math.sin(x * 1.7) + Math.cos(z * 2.3)
    const { position, index } = buildPlateMesh(4)
    const [ox, oz] = [-1.5, 2.5]
    for (let t = 0; t < index.length; t += 3) {
      const corners = [0, 1, 2].map((k) => [
        position[index[t + k] * 3] + ox,
        position[index[t + k] * 3 + 2] + oz,
      ])
      const heights = corners.map(([x, z]) => terrainY(heightAt, x, z))
      const x = (corners[0][0] + corners[1][0] + corners[2][0]) / 3
      const z = (corners[0][1] + corners[1][1] + corners[2][1]) / 3
      const middle = (heights[0] + heights[1] + heights[2]) / 3
      expect(terrainY(heightAt, x, z)).toBeCloseTo(middle, 6)
    }
  })

  test('담기는 가장 작은 판을 0.5 m 눈금에 놓는다', () => {
    const out = spot()
    placePlate(10.2, -3.3, 12.8, -0.7, out)
    expect(PLATE_SIZES[out.size]).toBe(4)
    expect([out.x, out.z]).toEqual([9.5, -4])
    placePlate(-3, -3, 3, 3, out)
    expect(PLATE_SIZES[out.size]).toBe(8)
    placePlate(0, 0, 100, 10, out)
    expect(PLATE_SIZES[out.size]).toBe(32)
    expect(out.x % 0.5).toBeCloseTo(0)
  })

  test('가장 큰 판에 담기지 않으면 겹치지 않는 판으로 온 상자를 덮는다', () => {
    const out: PlateSpot[] = []
    tilePlates(0, 0, 6, 6, out)
    expect(out.map(({ size }) => PLATE_SIZES[size])).toEqual([8])
    tilePlates(-30, -4, 30, 40, out)
    expect(out.every(({ size }) => PLATE_SIZES[size] === 32)).toBe(true)
    for (const [x, z] of [
      [-30, -4],
      [30, 40],
      [0.2, 12],
    ]) {
      const over = out.filter((at) => x >= at.x && x < at.x + 32 && z >= at.z && z < at.z + 32)
      expect(over).toHaveLength(1)
    }
  })
})
