// 대주조당의 모델(04의 9.2절 6·23·25·38·40번): 공중 버팀, 종판, 먼동종, 거푸집 틀, 종 받침. 39번 쇠사슬은 ruinMesh.ts에 있다.
// 지역 좌표는 폭이 x, 앞면이 +z, 바닥이 y = 0이다. 크기는 data/world/structures.ts의 표와 같다.
import { dress } from './dressing.ts'
import type { Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import { beam, box, brick, type Flat, lathe, leaned, type PondKit, prism } from './pondKit.ts'

const TAU = 2 * Math.PI

// ── 먼동종 ──────────────────────────────────────────────────

/** 종이 기운 각(라디안)과, 뒤쪽 입술이 땅에 닿게 올린 높이(m) */
export const BELL_TILT = (15 * Math.PI) / 180
const BELL_LIFT = 1.06
/** 종의 두께(m)와 둘레를 나눈 수 */
const SHELL = { thick: 0.36, sides: 44 }
/** 옆선. 입에서 잰 높이와 반경(m). 셋째는 이 단에서 위 단까지의 밝기다. 띠는 조금 나와 밝다 */
const BELL_LINE: readonly (readonly [y: number, radius: number, tone: number])[] = [
  [0, 4.4, 1.35],
  [0.16, 4.5, 1.2],
  [0.62, 4.42, 0.92],
  [1.1, 4.06, 0.9],
  [1.52, 3.78, 1.4],
  [1.56, 3.87, 1.3],
  [1.8, 3.76, 1.3],
  [1.84, 3.62, 0.86],
  [2.5, 3.36, 0.9],
  [3.2, 3.16, 0.88],
  [3.95, 3, 0.92],
  [4.7, 2.88, 0.88],
  [5.4, 2.79, 1.4],
  [5.44, 2.88, 1.3],
  [5.7, 2.85, 1.3],
  [5.74, 2.72, 0.86],
  [6.5, 2.6, 1.05],
  [6.95, 2.36, 0.95],
  [7.3, 1.94, 1],
  [7.5, 1.3, 1.05],
  [7.56, 0.7, 1],
]
/** 금: 높이마다 가운데가 어긋난 거리와 폭(m). 입에서 벌어지고 어깨 아래에서 아문다 */
const CRACK: readonly (readonly [y: number, shift: number, width: number])[] = [
  [0, 0.1, 0.62],
  [0.62, -0.2, 0.54],
  [1.1, 0.12, 0.5],
  [1.84, -0.16, 0.44],
  [2.5, 0.24, 0.42],
  [3.2, -0.12, 0.36],
  [3.95, 0.2, 0.32],
  [4.7, -0.1, 0.26],
  [5.4, 0.12, 0.2],
  [6.5, 0.02, 0],
]

const lerpTable = (table: readonly (readonly number[])[], y: number, column: number): number => {
  const next = table.findIndex(([at]) => at >= y)
  if (next === 0) return table[0][column]
  if (next < 0) return table[table.length - 1][column]
  const [a, b] = [table[next - 1], table[next]]
  return a[column] + ((b[column] - a[column]) * (y - a[0])) / (b[0] - a[0])
}
const radiusOf = (y: number) => lerpTable(BELL_LINE, y, 1)

/** 종의 축에 맞춘 좌표를 기울여 세운다. 앞쪽(+z) 입술이 들려 아가리가 보인다 */
export const tiltBell = (at: Point): Point => {
  const [x, y, z] = leaned(-BELL_TILT)(at)
  return [x, y + BELL_LIFT, z]
}

/** 옆선 위의 점. `side`는 금의 오른쪽 가장자리에서 한 바퀴를 돌아 왼쪽 가장자리까지다 */
function bellPoint(y: number, radius: number, side: number, inset: number): Point {
  const middle = Math.PI / 2 + lerpTable(CRACK, y, 1) / radius
  const gap = lerpTable(CRACK, y, 2) / radius
  const angle = middle + gap / 2 + (side / SHELL.sides) * (TAU - gap)
  const reach = Math.max(radius - inset, 0.3)
  return [reach * Math.cos(angle), y, reach * Math.sin(angle)]
}

/** 종의 겉껍데기. 달아오른 빛(vfx/greatBell.ts)이 같은 면 위에 겹친다. `out`만큼 부풀린다 */
export function bellShell(
  face: (points: readonly Point[], tone: number, side: number) => void,
  out = 0,
): void {
  for (let ring = 0; ring + 1 < BELL_LINE.length; ring++) {
    const [low, lowRadius, tone] = BELL_LINE[ring]
    const [high, highRadius] = BELL_LINE[ring + 1]
    for (let side = 0; side < SHELL.sides; side++) {
      face(
        [
          bellPoint(low, lowRadius, side, -out),
          bellPoint(high, highRadius, side, -out),
          bellPoint(high, highRadius, side + 1, -out),
          bellPoint(low, lowRadius, side + 1, -out),
        ],
        tone,
        side,
      )
    }
  }
}

/** 먼동종 지름 9.0 × 10.0. 15° 뒤로 기울어 앞의 입술이 들렸고, 앞면에 위아래로 금이 하나 갔다 */
export const greatBell: Model = (kit) => {
  const bronze = kit.of('bronze')
  /** 부어 만든 결. 이웃한 면끼리 조금씩 다르다 */
  const cast = Array.from({ length: SHELL.sides }, () => kit.between(0.9, 1.1))
  kit.at(tiltBell, () => {
    bellShell((points, tone, side) => bronze.face(points, tone * cast[side]))
    for (let ring = 0; ring + 1 < BELL_LINE.length; ring++) {
      const [low, lowRadius] = BELL_LINE[ring]
      const [high, highRadius] = BELL_LINE[ring + 1]
      const inner = (y: number, radius: number, side: number) =>
        bellPoint(y, radius, side, SHELL.thick)
      const outer = (y: number, radius: number, side: number) => bellPoint(y, radius, side, 0)
      for (let side = 0; side < SHELL.sides; side++) {
        // 속은 검게 그을었다
        bronze.face(
          [
            inner(low, lowRadius, side + 1),
            inner(high, highRadius, side + 1),
            inner(high, highRadius, side),
            inner(low, lowRadius, side),
          ],
          0.2,
        )
        if (ring === 0) {
          bronze.face(
            [
              outer(low, lowRadius, side + 1),
              inner(low, lowRadius, side + 1),
              inner(low, lowRadius, side),
              outer(low, lowRadius, side),
            ],
            0.9,
          )
        }
      }
      if (lerpTable(CRACK, low, 2) <= 0) continue
      // 금의 두 벽. 깨진 자리라 거칠고 겉보다 어둡다
      const last = SHELL.sides
      bronze.face(
        [
          inner(low, lowRadius, 0),
          inner(high, highRadius, 0),
          outer(high, highRadius, 0),
          outer(low, lowRadius, 0),
        ],
        0.42,
      )
      bronze.face(
        [
          outer(low, lowRadius, last),
          outer(high, highRadius, last),
          inner(high, highRadius, last),
          inner(low, lowRadius, last),
        ],
        0.42,
      )
    }
    lancets(kit)
    crown(kit)
  })
  // 뒤와 양옆을 괸 돌과, 터진 거푸집에서 흘러나와 입술 밑에 굳은 쇳물
  for (const [x, z, tall] of [
    [-3.72, 1.25, 1.36],
    [3.72, 1.25, 1.36],
    [-3.4, -1.5, 0.66],
    [3.4, -1.5, 0.66],
  ]) {
    const rows = Math.max(1, Math.round(tall / 0.46))
    for (let row = 0; row < rows; row++) {
      kit
        .of('stone')
        .block(
          [x + kit.between(-0.05, 0.05), ((row + 0.5) * tall) / rows, z + kit.between(-0.05, 0.05)],
          [0.94, tall / rows - 0.02, 1.15],
          0.07,
          kit.between(0.85, 1.12),
          kit.between(-0.09, 0.09),
        )
    }
  }
  for (let i = 0; i < 15; i++) {
    const angle = Math.PI + ((i + 0.5) / 15) * Math.PI + kit.between(-0.08, 0.08)
    const reach = kit.between(3.7, 3.95)
    kit
      .of(i % 3 === 0 ? 'iron' : 'stone')
      .block(
        [reach * Math.cos(angle), kit.between(0.1, 0.3), reach * Math.sin(angle)],
        [kit.between(0.5, 0.95), kit.between(0.35, 0.7), kit.between(0.45, 0.7)],
        0.06,
        kit.between(0.78, 1.05),
        kit.between(0, Math.PI),
        [kit.between(-0.2, 0.2), kit.between(-0.2, 0.2)],
      )
  }
}

/** 허리에 두른 돋을새김 뾰족창. 금이 간 앞면은 비운다 */
function lancets(kit: PondKit): void {
  const COUNT = 9
  const bronze = kit.of('bronze')
  /** 옆선 위의 (가로, 높이). 겉에서 0.09 m 나온다 */
  const on = (angle: number, across: number, y: number, out: number): Point => {
    const radius = radiusOf(y)
    const turn = angle + across / radius
    return [(radius + out) * Math.cos(turn), y, (radius + out) * Math.sin(turn)]
  }
  /** 띠 한 토막. 앞면과 두 옆면만 있으면 된다 */
  const strip = (angle: number, a: Flat, b: Flat, half: number) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    const size = Math.hypot(dx, dy)
    const [nx, ny] = [(-dy / size) * half, (dx / size) * half]
    const at = ([x, y]: Flat, side: number, out: number) =>
      on(angle, x + side * nx, y + side * ny, out)
    bronze.face([at(a, 1, 0.1), at(b, 1, 0.1), at(b, -1, 0.1), at(a, -1, 0.1)], 1.38)
    bronze.face([at(a, 1, -0.05), at(b, 1, -0.05), at(b, 1, 0.1), at(a, 1, 0.1)], 1.05)
    bronze.face([at(a, -1, 0.1), at(b, -1, 0.1), at(b, -1, -0.05), at(a, -1, -0.05)], 0.8)
  }
  for (let i = 0; i < COUNT; i++) {
    const angle = Math.PI / 2 + ((i + 0.5) / COUNT) * TAU
    const half = 0.68
    for (const side of [-1, 1]) {
      const path: Flat[] = [
        [side * half, 2.1],
        [side * half, 3.7],
        [side * 0.58 * half, 4.45],
        [0, 5.05],
      ]
      for (let k = 0; k + 1 < path.length; k++) strip(angle, path[k], path[k + 1], 0.09)
    }
  }
}

/** 종머리의 고리. 매달던 들보는 부러졌고 고리만 남았다 */
function crown(kit: PondKit): void {
  const bronze = kit.of('bronze')
  bronze.block([0, 7.72, 0], [1.3, 0.4, 1.3], 0.1, 1.1)
  for (const turn of [0, Math.PI / 2]) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const path: Point[] = [
      [0.62, 7.8, 0],
      [0.68, 8.6, 0],
      [0.36, 9.06, 0],
      [-0.36, 9.06, 0],
      [-0.68, 8.6, 0],
      [-0.62, 7.8, 0],
    ]
    const at = ([x, y]: Point): Point => [x * c, y, x * s]
    for (let i = 0; i + 1 < path.length; i++) {
      beam(kit, 'bronze', at(path[i]), at(path[i + 1]), [0.32, 0.32], 0.05, 1.15)
    }
  }
}

// ── 거푸집 틀 ─────────────────────────────────────────────────

/** 거푸집 틀 3.0 × 2.0 × 1.2. 세로로 갈라진 반쪽이다. 종 모양으로 파인 속이 앞(+z)을 본다 */
export const moldFrame: Model = (kit, { width, height, depth }) => {
  dress(kit, 'bucketIron', [0.36 * width, 0, depth / 2 + 0.16], { turn: 0.8, scale: 0.9 })
  const stone = kit.of('stone')
  const SIDES = 10
  const half = width / 2
  /** 속의 옆선. 높이의 비율과 폭의 비율 */
  const hollow = [
    [0, 0.84],
    [0.1, 0.84],
    [0.3, 0.66],
    [0.62, 0.56],
    [0.8, 0.46],
    [0.92, 0.24],
    [0.94, 0],
  ] as const
  /** 겉은 모난 통이다 */
  const shell = [
    [0, 1],
    [0.13, 1],
    [0.15, 0.93],
    [0.84, 0.9],
    [0.86, 0.97],
    [1, 0.95],
  ] as const
  const front = depth / 2
  const at = (k: number, side: number, y: number, deep: number): Point => {
    const angle = Math.PI + (side / SIDES) * Math.PI
    return [k * half * Math.cos(angle), y * height, front + k * deep * Math.sin(angle)]
  }
  for (let side = 0; side < SIDES; side++) {
    const tone = kit.between(0.84, 1.1)
    for (let i = 0; i + 1 < shell.length; i++) {
      const [[y0, k0], [y1, k1]] = [shell[i], shell[i + 1]]
      const quad = [
        at(k0, side, y0, depth),
        at(k1, side, y1, depth),
        at(k1, side + 1, y1, depth),
        at(k0, side + 1, y0, depth),
      ]
      stone.face(quad, tone * (i === 0 || i === shell.length - 2 ? 1.25 : 0.92))
    }
    // 쇳물에 그을린 속. 아래에는 엉겨 붙은 쇠가 남았다
    for (let i = 0; i + 1 < hollow.length; i++) {
      const [[y0, k0], [y1, k1]] = [hollow[i], hollow[i + 1]]
      const quad = [
        at(k0, side + 1, y0, 0.86 * depth),
        ...(k1 > 0
          ? [at(k1, side + 1, y1, 0.86 * depth), at(k1, side, y1, 0.86 * depth)]
          : [at(k1, side, y1, 0.86 * depth)]),
        at(k0, side, y0, 0.86 * depth),
      ]
      kit.of(i < 2 ? 'iron' : 'stone').face(quad, i < 2 ? 0.95 : 0.34 + 0.05 * i)
    }
    // 윗면은 가운데에서 테두리까지 한 판이다
    const [, rim] = shell[shell.length - 1]
    stone.face([[0, height, front], at(rim, side + 1, 1, depth), at(rim, side, 1, depth)], 1.12)
  }
  // 갈라진 단면. 속과 겉의 옆선을 잇는다. 맨 앞이라 가장 밝다
  const cut = (table: readonly (readonly [number, number])[], y: number) => {
    const next = Math.max(
      table.findIndex(([to]) => to >= y),
      1,
    )
    const [[y0, k0], [y1, k1]] = [table[next - 1], table[next]]
    return k0 + ((k1 - k0) * (y - y0)) / (y1 - y0)
  }
  const levels = [...new Set([...hollow, ...shell].map(([y]) => y))].sort((a, b) => a - b)
  for (const side of [-1, 1]) {
    for (let i = 0; i + 1 < levels.length; i++) {
      const [low, high] = [levels[i], levels[i + 1]]
      const [a, b] = [low >= 0.94 ? 0 : cut(hollow, low), high >= 0.94 ? 0 : cut(hollow, high)]
      const quad: Point[] = [
        [side * a * half, low * height, front],
        [side * cut(shell, low + 1e-6) * half, low * height, front],
        [side * cut(shell, high) * half, high * height, front],
        [side * b * half, high * height, front],
      ]
      stone.face(side > 0 ? quad : quad.reverse(), 1.3)
    }
    // 두 짝을 물리던 쇠귀
    for (const y of [0.3, 0.72]) {
      box(kit.of('iron'), [side * 0.86 * half, y * height, front - 0.1], [0.3, 0.24, 0.26], 1.3)
    }
  }
  // 터지지 않게 조이던 쇠띠
  for (const y of [0.3, 0.72]) {
    for (let side = 1; side < SIDES - 1; side++) {
      const k = 0.985
      const band = (s: number, up: number): Point => at(k, s, y + up / height, depth)
      kit
        .of('iron')
        .face(
          [band(side, -0.09), band(side, 0.09), band(side + 1, 0.09), band(side + 1, -0.09)],
          1.25,
        )
    }
  }
}

// ── 종 받침 ──────────────────────────────────────────────────

/** 종 받침 4.0 × 3.0 × 2.0. A자 틀 둘을 등마루와 밑도리로 이었다 */
export const bellCradle: Model = (kit, { width, height, depth }) => {
  const foot = width / 2 - 0.26
  const top = height - 0.42
  for (const z of [-1, 1]) {
    const at = z * (depth / 2 - 0.27)
    for (const side of [-1, 1]) {
      beam(
        kit,
        'wood',
        [side * foot, 0.2, at],
        [side * 0.26, top, at],
        [0.42, 0.4],
        0.05,
        kit.between(0.9, 1.12),
      )
      // 다리를 감싼 쇠신과 쇠띠
      const spot = (t: number): Point => [
        side * (foot + (0.26 - foot) * t),
        0.2 + (top - 0.2) * t,
        at,
      ]
      beam(kit, 'iron', spot(0.44), spot(0.54), [0.5, 0.48], 0, 1.2)
    }
    beam(kit, 'wood', [-0.62 * foot, 1.06, at], [0.62 * foot, 1.06, at], [0.32, 0.3], 0.04, 0.95)
  }
  for (const side of [-1, 1]) {
    kit.of('iron').block([side * foot, 0.16, 0], [0.5, 0.32, depth], 0.05, 1.05)
  }
  // 종의 어깨를 받던 안장. 가운데가 패였다
  const iron = kit.of('iron')
  iron.block([0, height - 0.36, 0], [0.96, 0.3, depth - 0.04], 0.06, 1.1)
  for (const side of [-1, 1]) {
    iron.block([side * 0.34, height - 0.13, 0], [0.26, 0.26, depth - 0.1], 0.05, 1.3)
  }
  // 종을 들어 올리던 사슬과, 받침 밑에 밀어 둔 궤짝과 물통
  dress(kit, 'chain', [-0.1, 0, 0.5], { turn: 0.5, scale: 0.95, tone: 1.15 })
  dress(kit, 'crate', [0.72, 0, -0.35], { turn: 0.25, scale: 0.85 })
  dress(kit, 'bucketIron', [0.85, 0, 0.45], { turn: 1.1 })
  kit.rubble(4, width / 2, depth / 2, 0.24)
}

// ── 종판 ────────────────────────────────────────────────────

/** 종판의 앞면. `u`는 가로 −1~1, `v`는 높이 0~1. 앞으로 볼록하게 휘었고 가장자리가 부서졌다 */
export function platePoint(
  width: number,
  height: number,
  depth: number,
  u: number,
  v: number,
): Point {
  const lean = 0.05
  const bow = (depth / 2 - 0.02 - lean) * 2 * (1 - u * u) - (depth / 2 - lean)
  // 아래로 갈수록 넓은 종의 옆선
  const spread = 0.86 + 0.14 * (1 - v) ** 2
  return [u * spread * (width / 2), v * height, bow + lean * (1 - 2 * v)]
}
/** 가로로 나눈 자리. 가운데 둘 사이가 금이다 */
const PLATE_LEFT = [-1, -0.62, -0.28, -0.05] as const
const PLATE_TOPS = [0.72, 0.95, 1, 0.9, 0.84, 0.97, 0.8, 0.66] as const
const PLATE_ROWS = 6
/** 금이 좌우로 꺾인 정도 */
const PLATE_ZIGZAG = [0.05, -0.09, 0.07, -0.06, 0.1, -0.03, 0.04] as const

/** 종판의 앞면을 이루는 네모들. 달아오른 빛(vfx/greatBell.ts)이 같은 면 위에 겹친다 */
export function plateFaces(
  { width, height, depth }: { width: number; height: number; depth: number },
  face: (points: readonly Point[], row: number) => void,
): void {
  const columns = [PLATE_LEFT, PLATE_LEFT.map((u) => -u).reverse()]
  columns.forEach((us, half) => {
    for (let i = 0; i + 1 < us.length; i++) {
      const at = (column: number, row: number): Point => {
        const isCrack = column === (half === 0 ? us.length - 1 : 0)
        const u = us[column] + (isCrack ? PLATE_ZIGZAG[row] : 0)
        const top = PLATE_TOPS[half * us.length + column]
        return platePoint(width, height, depth, u, (row / PLATE_ROWS) * top)
      }
      for (let row = 0; row < PLATE_ROWS; row++) {
        face([at(i, row), at(i + 1, row), at(i + 1, row + 1), at(i, row + 1)], row)
      }
    }
  })
}

/** 종판 1.6 × 2.2 × 0.3. 땅에 박힌 휘어진 종 조각. 금이 한 줄 갔다 */
export const bellPlate: Model = (kit, size) => {
  const bronze = kit.of('bronze')
  const THICK = 0.085
  const back = ([x, y, z]: Point): Point => [x, y, z - THICK]
  plateFaces(size, (points, row) => {
    const [a, b, c, d] = points
    const tone = (row === 0 ? 1.3 : row === 3 ? 1.22 : 0.98) * kit.between(0.93, 1.07)
    bronze.face(points, tone)
    bronze.face([back(b), back(a), back(d), back(c)], 0.5)
    // 네모마다 옆을 막아 두께가 보인다. 이웃과 붙은 옆은 속에 묻힌다
    bronze.face([a, d, back(d), back(a)], 1.25)
    bronze.face([c, b, back(b), back(c)], 1.25)
    if (row === PLATE_ROWS - 1) bronze.face([d, c, back(c), back(d)], 1.5)
  })
}

// ── 공중 버팀 ─────────────────────────────────────────────────

/** 받침 기둥의 깊이(m). 막는 자리(sim/world/collide.ts)도 이만큼이다 */
export const PIER = 1.3

/** 공중 버팀 0.7 × 6.0 × 5.0. 앞(+z)의 받침에서 뒤의 벽으로 반쪽 아치가 오른다. `broken`은 아치의 가운데가 떨어졌다 */
export const flyingButtress: Model = (kit, { width, height, depth }, state) => {
  const stone = kit.of('stone')
  const front = depth / 2
  const middle = front - PIER / 2
  const shoulder = 0.56 * height
  const rows = Math.round(shoulder / 0.56)
  for (let row = 0; row < rows; row++) {
    const tall = shoulder / rows
    const y = (row + 0.5) * tall
    const deep = PIER - (row < 2 ? 0 : 0.14)
    const at: Point = [0, y, middle]
    stone.asStone(at, () => {
      const cut = row % 2 === 0 ? 0.42 : 0.6
      const tone = kit.between(0.84, 1.12)
      box(stone, at, [width - 0.13, tall, deep - 0.12], 0.36)
      for (const [from, to] of [
        [0, cut],
        [cut, 1],
      ]) {
        const z = middle - deep / 2 + ((from + to) / 2) * deep
        kit.at(
          ([a, b, c]) => [c, b, z - a],
          () => brick(stone, [0, y, 0], [(to - from) * deep - 0.03, tall - 0.035, width], tone),
        )
      }
    })
  }
  // 받침 위의 첨탑. 버팀을 누르는 무게다
  stone.block([0, shoulder + 0.13, middle], [width, 0.26, PIER], 0.07, 1.25)
  lathe(
    stone,
    4,
    [
      { y: shoulder + 0.26, radius: 0.44, tone: 1 },
      { y: shoulder + 0.9, radius: 0.42, tone: 1.3 },
      { y: shoulder + 0.96, radius: 0.48, tone: 1.1 },
      { y: shoulder + 2.1, radius: 0 },
    ],
    { z: middle, turn: Math.PI / 4, caps: 'none' },
  )
  // 반쪽 아치. 홍예돌마다 위에 비탈진 덮개돌이 얹혔다
  const STONES = 8
  const from = { y: 0.42 * height, z: front - PIER - 0.02 }
  const to = { y: height - 0.95, z: -depth / 2 }
  /** 아래 선. 받침에서 가파르게 올라 벽에서 눕는다 */
  const under = (t: number) => ({
    y: from.y + (to.y - from.y) * (t + 0.6 * t * (1 - t)),
    z: from.z + (to.z - from.z) * t,
  })
  const over = (t: number) => ({
    y: shoulder + 0.2 + (height - 0.02 - shoulder - 0.2) * t,
    z: from.z + (to.z - from.z) * t,
  })
  for (let i = 0; i < STONES; i++) {
    if (state === 'broken' && i > 2 && i < 6) continue
    const [a, b] = [i / STONES + 0.004, (i + 1) / STONES - 0.004]
    const [ua, ub, oa, ob] = [under(a), under(b), over(a), over(b)]
    const half = width / 2 - 0.08 - kit.between(0, 0.03)
    const tone = kit.between(0.86, 1.14)
    const center: Point = [0, (ua.y + ob.y) / 2, (ua.z + ob.z) / 2]
    // z가 앞이라 옆에서 본 윤곽을 x로 뽑는다
    const flat = (p: { y: number; z: number }, up = 0): Flat => [-p.z, p.y + up]
    stone.asStone(center, () => {
      kit.at(
        ([x, y, z]) => [z, y, -x],
        () => {
          prism(
            stone,
            [flat(ua), flat(ub), flat(ob, -0.16), flat(oa, -0.16)],
            -half,
            half,
            tone,
            0.8 * tone,
          )
          prism(
            stone,
            [flat(oa, -0.17), flat(ob, -0.17), flat(ob), flat(oa)],
            -width / 2,
            width / 2,
            1.2 * tone,
            1.35,
          )
        },
      )
    })
  }
  if (state === 'broken') {
    for (const [x, z] of [
      [0.1, 0.3],
      [-0.15, -0.6],
    ]) {
      stone.block([x, 0.16, z], [0.46, 0.34, 0.6], 0.06, 0.95, kit.between(-0.2, 0.2), [0.08, 0.06])
    }
  }
  kit.rubble(3, width / 2, PIER / 2, 0.24)
}
