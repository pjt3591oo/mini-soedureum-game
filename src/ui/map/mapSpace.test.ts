import { expect, test } from 'vitest'
import {
  FIRST_SCALE,
  type MapView,
  nearestAt,
  panBy,
  placeLabel,
  pullToEdge,
  SCALES,
  scaleBar,
  toScreen,
  toWorld,
  zoomAt,
} from './mapSpace.ts'

const view: MapView = { center: { x: 500, z: 600 }, scale: FIRST_SCALE, width: 860, height: 512 }

test('화면의 점은 땅으로 갔다가 제자리로 돌아오고, 북동쪽이 위다', () => {
  expect(toScreen(view, view.center)).toEqual({ x: 430, y: 256 })
  const at = toWorld(view, 100, 400)
  const back = toScreen(view, at)
  expect(back.x).toBeCloseTo(100, 6)
  expect(back.y).toBeCloseTo(400, 6)
  const up = toScreen(view, { x: 510, z: 590 })
  expect(up.x).toBeCloseTo(430, 6)
  expect(up.y).toBeLessThan(256)
})

test('확대해도 커서 아래의 땅은 그대로고, 끝 단계를 넘지 않는다', () => {
  const before = toWorld(view, 300, 200)
  const near = zoomAt(view, 1, 300, 200, 1024)
  expect(near.scale).toBeLessThan(view.scale)
  const after = toWorld(near, 300, 200)
  expect(after.x).toBeCloseTo(before.x, 6)
  expect(after.z).toBeCloseTo(before.z, 6)
  let last = view
  for (let i = 0; i < 20; i++) last = zoomAt(last, 1, 430, 256, 1024)
  expect(last.scale).toBe(SCALES[SCALES.length - 1])
  for (let i = 0; i < 20; i++) last = zoomAt(last, -1, 430, 256, 1024)
  expect(last.scale).toBe(SCALES[0])
})

test('아무리 끌어도 가운데가 월드를 벗어나지 않는다', () => {
  let last = view
  for (let i = 0; i < 200; i++) last = panBy(last, 80, -40, 1024)
  expect(last.center.x).toBeGreaterThanOrEqual(0)
  expect(last.center.x).toBeLessThanOrEqual(1024)
  expect(last.center.z).toBeGreaterThanOrEqual(0)
  expect(last.center.z).toBeLessThanOrEqual(1024)
})

test('손 닿는 데서 가장 가까운 것을 고른다', () => {
  const spots = [view.center, { x: 520, z: 600 }]
  expect(nearestAt(view, spots, 432, 256, 16)).toBe(0)
  expect(nearestAt(view, spots, 30, 30, 16)).toBe(-1)
})

test('밖에 있는 것만 가장자리로 당긴다', () => {
  expect(pullToEdge({ x: 10, y: -20 }, 70)).toBeNull()
  const out = pullToEdge({ x: 300, y: 0 }, 70)
  expect(out?.x).toBeCloseTo(70, 6)
  expect(out?.y).toBeCloseTo(0, 6)
})

test('이름은 놓인 것과 겹치지 않는 첫 자리에 놓고, 다 겹치면 가장 덜 겹치는 자리에 둔다', () => {
  const size = { width: 40, height: 16 }
  const taken = [{ x: 0, y: 24, width: 20, height: 20 }]
  const spots = [
    { x: 0, y: 24 },
    { x: 0, y: -24 },
  ]
  expect(placeLabel(taken, size, spots)).toMatchObject({ x: 0, y: -24 })
  expect(taken).toHaveLength(2)
  expect(placeLabel(taken, size, spots)).toMatchObject({ x: 0, y: 24 })
})

test('축척 자는 정한 길이를 넘지 않고, 가까이 볼수록 짧은 거리를 적는다', () => {
  for (const scale of [...SCALES, 0.3, 0.12]) {
    const { far, long } = scaleBar(scale, 110)
    expect(long).toBeLessThanOrEqual(110)
    expect(long * scale).toBeCloseTo(far, 6)
  }
  expect(scaleBar(SCALES[0], 110).far).toBeGreaterThan(scaleBar(1, 110).far)
})
