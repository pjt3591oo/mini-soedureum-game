import { expect, test } from 'vitest'
import { stakeVisuals } from '../actors/rigs/skillProps.ts'
import type { RenderView } from '../types.ts'
import { branchIn } from './skillMarks.ts'

const run = (rank: number, branch?: 'a' | 'b' | 'c') =>
  ({
    growth: {
      ranks: { 'skill.pinNail': rank },
      branches: branch ? { 'skill.pinNail': branch } : {},
    },
  }) as unknown as RenderView['run']

test('갈래의 모습은 2단계에서 고른 뒤에만 나온다', () => {
  expect(branchIn(undefined, 'skill.pinNail')).toBe(0)
  expect(branchIn(run(1, 'a'), 'skill.pinNail')).toBe(0)
  expect(branchIn(run(2), 'skill.pinNail')).toBe(0)
  expect(branchIn(run(2, 'a'), 'skill.pinNail')).toBe(1)
  expect(branchIn(run(2, 'b'), 'skill.pinNail')).toBe(2)
  expect(branchIn(run(2, 'c'), 'skill.pinNail')).toBe(3)
  // 갈래의 번호마다 말뚝의 모습이 있다
  expect(stakeVisuals).toHaveLength(4)
})
