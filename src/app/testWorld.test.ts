import { expect, test } from 'vitest'
import {
  createFixture,
  createFullSizeFixture,
  FIXTURE_TERRAINS,
} from '../../tools/checks/worldFixture.ts'
import { createTestLayout, createWideLayout, TEST_TERRAINS } from './testWorld.ts'

test('걸어 다니는 월드가 검증기의 시험용 월드와 같다', () => {
  expect(createTestLayout()).toEqual(createFixture())
  expect(createWideLayout()).toEqual(createFullSizeFixture())
  expect(Object.keys(TEST_TERRAINS)).toEqual(Object.keys(FIXTURE_TERRAINS))
  const noise = (x: number, z: number) => Math.sin(x * 1.3 + z * 0.7)
  for (const [name, terrain] of Object.entries(TEST_TERRAINS)) {
    for (let i = 0; i < 50; i++) {
      const [x, z] = [i * 6.3, i * 4.1]
      expect(terrain.height(x, z, noise)).toBe(FIXTURE_TERRAINS[name].height(x, z, noise))
      expect(terrain.blocks?.(x, z, noise)).toBe(FIXTURE_TERRAINS[name].blocks?.(x, z, noise))
    }
  }
})
