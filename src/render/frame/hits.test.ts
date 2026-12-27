import { describe, expect, test } from 'vitest'
import { createHits } from './hits.ts'

const flat = () => 0

describe('적중이 남기는 빛', () => {
  test('흰색은 60 ms 동안 45%, 그 뒤 6%이고 시계와 함께 꺼진다', () => {
    const hits = createHits(1)
    hits.land(100, 0, 0, 3, 1)
    expect(hits.white(3, 1, 100)).toBe(0.45)
    expect(hits.white(3, 1, 103.5)).toBe(0.45)
    expect(hits.white(3, 1, 104)).toBe(0.06)
    expect(hits.white(3, 1, 167.5)).toBeCloseTo(0.03, 6)
    expect(hits.white(3, 1, 190)).toBe(0)
    // 다른 적, 그 칸을 이어받은 적
    expect(hits.white(2, 1, 100)).toBe(0)
    expect(hits.white(3, 2, 100)).toBe(0)
  })

  test('유지 중의 적중은 6%만 준다', () => {
    const hits = createHits(1)
    hits.land(100, 0, 0, 0, 0)
    hits.land(110, 0, 0, 1, 0)
    expect(hits.white(1, 0, 110)).toBe(0.06)
    expect(hits.white(0, 0, 110)).toBe(0.06)
  })

  test('최대 밝기를 허락한 틱의 적중에만 참을 준다', () => {
    const hits = createHits(1)
    // 한 번에 둘을 맞힌 것은 섬광 하나다
    expect(hits.land(100, 0, 0, 0, 0)).toBe(true)
    expect(hits.land(100, 1, 0, 1, 0)).toBe(true)
    expect(hits.land(117, 0, 0, 0, 0)).toBe(false)
    expect(hits.land(134, 0, 0, -1, 0)).toBe(true)
  })

  test('바람과 담금도 같은 시계에서 몫을 받는다. 담금은 몫이 없어도 한 번을 쓴다', () => {
    const hits = createHits(1)
    expect(hits.claim(100)).toBe(true)
    // 달군 울림쇠의 뒤따르는 고리
    expect(hits.claim(108)).toBe(false)
    expect(hits.quench(110)).toBe(false)
    expect(hits.land(150, 0, 0, 0, 0)).toBe(false)
    expect(hits.land(165, 0, 0, 0, 0)).toBe(true)
    // 적중이 켠 틱의 바람은 함께 켜진다
    expect(hits.claim(165)).toBe(true)
    expect(hits.quench(230)).toBe(true)
  })

  test('다 꺼진 뒤의 적중은 예전에 맞은 적을 밝히지 않는다', () => {
    const hits = createHits(1)
    hits.land(100, 0, 0, 0, 0)
    hits.land(200, 0, 0, 1, 0)
    expect(hits.white(0, 0, 200)).toBe(0)
  })

  test('광원은 1.4E0에서 시작해 새 자리로 14틱에 미끄러지고 세기 설정을 따른다', () => {
    const hits = createHits(0.5)
    expect(hits.light(99, flat)).toBeNull()
    hits.land(100, 1, 0, -1, 0)
    expect(hits.light(100, flat)).toMatchObject({ x: 1, intensity: 0.7 })
    hits.land(110, 3, 0, -1, 0)
    expect(hits.light(110, flat)).toMatchObject({ x: 1 })
    expect(hits.light(117, flat)?.x).toBeCloseTo(2, 6)
    expect(hits.light(124, flat)?.x).toBe(3)
    expect(hits.light(124, flat)?.intensity).toBeCloseTo(0.56, 6)
    expect(hits.light(200, flat)).toBeNull()
  })

  test('광원은 맞은 자리의 땅 위 1 m에 뜨고 객체를 새로 만들지 않는다', () => {
    const hits = createHits(1)
    hits.land(100, 1, 4, -1, 0)
    const first = hits.light(100, (x, z) => x + z)
    expect(first).toMatchObject({ x: 1, y: 6, z: 4 })
    expect(hits.light(101, () => 2)).toBe(first)
    expect(first?.y).toBe(3)
  })
})
