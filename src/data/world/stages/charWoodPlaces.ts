// 넓힌 숯막 숲의 지점과 그 둘레의 구조물(02의 4.2절). 옛 숲의 것은 `../forestPlaces.ts`에 그대로 있다.
// 카메라가 남서쪽에서 보므로 2 m가 넘는 것은 싸움터의 북쪽과 동쪽에만 둔다(04의 4.5절).
import { toRadians } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import {
  at,
  FACE_CAMERA,
  type Place,
  type PondProp,
  poisOf,
  prop,
  sideBell,
  stump,
  templatesOf,
  usablesOf,
} from '../pondPlaces.ts'
import { ashAt, moduleAt, type Structure } from '../structures.ts'
import type { PoiDef, TemplateDef, UsableDef } from '../worldDef.ts'
import { districtOf } from './charWoodDistricts.ts'
import { EXIT_GATE, EXIT_SPOT } from './charWoodTerrain.ts'
import { KILN_BELL, KILN_TOWN_STRUCTURES } from './charWoodVillage.ts'

const put = (kind: Parameters<typeof moduleAt>[0], x: number, z: number, degrees = 45): Structure =>
  moduleAt(kind, { x, z }, toRadians(degrees))
const kiln = (x: number, z: number, degrees = 45, state?: 'lit'): Structure => ({
  ...put('charKiln', x, z, degrees),
  ...(state && { state }),
})
const ash = (x: number, z: number, size = 1.6): Structure => ashAt(at(x, z), size, x)

/** (x, z)에서 `degrees` 쪽으로 이어 쌓은 장작 더미 `count`개 */
const logs = (x: number, z: number, degrees: number, count: number): Structure[] =>
  Array.from({ length: count }, (_, i) => {
    const along = 1.2 + 2.3 * i
    const angle = toRadians(degrees)
    return moduleAt('logPile', at(x + along * Math.cos(angle), z + along * Math.sin(angle)), angle)
  })

/** (x, z)에서 `degrees` 쪽으로 누운 거목. 토막 `count`개를 겹쳐 잇는다 */
const giant = (x: number, z: number, degrees: number, count: number): Structure[] =>
  Array.from({ length: count }, (_, i) => {
    const along = 6 + 11.2 * i
    const angle = toRadians(degrees)
    const spot = at(x + along * Math.cos(angle), z + along * Math.sin(angle))
    return moduleAt('fallenGiant', spot, angle)
  })

const PLATES = { 'poi.lostPlate': at(936, 584), 'poi.giantPlate': at(738, 243) } as const
type PlateId = keyof typeof PLATES
/** 쇠판 하나와 뒤에 쌓은 장작 */
const plateAt = ({ x, z }: Readonly<Vec2>): Structure[] => [
  moduleAt('inscriptionPlate', at(x, z), FACE_CAMERA),
  ...logs(x - 1.2, z - 3, 45, 2),
  stump(x - 2.8, z - 3.6, 1.1),
]

const RUINS: Readonly<Record<string, readonly Structure[]>> = {
  'poi.kilnTownBell': KILN_TOWN_STRUCTURES,
  // ── 타 버린 비탈: 벌채꾼의 야영지 ──
  'poi.slopeCamp': [
    put('logHut', 748, 648, 38),
    put('logHut', 760, 661, 62),
    ...logs(733, 649, 6, 3),
    ...logs(763, 670, 96, 2),
    put('charHeap', 729, 655, 20),
    put('loadWagon', 737, 679, 30),
    put('gableRubble', 751, 680, 20),
    stump(724, 668, 0.9),
    stump(741, 684, 1.1),
    ash(745, 657, 1.8),
    ash(754, 672, 1.5),
    // 비탈에 남은 것들
    ...giant(764, 612, 28, 2),
    ...logs(784, 648, 70, 2),
    put('gableRubble', 706, 662, 60),
    stump(712, 636, 1.2),
    stump(776, 700, 1.3),
    ash(790, 634, 1.8),
    ash(718, 690, 1.6),
  ],
  // ── 숯 나르던 길: 기울어진 수레와 흘린 숯 ──
  'poi.haulBell': [
    sideBell(612, 662),
    put('loadWagon', 619, 654, 20),
    put('charHeap', 624, 659, 70),
    put('charHeap', 603, 652, 30),
    put('barrels', 608, 654, 10),
    put('packCart', 604, 674, 160),
    ...logs(592, 646, -8, 2),
    ash(616, 657, 1.7),
    ash(606, 658, 1.3),
    // 길섶에 버린 짐
    put('loadWagon', 664, 624, 70),
    put('charHeap', 669, 628, 30),
    put('charHeap', 556, 632, 50),
    put('loadWagon', 541, 626, -10),
    put('woodFence', 574, 662, 10),
    put('woodFence', 571, 661, 14),
    put('cargoHeap', 515, 619, 40),
    stump(530, 646, 1),
  ],
  // ── 버려진 가마터: 식은 가마가 둘러선 빈터 ──
  'poi.emptyKilnCamp': [
    kiln(828, 502, 15),
    kiln(842, 499, 40),
    kiln(854, 507, 58),
    kiln(859, 520, 80),
    ...logs(846, 505, 40, 1),
    ...logs(822, 508, 100, 2),
    put('charHeap', 851, 528, 60),
    put('gableRubble', 826, 528, 30),
    put('gableRubble', 838, 534, 80),
    stump(823, 519, 0.9),
    ash(834, 508, 2),
    ash(848, 511, 1.9),
    ash(853, 519, 1.7),
    // 무너진 오두막과 동쪽의 가마 하나
    kiln(884, 487, 40),
    put('logHut', 872, 484, 20),
    put('charHeap', 890, 500, 70),
    ...logs(808, 498, 60, 2),
    ash(879, 494, 1.8),
    // 가마터로 드는 길
    ...logs(822, 588, -60, 2),
    kiln(806, 392, 30),
    put('charHeap', 813, 398, 60),
    ash(803, 398, 1.7),
    stump(792, 414, 1.1),
  ],
  // ── 쓰러진 거목의 골짜기 ──
  'poi.giantBell': [
    sideBell(646, 338),
    // 북쪽 비탈을 따라 누운 줄기. 길과 나란하다
    ...giant(610, 318, 4, 4),
    put('logPile', 636, 343, 20),
    ash(650, 328, 1.8),
    ash(632, 326, 1.6),
    ash(622, 330, 1.9),
    // 부러진 우듬지. 길을 비스듬히 좁힌다
    ...giant(536, 322, 24, 2),
    ...giant(586, 366, 160, 1),
    put('charHeap', 560, 335, 40),
    ash(552, 338, 1.8),
    ...logs(690, 336, 30, 2),
    ...giant(478, 292, 60, 1),
    stump(500, 346, 1.2),
    stump(700, 364, 1.1),
    ash(470, 316, 1.7),
    ...giant(428, 236, 78, 1),
  ],
  // 뿌리가 들린 자리. 구덩이의 북쪽과 동쪽에 뿌리가 선다
  'poi.rootCamp': [
    put('giantRoots', 620, 176, 12),
    put('giantRoots', 634, 181, 48),
    put('giantRoots', 640, 193, 80),
    put('giantRoots', 608, 179, -20),
    ...giant(640, 172, 10, 1),
    ...logs(609, 192, 86, 2),
    put('gableRubble', 618, 210, 25),
    put('gableRubble', 631, 208, 70),
    stump(608, 204, 1),
    ash(624, 183, 1.9),
    ash(633, 189, 1.7),
    ash(613, 186, 1.5),
  ],
  'poi.giantPlate': [
    ...plateAt(PLATES['poi.giantPlate']),
    ...giant(742, 232, 50, 1),
    ash(732, 236, 1.6),
    stump(727, 254, 0.9),
  ],
  'poi.lostPlate': [
    ...plateAt(PLATES['poi.lostPlate']),
    put('charHeap', 929, 577, 20),
    put('packCart', 926, 593, 150),
    ash(941, 590, 1.6),
    ...logs(903, 509, 40, 1),
  ],
  // ── 재가 쌓인 웅덩이 ──
  'poi.poolVat': [
    put('logHut', 660, 841, 55),
    ...logs(645, 838, 10, 2),
    put('barrels', 657, 847, 30),
    ash(652, 842, 2.2),
    ash(645, 846, 2),
    ash(640, 856, 2.4),
    ash(630, 846, 2.2),
    ash(660, 860, 2),
    ash(612, 880, 2.4),
    ash(604, 870, 2.1),
    ash(636, 810, 2),
    stump(638, 866, 0.9),
    stump(668, 866, 1),
    put('charHeap', 620, 860, 20),
    ...giant(622, 800, 14, 1),
  ],
  'poi.poolCamp': [
    kiln(494, 822, 20),
    kiln(510, 825, 55),
    put('logHut', 519, 836, 78),
    ...logs(484, 828, 100, 2),
    put('charHeap', 503, 822, 40),
    put('gableRubble', 490, 851, 20),
    put('gableRubble', 509, 852, 60),
    stump(486, 842, 0.9),
    ash(498, 829, 2.1),
    ash(508, 833, 1.9),
    ash(513, 843, 1.8),
    ash(478, 838, 2.2),
    // 옛 숲으로 드는 길
    ...giant(405, 700, 24, 1),
    ...logs(430, 734, 70, 2),
    ash(432, 716, 1.9),
    ...logs(346, 750, 6, 2),
    put('charHeap', 358, 750, 30),
    ash(352, 756, 1.8),
    // 출구의 문. 양옆이 장작으로 막혔다
    ...logs(EXIT_GATE.x + 5.4, EXIT_GATE.z + 1.7, 18, 2),
    ...logs(EXIT_GATE.x - 5.4, EXIT_GATE.z - 1.7, 198, 2),
    ash(214, 822, 1.7),
    ash(200, 838, 1.5),
    put('charHeap', 218, 826, 60),
    ...logs(190, EXIT_SPOT.z - 8, 40, 1),
  ],
}

const PROPS: readonly PondProp[] = [
  prop('brazier', 'poi.slopeCamp', 737, 655),
  prop('brazier', 'poi.slopeCamp', 757, 676),
  prop('chest', 'poi.slopeCamp', 752.5, 657.5),
  prop('lamp', 'poi.haulBell', 606.5, 661),
  prop('lamp', 'poi.haulBell', 617.5, 665),
  prop('lamp', 'poi.haulBell', 672, 640),
  prop('brazier', 'poi.emptyKilnCamp', 830, 511),
  prop('brazier', 'poi.emptyKilnCamp', 850, 524),
  prop('chest', 'poi.emptyKilnCamp', 848, 508),
  prop('lamp', 'poi.giantBell', 640.5, 337),
  prop('lamp', 'poi.giantBell', 651.5, 341),
  prop('lamp', 'poi.giantBell', 560, 341),
  prop('brazier', 'poi.rootCamp', 614, 190),
  prop('brazier', 'poi.rootCamp', 636, 201),
  prop('chest', 'poi.rootCamp', 629, 184.5),
  prop('lamp', 'poi.giantPlate', 733, 239),
  prop('lamp', 'poi.lostPlate', 931, 580),
  prop('quenchVat', 'poi.poolVat', 652, 848),
  prop('lamp', 'poi.poolVat', 647.5, 844.5),
  prop('chest', 'poi.poolCamp', 508, 830.5),
  prop('brazier', 'poi.poolCamp', 489, 832),
  prop('brazier', 'poi.poolCamp', 512, 847),
  prop('lamp', 'poi.poolCamp', 208, 855),
]

const WOOD = { region: 'region.charWood' } as const
const ECHO = 'elite.echoing' as const
const where = (spot: Readonly<Vec2>, main: boolean) => ({
  ...{ ...WOOD, main, at: spot, district: districtOf(spot) },
})

const camp = (
  id: PoiDef['id'],
  spot: Vec2,
  main: boolean,
  enemy: NonNullable<PoiDef['elite']>['enemy'],
  radius = 17,
): Place => ({
  poi: { id, kind: 'camp', ...where(spot, main), elite: { enemy, mod: ECHO } },
  radius,
  spawns: [{ x: spot.x, z: spot.z, size: 'medium', elite: true }],
})
const plate = (id: PlateId): Place => ({
  poi: { id, kind: 'inscription', ...where(PLATES[id], false) },
  radius: 4,
  stand: at(PLATES[id].x - 1.2, PLATES[id].z + 1.2),
})

/** 옛 숲에 들기 전의 할 일. 권하는 차례대로다 */
const MAIN: readonly Place[] = [
  { poi: { id: 'poi.kilnTownBell', kind: 'sideBell', ...where(KILN_BELL, true) }, radius: 9 },
  camp('poi.slopeCamp', at(744, 667), true, 'enemy.lunger'),
  { poi: { id: 'poi.haulBell', kind: 'sideBell', ...where(at(612, 662), true) }, radius: 6 },
]
const SIDE: readonly Place[] = [
  camp('poi.emptyKilnCamp', at(840, 518), false, 'enemy.lidbearer'),
  plate('poi.lostPlate'),
  { poi: { id: 'poi.giantBell', kind: 'sideBell', ...where(at(646, 338), false) }, radius: 6 },
  camp('poi.rootCamp', at(622, 196), false, 'enemy.lunger'),
  plate('poi.giantPlate'),
  {
    poi: {
      ...{ id: 'poi.poolVat', kind: 'quenchVat', ...where(at(652, 848), false) },
      medium: 'water',
    },
    radius: 5,
    stand: at(650.2, 849.8),
  },
  camp('poi.poolCamp', at(500, 840), false, 'enemy.lidbearer'),
]

const PLACES = [...MAIN, ...SIDE]
export const NEW_MAIN_POIS: readonly PoiDef[] = poisOf(MAIN)
export const NEW_SIDE_POIS: readonly PoiDef[] = poisOf(SIDE)
export const NEW_TEMPLATES: Readonly<Record<string, TemplateDef>> = templatesOf(
  PLACES,
  RUINS,
  PROPS,
)
export const NEW_USABLES: readonly UsableDef[] = [
  ...usablesOf(PLACES, PROPS),
  ...(Object.keys(PLATES) as PlateId[]).map(
    (poi): UsableDef => ({ kind: 'plate', poi, ...PLATES[poi], radius: 0.5 }),
  ),
]
