import { type InstancedBufferGeometry, type Mesh, Scene, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { GREAT_BELLOWS } from '../../data/greatBellows.ts'
import type { BossSpots } from '../actors/actors.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import type { PointLightRequest, RenderView } from '../types.ts'
import { createCastSparks } from './castSparks.ts'
import { blastOutline, createGreatBellowsFx, hotAnvilTriangles } from './greatBellows.ts'
import { ribbon, subdivide } from './windLines.ts'
import { createWindZones, polesOf, WIND_WAY, zoneAsh } from './windZones.ts'

const NONE = {} as SharedUniforms
const ZONE = [
  { x: 0, z: 0 },
  { x: 40, z: 0 },
  { x: 40, z: 30 },
  { x: 0, z: 30 },
]

test('점선의 띠는 어느 쪽으로 돌아도 도형의 안쪽에 놓인다', () => {
  for (const turned of [ZONE, [...ZONE].reverse()]) {
    const closed = [...turned, turned[0]].map(({ x, z }) => [x, z] as const)
    const inward = turned === ZONE ? 1 : -1
    const at = ribbon(subdivide(closed), true, inward).getAttribute('position')
    for (let i = 1; i < at.count; i += 2) {
      expect(at.getX(i)).toBeGreaterThan(0.2)
      expect(at.getX(i)).toBeLessThan(39.8)
      expect(at.getY(i)).toBeGreaterThan(0.2)
      expect(at.getY(i)).toBeLessThan(29.8)
    }
  }
})

test('찬바람의 테두리는 28 m, 60°이고 띠가 부채꼴 안에 있다', () => {
  const line = blastOutline()
  const angles = line.map(([x, z]) => Math.atan2(z, x))
  expect(Math.max(...angles) - Math.min(...angles)).toBeCloseTo(Math.PI / 3)
  const at = ribbon(subdivide(line), false, 1).getAttribute('position')
  for (let i = 1; i < at.count; i += 2) {
    expect(Math.hypot(at.getX(i), at.getY(i))).toBeLessThan(28)
    expect(Math.abs(Math.atan2(at.getY(i), at.getX(i)))).toBeLessThan(Math.PI / 6)
  }
})

test('바람 구간의 재는 구간 안에서만 흐르고, 깃대는 경계 밖에 고르게 선다', () => {
  const motes = zoneAsh(ZONE, 1)
  expect(motes.length).toBeGreaterThan(300)
  const inside = (x: number, z: number) => x > 0 && x < 40 && z > 0 && z < 30
  for (const [x, z] of motes) {
    expect(inside(x, z)).toBe(true)
    expect(inside(x + 8 * WIND_WAY.x, z + 8 * WIND_WAY.z)).toBe(true)
  }
  const poles = polesOf(ZONE)
  expect(poles).toHaveLength(14)
  for (const [x, z] of poles) expect(inside(x, z)).toBe(false)
})

test('구간이 가까울 때만 그린다', () => {
  const scene = new Scene()
  const zones = createWindZones(scene, NONE)
  const draw = (x: number, windZones: unknown[]) => {
    zones.update({ world: { windZones }, player: { x, z: 10 } } as unknown as RenderView)
    return scene.children.filter(({ visible }) => visible).length
  }
  const list = [ZONE]
  expect(draw(20, [])).toBe(0)
  // 점선, 재, 깃대
  expect(draw(20, list)).toBe(3)
  expect(draw(200, list)).toBe(0)
  zones.dispose()
  expect(scene.children).toHaveLength(0)
})

const spots = {
  ...{ x: 0, y: 0, z: 0, facing: Math.PI / 2 },
  hands: new Float32Array(3),
  chest: new Float32Array([0, 2, -1]),
} as unknown as BossSpots

function yard() {
  const scene = new Scene()
  const at = [
    [-7, 14],
    [7, 14],
    [0, 18],
  ]
  const structures = at.map(([x, z]) => ({
    ...{ kind: 'anvil', x, z, facing: 0, width: 1.6, height: 1, depth: 0.8 },
  }))
  const far = { ...structures[0], x: 90 }
  const fx = createGreatBellowsFx(
    scene,
    NONE,
    { structures: [far, ...structures] as never },
    () => 0,
  )
  const bellows = { stage: 'still', nozzle: { x: 0, z: 4, facing: Math.PI / 2 } }
  const view = {
    time: { tick: 0, worldTickAge: 0, worldTickSpan: 1 },
    hazards: [] as unknown[],
    enemies: [{ alive: true, id: 'boss.greatBellows', x: 0, z: 0 }],
    player: { x: 0, z: 12 },
    boss: { bellows },
    world: { facilities: { anvils: [0, 2, 0] } },
  }
  const step = (ticks: number, each?: (left: number) => void) => {
    const lights: number[] = []
    for (let i = 0; i < ticks; i++) {
      view.time.tick += 1
      each?.(ticks - i)
      fx.update(view as unknown as RenderView, 0, spots)
      const out: PointLightRequest[] = []
      fx.lights(view.time.tick, out)
      lights.push(out.find(({ id }) => id === 1)?.intensity ?? 0)
    }
    return lights
  }
  const [line, ash, hot] = scene.children as Mesh[]
  const count = (mesh: Mesh) => (mesh.geometry as InstancedBufferGeometry).instanceCount
  return { scene, fx, view, bellows, step, line, ash, hot, count }
}

test('바람이 불 때만 재가 흐르고, 균열의 빛은 0.3초보다 천천히 바뀐다', () => {
  const { fx, scene, bellows, step, line, ash, count } = yard()
  step(120)
  expect(line.visible).toBe(false)
  expect(count(ash)).toBe(0)
  bellows.stage = 'blow'
  const falling = step(120)
  expect(line.visible).toBe(true)
  expect(count(ash)).toBeGreaterThan(0)
  // 한 틱에 바뀌는 양이 0.3초에 고르게 바뀌는 것보다 작다
  falling.forEach((level, i) => {
    if (i > 0) expect(Math.abs(level - falling[i - 1])).toBeLessThan(1 / 18)
  })
  expect(falling.at(-1)).toBeCloseTo(0.4, 1)
  bellows.stage = 'still'
  const rising = step(120)
  expect(rising.at(-1)).toBeCloseTo(1, 1)
  expect(line.visible).toBe(false)
  expect(count(ash)).toBe(0)
  fx.dispose()
  expect(scene.children).toHaveLength(0)
})

test('돌풍은 예고가 다 찼을 때만 지나간다', () => {
  const { view, step, ash, count } = yard()
  const gust = { alive: true, attack: 'attack.gust', x: 0, z: 4, facing: 1, elapsed: 0, total: 60 }
  view.hazards.push(gust)
  step(30, () => {
    gust.elapsed += 1
  })
  // 그로기로 끊겼다
  gust.alive = false
  step(2)
  expect(count(ash)).toBe(0)
  gust.alive = true
  step(29, () => {
    gust.elapsed += 1
  })
  gust.alive = false
  step(2)
  expect(count(ash)).toBeGreaterThan(0)
  step(40)
  expect(count(ash)).toBe(0)
})

test('터의 모루만 뷰의 차례대로 달아오르고 식으면 사라진다', () => {
  const { view, step, hot, count } = yard()
  step(120)
  expect(count(hot)).toBe(1)
  expect(hot.geometry.getAttribute('iAt').getX(0)).toBe(7)
  view.world.facilities.anvils = [0, 0, 0]
  step(1)
  expect(count(hot)).toBe(1)
  step(600)
  expect(count(hot)).toBe(0)
  // 받침은 덮지 않고, 04의 크기를 넘지 않는다
  const spots = hotAnvilTriangles()
  const point = new Vector3()
  for (let i = 0; i < spots.length; i += 3) {
    point.fromArray(spots, i)
    expect(Math.abs(point.x)).toBeLessThanOrEqual(0.81)
    expect(Math.abs(point.z)).toBeLessThanOrEqual(0.4)
    expect(point.y).toBeGreaterThan(0.5)
  }
  expect(GREAT_BELLOWS.stand.z).toBe(-16)
})

test('불똥은 플레이어의 투사체만 그린다', () => {
  const scene = new Scene()
  const sparks = createCastSparks(scene, NONE)
  const one = (id: string, alive = true) => ({
    ...{ alive, gen: 1, id, x: 1, y: 1, z: 0, facing: 0, px: 0, py: 1, pz: 0, pfacing: 0 },
  })
  const projectiles = [one('skill.sparkCast'), one('attack.needleShot'), one('skill.sparkCast')]
  const time = { tick: 1, worldTickAge: 0, worldTickSpan: 1 }
  sparks.update({ projectiles, time } as unknown as RenderView, 0)
  const [mesh] = scene.children as Mesh[]
  // 투사체 둘을 저마다 쇳불 하나와 부스러기 넷으로 그린다
  expect((mesh.geometry as InstancedBufferGeometry).instanceCount).toBe(2 * 5)
  sparks.dispose()
  expect(scene.children).toHaveLength(0)
})
