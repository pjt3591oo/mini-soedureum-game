// 숯어미의 파트 형상(04의 10.2·10.5절). 겉은 켜켜이 갈라진 숯이고, 자락의 끝은 재가 앉아 희끗하다.
// 천이나 옷으로 보이지 않게 자락을 쪼개진 숯판으로 잇는다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { faceNormal, type Point } from './meshBuilder.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

const times = ([r, g, b]: PartPalette['shell'], k: number) => [r * k, g * k, b * k] as const
/** 갓 갈라진 숯. 쇠허물처럼 모서리에 빛이 맺힌다 */
const charred = ({ shell }: PartPalette): Finish => ({
  color: times(shell, 0.42),
  rough: 0.56,
  smooth: 0.35,
})
/** 켜 사이의 속. 빛을 거의 돌려주지 않는다 */
const hollow = ({ shell }: PartPalette): Finish => ({ color: times(shell, 0.07), rough: 0.62 })
/** 자락의 끝에 앉은 재 */
const ashen = ({ shell }: PartPalette): Finish => ({
  color: times(shell, 0.2),
  rough: 0.95,
  smooth: 0.3,
})
const crackOf = ({ iron: color }: PartPalette): Finish => ({ color, rough: 0.8, glow: 1 })
const CRACK_WIDTH = 0.085

const add = (a: Point, b: Point, k = 1): Point => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
]
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
function unit(a: Point): Point {
  const length = Math.hypot(...a) || 1
  return [a[0] / length, a[1] / length, a[2] / length]
}

/** `toward` 쪽을 보게 감아 넣는다 */
function faceToward(part: PartBuilder, points: Point[], toward: Point, tone: number): void {
  const normal = faceNormal(points)
  if (!normal) return
  part.face(dot(normal, toward) < 0 ? [...points].reverse() : points, tone)
}

interface Station {
  at: Point
  /** 겉이 보는 쪽 */
  out: Point
  half: number
  finish: Finish
  tone?: number
}

/** 길게 쪼개진 숯판 하나. 가운데가 도톰하고 옆이 잘려 켜의 두께가 보인다. 마지막 마디가 좁으면 뾰족하게 끝난다 */
function splinter(part: PartBuilder, stations: readonly Station[], side: Point, thick: number) {
  const isShell = part.detail === 'shell'
  const rows = stations.map(({ at, out, half }) => ({
    left: add(at, side, -half),
    right: add(at, side, half),
    ridge: add(at, out, isShell ? 0 : thick * 0.55),
    out,
  }))
  for (let i = 0; i + 1 < rows.length; i++) {
    const [a, b] = [rows[i], rows[i + 1]]
    const { finish, tone = 1 } = stations[i]
    part.use(finish)
    if (isShell) {
      faceToward(part, [a.left, a.right, b.right, b.left], a.out, tone)
      continue
    }
    faceToward(part, [a.left, a.ridge, b.ridge, b.left], add(a.out, side, -0.3), tone * 1.06)
    faceToward(part, [a.ridge, a.right, b.right, b.ridge], add(a.out, side, 0.3), tone * 0.9)
    if (part.detail === 'trace') continue
    for (const [edge, sign] of [
      ['left', -1],
      ['right', 1],
    ] as const) {
      const [low, high] = [add(a[edge], a.out, -thick), add(b[edge], b.out, -thick)]
      faceToward(part, [a[edge], b[edge], high, low], add([0, 0, 0], side, sign), tone * 0.55)
    }
  }
}

/** 부러지고 톱질된 장작 토막. `turn`만큼 기울어 위로 선다. 끝이 비스듬히 갈라졌다 */
function stub(
  part: PartBuilder,
  rng: RngState,
  at: Point,
  turn: Point,
  length: number,
  half: number,
): void {
  part.at(at, turn, () => {
    part.cast(
      [
        { y: -0.1, rx: half * 0.9, rz: half, tone: 0.7 },
        { y: length * 0.6, x: 0.01, rx: half * 1.05, rz: half * 0.95 },
        { y: length, x: -half * 0.35, rx: half * 0.6, rz: half * 0.8 },
      ],
      rng,
      { sides: 6, lumps: 0.12, openBottom: true },
    )
  })
}

interface Hoop {
  y: number
  rx: number
  rz: number
}

/**
 * 몸을 두른 숯판의 한 단. 각은 앞이 0이고 오른쪽으로 돈다. 판마다 폭과 길이와 들린 정도가 크게 달라
 * 재단한 천이 아니라 쪼개진 장작으로 보인다
 */
function tier(
  { part, rng, colors }: Workshop,
  count: number,
  top: Hoop,
  low: Hoop,
  ragged: number,
  ashy: number,
  phase = 0,
): void {
  const [char, ash] = [charred(colors), ashen(colors)]
  for (let i = 0; i < count; i++) {
    const angle = ((i + phase + 0.45 * (nextFloat(rng) - 0.5)) / count) * 2 * Math.PI
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    const drop = ragged * nextFloat(rng)
    const lift = 0.12 * nextFloat(rng) ** 2
    const broad = 0.9 + 0.5 * nextFloat(rng)
    const lower = nextFloat(rng) < ashy ? ash : char
    const tone = 0.62 + 0.5 * nextFloat(rng)
    const ring = (t: number, out: number): Point => {
      const rx = top.rx + (low.rx - top.rx) * t + out
      const rz = top.rz + (low.rz - top.rz) * t + out
      return [rx * c, top.y + (low.y + drop - top.y) * t, rz * s]
    }
    const width = (t: number) => {
      const r = (top.rx + top.rz + (low.rx + low.rz - top.rx - top.rz) * t) / 2
      return ((Math.PI * r) / count) * broad
    }
    const out = unit([c, 0.14, s])
    splinter(
      part,
      [
        { at: ring(0, lift * 0.4), out, half: width(0), finish: char, tone: tone * 0.8 },
        { at: ring(0.7, 0.03 + lift), out, half: width(0.7), finish: lower, tone },
        { at: ring(1, 0.04 + lift), out, half: width(1) * 0.55, finish: lower, tone },
      ],
      [-s, 0, c],
      0.07,
    )
  }
}

/** 끌리는 자락 한 폭. 뼈의 −y로 뻗고 겉이 −x다. `spread`는 위와 아래의 반폭이다 */
function panel(
  { part, rng }: Workshop,
  strips: number,
  length: number,
  spread: readonly [number, number],
  finishes: readonly [Finish, Finish],
  tip: readonly [min: number, max: number],
  narrow: number,
): void {
  const out: Point = [-1, 0, 0]
  for (let i = 0; i < strips; i++) {
    const across = (2 * (i + 0.5)) / strips - 1
    const long = length + tip[0] + (tip[1] - tip[0]) * nextFloat(rng)
    const lift = (i % 2) * 0.035 + 0.02 * nextFloat(rng)
    const at = (t: number): Point => {
      const half = spread[0] + (spread[1] - spread[0]) * t
      // 가운데가 솟은 둥근 등이다
      return [
        -0.075 - lift - 0.1 * half * (1 - across * across),
        0.1 - (long + 0.1) * t,
        across * half * 0.86,
      ]
    }
    const half = (t: number) => ((spread[0] + (spread[1] - spread[0]) * t) / strips) * 1.14
    splinter(
      part,
      [
        { at: at(0), out, half: half(0), finish: finishes[0], tone: 0.85 },
        { at: at(0.6), out, half: half(0.6), finish: finishes[1] },
        { at: at(1), out, half: half(1) * narrow, finish: finishes[1] },
      ],
      [0, 0, 1],
      0.05,
    )
  }
}

export const CHAR_SHAPES = {
  charSkirt(shop: Workshop) {
    const { part, colors, rng } = shop
    // 켜 사이로 비치는 속
    part.use(hollow(colors)).cast(
      [
        { y: -1.32, rx: 0.68, rz: 0.82 },
        { y: -0.8, rx: 0.5, rz: 0.6 },
        { y: -0.25, rx: 0.29, rz: 0.35 },
        { y: 0.2, rx: 0.19, rz: 0.23 },
      ],
      rng,
      { sides: 9, lumps: 0.03, openTop: true, openBottom: true },
    )
    tier(shop, 10, { y: -0.5, rx: 0.44, rz: 0.52 }, { y: -1.38, rx: 0.76, rz: 0.88 }, 0.34, 0.3)
    tier(shop, 8, { y: 0.02, rx: 0.3, rz: 0.36 }, { y: -0.92, rx: 0.6, rz: 0.7 }, 0.4, 0, 0.5)
    tier(shop, 6, { y: 0.26, rx: 0.24, rz: 0.31 }, { y: -0.36, rx: 0.42, rz: 0.5 }, 0.26, 0, 0.2)
  },
  charWaist({ part, colors, rng }: Workshop) {
    // 굵은 나무 밑동 같은 허리. 잘록하면 드레스로 보인다
    part.use(charred(colors)).cast(
      [
        { y: -0.12, rx: 0.23, rz: 0.3, tone: 0.6 },
        { y: 0.14, rx: 0.23, rz: 0.29, tone: 0.8 },
        { y: 0.44, rx: 0.23, rz: 0.33 },
      ],
      rng,
      { sides: 9, lumps: 0.13, openTop: true, openBottom: true },
    )
  },
  charTorso({ part, colors, rng }: Workshop) {
    part.use(hollow(colors)).cast(
      [
        { y: -0.04, x: -0.02, rx: 0.17, rz: 0.23 },
        { y: 0.2, x: -0.05, rx: 0.17, rz: 0.3 },
        { y: 0.42, x: -0.04, rx: 0.18, rz: 0.36 },
        { y: 0.56, x: 0.0, rx: 0.11, rz: 0.17 },
      ],
      rng,
      { sides: 10, lumps: 0.05, openBottom: true },
    )
    const char = charred(colors)
    // 숯불을 가둔 갈빗대. 앞에서 벌어져 사이로 속이 보인다
    const out: Point = [1, 0.1, 0]
    for (const [z, lean, half] of [
      [-0.25, -0.1, 0.052],
      [-0.085, -0.045, 0.036],
      [0.075, 0.035, 0.034],
      [0.24, 0.11, 0.052],
    ]) {
      splinter(
        part,
        [
          { at: [0.13, 0.5, z + lean], out, half: half * 1.5, finish: char },
          { at: [0.25 - Math.abs(z) * 0.3, 0.22, z], out, half, finish: char },
          { at: [0.15, -0.08, z * 0.6], out, half: half * 1.2, finish: char },
        ],
        [0, 0, 1],
        0.05,
      )
    }
    // 어깨에서 등으로 흘러내린 켜
    part.use(char).curtain(rng, {
      y: 0.46,
      x: -0.04,
      rx: 0.18,
      rz: 0.355,
      from: 0.42 * Math.PI,
      to: 1.58 * Math.PI,
      teeth: 6,
      drop: [0.26, 0.5],
      out: 0.05,
      gap: 0.55,
    })
    part.cast(
      [
        { y: 0.4, x: -0.03, rx: 0.2, rz: 0.38 },
        { y: 0.5, x: -0.03, rx: 0.17, rz: 0.31 },
        { y: 0.58, x: 0.01, rx: 0.1, rz: 0.13 },
      ],
      rng,
      { sides: 10, lumps: 0.08, openBottom: true },
    )
    // 등에 비스듬히 박힌 타다 만 장작 하나. 짧고 낮아 머리와 나란한 귀로 읽히지 않는다
    part.use(char)
    stub(part, rng, [-0.1, 0.2, -0.2], [0.35, -1.2, -0.5], 0.3, 0.115)
    // 갈빗대 사이로 비치는 숯불. 다칠수록 밝고, 가슴판이 깨지면 훤히 드러난다
    part.use(crackOf(colors))
    for (const [z, sway] of [
      [-0.165, 0.012],
      [-0.005, -0.012],
      [0.155, 0.012],
    ]) {
      part.crack(
        [
          [0.21, 0.4, z * 1.25],
          [0.21, 0.27, z + sway],
          [0.21, 0.14, z - sway],
          [0.21, 0.01, z * 0.8],
        ],
        [-1, 0, 0],
        CRACK_WIDTH,
        rng,
      )
    }
  },
  charHead({ part, colors, rng }: Workshop) {
    // 벼락 맞은 그루터기처럼 쪼개진 머리. 얼굴도 모자도 없다. 솟은 결은 앞뒤로 서서 귀나 뿔로 읽히지 않는다
    const char = charred(colors)
    part.use(char).cast(
      [
        { y: -0.14, x: -0.04, rx: 0.1, rz: 0.11, tone: 0.5 },
        { y: 0.04, x: 0.02, rx: 0.17, rz: 0.15, tone: 0.8 },
        { y: 0.2, x: 0.03, rx: 0.18, rz: 0.17 },
        { y: 0.32, x: -0.02, rx: 0.16, rz: 0.15 },
      ],
      rng,
      { sides: 9, lumps: 0.13, openBottom: true },
    )
    part.use(hollow(colors))
    part.at([0.165, 0.08, 0.01], [0, -0.25, 0], () => {
      part.loft([
        { y: -0.12, hx: 0.03, hz: 0.04 },
        { y: 0.1, hx: 0.04, hz: 0.1 },
      ])
    })
    part.use(char)
    stub(part, rng, [-0.07, 0.24, -0.02], [0.1, -0.3, 0.04], 0.28, 0.115)
    stub(part, rng, [0.06, 0.24, 0.02], [0.4, -0.1, 0], 0.2, 0.085)
  },
  charHand({ part, colors, rng }: Workshop) {
    // 길이 0.35의 긴 손. 타다 만 가지 같은 손가락 셋과 엄지
    part.use(charred(colors)).cast(
      [
        { y: -0.13, rx: 0.045, rz: 0.085 },
        { y: -0.04, rx: 0.058, rz: 0.085 },
        { y: 0.03, rx: 0.05, rz: 0.06 },
      ],
      rng,
      { sides: 7, lumps: 0.08, openTop: true },
    )
    for (const [z, long, splay] of [
      [-0.062, 0.24, -0.045],
      [0.0, 0.29, 0.0],
      [0.062, 0.25, 0.05],
    ]) {
      part.spike([0.0, -0.1, z], [0.075, -0.1 - long, z + splay], 0.034, 4, 1.05)
    }
    part.spike([0.04, -0.04, -0.03], [0.15, -0.19, -0.07], 0.034, 4)
  },
  charTrain(shop: Workshop) {
    const { part, colors, rng } = shop
    part.use(hollow(colors)).cast(
      [
        { y: -1.28, rx: 0.07, rz: 0.42 },
        { y: -0.6, rx: 0.09, rz: 0.33 },
        { y: 0.04, rx: 0.1, rz: 0.2 },
      ],
      rng,
      { sides: 8, lumps: 0.03, openTop: true, openBottom: true },
    )
    panel(shop, 5, 1.28, [0.2, 0.47], [charred(colors), charred(colors)], [-0.12, 0.14], 0.6)
  },
  charTail(shop: Workshop) {
    const { part, colors, rng } = shop
    part.use(hollow(colors)).cast(
      [
        { y: -1.1, rx: 0.05, rz: 0.46 },
        { y: -0.5, rx: 0.06, rz: 0.46 },
        { y: 0.06, rx: 0.07, rz: 0.4 },
      ],
      rng,
      { sides: 8, lumps: 0.03, openTop: true },
    )
    // 끝은 폭 0.3의 갈래로 뜯겨 재가 앉았다
    panel(shop, 4, 1.32, [0.42, 0.62], [charred(colors), ashen(colors)], [-0.22, 0.24], 0.14)
  },
  charPlate({ part, colors, rng }: Workshop) {
    // 외피판. 가운데가 원점이고 겉이 +x다. 불룩하게 굽은 두꺼운 숯껍질 한 장이다
    // 재가 굳어 붙어 몸보다 밝고 빛을 고르게 받는다. 몇 장이 남았는지 멀리서도 보인다
    const face: Finish = { color: times(colors.shell, 0.36), rough: 0.82, smooth: 0.4 }
    const rim: Finish = { color: times(colors.shell, 0.16), rough: 0.6 }
    const count = 9
    const loop = (k: number, x: number, sag: number) =>
      Array.from({ length: count }, (_, i): Point => {
        const a = ((i + 0.5) / count) * 2 * Math.PI
        const y = 0.4 * Math.cos(a) * (0.94 + 0.12 * rough[i])
        const z = 0.31 * Math.sin(a) * (0.9 + 0.2 * rough[i])
        return [x - sag * (z * z * 2.2 + y * y * 0.7), y * k, z * k]
      })
    const rough = Array.from({ length: count }, () => nextFloat(rng))
    const rings = [loop(1, -0.055, 1), loop(1, 0.015, 1), loop(0.8, 0.06, 1), loop(0.36, 0.085, 1)]
    const finishes = [rim, rim, face]
    for (let ring = 0; ring + 1 < rings.length; ring++) {
      const [a, b] = [rings[ring], rings[ring + 1]]
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count
        part.use(finishes[ring])
        const middle = add(a[i], a[j])
        const toward: Point = ring === 0 ? [0, middle[1], middle[2]] : [1, middle[1], middle[2]]
        faceToward(part, [a[i], a[j], b[j], b[i]], toward, 0.86 + 0.24 * rough[(i * 4) % count])
      }
    }
    part.use(face)
    faceToward(part, rings[3], [1, 0, 0], 1)
    part.use(hollow(colors))
    faceToward(part, rings[0], [-1, 0, 0], 1)
    // 비스듬히 터진 결 하나. 둘이 나란하면 눈으로 읽힌다
    part.crack(
      [
        [1, 0.3, 0.12],
        [1, 0.08, 0.02],
        [1, -0.28, -0.1],
      ],
      [-1, 0, 0],
      0.03,
      rng,
    )
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
