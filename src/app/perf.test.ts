import { expect, test } from 'vitest'
import { createPerfRecorder } from './perf.ts'

test('take는 앞 구간을 돌려주고 새 구간을 연다', () => {
  const perf = createPerfRecorder()
  perf.frame(8, 1)
  perf.frame(9, 2)
  perf.simStep(0.5)
  expect(perf.take()).toEqual({ frames: [8, 9], cpu: [1, 2], sim: [0.5] })
  expect(perf.take()).toEqual({ frames: [], cpu: [], sim: [] })
})

test('꺼내지 않아도 끝없이 쌓이지 않고 두 값의 짝이 맞는다', () => {
  const perf = createPerfRecorder()
  for (let i = 0; i < 150_000; i++) perf.frame(i, i)
  const { frames, cpu } = perf.take()
  expect(frames.length).toBeLessThan(60_000)
  expect(frames.at(-1)).toBe(149_999)
  expect(cpu).toEqual(frames)
})
