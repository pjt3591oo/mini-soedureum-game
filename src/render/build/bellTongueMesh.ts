// 종의 혀의 파트 형상(04의 10.2·10.5절). 옛 주종 장인이 허리부터 종의 추에 굳었다. 윤곽은 긴 자루 끝의 둥근 추이고,
// 그 앞 어깨에서 사람의 윗몸이 앞으로 기울어 자라 나왔다. 목이 아니라 허리가 추에 물려 있어 매달린 사람으로 읽히지 않는다.
// 치수는 m, +x가 앞, +z가 오른쪽이다.
import type { RngState } from '../../shared/rng.ts'
import {
  CRACK_WIDTH,
  crackOf,
  crust,
  cut,
  plateFace,
  plateRim,
  scorched,
  times,
} from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

/** 추의 반경(m)과 자루 한 마디의 길이(m). 리그와 연출이 함께 쓴다 */
export const TONGUE = { ball: 0.7, rod: 0.94 }

/** 종을 닦던 기름에 전 쇠. 색은 매질의 몸색이고 미끈해서 하늘과 불빛이 길게 맺힌다 */
const OILED: Finish = { color: null, rough: 0.35, smooth: 0.9 }
/** 자루와 추의 테. 닳은 모서리가 밝다 */
const forged = ({ shell }: PartPalette): Finish => ({
  color: times(shell, 0.46),
  rough: 0.52,
  edge: 1.7,
})

export const TONGUE_SHAPES = {
  /** 자루 한 마디. 아래 끝이 원점이고 +y로 뻗는다. 위 끝의 마디를 다음 것이 문다 */
  tongueRod({ part, colors }: Workshop) {
    part.use(forged(colors)).loft([
      { y: -0.04, hx: 0.12, hz: 0.12, tone: 0.8, open: true },
      { y: TONGUE.rod - 0.2, hx: 0.1, hz: 0.1, tone: 1.1 },
      { y: TONGUE.rod - 0.16, hx: 0.17, hz: 0.17, tone: 1.35 },
      { y: TONGUE.rod - 0.02, hx: 0.17, hz: 0.17, tone: 1.1 },
      { y: TONGUE.rod + 0.03, hx: 0.12, hz: 0.12 },
    ])
  },
  /** 추. 가운데가 원점이다. 밑이 무거운 둥근 덩이에 쇠테를 둘렀고 위에서 기름이 흘러 굳었다 */
  tongueBall({ part, colors, rng }: Workshop) {
    const r = TONGUE.ball
    part.use(OILED).cast(
      [
        { y: -0.68, rx: 0.2, rz: 0.2, tone: 0.8 },
        { y: -0.52, rx: 0.5, rz: 0.5, tone: 0.9 },
        { y: -0.2, rx: 0.67, rz: 0.67 },
        { y: 0.14, rx: 0.68, rz: 0.68, tone: 1.1 },
        { y: 0.42, rx: 0.5, rz: 0.5, tone: 1.2 },
        { y: 0.64, rx: 0.24, rz: 0.24 },
      ],
      rng,
      { sides: 14, lumps: 0.012 },
    )
    // 종을 치던 자리의 테. 부딪혀 닳아 가장 밝다
    part.use(cut(colors))
    part.column(
      [0, 0],
      part.detail === 'shell' ? 8 : 12,
      [
        { y: -0.16, radius: r * 0.9 },
        { y: -0.13, radius: r * 1.05 },
        { y: 0.05, radius: r * 1.05 },
        { y: 0.08, radius: r * 0.9 },
      ],
      0.8,
    )
    part.use(OILED).curtain(rng, {
      y: 0.46,
      rx: 0.46,
      rz: 0.46,
      teeth: 7,
      drop: [0.26, 0.62],
      out: 0.075,
      gap: 0.25,
      tone: 1.1,
    })
  },
  /** 추에서 솟은 허리. 밑이 넓게 퍼져 추에 녹아 붙었고 흘러내린 줄기가 이음매를 덮는다 */
  tongueWaist({ part, rng }: Workshop) {
    part.use(OILED).cast(
      [
        { y: -0.3, rx: 0.46, rz: 0.5, tone: 0.8 },
        { y: -0.06, rx: 0.35, rz: 0.42 },
        { y: 0.24, rx: 0.27, rz: 0.36, tone: 1.1 },
        { y: 0.6, rx: 0.3, rz: 0.4 },
      ],
      rng,
      { sides: 10, lumps: 0.07, openTop: true, openBottom: false },
    )
    part.curtain(rng, {
      y: 0.4,
      rx: 0.27,
      rz: 0.36,
      teeth: 6,
      drop: [0.34, 0.74],
      out: 0.07,
      gap: 0.3,
      tone: 1.1,
    })
  },
  /** 가슴과 굽은 등. 어깨가 y 0.5에 넓게 벌어진다. 앞과 등에 균열이 넷이다 */
  tongueTorso({ part, colors, rng }: Workshop) {
    part.use(scorched(colors)).cast(
      [
        { y: -0.14, rx: 0.27, rz: 0.36 },
        { y: 0.2, x: 0.03, rx: 0.33, rz: 0.46 },
        { y: 0.46, rx: 0.32, rz: 0.52 },
      ],
      rng,
      { sides: 10, lumps: 0.05, openTop: true, openBottom: true },
    )
    // 어깨와 등을 덮은 주물. 등 쪽이 솟은 짐승 같은 혹이 아니라 두 어깨가 처진 넓은 멍에다
    part.use(crust(colors)).cast(
      [
        { y: 0.32, x: -0.03, rx: 0.36, rz: 0.6 },
        { y: 0.54, x: -0.03, rx: 0.34, rz: 0.56, tone: 1.1 },
        { y: 0.74, x: 0.04, rx: 0.17, rz: 0.25 },
      ],
      rng,
      { sides: 11, lumps: 0.07, openBottom: true },
    )
    part.curtain(rng, {
      y: 0.4,
      x: -0.03,
      rx: 0.35,
      rz: 0.58,
      teeth: 7,
      drop: [0.16, 0.46],
      out: 0.05,
      gap: 0.35,
    })
    // 등뼈를 따라 박힌 쇠멍에. 몸을 추에 붙들어 둔 것이다
    part.use(forged(colors))
    part.at([-0.36, 0.42, 0], [0, 0.1, 0], () => {
      part.loft([
        { y: -0.3, hx: 0.05, hz: 0.07, cut: 0.02 },
        { y: 0.22, hx: 0.08, hz: 0.1, cut: 0.02 },
      ])
    })
    part.use(crackOf(colors))
    for (const [side, z, sway] of [
      [1, -0.17, 0.06],
      [1, 0.14, -0.06],
      [-1, 0.2, 0.07],
      [-1, -0.16, -0.06],
    ]) {
      part.crack(
        [
          [2 * side, 0.6, z + sway],
          [2 * side, 0.4, z - sway],
          [2 * side, 0.18, z + sway],
          [2 * side, -0.06, z],
        ],
        [-side, 0, 0],
        1.15 * CRACK_WIDTH,
        rng,
      )
    }
  },
  /** 머리. 이목구비 없이 쇳물이 앞을 덮어 흐른 덩이다. 목이 굵고 앞으로 숙었다 */
  tongueHead({ part, colors, rng }: Workshop) {
    part.use(scorched(colors)).cast(
      [
        { y: -0.16, x: -0.04, rx: 0.17, rz: 0.2 },
        { y: 0.08, x: 0.02, rx: 0.19, rz: 0.18 },
      ],
      rng,
      { sides: 8, lumps: 0.05, openTop: true, openBottom: true },
    )
    part.use(crust(colors)).cast(
      [
        { y: 0.02, x: 0.04, rx: 0.22, rz: 0.2, tone: 0.9 },
        { y: 0.2, x: 0.03, rx: 0.23, rz: 0.21, tone: 1.1 },
        { y: 0.36, x: -0.03, rx: 0.14, rz: 0.14 },
      ],
      rng,
      { sides: 9, lumps: 0.07, openBottom: true },
    )
    part.curtain(rng, {
      y: 0.18,
      x: 0.04,
      rx: 0.21,
      rz: 0.19,
      from: -0.7 * Math.PI,
      to: 0.7 * Math.PI,
      teeth: 5,
      drop: [0.2, 0.42],
      out: 0.04,
      gap: 0.4,
    })
  },
  /** 외피판. 가운데가 원점이고 겉이 +x다. 종의 조각처럼 세로로 길고 활처럼 휘었다 */
  tonguePlate({ part, colors, rng }: Workshop) {
    // 모서리가 떨어져 나간 여덟 모의 조각. 아래에서 위로 (높이, 반폭)이다
    const outline = [
      [-0.42, 0.2],
      [-0.2, 0.35],
      [0.22, 0.32],
      [0.42, 0.16],
    ]
    const sweep = 0.09
    const cells = part.detail === 'shell' ? 1 : 2
    const thick = 0.05
    const at = (row: number, t: number, x: number): Point => {
      const [y, half] = outline[row]
      return [x - sweep * ((half * t) / 0.35) ** 2, y, half * t]
    }
    for (let row = 0; row + 1 < outline.length; row++) {
      for (let i = 0; i < cells; i++) {
        const [a, b] = [(2 * i) / cells - 1, (2 * i + 2) / cells - 1]
        part.use(plateFace(colors))
        part.face(
          [at(row, a, thick), at(row + 1, a, thick), at(row + 1, b, thick), at(row, b, thick)],
          (row + i) % 2 ? 1.08 : 0.94,
        )
        part.use(plateRim(colors))
        part.face([
          at(row, b, -thick),
          at(row + 1, b, -thick),
          at(row + 1, a, -thick),
          at(row, a, -thick),
        ])
      }
      part.face(
        [at(row, -1, -thick), at(row + 1, -1, -thick), at(row + 1, -1, thick), at(row, -1, thick)],
        1.4,
      )
      part.face(
        [at(row, 1, thick), at(row + 1, 1, thick), at(row + 1, 1, -thick), at(row, 1, -thick)],
        1.4,
      )
    }
    for (let i = 0; i < cells; i++) {
      const [a, b] = [(2 * i) / cells - 1, (2 * i + 2) / cells - 1]
      part.face([at(3, a, thick), at(3, a, -thick), at(3, b, -thick), at(3, b, thick)], 1.6)
      part.face([at(0, a, -thick), at(0, a, thick), at(0, b, thick), at(0, b, -thick)])
    }
    part.use(crackOf(colors)).crack(
      [
        [1, 0.36, -0.14],
        [1, 0.12, -0.05],
        [1, -0.08, -0.1],
        [1, -0.34, -0.05],
      ],
      [-1, 0, 0],
      0.03,
      rng,
    )
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
