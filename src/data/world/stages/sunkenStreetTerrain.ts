// 가라앉은 거리의 윗동네(02의 2절). 쇳물에 반쯤 묻힌 옛 도시다. 남서쪽의 둑길에서 마을과 성문을 지나 기운 골목을
// 오르고, 장터에서 굳은 쇳물 강을 다리로 건너 종루 언덕을 넘은 뒤 마른 수로를 따라 계단 앞마당으로 내려온다.
// 집이 곧은 변에 붙어 서야 하므로 가장자리를 잡음으로 흔들지 않는다.
import type { Vec2 } from '../../../shared/types.ts'
import {
  chain,
  depthIn,
  disc,
  FAR,
  leanToCamera,
  type Point,
  rise,
  type Strip,
  strip,
} from '../landStrips.ts'
import type { GroundNoise } from '../pondTerrain.ts'
import type { StageTerrain } from './stageMap.ts'

/** 걷는 바닥의 표정. 그림과 집을 고르는 데 쓴다 */
export type SunkenLook =
  'dike' | 'town' | 'alley' | 'market' | 'bridge' | 'hill' | 'canal' | 'court'

export const SUNKEN_START: Readonly<Vec2> = { x: 150, z: 806 }
export const LAMP_TOWN: Readonly<Vec2> = { x: 232, z: 746 }

/** 마른 수로의 가운데를 잇는 선. 서쪽 끝이 앞마당으로 오르는 비탈이다 */
export const CANAL_LINE: readonly Point[] = [
  [692, 366],
  [716, 426],
  [702, 486],
  [662, 536],
  [612, 574],
]
/** 다리 둘. 뒤의 것은 가운데가 끊겨 강 쪽으로 조금 뻗다 만다 */
export const BRIDGE_LINE: readonly Point[] = [
  [392, 392],
  [482, 372],
]
const STUB: Strip = strip([372, 512], [404, 520], 6)

/** 문의 폭(10 m)보다 좁은 목. 깨기 전에는 이 너머로 가지 못한다 */
export const EXIT_GATE: Readonly<Vec2> = { x: 508, z: 668 }
export const EXIT_AT: Readonly<Vec2> = { x: 512, z: 690 }

const LAND: Readonly<Record<SunkenLook, readonly Strip[]>> = {
  dike: [disc(150, 806, 19), ...chain(12, [150, 806], [186, 786], [212, 762]), disc(184, 790, 17)],
  town: [
    disc(LAMP_TOWN.x, LAMP_TOWN.z, 31),
    ...chain(11, [240, 730], [262, 700], [270, 668]),
    disc(266, 690, 15),
  ],
  alley: [
    // 성문 안의 작은 마당과 큰 골목
    ...chain(11, [270, 668], [270, 640], [252, 600], [290, 556]),
    disc(270, 640, 20),
    disc(252, 600, 18),
    ...chain(10, [290, 556], [262, 505], [296, 456], [322, 424]),
    disc(290, 556, 20),
    disc(262, 505, 18),
    // 서쪽으로 도는 뒷골목과 기운 집의 안마당
    ...chain(8, [252, 600], [200, 594], [176, 548], [184, 500], [222, 480], [262, 505]),
    disc(172, 546, 23),
    disc(200, 594, 14),
    disc(222, 480, 15),
    // 동쪽 골목. 통행세를 걷던 끊긴 다리로 이어진다
    ...chain(8, [290, 556], [344, 562], [368, 512], [350, 452], [350, 420]),
    disc(344, 562, 18),
    disc(370, 512, 18),
    STUB,
    // 막다른 뒤뜰
    ...chain(7, [270, 640], [318, 640]),
    disc(326, 636, 17),
    // 조합 마당으로 오르는 북쪽 골목
    ...chain(10, [334, 372], [318, 328], [286, 298], [258, 262]),
    disc(318, 328, 16),
    disc(256, 258, 27),
    ...chain(8, [256, 258], [212, 286], [206, 338], [246, 376], [300, 392]),
    disc(207, 330, 17),
  ],
  market: [...chain(33, [334, 404], [364, 388]), disc(318, 414, 24)],
  bridge: [...chain(8, ...BRIDGE_LINE)],
  hill: [
    disc(488, 370, 22),
    ...chain(12, [484, 370], [524, 344], [566, 314], [606, 268]),
    disc(528, 344, 20),
    disc(566, 314, 24),
    disc(612, 258, 33),
    // 밧줄 공방으로 나가는 등성이
    ...chain(10, [612, 258], [662, 226], [704, 222]),
    disc(706, 222, 27),
    // 북서쪽의 묘지 터
    ...chain(9, [528, 344], [520, 292], [538, 246], [586, 250]),
    disc(524, 270, 20),
    // 수로의 머리로 내려가는 길
    ...chain(12, [566, 314], [628, 330], [690, 362]),
    disc(630, 332, 19),
    disc(690, 360, 24),
  ],
  canal: [...chain(12, ...CANAL_LINE), disc(714, 430, 17), disc(700, 488, 17), disc(660, 536, 16)],
  court: [
    // 수로 동쪽의 부둣길. 수로보다 한 길 높다
    ...chain(10, [690, 360], [742, 368], [766, 420], [764, 486], [728, 546], [668, 590]),
    ...chain(10, [668, 590], [618, 612], [566, 606]),
    disc(764, 440, 20),
    ...chain(9, [764, 486], [812, 502]),
    disc(818, 502, 25),
    disc(730, 546, 18),
    disc(664, 592, 18),
    // 수로의 끝에서 앞마당까지
    ...chain(14, [612, 576], [552, 596]),
    disc(604, 584, 20),
    disc(552, 596, 27),
    // 무너진 작은 광장
    ...chain(11, [552, 596], [528, 548], [500, 508]),
    disc(498, 506, 27),
    // 계단 앞마당
    ...chain(13, [552, 600], [514, 622], [478, 626]),
    disc(484, 630, 26),
    // 나가는 길목
    strip([500, 646], [506, 660], 9),
    strip([506, 660], [509, 678], 4.2),
    disc(512, 690, 13),
  ],
}
export const SUNKEN_LOOKS = Object.entries(LAND) as [SunkenLook, readonly Strip[]][]
const ALL = SUNKEN_LOOKS.flatMap(([, strips]) => strips)

/** 걷는 땅의 가장자리까지의 거리(m). 안쪽이 양수다 */
export const sunkenLand = (x: number, z: number): number => depthIn(x, z, ALL)

/** 가장 깊이 든 바닥의 표정 */
export function sunkenLookAt(x: number, z: number): SunkenLook {
  let best: SunkenLook = 'alley'
  let most = Number.NEGATIVE_INFINITY
  for (const [look, strips] of SUNKEN_LOOKS) {
    const depth = depthIn(x, z, strips)
    if (depth > most) [best, most] = [look, depth]
  }
  return best
}

/** 도시를 가르고 흐르다 굳은 쇳물 강. 걷지 못하고 다리로만 건넌다 */
const RIVER: readonly Strip[] = [
  ...chain(24, [430, 60], [420, 160], [396, 250], [424, 320], [437, 380], [430, 440]),
  ...chain(24, [430, 440], [430, 520], [412, 590], [392, 660], [344, 720], [330, 820], [300, 960]),
]
/** 강의 가운데 쪽으로 얼마나 들었는가(m). 밖은 음수다 */
export const riverDepth = (x: number, z: number): number => depthIn(x, z, RIVER)

const FLOOR = 0.4
/** 종루 언덕의 높이, 수로 바닥이 거리보다 낮은 정도, 다리의 등(m) */
const TALL = { hill: 5, canal: 1.4, bridge: 0.7 }
const CANAL_CORE = chain(18, [698, 388], [716, 426], [702, 486], [662, 536], [636, 556])

/** 걷는 바닥의 높이(m). 길 밖에서도 가까운 바닥의 값을 준다 */
export function sunkenFloor(x: number, z: number): number {
  const up = rise(1 - Math.hypot(x - 612, z - 254) / 96)
  const down = rise(depthIn(x, z, CANAL_CORE) / 7)
  const [from, to] = BRIDGE_LINE
  const along = (x - from[0]) / (to[0] - from[0])
  const arch = along > 0 && along < 1 ? Math.sin(Math.PI * along) : 0
  const near = rise(1 - Math.abs(z - (from[1] + (to[1] - from[1]) * along)) / 26)
  return FLOOR + TALL.hill * up - TALL.canal * down + TALL.bridge * arch * near
}

/** 집 뒤로 밀려와 쌓인 쇳물: 화면 위쪽에서 솟는 높이, 아래쪽의 턱, 강의 겉(m) */
const MASS = { front: 1.8, slope: 0.8, up: 2.9, down: 0.35, river: -1.9 }

function outside(x: number, z: number, land: number, noise: GroundNoise): number {
  const floor = sunkenFloor(x, z)
  const away = -land
  const roll = 0.45 * noise(x / 11, z / 11) + 0.2 * noise(x / 4.3, z / 4.3)
  const lean = leanToCamera(x, z, land, sunkenLand)
  const back = Math.max(away - MASS.front, 0)
  const high = floor + Math.min(back * MASS.slope, MASS.up + roll)
  const low = floor + Math.min(back * 0.2, MASS.down) + Math.max(away - 7, 0) * 0.34
  const mass = high + (Math.min(low, high) - high) * lean
  // 강은 거리보다 낮게 패였다. 기슭은 가파르다
  const river = riverDepth(x, z)
  if (river <= 0) return mass
  const bed = MASS.river + 0.5 * roll + 0.25 * noise(x / 23, z / 23)
  return mass + (bed - mass) * rise(Math.min(river / 5, away / 1.4))
}

export const SUNKEN_TERRAIN: StageTerrain = {
  height(x, z, noise) {
    const land = sunkenLand(x, z)
    if (land >= 0) return sunkenFloor(x, z) + 0.04 * noise(x / 13, z / 13)
    if (land <= -FAR && riverDepth(x, z) <= 0)
      return sunkenFloor(x, z) + 3 + 0.9 * noise(x / 19, z / 19) + 0.3 * noise(x / 6, z / 6)
    return outside(x, z, land, noise)
  },
  blocks: (x, z) => sunkenLand(x, z) <= 0,
}
