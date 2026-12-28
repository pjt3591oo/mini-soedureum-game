// 사람 몸을 만드는 도구(04의 10.3절): 이어 휘는 관, 몸을 따라 휘는 판과 끈, 굽은 줄. 모두 `PartBuilder` 위에 선다.
import { faceNormal, type Point } from './meshBuilder.ts'
import type { PartBuilder } from './partBuilder.ts'

/** 관의 단면. `a`가 각 0의 쪽, `b`가 각 90도의 쪽이고 길이가 반경이다. `back`은 `a`의 반대쪽 반경의 비다 */
export interface Loop {
  at: Point
  a: Point
  b: Point
  back?: number
  tone?: number
}

/** 위아래로 선 관의 단면. `f`는 앞(+x), `r`은 뒤, `s`는 옆의 반경이다 */
export interface Ring {
  y: number
  x?: number
  z?: number
  f: number
  r?: number
  s: number
  tone?: number
}

export interface TubeOptions {
  sides?: number
  /** 넓적한 몸에서 앞뒤에 점을 더 모으는 정도 0~0.6 */
  even?: number
  /** 단면 사이를 부드럽게 잇는 곡선의 칸 수 */
  steps?: number
  /** 단면이 네모에 가까운 정도. 2면 타원이다 */
  square?: number
  /** 겉을 미는 거리(m). `t`는 단면의 차례다 */
  bump?: (angle: number, t: number) => number
  /** 위아래로 미는 거리(m). 옷단이 물결친다 */
  drop?: (angle: number, t: number) => number
  /** 앞뒤로 미는 거리(m). 두건의 트인 자리가 옆에서 물러난다 */
  shift?: (angle: number, t: number) => number
  tone?: (angle: number, t: number) => number
  openStart?: boolean
  openEnd?: boolean
  /** 이보다 낮은 점은 여기로 올린다. 신발의 바닥이다 */
  floor?: number
}

export const rings = (rows: readonly Ring[]): Loop[] =>
  rows.map(({ y, x = 0, z = 0, f, r = f, s, tone }) => ({
    at: [x, y, z],
    a: [f, 0, 0],
    b: [0, 0, s],
    back: r / f,
    tone,
  }))

const minus = (p: Point, q: Point): Point => [p[0] - q[0], p[1] - q[1], p[2] - q[2]]
const dot = (p: Point, q: Point) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
const cross = (p: Point, q: Point): Point => [
  p[1] * q[2] - p[2] * q[1],
  p[2] * q[0] - p[0] * q[2],
  p[0] * q[1] - p[1] * q[0],
]
export const along = (p: Point, d: Point, k: number): Point => [
  p[0] + d[0] * k,
  p[1] + d[1] * k,
  p[2] + d[2] * k,
]
const unit = (p: Point): Point => {
  const long = Math.hypot(...p) || 1
  return [p[0] / long, p[1] / long, p[2] / long]
}
export const mixed = (p: Point, q: Point, t: number): Point => along(p, minus(q, p), t)

/** 네 값을 지나는 곡선의 가운데 구간 */
const curve = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 *
  (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)

/** `t`번째 단면. 정수 사이는 곡선으로 잇는다 */
function loopAt(loops: readonly Loop[], t: number): Loop {
  const last = loops.length - 1
  const i = Math.min(Math.max(Math.floor(t), 0), last - 1)
  const four = [i - 1, i, i + 1, i + 2].map((k) => loops[Math.min(Math.max(k, 0), last)])
  const blend = (read: (loop: Loop) => number) =>
    curve(read(four[0]), read(four[1]), read(four[2]), read(four[3]), t - i)
  const vec = (key: 'at' | 'a' | 'b'): Point => [
    blend((loop) => loop[key][0]),
    blend((loop) => loop[key][1]),
    blend((loop) => loop[key][2]),
  ]
  return {
    at: vec('at'),
    a: vec('a'),
    b: vec('b'),
    back: blend((loop) => loop.back ?? 1),
    tone: blend((loop) => loop.tone ?? 1),
  }
}

/** 단면 위의 한 점. `lift`는 겉에서 띄운 거리(m)다 */
function pointOn(loop: Loop, angle: number, lift = 0, square = 2.2): Point {
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  const k = (Math.abs(c) ** square + Math.abs(s) ** square) ** (-1 / square)
  const front = c < 0 ? c * (loop.back ?? 1) : c
  const reach = along([loop.a[0] * front, loop.a[1] * front, loop.a[2] * front], loop.b, s)
  const far = Math.hypot(...reach) || 1
  return along(loop.at, reach, k + lift / far)
}

/** 선 관의 겉에서 높이 `y`, 각 `angle`인 점 */
export function skinAt(skin: readonly Loop[], y: number, angle: number, lift = 0): Point {
  let i = 0
  while (i < skin.length - 2 && skin[i + 1].at[1] < y) i++
  const [low, high] = [skin[i].at[1], skin[i + 1].at[1]]
  const loop = loopAt(skin, i + Math.min(Math.max((y - low) / (high - low), 0), 1))
  return pointOn({ ...loop, at: [loop.at[0], y, loop.at[2]] }, angle, lift)
}

/** 바깥(`out`)을 보게 감아 넣는다 */
function put(part: PartBuilder, points: Point[], out: Point, tone: number): void {
  const normal = faceNormal(points)
  if (normal) part.face(dot(normal, out) < 0 ? points.reverse() : points, tone)
}

/** 단면을 이은 관. 열어 두지 않은 끝은 막는다 */
export function tube(part: PartBuilder, loops: readonly Loop[], options: TubeOptions = {}): void {
  const { sides: full = 12, square = 2.2, even = 0, bump, drop, shift, tone, floor } = options
  const isCoarse = part.detail === 'shell'
  const sides = isCoarse ? Math.max(Math.ceil(full * 0.6), 5) : full
  const steps = isCoarse ? 1 : (options.steps ?? 1)
  const rows = (loops.length - 1) * steps
  const shown = Array.from({ length: rows + 1 }, (_, i) => loopAt(loops, i / steps))
  const angleOf = (i: number) => {
    const turn = (i / sides) * 2 * Math.PI
    return turn - (even / 2) * Math.sin(2 * turn)
  }
  const grid = shown.map((loop, row) =>
    Array.from({ length: sides }, (_, i): Point => {
      const t = row / steps
      const [x, y, z] = pointOn(loop, angleOf(i), bump?.(angleOf(i), t) ?? 0, square)
      const high = y + (drop?.(angleOf(i), t) ?? 0)
      return [
        x + (shift?.(angleOf(i), t) ?? 0),
        floor === undefined ? high : Math.max(high, floor),
        z,
      ]
    }),
  )
  const bright = (row: number, i: number) =>
    (shown[row].tone ?? 1) * (tone?.(angleOf(i), row / steps) ?? 1)
  // 관이 되접혀 안으로 말리는 곳에서도 감김은 하나다
  const turned = (row: number) =>
    dot(cross(shown[row].a, shown[row].b), minus(shown[row + 1].at, shown[row].at))
  const isReversed = shown.slice(0, rows).reduce((sum, _, row) => sum + turned(row), 0) > 0
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      const [a, b, c, d] = [grid[row][i], grid[row + 1][i], grid[row + 1][j], grid[row][j]]
      const split =
        (row + i) % 2 === 0
          ? [
              [a, b, c],
              [a, c, d],
            ]
          : [
              [a, b, d],
              [b, c, d],
            ]
      const value = (bright(row, i) + bright(row + 1, j)) / 2
      for (const each of split) part.face(isReversed ? each.reverse() : each, value)
    }
  }
  const ends: [number, boolean | undefined][] = [
    [0, options.openStart],
    [rows, options.openEnd],
  ]
  for (const [row, isOpen] of ends) {
    if (isOpen) continue
    const next = shown[row === 0 ? 1 : rows - 1].at
    put(part, [...grid[row]], minus(shown[row].at, next), shown[row].tone ?? 1)
  }
}

export interface PlateOptions {
  columns: number
  rows: number
  thick: number
  /** 뒷면이 다른 것에 붙어 보이지 않는다 */
  backed?: boolean
  /** 닳은 테두리의 명암 */
  edge?: number
  tone?: (u: number, v: number) => number
}

/** 두께가 있는 휜 판. `at(u, v, lift)`는 0~1의 두 칸에서 겉의 자리를 낸다 */
export function plate(
  part: PartBuilder,
  at: (u: number, v: number, lift: number) => Point,
  options: PlateOptions,
): void {
  const { thick, edge = 1.2, tone = () => 1 } = options
  const isCoarse = part.detail === 'shell'
  const columns = isCoarse ? Math.ceil(options.columns / 2) : options.columns
  const rows = isCoarse ? Math.ceil(options.rows / 2) : options.rows
  const layer = (lift: number) =>
    Array.from({ length: rows + 1 }, (_, r) =>
      Array.from({ length: columns + 1 }, (_, c) => at(c / columns, r / rows, lift)),
    )
  const [top, under] = [layer(thick), layer(0)]
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const cell = (grid: Point[][]) => [
        grid[r][c],
        grid[r][c + 1],
        grid[r + 1][c + 1],
        grid[r + 1][c],
      ]
      const isRim = r === 0 || c === 0 || r === rows - 1 || c === columns - 1
      const [outer, inner] = [cell(top), cell(under)]
      const out = minus(mixed(outer[0], outer[2], 0.5), mixed(inner[0], inner[2], 0.5))
      const value = tone((c + 0.5) / columns, (r + 0.5) / rows)
      put(part, outer, out, value * (isRim ? (1 + edge) / 2 : 1))
      if (!options.backed) put(part, inner, minus([0, 0, 0], out), 0.42 * value)
    }
  }
  const rim = (r: number, c: number, r2: number, c2: number, inR: number, inC: number) =>
    put(
      part,
      [top[r][c], top[r2][c2], under[r2][c2], under[r][c]],
      minus(top[r][c], top[inR][inC]),
      edge,
    )
  for (let c = 0; c < columns; c++) {
    rim(0, c, 0, c + 1, 1, c)
    rim(rows, c, rows, c + 1, rows - 1, c)
  }
  for (let r = 0; r < rows; r++) {
    rim(r, 0, r + 1, 0, r, 1)
    rim(r, columns, r + 1, columns, r, columns - 1)
  }
}

/** 몸의 겉을 따라 붙는 끈. `path`는 (각, 높이)의 점들이고 폭은 끈에 직각으로 잰다 */
export function strap(
  part: PartBuilder,
  skin: readonly Loop[],
  path: readonly (readonly [angle: number, y: number])[],
  wide: number,
  options: { lift?: number; thick?: number; steps?: number; edge?: number } = {},
): void {
  const { lift = 0.002, thick = 0.012, steps = 4, edge = 1.3 } = options
  const last = path.length - 1
  const spot = (t: number): [number, number] => {
    const i = Math.min(Math.floor(t), last - 1)
    const four = [i - 1, i, i + 1, i + 2].map((k) => path[Math.min(Math.max(k, 0), last)])
    const read = (k: 0 | 1) => curve(four[0][k], four[1][k], four[2][k], four[3][k], t - i)
    return [read(0), read(1)]
  }
  plate(
    part,
    (u, v, up) => {
      const t = u * last
      const [angle, y] = spot(t)
      const here = skinAt(skin, y, angle)
      const [a0, y0] = spot(Math.max(t - 0.05, 0))
      const [a1, y1] = spot(Math.min(t + 0.05, last))
      const [p, q] = [skinAt(skin, y0, a0), skinAt(skin, y1, a1)]
      const flat = Math.hypot(q[0] - p[0], q[2] - p[2]) * Math.sign(a1 - a0 || 1)
      const long = Math.hypot(flat, y1 - y0) || 1
      const w = ((v - 0.5) * wide) / long
      const round = Math.hypot(here[0], here[2]) || 1
      return skinAt(skin, y + w * flat, angle - (w * (y1 - y0)) / round, lift + up)
    },
    { columns: last * steps, rows: 2, thick, edge, backed: true },
  )
}

/** 몸을 한 바퀴 두르는 띠 */
export function girdle(
  part: PartBuilder,
  skin: readonly Loop[],
  low: number,
  high: number,
  lift: number,
  sides = 16,
  tilt: (angle: number) => number = () => 0,
): void {
  const rows: readonly (readonly [number, number])[] = [
    [low + 0.004, -0.012],
    [low, lift * 0.75],
    [(low + high) / 2, lift],
    [high, lift * 0.3],
  ]
  const count = part.detail === 'shell' ? Math.ceil(sides * 0.6) : sides
  const at = (row: number, i: number): Point => {
    const angle = ((i % count) / count) * 2 * Math.PI
    const [y, up] = rows[row]
    const [x, high, z] = skinAt(skin, y, angle, up)
    return [x, high + tilt(angle), z]
  }
  for (let row = 0; row + 1 < rows.length; row++) {
    for (let i = 0; i < count; i++) {
      const worn = row === 1 ? 1 : 1.25
      part.face([at(row, i), at(row + 1, i), at(row + 1, i + 1), at(row, i + 1)], worn)
    }
  }
}

/** 점을 따라 휜 줄. 손가락, 고리, 매듭이다. `face`는 각 0이 보는 쪽이다 */
export function cord(
  part: PartBuilder,
  points: readonly Point[],
  radius: number | ((t: number) => number),
  options: { sides?: number; loop?: boolean; face?: Point; flat?: number; tone?: number } = {},
): void {
  const { sides = 6, loop = false, face = [0, 1, 0], flat = 1, tone = 1 } = options
  const count = points.length
  const wide = typeof radius === 'number' ? () => radius : radius
  const pick = (i: number) =>
    points[loop ? (i + count) % count : Math.min(Math.max(i, 0), count - 1)]
  const frames = Array.from({ length: loop ? count + 1 : count }, (_, i) => {
    const way = unit(minus(pick(i + 1), pick(i - 1)))
    const a = unit(along(face, way, -dot(face, way)))
    const r = wide(loop ? 0 : i / (count - 1))
    return { at: pick(i), a, b: cross(way, a), r }
  })
  const n = part.detail === 'shell' ? Math.max(sides - 2, 3) : sides
  const grid = frames.map(({ at, a, b, r }) =>
    Array.from({ length: n }, (_, i): Point => {
      const angle = (i / n) * 2 * Math.PI
      return along(along(at, a, r * Math.cos(angle)), b, r * flat * Math.sin(angle))
    }),
  )
  for (let row = 0; row + 1 < grid.length; row++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      part.face([grid[row][i], grid[row][j], grid[row + 1][j], grid[row + 1][i]], tone)
    }
  }
  if (loop) return
  part.face([...grid[0]].reverse(), tone)
  part.face(grid[count - 1], tone)
}

const BEND = [
  [-0.6, 0.95],
  [0.6, 0.95],
  [1.05, 0],
  [0.6, -0.95],
  [-0.6, -0.95],
  [-1.05, 0],
] as const
/** 길쭉한 사슬 고리. `way`로 눕고 `side`로 벌어진다 */
export function link(
  part: PartBuilder,
  at: Point,
  way: Point,
  side: Point,
  size: readonly [long: number, wide: number, thick: number],
  tone = 1,
): void {
  const [h, w] = [(size[0] - size[2]) / 2, (size[1] - size[2]) / 2]
  cord(
    part,
    BEND.map(([x, z]) => along(along(at, way, x * h), side, z * w)),
    size[2] / 2,
    { sides: 3, loop: true, face: cross(way, side), tone },
  )
}
