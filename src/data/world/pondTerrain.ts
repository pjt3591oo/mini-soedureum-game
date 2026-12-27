// 못골의 땅(02의 4.1절). 뭍은 선분과 원의 묶음이고 나머지는 모두 깊은 물이다. 물이 벽이라 담을 따로 두르지 않는다.
// data는 sim을 가져오지 못해(06의 2.1절) 거리 함수를 여기에 작게 다시 둔다.
import { clamp } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'

/** 격자 잡음. −1~1 */
export type GroundNoise = (x: number, z: number) => number

/** 못물의 높이(m). 이보다 낮은 땅은 젖는다. 걸을 수 있으면 발목 물이고, 막힌 칸이면 깊은 물이다 */
export const POND_WATER_LEVEL = -0.08

type Point = readonly [x: number, z: number]
/** `from`에서 `to`까지, 양옆으로 `half`(m)인 뭍 */
interface Strip {
  from: Point
  to: Point
  half: number
}

const strip = (from: Point, to: Point, half: number): Strip => ({ from, to, half })
const disc = (x: number, z: number, half: number): Strip => strip([x, z], [x, z], half)

/**
 * 시작 못의 테두리(02의 2.5절). 안쪽 `RIM`만큼은 물이라 길이 지나는 식은 쇠문으로만 나간다
 */
export const START_POND: readonly Vec2[] = [
  { x: 296, z: 952 },
  { x: 318, z: 918 },
  { x: 352, z: 900 },
  { x: 402, z: 902 },
  { x: 422, z: 922 },
  { x: 410, z: 950 },
  { x: 370, z: 972 },
  { x: 320, z: 975 },
]
const RIM = 4
/** 테두리를 건너 식은 쇠문에 닿는 바닥. 문의 폭(10 m)보다 좁아야 한다 */
const THRESHOLD = strip([403, 919], [412, 912], 4.4)

const WASH_WAY: readonly Strip[] = [
  strip([384, 864], [384, 838], 3.5),
  strip([384, 838], [392, 810], 3.5),
  strip([392, 810], [396, 784], 3.5),
]

/** 폭이 곧 규칙인 곳: 식은 쇠문의 앞, 섬까지의 잔교, 못골의 출구. 물가를 흔들지 않는다 */
const NARROWS: readonly Strip[] = [
  strip([412, 912], [424, 896], 9),
  strip([712, 887], [738, 896], 3),
  // 못골의 출구. 폭 14 m가 규칙이다(02의 2.2절)
  strip([512, 700], [513, 732], 7),
  disc(745, 900, 9),
  // 물에 잠긴 마을을 지나 빨래터 비문까지 남은 둑길(02의 3.1절)
  ...WASH_WAY,
  disc(396, 784, 10),
]

const LAND: readonly Strip[] = [
  // 식은 쇠문에서 물목 종을 끼고 동쪽으로
  strip([424, 896], [396, 884], 14),
  disc(374, 880, 15),
  strip([388, 868], [440, 884], 15),
  disc(448, 886, 23),
  strip([448, 886], [512, 892], 19),
  // 등잔집
  disc(500, 907, 18),
  disc(541, 884, 23),
  strip([541, 884], [572, 872], 19),
  strip([572, 872], [598, 832], 18),
  // 수차 야영지
  disc(618, 836, 31),
  strip([598, 832], [560, 790], 17),
  disc(567, 797, 22),
  strip([560, 790], [520, 748], 18),
  // 못가 제단. 파도가 끊기는 24 m 안이 모두 뭍이다
  disc(499, 762, 29),
  disc(513, 732, 19),
  // 샛길과 섬
  strip([620, 846], [650, 872], 13),
  disc(656, 874, 19),
  strip([656, 874], [702, 885], 12),
  disc(702, 886, 18),
  disc(745, 900, 12),
]

/** 못골의 둘레에서 안쪽으로 물과 절벽인 폭(m). 02의 2.2절 */
const BORDER = 14
/** 대주조당과 닿는 둘레 */
const FOUNDRY = { x: 512, z: 512, radius: 195 }
/** 남쪽 탕도가 지나는 하나뿐인 틈 */
const EXIT = { from: [512, 700], to: [513, 726], half: 7 } as const satisfies Strip
const WEST_SIDE: readonly Point[] = [
  [352, 716],
  [250, 826],
  [90, 1024],
]
const EAST_SIDE: readonly Point[] = [
  [672, 712],
  [770, 835],
  [934, 1024],
]

/** 0.5 m를 넘지 않는 단. 가장자리 `EDGE`(m)에 걸쳐 오르므로 어느 쪽에서나 걸어 오른다 */
const RISES: readonly { at: Strip; height: number }[] = [
  { at: disc(372, 879, 10), height: 0.25 },
  { at: strip([494, 908], [505, 906], 9), height: 0.35 },
  { at: strip([626, 826], [638, 838], 14), height: 0.3 },
  { at: disc(498, 762, 17), height: 0.4 },
  { at: disc(384, 922, 9), height: 0.2 },
  { at: strip([712, 887], [745, 900], 6), height: 0.35 },
  ...WASH_WAY.map((at) => ({ at, height: 0.35 })),
  { at: disc(396, 784, 9), height: 0.35 },
]
const EDGE = 2.5

/** 뭍 안에 고인 발목 물 */
const PUDDLES: readonly Strip[] = [
  disc(336, 960, 7),
  strip([366, 948], [380, 956], 6),
  strip([430, 900], [440, 868], 4),
  disc(470, 896, 8),
  strip([530, 896], [548, 892], 5),
  strip([574, 848], [588, 856], 6),
  // 수차가 돌던 물길
  strip([612, 814], [640, 850], 3.5),
  strip([556, 806], [574, 806], 5),
  disc(512, 736, 6),
  strip([676, 872], [684, 888], 4),
]
const PUDDLE_DEPTH = 0.22
/** 물가의 얕은 물이 끝나는 자리(물가에서 m)와 물가의 깊이(m) */
const SHALLOWS = { width: 3, depth: 0.2 }
const DEEP = 0.9

function distanceTo(x: number, z: number, { from, to }: Strip): number {
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const length2 = dx * dx + dz * dz
  const t = length2 === 0 ? 0 : clamp(((x - from[0]) * dx + (z - from[1]) * dz) / length2, 0, 1)
  const outX = x - from[0] - dx * t
  const outZ = z - from[1] - dz * t
  return Math.sqrt(outX * outX + outZ * outZ)
}

/** 선분이나 원의 가장자리까지의 거리. 안쪽이 양수다 */
const depthOf = (x: number, z: number, at: Strip) => at.half - distanceTo(x, z, at)

/** 볼록한 다각형의 변까지의 거리. 꼭짓점은 화면에서 시계 방향으로 적고, 안쪽이 양수다 */
export function depthInConvex(x: number, z: number, polygon: readonly Vec2[]): number {
  let least = Number.POSITIVE_INFINITY
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]
    const b = polygon[(i + 1) % polygon.length]
    const dx = b.x - a.x
    const dz = b.z - a.z
    const cross = dx * (z - a.z) - dz * (x - a.x)
    least = Math.min(least, cross / Math.sqrt(dx * dx + dz * dz))
  }
  return least
}

const rise = (t: number) => {
  const u = clamp(t, 0, 1)
  return u * u * (3 - 2 * u)
}

/** 못골의 둘레까지의 거리 */
function borderDistance(x: number, z: number): number {
  let least = Math.hypot(x - FOUNDRY.x, z - FOUNDRY.z) - FOUNDRY.radius
  for (const side of [WEST_SIDE, EAST_SIDE]) {
    for (let i = 1; i < side.length; i++) {
      least = Math.min(least, distanceTo(x, z, { from: side[i - 1], to: side[i], half: 0 }))
    }
  }
  return least
}

const START_BOUNDS = { left: 296, right: 422, top: 900, bottom: 975 }

/** 물가가 뭍의 모양에서 벗어나는 거리(m)와 굽이의 길이(m) */
const SHORE = { sway: 6, wave: 21 }
const swayX = (x: number, z: number, noise: GroundNoise) =>
  x + SHORE.sway * noise(x / SHORE.wave, z / SHORE.wave)
const swayZ = (x: number, z: number, noise: GroundNoise) =>
  z + SHORE.sway * noise(x / SHORE.wave + 71, z / SHORE.wave)

/** 물가까지의 거리(m). 뭍이 양수다 */
export function pondLand(x: number, z: number, noise: GroundNoise): number {
  const isNearStart =
    x > START_BOUNDS.left &&
    x < START_BOUNDS.right &&
    z > START_BOUNDS.top &&
    z < START_BOUNDS.bottom
  if (isNearStart) {
    const inside = depthInConvex(x, z, START_POND)
    if (inside > 0) return Math.max(inside - RIM, depthOf(x, z, THRESHOLD))
  }
  const [swayedX, swayedZ] = [swayX(x, z, noise), swayZ(x, z, noise)]
  let depth = -60
  for (const each of LAND) depth = Math.max(depth, depthOf(swayedX, swayedZ, each))
  for (const each of NARROWS) depth = Math.max(depth, depthOf(x, z, each))
  if (depth <= 0) return depth
  const border = borderDistance(x, z) - BORDER
  return border >= depth ? depth : Math.max(border, Math.min(depth, depthOf(x, z, EXIT)))
}

export const POND_TERRAIN = {
  height(x: number, z: number, noise: GroundNoise): number {
    const land = pondLand(x, z, noise)
    if (land < -3) return -DEEP
    let raised = 0
    for (const { at, height } of RISES) {
      raised = Math.max(raised, height * rise(depthOf(x, z, at) / EDGE))
    }
    let wet = SHALLOWS.depth * (1 - rise(land / SHALLOWS.width))
    const [swayedX, swayedZ] = [swayX(x, z, noise), swayZ(x, z, noise)]
    for (const each of PUDDLES) {
      wet = Math.max(wet, PUDDLE_DEPTH * rise(depthOf(swayedX, swayedZ, each) / EDGE))
    }
    // 단 위에는 물이 고이지 않는다
    const base = 0.05 * noise(x / 17, z / 17) + raised - wet * (1 - rise(raised / 0.2))
    const sink = rise((-land - 0.5) / 2.5)
    return base + (-DEEP - base) * sink
  },
  blocks: (x: number, z: number, noise: GroundNoise): boolean => pondLand(x, z, noise) <= 0,
}
