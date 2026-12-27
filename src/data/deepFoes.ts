// 새 적 넷과 도둑, 작은 바퀴의 정의(02의 9.7절). 틱과 m, 공격 계수는 D의 배수다. 값은 모두 [가설]이다.
import type { AttackDef, EnemyDef } from './enemies.ts'

const STRIKE = 5

export const DEEP_ATTACKS = {
  // 다 차면 스스로 터진다. 둘레의 다른 적도 크게 다친다(ai/deepFoes.ts)
  'attack.sparkerBurst': {
    id: 'attack.sparkerBurst',
    shape: { kind: 'circle', radius: 2 },
    windupTicks: 42,
    strikeTicks: STRIKE,
    recoverTicks: 10,
    restTicks: 60,
    groundTelegraph: true,
    forward: 0,
    travel: null,
    pick: { min: 0, max: 1.1, weight: 100 },
    damageMul: 0.9,
    token: 'none',
  },
  'attack.kindlerProd': {
    id: 'attack.kindlerProd',
    shape: { kind: 'lane', length: 2.6, width: 0.9 },
    windupTicks: 30,
    strikeTicks: STRIKE,
    recoverTicks: 36,
    restTicks: 110,
    groundTelegraph: false,
    forward: 0,
    travel: null,
    pick: { min: 0, max: 2.1, weight: 100 },
    damageMul: 0.7,
    token: 'melee',
    knockback: 1.5,
  },
  'attack.urnShove': {
    id: 'attack.urnShove',
    shape: { kind: 'sector', radius: 2.2, degrees: 110 },
    windupTicks: 34,
    strikeTicks: STRIKE,
    recoverTicks: 40,
    restTicks: 110,
    groundTelegraph: false,
    forward: 0,
    travel: null,
    pick: { min: 0, max: 1.5, weight: 55 },
    damageMul: 0.9,
    token: 'melee',
  },
  'attack.urnSlam': {
    id: 'attack.urnSlam',
    shape: { kind: 'circle', radius: 2.4 },
    windupTicks: 64,
    strikeTicks: STRIKE,
    recoverTicks: 60,
    restTicks: 180,
    groundTelegraph: true,
    forward: 1.2,
    travel: null,
    pick: { min: 0, max: 1.6, weight: 45 },
    damageMul: 1.7,
    token: 'melee',
  },
  'attack.cartShove': {
    id: 'attack.cartShove',
    shape: { kind: 'sector', radius: 3.2, degrees: 120 },
    windupTicks: 48,
    strikeTicks: STRIKE,
    recoverTicks: 45,
    restTicks: 110,
    groundTelegraph: true,
    forward: 0,
    travel: null,
    pick: { min: 0, max: 2, weight: 100 },
    damageMul: 1.4,
    token: 'melee',
    knockback: 1.5,
    uncut: true,
  },
  // 판정은 예고가 다 찬 틱에 띠 전체다. 몸은 `leadTicks` 먼저 나가 `ticks`틱을 달린다
  'attack.cartCharge': {
    id: 'attack.cartCharge',
    shape: { kind: 'lane', length: 14, width: 2.2 },
    windupTicks: 66,
    strikeTicks: 24,
    recoverTicks: 50,
    restTicks: 150,
    groundTelegraph: true,
    forward: 0,
    travel: { distance: 14, ticks: 30, leadTicks: 9, missTicks: 50 },
    // 휘두르기가 닿는 거리(2 m) 밖에서만 고른다. 둘의 거리가 겹치지 않는다
    pick: { min: 2.05, max: 7, weight: 100 },
    damageMul: 2.2,
    token: 'melee',
    knockback: 2,
    uncut: true,
  },
  'attack.wheeletDash': {
    id: 'attack.wheeletDash',
    shape: { kind: 'lane', length: 9, width: 1.4 },
    windupTicks: 48,
    strikeTicks: 16,
    recoverTicks: 50,
    restTicks: 120,
    groundTelegraph: true,
    forward: 0,
    travel: { distance: 9, ticks: 18, leadTicks: 7, missTicks: 70 },
    pick: { min: 0, max: 7, weight: 100 },
    damageMul: 1.1,
    token: 'melee',
  },
  // 굴림바퀴가 직접 쏜다. 고르는 적이 없다(ai/millWheel.ts)
  'attack.wheelSpark': {
    id: 'attack.wheelSpark',
    shape: { kind: 'lane', length: 11, width: 0.5 },
    windupTicks: 60,
    strikeTicks: STRIKE,
    recoverTicks: 0,
    restTicks: 0,
    groundTelegraph: false,
    forward: 0,
    travel: null,
    pick: { min: 0, max: 0, weight: 0 },
    damageMul: 0.7,
    token: 'none',
    projectile: { count: 1, gapTicks: 1, speed: 11, radius: 0.25 },
  },
} as const satisfies Record<string, AttackDef>

const PLAIN = { frontShield: false, plates: 0, quenchable: true } as const
const HEAVY = ['status.stun', 'status.displaced', 'status.lured'] as const

export const DEEP_ENEMIES = {
  // 약공격 한 대에 쓰러지고 그 자리에서 터진다
  'enemy.sparker': {
    ...PLAIN,
    weight: 'light',
    radius: 0.35,
    speed: 4.6,
    healthMul: 0.25,
    turnDegPerSec: 420,
    attacks: [DEEP_ATTACKS['attack.sparkerBurst']],
    immune: [],
    staggerTicks: { light: 14, heavy: 20 },
  },
  'enemy.kindler': {
    ...PLAIN,
    radius: 0.4,
    speed: 2.8,
    healthMul: 0.9,
    turnDegPerSec: 240,
    attacks: [DEEP_ATTACKS['attack.kindlerProd']],
    immune: [],
    staggerTicks: { light: 14, heavy: 20 },
    keep: { min: 6, max: 9, near: 3 },
  },
  'enemy.ashUrn': {
    ...PLAIN,
    weight: 'heavy',
    radius: 0.7,
    speed: 1.7,
    healthMul: 2.6,
    turnDegPerSec: 120,
    attacks: [DEEP_ATTACKS['attack.urnShove'], DEEP_ATTACKS['attack.urnSlam']],
    immune: [],
    staggerTicks: { light: 0, heavy: 20 },
  },
  'enemy.ironCart': {
    ...PLAIN,
    weight: 'heavy',
    radius: 0.9,
    speed: 2.3,
    healthMul: 6,
    turnDegPerSec: 110,
    attacks: [DEEP_ATTACKS['attack.cartShove'], DEEP_ATTACKS['attack.cartCharge']],
    immune: HEAVY,
    staggerTicks: { light: 0, heavy: 0 },
    elite: true,
  },
  // 달아나는 움직임은 들판의 사건이 정한다(sim/events). 싸우지 않는다
  'enemy.scrapThief': {
    ...PLAIN,
    weight: 'light',
    radius: 0.4,
    speed: 5.4,
    healthMul: 4,
    turnDegPerSec: 540,
    attacks: [],
    immune: ['status.lured'],
    staggerTicks: { light: 0, heavy: 8 },
  },
  'enemy.wheelet': {
    ...PLAIN,
    radius: 0.6,
    speed: 3.2,
    healthMul: 3,
    turnDegPerSec: 300,
    attacks: [DEEP_ATTACKS['attack.wheeletDash']],
    immune: [],
    staggerTicks: { light: 0, heavy: 20 },
  },
} as const satisfies Record<string, EnemyDef>

/** 부싯돌이의 터짐. 힘은 비틀쇠의 온 생명(그 레벨의 4W)에 대한 비율이다 */
export const SPARK = {
  radius: 2.6,
  power: 0.6,
  /** 도편수에게는 이만큼만 듣는다 */
  bossShare: 0.5,
  /** 쓰러진 뒤 터지기까지. 사슬이 눈에 보이게 이어진다 */
  fuseTicks: 9,
  /** 한 틱에 터지는 수의 상한과, 기다리는 것의 상한. 넘치면 다음 틱으로 밀린다 */
  perTick: 2,
  most: 48,
} as const

/** 불돋이가 달구는 둘레(m)와 배수 */
export const KINDLE = { radius: 8, speed: 1.25, damage: 1.25 } as const

/** 재항아리가 깨지면 나오는 것 */
export const URN = { pieces: 4, apart: 1.1 } as const

/** 무쇠 수레. 박으면 `crashTicks` 동안 묶여 `openMul`배로 맞는다. 치인 작은 적은 `ram`만큼(비틀쇠의 온 생명에 대한 비율) 다친다 */
export const CART = {
  crashTicks: 150,
  openMul: 2,
  ram: { power: 0.7, reach: 0.4, away: 2.2, ticks: 12 },
} as const
