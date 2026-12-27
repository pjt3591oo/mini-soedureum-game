import { expect, test } from 'vitest'
import { debrisSpots } from './debris.ts'

test('돌 무더기는 보행 경계 밖에만, 자리마다 늘 같게 놓인다', () => {
  const isWalkable = (x: number, z: number) => x >= 20 && x <= 50 && z >= 20 && z <= 50
  const spots = debrisSpots(isWalkable, 32, 32)
  expect(spots.length).toBeGreaterThan(40)
  expect(spots.length).toBeLessThan(110)
  for (const { x, z } of spots) {
    expect(isWalkable(x, z)).toBe(false)
    expect(isWalkable(Math.min(Math.max(x, 20), 50), Math.min(Math.max(z, 20), 50))).toBe(true)
    expect(Math.hypot(Math.max(20 - x, x - 50, 0), Math.max(20 - z, z - 50, 0))).toBeLessThan(4.9)
  }
  expect(debrisSpots(isWalkable, 32, 32)).toEqual(spots)
})
