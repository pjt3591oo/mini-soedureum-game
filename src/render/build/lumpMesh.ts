// 덩이쇠의 파트 형상(04의 10.5절). 거푸집에서 덜 식은 채 나온 네모난 쇳덩이다.
// 바위로 보이지 않게 평평한 면, 거푸집이 맞물린 자국, 쇳물을 부은 자리를 둔다. 치수는 m, +x가 앞이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import {
  CRACK_WIDTH,
  crackOf,
  crust,
  cut,
  plateFace,
  plateRim,
  scorched,
  TINTED,
  times,
} from './finishes.ts'
import type { PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

export const LUMP_SHAPES = {
  lumpHips({ part, rng }: Workshop) {
    part.use(TINTED).loft(
      [
        { y: -0.24, hx: 0.3, hz: 0.36, cut: 0.12, tone: 0.7 },
        { y: -0.02, hx: 0.42, hz: 0.5, cut: 0.13 },
        { y: 0.16, hx: 0.44, hz: 0.52, cut: 0.13, open: true },
      ],
      1,
      0.014,
      rng,
    )
    // 거푸집 밑으로 새어 굳은 줄기
    part.curtain(rng, {
      y: 0.06,
      rx: 0.43,
      rz: 0.51,
      teeth: 9,
      drop: [0.14, 0.34],
      out: 0.045,
      gap: 0.4,
      tone: 1.05,
    })
  },
  lumpChest({ part, colors, rng }: Workshop) {
    // 가슴의 뼈가 원점이고 몸통이 위로 1.2 m다
    part.use(crust(colors)).loft(
      [
        { y: -0.14, hx: 0.45, hz: 0.53, cut: 0.12, tone: 0.7, open: true },
        { y: 0.36, hx: 0.51, hz: 0.62, cut: 0.09, tone: 0.95 },
        { y: 0.9, hx: 0.52, hz: 0.64, cut: 0.09 },
        { y: 1.04, x: -0.02, hx: 0.42, hz: 0.54, cut: 0.09 },
      ],
      1,
      0.016,
      rng,
    )
    // 두 거푸집이 맞물린 자리에 새어 나온 띠
    part.use(cut(colors)).loft([
      { y: 0.34, hx: 0.55, hz: 0.66, cut: 0.09, tone: 0.7 },
      { y: 0.4, hx: 0.55, hz: 0.66, cut: 0.09 },
    ])
    // 식으며 꺼진 윗면과 쇳물을 부은 자리. 한쪽으로 치우친 굵은 동강이다
    part.use({ ...scorched(colors), color: times(colors.shell, 0.3) }).loft([
      { y: 1.0, x: -0.05, z: 0.06, hx: 0.24, hz: 0.3, cut: 0.08 },
      { y: 1.06, x: -0.05, z: 0.06, hx: 0.2, hz: 0.26, cut: 0.08 },
    ])
    part.at([-0.14, 0.98, -0.24], [0.3, -0.14, -0.12], () => {
      part.use(crust(colors)).column(
        [0, 0],
        part.detail === 'full' ? 8 : 4,
        [
          { y: -0.05, radius: 0.18 },
          { y: 0.26, radius: 0.14 },
          { y: 0.3, radius: 0.12 },
        ],
        0.9,
        0,
      )
    })
    part.use(crackOf(colors))
    for (const [side, z] of [
      [1, 0.02],
      [-1, 0.26],
      [-1, -0.26],
    ]) {
      // 띠가 갈라진 선 위를 지난다. 띠에 얹으면 선이 몸 밖으로 뜬다
      for (const path of [
        [
          [2 * side, 0.82, z + 0.2],
          [2 * side, 0.58, z + 0.03],
          [2 * side, 0.44, z + 0.09],
        ],
        [
          [2 * side, 0.3, z + 0.06],
          [2 * side, 0.02, z - 0.12],
        ],
      ] as const) {
        part.crack(path, [-side, 0, 0], 1.3 * CRACK_WIDTH, rng)
      }
    }
  },
  lumpHead({ part, colors, rng }: Workshop) {
    // 어깨 사이에 묻힌 모루 같은 토막. 앞으로만 조금 나왔다
    part.use(crust(colors)).loft(
      [
        { y: -0.16, x: -0.04, hx: 0.16, hz: 0.18, cut: 0.05, tone: 0.5 },
        { y: 0.02, x: 0.03, hx: 0.2, hz: 0.2, cut: 0.06 },
        { y: 0.14, x: 0.0, hx: 0.17, hz: 0.18, cut: 0.06 },
      ],
      1,
      0.012,
      rng,
    )
    part.use(scorched(colors)).loft([
      { y: -0.13, x: 0.14, hx: 0.06, hz: 0.13, cut: 0.02 },
      { y: -0.02, x: 0.16, hx: 0.06, hz: 0.13, cut: 0.02 },
    ])
  },
  /** 통째로 굳은 주먹. 원점이 손목이고 −y로 뻗는다 */
  lumpFist({ part, colors, rng }: Workshop) {
    part.use(crust(colors)).loft(
      [
        { y: -0.42, hx: 0.2, hz: 0.18, cut: 0.07 },
        { y: -0.32, hx: 0.25, hz: 0.225, cut: 0.08 },
        { y: -0.06, hx: 0.23, hz: 0.21, cut: 0.08 },
        { y: 0.06, hx: 0.13, hz: 0.13, cut: 0.05 },
      ],
      1,
      0.016,
      rng,
    )
    // 손가락 대신 갈라진 홈 둘
    part.use(scorched(colors))
    for (const z of part.detail === 'full' ? [-0.07, 0.07] : []) {
      part.loft([
        { y: -0.36, x: 0.2, z, hx: 0.06, hz: 0.018, cut: 0.006 },
        { y: -0.12, x: 0.2, z, hx: 0.06, hz: 0.018, cut: 0.006 },
      ])
    }
  },
  /** 외피판. 가운데가 원점이고 겉이 +x다. 모서리를 자른 두꺼운 쇠판이라 숯껍질과 갈린다 */
  lumpPlate({ part, colors, rng }: Workshop) {
    const [face, rim] = [plateFace(colors), plateRim(colors)]
    const [long, wide] = [0.4, 0.31]
    // 단면을 쌓는 `loft`를 눕혀, 쌓는 쪽이 판의 겉(+x)이 된다. 이 안에서 −x가 판의 위다
    part.at([0, 0, 0], [0, Math.PI / 2, 0], () => {
      part.use(rim).loft([
        { y: -0.055, hx: long - 0.03, hz: wide - 0.03, cut: 0.13 },
        { y: 0.0, hx: long, hz: wide, cut: 0.15, tone: 1.3 },
        { y: 0.04, hx: long, hz: wide, cut: 0.15, open: true },
      ])
      part.use({ ...face, edge: 1.25 }).loft([
        { y: 0.04, hx: long, hz: wide, cut: 0.15, open: true },
        { y: 0.07, hx: long - 0.05, hz: wide - 0.05, cut: 0.13 },
      ])
      if (part.detail === 'shell') return
      // 덧댄 띠와 굵은 못 넷
      part.use({ ...face, edge: 1.3 }).loft(
        [
          { y: 0.06, hx: 0.055, hz: wide - 0.045, cut: 0.015 },
          { y: 0.1, hx: 0.04, hz: wide - 0.06, cut: 0.015 },
        ],
        1.15,
      )
      if (part.detail !== 'full') return
      for (const [x, z] of [
        [-0.24, -0.16],
        [-0.24, 0.16],
        [0.24, -0.16],
        [0.24, 0.16],
      ]) {
        const off = 0.02 * (nextFloat(rng) - 0.5)
        part.column(
          [x + off, z],
          5,
          [
            { y: 0.06, radius: 0.045 },
            { y: 0.1, radius: 0.028 },
          ],
          1.2,
        )
      }
    })
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
