// 새 적과 보스와 굴의 효과(02의 9.7·10.5·10.6절). 입자의 양과 고리 예고의 안쪽 반경을 본다.
import { expect, test, vi } from 'vitest'
import type { SimEvent } from '../../shared/types.ts'
import type { EnemyView, HazardView } from '../../sim/view.ts'
import { pickTelegraphs } from '../light/shapes.ts'
import type { RenderView } from '../types.ts'
import { leakFoes, playDelve, strikeDelve } from './delvePuffs.ts'
import { writeInner } from './ringTelegraphs.ts'

const view = { player: { x: 0, z: 0 } } as RenderView
const event = (type: string, more: object = {}) =>
  ({ type, tick: 100, x: 2, z: 0, facing: 0, ...more }) as unknown as SimEvent
function setup() {
  const burst = vi.fn()
  const push = vi.fn()
  return { burst, push, tools: { burst, push, ripple: vi.fn(), heightAt: () => 0 } }
}
const total = (burst: ReturnType<typeof vi.fn>) =>
  burst.mock.calls.reduce((sum, call) => sum + (call[6] as number), 0)

test('이어진 터짐은 크게 자라지만 입자가 끝없이 늘지 않는다', () => {
  const amount = (chain: number) => {
    const { burst, tools } = setup()
    expect(playDelve(event('sparkPopped', { radius: 2.6, chain, hits: 1 }), view, tools)).toBe(true)
    return total(burst)
  }
  expect(amount(7)).toBeGreaterThan(amount(1))
  expect(amount(40)).toBe(amount(7))
  expect(amount(40)).toBeLessThan(70)
})

test('멀리서 난 충격은 화면을 밀지 않는다', () => {
  const near = setup()
  playDelve(event('bossOpened', { boss: 'boss.anvilBack', ticks: 146 }), view, near.tools)
  expect(near.push.mock.calls[0][2]).toBeGreaterThan(0.5)
  const far = setup()
  playDelve(event('bossOpened', { boss: 'boss.anvilBack', ticks: 146, x: 40 }), view, far.tools)
  expect(far.push.mock.calls[0][2]).toBe(0)
})

test('고리의 판정은 빈 안쪽에 아무것도 뿌리지 않는다', () => {
  const { burst, tools } = setup()
  const struck = event('attackStruck', {
    ...{ attack: 'attack.anvilRing', ground: true, hit: false, x: 0, inner: 7 },
    shape: { kind: 'circle', radius: 11 },
  })
  expect(strikeDelve(struck as Extract<SimEvent, { type: 'attackStruck' }>, tools)).toBe(true)
  for (const [, , x, , z, radius] of burst.mock.calls as number[][]) {
    expect(Math.hypot(x, z) - radius).toBeGreaterThanOrEqual(7)
  }
})

test('떼가 다 달궈져도 한 틱에 새는 몸은 열까지다', () => {
  const burst = vi.fn()
  const enemies = Array.from({ length: 80 }, (_, i) => ({
    ...{ alive: true, frozen: false, id: 'enemy.shambler', motion: 'attack.cartCharge.strike' },
    ...{ facing: 0, x: 0.1 * i, z: 0, kindled: true },
  })) as unknown as EnemyView[]
  leakFoes(enemies, { x: 0, z: 0 }, 60, () => 0, burst)
  expect(burst.mock.calls.length).toBeGreaterThan(0)
  expect(burst.mock.calls.length).toBeLessThanOrEqual(20)
})

test('가운데가 같은 두 고리에 저마다의 안쪽 반경을 적고 다른 예고는 0으로 둔다', () => {
  const ring = (inner: number | undefined, radius: number) =>
    ({
      ...{ alive: true, ground: true, x: 10.3, z: 4.7, facing: 0, elapsed: 5, total: 40, inner },
      shape: { kind: 'circle', radius },
    }) as unknown as HazardView
  const hazards = [ring(3.4, 7), ring(7, 11), ring(undefined, 2)]
  const [a, b] = [new Float32Array(64), new Float32Array(64).fill(9)]
  const count = pickTelegraphs(hazards, 0, 0, a, b)
  writeInner(hazards, a, b, count)
  expect([b[3], b[7], b[11]].map((value) => Math.round(10 * value) / 10)).toEqual([3.4, 7, 0])
})

test('찌끼게의 웅덩이는 끓어오를 때까지 거품이 일고 다른 예고에는 손대지 않는다', () => {
  const shape = { kind: 'circle', radius: 1.4 }
  const spill = setup()
  const started = event('telegraphStarted', { attack: 'foe.slagPuddle', shape, ticks: 60 })
  expect(playDelve(started, view, spill.tools)).toBe(true)
  const ticks = spill.burst.mock.calls.map((call) => call[1] as number)
  expect(Math.max(...ticks)).toBeGreaterThan(145)
  expect(Math.max(...ticks)).toBeLessThan(160)
  expect(total(spill.burst)).toBeLessThan(40)
  const other = setup()
  const plain = event('telegraphStarted', { attack: 'attack.mudStomp', shape, ticks: 44 })
  expect(playDelve(plain, view, other.tools)).toBe(false)
  expect(other.burst).not.toHaveBeenCalled()
})

test('지역의 적이 친 자리는 제 재료로 튄다', () => {
  const kinds = (attack: string, shape: object, more: object = {}) => {
    const { burst, tools } = setup()
    const struck = event('attackStruck', { attack, shape, ground: true, ...more })
    expect(strikeDelve(struck as never, tools)).toBe(true)
    expect(total(burst)).toBeLessThan(90)
    return new Set(burst.mock.calls.map((call) => call[0]))
  }
  expect(kinds('attack.logToss', { kind: 'circle', radius: 1.5 })).toContain('flame')
  expect(kinds('attack.mudStomp', { kind: 'circle', radius: 1.3 })).not.toContain('spark')
  const frost = kinds('attack.frostRing', { kind: 'circle', radius: 3.2 }, { inner: 1.4 })
  expect([...frost].sort()).toEqual(['ash', 'steam'])
})
