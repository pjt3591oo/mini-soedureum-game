// 플레이어의 몸과 동작(01의 7·8절, 04의 12.2절, 06의 11.7절). 시간은 틱, 거리는 m, 열기는 0.1 단위다.
import type { HeatBand } from '../shared/ids.ts'

/** 기본 이동 속도(m/s). 01의 7.1절 */
export const PLAYER_SPEED = 6.8
/** 몸 반경(m). 04의 10.2절 */
export const PLAYER_RADIUS = 0.4

/** 동작마다 걷는 속도의 배수. 없는 동작은 제 이동을 따로 가졌거나 멈춰 있다 */
export const MOVE_FACTOR = {
  idle: 1,
  run: 1,
  light1: 0.65,
  light2: 0.65,
  light3: 0.65,
  charge: 0.7,
  heavy: 0,
  flask: 1,
} as const

/** 보조 옵션(01의 17.5절). 줄어드는 피해와 넓어진 완벽 회피의 창(틱) */
export const ASSIST = { hurtLess: 0.3, perfectTicks: 15 } as const

export const ROLL = {
  distance: 4.5,
  /** 옮겨 가는 틱. 무적과 길이가 같다 */
  moveTicks: 15,
  invulnerableTicks: 15,
  /** 몸을 일으키는 것까지. 이 구간(16틱부터)에는 걷거나 다른 동작으로 끊을 수 있다. 문서에 없는 값이다 */
  totalTicks: 20,
  charges: 2,
  rechargeTicks: 150,
  /** 구르기를 시작한 뒤 이 틱까지 닿은 공격이 완벽 회피다 */
  perfectTicks: 9,
  slowmoTicks: 24,
} as const

/** 선입력을 기억하는 틱 */
export const BUFFER_TICKS = 9
/** 약공격의 회수가 끝난 뒤 이 안에 이으면 다음 타수다 */
export const COMBO_TICKS = 20
/** 근접 자석(01의 7.3절). 거리는 몸 가장자리까지다 */
export const MAGNET = { degrees: 15, reach: 2 } as const
/** 지면 예고가 있는 공격에 맞았을 때 */
export const HURT_STAGGER_TICKS = 18
/** 그 경직이 풀린 뒤 새 경직이 걸리지 않는 틱. 경직된 동안에는 피해도 받지 않는다(01의 8.6절) */
export const STEADY_TICKS = 18
/** 마지막으로 때리거나 맞은 뒤 이만큼 지나야 안전하다. 감지한 적은 12 m 밖이어야 한다 */
export const SAFE = { ticks: 180, distance: 12 } as const

/** 히트스톱(01의 8.7절) */
export const HIT_STOP = { light: 3, heavy: 5, quench: 11 } as const
/** 졸개만 맞은 휘두름의 히트스톱. 떼를 쓸 때 타마다 멈칫거리지 않게 짧다. 온전한 적이 하나라도 맞거나 막히면 위의 값이다 */
export const MINOR_HIT_STOP = { light: 1, heavy: 2 } as const

/** 경직된 적을 때린 쪽의 반대로 미는 거리(m)와 세계 틱. 문서에 없는 값이다. 경직보다 먼저 끝난다 */
export const HIT_PUSH = { light: 0.2, heavy: 0.8, ticks: 5 } as const
/** 맞고 산 졸개가 날아가는 거리(m)와 세계 틱. 경직과 상관없이 난다. 문서에 없는 값이다 */
export const MINOR_FLING = { light: 1.2, heavy: 2.4, skill: 1.6, ticks: 8 } as const

/**
 * 처치 열기(01의 5.1절). 스킬은 `skillShare`만 준다. 한 번의 동작이 주는 몫은 온전한 처치 `most` 마리분까지다.
 * 넓은 휘두름 한 번에 졸개가 스물씩 죽어도 끓음이 곧장 열리지 않고, 달군 형이 제 비용을 다 벌지 못한다
 */
export const KILL_HEAT = { skillShare: 0.5, most: { swing: 2, skill: 1 } } as const

export const HEAT = {
  max: 1000,
  /** 곁종을 하나도 울리지 않았을 때의 상한 */
  maxBeforeBell: 990,
  /** 열색이 시작되는 열기 */
  bands: { red: 250, yellow: 500, white: 750 },
  /** 초당 식는 양 */
  decayPerSec: 60,
} as const

export function bandOf(heat: number): HeatBand {
  const { red, yellow, white } = HEAT.bands
  if (heat < red) return 'black'
  if (heat < yellow) return 'red'
  return heat < white ? 'yellow' : 'white'
}

const BANDS: readonly HeatBand[] = ['black', 'red', 'yellow', 'white']
export const bandAtLeast = (band: HeatBand, from: HeatBand) =>
  BANDS.indexOf(band) >= BANDS.indexOf(from)

/** 열색의 공격 속도 보정 */
export const BAND_SPEED: Readonly<Record<HeatBand, number>> = {
  black: 0,
  red: 0.1,
  yellow: 0.2,
  white: 0.3,
}
/** 접사로 얻는 공격 속도의 상한 */
export const AFFIX_SPEED_CAP = 0.15

export const QUENCH = {
  /** 담글 수 있는 가장 낮은 열기 */
  minHeat: 250,
  totalTicks: 45,
  /** 꽂는 틱. 여기까지 열기가 멈춰 있고 끊을 수 없다 */
  plungeTick: 16,
  /** 구르기로 끊을 수 있는 첫 틱 */
  recoverTick: 28,
  /** 열기 0.1 단위마다 처형되는 생명의 비율 */
  executePerHeat: 0.0006,
  /** 완전 담금의 폭발 배수 */
  perfectMul: 1.5,
  /** 접수한 자리에서 대상의 몸 앞까지 붙는다. 이만큼 떨어져 선다(몸 가장자리에서 잰 m). 문서에 없는 값이다 */
  standOff: 0.5,
  /** 달아나는 대상을 따라붙는 가장 큰 걸음(m/틱). 문서에 없는 값이다 */
  followStep: 0.35,
} as const
/** 외피판이 이 담금으로 다 깨진 적의 경직(01의 5.4절) */
export const PLATES_BROKEN_STAGGER = 240
/** 폭발 반경(m)과 피해 계수(W의 배수) */
export const explosionRadius = (heat: number) => 2 + heat / 250
export const explosionPower = (heat: number) => 1 + heat / 200

export const BOIL = {
  /** 이 안에 담글 수 있는 적이 있어야 창이 흐른다(m, 중심끼리) */
  reach: 12,
  fizzleStaggerTicks: 60,
  /** 처음 하는 회차의 첫 창은 이만큼 멈춰 있다가 흐른다. 첫 끓음 안내가 떠 있는 시간과 같다 */
  firstWaitTicks: 480,
} as const

export const FLASK = {
  charges: 3,
  /** 최대 생명에 대한 비율 */
  heal: 0.35,
  heatCost: 250,
  /** 마시는 동작. 회복은 첫 틱에 한다 */
  ticks: 30,
  /** 완전 담금으로 채운 뒤 다시 채울 수 있기까지 */
  lockTicks: 1800,
} as const
