import { expect, test } from 'vitest'
import { createKick } from './kick.ts'

const out = { x: 0, z: 0 }

test('때린 쪽으로 정한 거리만큼 한 번 밀렸다가 돌아온다', () => {
  const kick = createKick(1)
  kick.add(100, 1, 0, 0.15)
  const xs = Array.from({ length: 36 }, (_, i) => {
    kick.offset(100 + i, out)
    return out.x
  })
  expect(xs[0]).toBe(0)
  expect(Math.max(...xs)).toBeGreaterThan(0.14)
  expect(Math.max(...xs)).toBeLessThanOrEqual(0.15)
  expect(Math.min(...xs)).toBe(0)
  expect(xs[35]).toBe(0)
})

test('한 틱에 거리의 8분의 1보다 많이 밀지 않는다', () => {
  const kick = createKick(1)
  kick.add(100, 1, 0, 0.1)
  let before = 0
  for (let tick = 100; tick < 136; tick++) {
    kick.offset(tick, out)
    expect(Math.abs(out.x - before)).toBeLessThanOrEqual(0.0125 + 1e-9)
    before = out.x
  }
})

test('겹쳐도 0.4 m를 넘지 않고, 설정이 0이면 움직이지 않는다', () => {
  const kick = createKick(1)
  for (let i = 0; i < 6; i++) kick.add(100, 0, 1, 0.4)
  kick.offset(108, out)
  expect(out.z).toBeCloseTo(0.4)
  const still = createKick(0)
  still.add(100, 0, 1, 0.4)
  still.offset(102.5, out)
  expect(Math.abs(out.z)).toBe(0)
})
