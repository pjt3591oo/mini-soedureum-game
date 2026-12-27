import { type InstancedBufferGeometry, type Mesh, Scene } from 'three'
import { expect, test } from 'vitest'
import { DROP } from '../../data/places.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import type { PointLightRequest, RenderView } from '../types.ts'
import { createDrops } from './drops.ts'

const drop = (tier: string, x: number, gen = 1) => ({ alive: true, gen, tier, x, z: 0 })
function setUp() {
  const scene = new Scene()
  const drops = createDrops(scene, {} as SharedUniforms, () => 0, { structures: [] })
  const [mesh] = scene.children as Mesh<InstancedBufferGeometry>[]
  const draw = (tick: number, list: object[]) => {
    const view = { drops: list, time: { tick }, player: { x: 0, z: 0 }, run: null }
    drops.update(view as unknown as RenderView, 0)
    const lights: PointLightRequest[] = []
    drops.lights(lights)
    const { geometry } = mesh
    return {
      lights: lights.map(({ x }) => x),
      drawn: Array.from({ length: geometry.instanceCount }, (_, i) => ({
        rings: geometry.getAttribute('iLook').getY(i),
        tall: geometry.getAttribute('iTint').getW(i),
      })),
    }
  }
  return { draw }
}

test('이름쇠에만 후광과 점광이 있고, 점광은 가장 가까운 하나뿐이다', () => {
  const { draw } = setUp()
  const list = [drop('quenchSteel', 1), drop('named', 9), drop('named', 4)]
  draw(0, list)
  const { drawn, lights } = draw(60, list)
  expect(drawn.map(({ rings }) => rings)).toEqual([3, 4, 10, 4, 10])
  expect(lights).toEqual([4])
  expect(draw(61, [drop('brass', 1)]).lights).toEqual([])
})

test('떨어진 이름쇠의 기둥은 더 솟았다가 제 높이로 내려앉는다', () => {
  const { draw } = setUp()
  const tall = (tick: number) => draw(tick, [drop('named', 1)]).drawn[0].tall
  const [first, middle, last, later] = [tall(0), tall(75), tall(150), tall(400)]
  expect(first).toBeGreaterThan(middle)
  expect(middle).toBeGreaterThan(last)
  expect(later).toBe(last)
})

test('바닥이 이름쇠로 가득해도 칸을 넘지 않는다', () => {
  const { draw } = setUp()
  const list = Array.from({ length: DROP.pool }, (_, i) => drop('named', i))
  expect(draw(1, list).drawn.length).toBeLessThanOrEqual(DROP.pool + 7)
})
