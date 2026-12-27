// 메머리 3계열의 휘두름(02의 12.1절, 03의 2.1절, 04의 12.2절). 열기는 0.1 단위, 시간은 틱이다.
import type { HeadId } from '../shared/ids.ts'
import type { Shape } from '../shared/types.ts'

export interface HeadDef {
  critChance: number
  /** 1·2·3타의 호. 떼를 쓸게 넓고, 넓적메와 쌍메의 3타는 한 바퀴다. 사거리는 플레이어의 중심에서 적의 몸 가장자리까지다 */
  light: readonly [Swing, Swing, Swing]
  /** 약공격의 기본 배분. 합이 주기다. 판정은 타격 구간의 마지막 틱이다 */
  windup: number
  strike: number
  recover: number
  /** W의 배수 */
  lightMul: number
  lightHeat: number
}
export type Swing = Extract<Shape, { kind: 'sector' }>

const arc = (degrees: number, radius: number): Swing => ({ kind: 'sector', radius, degrees })

export const HEADS: Readonly<Record<HeadId, HeadDef>> = {
  'head.broad': {
    critChance: 0.05,
    light: [arc(170, 3.3), arc(170, 3.3), arc(360, 3.4)],
    windup: 10,
    strike: 6,
    recover: 17,
    lightMul: 1.375,
    lightHeat: 65,
  },
  'head.pick': {
    critChance: 0.1,
    light: [arc(100, 3.1), arc(100, 3.1), arc(120, 3.7)],
    windup: 7,
    strike: 5,
    recover: 12,
    lightMul: 1,
    lightHeat: 50,
  },
  'head.twin': {
    critChance: 0.05,
    light: [arc(140, 2.7), arc(140, 2.7), arc(360, 2.9)],
    windup: 5,
    strike: 4,
    recover: 9,
    lightMul: 0.75,
    lightHeat: 49,
  },
}
export const HEAD_IDS = Object.keys(HEADS) as HeadId[]

/** 강공격은 세 계열이 같다. 열기는 규칙 값 `heavyHeat`에 있다 */
export const HEAVY = {
  shape: { kind: 'lane', length: 4.2, width: 2.6 },
  charge: 30,
  strike: 6,
  recover: 18,
  mul: 2.2,
} as const
/** 공격 속도가 올라도 타격은 이보다 짧아지지 않는다 */
export const MIN_STRIKE_TICKS = 4
export const CRIT_MUL = 1.5
/** 센박 방울의 3타. 그 계열 약공격 1타의 배수 */
export const DOWNBEAT_MUL = 1.2
