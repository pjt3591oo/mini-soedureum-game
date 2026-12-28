// 부싯돌이, 불돋이, 재항아리, 무쇠 수레, 쇳조각 도둑의 파트 형상(04의 10.5절). 떼 속에서도 윤곽만으로 갈린다:
// 부싯돌이는 낮고 등의 주머니가 밝다, 불돋이는 길고 머리 위로 부지깽이와 굴뚝이 선다, 재항아리는 둥근 배,
// 무쇠 수레는 두 바퀴의 상자, 도둑은 몸보다 큰 자루다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import {
  CRACK_WIDTH,
  crackOf,
  crust,
  cut,
  scorched,
  TINTED,
  times,
  tintedCrust,
} from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder, Ring } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

/** 네모난 덩이. 성긴 껍데기에서는 모서리를 깎지 않아 삼각형이 반으로 준다 */
export function hull(part: PartBuilder, rings: readonly Ring[], tone = 1): void {
  if (part.detail !== 'shell') {
    part.loft(rings, tone)
    return
  }
  const loops = rings.map(({ y, x = 0, z = 0, hx, hz, cut: bevel }): Point[] => {
    const c = 0.1 * Math.min(bevel ?? 0.42 * Math.min(hx, hz), 0.95 * Math.min(hx, hz))
    return [
      [x + hx - c, y, z - hz + c],
      [x + hx - c, y, z + hz - c],
      [x - hx + c, y, z + hz - c],
      [x - hx + c, y, z - hz + c],
    ]
  })
  for (let k = 0; k + 1 < loops.length; k++) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      part.face([loops[k][i], loops[k + 1][i], loops[k + 1][j], loops[k][j]], tone)
    }
  }
  if (!rings[rings.length - 1].open) part.face([...loops[loops.length - 1]].reverse(), tone)
  if (!rings[0].open) part.face(loops[0], tone * 0.8)
}

export interface Hoop {
  y: number
  r: number
  finish: Finish
  tone?: number
}

/** 물레로 깎은 듯 둥근 그릇. 아래에서 위로 잇고 바닥을 막는다. 네 방향의 끝점은 변의 수가 줄어도 그대로다 */
export function drum(
  part: PartBuilder,
  sides: number,
  hoops: readonly Hoop[],
  tones: readonly number[],
): void {
  const at = ({ y, r }: Hoop, i: number): Point => {
    const angle = (i / sides) * 2 * Math.PI
    return [r * Math.cos(angle), y, r * Math.sin(angle)]
  }
  part.use(hoops[0].finish).face(
    Array.from({ length: sides }, (_, i) => at(hoops[0], i)),
    0.6,
  )
  for (let k = 0; k + 1 < hoops.length; k++) {
    const [a, b] = [hoops[k], hoops[k + 1]]
    part.use(a.finish)
    for (let i = 0; i < sides; i++) {
      const tone = (a.tone ?? 1) * tones[(i * 5 + k * 3) % tones.length]
      part.face([at(a, i), at(b, i), at(b, i + 1), at(a, i + 1)], tone)
    }
  }
}
const facets = (part: PartBuilder, full: number) =>
  part.detail === 'full' ? full : part.detail === 'trace' ? Math.max(full - 4, 8) : 8
const mottle = (rng: RngState) => Array.from({ length: 11 }, () => 0.84 + 0.3 * nextFloat(rng))

/** 닳은 모서리만 밝은 두꺼운 쇠 */
export const wornIron = ({ shell }: PartPalette, k = 0.3): Finish => ({
  color: times(shell, k),
  rough: 0.5,
  edge: 2,
})

export const DELVE_FOE_SHAPES = {
  // ── 부싯돌이 ─────────────────────────────────
  /** 쇠부스러기가 뭉친 몸과 머리. 앞이 부리처럼 뾰족하다 */
  sparkerBody({ part, colors, rng }: Workshop) {
    part.use(tintedCrust(colors)).cast(
      [
        { y: -0.13, rx: 0.12, rz: 0.13, tone: 0.6 },
        { y: 0.02, x: 0.02, rx: 0.19, rz: 0.18 },
        { y: 0.16, x: 0.05, rx: 0.15, rz: 0.16 },
        { y: 0.24, x: 0.08, rx: 0.08, rz: 0.09 },
      ],
      rng,
      { sides: 8, lumps: 0.1 },
    )
    // 부싯돌 같은 부리와, 몸에 엉겨 붙은 쇳조각
    part.use(cut(colors)).spike([0.13, 0.12, 0], [0.42, 0.06, 0], 0.1, 4, 1.1)
    part.use(wornIron(colors, 0.5))
    part.spike([0.0, 0.1, 0.13], [-0.04, 0.26, 0.3], 0.05, 3)
    part.spike([0.02, 0.06, -0.14], [0.06, 0.2, -0.32], 0.05, 3)
  },
  /** 등에 진 불씨 주머니. 원점이 매단 자리이고 뒤로 불룩하다. 불씨가 새는 이음매가 셋이다 */
  sparkerPouch({ part, colors, rng }: Workshop) {
    const skin: Finish = { color: times(colors.leather, 0.5), rough: 0.8 }
    const tones = mottle(rng)
    const ember = crackOf(colors)
    const sides = facets(part, 12)
    // 가운데 두 줄은 달아오른 불씨가 비치는 그물코다
    drum(
      part,
      sides,
      [
        { y: -0.24, r: 0.09, finish: skin },
        { y: -0.13, r: 0.23, finish: ember, tone: 1 },
        { y: -0.06, r: 0.265, finish: skin },
        { y: 0.06, r: 0.265, finish: ember },
        { y: 0.13, r: 0.23, finish: skin },
        { y: 0.24, r: 0.08, finish: skin, tone: 0.8 },
        { y: 0.27, r: 0.11, finish: skin, tone: 1.4 },
        { y: 0.34, r: 0.055, finish: ember },
        { y: 0.345, r: 0.001, finish: ember },
      ],
      tones,
    )
  },
  /** 팔다리의 마디 하나. 원점이 관절이고 −y로 1 m 뻗은 것을 줄여 쓴다 */
  scrapLimb({ part, colors }: Workshop) {
    part.use(wornIron(colors, 0.34))
    hull(part, [
      { y: -1, x: 0.02, hx: 0.035, hz: 0.035, cut: 0.012 },
      { y: -0.6, hx: 0.075, hz: 0.07, cut: 0.02 },
      { y: 0.06, hx: 0.055, hz: 0.055, cut: 0.02 },
    ])
  },

  // ── 불돋이 ──────────────────────────────────
  /** 마른 몸통과 어깨에서 늘어진 좁은 자락 */
  kindlerTorso({ part, colors, rng }: Workshop) {
    part.use(scorched(colors)).cast(
      [
        { y: -0.1, rx: 0.1, rz: 0.12 },
        { y: 0.2, x: 0.01, rx: 0.12, rz: 0.17 },
        { y: 0.46, x: 0.0, rx: 0.1, rz: 0.2 },
      ],
      rng,
      { sides: 8, lumps: 0.05, openTop: true },
    )
    part.use(crust(colors)).cast(
      [
        { y: 0.38, rx: 0.13, rz: 0.23 },
        { y: 0.5, rx: 0.11, rz: 0.17 },
        { y: 0.6, x: 0.03, rx: 0.06, rz: 0.07 },
      ],
      rng,
      { sides: 8, lumps: 0.06, openBottom: true },
    )
    part.curtain(rng, {
      y: 0.44,
      rx: 0.12,
      rz: 0.2,
      teeth: 5,
      drop: [0.2, 0.42],
      out: 0.035,
      gap: 0.4,
    })
  },
  /** 무릎까지 곧게 내려온 앞치마 자락 */
  kindlerSkirt({ part, rng }: Workshop) {
    part.use(TINTED).cast(
      [
        { y: -0.12, rx: 0.12, rz: 0.15, tone: 0.7 },
        { y: 0.12, rx: 0.12, rz: 0.14 },
      ],
      rng,
      { sides: 8, lumps: 0.04, openTop: true },
    )
    part.curtain(rng, {
      y: 0.1,
      rx: 0.115,
      rz: 0.14,
      teeth: 6,
      drop: [0.4, 0.62],
      out: 0.05,
      gap: 0.6,
    })
  },
  /** 앞으로 길게 나온 가리개를 쓴 좁은 머리 */
  kindlerHead({ part, colors, rng }: Workshop) {
    part.use(crust(colors)).cast(
      [
        { y: -0.06, x: 0.0, rx: 0.07, rz: 0.07, tone: 0.5 },
        { y: 0.1, x: 0.01, rx: 0.11, rz: 0.1 },
        { y: 0.24, x: -0.03, rx: 0.08, rz: 0.07 },
      ],
      rng,
      { sides: 7, lumps: 0.05 },
    )
    part.use(wornIron(colors, 0.6))
    part.at([0.1, 0.12, 0], [0, 1.25, 0], () => {
      hull(part, [
        { y: -0.03, hx: 0.05, hz: 0.1, cut: 0.02 },
        { y: 0.2, hx: 0.025, hz: 0.045, cut: 0.01 },
      ])
    })
  },
  /** 등에 진 불통. 옆의 살창으로 불이 비치고 굴뚝이 머리 위까지 선다. 원점이 바닥이다 */
  kindlerCan({ part, colors, rng }: Workshop) {
    const iron = wornIron(colors, 0.42)
    const dark: Finish = { color: times(colors.shell, 0.14), rough: 0.6 }
    const hot = crackOf(colors)
    drum(
      part,
      facets(part, 12),
      [
        { y: 0, r: 0.17, finish: dark },
        { y: 0.05, r: 0.2, finish: iron },
        { y: 0.12, r: 0.2, finish: hot },
        { y: 0.27, r: 0.2, finish: iron },
        { y: 0.33, r: 0.2, finish: hot },
        { y: 0.42, r: 0.2, finish: iron },
        { y: 0.52, r: 0.21, finish: dark, tone: 1.6 },
        { y: 0.6, r: 0.07, finish: iron },
        { y: 1.02, r: 0.06, finish: iron, tone: 1.2 },
        { y: 1.04, r: 0.1, finish: iron, tone: 1.3 },
        { y: 1.12, r: 0.1, finish: hot },
        { y: 1.1, r: 0.001, finish: hot },
      ],
      mottle(rng),
    )
  },
  /** 부지깽이. 쥐는 자리가 원점이고 +y로 1.55, −y로 0.95 m다. 끝이 갈고리로 굽어 달았다 */
  kindlerPoker({ part, colors }: Workshop) {
    part.use(wornIron(colors, 0.55))
    hull(part, [
      { y: -0.95, hx: 0.022, hz: 0.022, cut: 0.008 },
      { y: 1.3, hx: 0.026, hz: 0.026, cut: 0.008 },
    ])
    part.use(crackOf(colors))
    hull(part, [
      { y: 1.28, hx: 0.036, hz: 0.036, cut: 0.012 },
      { y: 1.55, hx: 0.04, hz: 0.04, cut: 0.012 },
    ])
    part.spike([0.0, 1.5, 0], [0.34, 1.36, 0], 0.055, 4)
  },

  // ── 재항아리 ─────────────────────────────────
  /** 배가 부른 항아리. 원점은 바닥에서 0.3 m 위다. 지름 1.2 m, 겉은 재가 앉아 희끄무레하다 */
  urnBody({ part, colors, rng }: Workshop) {
    const clay: Finish = { color: times(colors.shell, 0.46), rough: 0.88 }
    const pale: Finish = { color: times(colors.shell, 0.72), rough: 0.9 }
    const soot: Finish = { color: times(colors.shell, 0.15), rough: 0.7 }
    drum(
      part,
      facets(part, 16),
      [
        { y: -0.3, r: 0.3, finish: soot, tone: 1.2 },
        { y: -0.12, r: 0.45, finish: clay, tone: 0.8 },
        { y: 0.14, r: 0.58, finish: clay },
        { y: 0.36, r: 0.6, finish: pale },
        { y: 0.46, r: 0.6, finish: clay },
        { y: 0.68, r: 0.47, finish: clay, tone: 1.05 },
        { y: 0.84, r: 0.29, finish: soot, tone: 1.4 },
        { y: 0.94, r: 0.29, finish: pale },
        { y: 1.0, r: 0.37, finish: pale, tone: 1.1 },
        { y: 1.05, r: 0.36, finish: soot },
        { y: 1.0, r: 0.24, finish: soot, tone: 0.5 },
        { y: 0.98, r: 0.001, finish: soot },
      ],
      mottle(rng),
    )
    part.use(crackOf(colors))
    for (const turn of [0.35, -0.5, 2.6, 4.1]) {
      const spot = (y: number, swing: number): Point => [
        2 * Math.cos(turn + swing),
        y,
        2 * Math.sin(turn + swing),
      ]
      part.crack(
        [spot(0.7, 0.1), spot(0.48, -0.07), spot(0.28, 0.08), spot(0.0, -0.05)],
        [-Math.cos(turn), 0, -Math.sin(turn)],
        CRACK_WIDTH,
        rng,
      )
    }
  },
  /** 입에 얹힌 뚜껑. 걸을 때마다 달그락거린다 */
  urnLid({ part, colors, rng }: Workshop) {
    const pale: Finish = { color: times(colors.shell, 0.62), rough: 0.9 }
    drum(
      part,
      facets(part, 12),
      [
        { y: 0, r: 0.38, finish: pale, tone: 0.8 },
        { y: 0.05, r: 0.4, finish: pale },
        { y: 0.14, r: 0.24, finish: pale, tone: 1.1 },
        { y: 0.18, r: 0.07, finish: pale, tone: 0.7 },
        { y: 0.24, r: 0.1, finish: pale },
        { y: 0.3, r: 0.07, finish: pale },
        { y: 0.31, r: 0.001, finish: pale },
      ],
      mottle(rng),
    )
  },

  // ── 무쇠 수레 ────────────────────────────────
  /** 앞이 쟁기처럼 선 쇠상자. 원점은 굴대이고 앞판이 x 0.75다 */
  cartBox({ part, colors, rng }: Workshop) {
    const iron = wornIron(colors, 0.3)
    part.use(iron)
    hull(part, [
      { y: -0.18, x: 0.0, hx: 0.5, hz: 0.46, cut: 0.06, tone: 0.7 },
      { y: 0.2, x: 0.04, hx: 0.62, hz: 0.52, cut: 0.06 },
      { y: 0.72, x: 0.06, hx: 0.68, hz: 0.58, cut: 0.06 },
    ])
    // 위의 두꺼운 테와, 안에 실은 쇳덩이
    part.use(wornIron(colors, 0.62))
    hull(part, [
      { y: 0.7, x: 0.06, hx: 0.73, hz: 0.63, cut: 0.05 },
      { y: 0.82, x: 0.06, hx: 0.73, hz: 0.63, cut: 0.05 },
    ])
    part.use(crust(colors)).cast(
      [
        { y: 0.76, x: 0.04, rx: 0.58, rz: 0.48 },
        { y: 1.0, x: 0.0, rx: 0.4, rz: 0.34 },
        { y: 1.12, x: -0.05, rx: 0.16, rz: 0.16 },
      ],
      rng,
      { sides: 8, lumps: 0.14, openBottom: true },
    )
    // 들이받는 앞판. 위로 갈수록 넓은 쐐기다
    part.use(wornIron(colors, 0.5))
    part.at([0.78, 0.3, 0], [0, -0.16, 0], () => {
      hull(part, [
        { y: -0.62, hx: 0.05, hz: 0.5, cut: 0.02 },
        { y: 0.58, hx: 0.07, hz: 0.7, cut: 0.02 },
      ])
    })
    part.use(crackOf(colors))
    for (const z of [-0.3, 0.3]) {
      part.crack(
        [
          [2, 0.78, z],
          [2, 0.5, z * 0.6],
          [2, 0.3, z * 1.1],
          [2, 0.0, z * 0.7],
        ],
        [-1, 0, 0],
        CRACK_WIDTH,
        rng,
      )
    }
    // 미는 자루 둘
    part.use(wornIron(colors, 0.55))
    for (const z of [-0.42, 0.42]) {
      part.at([-0.5, 0.42, z], [0, -1.9, 0], () => {
        hull(part, [
          { y: -0.1, hx: 0.04, hz: 0.04 },
          { y: 0.3, hx: 0.04, hz: 0.04 },
        ])
      })
    }
  },
  /** 바퀴 하나. 원점이 굴대, 축이 z, 반지름 0.52 m다 */
  cartWheel({ part, colors }: Workshop) {
    const [rim, web] = [wornIron(colors, 0.62), wornIron(colors, 0.24)]
    const sides = part.detail === 'full' ? 14 : part.detail === 'trace' ? 12 : 8
    const at = (r: number, i: number, z: number): Point => {
      const angle = (i / sides) * 2 * Math.PI
      return [r * Math.cos(angle), r * Math.sin(angle), z]
    }
    const [outer, inner, half] = [0.52, 0.38, 0.09]
    for (let i = 0; i < sides; i++) {
      part.use(rim)
      part.face([
        at(outer, i, half),
        at(outer, i, -half),
        at(outer, i + 1, -half),
        at(outer, i + 1, half),
      ])
      for (const side of [1, -1]) {
        const ring = [
          at(outer, i, side * half),
          at(outer, i + 1, side * half),
          at(inner, i + 1, side * half),
          at(inner, i, side * half),
        ]
        part.use(rim).face(side > 0 ? ring : ring.reverse(), 0.8)
        // 살 사이는 막힌 어두운 판이다. 한 칸 걸러 밝아 구르는 것이 보인다
        const plate = [
          at(inner, i, side * 0.05),
          at(inner, i + 1, side * 0.05),
          [0, 0, side * 0.12] as Point,
        ]
        part.use(web).face(side > 0 ? plate : plate.reverse(), i % 4 < 2 ? 2.4 : 0.7)
      }
    }
  },
  /** 상자 뒤에 웅크린 넓은 몸. 머리가 어깨에 묻혔다 */
  cartPusher({ part, colors, rng }: Workshop) {
    part.use(crust(colors)).cast(
      [
        { y: -0.16, rx: 0.24, rz: 0.32, tone: 0.6 },
        { y: 0.16, rx: 0.32, rz: 0.46 },
        { y: 0.42, x: 0.02, rx: 0.3, rz: 0.5 },
        { y: 0.6, x: 0.06, rx: 0.17, rz: 0.26 },
      ],
      rng,
      { sides: 10, lumps: 0.1 },
    )
    part.curtain(rng, {
      y: 0.36,
      rx: 0.3,
      rz: 0.48,
      teeth: 7,
      drop: [0.2, 0.44],
      out: 0.05,
      gap: 0.4,
    })
    part.use(wornIron(colors, 0.5))
    part.at([0.2, 0.6, 0], [0, 0.35, 0], () => {
      hull(part, [
        { y: -0.1, hx: 0.15, hz: 0.15, cut: 0.05 },
        { y: 0.2, x: -0.02, hx: 0.13, hz: 0.13, cut: 0.05 },
      ])
    })
  },

  // ── 쇳조각 도둑 ───────────────────────────────
  /** 두건을 눌러쓴 작은 몸. 앞으로 깊이 숙였다 */
  thiefBody({ part, colors, rng }: Workshop) {
    part.use(scorched(colors)).cast(
      [
        { y: -0.14, rx: 0.12, rz: 0.14 },
        { y: 0.1, rx: 0.15, rz: 0.18 },
        { y: 0.28, rx: 0.12, rz: 0.16 },
      ],
      rng,
      { sides: 8, lumps: 0.08, openTop: true },
    )
    const rag: Finish = { color: times(colors.leather, 0.9), rough: 0.9, smooth: 0.8 }
    part.use(rag).cast(
      [
        { y: 0.22, x: 0.0, rx: 0.17, rz: 0.2 },
        { y: 0.38, x: 0.04, rx: 0.15, rz: 0.15 },
        { y: 0.52, x: 0.06, rx: 0.1, rz: 0.1 },
      ],
      rng,
      { sides: 8, lumps: 0.06, openBottom: true },
    )
    part.curtain(rng, {
      y: 0.26,
      rx: 0.15,
      rz: 0.18,
      teeth: 6,
      drop: [0.14, 0.3],
      out: 0.03,
      gap: 0.6,
    })
    part.use(cut(colors)).spike([0.14, 0.4, 0], [0.36, 0.34, 0], 0.07, 4)
  },
  /** 몸보다 큰 자루. 원점이 묶은 목이고 아래로 불룩하다. 삐져나온 쇳조각이 반짝인다 */
  thiefSack({ part, colors, rng }: Workshop) {
    const canvas: Finish = { color: times(colors.cloth, 0.24), rough: 0.92, smooth: 0.8 }
    part.use(canvas).cast(
      [
        { y: -0.82, x: -0.06, rx: 0.2, rz: 0.24, tone: 0.6 },
        { y: -0.62, x: -0.06, rx: 0.42, rz: 0.46, tone: 0.85 },
        { y: -0.34, x: -0.04, rx: 0.45, rz: 0.48 },
        { y: -0.1, x: 0, rx: 0.26, rz: 0.28 },
        { y: 0.0, rx: 0.08, rz: 0.09, tone: 0.8 },
        { y: 0.12, rx: 0.14, rz: 0.15 },
      ],
      rng,
      { sides: 12, lumps: 0.08 },
    )
    // 목을 동인 가죽. 어둠 속에서 돌이나 우산이 아니라 묶은 자루로 읽히게 한다
    part.use({ color: times(colors.leather, 0.55), rough: 0.9 })
    part.cast(
      [
        { y: -0.1, x: 0, rx: 0.3, rz: 0.32 },
        { y: -0.03, x: 0, rx: 0.17, rz: 0.18 },
      ],
      rng,
      { sides: 10, lumps: 0.04 },
    )
    // 해진 자리로 나온 쇳조각
    part.use({ color: colors.brass, rough: 0.35, edge: 1.4 })
    part.spike([-0.2, -0.24, 0.26], [-0.4, -0.02, 0.36], 0.07, 4, 1.6)
    part.spike([-0.3, -0.3, -0.16], [-0.46, -0.1, -0.24], 0.06, 4, 1.6)
    part.spike([0.0, 0.08, 0.02], [0.05, 0.3, 0.08], 0.05, 4, 1.6)
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
