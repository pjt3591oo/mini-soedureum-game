// 플레이어에게 걸리는 상태와 적의 금 감(spec/growth.md의 4절). 시간은 플레이어 틱, 적의 것은 세계 틱이다. 0.1이 10%다.
import type { AilmentId } from '../shared/growthIds.ts'
import type { HazardId } from '../shared/ids.ts'

/** 이 레벨부터의 적만 해로운 상태를 건다. 못골에는 없다 */
export const AILMENT_FROM_LEVEL = 4

export const AILMENTS: Readonly<Record<AilmentId, { ticks: number; stacks: number }>> = {
  'ailment.burn': { ticks: 240, stacks: 3 },
  'ailment.chill': { ticks: 300, stacks: 3 },
  'ailment.slow': { ticks: 150, stacks: 1 },
  'ailment.cracked': { ticks: 360, stacks: 2 },
  'ailment.soaked': { ticks: 360, stacks: 1 },
}
export const AILMENT_IDS = Object.keys(AILMENTS) as AilmentId[]

export const AILMENT = {
  /** 이 간격마다 겹마다 최대 생명의 이만큼. 이것으로 쓰러지지는 않는다 */
  burn: { everyTicks: 60, share: 0.01, least: 1 },
  /** 겹마다 얻는 열기가 준다 */
  chill: { heatLess: 0.1, blastEvery: 60 },
  /** 이동만 느려진다. 둘이 겹치면 큰 것 하나다 */
  slow: { move: 0.2 },
  soaked: { move: 0.1, burnStacks: 2 },
  /** 겹마다 방어가 준다 */
  cracked: { armorLess: 0.2 },
} as const

/** 맞으면 상태를 거는 공격. 정예의 수식이 거는 것은 `AILMENT_OF_ELITE`다 */
export const AILMENT_OF: Readonly<Partial<Record<HazardId, { id: AilmentId; stacks: number }>>> = {
  'attack.coalToss': { id: 'ailment.burn', stacks: 1 },
  'attack.ladleSlam': { id: 'ailment.burn', stacks: 1 },
  'attack.lumpSlam': { id: 'ailment.burn', stacks: 1 },
  'attack.gust': { id: 'ailment.chill', stacks: 1 },
  'attack.lidShove': { id: 'ailment.slow', stacks: 1 },
  'attack.skirtSweep': { id: 'ailment.slow', stacks: 1 },
  'attack.lidSlam': { id: 'ailment.cracked', stacks: 1 },
  'attack.lungerDash': { id: 'ailment.cracked', stacks: 1 },
  'attack.bellowsPress': { id: 'ailment.cracked', stacks: 2 },
  'attack.pendulum': { id: 'ailment.cracked', stacks: 1 },
  'attack.tongueSlam': { id: 'ailment.cracked', stacks: 2 },
  'attack.oilPour': { id: 'ailment.soaked', stacks: 1 },
  'attack.sparkerBurst': { id: 'ailment.burn', stacks: 1 },
  'attack.wheelSpark': { id: 'ailment.burn', stacks: 1 },
  'attack.urnSlam': { id: 'ailment.slow', stacks: 1 },
  'attack.anvilSwing': { id: 'ailment.slow', stacks: 1 },
  'attack.cartCharge': { id: 'ailment.cracked', stacks: 1 },
  'attack.anvilLeap': { id: 'ailment.cracked', stacks: 1 },
  'attack.wheelRoll': { id: 'ailment.cracked', stacks: 1 },
  'attack.mudStomp': { id: 'ailment.slow', stacks: 1 },
  'attack.logToss': { id: 'ailment.burn', stacks: 1 },
  'attack.spewCone': { id: 'ailment.burn', stacks: 1 },
  'attack.frostRing': { id: 'ailment.chill', stacks: 1 },
  'attack.icicleFan': { id: 'ailment.chill', stacks: 1 },
  'attack.netThrow': { id: 'ailment.slow', stacks: 1 },
  'attack.hornCharge': { id: 'ailment.cracked', stacks: 1 },
  'attack.ballRoll': { id: 'ailment.burn', stacks: 1 },
  'attack.stiltStab': { id: 'ailment.chill', stacks: 1 },
  'attack.sheetWrap': { id: 'ailment.slow', stacks: 1 },
  'attack.sledgeSecond': { id: 'ailment.cracked', stacks: 1 },
  'attack.lampSweep': { id: 'ailment.burn', stacks: 1 },
  'attack.handSlam': { id: 'ailment.cracked', stacks: 1 },
  'attack.sootBrush': { id: 'ailment.chill', stacks: 1 },
  'attack.bellCast': { id: 'ailment.cracked', stacks: 1 },
  'attack.bellFall': { id: 'ailment.cracked', stacks: 1 },
}
export const AILMENT_OF_ELITE: Readonly<Partial<Record<string, AilmentId>>> = {
  'elite.chilling': 'ailment.chill',
  'elite.pulling': 'ailment.slow',
}

/** 완벽 회피 뒤에 불티눈이 듣는 틱. 물건의 것은 goods.ts의 `GOOD_EFFECTS`, 이름쇠의 것은 uniques.ts에 있다 */
export const SPARK_EYE_TICKS = 240

/** 방벽의 상한. 최대 생명에 대한 비율이다 */
export const BARRIER_CAP = 0.2
export const BARRIER_TICKS = 300
/** 받는 피해 감소의 합이 이보다 크지 않다 */
export const TAKEN_CUT_CAP = 0.5

export const isAilment = (id: string): id is AilmentId => Object.hasOwn(AILMENTS, id)

/** 적의 금 감. 겹마다 받는 피해가 는다. 도편수와 종의 혀는 절반이다 */
export const CRACK = { ticks: 300, stacks: 3, more: 0.06, bossMore: 0.03 } as const
