// 못골의 모델이 함께 쓰는 재료와 도형(04의 9.2절, 05의 5.4절).
// 지역 좌표는 폭이 x, 앞면이 +z, 바닥이 y = 0이다. 치수는 m다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { MeshBuilder, type MeshData, type Paint, type Point } from './meshBuilder.ts'

type Rgb = readonly [r: number, g: number, b: number]
type Place = (at: Point) => Point

/** 재료마다의 알베도(선형). 빛나는 재료는 빛의 색이다 */
export interface PondPaints {
  stone: Rgb
  soot: Rgb
  bronze: Rgb
  patina: Rgb
  brass: Rgb
  iron: Rgb
  wood: Rgb
  plant: Rgb
  water: Rgb
  oil: Rgb
  ash: Rgb
  /** 화로와 등롱의 불. 고정 불빛은 채도 40% 이하다(04의 6.6절) */
  fire: Rgb
  ember: Rgb
  /** 마을의 천과 살림(04의 9.4절) */
  linen: Rgb
  dyed: Rgb
  moss: Rgb
  sack: Rgb
  hide: Rgb
  clay: Rgb
  glass: Rgb
  char: Rgb
  /** 식은 능선의 눈과 언 물 */
  snow: Rgb
  ice: Rgb
  /** 화덕의 숯. 열색이다 */
  coal: Rgb
  /** 녹은 쇳물. 깊은 거푸집의 도랑과 도가니에만 있다 */
  melt: Rgb
  /** 굳은 천장의 틈으로 보이는 바깥 하늘. 가라앉은 거리에만 있다 */
  sky: Rgb
  /** 식은 쇠문에 번지는 열색 셋: 흑열, 적열, 황열 */
  heats: readonly [Rgb, Rgb, Rgb]
}

/**
 * 재료. `glow`는 `aNormal`의 넷째 성분에 담는 발광이다. 양수는 늘 빛나고,
 * 음수는 그 자리의 구역에 불이 들어와야 빛난다(05의 8.5절. 셰이더가 `lampOn`을 곱한다)
 */
const MATERIALS = {
  stone: { glow: 0 },
  bronze: { glow: 0 },
  brass: { glow: 0 },
  iron: { glow: 0 },
  wood: { glow: 0 },
  plant: { glow: 0 },
  water: { glow: 0 },
  oil: { glow: 0 },
  ash: { glow: 0 },
  /** 곁종의 닦인 띠. 구역이 어두울 때는 그을린 청동으로 가라앉는다 */
  polished: { glow: -0.1 },
  /** 등롱의 창. 꺼지면 검은 창이다 */
  pane: { glow: -0.34 },
  linen: { glow: 0 },
  dyed: { glow: 0 },
  moss: { glow: 0 },
  sack: { glow: 0 },
  hide: { glow: 0 },
  clay: { glow: 0 },
  glass: { glow: 0 },
  char: { glow: 0 },
  snow: { glow: 0 },
  ice: { glow: 0 },
  /** 마을 화덕의 숯. 등과 함께 켜진다 */
  coal: { glow: -0.4 },
  fire: { glow: 0.42 },
  ember: { glow: 0.3 },
  sky: { glow: 0.16 },
  heat0: { glow: 0.16 },
  heat1: { glow: 0.42 },
  heat2: { glow: 0.62 },
  /** 녹은 쇳물. 겉이 천천히 흐른다(셰이더가 이 값만 가려 읽는다) */
  melt: { glow: 0.9 },
} as const satisfies Record<string, { glow: number }>
export type Material = keyof typeof MATERIALS

/** 도형을 옮기고 돌려 쌓는다. 옮기는 식은 크기를 바꾸지 않는 회전과 이동뿐이어야 한다 */
class PlacedBuilder extends MeshBuilder {
  private readonly frame: { place: Place }
  private isInStone = false

  constructor(frame: { place: Place }) {
    super()
    this.frame = frame
  }

  /** 겹쳐 부르면 바깥의 돌에 묶인다 */
  override asStone(at: Point, draw: () => void): void {
    if (this.isInStone) {
      draw()
      return
    }
    this.isInStone = true
    super.asStone(this.frame.place(at), draw)
    this.isInStone = false
  }

  override face(points: readonly Point[], tone = 1): void {
    super.face(points.map(this.frame.place), tone)
  }

  override soft(
    points: readonly Point[],
    normals: readonly Point[],
    tones: readonly number[],
  ): void {
    const { place } = this.frame
    const [ox, oy, oz] = place([0, 0, 0])
    const turned = normals.map((normal): Point => {
      const [x, y, z] = place(normal)
      return [x - ox, y - oy, z - oz]
    })
    super.soft(points.map(place), turned, tones)
  }
}

export type Range = (min: number, max: number) => number

export class PondKit {
  readonly between: Range
  readonly rng: RngState
  /** 같은 모듈의 몇째 모양인가. 놓인 소품이 갈린다 */
  readonly variant: number
  private readonly frame: { place: Place } = { place: (at) => at }
  private readonly builders = new Map<Material, PlacedBuilder>()

  constructor(rng: RngState, variant = 0) {
    this.rng = rng
    this.variant = variant
    this.between = (min, max) => min + nextFloat(rng) * (max - min)
  }

  of(material: Material): MeshBuilder {
    const found = this.builders.get(material)
    if (found) return found
    const made = new PlacedBuilder(this.frame)
    this.builders.set(material, made)
    return made
  }

  /** `draw`가 쌓는 것을 모두 `place`로 옮긴다. 안에서 또 부르면 안쪽부터 옮긴다 */
  at(place: Place, draw: () => void): void {
    const outer = this.frame.place
    this.frame.place = (point) => outer(place(point))
    draw()
    this.frame.place = outer
  }

  /** (x, z)를 `size`의 발치에 흩는다. 물체가 떠 보이지 않게 한다(04의 9.1절) */
  rubble(count: number, halfX: number, halfZ: number, size = 0.24): void {
    for (let i = 0; i < count; i++) {
      const angle = this.between(0, 2 * Math.PI)
      const x = (halfX + 0.12) * Math.cos(angle)
      const z = (halfZ + 0.12) * Math.sin(angle)
      this.of('stone').rubble(this.rng, x, z, this.between(0.5, 1) * size, 0.9)
    }
  }

  build(paints: PondPaints): MeshData {
    const parts = [...this.builders].map(([material, mesh]) => {
      const data = mesh.build(paintOf(material, paints))
      const glow = Math.round(MATERIALS[material].glow * 127)
      for (let i = 3; i < data.normal.length; i += 4) data.normal[i] = glow
      return data
    })
    const join = <T extends Float32Array | Int8Array | Uint8Array>(
      out: T,
      pick: (part: MeshData) => T,
    ) => {
      let at = 0
      for (const part of parts) {
        out.set(pick(part), at)
        at += pick(part).length
      }
      return out
    }
    const count = parts.reduce((sum, { position }) => sum + position.length / 3, 0)
    return {
      position: join(new Float32Array(count * 3), (part) => part.position),
      normal: join(new Int8Array(count * 4), (part) => part.normal),
      color: join(new Uint8Array(count * 4), (part) => part.color),
      anchor: join(new Float32Array(count * 4), (part) => part.anchor),
    }
  }
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]

function paintOf(material: Material, paints: PondPaints): Paint {
  const { soot, bronze, patina } = paints
  /** 바닥에서 0.5 m까지 그을음색을 섞는다(04의 11.2절) */
  const low = (y: number) => 0.45 * Math.min(Math.max(1 - y / 0.5, 0), 1)
  switch (material) {
    case 'bronze':
      // 빗물이 흘러 고이는 아래쪽 면에 녹청이 짙다
      return ([x, y, z], [, ny]) => {
        const streak = 0.5 + 0.5 * Math.sin(9 * x + 4 * Math.sin(3 * y + 5 * z))
        const green = 0.55 * streak * Math.min(Math.max(0.75 - 0.6 * ny, 0), 1)
        return mix(mix(bronze, patina, green), soot, low(y))
      }
    case 'wood':
      // 물에 잠겼던 아랫단은 검게 젖고 녹조가 옅게 낀다
      return ([, y]) => mix(mix(paints.wood, patina, 0.25 * low(y - 0.4)), soot, 1.3 * low(y))
    case 'stone':
    case 'iron':
    case 'plant':
    case 'linen':
    case 'dyed':
    case 'moss':
    case 'sack':
    case 'hide':
    case 'clay':
    case 'glass':
    case 'char':
      return ([, y]) => mix(paints[material], soot, low(y))
    case 'polished':
      return () => paints.brass
    case 'pane':
    case 'fire':
      return () => paints.fire
    case 'heat0':
    case 'heat1':
    case 'heat2':
      return () => paints.heats[Number(material.at(-1))]
    default:
      return () => paints[material]
  }
}

// ── 자리 옮기기 ──────────────────────────────────────────────

export const shift =
  (dx: number, dy: number, dz: number): Place =>
  ([x, y, z]) => [x + dx, y + dy, z + dz]

/** y축으로 돌린다. `MeshBuilder.block`의 `turn`, 구조물의 `facing`과 같은 방향이다 */
export const turned = (angle: number, dx = 0, dy = 0, dz = 0): Place => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  return ([x, y, z]) => [x * c - z * s + dx, y + dy, x * s + z * c + dz]
}

/** (y, z) = (`y0`, `z0`)를 지나는 x축으로 기울인다. 양수면 위가 앞으로 온다 */
export const leaned = (angle: number, y0 = 0, z0 = 0): Place => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  return ([x, y, z]) => [x, y0 + (y - y0) * c - (z - z0) * s, z0 + (y - y0) * s + (z - z0) * c]
}

// ── 도형 ───────────────────────────────────────────────────

/** 깎지 않은 상자. 작은 조각과 다른 것에 붙는 띠에 쓴다. 삼각형 12개 */
export function box(mesh: MeshBuilder, center: Point, size: Point, tone = 1): void {
  const [x, y, z] = center
  const [a, b, c] = size.map((each) => each / 2)
  const at = (i: number, j: number, k: number): Point => [x + i * a, y + j * b, z + k * c]
  mesh.face([at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)], tone)
  mesh.face([at(1, -1, -1), at(-1, -1, -1), at(-1, 1, -1), at(1, 1, -1)], tone)
  mesh.face([at(1, -1, 1), at(1, -1, -1), at(1, 1, -1), at(1, 1, 1)], tone * 0.94)
  mesh.face([at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1)], tone * 0.94)
  mesh.face([at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1)], tone * 1.12)
  mesh.face([at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1), at(-1, -1, 1)], tone * 0.7)
}

/** 두 점을 잇는 각재. `bevel`이 0이면 깎지 않는다 */
export function beam(
  kit: PondKit,
  material: Material,
  a: Point,
  b: Point,
  [tall, wide]: readonly [tall: number, wide: number],
  bevel = 0,
  tone = 1,
): void {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const length = Math.hypot(...d)
  const u = d.map((each) => each / length)
  // 선 각재는 z를, 누운 각재는 위를 기준으로 삼는다
  const guide = Math.abs(u[1]) > 0.9 ? [0, 0, -1] : [0, 1, 0]
  const dot = guide[0] * u[0] + guide[1] * u[1] + guide[2] * u[2]
  const raw = guide.map((each, i) => each - dot * u[i])
  const size = Math.hypot(...raw)
  const v = raw.map((each) => each / size)
  const w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const place: Place = ([x, y, z]) => [
    (a[0] + b[0]) / 2 + u[0] * x + v[0] * y + w[0] * z,
    (a[1] + b[1]) / 2 + u[1] * x + v[1] * y + w[1] * z,
    (a[2] + b[2]) / 2 + u[2] * x + v[2] * y + w[2] * z,
  ]
  kit.at(place, () => {
    if (bevel > 0) kit.of(material).block([0, 0, 0], [length, tall, wide], bevel, tone)
    else box(kit.of(material), [0, 0, 0], [length, tall, wide], tone)
  })
}

export type Flat = readonly [x: number, y: number]

/** 앞에서 볼 때 반시계로 감은 볼록한 윤곽을 z로 뽑는다 */
export function prism(
  mesh: MeshBuilder,
  outline: readonly Flat[],
  z0: number,
  z1: number,
  tone = 1,
  edge = tone,
): void {
  mesh.face(
    outline.map(([x, y]): Point => [x, y, z1]),
    tone,
  )
  mesh.face(outline.map(([x, y]): Point => [x, y, z0]).reverse(), tone)
  outline.forEach(([x, y], i) => {
    const [nx, ny] = outline[(i + 1) % outline.length]
    mesh.face(
      [
        [x, y, z1],
        [x, y, z0],
        [nx, ny, z0],
        [nx, ny, z1],
      ],
      edge,
    )
  })
}

/** 돌림꼴의 한 단. `tone`은 이 단에서 다음 단까지의 면에 곱한다 */
export interface Ring {
  y: number
  radius: number
  tone?: number
}

interface LatheOptions {
  x?: number
  z?: number
  turn?: number
  tone?: number
  /** z로 누르는 정도. 1이면 둥글다 */
  squash?: number
  /** 안쪽을 보는 면. 통과 그릇의 속이다 */
  inward?: boolean
  /** 덮는 끝. 바닥에 닿는 아래는 덮지 않는다 */
  caps?: 'top' | 'both' | 'none'
}

/** 위아래로 선 각기둥. `MeshBuilder.column`에 속, 밑면, 단마다의 밝기를 더한 것이다 */
export function lathe(
  mesh: MeshBuilder,
  sides: number,
  rings: readonly Ring[],
  { x = 0, z = 0, turn = 0, tone = 1, squash = 1, inward, caps = 'top' }: LatheOptions = {},
): void {
  const at = ({ y, radius }: Ring, side: number): Point => {
    const angle = turn + (side / sides) * 2 * Math.PI
    return [x + radius * Math.cos(angle), y, z + squash * radius * Math.sin(angle)]
  }
  const isPoint = ({ radius }: Ring) => radius < 1e-6
  for (let i = 0; i + 1 < rings.length; i++) {
    const [low, high] = [rings[i], rings[i + 1]]
    for (let side = 0; side < sides; side++) {
      const quad = [
        at(low, side),
        ...(isPoint(high) ? [at(high, side)] : [at(high, side), at(high, side + 1)]),
        ...(isPoint(low) ? [] : [at(low, side + 1)]),
      ]
      mesh.face(inward ? quad.reverse() : quad, tone * (low.tone ?? 1))
    }
  }
  const lid = (ring: Ring, up: boolean) => {
    if (isPoint(ring)) return
    const points = Array.from({ length: sides }, (_, side) => at(ring, side))
    mesh.face(up ? points.reverse() : points, tone * (ring.tone ?? 1))
  }
  if (caps !== 'none') lid(rings[rings.length - 1], true)
  if (caps === 'both') lid(rings[0], false)
}

/** 위를 보는 여덟모 판. 통에 담긴 것의 겉면이다 */
export function disc(mesh: MeshBuilder, y: number, radius: number, squash: number, tone = 1): void {
  lathe(mesh, 8, [{ y, radius }], { squash, tone, turn: Math.PI / 8 })
}

// ── 뾰족 아치 ────────────────────────────────────────────────

/** 안쪽 반폭, 원호가 시작하는 높이, 거기서 꼭짓점까지의 높이. `rise`가 `half`보다 커야 뾰족하다 */
export interface Arch {
  half: number
  spring: number
  rise: number
}
export const archRadius = ({ half, rise }: Arch) => (rise * rise + half * half) / (2 * half)

/** 가운데에서 x만큼 떨어진 자리의 구멍 높이 */
export function archHeight(arch: Arch, x: number): number {
  const radius = archRadius(arch)
  const reach = Math.abs(x) + radius - arch.half
  return arch.spring + Math.sqrt(Math.max(radius * radius - reach * reach, 0))
}

/** 홍예돌을 양쪽에서 쌓아 올리고 꼭짓점에 머릿돌을 끼운다 */
export function archStones(
  kit: PondKit,
  arch: Arch,
  count: number,
  thick: number,
  depth: number,
): void {
  const stone = kit.of('stone')
  const radius = archRadius(arch)
  const reach = radius - arch.half
  const middle = radius + thick / 2
  // 머릿돌이 앉을 폭을 남긴다
  const end = Math.acos(Math.min((reach + thick * 0.22) / middle, 1))
  const step = end / count
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const angle = (i + 0.5) * step
      stone.block(
        [side * (middle * Math.cos(angle) - reach), arch.spring + middle * Math.sin(angle), 0],
        [thick, middle * step - 0.02, depth - 0.04 + kit.between(-0.03, 0.03)],
        0.045,
        kit.between(0.88, 1.14),
        0,
        [0, side > 0 ? angle : Math.PI - angle],
      )
    }
  }
  const low = arch.spring + arch.rise - thick * 0.08
  const high = arch.spring + Math.sqrt((radius + thick) ** 2 - reach ** 2)
  const key: Flat[] = [
    [0, low],
    [thick * 0.42, low + thick * 0.34],
    [thick * 0.32, high - thick * 0.22],
    [0, high],
    [-thick * 0.32, high - thick * 0.22],
    [-thick * 0.42, low + thick * 0.34],
  ]
  stone.asStone([0, (low + high) / 2, 0], () => {
    prism(stone, key, -depth / 2, depth / 2, 1.22, 1.05)
  })
}

// ── 돌쌓기 ──────────────────────────────────────────────────

/** 앞뒤 면의 모서리만 깎은 벽돌. 옆은 이웃한 돌에 가린다. 삼각형 28개 */
export function brick(mesh: MeshBuilder, center: Point, size: Point, tone = 1): void {
  const [x, y, z] = center
  const [a, b, c] = size.map((each) => each / 2)
  const cut = Math.min(0.045, a * 0.5, b * 0.5, c * 0.5)
  const at = (i: number, j: number, k: number): Point => [x + i, y + j, z + k]
  for (const front of [1, -1]) {
    const flat = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([i, j]) => [i * front, j])
    const inner = flat.map(([i, j]) => at(i * (a - cut), j * (b - cut), front * c))
    const outer = flat.map(([i, j]) => at(i * a, j * b, front * (c - cut)))
    mesh.face(inner, tone)
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4
      mesh.face([outer[k], outer[next], inner[next], inner[k]], tone * 1.4)
    }
  }
  const k = c - cut
  mesh.face([at(-a, b, k), at(a, b, k), at(a, b, -k), at(-a, b, -k)], tone * 1.1)
  mesh.face([at(-a, -b, -k), at(a, -b, -k), at(a, -b, k), at(-a, -b, k)], tone * 0.5)
  mesh.face([at(a, -b, k), at(a, -b, -k), at(a, b, -k), at(a, b, k)], tone * 0.8)
  mesh.face([at(-a, -b, -k), at(-a, -b, k), at(-a, b, k), at(-a, b, -k)], tone * 0.8)
}

/** 줄눈의 밝기와 폭(m) */
const MORTAR = { tone: 0.36, gap: 0.035 }

/**
 * 돌을 켜켜이 쌓은 벽. `topAt(x)`에서 부서져 끝난다. 돌마다 따로 묶여 앞을 가리면 한 덩이씩
 * 빠진다(05의 11.8절). 줄눈의 속도 그 돌에 묶는다
 */
export function masonry(
  kit: PondKit,
  options: {
    left: number
    right: number
    bottom?: number
    depth: number
    course: number
    topAt: (x: number) => number
  },
): void {
  const { left, right, bottom = 0, depth, course, topAt } = options
  const stone = kit.of('stone')
  for (let row = 0; ; row++) {
    const low = bottom + row * course
    let drawn = false
    let from = left
    // 켜마다 줄눈을 어긋나게 한다
    let to = left + kit.between(0.75, 1.15) * (row % 2 === 0 ? 1 : 0.55)
    while (from < right - 1e-6) {
      // 끝에 토막이 남지 않게 나누고, 한 돌이 1.3 m를 넘지 않게 한다
      if (right - to < 0.4) to = right - from > 1.3 ? (from + right) / 2 : right
      const x = (from + to) / 2
      // 돌이 걸친 자리 가운데 가장 높이 남은 곳까지 쌓는다
      const high = Math.min(low + course, Math.max(topAt(from + 0.1), topAt(x), topAt(to - 0.1)))
      if (high - low > 0.12) {
        drawn = true
        const at: Point = [x, (low + high) / 2, 0]
        const size: Point = [to - from, high - low, depth]
        const { gap } = MORTAR
        stone.asStone(at, () => {
          const proud = kit.between(-0.025, 0)
          const block: Point = [size[0] - gap, size[1] - gap, depth + proud]
          brick(stone, at, block, kit.between(0.82, 1.16))
          box(stone, at, [size[0], size[1], depth - 0.12], MORTAR.tone)
        })
      }
      from = to
      to = Math.min(from + kit.between(0.75, 1.15), right)
    }
    if (!drawn) return
  }
}

/** 0.3~1.2 m의 계단꼴로 부서진 윗선(04의 9.1절). 어딘가 한 칸은 `height`까지 남는다 */
export function brokenTop(
  kit: PondKit,
  half: number,
  height: number,
  drop: number,
): (x: number) => number {
  const steps = Math.max(3, Math.round((2 * half) / 0.8))
  const whole = Math.floor(kit.between(0, steps))
  const tops = Array.from({ length: steps }, (_, i) =>
    i === whole ? height : height - kit.between(0.25, 1) * drop,
  )
  return (x) =>
    tops[Math.min(Math.max(Math.floor(((x + half) / (2 * half)) * steps), 0), steps - 1)]
}
