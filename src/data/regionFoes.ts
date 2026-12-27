// 지역마다 다른 적 열 종의 정의(02의 9.8절). 틱과 m, 공격 계수는 D의 배수다. 값은 모두 [가설]이다.
import type { AttackDef, EnemyDef } from './enemies.ts'

const STRIKE = 5
/** 예고가 땅에 보이고 제자리에서 치는 공격의 바탕 */
const STILL = {
  strikeTicks: STRIKE,
  groundTelegraph: true,
  forward: 0,
  travel: null,
  token: 'melee',
} as const

export const REGION_ATTACKS = {
  // 뛰어올라 `lob` 안의 플레이어 자리에 내려찍는다. 착지가 판정이다
  'attack.mudStomp': {
    ...STILL,
    id: 'attack.mudStomp',
    shape: { kind: 'circle', radius: 1.3 },
    windupTicks: 44,
    recoverTicks: 30,
    restTicks: 80,
    forward: 3.2,
    travel: { distance: 3.2, ticks: 20, leadTicks: 20, missTicks: 40 },
    lob: { min: 0.6, max: 3.2 },
    pick: { min: 0, max: 2.9, weight: 100 },
    damageMul: 0.9,
  },
  'attack.gaffThrust': {
    ...STILL,
    id: 'attack.gaffThrust',
    shape: { kind: 'lane', length: 5, width: 0.8 },
    windupTicks: 48,
    strikeTicks: 8,
    recoverTicks: 40,
    restTicks: 100,
    pick: { min: 0, max: 4.4, weight: 100 },
    damageMul: 1,
  },
  // 물고 나면 빠져나가 다시 빙 돈다(ai/regionFoes.ts)
  'attack.houndBite': {
    ...STILL,
    id: 'attack.houndBite',
    shape: { kind: 'lane', length: 5, width: 1.1 },
    windupTicks: 40,
    strikeTicks: 8,
    recoverTicks: 14,
    restTicks: 130,
    travel: { distance: 4, ticks: 12, leadTicks: 6, missTicks: 40 },
    pick: { min: 1, max: 4.4, weight: 100 },
    damageMul: 0.9,
  },
  // 예고를 놓는 틱의 플레이어 자리에 떨어진다. 다 찬 틱이 떨어지는 틱이다
  'attack.logToss': {
    ...STILL,
    id: 'attack.logToss',
    shape: { kind: 'circle', radius: 1.5 },
    windupTicks: 70,
    strikeTicks: 10,
    recoverTicks: 40,
    restTicks: 130,
    forward: 9.5,
    lob: { min: 2, max: 9.5 },
    pick: { min: 2, max: 9, weight: 100 },
    damageMul: 1,
    token: 'shoot',
  },
  'attack.crabSweep': {
    ...STILL,
    id: 'attack.crabSweep',
    shape: { kind: 'sector', radius: 2.7, degrees: 170 },
    windupTicks: 46,
    strikeTicks: 8,
    recoverTicks: 44,
    restTicks: 110,
    pick: { min: 0, max: 1.8, weight: 100 },
    damageMul: 1.1,
  },
  'attack.spewCone': {
    ...STILL,
    id: 'attack.spewCone',
    shape: { kind: 'sector', radius: 4, degrees: 60 },
    windupTicks: 56,
    strikeTicks: 22,
    recoverTicks: 44,
    restTicks: 140,
    pick: { min: 0, max: 3.3, weight: 100 },
    damageMul: 1.2,
  },
  // 안쪽 `inner` m는 비어 있다. 맞으면 열기가 식는다
  'attack.frostRing': {
    ...STILL,
    id: 'attack.frostRing',
    shape: { kind: 'circle', radius: 3.2 },
    inner: 1.4,
    windupTicks: 60,
    strikeTicks: 12,
    recoverTicks: 50,
    restTicks: 150,
    pick: { min: 0, max: 2.4, weight: 100 },
    damageMul: 1,
    chill: 120,
  },
  'attack.kiteSwoop': {
    ...STILL,
    id: 'attack.kiteSwoop',
    shape: { kind: 'lane', length: 8, width: 1.3 },
    windupTicks: 52,
    strikeTicks: 18,
    recoverTicks: 24,
    restTicks: 140,
    travel: { distance: 8, ticks: 24, leadTicks: 8, missTicks: 30 },
    pick: { min: 1, max: 6.5, weight: 100 },
    damageMul: 0.9,
  },
  // 곁의 병사가 같은 틱에 함께 내지른다
  'attack.guardThrust': {
    ...STILL,
    id: 'attack.guardThrust',
    shape: { kind: 'lane', length: 3.6, width: 0.9 },
    windupTicks: 48,
    recoverTicks: 40,
    restTicks: 120,
    pick: { min: 0, max: 2.6, weight: 100 },
    damageMul: 1,
  },
  'attack.sledgeFirst': {
    ...STILL,
    id: 'attack.sledgeFirst',
    shape: { kind: 'circle', radius: 1.9 },
    windupTicks: 64,
    strikeTicks: 14,
    recoverTicks: 40,
    restTicks: 160,
    forward: 1.6,
    pick: { min: 0, max: 2, weight: 100 },
    damageMul: 1.4,
  },
  // 고르는 공격이 아니다. 첫 내리침이 끝나면 곧바로 잇는다
  'attack.sledgeSecond': {
    ...STILL,
    id: 'attack.sledgeSecond',
    shape: { kind: 'circle', radius: 3 },
    windupTicks: 50,
    strikeTicks: 8,
    recoverTicks: 70,
    restTicks: 180,
    forward: 1.8,
    pick: { min: 0, max: 0, weight: 0 },
    damageMul: 1.8,
    knockback: 1.5,
  },
} as const satisfies Record<string, AttackDef>

const PLAIN = { frontShield: false, plates: 0, quenchable: true, immune: [] } as const
const LIGHT = { light: 14, heavy: 20 } as const
const STURDY = { light: 0, heavy: 20 } as const

export const REGION_ENEMIES = {
  'enemy.mudHopper': {
    ...PLAIN,
    weight: 'light',
    radius: 0.45,
    speed: 2.6,
    healthMul: 0.7,
    turnDegPerSec: 420,
    attacks: [REGION_ATTACKS['attack.mudStomp']],
    staggerTicks: LIGHT,
  },
  'enemy.gaffer': {
    ...PLAIN,
    radius: 0.4,
    speed: 2.6,
    healthMul: 0.9,
    turnDegPerSec: 220,
    attacks: [REGION_ATTACKS['attack.gaffThrust']],
    staggerTicks: LIGHT,
    keep: { min: 3, max: 4.2, near: 2 },
  },
  'enemy.charHound': {
    ...PLAIN,
    weight: 'light',
    radius: 0.45,
    speed: 5,
    healthMul: 0.7,
    turnDegPerSec: 480,
    attacks: [REGION_ATTACKS['attack.houndBite']],
    staggerTicks: LIGHT,
  },
  'enemy.logThrower': {
    ...PLAIN,
    radius: 0.5,
    speed: 2.4,
    healthMul: 0.85,
    turnDegPerSec: 220,
    attacks: [REGION_ATTACKS['attack.logToss']],
    staggerTicks: LIGHT,
    keep: { min: 6.5, max: 8.5, near: 4 },
  },
  'enemy.slagCrab': {
    ...PLAIN,
    weight: 'heavy',
    radius: 0.6,
    speed: 2.9,
    healthMul: 1.7,
    turnDegPerSec: 260,
    attacks: [REGION_ATTACKS['attack.crabSweep']],
    staggerTicks: STURDY,
  },
  'enemy.spewer': {
    ...PLAIN,
    weight: 'heavy',
    radius: 0.6,
    speed: 2,
    healthMul: 1.5,
    turnDegPerSec: 160,
    attacks: [REGION_ATTACKS['attack.spewCone']],
    staggerTicks: STURDY,
  },
  'enemy.frostBell': {
    ...PLAIN,
    weight: 'light',
    radius: 0.5,
    speed: 2.4,
    healthMul: 1,
    turnDegPerSec: 200,
    attacks: [REGION_ATTACKS['attack.frostRing']],
    staggerTicks: LIGHT,
  },
  'enemy.galeKite': {
    ...PLAIN,
    weight: 'light',
    radius: 0.4,
    speed: 4.4,
    healthMul: 0.6,
    turnDegPerSec: 400,
    attacks: [REGION_ATTACKS['attack.kiteSwoop']],
    staggerTicks: LIGHT,
  },
  'enemy.castGuard': {
    ...PLAIN,
    radius: 0.45,
    speed: 2.5,
    healthMul: 1.1,
    turnDegPerSec: 200,
    attacks: [REGION_ATTACKS['attack.guardThrust']],
    staggerTicks: LIGHT,
  },
  'enemy.sledger': {
    ...PLAIN,
    weight: 'heavy',
    radius: 0.8,
    speed: 1.8,
    healthMul: 3,
    turnDegPerSec: 110,
    attacks: [REGION_ATTACKS['attack.sledgeFirst']],
    staggerTicks: STURDY,
  },
} as const satisfies Record<string, EnemyDef>

/** 진흙뜀이. `every`틱마다 `ticks`틱을 뛴다. 뛰는 동안만 나아가고 `speed`배로 빠르다. `height`는 `aloft01`의 꼭대기다 */
export const HOP = { every: 42, ticks: 24, speed: 1.9, height: 0.28 } as const
/** 숯개와 바람연이 빙 도는 거리(m, 몸 가장자리에서)와, 물고 빠지는 동안의 거리 */
export const PROWL = {
  'enemy.charHound': { hold: 3.6, away: 5 },
  'enemy.galeKite': { hold: 5, away: 5.5 },
} as const
/** 찌끼게의 옆걸음. 플레이어를 보는 방향에서 이만큼 비껴 걷고 `every`틱마다 반대로 꺾는다 */
export const SIDLE = { degrees: 55, every: 80, from: 1.2 } as const
/** 찌끼게가 쓰러진 자리의 뜨거운 웅덩이. 주인 없는 땅 예고이고 다 차면 한 번 끓어오른다. 함께 `most`개까지다 */
export const SLAG_PUDDLE = { radius: 1.4, ticks: 60, damageMul: 0.6, most: 6 } as const
/** 거푸집 병사의 줄. 한 줄에 `row`, 옆 사이와 줄 사이(m), 함께 줄을 짓는 둘레, 함께 내지르는 수와 둘레, 고르는 거리보다 더 먼 병사를 끼워 주는 몫(창은 닿는다) */
export const RANKS = {
  row: 5,
  apart: 1.15,
  deep: 1.4,
  reach: 9,
  joins: 3,
  joinReach: 3.6,
  slack: 0.7,
} as const
/** 장작이 손을 떠나 떨어지기까지의 틱. 예고의 끝부분이다 */
export const LOG_FLIGHT_TICKS = 34
