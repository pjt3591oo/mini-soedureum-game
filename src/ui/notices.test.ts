import { expect, test } from 'vitest'
import { createNotices, NOTICE_GAP, NOTICE_MAX, NOTICE_SECONDS, type Notice } from './notices.ts'

const item: Notice = {
  kind: 'item',
  item: { slot: 'slot.apron', tier: 'blackIron', itemLevel: 1, affixes: [] },
}

test('한꺼번에 얻어도 하나씩 뜨고 넷을 넘지 않는다', () => {
  const notices = createNotices()
  for (let i = 0; i < 6; i++) notices.add(item)
  let before = 0
  let addedAt = Number.NEGATIVE_INFINITY
  let total = 0
  const keys = new Set<number>()
  for (let tick = 0; tick < 60 * 12; tick++) {
    const shown = notices.update(tick / 60)
    expect(shown.length).toBeLessThanOrEqual(NOTICE_MAX)
    for (const { key } of shown) {
      if (keys.has(key)) continue
      keys.add(key)
      total += 1
      expect(tick / 60 - addedAt).toBeGreaterThanOrEqual(NOTICE_GAP - 1e-9)
      addedAt = tick / 60
    }
    before = shown.length
  }
  expect(total).toBe(6)
  expect(before).toBe(0)
})

test('쇳조각은 떠 있는 줄에 더하고 시간을 다시 센다', () => {
  const notices = createNotices()
  notices.add({ kind: 'scrap', amount: 2 })
  notices.add({ kind: 'scrap', amount: 3 })
  expect(notices.update(0)).toMatchObject([{ kind: 'scrap', amount: 5 }])
  notices.add({ kind: 'scrap', amount: 4 })
  const again = notices.update(3)
  expect(again).toMatchObject([{ kind: 'scrap', amount: 9, key: 0 }])
  expect(notices.update(NOTICE_SECONDS + 1)).toBe(again)
  expect(notices.update(NOTICE_SECONDS + 3)).toEqual([])
})

test('바뀌지 않으면 같은 배열이다', () => {
  const notices = createNotices()
  expect(notices.update(0)).toBe(notices.update(1))
  notices.add(item)
  expect(notices.update(2)).toBe(notices.update(2.1))
})

test('같은 물건은 2초 안에 얻은 것만 합치고, 다른 물건은 따로 적는다', () => {
  const { add, update } = createNotices()
  add({ kind: 'good', id: 'material.charResin', amount: 1 })
  update(0)
  add({ kind: 'good', id: 'material.charResin', amount: 2 })
  add({ kind: 'good', id: 'good.salve', amount: 1 })
  expect(update(1)).toMatchObject([{ id: 'material.charResin', amount: 3 }])
  expect(update(2)).toHaveLength(2)
  add({ kind: 'good', id: 'good.salve', amount: 1 })
  expect(update(4.5)).toMatchObject([{ amount: 3 }, { amount: 1 }, { amount: 1 }])
})
