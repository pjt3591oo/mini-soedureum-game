// 숯막 숲 스테이지의 땅(02의 4.2절). 서쪽의 옛 숲은 `forestTerrain.ts`의 모양 그대로이고, 동쪽에 숯막 마을, 타 버린
// 비탈, 버려진 가마터, 쓰러진 거목의 골짜기, 재 웅덩이를 이어 붙인다. 막는 것은 모두 가파른 재 둔덕이다.
import { clamp } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { ASH_BANK, bankHeight, forestLand } from '../forestTerrain.ts'
import {
  chain,
  depthIn,
  disc,
  distanceToStrip,
  FAR,
  leanToCamera,
  rise,
  type Strip,
  strip,
} from '../landStrips.ts'
import { pitShare, pitSink, pitWall } from '../outerTerrain.ts'
import type { GroundNoise } from '../pondTerrain.ts'
import type { StageTerrain } from './stageMap.ts'

/** 마을 빈터의 가운데와 걷는 땅의 반경(m) */
export const KILN_TOWN: Readonly<Vec2> = { x: 806, z: 822 }
const TOWN_RADIUS = 36

/** 출구의 문. 앞마당(북동쪽)을 본다 */
export const EXIT_GATE: Readonly<Vec2> = { x: 194, z: 868 }
export const EXIT_SPOT: Readonly<Vec2> = { x: 183, z: 901 }

/** 폭이 곧 규칙인 곳. 가장자리를 흔들지 않는다 */
const NARROWS: readonly Strip[] = [
  disc(KILN_TOWN.x, KILN_TOWN.z, TOWN_RADIUS),
  // 출구의 문 앞에서 쐐기를 박는 자리와 문 뒤의 목. 목은 문의 폭(10 m)보다 좁아야 한다
  disc(198.5, 855, 9.5),
  strip([198, 856], [187, 889], 4.4),
  disc(EXIT_SPOT.x, EXIT_SPOT.z - 1, 9),
]

const LAND: readonly Strip[] = [
  // ── 시작과 마을 ──
  disc(906, 918, 17),
  ...chain(12, [906, 918], [872, 898], [842, 868], [826, 846]),
  // 마을에서 타 버린 비탈로
  ...chain(14, [784, 812], [766, 788], [750, 742], [742, 700]),
  disc(738, 668, 45),
  disc(778, 636, 31),
  disc(698, 652, 28),
  // ── 숯 나르던 길: 비탈에서 옛 둘레길까지 ──
  ...chain(14, [706, 652], [662, 636], [618, 662], [570, 652], [530, 630], [494, 634]),
  disc(612, 664, 22),
  disc(546, 642, 21),
  // ── 재 웅덩이: 마을의 서쪽에서 옛 숲의 잿골까지 ──
  ...chain(12, [792, 830], [764, 848], [716, 864], [664, 852]),
  disc(654, 848, 38),
  disc(610, 876, 31),
  disc(632, 814, 20),
  ...chain(13, [612, 870], [566, 868], [520, 846]),
  disc(500, 838, 29),
  ...chain(13, [488, 830], [456, 804], [430, 768], [424, 724]),
  disc(426, 722, 22),
  ...chain(12, [426, 722], [440, 676], [462, 632]),
  ...chain(12, [420, 726], [378, 748], [334, 764], [286, 757]),
  disc(352, 760, 18),
  // 웅덩이에서 숯길로 오르는 지름길
  ...chain(11, [632, 814], [646, 764], [630, 712], [612, 676]),
  // ── 버려진 가마터 ──
  ...chain(13, [780, 636], [810, 602], [830, 556]),
  disc(838, 520, 37),
  disc(874, 498, 20),
  ...chain(13, [838, 500], [832, 464], [804, 414]),
  disc(796, 404, 22),
  // 가마터 동쪽의 막다른 샛길
  ...chain(10, [876, 502], [912, 520], [930, 560], [934, 584]),
  disc(934, 588, 15),
  // ── 쓰러진 거목의 골짜기 ──
  ...chain(14, [796, 404], [748, 372], [700, 352]),
  ...chain(21, [700, 352], [640, 338], [580, 350], [520, 340], [474, 312]),
  disc(644, 334, 34),
  disc(550, 344, 33),
  ...chain(13, [474, 312], [444, 262], [420, 218], [400, 200]),
  disc(440, 254, 19),
  // 뿌리가 들린 자리로 도는 북쪽 길
  ...chain(12, [508, 332], [522, 274], [562, 228], [606, 204]),
  disc(624, 194, 30),
  ...chain(12, [640, 196], [694, 210], [738, 250], [746, 302], [724, 354]),
  disc(734, 246, 19),
  // ── 가운데의 검은 덤불 밭 ──
  ...chain(13, [552, 350], [540, 400], [500, 440], [446, 470], [400, 498]),
  disc(520, 418, 32),
  ...chain(12, [500, 440], [556, 484], [596, 536], [614, 600], [614, 650]),
  disc(574, 502, 32),
  // ── 옛 숲의 끝에서 출구로. 잿골 종과도 이어진다 ──
  ...chain(12, [160, 716], [196, 750], [214, 794], [208, 830]),
  disc(206, 830, 20),
  ...chain(11, [272, 750], [246, 790], [216, 822]),
]

/** 가장자리가 모양에서 벗어나는 거리(m)와 굽이의 길이(m) */
const EDGE = { sway: 5, wave: 19 }

/** 옛 숲의 모양이 듣는 자리. 이 밖에는 벌과 능선의 굴이 함께 적혀 있다 */
const isOldWood = (x: number, z: number) => x < 512 && z > 135

/** 둔덕까지의 거리(m). 걷는 땅이 양수다 */
export function charWoodLand(x: number, z: number, noise: GroundNoise): number {
  const old = isOldWood(x, z) ? forestLand(x, z, noise) : -FAR
  const swayedX = x + EDGE.sway * noise(x / EDGE.wave, z / EDGE.wave + 37)
  const swayedZ = z + EDGE.sway * noise(x / EDGE.wave + 53, z / EDGE.wave)
  return depthIn(swayedX, swayedZ, LAND, depthIn(x, z, NARROWS, Math.max(old, -FAR)))
}

/** 땅의 큰 오르내림. 옛 숲에는 없다. `line`에서 `reach`(m)까지에 걸쳐 `height`만큼 솟거나 가라앉는다 */
const RELIEF: readonly { line: readonly Strip[]; reach: number; height: number }[] = [
  // 타 버린 비탈
  { line: [strip([770, 610], [730, 670], 0)], reach: 95, height: 7 },
  // 거목의 골짜기
  { line: chain(0, [720, 356], [640, 338], [560, 346], [500, 332]), reach: 70, height: -4.5 },
  // 뿌리가 들린 둔덕
  { line: [disc(640, 196, 0)], reach: 90, height: 4 },
  // 재 웅덩이
  { line: [strip([652, 850], [612, 872], 0)], reach: 60, height: -3 },
  { line: [disc(498, 838, 0)], reach: 52, height: -2 },
]
const relief = (x: number, z: number): number =>
  RELIEF.reduce((sum, { line, reach, height }) => {
    const away = Math.min(...line.map((each) => distanceToStrip(x, z, each)))
    return away >= reach ? sum : sum + height * rise(1 - away / reach)
  }, 0)

const FLOOR = 0.4
/** 완만한 물결 */
const WAVE = { height: 0.55, length: 21 }

export const CHAR_WOOD_TERRAIN: StageTerrain = {
  height(x, z, noise) {
    const high = ASH_BANK.high + 0.9 * noise(x / 24, z / 24)
    const lift = relief(x, z)
    const land = charWoodLand(x, z, noise)
    if (land <= -FAR) return high + lift
    const isOld = isOldWood(x, z)
    const open = FLOOR + WAVE.height * noise(x / WAVE.length + 9, z / WAVE.length)
    const floor = open * (1 - (isOld ? pitSink(x, z) : 0))
    if (land >= 0) return floor + lift
    const lean = leanToCamera(x, z, land, (px, pz) => charWoodLand(px, pz, noise))
    const share = isOld ? pitShare(x, z) : 0
    const bank = bankHeight(-land, lean, high - floor)
    return floor + lift + bank + (pitWall(-land, clamp(lean, 0, 1)) - bank) * share
  },
  /** 길가와 지점의 둘레는 땅을 고르느라 둔덕이 완만해진다. 그래도 가장자리에서 막는다 */
  blocks: (x, z, noise) => charWoodLand(x, z, noise) <= 0,
}
