// 들판의 풀과 나무(04의 9.7절). 잎 한 장이 삼각형 한둘인 성긴 메시다. 치수는 m이고 밑동이 원점이다.
// 색은 두 벌로 나뉜다: 정점의 명암과, 자리마다 다른 바탕색(world/flora.ts)을 얼마나 받는가.
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat, type RngState } from '../../shared/rng.ts'
import { faceNormal, type Point } from './meshBuilder.ts'

export const FLORA_KINDS = [
  ...(['tuft', 'tallTuft', 'wisp', 'reed', 'fern', 'bellStalk', 'shroom', 'bush'] as const),
  ...(['moss', 'pebble', 'twigs', 'log', 'bigReed', 'leafTree', 'bareTree', 'boulder'] as const),
] as const
export type FloraKind = (typeof FLORA_KINDS)[number]

/** 사람보다 크거나 몸을 가리는 것. 걸을 수 없는 자리에만 서고 가림 구멍이 뚫린다 */
export const TALL_FLORA: ReadonlySet<FloraKind> = new Set([
  ...(['bigReed', 'leafTree', 'bareTree', 'boulder'] as const),
])

export interface FloraMesh {
  position: Float32Array
  /** 정규화 8비트 넷. 넷째는 바람과 발에 휘는 정도 0~1이다 */
  normal: Int8Array
  /** `sqrt(명암)` 셋과, 자리의 바탕색을 받는 정도 0~1. 정규화 8비트 */
  color: Uint8Array
}

type Shade = readonly [r: number, g: number, b: number]
const GRAY: Shade = [1, 1, 1]
/** 바탕색을 받지 않는 부분의 알베도 */
const STEM: Shade = [0.1, 0.09, 0.065]
const BARK: Shade = [0.075, 0.066, 0.06]
const ROCK: Shade = [0.1, 0.098, 0.095]
const BELL: Shade = [0.24, 0.23, 0.25]
const CAP: Shade = [0.23, 0.18, 0.13]
const GILL: Shade = [0.19, 0.17, 0.14]
const PLUME: Shade = [0.36, 0.31, 0.21]
/** 부들의 이삭 */
const SPIKE: Shade = [0.07, 0.042, 0.026]

const add = (a: Point, b: Point, k = 1): Point => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
]
const unit = ([x, y, z]: Point): Point => {
  const length = Math.hypot(x, y, z) || 1
  return [x / length, y / length, z / length]
}
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

class Sprig {
  private readonly positions: number[] = []
  private readonly normals: number[] = []
  private readonly colors: number[] = []
  private readonly rng: RngState

  constructor(name: string) {
    this.rng = createRng(hash('floraMesh', name))
  }

  between(low: number, high: number): number {
    return low + (high - low) * nextFloat(this.rng)
  }

  /** `tones`와 `bends`는 점마다 준다. `normal`이 없으면 면의 법선이다 */
  triangle(
    points: readonly [Point, Point, Point],
    shade: Shade,
    tint: number,
    tones: readonly [number, number, number],
    bends: readonly [number, number, number],
    normal?: Point,
  ): void {
    const n = normal ?? faceNormal(points)
    if (!n) return
    points.forEach((point, i) => {
      this.positions.push(...point)
      this.normals.push(...n.map((c) => Math.round(127 * c)), Math.round(127 * bends[i]))
      this.colors.push(
        ...shade.map((c) => Math.round(255 * Math.sqrt(Math.min(Math.max(c * tones[i], 0), 1)))),
        Math.round(255 * tint),
      )
    })
  }

  /** 끝으로 갈수록 휘고 가늘어지는 잎. 밑동은 어둡고 끝은 밝다 */
  blade(
    root: Point,
    angle: number,
    height: number,
    lean: number,
    width: number,
    { shade = GRAY, tint = 1, tone = 1, most = 1 } = {},
  ): void {
    const out: Point = [Math.cos(angle), 0, Math.sin(angle)]
    const turn = angle + this.between(0.9, 2.2)
    const wide: Point = [(Math.cos(turn) * width) / 2, 0, (Math.sin(turn) * width) / 2]
    const mid = add(add(root, [0, 0.58 * height, 0]), out, 0.32 * lean)
    const tip = add(add(root, [0, height, 0]), out, lean)
    const [a, b] = [add(root, wide, -1), add(root, wide)]
    const [c, d] = [add(mid, wide, 0.8), add(mid, wide, -0.8)]
    // 잎은 얇아 빛이 비친다. 면이 아니라 다발이 보는 쪽으로 빛을 받는다
    const normal = unit([0.55 * out[0], 1, 0.55 * out[2]])
    const [low, middle, high] = [0.36 * tone, 0.9 * tone, 1.65 * tone]
    this.triangle([a, b, c], shade, tint, [low, low, middle], [0, 0, 0.34 * most], normal)
    this.triangle(
      [a, c, d],
      shade,
      tint,
      [low, middle, middle],
      [0, 0.34 * most, 0.34 * most],
      normal,
    )
    this.triangle(
      [d, c, tip],
      shade,
      tint,
      [middle, middle, high],
      [0.34 * most, 0.34 * most, most],
      normal,
    )
  }

  /** 한 포기 */
  tuft(count: number, spread: number, heights: readonly [number, number], width: number): void {
    for (let i = 0; i < count; i++) {
      const angle = i * 2.39996 + this.between(-0.4, 0.4)
      const away = spread * Math.sqrt((i + 0.5) / count)
      const height = this.between(...heights) * (1 - 0.3 * (away / spread))
      this.blade(
        [away * Math.cos(angle), 0, away * Math.sin(angle)],
        ...([
          angle,
          height,
          height * this.between(0.15, 0.6),
          width * this.between(0.8, 1.2),
        ] as const),
        { tone: this.between(0.72, 1.22) },
      )
    }
  }

  /** 두 점을 잇는 가는 기둥 */
  stick(
    from: Point,
    to: Point,
    radii: readonly [number, number],
    shade: Shade,
    { sides = 3, tint = 0, tone = 1, bends = [0, 0] as readonly [number, number] } = {},
  ): void {
    const along = unit(add(to, from, -1))
    const side = unit(cross(along, Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]))
    const other = cross(along, side)
    const at = (base: Point, radius: number, k: number): Point => {
      const angle = (k / sides) * 2 * Math.PI
      return add(add(base, side, radius * Math.cos(angle)), other, radius * Math.sin(angle))
    }
    for (let k = 0; k < sides; k++) {
      const [a, b] = [at(from, radii[0], k), at(from, radii[0], k + 1)]
      const [c, d] = [at(to, radii[1], k + 1), at(to, radii[1], k)]
      const middle = ((k + 0.5) / sides) * 2 * Math.PI
      const normal = unit(add(add([0, 0, 0], side, Math.cos(middle)), other, Math.sin(middle)))
      const [low, high] = bends
      this.triangle([a, b, c], shade, tint, [tone, tone, tone], [low, low, high], normal)
      if (radii[1] > 0) {
        this.triangle([a, c, d], shade, tint, [tone, tone, tone], [low, high, high], normal)
      }
    }
  }

  /** 마름모 잎. `center`는 잎 뭉치의 가운데라 그 바깥을 보고 빛을 받는다 */
  leaf(at: Point, center: Point, size: number, tone: number, bend: number): void {
    const along = unit([this.between(-1, 1), this.between(-0.9, 0.35), this.between(-1, 1)])
    const wide = unit(cross(along, [this.between(-1, 1), 1, this.between(-1, 1)]))
    const [tip, back] = [add(at, along, size), add(at, along, -size)]
    const [left, right] = [add(at, wide, 0.45 * size), add(at, wide, -0.45 * size)]
    const outward = unit(add(add(at, center, -1), [0, 0.25 * size, 0]))
    const bends = [bend, bend, bend] as const
    this.triangle([back, left, tip], GRAY, 1, [0.7 * tone, tone, 1.2 * tone], bends, outward)
    this.triangle([back, tip, right], GRAY, 1, [0.7 * tone, 1.2 * tone, tone], bends, outward)
  }

  /** 잎 뭉치. 아래쪽 잎은 그늘져 어둡다 */
  clump(center: Point, radii: Point, count: number, size: number, bend: number): void {
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count
      const angle = i * 2.39996 + this.between(-0.5, 0.5)
      const flat = Math.sqrt(1 - y * y)
      const deep = this.between(0.62, 1)
      const at: Point = [
        center[0] + radii[0] * flat * Math.cos(angle) * deep,
        center[1] + radii[1] * y * deep,
        center[2] + radii[2] * flat * Math.sin(angle) * deep,
      ]
      const tone = (0.62 + 0.42 * (0.5 + 0.5 * y)) * this.between(0.8, 1.25)
      this.leaf(
        at,
        center,
        size * this.between(0.75, 1.25),
        tone,
        bend * Math.min(Math.max(at[1] - size, 0) / 0.15, 1),
      )
    }
  }

  /** 모난 돌. 위쪽에는 이끼(바탕색)가 앉는다 */
  rock(center: Point, size: Point, mossy: number): void {
    const rings = [
      { y: -0.2, r: 0.86, n: 6 },
      { y: 0.38, r: 1, n: 6 },
      { y: 0.8, r: 0.62, n: 6 },
    ]
    const turn = this.between(0, 6)
    const grid = rings.map(({ y, r, n }, j) =>
      Array.from({ length: n }, (_, i): Point => {
        const angle = turn + ((i + 0.5 * (j % 2)) / n) * 2 * Math.PI
        const away = r * this.between(0.8, 1.12)
        return [
          center[0] + size[0] * away * Math.cos(angle),
          center[1] + size[1] * (y + this.between(-0.08, 0.08)),
          center[2] + size[2] * away * Math.sin(angle),
        ]
      }),
    )
    const top: Point = add(center, [0.1 * size[0], size[1] * this.between(0.92, 1.05), 0])
    const push = (points: readonly [Point, Point, Point]) => {
      const normal = faceNormal(points)
      if (!normal) return
      // 안을 보면 뒤집는다
      const middle = add(add(points[0], points[1]), points[2])
      const away = add([middle[0] / 3, middle[1] / 3, middle[2] / 3], center, -1)
      const facing = away[0] * normal[0] + away[1] * normal[1] + away[2] * normal[2]
      const out: Point = facing < 0 ? [-normal[0], -normal[1], -normal[2]] : normal
      const green = mossy * Math.min(Math.max((out[1] - 0.45) / 0.4, 0), 1)
      const tone = this.between(0.82, 1.15)
      const shade = ROCK.map((c) => c * (1 - green) + 0.8 * green) as unknown as Shade
      this.triangle(points, shade, green, [tone, tone, tone], [0, 0, 0], out)
    }
    for (let j = 0; j + 1 < grid.length; j++) {
      const [low, high] = [grid[j], grid[j + 1]]
      for (let i = 0; i < 6; i++) {
        const next = (i + 1) % 6
        push([low[i], high[i], low[next]])
        push([low[next], high[i], high[next]])
      }
    }
    const last = grid[grid.length - 1]
    for (let i = 0; i < 6; i++) push([last[i], top, last[(i + 1) % 6]])
  }

  build(): FloraMesh {
    return {
      position: new Float32Array(this.positions),
      normal: new Int8Array(this.normals),
      color: new Uint8Array(this.colors),
    }
  }
}

const polar = (angle: number, away: number, y: number): Point => [
  away * Math.cos(angle),
  y,
  away * Math.sin(angle),
]

/** 활처럼 휜 줄기 양쪽에 작은 잎이 달린다 */
function fern(sprig: Sprig): void {
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * 2 * Math.PI + sprig.between(-0.3, 0.3)
    const long = sprig.between(0.36, 0.52)
    const high = sprig.between(0.26, 0.4)
    const spine = (t: number) => polar(angle, 0.03 + long * t, high * (1.9 * t - 1.25 * t * t))
    const tone = sprig.between(0.75, 1.15)
    const side: Point = [-Math.sin(angle), 0, Math.cos(angle)]
    const steps = 6
    for (let k = 0; k < steps; k++) {
      const [t, next] = [(k + 0.4) / steps, (k + 1.3) / steps]
      const wide = 0.15 * Math.sin(Math.PI * Math.min(0.2 + 0.8 * t, 1)) + 0.015
      const [from, to] = [spine(t), spine(Math.min(next, 1))]
      for (const sign of [-1, 1]) {
        const tip = add(add(to, side, sign * wide), [0, -0.03, 0])
        sprig.triangle(
          [from, to, tip],
          ...([GRAY, 1, [0.5 * tone, 0.8 * tone, 1.25 * tone], [0.5 * t, 0.7 * t, t]] as const),
          unit([0.3 * Math.cos(angle), 1, 0.3 * Math.sin(angle)]),
        )
      }
    }
  }
}

/** 종처럼 고개 숙인 꽃을 단 대 */
function bellStalk(sprig: Sprig): void {
  sprig.tuft(6, 0.1, [0.12, 0.22], 0.05)
  for (let i = 0; i < 4; i++) {
    const angle = i * 1.7 + sprig.between(-0.3, 0.3)
    const high = sprig.between(0.34, 0.52)
    const root = polar(angle, 0.05, 0)
    const crown = polar(angle, 0.1, high)
    const bow = polar(angle, 0.19, high - 0.015)
    const stem = { tone: 1.3, tint: 0 }
    sprig.stick(root, crown, [0.011, 0.008], STEM, { ...stem, bends: [0, 0.8] })
    sprig.stick(crown, bow, [0.008, 0.006], STEM, { ...stem, bends: [0.8, 0.95] })
    const size = sprig.between(0.034, 0.048)
    const mouth = add(bow, [0, -1.9 * size, 0])
    sprig.stick(mouth, bow, [size, 0.35 * size], BELL, { sides: 5, bends: [1, 0.95] })
  }
}

function shroom(sprig: Sprig): void {
  for (let i = 0; i < 6; i++) {
    const at = polar(i * 2.4 + sprig.between(-0.4, 0.4), 0.05 + 0.045 * i, 0)
    const high = sprig.between(0.07, 0.2) * (i === 0 ? 1.15 : 0.9)
    const wide = high * sprig.between(0.42, 0.62)
    const neck = add(at, [sprig.between(-0.02, 0.02), high, sprig.between(-0.02, 0.02)])
    sprig.stick(at, neck, [0.2 * wide, 0.16 * wide], GILL, { tone: 0.8 })
    const rim = add(neck, [0, -0.12 * wide, 0])
    const dome = add(neck, [0, 0.34 * wide, 0])
    const crown = add(neck, [0, 0.62 * wide, 0])
    sprig.stick(rim, dome, [wide, 0.68 * wide], CAP, { sides: 6, tone: sprig.between(0.8, 1.1) })
    sprig.stick(dome, crown, [0.68 * wide, 0], CAP, { sides: 6, tone: 1.35 })
  }
}

/** 정강이까지 오는 성긴 덤불. 걷는 땅에도 서므로 적의 몸을 가리지 않는다 */
function bush(sprig: Sprig): void {
  for (let i = 0; i < 5; i++) {
    const angle = i * 1.3
    sprig.stick([0, 0, 0], polar(angle, 0.26, 0.17), [0.014, 0.006], STEM, { bends: [0, 0.3] })
  }
  sprig.clump([0, 0.12, 0], [0.42, 0.13, 0.42], 26, 0.095, 0.35)
  sprig.clump([0.24, 0.1, 0.14], [0.24, 0.1, 0.24], 12, 0.085, 0.3)
}

function twigs(sprig: Sprig): void {
  for (let i = 0; i < 3; i++) {
    const angle = sprig.between(0, 6.28)
    const [mid, long] = [polar(i * 2.1, 0.12, 0), sprig.between(0.25, 0.5)]
    const from = add(mid, [-long * Math.cos(angle), 0.02, -long * Math.sin(angle)])
    const to = add(mid, [long * Math.cos(angle), sprig.between(0.03, 0.09), long * Math.sin(angle)])
    sprig.stick(from, to, [0.024, 0.009], BARK, { tone: 1.9 })
    const fork = add(from, add(to, from, -1), 0.55)
    const away = polar(angle + sprig.between(0.5, 0.9), 0.45 * long, 0.07)
    sprig.stick(fork, add(fork, away), [0.013, 0], BARK, { tone: 1.9 })
  }
}

/** 이끼 낀 쓰러진 줄기. 무릎보다 낮다 */
function log(sprig: Sprig): void {
  const [from, to]: Point[] = [
    [-0.85, 0.1, 0.05],
    [0.8, 0.13, -0.08],
  ]
  sprig.stick(from, to, [0.15, 0.11], BARK, { sides: 7, tone: 1.7 })
  sprig.stick(add(from, [-0.001, 0, 0]), add(from, [0.02, 0, 0]), [0, 0.15], PLUME, {
    sides: 7,
    tone: 0.5,
  })
  sprig.stick([0.25, 0.16, 0], [0.5, 0.36, 0.22], [0.045, 0.012], BARK, { sides: 4, tone: 1.8 })
  for (let i = 0; i < 16; i++) {
    const x = sprig.between(-0.8, 0.7)
    sprig.blade(
      [x, 0.2 - 0.02 * x, sprig.between(-0.08, 0.08)],
      sprig.between(0, 6.28),
      0.07,
      0.05,
      0.05,
    )
  }
}

/** 줄기에서 갈라지는 가지. 끝의 자리를 돌려준다 */
function limbs(sprig: Sprig, height: number, count: number, reach: number): Point[] {
  const way = sprig.between(0, 6.28)
  const axis = (t: number): Point => {
    const bow = 0.42 * Math.sin(2.6 * t) * t
    return [bow * Math.cos(way), height * t, bow * Math.sin(way)]
  }
  const thick = (t: number) => 0.2 * (1 - 0.72 * t) + (t === 0 ? 0.1 : 0)
  const steps = [0, 0.1, 0.35, 0.6, 0.82]
  for (let i = 0; i + 1 < steps.length; i++) {
    const [low, high] = [steps[i], steps[i + 1]]
    sprig.stick(axis(low), axis(high), [thick(low), thick(high)], BARK, {
      ...{ sides: 6, tone: 0.9 + 0.5 * low, bends: [0.03 * low, 0.03 * high] as const },
    })
  }
  // 드러난 뿌리
  for (let i = 0; i < 4; i++) {
    const angle = way + i * 1.6
    sprig.stick(polar(angle, 0.12, 0.3), polar(angle + 0.2, 0.52, -0.06), [0.08, 0.02], BARK, {
      sides: 4,
    })
  }
  const ends: Point[] = []
  for (let i = 0; i < count; i++) {
    const t = 0.42 + (0.4 * i) / count
    const angle = way + i * 2.39996
    const from = axis(t)
    const long = reach * (1.15 - 0.65 * ((t - 0.42) / 0.4)) * sprig.between(0.8, 1.15)
    const elbow = add(from, polar(angle, 0.55 * long, 0.3 * long))
    const end = add(elbow, polar(angle + sprig.between(-0.5, 0.5), 0.5 * long, 0.42 * long))
    sprig.stick(from, elbow, [0.55 * thick(t), 0.045], BARK, { sides: 4, bends: [0.03, 0.05] })
    sprig.stick(elbow, end, [0.045, 0.012], BARK, { sides: 3, bends: [0.05, 0.09] })
    ends.push(end)
  }
  const crown = axis(1)
  sprig.stick(axis(0.82), crown, [thick(0.82), 0.012], BARK, { sides: 4, bends: [0.03, 0.09] })
  return [...ends, crown]
}

function leafTree(sprig: Sprig): void {
  const ends = limbs(sprig, 4.7, 7, 1.55)
  for (const [x, y, z] of ends) {
    const wide = sprig.between(0.68, 0.98)
    sprig.clump([x, y + 0.05, z], [wide, 0.5 * wide, wide], 34, 0.21, 0.09)
  }
}

function bareTree(sprig: Sprig): void {
  for (const end of limbs(sprig, 5.1, 9, 1.35)) {
    for (let i = 0; i < 3; i++) {
      const to = add(end, [
        sprig.between(-0.45, 0.45),
        sprig.between(0.1, 0.6),
        sprig.between(-0.45, 0.45),
      ])
      sprig.stick(add(end, [0, -0.06, 0]), to, [0.018, 0], BARK, { bends: [0.09, 0.13] })
    }
    // 가지 끝에 남은 마른 잎 몇 장
    sprig.clump(end, [0.34, 0.24, 0.34], 4, 0.1, 0.12)
  }
}

const MODELS: Readonly<Record<FloraKind, (sprig: Sprig) => void>> = {
  tuft: (sprig) => sprig.tuft(12, 0.2, [0.2, 0.36], 0.042),
  tallTuft: (sprig) => sprig.tuft(15, 0.22, [0.28, 0.46], 0.046),
  wisp(sprig) {
    sprig.tuft(9, 0.13, [0.24, 0.42], 0.03)
    for (let i = 0; i < 4; i++) {
      const angle = i * 1.9 + sprig.between(-0.4, 0.4)
      const high = sprig.between(0.34, 0.42)
      const top = polar(angle, 0.14, high)
      sprig.stick(polar(angle, 0.03, 0), top, [0.008, 0.006], PLUME, { tone: 0.5, bends: [0, 0.7] })
      sprig.blade(add(top, [0, -0.03, 0]), angle, 0.12, 0.1, 0.05, { shade: PLUME, tint: 0.25 })
    }
  },
  reed(sprig) {
    sprig.tuft(12, 0.16, [0.3, 0.5], 0.038)
  },
  fern,
  bellStalk,
  shroom,
  bush,
  moss(sprig) {
    for (let i = 0; i < 26; i++) {
      const angle = i * 2.39996
      const away = 0.34 * Math.sqrt((i + 0.5) / 26)
      const high = sprig.between(0.05, 0.1)
      sprig.blade(polar(angle, away, 0), angle, high, 0.05, 0.085, {
        tone: sprig.between(0.8, 1.2),
      })
    }
  },
  pebble(sprig) {
    for (let i = 0; i < 5; i++) {
      const size = sprig.between(0.05, 0.12) * (i === 0 ? 1.4 : 1)
      sprig.rock(polar(i * 2.2, 0.08 + 0.06 * i, 0), [size, 0.7 * size, 0.85 * size], 0.5)
    }
  },
  twigs,
  log,
  bigReed(sprig) {
    sprig.tuft(14, 0.3, [0.8, 1.45], 0.05)
    for (let i = 0; i < 4; i++) {
      const angle = i * 1.7 + 0.4
      const top = polar(angle, 0.24, sprig.between(1.2, 1.6))
      sprig.stick(polar(angle, 0.1, 0), top, [0.012, 0.009], STEM, { tone: 1.6, bends: [0, 0.5] })
      sprig.stick(add(top, [0, -0.02, 0]), add(top, [0, 0.2, 0]), [0.032, 0.026], SPIKE, {
        ...{ sides: 5, bends: [0.5, 0.6] as const },
      })
    }
  },
  leafTree,
  bareTree,
  boulder(sprig) {
    sprig.rock([0, 0, 0], [0.75, 0.95, 0.6], 0.9)
    sprig.rock([0.72, 0, 0.32], [0.4, 0.45, 0.36], 0.9)
    sprig.rock([-0.5, 0, 0.55], [0.26, 0.24, 0.3], 0.7)
  },
}

/** `variant`가 다르면 같은 종류의 다른 포기다 */
export function buildFloraMesh(kind: FloraKind, variant = 0): FloraMesh {
  const sprig = new Sprig(`${kind}${variant}`)
  MODELS[kind](sprig)
  return sprig.build()
}
