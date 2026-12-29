// 지역마다 넷째로 사는 다섯 종과 가라앉은 거리의 그을음보(04의 10.7·10.8절). 위에서 내려다봐 서로 다른 도형이다:
// 그물꾼은 한쪽으로 쏠린 굽은 등과 끌리는 그물, 가지뿔이는 몸보다 넓은 가지, 찌끼굴림이는 큰 공과 그 뒤의 작은 딱정벌레,
// 성에다리는 여섯 갈래의 가는 줄, 입거푸집은 양쪽으로 벌어지는 두 쪽, 그을음보는 막대에 걸린 넓은 천이다.
// 치수는 m, +x가 앞, +z가 오른쪽이다.
import { hull } from './delveFoesMesh.ts'
import { crackOf, cut, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { PartBuilder } from './partBuilder.ts'
import { beam, grime, isFull, matte, mix, vat, type Workshop } from './regionFoesMesh.ts'

type Rgb = readonly [r: number, g: number, b: number]
type Path = readonly (readonly [at: Point, r: number])[]

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (a: Point): Point => {
  const long = Math.hypot(...a) || 1
  return [a[0] / long, a[1] / long, a[2] / long]
}

/** 굽은 길을 따라 굵기가 변하는 줄기. 마디에서 끊기지 않고, 굵기가 0인 끝은 뾰족하다. 이어지는 실은 끝을 막지 않는다 */
function stem(part: PartBuilder, path: Path, full = 5, tone = 1, isOpen = false): void {
  const sides = part.detail === 'shell' ? Math.max(3, full - 2) : full
  let side: Point | null = null
  const loops = path.map(([at, r], i): Point[] => {
    const ahead = unit(
      minus(path[Math.min(i + 1, path.length - 1)][0], path[Math.max(i - 1, 0)][0]),
    )
    const lean: Point = side ?? (Math.abs(ahead[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])
    const over = unit(cross(ahead, lean))
    const near = unit(cross(over, ahead))
    side = near
    return Array.from({ length: sides }, (_, k): Point => {
      const angle = (k / sides) * 2 * Math.PI
      const [c, s] = [r * Math.cos(angle), r * Math.sin(angle)]
      return [0, 1, 2].map((n) => at[n] + near[n] * c + over[n] * s) as unknown as Point
    })
  })
  for (let i = 0; i + 1 < loops.length; i++) {
    const [low, high] = [loops[i], loops[i + 1]]
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides
      const shade = tone * (k % 2 ? 0.86 : 1.12)
      if (path[i + 1][1] === 0) part.face([low[k], low[j], path[i + 1][0]], shade)
      else part.face([low[k], low[j], high[j], high[k]], shade)
    }
  }
  if (isOpen) return
  part.face([...loops[0]].reverse(), tone * 0.7)
  if (path[path.length - 1][1] > 0) part.face(loops[loops.length - 1], tone)
}

/** 쇠 부표. 위아래가 눌린 여덟모 덩이에 고리가 달렸다 */
function float(part: PartBuilder, [x, y, z]: Point, r: number): void {
  hull(part, [
    { y: y - r, x, z, hx: 0.55 * r, hz: 0.55 * r, tone: 0.75 },
    { y: y - 0.1 * r, x, z, hx: r, hz: r, tone: 1.15 },
    { y: y + 0.8 * r, x, z, hx: 0.5 * r, hz: 0.5 * r },
  ])
}

/** 천 한 폭의 주름. 네 칸의 골과 마루이고, 폭마다 같아야 단이 이어진다 */
const FOLD = [0.0, 0.062, -0.012, -0.055, 0.02] as const
const PANEL = { half: 0.42, long: 0.56 }
/** 원점에서 −y로 늘어진 천의 한 단. 앞뒤로 두께가 있고, `hem`이 있으면 아래가 그만큼씩 찢겼다 */
function cloth(part: PartBuilder, wide: number, hem?: readonly number[]): void {
  const columns = part.detail === 'shell' ? [0, 1, 3, 4] : [0, 1, 2, 3, 4]
  const rows = part.detail === 'full' ? [0, 0.5, 1] : [0, 1]
  const at = (k: number, t: number, face: number): Point => {
    const low = PANEL.long + 0.03 + (hem ? hem[k] : 0)
    return [
      FOLD[k] + face * 0.013,
      0.02 - (low + 0.02) * t,
      (k / 2 - 1) * PANEL.half * (1 + (wide - 1) * t),
    ]
  }
  for (let r = 0; r + 1 < rows.length; r++) {
    for (let c = 0; c + 1 < columns.length; c++) {
      const [a, b, up, low] = [columns[c], columns[c + 1], rows[r], rows[r + 1]]
      const shade = [1.12, 0.82, 0.72, 1.05][a]
      part.face([at(a, low, 1), at(a, up, 1), at(b, up, 1), at(b, low, 1)], shade)
      part.face([at(b, low, -1), at(b, up, -1), at(a, up, -1), at(a, low, -1)], 0.55 * shade)
    }
  }
  for (let c = 0; c + 1 < columns.length; c++) {
    const [a, b] = [columns[c], columns[c + 1]]
    part.face([at(b, 1, 1), at(b, 1, -1), at(a, 1, -1), at(a, 1, 1)], 1.5)
    if (part.detail === 'full') part.face([at(a, 0, 1), at(a, 0, -1), at(b, 0, -1), at(b, 0, 1)])
  }
  part.face([at(4, 1, 1), at(4, 0, 1), at(4, 0, -1), at(4, 1, -1)], 1.4)
  part.face([at(0, 1, -1), at(0, 0, -1), at(0, 0, 1), at(0, 1, 1)], 1.4)
}

/** 거푸집 한 쪽의 옆모습. 경첩이 뒤(−x)이고 배가 부르며 위가 좁다 */
const FLASK: readonly (readonly [x: number, y: number])[] = [
  [0.02, -0.52],
  [0.66, -0.46],
  [0.94, -0.16],
  [0.9, 0.2],
  [0.66, 0.5],
  [0.4, 0.72],
  [0.08, 0.68],
  [0.02, 0.1],
]
/** 속이 파인 거푸집 한 쪽. 경첩의 축이 원점이고 `side` 쪽으로 배가 나온다. 파인 바닥에 덜 식은 쇳물이 고였다 */
function flask({ part, colors }: Workshop, side: 1 | -1): void {
  const { cast, blued, slag } = colors.foes
  part.weather = grime({ soot: [0.4, -0.5], rust: 0.8, wear: 0.55 })
  const n = FLASK.length
  const [cx, cy] = [0.48, 0.06]
  const ring = (k: number, z: number) =>
    FLASK.map(([x, y]): Point => [cx + (x - cx) * k, cy + (y - cy) * k, side * z])
  const wall = (low: Point[], high: Point[], tone: number) => {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const points = [low[i], low[j], high[j], high[i]]
      part.face(side > 0 ? points : points.reverse(), tone * (i % 2 ? 0.92 : 1.1))
    }
  }
  const lid = (points: Point[], tone: number, out: boolean) =>
    part.face(side > 0 === out ? points : [...points].reverse(), tone)
  part.use(matte(times(cast, 0.95), 0.75, 1.4))
  wall(ring(1, 0.012), ring(1.0, 0.2), 0.9)
  wall(ring(1.0, 0.2), ring(0.8, 0.36), 1.1)
  lid(ring(0.8, 0.36), 1, true)
  // 물리는 테와 파인 속
  part.use(matte(times(cast, 1.5), 0.55))
  wall(ring(0.72, 0.012), ring(1, 0.012), 1.2)
  part.use(matte(times(slag, 0.5), 0.8))
  wall(ring(0.62, 0.24), ring(0.72, 0.012), 0.8)
  part.use(crackOf(colors))
  lid(ring(0.62, 0.24), 1, false)
  if (isFull(part)) {
    // 쇳물 위에 먼저 굳은 껍질
    part.use(matte(times(slag, 0.55), 0.85))
    for (const [x, y, r] of [
      [0.36, -0.1, 0.12],
      [0.62, 0.12, 0.13],
      [0.4, 0.3, 0.1],
    ]) {
      part.spike([x, y, side * 0.25], [x + 0.02, y, side * 0.17], r, 5)
    }
  }
  // 바깥의 받침 살과 걸쇠
  part.use(matte(times(blued, 1.1), 0.6, 1.5))
  beam(part, [0.1, -0.24, side * 0.31], [0.88, -0.2, side * 0.27], 0.055, 0.05)
  beam(part, [0.1, 0.3, side * 0.32], [0.78, 0.34, side * 0.26], 0.055, 0.05)
  beam(part, [0.5, -0.4, side * 0.33], [0.42, 0.62, side * 0.31], 0.05, 0.045)
  // 거푸집을 들던 손잡이
  part.use(matte(times(cast, 0.7), 0.7, 1.4))
  beam(part, [0.46, 0.04, side * 0.32], [0.46, 0.04, side * 0.54], 0.07, 0.085)
  // 틈으로 새어 굳은 쇳니. 두 쪽이 서로 엇갈려 물린다
  part.use(cut(colors))
  for (const [x, y, long] of side > 0
    ? [
        [0.86, -0.22, 0.2],
        [0.88, 0.1, 0.25],
        [0.66, 0.42, 0.18],
      ]
    : [
        [0.76, -0.36, 0.17],
        [0.89, -0.06, 0.23],
        [0.79, 0.28, 0.21],
      ]) {
    part.spike([x, y, side * 0.03], [x - 0.02, y - 0.02, -side * long], 0.062, 4, 1.35)
  }
  // 아래에 박힌 받침 못
  part.use(matte(times(cast, 0.7), 0.7, 1.4))
  part.spike([0.56, -0.44, side * 0.14], [0.6, -0.62, side * 0.15], 0.075, 5)
}

/** 옹이 진 숯 가지의 색. 속은 검고 겉은 재가 앉았다 */
const coal = ({ colors }: Workshop, k = 1) =>
  matte(times(mix(colors.foes.char, colors.foes.bark, 0.35), k), 0.92, 1.4)
const charred = ({ colors }: Workshop) =>
  grime({
    ...{ soot: [0.36, -0.2], axis: 0, rust: 0.12, wear: 0.1 },
    patch: { color: times(colors.foes.ash, 0.7), share: 0.16 },
  })

/** 원점에서 −y로 1 m인 언 마디. 가운데가 가늘고 아래로 갈수록 뾰족하거나(`tip`) 옹이로 끝난다 */
function rimeBone({ part, colors }: Workshop, tip: boolean): void {
  const { hoar, frost, ice } = colors.foes
  part.weather = grime({
    ...{ soot: [0.05, -0.3], rust: 0.12, wear: 0.1 },
    patch: { color: frost, share: tip ? 0.45 : 0.22 },
  })
  part.use(matte(times(hoar, 1.25), 0.5, 1.4))
  stem(
    part,
    tip
      ? [
          [[0, 0.04, 0], 0.075],
          [[-0.012, -0.12, 0], 0.052],
          [[0.012, -0.55, 0], 0.036],
          [[0, -0.86, 0], 0.03],
        ]
      : [
          [[0, 0.03, 0], 0.06],
          [[0.015, -0.2, 0], 0.046],
          [[-0.01, -0.7, 0], 0.036],
          [[0, -1, 0], 0.058],
        ],
    5,
  )
  part.use({ color: ice, rough: 0.3 })
  if (tip) {
    part.spike([0, -0.84, 0], [0, -1, 0], 0.042, 4, 1.2)
    // 무릎에 선 고드름
    part.spike([0.02, -0.02, 0], [0.13, 0.16, 0.01], 0.05, 4, 1.15)
  } else {
    part.spike([-0.02, -0.34, 0], [-0.1, -0.52, 0.01], 0.034, 3, 1.1)
    part.spike([-0.02, -0.6, 0.01], [-0.08, -0.74, 0.0], 0.03, 3, 1.1)
  }
}

/** 찌끼굴림이의 다리 마디. 종아리에는 공을 긁는 톱니가 섰다 */
function scuttle({ part, colors }: Workshop, isShin: boolean): void {
  const { crab, cast } = colors.foes
  part.weather = grime({ soot: [-1, -0.2], rust: 0.5, wear: 0.4 })
  part.use(matte(times(crab, 0.7), 0.6, 1.5))
  if (isShin) {
    hull(part, [
      { y: -0.86, hx: 0.055, hz: 0.04, tone: 0.8 },
      { y: -0.4, x: 0.01, hx: 0.095, hz: 0.055 },
      { y: 0.05, hx: 0.06, hz: 0.05, tone: 1.1 },
    ])
    part.use(matte(times(cast, 1.1), 0.5))
    for (const y of [-0.3, -0.56]) part.spike([0.06, y, 0], [0.24, y - 0.14, 0], 0.05, 3, 1.2)
    part.spike([0, -0.84, 0], [0.05, -1.02, 0], 0.055, 4, 1.2)
    return
  }
  hull(part, [
    { y: -1.02, hx: 0.06, hz: 0.055, tone: 0.7 },
    { y: -0.45, x: -0.02, hx: 0.115, hz: 0.08 },
    { y: 0.06, hx: 0.07, hz: 0.065 },
  ])
}

/** 울퉁불퉁한 찌끼 덩이가 박힐 쪽(단위 벡터)과 크기 */
const CLINKERS: readonly (readonly [x: number, y: number, z: number, r: number])[] = [
  [0.7, 0.5, 0.4, 0.17],
  [-0.6, 0.62, 0.42, 0.15],
  [0.1, 0.86, -0.42, 0.18],
  [0.62, -0.3, -0.64, 0.16],
  [-0.74, -0.2, -0.56, 0.17],
  [-0.3, -0.72, 0.58, 0.16],
  [0.52, -0.72, 0.36, 0.14],
  [0.04, 0.1, 0.96, 0.15],
  [-0.9, 0.18, 0.12, 0.13],
]

const netCord = (colors: Workshop['colors']): Rgb => mix(colors.foes.reed, colors.foes.hat, 0.42)

export const WILD_FOE_SHAPES = {
  // ── 그물꾼 ──────────────────────────────────
  /** 젖은 기름옷을 입은 굽은 상체. 등이 솟고 아랫단이 갈가리 찢겼다 */
  casterBody({ part, colors, rng }: Workshop) {
    const { coat, moss, mud } = colors.foes
    part.weather = grime({
      ...{ soot: [-0.55, 0.2], rust: 0.3, wear: 0 },
      patch: { color: times(moss, 0.7), share: 0.24 },
    })
    const [wet, back] = [
      matte(times(mix(coat, mud, 0.45), 1.1), 0.42),
      matte(mix(coat, mud, 0.6), 0.5),
    ]
    vat(
      part,
      9,
      [
        { y: -0.4, x: -0.01, rx: 0.19, rz: 0.24, finish: wet, tone: 0.8 },
        { y: -0.14, x: 0.01, rx: 0.135, rz: 0.17, finish: wet },
        { y: 0.12, x: -0.04, rx: 0.19, rz: 0.24, finish: wet, tone: 1.1 },
        { y: 0.34, x: -0.09, rx: 0.2, rz: 0.28, finish: back, tone: 1.2 },
        { y: 0.5, x: -0.02, rx: 0.12, rz: 0.15, finish: back },
      ],
      rng,
    )
    part.use(matte(times(mix(coat, mud, 0.35), 0.9), 0.5))
    for (const [turn, long] of [
      [0.5, 0.3],
      [1.5, 0.42],
      [2.5, 0.34],
      [3.3, 0.5],
      [4.2, 0.4],
      [5.2, 0.46],
      [6.1, 0.24],
    ]) {
      const [c, s] = [Math.cos(turn), Math.sin(turn)]
      part.spike([0.16 * c, -0.36, 0.2 * s], [0.2 * c, -0.4 - long, 0.26 * s], 0.09, 4)
    }
    if (!isFull(part)) return
    // 허리를 두른 밧줄과 거기 꽂은 그물 바늘
    part.use(matte(netCord(colors), 0.95))
    hull(part, [
      { y: -0.18, x: 0.01, hx: 0.145, hz: 0.18, cut: 0.07 },
      { y: -0.11, x: 0.01, hx: 0.15, hz: 0.185, cut: 0.07 },
    ])
    beam(part, [0.15, -0.14, 0.08], [0.19, -0.36, 0.12], 0.02)
  },
  /** 목과 어깨까지 덮은 두건. 앞은 캄캄하게 비었고 뒤는 젖은 천이 처졌다 */
  casterHood({ part, colors, rng }: Workshop) {
    const { coat, mud, moss } = colors.foes
    part.weather = grime({
      ...{ soot: [-0.16, 0.16], rust: 0.15, wear: 0 },
      patch: { color: times(moss, 0.8), share: 0.2 },
    })
    const skin = matte(times(mix(coat, mud, 0.5), 1.35), 0.4)
    vat(
      part,
      9,
      [
        { y: -0.2, x: -0.07, rx: 0.21, rz: 0.27, finish: skin, tone: 0.8 },
        { y: -0.06, x: -0.03, rx: 0.15, rz: 0.17, finish: skin, tone: 0.9 },
        { y: 0.1, x: -0.01, rx: 0.185, rz: 0.165, finish: skin },
        { y: 0.23, x: -0.03, rx: 0.16, rz: 0.13, finish: skin, tone: 1.2 },
        { y: 0.31, x: -0.08, rx: 0.07, rz: 0.06, finish: skin, tone: 1.2 },
      ],
      rng,
    )
    // 챙처럼 나온 앞단과 그 속의 어둠
    part.use(matte([0.008, 0.009, 0.01], 0.9))
    hull(part, [
      { y: -0.07, x: 0.13, hx: 0.05, hz: 0.09, cut: 0.03 },
      { y: 0.13, x: 0.155, hx: 0.05, hz: 0.1, cut: 0.03 },
    ])
    part.use(skin)
    stem(
      part,
      [
        [[0.12, -0.12, 0.13], 0.035],
        [[0.2, 0.08, 0.12], 0.04],
        [[0.22, 0.2, 0], 0.05],
        [[0.2, 0.08, -0.12], 0.04],
        [[0.12, -0.12, -0.13], 0.035],
      ],
      5,
      1.2,
    )
    part.spike([-0.1, 0.26, 0], [-0.33, 0.12, 0.02], 0.075, 5)
  },
  /** 왼어깨에 멘 그물 뭉치. 가슴을 가로질러 허리로 내려가고 쇠 부표가 매달렸다. 원점은 가슴이다 */
  netRoll({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.2, 0.5], rust: 0.4, wear: 0 })
    const cord = netCord(colors)
    part.use(matte(cord, 0.95))
    stem(
      part,
      [
        [[0.2, -0.1, 0.16], 0.05],
        [[0.2, 0.14, -0.02], 0.08],
        [[0.12, 0.38, -0.2], 0.12],
        [[-0.08, 0.5, -0.27], 0.15],
        [[-0.27, 0.36, -0.22], 0.14],
        [[-0.3, 0.12, -0.12], 0.08],
      ],
      7,
    )
    part.use(matte(times(cord, 0.55), 0.95))
    if (isFull(part)) {
      stem(
        part,
        [
          [[0.2, 0.2, -0.16], 0.035],
          [[0.06, 0.5, -0.38], 0.045],
          [[-0.2, 0.52, -0.36], 0.045],
          [[-0.36, 0.3, -0.26], 0.035],
        ],
        4,
        1.6,
      )
    }
    part.use(matte(times(colors.foes.crust, 0.95), 0.7, 1.5))
    float(part, [0.2, -0.06, -0.24], 0.085)
    float(part, [0.12, 0.1, -0.4], 0.1)
    float(part, [-0.16, 0.12, -0.44], 0.085)
  },
  /** 등 뒤로 늘어진 그물 자락. 원점이 어깨이고 −y로 1.15 m다. 아래는 코가 성기고 추가 달렸다 */
  netTrail({ part, colors }: Workshop) {
    const cord = netCord(colors)
    part.weather = grime({
      ...{ soot: [-1.15, -0.3], rust: 0.2, wear: 0 },
      patch: { color: times(colors.foes.moss, 0.8), share: 0.2 },
    })
    // 접혀 겹친 위쪽은 두껍고 주름졌다
    for (const [z, out, r, low, tone] of [
      [-0.13, -0.02, 0.085, -0.7, 0.95],
      [0.0, -0.07, 0.1, -0.82, 1.15],
      [0.13, -0.02, 0.09, -0.66, 0.85],
    ]) {
      part.use(matte(cord, 0.95))
      stem(
        part,
        [
          [[0.02, 0.06, 0.5 * z], 0.8 * r],
          [[out, -0.3, z], r],
          [[out - 0.02, low, 1.35 * z], 0.55 * r],
        ],
        5,
        tone,
      )
    }
    part.use(matte(times(cord, 1.35), 0.9))
    const [tops, knots, ends] = [
      [-0.2, -0.07, 0.07, 0.2],
      [-0.15, 0, 0.15],
      [-0.26, -0.09, 0.09, 0.26],
    ]
    const thin = (a: Point, b: Point) =>
      stem(
        part,
        [
          [a, 0.02],
          [b, 0.018],
        ],
        3,
        1,
        true,
      )
    for (const [i, z] of knots.entries()) {
      for (const j of [i, i + 1]) {
        thin([-0.05, -0.6, tops[j]], [-0.07, -0.84, z * 1.1])
        thin([-0.07, -0.84, z * 1.1], [-0.05, -1.05, ends[j]])
      }
    }
    part.use(matte(times(colors.foes.crust, 0.9), 0.7, 1.5))
    for (const [i, z] of ends.entries()) float(part, [-0.05, -1.09, z], i % 2 ? 0.055 : 0.07)
  },
  /**
   * 던지는 그물. 원점이 가운데이고 반경 1 m, 위로 0.3 m 솟은 갓 꼴이다. 손에 들 때는 옆을 좁히고 아래로 늘여
   * 오므린 그물로 쓰고, 날아가면서 옆으로 펴진다
   */
  netSpread({ part, colors }: Workshop) {
    const cord = netCord(colors)
    part.weather = null
    const spokes = 8
    const spot = (i: number, r: number, twist = 0): Point => {
      const angle = ((i + twist) / spokes) * 2 * Math.PI
      return [r * Math.cos(angle), 0.3 - 0.6 * r ** 1.4, r * Math.sin(angle)]
    }
    const thread = (a: Point, b: Point, r: number, tone = 1) =>
      stem(
        part,
        [
          [a, r],
          [b, r],
        ],
        3,
        tone,
        true,
      )
    part.use(matte(times(cord, 1.5), 0.9))
    // 마름모의 코. 안에서 밖으로 갈수록 크다
    for (let i = 0; i < spokes; i++) {
      if (i % 2 === 0) thread([0, 0.3, 0], spot(i, 0.36), 0.02)
      thread(spot(i, 0.36), spot(i, 0.7, 0.5), 0.018, 1.1)
      thread(spot(i + 1, 0.36), spot(i, 0.7, 0.5), 0.018, 0.9)
      thread(spot(i, 0.7, 0.5), spot(i, 1), 0.018, 1.1)
      thread(spot(i, 0.7, 0.5), spot(i + 1, 1), 0.018, 0.9)
    }
    // 둘레의 굵은 밧줄과 쇠추
    part.use(matte(times(cord, 1.1), 0.9))
    for (let i = 0; i < spokes; i++) thread(spot(i, 1), spot(i + 1, 1), 0.02, i % 2 ? 1 : 1.15)
    part.use(matte(times(colors.foes.crust, 1.1), 0.6, 1.4))
    for (let i = 0; i < spokes; i++) {
      const [x, y, z] = spot(i, 1)
      part.spike([x, y + 0.05, z], [x * 1.03, y - 0.11, z * 1.03], 0.06, 4)
    }
  },

  // ── 가지뿔이 ─────────────────────────────────
  // 등뼈가 누워 있어 +y가 앞, −x가 등이다. 앞에서 뒤로 여러 가지가 엮여 갈비처럼 골이 진다
  /** 깊은 앞몸. 어깨가 솟고 가슴 밑으로 부러진 가지가 뻗었다 */
  hornFore(shop: Workshop) {
    const { part, rng } = shop
    part.weather = charred(shop)
    vat(
      part,
      7,
      [
        { y: -0.4, x: 0.04, rx: 0.15, rz: 0.13, finish: coal(shop, 0.7) },
        { y: -0.02, x: 0.03, rx: 0.24, rz: 0.17, finish: coal(shop, 0.8) },
        { y: 0.3, x: -0.02, rx: 0.27, rz: 0.17, finish: coal(shop, 0.8) },
        { y: 0.5, x: -0.05, rx: 0.14, rz: 0.12, finish: coal(shop) },
      ],
      rng,
    )
    // 갈비처럼 감아 내린 가지
    part.use(coal(shop, 1.35))
    for (const side of [1, -1]) {
      for (const [y, deep] of [
        [-0.26, 0.25],
        [-0.04, 0.33],
        [0.18, 0.32],
      ]) {
        stem(
          part,
          [
            [[-0.25, y + 0.06, side * 0.03], 0.045],
            [[-0.08, y + 0.02, side * 0.225], 0.055],
            [[0.14, y - 0.03, side * 0.2], 0.045],
            [[deep, y - 0.1, side * 0.06], 0.022],
          ],
          4,
          side > 0 ? 1.05 : 0.95,
        )
      }
      // 어깨로 엮여 올라간 굵은 가지
      stem(
        part,
        [
          [[0.16, 0.42, side * 0.17], 0.06],
          [[-0.1, 0.3, side * 0.24], 0.09],
          [[-0.34, 0.12, side * 0.1], 0.07],
          [[-0.48, -0.14, side * 0.14], 0],
        ],
        5,
        1.15,
      )
    }
    part.spike([-0.28, 0.24, 0.02], [-0.52, 0.04, -0.03], 0.075, 5, 1.2)
    part.spike([0.24, 0.3, 0.0], [0.46, 0.16, 0.04], 0.05, 4)
  },
  /** 좁은 허리와 엉덩이 */
  hornRear(shop: Workshop) {
    const { part, rng } = shop
    part.weather = charred(shop)
    vat(
      part,
      7,
      [
        { y: -0.24, x: 0.04, rx: 0.11, rz: 0.1, finish: coal(shop, 0.8) },
        { y: -0.05, x: 0.0, rx: 0.21, rz: 0.17, finish: coal(shop, 0.9) },
        { y: 0.2, x: -0.03, rx: 0.15, rz: 0.12, finish: coal(shop, 0.7) },
        { y: 0.44, x: -0.02, rx: 0.14, rz: 0.12, finish: coal(shop, 0.7) },
      ],
      rng,
    )
    part.use(coal(shop, 1.35))
    for (const side of [1, -1]) {
      stem(
        part,
        [
          [[-0.14, 0.5, side * 0.05], 0.05],
          [[-0.18, 0.12, side * 0.13], 0.06],
          [[0.0, -0.12, side * 0.19], 0.06],
          [[0.22, -0.2, side * 0.1], 0],
        ],
        4,
        1.1,
      )
      stem(
        part,
        [
          [[-0.1, 0.32, side * 0.1], 0.04],
          [[0.04, 0.26, side * 0.16], 0.045],
          [[0.2, 0.2, side * 0.04], 0.02],
        ],
        4,
      )
    }
    part.spike([-0.17, 0.02, 0.04], [-0.34, -0.14, 0.06], 0.055, 4, 1.2)
  },
  /** 세 가닥이 꼬인 목. 원점이 어깨이고 +y로 0.62 m다 */
  hornNeck(shop: Workshop) {
    const { part } = shop
    part.weather = charred(shop)
    for (const [turn, k] of [
      [0, 1],
      [2.1, 1.8],
      [4.2, 1.5],
    ]) {
      part.use(coal(shop, k))
      const at = (y: number, r: number, twist: number): Point => [
        0.02 + r * Math.cos(turn + twist),
        y,
        r * Math.sin(turn + twist),
      ]
      stem(
        part,
        [
          [at(-0.16, 0.12, 0), 0.075],
          [at(0.12, 0.1, 0.9), 0.095],
          [at(0.42, 0.06, 1.9), 0.075],
          [at(0.68, 0.045, 2.7), 0.06],
        ],
        5,
      )
    }
    // 목 밑으로 늘어진 갈기 같은 잔가지
    part.use(coal(shop, 1.3))
    for (const [y, z, long] of [
      [0.06, 0.05, 0.3],
      [0.24, -0.05, 0.27],
      [0.42, 0.03, 0.2],
    ]) {
      part.spike([0.1, y, z], [0.12 + long, y - 0.12, z * 1.8], 0.04, 3)
    }
  },
  /**
   * 뼈처럼 좁은 머리와 큰 가지뿔. 원점이 목 끝이고 +y가 주둥이, −x가 위다. 왼뿔의 가지 하나는 부러졌다.
   * 끝에만 불씨가 남았다
   */
  hornCrown(shop: Workshop) {
    const { part, colors } = shop
    part.weather = charred(shop)
    part.use(coal(shop, 1.1))
    hull(part, [
      { y: -0.12, x: 0.0, hx: 0.09, hz: 0.085, cut: 0.04, tone: 0.8 },
      { y: 0.06, x: 0.0, hx: 0.115, hz: 0.1, cut: 0.05 },
      { y: 0.26, x: 0.045, hx: 0.07, hz: 0.06, cut: 0.03, tone: 1.1 },
      { y: 0.46, x: 0.07, hx: 0.05, hz: 0.045, cut: 0.02 },
    ])
    for (const side of [1, -1]) {
      part.use(coal(shop, 1.2))
      part.spike([-0.02, -0.04, side * 0.08], [0.02, -0.16, side * 0.27], 0.045, 3)
      const flip = ([x, y, z]: Point): Point => [x, y, side * z]
      const branch = (path: Path, sides = 4) =>
        stem(
          part,
          path.map(([at, r]) => [flip(at), r] as const),
          sides,
        )
      const isBroken = side < 0
      part.use(coal(shop, 1.25))
      branch(
        [
          [[-0.05, 0.02, 0.05], 0.07],
          [[-0.24, -0.1, 0.28], 0.066],
          [[-0.42, -0.14, 0.62], 0.056],
          [[-0.7, -0.08, 0.86], 0.045],
          [[-0.96, 0.02, 0.92], 0.03],
        ],
        5,
      )
      branch([
        [[-0.22, -0.08, 0.26], 0.05],
        [[-0.52, 0.02, 0.34], 0.042],
        [[-0.84, 0.0, 0.42], 0.028],
      ])
      branch([
        [[-0.4, -0.13, 0.58], 0.045],
        [[-0.42, 0.08, 0.86], 0.036],
        [[-0.52, 0.2, isBroken ? 0.94 : 1.12], isBroken ? 0.035 : 0.026],
      ])
      branch([
        [[-0.12, -0.02, 0.14], 0.045],
        [[-0.2, 0.22, 0.24], 0.036],
        [[-0.34, 0.4, 0.28], 0.024],
      ])
      branch([
        [[-0.62, -0.1, 0.78], 0.04],
        [[-0.78, -0.26, 0.7], 0],
      ])
      branch([
        [[-0.48, 0.0, 0.34], 0.034],
        [[-0.62, 0.2, 0.26], 0],
      ])
      // 끝의 불씨
      part.use(crackOf(colors))
      const embers: readonly (readonly [Point, Point])[] = [
        [
          [-0.93, 0.01, 0.915],
          [-1.1, 0.07, 0.94],
        ],
        [
          [-0.81, 0.0, 0.414],
          [-0.98, -0.02, 0.46],
        ],
        [
          [-0.33, 0.385, 0.278],
          [-0.42, 0.52, 0.3],
        ],
        [
          [-0.51, 0.19, 1.1],
          [-0.58, 0.27, 1.26],
        ],
      ]
      for (const [from, to] of isBroken ? embers.slice(0, 3) : embers) {
        part.spike(flip(from), flip(to), 0.042, 4)
      }
    }
  },
  /** 엉덩이에서 처진 마른 가지 묶음 */
  hornTail(shop: Workshop) {
    const { part } = shop
    part.weather = null
    part.use(coal(shop, 1.1))
    for (const [z, long, r] of [
      [0.0, 0.5, 0.04],
      [0.07, 0.36, 0.03],
      [-0.06, 0.42, 0.032],
    ]) {
      stem(
        part,
        [
          [[-0.14, 0.1, 0.4 * z], r],
          [[-0.3, 0.0, z], r],
          [[-0.36, -long, 1.6 * z], 0],
        ],
        4,
      )
    }
  },
  /** 넓적다리. 두 가지가 꼬였다. 관절에서 −y로 1 m다 */
  hornThigh(shop: Workshop) {
    const { part } = shop
    part.weather = null
    part.use(coal(shop, 1.1))
    stem(
      part,
      [
        [[0.0, 0.1, 0.0], 0.09],
        [[-0.04, -0.24, 0.01], 0.115],
        [[-0.01, -0.68, 0], 0.07],
        [[0, -1.03, 0], 0.062],
      ],
      6,
    )
    part.use(coal(shop, 1.1))
    stem(
      part,
      [
        [[0.06, 0.02, 0.05], 0.04],
        [[0.075, -0.36, -0.03], 0.04],
        [[-0.05, -0.74, -0.06], 0.03],
      ],
      4,
    )
  },
  /** 가늘고 곧은 정강이. 무릎이 옹이로 불거지고 끝이 갈라진 굽이다 */
  hornShank(shop: Workshop) {
    const { part } = shop
    part.weather = null
    part.use(coal(shop, 1.1))
    stem(
      part,
      [
        [[0, 0.06, 0], 0.07],
        [[0.015, -0.1, 0], 0.075],
        [[-0.012, -0.36, 0], 0.045],
        [[0.01, -0.8, 0], 0.042],
        [[0.0, -0.9, 0], 0.06],
      ],
      5,
    )
    part.use(coal(shop, 0.9))
    for (const z of [-0.036, 0.036]) {
      hull(part, [
        { y: -1.0, x: 0.05, z: 1.3 * z, hx: 0.075, hz: 0.034, cut: 0.015 },
        { y: -0.87, x: 0.01, z, hx: 0.045, hz: 0.03, cut: 0.012 },
      ])
    }
    part.spike([-0.03, -0.3, 0], [-0.15, -0.16, 0.02], 0.032, 3, 1.2)
  },

  // ── 찌끼굴림이 ────────────────────────────────
  // 물구나무라 +y가 꽁무니(위), −y가 머리(아래), −x가 등이다
  /** 두 쪽으로 갈라진 굽은 딱지날개와 그 밑의 배 */
  rollerShell({ part, colors, rng }: Workshop) {
    const { crab, crust, cast } = colors.foes
    const rusty = mix(crust, cast, 0.55)
    part.weather = grime({ soot: [0.2, -0.16], axis: 0, rust: 0.6, wear: 0.45 })
    const [belly, hood] = [matte(times(crab, 0.45), 0.7), matte(times(rusty, 0.95), 0.6, 1.4)]
    vat(
      part,
      9,
      [
        { y: -0.4, x: 0.02, rx: 0.12, rz: 0.17, finish: belly },
        { y: -0.26, x: 0.02, rx: 0.18, rz: 0.27, finish: belly },
        { y: 0.12, x: 0.03, rx: 0.19, rz: 0.29, finish: belly, tone: 0.9 },
        { y: 0.42, x: 0.04, rx: 0.09, rz: 0.14, finish: belly },
      ],
      rng,
    )
    // 목을 덮은 앞가슴 판
    part.use(hood)
    hull(part, [
      { y: -0.46, x: -0.04, hx: 0.13, hz: 0.24, cut: 0.08, tone: 0.9 },
      { y: -0.3, x: -0.09, hx: 0.17, hz: 0.33, cut: 0.1, tone: 1.2 },
      { y: -0.2, x: -0.08, hx: 0.13, hz: 0.28, cut: 0.08 },
    ])
    for (const side of [1, -1]) {
      const z = side * 0.165
      part.use(matte(times(rusty, side > 0 ? 0.86 : 0.74), 0.55, 1.5))
      hull(part, [
        { y: -0.24, x: -0.1, z, hx: 0.13, hz: 0.14, cut: 0.07, tone: 1.1 },
        { y: 0.06, x: -0.13, z: 1.08 * z, hx: 0.17, hz: 0.165, cut: 0.09, tone: 1.15 },
        { y: 0.34, x: -0.06, z: 0.95 * z, hx: 0.13, hz: 0.13, cut: 0.07 },
        { y: 0.52, x: 0.04, z: 0.6 * z, hx: 0.05, hz: 0.06, cut: 0.03 },
      ])
      // 날개에 선 줄과 눌어붙은 찌끼
      part.use(matte(times(cast, 0.8), 0.6))
      beam(part, [-0.225, -0.2, 1.1 * z], [-0.19, 0.36, 0.9 * z], 0.03, 0.022)
    }
    part.use(matte(times(colors.foes.slag, 0.9), 0.85))
    part.spike([-0.24, 0.1, 0.2], [-0.4, 0.16, 0.24], 0.09, 5)
    part.spike([-0.22, -0.08, -0.18], [-0.35, -0.12, -0.24], 0.08, 5)
  },
  /** 땅을 긁는 넓은 삽 머리. 원점이 목이고 −y로 내려간다 */
  rollerHead({ part, colors }: Workshop) {
    const { crab, cast } = colors.foes
    part.weather = grime({ soot: [-0.3, 0.05], rust: 0.5, wear: 0.6 })
    part.use(matte(times(crab, 0.8), 0.6, 1.5))
    hull(part, [
      { y: -0.26, x: 0.0, hx: 0.045, hz: 0.24, cut: 0.03, tone: 1.2 },
      { y: -0.12, x: -0.02, hx: 0.09, hz: 0.2, cut: 0.05 },
      { y: 0.06, x: 0.0, hx: 0.09, hz: 0.13, cut: 0.05, tone: 0.7 },
    ])
    part.use(matte(times(cast, 1.2), 0.5))
    for (const z of [-0.2, -0.07, 0.07, 0.2]) {
      part.spike([0, -0.24, z], [0.03, -0.37, 1.25 * z], 0.045, 4, 1.2)
    }
    // 뒤로 꺾인 더듬이 둘
    part.use(matte(times(crab, 0.6), 0.7))
    for (const side of [1, -1]) {
      stem(
        part,
        [
          [[-0.06, -0.12, side * 0.14], 0.026],
          [[-0.2, -0.16, side * 0.28], 0.022],
          [[-0.3, -0.06, side * 0.36], 0.034],
        ],
        3,
      )
    }
  },
  rollerThigh: (shop: Workshop) => scuttle(shop, false),
  rollerShin: (shop: Workshop) => scuttle(shop, true),
  /** 굴리는 찌끼 공. 반경 0.55 m. 굳은 덩이와 쇳조각이 뭉쳤고 두어 군데 틈만 벌겋다 */
  slagBall({ part, colors, rng }: Workshop) {
    const { slag, crust: rusty, cast } = colors.foes
    part.weather = grime({
      ...{ soot: [-0.9, -0.5], rust: 0.55, wear: 0.2 },
      patch: { color: times(rusty, 0.9), share: 0.3 },
    })
    const [rock, dark] = [matte(times(slag, 1.05), 0.85, 1.3), matte(times(slag, 0.6), 0.9)]
    vat(
      part,
      12,
      [
        { y: -0.5, rx: 0.16, rz: 0.16, finish: dark },
        { y: -0.37, rx: 0.4, rz: 0.39, finish: rock },
        { y: -0.08, rx: 0.54, rz: 0.53, finish: dark, tone: 1.2 },
        { y: 0.2, rx: 0.5, rz: 0.51, finish: rock },
        { y: 0.42, rx: 0.33, rz: 0.32, finish: rock, tone: 0.8 },
        { y: 0.5, rx: 0.12, rz: 0.13, finish: dark },
      ],
      rng,
    )
    for (const [i, [x, y, z, r]] of CLINKERS.entries()) {
      part.use(i % 3 === 0 ? matte(times(rusty, 1.05), 0.8, 1.4) : i % 3 === 1 ? rock : dark)
      const k = 0.4
      part.spike(
        [x * k, y * k, z * k],
        [x * 0.6, y * 0.6, z * 0.6],
        1.25 * r,
        5,
        i % 2 ? 1.15 : 0.95,
      )
    }
    // 삐져나온 못과 테 조각
    part.use(matte(times(cast, 1.1), 0.5))
    beam(part, [0.3, 0.3, -0.2], [0.42, 0.42, -0.27], 0.028)
    beam(part, [-0.34, 0.02, 0.32], [-0.46, -0.1, 0.38], 0.03)
    part.use(crackOf(colors))
    const seams: readonly (readonly [Point, Point])[] = [
      [
        [0.51, 0.12, 0.05],
        [0.45, -0.16, 0.26],
      ],
      [
        [-0.49, 0.2, -0.11],
        [-0.39, 0.02, -0.37],
      ],
      [
        [-0.06, 0.49, 0.1],
        [0.12, 0.41, 0.33],
      ],
    ]
    for (const [a, b] of seams) {
      beam(part, a, b, 0.045, 0.03)
    }
  },

  // ── 성에다리 ─────────────────────────────────
  /** 높이 매달린 작은 몸통. 마디 진 등에 고드름 빗이 서고 밑으로 서리 수염이 처졌다 */
  stiltBody({ part, colors, rng }: Workshop) {
    const { hoar, frost, ice } = colors.foes
    part.weather = grime({
      ...{ soot: [-0.24, 0.0], rust: 0.25, wear: 0.2 },
      patch: { color: frost, share: 0.3 },
    })
    const hide = matte(hoar, 0.7, 1.4)
    part.at([-0.04, 0, 0], [0, Math.PI / 2 + 0.12, 0], () => {
      vat(
        part,
        8,
        [
          { y: -0.4, x: 0.04, rx: 0.06, rz: 0.07, finish: hide },
          { y: -0.24, x: 0.0, rx: 0.16, rz: 0.19, finish: hide, tone: 1.1 },
          { y: -0.05, x: 0.02, rx: 0.115, rz: 0.13, finish: hide, tone: 0.7 },
          { y: 0.12, x: 0.0, rx: 0.17, rz: 0.2, finish: hide, tone: 1.15 },
          { y: 0.32, x: 0.03, rx: 0.1, rz: 0.12, finish: hide },
          { y: 0.46, x: 0.08, rx: 0.045, rz: 0.05, finish: hide },
        ],
        rng,
      )
    })
    part.use({ color: ice, rough: 0.3 })
    for (const [x, z, long, lean] of [
      [0.18, 0.05, 0.22, 0.04],
      [0.06, -0.05, 0.34, -0.05],
      [-0.12, 0.04, 0.3, -0.12],
      [-0.28, -0.03, 0.22, -0.14],
    ]) {
      part.spike([x, 0.1, z], [x + lean, 0.14 + long, 1.8 * z], 0.05, 4, 1.1)
    }
    for (const [x, z, long] of [
      [0.24, 0.0, 0.26],
      [0.08, 0.08, 0.36],
      [0.02, -0.09, 0.28],
      [-0.2, 0.02, 0.42],
    ]) {
      part.spike([x, -0.08, z], [x - 0.02, -0.14 - long, z], 0.042, 4)
    }
  },
  stiltThigh: (shop: Workshop) => rimeBone(shop, false),
  stiltShin: (shop: Workshop) => rimeBone(shop, true),

  // ── 입거푸집 ─────────────────────────────────
  moldRight: (shop: Workshop) => flask(shop, 1),
  moldLeft: (shop: Workshop) => flask(shop, -1),
  /** 두 쪽을 잇는 경첩 기둥과 쇳물을 붓던 깔때기. 원점이 경첩의 가운데다 */
  moldHinge({ part, colors, rng }: Workshop) {
    const { cast, blued } = colors.foes
    part.weather = grime({ soot: [0.5, -0.4], rust: 0.7, wear: 0.5 })
    part.use(matte(times(blued, 0.8), 0.6, 1.5))
    hull(part, [
      { y: -0.56, x: -0.05, hx: 0.13, hz: 0.2, cut: 0.05, tone: 0.7 },
      { y: -0.36, x: -0.06, hx: 0.12, hz: 0.16, cut: 0.05 },
      { y: -0.3, x: -0.04, hx: 0.07, hz: 0.08, cut: 0.03, tone: 0.7 },
      { y: 0.6, x: -0.04, hx: 0.065, hz: 0.07, cut: 0.03 },
    ])
    part.use(matte(times(cast, 1.1), 0.6, 1.5))
    for (const [y, wide] of [
      [-0.14, 0.15],
      [0.14, 0.13],
      [0.42, 0.15],
    ]) {
      hull(part, [
        { y: y - 0.07, x: -0.05, hx: 0.11, hz: wide, cut: 0.05 },
        { y: y + 0.07, x: -0.05, hx: 0.11, hz: wide, cut: 0.05 },
      ])
    }
    // 뒤로 기운 깔때기
    part.at([-0.1, 0.6, 0], [0, -0.38, 0.12], () => {
      const lip = matte(times(cast, 0.9), 0.7, 1.4)
      vat(
        part,
        8,
        [
          { y: -0.06, rx: 0.07, rz: 0.07, finish: lip },
          { y: 0.12, rx: 0.08, rz: 0.08, finish: lip },
          { y: 0.34, rx: 0.2, rz: 0.2, finish: lip, tone: 1.2 },
          { y: 0.33, rx: 0.15, rz: 0.15, finish: matte([0.012, 0.011, 0.011], 0.9) },
          { y: 0.16, rx: 0.05, rz: 0.05, finish: matte([0.012, 0.011, 0.011], 0.9) },
        ],
        rng,
      )
    })
  },
  /** 두 쪽을 조이던 사슬 토막. 원점에서 −y로 처진다 */
  moldChain({ part, colors }: Workshop) {
    part.weather = null
    part.use(matte(times(colors.foes.cast, 0.75), 0.6, 1.5))
    for (let i = 0; i < 4; i++) {
      const y = -0.13 * i
      const at = (out: number, up: number): Point => (i % 2 ? [out, up, 0] : [0, up, out])
      for (const side of [-1, 1]) {
        if (part.detail !== 'full' && side < 0) {
          beam(part, at(0, y + 0.02), at(0, y - 0.15), 0.06)
          continue
        }
        if (part.detail === 'full')
          beam(part, at(0.045 * side, y + 0.02), at(0.045 * side, y - 0.15), 0.024)
      }
    }
    part.use(cut(colors))
    beam(part, [0, -0.52, 0], [0.09, -0.64, 0], 0.035, 0.015)
  },

  // ── 그을음보 ─────────────────────────────────
  /** 부러진 빨랫줄 막대. 한쪽 끝은 결대로 쪼개졌고 끊긴 줄과 집게가 남았다. z를 따라 눕는다 */
  sheetPole({ part, colors }: Workshop) {
    const { log, bark, char } = colors.foes
    part.weather = null
    part.use(matte(mix(bark, log, 0.3), 0.9, 1.4))
    stem(
      part,
      [
        [[0, 0.02, -1.02], 0.045],
        [[0.01, 0, -0.4], 0.05],
        [[-0.01, 0.015, 0.4], 0.048],
        [[0, 0, 0.9], 0.055],
      ],
      6,
    )
    part.use(matte(times(log, 0.8), 0.95))
    part.spike([0.015, 0.01, 0.86], [0.03, 0.05, 1.2], 0.036, 4, 1.3)
    part.spike([-0.02, -0.01, 0.86], [-0.03, -0.03, 1.08], 0.034, 4)
    part.use(matte(times(char, 1.8), 0.9))
    // 감긴 줄과 처진 토막
    for (const z of [-0.9, 0.78]) {
      hull(part, [
        { y: -0.075, z, hx: 0.075, hz: 0.05, cut: 0.03 },
        { y: 0.085, z, hx: 0.075, hz: 0.05, cut: 0.03 },
      ])
    }
    stem(
      part,
      [
        [[0.02, -0.04, -0.9], 0.022],
        [[0.03, -0.42, -0.97], 0.02],
        [[-0.01, -0.72, -0.93], 0.018],
        [[0.05, -0.92, -0.99], 0.034],
      ],
      4,
    )
    part.use(matte(times(log, 0.6), 0.9))
    for (const z of [-0.62, -0.1, 0.16, 0.6]) {
      beam(part, [0.0, -0.09, z], [0.012, 0.15, z + 0.01], 0.034, 0.026)
    }
  },
  sheetTop(shop: Workshop) {
    linen(shop, 0.95)
    cloth(shop.part, 1)
  },
  sheetMid(shop: Workshop) {
    linen(shop, 0.62)
    cloth(shop.part, 1.02)
  },
  /** 갈가리 탄 아랫단 */
  sheetHem(shop: Workshop) {
    linen(shop, 0.32)
    cloth(shop.part, 1.06, [-0.1, 0.06, -0.24, 0.08, -0.16])
  },
} satisfies Record<string, (shop: Workshop) => void>

/** 그을은 홑청. 아래로 갈수록 검고 군데군데 재가 앉았다 */
function linen({ part, colors }: Workshop, k: number): void {
  const { sail, ash, char } = colors.foes
  part.weather = grime({
    ...{ soot: [-0.75, 0.25], rust: 0.12, wear: 0 },
    patch: { color: times(char, 2.6), share: 0.16 },
  })
  part.use(matte(times(mix(sail, ash, 0.5), 0.45 * k), 0.95))
}
