// 굴림바퀴의 정의(02의 10.7절). 틱과 m, 공격 계수는 D의 배수다. 값은 모두 [가설]이다.
import type { Medium, WheelAttackId } from '../shared/ids.ts'
import type { BossAttackDef, YardDef } from './bosses.ts'
import type { EnemyDef } from './enemies.ts'

export const MILL_WHEEL_BODY = {
  radius: 1.5,
  speed: 2,
  healthMul: 56,
  turnDegPerSec: 130,
  attacks: [],
  frontShield: false,
  plates: 3,
  quenchable: true,
  immune: ['status.stun', 'status.displaced', 'status.lured'],
  staggerTicks: { light: 0, heavy: 0 },
  boss: true,
} as const satisfies EnemyDef

export const WHEEL_ATTACKS = {
  /**
   * 다음 튕김까지의 띠. 길이는 굴러갈 만큼이라 놓을 때마다 다르다. 띠는 예고일 뿐이고 지나가는 몸이 때린다.
   * 다 찰 때까지 바퀴가 기다린다
   */
  'attack.wheelRoll': {
    id: 'attack.wheelRoll',
    shape: { kind: 'lane', length: 32, width: 3.2 },
    windupTicks: 60,
    strikeTicks: 0,
    // 세 번 튕기고 넘어져 헛도는 동안이다
    recoverTicks: 240,
    restTicks: 60,
    ground: true,
    damageMul: 1.35,
    knockback: 2.5,
  },
  /** 제자리에서 돌아 둘레를 간다 */
  'attack.wheelGrind': {
    id: 'attack.wheelGrind',
    shape: { kind: 'circle', radius: 4.2 },
    windupTicks: 54,
    strikeTicks: 10,
    recoverTicks: 46,
    restTicks: 70,
    ground: true,
    damageMul: 1.25,
    knockback: 1.5,
  },
} as const satisfies Record<WheelAttackId, BossAttackDef>

export const MILL_WHEEL = {
  medium: 'water' satisfies Medium,
  yardRadius: 17,
  yardEdge: { enter: 1.5, leave: 4 },
  firstRestTicks: 70,
  roll: {
    /** m/s */
    speed: 15,
    /** 벽에 닿는 수. 마지막에 넘어진다 */
    bounces: 3,
    /** 벽에 닿기 이만큼 전에 다음 띠를 보인다 */
    aheadTicks: 24,
    /** 튕기는 방향은 터의 가운데 쪽에서 이만큼까지 플레이어를 좇는다 */
    swingDegrees: 55,
    /** 터의 가장자리에서 안쪽으로 이만큼에서 튕긴다(m) */
    inside: 2,
    /** 싸움이 열린 뒤와 그 뒤로 구르기까지 */
    everyTicks: 300,
  },
  /** 튕길 때 살 사이로 뿌리는 불똥의 수. 둘레를 고르게 나눈다 */
  sparks: 10,
  openMul: 1.5,
  /** 2막에 한 번 갈라져 나온다 */
  halves: { count: 2, away: 2.4 },
  stopGap: 1.6,
  grindReach: 2.4,
} as const satisfies YardDef & Record<string, unknown>
