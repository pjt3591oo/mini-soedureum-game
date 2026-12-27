import { expect, test } from 'vitest'
import { createFlashClock } from './flashClock.ts'

const levels = (interval: number, ticks: number) => {
  const clock = createFlashClock()
  return Array.from({ length: ticks }, (_, tick) => {
    if (tick % interval === 0) clock.hit(tick)
    return clock.level(tick)
  })
}

test.each(Array.from({ length: 24 }, (_, i) => i + 10))(
  '적중 간격 %i틱에서 밝기가 오르는 횟수는 어느 60틱에도 2회 이하다. 하나는 시계 밖의 빛의 몫이다',
  (interval) => {
    const all = levels(interval, 600)
    const rises = all.map((level, i) => (i === 0 ? level > 0 : level > all[i - 1] + 1e-9))
    for (let from = 0; from + 60 <= all.length; from++) {
      expect(rises.slice(from, from + 60).filter(Boolean).length).toBeLessThanOrEqual(2)
    }
  },
)

test('담금이 쓴 한 번도 60틱의 둘에 들고, 켜져 있던 빛을 다시 밝히지 않는다', () => {
  const clock = createFlashClock()
  expect(clock.hit(0)).toBe(true)
  expect(clock.hit(15)).toBe(false)
  clock.spend(30)
  expect(clock.level(31)).toBe(0.8)
  expect(clock.hit(45)).toBe(false)
  expect(clock.hit(59)).toBe(false)
  expect(clock.hit(61)).toBe(true)
})

test('적중과 바람이 어떻게 섞여도 허락은 60틱에 두 번이다', () => {
  for (const gap of [3, 7, 8, 11, 17, 23, 29, 31]) {
    const clock = createFlashClock()
    const lit: number[] = []
    for (let tick = 0; tick < 1200; tick += gap) {
      const isLit = tick % 2 === 0 ? clock.hit(tick) : clock.claim(tick)
      if (isLit) lit.push(tick)
    }
    for (const from of lit) {
      expect(lit.filter((tick) => tick >= from && tick < from + 60).length).toBeLessThanOrEqual(2)
    }
  }
})

test('꺼지기 시작한 빛은 허락받지 못한 적중에 되살아나지 않는다', () => {
  const clock = createFlashClock()
  clock.hit(0)
  // 담금이 막 한 번을 써서 다음 적중은 거절된다
  clock.spend(40)
  const all = Array.from({ length: 90 }, (_, tick) => {
    if (tick === 52) expect(clock.hit(tick)).toBe(false)
    return clock.level(tick)
  })
  expect(all[52]).toBeLessThan(0.8)
  for (let tick = 1; tick < 90; tick++) expect(all[tick]).toBeLessThanOrEqual(all[tick - 1])
})

test('쉬지 않고 때리면 꺼졌다 켜지지 않는다', () => {
  for (const interval of [18, 24, 33, 44]) {
    expect(Math.min(...levels(interval, 600))).toBe(0.8)
  }
})

test('한 대만 때리면 5틱 뒤 80%가 되고 90틱에 꺼진다', () => {
  const all = levels(1000, 100)
  expect(all[4]).toBe(1)
  expect(all[5]).toBe(0.8)
  expect(all[44]).toBe(0.8)
  expect(all[89]).toBeGreaterThan(0)
  expect(all[90]).toBe(0)
})
