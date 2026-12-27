import { expect, test, vi } from 'vitest'
import type { SimEvent } from '../../shared/types.ts'
import type { PointLightRequest, RenderSettings } from '../types.ts'
import type { Particles } from '../vfx/particles.ts'
import { forestPuffs } from './forestPuffs.ts'
import { createSwells, swellAt } from './swells.ts'

const fizzle: SimEvent = { type: 'fizzleBurst', tick: 100, x: 3, z: 4, radius: 4 }

const setUp = (hitFlash = 1) => {
  const gust = vi.fn()
  const swells = createSwells(
    { gust } as unknown as Particles,
    { hitFlash } as unknown as RenderSettings,
  )
  const lightAt = (now: number) => {
    const out: PointLightRequest[] = []
    swells.lights(now, out)
    return out[0]?.intensity ?? 0
  }
  return { swells, gust, lightAt }
}

test('헛김 폭발의 빛은 한 틱에 확 켜지지 않고 끝까지 꺼진다', () => {
  const { swells, lightAt } = setUp()
  expect(lightAt(100)).toBe(0)
  swells.start(fizzle, 0)
  let last = 0
  let most = 0
  for (let tick = 100; tick <= 190; tick++) {
    const now = lightAt(tick)
    expect(Math.abs(now - last)).toBeLessThan(0.08)
    most = Math.max(most, now)
    last = now
  }
  expect(most).toBeGreaterThan(0.7)
  expect(last).toBe(0)
})

test('쇳불 줄기와 김은 사건의 반경에서 멎는다', () => {
  const { swells, gust } = setUp()
  swells.start(fizzle, 2)
  expect(gust).toHaveBeenCalledWith({ tick: 100, x: 3, y: 2.45, z: 4 }, 0, 360, 4)
  const puffs = forestPuffs(fizzle)
  expect(Math.max(...puffs.map((each) => each.radius))).toBe(4)
})

test('타격 섬광 세기 0이면 켜지 않고, 다른 사건에는 반응하지 않는다', () => {
  const dark = setUp(0)
  dark.swells.start(fizzle, 0)
  expect(dark.lightAt(121)).toBe(0)
  const other = setUp()
  other.swells.start({ type: 'wedgeSeated', tick: 100, x: 0, z: 0 } as SimEvent, 0)
  expect(other.lightAt(121)).toBe(0)
  expect(other.gust).not.toHaveBeenCalled()
})

test('밝기는 가운데에서 1이고 양 끝에서 0이다', () => {
  expect(swellAt(0, 0.3, 1)).toBe(0)
  expect(swellAt(0.3, 0.3, 1)).toBeCloseTo(1)
  expect(swellAt(1.3, 0.3, 1)).toBeCloseTo(0)
  expect(swellAt(Number.POSITIVE_INFINITY, 0.3, 1)).toBe(0)
})

test('헛김 폭발의 빛이 켜진 동안 2막 전환이 나도 앞의 빛은 제자리에서 이어진다', () => {
  const { swells } = setUp()
  const at = (now: number) => {
    const out: PointLightRequest[] = []
    swells.lights(now, out)
    return out.map(({ id, x, intensity }) => ({ id, x, intensity }))
  }
  swells.start(fizzle, 0)
  const [before] = at(121)
  swells.start(
    { type: 'bossPhase', boss: 'boss.cauldronKeeper', phase: 2, tick: 121, x: 20, z: 0 },
    0,
  )
  expect(at(121)).toEqual([before])
  const both = at(140)
  expect(both.map(({ x }) => x)).toEqual([3, 20])
  expect(new Set(both.map(({ id }) => id)).size).toBe(2)
})
