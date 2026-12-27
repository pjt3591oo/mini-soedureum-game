// 식은 능선의 땅(02의 4.4절). 1.5 m씩 오르는 돌 단이고, 단은 길과 비탈로만 오르내린다. 걷는 땅의 바깥은 화면
// 위쪽에서 바위로 솟고 아래쪽에서 골로 떨어져, 어느 쪽도 앞에 선 사람을 가리지 않는다.
import type { Vec2 } from '../../shared/types.ts'
import { chain, depthIn, disc, leanToCamera, type Point, type Strip, strip } from './landStrips.ts'
import {
  EAST_PASS,
  passFall,
  passLand,
  pitLand,
  pitShare,
  pitSink,
  pitWall,
  WATCH_WAY,
  WEST_PASS,
} from './outerTerrain.ts'
import type { GroundNoise } from './pondTerrain.ts'

/** 큰풀무의 터(02의 10.3절). 문을 지나는 목 말고는 드나들 데가 없다 */
export const BELLOWS_YARD: Readonly<Vec2> & { radius: number } = { x: 736, z: 90, radius: 22 }
const YARD_SEAL = 26.5
const YARD: readonly Strip[] = [
  disc(BELLOWS_YARD.x, BELLOWS_YARD.z, BELLOWS_YARD.radius + 0.5),
  // 문의 폭(10 m)보다 좁아야 한다
  strip([717.5, 110.8], [724, 103.5], 4.4),
]

/** 폭이 곧 규칙인 곳. 가장자리를 흔들지 않는다 */
const NARROWS: readonly Strip[] = [
  // 문 앞에서 숨을 고르는 자리
  strip([707, 124], [714, 114.5], 10),
  // 모루 제단. 파도가 끊기는 24 m 안이 모두 걷는 땅이다
  disc(432, 120, 27),
  // 바람받이 종의 길에서 얼음 굴의 둑으로 뻗은 등성이
  strip([340, 162], [340, 125], 6),
]

const LAND: readonly Strip[] = [
  // 안쪽 둘레길에서 돌층 종까지
  ...chain(18, [512, 380], [508, 312]),
  disc(530, 338, 17),
  disc(518, 301, 21),
  ...chain(16, [508, 312], [468, 272], [418, 252]),
  disc(474, 279, 22),
  // 버팀벽 야영지와 그 위의 단
  disc(398, 244, 31),
  disc(387, 212, 16),
  ...chain(15, [418, 252], [404, 196], [420, 140], [486, 128], [552, 124]),
  ...chain(10, [404, 196], [468, 272]),
  disc(411, 170, 21),
  // 계단밭 바람 구간과 갈비 야영지
  disc(481, 128, 22),
  disc(529, 104, 14),
  disc(566, 107, 31),
  ...chain(15, [552, 124], [604, 142], [650, 180], [690, 150], [710, 122]),
  disc(601, 142, 21),
  disc(615, 168, 14),
  disc(637, 171, 20),
  disc(660, 190, 17),
  disc(690, 151, 21),
  disc(714, 137, 14),
  // 샛길과 바람받이 종
  ...chain(12, [404, 196], [348, 166], [310, 160]),
  disc(360, 172, 20),
  disc(304, 158, 17),
  // 바깥 둘레길의 능선 토막과 두 고개, 풀무지기 비문
  ...chain(15, [468, 272], [560, 276], [650, 236], [736, 242]),
  disc(546, 276, 20),
  disc(610, 255, 20),
  disc(668, 237, 19),
  disc(716, 239, 19),
  ...WEST_PASS,
  ...EAST_PASS,
  ...WATCH_WAY,
]

/** 숲의 경계에서 이만큼은 숲이 예전부터 섞어 온 높은 땅 그대로다(m). 숲의 높이가 바뀌지 않는다 */
const WOOD_KEEP = 13
const WOOD_SIDE = chain(0, [512, 512], [330, 330], [200, 212], [0, 16])

/** 숲과 맞닿은 높은 땅인가. 고개가 지나는 곳은 아니다 */
const isWoodSide = (x: number, z: number): boolean =>
  -depthIn(x, z, WOOD_SIDE) < WOOD_KEEP && passLand(x, z) <= -10

/** 가장자리가 모양에서 벗어나는 거리(m)와 굽이의 길이(m). 바위라 숲보다 잘게 꺾인다 */
const EDGE = { sway: 4, wave: 15 }

/** 벼랑까지의 거리(m). 걷는 땅이 양수다. 대주조당의 바깥 띠도 이것을 읽는다 */
export function ridgeLand(x: number, z: number, noise: GroundNoise): number {
  const yard = Math.hypot(x - BELLOWS_YARD.x, z - BELLOWS_YARD.z)
  if (yard < YARD_SEAL) return depthIn(x, z, YARD)
  const swayedX = x + EDGE.sway * noise(x / EDGE.wave + 31, z / EDGE.wave)
  const swayedZ = z + EDGE.sway * noise(x / EDGE.wave, z / EDGE.wave + 59)
  const narrow = depthIn(x, z, NARROWS, pitLand(x, z))
  return Math.min(depthIn(swayedX, swayedZ, LAND, narrow), yard - YARD_SEAL)
}

const FLOOR = 0.4
/** 얼음 굴의 바닥이 둘레보다 낮은 정도(m) */
const PIT_DEPTH = 0.9
/** 단 하나의 높이(m). 걸어서 오를 수 없다 */
export const TERRACE = 1.5

/**
 * 길 말고 단을 오르는 비탈. `low`에서 `high`로 한 단 오르고 폭은 `2 × half`다. 단마다 오르는 곳이 둘 이상이
 * 되게 하는 자리이고, 돌계단의 그림도 여기에 놓는다
 */
export interface Ramp {
  low: Point
  high: Point
  half: number
  /** 아래쪽 단의 번호. 0이 안쪽 둘레길의 높이다 */
  tier: number
}
export const RIDGE_RAMPS: readonly Ramp[] = [
  { low: [532, 343.5], high: [532, 333], half: 2.5, tier: 0 },
  { low: [587, 283], high: [597.5, 281.5], half: 2.5, tier: 1 },
  { low: [380, 227.5], high: [380, 217], half: 2.5, tier: 2 },
  { low: [527, 101], high: [537.5, 101], half: 2.5, tier: 3 },
  { low: [620, 173], high: [612.5, 165.5], half: 2.5, tier: 3 },
  { low: [711, 146], high: [717, 137.5], half: 2.5, tier: 3 },
]

/** 몇째 단인가. 비탈 위에서는 사이의 값이다 */
export function ridgeTier(x: number, z: number, noise: GroundNoise): number {
  for (const { low, high, half, tier } of RIDGE_RAMPS) {
    const [dx, dz] = [high[0] - low[0], high[1] - low[1]]
    const length = Math.sqrt(dx * dx + dz * dz)
    const along = ((x - low[0]) * dx + (z - low[1]) * dz) / length
    const across = ((z - low[1]) * dx - (x - low[0]) * dz) / length
    if (along >= 0 && along <= length && Math.abs(across) <= half) return tier + along / length
  }
  const crook = 1.6 * noise(x / 13, z / 13 + 19)
  if (z >= 338 + crook) return 0
  if (z >= (x < 500 ? 222 : 212) + crook) return x < 444 + crook || x > 592 + crook ? 2 : 1
  const onRib = x > 532 + crook && x + z < 786 + crook
  const onYard = 0.58 * (x - 703) - 0.81 * (z - 132) > crook
  return onRib || onYard ? 4 : 3
}

/** 고개에서는 단이 이웃한 지역의 바닥까지 비스듬히 내려앉고, 얼음 굴의 바닥은 둘레보다 낮다 */
export const ridgeFloor = (x: number, z: number, noise: GroundNoise): number =>
  FLOOR + TERRACE * ridgeTier(x, z, noise) * (1 - passFall(x, z)) - PIT_DEPTH * pitSink(x, z)

/** 벼랑의 경사, 화면 위쪽에서 솟는 높이, 아래쪽에서 떨어지는 깊이(m) */
const CLIFF = { slope: 1.8, up: 2.6, down: 2.6 }

/** 걷는 땅의 바깥. `away`는 가장자리에서 벗어난 거리다 */
export function cliffHeight(floor: number, away: number, lean: number, high: number): number {
  const top = Math.max(high, floor + CLIFF.up)
  if (lean <= 0.5) return Math.min(floor + away * CLIFF.slope, top)
  const pit = floor - Math.min(away * CLIFF.slope, CLIFF.down)
  return Math.min(pit + Math.max(away - 6, 0) * 1.7, top)
}

export const RIDGE_TERRAIN = {
  height(x: number, z: number, noise: GroundNoise): number {
    const high = 4 + 0.9 * noise(x / 24, z / 24)
    if (isWoodSide(x, z)) return high
    const land = ridgeLand(x, z, noise)
    const floor = ridgeFloor(x, z, noise)
    if (land >= 0) return floor + 0.04 * noise(x / 9, z / 9)
    const lean = leanToCamera(x, z, land, (px, pz) => ridgeLand(px, pz, noise))
    const cliff = cliffHeight(floor, -land, lean, high)
    return cliff + (floor + pitWall(-land, lean) - cliff) * pitShare(x, z)
  },
  /** 숲의 경계는 막지 않는다. 걸어 닿지 못하는 높은 땅이고, 숲의 줄기는 막히지 않은 칸을 보고 선다 */
  blocks: (x: number, z: number, noise: GroundNoise): boolean =>
    ridgeLand(x, z, noise) <= 0 && !isWoodSide(x, z),
}
