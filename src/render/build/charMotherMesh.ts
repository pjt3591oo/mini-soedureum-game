// 숯어미의 파트 형상(04의 10.2·10.5절). 위는 네모나게 갈라 터진 숯 껍질과 타다 남은 가지 깃이고,
// 아래는 단마다 물결치는 재 자락이다. 위가 검고 끝단으로 갈수록 희끗하다. 신부나 마녀로 보이지 않게
// 가지는 한쪽이 길고 부러졌으며, 자락은 재단하지 않은 듯 찢겼다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { crackOf, times } from './finishes.ts'
import { faceNormal, type Point } from './meshBuilder.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'
import { beam, grime, mix, vat } from './regionFoesMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

const TAU = 2 * Math.PI
/** 갓 갈라진 숯. 모서리에만 쇠처럼 빛이 맺힌다 */
const charred = ({ shell }: PartPalette, k = 1): Finish => ({
  color: times(shell, 0.23 * k),
  rough: 0.52,
  edge: 1.5,
  smooth: 0.2,
})
/** 켜 사이의 속. 빛을 거의 돌려주지 않는다 */
const hollow = ({ shell }: PartPalette): Finish => ({ color: times(shell, 0.05), rough: 0.62 })
/** 켜켜이 앉은 재. `pale`이 클수록 희다 */
const ashen = ({ shell, foes }: PartPalette, pale: number): Finish => ({
  color: mix(times(shell, 0.2), foes.ash, pale),
  rough: 0.95,
  smooth: 0.55,
})
const CRACK_WIDTH = 0.085

const add = (a: Point, b: Point, k = 1): Point => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
]
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const span = (rng: RngState, [low, high]: readonly [number, number]) =>
  low + (high - low) * nextFloat(rng)

/** `toward` 쪽을 보게 감아 넣는다 */
function faceToward(part: PartBuilder, points: Point[], toward: Point, tone: number): void {
  const normal = faceNormal(points)
  if (!normal) return
  part.face(dot(normal, toward) < 0 ? [...points].reverse() : points, tone)
}

interface Hoop {
  y: number
  x?: number
  rx: number
  rz: number
}

interface Flounce {
  top: Hoop
  low: Hoop
  /** 둘레의 칸 수와 주름의 수, 주름의 깊이(m) */
  sides: number
  folds: number
  depth: number
  /** 끝단이 처진 길이의 범위(m). 칸마다 길고 짧아 찢겨 보인다 */
  rag: readonly [min: number, max: number]
  from?: number
  to?: number
  /** 1보다 크면 위가 몸에 붙고 아래에서 벌어진다 */
  bow?: number
  tone?: number
}
/** 몸을 두른 재 자락 한 단. 주름이 아래로 갈수록 깊고 끝은 들쭉날쭉하다. 각은 앞이 0이고 오른쪽으로 돈다 */
function flounce(part: PartBuilder, rng: RngState, finish: Finish, options: Flounce): void {
  const { top, low, sides, folds, depth, rag, from = 0, to = TAU, bow = 1.35, tone = 1 } = options
  const [p, q] = [TAU * nextFloat(rng), TAU * nextFloat(rng)]
  const isLoop = to - from > 6.28
  const columns = Array.from({ length: sides + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / sides
    return {
      ...{ c: Math.cos(angle), s: Math.sin(angle) },
      fold: 0.68 * Math.cos(folds * angle + p) + 0.32 * Math.cos((folds + 4) * angle + q),
      drop: span(rng, rag) * (i % 2 ? 1 : 0.45),
      stain: 0.86 + 0.28 * nextFloat(rng),
    }
  })
  if (isLoop) columns[sides] = columns[0]
  const at = (i: number, t: number, inset = 0): Point => {
    const { c, s, fold, drop } = columns[i]
    const k = t ** bow
    const out = depth * fold * (0.2 + 0.8 * t) - inset
    return [
      (top.x ?? 0) + ((low.x ?? 0) - (top.x ?? 0)) * t + (top.rx + (low.rx - top.rx) * k + out) * c,
      top.y + (low.y - drop - top.y) * t + 1.2 * inset,
      (top.rz + (low.rz - top.rz) * k + out) * s,
    ]
  }
  const rows = part.detail === 'shell' ? [0, 0.6, 1] : [0, 0.34, 0.7, 1]
  for (let i = 0; i < sides; i++) {
    const j = i + 1
    const shade = 0.82 + 0.2 * (columns[i].fold + columns[j].fold)
    part.use(finish)
    for (let row = 0; row + 1 < rows.length; row++) {
      const [up, down] = [rows[row], rows[row + 1]]
      part.face(
        [at(i, down), at(i, up), at(j, up), at(j, down)],
        tone * shade * columns[i].stain * (row === 0 ? 0.8 : 1),
      )
    }
    // 안으로 말린 끝단
    part.face([at(i, 1, 0.09), at(i, 1), at(j, 1), at(j, 1, 0.09)], tone * 0.22)
  }
}

interface Sheet {
  top: number
  low: number
  /** 위와 아래의 반폭 */
  spread: readonly [number, number]
  columns: number
  folds: number
  depth: number
  arch: number
  /** 몸에서 떨어진 두께 */
  off: number
  rag: readonly [min: number, max: number]
  tone?: number
}
/** 뒤로 끌리는 자락 한 폭. 뼈의 −y로 뻗고 겉이 −x다. 가운데가 솟고 옆으로 주름진다 */
function sheet(
  part: PartBuilder,
  rng: RngState,
  finish: Finish,
  under: Finish,
  options: Sheet,
): void {
  const { top, low, spread, columns: count, folds, depth, arch, off, rag, tone = 1 } = options
  const phase = TAU * nextFloat(rng)
  const columns = Array.from({ length: count + 1 }, (_, i) => {
    const u = (2 * i) / count - 1
    return {
      u,
      fold: Math.cos(folds * Math.PI * u + phase),
      drop: span(rng, rag) * (i % 2 ? 1 : 0.4),
      stain: 0.84 + 0.32 * nextFloat(rng),
    }
  })
  const at = (i: number, t: number, down = 0): Point => {
    const { u, fold, drop } = columns[i]
    return [
      -(off + arch * (1 - u * u) + depth * fold * (0.25 + 0.75 * t)) + down,
      top + (low - drop - top) * t,
      u * (spread[0] + (spread[1] - spread[0]) * t),
    ]
  }
  const rows = part.detail === 'shell' ? [0, 1] : [0, 0.36, 0.7, 1]
  for (let i = 0; i < count; i++) {
    const j = i + 1
    const shade = 0.84 + 0.16 * (columns[i].fold + columns[j].fold)
    part.use(finish)
    for (let row = 0; row + 1 < rows.length; row++) {
      const [up, down] = [rows[row], rows[row + 1]]
      part.face(
        [at(j, down), at(j, up), at(i, up), at(i, down)],
        tone * shade * columns[i].stain * (row === 0 ? 0.8 : 1),
      )
    }
    part.use(under).face([at(i, 1, 0.05), at(i, 0, 0.05), at(j, 0, 0.05), at(j, 1, 0.05)], 1)
  }
}

interface Bark {
  /** 아래에서 위로. 이웃한 둘 사이가 껍질 한 줄이다 */
  hoops: readonly Hoop[]
  columns: number
  from?: number
  to?: number
  out: readonly [min: number, max: number]
  /** 조각 사이의 틈. 칸에 견준 비율이다 */
  gap: number
  /** 떨어져 나간 조각의 몫 */
  bare?: number
}
/** 타서 네모나게 갈라 터진 숯 껍질. 줄마다 반 칸씩 어긋나고 조각마다 들뜬 높이가 다르다 */
function bark(part: PartBuilder, rng: RngState, options: Bark): void {
  const { hoops, columns, from = 0, to = TAU, out, gap, bare = 0 } = options
  const wide = (to - from) / columns
  const at = (v: number, angle: number, grow: number): Point => {
    const k = Math.min(Math.max(Math.floor(v), 0), hoops.length - 2)
    const [a, b, t] = [hoops[k], hoops[k + 1], v - k]
    const mixed = (p: number, q: number) => p + (q - p) * t
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    return [
      mixed(a.x ?? 0, b.x ?? 0) + (mixed(a.rx, b.rx) + grow) * c,
      mixed(a.y, b.y),
      (mixed(a.rz, b.rz) + grow) * s,
    ]
  }
  for (let row = 0; row + 1 < hoops.length; row++) {
    for (let i = 0; i < columns; i++) {
      const [skip, lift, tone] = [nextFloat(rng), span(rng, out), 0.7 + 0.6 * nextFloat(rng)]
      const sway = Array.from({ length: 4 }, () => 0.16 * (nextFloat(rng) - 0.5))
      if (skip < bare) continue
      const start = from + wide * (i + (row % 2) * 0.5)
      const corner = (right: boolean, high: boolean, grow: number, inset: number) => {
        const n = (right ? 2 : 0) + (high ? 1 : 0)
        return at(
          row + (high ? 1 - gap - inset : gap + inset) + sway[n],
          start + wide * ((right ? 1 - gap - inset : gap + inset) + sway[3 - n]),
          grow,
        )
      }
      const loop = (grow: number, inset: number) => [
        corner(false, false, grow, inset),
        corner(false, true, grow, inset),
        corner(true, true, grow, inset),
        corner(true, false, grow, inset),
      ]
      const front = loop(lift, 0.05)
      part.face(front, tone)
      if (part.detail !== 'full') continue
      const back = loop(-0.03, 0)
      for (let k = 0; k < 4; k++) {
        const next = (k + 1) % 4
        part.face([back[k], back[next], front[next], front[k]], tone * (k === 1 ? 1.5 : 0.6))
      }
    }
  }
}

/** 타다 남은 가지. 마디에서 꺾이고 끝이 부러졌다 */
function branch(part: PartBuilder, colors: PartPalette, points: readonly Point[], r: number): void {
  const char = charred(colors)
  const last = points.length - 1
  for (let i = 0; i < last; i++) {
    const [thick, thin] = [r * (1 - (0.75 * i) / last), r * (1 - (0.75 * (i + 1)) / last)]
    part.use(char)
    if (i === last - 1) part.spike(points[i], points[i + 1], thick, 4)
    else beam(part, points[i], points[i + 1], thick, thin)
  }
}

export const CHAR_SHAPES = {
  /** 허리를 두른 숯 껍질 두 줄과 그 밑의 짧은 재 */
  charSkirt({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.2, -0.5], rust: 0.25, wear: 0.4 })
    vat(
      part,
      10,
      [
        { y: -0.42, rx: 0.38, rz: 0.45, finish: hollow(colors) },
        { y: -0.1, rx: 0.27, rz: 0.33, finish: hollow(colors) },
        { y: 0.24, rx: 0.2, rz: 0.26, finish: hollow(colors) },
      ],
      rng,
    )
    flounce(part, rng, ashen(colors, 0.15), {
      ...{ top: { y: 0.1, rx: 0.25, rz: 0.31 }, low: { y: -0.5, rx: 0.5, rz: 0.58 } },
      ...{ sides: 18, folds: 6, depth: 0.05, rag: [0, 0.3] },
    })
    part.use(charred(colors))
    bark(part, rng, {
      hoops: [
        { y: -0.36, rx: 0.42, rz: 0.49 },
        { y: -0.04, rx: 0.32, rz: 0.38 },
        { y: 0.24, rx: 0.23, rz: 0.29 },
      ],
      ...{ columns: 9, out: [0.03, 0.1], gap: 0.07, bare: 0.12 },
    })
  },
  /** 가운데 단. 골반을 따라가되 늦게 흔들린다 */
  charVeil({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.1, -1.0], rust: 0.2, wear: 0.2 })
    flounce(part, rng, ashen(colors, 0.45), {
      ...{ top: { y: -0.16, rx: 0.36, rz: 0.43 }, low: { y: -0.86, rx: 0.68, rz: 0.8 } },
      ...{ sides: 26, folds: 7, depth: 0.075, rag: [0, 0.62] },
    })
    // 자락을 뚫고 내려온 타다 남은 가지. 옷감이 아니라 타 버린 나무의 밑동이다
    for (const [angle, low, out] of [
      [0.35, -1.16, 0.9],
      [1.35, -0.92, 0.84],
      [2.3, -1.2, 0.94],
      [-0.75, -1.22, 0.96],
      [-1.7, -1.0, 0.86],
      [-2.7, -1.14, 0.9],
    ]) {
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      const bend = 0.16 * (nextFloat(rng) - 0.5)
      const spot = (r: number, y: number, off: number): Point => [
        r * c - off * s,
        y,
        1.12 * r * s + off * c,
      ]
      const points = [
        spot(0.4, -0.12, 0),
        spot(0.45 + 0.24 * out, -0.55, bend),
        spot(out, low, -bend),
      ]
      branch(part, colors, part.detail === 'shell' ? [points[0], points[2]] : points, 0.062)
    }
    // 왼쪽 앞으로 비스듬히 겹친 한 폭
    flounce(part, rng, ashen(colors, 0.2), {
      ...{ top: { y: -0.02, rx: 0.36, rz: 0.43 }, low: { y: -0.6, rx: 0.64, rz: 0.74 } },
      ...{ sides: 11, folds: 6, depth: 0.06, rag: [0.05, 0.6], from: 2.9, to: 5.7 },
    })
  },
  /** 바닥에 닿는 단. 가장 늦고 가장 희다 */
  charHem({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.55, -1.15], rust: 0.12, wear: 0.1 })
    flounce(part, rng, ashen(colors, 0.8), {
      ...{ top: { y: -0.5, rx: 0.5, rz: 0.6 }, low: { y: -1.24, rx: 0.86, rz: 1.0 } },
      ...{ sides: 34, folds: 9, depth: 0.1, rag: [-0.22, 0.13], bow: 1.6 },
    })
  },
  charWaist({ part, colors, rng }: Workshop) {
    // 굵은 나무 밑동 같은 허리. 잘록하면 드레스로 보인다
    part.weather = grime({ soot: [-0.2, 0.5], rust: 0.3, wear: 0.4 })
    part.use(hollow(colors)).cast(
      [
        { y: -0.12, rx: 0.22, rz: 0.28 },
        { y: 0.14, rx: 0.2, rz: 0.25 },
        { y: 0.44, rx: 0.21, rz: 0.29 },
      ],
      rng,
      { sides: 8, lumps: 0.08, openTop: true, openBottom: true },
    )
    part.use(charred(colors))
    bark(part, rng, {
      hoops: [
        { y: -0.02, rx: 0.22, rz: 0.27 },
        { y: 0.18, rx: 0.2, rz: 0.25 },
        { y: 0.4, rx: 0.22, rz: 0.29 },
      ],
      ...{ columns: 7, out: [0.02, 0.06], gap: 0.06 },
    })
  },
  charTorso({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.2, 0.5], rust: 0.3, wear: 0.5 })
    part.use(hollow(colors)).cast(
      [
        { y: -0.06, x: -0.02, rx: 0.18, rz: 0.24 },
        { y: 0.2, x: -0.05, rx: 0.19, rz: 0.31 },
        { y: 0.42, x: -0.05, rx: 0.2, rz: 0.37 },
        { y: 0.58, x: -0.02, rx: 0.13, rz: 0.19 },
      ],
      rng,
      { sides: 10, lumps: 0.05, openBottom: true },
    )
    const char = charred(colors)
    part.use(char)
    // 등과 옆구리를 덮은 네모난 숯 껍질. 앞은 숯불을 가둔 갈빗대로 벌어져 있다
    bark(part, rng, {
      hoops: [
        { y: -0.08, x: -0.02, rx: 0.2, rz: 0.26 },
        { y: 0.14, x: -0.05, rx: 0.22, rz: 0.32 },
        { y: 0.36, x: -0.06, rx: 0.25, rz: 0.39 },
        { y: 0.56, x: -0.04, rx: 0.17, rz: 0.27 },
      ],
      ...{ columns: 8, from: 0.95, to: 5.3, out: [0.02, 0.08], gap: 0.055, bare: 0.06 },
    })
    // 갈빗대 사이로 비치는 숯불. 다칠수록 밝고, 가슴판이 깨지면 훤히 드러난다
    part.use(crackOf(colors))
    for (const [z, sway] of [
      [-0.15, 0.014],
      [0.0, -0.016],
      [0.14, 0.014],
    ]) {
      part.crack(
        [
          [0.6, 0.44, z * 1.2],
          [0.6, 0.29, z + sway],
          [0.6, 0.14, z - sway],
          [0.6, -0.01, z * 0.8],
        ],
        [-1, 0, 0],
        CRACK_WIDTH,
        rng,
      )
    }
    part.use(char)
    // 비스듬히 여민 갈빗대. 아래에서 위로 벌어져 사이로 속이 보인다
    for (const [side, y, bend] of [
      [1, 0.4, 0.07],
      [1, 0.24, 0.02],
      [1, 0.08, 0],
      [-1, 0.35, 0.03],
      [-1, 0.19, 0.05],
      [-1, 0.03, 0.01],
    ] as const) {
      const [root, knee, tip]: Point[] = [
        [0.06, y + 0.1, 0.31 * side],
        [0.2 + bend, y + 0.04, 0.17 * side],
        [0.2 + bend, y - 0.09, 0.03 * side],
      ]
      beam(part, root, knee, 0.05, 0.045)
      if (part.detail !== 'shell') part.spike(knee, tip, 0.05, 4)
    }
    // 솟은 등과 짝짝이 어깨. 왼쪽은 부러진 밑동이 크게 섰다
    for (const [at, turn, high, half] of [
      [[-0.06, 0.4, 0.33], [0, -0.1, 0.55], 0.24, 0.16],
      [[-0.08, 0.38, -0.33], [0, -0.25, -0.5], 0.36, 0.19],
    ] as const) {
      part.at(at, turn, () => {
        part.use(char).cast(
          [
            { y: -0.12, rx: half * 0.8, rz: half * 0.8, tone: 0.6 },
            { y: 0.06, rx: half * 1.08, rz: half },
            { y: high * 0.8, x: 0.02, rx: half * 0.8, rz: half * 0.85 },
          ],
          rng,
          { sides: 7, lumps: 0.13, openBottom: true },
        )
        for (let i = 0; i < 4; i++) {
          const angle = 1.7 * i + half * 9
          const [c, s] = [half * 0.62 * Math.cos(angle), half * 0.62 * Math.sin(angle)]
          part.spike([c, high * 0.7, s], [c * 1.25, high * (0.94 + 0.05 * i), s * 1.25], 0.06, 4)
        }
      })
    }
  },
  /** 등에서 부챗살로 선 타다 남은 가지. 머리 뒤의 것은 짧아 관으로 읽히지 않고, 왼쪽이 길다. 끝 둘에 불씨가 남았다 */
  charCrown({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.2, 1.3], rust: 0.3, wear: 0.5 })
    for (const [angle, long, back, bend, hot] of [
      [-1.9, 0.6, 0.4, 0.1, 0],
      [-1.42, 1.12, 0.3, -0.17, 1],
      [-0.98, 0.84, 0.5, 0.16, 0],
      [-0.58, 1.0, 0.42, -0.12, 0],
      [-0.1, 0.46, 0.7, 0.08, 0],
      [0.45, 0.36, 0.6, -0.08, 0],
      [0.95, 0.62, 0.5, -0.14, 1],
      [1.6, 0.4, 0.4, 0.06, 0],
    ] as const) {
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      const twist = bend + 0.05 * (nextFloat(rng) - 0.5)
      const spot = (t: number, off: number): Point => [
        -0.1 - back * long * t ** 1.3,
        0.36 + long * t * c - off * s + 0.12 * t,
        0.16 * s * (1 - t) + long * t * s + off * c,
      ]
      const r = 0.028 + 0.03 * long
      const points = [spot(0, 0), spot(0.36, twist), spot(0.68, -0.5 * twist), spot(1, 0.8 * twist)]
      branch(part, colors, points, r)
      if (hot && part.detail !== 'shell') {
        // 끝에 남은 불씨
        part.use(crackOf(colors))
        part.spike(spot(0.82, 0.12 * twist), spot(0.99, 0.76 * twist), 0.02, 4)
      }
      if (long < 0.6) continue
      part.use(charred(colors))
      const [low, high] = [points[1], points[2]]
      part.spike(low, add(low, [-0.12, 0.16 * c + 0.1, 0.16 * s - 0.2 * c]), 0.024, 3)
      part.spike(high, add(high, [-0.02, 0.12 * c + 0.03, 0.12 * s + 0.15 * c]), 0.018, 3)
    }
  },
  /** 어깨에서 등으로 늘어진 재의 켜. 원점이 목덜미다 */
  charMantle({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.1, -0.75], rust: 0.2, wear: 0.2 })
    for (const [y, low, from, to, pale] of [
      [0.0, -0.62, 1.5, 4.9, 0.4],
      [0.09, -0.3, 1.2, 5.1, 0.16],
    ]) {
      flounce(part, rng, ashen(colors, pale), {
        ...{ top: { y, rx: 0.17, rz: 0.3 }, low: { y: low, x: -0.1, rx: 0.3, rz: 0.52 } },
        ...{ sides: 13, folds: 7, depth: 0.05, rag: [0, 0.34], from, to, bow: 0.8 },
      })
    }
  },
  charHead({ part, colors, rng }: Workshop) {
    // 벼락 맞은 그루터기처럼 세로로 쪼개진 머리. 얼굴도 모자도 없다. 터진 틈 하나만 속이 벌겋다
    part.weather = grime({ soot: [-0.2, 0.3], rust: 0.25, wear: 0.6 })
    part.use(hollow(colors)).cast(
      [
        { y: -0.2, x: -0.05, rx: 0.12, rz: 0.13 },
        { y: 0.04, x: 0.0, rx: 0.14, rz: 0.13 },
        { y: 0.28, x: 0.0, rx: 0.14, rz: 0.13 },
        { y: 0.38, x: -0.03, rx: 0.08, rz: 0.08 },
      ],
      rng,
      { sides: 8, lumps: 0.06, openBottom: true },
    )
    part.use(charred(colors, 1.15))
    bark(part, rng, {
      hoops: [
        { y: -0.16, x: -0.04, rx: 0.13, rz: 0.14 },
        { y: 0.06, x: 0.0, rx: 0.16, rz: 0.15 },
        { y: 0.32, x: 0.0, rx: 0.15, rz: 0.14 },
      ],
      ...{ columns: 5, from: 0.42, to: 5.9, out: [0.01, 0.045], gap: 0.05 },
    })
    // 갈라져 선 결. 앞뒤로 높이가 달라 귀나 뿔로 읽히지 않는다
    for (const [x, z, high, lean] of [
      [-0.09, 0.02, 0.56, -0.05],
      [-0.03, -0.09, 0.45, -0.02],
      [0.06, 0.08, 0.4, 0.02],
      [0.09, -0.05, 0.34, 0.04],
      [-0.1, 0.1, 0.38, -0.06],
    ]) {
      part.spike([x, 0.22, z], [x + lean, high, z * 1.1], 0.075, 4)
    }
    part.use(crackOf(colors))
    part.crack(
      [
        [0.6, 0.3, 0.03],
        [0.6, 0.12, -0.012],
        [0.6, -0.08, 0.012],
      ],
      [-1, 0, 0],
      0.05,
      rng,
    )
  },
  /** 마디진 가지 같은 위팔. 길이 0.62 */
  charUpperArm({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.6, 0.1], rust: 0.3, wear: 0.5 })
    part.use(charred(colors)).cast(
      [
        { y: -0.64, x: 0.0, rx: 0.085, rz: 0.08 },
        { y: -0.46, x: 0.03, rx: 0.062, rz: 0.06 },
        { y: -0.28, x: 0.02, z: 0.02, rx: 0.085, rz: 0.08, tone: 1.1 },
        { y: -0.12, x: -0.01, rx: 0.075, rz: 0.08 },
        { y: 0.08, rx: 0.11, rz: 0.11 },
      ],
      rng,
      { sides: 7, lumps: 0.16 },
    )
    bark(part, rng, {
      hoops: [
        { y: -0.36, x: 0.02, rx: 0.075, rz: 0.075 },
        { y: -0.14, rx: 0.09, rz: 0.09 },
        { y: 0.08, rx: 0.11, rz: 0.11 },
      ],
      ...{ columns: 4, out: [0.02, 0.05], gap: 0.07 },
    })
    part.spike([-0.04, -0.3, 0], [-0.17, -0.2, 0.05], 0.035, 3)
  },
  /** 팔꿈치가 뒤로 솟고 손목으로 갈수록 굵게 갈라진 아래팔. 길이 0.60 */
  charForearm({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.1, -0.5], rust: 0.3, wear: 0.5 })
    part.use(charred(colors)).cast(
      [
        { y: -0.62, x: 0.0, rx: 0.06, rz: 0.075 },
        { y: -0.44, x: 0.02, rx: 0.095, rz: 0.1, tone: 1.1 },
        { y: -0.24, x: 0.02, rx: 0.07, rz: 0.07 },
        { y: -0.06, x: -0.02, rx: 0.09, rz: 0.085 },
        { y: 0.05, x: -0.03, rx: 0.075, rz: 0.07 },
      ],
      rng,
      { sides: 7, lumps: 0.16 },
    )
    part.spike([-0.04, 0.0, 0], [-0.2, 0.13, 0.0], 0.05, 4)
    bark(part, rng, {
      hoops: [
        { y: -0.56, x: 0.0, rx: 0.075, rz: 0.085 },
        { y: -0.38, x: 0.02, rx: 0.1, rz: 0.1 },
        { y: -0.16, x: 0.0, rx: 0.075, rz: 0.075 },
      ],
      ...{ columns: 4, out: [0.02, 0.05], gap: 0.07 },
    })
  },
  charHand({ part, colors, rng }: Workshop) {
    // 갈퀴손. 마디에서 한 번 꺾인 긴 손가락 넷과 엄지. 길이 0.42
    part.weather = grime({ soot: [0.1, -0.35], rust: 0.2, wear: 0.6 })
    part.use(charred(colors)).cast(
      [
        { y: -0.14, rx: 0.045, rz: 0.105 },
        { y: -0.05, rx: 0.062, rz: 0.095 },
        { y: 0.04, rx: 0.055, rz: 0.065 },
      ],
      rng,
      { sides: 7, lumps: 0.1, openTop: true },
    )
    for (const [z, long, splay] of [
      [-0.085, 0.25, -0.075],
      [-0.03, 0.31, -0.025],
      [0.03, 0.29, 0.03],
      [0.085, 0.23, 0.085],
    ]) {
      const knee: Point = [0.05, -0.12 - 0.5 * long, z + 0.6 * splay]
      const tip: Point = [0.115, -0.12 - long, z + 0.7 * splay]
      if (part.detail === 'shell') {
        part.spike([0, -0.1, z], tip, 0.032, 3)
        continue
      }
      beam(part, [-0.005, -0.1, z], knee, 0.026, 0.021)
      part.spike(knee, tip, 0.03, 4, 1.1)
    }
    part.spike([0.03, -0.03, -0.06], [0.15, -0.2, -0.11], 0.034, 4)
  },
  /** 끌리는 자락의 위 폭. 길이 1.26 */
  charTrain({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.0, -1.2], rust: 0.2, wear: 0.2 })
    const under = hollow(colors)
    sheet(part, rng, ashen(colors, 0.45), under, {
      ...{ top: 0.12, low: -1.3, spread: [0.22, 0.5], columns: 9, folds: 3 },
      ...{ depth: 0.05, arch: 0.1, off: 0.05, rag: [0, 0.2] },
    })
    sheet(part, rng, ashen(colors, 0.18), under, {
      ...{ top: 0.16, low: -0.66, spread: [0.24, 0.42], columns: 7, folds: 2.5 },
      ...{ depth: 0.045, arch: 0.1, off: 0.13, rag: [0, 0.4] },
    })
  },
  /** 아래 폭. 길이 1.34. 끝은 폭 0.3의 갈래로 뜯겼다 */
  charTail({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.1, -0.8], rust: 0.12, wear: 0.1 })
    sheet(part, rng, ashen(colors, 0.68), hollow(colors), {
      ...{ top: 0.14, low: -1.12, spread: [0.42, 0.64], columns: 10, folds: 3.5 },
      ...{ depth: 0.06, arch: 0.07, off: 0.03, rag: [0, 0.34] },
    })
  },
  /** 바닥에 끌리는 끝. 재가 부스러져 갈래로 흩어진다. 발의 뼈에서 −x로 눕는다 */
  charShred({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.6, 0.2], axis: 0, rust: 0.1, wear: 0 })
    part.at([0.3, 0, 0], [0, Math.PI / 2, 0], () => {
      sheet(part, rng, ashen(colors, 0.9), hollow(colors), {
        ...{ top: 0, low: -0.5, spread: [0.56, 0.72], columns: 8, folds: 2.5 },
        ...{ depth: 0.035, arch: 0.05, off: 0.0, rag: [0, 0.62] },
      })
    })
  },
  charPlate({ part, colors, rng }: Workshop) {
    // 외피판. 가운데가 원점이고 겉이 +x다. 두꺼운 껍질 한 장이 다시 네모나게 갈라졌다
    // 재가 굳어 붙어 몸보다 밝고 빛을 고르게 받는다. 몇 장이 남았는지 멀리서도 보인다
    const face: Finish = { color: times(colors.shell, 0.42), rough: 0.82, smooth: 0.2 }
    const rim: Finish = { color: times(colors.shell, 0.1), rough: 0.6 }
    const count = 9
    const rough = Array.from({ length: count }, () => nextFloat(rng))
    const loop = (k: number, x: number) =>
      Array.from({ length: count }, (_, i): Point => {
        const a = ((i + 0.5) / count) * TAU
        const y = 0.4 * k * Math.cos(a) * (0.94 + 0.12 * rough[i])
        const z = 0.31 * k * Math.sin(a) * (0.9 + 0.2 * rough[i])
        return [x - z * z * 2.2 - y * y * 0.7, y, z]
      })
    const [back, edge, front] = [loop(1, -0.06), loop(1, 0.0), loop(0.9, 0.025)]
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count
      const middle = add(back[i], back[j])
      part.use(rim)
      faceToward(part, [back[i], back[j], edge[j], edge[i]], [0, middle[1], middle[2]], 1.4)
      faceToward(part, [edge[i], edge[j], front[j], front[i]], [1, middle[1], middle[2]], 1.8)
    }
    faceToward(part, front, [1, 0, 0], 1)
    faceToward(part, back, [-1, 0, 0], 0.8)
    // 갈라진 조각들. 가운데가 두껍고 가장자리 둘은 떨어져 나갔다
    part.use(face)
    const [ys, zs] = [
      [-0.35, -0.13, 0.12, 0.35],
      [-0.27, -0.09, 0.1, 0.27],
    ]
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 3; column++) {
        const tone = 0.8 + 0.4 * nextFloat(rng)
        const lift = 0.05 + 0.045 * nextFloat(rng)
        if (row === 0 && column === 2) continue
        const slope = 0.05 * (row - 1)
        const spot = (high: number, right: number, out: number, inset: number): Point => {
          const corner = row !== 1 && column !== 1 ? 0.8 : 1
          const y = (ys[row + high] + (high ? -inset : inset)) * corner
          const z =
            (zs[column + right] + (right ? -inset : inset) + slope * (high ? 1 : -1)) * corner
          return [out - z * z * 2.2 - y * y * 0.7, y, z]
        }
        const ring = (out: number, inset: number) => [
          spot(0, 0, out, inset),
          spot(1, 0, out, inset),
          spot(1, 1, out, inset),
          spot(0, 1, out, inset),
        ]
        const [low, top] = [ring(0.01, 0.012), ring(lift, 0.03)]
        faceToward(part, top, [1, 0, 0], tone)
        if (part.detail === 'shell') continue
        for (let k = 0; k < 4; k++) {
          const next = (k + 1) % 4
          const middle = add(low[k], low[next])
          const away: Point = [
            0.3,
            middle[1] - ys[row] - ys[row + 1],
            middle[2] - zs[column] - zs[column + 1],
          ]
          faceToward(
            part,
            [low[k], low[next], top[next], top[k]],
            away,
            tone * (k === 1 ? 1.35 : 0.7),
          )
        }
      }
    }
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
