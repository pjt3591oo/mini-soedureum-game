import { expect, test } from 'vitest'
import { LIGHTMAP_SIZE } from '../build/bake.ts'
import { sampleBaked } from './bakedSampler.ts'

test('네 텍셀을 쌍선형으로 섞고 제곱근을 되돌린다', () => {
  const map = new Uint8Array(LIGHTMAP_SIZE ** 2 * 4)
  map.set([255, 255, 0, 255], 0)
  map.set([0, 255, 0, 255], 4)
  map.set([0, 255, 0, 255], LIGHTMAP_SIZE * 4)
  map.set([0, 255, 0, 255], LIGHTMAP_SIZE * 4 + 4)
  const out = new Float32Array(3)
  const half = 32 / (LIGHTMAP_SIZE - 1)
  sampleBaked(map, half, half, out)
  expect(out[0]).toBeCloseTo(0.25, 5)
  expect(out[1]).toBeCloseTo(1.6, 5)
  expect(out[2]).toBe(0)
})

test('청크가 아직 없으면 달빛만 받는다', () => {
  const out = new Float32Array(3)
  sampleBaked(undefined, 10, 10, out)
  expect([...out]).toEqual([1, 0, 0])
})
