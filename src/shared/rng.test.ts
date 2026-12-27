import { describe, expect, test } from 'vitest'
import {
  createAiRng,
  createFxRng,
  createLootRng,
  createRng,
  createWorldRng,
  nextFloat,
  nextInt,
  nextUint32,
  type RngState,
} from './rng.ts'

const take = (rng: RngState, count = 8) => Array.from({ length: count }, () => nextUint32(rng))

describe('생성기', () => {
  test('xoshiro128**의 정의대로 첫 값들을 낸다', () => {
    // 상태 (1, 2, 3, 4)에서 손으로 따라간 값. 첫 값은 rotl(2 × 5, 7) × 9 = 11520
    expect(take({ a: 1, b: 2, c: 3, d: 4 }, 3)).toEqual([11520, 0, 5927040])
  })

  test('상태를 복사하면 같은 자리에서 이어진다', () => {
    const rng = createRng(7)
    take(rng, 100)
    const saved = JSON.parse(JSON.stringify(rng)) as RngState
    expect(take(saved)).toEqual(take(rng))
  })

  test('값이 범위 안에 있고 고르게 나온다', () => {
    const rng = createRng(1)
    const counts = new Array<number>(10).fill(0)
    for (let i = 0; i < 100_000; i++) {
      const value = nextInt(rng, 10)
      counts[value] = (counts[value] ?? 0) + 1
    }
    expect(counts).toHaveLength(10)
    for (const count of counts) expect(Math.abs(count - 10_000)).toBeLessThan(500)

    for (let i = 0; i < 10_000; i++) {
      const value = nextFloat(rng)
      expect(value >= 0 && value < 1).toBe(true)
    }
  })
})

describe('스트림 넷', () => {
  test('같은 시드로 만들면 같고, 스트림끼리는 다르다', () => {
    const create = [
      () => createWorldRng(3, 'props'),
      () => createLootRng(3),
      () => createAiRng(3, 0),
      () => createFxRng(3),
    ]
    for (const each of create) expect(take(each())).toEqual(take(each()))
    expect(new Set(create.map((each) => take(each()).join())).size).toBe(4)
  })

  test('월드 스트림은 청크와 용도마다 다르다', () => {
    const streams = [
      createWorldRng(0, 'props'),
      createWorldRng(1, 'props'),
      createWorldRng(0, 'packs'),
    ]
    expect(new Set(streams.map((rng) => take(rng).join())).size).toBe(3)
  })

  test('ai 스트림은 불러온 플레이 틱마다 다르다', () => {
    expect(take(createAiRng(3, 0))).not.toEqual(take(createAiRng(3, 1)))
  })
})
