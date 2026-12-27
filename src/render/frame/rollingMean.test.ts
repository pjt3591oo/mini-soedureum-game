import { expect, test } from 'vitest'
import { createRollingMean } from './rollingMean.ts'

test('최근 것만 평균한다', () => {
  const mean = createRollingMean(4)
  expect(mean.value()).toBeNull()
  mean.add(10)
  expect(mean.value()).toBe(10)
  for (const each of [0, 0, 0.1, 0.1]) mean.add(each)
  expect(mean.value()).toBeCloseTo(0.05, 9)
})
