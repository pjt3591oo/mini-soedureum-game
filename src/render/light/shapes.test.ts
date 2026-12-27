import { expect, test } from 'vitest'
import type { Shape } from '../../shared/types.ts'
import {
  MAX_TELEGRAPHS,
  pickTelegraphs,
  telegraphDistance,
  volleyFill,
  writeTelegraph,
} from './shapes.ts'

const FACING = 0.7
const hazard = (shape: Shape) => ({
  alive: true,
  gen: 0,
  attack: 'test',
  shape,
  x: 100,
  z: 200,
  facing: FACING,
  ground: true,
  elapsed: 3,
  total: 4,
})

/** 도형의 뜻 그대로의 안팎. 판정 함수가 M1에서 생기면 그것으로 바꾼다 */
function contains(shape: Shape, x: number, z: number): boolean {
  const angle = Math.atan2(z - 200, x - 100) - FACING
  const distance = Math.hypot(x - 100, z - 200)
  const turned = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)))
  if (shape.kind === 'circle') return distance < shape.radius
  if (shape.kind === 'sector') {
    return distance < shape.radius && turned < (shape.degrees * Math.PI) / 360
  }
  const along = distance * Math.cos(turned)
  return along > 0 && along < shape.length && distance * Math.sin(turned) < shape.width / 2
}

test.each<Shape>([
  { kind: 'circle', radius: 1.6 },
  { kind: 'sector', radius: 3, degrees: 90 },
  { kind: 'sector', radius: 3, degrees: 240 },
  { kind: 'lane', length: 2.4, width: 1.2 },
])('$kind의 부호 거리는 안쪽에서만 음수다', (shape) => {
  const a = new Float32Array(8)
  const b = new Float32Array(8)
  expect(writeTelegraph(hazard(shape), a, b, 1)).toBe(true)
  expect(a[7]).toBe(0.75)
  let inside = 0
  for (let x = 96.03; x < 104; x += 0.11) {
    for (let z = 196.03; z < 204; z += 0.11) {
      const distance = telegraphDistance(a, b, 1, x, z)
      if (Math.abs(distance) < 1e-4) continue
      expect(distance < 0).toBe(contains(shape, x, z))
      if (distance < 0) inside += 1
    }
  }
  expect(inside).toBeGreaterThan(100)
})

test('예고가 16개를 넘으면 지형에는 가까운 16개만 넘긴다', () => {
  const a = new Float32Array(MAX_TELEGRAPHS * 4)
  const b = new Float32Array(MAX_TELEGRAPHS * 4)
  // 먼 것부터 온다
  const hazards = Array.from({ length: 19 }, (_, i) => ({
    ...hazard({ kind: 'circle', radius: 1 }),
    x: 119 - i,
  }))
  expect(pickTelegraphs(hazards, 100, 200, a, b)).toBe(16)
  const kept = Array.from({ length: 16 }, (_, i) => a[i * 4]).sort((p, q) => p - q)
  expect(kept).toEqual(Array.from({ length: 16 }, (_, i) => 101 + i))
})

test('한꺼번에 선 예고는 넷부터 채움을 나누고, 따로 선 예고는 그대로다', () => {
  const one = hazard({ kind: 'circle', radius: 2.3 })
  const five = Array.from({ length: 5 }, () => one)
  expect(volleyFill([one], one)).toBe(1)
  expect(volleyFill(five.slice(2), one)).toBe(1)
  expect(volleyFill(five, one)).toBeCloseTo(0.6)
  const late = { ...one, elapsed: one.elapsed + 1 }
  expect(volleyFill([...five, late], late)).toBe(1)
})
