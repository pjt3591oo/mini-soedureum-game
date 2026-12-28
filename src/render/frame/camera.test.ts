import { expect, test } from 'vitest'
import { CAMERA_PITCH } from '../../shared/camera.ts'
import { toRadians } from '../../shared/math.ts'
import { projectToScreen, TO_CAMERA } from './camera.ts'

/** 화면 오른쪽 u, 위쪽 v(m)를 월드 방향으로 */
const world = (u: number, v: number) => [(u + v) * Math.SQRT1_2, (u - v) * Math.SQRT1_2] as const
const at = (u: number, v: number, h: number, distance: number) => {
  const [x, z] = world(u, v)
  return projectToScreen(x, h, z, distance, 1920, 1080)
}

test('카메라의 방향이 05의 4.3절과 같다', () => {
  expect(TO_CAMERA[0]).toBeCloseTo(-0.4912, 4)
  expect(TO_CAMERA[1]).toBeCloseTo(0.7193, 4)
  expect(TO_CAMERA[2]).toBeCloseTo(0.4912, 4)
})

test.each([
  [20, 135],
  [24, 111],
  [28, 94],
  [32, 82],
])('%i m에서 키 1.8 m는 %i px이다', (distance, want) => {
  const height = at(0, 0, 0, distance).y - at(0, 0, 1.8, distance).y
  expect(Math.round(height)).toBe(want)
})

test('04의 4.1절 식과 같은 자리에 투영한다', () => {
  const [u, v, h] = [3.4, -1.9, 1.8]
  const pitch = toRadians(CAMERA_PITCH)
  const focal = 540 / Math.tan(Math.PI / 12)
  const depth = 28 + v * Math.cos(pitch) - h * Math.sin(pitch)
  const point = at(u, v, h, 28)
  expect(point.x).toBeCloseTo(960 + (focal * u) / depth, 6)
  expect(point.y).toBeCloseTo(
    540 - (focal * (v * Math.sin(pitch) + h * Math.cos(pitch))) / depth,
    6,
  )
})
