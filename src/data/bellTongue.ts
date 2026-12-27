// 종의 혀의 정의(02의 2.5·10.4절, 03의 11절, 04의 15.1절). 틱과 m, 공격 계수는 D의 배수, 열기는 0.1 단위다.
import type { TongueAttackId } from '../shared/ids.ts'
import type { BossAttackDef, YardDef } from './bosses.ts'
import type { EnemyDef, ReadyEnemyId } from './enemies.ts'

export const BELL_TONGUE_BODY = {
  /** 04의 10.2절 */
  radius: 1,
  speed: 0,
  /** 408W. 비틀쇠의 4W에 대한 배수다 */
  healthMul: 102,
  turnDegPerSec: 0,
  attacks: [],
  frontShield: false,
  plates: 3,
  quenchable: true,
  immune: ['status.stun', 'status.displaced', 'status.lured'],
  staggerTicks: { light: 0, heavy: 0 },
  boss: true,
  // 매달린 추다. 밀리지 않고, 진자를 탈 때만 움직인다
  rooted: true,
  hung: true,
} as const satisfies EnemyDef

// 회수와 쉼은 흔들림의 차례가 정한다(ai/bellTongue.ts)
export const TONGUE_ATTACKS = {
  /** 띠의 가운데가 종의 아가리다. 예고가 다 찬 뒤 추가 `strikeTicks`틱에 쓸고, 추가 지나는 때에 맞는다 */
  'attack.pendulum': {
    id: 'attack.pendulum',
    shape: { kind: 'lane', length: 60, width: 5 },
    windupTicks: 72,
    strikeTicks: 60,
    recoverTicks: 0,
    restTicks: 0,
    ground: true,
    damageMul: 2.5,
  },
  'attack.pendulumReturn': {
    id: 'attack.pendulumReturn',
    shape: { kind: 'lane', length: 60, width: 5 },
    windupTicks: 60,
    strikeTicks: 60,
    recoverTicks: 0,
    restTicks: 0,
    ground: true,
    damageMul: 2,
  },
  'attack.tongueSlam': {
    id: 'attack.tongueSlam',
    shape: { kind: 'circle', radius: 4 },
    windupTicks: 66,
    strikeTicks: 8,
    recoverTicks: 30,
    restTicks: 0,
    ground: true,
    damageMul: 2.2,
  },
} as const satisfies Record<TongueAttackId, BossAttackDef>

const COOLERS = [
  ...(['enemy.shambler', 'enemy.lidbearer', 'enemy.lunger'] as const),
  ...(['enemy.shambler', 'enemy.lunger', 'enemy.shambler'] as const),
] satisfies ReadyEnemyId[]

export const BELL_TONGUE = {
  medium: 'oil',
  yardRadius: 40,
  yardEdge: { enter: 1.5, leave: 4 },
  firstRestTicks: 90,
  /** 전장의 가운데 (512, 495)와 어귀 (512, 535). 먼동종 (512, 460)에서 종이 보는 쪽으로 잰 거리(m)다 */
  ahead: 35,
  mouth: 75,
  /** 고정 레벨(01의 14.3절) */
  level: 11,
  /** 전장이 넓어 다른 도편수보다 멀리서 선다 */
  show: { at: 62, gone: 80 },
  /** 종의 가운데에서 아가리(추가 매달린 자리)까지(m) */
  hang: 6.5,
  /** 진자의 세 방향. 종이 보는 쪽에서 잰 각도 */
  lanes: [-30, 0, 30],
  /** 끝에서 멈추는 틱. 되돌아오는 예고는 그 뒤에 뜬다 */
  stopTicks: 150,
  /** 추 찍기를 판정하는 때(멈춘 뒤의 틱)와, 그것을 부르는 거리(m) */
  slam: { at: 90, reach: 5 },
  /** 생명이 이 아래면 두 방향을 이어서 친다 */
  chainAt: 0.5,
  // ── 2막 ──
  /** 종판 하나가 받는 열기 */
  plateHeat: 1_000,
  /** 막이 바뀔 때 저절로 오르는 종판의 열기와 거기에 걸리는 틱 */
  hint: { heat: 200, ticks: 50 },
  pendulumEvery: 720,
  /** 파도 `wave.bellCooling` */
  wave: {
    every: 900,
    members: COOLERS,
    most: 18,
    /** 적 하나와 나방 한 마리가 식히는 열기 */
    cools: 100,
    mothCools: 10,
    /** 안뜰의 레벨 */
    level: [9, 11],
    // 아래는 문서에 없는 값이다
    first: 240,
    /** 들어오는 자리. 전장의 가운데에서 종이 보는 쪽을 0으로 잰 각도와 거리(m) */
    from: [-75, 75, -30, 30],
    away: 36,
    apart: 1.6,
  },
  // 아래는 문서에 없는 값이다
  /** 종의 아가리에서 다음 진자까지 쉬는 틱 */
  hangTicks: 60,
  /** 플레이어에게 가장 가까운 방향을 고르는 확률. 아니면 셋 가운데 하나다 */
  toPlayer: 0.6,
  /** 이어 치는 첫 진자와 2막의 진자가 끝에서 멈추는 틱 */
  briefTicks: 12,
  /** 1막이 끝나고 추가 종 안으로 물러나는 틱 */
  withdrawTicks: 90,
  /** 때리고 식히는 판정에 쓰는 종판의 반경(m) */
  plateRadius: 0.9,
  /** 식히러 온 적이 종판에 닿는 여유(m) */
  touchGap: 0.5,
  /** 이만큼 지나도록 종판에 닿지 못한 적은 플레이어를 쫓는다. 길이 막힌 적이 칸을 쥐고 있지 않게 한다 */
  giveUpTicks: 1_800,
} as const satisfies YardDef & Record<string, unknown>

/** 엔딩의 단계마다 흐르는 틱(04의 15.1절). 없는 단계는 입력을 기다린다 */
export const ENDING_TICKS = { quenching: 180, striking: 90, cracking: 240 } as const
