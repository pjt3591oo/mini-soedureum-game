import { expect, test } from 'vitest'
import { createTread, TREAD_SIZE, TREAD_SPAN } from './tread.ts'

const at = (data: Uint8Array, x: number, z: number) => {
  const cell = (v: number) => Math.floor((v / TREAD_SPAN) * TREAD_SIZE) & (TREAD_SIZE - 1)
  return data[cell(z) * TREAD_SIZE + cell(x)]
}

test('선 자리의 둘레만 눕고, 떠나면 천천히 일어선다', () => {
  const tread = createTread()
  tread.add(395.2, 797.1, 0.5)
  tread.finish(0.016, true)
  expect(at(tread.data, 395.2, 797.1)).toBe(255)
  expect(at(tread.data, 396, 797.1)).toBeGreaterThan(200)
  expect(at(tread.data, 398, 797.1)).toBe(0)
  tread.finish(0.1, false)
  expect(at(tread.data, 395.2, 797.1)).toBeGreaterThan(200)
  for (let i = 0; i < 20; i++) tread.finish(0.1, false)
  expect(tread.data.every((each) => each === 0)).toBe(true)
})

test('원점 너머의 자리도 바르게 접힌다', () => {
  const tread = createTread()
  tread.add(-0.2, 0.1, 0.4)
  tread.finish(0, true)
  expect(at(tread.data, -0.2, 0.1)).toBe(255)
  expect(at(tread.data, 16, 16)).toBe(0)
})
