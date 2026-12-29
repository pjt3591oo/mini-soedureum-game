// 인물의 파트 형상(04의 10.3·10.5절). 치수는 m, +x가 앞, +z가 오른쪽이다.
// 팔다리는 관절이 원점이고 아래(−y)로 뻗는다. 적의 겉은 층층이 흘러내려 굳은 주물이다.
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat, type RngState } from '../../shared/rng.ts'
import { TONGUE_SHAPES } from './bellTongueMesh.ts'
import { BODY_SHAPES } from './bodyMesh.ts'
import { KEEPER_SHAPES } from './cauldronKeeperMesh.ts'
import { CHAR_SHAPES } from './charMotherMesh.ts'
import { COMMON_FOE_SHAPES } from './commonFoesMesh.ts'
import { DELVE_BOSS_SHAPES } from './delveBossMesh.ts'
import { DELVE_FOE_SHAPES } from './delveFoesMesh.ts'
import { ELITE_SHAPES } from './eliteMesh.ts'
import { crust, scorched, TINTED, times } from './finishes.ts'
import { FOE_LIMB_SHAPES } from './foeLimbs.ts'
import { FOLK_SHAPES, type FolkPaints } from './folkMesh.ts'
import { GEAR_SHAPES } from './gearMesh.ts'
import { BELLOWS_SHAPES } from './greatBellowsMesh.ts'
import { JOB_HOT, JOB_SHAPES } from './jobMesh.ts'
import { LUMP_SHAPES } from './lumpMesh.ts'
import { NATIVE_FOE_SHAPES } from './nativeFoesMesh.ts'
import { NEEDLER_SHAPES } from './needlerMesh.ts'
import { OLD_RINGER_SHAPES } from './oldRingerMesh.ts'
import { OUTFIT_SHAPES } from './outfitMesh.ts'
import { type Detail, type Finish, PartBuilder, type PartMeshData } from './partBuilder.ts'
import { REGION_BEAST_SHAPES } from './regionBeastsMesh.ts'
import { type FoePaints, REGION_FOE_SHAPES } from './regionFoesMesh.ts'
import { REGION_FOLK_SHAPES } from './regionFolkMesh.ts'
import { STREET_FOE_SHAPES } from './streetFoesMesh.ts'
import { TOWN_FOLK_SHAPES } from './townFolkMesh.ts'
import { WILD_FOE_SHAPES } from './wildFoesMesh.ts'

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
/** 기름과 그을음에 전 두꺼운 가죽 */
const hide = ({ leather }: PartPalette): Finish => ({
  color: times(leather, 0.55),
  rough: 0.8,
  smooth: 0.4,
})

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

  // ── 비틀쇠, 뚜껑지기, 튐쇠 ───────────────────────
  ...COMMON_FOE_SHAPES,
  /** 뚜껑지기의 뚜껑. 지역과 벌이 달라도 이 하나다 */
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
  ...FOE_LIMB_SHAPES,
  ...REGION_FOE_SHAPES,
  ...REGION_BEAST_SHAPES,
  ...REGION_FOLK_SHAPES,
  ...NATIVE_FOE_SHAPES,
  ...WILD_FOE_SHAPES,
  ...STREET_FOE_SHAPES,
  ...OLD_RINGER_SHAPES,
  ...DELVE_FOE_SHAPES,
  ...DELVE_BOSS_SHAPES,
  // ── 종의 혀 ──────────────────────────────────
  ...TONGUE_SHAPES,
  // ── 끼운 장비와 스킬의 물건 ─────────────────────
  ...GEAR_SHAPES,
  // ── 풀무잡이, 사슬꾼, 날벼림이 ─────────────────
  ...JOB_SHAPES,
  // ── 네 직업의 팔다리와 옷 ─────────────────────
  ...BODY_SHAPES,
  ...OUTFIT_SHAPES,
  // ── 마을 사람들 ─────────────────────────────
  ...FOLK_SHAPES,
  ...TOWN_FOLK_SHAPES,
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
export const isFolkShape = (shape: ShapeId): boolean =>
  Object.hasOwn(FOLK_SHAPES, shape) || Object.hasOwn(TOWN_FOLK_SHAPES, shape)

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
