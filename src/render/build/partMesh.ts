// 인물의 파트 형상(04의 10.3·10.5절). 치수는 m, +x가 앞, +z가 오른쪽이다.
// 팔다리는 관절이 원점이고 아래(−y)로 뻗는다. 적의 겉은 층층이 흘러내려 굳은 주물이다.
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat, type RngState } from '../../shared/rng.ts'
import { TONGUE_SHAPES } from './bellTongueMesh.ts'
import { KEEPER_SHAPES } from './cauldronKeeperMesh.ts'
import { CHAR_SHAPES } from './charMotherMesh.ts'
import { DELVE_BOSS_SHAPES } from './delveBossMesh.ts'
import { DELVE_FOE_SHAPES } from './delveFoesMesh.ts'
import { ELITE_SHAPES } from './eliteMesh.ts'
import {
  CRACK_WIDTH,
  crackOf,
  crust,
  cut,
  scorched,
  TINTED,
  times,
  tintedCrust,
} from './finishes.ts'
import { FOLK_SHAPES, type FolkPaints } from './folkMesh.ts'
import { GEAR_SHAPES } from './gearMesh.ts'
import { BELLOWS_SHAPES } from './greatBellowsMesh.ts'
import { JOB_HOT, JOB_SHAPES } from './jobMesh.ts'
import { LUMP_SHAPES } from './lumpMesh.ts'
import { NATIVE_FOE_SHAPES } from './nativeFoesMesh.ts'
import { NEEDLER_SHAPES } from './needlerMesh.ts'
import { type Detail, type Finish, PartBuilder, type PartMeshData } from './partBuilder.ts'
import { type FoePaints, REGION_FOE_SHAPES } from './regionFoesMesh.ts'
import { STREET_FOE_SHAPES } from './streetFoesMesh.ts'

type Rgb = readonly [r: number, g: number, b: number]

/** 형상이 쓰는 알베도(선형). 값은 materials/palette.ts가 준다 */
export interface PartPalette {
  shell: Rgb
  iron: Rgb
  cloth: Rgb
  leather: Rgb
  ironArm: Rgb
  brass: Rgb
  /** 자루의 나무 */
  wood: Rgb
  /** 마을 사람 */
  folk: FolkPaints
  /** 지역의 새 적 */
  foes: FoePaints
}

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

/** 종메와 굳은 왼팔. 면은 그을려 어둡고 닳은 모서리만 제 빛을 낸다. 밝기가 돌바닥과 같으면 비쳐 보인다 */
const darkIron = ({ ironArm }: PartPalette): Rgb => times(ironArm, 0.42)
const IRON_EDGE = 5.4
const forged = (colors: PartPalette): Finish => ({
  color: darkIron(colors),
  rough: 0.42,
  edge: IRON_EDGE,
})
/** 면마다 밝기가 튀면 종이접기로 보인다. 천은 고르게 두고 주름과 때는 셰이더가 넣는다 */
const linen = ({ cloth: color }: PartPalette): Finish => ({
  color,
  rough: 0.92,
  smooth: 1,
  rust: { color, share: 0, clean: [0.96, 1.04] },
})
/** 기름과 그을음에 전 두꺼운 가죽 */
const hide = ({ leather }: PartPalette): Finish => ({
  color: times(leather, 0.55),
  rough: 0.8,
  smooth: 0.4,
})

/** 각은 앞이 0이고 오른쪽으로 돈다 */
const BACK = Math.PI

/** 지역마다 색이 다른 비틀쇠의 껍데기. 색을 인스턴스에서 받는다 */

const SHAPES = {
  // ── 함께 쓰는 여섯 ─────────────────────────────
  upperArm({ part, rng }: Workshop) {
    part.use(TINTED).cast(
      [
        { y: -0.31, rx: 0.058, rz: 0.058, tone: 0.22 },
        { y: -0.25, rx: 0.07, rz: 0.07 },
        { y: -0.12, rx: 0.085, rz: 0.08 },
        { y: 0.01, rx: 0.088, rz: 0.086 },
        { y: 0.075, rx: 0.052, rz: 0.052 },
      ],
      rng,
      { sides: 7, lumps: 0.1, openTop: true },
    )
  },
  lowerArm({ part, rng }: Workshop) {
    part.use(TINTED).cast(
      [
        { y: -0.285, rx: 0.062, rz: 0.06, tone: 0.8 },
        { y: -0.17, rx: 0.07, rz: 0.066, tone: 0.5 },
        { y: -0.02, x: -0.012, rx: 0.066, rz: 0.062, tone: 0.3 },
        { y: 0.05, x: -0.01, rx: 0.046, rz: 0.044 },
      ],
      rng,
      { sides: 7, lumps: 0.08, openTop: true },
    )
    // 팔꿈치 밑에서 넘쳐 손목 쪽으로 흐르다 굳었다. 담금장이에게는 장갑의 목이다
    part.curtain(rng, {
      y: -0.05,
      x: -0.008,
      rx: 0.066,
      rz: 0.062,
      teeth: 5,
      drop: [0.1, 0.19],
      out: 0.026,
      tone: 1.05,
    })
  },
  hand({ part, rng }: Workshop) {
    // 두툼한 손바닥과 안으로 굽은 손가락 셋. 손은 1.4배로 키웠다
    part.use(TINTED).cast(
      [
        { y: -0.1, x: 0.004, rx: 0.052, rz: 0.08 },
        { y: -0.04, rx: 0.06, rz: 0.084 },
        { y: 0.015, rx: 0.05, rz: 0.058 },
      ],
      rng,
      { sides: 7, lumps: 0.06, openTop: true },
    )
    for (const [z, long] of [
      [-0.055, 0.1],
      [0.0, 0.12],
      [0.055, 0.1],
    ]) {
      part.at([0.012, -0.09, z], [0, -0.55, 0], () => {
        part.loft([
          { y: -long, x: 0.018, hx: 0.018, hz: 0.02 },
          { y: 0.02, hx: 0.03, hz: 0.028, open: true },
        ])
      })
    }
    part.at([0.045, -0.03, 0], [0, -0.8, 0], () => {
      part.loft([
        { y: -0.085, hx: 0.018, hz: 0.022 },
        { y: 0.01, hx: 0.028, hz: 0.03, open: true },
      ])
    })
  },
  thigh({ part, rng }: Workshop) {
    part.use(TINTED).cast(
      [
        { y: -0.42, x: 0.01, rx: 0.07, rz: 0.066, tone: 0.7 },
        { y: -0.26, rx: 0.09, rz: 0.082 },
        { y: -0.08, rx: 0.112, rz: 0.1 },
        { y: 0.08, rx: 0.08, rz: 0.08 },
      ],
      rng,
      { sides: 7, lumps: 0.08, openTop: true },
    )
  },
  shin({ part, rng }: Workshop) {
    part.use(TINTED).cast(
      [
        { y: -0.44, x: -0.012, rx: 0.068, rz: 0.064 },
        { y: -0.24, x: -0.012, rx: 0.076, rz: 0.07 },
        { y: -0.06, x: -0.004, rx: 0.088, rz: 0.08 },
        { y: 0.06, x: 0.014, rx: 0.06, rz: 0.06 },
      ],
      rng,
      { sides: 7, lumps: 0.07, openTop: true, openBottom: true },
    )
    // 무릎을 덮은 덩이
    part.loft([
      { y: -0.09, x: 0.06, hx: 0.045, hz: 0.06 },
      { y: 0.02, x: 0.072, hx: 0.052, hz: 0.07 },
      { y: 0.075, x: 0.05, hx: 0.03, hz: 0.045 },
    ])
    // 무거운 쇠신. 앞이 길어 어느 쪽을 보는지 읽힌다
    part.loft(
      [
        { y: -0.5, x: 0.055, hx: 0.18, hz: 0.1, cut: 0.05, tone: 0.8 },
        { y: -0.455, x: 0.05, hx: 0.18, hz: 0.1, cut: 0.05 },
        { y: -0.38, x: 0.0, hx: 0.105, hz: 0.082, cut: 0.045 },
      ],
      1.05,
    )
  },
  jointCover({ part, colors, rng }: Workshop) {
    part.use(scorched(colors)).cast(
      [
        { y: -0.06, rx: 0.13, rz: 0.17 },
        { y: 0.06, x: 0.01, rx: 0.135, rz: 0.175 },
        { y: 0.21, x: 0.01, rx: 0.15, rz: 0.2 },
      ],
      rng,
      { sides: 9, lumps: 0.06, openTop: true, openBottom: true },
    )
    part.use(crust(colors)).curtain(rng, {
      y: 0.18,
      x: 0.01,
      rx: 0.145,
      rz: 0.19,
      teeth: 6,
      drop: [0.12, 0.24],
      out: 0.03,
    })
  },

  // ── 담금장이 ───────────────────────────────────
  smithHips({ part, colors, rng }: Workshop) {
    // 저고리 자락이 허리띠 밑으로 나왔다
    part.use(linen(colors)).curtain(rng, {
      y: 0.05,
      rx: 0.15,
      rz: 0.185,
      from: 0.75 * BACK,
      to: 1.25 * BACK,
      teeth: 3,
      drop: [0.2, 0.27],
      out: 0.045,
      gap: 0.6,
      tone: 0.38,
    })
    part.use(hide(colors)).cast(
      [
        { y: -0.17, x: -0.01, rx: 0.15, rz: 0.19, tone: 0.7 },
        { y: 0.06, rx: 0.14, rz: 0.18 },
      ],
      rng,
      { sides: 10, lumps: 0.02, openTop: true },
    )
    // 넓은 허리띠. 등 뒤에서 끈을 묶었다
    part.loft(
      [
        { y: 0.035, hx: 0.165, hz: 0.205 },
        { y: 0.13, hx: 0.165, hz: 0.205 },
      ],
      0.8,
    )
    slab(part, [-0.18, 0.08, 0.0], [0, 0, 0.1], [0.05, 0.1, 0.12], 2)
    slab(part, [-0.195, -0.09, 0.045], [0, 0.12, 0.2], [0.03, 0.27, 0.05], 1.7)
    slab(part, [-0.195, -0.06, -0.05], [0, 0.12, -0.25], [0.03, 0.21, 0.05], 1.5)
    // 허리에 찬 집게와 주머니
    part.use(forged(colors))
    slab(part, [0.02, -0.11, -0.225], [0, 0.25, 0.1], [0.06, 0.36, 0.05], 1.5)
    part.use(hide(colors))
    slab(part, [-0.04, -0.03, 0.235], [0, 0, -0.1], [0.15, 0.17, 0.08], 1.5)
    part.use({ color: colors.brass, rough: 0.42 })
    slab(part, [0.17, 0.082, 0], [0, 0, 0], [0.04, 0.085, 0.1], 1.1)
  },
  smithSpine({ part, colors, rng }: Workshop) {
    part.use({ ...hide(colors) }).cast(
      [
        { y: -0.02, rx: 0.135, rz: 0.17 },
        { y: 0.09, x: 0.005, rx: 0.145, rz: 0.185 },
        { y: 0.2, rx: 0.145, rz: 0.19 },
      ],
      rng,
      { sides: 10, lumps: 0.03, openTop: true, openBottom: true, tone: 0.95 },
    )
  },
  smithChest({ part, colors, rng }: Workshop) {
    // 두꺼운 가죽 조끼
    part.use(hide(colors)).cast(
      [
        { y: -0.03, rx: 0.145, rz: 0.19 },
        { y: 0.14, x: 0.004, rx: 0.165, rz: 0.225 },
        { y: 0.3, rx: 0.16, rz: 0.25 },
      ],
      rng,
      { sides: 10, lumps: 0.03, openTop: true, openBottom: true, tone: 0.95 },
    )
    // 앞치마의 가슴받이. 테두리를 덧댔다
    slab(part, [0.165, 0.09, 0], [0, -0.06, 0], [0.07, 0.3, 0.29], 1.25)
    // 어깨에 두른 두건 자락. 위에서 볼 때 가장 밝고 넓은 면이다
    part.use(linen(colors)).cast(
      [
        { y: 0.2, x: -0.03, rx: 0.2, rz: 0.29, tone: 0.6 },
        { y: 0.29, x: -0.025, rx: 0.212, rz: 0.31 },
        { y: 0.345, x: -0.018, rx: 0.185, rz: 0.275 },
        // 두건 밑의 그늘. 머리와 어깨가 한 덩이로 뭉치지 않게 가른다
        { y: 0.39, x: -0.012, rx: 0.15, rz: 0.22, tone: 0.16 },
        { y: 0.46, x: -0.004, rx: 0.1, rz: 0.12 },
      ],
      rng,
      { sides: 18, lumps: 0.028, openTop: true, openBottom: true },
    )
    // 등 뒤로 길게 처진 속자락. 그을리고 해졌다
    part.curtain(rng, {
      y: 0.25,
      x: -0.03,
      rx: 0.18,
      rz: 0.25,
      from: 0.62 * BACK,
      to: 1.4 * BACK,
      teeth: 5,
      drop: [0.24, 0.44],
      out: 0.035,
      gap: 0.62,
      tone: 0.42,
    })
    // 어깨를 덮은 겉자락. 아랫단이 잘게 뜯겼다
    part.curtain(rng, {
      y: 0.32,
      x: -0.028,
      rx: 0.195,
      rz: 0.292,
      teeth: 10,
      drop: [0.12, 0.27],
      out: 0.04,
      gap: 0.68,
      tone: 0.84,
    })
    // 메를 걸치는 오른어깨에 덧댄 가죽
    part.use(hide(colors))
    part.at([-0.02, 0.35, 0.255], [0, 0, 0.55], () => {
      part.loft(
        [
          { y: -0.03, hx: 0.12, hz: 0.1 },
          { y: 0.035, hx: 0.1, hz: 0.08 },
        ],
        1.7,
      )
    })
    // 굳은 쇠가 왼어깨를 덮고 자락 위로 흘렀다
    part.use(forged(colors))
    part.at([0, 0.35, -0.24], [0, 0, -0.4], () => {
      part.loft([
        { y: -0.11, hx: 0.135, hz: 0.1 },
        { y: 0.0, hx: 0.145, hz: 0.115 },
        { y: 0.075, hx: 0.09, hz: 0.07 },
      ])
    })
    part.spike([0.06, 0.27, -0.33], [0.075, 0.1, -0.335], 0.05, 4, 2.2)
    part.spike([-0.07, 0.27, -0.33], [-0.09, 0.06, -0.33], 0.055, 4, 1.8)
  },
  smithHead({ part, colors, rng }: Workshop) {
    // 깊은 두건. 뒤가 처지고 정수리에 모가 섰다
    part.use(linen(colors)).cast(
      [
        { y: -0.03, x: -0.012, rx: 0.11, rz: 0.115, tone: 0.3 },
        { y: 0.06, x: -0.016, rx: 0.142, rz: 0.14, tone: 0.62 },
        { y: 0.14, x: -0.02, rx: 0.15, rz: 0.146, tone: 0.9 },
        { y: 0.21, x: -0.028, rx: 0.14, rz: 0.126 },
        { y: 0.265, x: -0.048, rx: 0.106, rz: 0.088 },
        { y: 0.305, x: -0.08, rx: 0.055, rz: 0.042 },
      ],
      rng,
      { sides: 18, lumps: 0.025 },
    )
    // 뒤로 처진 두건의 끝. 얼굴의 반대쪽을 가리킨다
    part.cast(
      [
        { y: 0.0, x: -0.2, rx: 0.035, rz: 0.03, tone: 0.6 },
        { y: 0.1, x: -0.16, rx: 0.075, rz: 0.075, tone: 0.8 },
        { y: 0.21, x: -0.09, rx: 0.08, rz: 0.08 },
      ],
      rng,
      { sides: 10, lumps: 0.03, openTop: true },
    )
    // 그늘진 얼굴 자리, 그 위로 내민 두건의 챙, 보안대
    // 카메라가 위에서 보므로 그늘을 정수리 쪽까지 파 올려야 얼굴의 방향이 선다
    part.use({ color: times(colors.iron, 0.6), rough: 0.8 })
    slab(part, [0.098, 0.12, 0], [0, -0.3, 0], [0.13, 0.27, 0.215], 0.22)
    // 그늘을 두른 두건의 도톰한 테
    part.use(linen(colors))
    slab(part, [0.055, 0.275, 0], [0, -0.35, 0], [0.07, 0.05, 0.2], 1.05)
    for (const side of [-1, 1]) {
      slab(part, [0.09, 0.13, side * 0.118], [0, -0.2, side * 0.12], [0.1, 0.25, 0.034], 0.85)
    }
    part.use({ color: colors.brass, rough: 0.4 })
    slab(part, [0.16, 0.115, 0], [0, -0.2, 0], [0.045, 0.055, 0.17], 1)
  },
  ironUpperArm({ part, colors, rng }: Workshop) {
    part.use(forged(colors)).loft(
      [
        { y: -0.31, hx: 0.072, hz: 0.072 },
        { y: -0.12, hx: 0.094, hz: 0.092 },
        { y: 0.06, hx: 0.08, hz: 0.08, open: true },
      ],
      1,
      0.006,
      rng,
    )
  },
  ironLowerArm({ part, colors, rng }: Workshop) {
    // 굵기 0.17. 층층이 굳은 쇠
    part.use(forged(colors)).loft(
      [
        { y: -0.29, hx: 0.088, hz: 0.086 },
        { y: -0.13, hx: 0.092, hz: 0.09 },
        { y: 0.04, hx: 0.08, hz: 0.078, open: true },
      ],
      1.04,
      0.006,
      rng,
    )
    part.use({ color: times(colors.ironArm, 0.8), rough: 0.44, smooth: 0.3 }).curtain(rng, {
      y: -0.02,
      rx: 0.08,
      rz: 0.078,
      teeth: 5,
      drop: [0.12, 0.22],
      out: 0.028,
    })
  },
  ironHand({ part, colors }: Workshop) {
    part.use(forged(colors)).loft([
      { y: -0.13, x: 0.008, hx: 0.082, hz: 0.1 },
      { y: 0.01, hx: 0.074, hz: 0.08 },
    ])
    part.at([0.045, -0.13, 0], [0, -0.9, 0], () => {
      part.loft([
        { y: -0.1, hx: 0.036, hz: 0.074 },
        { y: 0.01, hx: 0.048, hz: 0.09 },
      ])
    })
  },
  hammerHandle({ part, colors }: Workshop) {
    // 길이 1.35, 굵기 0.13. 손이 쥐는 자리가 원점이고 메머리는 +y에 있다
    part.use({ color: colors.wood, rough: 0.82 })
    part.column(
      [0, 0],
      7,
      [
        { y: -0.24, radius: 0.052 },
        { y: 0.62, radius: 0.048 },
      ],
      1,
    )
    // 손에 닿는 자리에 감은 가죽
    part.use(hide(colors))
    for (const y of [-0.16, -0.08, 0.0, 0.08, 0.16]) ringBand(part, y, y + 0.07, 0.064, 0.9)
    part.use(forged(colors))
    ringBand(part, -0.31, -0.2, 0.082, 3)
    ringBand(part, 0.48, 0.63, 0.08, 1.6)
    // 메머리와 자루의 경계. 식은 쇠 옆에서 네모난 머리가 어디서 시작하는지 알린다
    part.use({ color: colors.brass, rough: 0.4 })
    ringBand(part, 0.52, 0.6, 0.1, 1.5)
  },
  pickHead({ part, colors, rng }: Workshop) {
    // 0.88 × 0.45 × 0.43. 때리는 면은 +x, 반대쪽은 좁아지는 부리다. 자루와 직각이라 T자로 읽힌다
    const smooth = times(colors.ironArm, 0.75)
    const body: Finish = { ...forged(colors), color: smooth, edge: 3.2, glow: 0.33 }
    const face: Finish = { ...forged(colors), color: smooth, edge: 3.2, glow: 0.66 }
    const edge: Finish = { ...forged(colors), glow: 1 }
    part.at([0, 0.84, 0], [0, Math.PI / 2, 0], () => {
      // 이 안에서는 y가 때리는 쪽이다
      part.use(body).loft([
        { y: -0.22, hx: 0.155, hz: 0.145, cut: 0.05 },
        { y: -0.15, hx: 0.205, hz: 0.195, cut: 0.055 },
        { y: 0.18, hx: 0.205, hz: 0.195, cut: 0.055 },
        { y: 0.22, hx: 0.17, hz: 0.16, cut: 0.05, tone: 0.4 },
        { y: 0.25, hx: 0.17, hz: 0.16, cut: 0.05 },
        { y: 0.275, hx: 0.21, hz: 0.2, cut: 0.055 },
      ])
      // 때리는 면. 테두리가 가장 먼저 단다
      part.use({ ...edge, color: times(darkIron(colors), 3.2) }).loft([
        { y: 0.265, hx: 0.225, hz: 0.215, cut: 0.06 },
        { y: 0.35, hx: 0.225, hz: 0.215, cut: 0.06 },
        { y: 0.375, hx: 0.19, hz: 0.18, cut: 0.055 },
      ])
      part.use(face).loft([
        { y: 0.37, hx: 0.185, hz: 0.175, cut: 0.055 },
        { y: 0.385, hx: 0.17, hz: 0.16, cut: 0.05 },
      ])
      // 부리
      part.use(body).loft([
        { y: -0.5, x: 0.06, hx: 0.035, hz: 0.075 },
        { y: -0.36, x: 0.03, hx: 0.09, hz: 0.105 },
        { y: -0.21, hx: 0.15, hz: 0.14 },
      ])
      part.use({ ...edge, color: times(darkIron(colors), 3.2) }).loft([
        { y: -0.52, x: 0.062, hx: 0.022, hz: 0.082, cut: 0.01 },
        { y: -0.475, x: 0.056, hx: 0.05, hz: 0.088, cut: 0.015 },
      ])
      // 몸통의 갈라진 틈. 속에 불씨가 남았다
      part.use(edge)
      for (const side of [1, -1]) {
        part.crack(
          [
            [0.15, -0.16, side],
            [0.03, -0.06, side],
            [-0.04, 0.03, side],
            [-0.15, 0.13, side],
          ],
          [0, 0, -side],
          0.055,
          rng,
        )
        part.crack(
          [
            [side, 0.15, 0.13],
            [side, 0.05, 0.02],
            [side, -0.05, -0.04],
            [side, -0.17, -0.12],
          ],
          [-side, 0, 0],
          0.055,
          rng,
        )
      }
      // 자루를 물린 쐐기
      part.use(forged(colors)).at([-0.215, 0.0, 0], [0, 0, 0], () => {
        part.loft([
          { y: -0.075, hx: 0.05, hz: 0.075 },
          { y: 0.075, hx: 0.05, hz: 0.075 },
        ])
      })
    })
  },
  apron({ part, colors }: Workshop) {
    // 옆구리까지 감싸고 무릎 아래로 내려오는 두꺼운 가죽. 골반 가운데가 원점이다
    const rows = [
      { y: 0.06, rx: 0.165, rz: 0.2, spread: 1.75, fold: 0 },
      { y: -0.14, rx: 0.215, rz: 0.245, spread: 1.7, fold: 0.008 },
      { y: -0.36, rx: 0.25, rz: 0.285, spread: 1.6, fold: 0.018 },
      { y: -0.58, rx: 0.29, rz: 0.32, spread: 1.5, fold: 0.03 },
    ]
    const COLUMNS = 8
    const hem = [0.07, 0.02, 0.0, 0.035, -0.01, 0.025, -0.02, 0.03, 0.09]
    const at = (row: number, column: number, back: number): [number, number, number] => {
      const { y, rx, rz, spread, fold } = rows[row]
      const angle = ((column / COLUMNS) * 2 - 1) * spread
      const r = 1 + (column % 2 === 0 ? -fold : fold) * 4
      const drop = row === rows.length - 1 ? hem[column] : 0
      return [(rx * r - back) * Math.cos(angle), y + drop, (rz * r - back) * Math.sin(angle)]
    }
    const THICK = 0.035
    part.use(hide(colors))
    for (let row = 0; row + 1 < rows.length; row++) {
      for (let c = 0; c < COLUMNS; c++) {
        // 접힌 골은 어둡고 등성이는 닳았다
        const tone = (c % 2 ? 1.25 : 0.92) * (row === 2 ? 0.86 : 1.05)
        part.face(
          [at(row + 1, c, 0), at(row, c, 0), at(row, c + 1, 0), at(row + 1, c + 1, 0)],
          tone,
        )
        part.face(
          [
            at(row + 1, c, THICK),
            at(row + 1, c + 1, THICK),
            at(row, c + 1, THICK),
            at(row, c, THICK),
          ],
          0.5,
        )
      }
    }
    // 두꺼운 끝단과 옆단
    for (let c = 0; c < COLUMNS; c++) {
      part.face([at(3, c, THICK), at(3, c, 0), at(3, c + 1, 0), at(3, c + 1, THICK)], 2.2)
    }
    for (let row = 0; row < 3; row++) {
      part.face([at(row, 0, THICK), at(row, 0, 0), at(row + 1, 0, 0), at(row + 1, 0, THICK)], 2)
      part.face(
        [
          at(row + 1, COLUMNS, THICK),
          at(row + 1, COLUMNS, 0),
          at(row, COLUMNS, 0),
          at(row, COLUMNS, THICK),
        ],
        2,
      )
    }
  },
  rattles({ part, colors }: Workshop) {
    // 자루에 매달린 방울 셋. 매단 자리가 원점이다
    part.use({ color: colors.brass, rough: 0.4 })
    for (const [x, z, drop, size] of [
      [0.03, 0.05, 0.1, 1],
      [-0.05, -0.03, 0.13, 0.9],
      [0.05, -0.06, 0.18, 0.8],
    ]) {
      part.loft([
        { y: -drop - 0.12 * size, x, z, hx: 0.064 * size, hz: 0.064 * size },
        { y: -drop, x: x * 0.6, z: z * 0.6, hx: 0.026 * size, hz: 0.026 * size },
      ])
    }
  },

  // ── 비틀쇠 ────────────────────────────────────
  shamblerHips({ part, rng }: Workshop) {
    part.use(TINTED).cast(
      [
        { y: -0.15, rx: 0.12, rz: 0.15 },
        { y: -0.02, rx: 0.155, rz: 0.195 },
        { y: 0.1, rx: 0.14, rz: 0.18 },
      ],
      rng,
      { sides: 9, lumps: 0.1, openTop: true },
    )
  },
  shamblerChest({ part, colors, rng }: Workshop) {
    // 검게 탄 속살 위로 쇳물이 흘러넘쳤다. 왼어깨가 솟고 오른쪽은 무너져 내려 한쪽으로 기운 삼각형이 된다
    part.use(scorched(colors)).cast(
      [
        { y: -0.05, rx: 0.14, rz: 0.18 },
        { y: 0.12, x: -0.01, rx: 0.17, rz: 0.22 },
        { y: 0.34, x: -0.02, z: -0.04, rx: 0.18, rz: 0.24 },
      ],
      rng,
      { sides: 10, lumps: 0.06, openBottom: true, openTop: true },
    )
    // 배까지 세로로 흘러내린 층. 둥근 배가 드러나지 않게 덮는다
    part.use(tintedCrust(colors)).curtain(rng, {
      y: 0.24,
      z: -0.03,
      rx: 0.19,
      rz: 0.25,
      teeth: 7,
      drop: [0.2, 0.42],
      out: 0.05,
      gap: 0.5,
    })
    part.cast(
      [
        { y: 0.17, z: -0.02, rx: 0.2, rz: 0.26 },
        { y: 0.32, x: -0.01, z: -0.08, rx: 0.21, rz: 0.25 },
        { y: 0.44, x: -0.03, z: -0.14, rx: 0.14, rz: 0.17 },
      ],
      rng,
      { sides: 11, lumps: 0.09, openBottom: true },
    )
    // 솟은 왼어깨. 머리보다 높고, 부러진 탕도가 뿔처럼 남았다
    part.cast(
      [
        { y: -0.02, x: 0.0, z: -0.37, rx: 0.12, rz: 0.1 },
        { y: 0.16, x: 0.0, z: -0.37, rx: 0.2, rz: 0.17 },
        { y: 0.37, x: -0.02, z: -0.33, rx: 0.2, rz: 0.17 },
        { y: 0.54, x: -0.05, z: -0.28, rx: 0.12, rz: 0.11 },
        { y: 0.61, x: -0.06, z: -0.27, rx: 0.05, rz: 0.05 },
      ],
      rng,
      { sides: 10, lumps: 0.13 },
    )
    part.spike([0.0, 0.42, -0.42], [0.06, 0.66, -0.62], 0.085, 5)
    part.spike([-0.1, 0.44, -0.36], [-0.24, 0.72, -0.44], 0.075, 5)
    // 오른어깨는 팔과 한 덩이로 녹아 처졌다
    part.cast(
      [
        { y: -0.04, z: 0.29, rx: 0.09, rz: 0.08 },
        { y: 0.12, z: 0.27, rx: 0.13, rz: 0.11 },
        { y: 0.24, z: 0.19, rx: 0.11, rz: 0.1 },
      ],
      rng,
      { sides: 8, lumps: 0.1 },
    )
    part.use(crackOf(colors))
    part.crack(
      [
        [1, 0.4, 0.1],
        [1, 0.31, 0.02],
        [1, 0.21, 0.08],
        [1, 0.05, 0.0],
      ],
      [-1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
  },
  shamblerHead({ part, colors, rng }: Workshop) {
    // 얼굴도 목도 없다. 가슴 앞으로 길게 흘러내리다 굳은 촛농이다. 공처럼 둥글면 유인원의 머리로 보인다
    part.use(tintedCrust(colors)).cast(
      [
        { y: -0.2, x: 0.07, z: 0.02, rx: 0.045, rz: 0.05, tone: 0.5 },
        { y: -0.04, x: 0.07, z: 0.01, rx: 0.085, rz: 0.1, tone: 0.75 },
        { y: 0.1, x: 0.02, rx: 0.12, rz: 0.13 },
        { y: 0.2, x: -0.07, z: -0.02, rx: 0.08, rz: 0.09 },
      ],
      rng,
      { sides: 9, lumps: 0.1 },
    )
    part.curtain(rng, {
      y: 0.08,
      x: 0.03,
      rx: 0.115,
      rz: 0.125,
      teeth: 5,
      drop: [0.16, 0.36],
      out: 0.03,
      gap: 0.4,
      tone: 0.9,
    })
  },
  shamblerHump({ part, colors, rng }: Workshop) {
    // 등에 굳은 쇳물 혹. 솟은 왼어깨에서 오른쪽 아래로 흘러 비탈이 졌다
    part.use(tintedCrust(colors)).cast(
      [
        { y: -0.2, x: 0.02, z: -0.02, rx: 0.22, rz: 0.27 },
        { y: -0.04, x: -0.01, z: -0.06, rx: 0.25, rz: 0.27 },
        { y: 0.09, x: -0.01, z: -0.13, rx: 0.2, rz: 0.19 },
        { y: 0.18, x: 0.02, z: -0.19, rx: 0.11, rz: 0.11 },
      ],
      rng,
      { sides: 11, lumps: 0.12, openBottom: true },
    )
    // 왼쪽 위에서 한 번 더 넘쳐 앞의 층을 덮었다
    part.curtain(rng, {
      y: 0.12,
      x: 0.0,
      z: -0.12,
      rx: 0.17,
      rz: 0.17,
      teeth: 6,
      drop: [0.16, 0.34],
      out: 0.055,
    })
    part.curtain(rng, {
      y: -0.13,
      x: 0.01,
      z: -0.03,
      rx: 0.22,
      rz: 0.27,
      teeth: 8,
      drop: [0.22, 0.5],
      out: 0.05,
      gap: 0.4,
    })
    part.use(crackOf(colors))
    part.crack(
      [
        [-1, 0.12, -0.18],
        [-1, 0.03, -0.08],
        [-1, -0.03, 0.02],
        [-1, -0.16, 0.1],
      ],
      [1, -0.35, 0],
      CRACK_WIDTH,
      rng,
    )
    part.crack(
      [
        [0.1, 1, -0.04],
        [-0.02, 1, -0.12],
        [-0.13, 1, -0.03],
        [-0.22, 1, -0.1],
      ],
      [0, -1, 0],
      CRACK_WIDTH,
      rng,
    )
    // 거푸집의 탕구. 등 밖으로 길게 삐져나와 부러졌다. 몸 전체가 주물임을 알린다
    for (const [at, turn, radius, long] of [
      [[-0.16, 0.0, 0.1], [0.5, -1.0, 0.5], 0.07, 0.34],
      [[-0.14, 0.08, -0.16], [-0.2, -0.8, -0.1], 0.055, 0.2],
    ] as const) {
      part.at(at, turn, () => {
        part.use(tintedCrust(colors)).column(
          [0, 0],
          6,
          [
            { y: -0.05, radius: radius * 1.5 },
            { y: long * 0.45, radius: radius * 0.85 },
            { y: long, radius },
          ],
          0.8,
        )
      })
    }
    // 튀어 굳은 가시
    part.spike([-0.23, -0.08, 0.02], [-0.42, -0.06, 0.06], 0.06, 5)
  },
  shamblerDrape({ part, rng }: Workshop) {
    // 허리에서 흘러내려 땅에 닿을 듯 굳은 쇳물. 왼쪽과 뒤에만 있어 그 다리를 끈다
    part.use(TINTED)
    part.curtain(rng, {
      y: 0.07,
      rx: 0.14,
      rz: 0.18,
      from: 0.72 * BACK,
      to: 1.62 * BACK,
      teeth: 4,
      drop: [0.46, 0.7],
      out: 0.12,
      gap: 0.55,
    })
    part.curtain(rng, {
      y: 0.1,
      rx: 0.15,
      rz: 0.19,
      teeth: 8,
      drop: [0.13, 0.27],
      out: 0.045,
      tone: 1.15,
    })
  },
  slagForearm({ part, rng }: Workshop) {
    // 왼 아래팔. 흘러내린 쇳물이 손까지 덮어 아래로 갈수록 굵다
    part.use(TINTED).cast(
      [
        { y: -0.32, rx: 0.115, rz: 0.115, tone: 0.5 },
        { y: -0.14, rx: 0.095, rz: 0.095, tone: 0.6 },
        { y: 0.05, rx: 0.06, rz: 0.06 },
      ],
      rng,
      { sides: 8, lumps: 0.12, openTop: true, openBottom: true },
    )
    part.curtain(rng, {
      y: -0.06,
      rx: 0.08,
      rz: 0.08,
      teeth: 6,
      drop: [0.16, 0.34],
      out: 0.045,
      gap: 0.5,
    })
  },
  slagFist({ part, rng }: Workshop) {
    // 손가락이 한 덩이로 엉겨 붙은 주먹. 끝에서 쇳물이 방울져 굳었다
    part.use(TINTED).cast(
      [
        { y: -0.19, rx: 0.07, rz: 0.08, tone: 0.8 },
        { y: -0.1, rx: 0.12, rz: 0.125 },
        { y: 0.0, rx: 0.115, rz: 0.115 },
        { y: 0.06, rx: 0.08, rz: 0.08 },
      ],
      rng,
      { sides: 9, lumps: 0.13 },
    )
    part.spike([0.03, -0.15, 0.05], [0.05, -0.3, 0.06], 0.05, 5, 0.9)
    part.spike([-0.03, -0.15, -0.04], [-0.04, -0.34, -0.05], 0.055, 5, 1)
    part.spike([0.05, -0.13, -0.06], [0.07, -0.25, -0.07], 0.04, 4, 0.8)
  },

  // ── 뚜껑지기 ───────────────────────────────────
  lidbearerHips({ part, rng }: Workshop) {
    part.use(TINTED).cast(
      [
        { y: -0.15, rx: 0.14, rz: 0.18 },
        { y: 0.0, rx: 0.175, rz: 0.22 },
        { y: 0.11, rx: 0.155, rz: 0.2 },
      ],
      rng,
      { sides: 9, lumps: 0.07, openTop: true },
    )
    // 짧고 두꺼운 쇳물 치마
    part.curtain(rng, {
      y: 0.07,
      rx: 0.165,
      rz: 0.21,
      teeth: 8,
      drop: [0.18, 0.32],
      out: 0.05,
      gap: 0.6,
      tone: 1.1,
    })
  },
  lidbearerTorso({ part, colors, rng }: Workshop) {
    // 어깨가 넓은 네모난 덩이. 목이 없다
    part.use(scorched(colors)).cast(
      [
        { y: -0.05, rx: 0.15, rz: 0.19 },
        { y: 0.12, x: -0.01, rx: 0.195, rz: 0.26 },
        { y: 0.32, x: -0.02, rx: 0.205, rz: 0.3 },
      ],
      rng,
      { sides: 11, lumps: 0.05, openTop: true, openBottom: true },
    )
    part.use(tintedCrust(colors)).cast(
      [
        { y: 0.27, x: -0.02, rx: 0.225, rz: 0.315 },
        { y: 0.38, x: -0.02, rx: 0.21, rz: 0.28 },
        { y: 0.47, x: -0.02, rx: 0.12, rz: 0.16 },
      ],
      rng,
      { sides: 11, lumps: 0.07, openBottom: true },
    )
    part.curtain(rng, {
      y: 0.3,
      x: -0.02,
      rx: 0.215,
      rz: 0.3,
      teeth: 9,
      drop: [0.13, 0.28],
      out: 0.045,
    })
    part.curtain(rng, {
      y: 0.12,
      x: -0.01,
      rx: 0.18,
      rz: 0.24,
      teeth: 7,
      drop: [0.12, 0.22],
      out: 0.03,
      tone: 0.85,
    })
    // 등에 남은 탕구
    part.at([-0.2, 0.3, -0.13], [0.2, -1.1, 0], () => {
      part.column(
        [0, 0],
        7,
        [
          { y: -0.05, radius: 0.09 },
          { y: 0.15, radius: 0.075 },
        ],
        0.7,
      )
      part.use(cut(colors)).column(
        [0, 0],
        7,
        [
          { y: 0.145, radius: 0.084 },
          { y: 0.175, radius: 0.074 },
        ],
        1,
      )
    })
    part.use(crackOf(colors))
    part.crack(
      [
        [-1, 0.4, 0.16],
        [-1, 0.28, 0.06],
        [-1, 0.2, 0.1],
        [-1, 0.03, 0.02],
      ],
      [1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
    part.crack(
      [
        [-1, 0.33, -0.2],
        [-1, 0.24, -0.11],
        [-1, 0.13, -0.15],
        [-1, 0.06, -0.09],
      ],
      [1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
    part.crack(
      [
        [1, 0.36, -0.16],
        [1, 0.25, -0.06],
        [1, 0.16, -0.1],
        [1, 0.04, 0.02],
      ],
      [-1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
  },
  lidbearerHead({ part, colors, rng }: Workshop) {
    // 어깨 사이에 묻힌 낮은 머리. 모루처럼 납작하고 앞으로 처마를 내밀었다
    part.use(scorched(colors)).cast(
      [
        { y: -0.06, rx: 0.11, rz: 0.12 },
        { y: 0.12, x: 0.01, rx: 0.12, rz: 0.12 },
      ],
      rng,
      { sides: 8, lumps: 0.05, openTop: true },
    )
    part.use(tintedCrust(colors)).loft(
      [
        { y: 0.09, x: 0.04, hx: 0.19, hz: 0.155 },
        { y: 0.15, x: 0.035, hx: 0.19, hz: 0.155 },
        { y: 0.24, x: 0.0, hx: 0.11, hz: 0.105 },
      ],
      1.05,
      0.012,
      rng,
    )
    part.curtain(rng, {
      y: 0.12,
      x: 0.035,
      rx: 0.165,
      rz: 0.135,
      teeth: 6,
      drop: [0.09, 0.2],
      out: 0.02,
      tone: 0.95,
    })
  },
  crucibleLid({ part, colors, rng }: Workshop) {
    // 지름 1.2, 두께 0.14의 도가니 뚜껑. 가운데가 원점, 앞면이 +x다
    const sides = 16
    const rimTone = Array.from({ length: sides }, () => 0.9 + 0.2 * nextFloat(rng))
    part.at([0, 0, 0], [0, Math.PI / 2, 0], () => {
      const disc = (radius: number, y: number) =>
        Array.from({ length: sides }, (_, i): [number, number, number] => {
          const angle = Math.PI / sides + (i / sides) * 2 * Math.PI
          return [radius * Math.cos(angle), y, radius * Math.sin(angle)]
        })
      // 앞면은 고른 판이다. 굵은 동심 홈 둘과 가운데 돌기만 있어 멀리서도 원판으로 읽힌다
      const plate = { color: times(colors.shell, 0.5), rough: 0.42 }
      const groove = { color: times(colors.shell, 0.05), rough: 0.7 }
      part.use(groove).face(disc(0.52, -0.045), 0.8)
      const rings: [Finish, number, number, number, number][] = [
        [plate, 0.6, 0.03, 0.55, 0.075],
        [plate, 0.55, 0.075, 0.48, 0.075],
        [groove, 0.48, 0.075, 0.47, 0.015],
        [groove, 0.47, 0.015, 0.41, 0.015],
        [groove, 0.41, 0.015, 0.4, 0.05],
        [plate, 0.4, 0.05, 0.28, 0.058],
        [groove, 0.28, 0.058, 0.27, 0.01],
        [groove, 0.27, 0.01, 0.21, 0.01],
        [groove, 0.21, 0.01, 0.2, 0.05],
        [plate, 0.2, 0.05, 0.13, 0.06],
        // 두툼한 옆테와 어두운 뒷면
        [{ ...plate, color: times(colors.shell, 1.1) }, 0.6, -0.03, 0.6, 0.03],
        [groove, 0.52, -0.06, 0.6, -0.03],
        [groove, 0.5, -0.045, 0.52, -0.06],
      ]
      // 윤곽만 쓰는 메시는 앞면의 홈을 새기지 않고 한 장으로 덮는다
      if (part.detail !== 'full') part.face(disc(0.48, 0.075).reverse())
      for (const [finish, r0, y0, r1, y1] of rings) {
        if (part.detail !== 'full' && r0 < 0.5) continue
        part.use(finish)
        band(part, sides, { y: y0, radius: r0 }, { y: y1, radius: r1 }, (side) => rimTone[side])
      }
      part.use({ ...plate, color: times(colors.shell, 0.9) }).column(
        [0, 0],
        8,
        [
          { y: 0.04, radius: 0.13 },
          { y: 0.13, radius: 0.11 },
          { y: 0.18, radius: 0.06 },
        ],
        1.1,
      )
      // 넘쳐흐른 쇳물이 테를 타고 아래로 굳었다. 이 안에서 −x가 위다
      part.use(crust(colors))
      for (const [z, from, long, wide] of [[-0.24, 0.3, 0.24, 0.06]]) {
        part.at([from, 0.05, z], [0, 0, 0], () => {
          part.loft([
            { y: -0.04, x: long * 0.5, hx: long * 0.5, hz: wide },
            { y: 0.035, x: long * 0.55, hx: long * 0.4, hz: wide * 0.6 },
          ])
        })
      }
      // 테의 귀 둘
      part.use({ color: times(colors.shell, 0.8), rough: 0.46, edge: 1.8 })
      for (const side of [-1, 1]) {
        slab(part, [0, 0, side * 0.62], [0, 0, 0], [0.22, 0.1, 0.13], 1)
      }
      // 뒤의 손잡이
      part.use(forged(colors))
      slab(part, [0, -0.09, 0], [0, 0, 0], [0.42, 0.09, 0.08], 1)
    })
  },
  pauldron({ part, colors, rng }: Workshop) {
    // 오른어깨에만 얹힌 덩이. 층이 팔 위로 흘러내렸다
    part.use(tintedCrust(colors))
    part.at([0, 0, 0], [0, 0, 0.35], () => {
      part.cast(
        [
          { y: -0.1, rx: 0.17, rz: 0.14 },
          { y: 0.02, rx: 0.18, rz: 0.15 },
          { y: 0.12, z: -0.03, rx: 0.1, rz: 0.08 },
        ],
        rng,
        { sides: 9, lumps: 0.1 },
      )
      part.curtain(rng, {
        y: -0.02,
        rx: 0.17,
        rz: 0.14,
        teeth: 7,
        drop: [0.14, 0.3],
        out: 0.035,
        tone: 0.92,
      })
    })
    part.spike([-0.04, 0.05, 0.04], [-0.12, 0.27, 0.12], 0.07, 5, 1.1)
  },
  // ── 튐쇠 ─────────────────────────────────────
  // 등뼈가 누워 있어 +y가 앞, −x가 등이다. 위에서 보면 앞이 뾰족한 화살촉이다
  lungerFore({ part, colors, rng }: Workshop) {
    part.use(tintedCrust(colors)).cast(
      [
        { y: -0.3, x: -0.01, rx: 0.17, rz: 0.33 },
        { y: -0.12, x: -0.04, rx: 0.22, rz: 0.36 },
        { y: 0.12, x: -0.04, rx: 0.2, rz: 0.27 },
        { y: 0.32, x: 0.0, rx: 0.14, rz: 0.17 },
        { y: 0.44, x: 0.03, rx: 0.08, rz: 0.1 },
      ],
      rng,
      { sides: 10, lumps: 0.1 },
    )
    // 등에서 흘러 뒤로 굳은 층
    part.curtain(rng, {
      y: 0.1,
      x: -0.03,
      rx: 0.2,
      rz: 0.28,
      teeth: 7,
      drop: [0.16, 0.36],
      out: 0.045,
      tone: 1.05,
    })
    part.use(crackOf(colors))
    for (const path of [
      [
        [-1, 0.3, -0.04],
        [-1, 0.18, -0.12],
        [-1, 0.04, -0.13],
        [-1, -0.1, -0.24],
      ],
      [
        [-1, 0.26, 0.08],
        [-1, 0.1, 0.13],
        [-1, -0.02, 0.22],
        [-1, -0.18, 0.2],
      ],
    ] as const) {
      part.crack(path, [1, 0, 0], CRACK_WIDTH, rng)
    }
  },
  lungerRear({ part, rng }: Workshop) {
    // 엉덩이. 다리와 이어지는 매질색 덩이가 양옆으로 벌어진다
    part.use(TINTED).cast(
      [
        { y: -0.28, x: 0.03, rx: 0.11, rz: 0.2, tone: 0.7 },
        { y: -0.12, x: 0, rx: 0.19, rz: 0.37 },
        { y: 0.06, x: -0.02, rx: 0.19, rz: 0.34 },
        { y: 0.24, x: -0.02, rx: 0.15, rz: 0.27, tone: 0.7 },
      ],
      rng,
      { sides: 9, lumps: 0.1 },
    )
    part.curtain(rng, {
      y: 0.05,
      x: -0.01,
      rx: 0.18,
      rz: 0.34,
      teeth: 7,
      drop: [0.18, 0.36],
      out: 0.05,
      gap: 0.45,
    })
  },
  lungerHead({ part, colors, rng }: Workshop) {
    // 눈도 입도 없는 쐐기. 끝에 0.5 m의 뿔 하나가 앞으로 나 있다
    part.use(tintedCrust(colors)).cast(
      [
        { y: -0.12, rx: 0.09, rz: 0.12, tone: 0.6 },
        { y: 0.02, x: -0.02, rx: 0.12, rz: 0.15 },
        { y: 0.15, x: 0.0, rx: 0.085, rz: 0.11 },
        { y: 0.24, x: 0.02, rx: 0.05, rz: 0.06 },
      ],
      rng,
      { sides: 8, lumps: 0.1 },
    )
    part.curtain(rng, {
      y: 0.05,
      x: -0.01,
      rx: 0.115,
      rz: 0.145,
      teeth: 5,
      drop: [0.1, 0.2],
      out: 0.03,
    })
    part.use(cut(colors)).spike([-0.03, 0.12, 0], [-0.1, 0.62, 0.02], 0.075, 5, 1.05)
  },
  lungerPlate({ part, colors, rng }: Workshop) {
    // 비스듬히 박힌 주물 판. 위쪽 끝이 부러져 뾰족하고 뒤로 누웠다
    part.at([0, 0, 0], [0, 0.62, 0], () => {
      part.use(tintedCrust(colors)).loft(
        [
          { y: -0.05, hx: 0.16, hz: 0.2 },
          { y: 0.0, hx: 0.17, hz: 0.24 },
          { y: 0.055, x: -0.02, hx: 0.13, hz: 0.19 },
        ],
        1,
        0.012,
        rng,
      )
      part.use(cut(colors)).spike([-0.1, 0.0, 0.04], [-0.42, 0.01, 0.07], 0.085, 5, 1)
      part.spike([-0.12, 0.0, -0.1], [-0.3, 0.0, -0.14], 0.06, 4, 0.9)
    })
    part.use(crackOf(colors))
    part.crack(
      [
        [-1, 0.14, -0.13],
        [-1, 0.08, -0.04],
        [-1, 0.09, 0.05],
        [-1, 0.0, 0.14],
      ],
      [1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
  },
  lungerTail({ part, rng }: Workshop) {
    // 끌려 나오다 굳은 쇳물 줄기. 앞치마처럼 골반의 yaw만 따라간다. +x가 앞이고 +y가 위다
    part.use(TINTED).spike([-0.2, 0.06, 0], [-0.78, -0.3, 0.03], 0.1, 6, 0.95)
    part.at([-0.4, -0.04, 0], [0, 0.3, 0], () => {
      part.cast(
        [
          { y: -0.12, rx: 0.045, rz: 0.05 },
          { y: 0, rx: 0.075, rz: 0.085 },
          { y: 0.1, rx: 0.05, rz: 0.06 },
        ],
        rng,
        { sides: 6, lumps: 0.12 },
      )
    })
  },
  /** 등에 멘 쐐기(02의 2.4절). 가운데가 원점이고 넓은 머리가 위다. 받침에 끼운 것을 줄인 모양이다 */
  heldWedge({ part, colors }: Workshop) {
    part.use({ color: times(colors.ironArm, 0.8), rough: 0.42, edge: 2.2 }).loft([
      { y: -0.5, hx: 0.045, hz: 0.075, cut: 0.015 },
      { y: 0.32, hx: 0.095, hz: 0.175, cut: 0.03 },
    ])
    part.use({ color: colors.brass, rough: 0.4, edge: 1.3 }).loft([
      { y: 0.32, hx: 0.12, hz: 0.205, cut: 0.03 },
      { y: 0.46, hx: 0.12, hz: 0.205, cut: 0.03 },
    ])
    // 몸에 묶은 가죽 띠
    part.use(hide(colors)).loft([
      { y: -0.1, hx: 0.09, hz: 0.15, cut: 0.02 },
      { y: -0.02, hx: 0.098, hz: 0.162, cut: 0.02 },
    ])
  },
  // ── 숯어미 ─────────────────────────────────
  ...CHAR_SHAPES,
  ...BELLOWS_SHAPES,
  // ── 쇠침꾼, 덩이쇠, 솥지기 ─────────────────────
  ...NEEDLER_SHAPES,
  ...LUMP_SHAPES,
  ...ELITE_SHAPES,
  ...KEEPER_SHAPES,
  // ── 굴과 들판의 새 적, 모루등과 굴림바퀴 ────────
  ...REGION_FOE_SHAPES,
  ...NATIVE_FOE_SHAPES,
  ...STREET_FOE_SHAPES,
  ...DELVE_FOE_SHAPES,
  ...DELVE_BOSS_SHAPES,
  // ── 종의 혀 ──────────────────────────────────
  ...TONGUE_SHAPES,
  // ── 끼운 장비와 스킬의 물건 ─────────────────────
  ...GEAR_SHAPES,
  // ── 풀무잡이, 사슬꾼, 날벼림이 ─────────────────
  ...JOB_SHAPES,
  // ── 물목 마을 사람들 ──────────────────────────
  ...FOLK_SHAPES,
} as const satisfies Record<string, (workshop: Workshop) => void>

/** 자루를 두른 쇠테나 가죽 */
function ringBand(part: PartBuilder, low: number, high: number, radius: number, tone: number) {
  part.column(
    [0, 0],
    7,
    [
      { y: low, radius: radius * 0.78 },
      { y: low + 0.012, radius },
      { y: high - 0.012, radius },
      { y: high, radius: radius * 0.78 },
    ],
    tone,
  )
}

/** 모서리를 깎은 판. `block`보다 삼각형이 적다 */
function slab(
  part: PartBuilder,
  at: readonly [number, number, number],
  turn: readonly [number, number, number],
  size: readonly [number, number, number],
  tone: number,
): void {
  part.at(at, turn, () => {
    part.loft(
      [
        { y: -size[1] / 2, hx: size[0] / 2, hz: size[2] / 2 },
        { y: size[1] / 2, hx: size[0] / 2, hz: size[2] / 2 },
      ],
      tone,
    )
  })
}

function band(
  part: PartBuilder,
  sides: number,
  from: { y: number; radius: number },
  to: { y: number; radius: number },
  tone: (side: number) => number,
): void {
  const at = ({ y, radius }: typeof from, side: number): [number, number, number] => {
    const angle = Math.PI / sides + (side / sides) * 2 * Math.PI
    return [radius * Math.cos(angle), y, radius * Math.sin(angle)]
  }
  for (let i = 0; i < sides; i++) {
    part.face([at(from, i), at(to, i), at(to, i + 1), at(from, i + 1)], tone(i))
  }
}

export type ShapeId = keyof typeof SHAPES
export const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[]
/** 마을 사람만 쓰는 형상. 적의 윤곽빛을 받지 않아 밑그림에 그리지 않는다 */
export const isFolkShape = (shape: ShapeId): boolean => Object.hasOwn(FOLK_SHAPES, shape)

/** 열색으로 다는 무기의 끝 */
export const isHotShape = (shape: ShapeId): boolean =>
  shape === 'pickHead' || JOB_HOT.includes(shape)

/** 허리에서 0.2 m에 걸쳐 매질 몸색이 상체색으로 바뀐다(04의 11.2절) */
const waistMask = ([, y]: readonly [number, number, number]) =>
  Math.min(Math.max((0.15 - y) / 0.2, 0), 1)

export function buildPartMesh(
  shape: ShapeId,
  colors: PartPalette,
  detail: Detail = 'full',
): PartMeshData {
  const part = new PartBuilder(detail)
  SHAPES[shape]({ part, rng: createRng(hash('partMesh', shape)), colors })
  return part.buildPart(shape === 'jointCover' ? waistMask : undefined)
}
