// 덩이쇠의 파트 형상(04의 10.5절). 거푸집에서 덜 식은 채 나온 네모난 쇳덩이다.
// 바위로 보이지 않게 평평한 면, 거푸집이 맞물린 자국, 쇳물을 부은 자리를 둔다. 치수는 m, +x가 앞이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { coreOf, forge, ironOf, links, ring } from './commonFoesMesh.ts'
import { hull } from './delveFoesMesh.ts'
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
import { beam, grime } from './regionFoesMesh.ts'

/** 모서리를 조금만 깎은 단면. 덩이가 둥글어지지 않는다 */
const slab = (...at: Parameters<typeof ring>) => ({ ...ring(...at), cut: 0.1 })
/** 면의 다섯에 하나에 앉은 녹 */
const RUSTED = { color: [0.06, 0.034, 0.024], share: 0.18, clean: [0.65, 1.2] } as const

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

export const LUMP_SHAPES = {
  /** 몸통보다 좁은 골반과, 거푸집 밑으로 새어 겹겹이 굳은 판 */
  lumpHips({ part }: Workshop) {
    part.use(TINTED)
    forge(part, [
      ring(-0.26, 0.17, 0.24, 0, 0, 0.55),
      ring(-0.06, 0.3, 0.41, 0, 0, 0.9),
      ring(0.1, 0.34, 0.45, 0, 0, 1.1),
      ring(0.2, 0.28, 0.36, 0, 0, 0.5),
    ])
    for (const [yaw, long, wide] of [
      [0.1, 0.34, 0.15],
      [1.25, 0.26, 0.13],
      [2.3, 0.38, 0.15],
      [-2.9, 0.3, 0.17],
      [-2.0, 0.42, 0.13],
      [-1.0, 0.24, 0.15],
    ]) {
      part.at([0.3 * Math.cos(yaw), 0.1, 0.41 * Math.sin(yaw)], [yaw, -0.16, 0], () =>
        forge(part, [
          ring(-long, 0.03, 0.6 * wide, 0.03, 0, 0.65),
          ring(-0.5 * long, 0.055, wide, 0.03, 0, 0.95),
          ring(0.04, 0.04, 0.8 * wide, 0, 0, 1.15),
        ]),
      )
    }
  },
  /** 어긋나게 쌓여 눌어붙은 세 덩이. 위가 넓고 왼쪽 어깨가 솟았다. 가슴의 뼈가 원점이고 몸통이 위로 1.2 m다 */
  lumpChest({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.2, 0.7], rust: 0.45, wear: 0.3 })
    const shell = { ...crust(colors), rust: { ...RUSTED } }
    // 덩이 사이의 어두운 속심
    part.use(coreOf(colors))
    hull(part, [ring(-0.24, 0.26, 0.34), ring(0.5, 0.41, 0.5), ring(1.0, 0.34, 0.44)])
    part.use(shell)
    forge(part, [
      slab(-0.14, 0.33, 0.42, 0.02, 0.02, 0.65),
      slab(0.0, 0.42, 0.51, 0.01, 0.02, 0.9),
      slab(0.19, 0.44, 0.53, 0.01, 0.02, 1.05),
    ])
    part.at([0, 0, 0], [0.05, 0, -0.03], () =>
      forge(part, [
        slab(0.27, 0.45, 0.55, 0.01, -0.03, 0.75),
        slab(0.42, 0.52, 0.62, 0, -0.03),
        slab(0.66, 0.5, 0.62, 0, -0.03, 1.05),
      ]),
    )
    part.at([0, 0, 0], [-0.05, 0.03, 0.05], () =>
      forge(part, [
        slab(0.73, 0.46, 0.6, -0.01, 0.01, 0.75),
        slab(0.86, 0.5, 0.67, -0.02, 0.0),
        slab(1.02, 0.47, 0.62, -0.04, -0.02, 1.1),
        slab(1.1, 0.36, 0.46, -0.08, -0.06, 1.15),
      ]),
    )
    // 팔이 매달린 어깨 둘. 왼쪽이 크다
    for (const [z, k] of [
      [0.68, 0.9],
      [-0.7, 1.12],
    ]) {
      forge(part, [
        ring(0.76 - 0.26 * k, 0.16 * k, 0.12 * k, 0, z, 0.65),
        ring(0.76, 0.25 * k, 0.18 * k, -0.01, z * 0.98),
        ring(0.76 + 0.22 * k, 0.17 * k, 0.13 * k, -0.03, z * 0.92, 1.15),
      ])
    }
    // 두 거푸집이 맞물린 자리에 새어 나온 띠
    part.use({ ...cut(colors), color: times(colors.shell, 0.62) })
    hull(part, [ring(0.33, 0.53, 0.64, 0, -0.02, 0.6), ring(0.385, 0.54, 0.65, 0, -0.02)])
    // 쇳물을 부은 자리. 한쪽으로 치우친 굵은 동강과 부러진 짧은 것
    part.use(shell)
    beam(part, [-0.18, 0.96, -0.3], [-0.34, 1.32, -0.42], 0.15, 0.11, 0.85)
    beam(part, [-0.14, 1.0, 0.2], [-0.2, 1.2, 0.3], 0.12, 0.1, 0.8)
    part.use(coreOf(colors))
    beam(part, [-0.335, 1.31, -0.416], [-0.345, 1.332, -0.424], 0.074, 0.074, 0.6)
    // 오른 어깨에 걸린 끊긴 사슬
    part.use(ironOf(colors, 0.5))
    if (part.detail !== 'shell') {
      links(part, [0.24, 0.86, 0.6], [0.5, 0.52, 0.46], 4, 0.06)
      links(part, [-0.3, 0.84, 0.62], [-0.44, 0.3, 0.62], 5, 0.06)
    }
    part.use(crackOf(colors))
    for (const [side, z] of [
      [1, 0.02],
      [-1, 0.26],
      [-1, -0.26],
    ]) {
      // 띠가 갈라진 선 위를 지난다. 띠에 얹으면 선이 몸 밖으로 뜬다
      for (const path of [
        [
          [2 * side, 0.96, z + 0.2],
          [2 * side, 0.8, z + 0.03],
          [2 * side, 0.74, z + 0.09],
        ],
        [
          [2 * side, 0.64, z + 0.08],
          [2 * side, 0.44, z - 0.03],
        ],
        [
          [2 * side, 0.17, z + 0.06],
          [2 * side, -0.04, z - 0.08],
        ],
      ] as const) {
        part.crack(path, [-side, 0, 0], 1.3 * CRACK_WIDTH, rng)
      }
    }
  },
  /** 어깨 사이에 묻힌 모루 같은 토막. 앞으로만 조금 나왔다 */
  lumpHead({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.5, 0], rust: 0.45, wear: 0.3 })
    // 어깨보다 어두워 파묻힌 자리가 읽힌다
    part.use({ ...crust(colors), color: times(colors.shell, 0.34) })
    forge(part, [
      ring(-0.2, 0.1, 0.12, 0, 0, 0.45),
      ring(-0.02, 0.17, 0.19, 0.03, 0, 0.85),
      ring(0.1, 0.21, 0.22, 0.03),
      ring(0.18, 0.13, 0.15, -0.04, -0.02, 1.15),
    ])
    // 이마의 처마와 턱의 토막. 그 사이가 어둡다
    part.use(cut(colors))
    part.at([0.17, 0.06, 0], [0, 0.4, 0.06], () =>
      hull(part, [ring(-0.035, 0.09, 0.19, 0, 0, 0.6), ring(0.035, 0.075, 0.17, -0.01, 0, 1.2)]),
    )
    part.use(scorched(colors))
    hull(part, [ring(-0.17, 0.05, 0.11, 0.15), ring(-0.07, 0.065, 0.13, 0.15)])
  },
  /** 통째로 굳은 주먹. 원점이 손목이고 −y로 뻗는다 */
  lumpMaul({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.5, 0], rust: 0.45, wear: 0.3 })
    part.use({ ...crust(colors), rust: { ...RUSTED } })
    forge(part, [
      ring(-0.42, 0.17, 0.16, 0.01, 0, 0.65),
      ring(-0.31, 0.25, 0.225, 0.01, 0, 0.9),
      ring(-0.14, 0.23, 0.21, 0, 0, 1.05),
      ring(-0.05, 0.15, 0.145, 0, 0, 0.6),
    ])
    forge(part, [
      ring(-0.09, 0.19, 0.18, 0, 0, 0.75),
      ring(0.03, 0.21, 0.195, 0, 0, 1.1),
      ring(0.1, 0.13, 0.125, 0, 0, 1.15),
    ])
    // 손가락 대신 갈라져 나온 세 마디
    for (const [z, low] of [
      [-0.14, -0.38],
      [0, -0.42],
      [0.14, -0.36],
    ]) {
      hull(part, [
        ring(low, 0.05, 0.058, 0.2, z, 0.7),
        ring(low + 0.17, 0.065, 0.062, 0.215, z, 1.15),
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
