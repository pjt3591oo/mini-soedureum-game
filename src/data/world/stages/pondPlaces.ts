// 넓힌 못골의 지점과 그 둘레의 구조물(02의 4.1절). 옛 못골의 것은 `../pondPlaces.ts`에 그대로 있다.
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
import type { PoiDef, TemplateDef, UsableDef } from '../worldDef.ts'
import { POND_EXIT_GATE, WHEEL_YARD } from './pondTerrain.ts'

const put = (kind: Parameters<typeof moduleAt>[0], x: number, z: number, degrees = 45): Structure =>
  moduleAt(kind, { x, z }, toRadians(degrees))

/** 물가의 물풀 한 무더기 */
const reeds = (x: number, z: number, count = 5): Structure[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = x + i * 2.1
    return moduleAt(
      'waterReed',
      at(x + 0.7 * i * Math.cos(angle), z + 0.7 * i * Math.sin(angle)),
      angle,
    )
  })

/** 물에 잠긴 집. (x, z)는 북서쪽 귀이고 높은 벽은 북쪽과 동쪽에만 남았다 */
const drowned = (x: number, z: number, degrees: number, north: string, east: string) => {
  const walls = ruin(x, z, degrees, north)
  const last = walls[walls.length - 1]
  const reach = last.width / 2 + 0.4
  const [dx, dz] = [Math.cos(last.facing), Math.sin(last.facing)]
  return [...walls, ...ruin(last.x + reach * dx, last.z + reach * dz, degrees + 90, east)]
}

const PLATES = { 'poi.reedPlate': at(292, 470), 'poi.dikePlate': at(816, 690) } as const
type PlateId = keyof typeof PLATES
/** 쇠판 하나와 등받이 벽 한 폭 */
const plateAt = ({ x, z }: Readonly<Vec2>): Structure[] => [
  moduleAt('inscriptionPlate', at(x, z), FACE_CAMERA),
  moduleAt('plainWall', at(x + 0.6, z - 0.6), FACE_CAMERA),
  stump(x - 2.6, z - 3.2, 1.1),
]

// ── 굴림바퀴의 터 ──

/** 터를 두른 담의 반경(m). 안쪽 면이 싸움터의 끝보다 0.5 m 넘게 바깥이다 */
const RING = 18.4
/** 담이 트인 두 곳(도): 남동쪽의 드는 목, 북쪽의 출구 */
const GAPS = [
  { at: 45, half: 15 },
  { at: -90, half: 14 },
] as const
const SPANS = 29

const turned = (from: number, to: number) => Math.abs(((from - to + 540) % 360) - 180)

/** 바퀴가 부딪는 담. 화면 위쪽은 물방앗간의 높은 벽이고 아래쪽은 허리 높이의 물막이 돌이다 */
const yardRing: Structure[] = Array.from({ length: SPANS }, (_, i) => (360 / SPANS) * i).flatMap(
  (degrees, i) => {
    if (GAPS.some((gap) => turned(degrees, gap.at) < gap.half)) return []
    const angle = toRadians(degrees)
    const spot = {
      x: WHEEL_YARD.x + RING * Math.cos(angle),
      z: WHEEL_YARD.z + RING * Math.sin(angle),
    }
    const facing = angle + Math.PI / 2
    const isFar = turned(degrees, -45) < 78
    if (!isFar) {
      return [{ kind: 'filler', ...spot, facing, width: 4, height: 0.9 + 0.15 * (i % 3), depth: 1 }]
    }
    return [moduleAt(i % 4 === 1 ? 'lancetWall' : 'plainWall', spot, facing)]
  },
)

const around = (degrees: number, away: number): Vec2 =>
  at(
    WHEEL_YARD.x + away * Math.cos(toRadians(degrees)),
    WHEEL_YARD.z + away * Math.sin(toRadians(degrees)),
  )
const beside = (degrees: number, away: number, kind: Parameters<typeof moduleAt>[0]) =>
  moduleAt(kind, around(degrees, away), toRadians(degrees + 90))

const RUINS: Readonly<Record<string, readonly Structure[]>> = {
  'poi.paddyBell': [
    sideBell(532, 662),
    ...ruin(534.5, 653, 20, 'BSW'),
    put('barrels', 537.6, 657, 20),
    put('loadWagon', 541.5, 662.5, 70),
    ...reeds(522, 668),
    ...reeds(541, 671),
    // 논가의 허수아비 말뚝과 무너진 둑
    ...ruin(500, 664, 10, 'rr G'),
    ...ruin(574, 634, -12, 'r Gr'),
    put('woodFence', 506, 650, -17),
    put('woodFence', 510, 648.8, -17),
    put('woodFence', 578, 616, -17),
    put('woodFence', 582, 614.8, -17),
    put('cargoHeap', 594, 598, 30),
    stump(556, 606, 0.9),
    stump(476, 628, 0.8),
    // 물에 잠긴 농막
    ...ruin(470, 594, 4, 'LPL'),
    ...ruin(482, 595, 94, 'rL'),
    ...ruin(626, 580, -10, 'BW'),
    // 논 너머 물에 잠긴 마을
    ...drowned(444, 556, 6, 'LPL', 'rL'),
    ...drowned(486, 562, -8, 'Lr', 'LP'),
    ...drowned(664, 566, 10, 'LLP', 'L'),
    ...drowned(672, 628, -5, 'LPL', 'Lr'),
    ...drowned(604, 668, 8, 'rL', 'LP'),
    ...drowned(560, 690, -6, 'LPL', 'L'),
    ...drowned(446, 682, 5, 'LL', 'rL'),
  ],
  'poi.raceVat': [
    ...ruin(605, 511, 0, 'SW'),
    ...ruin(612, 513, 90, 'Wr'),
    ashAt(at(609, 516), 1.4, 0.6),
    put('waterWheel', 622, 498, 70),
    ...ruin(618, 484, 20, 'LP'),
    put('chainHoist', 594, 498, 20),
    ...ruin(576, 554, -40, 'r Gr'),
    ...ruin(622, 530, 80, 'BS'),
    ...reeds(596, 545),
    ...reeds(615, 520),
  ],
  'poi.raceCamp': [
    // 큰 물방앗간의 뼈대
    ...ruin(541, 391, 0, 'P  P'),
    ...ruin(551, 389.5, 3, 'WD LSW'),
    ...ruin(572, 393, 88, 'LrLP'),
    put('waterWheel', 542, 393, 15),
    put('chimney', 575, 388, 0),
    put('barrels', 566, 395, 30),
    put('cargoHeap', 545, 402, 80),
    put('gableRubble', 549, 417, 30),
    stump(570, 418, 1),
    stump(543, 412, 1.2),
    ...ruin(560, 429, 25, 'r rr'),
    ashAt(at(559, 394), 1.5, 0.4),
    ...reeds(574, 428),
    ...reeds(588, 446),
    // 골 위쪽의 물길
    ...ruin(592, 360, -30, 'SWB'),
    put('waterWheel', 611, 344, -25),
    ...ruin(596, 436, 70, 'BW'),
  ],
  'poi.millBell': [
    sideBell(668, 322),
    ...ruin(671, 312, 0, 'BSW'),
    put('barrels', 675, 317, 60),
    put('banner', 671, 318, 45),
    ...ruin(684, 318, 80, 'Wr'),
    ...reeds(680, 332),
    put('packCart', 660, 327, 130),
    // 터로 오르는 목
    ...ruin(684, 296, -86, 'rGr'),
    pillar(677, 278),
    stump(654, 290, 1.2),
  ],
  'poi.washCamp': [
    // 무너진 빨래터: 물길을 낀 돌 단과 빨랫줄
    ...ruin(214, 731, 0, 'SWB  WS'),
    ...ruin(242, 735, 90, 'WrB'),
    put('streetWell', 218, 741, 0),
    put('lanternRope', 229, 740, 20),
    put('lanternRope', 222, 757, -10),
    put('bench', 234, 744, 85),
    put('bench', 234.5, 749, 95),
    put('bench', 233.5, 754, 80),
    put('barrels', 238, 742, 10),
    put('canalEdge', 241, 746, 90),
    put('canalEdge', 241, 750.2, 92),
    put('gableRubble', 212, 756, 20),
    ...ruin(210, 764, 15, 'rr G r'),
    stump(228, 766, 0.9),
    ...reeds(246, 760),
    ...reeds(206, 746),
    ...reeds(236, 700),
    ...ruin(232, 676, 60, 'BW'),
    ...ruin(210, 706, 95, 'r r'),
    // 갈대밭 입구에서 등이 하나 보인다
    ...ruin(262, 594, 0, 'LP'),
    put('jetty', 288, 612, 30),
    ...drowned(276, 690, -6, 'LPL', 'Lr'),
    ...drowned(178, 660, 8, 'Lr', 'L'),
    ...drowned(270, 742, 4, 'rLP', 'L'),
  ],
  'poi.reedPlate': [
    ...plateAt(PLATES['poi.reedPlate']),
    ...reeds(284, 476, 7),
    ...reeds(300, 464, 7),
    put('jetty', 318, 496, 60),
    put('cargoHeap', 306, 500, 10),
    ...ruin(346, 420, 5, 'BW'),
    stump(372, 432, 0.8),
    ...ruin(414, 404, 0, 'LP rB'),
    put('jetty', 462, 440, 100),
    ...reeds(440, 438, 6),
    ...ruin(484, 410, -8, 'SWB'),
    // 갈대밭 한가운데 기운 배
    put('loadWagon', 336, 582, 25),
    put('cargoHeap', 340.5, 578, 60),
    ...ruin(320, 540, 6, 'BS'),
    ...ruin(396, 574, 4, 'WB'),
    ...drowned(402, 516, -10, 'LPL', 'Lr'),
    ...drowned(460, 480, 7, 'LL', 'P'),
    ...drowned(350, 384, 4, 'LrL', 'L'),
    ...drowned(496, 374, -6, 'LP', 'Lr'),
  ],
  'poi.weirCamp': [
    // 물막이 둑의 수문지기 집
    ...ruin(842, 472, 0, 'PWDWP'),
    ...ruin(867, 479, 90, 'LrB'),
    put('chainHoist', 862, 496, 90),
    put('waterWheel', 874, 474, 60),
    put('logPile', 846, 478, 15),
    put('gableRubble', 848, 496, 40),
    stump(840, 490, 1),
    ...ruin(844, 504, 20, 'r Gr'),
    ashAt(at(860, 480), 1.4, 0.4),
    ...reeds(838, 502),
    // 둑의 섬들
    ...ruin(764, 550, 3, 'BSW'),
    ...ruin(792, 556, 84, 'WS'),
    put('chainHoist', 756, 562, 100),
    put('cargoHeap', 786, 578, 20),
    ...ruin(704, 581, -8, 'R R'),
    ...ruin(728, 575.5, -18, 'R'),
    ...ruin(790, 374, 0, 'SWB'),
    ...ruin(816, 382, 85, 'WS'),
    put('barrels', 794, 398, 30),
    stump(806, 402, 0.9),
    ...ruin(740, 341, 27, 'R R'),
    ...reeds(784, 390),
    ...reeds(858, 440),
    ...drowned(716, 536, -8, 'LPL', 'Lr'),
    ...drowned(744, 448, 6, 'LL', 'PL'),
    ...drowned(880, 420, 10, 'LP', 'r'),
    ...drowned(764, 314, -4, 'LrL', 'L'),
  ],
  'poi.dikePlate': [
    ...plateAt(PLATES['poi.dikePlate']),
    put('chainHoist', 824, 682, 40),
    put('barrels', 810, 684, 70),
    ...ruin(806, 700, 20, 'r rG'),
    ...ruin(808, 628, 84, 'BW'),
    ...reeds(828, 696),
    ...reeds(790, 612),
  ],
  'poi.wheelYard': [
    ...yardRing,
    // 드는 목과 출구의 양옆
    pillar(around(28, RING).x, around(28, RING).z),
    pillar(around(62, RING).x, around(62, RING).z),
    pillar(around(-106, RING).x, around(-106, RING).z),
    pillar(around(-74, RING).x, around(-74, RING).z),
    // 담 너머의 물에 큰 바퀴가 서 있다
    beside(-52, 25, 'greatWheel'),
    beside(-22, 25, 'greatWheel'),
    beside(8, 24.5, 'waterWheel'),
    beside(-128, 25, 'greatWheel'),
    beside(-37, 21.2, 'buttress'),
    beside(-7, 21.2, 'buttress'),
    beside(-113, 21.2, 'buttress'),
    put('chimney', 668, 216, 0),
    // 밑동만 남은 화면 아래쪽의 물막이
    beside(100, 21, 'gableRubble'),
    beside(150, 21, 'gableRubble'),
    ...reeds(around(120, 23.5).x, around(120, 23.5).z),
    ...reeds(around(175, 23.5).x, around(175, 23.5).z),
    // 출구 너머
    put('steps', 640, 190.5, 0),
    put('railing', 634.4, 196, 90),
    put('railing', 645.6, 196, 90),
    put('streetArch', POND_EXIT_GATE.x, 181, 0),
  ],
}

const PROPS: readonly PondProp[] = [
  prop('lamp', 'poi.paddyBell', 527, 660),
  prop('lamp', 'poi.paddyBell', 536.5, 668),
  prop('quenchVat', 'poi.raceVat', 604, 520),
  prop('lamp', 'poi.raceVat', 599, 517),
  prop('chest', 'poi.raceCamp', 566, 400.5),
  prop('brazier', 'poi.raceCamp', 552, 398),
  prop('brazier', 'poi.raceCamp', 566, 412),
  prop('lamp', 'poi.millBell', 673.5, 320),
  prop('lamp', 'poi.millBell', 672.5, 328),
  prop('lamp', 'poi.millBell', 655, 276),
  prop('chest', 'poi.washCamp', 236.5, 738.5),
  prop('brazier', 'poi.washCamp', 222, 737),
  prop('lamp', 'poi.washCamp', 216, 700),
  prop('lamp', 'poi.washCamp', 268, 600),
  prop('lamp', 'poi.reedPlate', 288, 465),
  prop('lamp', 'poi.reedPlate', 400, 408),
  prop('chest', 'poi.weirCamp', 862.5, 482),
  prop('brazier', 'poi.weirCamp', 850, 477),
  prop('lamp', 'poi.weirCamp', 772, 556),
  prop('lamp', 'poi.weirCamp', 798, 380),
  prop('lamp', 'poi.dikePlate', 808, 692),
]

const POND = { region: 'region.pondVillage' } as const
const PADDY = { ...POND, district: 'district.paddy' } as const
const RACE = { ...POND, district: 'district.millrace' } as const
const ECHO = 'elite.echoing' as const

const plate = (id: PlateId, where: Omit<PoiDef, 'id' | 'kind' | 'at' | 'facing' | 'template'>) => ({
  poi: { id, kind: 'inscription' as const, ...where, at: PLATES[id] },
  radius: 4,
  stand: at(PLATES[id].x - 1.2, PLATES[id].z + 1.2),
})

/** 권하는 차례대로다. 이 순서가 화면의 할 일이 된다 */
const MAIN: readonly Place[] = [
  {
    poi: { id: 'poi.paddyBell', kind: 'sideBell', ...PADDY, main: true, at: at(532, 662) },
    radius: 6,
  },
  {
    poi: {
      ...{ id: 'poi.raceVat', kind: 'quenchVat', ...RACE, main: true },
      ...{ at: at(604, 520), medium: 'water' },
    },
    radius: 5,
    stand: at(602.2, 521.8),
  },
  {
    poi: {
      ...{ id: 'poi.raceCamp', kind: 'camp', ...RACE, main: true, at: at(556, 408) },
      elite: { enemy: 'enemy.shambler', mod: ECHO },
    },
    radius: 17,
    spawns: [{ x: 556, z: 408, size: 'medium', elite: true }],
  },
  {
    poi: { id: 'poi.millBell', kind: 'sideBell', ...RACE, main: true, at: at(668, 322) },
    radius: 6,
  },
  {
    poi: {
      ...{ id: 'poi.wheelYard', kind: 'foremanYard', ...RACE, main: true },
      ...{ at: at(WHEEL_YARD.x, WHEEL_YARD.z), boss: 'boss.millWheel' },
    },
    radius: WHEEL_YARD.radius,
  },
]
const SIDE: readonly Place[] = [
  {
    poi: {
      ...{ id: 'poi.washCamp', kind: 'camp', ...PADDY, main: false, at: at(226, 748) },
      elite: { enemy: 'enemy.lidbearer', mod: ECHO },
    },
    radius: 15,
    spawns: [{ x: 226, z: 749, size: 'medium', elite: true }],
  },
  plate('poi.reedPlate', { ...RACE, main: false }),
  {
    poi: {
      ...{ id: 'poi.weirCamp', kind: 'camp', ...RACE, main: false, at: at(854, 486) },
      elite: { enemy: 'enemy.lunger', mod: ECHO },
    },
    radius: 14,
    spawns: [{ x: 854, z: 487, size: 'medium', elite: true }],
  },
  plate('poi.dikePlate', { ...PADDY, main: false }),
]

const PLACES = [...SIDE, ...MAIN]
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
