import { expect, test } from 'vitest'
import { type Direction, nearestBox } from './nearFocus.ts'

const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
})
/** 왼쪽에 낀 장비 셋(0~2), 가운데에 가방 2×2(3~6), 오른쪽 아래에 단추 둘(7, 8), 맨 아래에 닫기(9) */
const BOXES = [
  ...[0, 100, 200].map((top) => box(0, top, 80, 80)),
  ...[0, 88].flatMap((top) => [300, 388].map((left) => box(left, top, 80, 80))),
  ...[300, 350].map((top) => box(500, top, 200, 40)),
  box(300, 420, 200, 40),
]

test.each<[string, number, Direction, number]>([
  ['줄 안에서 옆으로', 3, 'right', 4],
  ['열을 지키며 아래로', 4, 'down', 6],
  ['열을 지키며 위로', 6, 'up', 4],
  ['낀 장비에서 가방으로', 0, 'right', 3],
  ['가방에서 낀 장비로', 5, 'left', 1],
  ['가방의 끝에서 단추로', 6, 'right', 7],
  ['단추 사이', 7, 'down', 8],
  ['맨 아래로', 5, 'down', 9],
  ['갈 데가 없으면 제자리다', 0, 'left', 0],
  ['포커스가 없으면 처음이다', -1, 'down', 0],
])('%s', (_, at, direction, to) => {
  expect(nearestBox(BOXES, at, direction)).toBe(to)
})

test('어디서든 방향키만으로 모든 칸에 닿는다', () => {
  for (const start of BOXES.keys()) {
    const seen = new Set([start])
    for (const at of seen) {
      for (const direction of ['up', 'down', 'left', 'right'] as const) {
        seen.add(nearestBox(BOXES, at, direction))
      }
    }
    expect(seen.size).toBe(BOXES.length)
  }
})

test('칸이 없으면 -1이다', () => {
  expect(nearestBox([], -1, 'up')).toBe(-1)
})
