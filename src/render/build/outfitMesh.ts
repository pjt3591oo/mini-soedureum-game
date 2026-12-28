// 네 직업의 몸통과 머리, 자락(04의 10.2절). 몸통의 겉(`…_TORSO`)을 한 번 정하고 옷과 끈과 쇠를 그 위에 붙인다. +x가 앞, +z가 오른쪽이다.

import {
  cord,
  girdle,
  type Loop,
  link,
  plate,
  type Ring,
  rings,
  skinAt,
  strap,
  tube,
} from './bodyKit.ts'
import { brassy, cloth, hide, plated, SLEEVE, stud, type Workshop } from './bodyMesh.ts'
import { times } from './finishes.ts'
import { brim, browBand, hood, mask } from './headMesh.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'

type Fold = (angle: number, t: number) => number
const shaded =
  (fold: Fold, deep: number, strong = 0.22): Fold =>
  (angle, t) =>
    1 + (strong * fold(angle, t)) / deep

/** 골반. 허벅지의 뿌리를 덮고 허리로 좁아진다 */
const pelvis = (wide: number, deep: number): Loop[] =>
  rings([
    { y: -0.17, x: -0.005, f: 0.06 * deep, r: 0.07 * deep, s: 0.1 * wide, tone: 0.5 },
    { y: -0.12, x: -0.005, f: 0.1 * deep, r: 0.115 * deep, s: 0.16 * wide, tone: 0.75 },
    { y: -0.04, x: -0.005, f: 0.116 * deep, r: 0.128 * deep, s: 0.18 * wide },
    { y: 0.04, f: 0.112 * deep, r: 0.116 * deep, s: 0.168 * wide },
    { y: 0.12, f: 0.102 * deep, r: 0.099 * deep, s: 0.146 * wide },
    { y: 0.19, f: 0.09 * deep, r: 0.085 * deep, s: 0.125 * wide },
  ])

/** 허리의 쇠붙이. 가운데가 빈 네모 테와 혀다 */
function buckle(part: PartBuilder, x: number, y: number, high: number, wide: number): void {
  const [h, w] = [high / 2, wide / 2]
  cord(
    part,
    [
      [x, y - h, -w * 0.7],
      [x, y - h, w * 0.7],
      [x, y - h * 0.6, w],
      [x, y + h * 0.6, w],
      [x, y + h, w * 0.7],
      [x, y + h, -w * 0.7],
      [x, y + h * 0.6, -w],
      [x, y - h * 0.6, -w],
    ],
    0.011,
    { sides: 5, loop: true, face: [1, 0, 0] },
  )
  cord(
    part,
    [
      [x + 0.004, y, -w],
      [x + 0.008, y, 0],
      [x + 0.004, y, w * 0.95],
    ],
    0.007,
    { sides: 5 },
  )
}

/** 허리에 찬 가죽 주머니. 뚜껑이 덮였다 */
function pouch(part: PartBuilder, at: Point, yaw: number, size: number, own: Finish, flap: Finish) {
  part.at(at, [yaw, 0, 0], () => {
    part.use(own)
    tube(
      part,
      rings([
        { y: -0.085 * size, x: 0.02, f: 0.02 * size, s: 0.04 * size, tone: 0.8 },
        { y: -0.07 * size, x: 0.024, f: 0.036 * size, s: 0.06 * size },
        { y: -0.01 * size, x: 0.02, f: 0.036 * size, s: 0.062 * size },
        { y: 0.03 * size, x: 0.012, f: 0.026 * size, s: 0.055 * size },
        { y: 0.045 * size, x: 0.008, f: 0.01 * size, s: 0.04 * size },
      ]),
      { sides: 10, square: 3 },
    )
    part.use(flap)
    plate(
      part,
      (u, v, lift) => {
        const drop = v * 0.075 * size
        const round = 0.016 * Math.sin(u * Math.PI)
        return [
          0.012 + 0.052 * size * Math.min(v * 2, 1) ** 0.6 + lift,
          0.05 * size - drop - (v > 0.6 ? round : 0),
          (u - 0.5) * 0.126 * size,
        ]
      },
      { columns: 4, rows: 3, thick: 0.007, edge: 1.5 },
    )
  })
}

interface Hem {
  y: number
  f: number
  s: number
  /** 자락이 두른 각의 반 */
  spread: number
  /** 주름의 깊이 */
  fold: number
}
interface DrapeOptions {
  /** 자락의 가운데가 향하는 각 */
  middle: number
  columns: number
  /** 주름의 수 */
  waves: number
  thick?: number
  /** 끝단이 헤진 정도(m) */
  ragged?: number
  edge?: number
  turn?: number
}
/** 다리에 걸쳐 휘는 자락이라 단 사이를 더 나눈다 */
const FINE = 2
/** 직업마다의 자락. 다리에 걸치는 계산(actors/skirt.ts)도 이것을 읽는다 */
export const HEMS = {
  smith: [
    { y: 0.07, f: 0.15, s: 0.19, spread: 1.5, fold: 0 },
    { y: -0.08, f: 0.21, s: 0.24, spread: 1.52, fold: 0.006 },
    { y: -0.26, f: 0.262, s: 0.292, spread: 1.5, fold: 0.016 },
    { y: -0.44, f: 0.292, s: 0.318, spread: 1.44, fold: 0.027 },
    { y: -0.6, f: 0.296, s: 0.322, spread: 1.36, fold: 0.036 },
  ],
  stoker: [
    { y: 0.08, f: 0.126, s: 0.162, spread: 2.95, fold: 0 },
    { y: -0.1, f: 0.2, s: 0.226, spread: 2.86, fold: 0.008 },
    { y: -0.3, f: 0.268, s: 0.284, spread: 2.74, fold: 0.018 },
    { y: -0.52, f: 0.312, s: 0.318, spread: 2.62, fold: 0.028 },
    { y: -0.73, f: 0.336, s: 0.332, spread: 2.52, fold: 0.038 },
  ],
  chainer: [
    { y: 0.05, f: 0.182, s: 0.226, spread: 1.62, fold: 0 },
    { y: -0.08, f: 0.216, s: 0.256, spread: 1.64, fold: 0.005 },
    { y: -0.24, f: 0.244, s: 0.288, spread: 1.6, fold: 0.013 },
    { y: -0.4, f: 0.262, s: 0.31, spread: 1.52, fold: 0.022 },
  ],
  edger: [
    { y: 0.06, f: 0.118, s: 0.15, spread: 1.42, fold: 0 },
    { y: -0.06, f: 0.144, s: 0.172, spread: 1.36, fold: 0.005 },
    { y: -0.24, f: 0.17, s: 0.196, spread: 1.16, fold: 0.012 },
  ],
} as const satisfies Record<string, readonly Hem[]>
/** 앞이나 뒤가 트인 두꺼운 자락. 주름은 아래로 갈수록 깊고, 골마다 어둡다 */
function drape(part: PartBuilder, rows: readonly Hem[], options: DrapeOptions): void {
  const { middle, columns, waves, thick = 0.014, ragged = 0.02, edge = 1.3, turn = 0 } = options
  const last = rows.length - 1
  const between = (t: number, key: keyof Hem) => {
    const i = Math.min(Math.floor(t), last - 1)
    const k = t - i
    return rows[i][key] * (1 - k) + rows[i + 1][key] * k
  }
  const wave = (u: number, v: number) =>
    Math.sin(u * waves * 2 * Math.PI + turn + 0.9 * Math.sin(v * 2.2)) * 0.75 +
    0.35 * Math.sin(u * waves * 3.4 * Math.PI + 1.7 + turn)
  plate(
    part,
    (u, v, lift) => {
      const t = v * last
      const angle = middle + (u * 2 - 1) * between(t, 'spread')
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      const k = (Math.abs(c) ** 2.2 + Math.abs(s) ** 2.2) ** (-1 / 2.2)
      const out = between(t, 'fold') * wave(u, v) + lift
      const torn = v ** 6 * ragged * (Math.sin(u * 23 + turn) + 0.6 * Math.sin(u * 51 + 2))
      return [
        (between(t, 'f') * k + out) * c,
        between(t, 'y') + torn,
        (between(t, 's') * k + out) * s,
      ]
    },
    {
      ...{ columns, rows: last * FINE, thick, edge },
      tone: (u, v) => 1 + (0.12 + 0.24 * v) * wave(u, v) - 0.16 * v,
    },
  )
}

/** 어깨와 목을 덮은 천. 아랫단이 물결치고 안으로 말렸다 */
function mantle(
  part: PartBuilder,
  finish: Finish,
  rows: readonly Ring[],
  options: { folds: number; hem: number; sides?: number; waves?: number },
): void {
  const { folds, hem, sides = 24, waves = 6 } = options
  const last = rows.length - 1
  const fold: Fold = (angle, t) =>
    Math.min(Math.max(1.15 - t / last, 0), 1) *
    (Math.sin(waves * angle + 0.5 * t) + 0.6 * Math.sin((waves - 2) * angle - 1.1 * t + 1.3))
  part.use(finish)
  tube(part, rings(rows), {
    sides,
    even: 0.4,
    openStart: true,
    openEnd: true,
    bump: (angle, t) => (t < 0.5 ? 0 : folds * fold(angle, t)),
    drop: (angle, t) =>
      t < 2.5 ? hem * (0.7 * Math.sin(3 * angle + 0.6) + 0.5 * Math.sin(7 * angle + 2)) : 0,
    tone: shaded(fold, 1, 0.2),
  })
}

// ── 담금장이 ─────────────────────────────────────
const SMITH_HIPS = pelvis(1.04, 1.1)
const SMITH_TORSO = rings([
  { y: -0.08, f: 0.122, r: 0.112, s: 0.158 },
  { y: 0.04, f: 0.138, r: 0.12, s: 0.178 },
  { y: 0.15, x: 0.004, f: 0.148, r: 0.132, s: 0.2 },
  { y: 0.24, f: 0.142, r: 0.138, s: 0.214 },
  { y: 0.31, x: -0.008, f: 0.122, r: 0.128, s: 0.198 },
  { y: 0.36, x: -0.012, f: 0.09, r: 0.1, s: 0.13 },
  { y: 0.42, x: -0.006, f: 0.064, r: 0.066, s: 0.066 },
  { y: 0.48, f: 0.056, r: 0.058, s: 0.056 },
])

// ── 풀무잡이 ─────────────────────────────────────
const STOKER_HIPS = pelvis(0.9, 0.96)
const STOKER_TORSO = rings([
  { y: -0.16, f: 0.104, r: 0.1, s: 0.138 },
  { y: -0.06, f: 0.106, r: 0.1, s: 0.138 },
  { y: 0.05, f: 0.12, r: 0.106, s: 0.154 },
  { y: 0.16, x: 0.004, f: 0.128, r: 0.116, s: 0.172 },
  { y: 0.24, f: 0.122, r: 0.12, s: 0.184 },
  { y: 0.31, x: -0.006, f: 0.104, r: 0.11, s: 0.172 },
  { y: 0.36, x: -0.01, f: 0.08, r: 0.09, s: 0.115 },
  { y: 0.42, x: -0.006, f: 0.058, r: 0.06, s: 0.06 },
  { y: 0.5, f: 0.052, r: 0.054, s: 0.052 },
])

// ── 사슬꾼 ──────────────────────────────────────
const CHAINER_HIPS = pelvis(1.24, 1.38)
const CHAINER_TORSO = rings([
  { y: -0.16, f: 0.165, r: 0.14, s: 0.2 },
  { y: -0.06, x: 0.006, f: 0.178, r: 0.145, s: 0.21 },
  { y: 0.05, x: 0.006, f: 0.182, r: 0.155, s: 0.236 },
  { y: 0.16, x: 0.004, f: 0.182, r: 0.168, s: 0.27 },
  { y: 0.24, f: 0.168, r: 0.174, s: 0.286 },
  { y: 0.31, x: -0.01, f: 0.142, r: 0.162, s: 0.282 },
  { y: 0.362, x: -0.014, f: 0.11, r: 0.13, s: 0.225 },
  { y: 0.42, x: 0.0, f: 0.08, r: 0.085, s: 0.09 },
  { y: 0.47, x: 0.02, f: 0.066, r: 0.066, s: 0.068 },
])

// ── 날벼림이 ─────────────────────────────────────
const EDGER_HIPS = pelvis(0.84, 0.92)
const EDGER_TORSO = rings([
  { y: -0.16, f: 0.098, r: 0.094, s: 0.128 },
  { y: -0.06, f: 0.098, r: 0.092, s: 0.127 },
  { y: 0.05, f: 0.112, r: 0.098, s: 0.142 },
  { y: 0.15, x: 0.004, f: 0.12, r: 0.108, s: 0.158 },
  { y: 0.225, f: 0.114, r: 0.112, s: 0.17 },
  { y: 0.29, x: -0.006, f: 0.096, r: 0.102, s: 0.158 },
  { y: 0.335, x: -0.008, f: 0.074, r: 0.082, s: 0.105 },
  { y: 0.39, f: 0.054, r: 0.056, s: 0.056 },
  { y: 0.46, f: 0.05, r: 0.05, s: 0.05 },
])

/** 옷이 몸에 붙으며 생긴 큰 주름. 겨드랑이와 허리로 모인다 */
const bodyFold =
  (deep: number, turn = 0): Fold =>
  (angle, t) =>
    deep * Math.sin(5 * angle + 1.3 * t + turn) * Math.cos(1.1 * t + turn)

function torso(part: PartBuilder, skin: readonly Loop[], own: Finish, deep: number, turn = 0) {
  const fold = bodyFold(deep, turn)
  part.use(own)
  tube(part, skin, {
    sides: 18,
    even: 0.35,
    bump: fold,
    tone: shaded(fold, deep, 0.16),
    openStart: true,
    openEnd: true,
  })
}

export const OUTFIT_SHAPES = {
  smithHips({ part, colors }: Workshop) {
    part.use(SLEEVE)
    tube(part, SMITH_HIPS, { sides: 16, openEnd: true })
    // 허리띠 밑으로 나온 저고리의 뒷자락
    part.use(cloth(times(colors.cloth, 0.5)))
    drape(
      part,
      [
        { y: 0.05, f: 0.13, s: 0.18, spread: 1.05, fold: 0 },
        { y: -0.09, f: 0.158, s: 0.205, spread: 1.0, fold: 0.007 },
        { y: -0.24, f: 0.178, s: 0.222, spread: 0.92, fold: 0.012 },
      ],
      { middle: Math.PI, columns: 12, waves: 2.6, ragged: 0.014 },
    )
    part.use(hide(colors, 0.42))
    girdle(part, SMITH_HIPS, 0.045, 0.125, 0.03, 18)
    // 등 뒤에서 묶은 끈
    for (const [side, long] of [
      [1, 0.27],
      [-1, 0.21],
    ]) {
      cord(
        part,
        [
          [-0.155, 0.085, 0.012 * side],
          [-0.175, 0.05, 0.03 * side],
          [-0.188, -0.03, 0.036 * side],
          [-0.2, -0.1 - long * 0.3, 0.05 * side],
          [-0.202, -long, 0.044 * side],
        ],
        0.008,
        { sides: 5, face: [1, 0, 0], flat: 2.4, tone: 1.5 },
      )
    }
    part.use(brassy(colors))
    buckle(part, 0.156, 0.085, 0.095, 0.11)
    pouch(part, [-0.03, -0.02, 0.2], Math.PI / 2, 1.15, hide(colors, 0.75), hide(colors, 0.95))
    // 왼쪽 허리에 찬 집게
    part.use(plated(colors, 0.9))
    for (const side of [-1, 1]) {
      cord(
        part,
        [
          [0.01 + side * 0.024, 0.06, -0.212],
          [0.012 + side * 0.012, -0.1, -0.228],
          [0.012 - side * 0.012, -0.18, -0.234],
          [0.012 - side * 0.034, -0.24, -0.238],
          [0.012 - side * 0.006, -0.31, -0.24],
        ],
        0.011,
        { sides: 5, face: [0, 0, 1] },
      )
    }
  },
  smithSpine({ part, colors }: Workshop) {
    part.use(hide(colors, 0.5))
    tube(
      part,
      rings([
        { y: -0.04, f: 0.112, r: 0.106, s: 0.15 },
        { y: 0.05, f: 0.114, r: 0.106, s: 0.15 },
        { y: 0.13, f: 0.124, r: 0.108, s: 0.16 },
        { y: 0.2, f: 0.13, r: 0.112, s: 0.17 },
      ]),
      { sides: 16, openStart: true, openEnd: true },
    )
  },
  smithChest({ part, colors }: Workshop) {
    torso(part, SMITH_TORSO, hide(colors, 0.5), 0.008)
    // 앞치마의 가슴받이. 몸을 따라 휘고 위 끝이 목으로 올라간다
    part.use(hide(colors, 0.78))
    plate(
      part,
      (u, v, lift) => {
        const wide = 0.98 - 0.32 * v ** 2
        return skinAt(SMITH_TORSO, -0.1 + 0.285 * v, (u * 2 - 1) * wide, 0.008 + lift)
      },
      {
        columns: 9,
        rows: 5,
        thick: 0.014,
        edge: 1.5,
        tone: (u, v) => 1 + 0.12 * Math.sin(9 * u + 5 * v),
      },
    )
    part.use(hide(colors, 0.42))
    for (const side of [-1, 1]) {
      strap(
        part,
        SMITH_TORSO,
        [
          [side * 0.6, 0.12],
          [side * 0.7, 0.2],
          [side * 0.95, 0.29],
        ],
        0.042,
        { lift: 0.016 },
      )
    }
    part.use(brassy(colors))
    for (const side of [-1, 1]) stud(part, skinAt(SMITH_TORSO, 0.145, side * 0.6, 0.026), 0.014)
    // 두 어깨를 덮은 아마천. 위에서 볼 때 가장 밝고 넓은 면이다
    mantle(
      part,
      cloth(colors.cloth),
      [
        { y: 0.2, x: -0.01, f: 0.15, r: 0.155, s: 0.24, tone: 0.3 },
        { y: 0.165, x: -0.012, f: 0.17, r: 0.186, s: 0.278, tone: 0.8 },
        { y: 0.215, x: -0.012, f: 0.172, r: 0.186, s: 0.288, tone: 0.95 },
        { y: 0.29, x: -0.014, f: 0.158, r: 0.174, s: 0.296 },
        { y: 0.35, x: -0.014, f: 0.138, r: 0.156, s: 0.27 },
        { y: 0.388, x: -0.012, f: 0.122, r: 0.136, s: 0.212, tone: 0.95 },
        { y: 0.418, x: -0.01, f: 0.113, r: 0.123, s: 0.145, tone: 0.85 },
        { y: 0.448, x: -0.008, f: 0.106, r: 0.114, s: 0.116, tone: 1.1 },
        { y: 0.44, x: -0.006, f: 0.084, r: 0.094, s: 0.094, tone: 0.2 },
      ],
      { folds: 0.01, hem: 0.03, sides: 28, waves: 8 },
    )
    // 메를 걸치는 오른어깨에 덧댄 가죽
    part.use(hide(colors, 0.7))
    dome(part, [-0.01, 0.31, 0.215], 0.105, 0.098, 0.3, 0.014, 1)
    // 굳은 쇠가 왼어깨를 덮고 자락 위로 흘렀다
    part.use(plated(colors, 0.66))
    dome(part, [-0.005, 0.305, -0.22], 0.118, 0.106, 0.42, 0.02, -1)
  },
  smithHead({ part, colors }: Workshop) {
    mask(part, colors, plated(colors, 0.5))
    part.use(brassy(colors))
    browBand(part, 0.16, 0.18, 1.2, 0, 0.006)
    hood(part, cloth(colors.cloth), [
      ...brim(0.112, 0.128, 0.134, 0.124, 0.106, 0.018),
      [0.086, 0.129, 0.146, 0.134, 0.118, 0.016, 1],
      [0.02, 0.13, 0.151, 0.142, 0.122, 0.006],
      [-0.05, 0.124, 0.143, 0.142, 0.117, 0],
      [-0.104, 0.106, 0.118, 0.13, 0.098, -0.01, 0.95],
      [-0.14, 0.074, 0.086, 0.1, 0.07, -0.02, 0.9],
      [-0.168, 0.03, 0.05, 0.062, 0.042, -0.02, 0.85],
      [-0.184, -0.015, 0.018, 0.024, 0.018, -0.01, 0.8],
    ])
  },
  /** 무릎 아래까지 오는 두꺼운 가죽 앞치마. 골반이 원점이다 */
  smithApron({ part, colors }: Workshop) {
    part.use(hide(colors, 0.62))
    drape(part, HEMS.smith, {
      middle: 0,
      columns: 18,
      waves: 3.2,
      thick: 0.018,
      ragged: 0.01,
      edge: 1.6,
      turn: 0.6,
    })
  },

  stokerHips({ part, colors }: Workshop) {
    part.use(SLEEVE)
    tube(part, STOKER_HIPS, { sides: 16, openEnd: true })
    part.use(hide(colors, 0.6))
    girdle(part, STOKER_HIPS, 0.045, 0.115, 0.03, 18)
    girdle(part, STOKER_HIPS, 0.105, 0.135, 0.024, 18)
    part.use(brassy(colors))
    buckle(part, 0.134, 0.08, 0.085, 0.095)
    pouch(part, [0.05, -0.02, 0.168], Math.PI / 2 - 0.3, 0.85, hide(colors, 0.7), hide(colors, 0.9))
  },
  stokerChest({ part, colors }: Workshop) {
    const coat = cloth(colors.folk.madder)
    torso(part, STOKER_TORSO, coat, 0.008, 0.8)
    // 겹쳐 여민 앞섶과 단추 두 줄
    part.use(cloth(times(colors.folk.madder, 1.12)))
    plate(
      part,
      (u, v, lift) =>
        skinAt(
          STOKER_TORSO,
          -0.16 + 0.4 * v,
          -0.42 - 0.1 * v + u * (0.95 + 0.25 * v),
          0.004 + lift,
        ),
      { columns: 6, rows: 8, thick: 0.012, edge: 1.25, backed: true },
    )
    part.use(brassy(colors))
    for (const y of [-0.07, 0.02, 0.11, 0.2]) {
      for (const angle of [-0.3 - 0.2 * (y + 0.1), 0.36 + 0.4 * (y + 0.1)]) {
        stud(part, skinAt(STOKER_TORSO, y, angle, 0.018), 0.012)
      }
    }
    // 어깨에 얹힌 짧은 덧깃
    mantle(
      part,
      coat,
      [
        { y: 0.25, x: -0.008, f: 0.116, r: 0.12, s: 0.18, tone: 0.3 },
        { y: 0.232, x: -0.008, f: 0.142, r: 0.142, s: 0.216, tone: 0.9 },
        { y: 0.28, x: -0.008, f: 0.134, r: 0.138, s: 0.218 },
        { y: 0.328, x: -0.01, f: 0.116, r: 0.124, s: 0.188 },
        { y: 0.366, x: -0.01, f: 0.102, r: 0.108, s: 0.13, tone: 0.9 },
        { y: 0.4, x: -0.008, f: 0.094, r: 0.1, s: 0.104 },
      ],
      { folds: 0.007, hem: 0.014, sides: 28, waves: 7 },
    )
    // 세운 높은 깃. 앞이 벌어졌다
    part.use(cloth(times(colors.folk.madder, 0.86)))
    plate(
      part,
      (u, v, lift) => {
        const angle = 0.5 + u * (2 * Math.PI - 1)
        const flare = 0.012 * v
        const [c, s] = [Math.cos(angle), Math.sin(angle)]
        return [
          (0.1 + flare + lift) * c - 0.006,
          0.375 + 0.095 * v - 0.02 * v * Math.max(c, 0),
          (0.106 + flare + lift) * s,
        ]
      },
      { columns: 16, rows: 3, thick: 0.012, edge: 1.35 },
    )
    // 풀무를 멘 가죽끈
    part.use(hide(colors, 0.8))
    for (const side of [-1, 1]) {
      strap(
        part,
        STOKER_TORSO,
        [
          [side * 1.35, 0.0],
          [side * 1.05, 0.1],
          [side * 0.92, 0.19],
          [side * 0.95, 0.27],
        ],
        0.046,
        { lift: 0.02, steps: 3 },
      )
    }
    strap(
      part,
      STOKER_TORSO,
      [
        [-1.0, 0.13],
        [0, 0.115],
        [1.0, 0.13],
      ],
      0.034,
      { lift: 0.022 },
    )
    part.use(brassy(colors))
    buckle(part, 0.172, 0.115, 0.05, 0.06)
  },
  stokerHead({ part, colors }: Workshop) {
    // 가죽 가리개에 놋쇠 이마. 위로 높이 솟아 뒤로 꺾인 두건이 넷 가운데 가장 높다
    mask(part, colors, plated(colors, 0.45), hide(colors, 0.7))
    part.use(brassy(colors))
    browBand(part, 0.16, 0.177, 1.2, 0, 0.006)
    // 숨을 거르는 놋쇠 마개
    part.at([0.098, 0.03, 0], [0, Math.PI / 2 - 0.2, 0], () => {
      tube(
        part,
        rings([
          { y: -0.01, f: 0.028, s: 0.03 },
          { y: 0.014, f: 0.028, s: 0.03, tone: 1.3 },
          { y: 0.02, f: 0.02, s: 0.022, tone: 0.3 },
        ]),
        { sides: 10, openStart: true },
      )
    })
    hood(
      part,
      cloth(colors.folk.madder),
      [
        ...brim(0.108, 0.128, 0.138, 0.122, 0.1, 0.022),
        [0.08, 0.13, 0.156, 0.132, 0.112, 0.014, 1],
        [0.016, 0.136, 0.186, 0.156, 0.117, -0.024],
        [-0.045, 0.142, 0.212, 0.176, 0.112, -0.07],
        [-0.088, 0.16, 0.214, 0.19, 0.09, -0.105, 0.95],
        [-0.118, 0.2, 0.18, 0.16, 0.056, -0.11, 0.9],
        [-0.16, 0.27, 0.1, 0.12, 0.032, -0.085, 0.95],
        [-0.214, 0.32, 0.04, 0.05, 0.018, -0.045, 0.85],
      ],
      { folds: 0.008 },
    )
  },
  /** 발목까지 오는 외투의 자락. 앞이 갈라져 걷는 다리가 보인다. 골반이 원점이다 */
  stokerCoat({ part, colors }: Workshop) {
    part.use(cloth(colors.folk.madder))
    drape(part, HEMS.stoker, {
      middle: Math.PI,
      columns: 28,
      waves: 5.5,
      thick: 0.016,
      ragged: 0.012,
      edge: 1.25,
    })
  },

  chainerHips({ part, colors }: Workshop) {
    part.use(SLEEVE)
    tube(part, CHAINER_HIPS, { sides: 16, openEnd: true })
    // 배를 받치는 넓은 가죽 띠와 쇠판
    part.use(hide(colors, 0.62))
    girdle(part, CHAINER_HIPS, 0.0, 0.14, 0.034, 20)
    part.use(hide(colors, 0.36))
    girdle(part, CHAINER_HIPS, 0.045, 0.095, 0.045, 20)
    part.use(plated(colors, 0.72))
    plate(
      part,
      (u, v, lift) => skinAt(CHAINER_HIPS, -0.01 + 0.16 * v, (u - 0.5) * 1.05, 0.045 + lift),
      { columns: 6, rows: 3, thick: 0.014, edge: 2.4, backed: true },
    )
    part.use(brassy(colors))
    for (const angle of [-0.42, 0.42]) {
      for (const y of [0.015, 0.125]) stud(part, skinAt(CHAINER_HIPS, y, angle, 0.062), 0.013)
    }
  },
  chainerChest({ part, colors }: Workshop) {
    // 솜을 누빈 두꺼운 저고리. 세로 골이 섰다
    const quilt: Fold = (angle, t) => 0.008 * Math.cos(12 * angle) + 0.004 * Math.sin(2 * angle + t)
    part.use(cloth(colors.folk.moss))
    tube(part, CHAINER_TORSO, {
      sides: 28,
      even: 0.35,
      bump: quilt,
      tone: shaded(quilt, 0.008, 0.34),
      openStart: true,
      openEnd: true,
    })
    // 목을 두른 쇠 깃
    part.use(plated(colors, 0.55))
    tube(
      part,
      rings([
        { y: 0.29, x: -0.012, f: 0.166, r: 0.186, s: 0.262, tone: 1.8 },
        { y: 0.315, x: -0.012, f: 0.16, r: 0.18, s: 0.258, tone: 1 },
        { y: 0.362, x: -0.006, f: 0.138, r: 0.154, s: 0.212, tone: 0.9 },
        { y: 0.405, x: 0.008, f: 0.126, r: 0.128, s: 0.136 },
        { y: 0.43, x: 0.012, f: 0.128, r: 0.128, s: 0.134, tone: 2 },
        { y: 0.42, x: 0.012, f: 0.106, r: 0.106, s: 0.112, tone: 0.25 },
      ]),
      { sides: 18, openStart: true, openEnd: true },
    )
  },
  chainerHead({ part, colors }: Workshop) {
    // 어깨 사이에 묻힌 낮고 둥근 두건과 이마의 쇠테
    mask(part, colors, plated(colors, 0.62))
    part.use(plated(colors, 0.8))
    browBand(part, 0.158, 0.194, 1.25, 0, 0.008)
    // 턱까지 내려온 콧날의 쇠
    plate(
      part,
      (u, v, lift) => {
        const y = 0.045 + 0.125 * v
        const bulge = 0.022 * Math.exp(-(((y - 0.094) / 0.045) ** 2))
        const wide = 0.013 + 0.008 * v
        return [0.1 + bulge + lift - 5 * ((u - 0.5) * 2 * wide) ** 2, y, (u - 0.5) * 2 * wide]
      },
      { columns: 2, rows: 5, thick: 0.007, edge: 1.8, backed: true },
    )
    hood(
      part,
      cloth(times(colors.folk.moss, 0.85)),
      [
        ...brim(0.108, 0.124, 0.128, 0.12, 0.116, 0.008),
        [0.08, 0.124, 0.138, 0.13, 0.13, 0.008, 1],
        [0.01, 0.122, 0.142, 0.138, 0.136, 0],
        [-0.06, 0.114, 0.132, 0.136, 0.13, -0.006],
        [-0.114, 0.094, 0.1, 0.12, 0.104, -0.014, 0.95],
        [-0.144, 0.066, 0.05, 0.07, 0.06, -0.014, 0.9],
      ],
      { folds: 0.009 },
    )
  },
  /** 층층이 겹친 쇠 어깨받이. 어깨가 원점이고 +z가 바깥이다 */
  chainerPauldron({ part, colors }: Workshop) {
    // 아래의 장부터 위의 장이 덮는다
    part.use(plated(colors, 0.6))
    const lames = [
      { low: 0.0, high: 0.3, size: 0.142 },
      { low: 0.24, high: 0.56, size: 0.156 },
      { low: 0.5, high: 1.24, size: 0.166 },
    ]
    for (const { low, high, size } of lames) {
      plate(
        part,
        (u, v, lift) => {
          // u는 앞에서 바깥을 돌아 뒤로, v는 아래에서 위로 오른다
          const turn = (u - 0.5) * 2.7
          const rise = -0.5 + (low + (high - low) * v) * 1.95
          const r = size + lift + 0.012 * (1 - v)
          return [
            r * 1.18 * Math.cos(rise) * Math.sin(turn),
            r * Math.sin(rise) * 0.88 - 0.05,
            r * 1.02 * Math.cos(rise) * Math.cos(turn) - 0.03,
          ]
        },
        { columns: 9, rows: low > 0.4 ? 4 : 2, thick: 0.013, edge: 2.4, backed: low > 0 },
      )
    }
    part.use(brassy(colors))
    for (const turn of [-1, 0, 1]) {
      const rise = 0.62
      stud(
        part,
        [
          0.18 * 1.18 * Math.cos(rise) * Math.sin(turn),
          0.18 * 0.88 * Math.sin(rise) - 0.05,
          0.18 * Math.cos(rise) * Math.cos(turn) - 0.03,
        ],
        0.015,
      )
    }
  },
  /** 왼어깨에서 오른허리로 비스듬히 두 번 감은 사슬. 가슴이 원점이다 */
  chainerWrap({ part, colors }: Workshop) {
    part.use({ ...plated(colors, 0.95), rough: 0.4 })
    const COUNT = part.detail === 'shell' ? 10 : 14
    for (const [drop, lift] of [
      [0.13, 0.022],
      [0.045, 0.026],
    ]) {
      const spots = Array.from({ length: COUNT }, (_, i) => {
        const angle = (i / COUNT) * 2 * Math.PI
        // 왼쪽(−z)이 높다. 어깨받이 밑으로 든다
        return { angle, at: skinAt(CHAINER_TORSO, drop - 0.13 * Math.sin(angle), angle, lift) }
      })
      spots.forEach(({ angle, at }, i) => {
        const next = spots[(i + 1) % COUNT].at
        const before = spots[(i + COUNT - 1) % COUNT].at
        const way = [0, 1, 2].map((k) => next[k] - before[k])
        const long = Math.hypot(...way)
        const [x, y, z] = way.map((each) => each / long)
        const out: Point = [Math.cos(angle), 0, Math.sin(angle)]
        // 한 고리는 눕고 다음 고리는 선다
        const flat: Point = [
          y * out[2] - z * out[1],
          z * out[0] - x * out[2],
          x * out[1] - y * out[0],
        ]
        link(
          part,
          at,
          [x, y, z],
          i % 2 ? out : flat,
          [long * 0.74, 0.064, 0.021],
          i % 2 ? 0.8 : 1.15,
        )
      })
    }
  },
  /** 팔뚝에 감은 사슬 세 겹. 팔꿈치가 원점이다 */
  chainerCoil({ part, colors }: Workshop) {
    part.use({ ...plated(colors, 0.95), rough: 0.4 })
    const COUNT = part.detail === 'shell' ? 12 : 16
    const at = (i: number): Point => {
      const angle = (i / COUNT) * 2.6 * 2 * Math.PI
      const t = i / COUNT
      const r = 0.084 - 0.012 * t
      return [r * Math.cos(angle), -0.105 - 0.115 * t, r * Math.sin(angle)]
    }
    for (let i = 0; i < COUNT; i++) {
      const [p, q, m] = [at(i - 0.5), at(i + 0.5), at(i)]
      const way = [0, 1, 2].map((k) => q[k] - p[k])
      const long = Math.hypot(...way)
      const far = Math.hypot(m[0], m[2])
      const side: Point = i % 2 ? [m[0] / far, 0, m[2] / far] : [0, 1, 0]
      const along: Point = [way[0] / long, way[1] / long, way[2] / long]
      link(part, m, along, side, [long * 1.36, 0.042, 0.015], i % 2 ? 0.8 : 1.15)
    }
  },
  /** 무릎 위까지 오는 넓은 가죽 앞자락. 골반이 원점이다 */
  chainerApron({ part, colors }: Workshop) {
    part.use(hide(colors, 0.58))
    drape(part, HEMS.chainer, {
      middle: 0,
      columns: 18,
      waves: 3.6,
      thick: 0.02,
      ragged: 0.016,
      edge: 1.6,
    })
  },

  edgerFlaps({ part, colors }: Workshop) {
    // 허벅지의 절반까지 오는, 옆이 트인 짧은 자락
    part.use(cloth(colors.folk.indigo))
    for (const middle of [0, Math.PI]) {
      drape(part, HEMS.edger, {
        middle,
        columns: 12,
        waves: 2.4,
        thick: 0.012,
        ragged: 0.012,
        edge: 1.2,
        turn: middle,
      })
    }
  },
  edgerHips({ part, colors }: Workshop) {
    part.use(SLEEVE)
    tube(part, EDGER_HIPS, { sides: 16, openEnd: true })
    // 여러 번 감아 묶은 허리띠
    part.use(cloth(colors.folk.ochre))
    girdle(part, EDGER_HIPS, 0.03, 0.068, 0.026, 18, (a) => 0.008 * Math.sin(a))
    girdle(part, EDGER_HIPS, 0.06, 0.1, 0.03, 18, (a) => -0.007 * Math.sin(a + 0.6))
    girdle(part, EDGER_HIPS, 0.094, 0.128, 0.024, 18, (a) => 0.006 * Math.cos(a))
    part.use(hide(colors, 0.7))
    pouch(
      part,
      [-0.01, -0.01, 0.16],
      Math.PI / 2 + 0.1,
      0.72,
      hide(colors, 0.6),
      hide(colors, 0.85),
    )
  },
  edgerChest({ part, colors }: Workshop) {
    torso(part, EDGER_TORSO, cloth(colors.folk.indigo), 0.008, 1.9)
    // 오른쪽으로 여민 저고리의 깃
    part.use(cloth(times(colors.folk.indigo, 0.68)))
    strap(
      part,
      EDGER_TORSO,
      [
        [-1.0, 0.33],
        [-0.5, 0.24],
        [0.1, 0.12],
        [0.75, -0.02],
        [1.2, -0.1],
      ],
      0.05,
      { lift: 0.004, thick: 0.01, steps: 3 },
    )
    strap(
      part,
      EDGER_TORSO,
      [
        [1.0, 0.33],
        [0.6, 0.25],
        [0.24, 0.17],
      ],
      0.05,
      { lift: 0.002, thick: 0.01 },
    )
    // 엇갈려 멘 가죽끈. 가슴과 등을 돌아 겨드랑이로 든다
    part.use(hide(colors, 0.85))
    for (const side of [-1, 1]) {
      strap(
        part,
        EDGER_TORSO,
        [
          [side * 1.2, 0.3],
          [side * 0.7, 0.23],
          [0, 0.11],
          [side * -0.8, 0.0],
          [side * -1.4, -0.05],
        ],
        0.034,
        { lift: side > 0 ? 0.013 : 0.02, thick: 0.01, steps: 3 },
      )
      strap(
        part,
        EDGER_TORSO,
        [
          [Math.PI - side * 1.2, 0.3],
          [Math.PI - side * 0.7, 0.22],
          [Math.PI, 0.1],
          [Math.PI + side * 0.8, 0.0],
          [Math.PI + side * 1.4, -0.05],
        ],
        0.034,
        { lift: side > 0 ? 0.006 : 0.013, thick: 0.01, steps: 3 },
      )
    }
    part.use(brassy(colors))
    const middle = skinAt(EDGER_TORSO, 0.11, 0, 0.034)
    cord(
      part,
      Array.from({ length: 8 }, (_, i): Point => {
        const turn = (i / 8) * 2 * Math.PI
        return [middle[0], middle[1] + 0.026 * Math.sin(turn), 0.026 * Math.cos(turn)]
      }),
      0.0075,
      { sides: 5, loop: true, face: [1, 0, 0] },
    )
    // 목에 두툼하게 감은 띠
    part.use(cloth(colors.folk.ochre))
    for (const [y, f, s, r, turn] of [
      [0.325, 0.098, 0.116, 0.032, 0],
      [0.376, 0.088, 0.096, 0.03, 1.4],
    ]) {
      const COUNT = 14
      cord(
        part,
        Array.from({ length: COUNT }, (_, i): Point => {
          const angle = (i / COUNT) * 2 * Math.PI
          const wave = 0.007 * Math.sin(3 * angle + turn)
          return [
            (f + wave) * Math.cos(angle) - 0.004,
            y + 0.012 * Math.sin(2 * angle + turn) - 0.014 * Math.cos(angle),
            (s + wave) * Math.sin(angle),
          ]
        }),
        r,
        { sides: 7, loop: true, flat: 0.8, tone: turn ? 1.05 : 0.9 },
      )
    }
  },
  edgerHead({ part, colors }: Workshop) {
    // 머리에 붙는 얕은 두건. 코와 입은 천으로 감고 이마를 띠로 묶었다
    mask(part, colors, plated(colors, 0.5), cloth(times(colors.folk.ochre, 0.8)))
    hood(
      part,
      cloth(colors.folk.indigo),
      [
        ...brim(0.098, 0.13, 0.118, 0.122, 0.09, 0.004),
        [0.07, 0.131, 0.129, 0.13, 0.102, 0.004, 1],
        [0.01, 0.13, 0.134, 0.146, 0.107, 0],
        [-0.05, 0.122, 0.124, 0.146, 0.101, -0.006],
        [-0.096, 0.102, 0.096, 0.118, 0.08, -0.014, 0.95],
        [-0.122, 0.072, 0.052, 0.07, 0.048, -0.014, 0.9],
      ],
      { folds: 0.007 },
    )
    part.use(cloth(colors.folk.ochre))
    const band = rings([
      { y: 0.13, f: 0.106, r: 0.12, s: 0.107 },
      { y: 0.18, f: 0.106, r: 0.12, s: 0.104 },
      { y: 0.23, f: 0.09, r: 0.1, s: 0.086 },
    ])
    girdle(part, band, 0.17, 0.205, 0.008, 18, (angle) => 0.014 * Math.cos(angle))
    stud(part, [-0.13, 0.172, 0.0], 0.022)
  },
  /** 매듭에서 늘어진 띠 두 가닥. 매듭이 원점이고 −y로 1 m다 */
  edgerSash({ part, colors }: Workshop) {
    part.use(cloth(colors.folk.ochre))
    for (const [side, long] of [
      [1, 1],
      [-1, 0.84],
    ]) {
      plate(
        part,
        (u, v, lift) => {
          const wide = (0.032 + 0.05 * v ** 0.7) * (u * 2 - 1)
          const curl = 0.012 * Math.sin(u * 6 + v * 5 + side)
          return [
            0.045 * Math.sin(5.2 * v + side) * v ** 0.5 + curl + lift - 0.004,
            -long * v + (v > 0.95 ? 0.03 * u : 0),
            side * (0.018 + 0.11 * v) + 0.03 * Math.sin(4 * v) + wide,
          ]
        },
        {
          columns: 4,
          rows: 12,
          thick: 0.009,
          edge: 1.15,
          tone: (u, v) => 1 + 0.18 * Math.sin(u * 6 + v * 5 + side),
        },
      )
    }
    tube(
      part,
      rings([
        { y: -0.045, f: 0.02, s: 0.03 },
        { y: -0.03, f: 0.032, s: 0.05 },
        { y: 0.03, f: 0.034, s: 0.052 },
        { y: 0.045, f: 0.02, s: 0.03 },
      ]),
      { sides: 9 },
    )
  },
} as const satisfies Record<string, (workshop: Workshop) => void>

/** 어깨를 덮은 휜 덮개. `side`는 바깥쪽이고 아래 끝이 물결친다 */
function dome(
  part: PartBuilder,
  [x, y, z]: Point,
  long: number,
  wide: number,
  wave: number,
  thick: number,
  side: 1 | -1,
): void {
  plate(
    part,
    (u, v, lift) => {
      const turn = (u - 0.5) * 3.5
      const low = -0.5 + wave * (0.5 * Math.sin(5 * u + 1) + 0.4 * Math.sin(13 * u))
      const rise = low + (2.15 - low) * v
      const r = 1 + 0.04 * Math.sin(7 * u + 4 * v)
      return [
        x + (long * r + lift) * Math.cos(rise) * Math.sin(turn),
        y + (0.088 * r + lift) * Math.sin(rise),
        z + side * (wide * r + lift) * Math.cos(rise) * Math.cos(turn),
      ]
    },
    { columns: 10, rows: 5, thick, edge: 1.9, tone: (u, v) => 1 + 0.2 * Math.sin(9 * u + 6 * v) },
  )
}
