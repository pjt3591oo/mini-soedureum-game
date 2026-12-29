// 지역의 적 가운데 사람 꼴이 아닌 다섯(04의 10.7절): 진흙뜀이, 숯개, 찌끼게, 서리방울, 바람연. 위에서 내려다봐
// 진흙뜀이는 납작한 원, 숯개는 불빛 줄이 선 긴 몸, 찌끼게는 옆으로 누운 타원과 여섯 다리, 서리방울은 떠 있는 흰 종,
// 바람연은 해진 세모 돛이다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat } from '../../shared/rng.ts'
import { hull } from './delveFoesMesh.ts'
import { crackOf, cut, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { PartBuilder } from './partBuilder.ts'
import {
  beam,
  fringe,
  grime,
  isFull,
  links,
  matte,
  mix,
  plate,
  RUST,
  vat,
  type Workshop,
} from './regionFoesMesh.ts'

const SIDES = [1, -1] as const

export const REGION_BEAST_SHAPES = {
  // ── 진흙뜀이 ─────────────────────────────────
  /** 마른 진흙이 켜켜이 앉은 납작한 등. 뒷다리의 볼기가 양옆에 솟고 등줄기에 녹슨 못이 박혔다 */
  hopperBody({ part, colors, rng }: Workshop) {
    part.weather = grime({
      soot: [-0.2, 0.1],
      rust: 0.25,
      wear: 0,
      patch: { color: colors.foes.moss, share: 0.22 },
    })
    const { mud, moss } = colors.foes
    const [wet, back] = [matte(times(mud, 0.7), 0.75), matte(times(mud, 1.2), 0.92)]
    vat(
      part,
      10,
      [
        { y: -0.2, x: -0.06, rx: 0.28, rz: 0.28, finish: wet, tone: 0.5 },
        { y: -0.1, x: -0.02, rx: 0.42, rz: 0.42, finish: wet },
        { y: 0.05, x: -0.05, rx: 0.4, rz: 0.43, finish: wet, tone: 0.45 },
        { y: 0.07, x: -0.05, rx: 0.48, rz: 0.52, finish: back },
        { y: 0.2, x: -0.12, rx: 0.38, rz: 0.39, finish: back, tone: 1.1 },
        { y: 0.31, x: -0.2, rx: 0.2, rz: 0.2, finish: matte(mix(mud, moss, 0.55), 0.95) },
        { y: 0.36, x: -0.24, rx: 0.08, rz: 0.09, finish: back },
      ],
      rng,
    )
    part.use(back)
    fringe(part, rng, {
      ...{ y: 0.09, x: -0.05, rx: 0.47, rz: 0.51, count: 10, drop: [0.05, 0.17], out: 0.0 },
      blunt: 0.35,
    })
    // 볼기. 왼쪽에는 굳은 진흙이 한 겹 더 붙었다
    for (const side of SIDES) {
      part.at([-0.26, 0.06, 0.36 * side], [0.5 * side, -0.5, 0.35 * side], () => {
        hull(part, [
          { y: -0.12, hx: 0.12, hz: 0.09, cut: 0.035, tone: 0.7 },
          { y: 0.06, hx: 0.165, hz: 0.115, cut: 0.045 },
          { y: 0.2, x: -0.02, hx: 0.08, hz: 0.06, cut: 0.03, tone: 1.15 },
        ])
      })
    }
    part.use(matte(times(RUST, 1.1), 0.9))
    for (const [x, y, z, tall] of [
      [0.12, 0.17, 0.03, 0.1],
      [-0.08, 0.25, -0.04, 0.14],
      [-0.28, 0.3, 0.02, 0.15],
      [-0.44, 0.19, -0.03, 0.12],
    ]) {
      part.spike([x, y, z], [x - 0.08, y + tall, z * 1.6], 0.05, 4)
    }
  },
  /** 넓적한 쐐기 머리. 위턱이 아래턱을 덮고 그 사이가 어둡다. 눈두덩에 무딘 못이 박혔다 */
  hopperHead({ part, colors }: Workshop) {
    part.weather = grime({
      soot: [-0.16, 0.06],
      rust: 0.3,
      wear: 0,
      patch: { color: colors.foes.moss, share: 0.14 },
    })
    const { mud } = colors.foes
    part.use(matte(times(mud, 0.75), 0.8))
    hull(part, [
      { y: -0.17, x: 0.0, hx: 0.12, hz: 0.18, cut: 0.05, tone: 0.6 },
      { y: -0.07, x: 0.05, hx: 0.21, hz: 0.28, cut: 0.11 },
      { y: -0.04, x: 0.03, hx: 0.18, hz: 0.25, cut: 0.1, tone: 0.18 },
      { y: 0.0, x: 0.03, hx: 0.18, hz: 0.25, cut: 0.1, tone: 0.18 },
    ])
    part.use(matte(times(mud, 1.25), 0.92))
    hull(part, [
      { y: -0.02, x: 0.07, hx: 0.23, hz: 0.31, cut: 0.12, tone: 0.8 },
      { y: 0.03, x: 0.05, hx: 0.23, hz: 0.31, cut: 0.12 },
      { y: 0.12, x: -0.04, hx: 0.18, hz: 0.23, cut: 0.09, tone: 1.15 },
      { y: 0.16, x: -0.1, hx: 0.11, hz: 0.14, cut: 0.05 },
    ])
    for (const side of SIDES) {
      part.use(matte(times(mud, 1.05), 0.92))
      beam(part, [0.0, 0.06, 0.2 * side], [0.06, 0.2, 0.23 * side], 0.075, 0.06)
      part.use(matte(times(RUST, 1.7), 0.6))
      beam(part, [0.09, 0.16, 0.235 * side], [0.15, 0.17, 0.26 * side], 0.045, 0.035)
    }
  },

  // ── 숯개 ────────────────────────────────────
  // 등뼈가 누운 몸이라 +y가 앞, −x가 등이다
  /** 깊은 가슴. 갈비가 겉으로 드러나고 어깨뼈가 솟았다. 등의 숯 조각 사이로 불씨가 한 줄로 비친다 */
  houndFore({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.24, -0.1], axis: 0, rust: 0.3 })
    const black = matte(times(colors.foes.char, 1.5), 0.85, 1.6)
    const ash = matte(times(colors.foes.char, 2.6), 0.95, 1.3)
    vat(
      part,
      8,
      [
        { y: -0.16, x: 0.0, rx: 0.1, rz: 0.1, finish: black, tone: 0.8 },
        { y: 0.0, x: 0.04, rx: 0.16, rz: 0.125, finish: black, tone: 0.8 },
        { y: 0.2, x: 0.06, rx: 0.22, rz: 0.15, finish: black },
        { y: 0.36, x: 0.02, rx: 0.17, rz: 0.13, finish: black, tone: 1.2 },
        { y: 0.52, x: -0.07, rx: 0.09, rz: 0.08, finish: black },
      ],
      rng,
    )
    part.use(crackOf(colors))
    beam(part, [-0.09, -0.12, 0], [-0.13, 0.4, 0], 0.045, 0.04)
    // 등에 선 숯 조각. 크기와 기운 쪽이 저마다 다르다
    part.use(ash)
    for (const [y, tall, z] of [
      [-0.06, 0.13, 0.015],
      [0.08, 0.2, -0.02],
      [0.22, 0.25, 0.02],
      [0.36, 0.19, -0.015],
    ]) {
      part.spike([-0.08, y, z], [-0.14 - tall, y - 0.14, z * 2.4], 0.06, 4)
    }
    for (const side of SIDES) {
      // 어깨뼈
      part.use(black)
      plate(
        part,
        [
          [-0.17, 0.2, 0.09 * side],
          [-0.02, 0.4, 0.15 * side],
          [0.12, 0.34, 0.15 * side],
          [0.06, 0.16, 0.16 * side],
        ],
        [0, 0, 0.035 * side],
        1.2,
      )
      if (!isFull(part)) continue
      part.use(ash)
      for (const [y, deep] of [
        [-0.06, 0.1],
        [0.04, 0.16],
        [0.13, 0.2],
      ]) {
        beam(part, [-0.06, y + 0.03, 0.08 * side], [0.06, y - 0.01, 0.152 * side], 0.02, 0.024)
        beam(part, [0.06, y - 0.01, 0.152 * side], [deep, y + 0.03, 0.07 * side], 0.024, 0.014)
      }
    }
  },
  /** 홀쭉한 허리와 솟은 골반 */
  houndRear({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.2, -0.1], axis: 0, rust: 0.35 })
    const black = matte(times(colors.foes.char, 1.5), 0.85, 1.6)
    const ash = matte(times(colors.foes.char, 2.6), 0.95, 1.3)
    vat(
      part,
      8,
      [
        { y: -0.22, x: 0.0, rx: 0.05, rz: 0.05, finish: black },
        { y: -0.08, x: 0.01, rx: 0.13, rz: 0.12, finish: black },
        { y: 0.05, x: 0.0, rx: 0.14, rz: 0.12, finish: black, tone: 1.2 },
        { y: 0.2, x: -0.03, rx: 0.085, rz: 0.08, finish: black },
        { y: 0.36, x: -0.02, rx: 0.09, rz: 0.085, finish: black },
      ],
      rng,
    )
    part.use(crackOf(colors))
    beam(part, [-0.1, -0.12, 0], [-0.09, 0.34, 0], 0.038, 0.04)
    part.use(ash)
    for (const [y, tall, z] of [
      [-0.08, 0.12, 0.02],
      [0.06, 0.17, -0.015],
      [0.2, 0.12, 0.015],
    ]) {
      part.spike([-0.08, y, z], [-0.12 - tall, y - 0.12, z * 2.4], 0.055, 4)
    }
    // 엉덩이뼈
    for (const side of SIDES) {
      part.spike([-0.04, 0.06, 0.07 * side], [-0.17, -0.04, 0.15 * side], 0.05, 4, 1.1)
    }
  },
  /** 갈라진 숯덩이 머리. 눈썹뼈가 앞으로 나왔고 갈기가 뒤로 쓸렸다. +y로 뻗는다 */
  houndHead({ part, colors }: Workshop) {
    part.weather = grime({ soot: [0.12, -0.06], axis: 0, rust: 0.3 })
    const { char } = colors.foes
    const ash = matte(times(char, 2.6), 0.95, 1.3)
    part.use(matte(times(char, 1.6), 0.75, 1.6))
    hull(part, [
      { y: -0.1, x: 0.02, hx: 0.08, hz: 0.075, cut: 0.03, tone: 0.8 },
      { y: 0.06, x: 0.0, hx: 0.1, hz: 0.1, cut: 0.04 },
      { y: 0.18, x: 0.01, hx: 0.085, hz: 0.09, cut: 0.035, tone: 1.15 },
      { y: 0.26, x: 0.03, hx: 0.055, hz: 0.055, cut: 0.02 },
      { y: 0.46, x: 0.05, hx: 0.04, hz: 0.045, cut: 0.016, tone: 0.9 },
      { y: 0.5, x: 0.055, hx: 0.024, hz: 0.028, cut: 0.01 },
    ])
    for (const side of SIDES) {
      part.use(ash)
      // 눈 위로 겹친 조각과 뒤로 누운 갈기
      beam(part, [-0.08, 0.08, 0.06 * side], [-0.03, 0.27, 0.075 * side], 0.034, 0.02)
      part.spike([-0.05, 0.05, 0.07 * side], [-0.17, -0.2, 0.16 * side], 0.045, 3)
      part.spike([0.04, 0.02, 0.08 * side], [0.02, -0.18, 0.2 * side], 0.045, 3)
      part.use(crackOf(colors))
      part.spike([-0.01, 0.17, 0.08 * side], [-0.01, 0.245, 0.094 * side], 0.026, 3)
    }
    part.use(ash)
    part.spike([-0.06, 0.02, 0], [-0.24, -0.18, 0.03], 0.055, 4)
  },
  /** 아래턱. 물 때 벌어진다. 원점이 턱의 뿌리다 */
  houndJaw({ part, colors }: Workshop) {
    part.weather = grime({ rust: 0.3 })
    const { char } = colors.foes
    part.use(matte(times(char, 1.2), 0.75, 1.6))
    hull(part, [
      { y: -0.04, x: 0.0, hx: 0.035, hz: 0.06, cut: 0.014 },
      { y: 0.16, x: 0.01, hx: 0.028, hz: 0.045, cut: 0.012 },
      { y: 0.32, x: 0.0, hx: 0.018, hz: 0.028, cut: 0.008 },
    ])
    part.use(matte(times(char, 4), 0.7))
    for (const side of SIDES) {
      part.spike([-0.015, 0.28, 0.022 * side], [-0.08, 0.3, 0.026 * side], 0.016, 3, 1.3)
      part.spike([-0.02, 0.18, 0.036 * side], [-0.07, 0.19, 0.042 * side], 0.016, 3, 1.3)
    }
  },
  /** 마디진 꼬리. 끝이 아직 탄다 */
  houndTail({ part, colors }: Workshop) {
    part.weather = grime({ rust: 0.3 })
    part.use(matte(times(colors.foes.char, 1.6), 0.85, 1.6))
    beam(part, [-0.12, 0.02, 0], [-0.32, 0.07, 0], 0.045, 0.036)
    beam(part, [-0.3, 0.06, 0], [-0.52, 0.2, 0.015], 0.036, 0.026)
    part.spike([-0.3, 0.08, 0], [-0.38, 0.2, 0.01], 0.03, 3, 1.2)
    part.use(crackOf(colors))
    part.spike([-0.5, 0.19, 0.015], [-0.68, 0.38, 0.0], 0.04, 4)
  },

  // ── 찌끼게 ──────────────────────────────────
  /** 옆으로 넓은 껍데기. 흘러 굳은 찌끼 판이 뒤로 겹치고 틈이 벌겋다 */
  crabShell({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.12, 0.18], rust: 0.7, wear: 0.35 })
    const { crab } = colors.foes
    const [low, top] = [matte(times(crab, 0.55), 0.9), matte(times(crab, 1.1), 0.92)]
    const hot = crackOf(colors)
    vat(
      part,
      10,
      [
        { y: -0.17, x: 0.02, rx: 0.24, rz: 0.36, finish: low, tone: 0.5 },
        { y: -0.05, rx: 0.36, rz: 0.6, finish: hot },
        { y: 0.0, rx: 0.37, rz: 0.62, finish: low, tone: 0.6 },
        { y: 0.05, rx: 0.47, rz: 0.72, finish: top },
        { y: 0.17, x: -0.02, rx: 0.38, rz: 0.57, finish: top, tone: 0.8 },
        { y: 0.24, x: -0.06, rx: 0.2, rz: 0.32, finish: top },
      ],
      rng,
    )
    // 뒤로 갈수록 솟는 찌끼 판 셋. 판 밑은 벌겋다
    for (const [x, y, wide, long, tilt, z] of [
      [0.15, 0.15, 0.42, 0.17, 0.3, 0.02],
      [-0.06, 0.24, 0.36, 0.17, 0.16, -0.05],
      [-0.26, 0.27, 0.27, 0.15, -0.2, 0.04],
    ]) {
      part.at([x, y, z], [0.06 * Math.sign(z), tilt, 0], () => {
        part.use(hot)
        hull(part, [
          { y: -0.03, hx: long * 0.92, hz: wide * 0.9, cut: 0.1 },
          { y: 0.005, hx: long * 0.92, hz: wide * 0.9, cut: 0.1 },
        ])
        part.use(top)
        hull(part, [
          { y: 0.0, hx: long, hz: wide, cut: 0.11, tone: 0.8 },
          { y: 0.04, hx: long * 0.98, hz: wide * 0.97, cut: 0.11, tone: 1.1 },
          { y: 0.085, hx: long * 0.6, hz: wide * 0.72, cut: 0.08, tone: 1.2 },
        ])
      })
    }
    // 옆구리의 가시와 굳은 혹. 왼쪽 뒤에는 큰 덩이가 붙었다
    part.use(top)
    for (const [x, z, reach] of [
      [0.27, 0.54, 0.15],
      [0.0, 0.64, 0.2],
      [-0.25, 0.53, 0.17],
      [0.27, -0.54, 0.18],
      [0.0, -0.64, 0.16],
    ]) {
      const side = Math.sign(z)
      part.spike([x, 0.07, z], [x * 1.25 - 0.06, 0.15, z + reach * side], 0.07, 4)
    }
    part.at([-0.24, 0.16, -0.46], [0.4, -0.3, -0.5], () => {
      hull(part, [
        { y: -0.08, hx: 0.13, hz: 0.15, cut: 0.06, tone: 0.7 },
        { y: 0.07, hx: 0.12, hz: 0.12, cut: 0.05 },
        { y: 0.17, x: -0.02, hx: 0.05, hz: 0.06, cut: 0.02, tone: 1.2 },
      ])
    })
    for (const side of SIDES) {
      part.use(low)
      beam(part, [0.36, 0.05, 0.11 * side], [0.5, 0.2, 0.15 * side], 0.034, 0.028, 1.6)
      part.use(hot)
      beam(part, [0.49, 0.19, 0.15 * side], [0.53, 0.25, 0.155 * side], 0.042, 0.034)
    }
  },
  /** 다리의 윗마디. 관절에서 −y로 0.38 m다. +x가 위를 본다 */
  crabThigh({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.3, 0.1], rust: 0.6, wear: 0.4 })
    part.use(matte(times(colors.foes.crab, 0.95), 0.9, 1.4))
    hull(part, [
      { y: -0.39, x: 0.0, hx: 0.045, hz: 0.04, cut: 0.018, tone: 0.7 },
      { y: -0.3, x: 0.012, hx: 0.068, hz: 0.056, cut: 0.024 },
      { y: 0.04, hx: 0.05, hz: 0.045, cut: 0.02, tone: 0.8 },
    ])
    part.spike([0.05, -0.3, 0], [0.13, -0.4, 0], 0.034, 4, 1.2)
  },
  /** 다리의 아랫마디. 무릎에서 땅까지 0.52 m고 끝이 뾰족하다 */
  crabShank({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.5, -0.1], rust: 0.5, wear: 0.3 })
    part.use(matte(times(colors.foes.crab, 0.75), 0.9, 1.4))
    hull(part, [
      { y: -0.52, x: -0.01, hx: 0.01, hz: 0.01, cut: 0.003, tone: 0.6 },
      { y: -0.23, x: 0.015, hx: 0.042, hz: 0.038, cut: 0.015, tone: 0.9 },
      { y: -0.05, x: 0.012, hx: 0.056, hz: 0.048, cut: 0.02 },
      { y: 0.03, hx: 0.036, hz: 0.036, cut: 0.014, tone: 1.2 },
    ])
  },
  /** 큰 집게. 손목에서 −y로 벌어지고 안쪽에 이가 섰다 */
  crabClaw({ part, colors }: Workshop) {
    part.weather = grime({ soot: [0.1, -0.5], rust: 0.7, wear: 0.5 })
    const { crab } = colors.foes
    part.use(matte(times(crab, 1.15), 0.9, 1.4))
    hull(part, [
      { y: -0.34, z: 0.02, hx: 0.09, hz: 0.19, cut: 0.04, tone: 0.9 },
      { y: -0.22, z: 0.02, hx: 0.135, hz: 0.215, cut: 0.06 },
      { y: -0.04, hx: 0.12, hz: 0.14, cut: 0.05, tone: 1.1 },
      { y: 0.08, hx: 0.06, hz: 0.07, cut: 0.025, tone: 0.7 },
    ])
    part.use(matte(times(crab, 1.5), 0.85, 1.4))
    hull(part, [
      { y: -0.7, z: 0.03, hx: 0.018, hz: 0.02, cut: 0.006 },
      { y: -0.52, z: 0.12, hx: 0.05, hz: 0.06, cut: 0.02 },
      { y: -0.28, z: 0.13, hx: 0.075, hz: 0.09, cut: 0.03, tone: 0.9 },
    ])
    beam(part, [0, -0.27, -0.12], [0, -0.44, -0.15], 0.06, 0.045)
    beam(part, [0, -0.43, -0.15], [0, -0.6, -0.06], 0.045, 0.012)
    if (!isFull(part)) return
    for (const y of [-0.38, -0.47, -0.55]) {
      part.spike([0, y, 0.08], [0, y - 0.01, 0.0 - (y + 0.38) * 0.1], 0.026, 3, 1.3)
    }
  },

  // ── 서리방울 ─────────────────────────────────
  /** 떠 있는 종. 원점이 매단 고리의 밑이고 아래로 0.95 m다. 서리가 한쪽 어깨에 두껍고 입술 한 귀가 깨졌다 */
  frostBell({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-1.0, -0.4], rust: 0.55, wear: 0.1 })
    const { frost, ice } = colors.foes
    const [skin, rime] = [matte(times(frost, 0.8), 0.7), matte(ice, 0.85)]
    const dark = matte(times(frost, 0.12), 0.8)
    vat(
      part,
      12,
      [
        { y: -0.76, rx: 0.3, rz: 0.3, finish: dark },
        { y: -0.93, rx: 0.5, rz: 0.5, finish: skin, tone: 0.7 },
        { y: -0.84, rx: 0.52, rz: 0.52, finish: skin, tone: 1.1 },
        { y: -0.78, rx: 0.455, rz: 0.455, finish: skin, tone: 0.8 },
        { y: -0.54, rx: 0.36, rz: 0.36, finish: rime, tone: 0.8 },
        { y: -0.48, rx: 0.37, rz: 0.37, finish: skin },
        { y: -0.2, rx: 0.3, rz: 0.3, finish: skin, tone: 0.55 },
        { y: -0.17, rx: 0.31, rz: 0.31, finish: rime, tone: 0.8 },
        { y: 0, rx: 0.16, rz: 0.16, finish: rime, tone: 0.9 },
        { y: 0.05, rx: 0.08, rz: 0.08, finish: dark, tone: 3 },
      ],
      rng,
    )
    // 매달던 고리. 한쪽이 끊겼다
    part.use(matte(times(frost, 0.3), 0.6))
    beam(part, [0, 0.02, 0.09], [0, 0.17, 0.1], 0.035, 0.03)
    beam(part, [0, 0.16, 0.11], [0, 0.2, -0.03], 0.032, 0.026)
    beam(part, [0, 0.02, -0.09], [0, 0.1, -0.11], 0.035, 0.024)
    // 왼쪽 어깨와 앞에 얹힌 서리 덩이
    part.use(matte(times(ice, 0.75), 0.9))
    for (const [x, y, z, r, yaw] of [
      [0.03, -0.12, -0.24, 0.15, 0.3],
      [-0.2, -0.14, -0.1, 0.12, 1.2],
      [0.24, -0.5, -0.24, 0.12, 0.8],
      [-0.3, -0.5, 0.18, 0.1, 0.5],
    ]) {
      part.at([x, y, z], [yaw, x * 0.8, z * 1.2], () => {
        hull(part, [
          { y: -0.07, hx: r, hz: r * 1.2, cut: 0.05, tone: 0.75 },
          { y: 0.02, hx: r * 0.9, hz: r, cut: 0.05 },
          { y: 0.09, hx: r * 0.5, hz: r * 0.5, cut: 0.02, tone: 1.1 },
        ])
      })
    }
    // 고드름은 왼쪽 뒤로 갈수록 길다
    const count = 11
    for (let i = 0; i < count; i++) {
      const a = (i / count) * 2 * Math.PI + 0.25
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const long = 0.1 + 0.13 * (1 - 0.7 * s - 0.5 * c) + 0.08 * nextFloat(rng)
      if (i % 2 === 0 || part.detail !== 'shell') {
        part.spike([0.45 * c, -0.86, 0.45 * s], [0.47 * c, -0.93 - long, 0.47 * s], 0.055, 3, 1.05)
      }
    }
    // 앞뒤를 가른 금. 어두운 틈이라 빛나지 않는다
    if (!isFull(part)) return
    part.use(dark)
    beam(part, [0.3, -0.2, 0.08], [0.365, -0.48, -0.03], 0.024, 0.032)
    beam(part, [0.365, -0.48, -0.03], [0.455, -0.86, 0.1], 0.032, 0.042)
    beam(part, [0.37, -0.52, 0.0], [0.4, -0.72, -0.16], 0.024, 0.012)
    beam(part, [-0.33, -0.3, 0.02], [-0.48, -0.86, 0.12], 0.026, 0.036)
  },
  /** 종 밑으로 늘어진 사슬 한 가닥과 끝의 추. 아래로 0.8 m다 */
  frostChain({ part, colors }: Workshop) {
    part.weather = grime({ rust: 0.6 })
    part.use(matte(times(colors.foes.frost, 0.34), 0.5))
    links(part, [0, 0, 0], [0, -0.64, 0], 6, 0.036)
    hull(part, [
      { y: -0.8, hx: 0.035, hz: 0.035, cut: 0.012 },
      { y: -0.72, hx: 0.062, hz: 0.062, cut: 0.024, tone: 1.3 },
      { y: -0.6, hx: 0.03, hz: 0.03, cut: 0.01 },
    ])
  },

  // ── 바람연 ──────────────────────────────────
  /** 안쪽 날개. 활대 셋이 돛을 받치고 뒷자락이 갈가리 해졌다. 오른쪽이다 */
  kiteWing: ({ part, colors, rng }: Workshop) => innerWing(part, colors, rng, 1),
  /** 왼쪽 안쪽 날개. 꿰맨 천이 하나 덧대였다 */
  kiteWingL: ({ part, colors, rng }: Workshop) => innerWing(part, colors, rng, -1),
  /** 바깥 날개. 원점이 접히는 마디고 +z로 0.5 m다. 위아래가 같아 돌려 쓴다 */
  kiteTip({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.5, 0.05], axis: 0, rust: 0.35, wear: 0 })
    const { sail, dye } = colors.foes
    const push: Point = [0, 0.018, 0]
    part.use(matte(times(sail, 0.75), 0.95))
    plate(
      part,
      [
        [0, -0.009, -0.03],
        [-0.22, -0.009, 0.24],
        [-0.42, -0.009, 0.14],
        [-0.4, -0.009, -0.03],
      ],
      push,
    )
    part.use(matte(times(dye, 0.8), 0.95))
    plate(
      part,
      [
        [-0.2, -0.009, 0.22],
        [-0.44, -0.009, 0.5],
        [-0.56, -0.009, 0.36],
        [-0.42, -0.009, 0.14],
      ],
      push,
    )
    part.use(matte(times(sail, 0.5), 0.95))
    part.spike([-0.38, 0, 0.04], [-0.62, 0, 0.08], 0.04, 3)
    part.use(cut(colors))
    beam(part, [0.02, 0, -0.03], [-0.2, 0, 0.24], 0.034, 0.028, 1.3)
    beam(part, [-0.19, 0, 0.23], [-0.46, 0, 0.52], 0.028, 0.008, 1.4)
    if (!isFull(part)) return
    part.use(matte(times(sail, 0.16), 0.9))
    beam(part, [-0.2, 0, 0.23], [-0.46, 0, 0.14], 0.016, 0.01)
  },
  /** 배의 용골 같은 등살. 날 선 부리, 둘둘 만 돛, 뒤에 선 찢긴 깃발 */
  kiteSpine({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.6, 0.3], axis: 0, rust: 0.5 })
    const { sail } = colors.foes
    part.use(matte(times(sail, 0.24), 0.85, 1.5))
    part.at([0, 0, 0], [0, Math.PI / 2, 0], () => {
      // 위축이 앞으로 누웠다
      hull(part, [
        { y: -0.56, x: 0.0, hx: 0.03, hz: 0.03, cut: 0.01 },
        { y: -0.2, x: 0.02, hx: 0.06, hz: 0.05, cut: 0.02 },
        { y: 0.16, x: 0.03, hx: 0.09, hz: 0.08, cut: 0.03, tone: 1.2 },
        { y: 0.42, x: 0.0, hx: 0.06, hz: 0.07, cut: 0.02 },
      ])
      part.use(cut(colors))
      hull(part, [
        { y: 0.36, x: 0.0, hx: 0.05, hz: 0.085, cut: 0.02, tone: 0.9 },
        { y: 0.5, x: 0.0, hx: 0.045, hz: 0.07, cut: 0.02, tone: 1.3 },
        { y: 0.78, x: 0.05, hx: 0.01, hz: 0.01, cut: 0.003 },
      ])
      // 배 밑에 묶은 돛 뭉치
      part.use(matte(times(sail, 0.6), 0.95))
      hull(part, [
        { y: -0.26, x: 0.1, hx: 0.03, hz: 0.05, cut: 0.02, tone: 0.8 },
        { y: -0.08, x: 0.13, hx: 0.06, hz: 0.09, cut: 0.03 },
        { y: 0.14, x: 0.12, hx: 0.05, hz: 0.07, cut: 0.025, tone: 1.1 },
        { y: 0.22, x: 0.1, hx: 0.02, hz: 0.03, cut: 0.01 },
      ])
    })
    part.use(matte(times(sail, 0.24), 0.85))
    beam(part, [0.12, 0.04, 0], [-0.12, 0.27, 0], 0.024, 0.014)
    part.use(matte(times(sail, 0.7), 0.95))
    plate(
      part,
      [
        [0.02, 0.1, -0.006],
        [-0.12, 0.25, -0.006],
        [-0.36, 0.16, -0.006],
        [-0.24, 0.05, -0.006],
      ],
      [0, 0, 0.012],
    )
  },
  /** 꼬리의 한 마디. −x로 0.64 m고 끝에 매듭과 헝겊이 달렸다 */
  kiteTail({ part, colors }: Workshop) {
    part.weather = grime({ rust: 0.4, wear: 0 })
    const { sail, dye } = colors.foes
    part.use(matte(times(sail, 0.3), 0.9))
    beam(part, [0.02, 0, 0], [-0.32, -0.02, 0], 0.018)
    beam(part, [-0.32, -0.02, 0], [-0.66, 0, 0], 0.018)
    for (const [i, x] of [-0.28, -0.6].entries()) {
      part.use(matte(times(i ? dye : sail, 0.85), 0.95))
      beam(part, [x + 0.03, -0.01, 0], [x - 0.04, -0.01, 0], 0.034, 0.03)
      for (const side of SIDES) {
        part.spike([x, -0.01, 0.02 * side], [x - 0.13, -0.05, 0.15 * side], 0.04, 3, 1.1)
      }
    }
  },
}

/** 앞테의 자리(z마다의 x)와 뒷자락의 자리 */
const LEAD = [0.5, 0.29, 0.06] as const
const TRAIL = [-0.5, -0.46, -0.36] as const
function innerWing(
  part: PartBuilder,
  colors: Workshop['colors'],
  rng: Workshop['rng'],
  side: 1 | -1,
): void {
  part.weather = grime({ soot: [-0.6, 0.0], axis: 0, rust: 0.35, wear: 0 })
  const { sail } = colors.foes
  const push: Point = [0, 0.016, 0]
  // 활대 위에서 솟고 그 사이에서 처진다
  const spot = (bay: number, x: number, y: number): Point => [x, y - 0.008, 0.25 * bay * side]
  // 성긴 껍데기는 두 폭을 하나로 덮는다
  const isCoarse = part.detail === 'shell'
  for (const bay of isCoarse ? ([0] as const) : ([0, 1] as const)) {
    const far = isCoarse ? 2 : bay + 1
    const cloth = matte(times(sail, bay ? 0.8 : 1), 0.95)
    const mid = [bay, far].map((k) => LEAD[k] * 0.45 + TRAIL[k] * 0.55)
    part.use(cloth)
    const rows = [
      [spot(bay, LEAD[bay], 0), spot(far, LEAD[far], 0.02)],
      [spot(bay, mid[0], 0.05), spot(far, mid[1], 0.06)],
      [spot(bay, TRAIL[bay], 0), spot(far, TRAIL[far], 0.02)],
    ]
    for (const k of [0, 1]) {
      const [[a, b], [d, c]] = [rows[k], rows[k + 1]]
      // 네 점이 한 판에 있지 않아 세모 둘로 덮는다
      plate(part, [a, b, c], push, k ? 0.8 : 1.1, 1)
      plate(part, [a, c, d], push, k ? 0.74 : 1.04, 1)
    }
    // 뒷자락의 해진 갈래
    part.use(matte(times(sail, 0.62), 0.95))
    for (const t of [0.2, 0.62]) {
      const x = TRAIL[bay] + (TRAIL[bay + 1] - TRAIL[bay]) * t
      const long = 0.07 + 0.13 * nextFloat(rng)
      const z = 0.25 * (bay + t) * side
      part.spike([x + 0.03, 0.01, z], [x - long, -0.02, z + 0.02 * side], 0.05, 3)
    }
  }
  if (side < 0 && !isCoarse) {
    part.use(matte(times(sail, 0.4), 0.95))
    plate(
      part,
      [
        [0.12, 0.045, -0.12],
        [0.08, 0.055, -0.3],
        [-0.1, 0.07, -0.28],
        [-0.06, 0.068, -0.1],
      ],
      [0, 0.012, 0],
    )
  }
  part.use(matte(times(sail, 0.16), 0.9))
  for (const k of [1, 2] as const) {
    const z = 0.25 * k * side
    if (!isFull(part) && k === 1) continue
    beam(part, [LEAD[k], 0.02, z], [LEAD[k] * 0.45 + TRAIL[k] * 0.55, 0.075, z], 0.02)
    beam(part, [LEAD[k] * 0.45 + TRAIL[k] * 0.55, 0.075, z], [TRAIL[k] - 0.04, 0.02, z], 0.02, 0.01)
  }
  part.use(cut(colors))
  beam(part, [0.52, 0, 0], [0.06, 0.02, 0.5 * side], 0.034, 0.034, 1.3)
}
