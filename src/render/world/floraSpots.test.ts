import { expect, test } from 'vitest'
import { TALL_FLORA } from '../build/floraMesh.ts'
import { FLORA_TILE, type FloraLand, floraSpots } from './floraSpots.ts'

const LOW = { kept: 1, paved: 3 }
const landOf = (over: Partial<FloraLand> = {}): FloraLand => ({
  stateAt: () => 'open',
  regionAt: () => 'region.pondVillage',
  pavedAt: () => LOW.paved,
  keptAt: () => LOW.kept,
  heightAt: () => 0,
  rubble: [],
  trunks: [],
  ...over,
})
const manyOf = (land: FloraLand) =>
  Array.from({ length: 36 }, (_, i) =>
    floraSpots(land, 60 + (i % 6), 60 + Math.floor(i / 6)),
  ).flat()

test('같은 칸에는 늘 같은 포기가 서고 칸을 벗어나지 않는다', () => {
  const spots = floraSpots(landOf(), 40, 41)
  expect(floraSpots(landOf(), 40, 41)).toEqual(spots)
  expect(spots.length).toBeGreaterThan(20)
  for (const { x, z } of spots) {
    expect([Math.floor(x / FLORA_TILE), Math.floor(z / FLORA_TILE)]).toEqual([40, 41])
  }
})

test('걸을 수 있는 땅에는 큰 것이 서지 않고, 막힌 땅에서도 1 m 넘게 물러난다', () => {
  expect(manyOf(landOf()).some(({ kind }) => TALL_FLORA.has(kind))).toBe(false)
  // x 504의 동쪽이 막힌 땅이다
  const cliff = landOf({ stateAt: (x) => (x < 504 ? 'open' : 'solid') })
  const tall = manyOf(cliff).filter(({ kind }) => TALL_FLORA.has(kind))
  expect(tall.length).toBeGreaterThan(10)
  for (const { x } of tall) expect(x).toBeGreaterThan(505)
})

test('화면에서 걸을 수 있는 땅을 가리는 자리에는 나무가 드물다', () => {
  const trees = (land: FloraLand) =>
    manyOf(land).filter(({ kind }) => kind === 'leafTree' || kind === 'bareTree').length
  // 앞의 것은 나무의 화면 위쪽(북쪽)이, 뒤의 것은 아래쪽(남쪽)이 트인 땅이다
  const row = (z: number) => Math.floor(z / 6) % 2 === 0
  const hiding = landOf({ stateAt: (_, z) => (row(z) ? 'open' : 'solid') })
  expect(trees(hiding)).toBeLessThan(trees(landOf({ stateAt: () => 'solid' })) / 4)
})

test('돌길과 시설 둘레는 성기고, 비운 자리에는 아무것도 없다', () => {
  const field = manyOf(landOf()).length
  expect(manyOf(landOf({ pavedAt: () => -3 })).length).toBeLessThan(0.25 * field)
  expect(manyOf(landOf({ keptAt: () => 0.3 })).length).toBeLessThan(0.45 * field)
  expect(manyOf(landOf({ keptAt: () => 0 }))).toEqual([])
})
