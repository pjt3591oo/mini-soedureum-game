import { type InstancedBufferGeometry, type Mesh, Scene, type ShaderMaterial } from 'three'
import { expect, test } from 'vitest'
import { GREAT_BELL } from '../../data/world/courtyardTerrain.ts'
import { moduleAt } from '../../data/world/structures.ts'
import type { BossSpots } from '../actors/actors.ts'
import { createAct } from '../actors/motion.ts'
import { createTongueCue } from '../actors/rigs/bellTongue.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import type { PointLightRequest, RenderView } from '../types.ts'
import { bellSeam, createBellEndingFx } from './bellEnding.ts'
import { createBellTongueFx } from './bellTongue.ts'
import { createGreatBellFx } from './greatBell.ts'

const NONE = {} as SharedUniforms
const flat = () => 0
const hang = { x: GREAT_BELL.x, z: GREAT_BELL.z + 6.5 }
const still = { stage: 'still', stage01: 0, hang, facing: Math.PI / 2, out: 0, hidden: false }
const viewOf = (tick: number, tongue: object, more: object = {}, id = 'boss.bellTongue') =>
  ({
    time: { tick, worldTickAge: 0, worldTickSpan: 1 },
    enemies: [{ alive: true, id, x: hang.x, z: hang.z, motion: 'idle', health01: 1 }],
    boss: { phase: 0, bellHeat01: 0, tongue: { ...still, coolers: 0, waveLeft: 0, ...tongue } },
    world: { facilities: { bellPlates: [0, 0, 0, 0, 0, 0] } },
    ending: null,
    ...more,
  }) as unknown as RenderView

test('물러나면 종 쪽으로 끌려 들어가고, 숨어 멈춰 있는 동안 들어가 있다가 쓸러 나오면 풀린다', () => {
  const cue = createTongueCue(GREAT_BELL)
  const act = createAct()
  const at = (tick: number, tongue: object) => {
    cue.cue(viewOf(tick, tongue))
    cue.steer(act, hang.x, hang.z, 0, tick, false)
    return act.hoist
  }
  expect(at(0, {})).toBe(0)
  expect(at(10, { stage: 'withdraw', stage01: 0.5, hidden: true })).toBe(0.5)
  expect([act.inX, act.inZ]).toEqual([expect.closeTo(0), expect.closeTo(-1)])
  expect(at(20, { stage: 'withdraw', stage01: 1, hidden: true })).toBe(1)
  expect(at(200, { hidden: true })).toBe(1)
  // 한 번에 풀리지 않는다
  expect(at(201, { stage: 'windup', hidden: true })).toBeGreaterThan(0.95)
  expect(at(300, { stage: 'sweep', out: 40, hidden: true })).toBe(0)
})

test('사슬은 자루의 끝에서 시작해 고르게 오르고, 추의 빛은 천천히 켜지며 혀가 없으면 꺼진다', () => {
  const scene = new Scene()
  const fx = createBellTongueFx(scene, NONE, flat, { burst() {} })
  const upright = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, hang.x, 2, hang.z, 1])
  const spots = { core: upright, tip: upright, coreAt: 0, mouths: [] } as unknown as BossSpots
  const lit = () => {
    const out: PointLightRequest[] = []
    fx.lights(0, out)
    return out[0]?.intensity ?? 0
  }
  let before = 0
  for (let tick = 0; tick < 120; tick++) {
    spots.coreAt = tick
    fx.update(viewOf(tick, {}), 0, spots)
    expect(lit() - before).toBeLessThan(0.05)
    before = lit()
  }
  expect(before).toBeGreaterThan(0.4)
  const chain = (scene.children[0] as Mesh).geometry as InstancedBufferGeometry
  const at = chain.getAttribute('iAt')
  expect(at.getY(0)).toBeCloseTo(2.94)
  for (let i = 1; i < at.count; i++) {
    const gap = Math.hypot(
      ...[0, 1, 2].map((k) => at.getComponent(i, k) - at.getComponent(i - 1, k)),
    )
    expect(gap).toBeGreaterThan(0.3)
    expect(gap).toBeLessThan(0.42)
  }
  for (let tick = 120; tick < 400; tick++) fx.update(viewOf(tick, {}, { enemies: [] }), 0, spots)
  expect(lit()).toBe(0)
  expect(scene.children[0].visible).toBe(false)
  fx.dispose()
  expect(scene.children).toHaveLength(0)
})

test('쓰는 동안 아직 지나지 않은 띠가 남고, 천천히 켜졌다가 멎으면 걷힌다', () => {
  const scene = new Scene()
  const fx = createBellTongueFx(scene, NONE, flat, { burst() {} })
  const spots = { core: new Float32Array(16), tip: new Float32Array(16), coreAt: -99 } as never
  const lane = scene.children[2] as Mesh<InstancedBufferGeometry, ShaderMaterial>
  const { value } = lane.material.uniforms.uLeft
  const run = (from: number, ticks: number, tongue: object) => {
    for (let i = 0; i < ticks; i++) {
      const before = value.w
      fx.update(viewOf(from + i, tongue), 0, spots)
      expect(Math.abs(value.w - before)).toBeLessThan(0.06)
    }
  }
  run(0, 30, { stage: 'windup', stage01: 0.3 })
  expect(lane.visible).toBe(false)
  run(30, 25, { stage: 'windup', stage01: 0.8 })
  expect(value.w).toBe(1)
  run(55, 1, { stage: 'sweep', stage01: 0.5, out: 12 })
  expect([value.x, value.y, value.z]).toEqual([12, 32, 2.5])
  run(56, 40, { stage: 'still', out: 30 })
  expect(lane.visible).toBe(false)
})

test('종은 2막에만 빛나고 담금이 끝나면 꺼진다', () => {
  const structures = [{ ...moduleAt('greatBell', GREAT_BELL, 0), y: 0 }]
  const fx = createGreatBellFx(new Scene(), NONE, { structures }, flat)
  const lit = (from: number, make: (tick: number) => RenderView) => {
    for (let tick = from; tick < from + 600; tick++) fx.update(make(tick), 0)
    const out: PointLightRequest[] = []
    fx.lights(0, out)
    return out[0]?.intensity ?? 0
  }
  const boss = (phase: number) => ({ phase, bellHeat01: 0, tongue: still })
  expect(lit(0, (tick) => viewOf(tick, {}))).toBe(0)
  expect(lit(600, (tick) => viewOf(tick, {}, { boss: boss(1) }))).toBeCloseTo(0.4, 1)
  const full = { facilities: { bellPlates: [1, 1, 1, 1, 1, 1] } }
  expect(lit(1200, (tick) => viewOf(tick, {}, { boss: boss(1), world: full }))).toBeCloseTo(1.4, 1)
  const ending = { step: 'striking', step01: 0 }
  expect(lit(1800, (tick) => viewOf(tick, {}, { boss: null, world: full, ending }))).toBe(0)
})

test('금의 띠는 종의 밑에서 위까지 이어지고, 파문은 치기에만 번졌다가 사라진다', () => {
  const { geometry } = bellSeam().build()
  const high = [...geometry.getAttribute('aHigh').array]
  expect(Math.min(...high)).toBeLessThan(0.1)
  expect(Math.max(...high)).toBeGreaterThan(0.5)
  expect(Math.max(...high)).toBeLessThanOrEqual(1.05)
  const scene = new Scene()
  const structures = [{ ...moduleAt('greatBell', GREAT_BELL, 0), y: 0 }]
  const fx = createBellEndingFx(scene, NONE, { structures }, flat)
  const [seam, ring] = scene.children
  const at = (tick: number, step: string, step01 = 0) =>
    fx.update(viewOf(tick, {}, { ending: { step, step01 } }), 0)
  at(0, 'quench')
  expect([seam.visible, ring.visible]).toEqual([false, false])
  at(10, 'quenching', 0.5)
  expect([seam.visible, ring.visible]).toEqual([true, false])
  at(200, 'striking')
  at(260, 'striking', 0.6)
  expect(ring.visible).toBe(true)
  at(500, 'cracking', 0.9)
  expect(ring.visible).toBe(false)
})
