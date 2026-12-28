// 쇠침꾼의 파트 형상(04의 10.5절). 마르고 곧은 몸에 등의 긴 가시 하나와 오른팔의 침 다발이 솟았다.
// 치수는 m, +x가 앞, +z가 오른쪽이다. 활이나 총으로 읽히지 않게 침은 팔에서 자라난 굳은 쇳물이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { CRACK_WIDTH, crackOf, crust, cut, scorched, times, tintedCrust } from './finishes.ts'
import type { PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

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
  needlerChest({ part, colors, rng }: Workshop) {
    // 좁고 긴 흉통. 어깨가 처져 가시와 한 줄로 이어진다
    part.use(scorched(colors)).cast(
      [
        { y: -0.12, rx: 0.095, rz: 0.12 },
        { y: 0.08, rx: 0.12, rz: 0.15 },
        { y: 0.22, x: -0.01, rx: 0.125, rz: 0.175 },
      ],
      rng,
      { sides: 9, lumps: 0.05, openTop: true, openBottom: true },
    )
    part.use(tintedCrust(colors)).cast(
      [
        { y: 0.17, x: -0.01, rx: 0.138, rz: 0.2 },
        { y: 0.27, x: -0.01, rx: 0.125, rz: 0.185 },
        { y: 0.36, rx: 0.07, rz: 0.08 },
      ],
      rng,
      { sides: 9, lumps: 0.06, openBottom: true },
    )
    // 길게 흘러내린 줄기. 몸이 세로로 읽힌다
    part.curtain(rng, {
      y: 0.2,
      rx: 0.125,
      rz: 0.18,
      teeth: 7,
      drop: [0.18, 0.42],
      out: 0.03,
      gap: 0.45,
    })
    // 등 가시가 박힌 뿌리. 몸에서 가장 뒤로 나온다
    part.spike([-0.1, 0.2, 0], [-0.215, 0.25, 0], 0.06, 5)
    part.use(crackOf(colors))
    part.crack(
      [
        [1, 0.3, -0.06],
        [1, 0.16, -0.12],
        [1, 0.06, -0.07],
        [1, -0.06, 0.03],
      ],
      [-1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
    part.crack(
      [
        [-1, 0.24, 0.1],
        [-1, 0.12, 0.05],
        [-1, -0.05, 0.08],
      ],
      [1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
  },
  needlerHead({ part, colors, rng }: Workshop) {
    // 좁고 긴 머리. 위에서 흘러내린 쇳물이 얼굴을 덮어 턱 아래로 뾰족하게 맺혔다
    part.use(scorched(colors)).cast(
      [
        { y: -0.05, rx: 0.06, rz: 0.06 },
        { y: 0.08, x: 0.02, rx: 0.095, rz: 0.085 },
        { y: 0.2, x: 0.01, rx: 0.09, rz: 0.08 },
      ],
      rng,
      { sides: 8, lumps: 0.05, openTop: true, openBottom: true },
    )
    part.use(tintedCrust(colors)).cast(
      [
        { y: 0.13, x: 0.015, rx: 0.112, rz: 0.098 },
        { y: 0.21, x: 0.005, rx: 0.1, rz: 0.088 },
        { y: 0.27, x: -0.03, rx: 0.05, rz: 0.05 },
      ],
      rng,
      { sides: 8, lumps: 0.07, openBottom: true },
    )
    part.spike([0.085, 0.17, 0.0], [0.13, -0.11, 0.0], 0.055, 5, 1.05)
    part.spike([0.05, 0.15, 0.06], [0.07, -0.02, 0.07], 0.035, 4, 0.9)
    part.spike([0.05, 0.15, -0.06], [0.06, -0.05, -0.065], 0.035, 4, 0.9)
  },
  /** 등뼈를 뚫고 솟은 가시. 원점이 뿌리이고 +y로 선다. 굵기 0.13 */
  needlerSpine({ part, colors, rng }: Workshop) {
    part.use(tintedCrust(colors)).cast(
      [
        { y: -0.12, rx: 0.09, rz: 0.085 },
        { y: 0.05, rx: 0.095, rz: 0.09 },
        { y: 0.3, x: -0.015, rx: 0.07, rz: 0.068 },
        { y: 0.56, x: -0.005, rx: 0.062, rz: 0.058 },
      ],
      rng,
      { sides: 7, lumps: 0.1, openTop: true },
    )
    part.use(cut(colors)).spike([-0.005, 0.54, 0], [0.05, 1.05, 0.0], 0.066, 6, 1.05)
    // 마디마다 부러진 잔가시. 뒤로 짧게 눕는다
    for (const [y, long] of [
      [0.02, 0.16],
      [0.2, 0.13],
      [0.38, 0.1],
    ]) {
      const sway = 0.03 * (nextFloat(rng) - 0.5)
      part.spike([-0.05, y, sway], [-0.06 - long, y + 0.09, 2 * sway], 0.034, 4, 0.9)
    }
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
