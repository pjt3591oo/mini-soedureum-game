// 스킬(02의 11절). 탕도 갈고리와 되울림 말뚝은 아직 없다. 틱, m, W의 배수, 0.1 단위 열기다.
import type { SkillId } from '../shared/ids.ts'
import type { Shape } from '../shared/types.ts'

export interface SkillDef {
  cooldownTicks: number
  windup: number
  strike: number
  recover: number
  /** 모루 서기는 도형이 없다 */
  shape: Shape | null
  power: number
  /** 빗나가도 얻는 열기. 모루 서기는 받아쳤을 때만 얻는다 */
  heatGain: number
  knockback: number
  /** 달군 형에서 더해지는 것 */
  heated: {
    /** 첫 판정 뒤에 잇따라 번지는 고리 */
    rings: readonly { delay: number; radius: number; power: number }[]
    burningTicks: number
  }
}

export const SKILLS = {
  'skill.ringIron': {
    cooldownTicks: 150,
    windup: 10,
    strike: 5,
    recover: 15,
    shape: { kind: 'circle', radius: 5 },
    power: 2,
    heatGain: 0,
    knockback: 0,
    heated: {
      rings: [
        { delay: 8, radius: 7, power: 1 },
        { delay: 16, radius: 9, power: 1 },
      ],
      burningTicks: 0,
    },
  },
  'skill.bellowsBreath': {
    cooldownTicks: 260,
    windup: 10,
    strike: 5,
    recover: 15,
    shape: { kind: 'sector', radius: 6.25, degrees: 100 },
    power: 0.5,
    heatGain: 300,
    knockback: 4,
    heated: { rings: [], burningTicks: 180 },
  },
  /** 도형은 불똥이 퍼지는 부채꼴이다. 피해는 불똥(`SPARKS`)마다 준다 */
  'skill.sparkCast': {
    cooldownTicks: 180,
    windup: 12,
    strike: 4,
    recover: 14,
    shape: { kind: 'sector', radius: 10, degrees: 40 },
    power: 0.8,
    heatGain: 0,
    knockback: 0,
    heated: { rings: [], burningTicks: 0 },
  },
  /** 타격 구간 내내 모든 방향을 받는다. 달군 형의 고리는 받아친 틱에 바로 터진다 */
  'skill.anvilStance': {
    cooldownTicks: 160,
    windup: 3,
    strike: 24,
    recover: 18,
    shape: null,
    power: 2,
    heatGain: 250,
    knockback: 0,
    heated: { rings: [{ delay: 0, radius: 5, power: 3 }], burningTicks: 0 },
  },
} as const satisfies Partial<Record<SkillId, SkillDef>>

/** 불똥 뿌리기의 불똥. `speed`(m/s)와 `radius`는 문서에 없는 값이다 */
export const SPARKS = {
  count: 5,
  /** 한 적에게 듣는 수 */
  perTarget: 2,
  speed: 30,
  radius: 0.2,
  /** 달군 형이 멈춘 자리에 남기는 불고랑. 길이는 02의 11절, 폭은 7.2절이다 */
  furrow: { kind: 'lane', length: 1.5, width: 1 },
} as const satisfies { furrow: Shape } & Record<string, unknown>

/** 받아쳐진 일반 적이 굳는 틱. 문서에는 길이가 없다. 약공격 두 번이 들어간다 */
export const PARRY_STAGGER_TICKS = 40

/** 지금 만들어 둔 스킬 */
export type ReadySkillId = keyof typeof SKILLS
export const skillOf = (id: ReadySkillId): SkillDef => SKILLS[id]
