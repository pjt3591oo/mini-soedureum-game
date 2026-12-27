import { expect, test } from 'vitest'
import { createOrders } from './orders.ts'

const range = (name: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${name}${i}`)

test('같은 일을 두 번 맡기지 않고, 새로 바란 것이 남은 줄보다 먼저 간다', () => {
  const sent: string[] = []
  const orders = createOrders<string>(
    (name) => name,
    (name) => sent.push(name),
  )
  const shared = range('shared', 30)
  orders.want([...range('broad', 30), ...shared])
  const first = sent.length
  expect(first).toBeLessThan(30)
  // 메머리를 바꾼다
  orders.want([...range('pick', 5), ...shared])
  expect(sent.length).toBe(first)
  for (let i = 0; i < 5; i++) orders.answered()
  expect(sent.slice(first)).toEqual(range('pick', 5))
  // 되돌리면 맡기지 않은 것만 잇는다
  orders.want([...range('broad', 30), ...shared])
  for (let i = 0; i < 100; i++) orders.answered()
  expect(new Set(sent).size).toBe(sent.length)
  expect([...sent].sort()).toEqual([...range('broad', 30), ...range('pick', 5), ...shared].sort())
})
