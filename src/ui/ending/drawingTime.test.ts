import { expect, test } from 'vitest'
import { ENDING_CHORD, SIDE_BELLS } from '../../data/bellNotes.ts'
import { GREAT_BELL } from '../../data/world/courtyardTerrain.ts'
import { fitOf } from './drawing.ts'
import { createRing, dawnOf, ENDING_TIMES, litBells } from './drawingTime.ts'

test('시간표는 소리의 화음과 같고 모두 16초다', () => {
  expect([ENDING_TIMES.out, ENDING_TIMES.swept]).toEqual([
    ENDING_CHORD.start,
    ENDING_CHORD.together,
  ])
  expect(ENDING_TIMES.dawned).toBe(16)
})

test('새벽빛은 0구 20%에서 9구 80%까지 고르게 오른다', () => {
  const steps = Array.from({ length: 10 }, (_, bells) => dawnOf(bells))
  expect([steps[0], steps[9]]).toEqual([0.2, 0.8])
  for (let i = 1; i < steps.length; i++) expect(steps[i] - steps[i - 1]).toBeCloseTo(0.6 / 9)
})

test('어느 종을 울렸든 고리가 지난 뒤에 제 음으로 켜지고, 고리는 골짜기 끝까지 간다', () => {
  for (let mask = 0; mask < 512; mask++) {
    const rung = SIDE_BELLS.filter((_, i) => mask & (1 << i)).map(({ poi }) => poi)
    const lit = litBells(rung)
    expect(lit.map(({ poi }) => poi)).toEqual(rung)
    const reach = createRing(GREAT_BELL, ENDING_TIMES, lit)
    for (const { at, seconds } of lit) {
      const far = Math.hypot(at.x - GREAT_BELL.x, at.z - GREAT_BELL.z)
      expect(reach(seconds)).toBeGreaterThanOrEqual(far - 1e-6)
    }
    expect(reach(ENDING_TIMES.out)).toBe(0)
    expect(reach(ENDING_TIMES.swept)).toBeGreaterThan(720)
  }
})

test('결과가 놓일 자리만큼 비켜도 도면은 화면 안에 남는다', () => {
  for (const [width, height] of [
    ...([
      [1280, 720],
      [1920, 1080],
      [1440, 900],
      [1024, 768],
      [2560, 1080],
    ] as const),
  ]) {
    const { across, slide } = fitOf(width, height)
    expect(across).toBeGreaterThan(height * 0.6)
    expect(width / 2 - slide - across / 2).toBeGreaterThanOrEqual(0)
  }
})
