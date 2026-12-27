import { describe, expect, test } from 'vitest'
import { HEAD_IDS } from '../../../data/heads.ts'
import { JOB_SKILL_DEFS } from '../../../data/jobSkills.ts'
import { jobHead } from '../../../data/jobs.ts'
import type { HeadId, SkillId } from '../../../shared/ids.ts'
import { JOB_IDS, type JobId } from '../../../shared/jobs.ts'
import type { RenderView } from '../../types.ts'
import { whirlOf } from '../actors.ts'
import { createAct } from '../motion.ts'
import { createPose } from '../rigs.ts'
import { BONE_INDEX, BONE_STRIDE, BONES, solveSkeleton } from '../skeleton.ts'
import { swungChain, WEIGHT_SPAN } from './chainer.ts'
import { dressed } from './gear.ts'
import { bodyOf, strikingEnd } from './jobs.ts'

const SKILLS = [
  ...Object.keys(JOB_SKILL_DEFS),
  ...['bellowsBreath', 'sparkCast', 'anvilStance', 'runnerHook', 'echoStake', 'hammerRush'],
  ...['pinNail', 'slagThrow', 'quenchSplash', 'emberCloak', 'addedTemper'],
].map((id) => (id.startsWith('skill.') ? id : `skill.${id}`) as SkillId)
const MOTIONS = ['idle', 'run', 'light1', 'light2', 'light3', 'charge', 'heavy', 'quench'].concat([
  ...['roll', 'flask', 'stagger', 'dead'],
  ...SKILLS,
])

function solve(job: JobId, head: HeadId, motion: string, tick: number) {
  const visual = bodyOf(job, head)
  const pose = createPose()
  const isSkill = motion.startsWith('skill.')
  const act = createAct(isSkill ? 'skill' : motion, tick, 24)
  act.head = head
  act.clock = tick / 60
  if (isSkill) act.skill = motion as SkillId
  visual.pose(act, pose)
  const bones = new Float32Array(BONES.length * BONE_STRIDE)
  solveSkeleton(visual.frame, pose, bones)
  return { visual, pose, bones }
}
const at = (b: Float32Array, bone: keyof typeof BONE_INDEX) =>
  b.subarray(BONE_INDEX[bone] * BONE_STRIDE + 9, BONE_INDEX[bone] * BONE_STRIDE + 12)
const gap = (a: Float32Array, b: Float32Array) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

describe('직업의 몸', () => {
  test('어느 직업의 어느 동작에서도 축이 뒤집히지 않고 팔다리의 길이가 같다', () => {
    for (const job of JOB_IDS) {
      for (const motion of MOTIONS) {
        for (const tick of [0, 5, 12, 17, 24]) {
          const { visual, bones: b } = solve(job, 'head.broad', motion, tick)
          const name = `${job} ${motion} ${tick}`
          for (let o = 0; o < b.length; o += BONE_STRIDE) {
            const det =
              b[o] * (b[o + 4] * b[o + 8] - b[o + 5] * b[o + 7]) -
              b[o + 1] * (b[o + 3] * b[o + 8] - b[o + 5] * b[o + 6]) +
              b[o + 2] * (b[o + 3] * b[o + 7] - b[o + 4] * b[o + 6])
            expect(det, `${name} ${BONES[o / BONE_STRIDE]}`).toBeCloseTo(1, 3)
          }
          const { upperArm, lowerArm, thigh } = visual.frame
          expect(gap(at(b, 'upperArmR'), at(b, 'lowerArmR')), name).toBeCloseTo(upperArm, 3)
          expect(gap(at(b, 'lowerArmL'), at(b, 'handL')), name).toBeCloseTo(lowerArm, 3)
          expect(gap(at(b, 'thighL'), at(b, 'shinL')), name).toBeCloseTo(thigh, 3)
        }
      }
    }
  })

  test('사슬은 손에서 추까지 이어지고, 판정 틱의 추는 사거리 안쪽 끝에 있다', () => {
    for (const head of HEAD_IDS) {
      for (const [step, motion] of (['light1', 'light2', 'light3'] as const).entries()) {
        const { pose, bones } = solve('job.chain', head, motion, 12)
        const chain = swungChain(pose, bones, head)
        const b = new Float32Array(BONES.length * BONE_STRIDE)
        solveSkeleton(chain.frame, pose, b)
        const links = chain.parts.filter(({ shape }) => shape === 'chainerLink').length / 2
        for (let i = 0; i + 1 < links; i++) {
          const o = i * BONE_STRIDE
          for (let k = 0; k < 3; k++) {
            expect(b[o + 9 + k] + 0.5 * b[o + k]).toBeCloseTo(b[o + BONE_STRIDE + 9 + k], 3)
          }
        }
        const w = WEIGHT_SPAN.bone * BONE_STRIDE + 9
        const shape = jobHead('job.chain', head).light[step]
        const reach = shape.kind === 'sector' ? shape.radius : shape.length
        const far = Math.hypot(b[w], b[w + 2])
        expect(far, `${head} ${motion}`).toBeGreaterThan(reach - 0.6)
        expect(far, `${head} ${motion}`).toBeLessThanOrEqual(reach)
      }
    }
  })

  test('무기는 메머리마다 모양이 다르고, 달아오르는 끝이 있다', () => {
    for (const job of JOB_IDS) {
      const { pose, bones } = solve(job, 'head.broad', 'idle', 0)
      const looks = HEAD_IDS.map((head) => {
        const { parts } = job === 'job.chain' ? swungChain(pose, bones, head) : bodyOf(job, head)
        return JSON.stringify(parts)
      })
      expect(new Set(looks).size, job).toBe(3)
      for (const head of HEAD_IDS) {
        const [low, high] = strikingEnd(job, head, 'light1')
        expect(high).toBeGreaterThan(low)
      }
    }
  })

  test('둘레를 치는 강공격과 3타에서만 몸이 돌고, 판정 틱에는 앞을 본다', () => {
    const turn = (job: JobId, motion: 'heavy' | 'light1' | 'light3', tick = 10) =>
      whirlOf(
        { motion, head: 'head.broad' } as RenderView['player'],
        tick,
        { hit: 12, strike: 5 },
        job,
      )
    expect(Math.abs(turn('job.chain', 'heavy'))).toBeGreaterThan(1)
    expect(turn('job.chain', 'heavy', 12)).toBe(0)
    expect(Math.abs(turn('job.edge', 'light3'))).toBeGreaterThan(1)
    expect(turn('job.edge', 'heavy')).toBe(0)
    expect(turn('job.chain', 'light1')).toBe(0)
  })

  test('등급의 테가 하나여도 두 끌날에 하나씩 두른다', () => {
    const worn = { equipped: { 'slot.head': { tier: 'blackIron' } } } as unknown as NonNullable<
      RenderView['run']
    >
    const { parts } = dressed(bodyOf('job.edge', 'head.broad'), worn, 'job.edge')
    expect(parts.filter(({ shape }) => shape === 'gearBand').map(({ bone }) => bone)).toEqual([
      'tool',
      'hang',
    ])
  })
})
