// 땅의 경계(06의 10.1절). 격자에서 이어진 길은 몸도 지나고, 끊긴 길은 몸도 지나지 못해야 한다.
import { describe, expect, test } from 'vitest'
import { createRng, nextFloat, type RngState } from '../../shared/rng.ts'
import type { Vec2 } from '../../shared/types.ts'
import { BLOCK } from './ground.ts'
import { buildShore, clearsShore, FOOT, pushFromShore, shoreDistance } from './shore.ts'
import { spread } from './walkGrid.ts'

const SIZE = 32

/** 안쪽 칸을 `isBlocked`대로 막은 격자. 가장자리는 늘 막힌다 */
function gridOf(isBlocked: (i: number, j: number) => boolean) {
  const blocked = new Uint8Array(SIZE * SIZE)
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const edge = i === 0 || j === 0 || i === SIZE - 1 || j === SIZE - 1
      if (edge || isBlocked(i, j)) blocked[j * SIZE + i] = edge ? BLOCK.edge : BLOCK.ground
    }
  }
  const clearance = blocked.map((each) => (each === 0 ? 255 : 0))
  spread(clearance, SIZE)
  return { blocked, grid: { size: SIZE, clearance, shore: buildShore(blocked, clearance, SIZE) } }
}

const noise = (rng: RngState, share: number) => {
  const cells = Array.from({ length: SIZE * SIZE }, () => nextFloat(rng) < share)
  return (i: number, j: number) => cells[j * SIZE + i]
}
const roll = (rng: RngState, share: number) => {
  const blobs = Array.from({ length: 9 }, () => [
    ...[nextFloat(rng) * SIZE, nextFloat(rng) * SIZE],
    nextFloat(rng) * 12 * share + 1,
  ])
  return (i: number, j: number) => blobs.some(([x, z, r]) => Math.hypot(i - x, j - z) < r)
}

describe('경계와 격자', () => {
  test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])(
    '시드 %i: 이어진 칸 사이는 지나고 끊긴 칸 사이는 지나지 못한다',
    (seed) => {
      const rng = createRng(seed)
      const { blocked, grid } = gridOf((seed % 2 ? noise : roll)(rng, 0.1 + 0.05 * (seed % 5)))
      for (let j = 1; j < SIZE - 1; j++) {
        for (let i = 1; i < SIZE - 1; i++) {
          const cell = j * SIZE + i
          const gap = shoreDistance(grid, i + 0.5, j + 0.5)
          if (blocked[cell]) {
            expect(gap).toBeLessThan(0)
            continue
          }
          expect(gap).toBeGreaterThan(0)
          // 네 이웃으로 가는 걸음은 조금 밀리더라도 끝까지 간다
          for (const [di, dj] of [
            [1, 0],
            [0, 1],
          ]) {
            if (blocked[cell + dj * SIZE + di]) continue
            const body = { x: i + 0.5, z: j + 0.5 }
            for (let n = 0; n < 24; n++) {
              const [dx, dz] = [i + di + 0.5 - body.x, j + dj + 0.5 - body.z]
              const step = Math.min(0.1 / Math.max(Math.hypot(dx, dz), 1e-9), 1)
              body.x += dx * step
              body.z += dz * step
              pushFromShore(grid, body)
            }
            expect(Math.hypot(i + di + 0.5 - body.x, j + dj + 0.5 - body.z)).toBeLessThan(0.36)
          }
        }
      }
    },
  )

  test('어느 자리에서 밀어내도 경계에서 떨어져 멈추고, 다시 밀면 움직이지 않는다', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const rng = createRng(100 + seed)
      const { grid } = gridOf(roll(rng, 0.3))
      let checked = 0
      for (let n = 0; n < 3_000; n++) {
        const body = { x: 1 + nextFloat(rng) * (SIZE - 2), z: 1 + nextFloat(rng) * (SIZE - 2) }
        const from = shoreDistance(grid, body.x, body.z)
        // 한 걸음(0.25 m)에 들어갈 수 있는 만큼만 본다
        if (from < -0.25) continue
        pushFromShore(grid, body)
        if (shoreDistance(grid, body.x, body.z) < FOOT - 0.01) continue
        checked += 1
        const again = { ...body }
        pushFromShore(grid, again)
        expect(Math.hypot(again.x - body.x, again.z - body.z)).toBeLessThan(1e-3)
      }
      expect(checked).toBeGreaterThan(500)
    }
  })
})

/** 물가의 방향이 `degrees`인 반평면. 정규 방향은 물 쪽이다 */
function bank(degrees: number) {
  const angle = (degrees * Math.PI) / 180
  const out: Vec2 = { x: Math.cos(angle), z: Math.sin(angle) }
  const { grid } = gridOf((i, j) => (i + 0.5 - 16) * out.x + (j + 0.5 - 16) * out.z > 1e-9)
  return { grid, out, along: { x: -out.z, z: out.x } }
}

describe('비스듬한 물가', () => {
  test.each([0, 5, 11, 18, 26.6, 33, 45, 58, 71, 84, 90, 137, 200, 291])(
    '%d도: 대고 걸으면 계단 없이 미끄러진다',
    (degrees) => {
      const { grid, out, along } = bank(degrees)
      // 물가와 45도로 9 m쯤 걷는다
      const body = { x: 16 - 5 * along.x - 0.6 * out.x, z: 16 - 5 * along.z - 0.6 * out.z }
      const step = 0.1 * Math.SQRT1_2
      const gone: number[] = []
      const angles: number[] = []
      for (let tick = 0; tick < 140; tick++) {
        const { x, z } = body
        body.x += (along.x + out.x) * step
        body.z += (along.z + out.z) * step
        pushFromShore(grid, body)
        if (tick < 20) continue
        gone.push((body.x - x) * along.x + (body.z - z) * along.z)
        const into = (body.x - x) * out.x + (body.z - z) * out.z
        angles.push((Math.atan2(into, gone[gone.length - 1]) * 180) / Math.PI)
      }
      // 칸의 단은 90도로 꺾인다. 번진 경계에서는 가는 쪽이 물가의 방향에서 15도를 벗어나지 않고 한 틱에 10도 넘게 꺾이지 않는다
      expect(Math.min(...gone)).toBeGreaterThan(step * 0.7)
      expect(Math.max(...gone)).toBeLessThan(step * 1.2)
      expect(Math.max(...angles.map(Math.abs))).toBeLessThan(15)
      const turns = angles.slice(1).map((each, i) => Math.abs(each - angles[i]))
      expect(Math.max(...turns)).toBeLessThan(10)
    },
  )

  test('곧장 갈 길을 재면 물을 건너는 길만 막힌다', () => {
    const { grid, out, along } = bank(30)
    const x = 16 - 4 * out.x
    const z = 16 - 4 * out.z
    expect(clearsShore(grid, x, z, along.x * 6, along.z * 6, 0.3)).toBe(true)
    expect(clearsShore(grid, x, z, out.x * 6, out.z * 6, 0.3)).toBe(false)
    expect(clearsShore(grid, x, z, out.x * 2, out.z * 2, 0.3)).toBe(true)
  })
})
