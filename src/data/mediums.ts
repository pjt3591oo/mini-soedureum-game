// 매질 3종과 뜨임(01의 5.3절), 장판(02의 7.2절).
import type { FieldKind, Medium, TemperKind } from '../shared/ids.ts'
import type { Shape } from '../shared/types.ts'

export interface MediumDef {
  temper: TemperKind
  /** 담갔을 때 폭발에 맞은 적을 미는 거리(m) */
  knockback: number
  /** 담근 자리에 남는 장판 */
  field: 'firePool' | 'ashCloud' | null
  /** 옮겨붙는 뜨임(방울)이 남기는 장판 */
  spreadField: 'firePool' | 'ashCloud' | 'wetPatch'
}

export const MEDIUMS: Readonly<Record<Medium, MediumDef>> = {
  water: { temper: 'hard', knockback: 4, field: null, spreadField: 'wetPatch' },
  oil: { temper: 'tough', knockback: 0, field: 'firePool', spreadField: 'firePool' },
  ash: { temper: 'keen', knockback: 0, field: 'ashCloud', spreadField: 'ashCloud' },
}
export const MEDIUM_IDS = Object.keys(MEDIUMS) as Medium[]

/** 1·2·3단계의 세기. 굳셈은 받는 피해의 감소, 질김은 초당 회복하는 생명의 비율, 날섬은 치명타 확률 */
export const TEMPERS: Readonly<Record<TemperKind, readonly [number, number, number]>> = {
  hard: [0.1, 0.15, 0.2],
  tough: [0.01, 0.015, 0.02],
  keen: [0.1, 0.18, 0.25],
}

export interface FieldDef {
  shape: Shape
  ticks: number
  /** 이 간격마다 `power` × W의 피해를 준다. 피해가 없으면 둘 다 0이다 */
  everyTicks: number
  power: number
}

/** 내 장판. 불고랑은 강공격의 띠를 따라 놓인다 */
export const FIELDS: Readonly<Record<Exclude<FieldKind, 'oilPatch'>, FieldDef>> = {
  fireFurrow: {
    shape: { kind: 'lane', length: 3, width: 1 },
    ticks: 180,
    everyTicks: 30,
    power: 0.3,
  },
  firePool: { shape: { kind: 'circle', radius: 2.5 }, ticks: 240, everyTicks: 30, power: 0.35 },
  ashCloud: { shape: { kind: 'circle', radius: 3 }, ticks: 240, everyTicks: 0, power: 0 },
  wetPatch: { shape: { kind: 'circle', radius: 2.5 }, ticks: 240, everyTicks: 0, power: 0 },
}

/** 둔화는 이동 속도를, 젖음은 받는 피해를 바꾼다. 불붙음은 30틱마다 W의 배수다 */
export const SLOW = 0.4
export const WET = 0.2
export const BURNING = { everyTicks: 30, power: 0.25 } as const
/** 끌림과 넉백이 이어지는 틱. 문서에 없는 값이다 */
export const PUSH_TICKS = 12
