// 가라앉은 거리의 적 다섯(02의 9.9절). 틱과 m, 공격 계수는 D의 배수다. 값은 모두 [가설]이다.
import type { AttackDef, EnemyDef } from './enemies.ts'

/** 예고가 땅에 보이고 제자리에서 치는 공격의 바탕 */
const STILL = {
  strikeTicks: 5,
  groundTelegraph: true,
  forward: 0,
  travel: null,
  token: 'melee',
} as const

export const STREET_ATTACKS = {
  'attack.ratNip': {
    ...STILL,
    id: 'attack.ratNip',
    shape: { kind: 'sector', radius: 1.4, degrees: 100 },
    windupTicks: 26,
    recoverTicks: 18,
    restTicks: 80,
    groundTelegraph: false,
    pick: { min: 0, max: 0.9, weight: 100 },
    damageMul: 0.7,
  },
  'attack.lampSweep': {
    ...STILL,
    id: 'attack.lampSweep',
    shape: { kind: 'sector', radius: 3, degrees: 150 },
    windupTicks: 50,
    strikeTicks: 8,
    recoverTicks: 44,
    restTicks: 130,
    pick: { min: 0, max: 2.3, weight: 100 },
    damageMul: 1.1,
    knockback: 1.2,
  },
  // 맞으면 앞까지 끌려온다. 이어서 내리친다(ai/streetFoes.ts)
  'attack.handGrab': {
    ...STILL,
    id: 'attack.handGrab',
    shape: { kind: 'lane', length: 7.5, width: 1.3 },
    windupTicks: 60,
    strikeTicks: 12,
    recoverTicks: 40,
    restTicks: 150,
    pick: { min: 0, max: 6.4, weight: 100 },
    damageMul: 0.5,
  },
  // 고르는 공격이 아니다. 끌어당긴 손이 잇는다
  'attack.handSlam': {
    ...STILL,
    id: 'attack.handSlam',
    shape: { kind: 'circle', radius: 2.4 },
    windupTicks: 48,
    strikeTicks: 10,
    recoverTicks: 60,
    restTicks: 170,
    forward: 1.9,
    pick: { min: 0, max: 0, weight: 0 },
    damageMul: 1.7,
  },
  // 위로 올랐다가 예고의 가운데에 떨어진다. 떨어진 자리에 그을음이 남는다
  'attack.sweepDrop': {
    ...STILL,
    id: 'attack.sweepDrop',
    shape: { kind: 'circle', radius: 1.8 },
    windupTicks: 58,
    strikeTicks: 8,
    recoverTicks: 40,
    restTicks: 190,
    forward: 7,
    travel: { distance: 7, ticks: 34, leadTicks: 34, missTicks: 48 },
    lob: { min: 0, max: 7 },
    pick: { min: 1.7, max: 6.4, weight: 100 },
    damageMul: 1.2,
  },
  'attack.sootBrush': {
    ...STILL,
    id: 'attack.sootBrush',
    shape: { kind: 'sector', radius: 2.2, degrees: 120 },
    windupTicks: 32,
    recoverTicks: 34,
    restTicks: 100,
    groundTelegraph: false,
    pick: { min: 0, max: 1.6, weight: 100 },
    damageMul: 0.8,
    chill: 60,
  },
  // 제 둘레를 통째로 감싼다
  'attack.sheetWrap': {
    ...STILL,
    id: 'attack.sheetWrap',
    shape: { kind: 'circle', radius: 1.9 },
    windupTicks: 48,
    strikeTicks: 8,
    recoverTicks: 44,
    restTicks: 130,
    pick: { min: 0, max: 1.1, weight: 100 },
    damageMul: 0.8,
  },
} as const satisfies Record<string, AttackDef>

const PLAIN = { frontShield: false, plates: 0, quenchable: true, immune: [] } as const

export const STREET_ENEMIES = {
  'enemy.crucibleRat': {
    ...PLAIN,
    weight: 'light',
    radius: 0.32,
    speed: 5.2,
    healthMul: 0.6,
    turnDegPerSec: 520,
    attacks: [STREET_ATTACKS['attack.ratNip']],
    staggerTicks: { light: 14, heavy: 20 },
  },
  'enemy.lampBearer': {
    ...PLAIN,
    radius: 0.5,
    speed: 2.2,
    healthMul: 1.8,
    turnDegPerSec: 180,
    attacks: [STREET_ATTACKS['attack.lampSweep']],
    staggerTicks: { light: 0, heavy: 20 },
  },
  // 바닥이나 벽에 박혀 옮기지 않는다
  'enemy.wallHand': {
    ...PLAIN,
    immune: ['status.displaced', 'status.lured'],
    weight: 'heavy',
    radius: 0.7,
    speed: 0,
    healthMul: 2.4,
    turnDegPerSec: 200,
    attacks: [STREET_ATTACKS['attack.handGrab']],
    staggerTicks: { light: 0, heavy: 20 },
    rooted: true,
  },
  'enemy.sootSweep': {
    ...PLAIN,
    weight: 'light',
    radius: 0.42,
    speed: 3.2,
    healthMul: 0.9,
    turnDegPerSec: 320,
    attacks: [STREET_ATTACKS['attack.sweepDrop'], STREET_ATTACKS['attack.sootBrush']],
    staggerTicks: { light: 14, heavy: 20 },
  },
  // 떠서 느리게 다가오다 가까우면 빨라진다(SHEET)
  'enemy.sootSheet': {
    ...PLAIN,
    weight: 'light',
    radius: 0.5,
    speed: 1.8,
    healthMul: 0.7,
    turnDegPerSec: 260,
    attacks: [STREET_ATTACKS['attack.sheetWrap']],
    staggerTicks: { light: 14, heavy: 20 },
  },
} as const satisfies Record<string, EnemyDef>

/** 땅에 남는 것 넷(`view.foeFields`). 함께 `most`개까지이고 넘치면 가장 오래된 것이 꺼진다. 시간은 세계 틱이다 */
export const FOE_FIELDS = {
  /** 달리는 도가니쥐가 `every`틱마다 흘린다. 밟고 선 플레이어를 `tickEvery`틱마다 태운다 */
  ratEmber: { radius: 0.55, ticks: 80, most: 48, every: 32, tickEvery: 30, damageMul: 0.14 },
  /** 깨진 등에서 쏟아진 불. 적에게는 W의 `power`배다. 등지기 자신도 탄다 */
  lampFire: { radius: 2.6, ticks: 210, most: 8, tickEvery: 30, damageMul: 0.35, power: 0.45 },
  /** 그을음꾼이 떨어진 자리. 안에서는 열기가 식는다(초당 0.1 단위) */
  soot: { radius: 2.3, ticks: 240, most: 10, coolPerSec: 120 },
  /** 찌끼벌의 기름거머리가 쓰러진 자리. 밟고 선 플레이어가 느려진다(02의 9.8절) */
  oilSlick: { radius: 1.3, ticks: 240, most: 12 },
} as const

/** 등지기의 등. `radius` 안의 다른 적은 받는 피해와 걸음에 배수가 붙는다. 도편수와 다른 등지기에는 듣지 않는다 */
export const LAMP = { radius: 5.5, taken: 0.6, speed: 1.3 } as const

/** 벽손. 플레이어가 `rise` 안에 들면 솟고, `sink` 밖에 `sinkTicks` 있으면 도로 든다. 끌린 플레이어는 가운데에서 `pullTo` 앞에 선다 */
export const HAND = { rise: 8, sink: 15, sinkTicks: 180, riseTicks: 40, pullTo: 1.7 } as const

/** 그을음꾼은 천장에 붙어 기다린다. 플레이어가 `wake` 안에 들면 떨어져 내린다. 제자리에서 `reach`까지 비껴 떨어진다 */
export const DROP = { wake: 7, reach: 4.5, spread: 1.6 } as const

/** 그을음보. 몸 가장자리에서 플레이어까지가 `within`(m) 안이면 걸음이 `speed`배다 */
export const SHEET = { within: 4, speed: 2.4 } as const
