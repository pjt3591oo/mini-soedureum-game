// 쇠침꾼의 파트 형상(04의 10.5절). 마르고 곧은 몸에 등의 긴 가시 하나와 오른팔의 침 다발이 솟았다.
// 치수는 m, +x가 앞, +z가 오른쪽이다. 활이나 총으로 읽히지 않게 침은 팔에서 자라난 굳은 쇳물이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { coreOf, forge, ironOf, ragOf, ring, skinOf, tatter } from './commonFoesMesh.ts'
import { CRACK_WIDTH, crackOf, crust, cut, TINTED, times } from './finishes.ts'
import type { PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'
import { beam } from './regionFoesMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

/** 침 다발의 침: 옆으로 벌어진 자리, 길이, 굵기. 가운데 것이 가장 길다 */
const NEEDLES = [
  [0.0, 0.0, 0.74, 0.05],
  [0.055, 0.045, 0.62, 0.042],
  [-0.05, 0.05, 0.56, 0.042],
  [0.045, -0.055, 0.5, 0.04],
  [-0.055, -0.045, 0.6, 0.042],
] as const

export const NEEDLER_SHAPES = {
  /** 좁은 골반과, 무릎까지 곧게 늘어진 헝겊. 몸이 세로로 읽힌다 */
  needlerHips({ part }: Workshop) {
    part.use(TINTED)
    forge(part, [
      ring(-0.14, 0.05, 0.075, 0, 0, 0.6),
      ring(-0.02, 0.09, 0.125, 0, 0, 0.95),
      ring(0.1, 0.08, 0.11, 0, 0, 1.1),
    ])
    for (const side of [-1, 1]) {
      part.spike([0.02, 0.03, side * 0.09], [0.05, 0.12, side * 0.18], 0.045, 4, 1.2)
    }
    tatter(part, [0.075, 0.05, 0.01], 0.08, 0.5, 0.055, 0.05, 0.02, 0.85)
    tatter(part, [-0.08, 0.05, -0.03], Math.PI + 0.15, 0.58, 0.07, 0.09, 0.03, 0.75)
    tatter(part, [-0.02, 0.05, -0.12], -1.7, 0.4, 0.05, 0.1, 0, 0.8)
  },
  /** 한 줌인 허리 위로 갈비가 좁게 쌓인 긴 흉통. 처진 두 어깨가 등의 가시와 한 줄로 이어진다 */
  needlerChest({ part, colors, rng }: Workshop) {
    part.use(coreOf(colors))
    forge(part, [
      ring(-0.3, 0.055, 0.065),
      ring(-0.12, 0.058, 0.075, 0.01, 0, 1.3),
      ring(0.1, 0.085, 0.115),
      ring(0.42, 0.06, 0.07, 0.01, 0, 1.2),
    ])
    part.use(skinOf(colors))
    for (const [y, hx, hz, roll] of [
      [-0.05, 0.088, 0.112, 0.05],
      [0.045, 0.102, 0.135, 0],
      [0.14, 0.114, 0.152, -0.06],
    ]) {
      part.at([0.004, y, 0], [0, 0.26, roll], () =>
        forge(part, [ring(-0.028, hx, hz, 0, 0, 0.8), ring(0.026, hx + 0.012, hz + 0.012)]),
      )
    }
    forge(part, [
      ring(0.18, 0.105, 0.15, -0.01, 0, 0.75),
      ring(0.27, 0.125, 0.185, -0.02),
      ring(0.36, 0.075, 0.1, -0.015, 0, 1.15),
    ])
    for (const [z, low] of [
      [0.19, 0.1],
      [-0.2, 0.02],
    ]) {
      // 어깨에서 팔 위로 처진 긴 조각
      forge(part, [
        ring(low, 0.03, 0.026, 0, z * 1.14, 0.75),
        ring(0.24, 0.062, 0.05, -0.005, z),
        ring(0.33, 0.035, 0.034, -0.01, z * 0.8, 1.2),
      ])
    }
    // 등 가시가 박힌 뿌리. 몸에서 가장 뒤로 나온다
    part.spike([-0.09, 0.18, 0], [-0.22, 0.25, 0], 0.06, 5)
    // 금보다 앞으로 맺힌 돌기
    part.spike([0.08, 0.27, 0.06], [0.16, 0.2, 0.07], 0.04, 4, 1.15)
    part.use(crackOf(colors))
    part.crack(
      [
        [1, 0.31, -0.06],
        [1, 0.24, -0.1],
        [1, 0.15, -0.05],
        [1, 0.0, 0.03],
      ],
      [-1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
  },
  /** 첫째 벌의 머리: 턱 아래로 길게 맺힌 좁은 방울 */
  needlerHead({ part, colors }: Workshop) {
    part.use(coreOf(colors))
    forge(part, [ring(-0.09, 0.045, 0.045), ring(0.12, 0.07, 0.065, 0.02, 0, 1.2)])
    part.use(skinOf(colors))
    forge(part, [
      ring(0.03, 0.085, 0.08, 0.025, 0, 0.7),
      ring(0.13, 0.108, 0.094, 0.015),
      ring(0.22, 0.09, 0.08, -0.01, 0, 1.1),
      ring(0.3, 0.035, 0.035, -0.06, 0, 1.2),
    ])
    part.spike([0.08, 0.15, 0], [0.13, -0.17, 0], 0.052, 5, 1.05)
    part.spike([0.05, 0.12, 0.065], [0.07, -0.05, 0.07], 0.034, 4, 0.9)
    part.spike([0.05, 0.12, -0.065], [0.06, -0.09, -0.065], 0.034, 4, 0.9)
  },
  /** 둘째 벌의 머리: 가운데가 쪼개져 두 날로 벌어진 높은 판 */
  needlerCleft({ part, colors }: Workshop) {
    part.use(coreOf(colors))
    forge(part, [
      ring(-0.09, 0.045, 0.045),
      ring(0.06, 0.07, 0.065, 0.015, 0, 1.2),
      ring(0.17, 0.05, 0.05, 0.01),
    ])
    part.use(skinOf(colors))
    for (const [side, tall] of [
      [1, 0.37],
      [-1, 0.27],
    ]) {
      part.at([0.015, 0, side * 0.052], [0, 0.08, -side * 0.2], () =>
        forge(part, [
          ring(-0.07, 0.045, 0.024, 0.055, 0, 0.65),
          ring(0.08, 0.108, 0.04, 0.02, side * 0.012, 0.95),
          ring(0.7 * tall, 0.085, 0.034, -0.01, side * 0.01),
          ring(tall, 0.026, 0.014, -0.065, 0, 1.2),
        ]),
      )
    }
    part.use(ragOf(colors))
    tatter(part, [-0.07, 0.08, 0.03], Math.PI - 0.3, 0.24, 0.05, 0.2)
    tatter(part, [-0.06, 0.08, -0.05], Math.PI + 0.5, 0.18, 0.045, 0.2)
  },
  /** 셋째 벌의 머리: 가는 못 셋이 비스듬히 꿰인 길쭉한 알 */
  needlerPins({ part, colors }: Workshop) {
    part.use(coreOf(colors))
    forge(part, [ring(-0.09, 0.045, 0.045), ring(0.06, 0.06, 0.06, 0.01, 0, 1.2)])
    part.use(skinOf(colors))
    forge(part, [
      ring(-0.05, 0.05, 0.05, 0.05, 0, 0.65),
      ring(0.06, 0.095, 0.082, 0.03, 0, 0.9),
      ring(0.18, 0.09, 0.08, 0),
      ring(0.29, 0.045, 0.045, -0.04, 0, 1.2),
    ])
    part.use(ironOf(colors, 0.6))
    beam(part, [0.0, 0.05, -0.2], [0.02, 0.15, 0.24], 0.021)
    beam(part, [0.02, 0.19, -0.23], [-0.01, 0.09, 0.2], 0.021)
    beam(part, [0.2, 0.05, 0.03], [-0.17, 0.25, -0.02], 0.021)
  },
  /** 첫째 벌의 가시: 등뼈를 뚫고 솟은 굵은 하나. 원점이 뿌리이고 +y로 선다 */
  needlerSpine({ part, colors }: Workshop) {
    part.use(skinOf(colors))
    forge(part, [
      ring(-0.14, 0.05, 0.055, 0, 0, 0.6),
      ring(0.02, 0.082, 0.08, 0, 0, 0.85),
      ring(0.16, 0.055, 0.058, -0.012, 0, 0.75),
      ring(0.24, 0.07, 0.066, -0.014),
      ring(0.56, 0.052, 0.05, -0.005, 0, 1.1),
    ])
    part.use(cut(colors)).spike([-0.005, 0.52, 0], [0.05, 1.05, 0.0], 0.066, 6, 1.05)
    // 마디마다 부러진 잔가시. 뒤로 짧게 눕는다
    part.use(skinOf(colors))
    for (const [y, long, sway] of [
      [0.02, 0.16, 0.015],
      [0.2, 0.13, -0.02],
      [0.38, 0.1, 0.01],
    ]) {
      part.spike([-0.05, y, sway], [-0.06 - long, y + 0.09, 2 * sway], 0.034, 4, 0.9)
    }
  },
  /** 둘째 벌의 가시: 어긋나게 벌어진 긴 것과 짧은 것 */
  needlerFork({ part, colors }: Workshop) {
    part.use(skinOf(colors))
    forge(part, [
      ring(-0.14, 0.05, 0.06, 0, 0, 0.6),
      ring(0.06, 0.08, 0.1, -0.005),
      ring(0.16, 0.05, 0.08, -0.01, 0, 1.1),
    ])
    beam(part, [-0.01, 0.1, 0.04], [-0.03, 0.55, 0.14], 0.052, 0.045)
    beam(part, [-0.01, 0.1, -0.05], [-0.05, 0.36, -0.15], 0.048, 0.042)
    part.use(cut(colors))
    part.spike([-0.03, 0.53, 0.135], [0.05, 1.05, 0.2], 0.056, 5, 1.05)
    part.spike([-0.05, 0.34, -0.145], [-0.06, 0.76, -0.27], 0.05, 5, 0.9)
  },
  /** 셋째 벌의 가시: 앞으로 굽어 넘은 갈고리와 거기 걸린 헝겊 */
  needlerCrook({ part, colors }: Workshop) {
    part.use(skinOf(colors))
    forge(part, [
      ring(-0.14, 0.05, 0.055, 0, 0, 0.6),
      ring(0.04, 0.078, 0.078, -0.01, 0, 0.9),
      ring(0.5, 0.054, 0.052, -0.1, 0, 1.05),
    ])
    part.use(cut(colors))
    beam(part, [-0.1, 0.47, 0], [-0.07, 0.86, 0.02], 0.054, 0.042)
    part.spike([-0.07, 0.83, 0.02], [0.2, 1.04, 0.04], 0.05, 5, 1.1)
    part.use(ragOf(colors, 0.5))
    tatter(part, [-0.12, 0.78, 0.02], Math.PI, 0.42, 0.075, 0.24, 0.05)
    tatter(part, [-0.13, 0.62, -0.01], Math.PI + 0.3, 0.26, 0.055, 0.3, -0.03)
  },
  /** 아래팔을 뚫고 손 너머로 자란 침 다발. 원점이 손목이고 −y로 뻗는다 */
  needlerSheaf({ part, colors, rng }: Workshop) {
    part.use(crust(colors)).cast(
      [
        { y: -0.12, rx: 0.095, rz: 0.1 },
        { y: 0.02, rx: 0.11, rz: 0.112 },
        { y: 0.2, x: 0.01, rx: 0.085, rz: 0.09 },
        { y: 0.32, x: 0.01, rx: 0.055, rz: 0.06 },
      ],
      rng,
      { sides: 8, lumps: 0.12 },
    )
    part.use({ color: times(colors.shell, 0.95), rough: 0.5 })
    for (const [x, z, long, half] of NEEDLES) {
      part.spike([x, -0.08, z], [x * 1.5, -long, z * 1.5], half, 5, 0.85 + 0.3 * nextFloat(rng))
    }
  },
  /** 목에 물린 쇠테. 한쪽이 끊겨 벌어졌다 */
  needlerCollar({ part, colors, rng }: Workshop) {
    part.use({ color: times(colors.shell, 0.7), rough: 0.5, edge: 1.5 })
    const count = part.detail === 'shell' ? 4 : 7
    for (let i = 0; i < count; i++) {
      const angle = 0.55 + ((i + 0.5) / count) * (2 * Math.PI - 0.9)
      const lift = 0.02 * (nextFloat(rng) - 0.5)
      part.at(
        [0.14 * Math.cos(angle), lift, 0.15 * Math.sin(angle)],
        [angle + Math.PI / 2, 0, 0.18],
        () => {
          const half = ((Math.PI - 0.45) / count) * 0.165
          part.loft([
            { y: -0.045, hx: half, hz: 0.035, cut: 0.012 },
            { y: 0.045, hx: half, hz: 0.028, cut: 0.012 },
          ])
        },
      )
    }
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
