// 못골 스테이지의 땅(02의 4.1절). 옛 못골은 `POND_TERRAIN`이 그대로 맡고, 그 북쪽과 서쪽과 동쪽에 새 땅을 잇는다:
// 물에 잠긴 논, 갈대밭과 빨래터, 물막이 둑, 물레방아 골, 굴림바퀴의 터. 나머지는 깊은 물이고, 골의 둘레만 둔덕이다.
import { chain, depthIn, disc, leanToCamera, rise, type Strip, strip } from '../landStrips.ts'
import { type GroundNoise, POND_TERRAIN, pondLand } from '../pondTerrain.ts'

/** 굴림바퀴의 터. 반경 17 m가 싸움터이고 18 m에 담이 선다 */
export const WHEEL_YARD = { x: 640, z: 240, radius: 17 } as const
/** 출구의 문. 터의 북쪽 담에서 둑으로 나간다 */
export const POND_EXIT_GATE = { x: 640, z: 213 } as const

// ── 뭍 ──

/** 논. 둑이 갈라놓은 네모가 물에 잠겨 있다 */
const PADDIES: readonly Strip[] = [
  ...chain(32, [508, 638], [560, 626], [612, 604]),
  disc(484, 622, 30),
  strip([540, 600], [562, 574], 30),
]
/** 갈대밭과 거기서 골로 돌아 오르는 물가 */
const MARSH: readonly Strip[] = [
  ...chain(20, [478, 620], [430, 604], [384, 588], [340, 566]),
  disc(392, 592, 29),
  disc(330, 564, 33),
  ...chain(20, [330, 566], [286, 596], [252, 632]),
  disc(262, 616, 30),
  ...chain(17, [330, 566], [296, 520], [300, 470], [344, 432]),
  disc(300, 480, 28),
  ...chain(16, [344, 432], [400, 418], [452, 428], [510, 416], [548, 410]),
  disc(424, 422, 26),
]
const DRY: readonly Strip[] = [
  // 못골의 옛 출구에서 논으로
  ...chain(13, [514, 720], [515, 690], [518, 660]),
  // 무너진 빨래터
  ...chain(14, [252, 632], [226, 680], [222, 716]),
  disc(226, 748, 30),
  // 물막이 둑의 섬들
  disc(778, 566, 29),
  ...chain(15, [778, 566], [826, 540], [850, 496]),
  disc(854, 486, 29),
  ...chain(13, [852, 488], [846, 430], [806, 392]),
  disc(802, 388, 26),
  ...chain(12, [778, 570], [800, 630], [814, 684]),
  disc(816, 690, 21),
]
/** 물레방아 골 */
const VALLEY: readonly Strip[] = [
  ...chain(20, [566, 572], [600, 528], [606, 486], [584, 446], [560, 412]),
  disc(608, 502, 28),
  disc(556, 408, 29),
  ...chain(19, [560, 412], [584, 372], [624, 346], [664, 330]),
  disc(666, 326, 25),
]
/** 터로 드는 목 */
const MOUTH = chain(13, [668, 322], [670, 292], [660, 264])
const SWAYED: readonly Strip[] = [...PADDIES, ...MARSH, ...DRY, ...VALLEY, ...MOUTH]

/** 곧은 둑길. 물가를 흔들지 않는다 */
const DIKES: readonly Strip[] = [
  ...chain(6, [634, 598], [700, 588], [758, 570]),
  ...chain(6, [790, 378], [748, 352], [688, 332]),
]
/** 터와 출구. 담과 문이 막는 폭이 곧 규칙이라 흔들지 않는다 */
const YARD: readonly Strip[] = [
  disc(WHEEL_YARD.x, WHEEL_YARD.z, 23),
  strip([654, 254], [662, 266], 8),
  strip([640, 222], [640, 192], 4.2),
  disc(640, 186, 9),
]
const STRAIGHT: readonly Strip[] = [...DIKES, ...YARD]

/** 넓은 땅을 가르는 깊은 못. 길은 이것을 비켜 간다 */
const HOLES: readonly Strip[] = [
  // 논의 가라앉은 배미
  strip([470, 640], [482, 646], 8),
  strip([560, 652], [574, 647], 7),
  strip([588, 578], [596, 574], 7),
  strip([492, 606], [506, 600], 7),
  strip([620, 622], [628, 618], 6),
  // 갈대밭의 물웅덩이
  disc(386, 608, 8),
  disc(348, 552, 9),
  disc(312, 580, 8),
  disc(262, 606, 8),
  disc(312, 488, 8),
  disc(424, 434, 8),
  // 물레방아가 돌던 못
  strip([622, 506], [618, 488], 6),
  strip([538, 396], [546, 388], 7),
  disc(873, 473, 7),
  disc(790, 556, 6),
]

const SHORE = { sway: 6, wave: 21 }

/** 새 땅의 물가까지의 거리(m). 뭍이 양수다 */
export function newPondLand(x: number, z: number, noise: GroundNoise): number {
  const swayedX = x + SHORE.sway * noise(x / SHORE.wave, z / SHORE.wave)
  const swayedZ = z + SHORE.sway * noise(x / SHORE.wave + 71, z / SHORE.wave)
  const depth = depthIn(x, z, STRAIGHT, depthIn(swayedX, swayedZ, SWAYED))
  return depth > 0 ? Math.min(depth, -depthIn(swayedX, swayedZ, HOLES)) : depth
}

// ── 높낮이 ──

/** 걸어 오르는 낮은 단 */
const RISES: readonly { at: Strip; height: number }[] = [
  ...DIKES.map((at) => ({ at, height: 0.45 })),
  { at: disc(532, 662, 9), height: 0.35 },
  { at: disc(292, 470, 9), height: 0.35 },
  { at: disc(226, 748, 20), height: 0.3 },
  { at: disc(778, 564, 15), height: 0.35 },
  { at: disc(854, 486, 19), height: 0.35 },
  { at: disc(802, 388, 14), height: 0.3 },
  { at: disc(816, 690, 13), height: 0.4 },
  { at: disc(604, 520, 8), height: 0.3 },
  { at: disc(556, 408, 19), height: 0.35 },
  { at: disc(668, 322, 13), height: 0.4 },
  { at: disc(WHEEL_YARD.x, WHEEL_YARD.z, 23), height: 0.35 },
  { at: strip([640, 222], [640, 186], 7), height: 0.35 },
]
/** 골을 따라 흐르는 발목 깊이의 물길 */
const RACES: readonly Strip[] = [
  ...chain(3.4, [592, 548], [618, 516]),
  ...chain(3.4, [616, 482], [594, 440], [574, 424], [566, 392], [602, 350], [640, 338]),
  // 빨래터의 물
  ...chain(4, [240, 700], [236, 738], [246, 764]),
]
const EDGE = 2.5
const DEEP = 0.9
const SHALLOWS = { width: 3, depth: 0.2 }
const RACE_DEPTH = 0.22

/** 배미의 크기와 논둑(m). 카메라에 비스듬하도록 돌려 놓았다 */
const PLOT = { along: 23, across: 15, bund: 1, slope: 1.8, height: 0.24, depth: 0.2 }
const TURN = { cos: Math.cos(-0.3), sin: Math.sin(-0.3) }

/** 가장 가까운 논둑의 가운데까지의 거리(m) */
function toBund(x: number, z: number): number {
  const u = (x * TURN.cos + z * TURN.sin) / PLOT.along
  const row = (z * TURN.cos - x * TURN.sin) / PLOT.across
  // 줄마다 반 칸씩 어긋나 벽돌처럼 놓인다
  const v = u + (Math.floor(row) % 2) * 0.5
  const near = (t: number) => Math.min(t - Math.floor(t), Math.ceil(t) - t)
  return Math.min(near(v) * PLOT.along, near(row) * PLOT.across)
}

/** 골의 둔덕: 경사, 화면 위쪽과 아래쪽의 높이(m). 아래쪽이 높으면 그 앞에 선 사람을 가린다 */
const MOUND = { slope: 1.25, high: 4.2, low: 1.3 }
/** 골의 둘레에서만 1이다. 논과 터와 만나는 곳에서 물로 풀린다 */
const inValley = (z: number) => rise((z - 296) / 26) * rise((556 - z) / 26)

function newHeight(x: number, z: number, land: number, noise: GroundNoise): number {
  const paddy = rise(depthIn(x, z, PADDIES, -2) / 6)
  const bund = paddy > 0 ? 1 - rise((toBund(x, z) - PLOT.bund) / PLOT.slope) : 0
  let raised = paddy * bund * PLOT.height
  for (const { at, height } of RISES) {
    raised = Math.max(raised, height * rise(depthIn(x, z, [at], 0) / EDGE))
  }
  const marsh = rise(depthIn(x, z, MARSH, -2) / 6)
  const pool =
    marsh *
    0.2 *
    rise(0.45 + 1.1 * noise((x + 0.6 * z) / 13, (z - 0.6 * x) / 13) + 0.4 * noise(x / 5, z / 5))
  const race = RACE_DEPTH * rise(depthIn(x, z, RACES, 0) / 1.8)
  const shallow = SHALLOWS.depth * (1 - rise(land / SHALLOWS.width))
  const wet = Math.max(shallow, pool, race, paddy * PLOT.depth)
  const base = 0.05 * noise(x / 17, z / 17) + raised - wet * (1 - rise(raised / 0.2))
  if (land >= 0) return base
  const sunk = base + (-DEEP - base) * rise((-land - 0.5) / 2.5)
  const valley = inValley(z) * rise((depthIn(x, z, VALLEY) + 13) / 5)
  if (valley === 0) return sunk
  const lean = leanToCamera(x, z, land, (px, pz) => newPondLand(px, pz, noise))
  const top = MOUND.high + (MOUND.low - MOUND.high) * lean + 0.5 * noise(x / 8, z / 8)
  const mound = base + Math.min(-land * MOUND.slope, top)
  return sunk + (mound - sunk) * valley
}

/** 옛 못골이 닿는 상자. 밖에서는 재지 않는다 */
const OLD = { left: 285, right: 785, top: 690, bottom: 992 }
const inOld = (x: number, z: number) =>
  x > OLD.left && x < OLD.right && z > OLD.top && z < OLD.bottom

export const POND_STAGE_TERRAIN = {
  height(x: number, z: number, noise: GroundNoise): number {
    const land = newPondLand(x, z, noise)
    const fresh = land > -13 ? newHeight(x, z, land, noise) : -DEEP
    return inOld(x, z) ? Math.max(POND_TERRAIN.height(x, z, noise), fresh) : fresh
  },
  blocks: (x: number, z: number, noise: GroundNoise): boolean =>
    newPondLand(x, z, noise) <= 0 && (!inOld(x, z) || pondLand(x, z, noise) <= 0),
}

const STILL: GroundNoise = () => 0
/** 물가를 흔들지 않은 새 땅. 나무와 갈대의 자리를 고를 때 쓴다. 물가는 많아야 6 m쯤 어긋난다 */
export const roughLand = (x: number, z: number): number => newPondLand(x, z, STILL)
export const inMarsh = (x: number, z: number): boolean => depthIn(x, z, MARSH, -1) > 0
export const inPaddies = (x: number, z: number): boolean => depthIn(x, z, PADDIES, -1) > 0
