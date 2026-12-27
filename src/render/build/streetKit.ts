// 가라앉은 거리의 모듈이 함께 쓰는 꼴(04의 9.6절): 흘러 굳은 쇳물의 덩이, 벽을 타고 내린 줄기, 첨두 창과 문, 기와 비탈.
// 식은 쇳물은 모가 없다. 돌과 나무의 반듯한 모서리를 둥근 덩이가 삼킨 대비로 거리가 읽힌다.
import type { Point } from './meshBuilder.ts'
import {
  type Arch,
  archHeight,
  archStones,
  beam,
  box,
  type Flat,
  lathe,
  type Material,
  type PondKit,
  prism,
  shift,
} from './pondKit.ts'

export const TAU = 2 * Math.PI

/** 넓은 굴곡. 자리마다 -1~1쯤이다 */
export function lumps(kit: PondKit, size: number): (x: number, z: number) => number {
  const waves = Array.from({ length: 4 }, (_, i) => {
    const turn = kit.between(0, TAU)
    const rate = (TAU / size) * (1 + 0.55 * i)
    return [rate * Math.cos(turn), rate * Math.sin(turn), kit.between(0, TAU), 0.5 / (1 + 0.6 * i)]
  })
  return (x, z) => waves.reduce((sum, [a, b, c, k]) => sum + k * Math.sin(a * x + b * z + c), 0)
}

interface Skin {
  readonly cells: readonly [u: number, v: number]
  /** 0~1의 두 값을 자리로. u가 오른쪽, v가 앞으로 갈 때 겉이 바깥을 본다 */
  readonly at: (u: number, v: number) => Point
  readonly tone?: (at: Point) => number
}

/** 매끈하게 이은 굳은 겉 */
export function skin(kit: PondKit, material: Material, { cells, at, tone = () => 1 }: Skin): void {
  const [nu, nv] = cells
  const mesh = kit.of(material)
  const E = 0.01
  const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const spot = (i: number, j: number) => {
    const [u, v] = [i / nu, j / nv]
    const point = at(u, v)
    // 모인 끝(극)에서는 안쪽으로 조금 들어와 기울기를 잰다
    const [cu, cv] = [Math.min(Math.max(u, E), 1 - E), Math.min(Math.max(v, 2 * E), 1 - 2 * E)]
    const [ax, ay, az] = minus(at(cu + E, cv), at(cu - E, cv))
    const [bx, by, bz] = minus(at(cu, cv + E), at(cu, cv - E))
    const n: Point = [by * az - bz * ay, bz * ax - bx * az, bx * ay - by * ax]
    const long = Math.hypot(...n) || 1
    return { point, normal: [n[0] / long, n[1] / long, n[2] / long] as Point, tone: tone(point) }
  }
  type Spot = ReturnType<typeof spot>
  const put = (...each: readonly Spot[]) =>
    mesh.soft(
      each.map(({ point }) => point),
      each.map(({ normal }) => normal),
      each.map((one) => one.tone),
    )
  mesh.asStone([0, 0.2, 0], () => {
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const [a, b, c, d] = [spot(i, j), spot(i + 1, j), spot(i, j + 1), spot(i + 1, j + 1)]
        put(a, c, d)
        put(a, d, b)
      }
    }
  })
}

/** 0(가운데)에서 1(끝)까지의 둥근 단면. 끝으로 갈수록 점이 촘촘해 가가 말려 보인다 */
const rounded = (v: number): readonly [out: number, high: number] => [
  Math.sin((v * Math.PI) / 2),
  Math.cos((v * Math.PI) / 2) ** 0.8,
]

/** 벽 앞으로 흘러나와 굳은 자락. `back`의 높이가 `height`이고 혀처럼 갈라진 끝이 둥글게 말린다 */
export function apron(
  kit: PondKit,
  given: {
    readonly half: number
    readonly back: number
    readonly reach: number
    readonly height: number
    readonly cells?: readonly [number, number]
    readonly tone?: number
  },
): void {
  const { half, back, reach, height, cells = [16, 5], tone = 1 } = given
  const bend = lumps(kit, 2.6)
  const wave = lumps(kit, 1.5)
  skin(kit, 'iron', {
    cells,
    at: (u, v) => {
      const x = (2 * u - 1) * half
      const side = Math.sqrt(Math.max(1 - Math.abs(2 * u - 1) ** 6, 0))
      const [out, high] = rounded(v)
      const far = reach * (0.8 + 0.2 * bend(x, 0)) * (0.45 + 0.55 * side)
      const fold = 0.03 * Math.sin(12 * v + 3 * bend(x, v)) * Math.sin(Math.PI * v)
      const y = height * high * (0.86 + 0.14 * wave(x, v)) * (0.3 + 0.7 * side) + fold - 0.02
      return [x, y, back + far * out]
    },
    // 접힌 등은 조금 밝고 끝은 식은 딱지라 어둡다
    tone: ([x, , z]) => tone * (1.2 + 0.3 * wave(x * 1.7, z * 1.7)),
  })
}

/** 바닥에 퍼져 굳은 덩이. 가운데가 `height`이고 가가 둥글다 */
export function mound(
  kit: PondKit,
  given: {
    readonly half: readonly [x: number, z: number]
    readonly at?: readonly [x: number, z: number]
    readonly low?: number
    readonly height: number
    readonly cells?: readonly [around: number, out: number]
    /** 1이면 타원, 작을수록 네모다 */
    readonly round?: number
    readonly tone?: number
  },
): void {
  const { half, at: center = [0, 0], low = 0, height, cells = [22, 6], round = 1, tone = 1 } = given
  const lobe = lumps(kit, 3)
  const bend = lumps(kit, 1.6)
  const fine = lumps(kit, 0.8)
  skin(kit, 'iron', {
    cells,
    at: (u, v) => {
      const angle = -u * TAU
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      const [out, high] = rounded(v)
      const reach = out * (0.93 + 0.07 * lobe(2 * c, 2 * s))
      const x = half[0] * reach * Math.sign(c) * Math.abs(c) ** round
      const z = half[1] * reach * Math.sign(s) * Math.abs(s) ** round
      const fold = 0.035 * Math.sin(11 * v + 2.5 * bend(x, z)) * Math.sin(Math.PI * v)
      const y = low + height * high * (0.92 + 0.08 * bend(x, z)) + fold - 0.03 * v
      return [center[0] + x, y, center[1] + z]
    },
    tone: ([x, , z]) => tone * (1.15 + 0.3 * fine(x, z)),
  })
}

/** 벽을 타고 내리다 굳은 줄기. 끝에 방울이 맺혔다 */
export function dribble(
  kit: PondKit,
  [x, z]: readonly [number, number],
  top: number,
  low: number,
  wide: number,
  tone = 1,
): void {
  const long = top - low
  const w = () => wide * kit.between(0.75, 1.1)
  lathe(
    kit.of('iron'),
    6,
    [
      { y: low, radius: 0.01 },
      { y: low + 0.06, radius: wide * 1.15, tone: 1.4 },
      { y: low + 0.3 * wide + 0.14, radius: wide * 0.95 },
      { y: low + 0.45 * long, radius: w() * 0.7, tone: 1.25 },
      { y: low + 0.8 * long, radius: w() * 0.85 },
      { y: top, radius: wide * 1.25 },
    ],
    { x, z, squash: 0.62, tone: 1.2 * tone },
  )
}

/** 첨두로 뚫린 자리: 어두운 속, 홍예돌, 옆 돌. `face`는 벽의 앞면이다 */
export function opening(
  kit: PondKit,
  given: {
    readonly x: number
    readonly sill: number
    readonly arch: Arch
    readonly face: number
    readonly trim?: number
    /** 속을 채우는 것. 빛나면 그 재료다 */
    readonly fill?: Material
  },
): void {
  const { x, sill, arch, face, trim = 0.22, fill = 'char' } = given
  kit.at(shift(x, sill, face), () => {
    const hole: Flat[] = [
      [-arch.half, 0],
      [arch.half, 0],
    ]
    for (const k of [1, 0.66, 0.33, 0, -0.33, -0.66, -1])
      hole.push([k * arch.half, archHeight(arch, k * arch.half)])
    prism(kit.of(fill), hole, -0.02, 0.03, fill === 'char' ? 0.45 : 1)
    kit.at(shift(0, 0, 0.05), () => archStones(kit, arch, 3, trim, 0.26))
    const rows = Math.max(1, Math.round(arch.spring / 0.42))
    for (const side of [-1, 1]) {
      for (let i = 0; i < rows; i++) {
        kit
          .of('stone')
          .block(
            [side * (arch.half + trim / 2), ((i + 0.5) * arch.spring) / rows, 0.05],
            [trim, arch.spring / rows - 0.02, 0.26],
            0.03,
            kit.between(0.92, 1.18),
          )
      }
    }
  })
}

/** 창살. 빛나는 속을 네 칸으로 가른다 */
export function lattice(
  kit: PondKit,
  x: number,
  low: number,
  high: number,
  half: number,
  z: number,
): void {
  const bar = kit.of('wood')
  box(bar, [x, (low + high) / 2, z], [0.06, high - low, 0.06], 0.8)
  for (const k of [0.36, 0.7]) box(bar, [x, low + k * (high - low), z], [2 * half, 0.05, 0.05], 0.8)
}

/** 널로 짠 문짝에 쇠띠 둘 */
export function plankDoor(
  kit: PondKit,
  x: number,
  low: number,
  { half, spring, rise }: Arch,
  z: number,
): void {
  const COUNT = 4
  const wide = (2 * half) / COUNT
  for (let i = 0; i < COUNT; i++) {
    const at = -half + (i + 0.5) * wide
    const top = archHeight({ half, spring, rise }, Math.abs(at) + wide * 0.2) - 0.03
    box(
      kit.of('wood'),
      [x + at, low + top / 2, z],
      [wide - 0.025, top, 0.07],
      kit.between(0.75, 1.1),
    )
  }
  for (const y of [0.4, spring]) {
    box(kit.of('iron'), [x, low + y, z + 0.05], [2 * half - 0.06, 0.09, 0.04], 1.7)
  }
  box(kit.of('brass'), [x + half * 0.6, low + spring * 0.62, z + 0.07], [0.1, 0.1, 0.05], 1)
}

/** 앞으로 기운 기와 비탈. (y, z)의 처마에서 용마루까지다. 군데군데 이가 빠졌다 */
export function slates(
  kit: PondKit,
  half: number,
  low: readonly [y: number, z: number],
  high: readonly [y: number, z: number],
  { rows = 5, count = 13, lost = 0.08, sag = 0 } = {},
): void {
  const [dy, dz] = [high[0] - low[0], high[1] - low[1]]
  const long = Math.hypot(dy, dz)
  const pitch = Math.atan2(dy, -dz)
  const wide = (2 * half) / count
  // 기와 밑의 널
  kit.of('char').face(
    (
      [
        [-half, low],
        [half, low],
        [half, high],
        [-half, high],
      ] as const
    ).map(([x, [y, z]]): Point => [x, y - 0.03, z]),
    0.6,
  )
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < count; i++) {
      if (kit.between(0, 1) < lost) continue
      const t = (row + 0.5) / rows
      const x = -half + (i + 0.5) * wide
      const dip = sag * Math.cos((x / half) * 1.4)
      kit.at(
        ([px, py, pz]) => [
          x + px,
          low[0] + t * dy - dip + py * Math.cos(pitch) - pz * Math.sin(pitch),
          low[1] + t * dz + pz * Math.cos(pitch) + py * Math.sin(pitch),
        ],
        () =>
          box(
            kit.of('stone'),
            [0, 0.03 + 0.012 * ((i + row) % 2), kit.between(-0.05, 0.05)],
            [wide - 0.03, 0.06, long / rows + 0.09],
            kit.between(0.42, 0.86),
          ),
      )
    }
  }
}

/** 벽등. 늘 켜져 있다. 갓과 고리는 쇠다 */
export function lantern(kit: PondKit, [x, y, z]: Point, k = 1, isLit = true): void {
  const iron = kit.of('iron')
  lathe(
    kit.of(isLit ? 'fire' : 'glass'),
    6,
    [
      { y: y - 0.15 * k, radius: 0.1 * k },
      { y: y + 0.13 * k, radius: 0.13 * k },
    ],
    {
      x,
      z,
      caps: 'none',
    },
  )
  lathe(
    iron,
    6,
    [
      { y: y - 0.21 * k, radius: 0.08 * k },
      { y: y - 0.14 * k, radius: 0.14 * k },
    ],
    {
      x,
      z,
      tone: 1.6,
      caps: 'both',
    },
  )
  lathe(
    iron,
    6,
    [
      { y: y + 0.12 * k, radius: 0.2 * k },
      { y: y + 0.32 * k, radius: 0.02 },
    ],
    {
      x,
      z,
      tone: 1.6,
      caps: 'both',
    },
  )
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * TAU + 0.5
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    beam(
      kit,
      'iron',
      [x + 0.11 * k * c, y - 0.15 * k, z + 0.11 * k * s],
      [x + 0.14 * k * c, y + 0.14 * k, z + 0.14 * k * s],
      [0.03 * k, 0.03 * k],
      0,
      1.5,
    )
  }
}
