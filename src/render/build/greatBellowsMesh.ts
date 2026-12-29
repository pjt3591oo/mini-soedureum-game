// 큰풀무의 파트 형상(04의 10.2·10.5절). 돌과 쇠의 틀에 박힌 가죽 풀무와, 그 뒤에 사슬로 묶인 거인이다. 앞의 대롱은
// 네모지고 곧아서 짐승의 입으로 읽히지 않는다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { hull } from './delveFoesMesh.ts'
import { faceNormal, type Point } from './meshBuilder.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'
import { beam, grime, isFull, links, matte, mix, plate } from './regionFoesMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

const times = ([r, g, b]: PartPalette['shell'], k: number) => [r * k, g * k, b * k] as const
/** 틀과 어깨의 검은 주물 */
const casting = ({ shell }: PartPalette, k = 0.4): Finish => ({
  color: times(shell, k),
  rough: 0.54,
  edge: 1.5,
})
/** 서리가 앉은 쇠테. 위에서 볼 때 주름선 다섯이 된다 */
const strap = ({ shell, foes }: PartPalette): Finish => ({
  color: mix(times(shell, 0.42), foes.frost, 0.22),
  rough: 0.7,
})
/** 그을고 바랜 가죽. 쇠보다 한 단 밝고 광택이 없다 */
const hide = ({ leather, shell }: PartPalette, k = 1): Finish => ({
  color: [0, 1, 2].map(
    (c) => k * (0.62 * leather[c] + 0.16 * shell[c]),
  ) as unknown as Finish['color'],
  rough: 0.86,
  smooth: 0.35,
})
/** 이슬에 젖은 밑동. 색과 광택은 매질의 몸색이다 */
const WET: Finish = { color: null, rough: 0.4 }
const hollow = ({ shell }: PartPalette): Finish => ({ color: times(shell, 0.035), rough: 0.9 })
const crackOf = ({ iron: color }: PartPalette): Finish => ({ color, rough: 0.8, glow: 1 })
/** 얼음. 관과 주둥이 밑에 맺힌 고드름이다 */
const rime = ({ foes }: PartPalette): Finish => ({ color: foes.frost, rough: 0.42 })

const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** `toward` 쪽을 보게 감아 넣는다 */
export function faceToward(part: PartBuilder, points: Point[], toward: Point, tone: number): void {
  const normal = faceNormal(points)
  if (normal) part.face(dot(normal, toward) < 0 ? [...points].reverse() : points, tone)
}

export interface Slice {
  y: number
  x?: number
  z?: number
  rx: number
  rz: number
  tone?: number
  finish?: Finish
  /** 성긴 껍데기에서는 건너뛴다 */
  fine?: boolean
}
/**
 * 두드려 만든 덩이. 단면은 어깨가 넓은 둥근 네모이고 망치 자국만큼 안으로 꺼진다. 네 방향의 끝점은 꺼지지 않아
 * 변의 수가 줄어도 윤곽이 같다
 */
export function forged(
  part: PartBuilder,
  full: number,
  slices: readonly Slice[],
  rng: RngState,
  dent = 0.1,
  power = 2.4,
): void {
  const dents = Array.from({ length: 23 }, () => nextFloat(rng))
  const sides = isFull(part) ? full : Math.max(full - 4, 8)
  const shown = part.detail === 'shell' ? slices.filter(({ fine }) => !fine) : slices
  const loops = shown.map(({ y, x = 0, z = 0, rx, rz }, k) =>
    Array.from({ length: sides }, (_, i): Point => {
      const angle = (i / sides) * 2 * Math.PI
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      const square = (Math.abs(c) ** power + Math.abs(s) ** power) ** (-1 / power)
      const free = Math.min(Math.abs(Math.sin(2 * angle)) * 1.4, 1)
      const r = square * (1 - dent * free * dents[(i * 7 + k * 5) % 23])
      return [x + rx * c * r, y, z + rz * s * r]
    }),
  )
  for (let k = 0; k + 1 < loops.length; k++) {
    const { finish, tone = 1 } = shown[k]
    if (finish) part.use(finish)
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      const shade = tone * (0.84 + 0.32 * dents[(i * 5 + k * 3) % 23])
      part.face([loops[k][i], loops[k + 1][i], loops[k + 1][j], loops[k][j]], shade)
    }
  }
  part.face([...loops[loops.length - 1]].reverse(), 1)
  part.face(loops[0], 0.6)
}
/** 리벳 하나. 네 면의 낮은 뿔이고 밑면은 묻힌다. 가까이서만 보이므로 성긴 껍데기에는 없다 */
export function rivet(part: PartBuilder, at: Point, out: Point, r = 0.045, high = 0.035): void {
  if (part.detail !== 'full') return
  const side: Point = Math.abs(out[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]
  const u: Point = [
    out[1] * side[2] - out[2] * side[1],
    out[2] * side[0] - out[0] * side[2],
    out[0] * side[1] - out[1] * side[0],
  ]
  const v: Point = [
    out[1] * u[2] - out[2] * u[1],
    out[2] * u[0] - out[0] * u[2],
    out[0] * u[1] - out[1] * u[0],
  ]
  const spot = (a: number, b: number, h: number) =>
    [0, 1, 2].map((k) => at[k] + r * (a * u[k] + b * v[k]) + h * out[k]) as unknown as Point
  const loop = [spot(1, 1, -0.01), spot(-1, 1, -0.01), spot(-1, -1, -0.01), spot(1, -1, -0.01)]
  const tip = spot(0, 0, high)
  loop.forEach((point, i) => {
    faceToward(part, [point, loop[(i + 1) % 4], tip], out, i % 2 ? 1 : 1.3)
  })
}
/** 거꾸로 선 가시. 고드름과 굳은 방울 */
export function drip(part: PartBuilder, at: Point, long: number, r: number, tone = 1): void {
  part.spike(at, [at[0] + 0.02, at[1] - long, at[2]], r, 4, tone)
}
/** 두른 띠 */
const hoop = (y: number, wide: number, rx: number, rz: number, x = 0): Slice[] => [
  { y: y - wide, x, rx: rx * 0.9, rz: rz * 0.9, fine: true },
  { y: y - wide * 0.9, x, rx, rz },
  { y: y + wide * 0.9, x, rx, rz },
  { y: y + wide, x, rx: rx * 0.9, rz: rz * 0.9, fine: true },
]

/** 두 손목의 사슬이 걸린 틀의 고리(m)와, 늘이지 않은 사슬의 길이 */
export const LEASH = { x: -0.35, y: 0.6, z: 1.78, length: 2 }

/** 주름 한 장의 크기(m). 리그가 저마다 늘여 쓴다 */
export const FOLD = { half: 1.3, height: 1.9, depth: 0.9 }

/** 무지개처럼 선 단면. 어깨가 넓은 둥근 네모다. `t`는 오른쪽 밑(0)에서 왼쪽 밑(1)까지다 */
function archAt(t: number, half: number, height: number): readonly [y: number, z: number] {
  const angle = Math.PI * t
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  const k = (Math.abs(c) ** 2.8 + s ** 2.8) ** (-1 / 2.8)
  return [height * s * k, half * c * k]
}

/** 앞뒤로 뻗은 관 하나. 자리는 (x, 반경)이고 여덟 모다 */
function duct(
  part: PartBuilder,
  y: number,
  rings: readonly { x: number; r: number; tone?: number }[],
  finish: Finish,
): void {
  part.use(finish)
  const isShell = part.detail === 'shell'
  const count = isShell ? 4 : 8
  const loop = ({ x, r }: { x: number; r: number }) =>
    Array.from({ length: count }, (_, i): Point => {
      const a = ((i + 0.5) / count) * 2 * Math.PI
      const k = r / Math.cos(Math.PI / count)
      return [x, y + k * Math.sin(a), k * Math.cos(a)]
    })
  const loops = rings.map(loop)
  for (let ring = 0; ring + 1 < loops.length; ring++) {
    const [a, b] = [loops[ring], loops[ring + 1]]
    const flat = rings[ring].x === rings[ring + 1].x
    const inward = rings[ring + 1].x < rings[ring].x
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count
      const middle: Point = [0, (a[i][1] + a[j][1]) / 2 - y, (a[i][2] + a[j][2]) / 2]
      const out: Point = flat ? [1, 0, 0] : inward ? [0, -middle[1], -middle[2]] : middle
      faceToward(part, [a[i], a[j], b[j], b[i]], out, rings[ring].tone ?? 1)
    }
  }
  faceToward(part, loops[0], [-1, 0, 0], 0.6)
  faceToward(part, loops[loops.length - 1], [1, 0, 0], 0.5)
}

/** 위에서 본 다각형을 세운 덩이. 단마다 가운데로 `inset`만큼 오므린다 */
function slabOf(
  part: PartBuilder,
  plan: readonly (readonly [x: number, z: number])[],
  levels: readonly { y: number; k: number; tone?: number; finish?: Finish }[],
): void {
  const cx = plan.reduce((sum, [x]) => sum + x, 0) / plan.length
  const loops = levels.map(({ y, k }) => plan.map(([x, z]): Point => [cx + (x - cx) * k, y, z * k]))
  for (let level = 0; level + 1 < loops.length; level++) {
    const { tone = 1, finish } = levels[level]
    if (finish) part.use(finish)
    const [low, high] = [loops[level], loops[level + 1]]
    for (let i = 0; i < plan.length; i++) {
      const j = (i + 1) % plan.length
      const out: Point = [(low[i][0] + low[j][0]) / 2 - cx, 0.2, (low[i][2] + low[j][2]) / 2]
      faceToward(part, [low[i], low[j], high[j], high[i]], out, tone * (i % 2 ? 0.92 : 1.05))
    }
  }
  faceToward(part, loops[loops.length - 1], [0, 1, 0], 1)
}

/** 주름의 가죽 한 자리. `u`는 단면의 칸, `v`는 테(0)에서 골(1)까지다. `lift`만큼 겉으로 띄운다 */
type Skin = (u: number, v: number, lift: number) => Point

/** 주름 한 장. 밑의 가운데가 원점이고 가운데 마루에 쇠테를 둘렀다. `isTorn`이면 터진 자리를 얽어 놓았고, 아니면 덧댔다 */
function fold({ part, colors, rng }: Workshop, isTorn: boolean): void {
  const isShell = part.detail === 'shell'
  const count = isShell ? 6 : 12
  const { half, height, depth } = FOLD
  const [skin, iron] = [hide(colors), strap(colors)]
  const damp: Finish = { ...hide(colors, 0.42), rough: 0.5 }
  const sag = Array.from({ length: 13 }, () => nextFloat(rng))
  // 오래 써서 한쪽으로 기울었다
  const slump = isTorn ? 0.07 : -0.05
  const row = (x: number, k: number, slack = 0) =>
    Array.from({ length: count + 1 }, (_, i): Point => {
      const [y, z] = archAt(i / count, half * k, height * k)
      // 리벳 사이의 가죽은 처지고, 골은 들쭉날쭉하게 꺼졌다
      const hung = isShell ? 1 : 1 - slack * (i % 2 ? 1 : 0.15) - 0.5 * slack * sag[i]
      return [x, y * hung, z * hung + slump * (y / height)]
    })
  const rows = isShell
    ? [row(-depth / 2, 0.8), row(-0.1, 1), row(0.1, 1), row(depth / 2, 0.8)]
    : [
        row(-depth / 2, 0.8, 0.03),
        row(-0.3, 0.93, 0.07),
        row(-0.1, 0.96),
        row(-0.1, 1),
        row(0.1, 1),
        row(0.1, 0.96),
        row(0.3, 0.93, 0.07),
        row(depth / 2, 0.8, 0.03),
      ]
  const outOf = (points: Point[], lean: number): Point => {
    const y = points.reduce((sum, p) => sum + p[1], 0) / points.length
    const z = points.reduce((sum, p) => sum + p[2], 0) / points.length
    return [lean, (y / height) * 1.2 + 0.05, (z / half) * 1.2]
  }
  // 주름마다 얼룩의 자리가 다르다
  const far = isTorn ? 4.3 : 0
  const [aged, worn] = [
    grime({
      ...{ soot: [-0.5, 0.6], rust: 0.25, wear: 0.3 },
      patch: { color: times(colors.leather, 0.34), share: 0.3 },
    }),
    grime({ soot: [-0.5, 0.4], rust: 0.5, wear: 0.4 }),
  ]
  const middle = (rows.length - 2) / 2
  for (let r = 0; r + 1 < rows.length; r++) {
    const isStrap = Math.abs(r - middle) < (isShell ? 0.5 : 1.5)
    const side = Math.sign(r - middle)
    const isRim = isStrap && side !== 0
    for (let i = 0; i < count; i++) {
      const quad = [rows[r][i], rows[r][i + 1], rows[r + 1][i + 1], rows[r + 1][i]]
      // 이슬이 밑동에서 들쭉날쭉하게 배어 올랐다
      const low = Math.min(i + 0.5, count - i - 0.5) / count
      const isWet = low < 0.06 || (low < 0.16 && sag[(i * 3 + r * 4) % 13] > 0.8)
      const isDamp = !isWet && low < 0.2
      part.use(isWet ? WET : isStrap ? iron : isDamp ? damp : skin)
      const dirt = isStrap ? worn : aged
      part.weather = ([x, y, z], finish, isEdge) => dirt([x + far, y, z - far], finish, isEdge)
      const shade = isStrap ? 1.15 : (0.8 + 0.34 * sag[(i * 5 + r) % 13]) * (i % 2 ? 1 : 0.86)
      faceToward(part, quad, outOf(quad, side * (isRim ? 6 : 0.8)), isWet ? 1 : shade)
    }
  }
  part.weather = null
  // 앞뒤의 막. 접히거나 벌어진 사이로 속이 비어 보이지 않는다. 뒤의 것은 안으로 꺼져 주름졌다
  if (isShell) faceToward(part, rows[0], [-1, 0, 0], 1)
  else {
    const [mid, deep] = [row(-0.34, 0.62, 0.05), row(-0.16, 0.4)]
    for (const [from, to, tone] of [
      [rows[0], mid, 0.5],
      [mid, deep, 0.3],
    ] as const) {
      for (let i = 0; i < count; i++) {
        part.use(skin)
        const quad = [from[i], from[i + 1], to[i + 1], to[i]]
        faceToward(part, quad, [-1, -0.3, 0], tone * (0.6 + 0.8 * sag[(i * 7) % 13]))
      }
    }
    part.use(hollow(colors))
    faceToward(part, deep, [-1, 0, 0], 1)
  }
  part.use(hollow(colors))
  faceToward(part, rows[rows.length - 1], [1, 0, 0], 1)
  if (!isFull(part)) return

  // 테의 리벳
  part.use(iron)
  for (let i = 1; i < 12; i += 2) {
    const [y, z] = archAt((i + 0.5) / 12, half * 0.97, height * 0.97)
    const long = Math.hypot(y / height, z / half) || 1
    rivet(part, [0, y, z + slump * (y / height)], [0, y / height / long, z / half / long], 0.05)
  }
  for (const front of [1, -1]) {
    const [near, far] = front > 0 ? [rows[6], rows[7]] : [rows[1], rows[0]]
    const at: Skin = (u, v, lift) => {
      const i = Math.min(Math.floor(u), 11)
      const t = u - i
      const spot = [0, 1, 2].map((k) => {
        const a = near[i][k] + (near[i + 1][k] - near[i][k]) * t
        const b = far[i][k] + (far[i + 1][k] - far[i][k]) * t
        return a + (b - a) * v
      })
      const x = Math.min(front * spot[0] + lift * 0.7, depth / 2 + 0.01)
      return [front * x, spot[1] * (1 + lift * 0.5), spot[2] * (1 + lift * 0.5)]
    }
    if (isTorn) tear(part, colors, at, front > 0 ? 6.2 : 4.2, front)
    else patch(part, colors, at, front > 0 ? 3.15 : 7.2, front)
  }
}
/** 다른 가죽을 덧대고 굵은 실로 꿰맸다 */
function patch(part: PartBuilder, colors: PartPalette, at: Skin, u: number, front: number): void {
  const [long, high] = [1.7, 0.85]
  const [a, b] = [0.02, 0.02 + high]
  part.use(hide(colors, 0.62))
  const corners = [at(u, a, 0.05), at(u + 0.85, a, 0.09), at(u + long, a + 0.1, 0.05)]
  const under = [
    at(u + long - 0.15, b, 0.05),
    at(u + 0.8, b + 0.1, 0.07),
    at(u + 0.1, b - 0.12, 0.05),
  ]
  faceToward(part, [corners[0], corners[1], under[1], under[2]], [front, 0.4, 0], 1.1)
  faceToward(part, [corners[1], corners[2], under[0], under[1]], [front, 0.4, 0], 0.85)
  part.use(matte(times(colors.leather, 1.1), 0.9))
  for (let i = 0; i < 5; i++) {
    const s = u + 0.12 + (i * (long - 0.25)) / 4
    const [p, q] = [at(s, b - 0.16, 0.1), at(s + 0.1, b + 0.14, 0.06)]
    const [r, o] = [at(s + 0.13, b - 0.16, 0.1), at(s + 0.22, b + 0.14, 0.06)]
    faceToward(part, [p, r, o, q], [front, 0.4, 0], 1)
  }
}
/** 터진 자리. 검은 속이 벌어졌고 가죽끈으로 얽어 놓았다 */
function tear(part: PartBuilder, colors: PartPalette, at: Skin, u: number, front: number): void {
  const lens = [
    ...[at(u, 0.4, 0.03), at(u + 0.5, 0.12, 0.05), at(u + 1.2, 0.2, 0.05)],
    ...[at(u + 1.9, 0.5, 0.03), at(u + 1.3, 0.72, 0.05), at(u + 0.6, 0.66, 0.05)],
  ]
  part.use(hollow(colors))
  for (let i = 1; i < 5; i++) {
    faceToward(part, [lens[0], lens[i], lens[i + 1]], [front, 0.4, 0], 1)
  }
  // 말려 올라간 입술
  part.use(hide(colors, 1.25))
  for (const [i, j, v] of [
    [0, 1, 0.1],
    [1, 2, 0],
    [3, 4, 0.86],
    [4, 5, 0.88],
  ]) {
    const [a, b] = [lens[i], lens[j]]
    const lip = at(u + (i + j) * 0.21, v, 0.13)
    faceToward(part, [a, b, lip], [front, 0.4, 0], 1)
  }
  part.use(matte(times(colors.leather, 0.9), 0.9))
  for (let i = 0; i < 4; i++) {
    const s = u + 0.32 + i * 0.4
    const quad = [at(s, 0.02, 0.1), at(s + 0.13, 0.02, 0.1)]
    const back = [at(s + 0.32, 0.86, 0.1), at(s + 0.19, 0.86, 0.1)]
    faceToward(part, [...quad, ...back], [front, 0.4, 0], 1)
  }
}

export const BELLOWS_SHAPES = {
  /** 바위에 박힌 틀. 뒤가 넓고 앞이 좁은 쐐기꼴이다. 밑동은 젖어 있고 뒤의 두 기둥은 하나가 부러졌다 */
  bellowsBase({ part, colors, rng }: Workshop) {
    const plan = [
      [1.5, 0.62],
      [-1.1, 1.96],
      [-1.9, 2.02],
      [-2.35, 1.5],
      [-2.35, -1.5],
      [-1.9, -2.02],
      [-1.1, -1.96],
      [1.5, -0.62],
    ] as const
    part.weather = grime({ soot: [0.1, 0.9], rust: 0.7, wear: 0.5 })
    slabOf(part, plan, [
      { y: -0.4, k: 1.08, finish: WET, tone: 0.8 },
      { y: 0.36, k: 1, tone: 1 },
      { y: 0.44, k: 1.05, finish: casting(colors), tone: 1.3 },
      { y: 0.66, k: 1.05, tone: 1.6 },
      { y: 0.74, k: 0.99, tone: 1 },
    ])
    for (const [z, high, lean] of [
      [1.6, 1.95, 0.1],
      [-1.62, 1.2, -0.14],
    ]) {
      const top: Point = [-2.28, 0.6 + high, z * (1 + lean)]
      part.use(casting(colors, 0.5))
      beam(part, [-2.12, 0.5, z], top, 0.15, 0.1)
      // 부러진 끝
      part.use(casting(colors, 0.9))
      part.spike(top, [top[0] - 0.02, top[1] + 0.22, top[2] + 0.05], 0.1, 4)
    }
    // 두 손목의 사슬이 걸린 고리
    for (const side of [1, -1]) {
      const { x, y, z } = LEASH
      part.use(casting(colors, 0.6))
      beam(part, [x - 0.17, y - 0.08, side * z], [x + 0.17, y - 0.08, side * z], 0.07)
    }
    if (!isFull(part)) return
    // 틀을 바위에 매어 둔 쇠멍에 둘. 옆에서 층이 갈린다
    for (const [x, half] of [
      [-0.85, 1.9],
      [0.55, 1.2],
    ]) {
      for (const side of [1, -1]) {
        part.use(casting(colors))
        part.at([x, 0.2, side * half], [side * -0.48, 0, 0], () => {
          part.loft([
            { y: -0.3, hx: 0.15, hz: 0.1, open: true },
            { y: 0.5, hx: 0.12, hz: 0.09 },
          ])
        })
      }
    }
    // 위 널의 틈과 리벳
    part.weather = null
    part.use(hollow(colors))
    for (const z of [-1.1, -0.35, 0.5, 1.2]) {
      const [a, b] = [-2.25, Math.min(1.35 - Math.abs(z) * 1.5, 1.2)]
      const bend = 0.05 * (nextFloat(rng) - 0.5)
      faceToward(
        part,
        [
          [a, 0.745, z - 0.02],
          [b, 0.745, z * 0.8 - 0.012 + bend],
          [b, 0.745, z * 0.8 + 0.012 + bend],
          [a, 0.745, z + 0.02],
        ],
        [0, 1, 0],
        1,
      )
    }
    part.use(strap(colors))
    for (const side of [1, -1]) {
      for (const t of [0.08, 0.3, 0.52, 0.74, 0.94]) {
        const [x, z] = [1.55 - 2.75 * t, side * (0.65 + 1.4 * t)]
        rivet(part, [x, 0.55, z + side * 0.01], [0.46, 0, side * 0.89], 0.055, 0.05)
      }
    }
  },
  /** 틀에서 주둥이까지 곧게 놓인 관. 이음매마다 테를 둘렀고 밑에 고드름이 맺혔다 */
  bellowsDuct({ part, colors }: Workshop) {
    part.weather = grime({
      ...{ soot: [0.3, 1], rust: 0.8, wear: 0.4 },
      patch: { color: colors.foes.hoar, share: 0.25 },
    })
    duct(
      part,
      0.82,
      [
        { x: 1.25, r: 0.62, tone: 1.1 },
        { x: 1.62, r: 0.42, tone: 0.9 },
        { x: 2.08, r: 0.4, tone: 1.2 },
        { x: 2.1, r: 0.46, tone: 1.5 },
        { x: 2.24, r: 0.46, tone: 0.9 },
        { x: 2.26, r: 0.38, tone: 1.2 },
        { x: 2.86, r: 0.36, tone: 1.3 },
        { x: 2.9, r: 0.47, tone: 1.5 },
        { x: 3.16, r: 0.47 },
      ],
      casting(colors),
    )
    // 관을 받친 돌 받침. 젖어 있다
    part.use(WET)
    part.at([2.5, 0, 0], [0, 0, 0], () => {
      part.loft([
        { y: -0.3, hx: 0.3, hz: 0.5 },
        { y: 0.2, hx: 0.26, hz: 0.38 },
        { y: 0.5, hx: 0.2, hz: 0.34, open: true },
      ])
    })
    if (!isFull(part)) return
    // 터진 데를 덧댄 쇠
    part.use(strap(colors))
    part.at([1.86, 1.2, 0.12], [0.1, 0, 0.3], () => {
      part.loft([
        { y: -0.02, hx: 0.17, hz: 0.15 },
        { y: 0.045, hx: 0.15, hz: 0.13 },
      ])
    })
    part.weather = null
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * Math.PI
      const out: Point = [0, Math.sin(a), Math.cos(a)]
      if (out[1] < -0.8) continue
      for (const [x, r] of [
        [2.17, 0.46],
        [3.03, 0.47],
      ]) {
        rivet(part, [x, 0.82 + r * out[1], r * out[2]], out, 0.04)
      }
    }
    part.use(rime(colors))
    for (const [x, z, long] of [
      [1.75, 0.26, 0.24],
      [1.95, -0.22, 0.34],
      [2.98, 0.2, 0.3],
      [3.08, -0.1, 0.22],
    ]) {
      drip(part, [x, 0.5, z], long, 0.045)
    }
  },
  /** 좌우로 도는 주둥이. 굴대가 원점이다. 곧은 쇠대롱이라 턱이나 이가 없다. 끝의 테는 한 조각이 떨어져 나갔다 */
  bellowsNozzle({ part, colors }: Workshop) {
    part.weather = grime({
      ...{ soot: [-0.6, 0.2], rust: 0.8, wear: 0.5 },
      patch: { color: colors.foes.hoar, share: 0.35 },
    })
    const isShell = part.detail === 'shell'
    duct(
      part,
      0,
      [
        { x: -0.3, r: 0.34, tone: 0.9 },
        { x: -0.12, r: 0.5, tone: 1.2 },
        { x: 0.12, r: 0.5, tone: 1 },
        { x: 0.26, r: 0.36, tone: 1 },
        { x: 0.8, r: 0.29, tone: 1.3 },
        ...(isShell
          ? [
              { x: 0.84, r: 0.38, tone: 1.8 },
              { x: 1.05, r: 0.38, tone: 1.8 },
            ]
          : [{ x: 0.98, r: 0.29 }]),
      ],
      casting(colors),
    )
    if (!isShell) {
      const spot = (x: number, r: number, i: number): Point => {
        const a = ((i + 0.5) / 8) * 2 * Math.PI
        const k = r / Math.cos(Math.PI / 8)
        return [x, k * Math.sin(a), k * Math.cos(a)]
      }
      part.use(strap(colors))
      for (let i = 0; i < 8; i++) {
        // 오른쪽 위의 한 조각이 없고 그 옆은 짧게 부러졌다
        if (i === 0) continue
        const end = i === 7 ? 0.93 : 1.05
        const a = ((i + 1) / 8) * 2 * Math.PI
        plate(
          part,
          [
            spot(0.78, 0.38, i),
            spot(0.78, 0.38, i + 1),
            spot(end, 0.38, i + 1),
            spot(1.05, 0.38, i),
          ],
          [0, -0.1 * Math.sin(a), -0.1 * Math.cos(a)],
          1.2,
        )
      }
    }
    part.weather = null
    // 뚫린 속. 빛나지 않는다
    part.use(hollow(colors))
    const sides = isFull(part) ? 8 : 4
    const front = isShell ? 1.056 : 0.99
    const bore = Array.from({ length: sides }, (_, i): Point => {
      const a = ((i + 0.5) / sides) * 2 * Math.PI
      return [front, 0.27 * Math.sin(a), 0.27 * Math.cos(a)]
    })
    faceToward(part, bore, [1, 0, 0], 1)
    if (!isFull(part)) return
    part.use(strap(colors))
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * 2 * Math.PI
      rivet(
        part,
        [0, 0.515 * Math.sin(a), 0.515 * Math.cos(a)],
        [0, Math.sin(a), Math.cos(a)],
        0.045,
      )
    }
    part.use(rime(colors))
    for (const [x, z, long] of [
      [0.9, 0.14, 0.13],
      [0.98, -0.08, 0.1],
      [0.86, -0.2, 0.12],
    ]) {
      drip(part, [x, -0.36, z], long, 0.04)
    }
  },
  /** 주름 한 장. 다른 가죽을 덧댔다 */
  bellowsFold: (workshop: Workshop) => fold(workshop, false),
  /** 주름 한 장. 터진 자리를 끈으로 얽었다 */
  bellowsFoldTorn: (workshop: Workshop) => fold(workshop, true),
  /** 풀무 뒤에 묶인 거인의 몸통. 허리에서 어깨로 벌어지고 쇠띠 둘이 조인다. 목덜미에 멍에를 졌다 */
  bellowsTorso({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.9, 0.3], rust: 0.6, wear: 0.4 })
    part.use(casting(colors))
    forged(
      part,
      14,
      [
        { y: -1, rx: 0.46, rz: 0.78, tone: 0.6 },
        { y: -0.62, x: -0.02, rx: 0.5, rz: 0.84, tone: 0.8 },
        { y: -0.25, x: 0, rx: 0.6, rz: 1.04, tone: 0.9 },
        { y: 0.12, x: 0.02, rx: 0.68, rz: 1.2, tone: 1.05 },
        { y: 0.42, x: -0.02, rx: 0.62, rz: 1.22, tone: 1.1 },
        { y: 0.68, x: -0.08, rx: 0.46, rz: 0.92, tone: 1.1 },
        { y: 0.86, x: -0.04, rx: 0.28, rz: 0.46 },
      ],
      rng,
      0.13,
    )
    part.use(strap(colors))
    forged(part, 12, hoop(-0.45, 0.09, 0.59, 0.97), rng, 0.03)
    // 멍에. 한쪽 끝이 떨어져 나갔고 사슬이 드리웠다
    part.use(casting(colors, 0.5))
    part.at([-0.3, 0.74, 0], [0, 0, Math.PI / 2 + 0.06], () => {
      hull(part, [
        { y: -1.4, hx: 0.14, hz: 0.14, tone: 1.1 },
        { y: -0.95, hx: 0.19, hz: 0.18, tone: 1.2 },
        { y: 0.9, hx: 0.19, hz: 0.18, tone: 1.1 },
        { y: 1.22, hx: 0.16, hz: 0.15 },
      ])
    })
    part.use(matte(times(colors.shell, 0.34), 0.6))
    links(part, [-0.36, 0.72, 1.2], [-0.44, 0.02, 1.16], 5, 0.055)
    links(part, [-0.36, 0.76, -1.12], [-0.5, 0.2, -1.1], 4, 0.055)
    // 목 가리개. 높이가 다른 판을 겹쳐 둘렀다
    part.use(casting(colors, 0.56))
    for (const [a, high, wide] of [
      [-1.9, 0.26, 0.3],
      [-1.1, 0.34, 0.32],
      [-0.3, 0.27, 0.34],
      [0.5, 0.36, 0.34],
      [1.3, 0.24, 0.32],
      [2, 0.3, 0.28],
    ]) {
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const at = (side: number, r: number, y: number): Point => [
        0.02 + c * r - s * side,
        y,
        s * r * 1.15 + c * side,
      ]
      plate(
        part,
        [
          at(-wide * 0.75, 0.32, 0.66),
          at(wide * 0.75, 0.32, 0.66),
          at(wide, 0.46, 0.72 + high),
          at(-wide * 0.8, 0.45, 0.76 + high),
        ],
        [c * 0.05, 0, s * 0.05],
        1.05,
      )
    }
    // 등뼈를 따라 박은 쇠못
    part.use(casting(colors, 0.7))
    for (const [x, y] of [
      [-0.66, 0.42],
      [-0.7, 0.14],
      [-0.64, -0.14],
    ]) {
      part.spike([x + 0.1, y, 0], [x - 0.16, y - 0.05, 0], 0.11, 4)
    }
    if (isFull(part)) {
      part.weather = null
      part.use(strap(colors))
      for (let i = 0; i < 12; i++) {
        const a = ((i + 0.5) / 12) * 2 * Math.PI
        const k = (Math.abs(Math.cos(a)) ** 2.4 + Math.abs(Math.sin(a)) ** 2.4) ** (-1 / 2.4)
        const [c, s] = [Math.cos(a), Math.sin(a)]
        rivet(part, [0.585 * c * k, -0.45, 0.96 * s * k], [c, 0, s], 0.05)
      }
    }
    part.weather = null
    // 앞면이 갈라져 속이 비친다. 주름이 접히면 훤히 드러난다
    part.use(crackOf(colors))
    for (const [z, sway, width] of [
      [-0.72, 0.05, 0.08],
      [-0.26, -0.06, 0.12],
      [0.3, 0.05, 0.1],
      [0.76, -0.05, 0.07],
    ]) {
      part.crack(
        [
          [2, 0.36, z],
          [2, 0.1, z + sway],
          [2, -0.15, z - sway],
          [2, -0.34, z * 0.85],
        ],
        [-1, 0, 0],
        width,
        rng,
      )
    }
    // 등도 터졌다. 그로기로 엎어지면 이쪽이 위를 본다
    for (const [z, sway] of [
      [-0.55, 0.09],
      [0.24, -0.1],
      [0.62, 0.08],
    ]) {
      part.crack(
        [
          [-1.6, 0.6, z],
          [-1.6, 0.34, z + sway],
          [-1.6, 0.06, z - sway],
          [-1.6, -0.25, z + 0.5 * sway],
        ],
        [0.97, -0.24, 0],
        0.11,
        rng,
      )
    }
  },
  /** 숙인 머리. 목이 원점이다. 쇳물이 흘러 덮어 앞이 밋밋하고, 정수리의 고리에 끊긴 사슬이 남았다 */
  bellowsHead({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.35], rust: 0.6, wear: 0.4 })
    part.use(casting(colors, 0.3))
    forged(
      part,
      10,
      [
        { y: -0.22, x: -0.05, rx: 0.26, rz: 0.28, tone: 0.6 },
        { y: 0.02, x: 0, rx: 0.24, rz: 0.25, tone: 0.8, fine: true },
        { y: 0.2, x: 0.06, rx: 0.3, rz: 0.27 },
        { y: 0.42, x: 0.04, rx: 0.29, rz: 0.26, tone: 1.1 },
        { y: 0.58, x: -0.02, rx: 0.17, rz: 0.16 },
      ],
      rng,
      0.14,
    )
    part.use(casting(colors, 0.6)).curtain(rng, {
      ...{ y: 0.46, x: 0.05, rx: 0.27, rz: 0.24, from: -1.9, to: 1.9 },
      ...{ teeth: 5, drop: [0.24, 0.5], out: 0.07, gap: 0.4 },
    })
    // 머리를 조인 쇠띠
    part.use(strap(colors))
    part.at([0.02, 0.44, 0], [0, 0.2, 0], () => {
      forged(part, 8, hoop(0, 0.05, 0.32, 0.29), rng, 0)
    })
    part.use(matte(times(colors.shell, 0.4), 0.6))
    links(part, [-0.06, 0.56, 0], [-0.34, 0.5, 0.06], 2, 0.05)
    links(part, [-0.34, 0.5, 0.06], [-0.4, 0.16, 0.1], 3, 0.045)
  },
  /** 위팔. 어깨가 원점이고 -y로 뻗는다. 겹친 어깨판 밑에서 두툼하게 부풀었다 */
  bellowsUpperArm({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-1.2, -0.3], rust: 0.6, wear: 0.4 })
    part.use(casting(colors, 0.44))
    forged(
      part,
      10,
      [
        { y: -1.32, rx: 0.17, rz: 0.17, tone: 0.8 },
        { y: -1.12, x: -0.02, rx: 0.24, rz: 0.22 },
        { y: -0.88, x: 0.02, rx: 0.22, rz: 0.2, tone: 0.8 },
        { y: -0.52, x: 0.05, rx: 0.3, rz: 0.26, tone: 1.1 },
        { y: -0.2, x: 0, rx: 0.3, rz: 0.28 },
        { y: 0.12, rx: 0.2, rz: 0.2 },
      ],
      rng,
      0.16,
    )
    // 어깨판 두 겹. 밑단이 찢겼다
    part.use(casting(colors, 0.58))
    forged(
      part,
      10,
      [
        { y: -0.3, rx: 0.37, rz: 0.38, tone: 0.5 },
        { y: -0.06, rx: 0.42, rz: 0.42, tone: 1 },
        { y: 0.18, rx: 0.36, rz: 0.36, tone: 1.15 },
        { y: 0.36, rx: 0.16, rz: 0.17 },
      ],
      rng,
      0.12,
    )
    if (isFull(part)) {
      part.curtain(rng, {
        ...{ y: -0.2, rx: 0.35, rz: 0.36, teeth: 4, drop: [0.16, 0.34], out: 0.02, gap: 0.3 },
      })
    }
    part.use(strap(colors))
    forged(part, 8, hoop(-0.72, 0.06, 0.29, 0.26, 0.04), rng, 0)
    if (!isFull(part)) return
    part.weather = null
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 2 * Math.PI + 0.3
      const [c, s] = [Math.cos(a), Math.sin(a)]
      rivet(part, [0.38 * c, 0.02, 0.38 * s], [0.94 * c, 0.34, 0.94 * s], 0.05, 0.06)
    }
  },
  /** 아래팔. 팔꿈치가 원점이다. 굵은 근육이 손목의 차꼬로 모인다 */
  bellowsForearm({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.2, -1.2], rust: 0.6, wear: 0.4 })
    part.use(casting(colors, 0.4))
    forged(
      part,
      10,
      [
        { y: -1.34, rx: 0.17, rz: 0.17, tone: 0.8 },
        { y: -1, rx: 0.18, rz: 0.17, tone: 0.9 },
        { y: -0.66, x: 0.02, rx: 0.25, rz: 0.22 },
        { y: -0.32, x: 0.04, rx: 0.31, rz: 0.27, tone: 1.1 },
        { y: -0.06, x: 0, rx: 0.27, rz: 0.25 },
        { y: 0.14, x: -0.04, rx: 0.17, rz: 0.17 },
      ],
      rng,
      0.17,
    )
    // 팔꿈치의 쇠
    part.use(casting(colors, 0.62))
    part.spike([-0.12, -0.02, 0], [-0.42, 0.1, 0], 0.2, 5)
    // 차꼬. 사슬을 문 귀가 달렸다
    part.use(strap(colors))
    forged(part, 10, hoop(-1.06, 0.13, 0.27, 0.27), rng, 0.02)
    part.use(casting(colors, 0.6))
    beam(part, [0, -1.06, 0.24], [0, -1.06, 0.4], 0.09, 0.07)
    if (!isFull(part)) return
    // 살을 덮고 흘러 굳은 쇳물
    part.use(casting(colors, 0.6)).curtain(rng, {
      ...{ y: -0.12, x: 0.02, rx: 0.27, rz: 0.24, teeth: 4, drop: [0.26, 0.62], out: 0.045 },
      gap: 0.25,
    })
    part.weather = null
    part.use(strap(colors))
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 2 * Math.PI
      rivet(part, [0.27 * Math.cos(a), -1.06, 0.27 * Math.sin(a)], [Math.cos(a), 0, Math.sin(a)])
    }
  },
  /** 주름의 어깨를 움켜쥔 쇠주먹. 손가락 넷이 앞으로 감기고 엄지가 덮는다 */
  bellowsFist({ part, colors }: Workshop) {
    part.weather = grime({ soot: [0.1, -0.4], rust: 0.6, wear: 0.6 })
    part.use(casting(colors, 0.46))
    hull(part, [
      { y: -0.4, x: -0.02, hx: 0.17, hz: 0.27, tone: 0.9 },
      { y: -0.18, x: -0.02, hx: 0.21, hz: 0.27 },
      { y: 0.08, hx: 0.17, hz: 0.18, open: true },
    ])
    part.use(casting(colors, 0.6))
    const fingers = part.detail === 'shell' ? [-0.12, 0.13] : [-0.2, -0.07, 0.07, 0.2]
    for (const z of fingers) {
      const r = part.detail === 'shell' ? 0.12 : 0.066
      const low = (part.detail === 'shell' ? -0.38 : -0.42) + 0.16 * Math.abs(z)
      const reach = part.detail === 'shell' ? 0.21 : 0.26
      beam(part, [0.02, low, z], [reach, low + 0.03, z], r, r, 1.1)
      if (part.detail !== 'shell') beam(part, [0.25, low, z], [0.24, low + 0.25, z], 0.06, 0.05)
    }
    beam(part, [0.06, -0.16, -0.24], [0.28, -0.24, -0.1], 0.07, 0.06, 1.1)
  },
  /** 차꼬에서 틀의 고리까지의 사슬. 차꼬가 원점이고 -y로 뻗는다. 리그가 길이를 늘인다 */
  bellowsLeash({ part, colors }: Workshop) {
    part.use(matte(times(colors.shell, 0.42), 0.55, 1.5))
    const count = part.detail === 'shell' ? 4 : 8
    const step = LEASH.length / count
    for (let i = 0; i < count; i++) {
      const [a, b] = [-i * step, -(i + 1) * step - 0.03]
      const isWide = i % 2 === 0
      part.at([0, a, 0], [isWide ? 0.4 : 0.4 + Math.PI / 2, 0, 0], () => {
        if (part.detail === 'shell') {
          beam(part, [0, 0, 0], [0, b - a, 0], 0.075)
          return
        }
        for (const side of [1, -1]) {
          beam(part, [0, 0, side * 0.075], [0, b - a, side * 0.075], 0.034, 0.034, 1.1)
        }
      })
    }
  },
  /** 외피판. 가운데가 원점이고 겉이 +x다. 못을 박은 두꺼운 쇠널이다 */
  bellowsPlate({ part, colors, rng }: Workshop) {
    const face: Finish = { color: times(colors.shell, 0.5), rough: 0.72, edge: 1.3 }
    part.weather = grime({
      ...{ soot: [-0.6, -0.2], rust: 0.7, wear: 0.6 },
      patch: { color: colors.foes.hoar, share: 0.25 },
    })
    part.use(face)
    part.at([0, 0, 0], [0, Math.PI / 2, 0], () => {
      // 크게 깎은 모서리가 윤곽이다. 조금 흩뜨려 밑그림에서도 깎인 채로 둔다
      part.loft(
        [
          { y: -0.07, hx: 0.37, hz: 0.285, cut: 0.17, tone: 0.6 },
          { y: 0.03, hx: 0.37, hz: 0.285, cut: 0.17, tone: 1.1 },
          { y: 0.1, hx: 0.28, hz: 0.2, cut: 0.12 },
        ],
        1,
        0.002,
        rng,
      )
    })
    part.weather = null
    if (part.detail !== 'shell') {
      part.use(strap(colors))
      for (const [y, z] of [
        [0.2, 0.13],
        [0.2, -0.13],
        [-0.2, 0.13],
        [-0.2, -0.13],
      ]) {
        part.spike([0.09, y, z], [0.13, y, z], 0.055, 4, 1.2)
      }
    }
    part.use(crackOf(colors)).crack(
      [
        [1, 0.3, -0.2],
        [1, 0.12, -0.1],
        [1, 0.05, 0.1],
        [1, -0.2, 0.16],
      ],
      [-1, 0, 0],
      0.028,
      rng,
    )
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
