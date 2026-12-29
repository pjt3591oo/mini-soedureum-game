import { describe, expect, it } from 'vitest'
import { frameFor } from './frameSize.ts'

describe('정비 화면의 크기', () => {
  it('틀은 어떤 창에서도 창을 꼭 채운다', () => {
    for (const [wide, high] of [
      [1280, 720],
      [1600, 1000],
      [1920, 1080],
      [1024, 768],
      [2560, 1080],
    ]) {
      const { all, width, height } = frameFor(wide, high, 1)
      expect(width * all).toBeCloseTo(wide)
      expect(height * all).toBeCloseTo(high)
      expect(width).toBeGreaterThanOrEqual(1280 - 1e-6)
      expect(height).toBeGreaterThanOrEqual(720 - 1e-6)
    }
  })
  it('설정의 배율은 줄일 때만 듣는다', () => {
    expect(frameFor(1280, 720, 1.5)).toEqual(frameFor(1280, 720, 1))
    expect(frameFor(1280, 720, 0.8).width).toBeCloseTo(1600)
  })
})
