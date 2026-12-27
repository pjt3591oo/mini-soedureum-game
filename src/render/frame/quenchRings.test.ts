import { describe, expect, test } from 'vitest'
import { createQuenchRings } from './quenchRings.ts'

const FRAME = 1 / 60
const body = (x: number, more = {}) => ({ alive: true, gen: 1, px: x, pz: 0, x, z: 0, ...more })
const first = { index: 0, gen: 1 }
const second = { index: 1, gen: 1 }

describe('담금 고리', () => {
  test('첫 프레임에는 다 밝혀 멈춘 장면에서도 보인다', () => {
    const rings = createQuenchRings()
    expect(rings.update(first, [body(3)], 2, 1, 0, true)).toMatchObject([
      { x: 3, z: 0, radius: 2, level: 1 },
    ])
  })

  test('표적이 바뀌면 앞의 고리를 거두는 동안 새 고리가 0.4초에 걸쳐 그어진다', () => {
    const rings = createQuenchRings()
    const enemies = [body(3), body(8)]
    rings.update(first, enemies, 2, 1, 0, true)
    const [now, before] = rings.update(second, enemies, 2, 1, FRAME, false)
    expect(now.x).toBe(8)
    expect(now.level).toBeCloseTo(1 / 24, 6)
    expect(before.x).toBe(3)
    expect(before.level).toBeCloseTo(8 / 9, 6)
    for (let i = 0; i < 23; i++) rings.update(second, enemies, 2, 1, FRAME, false)
    expect(rings.update(second, enemies, 2, 1, FRAME, false)).toMatchObject([{ x: 8, level: 1 }])
  })

  test('표적이 쓰러지면 고리는 그 자리에서 사라진다', () => {
    const rings = createQuenchRings()
    rings.update(first, [body(3)], 2, 1, 0, true)
    // 그 칸을 다른 적이 이어받아도 따라가지 않는다
    const [ring] = rings.update(null, [body(20, { gen: 2 })], 2, 1, FRAME, false)
    expect(ring.x).toBe(3)
    expect(ring.level).toBeLessThan(1)
    for (let i = 0; i < 16; i++) rings.update(null, [], 2, 1, FRAME, false)
    expect(rings.update(null, [], 2, 1, FRAME, false)).toHaveLength(0)
  })

  test('반경은 한 틱에 뛰지 않고 따라간다', () => {
    const rings = createQuenchRings()
    rings.update(first, [body(3)], 2, 1, 0, true)
    const [{ radius }] = rings.update(first, [body(3)], 6, 1, FRAME, false)
    expect(radius).toBeGreaterThan(2)
    expect(radius).toBeLessThan(2.7)
  })

  test('담그면 0.05초 안에 거두고, 다시 겨누면 새로 떠오른다', () => {
    const rings = createQuenchRings()
    rings.update(first, [body(3)], 2, 1, 0, true)
    rings.spend()
    expect(rings.update(first, [body(3)], 2, 1, FRAME, false)[0].level).toBeLessThan(0.7)
    for (let i = 0; i < 3; i++) rings.update(null, [body(3)], 2, 1, FRAME, false)
    expect(rings.update(null, [body(3)], 2, 1, FRAME, false)).toHaveLength(0)
    const [again] = rings.update(first, [body(3)], 2, 1, FRAME, false)
    expect(again.level).toBeCloseTo(1 / 24, 6)
  })
})
