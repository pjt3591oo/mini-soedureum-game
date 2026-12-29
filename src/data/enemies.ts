// 적의 정의(02의 9.1~9.3절, 03의 5.1절). 틱과 m, 공격 계수는 D의 배수다.
import type { AttackId, EnemyId, StatusId } from '../shared/ids.ts'
import type { Shape } from '../shared/types.ts'
import { BOSSES, isReadyBoss, type ReadyBossId } from './bosses.ts'
import { DEEP_ATTACKS, DEEP_ENEMIES } from './deepFoes.ts'
import type { Weight } from './fling.ts'
import { MOTHS } from './moths.ts'
import { REGION_ATTACKS, REGION_ENEMIES } from './regionFoes.ts'
import { STREET_ATTACKS, STREET_ENEMIES } from './streetFoes.ts'

/** 한 발마다 `count`줄기가 `degrees`씩 벌어져 함께 난다. 도형은 부채꼴이다 */
export interface Fan {
  count: number
  degrees: number
}

export interface AttackDef {
  id: AttackId
  shape: Shape
  /** 예고. 다 차는 틱에 판정한다 */
  windupTicks: number
  /** 판정 뒤에 내지른 자세로 있는 틱 */
  strikeTicks: number
  recoverTicks: number
  /** 회수가 끝난 뒤 다음 공격을 시작하기까지의 최소 틱(쉼) */
  restTicks: number
  /** true인 공격만 지면에 그리고, 맞은 플레이어를 경직시킨다 */
  groundTelegraph: boolean
  /** 도형 중심의 앞쪽 거리(m) */
  forward: number
  /** 몸이 나가는 이동. 예고가 다 차기 `leadTicks` 전에 뛰고, 이동 자체에는 피해가 없다(06의 10.3절). 빗나가면 이동 뒤 `missTicks` 동안 멈춘다 */
  travel: { distance: number; ticks: number; leadTicks: number; missTicks: number } | null
  /** 고르는 거리(m, 적의 몸 가장자리에서 플레이어의 중심까지)와 비중. 범위 안인 공격끼리만 견준다 */
  pick: { min: number; max: number; weight: number }
  damageMul: number
  token: 'melee' | 'shoot' | 'none'
  /** 판정 대신 도형(띠)을 따라 쏜다. 예고가 다 찬 틱에 첫 발, `gapTicks`마다 다음 발이다. `speed`는 m/s */
  projectile?: {
    count: number
    gapTicks: number
    speed: number
    radius: number
    fan?: Fan
    /** 땅에서 가운데까지(m). 빼면 가슴 높이다. 그림에만 쓴다 */
    height?: number
  }
  /** 맞은 플레이어를 미는 거리(m). 0보다 작으면 온 쪽으로 끌어온다 */
  knockback?: number
  /** 재바람 주머니가 끊지 못한다 */
  uncut?: true
  /** `forward` 대신 노리는 자리에 도형을 놓는다. 몸의 가운데에서 이 거리 안으로 자른다. `travel`이 있으면 거기까지 뛴다 */
  lob?: { min: number; max: number }
  /** 원의 비어 있는 안쪽(m). 가운데가 이 안이면 맞지 않는다 */
  inner?: number
  /** 맞은 플레이어가 잃는 열기(0.1 단위) */
  chill?: number
}

export interface EnemyDef {
  /** 몸 반경(m) */
  radius: number
  /** m/s */
  speed: number
  /** 비틀쇠의 생명 4W에 대한 배수 */
  healthMul: number
  /** 바라보는 방향을 돌리는 빠르기(도/초) */
  turnDegPerSec: number
  attacks: readonly AttackDef[]
  frontShield: boolean
  plates: number
  quenchable: boolean
  immune: readonly StatusId[]
  /** 맞았을 때 경직되는 틱. 0이면 그 타격에 경직되지 않는다 */
  staggerTicks: { light: number; heavy: number }
  /** 밀리는 정도(data/fling.ts). 빼면 보통이다 */
  weight?: Weight
  /** 도편수. 처형되지 않고, 외피판이 다 깨지면 그로기다 */
  boss?: true
  /** 땅에 박혀 있다. 겹치면 상대가 물러난다 */
  rooted?: true
  /** 위에서 매달려 벽과 물을 넘는다. 몸의 자리는 제 규칙이 정한다 */
  hung?: true
  /** 몸의 가운데에서 보는 쪽으로 뻗은 긴 부분(m). 몸처럼 막고 맞는다 */
  neck?: { length: number; radius: number }
  /** 수식이 없어도 정예로 친다. 생명과 피해와 보상에 정예 배율을 따로 곱하지 않는다(03의 5.1절) */
  elite?: true
  /** 플레이어에게서 지키는 거리(m, 몸 가장자리에서). `near` 안으로 붙으면 쏘지 않고 물러난다 */
  keep?: { min: number; max: number; near: number }
}

/**
 * 무리에 섞이는 졸개. 제 레벨의 약공격 한 대에 쓰러지고, 열기와 보상도 넷의 하나다. 떼를 쓸어버리는 맛을 내되
 * 끓음과 성장이 마릿수만큼 빨라지지 않게 한다. 원형에 상관없이 같고, 둘러싸여도 버티게 피해는 절반이다
 */
export const MINOR = { healthMul: 0.25, damageMul: 0.5, killHeatMul: 0.25, rewardOneIn: 4 } as const

/** 적의 타격 구간. 04의 12.2절 */
const STRIKE_TICKS = 5

export const ATTACKS = {
  'attack.shamblerSwipe': {
    id: 'attack.shamblerSwipe',
    shape: { kind: 'sector', radius: 1.8, degrees: 100 },
    windupTicks: 28,
    strikeTicks: STRIKE_TICKS,
    recoverTicks: 30,
    restTicks: 60,
    groundTelegraph: false,
    forward: 0,
    travel: null,
    pick: { min: 0, max: 1.4, weight: 75 },
    damageMul: 1,
    token: 'melee',
  },
  'attack.shamblerSlam': {
    id: 'attack.shamblerSlam',
    shape: { kind: 'lane', length: 2.4, width: 1.2 },
    windupTicks: 54,
    strikeTicks: STRIKE_TICKS,
    recoverTicks: 40,
    restTicks: 150,
    groundTelegraph: true,
    forward: 0,
    travel: null,
    pick: { min: 0, max: 1.4, weight: 25 },
    damageMul: 1.6,
    token: 'melee',
  },
  'attack.lidShove': {
    id: 'attack.lidShove',
    shape: { kind: 'sector', radius: 1.8, degrees: 90 },
    windupTicks: 30,
    strikeTicks: STRIKE_TICKS,
    recoverTicks: 36,
    restTicks: 90,
    groundTelegraph: false,
    forward: 0,
    travel: null,
    pick: { min: 0, max: 1.4, weight: 60 },
    damageMul: 0.8,
    token: 'melee',
  },
  'attack.lidSlam': {
    id: 'attack.lidSlam',
    shape: { kind: 'circle', radius: 1.6 },
    windupTicks: 60,
    strikeTicks: STRIKE_TICKS,
    recoverTicks: 54,
    restTicks: 180,
    groundTelegraph: true,
    forward: 1.4,
    travel: null,
    pick: { min: 0, max: 1.4, weight: 40 },
    damageMul: 1.8,
    token: 'melee',
  },
  'attack.lungerClaw': {
    id: 'attack.lungerClaw',
    shape: { kind: 'sector', radius: 1.6, degrees: 90 },
    windupTicks: 24,
    strikeTicks: STRIKE_TICKS,
    recoverTicks: 24,
    restTicks: 60,
    groundTelegraph: false,
    forward: 0,
    travel: null,
    pick: { min: 0, max: 1.2, weight: 30 },
    damageMul: 0.8,
    token: 'melee',
  },
  'attack.lungerDash': {
    id: 'attack.lungerDash',
    shape: { kind: 'lane', length: 7, width: 1.2 },
    windupTicks: 36,
    strikeTicks: 12,
    recoverTicks: 48,
    restTicks: 180,
    groundTelegraph: true,
    forward: 0,
    // 7틱 먼저 뛰면 예고가 다 차는 틱에 몸이 약 4 m 앞에 닿는다. 어느 거리에서나 판정과 몸이 3틱 넘게 어긋나지 않는다
    travel: { distance: 7, ticks: 12, leadTicks: 7, missTicks: 60 },
    pick: { min: 0, max: 6, weight: 70 },
    damageMul: 1.5,
    token: 'melee',
  },
  'attack.needleVolley': {
    id: 'attack.needleVolley',
    shape: { kind: 'lane', length: 14, width: 0.4 },
    windupTicks: 42,
    // 침 셋을 다 쏠 때까지다
    strikeTicks: 29,
    recoverTicks: 36,
    restTicks: 150,
    groundTelegraph: true,
    forward: 0,
    travel: null,
    pick: { min: 5, max: 12, weight: 100 },
    damageMul: 0.7,
    token: 'shoot',
    projectile: { count: 3, gapTicks: 12, speed: 14, radius: 0.2 },
  },
  'attack.needlerShove': {
    id: 'attack.needlerShove',
    shape: { kind: 'sector', radius: 1.6, degrees: 100 },
    windupTicks: 24,
    strikeTicks: STRIKE_TICKS,
    recoverTicks: 30,
    restTicks: 90,
    groundTelegraph: false,
    forward: 0,
    travel: null,
    pick: { min: 0, max: 1.3, weight: 100 },
    damageMul: 0.5,
    token: 'melee',
    knockback: 1.5,
  },
  'attack.lumpSlam': {
    id: 'attack.lumpSlam',
    shape: { kind: 'circle', radius: 3.2 },
    windupTicks: 66,
    strikeTicks: STRIKE_TICKS,
    recoverTicks: 60,
    restTicks: 180,
    groundTelegraph: true,
    forward: 1.5,
    travel: null,
    pick: { min: 0, max: 2.2, weight: 50 },
    damageMul: 2.5,
    token: 'melee',
    uncut: true,
  },
  'attack.lumpSweep': {
    id: 'attack.lumpSweep',
    shape: { kind: 'sector', radius: 3, degrees: 160 },
    windupTicks: 54,
    strikeTicks: STRIKE_TICKS,
    recoverTicks: 45,
    restTicks: 120,
    groundTelegraph: true,
    forward: 0,
    travel: null,
    pick: { min: 0, max: 2.2, weight: 50 },
    damageMul: 1.8,
    token: 'melee',
    uncut: true,
  },
  // 끄는 정예의 사슬(02의 9.5절). 원형의 표에는 없고 수식이 더한다. 고르는 거리는 가운데에서 4~10 m다
  'attack.chainPull': {
    id: 'attack.chainPull',
    shape: { kind: 'lane', length: 10, width: 1.2 },
    windupTicks: 48,
    strikeTicks: STRIKE_TICKS,
    recoverTicks: 36,
    restTicks: 360,
    groundTelegraph: true,
    forward: 0,
    travel: null,
    pick: { min: 3.5, max: 9.5, weight: 100 },
    damageMul: 0.5,
    token: 'melee',
  },
  ...DEEP_ATTACKS,
  ...REGION_ATTACKS,
  ...STREET_ATTACKS,
} as const satisfies Record<AttackId, AttackDef>

/** 끌려온 플레이어가 서는 자리. 정예의 가운데에서 앞으로(m) */
export const PULL_TO = 2
/** 식힘 정예의 반경(m)과 초당 식는 열기(0.1 단위) */
export const CHILLING = { radius: 8, coolPerSec: 30 } as const

/** ID로 공격을 찾는다. 상태에는 ID만 둔다 */
export const attackOf = (id: AttackId): AttackDef => ATTACKS[id]

export const ENEMIES = {
  'enemy.shambler': {
    radius: 0.45,
    speed: 2.4,
    healthMul: 1,
    turnDegPerSec: 240,
    attacks: [ATTACKS['attack.shamblerSwipe'], ATTACKS['attack.shamblerSlam']],
    frontShield: false,
    plates: 0,
    quenchable: true,
    immune: [],
    staggerTicks: { light: 14, heavy: 14 },
  },
  'enemy.lidbearer': {
    radius: 0.5,
    speed: 2.6,
    healthMul: 1.5,
    turnDegPerSec: 120,
    attacks: [ATTACKS['attack.lidShove'], ATTACKS['attack.lidSlam']],
    frontShield: true,
    plates: 0,
    quenchable: true,
    immune: [],
    staggerTicks: { light: 0, heavy: 20 },
  },
  'enemy.lunger': {
    radius: 0.5,
    speed: 4.5,
    healthMul: 0.75,
    turnDegPerSec: 360,
    attacks: [ATTACKS['attack.lungerClaw'], ATTACKS['attack.lungerDash']],
    frontShield: false,
    plates: 0,
    quenchable: true,
    immune: [],
    staggerTicks: { light: 0, heavy: 20 },
  },
  // 떼 하나가 한 칸이다. 생명은 산 마리 수라 배수가 없고, 움직임과 맞음은 ai/moths.ts가 한다
  'enemy.sootMoths': {
    radius: MOTHS.swarmRadius,
    speed: MOTHS.speed,
    healthMul: 0,
    turnDegPerSec: 360,
    attacks: [],
    frontShield: false,
    plates: 0,
    quenchable: false,
    immune: [],
    staggerTicks: { light: 0, heavy: 0 },
  },
  'enemy.needler': {
    radius: 0.4,
    speed: 3,
    healthMul: 0.75,
    turnDegPerSec: 240,
    attacks: [ATTACKS['attack.needleVolley'], ATTACKS['attack.needlerShove']],
    frontShield: false,
    plates: 0,
    quenchable: true,
    immune: [],
    staggerTicks: { light: 14, heavy: 14 },
    keep: { min: 8, max: 11, near: 5 },
  },
  // 판이 남은 동안에는 경직되지 않고(combat/status.ts), 다 깨지면 240틱 굳는다(combat/quench.ts)
  'enemy.lump': {
    radius: 0.8,
    speed: 2,
    healthMul: 5,
    turnDegPerSec: 90,
    attacks: [ATTACKS['attack.lumpSlam'], ATTACKS['attack.lumpSweep']],
    frontShield: false,
    plates: 3,
    quenchable: true,
    immune: ['status.stun', 'status.displaced', 'status.lured'],
    staggerTicks: { light: 0, heavy: 20 },
    elite: true,
    weight: 'heavy',
  },
  ...DEEP_ENEMIES,
  ...REGION_ENEMIES,
  ...STREET_ENEMIES,
} as const satisfies Record<EnemyId, EnemyDef>

export type ReadyEnemyId = keyof typeof ENEMIES
export const READY_ENEMY_IDS = Object.keys(ENEMIES) as ReadyEnemyId[]
/** 적의 칸에 드는 것. 일반 적, 나방 떼, 도편수 */
export type FoeId = ReadyEnemyId | ReadyBossId
export const enemyOf = (id: FoeId): EnemyDef => (isReadyBoss(id) ? BOSSES[id] : ENEMIES[id])

/** 수식이 붙었거나 원형이 정예다. 처형 문턱, 토큰의 차례, 드롭, 재생성이 이것을 본다 */
export const isElite = ({ id, elite }: { id: FoeId; elite: string | null }): boolean =>
  elite !== null || enemyOf(id).elite === true
/** 정예 배율을 곱하는가. 원형이 정예면 제 수치에 이미 들어 있다 */
export const hasEliteScale = ({ id, elite }: { id: FoeId; elite: string | null }): boolean =>
  elite !== null && enemyOf(id).elite !== true

/** 뚜껑지기의 방패(02의 9.3절) */
export const SHIELD = {
  /** 바라보는 방향에서 이 각도 안의 타격을 막는다. 좌우 60° */
  halfDegrees: 60,
  /** 직접 타격마다 이만큼 닳고, `wear`에 이르면 깨진다. 정면 밖은 3회, 막힌 약공격은 6회다 */
  wear: 6,
  sideWear: 2,
  frontWear: 1,
  breakStaggerTicks: 60,
} as const

/** 정예 배율(03의 5.1절)과 처형 문턱의 배수(01의 5.2절) */
export const ELITE = { healthMul: 2.5, damageMul: 1.25, executeMul: 0.5 } as const

/** 외피판이 하나라도 남은 적이 받는 피해의 감소 */
export const PLATE_REDUCTION = 0.5

/** 공격 토큰(01의 9.2절) */
export const TOKENS = { melee: 5, shoot: 2 } as const

/** 나타난 뒤 움직이기 전까지의 틱. 문서에 없는 값이다. 갑자기 생긴 적에게 바로 맞지 않게 한다 */
export const WAKE_TICKS = 40

/** 감지, 둘러서기, 귀환(01의 5.1·9.2절, 06의 10.3절). 거리는 m, 열기는 0~1,000 */
export const AI = {
  detectRadius: (heat: number) => 10 + 0.008 * heat,
  /** 자리를 잡는 거리. 적의 몸 가장자리에서 플레이어의 중심까지 */
  circle: { min: 1.5, max: 3 },
  returnDistance: 45,
  separationNeighbors: 6,
  // 아래는 문서에 없는 값이다
  /** 두 공격의 판정이 이 틱 안에 겹치면 뒤의 것이 기다린다. 완벽 회피의 창(9틱)과 같다 */
  strikeGapTicks: 9,
  /** 예고 중에 끊긴 적이 다시 공격하기까지의 최소 틱 */
  interruptedRestTicks: 20,
  /** 이 각도 안으로 플레이어를 바라봐야 공격을 시작한다. 돌진은 멀리서 빗나가지 않게 더 좁다 */
  aimDegrees: { near: 15, travel: 4 },
  /** 빈 토큰보다 이만큼 많은 수가 함께 다가간다. 나머지는 둘러선다 */
  spareApproachers: 2,
  /** 앞줄에 서는 수와, 앞줄이 지키는 거리. 나머지는 `circle.max`에 선다 */
  frontRow: { count: 8, distance: 2 },
  /** 몸 사이가 이보다 가까우면 서로 밀어낸다(m) */
  separationDistance: 0.7,
} as const
