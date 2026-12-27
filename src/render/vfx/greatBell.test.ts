import { expect, test } from 'vitest'
import type { RenderView } from '../types.ts'
import { bellHeats } from './greatBell.ts'

const see = (bellPlates: number[] | undefined, ending: unknown = null) =>
  bellHeats({ world: { facilities: { bellPlates } }, ending } as unknown as RenderView)

test('종의 열기는 여섯 종판의 평균이고 백열에 닿은 종판만 굳는다', () => {
  const { heats, full } = see([1, 0.5, 0, 0, 0, 0.3])
  expect(heats.slice(0, 6)).toEqual([1, 0.5, 0, 0, 0, 0.3])
  expect(heats[6]).toBeCloseTo(0.3)
  expect(full).toEqual([true, false, false, false, false, false, false])
  expect(see(undefined).heats).toEqual([0, 0, 0, 0, 0, 0, 0])
})

test('범위를 벗어난 값은 0과 1에서 멈춘다', () => {
  expect(see([3, -1, 0, 0, 0, 0]).heats.slice(0, 2)).toEqual([1, 0])
})

test('엔딩에서는 백열로 섰다가 담그는 동안 식고, 치기 전에 다 꺼진다', () => {
  const at = (step: string, step01: number) => see(undefined, { step, step01 }).heats[6]
  expect(at('quench', 0)).toBe(1)
  expect(at('quenching', 0.25)).toBeCloseTo(0.75)
  for (const step of ['strike', 'striking', 'cracking', 'done']) expect(at(step, 0.5)).toBe(0)
})
