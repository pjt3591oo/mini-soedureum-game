// 끼운 장비와 스킬이 세우는 물건의 형상(04의 10.2절). 등급의 쇠붙이는 색을 인스턴스에서 받고 빛나지 않는다. +x가 앞이다.
import type { RngState } from '../../shared/rng.ts'
import { cord, girdle, type Loop, rings, tube } from './bodyKit.ts'
import { cut, scorched, TINTED, times } from './finishes.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

/** 등급의 색을 받는 쇠. 모서리가 닳아 밝다 */
const METAL: Finish = { ...TINTED, rough: 0.42, edge: 1.25, smooth: 0.2 }
/** 두드려 휜 쇠. 몸의 겉을 따라 돈다 */
const SHEET: Finish = { ...TINTED, rough: 0.42, smooth: 1 }
const strap = ({ leather }: PartPalette): Finish => ({ color: times(leather, 0.7), rough: 0.8 })

type Vec = readonly [number, number, number]
const plate = (part: PartBuilder, at: Vec, turn: Vec, size: Vec, bevel = 0.012) =>
  part.at(at, turn, () => {
    const [hx, hz] = [size[0] / 2, size[2] / 2]
    part.loft([
      { y: -size[1] / 2, hx, hz, cut: bevel },
      { y: size[1] / 2, hx, hz, cut: bevel },
    ])
  })

export const GEAR_SHAPES = {
  /** 두건을 두른 쇠테와 정수리를 넘는 등마루. 원점은 머리의 뼈다 */
  gearHood({ part }: Workshop) {
    part.use(SHEET)
    const crown = rings([
      { y: 0.19, x: 0.002, f: 0.12, r: 0.13, s: 0.117 },
      { y: 0.225, x: 0.004, f: 0.116, r: 0.118, s: 0.107 },
      { y: 0.26, x: 0.004, f: 0.1, r: 0.09, s: 0.085 },
    ])
    girdle(part, crown, 0.196, 0.238, 0.008, 18, (angle) => 0.02 * Math.cos(angle))
    cord(
      part,
      [
        [0.132, 0.228, 0],
        [0.13, 0.27, 0],
        [0.09, 0.291, 0],
        [0.02, 0.294, 0],
        [-0.05, 0.28, 0],
        [-0.105, 0.24, 0],
        [-0.13, 0.2, 0],
      ],
      0.011,
      { sides: 6, face: [0, 0, 1], flat: 1.1 },
    )
  },
  /** 앞코와 발등의 쇠, 발목 테. 원점은 발의 뼈(발목)다 */
  gearBoot({ part }: Workshop) {
    part.use(SHEET)
    const foot = (x: number, y: number, up: number, side: number, tone = 1): Loop => ({
      ...{ at: [x, y, 0], a: [0, up, 0], b: [0, 0, side], tone },
    })
    tube(
      part,
      [
        foot(0.062, -0.042, 0.066, 0.05, 0.4),
        foot(0.058, -0.042, 0.074, 0.062, 1.25),
        foot(0.105, -0.052, 0.06, 0.066),
        foot(0.11, -0.053, 0.053, 0.063, 0.8),
        foot(0.16, -0.06, 0.05, 0.068),
        foot(0.205, -0.066, 0.038, 0.054, 1.1),
        foot(0.234, -0.07, 0.016, 0.026, 1.25),
      ],
      { sides: 12, floor: -0.072, openStart: true },
    )
    const ankle = rings([
      { y: -0.02, f: 0.058, r: 0.06, s: 0.056 },
      { y: 0.06, f: 0.056, r: 0.06, s: 0.054 },
    ])
    girdle(part, ankle, 0.0, 0.034, 0.01, 12)
  },
  /** 허리띠 위에 덧두른 공구띠. 쇠 버클과 주머니 셋. 원점은 골반이다 */
  gearBelt({ part, colors }: Workshop) {
    part.use(strap(colors))
    const waist = rings([
      { y: 0, f: 0.156, r: 0.162, s: 0.21 },
      { y: 0.1, f: 0.156, r: 0.16, s: 0.206 },
    ])
    girdle(part, waist, 0.02, 0.07, 0.006, 18)
    for (const [x, z] of [
      [0.1, 0.205],
      [-0.11, 0.2],
      [-0.11, -0.2],
    ]) {
      plate(part, [x, -0.04, z], [0, 0, 0], [0.1, 0.13, 0.07], 0.02)
    }
    part.use(METAL)
    plate(part, [0.17, 0.046, 0], [0, 0, 0], [0.03, 0.09, 0.12], 0.02)
    for (const [x, z] of [
      [0.1, 0.242],
      [-0.11, 0.237],
      [-0.11, -0.237],
    ]) {
      plate(part, [x, -0.012, z], [0, 0, 0], [0.05, 0.05, 0.018])
    }
  },
  /** 앞치마에 덧댄 쇠판 다섯. 원점은 앞치마의 뼈다. 자락의 굽이를 따른다 */
  gearApron({ part }: Workshop) {
    part.use(METAL)
    for (const angle of [-1.0, -0.5, 0, 0.5, 1.0]) {
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      plate(part, [0.3 * c, -0.46, 0.335 * s], [angle, 0.17, 0], [0.03, 0.14, 0.13], 0.01)
    }
    for (const angle of [-0.75, -0.25, 0.25, 0.75]) {
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      plate(part, [0.282 * c, -0.27, 0.318 * s], [angle, 0.17, 0], [0.028, 0.13, 0.12], 0.01)
    }
  },
  /** 장갑의 목과 메의 자루에 두르는 테. 가운데가 원점이다 */
  gearBand({ part }: Workshop) {
    part.use(METAL).loft([
      { y: -0.05, hx: 0.092, hz: 0.092, cut: 0.045 },
      { y: 0.05, hx: 0.1, hz: 0.1, cut: 0.048 },
    ])
  },
  /** 끈에 매단 패. 인장은 짧고 두껍게, 목패는 길고 얇게 늘여 쓴다. 매단 자리가 원점이고 앞(+x)이 넓은 면이다 */
  gearTag({ part, colors }: Workshop) {
    part.use(strap(colors))
    plate(part, [0, -0.04, 0], [0, 0, 0], [0.018, 0.1, 0.024], 0.005)
    part.use({ color: colors.wood, rough: 0.8 })
    plate(part, [0, -0.16, 0], [0, 0, 0], [0.032, 0.17, 0.12], 0.012)
    part.use(METAL)
    plate(part, [0, -0.085, 0], [0, 0, 0], [0.044, 0.03, 0.135], 0.008)
    plate(part, [0, -0.24, 0], [0, 0, 0], [0.044, 0.03, 0.135], 0.008)
    plate(part, [0.01, -0.165, 0], [0, 0, 0], [0.034, 0.06, 0.06], 0.008)
  },

  // ── 스킬이 세우고 박는 것 ──
  /** 되울림 말뚝. 땅에 박은 모난 쇠말뚝과 그 머리의 황동 고리. 땅이 원점이다 */
  echoStake({ part, colors }: Workshop) {
    part.use({ color: times(colors.ironArm, 0.5), rough: 0.45, edge: 3 }).loft([
      { y: -0.12, hx: 0.05, hz: 0.05, cut: 0.015 },
      { y: 0.72, hx: 0.085, hz: 0.085, cut: 0.02 },
    ])
    part.use({ color: colors.brass, rough: 0.42, edge: 1.3 }).loft([
      { y: 0.72, hx: 0.135, hz: 0.135, cut: 0.05 },
      { y: 0.84, hx: 0.135, hz: 0.135, cut: 0.05 },
    ])
    part.loft([
      { y: 0.36, hx: 0.092, hz: 0.092, cut: 0.03 },
      { y: 0.42, hx: 0.096, hz: 0.096, cut: 0.03 },
    ])
    part.use(cut(colors)).loft([
      { y: 0.84, hx: 0.1, hz: 0.1, cut: 0.04 },
      { y: 0.9, hx: 0.115, hz: 0.115, cut: 0.045 },
    ])
  },
  /** 금 감을 알리는 쇠못. 끝이 원점이고 +x로 솟는다 */
  crackNail({ part, colors }: Workshop) {
    part.use({ ...scorched(colors), edge: 3 })
    part.spike([0.26, 0.05, 0], [-0.06, -0.02, 0], 0.036)
    part.use(cut(colors))
    plate(part, [0.27, 0.052, 0], [0, 0.2, 0], [0.05, 0.12, 0.12], 0.03)
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
