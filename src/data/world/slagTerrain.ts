// 찌끼벌의 땅(02의 4.3절). 걷는 땅은 낮고 넓은 언덕이고 그 사이는 걸을 수 없는 기름 수렁이다. 수렁은 땅보다 낮아
// 앞을 가리지 않는다. 더 바깥은 쇠찌끼 언덕이 솟아 벌판을 둘러싼다.
import { clamp } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { ASH_BANK, bankHeight } from './forestTerrain.ts'
import {
  chain,
  depthIn,
  disc,
  distanceToStrip,
  leanToCamera,
  rise,
  type Strip,
  strip,
} from './landStrips.ts'
import { EAST_PASS, INSPECT_WAY, pitLand, pitShare, pitSink, pitWall } from './outerTerrain.ts'
import type { GroundNoise } from './pondTerrain.ts'

/** 수렁의 겉면 높이(m). 벌에서 막힌 땅이 이보다 낮으면 기름이 고인 수렁이다. 걷는 땅은 늘 이보다 높다 */
export const SLAG_MIRE_LEVEL = -0.45
export const MIRE_BED = -1

/** 솥지기의 터(02의 10.2절). 문을 지나는 목 말고는 드나들 데가 없다 */
export const KEEPER_YARD: Readonly<Vec2> & { radius: number } = { x: 902, z: 230, radius: 22 }
const YARD_SEAL = 26
const YARD: readonly Strip[] = [
  disc(KEEPER_YARD.x, KEEPER_YARD.z, KEEPER_YARD.radius + 0.5),
  // 문의 폭(10 m)보다 좁아야 한다
  strip([883, 249], [889, 243], 4.4),
]

/** 폭이 곧 규칙인 곳. 가장자리를 흔들지 않는다 */
const NARROWS: readonly Strip[] = [
  // 문 앞에서 숨을 고르는 자리
  strip([872, 260], [880.5, 251.5], 10),
  // 모루 제단. 파도가 끊기는 24 m 안이 모두 걷는 땅이다
  disc(922, 514, 27),
  // 수렁 종에서 그을음 둑으로 뻗은 둑길
  strip([881, 716], [884, 769], 5),
]

const LAND: readonly Strip[] = [
  // 안쪽 둘레길에서 굴뚝 종까지. 북쪽에 첫 쇠침꾼의 언덕이 있다
  ...chain(16, [630, 512], [712, 520]),
  disc(677, 501, 22),
  disc(724, 506, 21),
  ...chain(15, [712, 520], [762, 558], [806, 570], [858, 560], [900, 524], [916, 470]),
  disc(757, 554, 21),
  // 바가지 야영지
  disc(806, 587, 31),
  disc(847, 562, 20),
  disc(893, 530, 21),
  disc(915, 473, 21),
  // 빗물 담금통
  ...chain(15, [916, 470], [894, 408], [848, 372], [816, 340]),
  disc(899, 419, 20),
  disc(904, 391, 16),
  disc(859, 380, 21),
  // 기름 관 야영지와 바깥 둘레길의 첫머리
  disc(799, 332, 31),
  chain(11, [816, 340], [804, 300], [790, 280])[1],
  // 솥지기 터까지
  ...chain(15, [816, 340], [850, 284], [868, 264]),
  disc(833, 312, 20),
  // 두 길 사이로 파고든 좁은 수렁을 메운다
  disc(817, 300, 9),
  disc(861, 272, 20),
  // 샛길과 수렁 종
  ...chain(11, [806, 570], [826, 628], [862, 672], [876, 706]),
  disc(829, 632, 20),
  disc(865, 681, 18),
  disc(880, 713, 17),
  // 동쪽 고개와 검수장 비문
  ...EAST_PASS,
  ...INSPECT_WAY,
]

/** 못골의 경계에서 이만큼은 못골이 예전부터 섞어 온 높은 땅 그대로다(m). 못골의 높이가 바뀌지 않는다 */
const POND_KEEP = 13
const POND_SIDE = chain(0, [512, 512], [672, 712], [770, 835], [934, 1024])
/** 이보다 먼 곳은 가장자리까지의 거리를 재지 않는다. 수렁의 가장 넓은 폭보다 길다(m) */
const REACH = 26

/** 가장자리가 모양에서 벗어나는 거리(m)와 굽이의 길이(m) */
const EDGE = { sway: 5, wave: 23 }

/** 수렁까지의 거리(m). 걷는 땅이 양수다. 대주조당의 바깥 띠도 이것을 읽어 경계에서 어긋나지 않는다 */
export function slagLand(x: number, z: number, noise: GroundNoise): number {
  const yard = Math.hypot(x - KEEPER_YARD.x, z - KEEPER_YARD.z)
  if (yard < YARD_SEAL) return depthIn(x, z, YARD)
  const swayedX = x + EDGE.sway * noise(x / EDGE.wave + 11, z / EDGE.wave)
  const swayedZ = z + EDGE.sway * noise(x / EDGE.wave, z / EDGE.wave + 83)
  const depth = depthIn(swayedX, swayedZ, LAND, depthIn(x, z, NARROWS, pitLand(x, z, -REACH)))
  return Math.min(depth, yard - YARD_SEAL)
}

/** 첫 쇠침꾼이 홀로 선 낮은 언덕의 꼭대기 */
export const FIRST_NEEDLE_HILL: Readonly<Vec2> = { x: 677, z: 497 }
/** 둥근 언덕. 꼭대기의 높이(m)와 비탈의 폭(m). 어느 쪽에서나 걸어 오른다 */
const MOUNDS: readonly { at: Strip; height: number; foot: number }[] = [
  { at: disc(FIRST_NEEDLE_HILL.x, FIRST_NEEDLE_HILL.z, 11.5), height: 1.5, foot: 7.5 },
  { at: disc(880, 714, 15), height: 0.8, foot: 6 },
]

/** 대주조당의 바닥 위로 솟은 언덕. 두 지역이 함께 읽는다 */
export function slagMound(x: number, z: number): number {
  let top = 0
  for (const { at, height, foot } of MOUNDS) {
    top = Math.max(top, height * rise((at.half - distanceToStrip(x, z, at)) / foot))
  }
  return top
}

const FLOOR = 0.5
/** 찌끼 굴의 바닥(m). 수렁의 겉면보다 높다 */
export const PIT_FLOOR = 0
/** 서북에서 동남으로 비스듬히 누운 낮은 언덕(02의 4.3절: 높이차 3 m 이하) */
const SWELL = { height: 0.65, across: 25, along: 70 }

export function slagFloor(x: number, z: number, noise: GroundNoise): number {
  // 첫 언덕은 대주조당과 걸쳐 있어 그 둘레는 평평하다
  const fade = clamp((x - 700) / 30, 0, 1)
  const swell = noise((x + z) / SWELL.across + 5, (x - z) / SWELL.along)
  return FLOOR - 0.1 * (1 - fade) + SWELL.height * fade * swell + slagMound(x, z)
}

export const SLAG_TERRAIN = {
  height(x: number, z: number, noise: GroundNoise): number {
    const high = 4 + 0.9 * noise(x / 24, z / 24)
    if (-depthIn(x, z, POND_SIDE) < POND_KEEP) return high
    const land = slagLand(x, z, noise)
    const flat = slagFloor(x, z, noise)
    const floor = flat + (PIT_FLOOR - flat) * pitSink(x, z)
    if (land >= 0) return floor
    const away = -land
    const mire = floor + (MIRE_BED - floor) * rise((away - 0.2) / 1.7)
    const width = 13 + 5 * noise(x / 34 + 7, z / 34)
    const open = away <= width ? mire : Math.min(MIRE_BED + (away - width) * 0.9, high)
    // 솥지기의 터는 찌끼 언덕이 우묵하게 둘러싼다
    const yard = Math.hypot(x - KEEPER_YARD.x, z - KEEPER_YARD.z)
    const ring = clamp((40 - yard) / 7, 0, 1)
    const pit = pitShare(x, z)
    if (ring === 0 && pit === 0) return open
    const lean = leanToCamera(x, z, land, (px, pz) => slagLand(px, pz, noise))
    const heap = floor + bankHeight(away, lean, ASH_BANK.high)
    if (pit > 0) return open + (floor + pitWall(away, lean) - open) * pit
    return open + (heap - open) * ring
  },
  blocks: (x: number, z: number, noise: GroundNoise): boolean => slagLand(x, z, noise) <= 0,
}
