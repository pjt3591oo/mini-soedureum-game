import { expect, test } from 'vitest'
import { Pool } from './pools.ts'

const createPool = (capacity: number) =>
  new Pool(capacity, () => ({ alive: false, gen: 0, value: 0 }))

test('가장 작은 번호의 빈 칸부터 채우고, 가득 차면 -1이다', () => {
  const pool = createPool(3)
  expect([pool.acquire(), pool.acquire(), pool.acquire(), pool.acquire()]).toEqual([0, 1, 2, -1])
  pool.release(2)
  pool.release(0)
  expect([pool.acquire(), pool.acquire(), pool.acquire()]).toEqual([0, 2, -1])
})

test('사라진 개체의 참조는 칸을 다시 써도 살아나지 않는다', () => {
  const pool = createPool(1)
  const refTo = (index: number) => ({ index, gen: pool.items[index]?.gen ?? -1 })
  const old = refTo(pool.acquire())
  expect(pool.get(old)).toBe(pool.items[0])
  pool.release(0)
  expect(pool.get(old)).toBeNull()
  const reused = refTo(pool.acquire())
  expect(pool.get(old)).toBeNull()
  expect(pool.get(reused)).toBe(pool.items[0])
})

test('칸의 객체를 새로 만들지 않는다', () => {
  const pool = createPool(1)
  const [item] = pool.items
  pool.release(pool.acquire())
  pool.acquire()
  expect(pool.items[0]).toBe(item)
})
