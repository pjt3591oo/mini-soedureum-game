// 윗동네의 지점과 그 둘레의 건물(02의 3.1절). 적는 법은 `pondPlaces.ts`와 같다. 2 m가 넘는 것은 싸움터의 북쪽과 동쪽에만 둔다.
import { toRadians } from '../../../shared/math.ts'
import { streetMouth } from '../../street.ts'
import {
  at,
  type Place,
  type PondProp,
  pillar,
  poisOf,
  prop,
  ruin,
  sideBell,
  stump,
  templatesOf,
  usablesOf,
} from '../pondPlaces.ts'
import { ashAt, moduleAt, type Structure } from '../structures.ts'
import type { PoiDef, TemplateDef, UsableDef } from '../worldDef.ts'
import { LAMP_BELL, LAMP_TOWN_BUILT } from './sunkenStreetVillage.ts'

const put = (
  kind: Parameters<typeof moduleAt>[0],
  x: number,
  z: number,
  degrees = 45,
  state?: string,
): Structure => ({
  ...moduleAt(kind, at(x, z), toRadians(degrees)),
  ...(state && { state }),
})
const lamp = (x: number, z: number, state = 'lit') => put('streetLamp', x, z, 0, state)
const flow = (x: number, z: number, degrees: number, state = 'still') =>
  put('coldFlow', x, z, degrees, state)

const PROPS: readonly PondProp[] = [
  prop('chest', 'poi.leanCamp', 160.5, 535.5),
  prop('brazier', 'poi.leanCamp', 176, 552),
  prop('chest', 'poi.guildCamp', 260, 239.5),
  prop('brazier', 'poi.guildCamp', 248, 262),
  prop('chest', 'poi.ropeCamp', 719, 206),
  prop('brazier', 'poi.ropeCamp', 703, 226),
  prop('chest', 'poi.quayCamp', 830, 488.5),
  prop('brazier', 'poi.quayCamp', 816, 508),
  { ...prop('quenchVat', 'poi.quayVat', 768, 434), state: 'water' },
]

const BUILT: Readonly<Record<string, readonly Structure[]>> = {
  'poi.lampTownBell': [
    ...LAMP_TOWN_BUILT,
    // ── 둑길 ──
    put('loadWagon', 141, 798, 30),
    lamp(160, 796),
    put('barrels', 163.5, 817, 20),
    flow(136.5, 814, 70),
    ...ruin(178, 776, 12, 'rG'),
    // ── 성문. 홍예 셋이 나란히 섰다. 가운데로 큰길이 지난다 ──
    ...ruin(255.8, 677, 14, 'W'),
    ...[-5, 0, 5].map((along) =>
      put('streetArch', 267 + along * Math.cos(toRadians(14)), 680 + along * 0.242, 14),
    ),
    ...ruin(274.4, 681.8, 14, 'W'),
    put('banner', 260.6, 684.2),
    put('banner', 272.4, 687),
    put('spireTip', 277, 692, 0),
    // ── 성문 안의 작은 마당 ──
    put('streetWell', 279, 631, 0),
    put('packCart', 258, 648, 100),
    flow(282.5, 646, 20),
    put('crucible', 334, 628, 0, 'cold'),
    put('moldRow', 322, 646, 30),
    put('barrels', 313, 629.5, 15),
  ],
  'poi.leanCamp': [
    put('shopStall', 164, 554, 60),
    put('barrels', 187, 536, 10),
    put('packCart', 178, 561, 200),
    flow(159, 547.5, 80, 'warm'),
    ashAt(at(170, 538), 1.6, 0.4),
    lamp(166, 530.5),
    // 뒷골목과 큰 골목에 나앉은 것
    put('barrels', 206, 601, 80),
    flow(247, 611, 40),
    put('streetArch', 230, 597, 97),
    put('barrels', 299, 566, 30),
    flow(267.5, 572, -50, 'warm'),
    put('crucible', 256, 516, 0),
    put('anvil', 268, 494, 20),
    put('streetArch', 303, 447, 39),
    put('barrels', 214, 487, 60),
    put('streetArch', 318, 559, 95),
    put('packCart', 350, 571, 15),
  ],
  'poi.tollPlate': [
    moduleAt('inscriptionPlate', at(378, 500), toRadians(45)),
    lamp(383, 502),
    put('chainHoist', 392, 517, 104),
    put('barrels', 360, 522, 40),
    // 끊긴 다리의 끝
    put('flowCurb', 408.6, 521.2, 104),
    put('railing', 408.4, 525, 118),
  ],
  'poi.oldMarketBell': [
    sideBell(318, 420),
    lamp(311, 414),
    lamp(326, 409.5),
    // ── 무너진 장터. 좌판이 줄지어 섰던 자리다 ──
    put('shopStall', 340, 380, 20),
    put('shopStall', 352, 377, -12),
    put('shopStall', 380, 372, 35),
    put('streetWell', 357, 398, 0),
    put('barrels', 336, 420, 70),
    put('packCart', 372, 412, 160),
    put('barrels', 388, 392, 10),
    flow(327, 432.5, 15, 'warm'),
    flow(384, 414, 70),
    put('siegeCart', 322, 389, 70),
    put('gableRubble', 366, 383, 30),
    put('gableRubble', 346, 415, 100),
    put('armsRack', 330.5, 377.5, 25),
  ],
  'poi.guildCamp': [
    ...ruin(240, 243, -30, 'WB'),
    put('bellCradle', 271, 246, 60),
    put('moldRow', 245, 252, 20),
    put('crucible', 269, 262, 0, 'cold'),
    put('chainHoist', 256, 246, 10),
    flow(243, 271, 60),
    put('barrels', 265, 275, 30),
    // 조합으로 오르는 골목
    put('streetArch', 326.4, 350, -20),
    flow(309, 335, 30, 'warm'),
    put('barrels', 298, 298, 60),
    put('anvil', 201, 322, 20),
    put('barrels', 196, 336, 80),
  ],
  'poi.brokenSpireBell': [
    sideBell(566, 312),
    lamp(573, 305),
    lamp(558, 303.5),
    // ── 다리 어귀 ──
    put('spireTip', 397, 402.5, 0),
    lamp(401, 380),
    lamp(478, 362, 'out'),
    put('siegeCart', 496, 381, 30),
    ...ruin(488, 351, 28, 'WS'),
    put('barrels', 477, 383, 60),
    // ── 언덕으로 오르는 길과 묘지 터 ──
    ...ruin(530, 327, -28, 'BW'),
    stump(517, 352, 0.9),
    ...[
      [514, 266],
      [519, 262],
      [525, 259],
      [530, 263],
      [516, 276],
      [533, 271],
    ].map(([x, z], i) => put('gableRubble', x, z, 40 * i)),
    ashAt(at(524, 270), 1.8, 0.3),
    pillar(541, 262),
    put('deadTree', 511, 281, 0),
    // ── 수로로 내려가는 길 ──
    put('loadWagon', 636, 341, 20),
    flow(620, 325, 50),
    lamp(642, 321),
  ],
  'poi.spirePlate': [
    moduleAt('inscriptionPlate', at(600, 248), toRadians(45)),
    // 꺾인 종루. 윗동강과 종이 앞에 떨어져 있다
    put('belfry', 621, 234.5, 28),
    put('fallenBell', 611, 249, 20),
    put('spireTip', 630, 252, 0),
    put('gableRubble', 624, 249, 70),
    put('gableRubble', 605, 239, 20),
    put('hangingBell', 595, 236, 10, 'fallen'),
    ...ruin(585, 246, -52, 'LB'),
    ...ruin(633, 243, 62, 'LW'),
    stump(596, 271, 1.2),
    stump(603, 281, 0.8),
    ashAt(at(618, 270), 1.9, 0.6),
  ],
  'poi.ropeCamp': [
    put('logPile', 716, 215, 10),
    put('logPile', 696, 236, 60),
    put('chainHoist', 706, 209, 20),
    put('barrels', 724, 224, 80),
    put('loadWagon', 712, 239, 5),
    flow(690, 212, 30),
    put('woodFence', 693, 243, 30),
    ...ruin(655, 216, -24, 'BS'),
  ],
  'poi.quayVat': [
    lamp(774, 428),
    lamp(757, 425, 'out'),
    put('barrels', 776, 442, 80),
    // ── 부둣길 ──
    put('cargoHeap', 742, 360.5, 15),
    put('jetty', 754, 402, 60),
    put('chainHoist', 771, 470, 85),
    put('cargoHeap', 756, 497, 40),
    put('packCart', 726, 556, 40),
    put('barrels', 741, 537, 20),
    put('streetArch', 696, 570, 60),
    flow(655, 597, 20),
    // ── 수로 안. 배와 수문이 남았다 ──
    put('loadWagon', 712, 440, 100),
    put('streetArch', 709.4, 409, -22),
    flow(707, 421, 80, 'warm'),
    flow(706, 499, 30),
    put('barrels', 693, 482, 60),
    put('streetArch', 688.2, 516, 39),
    put('gableRubble', 655, 529, 20),
    put('gableRubble', 668, 545, 80),
    put('spireTip', 645, 546, 0),
  ],
  'poi.quayCamp': [
    put('cargoHeap', 822, 484, 30),
    put('cargoHeap', 834, 499, 80),
    put('barrels', 805, 489, 20),
    put('siegeCart', 826, 514, 120),
    flow(808, 517, 40),
    lamp(813, 482),
    put('chainHoist', 838, 508, 70),
  ],
  'poi.lastCourtBell': [
    sideBell(540, 612),
    lamp(533.5, 605),
    lamp(547.5, 604),
    // ── 앞마당 ──
    put('crucible', 610, 571, 0, 'cold'),
    flow(598, 598, 20),
    put('barrels', 570, 612, 50),
    ...ruin(560, 575, 24, 'BS'),
    put('streetArch', 528, 548, -29),
    // ── 무너진 작은 광장 ──
    put('streetWell', 507, 498, 0),
    put('shopStall', 489, 488, 10),
    put('gableRubble', 482, 512, 60),
    flow(486, 523, 30, 'warm'),
    put('hangingBell', 514, 512, 60, 'fallen'),
    lamp(500, 484),
    // ── 가라앉은 거리로 내려가는 계단 ──
    streetMouth(),
    ...ruin(465, 611, -14, 'LPB'),
    pillar(486.5, 612),
    ...ruin(489, 610, 20, 'BS'),
    lamp(472.5, 616),
    lamp(488.5, 624),
    put('brazier', 470, 624, 0),
    flow(464, 637, 70, 'warm'),
    stump(476, 648, 0.8),
    // ── 나가는 문의 곁 ──
    pillar(500.8, 666.8),
    pillar(515, 669.3),
    lamp(498, 657),
    lamp(519, 683),
    put('barrels', 503, 695, 20),
  ],
}

const HERE = { region: 'region.sunkenStreet' } as const
const PLACES: readonly Place[] = [
  {
    poi: {
      ...{ id: 'poi.lampTownBell', kind: 'sideBell', ...HERE, main: true },
      ...{ district: 'district.lampTown', at: LAMP_BELL },
    },
    radius: 6,
  },
  {
    poi: {
      ...{ id: 'poi.leanCamp', kind: 'camp', ...HERE, main: false },
      ...{ district: 'district.oldMarket', at: at(172, 546) },
    },
    radius: 18,
  },
  {
    poi: {
      ...{ id: 'poi.tollPlate', kind: 'inscription', ...HERE, main: false },
      ...{ district: 'district.oldMarket', at: at(376, 502) },
    },
    radius: 5,
    stand: at(376.4, 502),
  },
  {
    poi: {
      ...{ id: 'poi.oldMarketBell', kind: 'sideBell', ...HERE, main: true },
      ...{ district: 'district.oldMarket', at: at(318, 420) },
    },
    radius: 6,
  },
  {
    poi: {
      ...{ id: 'poi.guildCamp', kind: 'camp', ...HERE, main: false },
      ...{ district: 'district.oldMarket', at: at(256, 258) },
    },
    radius: 18,
  },
  {
    poi: {
      ...{ id: 'poi.brokenSpireBell', kind: 'sideBell', ...HERE, main: true },
      ...{ district: 'district.brokenSpire', at: at(566, 312) },
    },
    radius: 6,
  },
  {
    poi: {
      ...{ id: 'poi.spirePlate', kind: 'inscription', ...HERE, main: false },
      ...{ district: 'district.brokenSpire', at: at(598, 250) },
    },
    radius: 5,
    stand: at(598.4, 250),
  },
  {
    poi: {
      ...{ id: 'poi.ropeCamp', kind: 'camp', ...HERE, main: false },
      ...{ district: 'district.brokenSpire', at: at(706, 222) },
    },
    radius: 18,
  },
  {
    poi: {
      ...{ id: 'poi.quayVat', kind: 'quenchVat', ...HERE, main: true, medium: 'water' },
      ...{ district: 'district.lastCourt', at: at(768, 434) },
    },
    radius: 5,
    stand: at(766.2, 435.8),
  },
  {
    poi: {
      ...{ id: 'poi.quayCamp', kind: 'camp', ...HERE, main: false },
      ...{ district: 'district.lastCourt', at: at(818, 502) },
    },
    radius: 18,
  },
  {
    poi: {
      ...{ id: 'poi.lastCourtBell', kind: 'sideBell', ...HERE, main: true },
      ...{ district: 'district.lastCourt', at: at(540, 612) },
    },
    radius: 6,
  },
]

export const SUNKEN_POIS: readonly PoiDef[] = poisOf(PLACES)
export const SUNKEN_TEMPLATES: Readonly<Record<string, TemplateDef>> = templatesOf(
  PLACES,
  BUILT,
  PROPS,
)
export const SUNKEN_USABLES: readonly UsableDef[] = [
  ...usablesOf(PLACES, PROPS),
  { kind: 'plate', poi: 'poi.tollPlate', x: 378, z: 500, radius: 0.5 },
  { kind: 'plate', poi: 'poi.spirePlate', x: 600, z: 248, radius: 0.5 },
]
/** 월드 좌표의 건물 모두. 집과 무리가 자리를 피한다 */
export const SUNKEN_BUILT: readonly Structure[] = [
  ...Object.values(BUILT).flat(),
  ...PROPS.map(({ prop: kind, x, z, facing }) => moduleAt(kind, { x, z }, facing)),
]
