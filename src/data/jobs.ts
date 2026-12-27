// 직업마다의 기본 공격과 타고난 몫(jobs.md의 1절). 틱, m, W의 배수, 0.1 단위 열기다.
import type { HeadId } from '../shared/ids.ts'
import type { JobId } from '../shared/jobs.ts'
import type { Shape } from '../shared/types.ts'
import { HEADS, HEAVY, type HeadDef } from './heads.ts'

/** 약공격 한 번. `lane`은 풀무잡이의 불줄기이고 벽에서 멈춘다 */
export type JobSwing = Extract<Shape, { kind: 'sector' | 'lane' }>
export type JobHeadDef = Omit<HeadDef, 'light'> & {
  light: readonly [JobSwing, JobSwing, JobSwing]
}
export interface HeavyDef {
  shape: Shape
  charge: number
  strike: number
  recover: number
  mul: number
}
export interface JobDef {
  heads: Readonly<Record<HeadId, JobHeadDef>>
  heavy: HeavyDef
  /** 타고난 몫. 비율은 0.1이 10%다 */
  trait: {
    health: number
    armor: number
    moveSpeed: number
    crit: number
    skillPower: number
    quenchPower: number
    /** 정예와 도편수에게 주는 피해 */
    bigDamage: number
    /** 받는 피해가 줄어드는 비율 */
    hurtLess: number
    /** 약공격이 이 열기부터 적을 태운다. 없으면 null이다 */
    burnFrom: number | null
  }
}

/** 불줄기. 벽을 재는 굵기와, 막은 벽의 겉을 핥는 길이다 */
export const JET = { radius: 0.15, lick: 0.4 } as const
/** 풀무잡이의 약공격이 거는 불의 틱 */
export const BURNING_JET = { ticks: 120 } as const

const arc = (degrees: number, radius: number): JobSwing => ({ kind: 'sector', radius, degrees })
const jet = (length: number, width: number): JobSwing => ({ kind: 'lane', length, width })
const PLAIN: JobDef['trait'] = {
  ...{ health: 0, armor: 0, moveSpeed: 0, crit: 0, skillPower: 0, quenchPower: 0, hurtLess: 0 },
  bigDamage: 0,
  burnFrom: null,
}

export const JOBS: Readonly<Record<JobId, JobDef>> = {
  'job.quencher': { heads: HEADS, heavy: HEAVY, trait: { ...PLAIN, quenchPower: 0.15 } },
  'job.bellows': {
    heads: {
      'head.broad': {
        ...{ critChance: 0.05, windup: 11, strike: 5, recover: 17, lightMul: 1.2, lightHeat: 60 },
        light: [jet(7, 2.4), jet(7, 2.4), arc(80, 6)],
      },
      'head.pick': {
        ...{ critChance: 0.1, windup: 8, strike: 4, recover: 13, lightMul: 0.92, lightHeat: 46 },
        light: [jet(9.5, 1.4), jet(9.5, 1.4), jet(11, 1.8)],
      },
      'head.twin': {
        ...{ critChance: 0.05, windup: 6, strike: 4, recover: 9, lightMul: 0.68, lightHeat: 44 },
        light: [jet(7.5, 1.6), jet(7.5, 1.6), arc(60, 6.5)],
      },
    },
    heavy: { ...HEAVY, shape: { kind: 'lane', length: 12, width: 2.4 }, mul: 2 },
    trait: { ...PLAIN, health: -0.15, skillPower: 0.15, burnFrom: 250 },
  },
  'job.chain': {
    heads: {
      'head.broad': {
        ...{ critChance: 0.05, windup: 13, strike: 6, recover: 18, lightMul: 1, lightHeat: 62 },
        light: [arc(200, 4.8), arc(200, 4.8), arc(360, 5)],
      },
      'head.pick': {
        ...{ critChance: 0.1, windup: 10, strike: 5, recover: 14, lightMul: 0.86, lightHeat: 50 },
        light: [arc(130, 5), arc(130, 5), arc(150, 5.8)],
      },
      'head.twin': {
        ...{ critChance: 0.05, windup: 8, strike: 4, recover: 11, lightMul: 0.6, lightHeat: 47 },
        light: [arc(180, 4.2), arc(180, 4.2), arc(360, 4.4)],
      },
    },
    heavy: { ...HEAVY, shape: { kind: 'circle', radius: 5 }, charge: 34, mul: 1.9 },
    trait: { ...PLAIN, health: 0.2, armor: 8, moveSpeed: -0.04, hurtLess: 0.08, bigDamage: 0.4 },
  },
  'job.edge': {
    heads: {
      'head.broad': {
        ...{ critChance: 0.1, windup: 7, strike: 4, recover: 12, lightMul: 1.02, lightHeat: 52 },
        light: [arc(150, 2.8), arc(150, 2.8), arc(360, 3)],
      },
      'head.pick': {
        ...{ critChance: 0.15, windup: 5, strike: 4, recover: 9, lightMul: 0.8, lightHeat: 44 },
        light: [arc(100, 2.8), arc(100, 2.8), arc(120, 3.3)],
      },
      'head.twin': {
        ...{ critChance: 0.1, windup: 4, strike: 4, recover: 6, lightMul: 0.64, lightHeat: 38 },
        light: [arc(130, 2.5), arc(130, 2.5), arc(360, 2.7)],
      },
    },
    heavy: { ...HEAVY, shape: { kind: 'lane', length: 5.5, width: 1.8 }, charge: 20, mul: 1.8 },
    trait: { ...PLAIN, health: -0.08, moveSpeed: 0.08, crit: 0.08 },
  },
}
export const jobHead = (job: JobId, head: HeadId): JobHeadDef => JOBS[job].heads[head]
