// 부서지는 재료와 맞은 수의 소리(02의 15.2절). 새 버퍼를 만들지 않고, 떼가 죽어도 목소리 자리를 다 먹지 않는다.
import { expect, test } from 'vitest'
import { playVariants, variantKey } from '../data/soundCues.ts'
import type { SimEvent } from '../shared/types.ts'
import { createBreakReader, FOE_STUFF } from './breakSounds.ts'

const event = (type: string, more: object = {}) =>
  ({ type, tick: 10, x: 0, z: 0, facing: 0, ...more }) as unknown as SimEvent
const died = (id: string, more: object = {}) =>
  event('enemyDied', { id, medium: 'ash', source: 'light', ...more })
const hits = (count: number, more: object = {}) =>
  Array.from({ length: count }, () => event('hitLanded', { source: 'heavy', ...more }))
const keys = (events: readonly SimEvent[], read = createBreakReader()) =>
  read(events).map(({ variant }) => variantKey(variant))

const ONE_EACH = [
  ...['shambler', 'charHound', 'mudHopper', 'frostBell', 'galeKite', 'logThrower'],
].map((name) => `enemy.${name}`)

test('여섯 재료가 저마다 다르게 울리고, 모두 이미 만드는 파형이다', () => {
  expect(new Set(ONE_EACH.map((id) => FOE_STUFF[id as keyof typeof FOE_STUFF])).size).toBe(6)
  const read = (id: string) =>
    createBreakReader()([died(id)]).map(({ variant, rate }) => `${variantKey(variant)}@${rate}`)
  expect(new Set(ONE_EACH.map((id) => read(id).join())).size).toBe(6)
  const made = new Set(playVariants('head.broad', 'job.quencher').map(variantKey))
  const all = [
    ...ONE_EACH.map((id) => died(id)),
    ...[true, false].map((wall) => event('bodyLanded', { id: 'enemy.lump', wall, hits: 0 })),
    event('bodyFlung', { id: 'enemy.lump' }),
    event('hitLanded', { source: 'field', byBody: true }),
  ]
  for (const each of all) for (const key of keys([each])) expect(made, key).toContain(key)
  for (const count of [4, 16]) {
    for (const key of keys(hits(count))) expect(made, key).toContain(key)
  }
})

test('떼가 한 번에 죽으면 재료마다 하나로 모여 더 크고 낮게 울린다', () => {
  const one = createBreakReader()([died('enemy.mudHopper')])
  const many = createBreakReader()(Array.from({ length: 30 }, () => died('enemy.mudHopper')))
  expect(many).toHaveLength(one.length)
  expect(many[0].gain).toBeGreaterThan(one[0].gain ?? 1)
  expect(many[0].rate).toBeLessThan(one[0].rate ?? 1)
  expect(keys(ONE_EACH.map((id) => died(id))).length).toBeLessThanOrEqual(4)
})

test('날아간 몸은 떨어진 자리에서 부서지는 소리를 낸다', () => {
  const flung = keys([died('enemy.frostBell', { flung: true }), event('bodyFlung')])
  expect(flung).toEqual(['cue.swoosh/heavy'])
  const landed = event('bodyLanded', { id: 'enemy.frostBell', wall: false, hits: 0 })
  expect(keys([landed]).length).toBeGreaterThan(1)
})

test('넷부터 낮은 층이 얹히고 많을수록 크고 낮다. 연타에는 되풀이하지 않는다', () => {
  expect(keys(hits(3))).toEqual([])
  expect(keys(hits(9, { source: 'field', byBody: true }))).toHaveLength(1)
  const [few] = createBreakReader()(hits(4))
  const [full] = createBreakReader()(hits(16))
  expect(full.gain).toBeGreaterThan(few.gain ?? 1)
  expect(full.rate).toBeLessThan(few.rate ?? 1)
  const read = createBreakReader()
  expect(keys(hits(8), read)).toHaveLength(1)
  expect(keys(hits(8, { tick: 18 }), read)).toEqual([])
  expect(keys(hits(8, { tick: 40 }), read)).toHaveLength(1)
})
