// 몰아치기. 잇따라 죽일수록 빨라진다(01의 8.9절). 값은 모두 가설이다.

export const SPREE = {
  /** 마지막 처치 뒤 이 안에 다시 죽이면 이어진다(틱) */
  keepTicks: 240,
  /** 이만큼 죽일 때마다 쇳울림이 터진다. 반경(m)과 피해(W의 배수) */
  burst: { every: 25, radius: 7, power: 2 },
  /** 단. `from`은 처치 수, 나머지는 더하는 비율이다 */
  steps: [
    { from: 0, move: 0, attack: 0, xp: 0 },
    { from: 10, move: 0.06, attack: 0.05, xp: 0.1 },
    { from: 25, move: 0.12, attack: 0.1, xp: 0.2 },
    { from: 50, move: 0.18, attack: 0.15, xp: 0.35 },
    { from: 100, move: 0.25, attack: 0.2, xp: 0.5 },
  ],
} as const

/** 생명 방울. 가까이 가면 저절로 끌려온다 */
export const ORBS = {
  /** 처치마다 떨어질 확률(%). 정예는 늘 셋이다 */
  chance: 9,
  elite: 3,
  /** 최대 생명에 대한 비율 */
  heal: 0.08,
  reach: 4.5,
  lifeTicks: 1200,
  max: 48,
  /** 끌려오는 걸음(m/틱). 갈수록 빨라져 구르는 몸도 따라잡는다. 닿는 거리는 몸의 가운데에서 잰다. 문서에 없는 값이다 */
  pull: { settleTicks: 15, startStep: 0.08, gainStep: 0.012, maxStep: 0.5, touch: 0.5 },
} as const
