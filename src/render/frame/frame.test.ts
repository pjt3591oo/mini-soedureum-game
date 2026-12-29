import { type InstancedBufferGeometry, type Mesh, PerspectiveCamera, Scene } from 'three'
import { expect, test, vi } from 'vitest'
import { createActors } from '../actors/actors.ts'
import { createContourPass } from '../actors/contourPass.ts'
import { createBellShadow } from '../light/bellShadow.ts'
import { MAX_TELEGRAPHS } from '../light/shapes.ts'
import type { RenderView, RenderWorld } from '../types.ts'
import { createMarkers } from '../vfx/markers.ts'
import { createFrame, isTeleport } from './frame.ts'
import { createTread } from './tread.ts'
import { createUniforms } from './uniforms.ts'

const player = { x: 100, y: 0, z: 100, facing: 0, px: 100, py: 0, pz: 100, pfacing: 0 }

/** 배경 없이 표식과 빛만 도는 프레임 */
function setup(height = 0, colliders: object[] = []) {
  const scene = new Scene()
  const bellShadow = createBellShadow()
  const contour = createContourPass(false)
  const tread = createTread()
  const uniforms = createUniforms(bellShadow.data, contour.texture, tread.data)
  const points = { update: vi.fn() }
  const markers = createMarkers(scene, uniforms)
  const nothing = () => {}
  const quiet = {
    begin: nothing,
    add: nothing,
    finish: nothing,
    update: nothing,
    show: nothing,
    strike: nothing,
    fireAt: () => 0,
  }
  const frame = createFrame({
    world: { colliders, districts: [], structures: [] } as unknown as RenderWorld,
    settings: { cameraDistance: 28, hitFlash: 1, readable: false } as never,
    uniforms,
    bellShadow,
    ground: {
      heightAt: () => height,
      sample: (_x: number, _z: number, out: Float32Array) => out.fill(1),
    } as never,
    actors: createActors(scene, uniforms, false, contour),
    contacts: quiet as never,
    tread,
    markers,
    points: points as never,
    fields: quiet as never,
    particles: quiet as never,
    camera: new PerspectiveCamera(),
  })
  /** 표식 재질로 그리는 예고의 수 */
  const drawnTelegraphs = () =>
    scene.children
      .filter((each) => each.userData.look === 'marker' && each.renderOrder > 5.25)
      .reduce(
        (sum, each) => sum + (each as Mesh<InstancedBufferGeometry>).geometry.instanceCount,
        0,
      )
  return { frame, uniforms, points, bellShadow, markers, drawnTelegraphs }
}

const view = (
  tick: number,
  over: {
    player?: object
    hazards?: object[]
    enemies?: object[]
    fx?: object
    gates?: object
  } = {},
): RenderView =>
  ({
    time: { tick, worldTickAge: 0, worldTickSpan: 1 },
    projectiles: [],
    player: {
      ...player,
      alive: true,
      heat: 0,
      lightRadius: 6,
      motion: 'idle',
      motionTick: 0,
      motionTicks: 60,
      head: 'head.pick',
      frozen: false,
      boil: { state: 'off', left01: 0 },
      quenchTarget: null,
      quenchRadius: 0,
      ...over.player,
    },
    enemies: over.enemies ?? [],
    fx: over.fx,
    fields: [],
    hazards: over.hazards ?? [],
    world: { districts: {}, gates: over.gates ?? {}, sootStage: 3 },
  }) as unknown as RenderView

test('예고 표식은 16개를 넘어도 모두 그리고, 지형에 넘기는 것만 16개로 자른다', () => {
  const { frame, uniforms, drawnTelegraphs } = setup()
  const hazards = Array.from({ length: 19 }, (_, i) => ({
    alive: true,
    gen: 0,
    attack: 'test',
    shape: { kind: 'circle', radius: 1.6 },
    x: 90 + i,
    z: 100,
    facing: 0,
    ground: true,
    elapsed: 1,
    total: 40,
  }))
  frame.update(view(1, { hazards }), 0)
  expect(uniforms.uTeleCount.value).toBe(MAX_TELEGRAPHS)
  expect(drawnTelegraphs()).toBe(19)
})

test('끓음 띠는 한 틱에 켜지지 않고 0.3초에 걸쳐 밝아진다', () => {
  const { frame, markers } = setup()
  const band = vi.spyOn(markers, 'boilBand')
  const levels = [0, 6, 12, 18, 60].map((age) => {
    // 맥동이 같은 자리에서 견주게 시각은 그대로 둔다
    frame.update(view(30, { player: { boil: { state: 'running', left01: 1 - age / 360 } } }), 0)
    return band.mock.lastCall?.[4] ?? -1
  })
  expect(levels[0]).toBe(0)
  expect(levels[1]).toBeCloseTo(levels[3] / 3)
  expect(levels[2]).toBeCloseTo((2 * levels[3]) / 3)
  expect(levels[3]).toBeGreaterThan(0.6)
  expect(levels[4]).toBeCloseTo(levels[3])
})

test('순간 이동과 부활에서는 빛이 따라오지 않고 곧바로 선다', () => {
  const { frame, points } = setup()
  const snapped = () => points.update.mock.lastCall?.at(-1)
  frame.update(view(1), 0)
  expect(snapped()).toBe(true)
  frame.update(view(2, { player: { lightRadius: 11 } }), 0)
  expect(snapped()).toBe(false)
  expect(frame.smooth.radius).toBeLessThan(8)

  frame.update(view(3, { player: { lightRadius: 11, x: 180 } }), 0.2)
  expect(snapped()).toBe(true)
  // 떠난 자리와 새 자리 사이에 그리지 않는다
  expect(frame.player.x).toBe(180)
  expect(frame.smooth.radius).toBe(11)

  frame.update(view(4, { player: { alive: false, x: 180, px: 180, lightRadius: 11 } }), 0)
  frame.update(view(5, { player: { x: 180, px: 180 } }), 0)
  expect(frame.smooth.radius).toBe(6)
})

test('땅이 2 m 높으면 타격점 광원과 적의 그림자도 그만큼 오른다', () => {
  const run = (y: number) => {
    const { frame, points, bellShadow } = setup(y)
    const at = { x: 102, y, z: 100, facing: 0, px: 102, py: y, pz: 100, pfacing: 0 }
    const enemy = {
      ...at,
      alive: true,
      gen: 1,
      id: 'enemy.shambler',
      medium: 'ash',
      health01: 1,
      motion: 'idle',
      motionTick: 0,
      motionTicks: 60,
    }
    const scene = { player: { y, py: y }, enemies: [enemy] }
    frame.update(view(1, { ...scene, fx: { strike: { tick: 1, x: 102, z: 100 } } }), 0)
    frame.update(view(2, scene), 0)
    return { light: points.update.mock.lastCall?.[0][0], shadow: [...bellShadow.data] }
  }
  const [low, high] = [run(0), run(2)]
  expect(low.light).toMatchObject({ x: 102, y: 1 })
  expect(high.light).toMatchObject({ x: 102, y: 3 })
  expect(low.shadow.some((each) => each !== 0 && each !== 10_000)).toBe(true)
  expect(high.shadow).toEqual(low.shadow)
})

test('제자리에 서 있어도 문이 열리면 벽의 그림자를 다시 구한다', () => {
  const wall = { kind: 'box', x: 103, z: 100, halfX: 0.3, halfZ: 1, facing: 0, bottom: 0, top: 4 }
  const { frame, bellShadow } = setup(0, [{ ...wall, gate: 'gate.a' }])
  const covered = () => bellShadow.data.some((each, i) => i % 2 === 0 && each < 1000)
  for (const [tick, open] of [false, false, true, true, false].entries()) {
    frame.update(view(tick, { gates: { 'gate.a': open } }), 0)
    expect(covered()).toBe(!open)
  }
})

test('달리기와 회피는 순간 이동으로 보지 않는다', () => {
  expect(isTeleport(0.35, 0, 1 / 60)).toBe(false)
  expect(isTeleport(3, 3, 0.25)).toBe(false)
  expect(isTeleport(12, 0, 1 / 60)).toBe(true)
})

test('카메라는 내 자리를 조금 늦게 따르고, 옮겨지면 곧바로 간다', () => {
  const { frame } = setup()
  frame.update(view(1), 0)
  expect(frame.focus.x).toBe(100)
  frame.update(view(2, { player: { x: 100.1 } }), 0)
  expect(frame.focus.x).toBeLessThan(100.1)
  for (let tick = 3; tick < 90; tick++) {
    frame.update(view(tick, { player: { x: 100.1, px: 100.1 } }), 0)
  }
  expect(frame.focus.x).toBeCloseTo(100.1, 3)
  frame.update(view(90, { player: { x: 180 } }), 0.2)
  expect(frame.focus.x).toBe(180)
})

test('화면 밖의 예고 판은 그리지 않는다', () => {
  const { frame, drawnTelegraphs } = setup()
  const circle = (x: number) => ({
    ...{ alive: true, gen: 1, ground: true, x, z: 100, facing: 0, elapsed: 10, total: 60 },
    shape: { kind: 'circle', radius: 2 },
  })
  const drawnWith = (tick: number, hazards: object[]) => {
    frame.update(view(tick, { hazards }), 0)
    return drawnTelegraphs()
  }
  expect(drawnWith(1, [circle(103)])).toBe(1)
  expect(drawnWith(2, [circle(103), circle(180)])).toBe(1)
})
