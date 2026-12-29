// 솥지기의 파트 형상(04의 10.2·10.5절). 굽은 등에 지름 2.4 m의 솥을 졌다. 오른손은 국자로 굳었다.
// 거북이나 요리사로 보이지 않게 솥은 입을 위로 벌리고 테와 귀가 뚜렷하며, 몸은 그 무게에 눌린 쇳덩이다.
// 솥은 두드려 이은 무쇠 판이다: 띠와 못머리, 덧댄 판, 넘쳐 굳은 기름, 아래로 갈수록 짙은 그을음.
// 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { hull } from './delveFoesMesh.ts'
import { CRACK_WIDTH, crackOf, crust, plateFace, plateRim, scorched, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'
import { beam, grime, isFull, links, mix } from './regionFoesMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

/** 솥 안의 기름이 앉은 높이와 반경(솥의 좌표). vfx/cauldronKeeper.ts가 여기에 달아오른 겉을 띄운다 */
export const POT_OIL = { y: 1.13, radius: 0.95 }
/** 솥의 바깥 테. 여기서 기름이 넘친다 */
export const POT_LIP = { y: 1.55, radius: 1.12 }

interface Hoop {
  y: number
  r: number
  finish: Finish
  tone?: number
}

/** 물레로 깎은 듯 둥근 그릇. 겉에서 테를 넘어 안으로 잇는다. 네 방향의 끝점은 변의 수가 줄어도 그대로다 */
function drum(part: PartBuilder, sides: number, hoops: readonly Hoop[], tones: readonly number[]) {
  const at = ({ y, r }: Hoop, i: number): Point => {
    const angle = (i / sides) * 2 * Math.PI
    return [r * Math.cos(angle), y, r * Math.sin(angle)]
  }
  for (let k = 0; k + 1 < hoops.length; k++) {
    const [a, b] = [hoops[k], hoops[k + 1]]
    part.use(a.finish)
    for (let i = 0; i < sides; i++) {
      const tone = (a.tone ?? 1) * tones[(i * 5 + k * 3) % tones.length]
      part.face([at(a, i), at(b, i), at(b, i + 1), at(a, i + 1)], tone)
    }
  }
}

/** 두드려 편 무쇠. 모서리가 닳아 빛난다 */
const wrought = ({ shell }: PartPalette, k = 0.5): Finish => ({
  color: times(shell, k),
  rough: 0.5,
  edge: 1.4,
})
/** 기름에 전 가죽 */
const greased = ({ leather, foes }: PartPalette, k = 0.4): Finish => ({
  color: mix(times(leather, k), foes.oil, 0.5),
  rough: 0.42,
  smooth: 0.5,
})
/** 넘쳐서 굳은 기름. 검고 번들거린다 */
const tar = ({ foes }: PartPalette, k = 0.9): Finish => ({
  color: times(foes.oil, k),
  rough: 0.3,
  smooth: 0.7,
})
/** 못머리. 세모뿔이라 하나에 넷이다. 먼 껍데기에는 없다 */
function rivet(part: PartBuilder, at: Point, out: Point, size = 0.035): void {
  if (part.detail === 'shell') return
  const base: Point = [at[0] - 0.01 * out[0], at[1] - 0.01 * out[1], at[2] - 0.01 * out[2]]
  const tip: Point = [
    at[0] + 0.7 * size * out[0],
    at[1] + 0.7 * size * out[1],
    at[2] + 0.7 * size * out[2],
  ]
  part.spike(base, tip, size, 4, 0.8)
}

export const KEEPER_SHAPES = {
  /** 넓은 골반과 두꺼운 허리띠. 양옆에 쇠비늘, 둘레에 흘러 굳은 기름 */
  keeperHips({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.6, 0.2], rust: 0.5, wear: 0.4 })
    part.use(scorched(colors)).cast(
      [
        { y: -0.34, rx: 0.24, rz: 0.36 },
        { y: -0.06, rx: 0.34, rz: 0.48 },
        { y: 0.22, rx: 0.34, rz: 0.46 },
      ],
      rng,
      { sides: 10, lumps: 0.08, openTop: true },
    )
    part.use(tar(colors, 1.3)).curtain(rng, {
      ...{ y: 0.08, rx: 0.34, rz: 0.47, teeth: 8, drop: [0.24, 0.6], out: 0.06, gap: 0.3 },
      ...{ from: 1.5, to: 4.8 },
    })
    // 허리띠와 고리
    part.use(greased(colors, 0.7))
    hull(part, [
      { y: 0.02, hx: 0.38, hz: 0.5, cut: 0.17 },
      { y: 0.19, hx: 0.38, hz: 0.5, cut: 0.17 },
    ])
    part.use(wrought(colors, 0.8))
    for (const [y, z, hy, hz] of [
      [0.0, 0, 0.03, 0.12],
      [0.21, 0, 0.03, 0.12],
      [0.105, -0.12, 0.13, 0.03],
      [0.105, 0.12, 0.13, 0.03],
    ]) {
      part.at([0.4, y, z], [0, 0, 0], () => {
        hull(part, [
          { y: -hy, hx: 0.035, hz, cut: 0.01 },
          { y: hy, hx: 0.035, hz, cut: 0.01 },
        ])
      })
    }
    // 넓적다리 옆의 쇠비늘 두 겹
    for (const side of [1, -1]) {
      for (const [y, long, wide, out] of [
        [-0.14, 0.24, 0.2, 0.0],
        [0.06, 0.2, 0.24, 0.05],
      ]) {
        part.at([0.02, y, side * (0.47 + out)], [0, 0, -0.28 * side], () => {
          part.use(wrought(colors, 0.42))
          hull(part, [
            { y: -long, hx: wide * 0.8, hz: 0.03, cut: 0.02 },
            { y: 0.04, hx: wide, hz: 0.035, cut: 0.02 },
          ])
          part.use(wrought(colors, 0.8))
          for (const x of [-0.6, 0.6]) rivet(part, [x * wide, -0.03, side * 0.035], [0, 0, side])
        })
      }
    }
  },
  /** 눌려 겹친 배. 쇠띠 둘이 터질 듯 조인다 */
  keeperBelly({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.5], rust: 0.45, wear: 0.4 })
    part.use(scorched(colors)).cast(
      [
        { y: -0.14, rx: 0.33, rz: 0.44 },
        { y: 0.08, x: 0.06, rx: 0.4, rz: 0.51, tone: 1.3 },
        { y: 0.34, x: 0.02, rx: 0.34, rz: 0.47 },
      ],
      rng,
      { sides: 10, lumps: 0.07, openTop: true, openBottom: true },
    )
    for (const [y, x, hx, hz] of [
      [0.0, 0.05, 0.41, 0.52],
      [0.2, 0.05, 0.41, 0.52],
    ]) {
      part.use(wrought(colors, 0.5))
      hull(part, [
        { y: y - 0.035, x, hx, hz, cut: 0.19, open: true },
        { y: y + 0.035, x, hx, hz, cut: 0.19, open: true },
      ])
      for (const z of [-0.2, 0.0, 0.2]) rivet(part, [x + hx, y, z], [1, 0, 0], 0.03)
    }
  },
  keeperChest({ part, colors, rng }: Workshop) {
    // 솥의 무게에 눌린 넓은 등. 가슴 뼈가 원점이고 어깨가 y 0.45다
    part.weather = grime({ soot: [-0.3, 0.5], rust: 0.5, wear: 0.4 })
    part.use(scorched(colors)).cast(
      [
        { y: -0.22, rx: 0.33, rz: 0.44 },
        { y: 0.12, rx: 0.37, rz: 0.58 },
        { y: 0.44, rx: 0.34, rz: 0.62 },
      ],
      rng,
      { sides: 11, lumps: 0.06, openTop: true, openBottom: true },
    )
    // 목덜미까지 솟은 등살. 켜가 어깨로 흘러내려 굳었다
    part.use({ ...crust(colors), color: times(colors.shell, 0.62) }).cast(
      [
        { y: 0.32, x: -0.02, rx: 0.38, rz: 0.68 },
        { y: 0.52, x: 0.0, rx: 0.37, rz: 0.62 },
        { y: 0.72, x: 0.05, rx: 0.25, rz: 0.36 },
      ],
      rng,
      { sides: 12, lumps: 0.09, openBottom: true },
    )
    part.curtain(rng, {
      ...{ y: 0.42, rx: 0.36, rz: 0.65, teeth: 10, drop: [0.16, 0.46], out: 0.07, gap: 0.35 },
    })
    // 어깨를 덮은 겹친 쇠판. 오른쪽이 크고 왼쪽은 외피판의 자리다
    for (const [y, x, z, wide, tilt] of [
      [0.36, 0.02, 0.74, 0.25, -0.75],
      [0.5, 0.0, 0.62, 0.29, -0.45],
      [0.4, 0.0, -0.72, 0.22, 0.7],
    ]) {
      part.at([x, y, z], [0, 0, tilt], () => {
        part.use(wrought(colors, 0.46))
        hull(part, [
          { y: -0.02, hx: wide, hz: 0.19, cut: 0.07 },
          { y: 0.06, hx: wide * 0.88, hz: 0.17, cut: 0.07 },
        ])
        part.use(wrought(colors, 0.85))
        for (const side of [-0.6, 0.6]) {
          rivet(part, [side * wide, 0.055, Math.sign(z) * 0.1], [0, 1, 0])
        }
      })
    }
    // 솥을 진 멍에. 목 뒤를 가로지른 통쇠이고 양 끝에 사슬이 걸린다
    part.use(wrought(colors, 0.4))
    beam(part, [-0.12, 0.72, -0.72], [-0.12, 0.72, 0.72], 0.085)
    part.use(wrought(colors, 0.75))
    for (const side of [-1, 1]) {
      part.at([-0.12, 0.72, 0.64 * side], [0, 0, 0], () => {
        hull(part, [
          { y: -0.12, hx: 0.12, hz: 0.05, cut: 0.03 },
          { y: 0.12, hx: 0.12, hz: 0.05, cut: 0.03 },
        ])
      })
      // 멍에에서 가슴을 지나 허리로 가는 멜빵 사슬
      part.use(wrought(colors, 0.62))
      links(part, [0.06, 0.74, 0.4 * side], [0.42, 0.42, 0.33 * side], 3, 0.055)
      links(part, [0.42, 0.42, 0.33 * side], [0.38, -0.24, 0.2 * side], 5, 0.05)
    }
    part.use(crackOf(colors))
    for (const [z, sway] of [
      [-0.13, 0.05],
      [0.12, -0.05],
    ]) {
      part.crack(
        [
          [2, 0.42, z + sway],
          [2, 0.24, z - sway],
          [2, 0.08, z + sway],
          [2, -0.14, z],
        ],
        [-1, 0, 0],
        1.2 * CRACK_WIDTH,
        rng,
      )
    }
  },
  keeperHead({ part, colors, rng }: Workshop) {
    // 솥에 눌려 앞으로 밀려난 작은 머리. 못으로 박은 쇠덮개이고 앞은 세로 이음매뿐이다. 눈도 입도 없다
    part.weather = grime({ soot: [-0.2, 0.25], rust: 0.45, wear: 0.6 })
    part.use(scorched(colors)).cast(
      [
        { y: -0.22, x: -0.1, rx: 0.17, rz: 0.2 },
        { y: 0.06, x: 0.0, rx: 0.2, rz: 0.18 },
      ],
      rng,
      { sides: 8, lumps: 0.05, openTop: true, openBottom: true },
    )
    // 두꺼운 목테
    part.use(wrought(colors, 0.5))
    hull(part, [
      { y: -0.2, x: -0.07, hx: 0.23, hz: 0.26, cut: 0.1 },
      { y: -0.09, x: -0.05, hx: 0.2, hz: 0.23, cut: 0.09 },
    ])
    part.use({ ...crust(colors), color: times(colors.shell, 0.7) })
    hull(part, [
      { y: -0.06, x: 0.06, hx: 0.19, hz: 0.15, cut: 0.06, tone: 0.8 },
      { y: 0.08, x: 0.05, hx: 0.23, hz: 0.19, cut: 0.07 },
      { y: 0.2, x: 0.01, hx: 0.22, hz: 0.19, cut: 0.08 },
      { y: 0.3, x: -0.06, hx: 0.12, hz: 0.12, cut: 0.05 },
    ])
    part.use(wrought(colors, 0.95))
    // 앞의 이음매와 눌러 박은 띠
    hull(part, [
      { y: -0.08, x: 0.25, hx: 0.025, hz: 0.028, cut: 0.008 },
      { y: 0.09, x: 0.285, hx: 0.025, hz: 0.028, cut: 0.008 },
      { y: 0.21, x: 0.225, hx: 0.025, hz: 0.028, cut: 0.008 },
    ])
    for (const z of [-0.11, 0.11]) {
      for (const y of [0.02, 0.15])
        rivet(part, [0.265 - 0.1 * Math.abs(y - 0.08), y, z], [1, 0, 0], 0.026)
    }
    // 정수리에서 한쪽으로 흘러 굳은 쇳물
    part.use(tar(colors, 1.5)).curtain(rng, {
      ...{ y: 0.27, x: -0.02, rx: 0.17, rz: 0.17, from: -2.9, to: 0.5 },
      ...{ teeth: 5, drop: [0.12, 0.34], out: 0.045, gap: 0.4 },
    })
  },
  /** 위팔. 길이 0.68. 눌려 굵어진 어깨에서 팔꿈치로 좁아진다 */
  keeperUpperArm({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.6, 0.1], rust: 0.45, wear: 0.4 })
    part.use(scorched(colors)).cast(
      [
        { y: -0.72, rx: 0.13, rz: 0.13 },
        { y: -0.5, x: 0.02, rx: 0.17, rz: 0.17, tone: 1.4 },
        { y: -0.22, x: 0.0, rx: 0.21, rz: 0.2, tone: 1.2 },
        { y: 0.1, rx: 0.2, rz: 0.2 },
      ],
      rng,
      { sides: 9, lumps: 0.1 },
    )
    part.use({ ...crust(colors), color: times(colors.shell, 0.55) }).curtain(rng, {
      ...{ y: 0.02, rx: 0.19, rz: 0.19, teeth: 5, drop: [0.2, 0.44], out: 0.05, gap: 0.3 },
    })
    part.use(greased(colors, 0.8))
    hull(part, [
      { y: -0.56, x: 0.015, hx: 0.19, hz: 0.19, cut: 0.07 },
      { y: -0.46, x: 0.015, hx: 0.2, hz: 0.2, cut: 0.07 },
    ])
  },
  /** 아래팔. 길이 0.66. 솥귀를 쥐느라 손목이 굵다. 쇠토시에 사슬을 감았다 */
  keeperForearm({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.1, -0.7], rust: 0.5, wear: 0.5 })
    part.use(scorched(colors)).cast(
      [
        { y: -0.68, rx: 0.13, rz: 0.14 },
        { y: -0.3, x: 0.02, rx: 0.2, rz: 0.2 },
        { y: -0.06, rx: 0.16, rz: 0.16, tone: 1.3 },
        { y: 0.08, rx: 0.14, rz: 0.14 },
      ],
      rng,
      { sides: 9, lumps: 0.09 },
    )
    part.use(wrought(colors, 0.45))
    hull(part, [
      { y: -0.62, hx: 0.18, hz: 0.19, cut: 0.07, tone: 0.8 },
      { y: -0.38, x: 0.01, hx: 0.23, hz: 0.23, cut: 0.09 },
      { y: -0.2, x: 0.01, hx: 0.235, hz: 0.235, cut: 0.09 },
    ])
    part.use(wrought(colors, 0.8))
    hull(part, [
      { y: -0.23, x: 0.01, hx: 0.255, hz: 0.255, cut: 0.1, open: true },
      { y: -0.17, x: 0.01, hx: 0.255, hz: 0.255, cut: 0.1 },
    ])
    for (const side of [-1, 1]) {
      for (const y of [-0.5, -0.32]) {
        rivet(part, [0.02, y, side * (y < -0.4 ? 0.212 : 0.232)], [0, 0, side])
        rivet(part, [side * (y < -0.4 ? 0.205 : 0.235), y, 0], [side, 0, 0])
      }
    }
    // 팔꿈치의 뭉툭한 쇠혹
    part.spike([-0.08, 0.0, 0], [-0.26, 0.08, 0], 0.1, 5)
  },
  /** 굵은 손. 손가락 넷이 솥귀를 쥔 채 굽어 굳었다. 길이 0.4 */
  keeperHand({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.1, -0.4], rust: 0.4, wear: 0.6 })
    part.use(scorched(colors)).cast(
      [
        { y: -0.2, rx: 0.1, rz: 0.19, tone: 1.4 },
        { y: -0.08, rx: 0.125, rz: 0.18 },
        { y: 0.06, rx: 0.13, rz: 0.13 },
      ],
      rng,
      { sides: 8, lumps: 0.1, openTop: true },
    )
    part.use({ ...crust(colors), color: times(colors.shell, 0.4) })
    ;[-0.135, -0.045, 0.045, 0.135].forEach((z, i) => {
      const long = [0.15, 0.18, 0.17, 0.13][i]
      const knee: Point = [0.03, -0.17 - long, z * 1.08]
      beam(part, [-0.02, -0.15, z], knee, 0.052, 0.048)
      beam(part, knee, [0.13, -0.2 - long - 0.03, z], 0.05, 0.036)
    })
    beam(part, [0.06, -0.04, 0.1], [0.19, -0.2, 0.06], 0.055, 0.04)
  },
  /** 짧고 굵은 넓적다리. 길이 0.62 */
  keeperThigh({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.0, -0.7], rust: 0.45, wear: 0.4 })
    part.use(scorched(colors)).cast(
      [
        { y: -0.66, rx: 0.17, rz: 0.17 },
        { y: -0.36, x: 0.02, rx: 0.23, rz: 0.22, tone: 1.3 },
        { y: 0.08, rx: 0.25, rz: 0.25 },
      ],
      rng,
      { sides: 9, lumps: 0.09, openTop: true },
    )
    part.use(tar(colors, 1.4)).curtain(rng, {
      ...{ y: -0.1, x: 0.01, rx: 0.225, rz: 0.215, teeth: 5, drop: [0.16, 0.38], out: 0.045 },
      gap: 0.35,
    })
    // 무릎을 덮은 뭉툭한 쇠
    part.use(wrought(colors, 0.5))
    part.at([0.12, -0.6, 0], [0, 0.1, 0], () => {
      hull(part, [
        { y: -0.13, hx: 0.08, hz: 0.12, cut: 0.05 },
        { y: 0.02, x: 0.03, hx: 0.11, hz: 0.16, cut: 0.06 },
        { y: 0.15, hx: 0.08, hz: 0.12, cut: 0.05 },
      ])
    })
  },
  /** 기둥 같은 정강이. 길이 0.55. 쇠테 둘을 둘렀다 */
  keeperShin({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.0, -0.5], rust: 0.5, wear: 0.4 })
    part.use(scorched(colors)).cast(
      [
        { y: -0.54, rx: 0.17, rz: 0.17 },
        { y: -0.24, x: -0.02, rx: 0.2, rz: 0.19, tone: 1.3 },
        { y: 0.06, rx: 0.16, rz: 0.16 },
      ],
      rng,
      { sides: 9, lumps: 0.08, openBottom: true },
    )
    for (const [y, half] of [
      [-0.4, 0.205],
      [-0.16, 0.215],
    ]) {
      part.use(wrought(colors, 0.5))
      hull(part, [
        { y: y - 0.05, x: -0.01, hx: half, hz: half, cut: 0.08 },
        { y: y + 0.05, x: -0.01, hx: half, hz: half, cut: 0.08 },
      ])
      rivet(part, [half - 0.01, y, 0.07], [1, 0, 0])
      rivet(part, [half - 0.01, y, -0.07], [1, 0, 0])
    }
  },
  /** 무게에 눌려 퍼진 쇠발. 발목이 원점이고 바닥이 −0.09다 */
  keeperBoot({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.25], rust: 0.55, wear: 0.5 })
    part.use(wrought(colors, 0.34))
    hull(part, [
      { y: -0.09, x: 0.07, hx: 0.3, hz: 0.21, cut: 0.07 },
      { y: 0.0, x: 0.06, hx: 0.29, hz: 0.2, cut: 0.07 },
      { y: 0.13, x: -0.02, hx: 0.19, hz: 0.17, cut: 0.06 },
    ])
    part.use(wrought(colors, 0.55))
    // 발등을 덮은 겹친 쇠 두 장
    hull(part, [
      { y: -0.09, x: 0.26, hx: 0.15, hz: 0.235, cut: 0.1 },
      { y: 0.0, x: 0.24, hx: 0.14, hz: 0.215, cut: 0.09 },
      { y: 0.05, x: 0.2, hx: 0.08, hz: 0.15, cut: 0.05 },
    ])
    part.at([0.08, 0.08, 0], [0, 0.35, 0], () => {
      hull(part, [
        { y: -0.03, hx: 0.12, hz: 0.19, cut: 0.05 },
        { y: 0.04, hx: 0.1, hz: 0.16, cut: 0.05 },
      ])
    })
  },
  /** 기름에 전 두꺼운 가죽 앞치마. 골반이 원점이고 걸음에 한 박자 늦게 출렁인다. 밑단은 타서 뜯겼다 */
  keeperApron({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.95, -0.1], rust: 0.3, wear: 0.2 })
    const count = 7
    const drop = Array.from({ length: count + 1 }, () => 0.26 * nextFloat(rng))
    const at = (i: number, t: number, back = 0): Point => {
      const u = (2 * i) / count - 1
      const fold = 0.035 * Math.cos(2.5 * Math.PI * u + 0.6) * t
      return [
        0.44 - 0.16 * u * u + 0.07 * t + fold - back,
        0.17 - (0.98 - drop[i]) * t,
        u * (0.4 + 0.06 * t),
      ]
    }
    const rows = part.detail === 'shell' ? [0, 1] : [0, 0.4, 0.75, 1]
    for (let i = 0; i < count; i++) {
      const tone = 0.75 + 0.5 * nextFloat(rng)
      part.use(greased(colors, 0.9))
      for (let row = 0; row + 1 < rows.length; row++) {
        const [up, down] = [rows[row], rows[row + 1]]
        part.face([at(i, down), at(i, up), at(i + 1, up), at(i + 1, down)], tone)
      }
      part.use(scorched(colors))
      part.face([at(i + 1, 1, 0.05), at(i + 1, 0, 0.05), at(i, 0, 0.05), at(i, 1, 0.05)], 0.6)
      part.face([at(i, 1, 0.05), at(i, 1), at(i + 1, 1), at(i + 1, 1, 0.05)], 0.8)
    }
    // 덧대어 꿰맨 가죽 한 장과 흘러내린 기름
    part.use(greased(colors, 1.7))
    part.at([0.505, -0.3, -0.12], [0.1, 0.08, 0.14], () => {
      hull(part, [
        { y: -0.15, hx: 0.02, hz: 0.14, cut: 0.01 },
        { y: 0.15, hx: 0.02, hz: 0.12, cut: 0.01 },
      ])
      for (const y of [-0.11, 0.11])
        for (const z of [-0.09, 0.09]) rivet(part, [0.02, y, z], [1, 0, 0], 0.02)
    })
    part.use(tar(colors, 1.2))
    for (const [z, long] of [
      [0.12, 0.62],
      [0.22, 0.4],
      [0.03, 0.34],
    ]) {
      part.spike([0.47, 0.12, z], [0.53, 0.12 - long, z + 0.02], 0.06, 4)
    }
  },
  /** 솥. 원점이 바닥이고 입이 +y다. 지름 2.4, 높이 1.6 */
  keeperPot({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.05, 1.05], rust: 0.6, wear: 0.45 })
    const sides = part.detail === 'full' ? 16 : part.detail === 'trace' ? 12 : 8
    const tones = Array.from({ length: 11 }, () => 0.72 + 0.5 * nextFloat(rng))
    const iron: Finish = { color: times(colors.shell, 0.4), rough: 0.55 }
    const soot: Finish = { color: times(colors.shell, 0.2), rough: 0.6 }
    const hoop: Finish = { color: times(colors.shell, 0.62), rough: 0.48 }
    const rim: Finish = { color: times(colors.shell, 0.95), rough: 0.46 }
    const inside: Finish = { color: times(colors.shell, 0.1), rough: 0.7 }
    const full: (Hoop & { fine?: boolean })[] = [
      { y: 0, r: 0.3, finish: soot, tone: 0.7 },
      { y: 0.08, r: 0.66, finish: soot, fine: true },
      { y: 0.34, r: 1.0, finish: soot, tone: 1.4 },
      // 배를 조인 띠
      { y: 0.6, r: 1.12, finish: hoop, tone: 0.5, fine: true },
      { y: 0.61, r: 1.175, finish: hoop, fine: true },
      { y: 0.74, r: 1.195, finish: hoop, tone: 0.6 },
      { y: 0.75, r: 1.145, finish: iron, fine: true },
      { y: 1.08, r: 1.12, finish: iron, tone: 0.95 },
      { y: 1.3, r: 1.02, finish: soot, fine: true },
      // 두툼한 테. 위에서 지름 2.4 m의 고리로 읽힌다
      { y: 1.34, r: 1.2, finish: rim, tone: 0.8 },
      { y: 1.5, r: 1.2, finish: rim },
      { y: 1.55, r: 1.12, finish: rim, tone: 1.1 },
      { y: 1.53, r: 0.99, finish: inside, tone: 1.4, fine: true },
      { y: 1.05, r: 0.95, finish: inside, tone: 0.5 },
      { y: 1.0, r: 0.001, finish: inside },
    ]
    const hoops = isFull(part) ? full : full.filter(({ fine }) => !fine)
    part.use(soot).face(
      Array.from({ length: sides }, (_, i): Point => {
        const angle = (i / sides) * 2 * Math.PI
        return [0.3 * Math.cos(angle), 0, 0.3 * Math.sin(angle)]
      }),
      0.6,
    )
    drum(part, sides, hoops, tones)
    const round = (angle: number, r: number, y: number): Point => [
      r * Math.cos(angle),
      y,
      r * Math.sin(angle),
    ]
    if (part.detail !== 'shell') {
      // 띠의 못머리와 세로 이음매
      part.use(rim)
      const count = isFull(part) ? 18 : 9
      for (let i = 0; i < count; i++) {
        const angle = ((i + 0.5) / count) * 2 * Math.PI
        rivet(part, round(angle, 1.18, 0.675), round(angle, 1, 0), 0.045)
      }
      part.use(hoop)
      for (const angle of [0.2, 1.05, 2.2, 3.3, 4.35, 5.5]) {
        beam(part, round(angle, 1.115, 0.76), round(angle, 1.045, 1.26), 0.035, 0.035, 0.8)
      }
      // 덧댄 판 셋
      for (const [angle, y, high, wide, roll] of [
        [2.72, 1.0, 0.15, 0.24, 0.12],
        [-1.05, 0.94, 0.17, 0.2, -0.16],
        [1.62, 0.46, 0.13, 0.22, 0.1],
      ]) {
        const r = y > 0.8 ? 1.11 : 1.06
        const lean = y > 0.8 ? -0.14 : 0.42
        part.at(round(angle, r, y), [angle, lean, roll], () => {
          part.use(wrought(colors, 0.6))
          hull(part, [
            { y: -high, hx: 0.045, hz: wide, cut: 0.02 },
            { y: high, hx: 0.045, hz: wide * 0.92, cut: 0.02 },
          ])
          part.use(rim)
          for (const v of [-0.7, 0.7]) {
            for (const w of [-0.75, 0.75]) rivet(part, [0.045, v * high, w * wide], [1, 0, 0])
          }
        })
      }
    }
    // 테를 문 꺾쇠 셋. 고리의 윤곽을 깬다
    part.use(hoop)
    for (const angle of [0.75, 2.45, 4.9]) {
      part.at(round(angle, 1.11, 1.44), [angle, 0, 0], () => {
        hull(part, [
          { y: -0.16, hx: 0.12, hz: 0.09, cut: 0.03 },
          { y: 0.15, hx: 0.13, hz: 0.09, cut: 0.03 },
        ])
      })
    }
    // 테를 넘어 흐르다 굳은 기름. 앞쪽이 길고, 한 줄기는 띠를 지나 바닥에 맺혔다
    if (part.detail !== 'shell') {
      part.use(tar(colors, 1.25))
      for (const [from, to, teeth, drop] of [
        [-0.55, 0.62, 5, 0.66],
        [2.5, 3.6, 4, 0.92],
        [4.0, 4.7, 3, 0.74],
        [1.75, 2.1, 1, 0.5],
      ]) {
        part.curtain(rng, {
          ...{ y: 1.37, rx: 0.985, rz: 0.985, from, to, teeth },
          ...{ drop: [0.35 * drop, drop], out: 0.17, gap: 0.35 },
        })
      }
      for (const [angle, r, low] of [
        [2.9, 0.8, -0.1],
        [3.4, 0.62, -0.14],
        [0.4, 0.72, -0.06],
        [4.4, 0.84, -0.02],
      ]) {
        part.spike(round(angle, r, 0.18), round(angle, r * 0.98, low), 0.06, 4)
      }
    } else part.spike(round(3.4, 0.62, 0.18), round(3.4, 0.61, -0.14), 0.06, 3)
    // 두 귀. 거기서 멍에로 팽팽한 사슬이 간다
    for (const side of [-1, 1]) {
      part.use(wrought(colors, 0.75))
      for (const [x, y, hx, hy] of [
        [-0.2, 1.1, 0.065, 0.14],
        [0.2, 1.1, 0.065, 0.14],
        [0, 1.22, 0.27, 0.065],
        [0, 0.97, 0.27, 0.045],
      ]) {
        part.at([x, y, 1.22 * side], [0, 0, 0], () => {
          hull(part, [
            { y: -hy, hx, hz: 0.13, cut: 0.025 },
            { y: hy, hx, hz: 0.13, cut: 0.025 },
          ])
        })
      }
      part.use(wrought(colors, 0.55))
      links(part, [0.24, 1.04, 1.27 * side], [1.12, 0.62, 0.68 * side], 7, 0.06, 0.05)
    }
    // 다칠수록 솥에도 금이 간다
    part.use(crackOf(colors))
    for (const turn of [0.5, 2.35, 4.0]) {
      const spot = (y: number, swing: number): Point => round(turn + swing, 2, y)
      part.crack(
        [spot(1.02, 0.1), spot(0.84, -0.04), spot(0.66, 0.05), spot(0.4, -0.06)],
        [-Math.cos(turn), 0, -Math.sin(turn)],
        1.1 * CRACK_WIDTH,
        rng,
      )
    }
  },
  /** 솥의 테에 매단 사슬과 갈고리, 때 전 됫박. 원점에 매달려 −y로 처진다 */
  keeperTackle({ part, colors }: Workshop) {
    part.weather = grime({ soot: [0.1, -0.9], rust: 0.6, wear: 0.4 })
    part.use(wrought(colors, 0.55))
    links(part, [0, 0.04, 0], [0, -0.5, 0], 5, 0.045)
    part.use(wrought(colors, 0.7))
    beam(part, [0, -0.5, 0], [0.09, -0.66, 0], 0.04, 0.035)
    beam(part, [0.09, -0.66, 0], [-0.02, -0.76, 0], 0.036, 0.03)
    part.spike([-0.02, -0.76, 0], [-0.13, -0.64, 0], 0.035, 4)
    part.use(wrought(colors, 0.4))
    part.at([-0.05, -0.36, 0.09], [0, 0.2, 0], () => {
      hull(part, [
        { y: -0.26, hx: 0.08, hz: 0.08, cut: 0.035 },
        { y: -0.02, hx: 0.12, hz: 0.12, cut: 0.05 },
        { y: 0.02, hx: 0.13, hz: 0.13, cut: 0.05, tone: 1.4 },
      ])
    })
  },
  /** 국자로 굳은 오른손. 원점이 손목이고 −y로 뻗으며, 오목한 쪽이 +x다 */
  keeperLadle({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.1, -0.9], rust: 0.55, wear: 0.6 })
    // 손가락이 자루를 쥔 채 녹아 붙었다
    part.use({ ...crust(colors), color: times(colors.shell, 0.45) }).cast(
      [
        { y: -0.38, x: -0.06, rx: 0.085, rz: 0.1 },
        { y: -0.16, x: -0.01, rx: 0.155, rz: 0.165 },
        { y: 0.08, rx: 0.14, rz: 0.14 },
      ],
      rng,
      { sides: 8, lumps: 0.12, openTop: true, openBottom: true },
    )
    if (part.detail !== 'shell') {
      for (const y of [-0.08, -0.16, -0.24]) {
        part.at([0.03, y, 0], [0, 0, 0.2], () => {
          part.loft([
            { y: -0.035, hx: 0.15, hz: 0.165, cut: 0.05 },
            { y: 0.03, hx: 0.15, hz: 0.165, cut: 0.05 },
          ])
        })
      }
    }
    const sides = part.detail === 'full' ? 12 : 8
    const iron: Finish = { color: times(colors.shell, 0.5), rough: 0.5 }
    const rim: Finish = { color: times(colors.shell, 0.95), rough: 0.46 }
    const inside: Finish = { color: times(colors.shell, 0.1), rough: 0.5 }
    const tones = Array.from({ length: 7 }, () => 0.76 + 0.44 * nextFloat(rng))
    // 그릇의 축을 +x로 눕힌다
    part.at([-0.16, -0.62, 0], [0, Math.PI / 2, 0], () => {
      part.use(iron).face(
        Array.from({ length: sides }, (_, i): Point => {
          const angle = (i / sides) * 2 * Math.PI
          return [0.16 * Math.cos(angle), -0.04, 0.16 * Math.sin(angle)]
        }),
      )
      drum(
        part,
        sides,
        [
          { y: -0.04, r: 0.16, finish: iron, tone: 0.7 },
          { y: 0.08, r: 0.33, finish: iron },
          { y: 0.26, r: 0.4, finish: rim },
          { y: 0.33, r: 0.42, finish: rim, tone: 1.1 },
          { y: 0.32, r: 0.33, finish: inside, tone: 1.3 },
          { y: 0.12, r: 0.2, finish: inside, tone: 0.8 },
          { y: 0.1, r: 0.001, finish: inside },
        ],
        tones,
      )
      // 국자에서 흘러 굳은 기름
      part.use(tar(colors, 1.25))
      if (part.detail === 'shell') return
      for (const angle of [0.2, 0.75, -0.5, 2.6]) {
        const [c, s] = [Math.cos(angle), Math.sin(angle)]
        part.spike([0.41 * c, 0.32, 0.41 * s], [0.37 * c, 0.05, 0.37 * s], 0.045, 4)
      }
    })
  },
  /** 외피판. 솥의 배를 감싸게 굽은 쇠껍질. 가운데가 원점이고 겉이 +x다 */
  keeperPlate({ part, colors, rng }: Workshop) {
    const [face, rim] = [
      { ...plateFace(colors), color: times(colors.shell, 0.44) },
      plateRim(colors),
    ]
    const [long, wide] = [0.4, 0.31]
    const rough = Array.from({ length: 12 }, () => nextFloat(rng))
    const columns = 4
    /** 옆으로 넷으로 나눈 세로줄. 아래가 좁고 위아래 끝은 고르지 않게 뜯겼다 */
    const at = (i: number, up: boolean, out: number, inset: number): Point => {
      const across = (2 * i) / columns - 1
      const corner = Math.abs(across) === 1 ? 0.06 : 0
      const y = up
        ? long - corner - inset - 0.05 * rough[i]
        : -long + corner + inset + 0.05 * rough[i + 5]
      const z = across * (wide - inset) * (up ? 1 : 0.86)
      return [out - 1.3 * z * z - 0.35 * y * y, y, z]
    }
    const row = (up: boolean, out: number, inset: number) =>
      Array.from({ length: columns + 1 }, (_, i) => at(i, up, out, inset))
    const loop = (out: number, inset: number) => [
      ...row(true, out, inset),
      ...row(false, out, inset).reverse(),
    ]
    const [back, edge, front] = [loop(-0.05, 0), loop(0.03, 0), loop(0.08, 0.05)]
    const count = back.length
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count
      part.use(rim).face([back[i], back[j], edge[j], edge[i]], 1.2)
      part.use(face).face([edge[i], edge[j], front[j], front[i]], 1.15)
    }
    for (let i = 0; i < columns; i++) {
      const low = count - 1 - i
      part
        .use(face)
        .face([front[i], front[i + 1], front[low - 1], front[low]], 0.9 + 0.2 * rough[i])
      part.use(rim).face([back[low], back[low - 1], back[i + 1], back[i]], 0.5)
    }
    // 못머리 여섯과, 터진 자리에 덧댄 작은 판 하나
    part.use(wrought(colors, 0.95))
    for (const y of [-0.26, 0, 0.27]) {
      for (const z of [-0.21, 0.21]) {
        rivet(part, [0.075 - 1.3 * z * z - 0.35 * y * y, y, z], [1, 0, 0], 0.034)
      }
    }
    part.use(wrought(colors, 0.62))
    part.at([0.07, 0.1, 0.04], [0.06, 0.05, 0.2], () => {
      hull(part, [
        { y: -0.11, hx: 0.03, hz: 0.11, cut: 0.015 },
        { y: 0.1, hx: 0.03, hz: 0.09, cut: 0.015 },
      ])
    })
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
