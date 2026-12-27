import { describe, expect, test } from 'vitest'
import { HEADS } from '../../data/heads.ts'
import { type Animator, createAnimator } from './animator.ts'
import { createVisual, type Visual } from './rigs.ts'
import { BONE_INDEX, BONE_STRIDE, BONES, type Bone, solveSkeleton } from './skeleton.ts'

const { windup, strike, recover } = HEADS['head.broad']
const LIGHT_HIT = windup + strike
const bones = new Float32Array(BONES.length * BONE_STRIDE)

/** 틱마다 한 번 그리는 개체 하나. 늘 +x로 간다 */
function act(rig: string) {
  const visual: Visual = createVisual(rig)
  const animator: Animator = createAnimator(0)
  let now = 0
  let x = 0
  const step = (
    motion: string,
    motionTick: number,
    motionTicks: number,
    speed = 0,
    frozen = false,
  ) => {
    now += 1
    x += speed / 60
    const view = { motion, motionTick, motionTicks, frozen }
    animator.update(visual, view, motionTick, now, x, 0, 0, now === 1)
    solveSkeleton(visual.frame, animator.pose, bones)
    const at = (bone: Bone, up = 0) => {
      const o = BONE_INDEX[bone] * BONE_STRIDE
      return {
        x: x + bones[o + 9] + bones[o + 3] * up,
        y: bones[o + 10] + bones[o + 4] * up,
        z: bones[o + 11] + bones[o + 5] * up,
      }
    }
    return {
      x,
      head: at('tool', 0.84),
      feet: [at('shinL', -visual.frame.shin), at('shinR', -visual.frame.shin)],
    }
  }
  return { animator, step }
}

describe('걸음', () => {
  test.each([
    ['player', 'run', 5.5],
    ['enemy.shambler', 'walk', 2.4],
    ['enemy.lidbearer', 'walk', 2.6],
    ['enemy.lunger', 'walk', 4.5],
  ])('%s의 디딘 발은 월드에서 미끄러지지 않는다', (rig, motion, speed) => {
    const { step } = act(rig)
    for (let i = 1; i <= 60; i++) step(motion, i, 0, speed)
    const low = [Infinity, Infinity]
    const track = Array.from({ length: 90 }, (_, i) => step(motion, 61 + i, 0, speed).feet)
    for (const feet of track) for (const f of [0, 1]) low[f] = Math.min(low[f], feet[f].y)
    let planted = 0
    for (let i = 1; i < track.length; i++) {
      for (const f of [0, 1]) {
        // 두 틱 모두 바닥에 닿아 있을 때만 디딘 것이다
        if (track[i][f].y > low[f] + 0.004 || track[i - 1][f].y > low[f] + 0.004) continue
        planted += 1
        const slid = Math.abs(track[i][f].x - track[i - 1][f].x)
        expect(slid, `${rig} ${i} ${f}`).toBeLessThan((0.25 * speed) / 60)
      }
    }
    expect(planted).toBeGreaterThan(20)
  })

  test('제자리에서 달리는 동작을 받아도 다리를 젓지 않는다', () => {
    const { step } = act('player')
    for (let i = 1; i <= 30; i++) step('run', i, 0, 0)
    const before = step('run', 31, 0, 0).feet[0].x
    expect(step('run', 32, 0, 0).feet[0].x).toBeCloseTo(before, 2)
  })
})

describe('판정과 그림', () => {
  test.each(['light1', 'light2', 'light3'])('%s의 메머리는 판정 틱에 몸 앞에 있다', (motion) => {
    const { animator, step } = act('player')
    for (let i = 1; i <= 10; i++) step('idle', i, 0)
    animator.swing(LIGHT_HIT, strike)
    let shown = step(motion, 1, windup + strike + recover)
    for (let i = 2; i <= LIGHT_HIT; i++) shown = step(motion, i, windup + strike + recover)
    expect(shown.head.x).toBeGreaterThan(1)
    expect(Math.abs(shown.head.z)).toBeLessThan(0.9)
    expect(shown.head.y).toBeGreaterThan(0.2)
    expect(shown.head.y).toBeLessThan(1.5)
  })

  test('강공격은 뒤에서 크게 돌아 마지막 타격 틱에 앞을 친다', () => {
    const { animator, step } = act('player')
    let back = 0
    for (let i = 1; i <= 30; i++) back = Math.min(back, step('charge', i, 30).head.x)
    expect(back).toBeLessThan(-0.7)
    animator.swing(6, 6)
    let front = 0
    for (let i = 1; i <= 6; i++) front = step('heavy', i, 24).head.x
    expect(front).toBeGreaterThan(1.1)
  })

  test('맞히면 히트스톱 동안 메머리가 맞은 자리에 멈춘다', () => {
    const { animator, step } = act('player')
    const total = windup + strike + recover
    animator.swing(LIGHT_HIT, strike)
    for (let i = 1; i < LIGHT_HIT; i++) step('light1', i, total)
    animator.land()
    const hit = step('light1', LIGHT_HIT, total).head
    for (let i = 0; i < 3; i++) {
      const held = step('light1', LIGHT_HIT, total, 0, true).head
      expect(Math.hypot(held.x - hit.x, held.y - hit.y, held.z - hit.z)).toBeLessThan(0.02)
    }
    // 풀리면 앞으로만 간다
    const after = step('light1', LIGHT_HIT + 2, total).head
    expect(Math.hypot(after.x - hit.x, after.z - hit.z)).toBeGreaterThan(0.05)
  })
})

test('동작이 바뀌어도 메머리가 한 틱에 순간 이동하지 않는다', () => {
  const total = windup + strike + recover
  const { animator, step } = act('player')
  const plan: [string, number, number, number][] = [
    ['idle', 12, 0, 0],
    ['run', 20, 0, 5.5],
    ['light1', total, total, 0],
    ['light2', total, total, 0],
    ['light3', total, total, 0],
    ['run', 20, 0, 5.5],
    ['roll', 20, 20, 13.5],
    ['idle', 20, 0, 0],
    ['stagger', 18, 18, 0],
    ['charge', 12, 30, 0],
    ['roll', 20, 20, 13.5],
    ['quench', 45, 45, 0],
    ['idle', 20, 0, 0],
    ['dead', 60, 0, 0],
  ]
  let last: { x: number; y: number; z: number } | null = null
  for (const [motion, ticks, motionTicks, speed] of plan) {
    if (motion.startsWith('light')) animator.swing(LIGHT_HIT, strike)
    for (let i = 1; i <= ticks; i++) {
      const { x, head } = step(motion, i, motionTicks, speed)
      const own = { x: head.x - x, y: head.y, z: head.z }
      if (last) {
        const jump = Math.hypot(own.x - last.x, own.y - last.y, own.z - last.z)
        // 가장 빠른 담금의 내리꽂기가 한 틱에 1.14 m다. 그보다 멀면 끊긴 것이다
        expect(jump, `${motion} ${i}`).toBeLessThan(1.2)
      }
      last = own
    }
  }
})
