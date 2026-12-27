// 모루등의 정의(02의 10.6절). 틱과 m, 공격 계수는 D의 배수다. 값은 모두 [가설]이다.
import type { AnvilAttackId, Medium } from '../shared/ids.ts'
import type { BossAttackDef, YardDef } from './bosses.ts'
import type { EnemyDef } from './enemies.ts'

export const ANVIL_BACK_BODY = {
  radius: 1.5,
  speed: 2.5,
  healthMul: 70,
  turnDegPerSec: 110,
  attacks: [],
  frontShield: false,
  plates: 3,
  quenchable: true,
  immune: ['status.stun', 'status.displaced', 'status.lured'],
  staggerTicks: { light: 0, heavy: 0 },
  boss: true,
} as const satisfies EnemyDef

export const ANVIL_ATTACKS = {
  /** 떨어질 자리의 그림자. 다 차는 틱에 몸이 그 자리에 닿는다 */
  'attack.anvilLeap': {
    id: 'attack.anvilLeap',
    shape: { kind: 'circle', radius: 3.4 },
    windupTicks: 72,
    strikeTicks: 6,
    // 모루가 땅에 박혀 등이 드러나 있는 동안이다
    recoverTicks: 140,
    restTicks: 50,
    ground: true,
    damageMul: 1.8,
  },
  /** 떨어진 자리에서 퍼지는 고리. 안쪽(`rings`의 inner)은 비어 있다. 첫째 40틱, 둘째 80틱 */
  'attack.anvilRing': {
    id: 'attack.anvilRing',
    shape: { kind: 'circle', radius: 7 },
    windupTicks: 40,
    strikeTicks: 0,
    recoverTicks: 0,
    restTicks: 0,
    ground: true,
    damageMul: 1.3,
  },
  'attack.anvilSwing': {
    id: 'attack.anvilSwing',
    shape: { kind: 'sector', radius: 5, degrees: 140 },
    windupTicks: 54,
    strikeTicks: 8,
    recoverTicks: 46,
    restTicks: 80,
    ground: true,
    damageMul: 1.6,
    knockback: 1.5,
  },
  /** 등이나 옆에 붙은 손을 떼어 낸다 */
  'attack.anvilStomp': {
    id: 'attack.anvilStomp',
    shape: { kind: 'circle', radius: 3.6 },
    windupTicks: 50,
    strikeTicks: 8,
    recoverTicks: 44,
    restTicks: 80,
    ground: true,
    damageMul: 1.3,
  },
} as const satisfies Record<AnvilAttackId, BossAttackDef>

export const ANVIL_BACK = {
  medium: 'oil' satisfies Medium,
  yardRadius: 17,
  yardEdge: { enter: 1.5, leave: 4 },
  firstRestTicks: 70,
  /** 웅크린 뒤 이 틱에 떠서, 예고가 다 차는 틱에 닿는다. 한 번에 `most` m까지 뛴다 */
  leap: { riseTicks: 26, most: 16, everyTicks: 330 },
  /** 고리마다 비어 있는 안쪽과 바깥 반경, 판정까지의 틱. 안쪽에 붙으면 둘 다 비킨다 */
  rings: [
    { inner: 3.4, outer: 7, ticks: 40 },
    { inner: 7, outer: 11, ticks: 80 },
  ],
  /** 모루로 앞을 막는다. 좌우 `halfDegrees` 안에서 때리면 이 배수다. 박혀 있는 동안은 어디서나 `openMul`배 */
  guard: { halfDegrees: 55, mul: 0.6 },
  openMul: 1.5,
  /** 2막. 박혔던 자리에 남는 불 웅덩이와, 뛸 때마다 털어 내는 부싯돌이 */
  blaze: { radius: 3, ticks: 300 },
  shake: { count: 5, most: 8, away: 3 },
  stopGap: 1.4,
  aimDegrees: 30,
  swingReach: 3.2,
  stompReach: 1.9,
} as const satisfies YardDef & Record<string, unknown>
