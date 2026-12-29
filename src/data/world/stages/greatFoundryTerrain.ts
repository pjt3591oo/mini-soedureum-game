// 대주조당을 두른 주조 도시의 땅. 옛 안뜰과 앞마당과 안쪽 둘레길은 그 자리 그대로 가운데에 있고, 서쪽 끝의 진지에서
// 바깥 성벽을 지나 거푸집 공장, 의장대의 큰길, 용광로의 줄, 기중기 마당, 큰 쇳물길이 그 둘레를 두 갈래로 돈다.
// 큰길은 화면 아래에서 위로 곧게 뻗어 그 끝에 대주조당의 문이 선다.
import { clamp } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { runHeight } from '../courtyardTerrain.ts'
import { bankHeight, westWay } from '../forestTerrain.ts'
import { chain, depthIn, disc, FAR, leanToCamera, type Point, rise } from '../landStrips.ts'
import { depthInConvex, type GroundNoise } from '../pondTerrain.ts'
import { slagMound } from '../slagTerrain.ts'
import { FOUNDRY_CENTER, WALL_RADIUS } from '../valleyTerrain.ts'
import type { StageTerrain } from './stageMap.ts'

/** 문앞 마을의 가운데와 시작 자리 */
export const GATE_TOWN: Readonly<Vec2> = { x: 166, z: 300 }
export const FOUNDRY_START: Readonly<Vec2> = { x: 78, z: 268 }

/** 바깥 성벽. 남북으로 곧게 서고 성문과 무너진 틈 하나로만 지난다. 그 둘레의 바닥은 둔덕 없이 평평하다 */
export const RAMPART = { x: 238, from: 262, to: 474, half: 4 } as const
export const CITY_GATE: Readonly<Vec2> = { x: 238, z: 331 }
export const BREACH: Readonly<Vec2> = { x: 238, z: 414 }

/** 의장대의 큰길. 끝에서 끝까지 화면의 위쪽으로 곧다 */
export const AVENUE = { from: [296, 880], to: [486, 690], half: 21 } as const satisfies {
  from: Point
  to: Point
  half: number
}
export const PARADE = { x: 296, z: 880, radius: 37 } as const
export const CRANE_YARD = { x: 800, z: 262, radius: 45 } as const
export const HALL_YARD = { x: 212, z: 562, radius: 27 } as const

/** 용광로의 줄. 안뜰의 북쪽에서 동서로 뻗은 단이다 */
export const FURNACE_ROW = [
  ...([
    [292, 342],
    [322, 250],
    [420, 205],
  ] as const),
  ...([
    [512, 192],
    [610, 192],
    [705, 218],
    [800, 262],
  ] as const),
] as const satisfies readonly Point[]

/** 쇳물이 흐르던 큰 물길. 바닥이 내려앉아 있다 */
export const CHANNEL = [
  ...([
    [830, 505],
    [878, 600],
    [850, 692],
    [778, 762],
    [690, 802],
  ] as const),
  ...([
    [620, 852],
    [540, 882],
    [440, 902],
    [334, 890],
  ] as const),
] as const satisfies readonly Point[]

/** 길이 넓어지는 싸움터. 둘레의 건물과 무리도 여기서 셈한다 */
export const PLAZAS: readonly { x: number; z: number; radius: number }[] = [
  // 거푸집 공장의 마당
  { x: 296, z: 462, radius: 31 },
  { x: 232, z: 738, radius: 33 },
  { x: 334, z: 610, radius: 25 },
  // 용광로 앞
  { x: 424, z: 212, radius: 32 },
  { x: 612, z: 200, radius: 34 },
  { x: 406, z: 312, radius: 24 },
  // 기중기 마당의 남쪽
  { x: 846, z: 388, radius: 36 },
  // 물길의 웅덩이와 그 사이의 공터
  { x: 862, z: 640, radius: 32 },
  { x: 704, z: 796, radius: 34 },
  { x: 536, z: 880, radius: 32 },
  { x: 694, z: 634, radius: 26 },
  { x: 558, z: 790, radius: 25 },
]

/** 가장자리를 흔들지 않는 땅. 사람이 지은 자리다 */
export const PAVED_LAND = [
  // 진지
  ...chain(14, [78, 268], [128, 284], [150, 296]),
  disc(GATE_TOWN.x, GATE_TOWN.z, 33),
  ...chain(12, [186, 300], [221, 306]),
  // 성문
  ...chain(11, [186, 312], [222, 327]),
  ...chain(7, [222, 327], [238, 331], [262, 338]),
  disc(290, 345, 25),
  // 성벽 앞의 싸움터와 무너진 틈
  ...chain(15, [166, 326], [164, 372]),
  // 바닥이 비스듬히 끊기던 두 곳. 성벽의 밑동까지 걷는다
  ...chain(3, [231, 295], [231, 320]),
  ...chain(3, [231, 377], [231, 398]),
  ...chain(27, [130, 404], [206, 396]),
  ...chain(10, [212, 412], [238, 414], [276, 418]),
  // 큰길과 앞마당
  ...chain(AVENUE.half, AVENUE.from, AVENUE.to),
  disc(PARADE.x, PARADE.z, PARADE.radius),
  disc(500, 700, 27),
]

/** 무너진 도시의 길. 가장자리가 들쭉날쭉하다 */
export const RUINED_LAND = [
  ...PLAZAS.map(({ x, z, radius }) => disc(x, z, radius)),
  disc(142, 432, 24),
  ...chain(11, [142, 432], [104, 456]),
  disc(102, 458, 16),
  // 거푸집 공장
  ...chain(15, [290, 350], [302, 420], [272, 500], [212, 562]),
  disc(HALL_YARD.x, HALL_YARD.z, HALL_YARD.radius),
  ...chain(15, [212, 562], [268, 622], [206, 655]),
  disc(206, 655, 25),
  ...chain(15, [206, 655], [240, 705], [206, 770], [238, 835], [296, 880]),
  ...chain(15, [272, 500], [310, 509]),
  disc(307, 491, 6),
  ...chain(13, [268, 622], [336, 612], [394, 578]),
  // 용광로의 줄과 거기서 안뜰로 내려오는 길 둘
  ...chain(16, ...FURNACE_ROW),
  ...chain(15, [512, 312], [512, 192]),
  ...chain(13, [420, 205], [404, 300], [430, 402]),
  // 옛 북쪽 길목
  ...chain(18, [512, 380], [508, 312]),
  disc(530, 338, 19),
  disc(518, 301, 22),
  // 기중기 마당
  disc(CRANE_YARD.x, CRANE_YARD.z, CRANE_YARD.radius),
  ...chain(18, [800, 262], [842, 335], [850, 420], [830, 505]),
  ...chain(12, [842, 335], [908, 300]),
  disc(916, 296, 17),
  // 옛 동쪽 길목
  ...chain(16, [630, 512], [712, 520], [790, 512], [830, 505]),
  disc(677, 500, 24),
  disc(724, 506, 22),
  // 큰 물길과 곁가지
  ...chain(16, ...CHANNEL),
  ...chain(13, [850, 692], [916, 732]),
  disc(926, 738, 17),
  ...chain(12, [512, 712], [546, 782], [616, 850]),
  ...chain(12, [630, 556], [700, 640], [782, 758]),
]

/** 내려앉은 물길의 바닥. 비탈로 어디서나 오르내린다 */
const BED = chain(11, ...CHANNEL)
const BED_DEEP = 1.1

/** 쐐기문의 앞마당(valleyTerrain.ts의 것과 같다). 남쪽 끝은 큰길에 이어진다 */
const FORECOURT: readonly Vec2[] = [
  { x: 482, z: 596 },
  { x: 542, z: 596 },
  { x: 548, z: 628 },
  { x: 544, z: 650 },
  { x: 536, z: 682 },
  { x: 524, z: 715 },
  { x: 500, z: 715 },
  { x: 488, z: 682 },
  { x: 480, z: 650 },
  { x: 476, z: 628 },
]
/** 둘레길의 걷는 땅은 담장에서 여기까지다(m) */
const RING_EDGE = 138
const FLOOR = 0.4
/** 무너져 내린 둔덕의 경사와 높이(m). 보행 한계 0.6보다 훨씬 가파르다 */
const MOUND = { slope: 1.6, high: 4.6 }
/** 화면 위쪽의 둔덕은 이만큼 물러나 솟는다(m). 그 앞의 평평한 자리에 공장의 벽이 선다 */
const SETBACK = 3

const awayFromCenter = (x: number, z: number) =>
  Math.hypot(x - FOUNDRY_CENTER.x, z - FOUNDRY_CENTER.z)

/** 걷는 땅의 가장자리까지. 안쪽이 양수다 */
export function foundryLand(x: number, z: number, noise: GroundNoise): number {
  const away = awayFromCenter(x, z)
  if (away < WALL_RADIUS - 3) return WALL_RADIUS + 1 - away
  let land = Math.max(WALL_RADIUS + 1 - away, -FAR, westWay(x, z))
  if (away < 230) {
    land = Math.max(land, RING_EDGE + 1.5 * noise(x / 13, z / 13) - away)
    land = Math.max(land, depthInConvex(x, z, FORECOURT))
  }
  land = depthIn(x, z, PAVED_LAND, land)
  const sway = 1.8 * noise(x / 13, z / 13 + 31)
  const ruined = depthIn(x, z, RUINED_LAND) + sway
  // 성벽은 두 틈으로만 뚫린다
  return isRampart(x, z) ? land : Math.max(land, ruined)
}

const isRampart = (x: number, z: number) =>
  Math.abs(x - RAMPART.x) < RAMPART.half && z > RAMPART.from && z < RAMPART.to

/** 성벽이 선 띠에 든 정도. 여기는 둔덕 대신 성벽이 막는다 */
function wallShare(x: number, z: number): number {
  const across = RAMPART.half + 9 - Math.abs(x - RAMPART.x)
  const along = Math.min(z - RAMPART.from, RAMPART.to - z)
  return rise(Math.min(across / 5, along / 6))
}

/** 걷는 바닥의 높이. 용광로의 단은 높고 큰 물길은 낮다 */
function floorAt(x: number, z: number, noise: GroundNoise): number {
  const terrace = 1.9 * rise((302 - z) / 74) * rise((x - 262) / 70) * rise((770 - x) / 90)
  const bed = BED_DEEP * rise(depthIn(x, z, BED, 0) / 5.5)
  const wave = 0.04 * noise(x / 19, z / 19) + 0.16 * cityShare(x, z) * noise(x / 27 + 5, z / 27)
  return FLOOR + wave + terrace - bed + slagMound(x, z)
}

/** 옛 둘레길을 벗어난 정도 */
const cityShare = (x: number, z: number) => rise((awayFromCenter(x, z) - 150) / 30)

const height = (x: number, z: number, noise: GroundNoise): number => {
  const land = foundryLand(x, z, noise)
  const floor = floorAt(x, z, noise)
  // 안뜰의 판석 위로 굳은 쇳물 줄기가 솟는다
  if (awayFromCenter(x, z) < WALL_RADIUS - 3) return floor + runHeight(x, z)
  if (land >= 0) return floor
  const top = MOUND.high + 0.7 * noise(x / 9, z / 9)
  const open = 1 - wallShare(x, z)
  if (-land >= FAR - 2) return floor + top * open
  const lean = leanToCamera(x, z, land, (px, pz) => foundryLand(px, pz, noise))
  const away = -land - SETBACK * (1 - lean) * cityShare(x, z)
  const bank = lean > 0 ? bankHeight(away, lean, top) : Math.min(away * MOUND.slope, top)
  return floor + clamp(bank, 0, top) * open
}

export const FOUNDRY_TERRAIN: StageTerrain = {
  height,
  blocks: (x, z, noise) => foundryLand(x, z, noise) <= 0,
}
