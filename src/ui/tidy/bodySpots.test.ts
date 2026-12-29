import { expect, test } from 'vitest'
import { GEAR_SLOT_IDS } from '../../data/gearExtra.ts'
import { bodyView, HEAD_TO_FOOT } from './bodySpots.ts'

const camera = { x: 10, z: 5, distance: 20 }
const frames = [
  { width: 1280, height: 720 },
  { width: 1280, height: 800 },
  { width: 1536, height: 720 },
]
const look = (facing: number, frame = frames[0]) => bodyView({ x: 10, z: 5, facing }, camera, frame)

test('보이는 차례는 부위를 하나도 빠뜨리지 않고 두건에서 장화로 간다', () => {
  expect([...HEAD_TO_FOOT].sort()).toEqual([...GEAR_SLOT_IDS].sort())
  expect(HEAD_TO_FOOT[0]).toBe('slot.hood')
  expect(HEAD_TO_FOOT.at(-1)).toBe('slot.boots')
})

test('무기는 그 손이 보이는 쪽에 놓이고 장갑은 다른 쪽에 놓인다', () => {
  // 화면 위(북동)를 보면 등이 보여 오른손이 오른쪽이다
  const back = look(-Math.PI / 4)
  const front = look((Math.PI * 3) / 4)
  expect(back.flipped).toBe(false)
  expect(front.flipped).toBe(true)
  for (const { place, width } of [back, front]) {
    const side = Math.sign(place['slot.head'].x - width / 2)
    expect(Math.sign(place['slot.tongGloves'].x - width / 2)).toBe(-side)
  }
})

test('자리끼리 겹치지 않고 판을 넘지 않는다', () => {
  // 그림 72px와 글 두 줄
  const [wide, high] = [140, 112]
  for (const frame of frames) {
    const { place, width, height } = look(0, frame)
    const boxes = Object.values(place)
    for (const [i, a] of boxes.entries()) {
      expect(a.x - wide / 2).toBeGreaterThanOrEqual(0)
      expect(a.x + wide / 2).toBeLessThanOrEqual(width)
      expect(a.y + high).toBeLessThanOrEqual(height)
      for (const b of boxes.slice(i + 1)) {
        expect(Math.abs(a.x - b.x) >= wide || Math.abs(a.y - b.y) >= high).toBe(true)
      }
    }
  }
})

test('부위는 몸에서처럼 머리가 위, 발이 아래다', () => {
  for (const facing of [0, 1, 2, 3, 4, 5]) {
    const { part } = look(facing)
    expect(part['slot.hood'].y).toBeLessThan(part['slot.apron'].y)
    expect(part['slot.apron'].y).toBeLessThan(part['slot.boots'].y)
  }
})
