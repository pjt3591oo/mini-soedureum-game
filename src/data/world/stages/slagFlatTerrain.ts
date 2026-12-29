// 찌끼벌 스테이지의 땅(02의 4.3절). 동쪽의 옛 벌은 `slagLand` 그대로이고, 서쪽과 남쪽으로 넓힌 땅을 이어 붙인다:
// 더미 마을, 기름 수렁의 둑길, 뒤집힌 바가지들의 들판, 굳은 쇳물 강, 관 다리, 찌끼 산의 고갯길.
import { clamp } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { ASH_BANK, bankHeight } from '../forestTerrain.ts'
import { chain, depthIn, disc, leanToCamera, rise, type Strip, strip } from '../landStrips.ts'
import { pitShare, pitSink, pitWall } from '../outerTerrain.ts'
import type { GroundNoise } from '../pondTerrain.ts'
import { KEEPER_YARD, MIRE_BED, PIT_FLOOR, slagFloor, slagLand } from '../slagTerrain.ts'
import type { StageTerrain } from './stageMap.ts'

/** 능선으로 나가는 문. 솥지기 터의 서쪽에서 북으로 난 목이고 벌 쪽(남)을 본다 */
export const RIDGE_GATE: Readonly<Vec2> = { x: 846, z: 232 }
export const RIDGE_EXIT: Readonly<Vec2> = { x: 846, z: 212 }

/** 폭이 곧 규칙인 곳. 가장자리를 흔들지 않는다 */
const NARROWS: readonly Strip[] = [
  // 문 앞의 받침 자리, 문이 막는 목(문의 폭 7 m보다 좁다), 문 너머
  disc(846, 251, 13),
  strip([846, 244], [846, 214], 3),
  disc(846, 211, 7),
  // 강에서 찌끼 산으로 건너는 관 다리
  strip([494, 552], [548, 546], 5.5),
  // 마을 남쪽 수렁의 관 다리
  strip([262, 744], [326, 774], 5),
  // 남쪽 벌에서 검수장으로 오르는 관 다리
  strip([746, 792], [752, 710], 4.5),
]

const LAND: readonly Strip[] = [
  // ── 서쪽 끝에서 더미 마을까지 ──
  disc(84, 684, 17),
  ...chain(12, [84, 684], [118, 696], [150, 704]),
  // 마을의 빈터
  disc(178, 688, 26),
  disc(160, 682, 24),
  disc(192, 706, 23),
  disc(162, 702, 24),
  // ── 마을에서 바가지 들판까지 ──
  ...chain(13, [186, 716], [214, 740], [250, 742], [268, 692], [256, 622], [240, 560]),
  disc(252, 738, 21),
  disc(258, 652, 20),
  disc(238, 562, 25),
  ...chain(12, [240, 560], [268, 508], [322, 488], [372, 520]),
  disc(272, 508, 18),
  // 뒤집힌 바가지들의 들판
  disc(362, 514, 27),
  disc(398, 540, 34),
  disc(420, 584, 27),
  disc(366, 566, 27),
  // ── 굳은 쇳물 강. 북에서 남으로 흐르다 굳었다 ──
  ...chain(17, [446, 452], [470, 500], [478, 552], [468, 620], [470, 690], [500, 752], [536, 804]),
  ...chain(13, [420, 560], [478, 552]),
  // ── 찌끼 산의 고갯길 ──
  disc(556, 542, 18),
  ...chain(12, [556, 542], [566, 502], [604, 484], [640, 512]),
  disc(566, 500, 17),
  disc(606, 484, 17),
  ...chain(11, [566, 500], [552, 456], [574, 412]),
  // 산마루의 야영지
  disc(576, 404, 25),
  // ── 북쪽 능선 밑의 길. 산마루에서 동쪽 고개로 ──
  ...chain(11, [576, 404], [616, 366], [640, 312], [682, 270], [730, 240]),
  disc(622, 358, 20),
  disc(648, 300, 19),
  disc(694, 262, 18),
  // 강의 머리에서 산마루로
  ...chain(11, [446, 452], [470, 396], [524, 372], [576, 404]),
  disc(446, 446, 21),
  disc(496, 380, 20),
  // ── 서북의 무너진 하역장 ──
  ...chain(11, [240, 560], [180, 528], [142, 468], [150, 392], [214, 346], [296, 352]),
  disc(182, 526, 20),
  disc(140, 456, 26),
  disc(154, 388, 19),
  disc(222, 346, 22),
  ...chain(11, [296, 352], [352, 392], [400, 432], [446, 446]),
  disc(302, 354, 24),
  disc(364, 402, 21),
  // 하역장과 바가지 들판을 잇는 샛길
  ...chain(9, [302, 354], [330, 420], [322, 488]),
  // ── 남쪽의 관 밭 ──
  disc(340, 782, 26),
  ...chain(12, [340, 782], [392, 744], [470, 690]),
  disc(398, 742, 22),
  ...chain(11, [340, 782], [352, 840], [412, 872], [484, 858], [536, 804]),
  disc(356, 846, 20),
  disc(420, 874, 24),
  disc(488, 852, 20),
  disc(548, 810, 27),
  ...chain(12, [548, 810], [612, 838], [676, 858], [746, 806]),
  disc(612, 838, 21),
  disc(690, 862, 29),
  disc(744, 800, 20),
  // 관 밭의 남쪽 끝
  ...chain(10, [612, 838], [604, 900], [560, 934]),
  disc(556, 936, 20),
]

/** 가장자리가 모양에서 벗어나는 거리(m)와 굽이의 길이(m) */
const EDGE = { sway: 4.5, wave: 21 }
/** 이보다 먼 곳은 재지 않는다. 수렁의 가장 넓은 폭보다 길다(m) */
const REACH = 26
/** 솥지기 터를 봉한 원. 새 땅이 이 안에 들지 않는다 */
const YARD_SEAL = 26

/** 옛 벌과 찌끼 굴은 이 선의 동쪽에만 있다. 서쪽에는 다른 스테이지의 굴 자리가 섞여 있어 읽지 않는다(m) */
const OLD_WEST = 600

/** 수렁까지의 거리(m). 걷는 땅이 양수다 */
export function wideLand(x: number, z: number, noise: GroundNoise): number {
  const old = x > OLD_WEST ? slagLand(x, z, noise) : -REACH
  if (Math.hypot(x - KEEPER_YARD.x, z - KEEPER_YARD.z) < YARD_SEAL) return old
  const swayedX = x + EDGE.sway * noise(x / EDGE.wave + 71, z / EDGE.wave)
  const swayedZ = z + EDGE.sway * noise(x / EDGE.wave, z / EDGE.wave + 29)
  return depthIn(swayedX, swayedZ, LAND, depthIn(x, z, NARROWS, Math.max(old, -REACH)))
}

/** 찌끼 산. 고갯길은 그 남쪽 어깨를 넘고 산마루에 야영지가 있다 */
export const SLAG_PEAK = { x: 578, z: 418, top: 34, foot: 62, height: 8 } as const
/** 마을과 하역장이 앉은 낮은 더미 */
const RISES = [
  { x: 176, z: 692, top: 34, foot: 26, height: 0.9 },
  { x: 140, z: 456, top: 22, foot: 30, height: 1.8 },
  { x: 222, z: 346, top: 18, foot: 34, height: 1.4 },
  { x: 690, z: 862, top: 22, foot: 30, height: 1.2 },
] as const

const liftOf = (
  { x, z, top, foot, height }: (typeof RISES)[number] | typeof SLAG_PEAK,
  px: number,
  pz: number,
) => height * rise((top + foot - Math.hypot(px - x, pz - z)) / foot)

/** 옛 벌의 바닥 위로 솟은 높이(m) */
export const liftAt = (x: number, z: number): number =>
  RISES.reduce((most, each) => Math.max(most, liftOf(each, x, z)), liftOf(SLAG_PEAK, x, z))

/** 굳은 쇳물 강의 가운뎃선. 바닥이 둘레보다 낮다 */
export const IRON_RIVER: readonly (readonly [x: number, z: number])[] = [
  ...([
    [446, 452],
    [470, 500],
    [478, 552],
    [468, 620],
  ] as const),
  ...([
    [470, 690],
    [500, 752],
    [536, 804],
  ] as const),
]
const RIVER = chain(0, ...IRON_RIVER)
/** 수렁의 겉면(-0.45)보다 얕아야 걷는 땅으로 읽힌다 */
const RIVER_DROP = 0.55

function floorAt(x: number, z: number, noise: GroundNoise): number {
  const away = -depthIn(x, z, RIVER, -18)
  const flat = slagFloor(x, z, noise) + liftAt(x, z) - RIVER_DROP * rise((15 - away) / 6)
  return x > OLD_WEST ? flat + (PIT_FLOOR - flat) * pitSink(x, z) : flat
}

/** 수렁 대신 찌끼 언덕이 길을 두르는 정도(0~1). 높은 땅, 솥지기의 터, 나가는 문의 둘레다 */
function heaped(x: number, z: number): number {
  const yard = Math.hypot(x - KEEPER_YARD.x, z - KEEPER_YARD.z)
  const gate = Math.hypot(x - RIDGE_GATE.x, z - RIDGE_GATE.z)
  return Math.max(
    clamp((40 - yard) / 7, 0, 1),
    clamp((30 - gate) / 8, 0, 1),
    clamp((liftAt(x, z) - 0.5) / 0.9, 0, 1),
  )
}

export const WIDE_SLAG_TERRAIN: StageTerrain = {
  height(x, z, noise) {
    const high = 4 + 0.9 * noise(x / 24, z / 24)
    const land = wideLand(x, z, noise)
    const floor = floorAt(x, z, noise)
    if (land >= 0) return floor
    const away = -land
    const mire = floor + (MIRE_BED - floor) * rise((away - 0.2) / 1.7)
    const width = 13 + 5 * noise(x / 34 + 7, z / 34)
    const open = away <= width ? mire : Math.min(MIRE_BED + (away - width) * 0.9, high)
    const heap = heaped(x, z)
    const pit = x > OLD_WEST ? pitShare(x, z) : 0
    if (heap === 0 && pit === 0) return open
    const lean = leanToCamera(x, z, land, (px, pz) => wideLand(px, pz, noise))
    if (pit > 0) return open + (floor + pitWall(away, lean) - open) * pit
    return open + (floor + bankHeight(away, lean, ASH_BANK.high) - open) * heap
  },
  blocks: (x, z, noise) => wideLand(x, z, noise) <= 0,
}
