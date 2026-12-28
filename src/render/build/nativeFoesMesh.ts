// 지역마다 하나씩 사는 다섯 종과, 어디서나 나오는 네 종에 붙는 지역의 조각(04의 10.7절). 위에서 내려다봐 서로 다른 도형이다:
// 물밑이는 어깨가 넓은 쐐기와 긴 두 팔, 그루터기는 나이테가 보이는 원과 둘레의 뿌리, 기름거머리는 번들거리는 짧은 줄,
// 고드름등은 부챗살로 선 흰 고드름, 기중쇠는 허공의 큰 갈고리다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import type { RngState } from '../../shared/rng.ts'
import { hull } from './delveFoesMesh.ts'
import { crackOf, cut, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { PartBuilder } from './partBuilder.ts'
import { beam, grime, matte, mix, vat, type Workshop } from './regionFoesMesh.ts'

type Rgb = readonly [r: number, g: number, b: number]

/** 못골의 물풀. 뒤로 눕는 가닥과 위로 선 줄기 */
function reeds(
  part: PartBuilder,
  color: Rgb,
  stems: readonly (readonly [from: Point, to: Point, half: number])[],
): void {
  part.use(matte(color, 0.9))
  for (const [i, [from, to, half]] of stems.entries()) {
    part.spike(from, to, half, 3, i % 2 ? 0.8 : 1.15)
  }
}

/** 둥근 단면의 옹이 진 나무. 원점에서 −y로 1 m다 */
function gnarl(part: PartBuilder, color: Rgb, rng: RngState): void {
  const bark = matte(color, 0.95)
  vat(
    part,
    6,
    [
      { y: -1, x: 0.02, rx: 0.045, rz: 0.045, finish: bark, tone: 0.8 },
      { y: -0.66, x: -0.03, rx: 0.1, rz: 0.09, finish: bark, tone: 1.1 },
      { y: -0.4, x: 0.02, rx: 0.075, rz: 0.08, finish: bark },
      { y: -0.14, x: -0.01, rx: 0.115, rz: 0.11, finish: bark, tone: 1.2 },
      { y: 0.06, rx: 0.08, rz: 0.08, finish: bark },
    ],
    rng,
  )
}

export const NATIVE_FOE_SHAPES = {
  // ── 물밑이 ──────────────────────────────────
  // 엎드린 등이라 +y가 앞, −x가 등이다
  /** 어깨가 넓고 꼬리로 좁아지는 진흙 등. 물풀이 뒤로 끌린다. 잠기면 이것만 물 위로 보인다 */
  lurkerBack({ part, colors, rng }: Workshop) {
    const { mud, moss, reed } = colors.foes
    part.weather = grime({
      ...{ soot: [0.24, -0.06], axis: 0, rust: 0.2, wear: 0 },
      patch: { color: moss, share: 0.34 },
    })
    const [wet, back] = [matte(times(mud, 0.9), 0.7), matte(times(mud, 1.35), 0.85)]
    vat(
      part,
      12,
      [
        { y: -0.98, x: 0.12, rx: 0.05, rz: 0.08, finish: wet },
        { y: -0.6, x: 0.04, rx: 0.15, rz: 0.27, finish: back },
        { y: -0.14, x: 0.0, rx: 0.25, rz: 0.56, finish: back, tone: 1.1 },
        { y: 0.22, x: -0.02, rx: 0.3, rz: 0.82, finish: back },
        { y: 0.46, x: 0.02, rx: 0.22, rz: 0.72, finish: wet },
        { y: 0.6, x: 0.06, rx: 0.1, rz: 0.4, finish: wet },
      ],
      rng,
    )
    // 등마루의 진흙 덩이
    part.use(matte(mix(mud, moss, 0.45), 0.95))
    for (const [y, z, tall] of [
      [0.3, 0.34, 0.13],
      [0.3, -0.36, 0.15],
      [0.02, 0.04, 0.17],
      [-0.36, -0.08, 0.13],
    ]) {
      part.spike([-0.2, y, z], [-0.28 - tall, y - 0.16, z * 1.05], 0.13, 5)
    }
    reeds(part, times(moss, 1.05), [
      [[-0.22, 0.2, 0.5], [-0.12, -0.78, 0.62], 0.055],
      [[-0.27, 0.16, 0.2], [-0.2, -1.1, 0.26], 0.06],
      [[-0.27, 0.2, -0.16], [-0.18, -1.0, -0.14], 0.055],
      [[-0.22, 0.22, -0.48], [-0.1, -0.7, -0.64], 0.06],
    ])
    reeds(part, times(reed, 1.7), [
      [[-0.24, -0.02, 0.26], [-0.8, -0.2, 0.36], 0.028],
      [[-0.24, 0.02, 0.32], [-0.64, -0.24, 0.52], 0.026],
      [[-0.24, -0.1, -0.3], [-0.72, -0.34, -0.36], 0.028],
    ])
  },
  /** 땅에 붙은 넓적한 아가리. 원점이 목이고 +y로 뻗는다 */
  lurkerHead({ part, colors }: Workshop) {
    const { mud } = colors.foes
    part.weather = grime({ soot: [0.16, -0.04], axis: 0, rust: 0.2, wear: 0 })
    part.use(matte(times(mud, 1.15), 0.75))
    hull(part, [
      { y: -0.1, hx: 0.13, hz: 0.3, cut: 0.05 },
      { y: 0.16, x: 0.01, hx: 0.11, hz: 0.3, cut: 0.05 },
      { y: 0.36, x: 0.05, hx: 0.05, hz: 0.2, cut: 0.03 },
    ])
    part.use(matte(times(colors.brass, 0.8), 0.45))
    for (const z of [-0.2, 0.2]) part.spike([-0.08, 0.12, z], [-0.2, 0.2, z * 1.1], 0.06, 4, 1.5)
  },
  /** 물갈퀴 손. 손목에서 −y로 펴진다 */
  lurkerHand({ part, colors }: Workshop) {
    const { mud, moss } = colors.foes
    part.weather = grime({ soot: [-0.5, 0.0], rust: 0.2, wear: 0 })
    part.use(matte(times(mud, 1.3), 0.8))
    hull(part, [
      { y: -0.34, hx: 0.05, hz: 0.28, cut: 0.03, tone: 0.8 },
      { y: -0.1, hx: 0.08, hz: 0.16, cut: 0.04 },
      { y: 0.06, hx: 0.07, hz: 0.08, cut: 0.03 },
    ])
    part.use(matte(mix(colors.foes.hat, moss, 0.3), 0.7))
    for (const z of [-0.22, 0, 0.22]) part.spike([0, -0.3, z], [0.05, -0.56, z * 1.35], 0.055, 4)
  },

  // ── 그루터기 ─────────────────────────────────
  /** 타다 만 그루터기. 원점이 땅이다. 위의 잘린 면에 나이테가 보이고, 갈라진 틈은 깨면 달아오른다 */
  stumpTrunk({ part, colors, rng }: Workshop) {
    const { char, bark, log } = colors.foes
    part.weather = grime({ soot: [0.05, 0.8], rust: 0.12, wear: 0.15 })
    const [skin, coal] = [matte(times(bark, 1.3), 0.95), matte(times(char, 1.4), 0.9)]
    vat(
      part,
      12,
      [
        { y: 0, rx: 0.54, rz: 0.54, finish: coal },
        { y: 0.2, x: 0.01, rx: 0.41, rz: 0.4, finish: skin },
        { y: 0.6, x: -0.02, rx: 0.36, rz: 0.37, finish: skin, tone: 1.2 },
        { y: 0.92, x: -0.03, rx: 0.42, rz: 0.41, finish: coal, tone: 1.3 },
        // 잘린 면: 숯 테, 밝은 속, 잉걸, 숯 심
        { y: 0.92, x: -0.03, rx: 0.35, rz: 0.34, finish: matte(times(log, 0.8), 0.95) },
        { y: 0.9, x: -0.03, rx: 0.25, rz: 0.24, finish: coal, fine: true },
        { y: 0.89, x: -0.03, rx: 0.2, rz: 0.2, finish: matte(times(log, 0.55), 0.95) },
        { y: 0.88, x: -0.03, rx: 0.12, rz: 0.12, finish: crackOf(colors) },
      ],
      rng,
    )
    // 부러지며 선 가장자리
    part.use(coal)
    for (const [turn, tall] of [
      [2.5, 0.34],
      [3.3, 0.5],
      [4.0, 0.26],
    ]) {
      const [c, s] = [Math.cos(turn), Math.sin(turn)]
      part.spike([-0.03 + 0.36 * c, 0.86, 0.36 * s], [0.4 * c, 0.92 + tall, 0.42 * s], 0.12, 4)
    }
    // 앞을 세로로 가른 틈과 그 곁가지
    part.use(crackOf(colors))
    beam(part, [0.41, 0.16, 0.02], [0.35, 0.56, -0.05], 0.05, 0.07)
    beam(part, [0.35, 0.54, -0.05], [0.37, 0.93, 0.07], 0.07, 0.05)
    beam(part, [0.3, 0.5, -0.17], [0.2, 0.8, -0.31], 0.05, 0.035)
    beam(part, [0.3, 0.4, 0.2], [0.19, 0.66, 0.32], 0.05, 0.03)
    beam(part, [0.3, 0.93, 0.06], [0.04, 0.9, -0.02], 0.045, 0.03)
  },
  /** 한쪽의 뿌리 셋. +z로 뻗어 땅을 짚는다. 반대쪽은 돌려 쓴다 */
  stumpRoots({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.02, 0.24], rust: 0.12, wear: 0.1 })
    part.use(matte(times(colors.foes.bark, 1.2), 0.95))
    for (const [turn, long] of [
      [-0.8, 0.78],
      [0.05, 0.9],
      [0.85, 0.74],
    ]) {
      part.at([0, 0, 0], [turn, 0, 0], () => {
        beam(part, [0, 0.2, 0.3], [0.05, 0.09, 0.6], 0.11, 0.075)
        beam(part, [0.05, 0.09, 0.58], [-0.03, 0.02, long], 0.07, 0.02)
      })
    }
  },
  /** 뿌리 팔의 마디. 관절에서 −y로 1 m다 */
  rootLimb({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-1, -0.2], rust: 0.12, wear: 0.15 })
    gnarl(part, times(colors.foes.bark, 1.45), rng)
  },
  /** 뿌리 팔의 끝. 굵은 옹이에서 가닥 넷이 갈라진다 */
  rootFist({ part, colors }: Workshop) {
    const { bark, char } = colors.foes
    part.weather = grime({ soot: [-0.4, 0.05], rust: 0.12, wear: 0.1 })
    part.use(matte(times(bark, 1.3), 0.95))
    hull(part, [
      { y: -0.2, hx: 0.12, hz: 0.14, cut: 0.05 },
      { y: 0.0, hx: 0.13, hz: 0.13, cut: 0.05 },
      { y: 0.1, hx: 0.07, hz: 0.07, cut: 0.03 },
    ])
    part.use(matte(times(char, 1.8), 0.9))
    for (const [x, z] of [
      [0.08, 0.1],
      [0.1, -0.08],
      [-0.08, 0.08],
      [-0.06, -0.12],
    ]) {
      part.spike([x, -0.14, z], [x * 2.2, -0.46, z * 2], 0.06, 4)
    }
  },

  // ── 기름거머리 ────────────────────────────────
  /** 몸의 마디. 가운데가 원점이고 앞뒤로 0.3 m다. 젖은 기름이라 매끈하고 마디의 골이 녹빛이다 */
  leechRing({ part, colors, rng }: Workshop) {
    const { oil, sludge } = colors.foes
    const [skin, groove] = [
      { color: times(oil, 1.4), rough: 0.24, smooth: 0.6 },
      matte(times(sludge, 1.1), 0.5),
    ]
    // 물레의 축을 몸의 앞뒤로 눕힌다
    part.at([0, 0, 0], [0, Math.PI / 2, 0], () => {
      vat(
        part,
        8,
        [
          { y: -0.17, rx: 0.13, rz: 0.17, finish: groove },
          { y: -0.12, rx: 0.17, rz: 0.22, finish: skin },
          { y: 0.02, rx: 0.2, rz: 0.26, finish: skin, tone: 1.25 },
          { y: 0.12, rx: 0.16, rz: 0.21, finish: groove },
          { y: 0.17, rx: 0.12, rz: 0.16, finish: groove },
        ],
        rng,
      )
    })
  },
  /** 앞의 빨판. 둥근 아가리 둘레에 쇳니가 돋았다 */
  leechMaw({ part, colors, rng }: Workshop) {
    const { oil, sludge } = colors.foes
    const skin = { color: times(oil, 1.6), rough: 0.24, smooth: 0.6 }
    part.at([0, 0, 0], [0, Math.PI / 2, 0], () => {
      vat(
        part,
        8,
        [
          { y: -0.12, rx: 0.13, rz: 0.17, finish: skin },
          { y: 0.06, rx: 0.15, rz: 0.2, finish: matte(times(sludge, 1.6), 0.45) },
          { y: 0.16, rx: 0.17, rz: 0.23, finish: matte(times(sludge, 1.2), 0.45) },
          { y: 0.12, rx: 0.1, rz: 0.14, finish: matte(times(oil, 0.4), 0.6) },
        ],
        rng,
      )
      part.use(cut(colors))
      for (let i = 0; i < 6; i++) {
        const turn = (i / 6) * 2 * Math.PI + 0.3
        const [c, s] = [Math.cos(turn), Math.sin(turn)]
        part.spike([0.13 * c, 0.13, 0.18 * s], [0.09 * c, 0.29, 0.13 * s], 0.035, 3, 1.3)
      }
    })
  },

  // ── 고드름등 ─────────────────────────────────
  // 등뼈가 누워 있어 +y가 앞, −x가 등이다
  /** 짧고 둥글게 웅크린 몸. 언 쇠라 어둡고, 어깨에만 서리가 앉았다 */
  rimeHump({ part, colors, rng }: Workshop) {
    const { hoar, frost } = colors.foes
    part.weather = grime({
      ...{ soot: [0.3, -0.1], axis: 0, rust: 0.25, wear: 0.2 },
      patch: { color: frost, share: 0.2 },
    })
    const hide = matte(hoar, 0.8, 1.4)
    vat(
      part,
      12,
      [
        { y: -0.56, x: 0.08, rx: 0.14, rz: 0.2, finish: hide },
        { y: -0.34, x: 0.0, rx: 0.3, rz: 0.4, finish: hide },
        { y: 0.0, x: -0.04, rx: 0.37, rz: 0.47, finish: hide, tone: 1.2 },
        { y: 0.3, x: 0.02, rx: 0.29, rz: 0.4, finish: hide },
        { y: 0.48, x: 0.1, rx: 0.15, rz: 0.22, finish: hide },
      ],
      rng,
    )
  },
  /** 등에 부챗살로 선 고드름. 몸과 따로 부푼다 */
  rimeSpines({ part, colors }: Workshop) {
    const { ice, frost } = colors.foes
    part.weather = grime({ soot: [0.1, -0.2], axis: 0, rust: 0.1, wear: 0 })
    for (const [i, [y, z, out, long, half]] of (
      [
        [0.26, 0, 0.0, 0.52, 0.085],
        [0.02, 0, 0.0, 0.7, 0.1],
        [-0.24, 0, -0.0, 0.58, 0.09],
        [0.18, 0.2, 0.42, 0.5, 0.08],
        [0.18, -0.2, -0.42, 0.52, 0.08],
        [-0.1, 0.24, 0.55, 0.6, 0.09],
        [-0.1, -0.24, -0.55, 0.56, 0.09],
        [-0.36, 0.16, 0.34, 0.46, 0.075],
        [-0.36, -0.16, -0.34, 0.5, 0.075],
      ] as const
    ).entries()) {
      part.use(matte(i % 3 === 1 ? ice : mix(ice, frost, 0.5), 0.35))
      const lean = 0.5 * (y - 0.02) - 0.16
      part.spike(
        [-0.24, y, z],
        [-0.26 - long, y + lean * long * 1.4, z + out * long * 1.5],
        half,
        4,
      )
    }
  },
  /** 땅을 향한 뭉툭한 머리. 턱에 고드름이 맺혔다. 원점에서 +y로 뻗는다 */
  rimeHead({ part, colors }: Workshop) {
    const { hoar, ice } = colors.foes
    part.weather = grime({ soot: [0.2, -0.1], axis: 0, rust: 0.25, wear: 0.25 })
    part.use(matte(times(hoar, 0.85), 0.75, 1.5))
    hull(part, [
      { y: -0.1, hx: 0.15, hz: 0.18, cut: 0.05 },
      { y: 0.14, x: 0.02, hx: 0.15, hz: 0.17, cut: 0.05 },
      { y: 0.34, x: 0.06, hx: 0.08, hz: 0.1, cut: 0.03 },
    ])
    part.use(matte(ice, 0.35))
    for (const z of [-0.1, 0.1]) {
      part.spike([-0.1, 0.06, z], [-0.32, -0.04, z * 2.2], 0.055, 4)
      part.spike([0.12, 0.22, z * 0.7], [0.3, 0.2, z * 0.8], 0.045, 3)
    }
  },

  // ── 기중쇠 ──────────────────────────────────
  /** 도르래 뭉치. 두 볼판 사이로 바퀴가 보이고 놋쇠 띠를 둘렀다. 원점이 가운데다 */
  craneBlock({ part, colors }: Workshop) {
    const { cast, blued } = colors.foes
    part.weather = grime({ soot: [-0.5, 0.3], rust: 0.6, wear: 0.5 })
    part.use(matte(times(cast, 1.15), 0.75, 1.5))
    for (const z of [-0.22, 0.22]) {
      hull(part, [
        { y: -0.34, z, hx: 0.17, hz: 0.06, cut: 0.03 },
        { y: 0.04, z, hx: 0.36, hz: 0.07, cut: 0.03 },
        { y: 0.34, z, hx: 0.2, hz: 0.06, cut: 0.03 },
      ])
    }
    part.use(matte(times(blued, 0.8), 0.5, 1.4))
    hull(part, [
      { y: -0.24, hx: 0.27, hz: 0.12, cut: 0.05 },
      { y: 0.28, hx: 0.27, hz: 0.12, cut: 0.05 },
    ])
    part.use(matte(times(colors.brass, 0.55), 0.6, 1.3))
    hull(part, [
      { y: -0.02, hx: 0.12, hz: 0.36, cut: 0.03 },
      { y: 0.14, hx: 0.12, hz: 0.36, cut: 0.03 },
    ])
  },
  /** 큰 갈고리. 원점이 목이고 아래로 1.2 m, 앞으로 벌어진다. 끝은 갈려 밝다 */
  craneBill({ part, colors }: Workshop) {
    const { cast } = colors.foes
    part.weather = grime({ soot: [-1.2, 0], rust: 0.7, wear: 0.6 })
    part.use(matte(times(cast, 0.95), 0.7, 1.6))
    const bend: readonly (readonly [Point, number])[] = [
      [[0, 0.08, 0], 0.1],
      [[-0.3, -0.46, 0], 0.16],
      [[-0.3, -0.88, 0], 0.2],
      [[0.04, -1.1, 0], 0.21],
      [[0.42, -0.98, 0], 0.17],
      [[0.6, -0.68, 0], 0.12],
    ]
    for (let i = 0; i + 1 < bend.length; i++) {
      const [[from, r0], [to, r1]] = [bend[i], bend[i + 1]]
      beam(part, from, to, r0, r1)
    }
    part.use(cut(colors))
    part.spike([0.58, -0.72, 0], [0.62, -0.28, 0], 0.13, 4, 1.3)
    // 걸림쇠와, 금이 간 굽이
    part.use(matte(times(colors.brass, 0.5), 0.6))
    part.spike([-0.06, -0.24, 0], [0.5, -0.54, 0], 0.06, 4)
    part.use(crackOf(colors))
    for (const z of [-0.2, 0.2]) beam(part, [-0.24, -0.94, z], [0.2, -1.05, z * 1.06], 0.04, 0.015)
  },
  /** 위로 선 사슬 네 고리. 원점이 밑이고 위로 0.9 m다. 맨 위의 것은 끊겨 벌어졌다 */
  craneLinks({ part, colors }: Workshop) {
    part.weather = grime({ rust: 0.7, wear: 0.4 })
    part.use(matte(times(colors.foes.cast, 0.8), 0.65, 1.5))
    for (let i = 0; i < 4; i++) {
      const low = i * 0.22
      const isSide = i % 2 === 1
      const at = (out: number, y: number): Point => (isSide ? [0, y, out] : [out, y, 0])
      for (const side of i === 3 ? [1] : [-1, 1]) {
        beam(part, at(0.09 * side, low + 0.02), at(0.09 * side, low + 0.25), 0.045)
      }
    }
  },

  // ── 네 종에 붙는 지역의 조각 ─────────────────────────
  // 원점이 몸에 붙는 자리이고 +y가 밖이다. 크기 0.4 m 안쪽을 종마다 늘이고 돌려 쓴다
  /** 못골: 이끼 덩이와 축 늘어진 물풀 */
  localMoss({ part, colors, rng }: Workshop) {
    const { moss, reed } = colors.foes
    part.weather = grime({ soot: [-0.2, 0.1], rust: 0.15, wear: 0 })
    const soft = matte(times(moss, 0.9), 0.95)
    vat(
      part,
      7,
      [
        { y: -0.06, rx: 0.2, rz: 0.24, finish: soft },
        { y: 0.05, rx: 0.19, rz: 0.22, finish: soft, tone: 1.15 },
        { y: 0.12, rx: 0.08, rz: 0.1, finish: soft, tone: 1.2 },
      ],
      rng,
    )
    reeds(part, times(moss, 0.75), [
      [[-0.1, 0.04, 0.14], [-0.42, -0.16, 0.3], 0.05],
      [[-0.12, 0.04, -0.02], [-0.5, -0.12, -0.06], 0.055],
      [[-0.08, 0.04, -0.15], [-0.36, -0.18, -0.32], 0.05],
    ])
    reeds(part, times(reed, 1.8), [
      [[0.02, 0.08, 0.05], [-0.06, 0.42, 0.12], 0.024],
      [[-0.02, 0.08, -0.05], [-0.16, 0.36, -0.12], 0.024],
    ])
  },
  /** 숯막 숲: 박힌 채 그을린 가지와 위에 쌓인 흰 재 */
  localChar({ part, colors, rng }: Workshop) {
    const { char, ash, bark } = colors.foes
    part.weather = grime({ soot: [-0.1, 0.3], rust: 0.1, wear: 0 })
    vat(
      part,
      7,
      [
        { y: -0.06, rx: 0.19, rz: 0.22, finish: matte(times(char, 1.6), 0.9) },
        { y: 0.04, rx: 0.18, rz: 0.2, finish: matte(times(ash, 1.05), 0.98), tone: 1.2 },
        { y: 0.09, rx: 0.09, rz: 0.1, finish: matte(ash, 0.98), tone: 1.3 },
      ],
      rng,
    )
    part.use(matte(times(bark, 0.9), 0.95))
    for (const [x, z, long] of [
      [-0.06, 0.1, 0.44],
      [-0.1, -0.08, 0.36],
      [0.06, 0.0, 0.26],
    ]) {
      part.spike([x, 0, z], [x * 3.4, long, z * 2.6], 0.06, 4)
    }
  },
  /** 찌끼벌: 녹슨 쇠판과 거기서 흘러내린 기름 */
  localRust({ part, colors }: Workshop) {
    const { crust: rusty, oil } = colors.foes
    part.weather = grime({ soot: [-0.2, 0.05], rust: 0.4, wear: 0.3 })
    part.use(matte(rusty, 0.9, 1.3))
    part.at([-0.02, 0.04, 0.02], [0.4, -0.3, 0.12], () => {
      hull(part, [
        { y: -0.03, hx: 0.2, hz: 0.25, cut: 0.04 },
        { y: 0.05, hx: 0.17, hz: 0.22, cut: 0.04 },
      ])
    })
    part.at([-0.12, 0.1, -0.1], [-0.3, -0.5, -0.2], () => {
      hull(part, [
        { y: -0.03, hx: 0.14, hz: 0.13, cut: 0.05, tone: 1.3 },
        { y: 0.04, hx: 0.12, hz: 0.11, cut: 0.05 },
      ])
    })
    part.use({ color: times(oil, 1.2), rough: 0.24 })
    for (const [z, long] of [
      [0.14, 0.4],
      [-0.02, 0.5],
      [-0.18, 0.32],
    ]) {
      part.spike([-0.1, 0.07, z], [-0.1 - long, -0.12, z * 1.3], 0.065, 4)
    }
  },
  /** 식은 능선: 서리 덮개와 뾰족한 고드름 */
  localRime({ part, colors, rng }: Workshop) {
    const { ice, frost } = colors.foes
    part.weather = grime({ soot: [-0.2, -0.05], rust: 0.1, wear: 0 })
    vat(
      part,
      7,
      [
        { y: -0.06, rx: 0.2, rz: 0.24, finish: matte(frost, 0.8) },
        { y: 0.05, rx: 0.17, rz: 0.2, finish: matte(ice, 0.85), tone: 1.1 },
        { y: 0.1, rx: 0.07, rz: 0.09, finish: matte(ice, 0.85), tone: 1.1 },
      ],
      rng,
    )
    part.use(matte(ice, 0.35))
    for (const [x, z, long] of [
      [-0.05, 0.02, 0.48],
      [-0.09, 0.13, 0.34],
      [-0.07, -0.13, 0.38],
      [0.08, -0.03, 0.26],
    ]) {
      part.spike([x, 0, z], [x * 2.8, long, z * 2.2], 0.06, 4)
    }
  },
  /** 대주조당: 떼어 내지 않은 거푸집의 모서리와 탕구 */
  localMold({ part, colors }: Workshop) {
    const { cast } = colors.foes
    part.weather = grime({ soot: [-0.1, 0.25], rust: 0.45, wear: 0.5 })
    part.use(matte(times(cast, 1.2), 0.75, 1.5))
    hull(part, [
      { y: -0.05, hx: 0.21, hz: 0.26, cut: 0.02 },
      { y: 0.05, hx: 0.21, hz: 0.26, cut: 0.02 },
    ])
    part.use(matte(times(cast, 0.75), 0.7, 1.6))
    beam(part, [-0.17, 0.02, -0.24], [-0.17, 0.02, 0.24], 0.07)
    beam(part, [-0.14, 0.04, 0.2], [0.18, 0.04, 0.2], 0.06)
    hull(part, [
      { y: 0.0, x: 0.03, z: -0.06, hx: 0.07, hz: 0.07, cut: 0.02 },
      { y: 0.28, x: -0.02, z: -0.06, hx: 0.09, hz: 0.09, cut: 0.02 },
    ])
  },
  /** 가라앉은 거리: 굳은 그을음 더미와 부러진 굴뚝 토막 */
  localSoot({ part, colors, rng }: Workshop) {
    const { slag, clay, char } = colors.foes
    part.weather = grime({ soot: [-0.1, 0.35], rust: 0.2, wear: 0.1 })
    const cake = matte(times(slag, 0.7), 0.95)
    vat(
      part,
      7,
      [
        { y: -0.06, rx: 0.21, rz: 0.24, finish: cake },
        { y: 0.05, rx: 0.17, rz: 0.2, finish: matte(times(char, 1.8), 0.95) },
        { y: 0.13, rx: 0.08, rz: 0.1, finish: cake },
      ],
      rng,
    )
    part.at([-0.04, 0.06, 0.04], [0.5, -0.45, 0.2], () => {
      const brick = matte(times(clay, 1.1), 0.95)
      vat(
        part,
        6,
        [
          { y: 0, rx: 0.08, rz: 0.08, finish: brick },
          { y: 0.26, rx: 0.08, rz: 0.08, finish: brick, tone: 1.2 },
          { y: 0.26, rx: 0.11, rz: 0.11, finish: brick, tone: 1.3 },
          { y: 0.34, rx: 0.11, rz: 0.11, finish: matte(times(char, 0.5), 0.95) },
        ],
        rng,
      )
    })
  },
}
