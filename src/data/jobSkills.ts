// 직업의 고유 스킬 열둘과 갈래(jobs.md의 2절, 03의 직업 절). 틱, m, W의 배수다. 값은 모두 `[가설]`이다.
import type { JobSkillId } from '../shared/jobs.ts'
import type { SkillDef } from './skills.ts'

const NONE: SkillDef['heated'] = { rings: [], burningTicks: 0 }
/** 달군 형은 따로 적지 않으면 이만큼 세지고 불을 붙인다 */
export const JOB_HEATED = { power: 1.3, burningTicks: 180 } as const
const plain = { heatGain: 0, knockback: 0, heated: { ...NONE, burningTicks: 180 } }

/** 도형은 기본 형의 것이다. 커서 자리에 놓는 것은 그 자리의 도형이다. `strike`의 끝이 판정 틱이다 */
export const JOB_SKILL_DEFS = {
  'skill.leapSlam': {
    ...{ cooldownTicks: 240, windup: 6, strike: 18, recover: 12, power: 2.2, ...plain },
    shape: { kind: 'circle', radius: 4 },
    knockback: 2.5,
  },
  'skill.steamBurst': {
    ...{ cooldownTicks: 360, windup: 10, strike: 4, recover: 14, power: 1.2, ...plain },
    shape: { kind: 'circle', radius: 6 },
  },
  'skill.fullForge': {
    ...{ cooldownTicks: 1_200, windup: 10, strike: 4, recover: 10, power: 0, ...plain },
    shape: { kind: 'circle', radius: 4 },
  },
  'skill.fireball': {
    ...{ cooldownTicks: 150, windup: 9, strike: 4, recover: 11, power: 2, ...plain },
    shape: { kind: 'circle', radius: 3 },
  },
  'skill.fireWall': {
    ...{ cooldownTicks: 360, windup: 10, strike: 4, recover: 12, power: 0.6, ...plain },
    shape: { kind: 'lane', length: 8, width: 1.6 },
  },
  'skill.emberRain': {
    ...{ cooldownTicks: 840, windup: 14, strike: 4, recover: 12, power: 0.9, ...plain },
    shape: { kind: 'circle', radius: 6 },
  },
  /** `strike`가 도는 동안이다 */
  'skill.chainWhirl': {
    ...{ cooldownTicks: 360, windup: 8, strike: 120, recover: 10, power: 0.38, ...plain },
    shape: { kind: 'circle', radius: 4.8 },
  },
  'skill.weightPull': {
    ...{ cooldownTicks: 300, windup: 12, strike: 5, recover: 14, power: 1, ...plain },
    shape: { kind: 'sector', radius: 10, degrees: 100 },
  },
  'skill.ironBind': {
    ...{ cooldownTicks: 840, windup: 12, strike: 4, recover: 12, power: 0.6, ...plain },
    shape: { kind: 'circle', radius: 5 },
  },
  'skill.edgeDash': {
    ...{ cooldownTicks: 180, windup: 4, strike: 8, recover: 8, power: 1.9, ...plain },
    shape: { kind: 'lane', length: 7, width: 2 },
  },
  'skill.bladeFan': {
    ...{ cooldownTicks: 270, windup: 8, strike: 4, recover: 10, power: 0.8, ...plain },
    shape: { kind: 'circle', radius: 7 },
  },
  /** `strike`가 옮겨 다니며 치는 동안이고 내내 무적이다 */
  'skill.edgeFlurry': {
    ...{ cooldownTicks: 960, windup: 6, strike: 90, recover: 10, power: 1.5, ...plain },
    shape: { kind: 'circle', radius: 7 },
  },
} as const satisfies Record<JobSkillId, SkillDef>

export const LEAP = {
  /** 커서 쪽으로 뛰는 가장 먼 거리 */
  reach: 7,
  wide: 5.5,
  again: { delay: 20, share: 0.6 },
} as const

export const STEAM = {
  slow: { ticks: 180, power: 0.4 },
  /** 맞은 적마다 차는 최대 생명의 비율과 한 번의 상한. 갈래 a는 둘 다 두 배다 */
  heal: { each: 0.015, most: 0.12 },
  warm: 2,
  wet: { ticks: 240, cracks: 1 },
} as const

export const FORGE = {
  ticks: 480,
  long: 720,
  /** 모든 피해에 곱하는 몫. 달군 형은 뒤의 것이고 둘레(`shape`)에 불을 붙인다 */
  more: 0.3,
  heatedMore: 0.39,
  /** 울리는 메. 약공격마다 앞으로 뻗는 충격 */
  ring: { length: 5, width: 2, power: 0.6 },
} as const

export const FIREBALL = {
  reach: 14,
  /** m/s */
  speed: 24,
  radius: 0.45,
  three: { count: 3, degrees: 40, share: 0.55 },
  /** 뚫고 지나가며 한 번씩 주는 피해. 끝의 터짐은 그대로다 */
  pierce: { power: 1.6 },
} as const

export const FIRE_WALL = {
  reach: 8,
  ticks: 360,
  everyTicks: 30,
  long: 12,
  /** 두르는 담. 고리의 두께는 담의 폭과 같다 */
  ring: 3.5,
} as const

export const EMBER_RAIN = {
  reach: 10,
  ticks: 180,
  count: 12,
  /** 하나가 떨어져 터지는 반경 */
  drop: 2,
  long: { ticks: 300, count: 20 },
  dense: { radius: 3.5, power: 1.5 },
} as const

export const WHIRL = {
  everyTicks: 12,
  /** 도는 동안의 걸음(평소의 배수) */
  walk: 0.75,
  long: 180,
  /** 감아 돌리기. 맞을 때마다 안으로 끌려오는 거리 */
  pull: 0.8,
} as const

export const PULL = {
  /** 끌려와 서는 자리. 플레이어의 중심에서다 */
  stop: 2.5,
  pullTicks: 12,
  holdTicks: 60,
  round: 8,
  crash: { power: 1.4, radius: 2.5 },
} as const

export const BIND = {
  reach: 9,
  ticks: 180,
  tough: 270,
  /** 정예는 이 몫만 묶인다 */
  elite: 0.5,
  /** 묶이지 않는 몸(도편수, 판이 남은 몸)에 거는 둔함 */
  slow: 0.5,
  /** 묶인 적이 더 받는 피해. 도편수는 절반이다 */
  more: 0.2,
  bossMore: 0.1,
  burst: { power: 2.5 },
} as const

export const DASH = {
  /** 남은 날 */
  edge: { delay: 40, power: 0.9 },
} as const

export const FAN = {
  count: 12,
  /** m/s */
  speed: 24,
  radius: 0.35,
  /** 한 적이 한 번 쓸 때 맞는 수. 돌아오는 날은 갈 때와 올 때를 따로 센다 */
  perTarget: 2,
  gather: { degrees: 50, perTarget: 3 },
} as const

export const FLURRY = {
  count: 12,
  many: 18,
  /** 칠 때 적의 몸에서 떨어져 서는 거리 */
  standOff: 0.8,
  /** 이보다 멀면 닿지 못한 것이다 */
  reach: 2.5,
  /** 한 번마다 맞은 적의 둘레를 함께 벤다 */
  splash: 1.5,
  last: { radius: 4, power: 3.5 },
} as const
