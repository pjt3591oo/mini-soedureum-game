import { expect, test } from 'vitest'
import type { GrowthData } from '../shared/growth.ts'
import type { SimEvent } from '../shared/types.ts'
import type { SimView } from '../sim/view.ts'
import { createGrowthBridge, readEffects, readFoe, readQuick } from './growthBridge.ts'

const effect = (id: string, over = {}) => ({
  ...{ id, left: 100, left01: 0.5, stacks: 1, harmful: false, amount: 1 },
  ...over,
})
const viewAt = (tick: number, growth: Partial<GrowthData> | null = {}) =>
  ({
    time: { tick },
    player: { healthMax: 100, skills: [] },
    enemies: [{ id: 'enemy.shambler', alive: true }],
    run: {
      ...{ level: 1, skills: [], rattles: [], bells: [], done: [], chests: [], wedgesDriven: 0 },
      ...{ bag: [], equipped: {} },
      growth: growth && {
        ...{ effects: [], goods: { 'good.salve': 2 }, goodCooldown01: 0, foe: null, worn: {} },
        ...{ quick: ['good.salve', null, null, null], points: { attribute: 0, skill: 0 } },
        ...{
          canRank: [],
          nextEngraving: null,
          stash: [],
          sheet: [],
          branches: {},
          attributes: {},
          ranks: {},
          marks: [],
        },
        ...growth,
      },
    },
  }) as unknown as SimView

test('상태는 뜨임, 이로운 것, 해로운 것의 차례로 놓고 방벽은 비율로 적는다', () => {
  const { hud, publish } = createGrowthBridge()
  const effects = [
    effect('ailment.burn', { harmful: true, stacks: 3 }),
    effect('boon.barrier', { amount: 25 }),
    effect('temper.hard'),
  ] as GrowthData['effects']
  publish(viewAt(0, { effects }), [])
  const shown = readEffects(hud.effects.value)
  expect(shown.map(({ id }) => id)).toEqual(['temper.hard', 'boon.barrier', 'ailment.burn'])
  expect(shown[2]).toEqual({ id: 'ailment.burn', left: 120, left01: 0.5, stacks: 3, harmful: true })
  expect(hud.barrier01.value).toBe(0.25)
  expect(readQuick(hud.quick.value ?? '')[0]).toEqual({ good: 'good.salve', count: 2 })
})

test('적에게 걸린 것이 없거나 쓰러졌으면 보이지 않는다', () => {
  const { hud, publish } = createGrowthBridge()
  const foe = {
    target: { index: 0, gen: 1 },
    effects: [{ id: 'mark.cracked', left: 9, stacks: 2 }],
  }
  publish(viewAt(0, { foe } as Partial<GrowthData>), [])
  expect(readFoe(hud.foe.value)).toEqual({
    ...{ enemy: 'enemy.shambler', effects: [{ id: 'mark.cracked', stacks: 2 }] },
  })
  publish(viewAt(1), [])
  expect(readFoe(hud.foe.value)).toBeNull()
})

test('해로운 상태의 뜻은 처음 한 번만 적는다', () => {
  const { hud, publish } = createGrowthBridge()
  const hit = [{ type: 'effectStarted', id: 'ailment.chill' }] as unknown as SimEvent[]
  publish(viewAt(0), hit)
  expect(hud.line.value).toEqual({ kind: 'ailment', id: 'ailment.chill' })
  publish(viewAt(60 * 7), [])
  expect(hud.line.value).toBeNull()
  publish(viewAt(60 * 8), hit)
  expect(hud.line.value).toBeNull()
})

test('연습장에는 상태 줄이 없다', () => {
  const { hud, publish } = createGrowthBridge()
  publish({ time: { tick: 0 }, player: {}, run: undefined } as unknown as SimView, [])
  expect([hud.on.value, hud.quick.value]).toEqual([false, null])
})
