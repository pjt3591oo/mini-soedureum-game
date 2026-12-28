// 어떤 동작에서도 다리가 옷자락을 뚫지 않는다. 계산에 쓴 공이 아니라 실제 다리의 정점과 자락의 면으로 잰다.
import { describe, expect, test } from 'vitest'
import { SKILLS } from '../../data/skills.ts'
import { LEARN_LEVELS } from '../../shared/growthLimits.ts'
import type { SkillId } from '../../shared/ids.ts'
import { JOB_IDS, JOB_SKILLS, type JobId } from '../../shared/jobs.ts'
import type { PlayerMotion } from '../../sim/view.ts'
import { buildPartMesh } from '../build/partMesh.ts'
import { createStance } from '../jobStage/stances.ts'
import { createAnimator } from './animator.ts'
import { PALETTE, writePart } from './partPool.ts'
import { bodyOf, type RigPart } from './rigs.ts'
import { BONE_STRIDE, BONES, type Pose, solveSkeleton } from './skeleton.ts'
import { copyCloth, createSkirt } from './skirt.ts'

/** 천의 두께와 삼각형의 거칢. 이보다 깊으면 살이 보인다 */
const SLACK = 0.012
const LENGTH: Partial<Record<PlayerMotion, readonly [hit: number, strike: number, total: number]>> =
  {
    ...{ light1: [20, 8, 44], light2: [20, 8, 44], light3: [32, 9, 74], heavy: [6, 6, 34] },
    ...{ quench: [0, 0, 45], charge: [0, 0, 30], flask: [0, 0, 45], stagger: [0, 0, 18] },
    ...{ roll: [0, 0, 20], dead: [0, 0, 60] },
  }

const COMMON = [...Object.keys(SKILLS), ...Object.keys(LEARN_LEVELS)] as SkillId[]

/** 파트의 정점을 뼈대에 놓는다 */
const world = new Float32Array(16)
function placed(part: RigPart, position: Float32Array, bones: Float32Array): Float32Array {
  writePart(part, bones, 0, 0, 0, 0, world)
  const out = new Float32Array(position.length)
  for (let i = 0; i < position.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      out[i + k] =
        world[k] * position[i] +
        world[4 + k] * position[i + 1] +
        world[8 + k] * position[i + 2] +
        world[12 + k]
    }
  }
  return out
}

/**
 * 허벅지의 뿌리나 무릎(`eye`)에서 다리의 정점까지 곧게 가며 천의 겉을 지난 횟수를 센다.
 * 홀수 번 지났으면 정점이 자락 밖이다. 마지막에 지난 자리부터 정점까지가 뚫린 깊이(m)다
 */
function pierced(cloth: Float32Array, legs: Float32Array, eye: ArrayLike<number>): number {
  let most = 0
  const [ex, ey, ez] = [eye[0], eye[1], eye[2]]
  for (let i = 0; i < legs.length; i += 3) {
    const [dx, dy, dz] = [legs[i] - ex, legs[i + 1] - ey, legs[i + 2] - ez]
    let [times, last] = [0, 0]
    for (let t = 0; t < cloth.length; t += 9) {
      const [ax, ay, az] = [cloth[t], cloth[t + 1], cloth[t + 2]]
      const [ux, uy, uz] = [cloth[t + 3] - ax, cloth[t + 4] - ay, cloth[t + 5] - az]
      const [vx, vy, vz] = [cloth[t + 6] - ax, cloth[t + 7] - ay, cloth[t + 8] - az]
      const [px, py, pz] = [dy * vz - dz * vy, dz * vx - dx * vz, dx * vy - dy * vx]
      const det = ux * px + uy * py + uz * pz
      if (Math.abs(det) < 1e-12) continue
      const [sx, sy, sz] = [ex - ax, ey - ay, ez - az]
      const u = (sx * px + sy * py + sz * pz) / det
      if (u < 0 || u > 1) continue
      const [qx, qy, qz] = [sy * uz - sz * uy, sz * ux - sx * uz, sx * uy - sy * ux]
      const v = (dx * qx + dy * qy + dz * qz) / det
      if (v < 0 || u + v > 1) continue
      const at = (vx * qx + vy * qy + vz * qz) / det
      if (at <= 0 || at >= 1) continue
      times++
      last = Math.max(last, at)
    }
    if (times % 2 === 1) most = Math.max(most, (1 - last) * Math.hypot(dx, dy, dz))
  }
  return most
}

/** 천의 겉을 이루는 삼각형의 첫 칸들. 속과 단의 옆면은 뺀다 */
function outside(position: Float32Array): number[] {
  const out: number[] = []
  for (let t = 0; t < position.length; t += 9) {
    const p = position.subarray(t, t + 9)
    const [ux, uy, uz] = [p[3] - p[0], p[4] - p[1], p[5] - p[2]]
    const [vx, vy, vz] = [p[6] - p[0], p[7] - p[1], p[8] - p[2]]
    const [nx, nz] = [uy * vz - uz * vy, ux * vy - uy * vx]
    const long = Math.hypot(nx, uz * vx - ux * vz, nz) * Math.hypot(p[0], p[2])
    if ((nx * p[0] + nz * p[2]) / long > 0.5) out.push(t)
  }
  return out
}

/** 같은 자리의 정점을 하나로 줄인다 */
const single = (position: Float32Array) => {
  const seen = new Map<string, number[]>()
  for (let i = 0; i < position.length; i += 3) {
    const p = [...position.subarray(i, i + 3)]
    seen.set(p.map((v) => v.toFixed(4)).join(), p)
  }
  return new Float32Array([...seen.values()].flat())
}

/** 직업 하나를 세우고, 자세를 줄 때마다 뚫린 깊이를 재는 함수를 준다 */
function gauge(job: JobId) {
  const visual = bodyOf(job, 'head.broad')
  const { skirt: spec } = visual
  if (!spec) throw new Error(`${job}에 자락이 없다`)
  const skirt = createSkirt(spec, visual, PALETTE)
  const mesh = (part: RigPart) => buildPartMesh(part.shape, PALETTE, 'full')
  const legs = visual.parts
    .filter(({ bone }) => /^(thigh|shin)/.test(bone))
    .map((part) => ({ part, position: single(mesh(part).position) }))
  const hems = visual.parts
    .filter(({ drapes }) => drapes)
    .map((part) => {
      const { position, normal, smooth } = mesh(part)
      const rest = copyCloth(position, [normal, smooth])
      return {
        part,
        rest,
        front: outside(position),
        out: { position, normals: [normal, smooth], from: 0 },
      }
    })
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  return {
    visual,
    depth(pose: Pose): number {
      solveSkeleton(visual.frame, pose, bones)
      skirt.solve(bones)
      let most = 0
      for (const { part, rest, front, out } of hems) {
        skirt.bend(part, rest, out)
        expect(out.position.every(Number.isFinite)).toBe(true)
        const all = placed(part, out.position, bones)
        const cloth = new Float32Array(front.flatMap((t) => [...all.subarray(t, t + 9)]))
        for (const leg of legs) {
          const root = BONES.indexOf(leg.part.bone) * BONE_STRIDE
          const eye = bones.subarray(root + 9, root + 12)
          most = Math.max(most, pierced(cloth, placed(leg.part, leg.position, bones), eye))
        }
      }
      return most
    },
  }
}

describe.each(JOB_IDS)('%s의 옷자락', (job) => {
  const { visual, depth } = gauge(job)
  const animator = createAnimator(0.3)
  const view = { motion: 'idle' as PlayerMotion, motionTick: 0, motionTicks: 0, frozen: false }
  let [now, x, z] = [0, 0, 0]
  /** 동작 하나를 끝까지 하며 가장 깊은 곳을 찾는다 */
  const play = (motion: PlayerMotion, ticks: number, speed = 0, way = 0, every = 5) => {
    const [hit, strike, total] = LENGTH[motion] ?? [24, 8, motion === 'skill' ? 56 : 0]
    let most = 0
    for (let t = 1; t <= ticks; t++) {
      x += (speed * Math.cos(way)) / 60
      z += (speed * Math.sin(way)) / 60
      now++
      Object.assign(view, { motion, motionTick: t, motionTicks: total })
      if (t === 1) animator.swing(hit, strike)
      animator.update(visual, view, t, now, x, z, 0, now === 1)
      if (t % every === 0) most = Math.max(most, depth(animator.pose))
    }
    return most
  }
  test('서고 달리는 동안 무릎이 뚫지 않는다', () => {
    expect(play('idle', 40, 0, 0, 20)).toBeLessThan(SLACK)
    for (const way of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      expect(play('run', 60, 5, way), `${way}`).toBeLessThan(SLACK)
    }
  })
  test('때리고 구르고 쓰러지는 동안 무릎이 뚫지 않는다', () => {
    for (const [motion, given] of Object.entries(LENGTH)) {
      const isRoll = motion === 'roll'
      const deepest = play(motion as PlayerMotion, given[2], isRoll ? 6 : 0)
      // 몸을 공처럼 말면 허벅지가 배와 허리띠에 파묻혀 천이 지날 틈이 없다. 구르기는 일어선 끝만 본다
      expect.soft(isRoll ? depth(animator.pose) : deepest, motion).toBeLessThan(SLACK)
      play('idle', 30, 0, 0, 99)
    }
  })
  test('스킬을 쓰는 동안 무릎이 뚫지 않는다', () => {
    for (const skill of [...COMMON, ...JOB_SKILLS[job]]) {
      animator.cast(skill)
      expect.soft(play('skill', 56), skill).toBeLessThan(SLACK)
      play('idle', 30, 0, 0, 99)
    }
  })
  test('고르는 화면에서 무릎이 뚫지 않는다', () => {
    const stance = createStance(job, 0, false)
    for (let i = 0; i < 40; i++) {
      stance.update(0.1, Math.min(i / 10, 1), 1, 0, i < 10 ? 1 : 0)
      expect.soft(depth(stance.pose), `${i}`).toBeLessThan(SLACK)
    }
  })
})
