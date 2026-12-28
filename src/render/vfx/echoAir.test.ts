import { type InstancedBufferGeometry, type Mesh, Scene, Vector2, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { ECHO_TIERS } from '../../shared/echo.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { FOG_COLOR } from '../materials/palette.ts'
import { luminance } from '../post/toneMap.ts'
import type { RenderView } from '../types.ts'
import { createEchoAir, echoLevel, surgeAt } from './echoAir.ts'

const SKY = [0.02, 0.03, 0.06]
const FOG = { near: 16, most: 0.55 }

function airAt(tier: number, readable = false) {
  const scene = new Scene()
  const shared = {
    uFog: { value: { x: 0, y: 0 } },
    uFogColor: { value: new Vector3() },
    ...{ uAmbient: { value: [] }, uMoon: { value: [] } },
  }
  const edge = new Vector2()
  const air = createEchoAir(scene, shared as unknown as SharedUniforms, edge, 'medium')
  const draw = (tick: number) => {
    // frame.ts가 프레임마다 새로 쓴다
    shared.uFogColor.value.set(...FOG_COLOR)
    shared.uFog.value = { x: FOG.near, y: FOG.most }
    shared.uAmbient.value = [...SKY] as never
    shared.uMoon.value = [...SKY] as never
    const view = { time: { tick }, run: tier ? { echo: { tier } } : null }
    air.update(view as unknown as RenderView, 0, readable)
    return shared
  }
  const [mesh] = scene.children as Mesh<InstancedBufferGeometry>[]
  return { air, draw, edge, mesh, shared }
}
const rgb = (value: ArrayLike<number>) => luminance([value[0], value[1], value[2]])

test('단계마다 짙어지고, 이야기에서는 아무것도 바뀌지 않는다', () => {
  const levels = Array.from({ length: ECHO_TIERS + 1 }, (_, tier) => echoLevel(tier))
  expect(levels[0]).toBe(0)
  expect(levels[ECHO_TIERS]).toBe(1)
  for (let i = 1; i < levels.length; i++) expect(levels[i]).toBeGreaterThan(levels[i - 1])
  const { draw, mesh } = airAt(0)
  const { uFog, uFogColor, uAmbient } = draw(10)
  expect(uFog.value).toEqual({ x: FOG.near, y: FOG.most })
  // 지역의 안개를 그대로 둔다
  expect(uFogColor.value.toArray()).toEqual([...FOG_COLOR])
  expect(uAmbient.value).toEqual(SKY)
  expect(mesh.visible).toBe(false)
})

test('하늘빛의 색은 붉어져도 밝기는 그대로이고, 여러 프레임을 그려도 쌓이지 않는다', () => {
  const { draw } = airAt(ECHO_TIERS)
  const first = [...draw(10).uAmbient.value] as number[]
  expect(first[0] / first[2]).toBeGreaterThan(2 * (SKY[0] / SKY[2]))
  expect(rgb(first)).toBeCloseTo(rgb(SKY), 5)
  for (let tick = 11; tick < 40; tick++) draw(tick)
  const later = [...draw(40).uAmbient.value] as number[]
  for (const [i, value] of later.entries()) expect(value).toBeCloseTo(first[i], 5)
})

test('안개는 멀리서만 짙어지고, 가독성 강화에서는 덜 짙다', () => {
  const deep = { ...airAt(ECHO_TIERS).draw(10).uFog.value }
  const clear = { ...airAt(ECHO_TIERS, true).draw(10).uFog.value }
  // 종메 빛 안(6~9 m)에는 닿지 않는다
  expect(deep.x).toBeGreaterThanOrEqual(9)
  expect(deep.y).toBeGreaterThan(FOG.most)
  expect(clear.x).toBeGreaterThan(deep.x)
  expect(clear.y).toBeLessThan(deep.y)
})

test('단계를 여는 순간은 천천히 켜지고 저절로 가라앉는다', () => {
  expect([surgeAt(-1), surgeAt(0), surgeAt(6)]).toEqual([0, 0, 0])
  expect(surgeAt(0.9)).toBeCloseTo(1)
  // 섬광으로 세지 않게 0.3초에 절반을 넘지 않는다
  expect(surgeAt(0.3)).toBeLessThan(0.5)
  const { air, draw, edge, mesh } = airAt(0)
  draw(100)
  air.consume([{ type: 'echoStarted', tier: 1, tick: 100, x: 0, z: 0 }])
  draw(154)
  expect(edge.y).toBeCloseTo(1)
  expect(mesh.visible).toBe(true)
  draw(500)
  expect(edge.y).toBe(0)
})
