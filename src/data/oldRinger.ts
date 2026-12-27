// 옛 종지기의 정의(02의 10.8절). 틱과 m, 공격 계수는 D의 배수다. 값은 모두 [가설]이다.
import type { Medium, RingerAttackId } from '../shared/ids.ts'
import type { BossAttackDef, YardDef } from './bosses.ts'
import type { EnemyDef } from './enemies.ts'

export const OLD_RINGER_BODY = {
  radius: 1.2,
  speed: 2.5,
  healthMul: 76,
  turnDegPerSec: 150,
  attacks: [],
  frontShield: false,
  plates: 3,
  quenchable: true,
  immune: ['status.stun', 'status.displaced', 'status.lured'],
  staggerTicks: { light: 0, heavy: 0 },
  boss: true,
} as const satisfies EnemyDef

export const RINGER_ATTACKS = {
  /**
   * 박자 고리. 예고는 첫 박까지다. 박마다 고리 하나가 판정하고, 타격 구간은 마지막 박까지라 박자에 따라 다르다.
   * 도형은 놓을 때마다 다르다
   */
  'attack.tollRing': {
    id: 'attack.tollRing',
    shape: { kind: 'circle', radius: 17 },
    windupTicks: 62,
    strikeTicks: 8,
    recoverTicks: 56,
    restTicks: 60,
    ground: true,
    damageMul: 1.4,
  },
  /** 맨 종을 휘둘러 앞을 쓴다 */
  'attack.bellSwing': {
    id: 'attack.bellSwing',
    shape: { kind: 'sector', radius: 5, degrees: 160 },
    windupTicks: 50,
    strikeTicks: 10,
    recoverTicks: 44,
    restTicks: 60,
    ground: true,
    damageMul: 1.5,
    knockback: 1.5,
  },
  /** 사슬에 단 종을 앞으로 내던진다 */
  'attack.bellCast': {
    id: 'attack.bellCast',
    shape: { kind: 'lane', length: 11, width: 2.4 },
    windupTicks: 58,
    strikeTicks: 12,
    recoverTicks: 48,
    restTicks: 60,
    ground: true,
    damageMul: 1.6,
  },
  /** 천장에서 떨어지는 종. 몸의 동작과 따로 떨어진다. 막이 바뀔 때는 매단 종 셋이 떨어진다 */
  'attack.bellFall': {
    id: 'attack.bellFall',
    shape: { kind: 'circle', radius: 2.4 },
    windupTicks: 72,
    strikeTicks: 0,
    recoverTicks: 0,
    restTicks: 0,
    ground: true,
    damageMul: 1.5,
  },
} as const satisfies Record<RingerAttackId, BossAttackDef>

export const OLD_RINGER = {
  medium: 'ash' satisfies Medium,
  yardRadius: 18,
  yardEdge: { enter: 1.5, leave: 4 },
  firstRestTicks: 70,
  guardTicks: 240,
  // ── 박자 고리 ──
  /** 고리의 안쪽과 바깥쪽 반경(m). 보스의 자리가 가운데다 */
  bands: [
    [0, 4.5],
    [4.5, 8.5],
    [8.5, 12.5],
    [12.5, 17],
  ],
  /** 차례로 돈다. `order`는 박마다 판정하는 고리, `gap`은 박 사이의 세계 틱 */
  tolls: [
    { order: [0, 1], gap: 40 },
    { order: [2, 1, 0], gap: 34 },
    { order: [0, 2, 1, 3], gap: 30 },
  ],
  /** 다음 박자 고리까지. 막마다 */
  tollEvery: [420, 330],
  // ── 매단 종 셋 ──
  bells: {
    /** 때리는 반경(m) */
    radius: 1.3,
    /** 되돌아가는 소리의 빠르기(m/s)와, 흔들린 보스가 드러나는 틱 */
    waveSpeed: 16,
    openTicks: 180,
    /** 한 번 울린 종이 다시 울 수 있기까지. 막마다 */
    restTicks: [1080, 840],
  },
  /** 흔들린 동안 받는 피해의 배수 */
  openMul: 1.6,
  /** 이야기에서 처음 꺾으면 주는 이름쇠와 의뢰 표 */
  first: { unique: 'unique.bellHood', tickets: 3 },
  // ── 2막 ──
  fall: { every: 360, count: 2, apart: 3.4 },
  rats: { first: 10, more: 8, every: 720, most: 16, away: 12 },
  reach: { swing: 3.4, cast: 9 },
  aimDegrees: { swing: 40, cast: 10 },
  stopGap: 2,
} as const satisfies YardDef & Record<string, unknown>
