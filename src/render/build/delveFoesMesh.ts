// 부싯돌이, 불돋이, 재항아리, 무쇠 수레, 쇳조각 도둑의 파트 형상(04의 10.5절). 떼 속에서도 윤곽만으로 갈린다:
// 부싯돌이는 낮고 등의 주머니가 밝다, 불돋이는 길고 머리 위로 부지깽이와 굴뚝이 선다, 재항아리는 둥근 배,
// 무쇠 수레는 두 바퀴의 상자, 도둑은 몸보다 큰 자루다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { coreOf, forge, links, ragOf, ring, skinOf, tatter } from './commonFoesMesh.ts'
import { CRACK_WIDTH, crackOf, crust, cut, TINTED, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder, Ring } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'
import { beam, grime } from './regionFoesMesh.ts'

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

/** 자루의 단: 높이, 앞뒤로 옮긴 자리, 반폭 둘, 주름의 깊이, 명암 */
const SACK = [
  [-0.84, -0.1, 0.2, 0.24, 0.05, 0.5],
  [-0.68, -0.08, 0.4, 0.43, 0.04, 0.72],
  [-0.42, -0.06, 0.45, 0.5, 0.06, 0.95],
  [-0.2, -0.02, 0.31, 0.33, 0.16, 1],
  [-0.04, 0, 0.1, 0.11, 0.2, 0.75],
  [0.1, 0, 0.18, 0.17, 0.24, 1.15],
] as const

export const DELVE_FOE_SHAPES = {
  // ── 부싯돌이 ─────────────────────────────────
  /** 쇠부스러기가 뭉친 몸과 머리. 앞이 부리처럼 뾰족하다 */
  sparkerBody({ part, colors }: Workshop) {
    part.use(coreOf(colors))
    forge(part, [
      ring(-0.18, 0.07, 0.09),
      ring(0.02, 0.12, 0.13, 0.01, 0, 1.3),
      ring(0.2, 0.08, 0.09, 0.06),
    ])
    // 아무렇게나 겹쳐 두른 쇳조각 넷
    part.use(skinOf(colors))
    for (const [x, y, z, yaw, tilt, roll, wide] of [
      [0.03, 0.09, 0.07, 0.5, 0.35, 0.2, 0.13],
      [0.02, 0.04, -0.09, -0.6, 0.2, -0.25, 0.12],
      [-0.03, -0.08, 0.02, 0, -0.2, 0.1, 0.13],
      [0.05, 0.2, -0.01, 0.15, 0.7, 0, 0.1],
    ]) {
      part.at([x, y, z], [yaw, tilt, roll], () =>
        forge(part, [
          ring(-0.09, 0.1, 0.75 * wide, 0.03, 0, 0.7),
          ring(0.02, 0.115, wide, 0.02),
          ring(0.075, 0.07, 0.7 * wide, 0, 0, 1.15),
        ]),
      )
    }
    // 부싯돌 같은 부리. 위아래로 갈라졌다
    part.use(cut(colors)).spike([0.12, 0.14, 0], [0.42, 0.06, 0], 0.085, 4, 1.1)
    part.use(wornIron(colors, 0.5))
    part.spike([0.1, 0.03, 0.01], [0.32, -0.01, 0.02], 0.05, 4, 0.8)
    // 몸에 엉겨 붙은 못과 쇳조각
    part.spike([0.0, 0.1, 0.13], [-0.04, 0.28, 0.3], 0.045, 4)
    part.spike([0.02, 0.06, -0.14], [0.06, 0.18, -0.32], 0.045, 4)
    part.spike([0.05, 0.22, 0.03], [0.0, 0.38, 0.09], 0.035, 4)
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
        { y: -0.107, r: 0.241, finish: skin },
        { y: 0.0, r: 0.274, finish: skin },
        { y: 0.09, r: 0.25, finish: ember },
        { y: 0.113, r: 0.239, finish: skin },
        { y: 0.24, r: 0.08, finish: skin, tone: 0.8 },
        { y: 0.27, r: 0.11, finish: skin, tone: 1.4 },
        { y: 0.34, r: 0.055, finish: ember },
        { y: 0.345, r: 0.001, finish: ember },
      ],
      tones,
    )
    // 주머니를 짊어진 가죽 띠와 기운 조각. 둥근 통이 아니라 터질 듯 묶은 자루로 읽힌다
    part.use({ color: times(colors.leather, 0.26), rough: 0.9 })
    for (const [yaw, lean] of [
      [0.5, 0.1],
      [2.2, -0.12],
      [-1.75, 0.06],
    ]) {
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)]
      beam(part, [0.13 * c, -0.23, 0.13 * s], [0.285 * c, lean, 0.285 * s], 0.026)
      beam(part, [0.285 * c, lean, 0.285 * s], [0.1 * c, 0.27, 0.1 * s], 0.026)
    }
    part.at([-0.262, -0.02, 0.03], [Math.PI, 0.06, 0.3], () =>
      hull(part, [ring(-0.075, 0.014, 0.07, 0, 0, 0.8), ring(0.075, 0.014, 0.06, 0, 0, 1.2)]),
    )
  },

  // ── 불돋이 ──────────────────────────────────
  /** 갈비가 드러난 마른 몸통. 한쪽 어깨에만 그을린 가죽을 둘렀다 */
  kindlerTorso({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.2, 0.5], rust: 0.3, wear: 0.2 })
    part.use(coreOf(colors))
    forge(part, [
      ring(-0.26, 0.065, 0.085),
      ring(0.02, 0.07, 0.095, 0.01, 0, 1.3),
      ring(0.3, 0.1, 0.14),
      ring(0.66, 0.055, 0.06, 0.04),
    ])
    part.use({ ...skinOf(colors), color: colors.shell })
    for (const [y, hx, hz, roll] of [
      [0.06, 0.1, 0.125, 0.06],
      [0.17, 0.115, 0.155, -0.04],
      [0.28, 0.125, 0.18, 0.03],
    ]) {
      part.at([0.005, y, 0], [0, 0.22, roll], () =>
        forge(part, [ring(-0.032, hx, hz, 0, 0, 0.75), ring(0.03, hx + 0.014, hz + 0.014)]),
      )
    }
    forge(part, [
      ring(0.36, 0.12, 0.19, -0.01, 0, 0.75),
      ring(0.45, 0.135, 0.235, -0.015),
      ring(0.55, 0.08, 0.13, 0.0, 0, 1.15),
    ])
    // 등짐을 멘 띠
    part.use({ color: times(colors.leather, 0.3), rough: 0.9 })
    for (const z of [-0.13, 0.13]) {
      beam(part, [-0.12, 0.54, z], [0.13, 0.44, z * 0.9], 0.028)
      beam(part, [0.13, 0.44, z * 0.9], [0.1, 0.05, z * 0.7], 0.028)
    }
    part.use(ragOf(colors, 0.42))
    forge(part, [
      ring(0.38, 0.13, 0.09, -0.01, -0.2, 0.8),
      ring(0.5, 0.12, 0.1, -0.02, -0.17),
      ring(0.58, 0.06, 0.06, -0.02, -0.1, 1.2),
    ])
    for (const [x, z, yaw, long] of [
      [0.08, -0.26, -1.0, 0.42],
      [-0.03, -0.3, -1.6, 0.56],
      [-0.12, -0.24, -2.4, 0.46],
    ]) {
      tatter(part, [x, 0.42, z], yaw, long, 0.065, 0.06, 0.02)
    }
  },
  /** 무릎 아래까지 곧게 내려온 그을린 앞치마. 갈래마다 길이가 다르다 */
  kindlerSkirt({ part }: Workshop) {
    part.use(TINTED)
    forge(part, [
      ring(-0.14, 0.09, 0.12, 0, 0, 0.55),
      ring(0.02, 0.115, 0.145, 0, 0, 0.9),
      ring(0.13, 0.1, 0.125, 0, 0, 1.15),
    ])
    for (const [yaw, long, wide, tone] of [
      [0.0, 0.7, 0.115, 1.05],
      [1.1, 0.5, 0.08, 0.85],
      [2.0, 0.64, 0.08, 0.95],
      [Math.PI, 0.56, 0.1, 0.8],
      [-2.0, 0.44, 0.08, 0.95],
      [-1.1, 0.6, 0.08, 0.85],
    ]) {
      const at: Point = [0.1 * Math.cos(yaw), 0.08, 0.13 * Math.sin(yaw)]
      tatter(part, at, yaw, long, wide, 0.07, 0.02, tone)
    }
  },
  /** 눈구멍 없이 앞을 막은 가리개. 턱의 관이 등의 불통으로 이어진다 */
  kindlerHead({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.25, 0.12], rust: 0.5, wear: 0.4 })
    part.use(coreOf(colors))
    forge(part, [ring(-0.12, 0.055, 0.055), ring(0.14, 0.08, 0.075, 0, 0, 1.2)])
    part.use({ ...skinOf(colors), color: colors.shell })
    forge(part, [
      ring(0.07, 0.1, 0.09, -0.005, 0, 0.75),
      ring(0.18, 0.115, 0.1, -0.01),
      ring(0.27, 0.075, 0.07, -0.03, 0, 1.15),
    ])
    // 아래로 처진 긴 가리개. 가운데가 접혔다
    part.use(wornIron(colors, 0.62))
    part.at([0.09, 0.16, 0], [0, 0.3, 0], () => {
      hull(part, [
        ring(-0.25, 0.022, 0.055, 0.0, 0, 0.7),
        ring(-0.08, 0.034, 0.1, 0.02, 0, 0.9),
        ring(0.06, 0.03, 0.105, 0.005, 0, 1.2),
      ])
    })
    part.use(wornIron(colors, 0.3))
    beam(part, [0.09, -0.05, 0.04], [0.03, -0.12, 0.17], 0.034, 0.034, 1.2)
    beam(part, [0.03, -0.12, 0.17], [-0.2, -0.16, 0.16], 0.034, 0.034)
    part.use(ragOf(colors, 0.42))
    tatter(part, [-0.09, 0.16, 0], Math.PI, 0.28, 0.08, 0.12)
  },
  /** 등에 진 불통. 옆의 살창으로 불이 비치고 굴뚝이 머리 위까지 선다. 원점이 바닥이다 */
  kindlerCan({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [1.0, 0.45], rust: 0.8, wear: 0.4 })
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
        { y: 0.58, r: 0.001, finish: iron },
      ],
      mottle(rng),
    )
    // 두 번 꺾인 굴뚝. 입에서 불이 비친다. 곧고 둥글면 병으로 보인다
    part.use(iron)
    beam(part, [0.03, 0.5, 0.05], [-0.05, 0.8, 0.07], 0.085, 0.066)
    beam(part, [-0.05, 0.77, 0.07], [0.03, 1.08, 0.0], 0.068, 0.062, 1.1)
    hull(part, [
      ring(0.74, 0.085, 0.085, -0.045, 0.07, 0.8),
      ring(0.81, 0.085, 0.085, -0.045, 0.07),
    ])
    part.at([0.03, 1.07, 0], [0, 0.25, 0.1], () => {
      part.use(iron)
      hull(part, [ring(-0.05, 0.09, 0.09, 0, 0, 0.8), ring(0.03, 0.105, 0.105, 0, 0, 1.2)])
      part.use(hot)
      hull(part, [ring(0.025, 0.078, 0.078), ring(0.055, 0.06, 0.06)])
    })
    // 살창을 가로막은 세로 띠. 병이 아니라 두드려 이은 화덕으로 읽힌다
    part.use(iron)
    for (let i = 0; i < 6; i++) {
      const angle = ((i + 0.5) / 6) * 2 * Math.PI
      part.at([0.2 * Math.cos(angle), 0.24, 0.2 * Math.sin(angle)], [angle, 0, 0], () =>
        hull(part, [ring(-0.21, 0.022, 0.032, 0, 0, 0.8), ring(0.2, 0.022, 0.032, 0, 0, 1.2)]),
      )
    }
    // 옆구리의 꺾인 굴뚝과 재가 넘친 굽
    beam(part, [-0.12, 0.38, -0.14], [-0.16, 0.5, -0.3], 0.05, 0.05)
    beam(part, [-0.16, 0.48, -0.3], [-0.18, 0.82, -0.33], 0.052, 0.045, 1.1)
    part.use(dark)
    beam(part, [-0.18, 0.81, -0.33], [-0.181, 0.835, -0.331], 0.03)
    part.use(iron)
    hull(part, [ring(-0.03, 0.17, 0.2, -0.02, 0, 0.7), ring(0.03, 0.225, 0.235, -0.01, 0, 1)])
  },
  /** 부지깽이. 쥐는 자리가 원점이고 +y로 1.55, −y로 0.95 m다. 끝이 갈고리로 굽어 달았다 */
  kindlerPoker({ part, colors }: Workshop) {
    part.use(wornIron(colors, 0.55))
    hull(part, [
      { y: -0.95, hx: 0.022, hz: 0.022, cut: 0.008 },
      { y: 1.3, hx: 0.026, hz: 0.026, cut: 0.008 },
    ])
    // 손때 묻은 헝겊을 감은 자리와 덧댄 마디
    part.use(ragOf(colors, 0.5))
    hull(part, [ring(-0.16, 0.036, 0.036, 0, 0, 0.7), ring(0.18, 0.04, 0.04)])
    part.use(wornIron(colors, 0.8))
    hull(part, [ring(1.16, 0.042, 0.042), ring(1.24, 0.042, 0.042, 0, 0, 1.2)])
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
    part.weather = grime({ soot: [-0.25, 0.35], rust: 0.25, wear: 0.15 })
    const clay: Finish = { color: times(colors.shell, 0.4), rough: 0.88 }
    const pale: Finish = { color: times(colors.shell, 0.62), rough: 0.9 }
    const soot: Finish = { color: times(colors.shell, 0.13), rough: 0.7 }
    const tones = [0.7, 1.08, 0.86, 1.2, 0.62, 0.95, 1.12, 0.78, 1.0, 0.9, 1.16]
    drum(
      part,
      facets(part, 16),
      [
        { y: -0.3, r: 0.28, finish: soot, tone: 1.2 },
        { y: -0.1, r: 0.46, finish: clay, tone: 0.75 },
        { y: 0.16, r: 0.585, finish: clay },
        { y: 0.42, r: 0.6, finish: pale },
        { y: 0.68, r: 0.47, finish: clay, tone: 1.05 },
        { y: 0.84, r: 0.28, finish: soot, tone: 1.4 },
        { y: 0.94, r: 0.29, finish: clay },
        { y: 1.0, r: 0.37, finish: pale, tone: 1.1 },
        { y: 1.05, r: 0.36, finish: soot },
        { y: 1.0, r: 0.24, finish: soot, tone: 0.5 },
        { y: 0.98, r: 0.001, finish: soot },
      ],
      tones,
    )
    const spot = (angle: number, y: number, r: number): Point => [
      r * Math.cos(angle),
      y,
      r * Math.sin(angle),
    ]
    // 배를 조인 쇠테. 앞에서 끊겨 처졌고, 그 아래로 사슬이 늘어졌다
    part.use(wornIron(colors, 0.42))
    const span = 8
    for (let i = 0; i < span; i++) {
      const [a, b] = [0.5 + (i / span) * 5.5, 0.5 + ((i + 1) / span) * 5.5]
      const sag = (t: number) => 0.34 - 0.1 * (t / 6) ** 3
      beam(part, spot(a, sag(a), 0.605), spot(b, sag(b), 0.605), 0.04, 0.04, i % 2 ? 0.85 : 1.15)
    }
    if (part.detail !== 'shell') links(part, spot(-0.26, 0.24, 0.62), [0.56, -0.16, -0.2], 5, 0.045)
    // 금 간 자리를 꿰맨 꺾쇠 판
    part.use(wornIron(colors, 0.55))
    for (const [angle, y, tilt, roll] of [
      [0.62, 0.56, 0.55, 0.3],
      [-0.75, 0.05, -0.4, -0.5],
      [2.9, 0.5, 0.4, 0.2],
      [4.3, 0.1, -0.3, 0.6],
    ]) {
      const r = y > 0.42 ? 0.56 : 0.555
      part.at(spot(angle, y, r), [angle, -tilt, roll], () =>
        hull(part, [ring(-0.12, 0.03, 0.08, 0, 0, 0.8), ring(0.12, 0.03, 0.07, 0, 0, 1.2)]),
      )
    }
    // 어깨의 귀 둘. 하나는 깨져 짧다. 넘친 재가 목을 타고 굳었다
    part.use(clay)
    beam(part, [0.0, 0.62, 0.46], [-0.02, 0.8, 0.62], 0.075, 0.06, 1.1)
    beam(part, [-0.02, 0.8, 0.62], [-0.02, 0.88, 0.36], 0.06, 0.05)
    part.spike([0.0, 0.62, -0.46], [-0.02, 0.84, -0.62], 0.085, 5, 1.1)
    part.use({ color: times(colors.shell, 0.85), rough: 0.95 })
    for (const [angle, low, half] of [
      [0.2, 0.42, 0.07],
      [0.75, 0.6, 0.05],
      [-1.9, 0.34, 0.08],
      [2.4, 0.52, 0.06],
    ]) {
      const [top, end] = [spot(angle, 0.98, 0.35), spot(angle + 0.1, low, 0.6)]
      beam(part, top, spot(angle + 0.05, 0.7, 0.475), half, 0.9 * half)
      part.spike(spot(angle + 0.05, 0.72, 0.47), end, 0.9 * half, 4, 0.9)
    }
    part.use(crackOf(colors))
    for (const turn of [0.35, -0.5, 2.6, 4.1]) {
      const at = (y: number, swing: number) => spot(turn + swing, y, 2)
      part.crack(
        [at(0.7, 0.1), at(0.48, -0.07), at(0.28, 0.08), at(0.0, -0.05)],
        [-Math.cos(turn), 0, -Math.sin(turn)],
        CRACK_WIDTH,
        rng,
      )
    }
  },
  /** 입에 얹힌 뚜껑. 한쪽이 떨어져 나갔고 걸을 때마다 달그락거린다 */
  urnLid({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.2], rust: 0.3, wear: 0.25 })
    const pale: Finish = { color: times(colors.shell, 0.5), rough: 0.9 }
    drum(
      part,
      facets(part, 12),
      [
        { y: 0, r: 0.37, finish: pale, tone: 0.7 },
        { y: 0.055, r: 0.39, finish: pale },
        { y: 0.13, r: 0.24, finish: pale, tone: 1.1 },
        { y: 0.17, r: 0.001, finish: pale },
      ],
      [0.75, 1.1, 0.9, 1.2, 0.66, 1.02, 0.84],
    )
    // 이 빠진 테를 덮은 쇳조각과, 못으로 박은 고리 손잡이
    part.use(wornIron(colors, 0.5))
    part.at([0.24, 0.1, 0.18], [0.64, 0.45, 0.1], () =>
      hull(part, [
        { ...ring(-0.02, 0.15, 0.11, 0, 0, 0.7), cut: 0.012 },
        { ...ring(0.025, 0.14, 0.1, 0, 0, 1.2), cut: 0.012 },
      ]),
    )
    beam(part, [0.0, 0.13, -0.1], [-0.02, 0.29, -0.08], 0.034)
    beam(part, [0.0, 0.13, 0.1], [-0.02, 0.27, 0.08], 0.034)
    beam(part, [-0.02, 0.28, -0.12], [-0.02, 0.265, 0.12], 0.036, 0.036, 1.2)
    part.spike([-0.2, 0.08, -0.12], [-0.3, 0.24, -0.2], 0.05, 4)
  },

  // ── 무쇠 수레 ────────────────────────────────
  /** 앞이 쟁기처럼 선 쇠상자. 원점은 굴대이고 앞판이 x 0.75다 */
  cartBox({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.3, 0.7], rust: 0.75, wear: 0.35 })
    // 안쪽의 어두운 통. 겉에 댄 널쇠 사이로 비친다
    part.use(coreOf(colors))
    hull(part, [
      { y: -0.18, x: 0.0, hx: 0.48, hz: 0.44, cut: 0.06 },
      { y: 0.76, x: 0.06, hx: 0.64, hz: 0.55, cut: 0.06 },
    ])
    // 옆마다 두께와 기울기가 다른 널쇠 셋
    for (const side of [-1, 1]) {
      for (const [i, y] of [-0.08, 0.22, 0.54].entries()) {
        part.use(wornIron(colors, [0.24, 0.4, 0.3][(i + (side > 0 ? 1 : 0)) % 3]))
        part.at(
          [0.03, y, side * (0.485 + 0.05 * i)],
          [0, 0, side * (0.09 + 0.03 * ((i * 2 + side) % 2))],
          () =>
            hull(part, [
              ring(-0.12, 0.52 + 0.05 * i, 0.028, 0, 0, 0.75),
              ring(0.13, 0.55 + 0.05 * i, 0.032, 0, 0, 1.1),
            ]),
        )
      }
    }
    part.use(wornIron(colors, 0.28))
    for (const y of [0.02, 0.44]) {
      part.at([-0.55 - 0.06 * y, y, 0], [0, 0.12, 0.03], () =>
        hull(part, [ring(-0.17, 0.03, 0.44, 0, 0, 0.75), ring(0.18, 0.03, 0.47, 0, 0, 1.1)]),
      )
    }
    // 네 귀의 기둥. 위로 삐죽하다
    part.use(wornIron(colors, 0.55))
    for (const [x, z, top] of [
      [0.6, 0.53, 0.96],
      [0.6, -0.53, 0.9],
      [-0.52, 0.52, 0.88],
      [-0.52, -0.52, 1.06],
    ]) {
      beam(part, [x * 0.82, -0.2, z * 0.86], [x * 1.08, top, z * 1.1], 0.05, 0.045)
    }
    for (const side of [-1, 1]) {
      beam(part, [-0.58, 0.77, side * 0.59], [0.7, 0.75, side * 0.59], 0.05, 0.05, 1.05)
    }
    part.weather = null
    // 아무렇게나 실은 고철. 깨진 주물 둘과 삐져나온 막대, 부러진 판이다
    part.use({
      ...crust(colors),
      rust: { color: [0.06, 0.036, 0.026], share: 0.2, clean: [0.6, 1.2] },
    })
    part.at([0.24, 0.78, 0.16], [0.4, 0.3, 0.2], () =>
      forge(part, [
        ring(-0.14, 0.3, 0.3, 0, 0, 0.7),
        ring(0.08, 0.32, 0.29),
        ring(0.27, 0.16, 0.18),
      ]),
    )
    part.at([-0.22, 0.76, -0.14], [-0.5, -0.25, 0.3], () =>
      forge(part, [
        ring(-0.14, 0.3, 0.34, 0, 0, 0.7),
        ring(0.12, 0.27, 0.3),
        ring(0.36, 0.12, 0.14),
      ]),
    )
    part.use(wornIron(colors, 0.42))
    beam(part, [-0.3, 0.7, 0.3], [-0.5, 1.42, 0.4], 0.045, 0.04)
    part.spike([-0.06, 0.76, -0.3], [0.2, 1.3, -0.62], 0.05, 4, 1.1)
    part.at([0.02, 0.98, 0.26], [0.7, 0.9, 0.2], () =>
      hull(part, [ring(-0.24, 0.025, 0.2, 0, 0, 0.7), ring(0.26, 0.025, 0.13, 0, 0, 1.2)]),
    )
    part.weather = grime({ soot: [-0.5, 0.5], rust: 0.8, wear: 0.4 })
    // 들이받는 앞판. 위로 갈수록 넓은 쐐기이고 이빨 셋이 섰다
    part.use(wornIron(colors, 0.5))
    part.at([0.76, 0.3, 0], [0, -0.16, 0], () => {
      forge(part, [
        { ...ring(-0.62, 0.05, 0.48, 0, 0, 0.6), cut: 0.02 },
        { ...ring(-0.1, 0.06, 0.6, 0, 0, 0.95), cut: 0.02 },
        { ...ring(0.58, 0.07, 0.7, 0, 0, 1.1), cut: 0.02 },
      ])
      part.use(wornIron(colors, 0.66))
      hull(part, [ring(0.3, 0.1, 0.68, 0.01, 0, 0.8), ring(0.4, 0.1, 0.7, 0.01, 0, 1.15)])
      for (const [z, y] of [
        [-0.42, -0.12],
        [0, -0.2],
        [0.42, -0.1],
      ]) {
        part.spike([0.03, y, z], [0.26, y - 0.05, z * 1.04], 0.075, 4, 1.1)
      }
    })
    part.use(crackOf(colors))
    for (const z of [-0.24, 0.24]) {
      part.crack(
        [
          [2, 0.52, z],
          [2, 0.36, z * 0.7],
          [2, 0.24, z * 1.15],
          [2, 0.02, z * 0.8],
        ],
        [-1, 0, 0],
        CRACK_WIDTH,
        rng,
      )
    }
    // 미는 자루 둘
    part.use(wornIron(colors, 0.55))
    for (const z of [-0.42, 0.42]) {
      beam(part, [-0.46, 0.44, z], [-0.86, 0.56, z], 0.042, 0.042)
    }
    beam(part, [-0.84, 0.555, -0.5], [-0.84, 0.555, 0.5], 0.04, 0.04, 1.15)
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
    // 테에 박은 징 다섯과 굴대의 머리. 징의 자리가 고르지 않아 구르는 것이 보인다
    part.use(wornIron(colors, 0.8))
    for (const angle of [0.2, 1.5, 2.7, 4.1, 5.2]) {
      const [x, y] = [0.5 * Math.cos(angle), 0.5 * Math.sin(angle)]
      beam(part, [x, y, -0.115], [x, y, 0.115], 0.045)
    }
    hull(part, [ring(-0.07, 0.07, 0.17, 0, 0, 0.8), ring(0.07, 0.07, 0.17, 0, 0, 1.2)])
  },
  /** 상자 뒤에 웅크린 넓은 몸. 머리가 어깨에 묻혔다 */
  cartPusher({ part, colors }: Workshop) {
    part.use(coreOf(colors))
    forge(part, [
      ring(-0.38, 0.16, 0.22),
      ring(-0.1, 0.2, 0.28, 0, 0, 1.3),
      ring(0.3, 0.26, 0.38),
      ring(0.55, 0.14, 0.18, 0.06),
    ])
    const shell = { ...skinOf(colors), color: times(colors.shell, 0.8) }
    part.use(shell)
    for (const [y, hx, hz, roll] of [
      [-0.12, 0.25, 0.33, 0.05],
      [0.05, 0.29, 0.39, -0.04],
    ]) {
      part.at([0, y, 0], [0, 0.15, roll], () =>
        forge(part, [ring(-0.06, hx, hz, 0, 0, 0.75), ring(0.055, hx + 0.025, hz + 0.03)]),
      )
    }
    // 산처럼 솟은 등과 두 어깨. 오른쪽이 크다
    forge(part, [
      ring(0.16, 0.29, 0.42, -0.02, 0, 0.75),
      ring(0.34, 0.33, 0.48, -0.06),
      ring(0.52, 0.24, 0.34, -0.12, 0.02, 1.1),
      ring(0.64, 0.1, 0.16, -0.16, 0.05, 1.2),
    ])
    for (const [z, k] of [
      [0.48, 1.1],
      [-0.47, 0.88],
    ]) {
      forge(part, [
        ring(0.14, 0.13 * k, 0.1 * k, 0.02, z * 1.04, 0.7),
        ring(0.34, 0.2 * k, 0.16 * k, 0.01, z),
        ring(0.48, 0.12 * k, 0.1 * k, -0.02, z * 0.92, 1.15),
      ])
    }
    // 목에 건 굵은 멍에와, 깃 속에 묻힌 머리
    part.use(wornIron(colors, 0.42))
    part.at([0.12, 0.5, 0], [0, 0.75, 0], () =>
      hull(part, [ring(-0.055, 0.21, 0.27, 0, 0, 0.7), ring(0.055, 0.23, 0.29, 0, 0, 1.1)]),
    )
    part.use(shell)
    part.at([0.2, 0.56, 0], [0, 0.5, 0], () => {
      forge(part, [
        ring(-0.1, 0.12, 0.12, 0.03, 0, 0.6),
        ring(0.06, 0.15, 0.145, 0.01),
        ring(0.2, 0.1, 0.11, -0.03, 0, 1.15),
      ])
      part.use(wornIron(colors, 0.55))
      hull(part, [ring(-0.03, 0.055, 0.15, 0.13, 0, 0.7), ring(0.05, 0.05, 0.14, 0.12, 0, 1.2)])
    })
    part.use(ragOf(colors, 0.42))
    for (const [x, z, yaw, long] of [
      [-0.3, 0.14, Math.PI - 0.2, 0.62],
      [-0.31, -0.1, Math.PI + 0.1, 0.74],
      [-0.24, -0.32, Math.PI + 0.9, 0.5],
      [-0.2, 0.36, Math.PI - 1, 0.44],
    ]) {
      tatter(part, [x, 0.34, z], yaw, long, 0.11, 0.05, 0.03)
    }
  },

  // ── 쇳조각 도둑 ───────────────────────────────
  /** 두건을 눌러쓴 작은 몸. 앞으로 깊이 숙였다 */
  thiefBody({ part, colors }: Workshop) {
    part.use(coreOf(colors))
    forge(part, [
      ring(-0.22, 0.07, 0.09),
      ring(-0.02, 0.09, 0.12, 0, 0, 1.3),
      ring(0.18, 0.12, 0.15),
      ring(0.4, 0.06, 0.06, 0.05),
    ])
    const rag = ragOf(colors, 0.62)
    part.use(rag)
    forge(part, [
      ring(-0.08, 0.13, 0.15, 0, 0, 0.6),
      ring(0.12, 0.145, 0.18, -0.01),
      ring(0.24, 0.12, 0.17, -0.02, 0, 1.15),
    ])
    // 어깨를 덮은 두건과 처진 뒤통수
    forge(part, [
      ring(0.18, 0.16, 0.2, 0, 0, 0.6),
      ring(0.3, 0.135, 0.15, 0.03, 0, 0.9),
      ring(0.43, 0.12, 0.115, 0.05),
      ring(0.54, 0.06, 0.06, -0.01, 0, 1.2),
    ])
    part.spike([0.0, 0.5, 0], [-0.2, 0.42, 0.03], 0.075, 5, 0.9)
    for (const [yaw, long, wide] of [
      [0.35, 0.3, 0.07],
      [1.5, 0.4, 0.08],
      [2.7, 0.34, 0.08],
      [-2.6, 0.44, 0.08],
      [-1.5, 0.28, 0.08],
    ]) {
      const at: Point = [0.12 * Math.cos(yaw), 0.0, 0.14 * Math.sin(yaw)]
      tatter(part, at, yaw, long, wide, 0.2, 0.03, 0.85)
    }
    // 두건 속의 어둠과 그 앞으로 나온 쇠 부리
    part.use(coreOf(colors))
    part.at([0.14, 0.38, 0], [0, 0.2, 0], () =>
      hull(part, [ring(-0.075, 0.03, 0.07), ring(0.075, 0.03, 0.075)]),
    )
    part.use(cut(colors)).spike([0.14, 0.4, 0], [0.36, 0.32, 0], 0.055, 4, 0.8)
  },
  /** 몸보다 큰 자루. 원점이 묶은 목이고 아래로 불룩하다. 안에 든 것이 천을 밀고 모나게 튀어나왔다 */
  thiefSack({ part, colors, rng }: Workshop) {
    const canvas: Finish = {
      ...{ color: times(colors.cloth, 0.2), rough: 0.92, smooth: 0.45 },
      rust: { color: times(colors.leather, 0.2), share: 0.16, clean: [0.65, 1.2] },
    }
    // 주름이 목에서 부챗살로 퍼진다. 골과 마루의 명암이 번갈아 바위가 아니라 천으로 읽힌다
    const folds = part.detail === 'shell' ? 8 : 16
    const stains = Array.from({ length: folds }, () => 0.8 + 0.34 * nextFloat(rng))
    const loop = (k: number): Point[] =>
      Array.from({ length: folds }, (_, i) => {
        const [y, x, rx, rz, pleat] = SACK[k]
        const angle = (i / folds) * 2 * Math.PI
        const pleated = part.detail === 'shell' || i % 2 === 0 ? 1 : 1 - pleat
        // 안에 든 것이 군데군데 천을 민다
        const bulge = 0.07 * Math.sin(3 * angle + 1.7 * k) + 0.05 * Math.sin(5 * angle - 2.3 * k)
        const r = pleated * (1 + (k > 0 && k < 4 ? bulge : 0))
        return [x + rx * r * Math.cos(angle), y, rz * r * Math.sin(angle)]
      })
    const loops = SACK.map((_, k) => loop(k))
    part.use(canvas).face(loops[0], 0.45)
    for (let k = 0; k + 1 < loops.length; k++) {
      for (let i = 0; i < folds; i++) {
        const j = (i + 1) % folds
        part.face(
          [loops[k][i], loops[k + 1][i], loops[k + 1][j], loops[k][j]],
          SACK[k][5] * (i % 2 ? 0.8 : 1.05) * stains[(i * 5 + k * 3) % folds],
        )
      }
    }
    part.face([...loops[loops.length - 1]].reverse(), 0.5)
    // 자루를 조인 밧줄. 목에서 갈라져 아래를 감는다
    part.use(ragOf(colors, 0.4))
    hull(part, [ring(-0.09, 0.15, 0.16, 0, 0, 0.8), ring(0.01, 0.13, 0.14, 0, 0, 1.2)])
    for (const [a, b] of [
      [0.6, 1.1],
      [2.4, 2.1],
      [3.9, 4.4],
      [5.4, 5.2],
    ]) {
      const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]
      const waist: Point = [-0.05 + 0.46 * ca, -0.4, 0.51 * sa]
      beam(part, [0.12 * ca, -0.06, 0.12 * sa], waist, 0.03)
      beam(part, waist, [-0.08 + 0.22 * cb, -0.8, 0.26 * sb], 0.03)
    }
    // 기운 조각
    part.use({ color: times(colors.leather, 0.42), rough: 0.9 })
    part.at([-0.42, -0.5, 0.2], [2.7, -0.1, 0.35], () =>
      hull(part, [ring(-0.12, 0.03, 0.12, 0, 0, 0.8), ring(0.12, 0.03, 0.1, 0, 0, 1.15)]),
    )
    // 해진 자리로 나온 것: 부러진 막대, 톱니, 쇳조각. 놋쇠는 끝의 작은 하나뿐이다
    part.use(wornIron(colors, 0.6))
    beam(part, [-0.18, -0.3, 0.2], [-0.42, 0.22, 0.42], 0.034)
    beam(part, [-0.16, -0.34, -0.2], [-0.5, -0.02, -0.4], 0.05, 0.03)
    part.at([-0.4, -0.22, -0.02], [Math.PI, 0.5, 0.3], () =>
      hull(part, [ring(-0.16, 0.025, 0.13, 0, 0, 0.8), ring(0.16, 0.025, 0.11, 0, 0, 1.2)]),
    )
    part.spike([-0.1, -0.62, -0.36], [-0.22, -0.6, -0.58], 0.06, 4, 0.9)
    part.use({ color: times(colors.brass, 0.8), rough: 0.35, edge: 1.4 })
    part.spike([0.0, 0.06, 0.02], [0.05, 0.28, 0.08], 0.05, 4, 1.4)
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
