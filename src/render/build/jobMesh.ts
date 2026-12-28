// 직업 셋의 무기와 짐(04의 10.2절): 풀무잡이(stoker), 사슬꾼(chainer), 날벼림이(edger). +x가 앞, +z가 오른쪽이다.
// 몸과 옷은 bodyMesh.ts와 outfitMesh.ts에 있다. `JOB_HOT`만 열색으로 단다.
import type { RngState } from '../../shared/rng.ts'
import { times } from './finishes.ts'
import type { Finish, PartBuilder, Ring } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}
type Vec = readonly [number, number, number]

const QUARTER = Math.PI / 2

const hide = ({ leather }: PartPalette, k = 0.55): Finish => ({
  ...{ color: times(leather, k), rough: 0.8, smooth: 0.4 },
})
/** 그을린 쇠. 닳은 모서리만 밝다 */
const iron = ({ ironArm }: PartPalette, k = 0.42, edge = 5.4): Finish => ({
  ...{ color: times(ironArm, k), rough: 0.42, edge },
})
const brass = ({ brass: color }: PartPalette): Finish => ({ color, rough: 0.4 })
/** 열색을 받는 쇠. `glow`가 클수록 먼저 단다(character.frag의 HOT_TOOL) */
const hot = (colors: PartPalette, glow: number): Finish => ({
  ...iron(colors, glow >= 1 ? 1.35 : 0.75, glow >= 1 ? 5.4 : 3.2),
  glow,
})

function slab(part: PartBuilder, at: Vec, turn: Vec, size: Vec, tone = 1, cut?: number): void {
  const [hx, hz] = [size[0] / 2, size[2] / 2]
  part.at(at, turn, () => {
    part.loft(
      [
        { y: -size[1] / 2, hx, hz, cut },
        { y: size[1] / 2, hx, hz, cut },
      ],
      tone,
    )
  })
}
/** 둥근 단면을 아래에서 위로 잇는다. 모서리를 크게 깎아 팔각이 된다 */
const round = (rows: readonly (readonly [y: number, radius: number, tone?: number])[]): Ring[] =>
  rows.map(([y, radius, tone]) => ({ y, hx: radius, hz: radius, cut: radius * 0.58, tone }))

/** 고리 하나. +x로 누웠고 가운데가 원점이다 */
function link(part: PartBuilder, long: number, wide: number, thick: number): void {
  const [h, w] = [thick / 2, wide / 2 - thick / 2]
  for (const z of [-w, w]) slab(part, [0, 0, z], [0, 0, 0], [long, thick, thick], 1, h * 0.4)
  for (const x of [-1, 1]) {
    slab(part, [x * (long / 2 - h), 0, 0], [0, 0, 0], [thick, thick, wide], 1.1, h * 0.4)
  }
}

export const JOB_SHAPES = {
  // ── 풀무잡이: 마르고 곧은 긴 외투, 등의 손풀무 ──────────
  /** 등에 진 손풀무. 나무 널 두 장 사이의 가죽 주름 넷, 위로 솟은 두 손잡이. 등이 원점이고 −x로 두껍다 */
  stokerBellows({ part, colors }: Workshop) {
    part.at([-0.17, 0, 0], [0, QUARTER, 0], () => {
      // 이 안에서는 y가 앞, x가 아래다
      part.use({ ...hide(colors, 1.0), edge: 1.5 }).loft([
        { y: -0.15, x: 0.02, hx: 0.25, hz: 0.19, cut: 0.1, tone: 1.1 },
        { y: -0.112, x: 0.02, hx: 0.2, hz: 0.145, cut: 0.08, tone: 0.45 },
        { y: -0.075, x: 0.02, hx: 0.25, hz: 0.19, cut: 0.1, tone: 1.1 },
        { y: -0.037, x: 0.02, hx: 0.2, hz: 0.145, cut: 0.08, tone: 0.45 },
        { y: 0, x: 0.02, hx: 0.25, hz: 0.19, cut: 0.1, tone: 1.1 },
        { y: 0.037, x: 0.02, hx: 0.2, hz: 0.145, cut: 0.08, tone: 0.45 },
        { y: 0.075, x: 0.02, hx: 0.25, hz: 0.19, cut: 0.1 },
      ])
      part.use({ color: colors.wood, rough: 0.8, edge: 1.4 })
      for (const y of [-0.19, 0.1]) {
        part.loft([
          { y: y - 0.022, x: 0.02, hx: 0.28, hz: 0.215, cut: 0.12 },
          { y: y + 0.022, x: 0.02, hx: 0.28, hz: 0.215, cut: 0.12 },
        ])
      }
      part.use(brass(colors))
      slab(part, [0.02, -0.225, 0], [0, 0, 0], [0.12, 0.035, 0.12], 1, 0.05)
    })
    part.use({ color: colors.wood, rough: 0.8 })
    slab(part, [-0.09, 0.4, 0.05], [0, 0.1, 0.12], [0.055, 0.34, 0.08], 1.1)
    slab(part, [-0.4, 0.4, 0.05], [0, -0.22, 0.12], [0.055, 0.34, 0.08], 1.1)
    // 아래로 나와 불대로 이어지는 주둥이
    part.use(brass(colors))
    part.at([-0.17, -0.4, 0.02], [0, 0, 0], () => {
      part.loft(
        round([
          [0, 0.04],
          [0.16, 0.085],
        ]),
      )
    })
  },
  /** 허리 뒤의 불씨통. 숯이 열색으로 단다. 바닥이 원점이다 */
  stokerPot({ part, colors }: Workshop) {
    part.use(hot(colors, 0.33)).loft(
      round([
        [0, 0.085],
        [0.05, 0.115],
        [0.18, 0.115],
        [0.21, 0.095, 0.6],
      ]),
    )
    part.use(hot(colors, 1)).loft(
      round([
        [0.2, 0.125],
        [0.235, 0.125],
      ]),
    )
    slab(part, [0.03, 0.25, 0.02], [0.4, 0.2, 0], [0.09, 0.05, 0.08])
    slab(part, [-0.04, 0.25, -0.02], [-0.3, 0, 0.2], [0.09, 0.05, 0.09])
  },
  /** 불대. 오른손이 쥔 자리가 원점이고 +y가 주둥이 쪽이다. 길이 1.6 m(주둥이까지 1.9 m) */
  stokerPipe({ part, colors }: Workshop) {
    part.use(iron(colors, 0.6, 3)).loft(
      round([
        [-0.42, 0.05],
        [1.16, 0.058],
      ]),
    )
    part.use(hide(colors, 0.8))
    for (const [low, high] of [
      [-0.13, 0.13],
      [0.36, 0.62],
    ]) {
      part.loft(
        round([
          [low, 0.07],
          [high, 0.07],
        ]),
      )
    }
    part.use(brass(colors))
    for (const [low, high, radius] of [
      [-0.5, -0.38, 0.085],
      [0.74, 0.8, 0.078],
      [1.06, 1.16, 0.09],
    ]) {
      part.loft(
        round([
          [low, radius],
          [high, radius],
        ]),
      )
    }
  },
  /** 불대의 주둥이. 물린 자리가 원점이고 +y로 벌어진다. 계열마다 늘여 쓴다 */
  stokerNozzle({ part, colors }: Workshop) {
    part.use(hot(colors, 0.33)).loft(
      round([
        [0, 0.07],
        [0.1, 0.08],
        [0.24, 0.115],
      ]),
    )
    part.use(hot(colors, 0.66)).loft(
      round([
        [0.23, 0.115],
        [0.34, 0.15],
      ]),
    )
    part.use(hot(colors, 1)).loft(
      round([
        [0.33, 0.165],
        [0.4, 0.175],
        [0.41, 0.13, 0.7],
      ]),
    )
  },

  // ── 사슬꾼: 가장 넓은 어깨, 감은 사슬 ──────────────────
  /** 사슬을 쥔 짧은 손잡이. 손이 원점이다 */
  chainerGrip({ part, colors }: Workshop) {
    part.use(hide(colors, 0.8)).loft(
      round([
        [-0.12, 0.05],
        [0.12, 0.05],
      ]),
    )
    part.use(iron(colors, 0.8, 2.4)).loft(
      round([
        [0.1, 0.08],
        [0.17, 0.08],
      ]),
    )
  },
  /** 무기가 되는 굵은 사슬의 고리. 가운데가 원점이고 +x로 0.34 m 누웠다 */
  chainerLink({ part, colors }: Workshop) {
    part.use(iron(colors, 1.05, 1.8))
    link(part, 0.34, 0.17, 0.055)
  },
  /** 사슬 끝의 모난 추. 매단 자리가 원점이고 +x로 0.5 m다 */
  chainerWeight({ part, colors, rng }: Workshop) {
    part.at([0, 0, 0], [0, QUARTER, 0], () => {
      part.use(iron(colors, 0.6, 3)).loft([
        { y: -0.04, hx: 0.06, hz: 0.06 },
        { y: 0.08, hx: 0.075, hz: 0.075 },
      ])
      part.use(hot(colors, 0.33)).loft([
        { y: 0.05, hx: 0.12, hz: 0.12, cut: 0.05 },
        { y: 0.15, hx: 0.19, hz: 0.19, cut: 0.06 },
        { y: 0.36, hx: 0.2, hz: 0.2, cut: 0.06 },
      ])
      part.use(hot(colors, 1)).loft([
        { y: 0.35, hx: 0.215, hz: 0.215, cut: 0.065 },
        { y: 0.44, hx: 0.215, hz: 0.215, cut: 0.065 },
      ])
      part.use(hot(colors, 0.66)).loft([
        { y: 0.43, hx: 0.18, hz: 0.18, cut: 0.055 },
        { y: 0.49, hx: 0.13, hz: 0.13, cut: 0.04 },
      ])
      part.use(hot(colors, 1))
      for (const side of [1, -1]) {
        part.crack(
          [
            [0.12, 0.17, side],
            [0.02, 0.23, side],
            [-0.05, 0.27, side],
            [-0.12, 0.34, side],
          ],
          [0, 0, -side],
          0.055,
          rng,
        )
      }
    })
  },
  /** 뾰족추의 부리. 추의 앞면에 붙고 +x로 0.4 m다 */
  chainerSpike({ part, colors }: Workshop) {
    part.use(hot(colors, 0.66)).spike([0, 0, 0], [0.42, 0, 0], 0.17, 6)
    part.use(hot(colors, 1)).spike([0.2, 0, 0], [0.46, 0, 0], 0.1, 6)
  },

  // ── 날벼림이: 낮고 좁은 몸, 뒤로 날리는 띠 ─────────────
  /** 끌날의 자루. 쥔 자리가 원점이고 날은 +y에 물린다 */
  edgerHandle({ part, colors }: Workshop) {
    part.use({ color: colors.wood, rough: 0.8 }).loft(
      round([
        [-0.13, 0.045],
        [0.1, 0.045],
      ]),
    )
    part.use(brass(colors)).loft([
      { y: 0.08, hx: 0.055, hz: 0.085, cut: 0.02 },
      { y: 0.13, hx: 0.055, hz: 0.085, cut: 0.02 },
    ])
  },
  /** 끌날. 물린 자리가 원점이고 +y로 0.56 m, 넓은 면이 ±x다 */
  edgerBlade({ part, colors }: Workshop) {
    part.use(hot(colors, 0.33)).loft([
      { y: 0, hx: 0.032, hz: 0.05, cut: 0.012 },
      { y: 0.08, hx: 0.036, hz: 0.07, cut: 0.02 },
      { y: 0.36, hx: 0.032, hz: 0.082, cut: 0.02 },
    ])
    // 비스듬히 벼린 날 끝. 먼저 단다
    part.use(hot(colors, 1)).loft([
      { y: 0.35, hx: 0.036, hz: 0.088, cut: 0.02 },
      { y: 0.45, z: 0.012, hx: 0.026, hz: 0.078, cut: 0.014 },
      { y: 0.56, z: 0.06, hx: 0.008, hz: 0.03, cut: 0.004 },
    ])
    part.use(hot(colors, 1))
    slab(part, [0, 0.21, 0.08], [0, 0, 0], [0.026, 0.3, 0.03], 1, 0.006)
  },
} as const satisfies Record<string, (workshop: Workshop) => void>

/** 종메 재질(열색)로 그리는 새 형상 */
export const JOB_HOT: readonly string[] = [
  ...['stokerPot', 'stokerNozzle', 'chainerWeight', 'chainerSpike', 'edgerBlade'],
]
