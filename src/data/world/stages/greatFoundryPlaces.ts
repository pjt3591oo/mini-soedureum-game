// 주조 도시에 새로 놓은 지점과 그 둘레의 것. 적는 법은 `pondPlaces.ts`와 같다.
import type { DistrictId, PoiId } from '../../../shared/ids.ts'
import type { Vec2 } from '../../../shared/types.ts'
import {
  at,
  FACE_CAMERA,
  type Place,
  POND_POIS,
  type PondProp,
  placeProp,
  poisOf,
  prop,
  ruin,
  sideBell,
  stump,
  templatesOf,
  usablesOf,
} from '../pondPlaces.ts'
import { ashAt, moduleAt, type Structure } from '../structures.ts'
import { FOUNDRY_CENTER, WALL_RADIUS } from '../valleyTerrain.ts'
import type { DistrictDef, PoiDef, TemplateDef, UsableDef } from '../worldDef.ts'
import { CITY_STRUCTURES } from './greatFoundryCity.ts'
import { TOWN_BELL_AT, TOWN_STRUCTURES } from './greatFoundryVillage.ts'

const HALL_BELL = at(288, 346)
const PARADE_BELL = at(302, 874)
const CRANE_BELL = at(800, 270)
const GATE_BELL = at(530, 626)

/** 등이 켜지는 구역. 청크마다 가장 가까운 곁종이 맡는다 */
const BELLS: readonly { id: DistrictId; bell: PoiId; at: Readonly<Vec2> }[] = [
  { id: 'district.gateTown', bell: 'poi.gateTownBell', at: TOWN_BELL_AT },
  { id: 'district.foundryHall', bell: 'poi.foundryHallBell', at: HALL_BELL },
  { id: 'district.foundryParade', bell: 'poi.foundryParadeBell', at: PARADE_BELL },
  { id: 'district.foundryCrane', bell: 'poi.foundryCraneBell', at: CRANE_BELL },
  { id: 'district.gate', bell: 'poi.gateBell', at: GATE_BELL },
]
const CHUNK = 64
const ACROSS = 16
/** 청크를 맡은 종의 번호 */
const OWNERS = Array.from({ length: ACROSS * ACROSS }, (_, chunk) => {
  const x = ((chunk % ACROSS) + 0.5) * CHUNK
  const z = (Math.floor(chunk / ACROSS) + 0.5) * CHUNK
  const away = BELLS.map((each) => Math.hypot(each.at.x - x, each.at.z - z))
  return away.indexOf(Math.min(...away))
})
export const FOUNDRY_DISTRICTS: readonly DistrictDef[] = BELLS.map(({ id, bell }, i) => ({
  ...{ id, bell },
  chunks: OWNERS.flatMap((owner, chunk) => (owner === i ? [chunk] : [])),
}))
function districtOf({ x, z }: Readonly<Vec2>): DistrictId | null {
  if (Math.hypot(x - FOUNDRY_CENTER.x, z - FOUNDRY_CENTER.z) <= WALL_RADIUS) return null
  return BELLS[OWNERS[Math.floor(z / CHUNK) * ACROSS + Math.floor(x / CHUNK)]].id
}

const PROPS: readonly PondProp[] = [
  prop('lamp', 'poi.foundryHallBell', 280, 340),
  prop('lamp', 'poi.foundryHallBell', 296, 352),
  prop('lamp', 'poi.foundryParadeBell', 293, 862),
  prop('lamp', 'poi.foundryParadeBell', 316, 880),
  prop('lamp', 'poi.foundryCraneBell', 790, 262),
  prop('lamp', 'poi.foundryCraneBell', 812, 276),
  prop('chest', 'poi.foundryHallCamp', 220, 552),
  prop('brazier', 'poi.foundryHallCamp', 206, 552),
  prop('chest', 'poi.foundrySiegeCamp', 107, 452),
  prop('brazier', 'poi.foundrySiegeCamp', 97, 449),
  prop('chest', 'poi.foundryCraneCamp', 922, 289),
  prop('brazier', 'poi.foundryCraneCamp', 911, 287),
  prop('chest', 'poi.foundryChannelCamp', 932, 731),
  prop('brazier', 'poi.foundryChannelCamp', 921, 729),
  { ...prop('quenchVat', 'poi.foundryRowVat', 616, 183), state: 'oil' },
  prop('brazier', 'poi.foundryRowVat', 623, 187),
]

const put = (kind: Parameters<typeof moduleAt>[0], x: number, z: number, facing = FACE_CAMERA) =>
  moduleAt(kind, at(x, z), facing)

/** 쇠판과 등받이 벽 */
const plateAt = ({ x, z }: Readonly<Vec2>): Structure[] => [
  put('inscriptionPlate', x, z),
  put('plainWall', x + 0.6, z - 0.6),
  stump(x - 2.6, z - 3.2, 1.1),
]
const ROW_PLATE = at(700, 206)
const AVENUE_PLATE = at(372, 830)

const RUINS: Readonly<Record<string, readonly Structure[]>> = {
  'poi.gateTownBell': [...TOWN_STRUCTURES, ...CITY_STRUCTURES],
  'poi.foundryHallBell': [
    sideBell(HALL_BELL.x, HALL_BELL.z),
    put('armsRack', 293, 338),
    put('cargoHeap', 283, 334, 0.6),
  ],
  'poi.foundryHallCamp': [
    put('moldFrame', 212, 548),
    put('chainHoist', 229, 567, 1.2),
    put('moldRow', 200, 556, 1.4),
    put('campTent', 214.6, 544.4),
    ashAt(at(209, 556), 1.8, 0.4),
    stump(200, 570, 0.9),
  ],
  'poi.foundryParadeBell': [
    sideBell(PARADE_BELL.x, PARADE_BELL.z),
    put('banner', 298, 869),
    put('banner', 307, 878),
  ],
  'poi.foundryCraneBell': [sideBell(CRANE_BELL.x, CRANE_BELL.z), put('cargoHeap', 806, 257, 0.4)],
  'poi.foundrySiegeCamp': [
    put('campTent', 103, 447),
    { ...put('trebuchet', 112, 458, 0.4), state: 'broken' },
    put('siegeCart', 95, 464, 0.5),
    stump(108, 468, 0.8),
  ],
  'poi.foundryCraneCamp': [
    put('cargoHeap', 917, 285),
    put('loadWagon', 924, 299, 1.4),
    ashAt(at(908, 300), 1.6, 0.4),
  ],
  'poi.foundryChannelCamp': [
    put('crucible', 927, 727),
    put('barrels', 936, 737, 1.3),
    ashAt(at(920, 742), 1.5, 0.9),
  ],
  'poi.foundryRowVat': [...ruin(611, 178, 14, 'WB'), ashAt(at(622, 181), 1.3, 1.1)],
  'poi.foundryRowPlate': plateAt(ROW_PLATE),
  'poi.foundryAvenuePlate': plateAt(AVENUE_PLATE),
}

/** 지점 둘레에 선 것. 떼가 비켜 선다 */
export const PLACE_STRUCTURES: readonly Structure[] = [
  ...Object.entries(RUINS).flatMap(([id, each]) => (id === 'poi.gateTownBell' ? [] : each)),
  ...PROPS.map(placeProp),
]

type Spot = Omit<Place['poi'], 'region' | 'district' | 'main'>
const place = (radius: number, main: boolean, poi: Spot, stand?: Vec2): Place => ({
  poi: { ...poi, main, region: 'region.greatFoundry', district: districtOf(poi.at) },
  radius,
  ...(stand && { stand }),
})
const camp = (id: PoiId, x: number, z: number, main = false, radius = 14): Place =>
  place(radius, main, { id, kind: 'camp', at: at(x, z) })
const bell = (id: PoiId, spot: Vec2, main: boolean): Place =>
  place(6, main, { id, kind: 'sideBell', at: spot })
const plate = (id: PoiId, { x, z }: Vec2): Place =>
  place(4, false, { id, kind: 'inscription', at: at(x, z) }, at(x - 1.2, z + 1.2))

const PLACES: readonly Place[] = [
  bell('poi.gateTownBell', { ...TOWN_BELL_AT }, true),
  bell('poi.foundryHallBell', HALL_BELL, true),
  camp('poi.foundryHallCamp', 212, 562, true, 18),
  bell('poi.foundryParadeBell', PARADE_BELL, true),
]
const SIDES: readonly Place[] = [
  camp('poi.foundrySiegeCamp', 102, 458),
  plate('poi.foundryAvenuePlate', AVENUE_PLATE),
  place(
    ...([
      5,
      false,
      { id: 'poi.foundryRowVat', kind: 'quenchVat', at: at(616, 183), medium: 'oil' },
      at(614.2, 184.8),
    ] as const),
  ),
  plate('poi.foundryRowPlate', ROW_PLATE),
  bell('poi.foundryCraneBell', CRANE_BELL, false),
  camp('poi.foundryCraneCamp', 916, 296),
  camp('poi.foundryChannelCamp', 926, 738),
]
const ALL = [...PLACES, ...SIDES]

/** 옛 쐐기문 종. 자리와 둘레의 담장은 그대로이고 구역만 다시 나눈다 */
const GATE_POI = POND_POIS.filter(({ id }) => id === 'poi.gateBell').map((poi) => ({
  ...{ ...poi, district: districtOf(poi.at) },
}))

/** 앞의 것은 안뜰보다 먼저, 뒤의 것은 고르는 자리다 */
export const CITY_POIS: readonly PoiDef[] = [...poisOf(PLACES), ...GATE_POI]
export const CITY_SIDE_POIS: readonly PoiDef[] = poisOf(SIDES)
export const CITY_TEMPLATES: Readonly<Record<string, TemplateDef>> = templatesOf(ALL, RUINS, PROPS)
export const CITY_USABLES: readonly UsableDef[] = usablesOf(ALL, PROPS).concat(
  [ROW_PLATE, AVENUE_PLATE].map((spot, i) => ({
    ...{ kind: 'plate', radius: 0.5, ...spot },
    poi: i === 0 ? 'poi.foundryRowPlate' : 'poi.foundryAvenuePlate',
  })),
)
