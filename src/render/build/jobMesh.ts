// 직업 셋의 옷과 무기(04의 10.2절): 풀무잡이(stoker), 사슬꾼(chainer), 날벼림이(edger). +x가 앞, +z가 오른쪽이다.
// 굳은 왼팔은 담금장이의 것을 그대로 쓴다. `HOT_SHAPES`만 열색으로 단다.
import type { RngState } from '../../shared/rng.ts'
import { TINTED, times } from './finishes.ts'
import type { Finish, PartBuilder, Ring } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}
type Rgb = readonly [number, number, number]
type Vec = readonly [number, number, number]

const BACK = Math.PI
const QUARTER = Math.PI / 2

/** 물들인 천. 면마다 튀지 않게 고르게 둔다 */
const cloth = (color: Rgb): Finish => ({
  ...{ color, rough: 0.92, smooth: 1 },
  rust: { color, share: 0, clean: [0.96, 1.04] },
})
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

/** 깊은 그늘과 보안대. 넷 다 얼굴을 가린다(04의 10.1절) */
function visor(part: PartBuilder, colors: PartPalette, own: Finish, x: number, y: number): void {
  part.use({ color: times(colors.iron, 0.6), rough: 0.8 })
  slab(part, [x, y, 0], [0, -0.3, 0], [0.12, 0.23, 0.2], 0.22)
  part.use(own)
  for (const side of [-1, 1]) {
    slab(part, [x - 0.01, y + 0.01, side * 0.108], [0, -0.2, side * 0.12], [0.1, 0.23, 0.032], 0.85)
  }
  part.use(brass(colors))
  slab(part, [x + 0.06, y - 0.005, 0], [0, -0.2, 0], [0.045, 0.055, 0.17])
}

interface Hem {
  y: number
  rx: number
  rz: number
  spread: number
  fold: number
}
/** 앞이나 뒤가 트인 두꺼운 자락. `middle`은 자락의 가운데가 향하는 각이다 */
function skirt(part: PartBuilder, rows: readonly Hem[], middle: number, columns: number): void {
  const THICK = 0.035
  const last = rows.length - 1
  const at = (row: number, c: number, inner: number): Vec => {
    const { y, rx, rz, spread, fold } = rows[row]
    const angle = middle + ((c / columns) * 2 - 1) * spread
    const r = 1 + (c % 2 === 0 ? -fold : fold) * 4
    const drop = row === last ? 0.035 * Math.sin(c * 2.3) : 0
    return [(rx * r - inner) * Math.cos(angle), y + drop, (rz * r - inner) * Math.sin(angle)]
  }
  for (let row = 0; row < last; row++) {
    for (let c = 0; c < columns; c++) {
      const tone = (c % 2 ? 1.1 : 0.84) * (1 - 0.1 * row)
      const [a, b, d, e] = [
        at(row + 1, c, 0),
        at(row, c, 0),
        at(row, c + 1, 0),
        at(row + 1, c + 1, 0),
      ]
      part.face([a, b, d, e], tone)
      part.face(
        [
          at(row + 1, c, THICK),
          at(row + 1, c + 1, THICK),
          at(row, c + 1, THICK),
          at(row, c, THICK),
        ],
        0.4,
      )
    }
    part.face([at(row, 0, THICK), at(row, 0, 0), at(row + 1, 0, 0), at(row + 1, 0, THICK)], 1.2)
    part.face(
      [
        at(row + 1, columns, THICK),
        at(row + 1, columns, 0),
        at(row, columns, 0),
        at(row, columns, THICK),
      ],
      1.2,
    )
  }
  for (let c = 0; c < columns; c++) {
    part.face([at(last, c, THICK), at(last, c, 0), at(last, c + 1, 0), at(last, c + 1, THICK)], 1.2)
    part.face([at(0, c, 0), at(0, c, THICK), at(0, c + 1, THICK), at(0, c + 1, 0)], 0.8)
  }
}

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
  stokerHips({ part, colors, rng }: Workshop) {
    part.use(cloth(colors.folk.madder)).cast(
      [
        { y: -0.12, rx: 0.12, rz: 0.15, tone: 0.6 },
        { y: 0.14, rx: 0.118, rz: 0.148 },
      ],
      rng,
      { sides: 9, lumps: 0.02, openTop: true },
    )
    part.use(hide(colors, 0.7))
    part.loft([
      { y: 0.04, hx: 0.14, hz: 0.17 },
      { y: 0.11, hx: 0.14, hz: 0.17 },
    ])
    part.use(brass(colors))
    slab(part, [0.145, 0.075, 0], [0, 0, 0], [0.04, 0.09, 0.1])
  },
  stokerChest({ part, colors, rng }: Workshop) {
    const coat = cloth(colors.folk.madder)
    part.use(coat).cast(
      [
        { y: -0.14, rx: 0.118, rz: 0.148, tone: 0.8 },
        { y: 0.12, x: 0.004, rx: 0.135, rz: 0.178 },
        { y: 0.3, rx: 0.135, rz: 0.215 },
        { y: 0.37, x: -0.01, rx: 0.12, rz: 0.17 },
        { y: 0.45, x: -0.005, rx: 0.085, rz: 0.1, tone: 0.2 },
      ],
      rng,
      { sides: 12, lumps: 0.03, openTop: true, openBottom: true },
    )
    // 세운 깃. 목이 길어 보인다
    part.curtain(rng, {
      ...{ y: 0.36, x: -0.012, rx: 0.135, rz: 0.2, teeth: 7 },
      ...{ drop: [0.1, 0.17], out: 0.03, gap: 0.7, tone: 0.8 },
    })
    // 풀무를 멘 가죽끈
    part.use(hide(colors, 0.8))
    for (const side of [-1, 1]) {
      slab(part, [0.13, 0.17, side * 0.11], [0, -0.03, side * 0.1], [0.045, 0.34, 0.055], 1.2)
    }
    part.use(brass(colors))
    slab(part, [0.16, 0.12, 0], [0, 0, 0], [0.03, 0.05, 0.2], 1)
  },
  stokerHead({ part, colors, rng }: Workshop) {
    // 위로 높이 솟아 뒤로 꺾인 뾰족한 두건. 넷 가운데 가장 높다
    const hood = cloth(colors.folk.madder)
    part.use(hood).cast(
      [
        { y: -0.04, x: -0.01, rx: 0.095, rz: 0.1, tone: 0.3 },
        { y: 0.07, x: -0.014, rx: 0.128, rz: 0.126, tone: 0.7 },
        { y: 0.18, x: -0.024, rx: 0.13, rz: 0.122 },
        { y: 0.28, x: -0.05, rx: 0.092, rz: 0.08 },
        { y: 0.38, x: -0.095, rx: 0.055, rz: 0.048 },
        { y: 0.47, x: -0.17, rx: 0.024, rz: 0.022 },
      ],
      rng,
      { sides: 12, lumps: 0.02 },
    )
    visor(part, colors, hood, 0.08, 0.11)
  },
  /** 발목까지 오는 외투의 자락. 앞이 갈라져 걷는 다리가 보인다. 골반이 원점이다 */
  stokerCoat({ part, colors }: Workshop) {
    part.use(cloth(colors.folk.madder))
    skirt(
      part,
      [
        { y: 0.07, rx: 0.14, rz: 0.17, spread: 2.95, fold: 0 },
        { y: -0.16, rx: 0.19, rz: 0.21, spread: 2.8, fold: 0.012 },
        { y: -0.44, rx: 0.25, rz: 0.26, spread: 2.65, fold: 0.024 },
        { y: -0.72, rx: 0.32, rz: 0.31, spread: 2.5, fold: 0.03 },
      ],
      BACK,
      12,
    )
  },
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
  chainerHips({ part, colors, rng }: Workshop) {
    part.use(cloth(times(colors.folk.moss, 0.8))).cast(
      [
        { y: -0.17, rx: 0.17, rz: 0.22, tone: 0.7 },
        { y: 0.08, rx: 0.175, rz: 0.225 },
      ],
      rng,
      { sides: 10, lumps: 0.03, openTop: true },
    )
    part.use(hide(colors, 0.8))
    part.loft([
      { y: 0.0, hx: 0.205, hz: 0.255 },
      { y: 0.13, hx: 0.205, hz: 0.255 },
    ])
    part.use(iron(colors, 0.6, 3))
    slab(part, [0.21, 0.065, 0], [0, 0, 0], [0.05, 0.16, 0.2])
  },
  chainerChest({ part, colors, rng }: Workshop) {
    part.use(cloth(colors.folk.moss)).cast(
      [
        { y: -0.13, rx: 0.18, rz: 0.235, tone: 0.8 },
        { y: 0.06, x: 0.01, rx: 0.215, rz: 0.29 },
        { y: 0.27, rx: 0.215, rz: 0.345 },
        { y: 0.38, x: -0.02, rx: 0.17, rz: 0.26 },
        { y: 0.44, x: -0.01, rx: 0.11, rz: 0.13, tone: 0.2 },
      ],
      rng,
      { sides: 14, lumps: 0.05, openTop: true, openBottom: true },
    )
    // 목을 두른 쇠 깃
    part.use(iron(colors, 0.5, 4)).loft([
      { y: 0.34, x: -0.01, hx: 0.16, hz: 0.19, cut: 0.08, open: true },
      { y: 0.44, x: -0.02, hx: 0.175, hz: 0.2, cut: 0.09 },
    ])
  },
  chainerHead({ part, colors, rng }: Workshop) {
    // 어깨 사이에 묻힌 낮고 둥근 두건과 이마의 쇠테
    const hood = cloth(times(colors.folk.moss, 0.85))
    part.use(hood).cast(
      [
        { y: -0.04, x: -0.01, rx: 0.115, rz: 0.12, tone: 0.3 },
        { y: 0.07, x: -0.018, rx: 0.148, rz: 0.15, tone: 0.75 },
        { y: 0.17, x: -0.025, rx: 0.142, rz: 0.14 },
        { y: 0.235, x: -0.035, rx: 0.095, rz: 0.09 },
      ],
      rng,
      { sides: 12, lumps: 0.03 },
    )
    part.use(iron(colors, 0.55, 3.4))
    slab(part, [0.06, 0.205, 0], [0, -0.5, 0], [0.16, 0.05, 0.22])
    visor(part, colors, hood, 0.092, 0.09)
  },
  /** 층층이 겹친 쇠 어깨받이. 어깨가 원점이고 +z가 바깥이다 */
  chainerPauldron({ part, colors }: Workshop) {
    part.use(iron(colors, 0.6, 3.2))
    slab(part, [0, -0.12, 0.09], [0, 0, -0.5], [0.3, 0.05, 0.2], 0.9, 0.06)
    slab(part, [0, -0.03, 0.06], [0, 0, -0.32], [0.37, 0.055, 0.28], 1, 0.08)
    part.loft([
      { y: 0.0, hx: 0.2, hz: 0.18, cut: 0.09 },
      { y: 0.06, hx: 0.19, hz: 0.165, cut: 0.08 },
      { y: 0.12, hx: 0.1, hz: 0.085, cut: 0.05 },
    ])
    part.use(brass(colors))
    for (const x of [-0.13, 0.13]) slab(part, [x, 0.065, 0.06], [0, 0, 0], [0.06, 0.05, 0.06])
  },
  /** 왼어깨에서 오른허리로 비스듬히 두 번 감은 사슬. 가슴이 원점이다 */
  chainerWrap({ part, colors }: Workshop) {
    part.use(iron(colors, 0.95, 2))
    const COUNT = 11
    for (const [drop, wide] of [
      [0.12, 1],
      [0.0, 1.03],
    ]) {
      for (let i = 0; i < COUNT; i++) {
        const angle = (i / COUNT) * 2 * Math.PI
        const [c, s] = [Math.cos(angle), Math.sin(angle)]
        // 왼쪽(−z)이 높다
        const at: Vec = [0.24 * wide * c, drop - 0.2 * s, 0.32 * wide * s]
        const flat = i % 2 === 0
        slab(
          part,
          at,
          [angle + QUARTER, 0.5 * Math.cos(angle), 0],
          [0.17, flat ? 0.1 : 0.045, flat ? 0.045 : 0.1],
          flat ? 1.15 : 0.8,
          0.016,
        )
      }
    }
  },
  /** 팔뚝에 감은 사슬 세 겹. 팔꿈치가 원점이다 */
  chainerCoil({ part, colors }: Workshop) {
    part.use(iron(colors, 0.95, 2))
    for (const y of [-0.24, -0.165, -0.09]) {
      slab(part, [0, y, 0], [0, 0.16, 0.12], [0.2, 0.05, 0.19], 1, 0.06)
    }
  },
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
  edgerHips({ part, colors, rng }: Workshop) {
    const own = cloth(times(colors.folk.indigo, 0.9))
    part.use(own).cast(
      [
        { y: -0.14, rx: 0.112, rz: 0.142, tone: 0.7 },
        { y: 0.13, rx: 0.108, rz: 0.135 },
      ],
      rng,
      { sides: 9, lumps: 0.02, openTop: true },
    )
    // 허벅지의 절반까지 오는 짧은 자락
    part.curtain(rng, {
      ...{ y: 0.04, rx: 0.115, rz: 0.145, teeth: 6 },
      ...{ drop: [0.17, 0.25], out: 0.045, gap: 0.55, tone: 0.95 },
    })
    part.use(cloth(colors.folk.ochre)).loft([
      { y: 0.03, hx: 0.13, hz: 0.158 },
      { y: 0.12, hx: 0.13, hz: 0.158 },
    ])
  },
  edgerChest({ part, colors, rng }: Workshop) {
    part.use(cloth(colors.folk.indigo)).cast(
      [
        { y: -0.13, rx: 0.108, rz: 0.135, tone: 0.8 },
        { y: 0.12, x: 0.004, rx: 0.125, rz: 0.165 },
        { y: 0.28, rx: 0.125, rz: 0.19 },
        { y: 0.36, x: -0.008, rx: 0.105, rz: 0.14 },
        { y: 0.42, rx: 0.075, rz: 0.08, tone: 0.25 },
      ],
      rng,
      { sides: 11, lumps: 0.025, openTop: true, openBottom: true },
    )
    // 엇갈려 멘 끈과 목에 감은 띠
    part.use(hide(colors, 0.9))
    for (const side of [-1, 1]) {
      slab(part, [0.125, 0.13, 0], [0, 0, side * 0.62], [0.035, 0.36, 0.05], 1.2)
      slab(part, [-0.125, 0.13, 0], [0, 0, side * 0.62], [0.035, 0.36, 0.05], 1.2)
    }
    part.use(cloth(colors.folk.ochre)).loft([
      { y: 0.33, x: -0.005, hx: 0.125, hz: 0.14, cut: 0.07 },
      { y: 0.42, x: -0.005, hx: 0.115, hz: 0.12, cut: 0.065 },
    ])
  },
  edgerHead({ part, colors, rng }: Workshop) {
    // 머리에 붙는 얕은 두건. 이마를 띠로 묶었다
    const hood = cloth(colors.folk.indigo)
    part.use(hood).cast(
      [
        { y: -0.03, x: -0.01, rx: 0.085, rz: 0.09, tone: 0.3 },
        { y: 0.07, x: -0.014, rx: 0.12, rz: 0.115, tone: 0.75 },
        { y: 0.17, x: -0.024, rx: 0.12, rz: 0.108 },
        { y: 0.24, x: -0.045, rx: 0.075, rz: 0.066 },
      ],
      rng,
      { sides: 11, lumps: 0.02 },
    )
    part.use(cloth(colors.folk.ochre))
    slab(part, [-0.012, 0.185, 0], [0, -0.12, 0], [0.24, 0.05, 0.225], 1.1, 0.09)
    visor(part, colors, hood, 0.074, 0.085)
  },
  /** 매듭에서 늘어진 띠 두 가닥. 매듭이 원점이고 −y로 1 m다 */
  edgerSash({ part, colors }: Workshop) {
    part.use(cloth(colors.folk.ochre))
    for (const [side, long] of [
      [1, 1],
      [-1, 0.84],
    ]) {
      const rings: Ring[] = Array.from({ length: 7 }, (_, i) => {
        const t = 1 - i / 6
        return {
          y: -long * t,
          x: 0.035 * Math.sin(5.2 * t + side),
          z: side * (0.035 + 0.1 * t) + 0.03 * Math.sin(4 * t),
          ...{ hx: 0.014, hz: 0.045 + 0.022 * t, cut: 0.006, tone: i % 2 ? 0.9 : 1.1 },
        }
      })
      part.loft(rings)
    }
    slab(part, [0, 0, 0], [0, 0, 0], [0.07, 0.09, 0.11], 1)
  },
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
  /** 팔뚝과 정강이에 감은 천. 관절이 원점이고 아래로 뻗는다 */
  edgerWrap({ part, colors }: Workshop) {
    part.use({ ...TINTED, color: times(colors.cloth, 0.6), rough: 0.9, smooth: 0.3 })
    for (const [y, r] of [
      [-0.25, 0.074],
      [-0.19, 0.078],
      [-0.13, 0.08],
    ]) {
      slab(part, [0, y, 0], [0, 0.1, 0.08], [2 * r, 0.045, 2 * r], 1, 0.045)
    }
  },
} as const satisfies Record<string, (workshop: Workshop) => void>

/** 종메 재질(열색)로 그리는 새 형상 */
export const JOB_HOT: readonly string[] = [
  ...['stokerPot', 'stokerNozzle', 'chainerWeight', 'chainerSpike', 'edgerBlade'],
]
