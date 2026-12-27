// 점수로 익히는 스킬 여섯과 고개 제단의 둘, 갈래와 단계(spec/growth.md의 5절). 틱, m, W의 배수, 0.1 단위 열기다.
// 못골과 지역 제단의 넷은 skills.ts의 `SKILLS`에, 직업의 고유 스킬 열둘은 jobSkills.ts에 있다.
import type { SkillId } from '../shared/ids.ts'
import type { JobSkillId } from '../shared/jobs.ts'
import { JOB_SKILL_DEFS } from './jobSkills.ts'
import { type ReadySkillId, SKILLS, type SkillDef } from './skills.ts'

const NONE: SkillDef['heated'] = { rings: [], burningTicks: 0 }
const quiet = { heatGain: 0, knockback: 0, heated: NONE }

/** 도형은 기본 형의 것이다. 커서 자리에 놓는 것은 그 자리의 도형이다 */
export const LEARNED = {
  'skill.runnerHook': {
    ...{ cooldownTicks: 200, windup: 12, strike: 6, recover: 16, power: 1, ...quiet },
    shape: { kind: 'lane', length: 12, width: 1.2 },
  },
  'skill.echoStake': {
    ...{ cooldownTicks: 360, windup: 14, strike: 4, recover: 12, power: 0.4, ...quiet },
    shape: { kind: 'circle', radius: 3.75 },
  },
  'skill.hammerRush': {
    ...{ cooldownTicks: 180, windup: 8, strike: 10, recover: 12, power: 1.6, ...quiet },
    shape: { kind: 'lane', length: 5, width: 1.6 },
  },
  'skill.pinNail': {
    ...{ cooldownTicks: 150, windup: 12, strike: 4, recover: 14, power: 2.6, ...quiet },
    shape: { kind: 'lane', length: 3.5, width: 1 },
  },
  'skill.slagThrow': {
    ...{ cooldownTicks: 230, windup: 14, strike: 4, recover: 14, power: 1.2, ...quiet },
    shape: { kind: 'circle', radius: 3.1 },
  },
  'skill.quenchSplash': {
    ...{ cooldownTicks: 310, windup: 10, strike: 4, recover: 14, power: 0.6, ...quiet },
    shape: { kind: 'circle', radius: 6.25 },
  },
  'skill.emberCloak': {
    ...{ cooldownTicks: 400, windup: 6, strike: 4, recover: 10, power: 0.25, ...quiet },
    shape: { kind: 'circle', radius: 2.75 },
  },
  'skill.addedTemper': {
    ...{ cooldownTicks: 540, windup: 10, strike: 4, recover: 12, power: 0, ...quiet },
    shape: null,
  },
} as const satisfies Record<Exclude<SkillId, ReadySkillId | JobSkillId>, SkillDef>

const ALL: Readonly<Record<SkillId, SkillDef>> = { ...SKILLS, ...LEARNED, ...JOB_SKILL_DEFS }
export const skillDefOf = (id: SkillId): SkillDef => ALL[id]

/** 단계마다 더하는 피해와 줄어드는 재사용 */
export const RANK = { power: 0.08, cooldown: 0.02 } as const

/** 탕도 갈고리. 끌려온 적은 `holdTicks` 동안 공격하지 못한다 */
export const HOOK = {
  stop: 1.5,
  pullTicks: 12,
  holdTicks: 24,
  long: 15,
  strike: { power: 1.6, cracks: 1 },
} as const

/** 되울림 말뚝. 시간은 세계 틱이다. `lure`는 적이 말뚝을 노리는 거리(기본 형, 달군 형)다 */
export const STAKE = {
  reach: 6,
  ticks: 360,
  deepTicks: 540,
  radius: 3.75,
  denseRadius: 6,
  power: 0.4,
  light: 6,
  slow: { ticks: 60 },
  lure: [8, 12],
} as const

export const RUSH = {
  push: 1,
  furrowWidth: 1,
  long: 9,
  /** 되짚기. 끝난 뒤 이 틱 안에 다시 누르면 되돌아 달린다 */
  back: { ticks: 90, power: 0.8 },
} as const

export const NAIL = {
  cracks: 2,
  heated: { power: 3.4, cracks: 3 },
  deep: 2,
  row: 1.8,
} as const

export const SLAG = {
  reach: 8,
  heated: { radius: 4.4, burningTicks: 180 },
  pool: { ticks: 240, power: 0.25, wide: 2, thick: 0.4 },
} as const

export const SPLASH = {
  wetTicks: 240,
  heatedWetTicks: 360,
  plates: 1,
  cold: { power: 0.4, ticks: 120 },
  clear: { heal: 0.05 },
} as const

export const CLOAK = {
  ticks: 360,
  everyTicks: 30,
  heated: { ticks: 480, barrier: 0.1 },
  thick: 0.1,
  burningTicks: 60,
} as const

export const ADDED = {
  ticks: 300,
  perRank: 60,
  long: { ticks: 480, most: 1.3 },
} as const

/** 옛 스킬 넷의 갈래 */
export const OLD_BRANCH = {
  ringIron: { radius: 2, again: { delay: 8, radius: 5, power: 0.6 } },
  bellowsBreath: { a: { degrees: 130, knockback: 6 }, b: { heat: 100, knockback: 2 } },
  sparkCast: { a: { count: 7, degrees: 56 }, b: { degrees: 20, perTarget: 3 } },
  anvilStance: { a: { strike: 33 }, b: { power: 3, heat: 100 } },
} as const
