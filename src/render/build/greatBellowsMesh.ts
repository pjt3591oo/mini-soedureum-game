// 큰풀무의 파트 형상(04의 10.2·10.5절). 돌과 쇠의 틀에 박힌 풀무다. 앞의 대롱은 네모지고 곧아서 짐승의 입으로
// 읽히지 않는다. 치수는 m, +x가 앞, +z가 오른쪽이다.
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
/** 틀과 어깨의 검은 주물 */
const casting = ({ shell }: PartPalette): Finish => ({
  color: times(shell, 0.4),
  rough: 0.54,
  edge: 1.5,
})
/** 주름마루를 두른 쇠테. 위에서 볼 때 주름선 다섯이 된다 */
const strap = ({ shell }: PartPalette): Finish => ({ color: times(shell, 0.62), rough: 0.7 })
/** 그을고 바랜 가죽. 쇠보다 한 단 밝고 광택이 없다 */
const hide = ({ leather, shell }: PartPalette): Finish => ({
  color: [0, 1, 2].map((k) => 0.62 * leather[k] + 0.16 * shell[k]) as unknown as Finish['color'],
  rough: 0.86,
  smooth: 0.35,
})
/** 이슬에 젖은 밑동. 색과 광택은 매질의 몸색이다 */
const WET: Finish = { color: null, rough: 0.4 }
const hollow = ({ shell }: PartPalette): Finish => ({ color: times(shell, 0.035), rough: 0.9 })
const crackOf = ({ iron: color }: PartPalette): Finish => ({ color, rough: 0.8, glow: 1 })

const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** `toward` 쪽을 보게 감아 넣는다 */
function faceToward(part: PartBuilder, points: Point[], toward: Point, tone: number): void {
  const normal = faceNormal(points)
  if (normal) part.face(dot(normal, toward) < 0 ? [...points].reverse() : points, tone)
}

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

export const BELLOWS_SHAPES = {
  /** 바위에 박힌 틀. 뒤가 넓고 앞이 좁은 쐐기꼴이다. 밑동은 젖어 있다 */
  bellowsBase({ part, colors }: Workshop) {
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
    slabOf(part, plan, [
      { y: -0.4, k: 1.08, finish: WET, tone: 0.8 },
      { y: 0.36, k: 1, tone: 1 },
      { y: 0.44, k: 1.05, finish: casting(colors), tone: 1.3 },
      { y: 0.66, k: 1.05, tone: 1.6 },
      { y: 0.74, k: 0.99, tone: 1 },
    ])
    if (part.detail !== 'full') return
    // 틀을 바위에 매어 둔 쇠멍에 둘. 옆에서 층이 갈린다
    for (const [x, half] of [
      [-0.55, 1.75],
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
  },
  /** 틀에서 주둥이까지 곧게 놓인 관 */
  bellowsDuct({ part, colors }: Workshop) {
    duct(
      part,
      0.82,
      [
        { x: 1.25, r: 0.62, tone: 1.1 },
        { x: 1.62, r: 0.42, tone: 0.9 },
        { x: 2.86, r: 0.36, tone: 1.3 },
        { x: 2.9, r: 0.47, tone: 1.5 },
        { x: 3.16, r: 0.47 },
      ],
      casting(colors),
    )
    // 관을 받친 돌 받침. 젖어 있다
    part.use(WET)
    part.at([2.3, 0, 0], [0, 0, 0], () => {
      part.loft([
        { y: -0.3, hx: 0.34, hz: 0.46 },
        { y: 0.5, hx: 0.24, hz: 0.34, open: true },
      ])
    })
  },
  /** 좌우로 도는 주둥이. 굴대가 원점이다. 곧은 쇠대롱이라 턱이나 이가 없다 */
  bellowsNozzle({ part, colors }: Workshop) {
    duct(
      part,
      0,
      [
        { x: -0.3, r: 0.34, tone: 0.9 },
        { x: -0.12, r: 0.5, tone: 1.2 },
        { x: 0.12, r: 0.5, tone: 1 },
        { x: 0.26, r: 0.36, tone: 1 },
        { x: 0.8, r: 0.27, tone: 1.3 },
        { x: 0.84, r: 0.38, tone: 1.8 },
        { x: 1.05, r: 0.38, tone: 1.8 },
      ],
      casting(colors),
    )
    // 뚫린 속. 빛나지 않는다
    part.use(hollow(colors))
    const sides = part.detail === 'full' ? 8 : 4
    const bore = Array.from({ length: sides }, (_, i): Point => {
      const a = ((i + 0.5) / sides) * 2 * Math.PI
      return [1.056, 0.27 * Math.sin(a), 0.27 * Math.cos(a)]
    })
    faceToward(part, bore, [1, 0, 0], 1)
  },
  /** 주름 한 장. 밑의 가운데가 원점이고 가운데 마루에 쇠테를 둘렀다 */
  bellowsFold({ part, colors, rng }: Workshop) {
    const isShell = part.detail === 'shell'
    const count = isShell ? 6 : 12
    const { half, height, depth } = FOLD
    const [skin, iron] = [hide(colors), strap(colors)]
    const sag = Array.from({ length: 13 }, () => nextFloat(rng))
    const row = (x: number, k: number, creased: boolean) =>
      Array.from({ length: count + 1 }, (_, i): Point => {
        const [y, z] = archAt(i / count, half * k, height * k)
        // 골은 들쭉날쭉하게 꺼진 가죽이다
        const slack = creased && !isShell ? 0.045 * (sag[i] - 0.5) : 0
        return [x + slack, y * (1 - slack), z * (1 - slack)]
      })
    const rows = isShell
      ? [row(-depth / 2, 0.84, false), row(0, 1, false), row(depth / 2, 0.84, false)]
      : [
          row(-depth / 2, 0.84, true),
          row(-0.07, 0.975, false),
          row(-0.07, 1, false),
          row(0.07, 1, false),
          row(0.07, 0.975, false),
          row(depth / 2, 0.84, true),
        ]
    const outOf = (points: Point[], lean: number): Point => {
      const y = points.reduce((sum, p) => sum + p[1], 0) / points.length
      const z = points.reduce((sum, p) => sum + p[2], 0) / points.length
      return [lean, (y / height) * 1.2 + 0.05, (z / half) * 1.2]
    }
    for (let r = 0; r + 1 < rows.length; r++) {
      const isStrap = !isShell && r >= 1 && r <= 3
      const lean = isShell ? (r === 0 ? -0.6 : 0.6) : r <= 1 ? -0.8 : r === 2 ? 0 : 0.8
      for (let i = 0; i < count; i++) {
        const quad = [rows[r][i], rows[r][i + 1], rows[r + 1][i + 1], rows[r + 1][i]]
        // 이슬이 밑동에서 들쭉날쭉하게 배어 올랐다
        const low = Math.min(i + 0.5, count - i - 0.5) / count
        const isWet = low < (sag[(i * 3 + r * 4) % 13] > 0.6 ? 0.21 : 0.13)
        part.use(isWet ? WET : isStrap ? iron : skin)
        const shade = isStrap ? 1.1 : 0.82 + 0.3 * sag[(i * 5 + r) % 13]
        const lean2 = isStrap && r !== 2 ? 6 * Math.sign(lean) : lean
        faceToward(part, quad, outOf(quad, lean2), isWet ? 1 : shade)
      }
    }
    // 앞뒤의 막. 접히거나 벌어진 사이로 속이 비어 보이지 않는다. 뒤의 것은 안으로 꺼져 주름졌다
    if (isShell) faceToward(part, rows[0], [-1, 0, 0], 1)
    else {
      const [mid, deep] = [row(-0.34, 0.62, true), row(-0.16, 0.4, false)]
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
  },
  /** 풀무 뒤에 붙은 몸통. 목도 머리도 없이 어깨를 가로지른 쇠멍에만 솟는다 */
  bellowsTorso({ part, colors, rng }: Workshop) {
    part.use(casting(colors)).cast(
      [
        { y: -0.95, rx: 0.5, rz: 0.95, tone: 0.6 },
        { y: -0.25, x: 0.02, rx: 0.62, rz: 1.12, tone: 0.85 },
        { y: 0.38, x: 0, rx: 0.6, rz: 1.08, tone: 1 },
        { y: 0.72, x: -0.06, rx: 0.4, rz: 0.74 },
      ],
      rng,
      { sides: 12, lumps: 0.05, openBottom: true },
    )
    // 멍에. 두 팔이 여기에 걸린다
    part.use(casting(colors))
    part.at([0, 0.5, 0], [0, 0, Math.PI / 2], () => {
      part.loft([
        { y: -1.42, hx: 0.2, hz: 0.19, tone: 1.1 },
        { y: -1.3, hx: 0.27, hz: 0.26, tone: 1.2 },
        { y: 1.3, hx: 0.27, hz: 0.26, tone: 1.1 },
        { y: 1.42, hx: 0.2, hz: 0.19 },
      ])
    })
    // 앞면이 갈라져 속이 비친다. 주름이 접히면 훤히 드러난다
    part.use(crackOf(colors))
    for (const [z, sway, width] of [
      [-0.62, 0.05, 0.08],
      [-0.18, -0.06, 0.12],
      [0.26, 0.05, 0.1],
      [0.68, -0.05, 0.07],
    ]) {
      part.crack(
        [
          [2, 0.3, z],
          [2, 0.05, z + sway],
          [2, -0.25, z - sway],
          [2, -0.6, z * 0.8],
        ],
        [-1, 0, 0],
        width,
        rng,
      )
    }
    // 등도 터졌다. 그로기로 엎어지면 이쪽이 위를 본다
    for (const [z, sway] of [
      [-0.5, 0.09],
      [0.02, -0.1],
      [0.5, 0.08],
    ]) {
      part.crack(
        [
          [-1.1, 1.5, z],
          [-1.35, 1.25, z + sway],
          [-1.6, 1, z - sway],
          [-1.9, 0.7, z + 0.5 * sway],
        ],
        [0.7, -0.7, 0],
        0.11,
        rng,
      )
    }
  },
  /** 주름의 어깨를 움켜쥔 쇠주먹. 네모진 집게다 */
  bellowsFist({ part, colors, rng }: Workshop) {
    part.use(casting(colors)).loft(
      [
        { y: -0.44, hx: 0.22, hz: 0.2, tone: 0.9 },
        { y: -0.1, hx: 0.28, hz: 0.25 },
        { y: part.detail === 'shell' ? 0.14 : 0.08, hx: 0.17, hz: 0.17, open: true },
      ],
      1,
      part.detail === 'full' ? 0.004 : 0,
      rng,
    )
    if (part.detail === 'shell') return
    part.use(strap(colors)).loft([
      { y: 0.02, hx: 0.21, hz: 0.21 },
      { y: 0.14, hx: 0.21, hz: 0.21 },
    ])
  },
  /** 외피판. 가운데가 원점이고 겉이 +x다. 못을 박은 두꺼운 쇠널이다 */
  bellowsPlate({ part, colors, rng }: Workshop) {
    const face: Finish = { color: times(colors.shell, 0.5), rough: 0.72, edge: 1.3 }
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
