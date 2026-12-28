import { expect, test } from 'vitest'
import type { SimEvent } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { createFoeTrack } from './foeTrack.ts'

const at = (seconds: number, ...health: number[]) =>
  ({
    time: { tick: seconds * 60 },
    enemies: health.map((health01) => ({ alive: health01 > 0, gen: 1, health01 })),
  }) as unknown as SimView
const hit = (index: number, id = 'enemy.shambler', lethal = false) =>
  ({ type: 'hitLanded', id, lethal, target: { index, gen: 1 } }) as unknown as SimEvent

test('때리던 적을 잠깐 지키다가 새로 때린 적으로 옮긴다', () => {
  const track = createFoeTrack()
  expect(track(at(0, 0.5, 1), [])).toBeNull()
  expect(track(at(1, 0.5, 1), [hit(0)])).toEqual({ id: 'enemy.shambler', index: 0, health01: 0.5 })
  expect(track(at(1.2, 0.5, 0.9), [hit(1)])?.index).toBe(0)
  expect(track(at(2.5, 0.5, 0.8), [hit(1)])?.index).toBe(1)
})

test('쓰러진 적은 빈 막대로 잠깐 남고, 때리지 않으면 사라진다', () => {
  const track = createFoeTrack()
  expect(track(at(1, 0, 1), [hit(0, 'enemy.lump', true)])?.health01).toBe(0)
  expect(track(at(1.7, 0, 1), [])).toBeNull()
  expect(track(at(2, 0, 1), [hit(1)])?.index).toBe(1)
  expect(track(at(6.1, 0, 1), [])).toBeNull()
})

test('함께 맞았으면 살아남은 쪽을 보고, 도편수는 고르지 않는다', () => {
  const track = createFoeTrack()
  expect(track(at(1, 1), [hit(0, 'boss.charMother')])).toBeNull()
  expect(track(at(1, 0, 0.4), [hit(0, 'enemy.lump', true), hit(1)])?.index).toBe(1)
})
