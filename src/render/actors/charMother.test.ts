import { type Mesh, Scene } from 'three'
import { expect, test } from 'vitest'
import { BOSSES, CHAR_MOTHER, CHAR_MOTHER_ATTACKS } from '../../data/bosses.ts'
import type { MothData } from '../../sim/view.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import type { RenderView } from '../types.ts'
import { enemyRadius } from './actors.ts'
import { createMoths, mothTriangles } from './moths.ts'
import { type Act, createAct } from './motion.ts'
import { createPose, createVisual, SWELL } from './rigs.ts'
import { BONE_INDEX, BONE_STRIDE, BONES, solveSkeleton } from './skeleton.ts'

const visual = createVisual('boss.charMother')
const HIT = CHAR_MOTHER_ATTACKS['attack.skirtSweep']

/** 자세를 풀어 두 자락 끝의 평균 방향(앞이 0)과 부푼 정도, 머리 높이를 잰다 */
function read(motion: string, tick: number, ticks: number, more: Partial<Act> = {}) {
  const pose = createPose()
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  visual.pose({ ...createAct(motion, tick, ticks), ...more }, pose)
  solveSkeleton(visual.frame, pose, bones)
  // 정강이의 끝은 −y로 shin만큼 뻗은 자리다
  const tip = (bone: 'shinR' | 'shinL', axis: number) => {
    const o = BONE_INDEX[bone] * BONE_STRIDE
    return bones[o + 9 + axis] - bones[o + 3 + axis] * visual.frame.shin
  }
  const x = tip('shinR', 0) + tip('shinL', 0)
  const z = tip('shinR', 2) + tip('shinL', 2)
  return {
    angle: Math.atan2(z, x),
    swell: pose[SWELL],
    head: bones[BONE_INDEX.head * BONE_STRIDE + 10],
    tipHeight: (tip('shinR', 1) + tip('shinL', 1)) / 2,
  }
}

test('자락은 쓸기의 판정 틱에 앞의 한가운데를 지난다', () => {
  expect(Math.abs(read('idle', 0, 0).angle)).toBeGreaterThan(3)
  expect(Math.abs(read('attack.skirtSweep.strike', 0, HIT.strikeTicks).angle)).toBeLessThan(0.05)
  // 회수가 끝나면 다시 뒤로 끌린다
  const end = read('attack.skirtSweep.recover', HIT.recoverTicks, HIT.recoverTicks)
  expect(Math.abs(end.angle)).toBeGreaterThan(3)
})

test('2막의 둘째 쓸기는 36틱 뒤 등 뒤의 한가운데를 빠르게 지난다', () => {
  const { after } = CHAR_MOTHER.secondSweep
  const long = HIT.strikeTicks + after
  const at = (tick: number) => read('attack.skirtSweep.strike', tick, long, { encore: true }).angle
  const fromBack = (tick: number) => Math.abs(Math.abs(at(tick)) - Math.PI)
  expect(Math.abs(at(0))).toBeLessThan(0.05)
  expect(fromBack(after)).toBeLessThan(0.05)
  expect(fromBack(after - 4)).toBeGreaterThan(0.5)
  expect(fromBack(after + 5)).toBeGreaterThan(0.5)
  // 타격에서 회수로 넘어갈 때 튀지 않고, 끝나면 다시 뒤로 끌린다
  const recover = (tick: number) =>
    read('attack.skirtSweep.recover', tick, HIT.recoverTicks, { encore: true }).angle
  expect(recover(0)).toBeCloseTo(at(long), 2)
  expect(Math.abs(recover(HIT.recoverTicks))).toBeGreaterThan(3)
})

test('재바람의 앞에서 자락이 부풀고 판정에서 가라앉는다', () => {
  const { windupTicks, strikeTicks } = CHAR_MOTHER_ATTACKS['attack.ashWind']
  const full = read('attack.ashWind.windup', 0.8 * windupTicks, windupTicks)
  expect(full.swell).toBeGreaterThan(0.24)
  expect(full.tipHeight).toBeGreaterThan(0.7)
  const blown = read('attack.ashWind.strike', 2, strikeTicks)
  expect(blown.swell).toBeLessThan(0)
  expect(blown.tipHeight).toBeLessThan(0.3)
})

test('300틱의  그로기로 주저앉고 끝에 일어선다', () => {
  const stand = read('idle', 0, 0).head
  expect(read('groggy', 150, 300).head).toBeLessThan(0.75 * stand)
  expect(read('groggy', 300, 300).head).toBeCloseTo(stand, 1)
  expect(read('stagger', 10, 24).head).toBeGreaterThan(0.85 * stand)
})

test('외피판은 표의 수만큼 있고 앞의 것이 끝까지 남는다', () => {
  const plates = visual.parts.flatMap(({ plate }) => plate ?? [])
  expect(plates).toEqual(Array.from({ length: BOSSES['boss.charMother'].plates }, (_, i) => i))
  expect(enemyRadius('boss.charMother')).toBe(1.1)
})

test('나방은 드로우콜 하나로 산 것만 세고, 죽은 것은 떨어진 뒤 사라진다', () => {
  const scene = new Scene()
  const moths = createMoths(scene, {} as SharedUniforms, () => 2)
  const one = (x: number): MothData => ({
    ...{ alive: true, gen: 1, id: 'enemy.sootMoths' },
    ...{ x, y: 3, z: 0, facing: 0, px: x, py: 3, pz: 0, pfacing: 0 },
  })
  const time = { tick: 0, worldTickAge: 0, worldTickSpan: 1 }
  const view = { moths: [one(0), one(1), { ...one(2), alive: false }], time }
  const draw = (tick: number) => {
    time.tick = tick
    moths.update(view as unknown as RenderView, 0)
    const mesh = scene.children[0] as Mesh
    const geometry = mesh.geometry as unknown as { instanceCount: number }
    return [moths.count, geometry.instanceCount]
  }
  expect(scene.children).toHaveLength(1)
  expect(draw(1)).toEqual([2, 2])
  const at = (scene.children[0] as Mesh).geometry.getAttribute('iAt')
  expect(at.getY(0)).toBe(3)
  view.moths[0].alive = false
  expect(draw(2)).toEqual([1, 2])
  expect(draw(12)).toEqual([1, 2])
  expect(at.getY(0)).toBeLessThan(3)
  expect(draw(30)).toEqual([1, 1])
  moths.dispose()
  expect(scene.children).toHaveLength(0)
})

test('나방 한 마리는 폭 0.25 m이고 삼각형이 16개를 넘지 않는다', () => {
  const corners = mothTriangles()
  const sides = corners.map(([, , z]) => z)
  expect(Math.max(...sides) - Math.min(...sides)).toBeCloseTo(0.25)
  expect(corners.length / 3).toBeLessThanOrEqual(16)
})
