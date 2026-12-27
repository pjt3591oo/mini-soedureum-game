import { describe, expect, test } from 'vitest'
import type { ColliderView } from '../../sim/world/world.ts'
import {
  AO_FLOOR,
  type BakeInput,
  bakeChunk,
  decodeFixedLight,
  encodeFixedLight,
  LIGHTMAP_SIZE,
  MAX_FIXED_LIGHT,
} from './bake.ts'

const collider = (over: Partial<ColliderView>): ColliderView => ({
  kind: 'circle',
  x: 0,
  z: 0,
  halfX: 0.45,
  halfZ: 0.45,
  facing: 0,
  bottom: 0,
  top: 4,
  gate: null,
  ...over,
})

const bake = (over: Partial<BakeInput>) =>
  bakeChunk({
    originX: 0,
    originZ: 0,
    heightAt: () => 0,
    flat: true,
    isWalkable: () => true,
    colliders: [],
    lamps: [],
    fires: [],
    ...over,
  })

/** 그 자리에 가장 가까운 텍셀의 네 채널 */
const read = (map: Uint8Array, x: number, z: number) => {
  const texel = (at: number) => Math.round((at / 64) * (LIGHTMAP_SIZE - 1))
  const at = (texel(z) * LIGHTMAP_SIZE + texel(x)) * 4
  return [...map.subarray(at, at + 4)]
}

describe('구이', () => {
  test('이웃한 청크의 경계 텍셀이 같다', () => {
    const shared = {
      // 경계 양쪽의 물체와 등이 경계에 그림자와 빛을 드리운다
      colliders: [
        collider({ x: 62, z: 20 }),
        collider({ kind: 'box', x: 63, z: 40, halfX: 2, halfZ: 0.3, facing: 0.4, top: 5 }),
        collider({ x: 65, z: 50, top: 1.2 }),
      ],
      lamps: [{ x: 61, y: 3, z: 30, radius: 7 }],
      heightAt: (x: number, z: number) => Math.sin(x / 9) + Math.cos(z / 7),
      flat: false,
    }
    const west = bake(shared)
    const east = bake({ ...shared, originX: 64 })
    let shadowed = 0
    for (let j = 0; j < LIGHTMAP_SIZE; j++) {
      const last = (j * LIGHTMAP_SIZE + LIGHTMAP_SIZE - 1) * 4
      const first = j * LIGHTMAP_SIZE * 4
      const edge = [...west.subarray(last, last + 4)]
      expect([...east.subarray(first, first + 4)]).toEqual(edge)
      if (edge[0] < 255) shadowed += 1
    }
    expect(shadowed).toBeGreaterThan(0)
  }, 20_000)

  test('달그림자는 남동쪽으로 물체 높이만큼 눕는다', () => {
    const map = bake({ colliders: [collider({ x: 32, z: 32 })] })
    const along = (distance: number) =>
      read(map, 32 + distance * Math.SQRT1_2, 32 + distance * Math.SQRT1_2)[0]
    expect(along(3.5)).toBe(0)
    expect(along(4.9)).toBe(255)
    expect(along(-1)).toBe(255)
  })

  test('AO는 보행 텍셀 0.92, 비보행 텍셀 0.6 아래로 내려가지 않는다', () => {
    const wall = collider({ kind: 'box', x: 32, z: 32, halfX: 8, halfZ: 2 })
    const map = bake({ colliders: [wall] })
    const smallest = { open: 255, blocked: 255 }
    for (let j = 0; j < LIGHTMAP_SIZE; j++) {
      for (let i = 0; i < LIGHTMAP_SIZE; i++) {
        const x = (i * 64) / (LIGHTMAP_SIZE - 1)
        const z = (j * 64) / (LIGHTMAP_SIZE - 1)
        const key = Math.abs(x - 32) < 8 && Math.abs(z - 32) < 2 ? 'blocked' : 'open'
        smallest[key] = Math.min(smallest[key], map[(j * LIGHTMAP_SIZE + i) * 4 + 3])
      }
    }
    expect(smallest.open).toBeGreaterThanOrEqual(Math.floor(255 * AO_FLOOR.walkable))
    expect(smallest.open).toBeLessThan(255)
    expect(smallest.blocked).toBe(Math.round(255 * AO_FLOOR.blocked))
  })

  test('가로등은 G, 고정 불은 B에 담고 겹쳐도 1.6에서 자른다', () => {
    const light = { x: 32, y: 3, z: 32, radius: 7 }
    const map = bake({ lamps: [light, light], fires: [{ ...light, x: 10 }] })
    expect(read(map, 32, 32)).toEqual([255, 255, 0, 255])
    expect(read(map, 10, 32)[2]).toBeGreaterThan(253)
    expect(read(map, 40, 32)[1]).toBe(0)
  })

  test('제곱근으로 담은 값을 되돌리면 0.1까지 오차가 0.0021보다 작다', () => {
    for (const value of [0, 0.01, 0.05, 0.1]) {
      expect(Math.abs(decodeFixedLight(encodeFixedLight(value)) - value)).toBeLessThan(0.0021)
    }
    expect(decodeFixedLight(encodeFixedLight(MAX_FIXED_LIGHT))).toBe(MAX_FIXED_LIGHT)
  })
})
