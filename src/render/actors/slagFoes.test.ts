import { type Mesh, Scene } from 'three'
import { expect, test } from 'vitest'
import { BOSSES, CAULDRON_KEEPER, KEEPER_ATTACKS } from '../../data/bosses.ts'
import { ATTACKS, ENEMIES } from '../../data/enemies.ts'
import type { ProjectileData } from '../../sim/view.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import type { RenderView } from '../types.ts'
import { createCauldronKeeperFx } from '../vfx/cauldronKeeper.ts'
import { createNeedles } from '../vfx/needles.ts'
import type { BossSpots } from './actors.ts'
import { createAct } from './motion.ts'
import { kickAt } from './rigs/needler.ts'
import { createPose, createVisual } from './rigs.ts'
import { BONE_INDEX, BONE_STRIDE, BONES, type Bone, solveSkeleton } from './skeleton.ts'

/** 뼈의 자리와, 뼈의 −y로 `down`만큼 간 끝 */
function read(rig: string, motion: string, tick: number, ticks: number, bone: Bone, down = 0) {
  const visual = createVisual(rig)
  const pose = createPose()
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  visual.pose(createAct(motion, tick, ticks), pose)
  solveSkeleton(visual.frame, pose, bones)
  const o = BONE_INDEX[bone] * BONE_STRIDE
  const [x, y, z] = [0, 1, 2].map((k) => bones[o + 9 + k] - down * bones[o + 3 + k])
  return { x, y, z }
}
/** 솥이 앞으로 기운 각. 선 자세가 0이다 */
function tilt(motion: string, tick: number, ticks: number): number {
  const lean = (name: string, at: number, of: number) => {
    const up = read('boss.cauldronKeeper', name, at, of, 'chest', -1)
    const root = read('boss.cauldronKeeper', name, at, of, 'chest')
    return Math.atan2(up.x - root.x, up.y - root.y)
  }
  return lean(motion, tick, ticks) - lean('idle', 0, 0)
}

test('쇠침꾼은 예고의 뒤 절반을 굳은 듯 겨누고, 침 끝은 어깨 높이에서 곧게 앞을 본다', () => {
  const { windupTicks } = ATTACKS['attack.needleVolley']
  const at = (tick: number, down: number) =>
    read('enemy.needler', 'attack.needleVolley.windup', tick, windupTicks, 'handR', down)
  const tip = at(0.6 * windupTicks, 0.7)
  expect(tip.x).toBeGreaterThan(1)
  expect(Math.abs(tip.y - at(0.6 * windupTicks, 0).y)).toBeLessThan(0.2)
  const later = at(0.95 * windupTicks, 0.7)
  expect(Math.hypot(later.x - tip.x, later.y - tip.y, later.z - tip.z)).toBeLessThan(0.03)
})

test('쇠침꾼은 침 셋을 쏠 때마다 밀렸다가 돌아온다', () => {
  const { count, gapTicks } = ATTACKS['attack.needleVolley'].projectile
  for (let shot = 0; shot < count; shot++) {
    expect(kickAt(shot * gapTicks + 1)).toBeGreaterThan(0.9)
    expect(kickAt(shot * gapTicks + gapTicks - 1)).toBeLessThan(0.1)
  }
  expect(kickAt(-1)).toBe(0)
  expect(kickAt(count * gapTicks)).toBe(0)
})

test('덩이쇠의 두 주먹은 판정 틱에 앞의 바닥에 닿는다', () => {
  const { windupTicks, strikeTicks } = ATTACKS['attack.lumpSlam']
  const up = read('enemy.lump', 'attack.lumpSlam.windup', 0.85 * windupTicks, windupTicks, 'handR')
  expect(up.y).toBeGreaterThan(2)
  const down = read('enemy.lump', 'attack.lumpSlam.strike', 1, strikeTicks, 'handR', 0.42)
  expect(down.y).toBeLessThan(0.5)
  expect(down.x).toBeGreaterThan(1)
})

test('덩이쇠는 긴 경직에 주저앉고 끝에 일어선다', () => {
  const head = (tick: number, ticks: number) => read('enemy.lump', 'stagger', tick, ticks, 'head').y
  const stand = read('enemy.lump', 'idle', 0, 0, 'head').y
  expect(head(120, 240)).toBeLessThan(0.85 * stand)
  expect(head(240, 240)).toBeCloseTo(stand, 1)
  expect(head(10, 20)).toBeGreaterThan(0.9 * stand)
})

test('솥지기의 국자는 판정 틱에 도형의 안쪽 앞바닥에 있다', () => {
  const { shape, strikeTicks } = KEEPER_ATTACKS['attack.ladleSlam']
  const bowl = read(
    ...(['boss.cauldronKeeper', 'attack.ladleSlam.strike', 1, strikeTicks, 'handR', 0.62] as const),
  )
  const { forward } = CAULDRON_KEEPER.ladle
  expect(Math.hypot(bowl.x - forward, bowl.z)).toBeLessThan(0.5 * shape.radius)
  expect(bowl.y).toBeLessThan(0.6)
})

test('솥은 쏟을 때 크게 앞으로 넘어가고, 들이받을 때 테가 앞을 겨눈다', () => {
  const { 'attack.oilPour': pour, 'attack.potCharge': charge } = KEEPER_ATTACKS
  expect(tilt('attack.oilPour.windup', 0.95 * pour.windupTicks, pour.windupTicks)).toBeGreaterThan(
    0.8,
  )
  const braced = tilt('attack.potCharge.windup', 0.8 * charge.windupTicks, charge.windupTicks)
  expect(braced).toBeGreaterThan(0.5)
  expect(
    Math.abs(tilt('attack.oilPour.recover', pour.recoverTicks, pour.recoverTicks)),
  ).toBeLessThan(0.05)
})

test('솥지기는 그로기에 주저앉고 끝에 일어선다', () => {
  const chest = (tick: number) => read('boss.cauldronKeeper', 'groggy', tick, 300, 'chest').y
  const stand = read('boss.cauldronKeeper', 'idle', 0, 0, 'chest').y
  expect(chest(150)).toBeLessThan(0.75 * stand)
  expect(chest(300)).toBeCloseTo(stand, 1)
})

test('외피판은 표의 수만큼 있다', () => {
  for (const [id, { plates }] of Object.entries({ ...ENEMIES, ...BOSSES })) {
    const worn = createVisual(id).parts.flatMap(({ plate }) => plate ?? [])
    expect(worn.sort(), id).toEqual(Array.from({ length: plates }, (_, i) => i))
  }
})

const time = { tick: 10, worldTickAge: 0, worldTickSpan: 1 }

test('침은 산 것만 드로우콜 하나로 그리고 보간한 자리에 둔다', () => {
  const scene = new Scene()
  const needles = createNeedles(scene, {} as SharedUniforms)
  const one = (x: number, alive = true): ProjectileData => ({
    ...{ alive, gen: 1, id: 'attack.needleVolley', radius: 0.2 },
    ...{ x, y: 1.1, z: 0, facing: 0, px: x - 1, py: 1.1, pz: 0, pfacing: 0 },
  })
  const view = { time, projectiles: [one(1), one(5, false), one(3)] }
  needles.update(view as unknown as RenderView, 0.5)
  expect(needles.count).toBe(2)
  const mesh = scene.children[0] as Mesh
  expect(mesh.geometry.getAttribute('iAt').getX(1)).toBeCloseTo(2.5)
  needles.update({ time, projectiles: [] } as unknown as RenderView, 0)
  expect(mesh.visible).toBe(false)
  needles.dispose()
  expect(scene.children).toHaveLength(0)
})

test('솥의 빛은 0.3초보다 천천히 켜지고 솥이 보이지 않으면 없다', () => {
  const scene = new Scene()
  const fx = createCauldronKeeperFx(scene, {} as SharedUniforms, () => 0)
  const core = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1.4, 0, 1])
  const spots = { x: 0, y: 0, z: 0, facing: 0, core, coreAt: 0 } as BossSpots
  const boss = { alive: true, id: 'boss.cauldronKeeper', motion: 'idle', health01: 0.4 }
  const level = (tick: number, coreAt = tick) => {
    spots.coreAt = coreAt
    const now = { ...time, tick }
    fx.update({ time: now, hazards: [], enemies: [boss] } as unknown as RenderView, 0, spots)
    const out: { intensity: number }[] = []
    fx.lights(tick, out as never)
    return out[0]?.intensity ?? 0
  }
  expect(level(1)).toBe(0)
  for (let tick = 2; tick < 9; tick++) level(tick)
  expect(level(9)).toBeLessThan(0.4)
  for (let tick = 10; tick < 200; tick++) level(tick)
  expect(level(200)).toBeGreaterThan(0.8)
  expect(level(201, 100)).toBe(0)
  fx.dispose()
  expect(scene.children).toHaveLength(0)
})
