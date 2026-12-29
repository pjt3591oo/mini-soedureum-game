// 지역의 넷째 다섯 종과 그을음보의 자세(02의 9.8·9.9절, 04의 10.7·10.8절). 판정 틱에 무기가 도형 안에 닿는지, 몸이 땅을 뚫지
// 않는지, 손을 떠난 것이 규칙과 같은 때에 떠나는지를 본다.
import { expect, test } from 'vitest'
import { ATTACKS, ENEMIES } from '../../data/enemies.ts'
import { NET_FLIGHT_TICKS } from '../../data/regionFoes.ts'
import type { HazardView, ProjectileView, SimView } from '../../sim/view.ts'
import { buildPartMesh, type ShapeId } from '../build/partMesh.ts'
import { createAct, POSE_AT } from './motion.ts'
import { PALETTE, writePart } from './partPool.ts'
import { OPEN } from './rigs/moldMaw.ts'
import { BALL } from './rigs/slagRoller.ts'
import { SWELL } from './rigs/visual.ts'
import { createPose, createVisual, RIG_IDS } from './rigs.ts'
import { BONE_INDEX, BONE_STRIDE, BONES, type Bone, solveSkeleton } from './skeleton.ts'
import { createThrown, openOf } from './thrown.ts'

const WILD = {
  'enemy.netCaster': 'attack.netThrow',
  'enemy.branchHorn': 'attack.hornCharge',
  'enemy.slagRoller': 'attack.ballRoll',
  'enemy.rimeStilt': 'attack.stiltStab',
  'enemy.moldMaw': 'attack.moldSnap',
  'enemy.sootSheet': 'attack.sheetWrap',
} as const
const IDS = Object.keys(WILD) as (keyof typeof WILD)[]
/** 적 하나의 삼각형 */
const MOST = 3000

function read(rig: string, motion: string, tick: number, ticks: number, more: object = {}) {
  const visual = createVisual(rig)
  const pose = createPose()
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  visual.pose({ ...createAct(motion, tick, ticks), ...more }, pose)
  solveSkeleton(visual.frame, pose, bones)
  const at = (bone: Bone, up = 0) => {
    const o = BONE_INDEX[bone] * BONE_STRIDE
    return [0, 1, 2].map((k) => bones[o + 9 + k] + up * bones[o + 3 + k])
  }
  /** 그려지는 꼭짓점을 모두 훑는다 */
  const each = (visit: (x: number, y: number, z: number) => void) => {
    const m = new Float32Array(16)
    for (const part of visual.parts) {
      const wide = part.swells ? 1 + pose[SWELL] : 1
      const tall = part.stretch === undefined ? 1 : 1 + pose[part.stretch]
      if (wide < 0.01) continue
      writePart(part, bones, 0, 0, 0, 0, m, wide, tall)
      const p = positions(part.shape)
      for (let i = 0; i < p.length; i += 3) {
        const on = (k: number) =>
          m[k] * p[i] + m[4 + k] * p[i + 1] + m[8 + k] * p[i + 2] + m[12 + k]
        visit(on(0), on(1), on(2))
      }
    }
  }
  return { pose, at, each }
}
const meshes = new Map<ShapeId, Float32Array>()
function positions(shape: ShapeId): Float32Array {
  const known = meshes.get(shape) ?? buildPartMesh(shape, PALETTE).position
  meshes.set(shape, known)
  return known
}
const lowest = (it: ReturnType<typeof read>) => {
  let low = 9
  it.each((_, y) => {
    low = Math.min(low, y)
  })
  return low
}

test('여섯 종이 제 리그와 윤곽을 갖고 정예의 부품 하나를 더해도 한계 안이다', () => {
  const outlines = new Set<string>()
  for (const id of IDS) {
    expect(RIG_IDS).toContain(id)
    const { parts } = createVisual(id)
    outlines.add(parts[0].shape)
    expect(parts.length, id).toBeLessThanOrEqual(17)
    const triangles = parts.reduce((sum, { shape }) => sum + positions(shape).length / 9, 0)
    expect(triangles, id).toBeLessThanOrEqual(MOST)
  }
  expect(outlines.size).toBe(6)
})

test('걷고 치고 쉬는 동안 몸이 땅을 뚫지 않는다', () => {
  // 공용 발은 정강이를 따라 기울어 발끝이 조금 잠긴다. 그을음보는 끝단이 땅에 깔린다
  for (const id of IDS) {
    const visual = createVisual(id)
    const { speed } = ENEMIES[id]
    for (let i = 0; i < 12; i++) {
      const walk = { phase: i / 12, cycle: visual.cycle(speed), speed, dirX: 1, dirZ: 0 }
      expect(lowest(read(id, 'walk', i, 0, walk)), `${id} walk ${i}`).toBeGreaterThan(-0.14)
      expect(lowest(read(id, 'idle', i, 0, { clock: 0.7 * i })), `${id} idle`).toBeGreaterThan(
        -0.14,
      )
    }
    const attack = WILD[id]
    const { windupTicks, strikeTicks, recoverTicks } = ATTACKS[attack]
    for (const [stage, ticks] of [
      ['windup', windupTicks],
      ['strike', strikeTicks],
      ['recover', recoverTicks],
    ] as const) {
      for (let i = 0; i <= 8; i++) {
        const it = read(id, `${attack}.${stage}`, Math.round((i / 8) * ticks), ticks)
        expect(lowest(it), `${id} ${stage} ${i}/8`).toBeGreaterThan(
          id === 'enemy.sootSheet' ? -0.2 : -0.14,
        )
      }
    }
  }
})

test('딛는 발은 미끄러지지 않는다', () => {
  // 몸이 나아간 만큼 발이 뒤로 가면 땅에서는 제자리다
  for (const [id, bone] of [
    ['enemy.branchHorn', POSE_AT.footL],
    ['enemy.rimeStilt', POSE_AT.footR],
    ['enemy.slagRoller', POSE_AT.handR],
  ] as const) {
    const visual = createVisual(id)
    const { speed } = ENEMIES[id]
    const cycle = visual.cycle(speed)
    const foot = (phase: number) =>
      read(id, 'walk', 0, 0, { phase, cycle, speed, dirX: 1, dirZ: 0 }).pose
    let planted = 0
    for (let i = 0; i < 40; i++) {
      const [a, b] = [foot(i / 40), foot((i + 1) / 40)]
      if (a[bone + 1] > 0.016 || b[bone + 1] > 0.016) continue
      planted += 1
      expect(b[bone] - a[bone] + cycle / 40, id).toBeCloseTo(0, 1)
    }
    expect(planted, id).toBeGreaterThan(15)
  }
})

test('성에다리의 두 앞발은 판정에서 띠의 끝에 박히고 그 전에는 머리 위로 든다', () => {
  const { length, width } = ATTACKS['attack.stiltStab'].shape
  const struck = read('enemy.rimeStilt', 'attack.stiltStab.strike', 1, 6)
  for (const hand of ['handR', 'handL'] as const) {
    const [x, y, z] = struck.at(hand)
    expect(x).toBeGreaterThan(0.75 * length)
    expect(x).toBeLessThan(length)
    expect(y).toBeLessThan(0.2)
    expect(Math.abs(z)).toBeLessThan(width / 2)
    expect(read('enemy.rimeStilt', 'attack.stiltStab.windup', 30, 40).at(hand)[1]).toBeGreaterThan(
      2.7,
    )
  }
})

test('가지뿔이의 뿔은 띠의 너비를 채우고 달리기 전에 숙인다', () => {
  const { width } = ATTACKS['attack.hornCharge'].shape
  const skull = (motion: string, tick: number, ticks: number) => {
    const { at } = read('enemy.branchHorn', motion, tick, ticks)
    return at('tool')
  }
  expect(skull('idle', 0, 0)[1]).toBeGreaterThan(1.6)
  const [x, y] = skull('attack.hornCharge.windup', 40, 48)
  expect(y).toBeLessThan(1.2)
  expect(x).toBeGreaterThan(0.5)
  let [left, right] = [0, 0]
  read('enemy.branchHorn', 'attack.hornCharge.strike', 2, 14).each((_, __, z) => {
    left = Math.min(left, z)
    right = Math.max(right, z)
  })
  expect(right - left).toBeGreaterThan(width)
})

test('입거푸집은 활짝 벌렸다가 판정에서 원 안에서 다문다', () => {
  const { forward, shape } = ATTACKS['attack.moldSnap']
  expect(read('enemy.moldMaw', 'attack.moldSnap.windup', 38, 46).pose[OPEN]).toBeGreaterThan(1.2)
  const struck = read('enemy.moldMaw', 'attack.moldSnap.strike', 1, 6)
  expect(struck.pose[OPEN]).toBeLessThan(0.15)
  let far = 0
  struck.each((x) => {
    far = Math.max(far, x)
  })
  expect(far).toBeGreaterThan(forward)
  expect(far).toBeLessThan(forward + shape.radius)
})

test('그을음보는 높이 펼쳤다가 판정에서 원의 둘레를 낮게 덮는다', () => {
  const { radius } = ATTACKS['attack.sheetWrap'].shape
  const reach = (motion: string, tick: number, ticks: number) => {
    let [far, low] = [0, 9]
    read('enemy.sootSheet', motion, tick, ticks).each((x, y, z) => {
      far = Math.max(far, Math.hypot(x, z))
      low = Math.min(low, y)
    })
    return { far, low }
  }
  expect(reach('attack.sheetWrap.windup', 36, 48).low).toBeGreaterThan(1)
  const struck = reach('attack.sheetWrap.strike', 1, 8)
  expect(struck.far).toBeGreaterThan(0.8 * radius)
  expect(struck.far).toBeLessThan(1.15 * radius)
  expect(struck.low).toBeLessThan(0.3)
  // 떠 있는 동안에는 땅에 닿지 않는다
  expect(reach('idle', 0, 0).low).toBeGreaterThan(0.15)
})

test('그물과 덩이는 규칙이 놓는 틱까지만 몸에 있고 거두며 다시 생긴다', () => {
  const { windupTicks, recoverTicks } = ATTACKS['attack.netThrow']
  const net = (stage: string, tick: number, ticks: number) =>
    1 + read('enemy.netCaster', `attack.netThrow.${stage}`, tick, ticks).pose[SWELL]
  expect(net('windup', windupTicks - NET_FLIGHT_TICKS - 1, windupTicks)).toBeGreaterThan(0.2)
  expect(net('windup', windupTicks - NET_FLIGHT_TICKS, windupTicks)).toBeLessThan(0.01)
  expect(net('recover', recoverTicks, recoverTicks)).toBeGreaterThan(0.15)
  const roll = ATTACKS['attack.ballRoll']
  const ball = (stage: string, tick: number, ticks: number) =>
    1 + read('enemy.slagRoller', `attack.ballRoll.${stage}`, tick, ticks).pose[SWELL]
  expect(ball('windup', roll.windupTicks - 1, roll.windupTicks)).toBe(1)
  expect(ball('strike', 1, roll.strikeTicks)).toBeLessThan(0.01)
  const half = ball('recover', 0.7 * roll.recoverTicks, roll.recoverTicks)
  expect(half).toBeGreaterThan(0.2)
  expect(half).toBeLessThan(0.9)
  expect(ball('recover', roll.recoverTicks, roll.recoverTicks)).toBe(1)
})

test('나는 그물은 손에서 떠나 예고의 자리에 펴져 덮이고, 공은 나아간 만큼 구른다', () => {
  const placed: { x: number; y: number; size: number; pitch: number; open: number }[] = []
  const thrown = createThrown(() => 0)
  const show = (hazards: object[], projectiles: object[], tick: number) => {
    placed.length = 0
    const view = { hazards, projectiles, time: { tick, worldTickAge: 0 } } as unknown as SimView
    thrown.add(view, 0, [{ gen: 1, x: 0, y: 0, z: 0 }], (_, pose, x, y, __, ___, size) => {
      const [open, pitch] = [size * (1 + pose[SWELL]), pose[POSE_AT.hips + 4]]
      placed.push({ x, y: y + pose[POSE_AT.hips + 1], size, pitch, open })
    })
    return placed
  }
  const net = (elapsed: number, alive = true) =>
    ({ alive, gen: 1, attack: 'attack.netThrow', x: 6, z: 0, elapsed, total: 54 }) as HazardView
  expect(show([net(54 - NET_FLIGHT_TICKS - 1)], [], 25)).toHaveLength(0)
  const [left] = show([net(54 - NET_FLIGHT_TICKS + 1)], [], 27)
  expect(left.x).toBeLessThan(0.4)
  expect(left.y).toBeGreaterThan(1.3)
  const [near] = show([net(53)], [], 53)
  expect(near.x).toBeGreaterThan(5.5)
  expect(near.open).toBeGreaterThan(1.7)
  // 덮인 뒤에는 잠깐 누워 있다가 사라진다
  expect(show([net(54, false)], [], 60)[0].x).toBe(6)
  expect(show([net(54, false)], [], 160)).toHaveLength(0)
  expect(openOf(0)).toBeLessThan(0.3)
  expect(openOf(1)).toBe(1)
  const ball = (px: number) =>
    ({
      ...{ alive: true, gen: 3, id: 'attack.ballRoll', px, x: px, py: 0.55, y: 0.55 },
      ...{ pz: 0, z: 0, facing: 0 },
    }) as ProjectileView
  show([], [ball(1)], 200)
  expect(show([], [ball(2.1)], 210)[0].pitch).toBeCloseTo(1.1 / BALL.radius, 4)
})
