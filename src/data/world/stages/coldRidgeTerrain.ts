// 넓힌 식은 능선의 땅(02의 4.4절). 옛 능선은 북쪽에 그 자리 그대로 있고, 남쪽 끝의 어귀에서 바람막이 마을, 얼어붙은
// 계단밭, 바람 부는 고개, 무너진 다리, 고드름 골짜기를 지나 그리로 오른다. 땅마다 단(1.5 m)이 있고 단이 다른 땅이 맞닿은
// 자리는 벼랑이다. 길과 비탈로만 오르내린다. 옛 능선의 0단이 여기의 6단이다.
import { clamp } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import {
  chain,
  depthIn,
  disc,
  distanceToStrip,
  FAR,
  leanToCamera,
  type Point,
  type Strip,
  strip,
} from '../landStrips.ts'
import { pitShare, pitWall } from '../outerTerrain.ts'
import type { GroundNoise } from '../pondTerrain.ts'
import { cliffHeight, type Ramp, ridgeFloor, ridgeLand, TERRACE } from '../ridgeTerrain.ts'
import type { StageTerrain } from './stageMap.ts'

const FLOOR = 0.4
/** 옛 능선의 0단이 여기서는 몇째 단인가 */
const OLD_TIER = 6
const LIFT = OLD_TIER * TERRACE

/** 마을의 가운데와 시작 자리 */
export const LEE_TOWN: Readonly<Vec2> = { x: 474, z: 872 }
export const RIDGE_START: Readonly<Vec2> = { x: 452, z: 950 }

interface Shelf extends Strip {
  tier: number
  /** 가장자리를 흔들지 않는다. 폭이 곧 규칙인 곳이다 */
  exact?: true
}
const on = (tier: number, ...strips: readonly Strip[]): Shelf[] =>
  strips.map((each) => ({ ...each, tier }))
const exact = (tier: number, ...strips: readonly Strip[]): Shelf[] =>
  strips.map((each) => ({ ...each, tier, exact: true }))

/** 무너진 다리. 폭이 6 m인 돌다리이고 가운데가 내려앉았다 */
export const BRIDGE = { from: [444, 630], to: [372, 612] } as const satisfies {
  from: Point
  to: Point
}

const SHELVES: readonly Shelf[] = [
  // ── 남쪽 어귀에서 마을까지 ──
  ...on(0, disc(452, 950, 14), ...chain(9, [452, 950], [464, 920], [474, 896])),
  ...exact(0, disc(474, 872, 27), disc(494, 866, 18), disc(452, 876, 18)),
  ...exact(0, ...chain(9, [474, 896], [440, 898], [408, 900])),
  ...on(0, ...chain(11, [490, 886], [524, 890], [552, 884])),
  // ── 마을의 동쪽. 첫 싸움터와 얼어붙은 계단밭 ──
  ...on(1, disc(604, 868, 24), ...chain(11, [570, 880], [604, 868], [660, 866])),
  ...on(1, disc(682, 862, 27), disc(716, 872, 20), disc(708, 848, 14)),
  ...on(1, ...chain(9, [716, 876], [768, 890], [806, 868])),
  ...on(2, disc(736, 830, 24), disc(700, 818, 20), disc(768, 838, 18), disc(792, 840, 15)),
  // 계단밭의 동쪽 끝. 언 물길의 담금통이 있다
  ...on(2, disc(816, 836, 22)),
  ...on(3, disc(742, 786, 26), disc(704, 782, 20), disc(780, 780, 24), disc(720, 766, 14)),
  ...on(4, disc(698, 744, 24), disc(738, 742, 18), ...chain(12, [698, 744], [657, 709])),
  // ── 고개. 단단한 등성이가 바람을 그대로 받는다 ──
  ...on(5, disc(640, 692, 23), ...chain(17, [640, 692], [566, 660], [494, 639])),
  ...on(5, disc(566, 658, 27)),
  // ── 다리와 그 아래로 도는 옛 골 ──
  ...on(4, disc(464, 634, 21), disc(350, 608, 25)),
  ...exact(4, strip(BRIDGE.from, BRIDGE.to, 3.2)),
  ...on(4, strip([462, 626], [472, 594], 5.5), disc(476, 588, 10)),
  ...on(3, ...chain(10, [456, 660], [436, 690], [396, 692], [358, 668], [350, 640])),
  // ── 마을의 서쪽으로 도는 돌비탈 길 ──
  ...on(0, ...chain(10, [440, 896], [408, 900], [376, 894])),
  ...on(1, ...chain(11, [362, 888], [322, 866], [284, 827]), disc(322, 862, 18)),
  ...on(1, disc(266, 812, 25)),
  ...on(2, ...chain(12, [264, 780], [274, 744], [300, 720]), disc(270, 756, 17)),
  ...on(3, disc(326, 700, 19), disc(309, 713, 12), strip([326, 700], [358, 674], 10)),
  // ── 고드름 골짜기 ──
  ...on(4, ...chain(13, [350, 608], [328, 566], [354, 526]), disc(338, 548, 18)),
  ...on(5, ...chain(13, [354, 518], [318, 480], [340, 448]), disc(322, 486, 21)),
  ...on(5, ...chain(11, [318, 486], [270, 496], [230, 474]), disc(222, 468, 24)),
  ...on(6, disc(362, 424, 22), ...chain(15, [362, 424], [424, 416], [470, 404], [512, 388])),
  ...on(6, disc(430, 414, 21)),
  // 서쪽 고개로 오르는 뒷길
  ...on(6, ...chain(11, [212, 442], [184, 380], [196, 334], [188, 292]), disc(190, 372, 15)),
  // ── 계단밭의 북동쪽. 버려진 풀무 탑으로 가는 등성이 ──
  ...on(4, ...chain(13, [790, 752], [822, 716], [838, 672]), disc(826, 706, 17)),
  ...on(5, ...chain(14, [838, 658], [826, 610], [788, 570]), disc(818, 604, 19)),
  ...on(6, disc(748, 540, 32), disc(774, 556, 20)),
  ...on(6, ...chain(12, [772, 524], [806, 482], [830, 428], [818, 384], [816, 340])),
  ...on(6, disc(820, 446, 18)),
  ...on(6, strip([730, 512], [708, 472], 5.5), disc(706, 464, 10)),
  // ── 가운데 마당. 고개, 탑, 옛 능선이 여기서 만난다 ──
  ...on(5, disc(602, 502, 30), ...chain(13, [576, 644], [592, 592], [602, 540])),
  ...on(5, ...chain(13, [620, 506], [668, 524], [714, 537]), disc(664, 522, 16)),
  ...on(6, ...chain(14, [580, 476], [548, 424], [512, 388]), disc(548, 430, 18)),
]
const SWAYED = SHELVES.filter((each) => !each.exact)
const EXACT = SHELVES.filter((each) => each.exact)

/** 출구. 큰풀무 터의 남쪽에서 동쪽으로 든다. 문의 폭(10 m)보다 좁아야 한다 */
const EXIT_WAY: readonly Strip[] = [strip([716, 139], [752, 134.3], 4.4), disc(759, 133.4, 8)]

/** 비탈. `tier`는 이 스테이지의 단이다 */
export const COLD_RIDGE_RAMPS: readonly Ramp[] = [
  { low: [706, 808], high: [706, 797.5], half: 2.5, tier: 2 },
  { low: [744, 764], high: [744, 753.5], half: 2.5, tier: 3 },
]

/** 가장자리가 모양에서 벗어나는 거리(m)와 굽이의 길이(m). 옛 능선과 같다 */
const EDGE = { sway: 4, wave: 15 }

interface Spot {
  /** 벼랑까지의 거리(m). 걷는 땅이 양수다 */
  land: number
  tier: number
}

function nearest(x: number, z: number, shelves: readonly Shelf[], from: Spot): Spot {
  let { land, tier } = from
  for (const each of shelves) {
    const { left, right, top, bottom, half } = each
    if (Math.max(left - x, x - right, top - z, z - bottom) >= -land) continue
    const depth = half - distanceToStrip(x, z, each)
    if (depth > land) [land, tier] = [depth, each.tier]
  }
  return { land, tier }
}

const NOWHERE: Spot = { land: -FAR, tier: 0 }
function newLand(x: number, z: number, noise: GroundNoise): Spot {
  const swayedX = x + EDGE.sway * noise(x / EDGE.wave + 31, z / EDGE.wave)
  const swayedZ = z + EDGE.sway * noise(x / EDGE.wave, z / EDGE.wave + 59)
  return nearest(x, z, EXACT, nearest(swayedX, swayedZ, SWAYED, NOWHERE))
}

/** 옛 능선은 이 안에만 있다. 이 밖에서는 이웃 지역에 있던 굴의 땅까지 딸려 온다 */
const isOld = (x: number, z: number) => x > 170 && x < 850 && z < 412
const oldLand = (x: number, z: number, noise: GroundNoise): number =>
  isOld(x, z) ? depthIn(x, z, EXIT_WAY, ridgeLand(x, z, noise)) : -FAR

const landAt = (x: number, z: number, noise: GroundNoise): number =>
  Math.max(oldLand(x, z, noise), newLand(x, z, noise).land)

function tierAt(x: number, z: number, tier: number): number {
  for (const { low, high, half, tier: from } of COLD_RIDGE_RAMPS) {
    const [dx, dz] = [high[0] - low[0], high[1] - low[1]]
    const length = Math.hypot(dx, dz)
    const along = ((x - low[0]) * dx + (z - low[1]) * dz) / length
    const across = ((z - low[1]) * dx - (x - low[0]) * dz) / length
    if (along >= 0 && along <= length && Math.abs(across) <= half) return from + along / length
  }
  return tier
}

/** 다리 밑의 골. 길에서 벗어나면 화면의 어느 쪽으로도 깊이 떨어진다 */
const CHASM = { from: [398, 588], to: [424, 658], half: 19, deep: 9, slope: 2.6 } as const
const chasmShare = (x: number, z: number): number =>
  clamp((CHASM.half - distanceToStrip(x, z, strip(CHASM.from, CHASM.to, 0))) / 5, 0, 1)

/** 땅에서 먼 산. 북쪽으로 갈수록 높고 마을의 뒤는 더 높은 벼랑이다 */
function crag(x: number, z: number, noise: GroundNoise): number {
  const climb = LIFT * clamp((950 - z) / 600, 0, 1)
  const behind = clamp(1 - Math.hypot((x - 492) / 58, (z - 826) / 26), 0, 1)
  return FLOOR + climb + 4 + 0.9 * noise(x / 24, z / 24) + 5 * Math.min(behind * 2, 1)
}

export const COLD_RIDGE_TERRAIN: StageTerrain = {
  height(x, z, noise) {
    const old = oldLand(x, z, noise)
    const fresh = newLand(x, z, noise)
    const land = Math.max(old, fresh.land)
    const high = crag(x, z, noise)
    if (land <= -FAR) return high
    const floor =
      old >= fresh.land
        ? LIFT + ridgeFloor(x, z, noise)
        : FLOOR + TERRACE * tierAt(x, z, fresh.tier)
    if (land >= 0) return floor + 0.04 * noise(x / 9, z / 9)
    const away = -land
    const lean = leanToCamera(x, z, land, (px, pz) => landAt(px, pz, noise))
    let cliff = cliffHeight(floor, away, lean, high)
    // 멀어지며 산의 높이로 이어진다. 잴 수 있는 거리의 끝에서 턱이 지지 않는다
    cliff += (high - cliff) * clamp((away - 8) / (FAR - 8), 0, 1)
    const gorge = z > 560 && z < 690 ? chasmShare(x, z) : 0
    if (gorge > 0) {
      const pit = floor - Math.min(away * CHASM.slope, CHASM.deep)
      cliff += (pit - cliff) * gorge
    }
    if (old < fresh.land) return cliff
    return cliff + (floor + pitWall(away, lean) - cliff) * pitShare(x, z)
  },
  blocks: (x, z, noise) => landAt(x, z, noise) <= 0,
}
