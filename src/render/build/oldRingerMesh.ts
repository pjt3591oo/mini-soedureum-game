// 옛 종지기의 몸(04의 10.8절). 쪼개진 멍에에 짓눌린 거구다. 쇠띠와 밧줄로 덧댄 나무, 금 가고 이 빠진 청동 종 셋,
// 겹겹이 해진 외투, 어깨와 옆구리에 흘러 굳은 쇳물이 큰·중간·작은 덩이로 갈린다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { hull } from './delveFoesMesh.ts'
import { CRACK_WIDTH, crackOf, TINTED, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import { fold, plank } from './nativeFoesMesh.ts'
import type { Finish, PartBuilder, Weather } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'
import { beam, grime, isFull, links, matte, mix, vat, type Workshop } from './regionFoesMesh.ts'

const BACK = -1
const TURN = 2 * Math.PI

const woodOf = (colors: PartPalette, k = 0.42) => matte(times(colors.wood, k), 0.92, 1.45)
const ironOf = (colors: PartPalette, k = 0.85) => matte(times(colors.foes.slag, k), 0.75, 1.5)
const ropeOf = (colors: PartPalette) => matte(mix(colors.foes.log, colors.foes.coat, 0.55), 0.95)

/** 박은 못 머리 */
function nail(part: PartBuilder, at: Point, out: Point, r = 0.035): void {
  if (!isFull(part)) return
  const tip = at.map((v, k) => v + 0.045 * out[k]) as unknown as Point
  part.spike(at, tip, r, 4, 1.3)
}

/** 두 점 사이에 있는 나무를 감싼 네모난 테. `wide`만큼 두껍다 */
function hoop(part: PartBuilder, at: Point, along: Point, r: number, wide: number): void {
  const [a, b] = [-1, 1].map((k) => at.map((v, i) => v + (k * wide * along[i]) / 2))
  beam(part, a as unknown as Point, b as unknown as Point, r)
}

/** 종의 옆모습. `band`는 불거진 띠다 */
const BELL: readonly (readonly [y: number, r: number, kind: 'lip' | 'skin' | 'band'])[] = [
  [-1, 0.475, 'lip'],
  [-0.95, 0.5, 'lip'],
  [-0.84, 0.43, 'skin'],
  [-0.635, 0.352, 'band'],
  [-0.6, 0.376, 'band'],
  [-0.55, 0.36, 'skin'],
  [-0.33, 0.3, 'skin'],
  [-0.2, 0.235, 'skin'],
  [-0.14, 0.1, 'skin'],
]
/** 이 빠진 자리: 각, 반폭, 깊이 */
const CHIPS = [
  [0.75, 0.3, 0.15],
  [3.75, 0.24, 0.1],
  [5.3, 0.17, 0.07],
] as const

/** 띠 밑으로 흘러내린 녹청의 줄. 둘레의 자리마다 길이와 짙기가 다르다 */
function verdigris(patina: readonly [number, number, number]): Weather {
  const worn = grime({ soot: [-0.1, -0.75], rust: 0.3, wear: 0.55 })
  return (at, finish, isEdge) => {
    const { color, tone } = worn(at, finish, isEdge)
    const angle = Math.atan2(at[2], at[0])
    const run = 0.5 + 0.28 * Math.sin(5 * angle + 1) + 0.22 * Math.sin(11 * angle)
    const layer = 0.55 + 0.45 * Math.sin(at[1] * 13)
    const share = Math.max(run * layer - 0.18, 0) * (at[1] < -0.93 ? 0.25 : 1)
    return { color: mix(color, patina, Math.min(0.62 * share, 0.45)), tone }
  }
}

export const OLD_RINGER_SHAPES = {
  /**
   * 굽은 몸통과 겹쳐 걸친 외투. 가슴의 뼈가 원점이다. 어깨 망토, 목을 두른 깃, 허리의 밧줄, 왼어깨에 엎질러져 굳은 쇳물,
   * 멍에를 붙든 가슴의 띠가 붙는다
   */
  ringerCoat({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.75, 0.35], rust: 0.35, wear: 0.2 })
    const { coat, ash, slag } = colors.foes
    const cloth = matte(times(coat, 1.05), 0.95)
    const worn = matte(mix(times(coat, 1.35), ash, 0.12), 0.95)
    // 허리는 잘록하고 등은 멍에 밑에서 솟았다
    fold(
      part,
      12,
      [
        { y: -0.66, x: -0.06, rx: 0.5, rz: 0.6, finish: cloth, groove: 0.12 },
        { y: -0.36, x: -0.02, rx: 0.41, rz: 0.5, finish: cloth, groove: 0.1 },
        { y: 0.02, x: -0.04, rx: 0.5, rz: 0.63, finish: cloth, groove: 0.08 },
        { y: 0.38, x: -0.12, rx: 0.58, rz: 0.76, finish: cloth, groove: 0.06, tone: 1.1 },
        { y: 0.68, x: -0.2, rx: 0.5, rz: 0.7, finish: cloth, groove: 0.05, tone: 1.15 },
        { y: 0.88, x: -0.16, rx: 0.24, rz: 0.38, finish: cloth },
      ],
      rng,
      { shake: 0.05 },
    )
    // 어깨 망토. 앞이 벌어졌고 끝이 찢겼다
    fold(
      part,
      12,
      [
        { y: 0.2, x: -0.14, rx: 0.7, rz: 0.96, finish: worn, groove: 0.16, ragged: 0.36 },
        { y: 0.5, x: -0.14, rx: 0.66, rz: 0.88, finish: worn, groove: 0.1 },
        { y: 0.79, x: -0.12, rx: 0.42, rz: 0.6, finish: worn, tone: 1.2 },
      ],
      rng,
      { arc: [0.62, TURN - 0.5], shake: 0.06, thick: 0.03 },
    )
    // 머리가 파묻힌 깃. 뒤가 높다
    part.use(cloth)
    fold(
      part,
      10,
      [
        { y: 0.42, x: 0.18, rx: 0.34, rz: 0.4, finish: cloth, groove: 0.08 },
        { y: 0.68, x: 0.22, rx: 0.42, rz: 0.45, finish: worn, groove: 0.1, ragged: BACK * 0.12 },
      ],
      rng,
      { arc: [0.35, TURN - 0.35], thick: 0.05 },
    )
    // 왼어깨와 등으로 엎질러진 쇳물
    part.use(matte(times(slag, 0.8), 0.6, 1.3))
    hull(part, [
      { y: 0.38, x: -0.06, z: -0.76, hx: 0.38, hz: 0.29, cut: 0.15 },
      { y: 0.66, x: -0.1, z: -0.7, hx: 0.36, hz: 0.3, cut: 0.15 },
      { y: 0.8, x: -0.12, z: -0.58, hx: 0.24, hz: 0.22, cut: 0.1 },
    ])
    part.use(matte(times(slag, 1.25), 0.5, 1.3))
    part.curtain(rng, {
      ...{ y: 0.66, x: -0.08, z: -0.7, rx: 0.38, rz: 0.31, from: 2.1, to: 6.2 },
      ...{ teeth: 6, drop: [0.32, 0.95], out: 0.07, gap: 0.25 },
    })
    // 오른쪽 옆구리에 굳은 덩이
    part.use(matte(times(slag, 0.7), 0.6, 1.3))
    part.curtain(rng, {
      ...{ y: -0.02, x: -0.04, rx: 0.49, rz: 0.62, from: 1.7, to: 3.3 },
      ...{ teeth: 3, drop: [0.2, 0.5], out: 0.07, gap: 0.3 },
    })
    // 허리에 두 번 감은 밧줄과 늘어진 끝
    part.use(ropeOf(colors))
    for (const [y, tilt] of [
      [-0.41, 0.08],
      [-0.31, -0.06],
    ]) {
      part.at([-0.02, y, 0], [0, tilt, 0], () => {
        hull(part, [
          { y: -0.035, hx: 0.445, hz: 0.54, cut: 0.19, open: true },
          { y: 0.035, hx: 0.445, hz: 0.54, cut: 0.19, open: true },
        ])
      })
    }
    hull(part, [
      { y: -0.45, x: 0.46, z: 0.16, hx: 0.06, hz: 0.09, cut: 0.03 },
      { y: -0.27, x: 0.46, z: 0.16, hx: 0.06, hz: 0.08, cut: 0.03 },
    ])
    beam(part, [0.48, -0.4, 0.13], [0.45, -0.92, 0.08], 0.032, 0.045)
    beam(part, [0.48, -0.4, 0.2], [0.43, -0.76, 0.27], 0.032, 0.045)
    // 멍에를 붙든 가죽 띠. 앞에서 엇갈린다
    part.use(matte(times(colors.leather, 0.35), 0.85, 1.4))
    plank(part, [0.02, 0.84, 0.46], [0.5, 0.2, 0.32], [0.06, 0.022])
    plank(part, [0.5, 0.22, 0.33], [0.42, -0.32, -0.1], [0.06, 0.022])
    plank(part, [0.02, 0.84, -0.4], [0.5, 0.18, -0.28], [0.06, 0.022])
    // 허리에 찬 작은 손종. 울리지 못한 지 오래다
    for (const [z, y] of [[-0.36, -0.66]]) {
      part.use(ironOf(colors, 0.6))
      beam(part, [0.4, -0.36, z + 0.03], [0.41, y + 0.03, z], 0.018)
      const bronze = matte(times(colors.foes.bronze, 0.8), 0.6)
      vat(
        part,
        8,
        [
          { y: y - 0.17, x: 0.41, z, rx: 0.095, rz: 0.095, finish: bronze },
          { y: y - 0.05, x: 0.41, z, rx: 0.06, rz: 0.06, finish: bronze },
          { y: y + 0.04, x: 0.41, z, rx: 0.03, rz: 0.03, finish: bronze },
        ],
        rng,
      )
    }
    part.use(crackOf(colors))
    part.crack(
      [
        [2, 0.42, 0.18],
        [2, 0.24, 0.03],
        [2, 0.02, 0.12],
        [2, -0.22, -0.06],
      ],
      [-1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
  },
  /**
   * 허리 아래의 자락. 골반이 원점이고 앞이 트였다. 뒤로 갈수록 길어 끝이 바닥에 끌린다.
   * 몸보다 늦게 따라오고, 주저앉으면 납작해진다
   */
  ringerHem({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-1.35, -0.35], rust: 0.3, wear: 0.12 })
    const { coat, ash } = colors.foes
    const inner = matte(times(coat, 0.62), 0.95)
    const outer = matte(times(coat, 1.05), 0.95)
    const patch = matte(mix(times(coat, 1.4), ash, 0.16), 0.95)
    fold(
      part,
      16,
      [
        { y: -1.13, x: -0.28, rx: 0.92, rz: 0.88, finish: inner, groove: 0.18, ragged: 0.24 },
        { y: -0.62, x: -0.14, rx: 0.7, rz: 0.76, finish: inner, groove: 0.16 },
        { y: 0.08, x: -0.04, rx: 0.44, rz: 0.54, finish: inner },
      ],
      rng,
      { arc: [0.4, TURN - 0.3], shake: 0.09, thick: 0.03 },
    )
    fold(
      part,
      12,
      [
        { y: -0.66, x: -0.16, rx: 0.79, rz: 0.86, finish: outer, groove: 0.17, ragged: 0.36 },
        { y: -0.28, x: -0.1, rx: 0.63, rz: 0.73, finish: outer, groove: 0.13 },
        { y: 0.14, x: -0.04, rx: 0.48, rz: 0.58, finish: outer, tone: 1.15 },
      ],
      rng,
      { arc: [0.62, TURN - 0.8], shake: 0.08, thick: 0.03 },
    )
    // 덧댄 조각과 꿰맨 끈
    part.use(patch)
    plank(part, [-0.73, -0.2, 0.2], [-0.93, -0.72, 0.26], [0.17, 0.02], { twist: 0.1, taper: 0.85 })
    plank(part, [0.02, -0.16, -0.71], [-0.02, -0.6, -0.87], [0.15, 0.02], {
      ...{ twist: 1.5, taper: 1.15 },
    })
    // 끌리는 뒷자락 두 갈래
    part.use(inner)
    plank(part, [-0.98, -0.95, -0.24], [-1.4, -1.36, -0.34], [0.15, 0.025], { taper: 0.5 })
    plank(part, [-1.0, -0.98, 0.16], [-1.3, -1.38, 0.22], [0.13, 0.025], { taper: 0.4 })
    // 자락을 누르던 쇳조각. 끝에 매달려 있다
    part.use(ironOf(colors, 0.75))
    links(part, [-0.2, -0.05, 0.64], [-0.24, -0.92, 0.93], 6, 0.03, 0.02)
    hull(part, [
      { y: -1.06, x: -0.24, z: 0.94, hx: 0.08, hz: 0.05, cut: 0.02 },
      { y: -0.88, x: -0.24, z: 0.92, hx: 0.05, hz: 0.04, cut: 0.016 },
    ])
  },
  /** 멍에 밑으로 숙인 머리. 두건 위에 그을음이 쌓였고, 얼굴 자리는 흘러 굳은 쇳물이 덮었다 */
  ringerHead({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.3, 0.12], rust: 0.25, wear: 0.15 })
    const { coat, ash, slag } = colors.foes
    const hood = matte(times(coat, 1.3), 0.95)
    const dark = matte(times(coat, 0.25), 0.95)
    fold(
      part,
      12,
      [
        { y: -0.24, x: -0.04, rx: 0.25, rz: 0.27, finish: dark },
        { y: 0.0, x: 0.02, rx: 0.31, rz: 0.29, finish: hood, groove: 0.08 },
        { y: 0.24, x: 0.02, rx: 0.33, rz: 0.29, finish: hood, groove: 0.1, tone: 1.1 },
        { y: 0.44, x: -0.08, rx: 0.23, rz: 0.2, finish: hood, groove: 0.1 },
        { y: 0.52, x: -0.24, rx: 0.1, rz: 0.09, finish: hood },
      ],
      rng,
    )
    // 처진 두건의 꼬리와 앞으로 내민 챙
    part.use(hood)
    beam(part, [-0.2, 0.46, 0], [-0.46, 0.3, 0.06], 0.09, 0.03)
    plank(part, [0.1, 0.42, -0.02], [0.42, 0.24, -0.02], [0.24, 0.03], { taper: 0.8, tone: 1.1 })
    plank(part, [0.24, 0.3, -0.24], [0.27, -0.14, -0.2], [0.09, 0.03], { twist: 0.6 })
    plank(part, [0.24, 0.3, 0.24], [0.27, -0.18, 0.2], [0.09, 0.03], { twist: -0.6 })
    // 두건에 앉은 재
    part.use(matte(times(ash, 0.62), 0.98))
    hull(part, [
      { y: 0.4, x: -0.02, z: 0.03, hx: 0.22, hz: 0.18, cut: 0.09 },
      { y: 0.485, x: -0.05, z: 0.02, hx: 0.13, hz: 0.11, cut: 0.05 },
    ])
    // 얼굴을 덮은 쇳물. 줄기가 턱 아래로 늘어졌다
    part.use(matte(times(slag, 0.55), 0.5, 1.3))
    hull(part, [
      { y: -0.2, x: 0.25, hx: 0.08, hz: 0.11, cut: 0.05 },
      { y: 0.06, x: 0.28, hx: 0.09, hz: 0.17, cut: 0.06 },
      { y: 0.28, x: 0.26, hx: 0.08, hz: 0.18, cut: 0.05 },
    ])
    part.use(matte(times(slag, 0.8), 0.55, 1.4))
    for (const [z, long, r] of [
      [-0.12, 0.36, 0.045],
      [-0.04, 0.62, 0.06],
      [0.05, 0.48, 0.05],
      [0.12, 0.28, 0.042],
    ]) {
      part.spike([0.3, -0.06, z], [0.33, -0.06 - long, z * 1.15], r, 4)
    }
    // 굳은 쇳물이 비스듬히 갈라졌다
    part.use(crackOf(colors))
    beam(part, [0.365, 0.2, -0.13], [0.385, 0.1, -0.02], 0.02, 0.028)
    beam(part, [0.385, 0.1, -0.02], [0.375, 0.03, 0.12], 0.028, 0.016)
  },
  /**
   * 어깨에 멘 멍에. 나무 셋을 잇대고 쇠띠와 밧줄로 묶었다. 오른쪽 끝은 결을 따라 쪼개졌다.
   * 등 뒤로 솟은 틀에 큰 종이 걸리고, 왼쪽 버팀목은 부러져 사슬이 대신 당긴다
   */
  ringerYoke({ part, colors }: Workshop) {
    part.weather = grime({ soot: [1.9, 0.5], rust: 0.55, wear: 0.4 })
    const wood = woodOf(colors)
    const pale = woodOf(colors, 0.62)
    const iron = ironOf(colors)
    part.use(wood)
    beam(part, [-0.14, 0.82, -1.78], [-0.13, 0.86, -1.02], 0.125, 0.155)
    beam(part, [-0.13, 0.87, -1.1], [-0.13, 0.9, 0.1], 0.165, 0.185, 0.92)
    beam(part, [-0.13, 0.9, 0.0], [-0.14, 0.87, 0.98], 0.185, 0.16, 1.06)
    // 쪼개진 끝: 위아래 두 가닥이 벌어졌다
    beam(part, [-0.14, 0.93, 0.86], [-0.1, 0.96, 1.7], 0.085, 0.06, 1.05)
    beam(part, [-0.15, 0.8, 0.86], [-0.17, 0.78, 1.79], 0.09, 0.085, 0.85)
    part.use(pale)
    part.spike([-0.1, 0.96, 1.66], [-0.06, 1.0, 1.9], 0.05, 4)
    part.spike([-0.2, 0.86, 0.96], [-0.24, 0.88, 1.36], 0.035, 3)
    part.spike([0.02, 0.98, 0.5], [0.05, 1.04, 0.92], 0.03, 3)
    // 뒤로 솟은 틀
    part.use(wood)
    beam(part, [-0.16, 0.76, 0.56], [-1.24, 1.98, 0.54], 0.11, 0.09)
    beam(part, [-0.16, 0.76, -0.56], [-1.22, 1.95, -0.55], 0.11, 0.09, 0.9)
    beam(part, [-1.24, 1.89, -0.76], [-1.21, 1.87, 0.9], 0.1, 0.12)
    beam(part, [-0.16, 0.92, 0.98], [-0.86, 1.56, 0.58], 0.07, 0.055, 1.1)
    beam(part, [-0.16, 0.92, -1.0], [-0.42, 1.16, -0.84], 0.07, 0.05)
    part.use(pale)
    part.spike([-0.41, 1.15, -0.85], [-0.52, 1.32, -0.76], 0.045, 4)
    part.spike([-1.24, 1.9, -0.74], [-1.28, 1.95, -0.94], 0.065, 4)
    // 목덜미가 닿는 안쪽의 닳은 받침
    part.use(matte(times(colors.leather, 0.4), 0.85, 1.4))
    hull(part, [
      { y: 0.68, x: -0.06, hx: 0.13, hz: 0.3, cut: 0.06 },
      { y: 0.84, x: -0.06, hx: 0.21, hz: 0.38, cut: 0.08 },
    ])
    // 쇠띠와 못
    part.use(iron)
    for (const [z, y, r] of [
      [-1.52, 0.835, 0.165],
      [-0.96, 0.862, 0.19],
      [0.5, 0.885, 0.2],
      [0.94, 0.868, 0.19],
      [1.5, 0.862, 0.165],
    ]) {
      hoop(part, [-0.14, y, z], [0, 0, 1], r, 0.13)
      nail(part, [-0.14 + r, y, z], [1, 0, 0], 0.045)
    }
    hoop(part, [-1.225, 1.88, 0], [0, 0, 1], 0.14, 0.24)
    beam(part, [-1.22, 1.88, 0], [-1.22, 1.72, 0], 0.06, 0.04)
    // 틀의 이음을 덧댄 판
    for (const z of [-0.56, 0.56]) {
      plank(part, [-0.2, 1.0, z], [-0.62, 1.47, z], [0.115, 0.05])
      nail(part, [-0.34, 1.25, z], [0.74, 0.66, 0], 0.045)
    }
    // 종을 거는 갈고리
    for (const z of [-1.5, 1.5]) beam(part, [-0.14, 0.84, z], [-0.14, 0.66, z], 0.05, 0.035)
    // 밧줄을 친친 감은 자리
    part.use(ropeOf(colors))
    for (const [z, tilt] of [
      [-0.75, 0.1],
      [0.7, 0.09],
    ]) {
      hoop(part, [-0.13, 0.88, z], [tilt, 0, 1], 0.2, 0.06)
    }
    beam(part, [0.05, 0.74, -0.6], [0.1, 0.36, -0.66], 0.03, 0.045)
    // 부러진 버팀목 대신 당기는 사슬
    part.use(ironOf(colors, 0.7))
    links(part, [-1.2, 1.84, -0.64], [-0.12, 1.0, -1.5], isFull(part) ? 8 : 4, 0.04, 0.1)
  },
  /**
   * 청동 종. 매단 자리에서 아래로 1 m, 지름 1 m다. 입술의 이가 빠지고 거기서 금이 올라간다. 속은 비어 있다.
   * 띠 밑으로 녹청이 흘렀고 입술만 닳아 밝다
   */
  ringerBell({ part, colors, rng }: Workshop) {
    const { bronze, patina } = colors.foes
    part.weather = verdigris(patina)
    const paint: Record<'lip' | 'skin' | 'band', Finish> = {
      // 매끈한 쇠는 제 색을 거의 잃어 검게 보인다. 녹슨 겉이라 거칠게 두어 청동의 색을 남긴다
      lip: matte(times(bronze, 2.1), 0.68, 1.3),
      skin: matte(times(bronze, 1.6), 0.74),
      band: matte(mix(times(bronze, 1.1), patina, 0.3), 0.76),
    }
    const sides = part.detail === 'full' ? 16 : part.detail === 'trace' ? 12 : 8
    const shown =
      part.detail === 'shell' ? BELL.filter((_, i) => i === 1 || i === 4 || i > 5) : BELL
    const at = (r: number, y: number, i: number): Point => {
      const angle = ((i % sides) / sides) * TURN
      let up = 0
      if (y < -0.9) {
        for (const [middle, half, deep] of CHIPS) {
          const off = Math.abs(angle - middle) / half
          if (off < 1) up = Math.max(up, deep * (1 - off * off) * (y < -0.98 ? 1 : 0.72))
        }
      }
      return [r * Math.cos(angle), y + up, r * Math.sin(angle)]
    }
    const base = part.detail === 'shell' ? [[-1, 0.475, 'lip'] as const, ...shown] : shown
    for (let k = 0; k + 1 < base.length; k++) {
      const [[y0, r0, kind], [y1, r1]] = [base[k], base[k + 1]]
      part.use(paint[kind])
      for (let i = 0; i < sides; i++) {
        const quad = [at(r0, y0, i), at(r1, y1, i), at(r1, y1, i + 1), at(r0, y0, i + 1)]
        part.face(quad, 0.94 + 0.12 * ((i * 7 + k * 3) % 5) * 0.25)
      }
    }
    const [top, topR] = BELL[BELL.length - 1]
    part.face(Array.from({ length: sides }, (_, i) => at(topR, top, i)).reverse(), 1)
    // 빈 속
    part.use(matte(times(bronze, 0.12), 0.95))
    if (part.detail === 'shell') {
      part.face(
        Array.from({ length: sides }, (_, i) => at(0.475, -1, i)),
        0.4,
      )
    } else {
      for (let i = 0; i < sides; i++) {
        const lip = [at(0.475, -1, i), at(0.475, -1, i + 1)]
        const deep = [at(0.3, -0.62, i), at(0.3, -0.62, i + 1)]
        part.face([lip[0], lip[1], deep[1], deep[0]], 0.7)
      }
      part.face(
        Array.from({ length: sides }, (_, i) => at(0.3, -0.62, i)),
        0.3,
      )
    }
    // 꼭지의 고리와 걸쇠
    part.use(paint.band)
    for (const z of [-0.075, 0.075]) beam(part, [0, -0.16, z], [0, -0.03, z * 0.5], 0.032)
    part.use(ironOf(colors, 0.75))
    beam(part, [0, -0.06, 0], [0, 0.05, 0], 0.036)
    // 이 빠진 자리에서 타고 오른 금
    part.use(crackOf(colors))
    const side = (angle: number, y: number): Point => [2 * Math.cos(angle), y, 2 * Math.sin(angle)]
    const crackAt = (angle: number, path: readonly (readonly [y: number, turn: number])[]) =>
      part.crack(
        path.map(([y, turn]) => {
          const [x, , z] = side(angle, 0)
          return [x - turn * Math.sin(angle), y, z + turn * Math.cos(angle)]
        }),
        [-Math.cos(angle), 0, -Math.sin(angle)],
        0.05,
        rng,
      )
    crackAt(0.75, [
      [-0.8, 0],
      [-0.66, 0.07],
      [-0.52, -0.03],
      [-0.3, 0.05],
    ])
    crackAt(0.95, [
      [-0.68, -0.02],
      [-0.56, 0.1],
    ])
    crackAt(2.7, [
      [-0.9, 0.04],
      [-0.74, -0.05],
      [-0.56, 0.03],
      [-0.4, -0.04],
    ])
    crackAt(4.7, [
      [-0.86, -0.05],
      [-0.68, 0.04],
      [-0.44, -0.02],
    ])
  },
  /** 종 안의 추. 종을 매단 자리가 원점이고 끝이 입술 아래로 조금 나온다 */
  ringerClapper({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, -0.95], rust: 0.6, wear: 0.5 })
    part.use(ironOf(colors, 0.7))
    beam(part, [0, -0.5, 0], [0, -0.92, 0], 0.035, 0.05)
    const iron = ironOf(colors, 1)
    vat(
      part,
      8,
      [
        { y: -1.07, rx: 0.05, rz: 0.05, finish: iron },
        { y: -1.0, rx: 0.12, rz: 0.12, finish: iron },
        { y: -0.92, rx: 0.115, rz: 0.115, finish: iron, fine: true },
        { y: -0.85, rx: 0.05, rz: 0.05, finish: iron },
      ],
      rng,
    )
  },
  /** 종을 치던 메이자 지팡이. 쥔 자리에서 +y로 1.1 m다. 통나무 머리의 한쪽이 짓이겨져 벌어졌다 */
  ringerMallet({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.5, 1.2], rust: 0.45, wear: 0.5 })
    part.use(woodOf(colors, 0.5))
    hull(part, [
      { y: -0.48, x: 0.02, hx: 0.05, hz: 0.05, cut: 0.02 },
      { y: -0.05, x: -0.015, hx: 0.055, hz: 0.055, cut: 0.02 },
      { y: 0.5, x: 0.02, hx: 0.05, hz: 0.052, cut: 0.02 },
      { y: 1.32, hx: 0.062, hz: 0.062, cut: 0.02 },
    ])
    part.use(ropeOf(colors))
    for (const [y, tilt] of [
      [-0.14, 0.2],
      [-0.02, -0.2],
      [0.1, 0.2],
    ]) {
      hoop(part, [-0.012, y, 0], [tilt, 1, 0], 0.072, 0.07)
    }
    part.at([0, 1.1, 0], [0, Math.PI / 2, 0], () => {
      part.use(woodOf(colors, 0.42))
      hull(part, [
        { y: -0.48, hx: 0.25, hz: 0.24, cut: 0.1 },
        { y: -0.36, hx: 0.205, hz: 0.205, cut: 0.085 },
        { y: 0.38, hx: 0.195, hz: 0.195, cut: 0.08 },
        { y: 0.44, hx: 0.17, hz: 0.17, cut: 0.07 },
      ])
      part.use(ironOf(colors, 0.9))
      for (const [y, r] of [
        [-0.3, 0.232],
        [0.3, 0.222],
      ]) {
        hull(part, [
          { y: y - 0.05, hx: r, hz: r, cut: 0.09 },
          { y: y + 0.05, hx: r, hz: r, cut: 0.09 },
        ])
      }
      // 갈라진 틈에 박은 쐐기
      part.spike([0.17, 0.02, 0.1], [0.29, 0.04, 0.12], 0.05, 4, 1.2)
      part.use(ropeOf(colors))
      hull(part, [
        { y: -0.1, hx: 0.218, hz: 0.218, cut: 0.09, tone: 0.8 },
        { y: 0.1, hx: 0.215, hz: 0.215, cut: 0.09 },
      ])
    })
  },
  /** 뽑아 든 종을 문 사슬. 종에서 손 쪽(+y)으로 1 m고 길이는 뼈가 늘인다 */
  ringerChain({ part, colors }: Workshop) {
    part.weather = grime({ soot: [2, 1], rust: 0.6, wear: 0.5 })
    part.use(ironOf(colors, 0.9))
    const count = isFull(part) ? 12 : 6
    for (let i = 0; i < count; i++) {
      const y = (i + 0.5) / count
      const [a, b] = i % 2 ? [0.105, 0.035] : [0.035, 0.105]
      const half = 0.56 / count
      const loop = (h: number): Point[] => [
        [a, h, -b],
        [a, h, b],
        [-a, h, b],
        [-a, h, -b],
      ]
      const [low, high] = [loop(Math.max(y - half, 0)), loop(Math.min(y + half, 1))]
      for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4
        part.face([low[k], high[k], high[j], low[j]], k % 2 ? 0.85 : 1.15)
      }
      part.face([...high].reverse(), 1)
      part.face(low, 0.8)
    }
  },

  // ── 팔다리. 관절에서 −y로 뻗고 +x가 굽는 안쪽(팔), 무릎(다리)이다 ──────
  /** 해진 소매와 굵은 위팔 0.72 m */
  ringerUpper({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.8, -0.1], rust: 0.3, wear: 0.2 })
    const { coat, ash } = colors.foes
    part.use(matte(mix(times(coat, 1.25), ash, 0.1), 0.92))
    hull(part, [
      { y: -0.76, hx: 0.1, hz: 0.1, cut: 0.045 },
      { y: -0.52, x: 0.02, hx: 0.135, hz: 0.13, cut: 0.055 },
      { y: -0.3, x: 0.02, hx: 0.15, hz: 0.145, cut: 0.06 },
    ])
    const sleeve = matte(times(coat, 1.15), 0.95)
    fold(
      part,
      10,
      [
        { y: -0.44, rx: 0.215, rz: 0.21, finish: sleeve, groove: 0.2, ragged: 0.15 },
        { y: -0.12, rx: 0.2, rz: 0.2, finish: sleeve, groove: 0.1 },
        { y: 0.12, rx: 0.13, rz: 0.13, finish: sleeve, tone: 1.15 },
      ],
      rng,
      { shake: 0.08 },
    )
  },
  /** 마디진 아래팔 0.74 m와 큰 손. 손목에 끊긴 쇠고랑이 남았다 */
  ringerLower({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-1.0, -0.2], rust: 0.35, wear: 0.35 })
    const { coat, ash, slag } = colors.foes
    const hide = matte(mix(times(coat, 1.3), ash, 0.16), 0.9, 1.2)
    part.use(hide)
    hull(part, [
      { y: -0.76, hx: 0.085, hz: 0.095, cut: 0.04 },
      { y: -0.52, x: -0.005, hx: 0.105, hz: 0.11, cut: 0.045 },
      { y: -0.2, x: -0.025, hx: 0.15, hz: 0.145, cut: 0.06 },
      { y: 0.08, x: -0.01, hx: 0.105, hz: 0.11, cut: 0.045 },
    ])
    // 튀어나온 팔꿈치에 엉겨 굳은 쇳물
    part.use(matte(times(slag, 0.8), 0.6, 1.4))
    part.spike([-0.08, -0.1, 0], [-0.24, 0.08, 0.01], 0.1, 5)
    hull(part, [
      { y: -0.4, x: -0.1, z: 0.03, hx: 0.05, hz: 0.07, cut: 0.03 },
      { y: -0.08, x: -0.12, z: 0.02, hx: 0.075, hz: 0.11, cut: 0.045 },
    ])
    // 쇠고랑
    part.use(ironOf(colors))
    hoop(part, [0, -0.64, 0], [0, 1, 0], 0.135, 0.1)
    beam(part, [0.02, -0.64, 0.14], [0.05, -0.92, 0.2], 0.03, 0.022)
    // 손등과 마디
    part.use(hide)
    hull(part, [
      { y: -0.92, x: 0.0, hx: 0.075, hz: 0.14, cut: 0.045 },
      { y: -0.79, x: -0.01, hx: 0.09, hz: 0.135, cut: 0.045 },
      { y: -0.71, hx: 0.075, hz: 0.09, cut: 0.03 },
    ])
    const wide = isFull(part) ? [-0.092, 0, 0.092] : [-0.07, 0.07]
    const thick = isFull(part) ? 0.041 : 0.063
    for (const z of wide) {
      hull(part, [
        { y: -0.97, x: 0.02, z, hx: 0.055, hz: thick, cut: 0.02, tone: 0.85 },
        { y: -0.87, x: 0.015, z, hx: 0.062, hz: thick, cut: 0.02, tone: 1.15 },
      ])
      // 말아 쥔 끝마디
      beam(part, [0.055, -0.935, z], [0.14, -0.82, z * 0.92], thick * 0.95, thick * 0.8)
    }
    beam(part, [0.03, -0.76, 0.11], [0.14, -0.86, 0.05], 0.042, 0.034)
  },
  /** 밧줄로 동여맨 넓적다리 0.76 m. 매질의 색을 받는다 */
  ringerThigh({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -0.8, hx: 0.125, hz: 0.12, cut: 0.05, tone: 0.6 },
      { y: -0.5, x: 0.02, hx: 0.17, hz: 0.16, cut: 0.065, tone: 0.75 },
      { y: -0.14, x: 0.01, hx: 0.21, hz: 0.19, cut: 0.08, tone: 0.8 },
      { y: 0.08, hx: 0.15, hz: 0.14, cut: 0.06, tone: 0.7 },
    ])
    for (const [y, tilt] of [
      [-0.44, 0.2],
      [-0.62, -0.18],
    ]) {
      part.at([0.018, y, 0], [0, tilt, 0], () => {
        hull(part, [
          { y: -0.035, hx: 0.175, hz: 0.165, cut: 0.07, tone: 0.4 },
          { y: 0.035, hx: 0.18, hz: 0.17, cut: 0.07, tone: 0.5 },
        ])
      })
    }
  },
  /** 정강이 0.78 m. 헝겊 위로 우그러진 무릎덮개와 정강이판을 덧댔다 */
  ringerShin({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.8, -0.1], rust: 0.6, wear: 0.4 })
    part.use(TINTED)
    hull(part, [
      { y: -0.76, hx: 0.11, hz: 0.11, cut: 0.045, tone: 0.5 },
      { y: -0.3, x: -0.025, hx: 0.15, hz: 0.14, cut: 0.06, tone: 0.75 },
      { y: 0.06, hx: 0.12, hz: 0.115, cut: 0.05, tone: 0.6 },
    ])
    part.use(ironOf(colors, 0.85))
    hull(part, [
      { y: -0.17, x: 0.13, hx: 0.05, hz: 0.09, cut: 0.03 },
      { y: 0.0, x: 0.15, hx: 0.075, hz: 0.145, cut: 0.05 },
      { y: 0.16, x: 0.12, hx: 0.05, hz: 0.1, cut: 0.03 },
    ])
    part.use(ironOf(colors, 0.65))
    hull(part, [
      { y: -0.66, x: 0.1, z: 0.01, hx: 0.04, hz: 0.09, cut: 0.02 },
      { y: -0.2, x: 0.125, z: -0.01, hx: 0.045, hz: 0.125, cut: 0.03 },
    ])
    nail(part, [0.165, -0.28, 0.06], [1, 0, 0])
    nail(part, [0.165, -0.28, -0.07], [1, 0, 0])
  },
  /** 무거운 장화. 발목이 원점이고 바닥이 −0.09다. 쇠 앞코와 두꺼운 밑창, 벌어진 목이 있다 */
  ringerBoot({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.09, 0.3], rust: 0.45, wear: 0.4 })
    const hide = matte(times(colors.leather, 0.38), 0.85, 1.35)
    part.use(ironOf(colors, 0.5))
    hull(part, [
      { y: -0.09, x: 0.1, hx: 0.3, hz: 0.17, cut: 0.08 },
      { y: -0.03, x: 0.1, hx: 0.305, hz: 0.175, cut: 0.08 },
    ])
    part.use(hide)
    hull(part, [
      { y: -0.03, x: 0.09, hx: 0.27, hz: 0.155, cut: 0.075 },
      { y: 0.07, x: 0.04, hx: 0.22, hz: 0.15, cut: 0.07 },
      { y: 0.17, x: -0.03, hx: 0.14, hz: 0.13, cut: 0.055 },
    ])
    fold(
      part,
      8,
      [
        { y: 0.14, x: -0.03, rx: 0.15, rz: 0.145, finish: hide },
        { y: 0.36, x: -0.02, rx: 0.2, rz: 0.19, finish: hide, groove: 0.1, ragged: BACK * 0.06 },
      ],
      rng,
    )
    // 쇠 앞코
    part.use(ironOf(colors, 0.95))
    hull(part, [
      { y: -0.04, x: 0.32, hx: 0.1, hz: 0.165, cut: 0.07 },
      { y: 0.07, x: 0.28, hx: 0.085, hz: 0.14, cut: 0.06 },
    ])
  },
}
