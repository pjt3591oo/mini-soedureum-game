// 가라앉은 거리의 적 넷과 옛 종지기(04의 10.8절). 모두 그을음에 묻혔던 몸이라 어둡고, 위에서 본 윤곽으로 갈린다:
// 도가니쥐는 속이 벌건 작은 고리, 등지기는 높은 모자와 앞으로 뻗은 장대 끝의 등, 벽손은 바닥에서 솟은 다섯 손가락,
// 그을음꾼은 등에 진 가시 돋친 바퀴, 종지기는 가로로 긴 멍에와 종 셋이다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat } from '../../shared/rng.ts'
import { hull } from './delveFoesMesh.ts'
import { CRACK_WIDTH, crackOf, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish } from './partBuilder.ts'
import { beam, grime, lump, matte, mix, vat, type Workshop } from './regionFoesMesh.ts'

/** 위가 열린 종 하나. 매단 자리가 원점이고 아래로 1 m다 */
const BELL: readonly (readonly [y: number, r: number])[] = [
  [-1, 0.5],
  [-0.94, 0.5],
  [-0.84, 0.44],
  [-0.62, 0.345],
  [-0.34, 0.3],
  [-0.2, 0.24],
  [-0.14, 0.1],
]

export const STREET_FOE_SHAPES = {
  // ── 도가니쥐 ─────────────────────────────────
  /** 낮은 몸에 깨진 도가니를 졌다. 속에 식다 만 쇳물이 고였다 */
  ratBody({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.32], rust: 0.55, wear: 0.25 })
    const { clay, char } = colors.foes
    const hide = matte(times(char, 1.3), 0.9)
    vat(
      part,
      8,
      [
        { y: -0.11, x: 0.02, rx: 0.2, rz: 0.1, finish: hide },
        { y: 0.0, x: 0.02, rx: 0.32, rz: 0.17, finish: hide },
        { y: 0.11, x: 0.0, rx: 0.2, rz: 0.12, finish: hide },
      ],
      rng,
    )
    const [wall, rim] = [matte(times(clay, 0.75), 0.9), matte(times(clay, 1.25), 0.85)]
    part.at([-0.08, 0.06, 0], [0, -0.22, 0], () => {
      vat(
        part,
        8,
        [
          { y: -0.04, rx: 0.13, rz: 0.13, finish: wall },
          { y: 0.16, rx: 0.2, rz: 0.2, finish: wall, fine: true },
          { y: 0.27, rx: 0.225, rz: 0.225, finish: rim },
          { y: 0.31, rx: 0.225, rz: 0.225, finish: rim },
          { y: 0.31, rx: 0.165, rz: 0.165, finish: matte(times(clay, 0.2), 0.9) },
          { y: 0.25, rx: 0.12, rz: 0.12, finish: crackOf(colors) },
        ],
        rng,
      )
    })
  },
  /** 쐐기 같은 머리. 쇠 이빨과 찢긴 귀 */
  ratHead({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.12], rust: 0.45, wear: 0.4 })
    const { char, slag } = colors.foes
    part.use(matte(times(char, 1.6), 0.8, 1.5))
    beam(part, [-0.04, 0.03, 0], [0.13, 0.03, 0], 0.09, 0.078)
    beam(part, [0.11, 0.03, 0], [0.32, -0.04, 0], 0.07, 0.022)
    part.use(matte(times(slag, 1.1), 0.7))
    for (const z of [-0.07, 0.07]) part.spike([0.0, 0.08, z], [-0.1, 0.2, z * 1.9], 0.05, 3)
    part.spike([0.27, -0.04, 0], [0.3, -0.13, 0], 0.028, 3, 1.4)
  },
  /** 끊어진 쇠줄 꼬리 */
  ratTail({ part, colors }: Workshop) {
    part.weather = grime({ rust: 0.6 })
    part.use(matte(times(colors.foes.slag, 0.7), 0.7))
    beam(part, [0.02, 0, 0], [-0.26, 0.05, 0.02], 0.022, 0.018)
    beam(part, [-0.25, 0.05, 0.02], [-0.56, 0.0, -0.05], 0.017, 0.006)
  },

  // ── 등지기 ───────────────────────────────────
  /** 발목까지 내려오는 그을은 외투와 어깨를 덮은 짧은 망토 */
  bearerCoat({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.9, -0.1], rust: 0.2, wear: 0.12 })
    const { coat, ash } = colors.foes
    const cloth = matte(coat, 0.95)
    vat(
      part,
      12,
      [
        { y: -0.86, x: -0.04, rx: 0.27, rz: 0.31, finish: matte(times(coat, 0.6), 0.95) },
        { y: -0.45, x: -0.02, rx: 0.2, rz: 0.24, finish: cloth },
        { y: -0.12, rx: 0.15, rz: 0.19, finish: cloth },
        { y: 0.24, rx: 0.17, rz: 0.24, finish: cloth },
        { y: 0.44, x: -0.02, rx: 0.12, rz: 0.17, finish: cloth },
        { y: 0.54, x: 0.0, rx: 0.07, rz: 0.08, finish: cloth },
      ],
      rng,
    )
    // 어깨에 앉은 재만 옅다
    part.use(matte(mix(times(coat, 1.25), ash, 0.16), 0.95))
    part.curtain(rng, {
      ...{ y: 0.46, x: -0.02, rx: 0.13, rz: 0.18, teeth: 7, drop: [0.26, 0.44], out: 0.1 },
      gap: 0.55,
    })
  },
  /** 굴뚝처럼 높은 모자. 끝이 뒤로 꺾였고 얼굴은 천에 묻혔다 */
  bearerHat({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.5], rust: 0.25, wear: 0.25 })
    const { coat, slag } = colors.foes
    const felt = matte(times(coat, 1.1), 0.9)
    vat(
      part,
      8,
      [
        { y: -0.12, x: 0.02, rx: 0.1, rz: 0.11, finish: matte(times(coat, 0.45), 0.95) },
        { y: 0.09, x: 0.03, rx: 0.11, rz: 0.11, finish: matte(times(coat, 0.45), 0.95) },
        { y: 0.1, x: 0.02, rx: 0.25, rz: 0.24, finish: felt },
        { y: 0.13, x: 0.02, rx: 0.25, rz: 0.24, finish: felt },
        { y: 0.14, rx: 0.14, rz: 0.14, finish: matte(times(slag, 0.8), 0.7) },
        { y: 0.21, x: -0.01, rx: 0.14, rz: 0.14, finish: felt },
        { y: 0.44, x: -0.08, rx: 0.145, rz: 0.15, finish: felt, tone: 1.25 },
        { y: 0.5, x: -0.19, rx: 0.11, rz: 0.12, finish: felt },
      ],
      rng,
    )
  },
  /** 등을 거는 장대. 쥔 자리에서 +y로 1.55, −y로 1 m다 */
  lampPole({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-1, 0.4], rust: 0.6 })
    part.use(matte(times(colors.foes.slag, 0.7), 0.75, 1.4))
    hull(part, [
      { y: -1, hx: 0.032, hz: 0.032, cut: 0.01 },
      { y: 1.55, hx: 0.026, hz: 0.026, cut: 0.01 },
    ])
    beam(part, [0, 1.3, 0], [0.2, 1.53, 0], 0.024)
    beam(part, [-0.12, 1.53, 0], [0.24, 1.53, 0], 0.03)
  },
  /** 쇠창살을 두른 거리 등. 매단 자리에서 아래로 0.86 m다 */
  bearerLamp({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.2, -0.9], rust: 0.6, wear: 0.4 })
    const iron = matte(times(colors.foes.slag, 0.8), 0.75, 1.5)
    part.use(iron)
    beam(part, [0, -0.18, 0], [0, 0.02, 0], 0.018)
    hull(part, [
      { y: -0.34, hx: 0.235, hz: 0.235, cut: 0.03 },
      { y: -0.28, hx: 0.22, hz: 0.22, cut: 0.03 },
      { y: -0.14, hx: 0.07, hz: 0.07, cut: 0.02 },
    ])
    hull(part, [
      { y: -0.86, hx: 0.12, hz: 0.12, cut: 0.03 },
      { y: -0.78, hx: 0.17, hz: 0.17, cut: 0.03 },
      { y: -0.74, hx: 0.17, hz: 0.17, cut: 0.03 },
    ])
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        beam(part, [0.145 * x, -0.75, 0.145 * z], [0.19 * x, -0.33, 0.19 * z], 0.022)
      }
    }
    part.use(crackOf(colors))
    hull(part, [
      { y: -0.75, hx: 0.11, hz: 0.11, cut: 0.02 },
      { y: -0.33, hx: 0.155, hz: 0.155, cut: 0.02 },
    ])
  },

  // ── 벽손 ────────────────────────────────────
  /** 바닥을 뚫고 나온 자리. 들린 돌판과 굳은 쇳물의 테 */
  handRoot({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0, 0.3], rust: 0.3, wear: 0.3 })
    const { slag } = colors.foes
    vat(
      part,
      8,
      [
        { y: -0.12, rx: 0.62, rz: 0.62, finish: matte(times(slag, 0.55), 0.95) },
        { y: 0.05, rx: 0.52, rz: 0.52, fine: true, finish: matte(times(slag, 0.7), 0.95) },
        { y: 0.17, rx: 0.36, rz: 0.36, finish: matte(times(slag, 0.4), 0.95) },
      ],
      rng,
    )
    part.use(matte(times(slag, 1.05), 0.95, 1.3))
    for (let i = 0; i < 5; i++) {
      const angle = i * 1.257 + 0.3 * nextFloat(rng)
      part.at([0.56 * Math.cos(angle), 0.06, 0.56 * Math.sin(angle)], [angle, -0.55, 0], () => {
        hull(part, [
          { y: -0.05, hx: 0.2, hz: 0.16, cut: 0.02 },
          { y: 0.05, hx: 0.19, hz: 0.15, cut: 0.02 },
        ])
      })
    }
  },
  /** 바닥에서 손목까지. 힘줄처럼 꼬인 쇠다. 위로 1 m다 */
  handArm({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0, 0.8], rust: 0.8, wear: 0.4 })
    const { slag } = colors.foes
    const iron = matte(slag, 0.8, 1.4)
    vat(
      part,
      8,
      [
        { y: -0.1, rx: 0.32, rz: 0.36, finish: matte(times(slag, 0.6), 0.85) },
        { y: 0.35, x: 0.03, rx: 0.24, rz: 0.29, finish: iron },
        { y: 0.75, x: 0.01, rx: 0.19, rz: 0.25, finish: iron, tone: 1.15 },
        { y: 1.02, rx: 0.17, rz: 0.24, finish: iron },
      ],
      rng,
    )
    part.use(matte(times(slag, 0.7), 0.8))
    for (const [a, b] of [
      [-0.24, -0.12],
      [0.0, 0.05],
      [0.24, 0.13],
    ]) {
      beam(part, [-0.22, 0.0, a], [-0.16, 0.98, b], 0.05, 0.035, 1.3)
    }
  },
  /** 두꺼운 손바닥. 손목에서 위로 0.62 m고 앞(+x)이 손바닥이다 */
  handPalm({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.6, -0.2], rust: 0.8, wear: 0.5 })
    const { slag } = colors.foes
    part.use(matte(slag, 0.8, 1.5))
    hull(part, [
      { y: -0.06, hx: 0.16, hz: 0.24, cut: 0.06 },
      { y: 0.18, x: -0.02, hx: 0.19, hz: 0.38, cut: 0.08 },
      { y: 0.5, x: -0.03, hx: 0.16, hz: 0.42, cut: 0.07 },
      { y: 0.62, x: -0.03, hx: 0.1, hz: 0.38, cut: 0.05 },
    ])
    // 손가락 밑의 두꺼운 살과 손바닥의 불룩한 자리
    beam(part, [0.1, 0.5, -0.34], [0.1, 0.5, 0.34], 0.1)
    beam(part, [0.1, 0.1, -0.24], [0.13, 0.3, -0.28], 0.11, 0.08)
    // 손등의 마디
    part.use(matte(times(slag, 1.25), 0.75, 1.5))
    for (const z of [-0.3, -0.1, 0.1, 0.3]) {
      part.spike([-0.12, 0.52, z], [-0.28, 0.6, z * 1.05], 0.075, 4)
    }
    part.use(crackOf(colors))
    part.crack(
      [
        [2, 0.52, -0.26],
        [2, 0.34, -0.1],
        [2, 0.26, 0.08],
        [2, 0.06, 0.12],
      ],
      [-1, 0, 0],
      CRACK_WIDTH * 0.9,
      rng,
    )
  },
  /** 손가락 한 마디. 관절에서 +y로 1 m다 */
  handFinger({ part, colors }: Workshop) {
    part.weather = grime({ soot: [1.1, 0.4], rust: 0.8, wear: 0.6 })
    part.use(matte(times(colors.foes.slag, 1.05), 0.8, 1.5))
    hull(part, [
      { y: -0.08, hx: 0.085, hz: 0.085, cut: 0.03, tone: 0.8 },
      { y: 0.12, hx: 0.105, hz: 0.1, cut: 0.035 },
      { y: 0.85, hx: 0.08, hz: 0.078, cut: 0.03 },
      { y: 1.04, hx: 0.06, hz: 0.058, cut: 0.02 },
    ])
  },
  /** 손가락 끝마디. 부러진 쇠못처럼 뾰족하다 */
  handClaw({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.5], rust: 0.6, wear: 0.7 })
    part.use(matte(times(colors.foes.slag, 1.1), 0.75, 1.5))
    hull(part, [
      { y: -0.08, hx: 0.075, hz: 0.075, cut: 0.03, tone: 0.8 },
      { y: 0.3, x: 0.01, hx: 0.08, hz: 0.075, cut: 0.03 },
      { y: 1.04, x: 0.05, hx: 0.012, hz: 0.014, cut: 0.004 },
    ])
  },

  // ── 그을음꾼 ─────────────────────────────────
  /** 웅크린 마른 몸. 누더기가 허리에서 갈라져 늘어졌다 */
  sweepBody({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.3, 0.6], rust: 0.15, wear: 0.05 })
    const { char, coat, ash } = colors.foes
    const rag = matte(times(char, 1.5), 0.95)
    vat(
      part,
      8,
      [
        { y: -0.16, rx: 0.13, rz: 0.16, finish: rag },
        { y: 0.14, x: 0.0, rx: 0.17, rz: 0.22, finish: rag },
        { y: 0.36, x: -0.03, rx: 0.18, rz: 0.26, finish: rag },
        { y: 0.5, x: 0.02, rx: 0.09, rz: 0.12, finish: rag },
      ],
      rng,
    )
    part.use(matte(times(coat, 0.7), 0.95))
    part.curtain(rng, {
      ...{ y: 0.02, rx: 0.13, rz: 0.17, teeth: 6, drop: [0.34, 0.6], out: 0.06, gap: 0.3 },
    })
    // 어깨를 가로지른 밧줄 한 타래
    part.use(matte(mix(coat, ash, 0.3), 0.95))
    beam(part, [0.13, 0.44, -0.2], [0.15, 0.0, 0.16], 0.035)
    beam(part, [-0.16, 0.42, -0.2], [-0.1, 0.0, 0.18], 0.035)
  },
  /** 머리에 감은 천과 눈구멍 둘 */
  sweepHead({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.3, 0.0], rust: 0, wear: 0 })
    const { coat, ash } = colors.foes
    const wrap = matte(mix(coat, ash, 0.3), 0.95)
    vat(
      part,
      8,
      [
        { y: -0.1, x: 0.02, rx: 0.08, rz: 0.08, finish: wrap },
        { y: 0.05, x: 0.03, rx: 0.14, rz: 0.125, finish: wrap },
        { y: 0.19, x: 0.0, rx: 0.13, rz: 0.12, finish: wrap, tone: 0.8 },
        { y: 0.28, x: -0.03, rx: 0.06, rz: 0.06, finish: wrap },
      ],
      rng,
    )
    part.use(crackOf(colors))
    for (const z of [-0.055, 0.055]) beam(part, [0.14, 0.09, z], [0.175, 0.085, z], 0.024)
  },
  /** 굴뚝솔. 쥔 자리에서 +y로 0.95 m 끝에 쇠 가시가 둘러 돋았다 */
  sweepBrush({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [1.1, 0.5], rust: 0.5, wear: 0.4 })
    const { slag, char } = colors.foes
    part.use(matte(times(colors.wood, 0.5), 0.9))
    beam(part, [0, -0.7, 0], [0, 0.95, 0], 0.028)
    part.use(matte(times(slag, 0.8), 0.8))
    part.at([0, 0.95, 0], [0, 0, 0], () => {
      hull(part, [
        { y: -0.1, hx: 0.1, hz: 0.1, cut: 0.03 },
        { y: 0.1, hx: 0.1, hz: 0.1, cut: 0.03 },
      ])
      const count = 12
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * 2 * Math.PI
        const [c, s] = [Math.cos(angle), Math.sin(angle)]
        // 네 방향의 가시가 가장 길다
        const long = i % 3 === 0 ? 0.62 : 0.5 + 0.08 * nextFloat(rng)
        const lift = i % 3 === 0 ? 0 : 0.09 * (i % 2 ? 1 : -1)
        part.use(matte(times(i % 2 ? slag : char, i % 2 ? 0.75 : 1.8), 0.85))
        part.spike([0.05 * c, 0, 0.05 * s], [long * c, lift, long * s], 0.075, 3)
      }
    })
  },

  // ── 옛 종지기 ────────────────────────────────
  /** 굽은 등과 발목까지 끌리는 외투. 가슴에 쇠사슬을 감았다 */
  ringerCoat({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-1.5, 0.2], rust: 0.35, wear: 0.2 })
    const { coat, ash } = colors.foes
    const cloth = matte(times(coat, 1.1), 0.95)
    vat(
      part,
      12,
      [
        { y: -1.35, x: -0.1, rx: 0.62, rz: 0.72, finish: matte(times(coat, 0.55), 0.95) },
        { y: -0.8, x: -0.05, rx: 0.46, rz: 0.56, finish: cloth },
        { y: -0.25, rx: 0.36, rz: 0.46, finish: cloth },
        { y: 0.25, x: 0.0, rx: 0.4, rz: 0.56, finish: cloth },
        { y: 0.6, x: -0.08, rx: 0.36, rz: 0.52, finish: cloth, tone: 1.15 },
        { y: 0.82, x: -0.04, rx: 0.18, rz: 0.26, finish: cloth },
      ],
      rng,
    )
    part.use(matte(mix(times(coat, 1.2), ash, 0.14), 0.95))
    part.curtain(rng, {
      ...{ y: 0.66, x: -0.08, rx: 0.36, rz: 0.5, teeth: 9, drop: [0.5, 0.95], out: 0.13, gap: 0.5 },
    })
    part.use(crackOf(colors))
    part.crack(
      [
        [2, 0.42, 0.2],
        [2, 0.2, 0.02],
        [2, -0.05, 0.1],
        [2, -0.4, -0.08],
      ],
      [-1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
  },
  /** 숙인 머리. 두건 밑으로 쇠줄 같은 수염이 늘어졌다 */
  ringerHead({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.5, 0.1], rust: 0.3, wear: 0.15 })
    const { coat, ash } = colors.foes
    const hood = matte(times(coat, 1.2), 0.95)
    vat(
      part,
      8,
      [
        { y: -0.16, x: 0.04, rx: 0.17, rz: 0.18, finish: matte(times(coat, 0.35), 0.95) },
        { y: 0.1, x: 0.06, rx: 0.24, rz: 0.22, finish: hood },
        { y: 0.32, x: 0.0, rx: 0.24, rz: 0.22, finish: hood },
        { y: 0.5, x: -0.1, rx: 0.1, rz: 0.1, finish: hood },
      ],
      rng,
    )
    part.use(matte(times(ash, 0.9), 0.95))
    for (const [z, long] of [
      [-0.1, 0.42],
      [-0.03, 0.62],
      [0.05, 0.56],
      [0.11, 0.38],
    ]) {
      part.spike([0.19, -0.04, z], [0.24, -0.04 - long, z * 1.1], 0.06, 3)
    }
    part.use(crackOf(colors))
    for (const z of [-0.09, 0.09]) beam(part, [0.25, 0.1, z], [0.31, 0.09, z], 0.03)
  },
  /** 어깨에 멘 멍에. 양 끝에 종 하나씩, 등 뒤로 솟은 틀에 큰 종 하나가 걸린다 */
  ringerYoke({ part, colors }: Workshop) {
    part.weather = grime({ soot: [2, 0.4], rust: 0.7, wear: 0.4 })
    const { slag } = colors.foes
    const wood = matte(times(colors.wood, 0.42), 0.9, 1.4)
    const iron = matte(times(slag, 0.85), 0.8, 1.5)
    part.use(wood)
    beam(part, [-0.14, 0.86, -1.72], [-0.14, 0.86, 1.72], 0.12)
    for (const z of [-0.5, 0.5]) beam(part, [-0.2, 0.8, z], [-0.62, 1.98, z * 0.9], 0.085)
    beam(part, [-0.62, 1.94, -0.72], [-0.62, 1.94, 0.72], 0.1)
    part.use(iron)
    for (const z of [-1.5, -0.52, 0.52, 1.5]) {
      beam(part, [-0.14, 0.86, z - 0.07], [-0.14, 0.86, z + 0.07], 0.15)
    }
    beam(part, [-0.62, 1.94, -0.12], [-0.62, 1.94, 0.12], 0.135)
  },
  /** 검게 그을은 청동 종. 입술만 닳아 밝고 허리의 금이 달아오른다. 매단 자리에서 아래로 1 m, 지름 1 m다 */
  ringerBell({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.1, -0.8], rust: 0.35, wear: 0.5 })
    const { bronze, patina } = colors.foes
    const skin = matte(times(bronze, 0.95), 0.62)
    const lip = matte(times(bronze, 1.7), 0.55)
    const band = matte(mix(times(bronze, 0.55), patina, 0.35), 0.8)
    const finishes: Finish[] = [lip, lip, skin, band, skin, skin, band]
    vat(
      part,
      12,
      BELL.map(([y, r], i) => ({
        ...{ y, rx: r, rz: r, finish: finishes[i], tone: 1 },
        fine: i === 1,
      })),
      rng,
    )
    part.use(matte(times(colors.foes.slag, 0.7), 0.8))
    beam(part, [0, -0.16, 0], [0, 0.04, 0], 0.05)
    part.use(crackOf(colors))
    for (const [x, z] of [
      [1, 0],
      [-0.5, 0.87],
      [-0.5, -0.87],
    ]) {
      const side = (y: number, k: number): Point => [2 * x - k * z, y, 2 * z + k * x]
      part.crack([side(-0.88, 0.03), side(-0.6, -0.04), side(-0.34, 0.02)], [-x, 0, -z], 0.045, rng)
    }
  },
  /** 종을 치던 나무 메. 쥔 자리에서 +y로 1.1 m다 */
  ringerMallet({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.5, 1.2], rust: 0.5, wear: 0.5 })
    const { slag } = colors.foes
    part.use(matte(times(colors.wood, 0.5), 0.9, 1.4))
    hull(part, [
      { y: -0.45, hx: 0.05, hz: 0.05, cut: 0.02 },
      { y: 1.1, hx: 0.055, hz: 0.055, cut: 0.02 },
    ])
    part.at([0, 1.1, 0], [0, Math.PI / 2, 0], () => {
      hull(part, [
        { y: -0.42, hx: 0.2, hz: 0.2, cut: 0.07 },
        { y: 0.42, hx: 0.2, hz: 0.2, cut: 0.07 },
      ])
      part.use(matte(times(slag, 0.9), 0.75, 1.5))
      for (const y of [-0.34, 0.34]) {
        hull(part, [
          { y: y - 0.05, hx: 0.22, hz: 0.22, cut: 0.07 },
          { y: y + 0.05, hx: 0.22, hz: 0.22, cut: 0.07 },
        ])
      }
    })
  },
  /** 내던진 종을 문 사슬. 아래(−y)로 1 m고 길이는 뼈가 늘인다 */
  ringerChain({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-1, 0], rust: 0.6, wear: 0.4 })
    part.use(matte(times(colors.foes.slag, 0.9), 0.75, 1.5))
    for (let i = 0; i < 8; i++) {
      const y = -(i + 0.5) / 8
      hull(part, [
        { y: y - 0.068, hx: i % 2 ? 0.11 : 0.04, hz: i % 2 ? 0.04 : 0.11, cut: 0.01 },
        { y: y + 0.068, hx: i % 2 ? 0.11 : 0.04, hz: i % 2 ? 0.04 : 0.11, cut: 0.01 },
      ])
    }
  },

  // ── 현상범과 비틀쇠의 조각 ─────────────────────────
  /** 현상범이 등에 꽂고 다니는 제 수배 쪽지. 떼어 낸 판자에 못으로 박고 놋쇠 인을 달았다. 꽂은 자리에서 위로 1.2 m다 */
  bountyBoard({ part, colors }: Workshop) {
    part.weather = grime({ soot: [0.6, 1.4], rust: 0.2, wear: 0.2 })
    const { hat, slag } = colors.foes
    part.use(matte(times(slag, 0.8), 0.8, 1.4))
    beam(part, [0, -0.2, 0], [0, 1.16, 0], 0.035)
    part.use(matte(times(colors.wood, 0.55), 0.95))
    // 위에서 읽히게 뒤로 눕혔다
    part.at([0, 1.18, 0], [0, -0.75, 0], () => {
      hull(part, [
        { y: -0.34, hx: 0.03, hz: 0.3, cut: 0.008 },
        { y: 0.34, hx: 0.03, hz: 0.3, cut: 0.008 },
      ])
      part.use(matte(times(hat, 0.95), 0.95))
      hull(part, [
        { y: -0.28, x: 0.035, hx: 0.012, hz: 0.23, cut: 0.003 },
        { y: 0.28, x: 0.035, hx: 0.012, hz: 0.22, cut: 0.003 },
      ])
      // 지워진 얼굴과 글줄 둘
      part.use(matte(times(slag, 0.25), 0.95))
      for (const [low, high, half] of [
        [0.0, 0.2, 0.1],
        [-0.12, -0.08, 0.17],
        [-0.21, -0.17, 0.13],
      ]) {
        hull(part, [
          { y: low, x: 0.048, hx: 0.008, hz: half, cut: 0.002 },
          { y: high, x: 0.048, hx: 0.008, hz: half, cut: 0.002 },
        ])
      }
      part.use(matte(times(colors.brass, 1.1), 0.45, 1.4))
      part.spike([0.04, -0.27, 0.2], [0.1, -0.27, 0.2], 0.08, 6)
    })
  },
  /** 가라앉은 거리의 비틀쇠: 식은 쇳물을 뒤집어쓴 등에 부러진 등걸이가 박혔다 */
  regionCinder({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.25], rust: 0.4, wear: 0.3 })
    lump(part, colors, rng)
    const { slag } = colors.foes
    part.use(matte(times(slag, 0.95), 0.85))
    part.curtain(rng, {
      ...{ y: 0.12, x: -0.02, z: -0.08, rx: 0.22, rz: 0.26, teeth: 6, drop: [0.2, 0.5], out: 0.07 },
      gap: 0.25,
    })
    part.use(matte(times(slag, 0.7), 0.75, 1.5))
    beam(part, [-0.1, 0.0, 0.06], [-0.3, 0.52, 0.14], 0.035)
    beam(part, [-0.3, 0.5, 0.14], [-0.02, 0.6, 0.26], 0.028)
  },
}
