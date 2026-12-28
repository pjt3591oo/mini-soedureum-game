import { expect, test } from 'vitest'
import { projectToScreen } from '../render/frame/camera.ts'
import { CAMERA_DISTANCE, CAMERA_DISTANCES } from '../shared/camera.ts'
import { pickGround } from './pickGround.ts'

const WIDTH = 1920
const HEIGHT = 1080

test('화면 가운데는 주시점이다', () => {
  const at = pickGround(
    { x: 352, z: 928, distance: CAMERA_DISTANCE },
    WIDTH / 2,
    HEIGHT / 2,
    WIDTH,
    HEIGHT,
  )
  expect(at.x).toBeCloseTo(352, 9)
  expect(at.z).toBeCloseTo(928, 9)
})

test.each([...CAMERA_DISTANCES])('거리 %i m: 화면에 그린 땅의 점을 되찾는다', (distance) => {
  for (const [dx, dz] of [
    [0, 0],
    [5, 0],
    [0, 5],
    [-7, 3],
    [9, -9],
    [-6, -8],
  ]) {
    const { x, y } = projectToScreen(dx, 0, dz, distance, WIDTH, HEIGHT)
    const at = pickGround({ x: 100, z: 200, distance }, x, y, WIDTH, HEIGHT)
    expect(at.x).toBeCloseTo(100 + dx, 9)
    expect(at.z).toBeCloseTo(200 + dz, 9)
  }
})
