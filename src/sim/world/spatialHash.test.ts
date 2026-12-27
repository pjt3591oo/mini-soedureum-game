import { describe, expect, test } from 'vitest'
import { createRng, nextFloat } from '../../shared/rng.ts'
import type { Shape } from '../../shared/types.ts'
import { overlapsShape } from './shapes.ts'
import { BodyIndex } from './spatialHash.ts'

const rng = createRng(3)
const between = (min: number, max: number) => min + nextFloat(rng) * (max - min)
const bodies = Array.from({ length: 80 }, () => ({
  x: between(-10, 30),
  z: between(-10, 30),
  radius: between(0.3, 1.2),
  isTarget: nextFloat(rng) > 0.2,
}))
const index = new BodyIndex(bodies)
index.rebuild()

describe('공간 해시', () => {
  test.each<[string, Shape]>([
    ['원', { kind: 'circle', radius: 3 }],
    ['부채꼴', { kind: 'sector', radius: 4, degrees: 100 }],
    ['넓은 부채꼴', { kind: 'sector', radius: 4, degrees: 200 }],
    ['띠', { kind: 'lane', length: 7, width: 1.2 }],
  ])('%s 질의가 하나씩 견준 것과 같고 번호 순이다', (_, shape) => {
    const found: number[] = []
    let total = 0
    for (let i = 0; i < 300; i++) {
      const [x, z, facing] = [between(-10, 30), between(-10, 30), between(-7, 7)]
      const count = index.queryShape(shape, x, z, facing, found)
      const expected = bodies.flatMap((each, n) =>
        each.isTarget && overlapsShape(shape, x, z, facing, each.x, each.z, each.radius) ? [n] : [],
      )
      expect(found).toEqual(expected)
      expect(count).toBe(expected.length)
      total += count
    }
    expect(total).toBeGreaterThan(100)
  })

  test('castCircle은 지나간 길에 걸친 것을 모두 찾는다', () => {
    const found: number[] = []
    for (let i = 0; i < 300; i++) {
      const [x, z, dx, dz] = [between(0, 20), between(0, 20), between(-9, 9), between(-9, 9)]
      index.castCircle(x, z, dx, dz, 0.3, found)
      // 길을 잘게 나눠 견준다. 스치기만 한 것은 표본 사이에 빠질 수 있어 한쪽만 본다
      bodies.forEach((each, n) => {
        if (!each.isTarget) return
        let gap = Number.POSITIVE_INFINITY
        for (let t = 0; t <= 1; t += 0.01) {
          gap = Math.min(gap, Math.hypot(x + dx * t - each.x, z + dz * t - each.z))
        }
        if (gap < 0.3 + each.radius) expect(found).toContain(n)
        if (gap > 0.3 + each.radius + 0.1) expect(found).not.toContain(n)
      })
    }
  })

  test('옮기고 다시 만들면 옛 자리에서 찾지 않고, 그 사이 죽은 것은 거른다', () => {
    const one = { x: 0, z: 0, radius: 0.5, isTarget: true }
    const moving = new BodyIndex([one])
    const found: number[] = []
    moving.rebuild()
    expect(moving.queryCircle(0, 0, 1, found)).toBe(1)
    one.x = 20
    moving.rebuild()
    expect(moving.queryCircle(0, 0, 1, found)).toBe(0)
    expect(moving.queryCircle(20, 0, 1, found)).toBe(1)
    one.isTarget = false
    expect(moving.queryCircle(20, 0, 1, found)).toBe(0)
  })
})

describe('도형과 몸', () => {
  const sector: Shape = { kind: 'sector', radius: 2, degrees: 90 }
  const lane: Shape = { kind: 'lane', length: 3, width: 1 }

  test('사거리는 몸의 가장자리까지다', () => {
    expect(overlapsShape(sector, 0, 0, 0, 2.49, 0, 0.5)).toBe(true)
    expect(overlapsShape(sector, 0, 0, 0, 2.51, 0, 0.5)).toBe(false)
    expect(overlapsShape(lane, 0, 0, 0, 3.49, 0, 0.5)).toBe(true)
    expect(overlapsShape(lane, 0, 0, 0, 1, 1.01, 0.5)).toBe(false)
  })

  test('부채꼴의 옆면에 걸친 몸도 맞고, 등 뒤는 맞지 않는다', () => {
    const side = (across: number) =>
      overlapsShape(sector, 0, 0, 0, Math.SQRT1_2 - across, Math.SQRT1_2 + across, 0.5)
    expect(side(0.35)).toBe(true)
    expect(side(0.36)).toBe(false)
    expect(overlapsShape(sector, 0, 0, 0, -0.6, 0, 0.5)).toBe(false)
  })

  test('facing이 한 바퀴를 넘어도 같다', () => {
    expect(overlapsShape(sector, 0, 0, Math.PI, -1.5, -0.01, 0.1)).toBe(true)
    expect(overlapsShape(sector, 0, 0, -Math.PI * 3, -1.5, 0.01, 0.1)).toBe(true)
  })
})
