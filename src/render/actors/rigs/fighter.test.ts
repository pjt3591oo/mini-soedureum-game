import { describe, expect, test } from 'vitest'
import { createAnimator } from '../animator.ts'
import { ANKLE, POSE_AT } from '../motion.ts'
import { BONE_INDEX, BONE_STRIDE, BONES, solveSkeleton } from '../skeleton.ts'
import { bodyOf } from './jobs.ts'

const JOBS = ['job.quencher', 'job.bellows', 'job.chain', 'job.edge'] as const
const bones = new Float32Array(BONES.length * BONE_STRIDE)

/** 틱마다 한 번 그리는 직업 하나 */
function live(job: (typeof JOBS)[number]) {
  const visual = bodyOf(job, 'head.broad')
  const animator = createAnimator(0.3)
  let [now, x, z] = [0, 0, 0]
  const step = (motion: string, speed = 0, way = 0, facing = 0) => {
    now += 1
    x += (speed * Math.cos(way)) / 60
    z += (speed * Math.sin(way)) / 60
    const view = { motion, motionTick: now, motionTicks: 0, frozen: false }
    animator.update(visual, view, now, now, x, z, facing, now === 1)
    return animator.pose
  }
  return { visual, step }
}

describe.each(JOBS)('%s의 걸음', (job) => {
  test('뒤꿈치로 딛고 발끝으로 밀며, 앞꿈치가 땅을 뚫지 않는다', () => {
    const { step } = live(job)
    for (let i = 0; i < 40; i++) step('run', 5.5)
    let [least, most] = [0, 0]
    for (let i = 0; i < 60; i++) {
      const pose = step('run', 5.5)
      const toe = pose[POSE_AT.toe]
      least = Math.min(least, toe)
      most = Math.max(most, toe)
      expect(pose[POSE_AT.footR + 1]).toBeGreaterThan(
        ANKLE + 0.14 * Math.sin(Math.max(toe, 0)) * 0.3,
      )
    }
    expect(least).toBeLessThan(-0.1)
    expect(most).toBeGreaterThan(0.6)
  })

  test('옆으로 가면 골반이 가는 쪽으로 돌고 가슴은 앞에 남는다', () => {
    const { step } = live(job)
    const mean = (way: number) => {
      const { step } = live(job)
      for (let i = 0; i < 60; i++) step('run', 5.5, way)
      let [hips, chest] = [0, 0]
      for (let i = 0; i < 60; i++) {
        const pose = step('run', 5.5, way)
        hips += pose[POSE_AT.hips + 3] / 60
        chest += (pose[POSE_AT.hips + 3] + pose[POSE_AT.spine] + pose[POSE_AT.chest]) / 60
      }
      return { hips, chest }
    }
    step('idle')
    const [ahead, aside] = [mean(0), mean(1)]
    expect(aside.hips - ahead.hips).toBeGreaterThan(0.5)
    expect(Math.abs(aside.chest - ahead.chest)).toBeLessThan(0.15)
  })

  test('제자리에서 돌면 발이 남았다가 따라와 다시 모인다', () => {
    const { step } = live(job)
    for (let i = 0; i < 30; i++) step('idle')
    const home = step('idle')[POSE_AT.footR + 3]
    for (let i = 1; i <= 8; i++) step('idle', 0, 0, i * 0.06)
    expect(step('idle', 0, 0, 0.48)[POSE_AT.footR + 3]).toBeLessThan(home - 0.3)
    for (let i = 0; i < 80; i++) step('idle', 0, 0, 0.48)
    expect(step('idle', 0, 0, 0.48)[POSE_AT.footR + 3]).toBeCloseTo(home, 1)
  })

  test('서 있을 때도 숨을 쉬고 무게를 옮긴다', () => {
    const { visual, step } = live(job)
    let [low, high] = [Infinity, -Infinity]
    for (let i = 0; i < 900; i++) {
      solveSkeleton(visual.frame, step('idle'), bones)
      const side = bones[BONE_INDEX.hips * BONE_STRIDE + 11]
      low = Math.min(low, side)
      high = Math.max(high, side)
    }
    expect(high - low).toBeGreaterThan(0.05)
  })
})
