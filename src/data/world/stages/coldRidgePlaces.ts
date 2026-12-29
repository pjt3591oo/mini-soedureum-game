// 넓힌 식은 능선의 지점과 그 둘레의 구조물(02의 4.4절). 옛 능선의 것은 `../ridgePlaces.ts`에 그대로 있다.
// 카메라가 남서쪽에서 보므로 2 m가 넘는 것은 싸움터의 북쪽과 동쪽에만 둔다(04의 4.5절).
import { toRadians } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import {
  at,
  FACE_CAMERA,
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
import type { GateDef, PoiDef, TemplateDef, UsableDef } from '../worldDef.ts'
import { LEE_BELL, LEE_STRUCTURES } from './coldRidgeVillage.ts'

const put = (kind: Parameters<typeof moduleAt>[0], x: number, z: number, degrees = 45): Structure =>
  moduleAt(kind, { x, z }, toRadians(degrees))
/** 풀무 갈비 한 대. `degrees`가 휘어 숙인 쪽이다 */
const rib = (x: number, z: number, degrees: number): Structure =>
  put('bellowsRib', x, z, degrees - 90)
/** (x, z)에서 `degrees` 쪽으로 이어 쌓은 돌담 */
const wall = (x: number, z: number, degrees: number, count: number): Structure[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = toRadians(degrees)
    return put('snowWall', x + 3.9 * i * Math.cos(angle), z + 3.9 * i * Math.sin(angle), degrees)
  })
/** 등 하나. 담금통이나 종의 구역 불을 따라 켜진다 */
const lamp = (poi: PondProp['poi'], x: number, z: number) => prop('lamp', poi, x, z)

// ── 출구 ──

/** 큰풀무를 꺾고 쐐기를 박으면 열리는 문. 큰풀무 터의 남쪽에 있고 서쪽에서 다가온다 */
export const RIDGE_EXIT_GATE: GateDef = {
  ...{ id: 'gate.coldRidgeExit', kind: 'wedgeGate', at: { x: 737.8, z: 136.2 } },
  ...{ facing: toRadians(172.6), width: 10, opens: { need: 'cleared' } },
}
export const RIDGE_WEDGE: Readonly<Vec2> = at(732.6, 139.2)
export const RIDGE_EXIT = { x: 757, z: 133.6, facing: toRadians(172.6), radius: 1.6 } as const

const PLATES = {
  'poi.bridgePlate': at(477, 585),
  'poi.towerPlate': at(707, 461),
  'poi.saddlePlate': at(790, 230),
} as const
type PlateId = keyof typeof PLATES
/** 쇠판 하나와 등받이 벽 한 폭 */
const plateAt = ({ x, z }: Readonly<Vec2>): Structure[] => [
  moduleAt('inscriptionPlate', at(x, z), FACE_CAMERA),
  moduleAt('plainWall', at(x + 0.6, z - 0.6), FACE_CAMERA),
  stump(x - 2.6, z - 3.2, 1.1),
]

const RUINS: Readonly<Record<string, readonly Structure[]>> = {
  'poi.leeTownBell': [
    ...LEE_STRUCTURES,
    // 남쪽 어귀에서 마을까지
    ...wall(441, 940, -70, 2),
    put('ribScreen', 462, 942, 70),
    stump(456, 915, 1),
    ...wall(476, 918, -76, 2),
    // 마을을 나서 계단밭으로
    ...ruin(533, 876, 6, 'SW'),
    ...ruin(585, 851, -12, 'BSWS'),
    rib(613, 848, 100),
    rib(619, 850, 110),
    stump(590, 879, 1),
    put('gableRubble', 616, 878, 40),
    ...wall(640, 851, 2, 3),
  ],
  'poi.frostVat': [
    ...ruin(252, 797, 10, 'BS'),
    ashAt(at(259, 806), 1.3, 0.4),
    stump(251, 822, 1),
    put('gableRubble', 276, 824, 60),
    ...wall(255, 828, 14, 3),
    // 돌비탈 길
    ...ruin(318, 848, 28, 'SWB'),
    stump(345, 867, 1.1),
    ...ruin(284, 745, 78, 'BW'),
    put('gableRubble', 262, 762, 100),
    ...ruin(332, 684, 20, 'SWS'),
    stump(318, 708, 1),
    ...wall(396, 890, -6, 2),
  ],
  'poi.terraceCamp': [
    // 밭을 가르던 돌담. 물이 언 채 굳었다
    ...wall(668, 846, 10, 4),
    ...wall(712, 858, 40, 3),
    ...wall(690, 812, 4, 3),
    ...wall(728, 840, -8, 4),
    ...wall(728, 772, 4, 4),
    ...wall(690, 772, -20, 2),
    ...wall(762, 848, 12, 2),
    // 야영지. 풀무 갈비로 세운 바람막이와 천막
    put('ribScreen', 812, 820, 14),
    put('ribScreen', 818, 821.4, 20),
    put('ribScreen', 830, 829, 66),
    put('leeTent', 823, 826.6, 44),
    put('cargoHeap', 805, 824.6, 10),
    stump(806, 846, 1),
    ashAt(at(815, 831), 1.6, 0.7),
    ...wall(784, 883, -22, 2),
    ...ruin(764, 874, 14, 'r Gr'),
    ...ruin(790, 762, 40, 'SWB'),
    rib(800, 776, 180),
    ...ruin(700, 724, 24, 'BSWS'),
    ...ruin(676, 703, 40, 'WS'),
    stump(686, 752, 1.2),
  ],
  'poi.galeBell': [
    sideBell(649, 683),
    ...ruin(642, 674, 12, 'BSWS'),
    put('buttress', 660, 684, 76),
    put('banner', 645.6, 679.6),
    stump(628, 703, 1.1),
    // 바람을 막던 갈비 줄. 가죽은 다 뜯겼다
    ...[540, 546, 552, 558, 564].map((x) => rib(x, 633.4 + (x - 540) * 0.05, 90)),
    ...ruin(586, 640, 22, 'SW'),
    ...ruin(600, 654, 24, 'BSW'),
    stump(556, 678, 1),
    put('gableRubble', 580, 680, 30),
    ...ruin(512, 630, 8, 'SWB'),
    stump(520, 652, 0.9),
    // 가운데 마당으로 내려가는 길가
    ...ruin(600, 606, 84, 'WB'),
    stump(584, 574, 1),
  ],
  'poi.bridgeCamp': [
    // 다리의 난간. 북쪽은 떨어져 나갔고 남쪽은 밑동만 남았다
    ...ruin(441.4, 625.8, 194, 'R'),
    ...ruin(385.6, 611.8, 194, 'R'),
    pillar(445, 624.4),
    pillar(371.6, 607.2),
    stump(443, 634.6, 1.3),
    stump(369.4, 616.6, 1.3),
    // 건너편 야영지. 다리지기의 돌집
    put('leeHouse', 350, 590, 14),
    put('ribScreen', 359, 594, 40),
    put('barrels', 353.6, 593.6, 20),
    put('cargoHeap', 336, 598, 100),
    ...ruin(364, 598, 84, 'S'),
    ashAt(at(346, 598), 1.6, 0.5),
    stump(338, 616, 1),
    ...wall(334, 620, 40, 2),
    // 동쪽 다릿목
    ...ruin(476, 620, 60, 'SW'),
    ...ruin(454, 618, -10, 'B'),
    put('packCart', 470, 646, 20),
    // 골 아래로 도는 길
    stump(436, 698, 1),
    put('gableRubble', 416, 682, 10),
    ...ruin(384, 680, -12, 'BS'),
  ],
  'poi.bridgePlate': [...plateAt(PLATES['poi.bridgePlate']), stump(466.6, 610, 0.8)],
  'poi.icicleBell': [
    sideBell(364, 414),
    ...ruin(356, 405, 10, 'BSW'),
    put('leeTent', 373.6, 412.8, 50),
    stump(352, 432, 1),
    ...ruin(424, 397, 6, 'SWBS'),
    ...ruin(392, 406, 4, 'BW'),
    stump(410, 428, 1),
    put('gableRubble', 436, 430, 30),
    ...ruin(476, 391, -18, 'WS'),
    // 고드름 골짜기. 벼랑의 언 물줄기는 app/slagRidgeDress.ts가 건다
    ...wall(328, 556, 60, 2),
    stump(320, 586, 1),
    stump(310, 498, 1.1),
    put('deadTree', 333, 471, 0),
  ],
  'poi.icicleCamp': [
    put('ribScreen', 216, 448.6, 6),
    put('ribScreen', 224, 448.6, 10),
    put('leeTent', 232, 453, 36),
    put('leeHouse', 208.6, 454.4, 12),
    ...ruin(243, 460, 80, 'SW'),
    ashAt(at(222, 458), 1.8, 0.5),
    stump(210, 480, 1),
    ...wall(214, 488, 6, 3),
    // 서쪽 고개로 오르는 뒷길
    ...ruin(202, 402, 78, 'BS'),
    rib(203, 366, 180),
    rib(203.6, 372, 180),
    stump(180, 384, 1),
    ...ruin(200, 318, 86, 'BW'),
  ],
  'poi.galeVat': [
    ...ruin(606, 480, 6, 'SWS'),
    ...ruin(620, 486, 60, 'WB'),
    put('chainHoist', 594, 484, 10),
    ashAt(at(618, 497), 1.4, 0.6),
    stump(588, 516, 1.1),
    stump(598, 526, 1),
    put('gableRubble', 582, 498, 80),
    ...ruin(560, 414, 58, 'SWBS'),
    stump(540, 442, 1),
    ...ruin(650, 510, 14, 'BSWS'),
  ],
  'poi.towerCamp': [
    put('bellowsTower', 757, 521, 45),
    // 탑에서 떨어진 갈비와 돌
    rib(742, 517, 100),
    rib(735, 521, 80),
    rib(769, 530, 170),
    put('gableRubble', 749, 530, 20),
    put('gableRubble', 765, 536, 100),
    put('cargoHeap', 738, 526, 20),
    put('leeTent', 731, 528, 20),
    stump(728, 556, 1.2),
    stump(745, 562, 1),
    ...wall(750, 565, -8, 2),
    ashAt(at(750, 536), 2, 0.5),
    ashAt(at(762, 541), 1.5, 1.4),
    // 계단밭에서 탑으로 오르는 등성이
    ...ruin(828, 694, 50, 'SW'),
    ...ruin(849, 668, 88, 'WB'),
    rib(840, 636, 180),
    rib(839, 628, 180),
    rib(837, 620, 180),
    ...ruin(818, 584, 24, 'SWS'),
    stump(802, 612, 1.1),
    put('gableRubble', 834, 726, 30),
    // 탑에서 동쪽 고개로
    ...ruin(806, 466, -60, 'BSW'),
    ...ruin(834, 430, 80, 'SW'),
    stump(808, 448, 1),
    ...ruin(828, 366, 84, 'WB'),
  ],
  'poi.towerPlate': [...plateAt(PLATES['poi.towerPlate']), stump(719, 502, 0.8)],
  // 두 고갯마루. 넓은 싸움터의 북쪽에 바람막이 담이 섰다
  'poi.saddleVat': [
    ...ruin(224, 205, 8, 'SWBSW'),
    put('ribScreen', 243, 217, 62),
    ashAt(at(219, 217), 1.5, 0.5),
    ashAt(at(236, 215), 1.6, 1.4),
    stump(217, 240, 1.2),
    stump(240, 240, 1),
    put('deadTree', 206.5, 275, 23),
    put('logPile', 201.5, 284, 50),
    ...ruin(276, 201, -4, 'SWB'),
    stump(300, 222.5, 1.1),
    ...ruin(352, 199, -12, 'BSW'),
  ],
  'poi.saddlePlate': [
    ...plateAt(PLATES['poi.saddlePlate']),
    ...ruin(779, 214, 4, 'SWBSW'),
    ...ruin(806, 230, 84, 'SW'),
    rib(804, 247, 180),
    rib(803, 253, 180),
    ...ruin(756, 240, 20, 'BS'),
    stump(774, 250, 1.2),
    put('gableRubble', 770, 230, 30),
    ...wall(778, 262, 40, 2),
    stump(817, 304, 1.1),
  ],
}

/** 출구의 문설주와 그 너머. 큰풀무 터의 템플릿에 얹는다 */
export const EXIT_STRUCTURES: readonly Structure[] = [
  pillar(737.1, 130.6),
  pillar(738.5, 141.8),
  ...ruin(738.4, 129.4, -10, 'SWS'),
  put('snowWall', 741.4, 142.2, -8),
  put('lamp', 731, 132),
  put('lamp', 753, 129.4),
]

export const NEW_PROPS: readonly PondProp[] = [
  lamp('poi.leeTownBell', 470.8, 877.4),
  lamp('poi.leeTownBell', 479.6, 869),
  lamp('poi.leeTownBell', 448, 942),
  lamp('poi.leeTownBell', 470.8, 903),
  lamp('poi.leeTownBell', 526, 880),
  { ...prop('quenchVat', 'poi.frostVat', 264, 808), state: 'water' },
  lamp('poi.frostVat', 268.5, 804),
  lamp('poi.frostVat', 311, 846),
  prop('chest', 'poi.terraceCamp', 826.4, 832.6),
  prop('brazier', 'poi.terraceCamp', 813, 826),
  lamp('poi.terraceCamp', 730, 822),
  lamp('poi.terraceCamp', 760, 776),
  lamp('poi.galeBell', 643.6, 684),
  lamp('poi.galeBell', 653.6, 679.4),
  lamp('poi.galeBell', 496, 632),
  prop('chest', 'poi.bridgeCamp', 356, 598.4),
  prop('brazier', 'poi.bridgeCamp', 343, 594),
  lamp('poi.bridgeCamp', 449, 622),
  lamp('poi.bridgeCamp', 367, 604),
  lamp('poi.bridgePlate', 471.6, 588),
  lamp('poi.icicleBell', 358.6, 415),
  lamp('poi.icicleBell', 368.6, 410.4),
  lamp('poi.icicleBell', 336, 526),
  prop('chest', 'poi.icicleCamp', 227, 456.4),
  prop('brazier', 'poi.icicleCamp', 219, 454),
  { ...prop('quenchVat', 'poi.galeVat', 612, 492), state: 'oil' },
  lamp('poi.galeVat', 616.5, 488),
  prop('chest', 'poi.towerCamp', 751, 527.4),
  prop('brazier', 'poi.towerCamp', 743, 529),
  lamp('poi.towerCamp', 832, 652),
  lamp('poi.towerPlate', 701.6, 464),
  { ...prop('quenchVat', 'poi.saddleVat', 230, 222), state: 'ash' },
  lamp('poi.saddleVat', 234.5, 218),
  lamp('poi.saddlePlate', 784.6, 233),
]

// ── POI ──

const RIDGE = { region: 'region.coldRidge' } as const
const LEE = { ...RIDGE, district: 'district.lee' } as const
const GALE = { ...RIDGE, district: 'district.gale' } as const
const ICICLE = { ...RIDGE, district: 'district.icicle' } as const
const STEP = { ...RIDGE, district: 'district.step' } as const
const LEEWARD = { ...RIDGE, district: 'district.leeward' } as const
const ECHO = 'elite.echoing' as const

const plate = (id: PlateId, where: typeof GALE | typeof STEP): Place => ({
  poi: { id, kind: 'inscription', ...where, main: false, at: PLATES[id] },
  radius: 4,
  stand: at(PLATES[id].x - 1.2, PLATES[id].z + 1.2),
})
const bell = (
  id: 'poi.leeTownBell' | 'poi.galeBell' | 'poi.icicleBell',
  where: typeof LEE | typeof GALE | typeof ICICLE,
  spot: Readonly<Vec2>,
): Place => ({ poi: { id, kind: 'sideBell', ...where, main: true, at: spot }, radius: 6 })

/** 권하는 차례대로다. 이 뒤로 옛 능선의 지점이 온다 */
const MAIN: readonly Place[] = [
  bell('poi.leeTownBell', LEE, LEE_BELL),
  {
    poi: {
      ...{ id: 'poi.terraceCamp', kind: 'camp', ...LEE, main: true, at: at(816, 836) },
      elite: { enemy: 'enemy.lidbearer', mod: ECHO },
    },
    radius: 16,
    spawns: [{ x: 817, z: 837, size: 'medium', elite: true }],
  },
  bell('poi.galeBell', GALE, at(649, 683)),
  {
    poi: {
      ...{ id: 'poi.bridgeCamp', kind: 'camp', ...ICICLE, main: true, at: at(349, 606) },
      elite: { enemy: 'enemy.lump', mod: ECHO },
    },
    radius: 17,
    spawns: [{ x: 349, z: 607, size: 'medium', elite: true }],
  },
  bell('poi.icicleBell', ICICLE, at(364, 414)),
]
const SIDE: readonly Place[] = [
  {
    poi: {
      ...{ id: 'poi.frostVat', kind: 'quenchVat', ...LEE, main: false },
      ...{ at: at(264, 808), medium: 'water' },
    },
    radius: 5,
    stand: at(262.2, 809.8),
  },
  {
    poi: {
      ...{ id: 'poi.galeVat', kind: 'quenchVat', ...GALE, main: false },
      ...{ at: at(612, 492), medium: 'oil' },
    },
    radius: 5,
    stand: at(610.2, 493.8),
  },
  {
    poi: {
      ...{ id: 'poi.icicleCamp', kind: 'camp', ...ICICLE, main: false, at: at(222, 467) },
      elite: { enemy: 'enemy.lunger', mod: ECHO },
    },
    radius: 17,
    spawns: [{ x: 222, z: 467, size: 'medium', elite: true }],
  },
  {
    poi: {
      ...{ id: 'poi.towerCamp', kind: 'camp', ...GALE, main: false, at: at(748, 542) },
      elite: { enemy: 'enemy.lump', mod: ECHO },
    },
    radius: 18,
    spawns: [{ x: 747, z: 545, size: 'medium', elite: true }],
  },
  {
    poi: {
      ...{ id: 'poi.saddleVat', kind: 'quenchVat', ...LEEWARD, main: false },
      ...{ at: at(230, 222), medium: 'ash' },
    },
    radius: 5,
    stand: at(228.2, 223.8),
  },
  plate('poi.bridgePlate', GALE),
  plate('poi.towerPlate', GALE),
  plate('poi.saddlePlate', STEP),
]
const PLACES = [...MAIN, ...SIDE]

export const NEW_MAIN_POIS: readonly PoiDef[] = poisOf(MAIN)
export const NEW_SIDE_POIS: readonly PoiDef[] = poisOf(SIDE)
export const NEW_TEMPLATES: Readonly<Record<string, TemplateDef>> = templatesOf(
  PLACES,
  RUINS,
  NEW_PROPS,
)
export const NEW_USABLES: readonly UsableDef[] = [
  ...usablesOf(PLACES, NEW_PROPS),
  ...Object.entries(PLATES).map(
    ([poi, { x, z }]): UsableDef => ({
      ...{ kind: 'plate', poi: poi as PlateId, x, z, radius: 0.5 },
    }),
  ),
]
