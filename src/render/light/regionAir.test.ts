import { Vector3 } from 'three'
import { expect, test } from 'vitest'
import { REGION_AIR } from '../materials/palette.ts'
import { luminance } from '../post/toneMap.ts'
import type { RenderView, RenderWorld } from '../types.ts'
import { airShares, createRegionAir } from './regionAir.ts'

const box = (x: number, z: number, size: number) => ({
  polygon: [
    { x, z },
    { x: x + size, z },
    { x: x + size, z: z + size },
    { x, z: z + size },
  ],
  hole: { x: 500, z: 500, radius: 195 },
  yard: { x, z, radius: 1 },
})
// 땅의 자료 가운데 여기서 읽는 것만 둔다
const terrain = {
  slag: box(750, 500, 200),
  ridge: box(300, 100, 200),
  foundry: { yard: { x: 500, z: 500, radius: 90 }, bell: { x: 500, z: 500 }, runs: [] },
} as unknown as RenderWorld['terrain']

test('자리마다 제 지역의 공기를 받고, 몫은 어디서나 다 더해 1이다', () => {
  const most = (wood: number, x: number, z: number) =>
    Object.entries(airShares(terrain, wood, x, z)).sort((a, b) => b[1] - a[1])[0]
  expect(most(0, 334, 944)).toEqual(['region.pondVillage', 1])
  expect(most(0, 376, 884)).toEqual(['village', 1])
  expect(most(1, 180, 432)).toEqual(['region.charWood', 1])
  expect(most(0, 850, 600)).toEqual(['region.slagFlat', 1])
  expect(most(0, 400, 200)).toEqual(['region.coldRidge', 1])
  expect(most(0, 500, 500)).toEqual(['region.greatFoundry', 1])
  for (let x = 0; x < 1024; x += 32) {
    const shares = Object.values(airShares(terrain, (x % 96) / 64, x, 460))
    expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 9)
    for (const share of shares) expect(share).toBeGreaterThanOrEqual(0)
  }
})

test('밝기는 그대로 두고 색만 옮기며, 지역을 넘으면 몇 초에 걸쳐 따라간다', () => {
  const shared = {
    uAmbient: { value: new Float32Array(3) },
    uMoon: { value: new Float32Array(3) },
    uFogColor: { value: new Vector3() },
    uWood: { value: 0 },
  }
  const air = createRegionAir(shared as never, { terrain })
  const draw = (x: number, z: number, tick: number) => {
    shared.uAmbient.value = Float32Array.from([0.2, 0.22, 0.25])
    shared.uMoon.value = Float32Array.from([0.1, 0.1, 0.1])
    air.update({ player: { x, z }, time: { tick } } as unknown as RenderView, 0)
    return [...shared.uAmbient.value]
  }
  const pond = draw(334, 944, 0)
  expect(luminance(pond as never)).toBeCloseTo(luminance([0.2, 0.22, 0.25]), 6)
  expect(luminance([...shared.uMoon.value] as never)).toBeCloseTo(0.1, 6)
  expect(shared.uFogColor.value.y).toBeCloseTo(REGION_AIR['region.pondVillage'].fog[1], 6)
  // 한 프레임에는 거의 바뀌지 않는다
  const first = draw(850, 600, 1)
  first.forEach((value, c) => {
    expect(Math.abs(value - pond[c])).toBeLessThan(0.02 * pond[c])
  })
  const later = draw(850, 600, 1200)
  expect(later[0] / later[2]).toBeGreaterThan(1.3 * (pond[0] / pond[2]))
  expect(shared.uFogColor.value.x).toBeCloseTo(REGION_AIR['region.slagFlat'].fog[0], 4)
})
