import { describe, expect, test } from 'vitest'
import { createHush } from './hush.ts'

const FRAME = 1 / 60

describe('담그러 달려드는 동안의 종메 빛', () => {
  test('천천히 0.8까지 내려가고 끝나면 돌아온다', () => {
    const hush = createHush()
    hush.update(false, 0, true)
    expect(hush.level).toBe(1)
    hush.update(true, FRAME, false)
    expect(hush.level).toBeGreaterThan(0.96)
    for (let i = 0; i < 120; i++) hush.update(true, FRAME, false)
    expect(hush.level).toBeCloseTo(0.8, 4)
    hush.update(false, FRAME, false)
    expect(hush.level).toBeLessThan(0.82)
    for (let i = 0; i < 240; i++) hush.update(false, FRAME, false)
    expect(hush.level).toBeCloseTo(1, 3)
  })

  test('첫 프레임은 언제나 제 밝기다', () => {
    const hush = createHush()
    for (let i = 0; i < 60; i++) hush.update(true, FRAME, false)
    hush.update(true, 0, true)
    expect(hush.level).toBe(1)
  })
})
