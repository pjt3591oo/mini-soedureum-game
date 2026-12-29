// 가라앉은 거리의 적 넷과 옛 종지기(04의 10.8절). 모두 그을음에 묻혔던 몸이라 어둡고, 위에서 본 윤곽으로 갈린다:
// 도가니쥐는 속이 벌건 작은 고리, 등지기는 높은 모자와 앞으로 뻗은 장대 끝의 등, 벽손은 바닥에서 솟은 다섯 손가락,
// 그을음꾼은 등에 진 가시 돋친 바퀴, 종지기는 가로로 긴 멍에와 종 셋이다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat } from '../../shared/rng.ts'
import { hull } from './delveFoesMesh.ts'
import { CRACK_WIDTH, crackOf, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import { fold, links, plank } from './nativeFoesMesh.ts'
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
  /** 굽은 등과 갈비가 드러난 낮은 몸. 허리에서 잘록하고 뒷몸이 두껍다. 등에 짐을 묶은 쇠줄이 파고들었다 */
  ratBody({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.16], rust: 0.4, wear: 0.25 })
    const { slag, char } = colors.foes
    const hide = matte(times(char, 1.4), 0.9)
    part.at([0, 0, 0], [0, Math.PI / 2, 0], () => {
      // 안에서 +y가 앞, −x가 등이다
      fold(
        part,
        12,
        [
          { y: -0.32, x: 0.03, rx: 0.05, rz: 0.05, finish: hide },
          { y: -0.2, x: -0.02, rx: 0.13, rz: 0.15, finish: hide, groove: 0.1 },
          { y: -0.03, x: -0.05, rx: 0.1, rz: 0.11, finish: hide, groove: 0.16 },
          { y: 0.14, x: -0.01, rx: 0.12, rz: 0.135, finish: hide, groove: 0.14, tone: 1.15 },
          { y: 0.29, x: -0.01, rx: 0.07, rz: 0.075, finish: hide },
        ],
        rng,
      )
    })
    part.use(matte(times(slag, 0.8), 0.7, 1.4))
    for (const [x, y] of [
      [0.2, 0.1],
      [0.1, 0.13],
      [-0.24, 0.12],
    ]) {
      part.spike([x, y - 0.03, 0], [x - 0.07, y + 0.08, 0.01], 0.032, 4)
    }
    for (const side of [-1, 1]) {
      beam(part, [-0.12, 0.13, 0.07 * side], [-0.02, -0.08, 0.14 * side], 0.018)
      beam(part, [0.08, 0.12, 0.05 * side], [0.02, -0.08, 0.13 * side], 0.018)
    }
  },
  /** 등에 진 깨진 도가니. 속에 식다 만 쇳물이 고였다. 원점이 등에 닿는 밑이고, 걸음보다 늦게 출렁인다 */
  ratPot({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.02, 0.28], rust: 0.5, wear: 0.25 })
    const { clay, slag } = colors.foes
    const [wall, rim] = [matte(times(clay, 0.7), 0.9), matte(times(clay, 1.2), 0.85)]
    fold(
      part,
      12,
      [
        { y: -0.03, rx: 0.1, rz: 0.1, finish: wall },
        { y: 0.05, rx: 0.165, rz: 0.165, finish: wall, tone: 0.85 },
        { y: 0.16, x: 0.005, rx: 0.205, rz: 0.2, finish: wall, fine: true },
        { y: 0.24, rx: 0.205, rz: 0.205, finish: rim },
        { y: 0.27, rx: 0.235, rz: 0.23, finish: rim, ragged: -0.05 },
        { y: 0.28, rx: 0.175, rz: 0.175, finish: matte(times(clay, 0.2), 0.9) },
        { y: 0.2, rx: 0.13, rz: 0.13, finish: crackOf(colors) },
      ],
      rng,
      { shake: 0.04 },
    )
    // 배를 두른 쇠띠의 매듭과, 부러져 하나만 남은 귀
    part.use(matte(times(slag, 0.9), 0.75, 1.5))
    beam(part, [-0.02, 0.12, 0.2], [0.05, 0.12, 0.2], 0.03)
    beam(part, [-0.02, 0.2, -0.2], [-0.02, 0.23, -0.29], 0.026)
    beam(part, [-0.02, 0.23, -0.28], [-0.02, 0.11, -0.25], 0.026, 0.018)
    // 흘러넘쳐 굳은 쇳물
    part.use(matte(times(slag, 0.6), 0.6))
    part.spike([0.19, 0.27, 0.06], [0.215, 0.02, 0.09], 0.045, 4)
    part.spike([-0.12, 0.27, 0.17], [-0.15, 0.08, 0.2], 0.04, 4)
  },
  /** 쐐기 같은 머리. 이마판 밑으로 벌어진 턱, 쇠 이빨과 한쪽이 찢긴 귀 */
  ratHead({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.12], rust: 0.4, wear: 0.4 })
    const { char, slag } = colors.foes
    const hide = matte(times(char, 1.6), 0.8, 1.5)
    part.use(hide)
    beam(part, [-0.12, 0.0, 0], [0.04, 0.03, 0], 0.07, 0.085)
    beam(part, [0.0, 0.035, 0], [0.16, 0.03, 0], 0.092, 0.066)
    beam(part, [0.14, 0.025, 0], [0.33, -0.02, 0], 0.056, 0.02)
    part.use(matte(times(char, 1.0), 0.9))
    beam(part, [0.05, -0.05, 0], [0.24, -0.09, 0], 0.045, 0.018)
    part.use(matte(times(slag, 0.9), 0.7, 1.4))
    plank(part, [-0.04, 0.115, 0], [0.18, 0.09, 0], [0.055, 0.016], { taper: 0.5 })
    part.spike([0.0, 0.08, 0.07], [-0.11, 0.21, 0.13], 0.05, 3)
    part.spike([0.0, 0.08, -0.07], [-0.1, 0.13, -0.17], 0.045, 3)
    part.use(matte(times(slag, 1.5), 0.55))
    for (const z of [-0.016, 0.018]) part.spike([0.29, -0.01, z], [0.3, -0.11, z], 0.016, 3)
    part.spike([0.22, -0.08, 0.01], [0.25, -0.02, 0.012], 0.014, 3)
  },
  /** 끊어진 쇠줄 꼬리. 세 번 꺾이고 끝이 갈라졌다 */
  ratTail({ part, colors }: Workshop) {
    part.weather = grime({ rust: 0.6 })
    part.use(matte(times(colors.foes.slag, 0.7), 0.7))
    beam(part, [0.04, 0, 0], [-0.16, 0.06, 0.03], 0.026, 0.021)
    beam(part, [-0.15, 0.06, 0.03], [-0.34, 0.03, -0.03], 0.02, 0.016)
    beam(part, [-0.33, 0.03, -0.03], [-0.5, 0.07, -0.01], 0.016, 0.012)
    part.spike([-0.49, 0.07, -0.01], [-0.62, 0.05, 0.05], 0.013, 3)
    part.spike([-0.49, 0.07, -0.01], [-0.6, 0.1, -0.06], 0.013, 3)
  },

  // ── 등지기 ───────────────────────────────────
  /** 허리를 졸라맨 외투의 윗몸. 어깨에 찢긴 망토 두 겹, 턱까지 세운 깃, 허리에 매단 기름통과 심지 가위 */
  bearerCoat({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.2], rust: 0.2, wear: 0.12 })
    const { coat, ash, slag } = colors.foes
    const cloth = matte(times(coat, 1.05), 0.95)
    const strap = matte(times(slag, 0.55), 0.8)
    fold(
      part,
      8,
      [
        { y: -0.3, x: -0.02, rx: 0.17, rz: 0.2, finish: cloth, groove: 0.14 },
        { y: -0.16, rx: 0.14, rz: 0.17, finish: strap },
        { y: -0.1, fine: true, rx: 0.14, rz: 0.17, finish: cloth, groove: 0.06 },
        { y: 0.18, rx: 0.16, rz: 0.21, finish: cloth, groove: 0.1 },
        { y: 0.44, x: -0.02, rx: 0.12, rz: 0.19, finish: cloth },
        { y: 0.52, x: 0.0, rx: 0.08, rz: 0.1, finish: cloth },
      ],
      rng,
      { openTop: true },
    )
    // 망토 두 겹. 아래 것은 왼쪽이 더 길고, 어깨에 앉은 재만 옅다
    const [under, over] = [
      matte(times(coat, 0.8), 0.95),
      matte(mix(times(coat, 1.25), ash, 0.16), 0.95),
    ]
    fold(
      part,
      12,
      [
        {
          y: 0.02,
          x: -0.05,
          z: -0.03,
          rx: 0.25,
          rz: 0.36,
          finish: under,
          groove: 0.2,
          ragged: 0.2,
        },
        { y: 0.24, x: -0.03, z: -0.01, rx: 0.22, rz: 0.32, finish: under, groove: 0.12 },
        { y: 0.46, x: -0.01, rx: 0.12, rz: 0.2, finish: under },
      ],
      rng,
      { openTop: true, shake: 0.08 },
    )
    fold(
      part,
      12,
      [
        {
          y: 0.26,
          x: -0.04,
          z: 0.02,
          rx: 0.245,
          rz: 0.35,
          finish: over,
          groove: 0.16,
          ragged: 0.13,
        },
        { y: 0.41, x: -0.02, rx: 0.19, rz: 0.28, finish: over, groove: 0.1, tone: 1.1 },
        { y: 0.54, x: 0.0, rx: 0.09, rz: 0.11, finish: over },
      ],
      rng,
      { openTop: true, shake: 0.08 },
    )
    // 앞이 벌어진 깃과 뒤로 날리는 목도리 끝
    fold(
      part,
      8,
      [
        { y: 0.48, x: 0.01, rx: 0.12, rz: 0.13, finish: under },
        { y: 0.68, x: -0.01, rx: 0.15, rz: 0.165, finish: under, ragged: -0.04 },
      ],
      rng,
      { arc: [0.5, 5.78], thick: 0.025 },
    )
    part.use(over)
    plank(part, [-0.13, 0.52, 0.07], [-0.36, 0.2, 0.14], [0.05, 0.014], { taper: 1.2 })
    plank(part, [-0.13, 0.52, 0.02], [-0.3, 0.08, -0.02], [0.045, 0.014], { taper: 1.1 })
    // 허리에 매단 것: 기름통, 심지 가위, 열쇠
    part.at([0.04, -0.34, 0.24], [0.2, 0.1, 0.12], () => {
      const tin = matte(times(slag, 0.85), 0.6, 1.5)
      vat(
        part,
        8,
        [
          { y: -0.1, rx: 0.075, rz: 0.075, finish: tin },
          { y: 0.06, rx: 0.075, rz: 0.075, finish: tin, tone: 1.2 },
          { y: 0.12, rx: 0.025, rz: 0.025, finish: tin },
        ],
        rng,
      )
      beam(part, [0.04, 0.06, 0], [0.14, 0.16, 0.02], 0.016, 0.01)
      beam(part, [0, 0.11, 0], [-0.04, 0.22, -0.04], 0.014)
    })
    part.use(matte(times(slag, 1.0), 0.6, 1.5))
    plank(part, [0.08, -0.15, -0.19], [0.06, -0.42, -0.24], [0.028, 0.012], {
      taper: 0.5,
      twist: 0.4,
    })
    plank(part, [0.04, -0.15, -0.2], [0.1, -0.4, -0.23], [0.028, 0.012], { taper: 0.5, twist: 0.4 })
    links(part, [-0.1, -0.16, -0.18], [-0.12, -0.36, -0.23], 4, 0.026)
    part.use(matte(times(colors.brass, 0.35), 0.6))
    part.spike([0.13, -0.13, 0.0], [0.17, -0.13, 0.0], 0.05, 6)
  },
  /** 앞이 트인 외투 자락. 골반에 매달려 걸음마다 늦게 쓸린다. 원점이 골반이다 */
  bearerSkirt({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.95, -0.2], rust: 0.2, wear: 0.05 })
    const { coat } = colors.foes
    const cloth = matte(coat, 0.95)
    fold(
      part,
      12,
      [
        { y: -0.86, x: -0.08, rx: 0.34, rz: 0.36, finish: cloth, groove: 0.24, ragged: 0.2 },
        { y: -0.36, x: -0.045, rx: 0.235, rz: 0.275, finish: cloth, groove: 0.19 },
        { y: 0.08, x: -0.02, rx: 0.155, rz: 0.185, finish: cloth },
      ],
      rng,
      { arc: [0.55, 5.9], shake: 0.09, thick: 0.03 },
    )
    // 덧댄 조각과 실밥이 풀린 띠
    part.use(matte(times(coat, 1.5), 0.95))
    plank(part, [-0.25, -0.3, 0.12], [-0.31, -0.5, 0.15], [0.07, 0.012], { taper: 0.9 })
    plank(part, [-0.12, -0.02, -0.18], [-0.24, -0.62, -0.28], [0.026, 0.01], { twist: 0.6 })
  },
  /** 굴뚝처럼 높은 모자. 가운데가 주저앉아 꺾였고 챙이 한쪽으로 처졌다. 얼굴은 감은 천에 묻혔다 */
  bearerHat({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.5], rust: 0.25, wear: 0.25 })
    const { coat, slag } = colors.foes
    const felt = matte(times(coat, 1.1), 0.9)
    const wrap = matte(times(coat, 0.45), 0.95)
    fold(
      part,
      8,
      [
        { y: -0.14, x: 0.0, rx: 0.09, rz: 0.1, finish: wrap },
        {
          y: -0.03,
          x: 0.035,
          rx: 0.115,
          rz: 0.115,
          finish: matte(times(coat, 0.7), 0.95),
          groove: 0.08,
        },
        { y: 0.05, x: 0.025, rx: 0.105, rz: 0.11, finish: wrap },
        { y: 0.12, x: 0.02, rx: 0.12, rz: 0.12, finish: wrap },
      ],
      rng,
      { openTop: true, openBottom: true },
    )
    part.at([0.01, 0.11, 0], [0, 0.08, 0.13], () => {
      fold(
        part,
        8,
        [
          { y: -0.012, x: 0.01, rx: 0.27, rz: 0.265, finish: felt, ragged: 0.035, tone: 0.8 },
          { y: 0.02, x: 0.01, rx: 0.265, rz: 0.26, finish: felt },
          { y: 0.035, rx: 0.15, rz: 0.15, finish: matte(times(slag, 0.6), 0.7) },
          { y: 0.1, rx: 0.145, rz: 0.145, finish: felt, groove: 0.05 },
          { y: 0.21, x: 0.025, rx: 0.12, rz: 0.13, finish: felt, groove: 0.14, tone: 0.85 },
          { y: 0.34, x: -0.04, rx: 0.15, rz: 0.15, finish: felt, groove: 0.08, tone: 1.2 },
          { y: 0.41, x: -0.16, rx: 0.115, rz: 0.13, finish: felt, tone: 0.7 },
        ],
        rng,
        { shake: 0.05 },
      )
    })
    // 띠에 꽂은 타다 남은 심지
    part.use(matte(times(slag, 1.2), 0.7))
    beam(part, [0.04, 0.14, 0.15], [-0.03, 0.36, 0.19], 0.014, 0.009)
  },
  /** 등을 거는 장대. 쥔 자리에서 +y로 1.55, −y로 1 m다. 가운데를 덧대 묶었고 끝이 갈고리로 휜다 */
  lampPole({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-1, 0.4], rust: 0.6 })
    const { slag, coat } = colors.foes
    const iron = matte(times(slag, 0.7), 0.75, 1.4)
    part.use(matte(times(colors.wood, 0.4), 0.9, 1.3))
    hull(part, [
      { y: -0.94, x: 0.01, hx: 0.028, hz: 0.028, cut: 0.01, tone: 0.8 },
      { y: -0.2, x: -0.01, hx: 0.034, hz: 0.034, cut: 0.01 },
      { y: 0.7, x: 0.012, hx: 0.032, hz: 0.032, cut: 0.01, tone: 1.1 },
      { y: 1.5, x: 0, hx: 0.026, hz: 0.026, cut: 0.01 },
    ])
    part.use(iron)
    part.spike([0.01, -0.9, 0], [0.01, -1.06, 0], 0.04, 4)
    for (const [y, half] of [
      [-0.9, 0.042],
      [0.74, 0.05],
    ]) {
      hull(part, [
        { y: y - 0.025, x: 0.008, hx: half, hz: half, cut: 0.015 },
        { y: y + 0.025, x: 0.008, hx: half, hz: half, cut: 0.015 },
      ])
    }
    beam(part, [0, 1.3, 0], [0.13, 1.5, 0], 0.022)
    beam(part, [-0.14, 1.5, 0], [0.02, 1.56, 0], 0.024, 0.03)
    beam(part, [0.0, 1.56, 0], [0.24, 1.53, 0], 0.03, 0.026)
    part.spike([-0.12, 1.51, 0], [-0.24, 1.44, 0], 0.03, 4)
    // 장대에 동인 헝겊
    part.use(matte(times(coat, 1.2), 0.95))
    plank(part, [-0.03, 0.8, 0.02], [-0.16, 0.5, 0.07], [0.04, 0.01], { taper: 1.2 })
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
      { y: -0.86, hx: 0.07, hz: 0.07, cut: 0.02 },
      { y: -0.78, hx: 0.17, hz: 0.17, cut: 0.03 },
      { y: -0.74, hx: 0.17, hz: 0.17, cut: 0.03 },
    ])
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        beam(part, [0.145 * x, -0.75, 0.145 * z], [0.19 * x, -0.33, 0.19 * z], 0.022)
      }
    }
    // 지붕의 네 귀와 가로 창살, 밑에 매달린 추. 한 귀는 꺾였다
    for (const [x, z, tall] of [
      [1, 1, 0.1],
      [1, -1, 0.1],
      [-1, 1, 0.02],
      [-1, -1, 0.12],
    ]) {
      part.spike([0.2 * x, -0.31, 0.2 * z], [0.28 * x, -0.31 + tall, 0.28 * z], 0.04, 4)
    }
    for (const side of [-1, 1]) {
      beam(part, [0.175 * side, -0.55, -0.17], [0.175 * side, -0.55, 0.17], 0.016)
    }
    part.spike([0, -0.84, 0], [0, -0.98, 0], 0.045, 4)
    part.use(crackOf(colors))
    hull(part, [
      { y: -0.75, hx: 0.11, hz: 0.11, cut: 0.02 },
      { y: -0.33, hx: 0.155, hz: 0.155, cut: 0.02 },
    ])
  },

  // ── 벽손 ────────────────────────────────────
  /** 바닥을 뚫고 나온 자리. 크기가 다른 돌판이 제각기 들렸고 굳은 쇳물의 테 사이로 휜 철근이 솟았다 */
  handRoot({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0, 0.3], rust: 0.3, wear: 0.3 })
    const { slag } = colors.foes
    fold(
      part,
      12,
      [
        { y: -0.12, rx: 0.6, rz: 0.6, finish: matte(times(slag, 0.55), 0.95), groove: 0.15 },
        {
          y: 0.05,
          rx: 0.5,
          rz: 0.52,
          fine: true,
          finish: matte(times(slag, 0.7), 0.95),
          groove: 0.14,
        },
        { y: 0.19, rx: 0.35, rz: 0.37, finish: matte(times(slag, 0.4), 0.95) },
      ],
      rng,
      { shake: 0.08 },
    )
    part.use(matte(times(slag, 1.05), 0.95, 1.3))
    for (const [angle, far, long, wide, lean] of [
      [0.2, 0.6, 0.21, 0.15, -0.42],
      [1.05, 0.54, 0.15, 0.19, -0.85],
      [2.0, 0.6, 0.2, 0.13, -0.55],
      [2.75, 0.5, 0.13, 0.14, -1.05],
      [3.6, 0.58, 0.2, 0.2, -0.4],
      [4.6, 0.55, 0.16, 0.16, -0.7],
      [5.45, 0.6, 0.18, 0.13, -0.95],
    ]) {
      const at: Point = [far * Math.cos(angle), 0.05, far * Math.sin(angle)]
      part.at(at, [angle, lean, 0.3 * nextFloat(rng) - 0.15], () => {
        hull(part, [
          { y: -0.05, hx: long, hz: wide, cut: 0.03, tone: 0.75 },
          { y: 0.045, x: 0.01, hx: 0.94 * long, hz: 0.9 * wide, cut: 0.04, tone: 1.1 },
        ])
      })
    }
    part.use(matte(times(colors.foes.crust, 0.6), 0.8, 1.4))
    for (const [angle, tall] of [
      [1.5, 0.34],
      [3.2, 0.44],
      [5.0, 0.28],
    ]) {
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      beam(part, [0.42 * c, 0.04, 0.42 * s], [0.48 * c, tall, 0.48 * s], 0.022)
      beam(part, [0.48 * c, tall, 0.48 * s], [0.6 * c, tall + 0.05, 0.56 * s], 0.022, 0.014)
    }
  },
  /** 바닥에서 손목까지. 쇳줄이 꼬여 오른 팔에 끊긴 차꼬가 채워져 있다. 위로 1 m다 */
  handArm({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0, 0.8], rust: 0.8, wear: 0.4 })
    const { slag, crust: rusty } = colors.foes
    const iron = matte(slag, 0.8, 1.4)
    fold(
      part,
      16,
      [
        { y: -0.1, rx: 0.32, rz: 0.36, finish: matte(times(slag, 0.6), 0.85), groove: 0.2 },
        { y: 0.24, x: 0.03, rx: 0.25, rz: 0.29, finish: iron, groove: 0.2, twist: 0.3 },
        {
          y: 0.52,
          x: -0.02,
          rx: 0.25,
          rz: 0.29,
          finish: iron,
          groove: 0.17,
          twist: 0.62,
          tone: 1.1,
        },
        {
          y: 0.82,
          x: 0.0,
          rx: 0.175,
          rz: 0.22,
          finish: iron,
          groove: 0.15,
          twist: 0.95,
          tone: 0.9,
        },
        { y: 1.02, rx: 0.17, rz: 0.24, finish: iron, twist: 1.1 },
      ],
      rng,
    )
    // 반대로 감아 오른 굵은 쇳줄 둘
    part.use(matte(times(slag, 0.7), 0.8, 1.4))
    beam(part, [-0.24, 0.0, 0.16], [-0.25, 0.5, -0.06], 0.05, 0.045)
    beam(part, [-0.25, 0.48, -0.06], [-0.12, 1.0, -0.19], 0.045, 0.034)
    beam(part, [0.2, 0.0, 0.22], [0.2, 0.56, 0.17], 0.045, 0.034)
    // 차꼬와 거기 매달린 사슬
    const cuff = matte(times(rusty, 0.7), 0.75, 1.5)
    part.at([0, 0.8, 0], [0, 0.06, 0.1], () => {
      vat(
        part,
        8,
        [
          { y: -0.075, rx: 0.24, rz: 0.28, finish: cuff },
          { y: 0.0, rx: 0.265, rz: 0.305, finish: cuff, tone: 1.2 },
          { y: 0.075, rx: 0.24, rz: 0.28, finish: cuff },
        ],
        rng,
      )
    })
    part.use(matte(times(slag, 0.85), 0.7, 1.5))
    links(part, [-0.04, 0.78, 0.31], [-0.06, 0.24, 0.4], 6, 0.055)
  },
  /** 두꺼운 손바닥. 손목에서 위로 0.62 m고 앞(+x)이 손바닥이다. 손등에 판이 겹쳤다 */
  handPalm({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.6, -0.2], rust: 0.8, wear: 0.5 })
    const { slag } = colors.foes
    part.use(matte(slag, 0.8, 1.5))
    hull(part, [
      { y: -0.06, hx: 0.15, hz: 0.21, cut: 0.06, tone: 0.8 },
      { y: 0.14, x: -0.02, hx: 0.18, hz: 0.35, cut: 0.08 },
      { y: 0.36, x: -0.05, hx: 0.14, hz: 0.38, cut: 0.07 },
      { y: 0.54, x: -0.03, hx: 0.16, hz: 0.42, cut: 0.07 },
      { y: 0.63, x: -0.03, hx: 0.1, hz: 0.38, cut: 0.05 },
    ])
    // 손가락 밑의 두꺼운 둔덕 넷과 엄지의 둔덕
    for (const [z, r] of [
      [-0.31, 0.085],
      [-0.105, 0.1],
      [0.105, 0.1],
      [0.31, 0.08],
    ]) {
      hull(part, [
        { y: 0.38, x: 0.08, z, hx: 0.05, hz: 0.7 * r, cut: 0.03, tone: 0.8 },
        { y: 0.5, x: 0.1, z, hx: 0.09, hz: r, cut: 0.04, tone: 1.1 },
        { y: 0.6, x: 0.06, z, hx: 0.05, hz: 0.8 * r, cut: 0.03 },
      ])
    }
    beam(part, [0.09, 0.02, -0.18], [0.12, 0.28, -0.3], 0.12, 0.09)
    // 손등: 겹친 판 둘, 힘줄 넷, 솟은 마디
    part.use(matte(times(slag, 0.8), 0.7, 1.6))
    plank(part, [-0.18, 0.02, 0.05], [-0.22, 0.34, 0.09], [0.2, 0.03], { taper: 0.8 })
    for (const z of [-0.3, -0.1, 0.1, 0.3]) {
      beam(part, [-0.16, 0.12, 0.45 * z], [-0.2, 0.54, z], 0.03, 0.042)
    }
    part.use(matte(times(slag, 1.25), 0.75, 1.5))
    for (const [z, tall] of [
      [-0.3, 0.1],
      [-0.1, 0.15],
      [0.1, 0.13],
      [0.3, 0.09],
    ]) {
      part.spike([-0.14, 0.53, z], [-0.18 - tall, 0.6, z * 1.05], 0.08, 5)
    }
    part.use(crackOf(colors))
    part.crack(
      [
        [2, 0.52, -0.2],
        [2, 0.34, -0.08],
        [2, 0.22, 0.08],
        [2, 0.04, 0.1],
      ],
      [-1, 0, 0],
      CRACK_WIDTH * 0.9,
      rng,
    )
  },
  /** 손가락 한 마디. 관절에서 +y로 1 m다. 양 끝의 마디가 굵고 등에 판을 댔다 */
  handFinger({ part, colors }: Workshop) {
    part.weather = grime({ soot: [1.1, 0.4], rust: 0.8, wear: 0.6 })
    const { slag } = colors.foes
    part.use(matte(times(slag, 1.05), 0.8, 1.5))
    hull(part, [
      { y: -0.08, hx: 0.08, hz: 0.08, cut: 0.03, tone: 0.8 },
      { y: 0.1, hx: 0.105, hz: 0.1, cut: 0.035, tone: 1.1 },
      { y: 0.36, x: 0.01, hx: 0.074, hz: 0.072, cut: 0.026, tone: 0.85 },
      { y: 0.72, x: 0.01, hx: 0.076, hz: 0.074, cut: 0.026 },
      { y: 0.93, hx: 0.095, hz: 0.09, cut: 0.032, tone: 1.1 },
      { y: 1.07, hx: 0.055, hz: 0.055, cut: 0.02 },
    ])
    part.use(matte(times(slag, 0.7), 0.7, 1.6))
    hull(part, [
      { y: 0.2, x: -0.075, hx: 0.02, hz: 0.06, cut: 0.008, tone: 0.9 },
      { y: 0.76, x: -0.1, hx: 0.03, hz: 0.075, cut: 0.012, tone: 1.2 },
    ])
  },
  /** 손가락 끝마디. 갈려 휜 쇠못이다 */
  handClaw({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.5], rust: 0.6, wear: 0.7 })
    part.use(matte(times(colors.foes.slag, 1.1), 0.75, 1.5))
    hull(part, [
      { y: -0.08, hx: 0.07, hz: 0.07, cut: 0.03, tone: 0.8 },
      { y: 0.14, x: -0.01, hx: 0.085, hz: 0.08, cut: 0.03, tone: 1.1 },
      { y: 0.5, x: 0.0, hx: 0.05, hz: 0.052, cut: 0.02 },
      { y: 1.04, x: 0.07, hx: 0.01, hz: 0.012, cut: 0.004 },
    ])
  },

  // ── 그을음꾼 ─────────────────────────────────
  /** 웅크린 마른 몸. 등에 그을음 자루를 지고 어깨에 밧줄 타래를 둘렀다 */
  sweepBody({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.3, 0.6], rust: 0.15, wear: 0.05 })
    const { char, coat, ash, slag } = colors.foes
    const rag = matte(times(char, 1.5), 0.95)
    fold(
      part,
      12,
      [
        { y: -0.18, rx: 0.14, rz: 0.16, finish: rag, groove: 0.12 },
        { y: 0.0, rx: 0.115, rz: 0.14, finish: rag, groove: 0.14 },
        { y: 0.24, x: -0.02, rx: 0.165, rz: 0.22, finish: rag, groove: 0.12 },
        { y: 0.4, x: -0.03, rx: 0.15, rz: 0.24, finish: rag, groove: 0.06 },
        { y: 0.52, x: 0.03, rx: 0.08, rz: 0.1, finish: rag },
      ],
      rng,
    )
    // 찢긴 어깨 두르개
    const shawl = matte(times(coat, 0.95), 0.95)
    fold(
      part,
      16,
      [
        { y: 0.2, x: -0.03, z: 0.02, rx: 0.23, rz: 0.32, finish: shawl, groove: 0.22, ragged: 0.2 },
        { y: 0.38, x: -0.02, rx: 0.185, rz: 0.28, finish: shawl, groove: 0.12 },
        { y: 0.55, x: 0.04, rx: 0.09, rz: 0.11, finish: shawl },
      ],
      rng,
      { openTop: true, shake: 0.09 },
    )
    // 왼쪽으로 처진 자루. 목을 동였다
    const sack = matte(mix(times(coat, 0.8), char, 0.4), 0.98)
    part.at([-0.2, 0.0, -0.07], [0, -0.25, 0.12], () => {
      fold(
        part,
        8,
        [
          { y: -0.16, x: -0.04, rx: 0.1, rz: 0.12, finish: sack },
          { y: 0.0, x: -0.06, rx: 0.16, rz: 0.19, finish: sack, groove: 0.08 },
          { y: 0.18, x: -0.02, rx: 0.12, rz: 0.14, finish: sack, groove: 0.1, tone: 1.15 },
          { y: 0.3, rx: 0.045, rz: 0.05, finish: sack },
          { y: 0.4, x: -0.02, rx: 0.09, rz: 0.09, finish: sack, ragged: -0.04 },
        ],
        rng,
        { shake: 0.08 },
      )
    })
    // 가슴을 가로지른 밧줄과 허리에 찬 긁개
    part.use(matte(mix(coat, ash, 0.3), 0.95))
    beam(part, [0.14, 0.4, -0.19], [0.15, 0.16, 0.0], 0.032)
    beam(part, [0.15, 0.18, 0.0], [0.11, -0.06, 0.15], 0.032)
    beam(part, [-0.02, 0.45, -0.27], [0.12, 0.3, -0.25], 0.03)
    part.use(matte(times(slag, 0.9), 0.65, 1.5))
    plank(part, [0.02, -0.08, 0.17], [0.0, -0.34, 0.23], [0.02, 0.012])
    plank(part, [0.05, -0.34, 0.23], [-0.06, -0.36, 0.24], [0.012, 0.05])
  },
  /** 갈가리 찢긴 자락. 골반에 매달려 다리 둘레에서 나부낀다. 원점이 골반이다 */
  sweepTails({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.6, -0.1], rust: 0.15, wear: 0 })
    const { coat, char } = colors.foes
    const rag = matte(times(coat, 0.75), 0.95)
    fold(
      part,
      16,
      [
        { y: -0.36, x: -0.06, rx: 0.27, rz: 0.29, finish: rag, groove: 0.28, ragged: 0.26 },
        { y: -0.14, x: -0.03, rx: 0.19, rz: 0.22, finish: rag, groove: 0.18 },
        { y: 0.07, x: -0.01, rx: 0.13, rz: 0.155, finish: rag },
      ],
      rng,
      { arc: [0.6, 5.75], shake: 0.12, thick: 0.025 },
    )
    part.use(matte(times(char, 1.7), 0.95))
    plank(part, [-0.12, 0.02, 0.08], [-0.42, -0.54, 0.2], [0.05, 0.01], { taper: 0.5, twist: 0.3 })
    plank(part, [-0.13, 0.02, -0.05], [-0.46, -0.44, -0.14], [0.055, 0.01], { taper: 0.4 })
    plank(part, [0.13, 0.02, 0.04], [0.19, -0.36, 0.06], [0.06, 0.01], { taper: 0.5 })
  },
  /** 두건을 눌러쓰고 입까지 감은 머리. 그늘 속에 눈구멍 둘만 비친다 */
  sweepHead({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.3, 0.0], rust: 0, wear: 0 })
    const { coat, ash, char } = colors.foes
    const wrap = matte(mix(coat, ash, 0.3), 0.95)
    const hood = matte(times(coat, 0.95), 0.95)
    fold(
      part,
      8,
      [
        { y: -0.14, x: 0.0, rx: 0.08, rz: 0.085, finish: wrap },
        { y: -0.03, x: 0.045, rx: 0.115, rz: 0.115, finish: wrap, groove: 0.08 },
        { y: 0.05, x: 0.04, rx: 0.105, rz: 0.11, finish: matte(times(char, 0.7), 0.95) },
        { y: 0.15, x: 0.03, rx: 0.1, rz: 0.105, finish: wrap },
      ],
      rng,
      { openTop: true },
    )
    // 이마 앞으로 나온 두건. 뒤로 뾰족하게 처졌다
    fold(
      part,
      8,
      [
        { y: -0.08, x: -0.05, rx: 0.13, rz: 0.155, finish: hood, groove: 0.1, ragged: 0.05 },
        { y: 0.08, x: -0.02, rx: 0.155, rz: 0.16, finish: hood, groove: 0.05 },
        { y: 0.17, x: 0.03, rx: 0.17, rz: 0.15, finish: hood, tone: 1.1 },
        { y: 0.27, x: -0.05, rx: 0.11, rz: 0.1, finish: hood, groove: 0.08 },
        { y: 0.33, x: -0.17, rx: 0.04, rz: 0.04, finish: hood },
      ],
      rng,
      { arc: [0.95, 5.33], thick: 0.02 },
    )
    part.use(hood)
    part.at([0.03, 0.17, 0], [0, 0.12, 0], () => {
      hull(part, [
        { y: -0.02, hx: 0.17, hz: 0.14, cut: 0.07, tone: 0.8 },
        { y: 0.05, x: -0.04, hx: 0.12, hz: 0.11, cut: 0.05 },
        { y: 0.13, x: -0.11, hx: 0.06, hz: 0.06, cut: 0.03 },
      ])
    })
    part.spike([-0.15, 0.27, 0], [-0.34, 0.2, 0.03], 0.055, 4)
    part.use(wrap)
    plank(part, [-0.06, -0.06, 0.08], [-0.28, -0.26, 0.16], [0.04, 0.012], { taper: 0.7 })
    part.use(crackOf(colors))
    for (const z of [-0.05, 0.055]) beam(part, [0.12, 0.085, z], [0.155, 0.08, z], 0.021)
  },
  /** 굴뚝솔. 쥔 자리에서 +y로 0.95 m 끝에 쇠 가시가 두 층으로 둘러 돋았다. 자루에 쇠줄을 감았다 */
  sweepBrush({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [1.1, 0.5], rust: 0.5, wear: 0.4 })
    const { slag, char } = colors.foes
    part.use(matte(times(colors.wood, 0.45), 0.9, 1.3))
    beam(part, [0.015, -0.7, 0], [-0.01, 0.1, 0], 0.03, 0.026)
    beam(part, [-0.01, 0.08, 0], [0, 0.95, 0], 0.026, 0.028)
    part.use(matte(times(slag, 0.8), 0.7, 1.4))
    for (const y of [-0.62, 0.42, 0.52, 0.62]) {
      part.at([0, y, 0], [0, 0.25, 0], () => {
        hull(part, [
          { y: -0.022, hx: 0.042, hz: 0.042, cut: 0.014 },
          { y: 0.022, hx: 0.042, hz: 0.042, cut: 0.014 },
        ])
      })
    }
    part.at([0, 0.95, 0], [0, 0, 0], () => {
      hull(part, [
        { y: -0.14, hx: 0.06, hz: 0.06, cut: 0.02 },
        { y: -0.06, hx: 0.1, hz: 0.1, cut: 0.03 },
        { y: 0.08, hx: 0.1, hz: 0.1, cut: 0.03 },
        { y: 0.15, hx: 0.05, hz: 0.05, cut: 0.02 },
      ])
      const count = 14
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * 2 * Math.PI + 0.12 * nextFloat(rng)
        const [c, s] = [Math.cos(angle), Math.sin(angle)]
        // 고르지 않게 닳고 휘었다
        const long = i % 4 === 0 ? 0.62 : 0.42 + 0.17 * nextFloat(rng)
        const lift = 0.12 * (i % 2 ? 1 : -1) * nextFloat(rng)
        part.use(matte(times(i % 2 ? slag : char, i % 2 ? 0.75 : 1.8), 0.85))
        part.spike([0.05 * c, 0, 0.05 * s], [long * c, lift, long * s], 0.066, 3)
      }
      // 위층의 짧은 가시
      part.use(matte(times(slag, 0.6), 0.85))
      for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * 2 * Math.PI + 0.2
        const [c, s] = [Math.cos(angle), Math.sin(angle)]
        const long = 0.24 + 0.12 * nextFloat(rng)
        part.spike([0.04 * c, 0.08, 0.04 * s], [long * c, 0.26, long * s], 0.05, 3)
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
