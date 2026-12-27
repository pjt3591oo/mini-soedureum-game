import { expect, test } from 'vitest'
import { BREAK_TICKS, SHARDS, shardAt } from './mouthBreak.ts'

test('조각은 막은 자리에서 떨어져 앞에 눕고 땅속으로 꺼진다', () => {
  SHARDS.forEach(({ at, size }, i) => {
    expect(shardAt(i, 0)).toEqual([...at, 0])
    let last = shardAt(i, 0)
    for (let tick = 1; tick <= BREAK_TICKS; tick++) {
      const now = shardAt(i, tick)
      expect(now[1]).toBeLessThanOrEqual(last[1] + 1e-9)
      expect(now[2]).toBeGreaterThanOrEqual(last[2] - 1e-9)
      last = now
    }
    // 누울 때는 납작하다
    expect(Math.abs(Math.cos(last[3]))).toBeLessThan(1e-6)
    expect(last[1]).toBeLessThan(-0.3 * size)
  })
})
