import { describe, expect, test } from 'vitest'
import { luminance } from '../post/toneMap.ts'
import type { PointLightRequest, Quality } from '../types.ts'
import { createPointPool, MAX_POINTS, POINT_COUNT } from './pointPool.ts'

const light = (
  id: number,
  source: PointLightRequest['source'],
  x: number,
  color: PointLightRequest['color'] = 'red',
): PointLightRequest => ({ id, source, x, y: 1, z: 0, color, radius: 5, intensity: 1 })
const BELL = [1, 1, 1]

function setup(quality: Quality) {
  const pool = createPointPool(
    new Float32Array(MAX_POINTS * 4),
    new Float32Array(MAX_POINTS * 3),
    quality,
  )
  const slots = () =>
    Array.from({ length: MAX_POINTS }, (_, i) => ({
      x: pool.pos[i * 4],
      radius: pool.pos[i * 4 + 3],
      y: luminance([pool.color[i * 3], pool.color[i * 3 + 1], pool.color[i * 3 + 2]]),
    }))
  const lit = () =>
    slots()
      .filter((each) => each.y > 0.001)
      .map((each) => each.x)
      .sort((a, b) => a - b)
  return { pool, slots, lit }
}

describe('점광 풀', () => {
  test.each(['low', 'medium', 'high'] as const)('%s의 칸 수를 넘지 않고 순위마다 나눈다', (q) => {
    const { pool, slots } = setup(q)
    const all = [
      light(0, 'strike', 0, 'bell'),
      light(1, 'echoStake', 1),
      light(2, 'quench', 2, 'white'),
      light(3, 'boss', 3),
      light(4, 'boss', 4),
      ...Array.from({ length: 9 }, (_, i) => light(5 + i, 'ember', 5 + i)),
    ]
    pool.update(all, 0, 0, BELL, 1, 0, true)
    const on = slots().filter((each) => each.y > 0)
    expect(on).toHaveLength(POINT_COUNT[q])
    // 색이 달라도 밝기는 같다
    for (const each of on) expect(each.y).toBeCloseTo(1, 5)
    for (const each of slots().slice(POINT_COUNT[q]))
      expect(each).toMatchObject({ radius: 1, y: 0 })
  })

  test('불똥은 가까운 순으로 고르되 켜진 것은 1 m 가깝다고 친다', () => {
    const { pool, lit } = setup('medium')
    const embers = [2, 3, 4, 4.8].map((x, i) => light(i, 'ember', x))
    pool.update(embers, 0, 0, BELL, 1, 0, true)
    expect(lit()).toEqual([2, 3, 4])
    // 4까지 4 m, 4.8까지 3.4 m. 차이가 1 m보다 작아 그대로다
    pool.update(embers, 4.2, 0, BELL, 1, 1, false)
    pool.update(embers, 4.2, 0, BELL, 1, 1, false)
    expect(lit()).toHaveLength(3)
    pool.update(embers, 8, 0, BELL, 1, 1, false)
    pool.update(embers, 8, 0, BELL, 1, 1, false)
    expect(lit().at(-1)).toBeCloseTo(4.8, 5)
  })

  test('꺼지는 동안에는 부른 쪽이 객체를 고쳐 써도 마지막 자리에 머문다', () => {
    const { pool, slots } = setup('high')
    const shared = light(0, 'ember', 1)
    pool.update([shared], 0, 0, BELL, 1, 0, true)
    shared.x = 9
    pool.update([], 0, 0, BELL, 1, 0.05, false)
    expect(slots().find((each) => each.y > 0)?.x).toBe(1)
  })

  test('불똥은 0.1초에 걸쳐 켜지고 꺼진다', () => {
    const { pool, slots } = setup('high')
    const level = () => Math.max(...slots().map((each) => each.y))
    pool.update([light(0, 'ember', 1)], 0, 0, BELL, 1, 0.05, false)
    expect(level()).toBeCloseTo(0.5, 5)
    pool.update([light(0, 'ember', 1)], 0, 0, BELL, 1, 0.05, false)
    expect(level()).toBeCloseTo(1, 5)
    pool.update([], 0, 0, BELL, 1, 0.05, false)
    expect(level()).toBeCloseTo(0.5, 5)
    pool.update([], 0, 0, BELL, 1, 0.05, false)
    expect(level()).toBe(0)
  })
})
