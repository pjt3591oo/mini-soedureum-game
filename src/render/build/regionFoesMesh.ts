// 지역의 적을 빚는 도구(때, 그릇, 막대, 판, 자락, 사슬)와, 비틀쇠에 붙는 지역의 조각(04의 10.7절).
// 열 종의 몸은 regionBeastsMesh.ts와 regionFolkMesh.ts에 있다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { hull } from './delveFoesMesh.ts'
import { crackOf, crust, scorched, times } from './finishes.ts'
import { faceNormal, type Point } from './meshBuilder.ts'
import type { Finish, PartBuilder, Weather } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

type Rgb = readonly [r: number, g: number, b: number]

/** 새 적의 겉칠. 값은 materials/palette.ts가 준다 */
export interface FoePaints {
  mud: Rgb
  moss: Rgb
  reed: Rgb
  hat: Rgb
  char: Rgb
  log: Rgb
  bark: Rgb
  crab: Rgb
  copper: Rgb
  patina: Rgb
  frost: Rgb
  ice: Rgb
  sail: Rgb
  dye: Rgb
  cast: Rgb
  blued: Rgb
  /** 가라앉은 거리: 그을은 외투, 도가니 흙, 어두운 종의 청동, 묻은 재, 굳은 쇳물 */
  coat: Rgb
  clay: Rgb
  bronze: Rgb
  ash: Rgb
  slag: Rgb
  /** 지역에 하나씩 사는 다섯 종: 거머리의 기름과 찌꺼기, 고드름등의 언 가죽, 벌의 녹 */
  oil: Rgb
  sludge: Rgb
  hoar: Rgb
  crust: Rgb
}

export interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

export interface Loop {
  y: number
  x?: number
  z?: number
  rx: number
  rz: number
  finish: Finish
  tone?: number
  /** 성긴 껍데기에서는 건너뛴다 */
  fine?: boolean
}

export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
const ramp = (low: number, high: number, v: number): number => {
  const t = Math.min(Math.max((v - low) / (high - low), 0), 1)
  return t * t * (3 - 2 * t)
}
/** 자리로만 정해지는 부드러운 얼룩 0~1. 이웃한 면이 같은 꼭짓점에서 같은 값을 갖는다 */
function blot([x, y, z]: Point, scale: number, seed: number): number {
  const p = [x * scale + seed * 17.3, y * scale + seed * 5.1, z * scale - seed * 9.7]
  const [i, f] = [p.map(Math.floor), p.map((v) => ramp(0, 1, v - Math.floor(v)))]
  const corner = (k: number) => {
    const [a, b, c] = [i[0] + (k & 1), i[1] + ((k >> 1) & 1), i[2] + (k >> 2)]
    const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453
    return v - Math.floor(v)
  }
  let sum = 0
  for (let k = 0; k < 8; k++) {
    const weight = (n: number, on: number) => (on ? f[n] : 1 - f[n])
    sum += corner(k) * weight(0, k & 1) * weight(1, (k >> 1) & 1) * weight(2, k >> 2)
  }
  return sum
}
const SOOT: Rgb = [0.016, 0.015, 0.016]
export const RUST: Rgb = [0.1, 0.047, 0.026]
const WORN: Rgb = [0.25, 0.25, 0.25]
interface Grime {
  /** 그을음이 짙은 끝과 옅은 끝. 파트의 `axis`(0 x, 1 y) 자리다 */
  soot?: readonly [dark: number, clear: number]
  axis?: 0 | 1
  /** 녹이 번진 몫 0~1 */
  rust?: number
  /** 모서리가 닳아 쇠가 드러난 몫 0~1 */
  wear?: number
  /** 얼룩으로만 앉는 다른 색 */
  patch?: { color: Rgb; share: number }
}
/** 그을음, 녹, 닳은 모서리를 겹친 때(04의 10.7절). 한 덩이가 한 색으로 보이지 않게 한다 */
export function grime(options: Grime): Weather {
  const { soot = [-0.4, 0.4], axis = 1, rust = 0.5, wear = 0.3, patch } = options
  return (at, finish, isEdge) => {
    let color = finish.color as Rgb
    color = mix(color, RUST, rust * ramp(0.45, 0.75, blot(at, 7, 1)))
    if (patch) {
      const edge = 1 - patch.share
      color = mix(color, patch.color, ramp(edge - 0.06, edge + 0.06, blot(at, 5, 2)))
    }
    if (isEdge) color = mix(color, WORN, wear * ramp(0.5, 0.8, blot(at, 11, 3)))
    const low = ramp(soot[1], soot[0], at[axis])
    color = mix(color, SOOT, 0.72 * low * (0.6 + 0.5 * blot(at, 6, 4)))
    const tone = (0.62 + 0.62 * blot(at, 9, 5)) * (isEdge ? 1.1 : 0.84)
    return { color, tone }
  }
}

const mottle = (rng: RngState) => Array.from({ length: 11 }, () => 0.72 + 0.5 * nextFloat(rng))
export const matte = (color: Rgb, rough = 0.85, edge?: number): Finish => ({ color, rough, edge })

/** 타원의 고리를 아래에서 위로 이은 그릇. 네 방향의 끝점은 변의 수가 줄어도 그대로다 */
export function vat(part: PartBuilder, full: number, loops: readonly Loop[], rng: RngState): void {
  const tones = mottle(rng)
  const sides = part.detail === 'full' ? full : Math.max(full - 4, full > 8 ? 8 : 4)
  const shown = part.detail === 'shell' ? loops.filter(({ fine }) => !fine) : loops
  const at = ({ y, x = 0, z = 0, rx, rz }: Loop, i: number): Point => {
    const angle = (i / sides) * 2 * Math.PI
    return [x + rx * Math.cos(angle), y, z + rz * Math.sin(angle)]
  }
  const cap = (loop: Loop, isTop: boolean) => {
    const points = Array.from({ length: sides }, (_, i) => at(loop, i))
    part.use(loop.finish).face(isTop ? points.reverse() : points, isTop ? 1 : 0.6)
  }
  cap(shown[0], false)
  for (let k = 0; k + 1 < shown.length; k++) {
    const [a, b] = [shown[k], shown[k + 1]]
    part.use(a.finish)
    for (let i = 0; i < sides; i++) {
      const tone = (a.tone ?? 1) * tones[(i * 5 + k * 3) % tones.length]
      part.face([at(a, i), at(b, i), at(b, i + 1), at(a, i + 1)], tone)
    }
  }
  cap(shown[shown.length - 1], true)
}

/** 두 점을 잇는 네모난 막대. 가는 것은 모서리를 깎지 않아 삼각형이 열둘이다 */
export function beam(
  part: PartBuilder,
  from: Point,
  to: Point,
  r0: number,
  r1 = r0,
  tone = 1,
): void {
  const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  const flat = Math.hypot(dx, dz)
  const long = Math.hypot(flat, dy)
  part.at(from, [Math.atan2(dz, dx), Math.atan2(flat, dy), 0], () => {
    if (Math.max(r0, r1) > 0.075) {
      hull(
        part,
        [
          { y: 0, hx: r0, hz: r0, cut: 0.3 * r0 },
          { y: long, hx: r1, hz: r1, cut: 0.3 * r1 },
        ],
        tone,
      )
      return
    }
    const loop = (y: number, r: number): Point[] => [
      [r, y, -r],
      [r, y, r],
      [-r, y, r],
      [-r, y, -r],
    ]
    const [low, high] = [loop(0, r0), loop(long, r1)]
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      part.face([low[i], high[i], high[j], low[j]], tone * (i % 2 ? 1 : 1.12))
    }
    part.face([...high].reverse(), tone)
    part.face(low, tone * 0.8)
  })
}
/** 볼록한 판. `outline`을 `push`만큼 두껍게 한다. 감는 쪽은 스스로 맞춘다 */
export function plate(
  part: PartBuilder,
  outline: readonly Point[],
  push: Point,
  tone = 1,
  edge = 1.25,
): void {
  const n = faceNormal(outline)
  if (!n) return
  const isFront = n[0] * push[0] + n[1] * push[1] + n[2] * push[2] > 0
  const low = isFront ? outline : [...outline].reverse()
  const top = low.map(([x, y, z]): Point => [x + push[0], y + push[1], z + push[2]])
  part.face(top, tone)
  part.face([...low].reverse(), tone * 0.6)
  low.forEach((_, i) => {
    const j = (i + 1) % low.length
    part.face([low[i], low[j], top[j], top[i]], tone * edge)
  })
}

export interface FringeOptions {
  y: number
  x?: number
  z?: number
  rx: number
  rz: number
  /** 갈래의 수와 길이의 범위(m), 끝이 벌어진 폭(m) */
  count: number
  drop: readonly [min: number, max: number]
  out: number
  /** 두르는 각(라디안). 0이 앞이고 오른쪽으로 돈다 */
  from?: number
  to?: number
  /** 끝의 폭. 뿌리의 폭에 견준 비율이다 */
  blunt?: number
  tone?: number
}
/** 몸을 두른 해진 자락. 갈래마다 속이 찬 쐐기라 어느 쪽에서도 보인다. 성긴 껍데기는 두 갈래를 하나로 묶는다 */
export function fringe(part: PartBuilder, rng: RngState, options: FringeOptions): void {
  const { y, x = 0, z = 0, rx, rz, count, drop, out } = options
  const { from = 0, to = 2 * Math.PI, blunt = 0.5, tone = 1 } = options
  const at = (angle: number, grow: number, h: number): Point => [
    x + (rx + grow) * Math.cos(angle),
    h,
    z + (rz + grow) * Math.sin(angle),
  ]
  const bits = Array.from({ length: count }, () => ({
    long: drop[0] + (drop[1] - drop[0]) * nextFloat(rng),
    lean: 0.5 * (nextFloat(rng) - 0.5),
    tone: tone * (0.72 + 0.5 * nextFloat(rng)),
  }))
  const each = part.detail === 'shell' ? 2 : 1
  const wide = (to - from) / count
  for (let i = 0; i < count; i += each) {
    const next = bits[Math.min(i + each - 1, count - 1)]
    const own = bits[i].long >= next.long ? bits[i] : next
    const span = Math.min(each, count - i)
    const [a, b] = [from + wide * (i - 0.14), from + wide * (i + span + 0.14)]
    const middle = (a + b) / 2 + own.lean * wide
    const half = (blunt * (b - a)) / 2
    const [p, q] = [at(a, 0, y), at(b, 0, y)]
    const [c, d] = [at(middle - half, out, y - own.long), at(middle + half, out, y - own.long)]
    const root = at((a + b) / 2, -0.06, y)
    part.face([p, q, d, c], own.tone)
    part.face([c, d, root], own.tone * 0.4)
    part.face([p, c, root], own.tone * 0.6)
    part.face([q, root, d], own.tone * 0.6)
    part.face([p, root, q], own.tone)
  }
}

/** 사슬. 굵은 고리와 가는 고리가 번갈아 온다. `sag`만큼 가운데가 처진다 */
export function links(
  part: PartBuilder,
  from: Point,
  to: Point,
  count: number,
  r: number,
  sag = 0,
): void {
  const n = part.detail === 'full' ? count : Math.max(Math.ceil(count / 2), sag > 0 ? 2 : 1)
  const spot = (t: number): Point => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t - 4 * sag * t * (1 - t),
    from[2] + (to[2] - from[2]) * t,
  ]
  for (let i = 0; i < n; i++) {
    const thick = n === count && i % 2 ? 0.55 * r : r
    beam(part, spot(i / n), spot((i + 1) / n), thick, thick, i % 2 ? 0.8 : 1.15)
  }
}
export const isFull = (part: PartBuilder) => part.detail === 'full'

export const REGION_FOE_SHAPES = {
  // ── 비틀쇠의 지역 조각 ───────────────────────────
  // 등의 혹이 놓이는 자리(가슴의 [−0.12, 0.38, 0.03])가 원점이다. 혹 대신 붙는다
  /** 못골: 물에서 건져 올린 등. 물풀이 어깨에서 허리까지 걸렸다 */
  regionWeed({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.25], rust: 0.5, wear: 0.2 })
    const { moss, mud } = colors.foes
    lump(part, colors, rng)
    part.use(matte(times(moss, 1.15), 0.9))
    part.curtain(rng, {
      ...{ y: 0.14, x: 0, z: -0.1, rx: 0.2, rz: 0.24, teeth: 6, drop: [0.42, 0.66], out: 0.05 },
      gap: 0.15,
    })
    part.use(matte(times(mud, 1.5), 0.9))
    part.spike([-0.05, 0.12, 0.08], [-0.2, 0.3, 0.2], 0.03, 3)
    part.spike([-0.08, 0.12, -0.02], [-0.26, 0.32, 0.04], 0.03, 3)
  },
  /** 숯막 숲: 등에 박힌 타다 만 말뚝 셋. 끝이 아직 벌겋다 */
  regionStake({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.25], rust: 0.5, wear: 0.2 })
    lump(part, colors, rng)
    for (const [from, to] of [
      [
        [-0.08, 0.0, -0.18],
        [-0.4, 0.52, -0.34],
      ],
      [
        [-0.1, 0.0, 0.04],
        [-0.5, 0.36, 0.1],
      ],
      [
        [-0.04, 0.06, 0.14],
        [-0.2, 0.46, 0.34],
      ],
    ] as const) {
      const mid = [0, 1, 2].map((k) => from[k] + 0.72 * (to[k] - from[k])) as unknown as Point
      part.use(matte(times(colors.foes.char, 1.4), 0.9, 1.5))
      beam(part, from, mid, 0.07, 0.055)
      part.use(crackOf(colors))
      beam(part, mid, to, 0.058, 0.025)
    }
  },
  /** 찌끼벌: 넓적하게 굳은 찌끼 판 둘을 지붕처럼 졌다 */
  regionSlab({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.25], rust: 0.5, wear: 0.2 })
    const { crab } = colors.foes
    lump(part, colors, rng)
    for (const [at, turn, wide] of [
      [[-0.16, 0.12, 0.2], [0.2, -0.5, 0.45], 0.27],
      [[-0.14, 0.2, -0.2], [-0.2, -0.45, -0.4], 0.31],
    ] as const) {
      part.at(at, turn, () => {
        part.use(crackOf(colors))
        hull(part, [
          { y: -0.05, hx: wide * 0.85, hz: wide * 0.85, cut: 0.14 },
          { y: 0, hx: wide * 0.85, hz: wide * 0.85, cut: 0.14 },
        ])
        part.use(matte(times(crab, 0.7), 0.85, 1.4))
        hull(part, [
          { y: 0, hx: wide, hz: wide, cut: 0.14 },
          { y: 0.09, hx: wide * 0.9, hz: wide * 0.9, cut: 0.14 },
        ])
      })
    }
  },
  /** 식은 능선: 등을 뚫고 자란 서릿발 */
  regionRime({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.25], rust: 0.5, wear: 0.2 })
    const { ice } = colors.foes
    lump(part, colors, rng)
    part.use(matte(ice, 0.4))
    for (const [from, to, r] of [
      [[-0.06, 0.08, -0.2], [-0.24, 0.66, -0.36], 0.09],
      [[-0.1, 0.06, -0.04], [-0.44, 0.52, -0.02], 0.1],
      [[-0.06, 0.06, 0.12], [-0.24, 0.42, 0.34], 0.08],
      [[-0.16, -0.06, 0.04], [-0.54, 0.12, 0.16], 0.07],
      [[0.02, 0.12, -0.3], [0.04, 0.44, -0.56], 0.07],
    ] as const) {
      part.spike(from, to, r, 4, 1.1)
    }
  },
  /** 대주조당: 덜 떼어 낸 네모난 거푸집 틀을 등에 졌다 */
  regionMold({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.25], rust: 0.5, wear: 0.2 })
    const iron = matte(times(colors.foes.cast, 0.95), 0.5, 1.5)
    lump(part, colors, rng)
    part.use(iron)
    const [w, h] = [0.34, 0.3]
    beam(part, [-0.3, h, -w], [-0.3, h, w], 0.055)
    beam(part, [-0.26, -h, -w], [-0.26, -h, w], 0.055)
    beam(part, [-0.26, -h, -w], [-0.3, h, -w], 0.055)
    beam(part, [-0.26, -h, w], [-0.3, h, w], 0.055)
    part.use(matte(times(colors.foes.cast, 0.4), 0.6))
    hull(part, [
      { y: -h, x: -0.22, hx: 0.04, hz: w, cut: 0.01 },
      { y: h, x: -0.25, hx: 0.04, hz: w, cut: 0.01 },
    ])
  },
}
/** 지역 조각 밑의 굽은 등. 색은 인스턴스가 준다 */
export function lump(part: PartBuilder, colors: PartPalette, rng: RngState): void {
  part.use({ ...crust(colors), color: null }).cast(
    [
      { y: -0.2, x: 0.02, z: -0.02, rx: 0.22, rz: 0.27 },
      { y: -0.02, x: -0.01, z: -0.06, rx: 0.25, rz: 0.27 },
      { y: 0.13, x: 0, z: -0.15, rx: 0.15, rz: 0.16 },
    ],
    rng,
    { sides: 8, lumps: 0.06, openBottom: true },
  )
  part.use(scorched(colors))
}
