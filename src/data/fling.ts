// 때리는 맛: 날아가는 몸과 무게(01의 8.10절). 값은 모두 [가설]이다. 거리는 m, 시간은 세계 틱이다.

/** 밀리는 거리에 곱한다. 적의 정의에 없으면 보통이다 */
export const WEIGHT = { light: 1.6, normal: 1, heavy: 0.45 } as const
export type Weight = keyof typeof WEIGHT

/** 크게 맞아 죽은 졸개가 날아간다 */
export const FLING = {
  /** 무게마다의 거리와, 몸마다 흩는 폭. 합은 3~5 m 안이다 */
  away: { light: 4.5, normal: 4, heavy: 3.4 },
  spread: 0.4,
  /** 한 틱에 나는 거리 */
  step: 0.24,
  /** 부딪히는 폭은 제 반경에 이만큼을 더한 것이다 */
  reach: 0.2,
  /** 이만큼까지 때리고, 그 뒤로는 때리지 않고 난다 */
  hits: 3,
  /** 부딪힌 적이 받는 W의 배수와, 비틀거리는 틱, 밀리는 거리와 틱 */
  power: 0.5,
  stagger: 20,
  push: { away: 0.8, ticks: 6 },
  /** 한 번에 이 W 이상을 주는 스킬만 날린다. 여러 번 때리는 스킬은 날리지 않는다 */
  skillPower: 1.5,
  /** 날아간 몸에 죽은 적까지 날린다. 그다음은 날리지 않는다 */
  chain: 2,
  /** 함께 나는 수. 넘치면 그 자리에 쓰러진다 */
  most: 40,
} as const

/** 회차의 강공격은 맞은 수 `per`마다 히트스톱이 1틱씩, `most`틱까지 는다 */
export const CROWD_STOP = { per: 5, most: 3 } as const
