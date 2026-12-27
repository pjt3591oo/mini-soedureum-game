// 새 적과 두 보스의 자세(02의 9.7·10.5·10.6절). 판정 틱의 자리와, 떼 속에서 갈리는 키를 본다.
import { expect, test } from 'vitest'
import { ANVIL_ATTACKS } from '../../data/anvilBack.ts'
import { ATTACKS } from '../../data/enemies.ts'
import { WHEEL_ATTACKS } from '../../data/millWheel.ts'
import { WHEEL } from '../build/delveBossMesh.ts'
import { createAct, POSE_AT } from './motion.ts'
import { createPose, createVisual } from './rigs.ts'
import { BONE_INDEX, BONE_STRIDE, BONES, type Bone, solveSkeleton } from './skeleton.ts'

/** 뼈의 자리와, 제 좌표로 (dx, dy)만큼 간 점 */
function read(
  rig: string,
  motion: string,
  tick: number,
  ticks: number,
  bone: Bone,
  dx = 0,
  dy = 0,
) {
  const visual = createVisual(rig)
  const pose = createPose()
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  visual.pose(createAct(motion, tick, ticks), pose)
  solveSkeleton(visual.frame, pose, bones)
  visual.frame.settle?.(pose, bones)
  const o = BONE_INDEX[bone] * BONE_STRIDE
  const [x, y, z] = [0, 1, 2].map(
    (k) => bones[o + 9 + k] + dx * bones[o + k] + dy * bones[o + 3 + k],
  )
  return { x, y, z, pose }
}

test('부싯돌이는 낮고 불돋이는 비틀쇠보다 높아 떼 속에서도 갈린다', () => {
  const height = (id: string) => createVisual(id).height
  expect(height('enemy.sparker')).toBeLessThan(0.6 * height('enemy.shambler'))
  expect(height('enemy.kindler')).toBeGreaterThan(1.1 * height('enemy.shambler'))
})

test('부싯돌이의 주머니는 예고가 찰수록 부풀고 달아오른다', () => {
  const { windupTicks } = ATTACKS['attack.sparkerBurst']
  const visual = createVisual('enemy.sparker')
  const at = (tick: number) =>
    read('enemy.sparker', 'attack.sparkerBurst.windup', tick, windupTicks, 'chest').pose
  expect(at(windupTicks - 1)[POSE_AT.tool]).toBeGreaterThan(at(4)[POSE_AT.tool] + 0.2)
  expect(visual.crack?.(at(windupTicks - 1))).toBeGreaterThan(0.95)
})

test('재항아리는 들렸다가 판정 틱에 주저앉는다', () => {
  const { windupTicks, strikeTicks } = ATTACKS['attack.urnSlam']
  const up = read('enemy.ashUrn', 'attack.urnSlam.windup', 0.8 * windupTicks, windupTicks, 'hips')
  const down = read('enemy.ashUrn', 'attack.urnSlam.strike', 1, strikeTicks, 'hips')
  expect(up.y - down.y).toBeGreaterThan(0.5)
})

test('벽에 박힌 수레는 상자가 앞으로 꽂혀 있다가 끝에 바로 선다', () => {
  const tip = (tick: number) =>
    read('enemy.ironCart', 'attack.cartCharge.crash', tick, 150, 'tool').pose[POSE_AT.tool + 4]
  expect(tip(60)).toBeGreaterThan(0.2)
  expect(tip(150)).toBeLessThan(0.05)
})

test('모루는 착지 틱에 땅에 닿고, 박혀 있는 동안 등에서 떨어져 있다', () => {
  const { windupTicks, recoverTicks } = ANVIL_ATTACKS['attack.anvilLeap']
  const [id, leap] = ['boss.anvilBack', 'attack.anvilLeap']
  // 쇠뿔의 끝이 땅을 판다
  const horn = read(id, `${leap}.windup`, windupTicks, windupTicks, 'tool', 1.2, 0.3)
  expect(horn.y).toBeLessThan(0.3)
  const back = read(id, `${leap}.recover`, 60, recoverTicks, 'chest')
  const block = read(id, `${leap}.recover`, 60, recoverTicks, 'tool')
  expect(block.x - back.x).toBeGreaterThan(1.2)
  expect(createVisual(id).crack?.(block.pose)).toBeGreaterThan(0.8)
})

test('굴림바퀴는 구르는 동안 테가 땅에 닿고, 넘어지면 눕는다', () => {
  const { recoverTicks } = WHEEL_ATTACKS['attack.wheelRoll']
  const rolling = read('boss.millWheel', 'attack.wheelRoll.strike', 10, 60, 'tool')
  expect(Math.abs(rolling.y - WHEEL.outer)).toBeLessThan(0.08)
  const fallen = read('boss.millWheel', 'attack.wheelRoll.recover', 90, recoverTicks, 'tool')
  expect(fallen.y).toBeLessThan(0.6 * WHEEL.outer)
  expect(fallen.pose[POSE_AT.hips + 5]).toBeGreaterThan(1.1)
})

test('헛돌던 바퀴는 돈 만큼 이어 구르고, 튕김 끝에 제자리로 돈다', () => {
  const spin = (motion: string, tick: number, ticks: number) =>
    read('boss.millWheel', motion, tick, ticks, 'tool').pose[POSE_AT.chain]
  const whole = (angle: number) => Math.abs(Math.sin(angle / 2))
  expect(whole(spin('attack.wheelRoll.windup', 60, 60))).toBeLessThan(0.02)
  expect(whole(spin('attack.wheelRoll.bounce', 24, 24))).toBeLessThan(0.02)
})
