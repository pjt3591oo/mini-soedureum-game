import { expect, test } from 'vitest'
import { moveFocus } from './focus.ts'

/** 가로 묶음 A(3장, 가운데를 골랐다)와 B(3장, 고른 것이 없다), 그 아래의 단추 둘 */
const buttons = ['A0', 'A1*', 'A2', 'B0', 'B1', 'B2', 'go', 'back'].map((name) => ({
  name,
  closest: () => (/^[AB]/.test(name) ? name[0] : null),
  getAttribute: () => String(name.endsWith('*')),
})) as unknown as (HTMLButtonElement & { name: string })[]
const from = (at: number, code: string, step: number) =>
  buttons.indexOf(moveFocus(buttons, at, code, step) as (typeof buttons)[number])

test.each([
  ['위로 가면 묶음에서 고른 것에 닿는다', 3, 'ArrowUp', -1, 1],
  ['고른 것이 없으면 첫 장이다', 6, 'ArrowUp', -1, 3],
  ['아래로 가면 묶음을 건넌다', 0, 'KeyS', 1, 3],
  ['묶음의 끝에서 단추로 나간다', 4, 'ArrowDown', 1, 6],
  ['좌우는 묶음 안에서 돈다', 2, 'KeyD', 1, 0],
  ['좌우는 묶음 안에서 거꾸로도 돈다', 3, 'ArrowLeft', -1, 5],
  ['묶음 밖의 좌우는 앞뒤다', 6, 'ArrowRight', 1, 7],
  ['Tab은 모두 거친다', 0, 'Tab', 1, 1],
  ['포커스가 없으면 처음이다', -1, 'ArrowDown', 1, 0],
] as const)('%s', (_, at, code, step, to) => {
  expect(from(at, code, step)).toBe(to)
})
