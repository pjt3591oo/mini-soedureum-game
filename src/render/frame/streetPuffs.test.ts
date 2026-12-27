// 가라앉은 거리의 효과(02의 9.9·10.8절). 고리의 먼지가 판정한 띠에만 서는지와 등불의 빛을 본다.
import { expect, test, vi } from 'vitest'
import type { SimEvent } from '../../shared/types.ts'
import type { PointLightRequest, RenderView } from '../types.ts'
import { leakStreet, strikeStreet } from './streetPuffs.ts'

type Struck = Extract<SimEvent, { type: 'attackStruck' }>
const struck = (more: object) =>
  ({ type: 'attackStruck', tick: 100, x: 0, z: 0, facing: 0, ...more }) as unknown as Struck

test('박자 고리의 먼지는 판정한 띠를 벗어나지 않는다', () => {
  const burst = vi.fn()
  const tools = { burst, push: vi.fn(), ripple: vi.fn(), heightAt: () => 0 }
  const ring = struck({
    ...{ attack: 'attack.tollRing', ground: true, inner: 4.5 },
    shape: { kind: 'circle', radius: 8.5 },
  })
  expect(strikeStreet(ring, tools, { x: 0, z: 0 })).toBe(true)
  expect(burst).toHaveBeenCalled()
  for (const [, , x, , z, radius] of burst.mock.calls) {
    const far = Math.hypot(x, z)
    expect(far - radius).toBeGreaterThanOrEqual(4.5)
    expect(far + radius).toBeLessThanOrEqual(8.5)
  }
})

test('깨진 등불과 숨은 등지기는 빛을 내지 않고, 빛의 수에 끝이 있다', () => {
  const bearer = (more: object) => ({
    ...{ id: 'enemy.lampBearer', alive: true, hidden: false, x: 2, z: 0, facing: 0 },
    ...{ lamp: 'lit', ...more },
  })
  const shine = (enemies: object[]) => {
    const lights: PointLightRequest[] = []
    const view = { enemies, player: { x: 0, z: 0 } } as unknown as RenderView
    leakStreet(view, 100, () => 0, vi.fn(), lights)
    return lights.length
  }
  expect(shine([bearer({})])).toBe(1)
  expect(shine([bearer({ lamp: 'broken' }), bearer({ hidden: true })])).toBe(0)
  expect(shine(Array.from({ length: 30 }, () => bearer({})))).toBe(10)
})
