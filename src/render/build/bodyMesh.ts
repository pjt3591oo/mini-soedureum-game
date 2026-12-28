// 네 직업의 팔다리와 손발(04의 10.3절). 관절이 원점이고 아래(−y)로 뻗는다. 관절마다 두 파트가 같은 공을 겹쳐, 굽혀도 틈이 없다.
// 적은 partMesh.ts의 공용 팔다리를 쓴다.
import type { RngState } from '../../shared/rng.ts'
import { cord, girdle, type Loop, plate, rings, skinAt, strap, tube } from './bodyKit.ts'
import { TINTED, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

export interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}
type Rgb = readonly [number, number, number]

/** 물들인 천. 색을 인스턴스에서 받는 소매와 이어 보인다 */
export const cloth = (color: Rgb): Finish => ({ color, rough: 0.92, smooth: 1 })
export const SLEEVE: Finish = { ...TINTED, rough: 0.92, smooth: 1 }
export const hide = ({ leather }: PartPalette, k = 0.55): Finish => ({
  ...{ color: times(leather, k), rough: 0.8, smooth: 1 },
})
/** 두드려 편 쇠. 면은 그을렸고 닳은 테두리는 명암으로 밝힌다 */
export const plated = ({ ironArm }: PartPalette, k = 0.5): Finish => ({
  ...{ color: times(ironArm, k), rough: 0.42, smooth: 1 },
})
export const brassy = ({ brass }: PartPalette): Finish => ({ color: brass, rough: 0.4, smooth: 1 })

/** 천이 접힌 골. 굽은 데로 모여 비스듬히 흐른다 */
const wrinkle =
  (deep: number, around = 2, along = 2.4, turn = 0) =>
  (angle: number, t: number) =>
    deep * Math.sin(around * angle + along * t + turn) * Math.cos(angle * 0.5 + t * 1.3 + turn)
/** 골은 어둡고 등성이는 밝다 */
const shadeOf =
  (bump: (angle: number, t: number) => number, deep: number, strong = 0.2) =>
  (angle: number, t: number) =>
    1 + (strong * bump(angle, t)) / deep

function folded(part: PartBuilder, loops: readonly Loop[], deep: number, sides = 12, turn = 0) {
  const bump = wrinkle(deep, 2, 2.4, turn)
  tube(part, loops, { sides, bump, tone: shadeOf(bump, deep) })
}

/** 종아리의 굵기. 앞은 곧고 뒤가 부르다 */
const CALF = [
  { y: -0.44, f: 0.02, r: 0.022, s: 0.02 },
  { y: -0.41, f: 0.042, r: 0.044, s: 0.04 },
  { y: -0.35, f: 0.041, r: 0.043, s: 0.039 },
  { y: -0.27, f: 0.044, r: 0.054, s: 0.046 },
  { y: -0.19, f: 0.049, r: 0.07, s: 0.056 },
  { y: -0.12, f: 0.052, r: 0.074, s: 0.06 },
  { y: -0.055, f: 0.058, r: 0.063, s: 0.058 },
  { y: 0.0, f: 0.064, r: 0.059, s: 0.06 },
  { y: 0.036, f: 0.05, r: 0.044, s: 0.046 },
  { y: 0.055, f: 0.02, r: 0.018, s: 0.018 },
]
const calf = rings(CALF)
/** 장화의 목. 종아리보다 `lift`만큼 굵고 위 끝이 말렸다 */
function shaft(part: PartBuilder, top: number, lift: number, finish: Finish): void {
  part.use(finish)
  const rows = CALF.filter(({ y }) => y < top - 0.03).map((row, i) => ({
    ...row,
    f: row.f + lift * (i > 1 && i < 3 ? 1.3 : 1),
    r: (row.r ?? row.f) + lift,
    s: row.s + lift,
    tone: 0.8 + 0.06 * i,
  }))
  const lip = { f: 0.056 + lift, r: 0.072 + lift, s: 0.06 + lift }
  const loops = rings([
    ...rows,
    { y: top - 0.014, ...lip, tone: 1.1 },
    { y: top, f: lip.f + 0.006, r: lip.r + 0.006, s: lip.s + 0.006, tone: 1.6 },
    { y: top + 0.006, f: lip.f - 0.004, r: lip.r - 0.004, s: lip.s - 0.004, tone: 1.3 },
    { y: top - 0.012, f: lip.f - 0.016, r: lip.r - 0.016, s: lip.s - 0.016, tone: 0.3 },
  ])
  // 발목에 잡힌 주름
  const bump = (angle: number, t: number) =>
    t > 0.5 && t < 4.5 ? 0.0035 * Math.sin(t * 3.1 + 1.4 * Math.cos(angle)) : 0
  tube(part, loops, { sides: 12, bump, tone: shadeOf(bump, 0.0035, 0.18), openEnd: true })
}
const trouser = (part: PartBuilder, from: number) => {
  part.use(SLEEVE)
  folded(part, calf.slice(from), 0.006)
}

interface Shoe {
  /** 옆과 길이의 배율 */
  wide: number
  long: number
  sole: number
  upper: Finish
  toe?: Finish
}
/** 장화의 발. 발목이 원점이고 발끝이 +x, 바닥이 y = −0.09다. 목은 정강이 속으로 들어간다 */
function shoe(part: PartBuilder, colors: PartPalette, shape: Shoe): void {
  const { wide, long, sole, upper, toe } = shape
  const loop = (
    x: number,
    y: number,
    up: number,
    down: number,
    side: number,
    tone = 1,
    grow = 0,
  ): Loop => ({
    at: [x * long, y, 0],
    a: [0, up + grow, 0],
    b: [0, 0, side * wide + grow],
    back: (down + grow) / (up + grow),
    tone,
  })
  const floor = -0.09 + sole * 0.8
  part.use(upper)
  tube(
    part,
    [
      loop(-0.074, -0.04, 0.024, 0.03, 0.02),
      loop(-0.066, -0.03, 0.044, 0.05, 0.037),
      loop(-0.04, -0.02, 0.062, 0.07, 0.045),
      loop(0.0, -0.02, 0.07, 0.07, 0.046, 0.9),
      loop(0.04, -0.032, 0.062, 0.06, 0.045, 0.8),
      loop(0.08, -0.046, 0.05, 0.05, 0.047, 1),
      loop(0.165, -0.059, 0.034, 0.035, 0.05, 1.1),
      loop(0.2, -0.063, 0.025, 0.03, 0.038, 1.2),
      loop(0.216, -0.066, 0.01, 0.014, 0.018, 1.2),
    ],
    {
      sides: 10,
      floor,
      // 발등이 꺾이는 자리의 주름
      bump: (angle, t) =>
        t > 3 && t < 6 && Math.cos(angle) > 0.2 ? 0.0028 * Math.sin(t * 6.2) : 0,
    },
  )
  // 발목을 감싼 목. 발이 어느 쪽으로 숙여도 정강이의 끝을 물고 있다
  tube(
    part,
    rings([
      { y: -0.06, x: 0.004, f: 0.04, s: 0.036 },
      { y: -0.03, x: 0.002, f: 0.052, r: 0.054, s: 0.047 },
      { y: 0.0, f: 0.054, r: 0.056, s: 0.05 },
      { y: 0.03, f: 0.05, r: 0.053, s: 0.047 },
      { y: 0.045, f: 0.036, r: 0.036, s: 0.034 },
    ]),
    { sides: 10, openStart: true },
  )
  // 밑창과 뒤축
  part.use({ ...hide(colors, 0.26), rough: 0.86 })
  const mid = -0.09 + sole / 2
  tube(
    part,
    [
      loop(-0.08, mid, sole / 2, sole / 2, 0.024),
      loop(-0.066, mid, sole / 2, sole / 2, 0.043, 1.5),
      loop(0.03, mid, sole / 2, sole / 2, 0.042),
      loop(0.12, mid, sole / 2, sole / 2, 0.056),
      loop(0.17, mid, sole / 2, sole / 2, 0.055, 1.5),
      loop(0.21, mid, sole / 2, sole / 2, 0.04, 1.6),
      loop(0.227, mid, sole / 2, sole / 2, 0.016, 1.6),
    ],
    { sides: 8, square: 6 },
  )
  if (!toe) return
  part.use(toe)
  tube(
    part,
    [
      loop(0.128, -0.054, 0.038, 0.036, 0.05, 0.5, -0.004),
      loop(0.126, -0.054, 0.038, 0.036, 0.05, 2.2, 0.007),
      loop(0.165, -0.059, 0.034, 0.03, 0.05, 1, 0.007),
      loop(0.2, -0.063, 0.026, 0.025, 0.038, 1.3, 0.007),
      loop(0.219, -0.066, 0.012, 0.012, 0.018, 1.8, 0.004),
    ],
    { sides: 10, floor, openStart: true },
  )
}

interface Fist {
  /** 손등이 향하는 쪽. 오른손은 1, 왼손은 −1이다 */
  side: 1 | -1
  /** 손가락이 도는 반경과 굵기(m) */
  around: number
  thick: number
  finger?: Finish
}
/** 자루를 쥔 주먹. 자루는 손목에서 0.075 m 내려간 곳을 ±x로 지난다. 엄지는 +x다 */
function fist(part: PartBuilder, own: Finish, { side, around, thick, finger }: Fist): void {
  const HOLD = -0.077
  const z = (value: number) => value * side
  part.use(own)
  // 손목에서 손등을 지나 마디까지
  tube(
    part,
    [
      { y: -0.135, z: 0.052, f: 0.04, s: 0.012 },
      { y: -0.118, z: 0.058, f: 0.056, s: 0.02, tone: 1.35 },
      { y: -0.08, z: 0.056, f: 0.059, s: 0.025 },
      { y: -0.042, z: 0.036, f: 0.056, s: 0.031, tone: 0.95 },
      { y: -0.008, z: 0.012, f: 0.047, s: 0.034 },
      { y: 0.03, z: 0.0, f: 0.04, s: 0.033, tone: 0.85 },
      { y: 0.06, z: 0.0, f: 0.03, s: 0.026 },
    ].map(
      ({ y, z: out, f, s, tone }): Loop => ({
        at: [0, y, z(out)],
        a: [f, 0, 0],
        b: [0, 0, s],
        tone,
      }),
    ),
    { sides: 10 },
  )
  // 엄지두덩
  part.use(finger ?? own)
  cord(
    part,
    [
      [0.02, 0.004, z(0.004)],
      [0.046, -0.022, z(-0.014)],
      [0.06, -0.05, z(-0.04)],
      [0.05, -0.08, z(-around * 0.95)],
      [0.026, -0.104, z(-around * 1.12)],
      [0.01, -0.112, z(-around * 1.1)],
    ],
    (t) => thick * (t < 0.1 ? 1.1 : t < 0.5 ? 1.45 - 0.5 * t : t > 0.95 ? 0.6 : 1.12),
    { sides: 6, face: [1, 0, 0] },
  )
  // 빈 주먹이 고리로 보이지 않게 속을 채운다. 자루를 쥐면 그 속에 묻힌다
  part.use(own)
  tube(
    part,
    [-0.056, 0.066].map(
      (x): Loop => ({ at: [x, HOLD, 0], a: [0, 0.06, 0], b: [0, 0, 0.06], tone: 1 }),
    ),
    { sides: 7 },
  )
  part.use(finger ?? own)
  // 네 손가락. 마디가 솟고 끝은 손바닥에 닿는다
  const turns = [0.12, 0.62, 1.2, 1.85, 2.6, 3.4]
  const bulge = [1.12, 1.2, 0.96, 1.14, 0.96, 0.7]
  ;[0.045, 0.0155, -0.0135, -0.041].forEach((x, i) => {
    const r = around * [0.98, 1.03, 1.0, 0.92][i]
    cord(
      part,
      turns.map(
        (turn): Point => [
          x + 0.004 * Math.cos(turn),
          HOLD - r * Math.sin(turn) * 1.02,
          z(r * Math.cos(turn)),
        ],
      ),
      (t) => thick * [1, 1.03, 1, 0.9][i] * bulge[Math.round(t * 5)],
      { sides: 5, face: [1, 0, 0], tone: 1 + 0.08 * (i % 2) },
    )
  })
}

/** 어깨의 둥근 근육에서 팔꿈치까지. `grow`는 옷이나 쇠의 두께다 */
const upperArm = (grow = 0): Loop[] =>
  rings([
    { y: -0.338, f: 0.018 + grow, s: 0.018 + grow },
    { y: -0.322, f: 0.037 + grow, s: 0.036 + grow },
    { y: -0.288, f: 0.05 + grow, r: 0.053 + grow, s: 0.049 + grow },
    { y: -0.235, f: 0.057 + grow, r: 0.052 + grow, s: 0.05 + grow, tone: 0.92 },
    { y: -0.165, x: 0.003, f: 0.068 + grow, r: 0.06 + grow, s: 0.057 + grow },
    { y: -0.09, f: 0.071 + grow, r: 0.069 + grow, s: 0.068 + grow },
    { y: -0.02, f: 0.075 + grow, r: 0.076 + grow, s: 0.08 + grow },
    { y: 0.03, f: 0.069 + grow, r: 0.07 + grow, s: 0.075 + grow },
    { y: 0.062, f: 0.047 + grow, r: 0.048 + grow, s: 0.052 + grow },
    { y: 0.074, f: 0.018 + grow, r: 0.018 + grow, s: 0.02 + grow },
  ])
const forearm = (grow = 0): Loop[] =>
  rings([
    { y: -0.292, f: 0.034 + grow, s: 0.028 + grow },
    { y: -0.26, f: 0.039 + grow, s: 0.033 + grow },
    { y: -0.2, f: 0.044 + grow, r: 0.044 + grow, s: 0.041 + grow },
    { y: -0.13, f: 0.054 + grow, r: 0.053 + grow, s: 0.053 + grow },
    { y: -0.07, f: 0.06 + grow, r: 0.056 + grow, s: 0.059 + grow },
    { y: -0.02, f: 0.052 + grow, r: 0.056 + grow, s: 0.054 + grow },
    { y: 0.022, f: 0.044 + grow, r: 0.05 + grow, s: 0.047 + grow },
    { y: 0.047, f: 0.02 + grow, r: 0.024 + grow, s: 0.022 + grow },
  ])
const FOREARM = forearm()

/** 흘러내리다 굳은 쇠의 켜. 아랫단이 물결치고 두께가 있다 */
function crustOver(
  part: PartBuilder,
  skin: readonly Loop[],
  low: number,
  high: number,
  lift: number,
  turn: number,
): void {
  const heights = [low + 0.02, low, low + 0.014, low + (high - low) * 0.5, high]
  const lifts = [-0.012, lift * 0.9, lift * 1.15, lift, 0.001]
  const shades = [0.3, 2.6, 1.9, 1.05, 0.9]
  const sides = part.detail === 'shell' ? 8 : 12
  const at = (row: number, i: number): Point => {
    const angle = ((i % sides) / sides) * 2 * Math.PI
    const sag = row < 3 ? 0.026 * Math.sin(2 * angle + turn) + 0.02 * Math.sin(5 * angle + turn) : 0
    const swell = row < 4 ? 0.003 * Math.sin(3 * angle + row + turn) : 0
    return skinAt(skin, heights[row] + sag, angle, lifts[row] + swell)
  }
  for (let row = 0; row + 1 < heights.length; row++) {
    for (let i = 0; i < sides; i++) {
      part.face(
        [at(row, i), at(row + 1, i), at(row + 1, i + 1), at(row, i + 1)],
        (shades[row] + shades[row + 1]) / 2,
      )
    }
  }
}

export const BODY_SHAPES = {
  // ── 함께 쓰는 팔다리. 크기는 직업마다 다르다 ───────────
  sleeveUpper({ part }: Workshop) {
    part.use(SLEEVE)
    folded(part, upperArm(0.009), 0.0075, 14)
  },
  /** 걷은 소매와 드러난 아래팔. 엔딩의 풀려난 왼팔이다 */
  plainForearm({ part }: Workshop) {
    part.use(SLEEVE)
    folded(part, forearm(0.004), 0.0035, 12, 1)
  },
  plainFist({ part }: Workshop) {
    fist(part, SLEEVE, { side: -1, around: 0.064, thick: 0.0175 })
  },
  gloveFist({ part, colors }: Workshop) {
    fist(part, hide(colors, 0.72), {
      ...{ side: 1, around: 0.066, thick: 0.018 },
      finger: hide(colors, 0.6),
    })
  },
  trouserThigh({ part }: Workshop) {
    part.use(SLEEVE)
    folded(
      part,
      rings([
        { y: -0.455, f: 0.02, s: 0.02 },
        { y: -0.438, f: 0.045, r: 0.042, s: 0.042 },
        { y: -0.4, f: 0.066, r: 0.061, s: 0.062 },
        { y: -0.34, f: 0.07, r: 0.064, s: 0.064 },
        { y: -0.25, f: 0.083, r: 0.076, s: 0.073 },
        { y: -0.16, f: 0.093, r: 0.09, s: 0.082 },
        { y: -0.07, f: 0.1, r: 0.102, s: 0.09 },
        { y: 0.02, f: 0.1, r: 0.11, s: 0.092 },
        { y: 0.08, f: 0.075, r: 0.085, s: 0.075 },
      ]),
      0.009,
      14,
      0.7,
    )
  },

  // ── 굳은 왼팔. 넷이 같은 쇠다 ──────────────────────
  ironUpperArm({ part, colors }: Workshop) {
    const skin = upperArm(0.008)
    part.use(plated(colors, 0.5))
    tube(part, skin, { sides: 12, tone: (a, t) => 1 + 0.3 * Math.sin(3 * a + 2 * t) })
    part.use(plated(colors, 0.62))
    crustOver(part, skin, -0.215, -0.09, 0.011, 0.6)
    crustOver(part, skin, -0.1, 0.05, 0.016, 2.4)
  },
  ironLowerArm({ part, colors }: Workshop) {
    const skin = forearm(0.012)
    part.use(plated(colors, 0.5))
    tube(part, skin, { sides: 12, tone: (a, t) => 1 + 0.3 * Math.sin(3 * a - 2 * t) })
    part.use(plated(colors, 0.62))
    crustOver(part, skin, -0.235, -0.12, 0.01, 0.2)
    crustOver(part, skin, -0.13, -0.02, 0.015, 3.1)
    // 뼈마디처럼 불거진 팔꿈치
    part.use(plated(colors, 0.8))
    plate(
      part,
      (u, v, lift) =>
        skinAt(
          skin,
          -0.045 + 0.07 * v,
          Math.PI + (u - 0.5) * 1.5,
          0.004 + lift + 0.012 * Math.sin(v * 3.14),
        ),
      { columns: 4, rows: 3, thick: 0.012, edge: 2, backed: true },
    )
  },
  ironHand({ part, colors }: Workshop) {
    fist(part, plated(colors, 0.62), {
      ...{ side: -1, around: 0.063, thick: 0.0205 },
      finger: plated(colors, 0.8),
    })
  },

  // ── 담금장이의 집게장갑과 장화 ──────────────────────
  smithGlove({ part, colors }: Workshop) {
    part.use(SLEEVE)
    folded(part, FOREARM.slice(4), 0.003)
    // 팔꿈치까지 오는 두꺼운 가죽. 위 끝이 벌어졌다
    part.use(hide(colors, 0.72))
    const bump = wrinkle(0.0035, 1, 5)
    tube(
      part,
      rings([
        { y: -0.294, f: 0.044, s: 0.038, tone: 0.7 },
        { y: -0.27, f: 0.05, s: 0.044 },
        { y: -0.2, f: 0.055, s: 0.05, tone: 0.9 },
        { y: -0.13, f: 0.064, s: 0.062 },
        { y: -0.075, f: 0.072, s: 0.071 },
        { y: -0.035, f: 0.082, s: 0.081, tone: 1.3 },
        { y: -0.028, f: 0.079, s: 0.078, tone: 1.7 },
        { y: -0.05, f: 0.063, s: 0.062, tone: 0.3 },
      ]),
      { sides: 13, bump, tone: shadeOf(bump, 0.0035, 0.18), openEnd: true },
    )
    // 손목을 조인 끈 둘과 덧댄 등판
    part.use(hide(colors, 0.36))
    girdle(part, FOREARM, -0.262, -0.236, 0.02, 12)
    girdle(part, FOREARM, -0.2, -0.178, 0.02, 12)
    part.use(hide(colors, 0.95))
    plate(
      part,
      (u, v, lift) => skinAt(FOREARM, -0.17 + 0.1 * v, Math.PI / 2 + (u - 0.5) * 1.7, 0.012 + lift),
      { columns: 4, rows: 2, thick: 0.009, edge: 1.5, backed: true },
    )
  },
  smithShin({ part, colors }: Workshop) {
    trouser(part, 4)
    shaft(part, -0.13, 0.014, hide(colors, 0.62))
    part.use(hide(colors, 0.34))
    girdle(part, calf, -0.2, -0.176, 0.022, 12)
    girdle(part, calf, -0.33, -0.306, 0.02, 12)
    // 불똥을 막는 정강이의 가죽 덮개
    part.use(hide(colors, 0.8))
    plate(part, (u, v, lift) => skinAt(calf, -0.3 + 0.12 * v, (u - 0.5) * 1.8, 0.016 + lift), {
      columns: 5,
      rows: 2,
      thick: 0.009,
      edge: 1.5,
    })
  },
  smithBoot({ part, colors }: Workshop) {
    shoe(part, colors, {
      ...{ wide: 1.12, long: 1.04, sole: 0.024, upper: hide(colors, 0.62) },
      toe: plated(colors, 0.6),
    })
  },

  // ── 풀무잡이의 긴 소매와 목 긴 장화 ──────────────────
  stokerForearm({ part, colors }: Workshop) {
    part.use(SLEEVE)
    const bump = wrinkle(0.004, 2, 3)
    // 넓은 소맷부리를 접어 올렸다
    tube(
      part,
      rings([
        { y: -0.19, f: 0.046, s: 0.045, tone: 0.3 },
        { y: -0.215, f: 0.064, s: 0.062, tone: 1.2 },
        { y: -0.205, f: 0.069, s: 0.067, tone: 1.15 },
        { y: -0.15, f: 0.07, s: 0.068 },
        { y: -0.142, f: 0.064, s: 0.062, tone: 0.55 },
        { y: -0.09, f: 0.063, s: 0.063 },
        { y: -0.02, f: 0.058, s: 0.058 },
        { y: 0.024, f: 0.05, r: 0.055, s: 0.05 },
        { y: 0.05, f: 0.02, r: 0.024, s: 0.02 },
      ]),
      { sides: 13, bump, tone: shadeOf(bump, 0.004), openStart: true },
    )
    part.use(hide(colors, 0.6))
    tube(part, forearm(0.004).slice(0, 4), { sides: 11, openEnd: true })
    part.use(brassy(colors))
    girdle(part, FOREARM, -0.258, -0.24, 0.011, 11)
  },
  stokerShin({ part, colors }: Workshop) {
    trouser(part, 5)
    shaft(part, -0.09, 0.011, hide(colors, 0.42))
    part.use(brassy(colors))
    // 앞을 여민 단추
    for (const y of [-0.15, -0.22, -0.29]) {
      const at = skinAt(calf, y, 0.7, 0.014)
      const mirrored: Point = [at[0], at[1], -at[2]]
      for (const spot of [at, mirrored]) stud(part, spot, 0.009)
    }
  },
  stokerBoot({ part, colors }: Workshop) {
    shoe(part, colors, { wide: 0.96, long: 1.05, sole: 0.02, upper: hide(colors, 0.42) })
  },

  // ── 사슬꾼의 굵은 팔과 쇠 정강이받이 ──────────────────
  chainerForearm({ part, colors }: Workshop) {
    part.use(SLEEVE)
    const bump = wrinkle(0.004, 2, 3)
    // 팔꿈치 밑까지 걷은 소매
    tube(
      part,
      rings([
        { y: -0.055, f: 0.052, s: 0.05, tone: 0.3 },
        { y: -0.075, f: 0.069, s: 0.068, tone: 1.2 },
        { y: -0.05, f: 0.073, s: 0.071 },
        { y: -0.02, f: 0.066, s: 0.065, tone: 0.8 },
        { y: 0.0, f: 0.058, r: 0.062, s: 0.06 },
        { y: 0.03, f: 0.046, r: 0.05, s: 0.046 },
        { y: 0.05, f: 0.02, r: 0.024, s: 0.02 },
      ]),
      { sides: 13, bump, tone: shadeOf(bump, 0.004), openStart: true },
    )
    // 두꺼운 가죽 토시
    part.use(hide(colors, 0.66))
    tube(part, forearm(0.006).slice(0, 5), { sides: 12, openEnd: true })
    part.use(plated(colors, 0.6))
    girdle(part, FOREARM, -0.275, -0.245, 0.014, 12)
  },
  chainerShin({ part, colors }: Workshop) {
    trouser(part, 4)
    shaft(part, -0.15, 0.012, hide(colors, 0.5))
    // 정강이를 감싼 쇠판 둘과 무릎받이
    part.use(plated(colors, 0.62))
    plate(
      part,
      (u, v, lift) =>
        skinAt(
          calf,
          -0.35 + 0.25 * v,
          (u - 0.5) * (2.1 + 0.5 * v),
          0.02 + lift + 0.01 * (1 - Math.abs(u - 0.5) * 2),
        ),
      { columns: 6, rows: 3, thick: 0.012, edge: 2.4, backed: true },
    )
    plate(
      part,
      (u, v, lift) =>
        skinAt(
          calf,
          -0.075 + 0.115 * v,
          (u - 0.5) * 2.2,
          0.012 + lift + 0.028 * Math.sin(3.14 * (0.15 + 0.7 * v)) * Math.cos((u - 0.5) * 2.4),
        ),
      { columns: 6, rows: 4, thick: 0.012, edge: 2.4, backed: true },
    )
    part.use(hide(colors, 0.34))
    girdle(part, calf, -0.17, -0.145, 0.02, 12)
    girdle(part, calf, -0.31, -0.285, 0.018, 12)
  },
  chainerBoot({ part, colors }: Workshop) {
    shoe(part, colors, {
      ...{ wide: 1.22, long: 1.06, sole: 0.028, upper: hide(colors, 0.5) },
      toe: plated(colors, 0.7),
    })
  },

  // ── 날벼림이의 감은 천과 얇은 신 ─────────────────────
  edgerForearm({ part, colors }: Workshop) {
    part.use(SLEEVE)
    folded(part, FOREARM.slice(3), 0.003)
    part.use(cloth(times(colors.cloth, 0.62)))
    windings(part, FOREARM, -0.288, -0.075, 7)
  },
  edgerShin({ part, colors }: Workshop) {
    trouser(part, 4)
    part.use(cloth(times(colors.cloth, 0.62)))
    windings(part, calf, -0.4, -0.13, 8)
    part.use(cloth(colors.folk.ochre))
    strap(
      part,
      calf,
      [
        [0.4, -0.125],
        [1.7, -0.118],
        [3.0, -0.128],
        [4.3, -0.118],
        [5.6, -0.126],
        [6.68, -0.125],
      ],
      0.026,
      { lift: 0.008, steps: 2 },
    )
  },
  edgerBoot({ part, colors }: Workshop) {
    shoe(part, colors, { wide: 0.92, long: 0.98, sole: 0.015, upper: hide(colors, 0.5) })
    part.use(cloth(times(colors.cloth, 0.62)))
    const skin = rings([
      { y: -0.07, x: 0.01, f: 0.06, s: 0.047 },
      { y: -0.03, x: 0.002, f: 0.055, s: 0.049 },
      { y: 0.03, f: 0.05, r: 0.053, s: 0.047 },
    ])
    girdle(part, skin, -0.035, -0.008, 0.007, 12, (angle) => -0.016 * Math.cos(angle))
    girdle(part, skin, -0.01, 0.018, 0.008, 12, (angle) => 0.012 * Math.cos(angle))
  },
} as const satisfies Record<string, (workshop: Workshop) => void>

/** 겉에 박은 둥근 못 */
export function stud(part: PartBuilder, at: Point, size: number): void {
  part.at(at, [0, 0, 0], () => {
    tube(
      part,
      rings([
        { y: -size * 0.8, f: size * 0.6, s: size * 0.6 },
        { y: size * 0.2, f: size, s: size, tone: 1.2 },
        { y: size * 0.9, f: size * 0.4, s: size * 0.4, tone: 1.4 },
      ]),
      { sides: 6, openStart: true },
    )
  })
}

/** 비스듬히 겹쳐 감은 천. 감은 줄마다 아랫단이 뜬다 */
function windings(
  part: PartBuilder,
  skin: readonly Loop[],
  low: number,
  high: number,
  count: number,
): void {
  const step = (high - low) / count
  const sides = part.detail === 'shell' ? 7 : 12
  const at = (row: number, i: number, lift: number): Point => {
    const angle = ((i % sides) / sides) * 2 * Math.PI
    // 줄마다 기운 쪽이 조금씩 다르다
    const tilt = 0.011 * Math.cos(angle + 0.7 * Math.floor(row))
    return skinAt(skin, low + step * row + tilt, angle, lift)
  }
  for (let k = 0; k < count; k++) {
    for (let i = 0; i < sides; i++) {
      const tone = 0.9 + 0.16 * Math.sin(k * 2.7) + 0.06 * Math.sin(i * 1.9 + k)
      part.face([at(k, i, 0.002), at(k, i, 0.013), at(k, i + 1, 0.013), at(k, i + 1, 0.002)], 0.35)
      part.face(
        [at(k, i, 0.013), at(k + 1.1, i, 0.005), at(k + 1.1, i + 1, 0.005), at(k, i + 1, 0.013)],
        tone,
      )
    }
  }
}
