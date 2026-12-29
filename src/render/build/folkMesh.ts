// 물목 마을 사람들의 형상(04의 10.6절). 뼈의 원점은 다른 인물과 같고 +x가 앞, +z가 오른쪽이다.
// 적은 쇠허물이고 이들은 사람이다. 살빛과 바랜 천을 쓰고, 달군 틈이 없으며, 거칠기가 모두 천의 쪽(0.8~)에 있다.
// 28 m 위에서는 얼굴보다 윤곽이 먼저 읽히므로 저마다 하는 일을 말하는 큰 덩어리를 하나씩 지닌다.
import type { RngState } from '../../shared/rng.ts'
import { times } from './finishes.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

type Rgb = readonly [r: number, g: number, b: number]
type Vec = readonly [x: number, y: number, z: number]
/** 살빛과 천의 알베도(선형). 값은 materials/palette.ts가 준다 */
export interface FolkPaints {
  skin: Rgb
  skinWarm: Rgb
  hairDark: Rgb
  hairGray: Rgb
  hairWhite: Rgb
  dark: Rgb
  linen: Rgb
  madder: Rgb
  ochre: Rgb
  moss: Rgb
  rust: Rgb
  indigo: Rgb
  umber: Rgb
  slate: Rgb
  soot: Rgb
  wool: Rgb
  straw: Rgb
  hide: Rgb
  iron: Rgb
  brass: Rgb
  lamp: Rgb
}
export interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

export const cloth = (color: Rgb): Finish => ({
  color,
  rough: 0.92,
  smooth: 0.7,
  edge: 1.1,
  rust: { color, share: 0, clean: [0.94, 1.06] },
})
const skin = (color: Rgb): Finish => ({ color, rough: 0.82, smooth: 0.8, edge: 1.06 })
export const plain = (color: Rgb, edge = 1.25): Finish => ({ color, rough: 0.84, edge })
export const metal = (color: Rgb): Finish => ({ color, rough: 0.44, edge: 1.7 })
export const leather = ({ hide: color }: FolkPaints): Finish => ({
  color,
  rough: 0.84,
  smooth: 0.4,
  edge: 1.35,
})

/** 모서리를 깎은 상자 */
export const chunk = (part: PartBuilder, at: Vec, size: Vec, turn: Vec = [0, 0, 0], tone = 1) =>
  part.at(at, turn, () => {
    const [hx, hz] = [size[0] / 2, size[2] / 2]
    part.loft(
      [
        { y: -size[1] / 2, hx, hz },
        { y: size[1] / 2, hx, hz },
      ],
      tone,
    )
  })

/** 가는 막대. y를 따라 선다 */
export const rod = (part: PartBuilder, low: number, high: number, radius: number, x = 0, z = 0) =>
  part.loft([
    { y: low, x, z, hx: radius, hz: radius },
    { y: high, x, z, hx: radius * 0.86, hz: radius * 0.86 },
  ])

/** 목에서 이마까지. 코와 눈썹과 눈이 있어 보는 쪽이 읽힌다. 머리 위는 저마다 다르다 */
export function face(part: PartBuilder, C: FolkPaints, hair: Rgb, tone: Rgb = C.skin): void {
  part.use(skin(tone)).loft([
    { y: -0.06, x: -0.01, hx: 0.062, hz: 0.062, open: true },
    { y: 0.03, x: 0.0, hx: 0.07, hz: 0.068 },
    { y: 0.06, x: 0.022, hx: 0.094, hz: 0.084 },
    { y: 0.15, x: 0.012, hx: 0.118, hz: 0.108 },
    { y: 0.25, x: 0.0, hx: 0.12, hz: 0.108 },
    { y: 0.3, x: -0.005, hx: 0.085, hz: 0.08 },
  ])
  chunk(part, [0.142, 0.138, 0], [0.05, 0.07, 0.04], [0, -0.25, 0], 1.08)
  part.use(plain(times(hair, 0.8)))
  for (const side of [-1, 1]) {
    chunk(part, [0.128, 0.205, side * 0.052], [0.03, 0.022, 0.062])
  }
  part.use(plain(C.dark))
  for (const side of [-1, 1]) {
    chunk(part, [0.126, 0.172, side * 0.048], [0.016, 0.026, 0.03])
  }
}

/** 다리를 덮는 치마나 겉옷 자락. 허리에서 `hem`까지 여덟모로 퍼지고 세로 주름이 접힌다 */
export function skirt(
  part: PartBuilder,
  color: Rgb,
  hem: number,
  [rx, rz]: readonly [number, number],
  waist: readonly [number, number] = [0.14, 0.175],
): void {
  part.use(cloth(color)).loft([
    { y: hem, x: -0.01, hx: rx, hz: rz, tone: 0.72 },
    { y: hem * 0.72, x: -0.008, hx: rx * 0.9, hz: rz * 0.9, tone: 0.9 },
    { y: hem * 0.3, hx: waist[0] + (rx - waist[0]) * 0.42, hz: waist[1] + (rz - waist[1]) * 0.45 },
    { y: 0.12, hx: waist[0], hz: waist[1] },
    { y: 0.2, hx: waist[0] * 0.95, hz: waist[1] * 0.92, open: true },
  ])
  // 접힌 등성이
  for (const [angle, tone] of [
    [0.65, 1.12],
    [-0.7, 1.02],
    [1.7, 0.95],
    [-1.75, 1.1],
    [2.6, 0.9],
    [-2.5, 1],
  ] as const) {
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    part.loft(
      [
        { y: hem + 0.012, x: rx * 0.97 * c, z: rz * 0.97 * s, hx: 0.05, hz: 0.05 },
        {
          y: hem * 0.25,
          x: (waist[0] + (rx - waist[0]) * 0.36) * c,
          z: (waist[1] + (rz - waist[1]) * 0.38) * s,
          hx: 0.022,
          hz: 0.022,
        },
      ],
      tone,
    )
  }
}

/** 가슴과 어깨. 원점은 가슴뼈이고 허리까지 덮는다 */
export function torso(part: PartBuilder, color: Rgb, shoulder: number, girth = 1, tone = 1): void {
  part.use(cloth(color)).loft(
    [
      { y: -0.14, hx: 0.135 * girth, hz: 0.17 * girth, tone: 0.86 },
      { y: 0.04, x: 0.005, hx: 0.15 * girth, hz: 0.19 * girth },
      { y: 0.2, x: 0.002, hx: 0.16 * girth, hz: shoulder * 0.86 },
      { y: 0.31, x: -0.01, hx: 0.13 * girth, hz: shoulder },
      { y: 0.38, x: -0.015, hx: 0.085, hz: shoulder * 0.55 },
      { y: 0.42, x: -0.012, hx: 0.07, hz: 0.08 },
    ],
    tone,
  )
}

/** 허리띠와 버클 */
export function belt(
  part: PartBuilder,
  C: FolkPaints,
  y: number,
  half: readonly [number, number],
): void {
  part.use(leather(C)).loft([
    { y: y - 0.03, hx: half[0], hz: half[1] },
    { y: y + 0.03, hx: half[0], hz: half[1] },
  ])
  part.use(metal(C.brass))
  chunk(part, [half[0] + 0.004, y, 0], [0.022, 0.07, 0.08])
}

/** 매듭을 지은 보따리 */
export function bundle(part: PartBuilder, at: Vec, size: number, color: Rgb, turn = 0): void {
  part.use(cloth(color)).at(at, [turn, 0, 0], () => {
    // 크게 깎아야 천으로 싼 것처럼 둥글다
    const cut = 0.14
    part.loft([
      { y: -size * 0.62, hx: size * 0.62, hz: size * 0.72, cut, tone: 0.75 },
      { y: -size * 0.1, hx: size * 0.8, hz: size, cut, tone: 1 },
      { y: size * 0.42, hx: size * 0.58, hz: size * 0.74, cut, tone: 1.1 },
      { y: size * 0.62, hx: size * 0.16, hz: size * 0.2, cut },
    ])
    for (const side of [-1, 1]) {
      chunk(
        part,
        [0, size * 0.72, side * size * 0.24],
        [size * 0.14, size * 0.16, size * 0.42],
        [0, 0, side * 0.5],
        1.2,
      )
    }
  })
}

export const FOLK_SHAPES = {
  // ── 대장장이. 넓은 어깨, 가죽 앞치마, 망치 ──────────────────
  folkSmithCoat({ part, colors: { folk: C } }: Workshop) {
    skirt(part, C.soot, -0.42, [0.2, 0.235], [0.165, 0.205])
    // 무릎까지 내려온 가죽 앞치마
    part.use(leather(C))
    chunk(part, [0.2, -0.2, 0], [0.045, 0.6, 0.38], [0, -0.13, 0], 1.12)
    chunk(part, [0.238, -0.28, 0.0], [0.03, 0.17, 0.22], [0, -0.13, 0], 1.5)
    belt(part, C, 0.1, [0.178, 0.216])
    // 허리에 꽂은 집게
    part.use(metal(C.iron)).at([0.02, 0.02, 0.24], [0, 0.25, 0.1], () => {
      rod(part, -0.34, 0.14, 0.017, 0.02)
      rod(part, -0.34, 0.14, 0.017, -0.025)
    })
  },
  folkSmithTorso({ part, colors: { folk: C } }: Workshop) {
    torso(part, C.umber, 0.33, 1.2)
    part.use(leather(C))
    chunk(part, [0.176, 0.06, 0], [0.05, 0.42, 0.3], [0, 0.03, 0], 1.12)
    for (const side of [-1, 1]) {
      chunk(part, [0.075, 0.335, side * 0.13], [0.24, 0.035, 0.055], [0, 0.42, 0], 1.3)
      chunk(part, [-0.13, 0.2, side * 0.1], [0.04, 0.4, 0.055], [0, 0.1, side * 0.35], 1.1)
    }
    // 어깨가 드러난 짧은 소매
    part.use(cloth(times(C.umber, 0.85)))
    for (const side of [-1, 1]) chunk(part, [-0.01, 0.29, side * 0.31], [0.2, 0.17, 0.12])
  },
  folkSmithHead({ part, colors: { folk: C } }: Workshop) {
    face(part, C, C.hairDark, C.skinWarm)
    // 깎은 머리에 두른 띠, 가슴까지 오는 수염
    part.use(cloth(C.madder)).loft([
      { y: 0.225, x: -0.002, hx: 0.129, hz: 0.117 },
      { y: 0.272, x: -0.004, hx: 0.122, hz: 0.11 },
    ])
    chunk(part, [-0.14, 0.2, 0.02], [0.03, 0.14, 0.06], [0, -0.25, 0.2])
    part.use(plain(C.hairDark, 1.3)).loft([
      { y: -0.13, x: 0.085, hx: 0.03, hz: 0.045 },
      { y: -0.02, x: 0.075, hx: 0.062, hz: 0.085 },
      { y: 0.07, x: 0.06, hx: 0.082, hz: 0.104 },
      { y: 0.12, x: 0.055, hx: 0.084, hz: 0.112 },
    ])
  },
  /** 짧은 자루의 벼름망치. 원점은 쥔 자리다 */
  folkHammer({ part, colors }: Workshop) {
    const { folk: C } = colors
    part.use(plain(colors.wood))
    rod(part, -0.16, 0.4, 0.024)
    part.use(metal(C.iron)).at([0, 0.4, 0], [0, Math.PI / 2, 0], () => {
      part.loft([
        { y: -0.17, hx: 0.04, hz: 0.07 },
        { y: -0.06, hx: 0.075, hz: 0.08 },
        { y: 0.15, hx: 0.08, hz: 0.085 },
      ])
    })
  },

  // ── 잡화상. 머릿수건과 바구니 ─────────────────────────
  folkGrocerCoat({ part, colors: { folk: C } }: Workshop) {
    skirt(part, C.moss, -0.72, [0.33, 0.35], [0.14, 0.17])
    part.use(cloth(C.linen))
    chunk(part, [0.215, -0.29, 0], [0.03, 0.66, 0.32], [0, -0.225, 0], 1.15)
    belt(part, C, 0.12, [0.15, 0.18])
  },
  folkGrocerTorso({ part, colors: { folk: C } }: Workshop) {
    torso(part, C.ochre, 0.225, 0.98)
    // 어깨에 두르고 앞에서 여민 숄
    part.use(cloth(C.madder)).loft([
      { y: 0.1, x: 0.0, hx: 0.175, hz: 0.235, tone: 0.8 },
      { y: 0.27, x: -0.005, hx: 0.165, hz: 0.255 },
      { y: 0.39, x: -0.01, hx: 0.092, hz: 0.12 },
    ])
    chunk(part, [0.175, 0.08, 0], [0.03, 0.18, 0.12], [0, -0.05, 0], 1.15)
  },
  folkGrocerHead({ part, colors: { folk: C } }: Workshop) {
    face(part, C, C.hairDark)
    // 이마를 덮고 뒤에서 묶은 머릿수건
    part.use(cloth(C.linen)).loft([
      { y: 0.03, x: -0.085, hx: 0.062, hz: 0.09, tone: 0.8 },
      { y: 0.14, x: -0.055, hx: 0.1, hz: 0.128 },
      { y: 0.235, x: -0.018, hx: 0.138, hz: 0.13 },
      { y: 0.31, x: -0.025, hx: 0.112, hz: 0.1 },
      { y: 0.35, x: -0.035, hx: 0.06, hz: 0.055 },
    ])
    part.use(cloth(C.madder)).loft([
      { y: 0.225, x: -0.014, hx: 0.143, hz: 0.135 },
      { y: 0.255, x: -0.016, hx: 0.141, hz: 0.132 },
    ])
    for (const side of [-1, 1]) {
      chunk(part, [-0.17, 0.06, side * 0.05], [0.035, 0.18, 0.07], [0, -0.35, side * 0.4], 1.1)
    }
  },
  /** 팔에 건 바구니. 원점은 손목이고 아래로 매달린다 */
  folkBasket({ part, colors: { folk: C } }: Workshop) {
    part.use(plain(C.straw)).loft([
      { y: -0.36, x: 0.02, hx: 0.13, hz: 0.17, tone: 0.8 },
      { y: -0.2, x: 0.02, hx: 0.17, hz: 0.22 },
      { y: -0.17, x: 0.02, hx: 0.18, hz: 0.23, tone: 1.2 },
    ])
    for (const side of [-1, 1]) {
      chunk(part, [0.02, -0.08, side * 0.13], [0.03, 0.24, 0.03], [0, 0, side * -0.75], 1.15)
    }
    const goods = [C.madder, C.ochre, C.moss, C.madder, C.linen]
    goods.forEach((color, i) => {
      part.use(plain(times(color, 1.25)))
      const angle = i * 1.4
      chunk(
        part,
        [0.02 + 0.08 * Math.cos(angle), -0.145 + 0.012 * i, 0.12 * Math.sin(angle)],
        [0.1, 0.09, 0.1],
        [angle, 0, 0],
      )
    })
  },

  // ── 보따리장수. 등보다 큰 보따리 ─────────────────────────
  folkPeddlerCoat({ part, colors: { folk: C } }: Workshop) {
    skirt(part, C.rust, -0.36, [0.215, 0.235], [0.15, 0.18])
    belt(part, C, 0.1, [0.16, 0.19])
    part.use(leather(C))
    chunk(part, [0.08, -0.05, 0.21], [0.17, 0.17, 0.08], [0, 0, 0.1], 1.2)
    part.use(cloth(C.ochre))
    chunk(part, [0.06, -0.08, -0.215], [0.13, 0.2, 0.07], [0, 0, -0.1])
  },
  folkPeddlerTorso({ part, colors: { folk: C } }: Workshop) {
    torso(part, C.rust, 0.235, 1.02)
    part.use(cloth(C.straw)).loft([
      { y: 0.29, x: 0, hx: 0.14, hz: 0.15 },
      { y: 0.4, x: 0, hx: 0.115, hz: 0.12 },
    ])
    part.use(leather(C))
    for (const side of [-1, 1]) {
      chunk(part, [0.15, 0.17, side * 0.12], [0.04, 0.36, 0.055], [0, 0.12, 0], 1.3)
    }
  },
  /** 등에 진 짐. 원점은 가슴뼈다. 머리보다 높고 어깨보다 넓다 */
  folkPack({ part, colors: { folk: C } }: Workshop) {
    // 지게의 살
    part.use(plain(C.straw))
    for (const side of [-1, 1]) {
      chunk(part, [-0.21, 0.24, side * 0.24], [0.045, 1.15, 0.045], [0, 0.05, 0], 0.85)
    }
    bundle(part, [-0.42, 0.02, 0], 0.36, C.moss)
    bundle(part, [-0.4, 0.46, 0.13], 0.27, C.madder, 0.4)
    bundle(part, [-0.38, 0.43, -0.2], 0.23, C.ochre, -0.5)
    // 맨 위에 가로로 묶은 둥근 자리
    part.use(cloth(C.linen)).at([-0.36, 0.78, 0], [0, 0, Math.PI / 2], () => {
      part.loft([
        { y: -0.44, hx: 0.115, hz: 0.115, cut: 0.066 },
        { y: 0.44, hx: 0.115, hz: 0.115, cut: 0.066 },
      ])
      part.use(leather(C))
      for (const y of [-0.24, 0.24]) {
        part.loft([
          { y: y - 0.025, hx: 0.124, hz: 0.124, cut: 0.07 },
          { y: y + 0.025, hx: 0.124, hz: 0.124, cut: 0.07 },
        ])
      }
    })
    // 옆에 매단 냄비와 국자
    part.use(metal(C.brass)).at([-0.42, 0.02, 0.42], [0, 0, Math.PI / 2], () => {
      part.loft([
        { y: -0.03, hx: 0.13, hz: 0.13, cut: 0.076 },
        { y: 0.05, hx: 0.1, hz: 0.1, cut: 0.058 },
      ])
    })
    part.use(metal(C.iron))
    chunk(part, [-0.42, 0.02, -0.42], [0.04, 0.44, 0.03], [0, 0.2, 0])
  },
  folkPeddlerHead({ part, colors: { folk: C } }: Workshop) {
    face(part, C, C.hairDark, C.skinWarm)
    // 챙이 넓은 짚모자
    part.use(plain(C.straw, 1.15)).loft([
      { y: 0.232, x: 0, hx: 0.275, hz: 0.275, cut: 0.16, tone: 0.6 },
      { y: 0.255, x: 0, hx: 0.27, hz: 0.27, cut: 0.158 },
      { y: 0.29, x: -0.005, hx: 0.13, hz: 0.13, cut: 0.076 },
      { y: 0.4, x: -0.01, hx: 0.095, hz: 0.095, cut: 0.055 },
    ])
    part.use(cloth(C.madder)).loft([
      { y: 0.284, x: -0.004, hx: 0.137, hz: 0.137, cut: 0.08 },
      { y: 0.322, x: -0.006, hx: 0.127, hz: 0.127, cut: 0.074 },
    ])
    part.use(plain(C.hairDark))
    chunk(part, [0.12, 0.075, 0], [0.05, 0.045, 0.11])
  },

  // ── 보관지기. 긴 겉옷과 열쇠 꾸러미 ───────────────────────
  folkKeeperCoat({ part, colors: { folk: C } }: Workshop) {
    skirt(part, C.indigo, -0.77, [0.245, 0.27], [0.145, 0.175])
    // 앞섶을 따라 내려오는 밝은 단
    part.use(cloth(C.linen))
    chunk(part, [0.2, -0.3, 0], [0.03, 0.88, 0.075], [0, -0.115, 0], 1.1)
    belt(part, C, 0.11, [0.157, 0.187])
  },
  folkKeeperTorso({ part, colors: { folk: C } }: Workshop) {
    torso(part, C.indigo, 0.25, 1)
    part.use(cloth(C.linen))
    chunk(part, [0.158, 0.12, 0], [0.025, 0.42, 0.075], [0, 0.03, 0], 1.1)
    // 어깨를 덮은 짧은 망토와 선 깃
    part.use(cloth(times(C.indigo, 0.7))).loft([
      { y: 0.16, x: -0.015, hx: 0.185, hz: 0.29, tone: 0.8 },
      { y: 0.32, x: -0.015, hx: 0.155, hz: 0.27 },
      { y: 0.4, x: -0.015, hx: 0.1, hz: 0.12 },
    ])
    part.use(metal(C.brass))
    chunk(part, [0.155, 0.33, 0], [0.05, 0.06, 0.06])
  },
  folkKeeperHead({ part, colors: { folk: C } }: Workshop) {
    face(part, C, C.hairGray)
    // 높고 각진 모자. 멀리서 키가 더 커 보인다
    part.use(cloth(times(C.indigo, 0.8))).loft([
      { y: 0.225, x: -0.005, hx: 0.136, hz: 0.124 },
      { y: 0.3, x: -0.01, hx: 0.13, hz: 0.12 },
      { y: 0.46, x: -0.025, hx: 0.145, hz: 0.135 },
    ])
    part.use(metal(C.brass)).loft([
      { y: 0.235, x: -0.005, hx: 0.141, hz: 0.129 },
      { y: 0.268, x: -0.006, hx: 0.139, hz: 0.127 },
    ])
    part.use(plain(C.hairGray))
    for (const side of [-1, 1]) chunk(part, [0.12, 0.06, side * 0.045], [0.04, 0.1, 0.05])
    chunk(part, [-0.09, 0.12, 0], [0.08, 0.2, 0.2])
  },
  /** 큰 고리에 꿴 열쇠 다섯. 원점은 손목이다 */
  folkKeys({ part, colors: { folk: C } }: Workshop) {
    part.use(metal(C.brass))
    const SIDES = 8
    for (let i = 0; i < SIDES; i++) {
      const angle = ((i + 0.5) / SIDES) * 2 * Math.PI
      chunk(
        part,
        [0.02 + 0.105 * Math.cos(angle), -0.17 + 0.105 * Math.sin(angle), 0],
        [0.026, 0.092, 0.026],
        [0, -angle, 0],
        1.2,
      )
    }
    for (const [i, tilt] of [-0.6, -0.28, 0.02, 0.3, 0.62].entries()) {
      part.use(metal(i % 2 ? C.iron : C.brass))
      part.at([0.02 + 0.1 * Math.sin(-tilt), -0.17 - 0.1 * Math.cos(tilt), 0], [0, tilt, 0], () => {
        chunk(part, [0, -0.09, 0], [0.024, 0.19, 0.024])
        chunk(part, [0.026, -0.155, 0], [0.05, 0.05, 0.018])
        chunk(part, [0, -0.015, 0], [0.06, 0.05, 0.03])
      })
    }
  },

  // ── 촌장. 지팡이와 굽은 등 ────────────────────────────
  folkElderCoat({ part, colors: { folk: C } }: Workshop) {
    skirt(part, C.umber, -0.74, [0.265, 0.28], [0.15, 0.18])
    part.use(cloth(C.ochre)).loft([
      { y: 0.07, hx: 0.165, hz: 0.195 },
      { y: 0.14, hx: 0.16, hz: 0.19 },
    ])
    chunk(part, [0.175, -0.1, 0.07], [0.03, 0.34, 0.08], [0, -0.12, 0.05])
  },
  folkElderTorso({ part, colors: { folk: C } }: Workshop) {
    torso(part, C.umber, 0.22, 1)
    // 굽은 등을 덮은 두꺼운 털 숄
    part.use(cloth(C.wool)).loft([
      { y: 0.0, x: -0.04, hx: 0.19, hz: 0.25, tone: 0.72 },
      { y: 0.16, x: -0.055, hx: 0.21, hz: 0.27 },
      { y: 0.33, x: -0.05, hx: 0.17, hz: 0.225 },
      { y: 0.42, x: -0.02, hx: 0.1, hz: 0.115 },
    ])
  },
  folkElderHead({ part, colors: { folk: C } }: Workshop) {
    face(part, C, C.hairWhite)
    part.use(plain(C.hairWhite, 1.05)).loft([
      { y: -0.27, x: 0.09, hx: 0.02, hz: 0.03 },
      { y: -0.12, x: 0.095, hx: 0.042, hz: 0.07 },
      { y: 0.04, x: 0.075, hx: 0.068, hz: 0.098 },
      { y: 0.115, x: 0.055, hx: 0.085, hz: 0.112 },
    ])
    part.loft([
      { y: 0.02, x: -0.08, hx: 0.06, hz: 0.1 },
      { y: 0.2, x: -0.04, hx: 0.1, hz: 0.122 },
    ])
    part.use(cloth(C.ochre)).loft([
      { y: 0.2, x: -0.012, hx: 0.134, hz: 0.128 },
      { y: 0.27, x: -0.02, hx: 0.128, hz: 0.12 },
      { y: 0.345, x: -0.035, hx: 0.07, hz: 0.065 },
    ])
  },
  /** 끝이 굽은 긴 지팡이. 원점은 쥔 자리다 */
  folkStaff({ part, colors }: Workshop) {
    const { folk: C } = colors
    part.use(plain(colors.wood, 1.3)).loft([
      { y: -1.0, hx: 0.024, hz: 0.024 },
      { y: -0.3, x: 0.014, hx: 0.027, hz: 0.027 },
      { y: 0.34, x: -0.008, hx: 0.032, hz: 0.032 },
      { y: 0.62, x: 0.012, hx: 0.04, hz: 0.04 },
    ])
    chunk(part, [0.07, 0.7, 0], [0.07, 0.24, 0.07], [0, 0.75, 0])
    chunk(part, [0.18, 0.74, 0], [0.065, 0.16, 0.065], [0, 1.9, 0])
    part.use(metal(C.brass)).loft([
      { y: 0.42, x: 0, hx: 0.046, hz: 0.046 },
      { y: 0.48, x: 0.003, hx: 0.046, hz: 0.046 },
    ])
  },

  // ── 못지기. 장대와 등 ───────────────────────────────
  folkGuideCoat({ part, colors: { folk: C } }: Workshop) {
    skirt(part, C.slate, -0.45, [0.23, 0.255], [0.15, 0.18])
    belt(part, C, 0.1, [0.16, 0.19])
    // 허리에 감은 밧줄
    part.use(plain(C.straw)).at([0.02, -0.06, 0.22], [0, 0, Math.PI / 2], () => {
      part.loft([
        { y: -0.03, hx: 0.12, hz: 0.12, cut: 0.07 },
        { y: 0.04, hx: 0.11, hz: 0.11, cut: 0.064 },
      ])
    })
  },
  folkGuideTorso({ part, colors: { folk: C } }: Workshop) {
    torso(part, C.ochre, 0.23, 1)
    // 비를 막는 짧은 도롱이. 층층이 겹친다
    part.use(plain(C.straw, 1.1)).loft([
      { y: 0.0, x: -0.02, hx: 0.22, hz: 0.3, tone: 0.62 },
      { y: 0.2, x: -0.02, hx: 0.165, hz: 0.24, tone: 0.9 },
    ])
    part.loft([
      { y: 0.16, x: -0.02, hx: 0.21, hz: 0.29, tone: 0.7 },
      { y: 0.4, x: -0.015, hx: 0.095, hz: 0.12 },
    ])
  },
  folkGuideHead({ part, colors: { folk: C } }: Workshop) {
    face(part, C, C.hairGray)
    // 뒤로 늘어진 두건
    part.use(cloth(C.slate)).loft([
      { y: -0.02, x: -0.05, hx: 0.115, hz: 0.145, tone: 0.75 },
      { y: 0.12, x: -0.05, hx: 0.12, hz: 0.142 },
      { y: 0.24, x: -0.022, hx: 0.152, hz: 0.14 },
      { y: 0.33, x: -0.045, hx: 0.115, hz: 0.1 },
      { y: 0.39, x: -0.1, hx: 0.05, hz: 0.045 },
    ])
  },
  /** 끝에 등을 매단 장대. 원점은 쥔 자리다. 등의 창만 빛난다 */
  folkLampPole({ part, colors }: Workshop) {
    const { folk: C } = colors
    part.use(plain(colors.wood, 1.3))
    rod(part, -1.02, 1.42, 0.026)
    part.use(metal(C.iron))
    chunk(part, [0.17, 1.4, 0], [0.036, 0.42, 0.036], [0, 1.45, 0])
    chunk(part, [0.34, 1.35, 0], [0.018, 0.13, 0.018])
    part.loft([
      { y: 1.23, x: 0.34, hx: 0.115, hz: 0.115 },
      { y: 1.31, x: 0.34, hx: 0.03, hz: 0.03 },
    ])
    part.loft([
      { y: 0.94, x: 0.34, hx: 0.085, hz: 0.085 },
      { y: 0.98, x: 0.34, hx: 0.095, hz: 0.095 },
    ])
    part.use({ color: C.lamp, rough: 0.9, glow: 0.8, edge: 0.55 }).loft([
      { y: 0.98, x: 0.34, hx: 0.07, hz: 0.07 },
      { y: 1.11, x: 0.34, hx: 0.092, hz: 0.092 },
      { y: 1.23, x: 0.34, hx: 0.08, hz: 0.08 },
    ])
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
