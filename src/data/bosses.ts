// 도편수의 정의(02의 10절, 03의 11절). 틱과 m, 공격 계수는 D의 배수다.
import type {
  BossAttackId,
  BossId,
  CharMotherAttackId,
  DeepBossId,
  KeeperAttackId,
  Medium,
  StreetBossId,
} from '../shared/ids.ts'
import type { Shape } from '../shared/types.ts'
import { ANVIL_ATTACKS, ANVIL_BACK, ANVIL_BACK_BODY } from './anvilBack.ts'
import { BELL_TONGUE, BELL_TONGUE_BODY, TONGUE_ATTACKS } from './bellTongue.ts'
import type { EnemyDef } from './enemies.ts'
import { BELLOWS_ATTACKS, GREAT_BELLOWS, GREAT_BELLOWS_BODY } from './greatBellows.ts'
import { MILL_WHEEL, MILL_WHEEL_BODY, WHEEL_ATTACKS } from './millWheel.ts'
import { OLD_RINGER, OLD_RINGER_BODY, RINGER_ATTACKS } from './oldRinger.ts'

export const BOSSES = {
  'boss.charMother': {
    radius: 1.1,
    speed: 2.4,
    /** 320W. 비틀쇠의 4W에 대한 배수다 */
    healthMul: 80,
    turnDegPerSec: 150,
    // 고르는 차례가 달라 ai/charMother.ts가 따로 정한다
    attacks: [],
    frontShield: false,
    plates: 3,
    quenchable: true,
    immune: ['status.stun', 'status.displaced', 'status.lured'],
    staggerTicks: { light: 0, heavy: 0 },
    boss: true,
  },
  'boss.cauldronKeeper': {
    /** 04의 10.2절 */
    radius: 1.4,
    // 등에 솥을 져 숯어미보다 느리다. 이동과 도는 빠르기는 문서에 없는 값이다
    speed: 2.2,
    /** 416W. 빨라진 전투만큼 올렸다(03의 11.1절) */
    healthMul: 104,
    turnDegPerSec: 120,
    attacks: [],
    frontShield: false,
    plates: 3,
    quenchable: true,
    immune: ['status.stun', 'status.displaced', 'status.lured'],
    staggerTicks: { light: 0, heavy: 0 },
    boss: true,
  },
  'boss.greatBellows': GREAT_BELLOWS_BODY,
  'boss.bellTongue': BELL_TONGUE_BODY,
  'boss.anvilBack': ANVIL_BACK_BODY,
  'boss.millWheel': MILL_WHEEL_BODY,
  'boss.oldRinger': OLD_RINGER_BODY,
} as const satisfies Partial<Record<BossId, EnemyDef>>
export type ReadyBossId = keyof typeof BOSSES
export const isReadyBoss = (id: string): id is ReadyBossId => Object.hasOwn(BOSSES, id)
/** 이야기의 진행 밖에 선 보스. 쐐기도 상처도 없다 */
export const isSideBoss = (id: string): id is DeepBossId | StreetBossId =>
  isDeepBoss(id) || id === 'boss.oldRinger'
/** 굴의 끝과 되울림의 터에 나오는 보스. 이야기의 진행에 들지 않는다 */
export const isDeepBoss = (id: string): id is DeepBossId =>
  id === 'boss.anvilBack' || id === 'boss.millWheel'

/** 도편수 셋의 공통 규칙 */
export const FOREMAN = {
  groggyTicks: 300,
  /** 생명이 이 비율 이하면 2막이다. 하던 공격은 마친다 */
  phaseTwoAt: 0.5,
  /** 이 안에 플레이어가 들면 터에 서 있고, 이보다 멀어지면 거둔다. 무리와 같은 거리다 */
  showDistance: 40,
  hideDistance: 60,
  /**
   * 싸우다 거듭 쓰러진 뒤의 상처. `after`번째 쓰러짐부터 한 번에 `step`씩, `most`까지 생명이 준 채로 싸움이 열린다.
   * 한 번 만에 다시 이기는 손에는 듣지 않는다. 문서에 없는 규칙이다
   */
  scar: { after: 2, step: 0.1, most: 0.4 },
  /** 경험치. 도편수의 레벨로 비틀쇠 몇 마리분인가(03의 5.2절) */
  xpGrade: 20,
} as const

export interface BossAttackDef {
  id: BossAttackId
  /** null은 터 전체 */
  shape: Shape | null
  windupTicks: number
  strikeTicks: number
  recoverTicks: number
  /** 회수가 끝난 뒤 다음 공격까지의 쉼 */
  restTicks: number
  ground: boolean
  damageMul: number
  /** 다친 플레이어를 미는 거리(m) */
  knockback?: number
}

// 예고와 도형과 피해는 02의 10.1절이다. 타격·회수·쉼은 03의 모형이 놓은 "판정 뒤 다음 공격까지 150틱"을 나눈 것이다
export const CHAR_MOTHER_ATTACKS = {
  'attack.ashWind': {
    id: 'attack.ashWind',
    shape: null,
    windupTicks: 60,
    strikeTicks: 10,
    recoverTicks: 20,
    restTicks: 0,
    ground: false,
    damageMul: 0,
  },
  'attack.skirtSweep': {
    id: 'attack.skirtSweep',
    shape: { kind: 'sector', radius: 6, degrees: 150 },
    windupTicks: 54,
    strikeTicks: 8,
    recoverTicks: 52,
    restTicks: 90,
    ground: true,
    damageMul: 1.6,
  },
  'attack.coalToss': {
    id: 'attack.coalToss',
    shape: { kind: 'circle', radius: 2.2 },
    windupTicks: 66,
    strikeTicks: 8,
    recoverTicks: 42,
    restTicks: 100,
    ground: true,
    damageMul: 1.4,
  },
} as const satisfies Record<CharMotherAttackId, BossAttackDef>

// 02의 10.2절. 국자 치기의 회수만 문서의 값이고, 나머지 타격·회수·쉼은 판정 뒤 다음 공격까지 약 150틱이 되게 나눴다
export const KEEPER_ATTACKS = {
  'attack.ladleSlam': {
    id: 'attack.ladleSlam',
    shape: { kind: 'circle', radius: 2.6 },
    windupTicks: 60,
    strikeTicks: 8,
    recoverTicks: 60,
    restTicks: 82,
    ground: true,
    damageMul: 1.8,
  },
  'attack.oilPour': {
    id: 'attack.oilPour',
    shape: { kind: 'circle', radius: 2.5 },
    windupTicks: 54,
    strikeTicks: 8,
    recoverTicks: 42,
    restTicks: 100,
    ground: true,
    damageMul: 0.5,
  },
  'attack.potCharge': {
    id: 'attack.potCharge',
    shape: { kind: 'lane', length: 12, width: 2.8 },
    windupTicks: 66,
    strikeTicks: 16,
    recoverTicks: 48,
    restTicks: 86,
    ground: true,
    damageMul: 2.2,
  },
} as const satisfies Record<KeeperAttackId, BossAttackDef>

/** 모든 도편수의 공격 */
export const BOSS_ATTACKS = {
  ...CHAR_MOTHER_ATTACKS,
  ...KEEPER_ATTACKS,
  ...BELLOWS_ATTACKS,
  ...TONGUE_ATTACKS,
  ...ANVIL_ATTACKS,
  ...WHEEL_ATTACKS,
  ...RINGER_ATTACKS,
} as const satisfies Record<BossAttackId, BossAttackDef>
export const bossAttackOf = (id: BossAttackId): BossAttackDef => BOSS_ATTACKS[id]
export const isBossAttack = (id: string): id is BossAttackId => Object.hasOwn(BOSS_ATTACKS, id)

/** 도편수의 터와 싸움의 시작. 도편수마다 제 상수에 함께 둔다 */
export interface YardDef {
  medium: Medium
  /** 전장의 반경(02의 10절) */
  yardRadius: number
  /** 이만큼 안으로 들어서면 싸움이 시작되고, 경계를 이만큼 벗어나면 처음으로 돌아간다(m) */
  yardEdge: { enter: number; leave: number }
  /** 처음, 그리고 그로기 뒤에 움직이기까지의 틱 */
  firstRestTicks: number
  /** 몸이 서는 자리. 터의 가운데에서 동쪽과 남쪽으로(m). 없으면 가운데다 */
  stand?: { x: number; z: number }
  /** 전장의 가운데와 어귀가 지점에서 떨어진 거리(m). 지점이 보는 쪽으로 잰다. 없으면 지점이 가운데이고 어귀는 문이다 */
  ahead?: number
  mouth?: number
  /** 고정 레벨. 없으면 01의 14.3절 공식이다 */
  level?: number
  /**
   * 그로기가 끝나고 판이 다시 덮인 뒤 마지막 한 장이 깨지지 않는 틱. 담금을 이어 붙여 도편수를 주저앉힌 채 두지 못한다.
   * 없으면 곧바로 깨진다
   */
  guardTicks?: number
  /** 터에 세우고 거두는 거리. 없으면 `FOREMAN`의 것이다 */
  show?: { at: number; gone: number }
}

export const CHAR_MOTHER = {
  medium: 'ash' satisfies Medium,
  /** 전장의 반경(02의 10절) */
  yardRadius: 20,
  /** 재바람. 싸움이 시작된 뒤 첫 번과 그 뒤의 주기. 바람이 부는 틱을 센다 */
  wind: { first: 600, every: 480 },
  /** 2막의 둘째 쓸기. 첫 판정에서 `after`틱 뒤에 반대쪽을 친다. 예고가 더 길어 첫 판정보다 먼저 뜬다 */
  secondSweep: { after: 36, windupTicks: 48 },
  coals: { count: [3, 5], near: 3, far: 5 },
  /** 재바람이 분 뒤 가장자리에서 들어오는 떼 */
  fuel: { after: 30, most: 2, first: 5 },
  // 아래는 문서에 없는 값이다
  /**
   * 이만큼 안으로 들어서면 싸움이 시작되고, 경계를 이만큼 벗어나면 처음으로 돌아간다(m). 담에 등을 대고 구르다
   * 싸움이 풀리지 않게 넉넉히 둔다. 어귀(중심에서 25 m)는 밖이다
   */
  yardEdge: { enter: 1.5, leave: 4 },
  /** 처음 움직이기까지의 틱. 03의 모형과 같다 */
  firstRestTicks: 60,
  /** 쓸기를 고르는 가장 먼 거리(m, 몸 가장자리에서 플레이어의 중심까지)와 그때의 비중 */
  sweepReach: 4.4,
  sweepWeight: 0.5,
  /** 쓸기를 시작하려면 이 각도 안으로 플레이어를 봐야 한다 */
  aimDegrees: 30,
  /** 걸어서 붙는 거리(m, 몸 가장자리에서) */
  stopGap: 1.3,
} as const

export const CAULDRON_KEEPER = {
  medium: 'oil' satisfies Medium,
  yardRadius: 22,
  yardEdge: { enter: 1.5, leave: 4 },
  firstRestTicks: 60,
  guardTicks: 300,
  ladle: { forward: 2.2 },
  /** 다시 쏟기까지의 틱과, 막마다 한꺼번에 남는 기름 자리의 수 */
  pour: { everyTicks: 420, most: [4, 6] },
  // 아래는 문서에 없는 값이다
  /** 솥지기 앞에 쏟는 자리까지의 거리(m). 플레이어의 자리와 `apart`보다 가까우면 옆으로 `aside`도 비킨다 */
  pourAhead: { forward: 3, apart: 3, aside: 65 },
  /**
   * 들이받기. 예고가 다 차기 `leadTicks` 전에 뛰어 `ticks`틱에 `distance` m를 간다. 벽에 닿으면 `crashTicks`(02) 멈춘다.
   * `spill`은 기름을 남기는 자리(실제로 지난 길에 대한 비율)다
   */
  charge: { distance: 10.6, ticks: 24, leadTicks: 9, crashTicks: 90, spill: [0.3, 0.85] },
  /** 공격마다 고르는 가장 먼 거리(m, 몸 가장자리에서) */
  reach: { ladle: 2.6, pour: 12, charge: 10 },
  aimDegrees: { near: 30, charge: 6 },
  stopGap: 1.4,
} as const

/** 기름 자리와 거기 붙은 불(02의 10.2절). 피해는 W와 D의 배수다 */
export const OIL = {
  radius: 2.5,
  /** 불이 붙지 않은 기름이 마르기까지 */
  ticks: 900,
  /** 달군 타격이 닿은 뒤와, 불이 난 웅덩이와 겹친 뒤 불이 붙기까지 */
  lightTicks: 15,
  spreadTicks: 30,
  burnTicks: 240,
  everyTicks: 30,
  bossPower: 0.35,
  playerDamage: 0.4,
} as const

export const YARDS: Readonly<Record<ReadyBossId, YardDef>> = {
  'boss.charMother': CHAR_MOTHER,
  'boss.cauldronKeeper': CAULDRON_KEEPER,
  'boss.greatBellows': GREAT_BELLOWS,
  'boss.bellTongue': BELL_TONGUE,
  'boss.anvilBack': ANVIL_BACK,
  'boss.millWheel': MILL_WHEEL,
  'boss.oldRinger': OLD_RINGER,
}
