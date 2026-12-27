// 숯막 숲의 땅(02의 4.2절). 걷는 땅은 못골처럼 선분과 원의 묶음이고, 나머지는 가파른 재 둔덕이다.
// 둔덕에는 고사목이 빽빽해(배치의 `scatter`) 막힌 까닭이 보인다.
import { clamp } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { chain, depthIn, disc, FAR, leanToCamera, type Strip, strip } from './landStrips.ts'
import { LEDGER_WAY, pitLand, pitShare, pitSink, pitWall, WEST_PASS } from './outerTerrain.ts'
import type { GroundNoise } from './pondTerrain.ts'

/**
 * 안쪽 둘레길의 서쪽 토막과 서쪽 탕도의 첫머리. 안뜰의 담장에서 길 건너까지 트여 있어 담장이 북동쪽을 막는다.
 * 북쪽 끝은 무너진 공중 버팀이 막는다. 능선을 만들 때 고리를 잇는다
 */
const WEST_WAY: readonly Strip[] = [
  ...chain(13, [496, 636], [464, 627], [424, 600], [397, 560], [387, 512], [388, 496]),
  // 길과 담장 사이
  ...chain(12, [480, 619], [448, 604], [420, 576], [403, 540], [400, 512], [401, 498]),
  strip([387, 512], [304, 508], 14),
]

/** 숯어미의 터(02의 10.1절). 문을 지나는 목 말고는 드나들 데가 없다 */
export const CHAR_YARD: Readonly<Vec2> & { radius: number } = { x: 124, z: 800, radius: 20 }
/** 터의 가운데에서 이만큼은 아래 셋만 걷는 땅이다. 문(25 m)의 바로 안쪽까지다 */
const YARD_SEAL = 25.4
const YARD: readonly Strip[] = [
  disc(CHAR_YARD.x, CHAR_YARD.z, CHAR_YARD.radius + 0.5),
  // 문의 폭(10 m)보다 좁아야 한다
  strip([137.5, 775.3], [132.5, 784.5], 4.4),
]

/** 폭이 곧 규칙인 곳. 가장자리를 흔들지 않는다 */
const NARROWS: readonly Strip[] = [
  // 문 앞에서 숨을 고르는 자리
  strip([142, 760], [138.5, 773], 10),
  // 모루 제단. 파도가 끊기는 24 m 안이 모두 걷는 땅이다
  disc(116, 594, 27),
]

const LAND: readonly Strip[] = [
  // 아궁이 종에서 숯가마 야영지까지
  disc(299, 500, 19),
  ...chain(15, [318, 508], [280, 496], [240, 444]),
  disc(260, 472, 21),
  disc(222, 423, 31),
  // 바깥 둘레길의 숲 토막과 재 덮인 굴의 둑 앞
  ...chain(13, [240, 444], [196, 360], [188, 290]),
  disc(201, 367, 19),
  disc(186, 306, 20),
  strip([184, 292], [148, 256], 11),
  // 숯쟁이 담금통
  ...chain(15, [240, 444], [180, 428], [128, 466], [98, 520]),
  disc(180, 432, 20),
  disc(146, 456, 20),
  strip([128, 466], [112, 455], 13),
  disc(110, 454, 14),
  disc(103, 508, 20),
  // 숯마당 모루 제단
  ...chain(15, [98, 520], [140, 580], [172, 640]),
  disc(124, 556, 20),
  strip([140, 580], [116, 594], 16),
  disc(161, 621, 21),
  // 장작 야영지의 골목
  disc(172, 640, 18),
  ...chain(15, [172, 640], [168, 700], [150, 740]),
  disc(196, 685, 27),
  disc(186, 661, 11),
  disc(164, 712, 19),
  disc(148, 744, 19),
  // 샛길과 잿골 종
  ...chain(11, [172, 640], [224, 664], [262, 704], [274, 734]),
  disc(230, 670, 19),
  disc(252, 694, 14),
  disc(277, 739, 17),
  // 서쪽 고개와 숯막 비문
  ...WEST_PASS,
  ...LEDGER_WAY,
]

/** 안쪽 둘레길 서쪽의 걷는 땅까지. 대주조당과 숲의 지형이 함께 읽어 경계에서 어긋나지 않는다 */
export const westWay = (x: number, z: number): number => depthIn(x, z, WEST_WAY)

/** 가장자리가 모양에서 벗어나는 거리(m)와 굽이의 길이(m) */
const EDGE = { sway: 5, wave: 19 }

/** 둔덕까지의 거리(m). 걷는 땅이 양수다 */
export function forestLand(x: number, z: number, noise: GroundNoise): number {
  const yard = Math.hypot(x - CHAR_YARD.x, z - CHAR_YARD.z)
  if (yard < YARD_SEAL) return depthIn(x, z, YARD)
  const swayedX = x + EDGE.sway * noise(x / EDGE.wave, z / EDGE.wave + 37)
  const swayedZ = z + EDGE.sway * noise(x / EDGE.wave + 53, z / EDGE.wave)
  const narrow = Math.max(westWay(x, z), pitLand(x, z))
  const depth = depthIn(swayedX, swayedZ, LAND, depthIn(x, z, NARROWS, narrow))
  return Math.min(depth, yard - YARD_SEAL)
}

const FLOOR = 0.4
/** 재 덮인 굴의 바닥(m) */
const PIT_FLOOR = 0
/**
 * 둔덕의 경사와 높이(m). 보행 한계 0.6보다 훨씬 가파르다. 화면 아래쪽(남서쪽)의 둔덕은 앞에 선 사람을 가리지 않게
 * 낮게 시작해 멀어지며 높아진다
 */
export const ASH_BANK = { slope: 1.6, low: 1.9, lowUntil: 5, high: 4 }
/** 못골의 경계에서 이만큼은 못골이 예전부터 섞어 온 높은 땅 그대로다(m). 못골의 높이가 바뀌지 않는다 */
const POND_KEEP = 13
const POND_SIDE: readonly Strip[] = chain(0, [512, 512], [352, 716], [250, 826], [90, 1024])

/** 걷는 땅의 바깥. `away`는 가장자리에서 벗어난 거리, `lean`은 화면 아래쪽을 향한 정도(0~1)다 */
export function bankHeight(away: number, lean: number, top: number): number {
  const low = Math.min(ASH_BANK.low + Math.max(away - ASH_BANK.lowUntil, 0) * 0.6, top)
  return Math.min(away * ASH_BANK.slope, top, top + (low - top) * lean)
}

/** 완만한 물결(02의 4.2절: 높이차 1.5 m 이하, 파장 40 m쯤) */
const WAVE = { height: 0.55, length: 21 }

export const FOREST_TERRAIN = {
  height(x: number, z: number, noise: GroundNoise): number {
    const high = ASH_BANK.high + 0.9 * noise(x / 24, z / 24)
    if (-depthIn(x, z, POND_SIDE) < POND_KEEP) return high
    const land = forestLand(x, z, noise)
    if (land <= -FAR) return high
    // 담장 곁의 바닥은 대주조당과 같은 높이다
    const wave = WAVE.height * clamp((330 - x) / 30, 0, 1)
    const open = FLOOR + wave * noise(x / WAVE.length + 9, z / WAVE.length)
    const floor = open + (PIT_FLOOR - open) * pitSink(x, z)
    if (land >= 0) return floor
    const lean = leanToCamera(x, z, land, (px, pz) => forestLand(px, pz, noise))
    const share = pitShare(x, z)
    const bank = bankHeight(-land, lean, high - floor)
    return floor + bank + (pitWall(-land, lean) - bank) * share
  },
  /** 길가와 POI의 둘레는 땅을 고르느라 둔덕이 완만해진다. 그래도 가장자리에서 막는다 */
  blocks: (x: number, z: number, noise: GroundNoise): boolean => forestLand(x, z, noise) <= 0,
}
