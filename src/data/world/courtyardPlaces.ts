// 대주조당 안뜰의 POI 셋과 그 둘레의 건물(02의 3.1·4.5·8.2절). 적는 법은 `pondPlaces.ts`와 같다.
// 가로등도 곁종도 없다. 2 m가 넘는 것은 싸움터의 북쪽과 동쪽에만, 터의 안에는 종판만 둔다.
import { toRadians } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { streetMouth } from '../street.ts'
import { BELL_PLATES, GREAT_BELL } from './courtyardTerrain.ts'
import {
  at,
  FACE_CAMERA,
  type Place,
  type PondProp,
  pillar,
  poisOf,
  prop,
  ruin,
  stump,
  templatesOf,
  usablesOf,
} from './pondPlaces.ts'
import { ashAt, moduleAt, type Structure } from './structures.ts'
import type { HeatableDef, PoiDef, RoadDef, TemplateDef, UsableDef } from './worldDef.ts'

export const COURTYARD_PROPS: readonly PondProp[] = [
  prop('chest', 'poi.frameCamp', 463, 543.5),
  prop('brazier', 'poi.frameCamp', 447, 551),
  { ...prop('quenchVat', 'poi.bellVat', 566, 560), state: 'water' },
]

/** 갈라진 종 거푸집. 높이가 2 m라 싸움터의 어느 쪽에 두어도 사람을 가리지 않는다 */
const frame = (x: number, z: number, degrees = 45): Structure =>
  moduleAt('moldFrame', at(x, z), toRadians(degrees))
const chimney = (x: number, z: number): Structure => moduleAt('chimney', at(x, z), 0)
/** 무너진 천장을 받치던 공중 버팀. `degrees`는 폭의 방향이다. 긴 쪽은 거기서 90도다 */
const flying = (x: number, z: number, degrees: number): Structure =>
  moduleAt('flyingButtress', at(x, z), toRadians(degrees))
const rubble = (x: number, z: number, turn: number): Structure =>
  moduleAt('gableRubble', at(x, z), turn)

const RUINS: Readonly<Record<string, readonly Structure[]>> = {
  'poi.frameCamp': [
    // 반으로 갈라진 거푸집이 야영지를 두 겹으로 가른다. 남동쪽과 북서쪽이 트였다
    frame(445.5, 543, 20),
    frame(450, 541.5, 15),
    frame(469, 551, 95),
    frame(439.5, 556, 80),
    frame(448, 570.5, 10),
    ...ruin(455.5, 538.5, 8, 'BWS'),
    stump(462, 566, 0.9),
    ashAt(at(460, 541), 1.7, 0.6),
    ashAt(at(443, 562), 1.4, 1.8),
    // 안쪽 둘레길 남쪽의 가라앉은 거리 입구(02의 19.2절)
    streetMouth(),

    // ── 문에서 야영지까지 ──
    frame(489, 590, 60),
    frame(497, 565, 30),
    rubble(480, 575, 0.6),
    pillar(484, 563),
    pillar(496, 548),
    stump(456, 594, 1.2),
    ashAt(at(487, 570), 1.6, 0.4),

    // ── 서쪽. 무너진 회랑의 기둥이 담장과 나란히 섰다 ──
    pillar(441, 519),
    pillar(438.5, 503),
    pillar(441, 481),
    ...ruin(423.5, 516, -8, 'BW'),
    ...ruin(425, 480, -14, 'WSB'),
    frame(421, 538, 85),
    frame(447, 494, 75),
    frame(466, 494, 20),
    frame(474, 519, 60),
    rubble(444, 508, 0.3),
    stump(436, 540, 1.1),
    ashAt(at(449, 517), 1.5, 1.2),
    ashAt(at(432, 478.5), 1.6, 0.2),

    // ── 북서쪽 ──
    flying(446, 452, -48),
    chimney(438, 459),
    chimney(452, 441),
    frame(464, 456, 30),
    frame(466, 473, 80),
    pillar(462, 446),
    frame(489, 424.5, 5),
    rubble(466, 434, 1.1),
    ashAt(at(458, 456), 1.8, 0.7),
  ],
  'poi.bellVat': [
    // 무너진 벽 한 면이 통의 뒤를 막는다
    ...ruin(561.5, 554.5, 14, 'WBr'),
    ashAt(at(570.5, 558), 1.3, 1.1),

    // ── 북동쪽 ──
    frame(534.5, 424.5, -5),
    frame(559.5, 436, 80),
    // 담장에 기대 세운다. 더 안쪽이면 아치가 싸우는 땅의 예고를 가린다
    flying(575.4, 439.6, 41),
    chimney(563, 437.5),
    chimney(584, 455),
    pillar(561, 454),
    pillar(583, 471),
    frame(566, 480, 25),
    rubble(556, 445, 0.5),
    ashAt(at(578, 456), 1.8, 0.7),

    // ── 동쪽 ──
    ...ruin(589, 482, 24, 'BWS'),
    pillar(605.5, 498),
    pillar(604, 526),
    pillar(584, 513),
    frame(583, 502, 80),
    frame(603, 509, 90),
    frame(573, 521, 30),
    frame(603, 541, 95),
    ...ruin(585, 524, 6, 'WB'),
    rubble(576, 535, 0.9),
    stump(552, 519, 1),
    ashAt(at(588, 520), 1.6, 1.4),

    // ── 담금통에서 문까지 ──
    frame(541, 571, 45),
    frame(560.5, 592, 60),
    pillar(561, 573),
    pillar(538, 548),
    rubble(577, 577, 0.4),
    stump(537, 594, 1.2),
    ashAt(at(549, 571), 1.5, 0.4),
  ],
  'poi.greatBell': [
    // 폭이 동서이고 앞면이 남쪽이다. 15도 기운 것은 모델이 맡는다
    moduleAt('greatBell', GREAT_BELL, 0),
    ...BELL_PLATES.map(
      (spot, i): Structure => ({
        ...moduleAt('bellPlate', spot, FACE_CAMERA + toRadians([-8, 12, 6, -14, 16, -4][i])),
        key: `bellPlate:${i}`,
      }),
    ),
    // 종을 받치던 틀과, 양옆에서 천장을 받치던 공중 버팀. 모두 종의 뒤쪽이다
    moduleAt('bellCradle', at(501.5, 453), toRadians(70)),
    moduleAt('bellCradle', at(522.5, 453), toRadians(110)),
    flying(492, 445, -53),
    flying(532, 445, 53),
    flying(499, 436, -28),
    flying(525, 436, 28),
    chimney(506, 420),
    chimney(518, 420),
    frame(512, 443, 0),
    ashAt(at(516, 448), 2, 0.3),
    ashAt(at(505, 446), 1.7, 1.5),
  ],
}

// ── POI ──

const YARD = {
  ...({ region: 'region.greatFoundry', district: null, main: true } as const),
  behind: 'bank.courtyard',
} as const

const PLACES: readonly Place[] = [
  {
    poi: {
      ...{ id: 'poi.frameCamp', kind: 'camp', ...YARD, at: at(455, 555) },
      elite: { enemy: 'enemy.lump', mod: 'elite.plated' },
    },
    radius: 18,
    spawns: [
      { x: 452, z: 561, size: 'medium' },
      { x: 459, z: 547, size: 'small', elite: true },
    ],
  },
  {
    poi: { id: 'poi.bellVat', kind: 'quenchVat', ...YARD, at: at(566, 560), medium: 'water' },
    radius: 5,
    stand: at(564.2, 561.8),
  },
  {
    poi: {
      ...{ id: 'poi.greatBell', kind: 'greatBell', ...YARD, at: at(GREAT_BELL.x, GREAT_BELL.z) },
      boss: 'boss.bellTongue',
    },
    radius: 40,
    // 종이 가운데를 막아 그 앞에 선다. 길의 끝이다
    stand: at(512, 478),
  },
]

/**
 * 먼동종 길. 종의 바로 앞 (510, 469)에 종판이 서므로 종에서 18 m 앞에서 끝난다. 길의 순번을 읽는 데가 있어
 * 배치의 맨 뒤에 더한다
 */
export const COURTYARD_ROAD: RoadDef = {
  ...{ kind: 'sidePath', width: 4 },
  points: [at(512, 612), at(512, 535), at(512, 478)],
}
export const COURTYARD_HEATABLES: readonly HeatableDef[] = BELL_PLATES.map((spot) => ({
  kind: 'bellPlate',
  at: spot as Vec2,
}))
/** 먼동종은 카메라 쪽이 아니라 남쪽을 본다. 종의 혀가 터의 가운데와 어귀, 진자의 방향을 여기서 잰다 */
const SOUTH = Math.PI / 2
const BELL = 'poi.greatBell'
const drawn = templatesOf(PLACES, RUINS, COURTYARD_PROPS)
const toCamera = poisOf(PLACES)
/** 템플릿을 POI의 방향으로 적으므로, 방향을 바꾼 만큼 거꾸로 돌려 월드의 자리를 지킨다 */
function turned<T extends Vec2>(each: T, angle: number): T {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return { ...each, x: each.x * cos - each.z * sin, z: each.x * sin + each.z * cos }
}
function facingSouth({ structures, stand, ...rest }: TemplateDef, from: number): TemplateDef {
  const angle = from - SOUTH
  return {
    ...rest,
    ...(stand && { stand: turned(stand, angle) }),
    structures: structures.map((each) => ({
      ...turned(each, angle),
      facing: each.facing + angle,
    })),
  }
}

export const COURTYARD_POIS: readonly PoiDef[] = toCamera.map((poi) =>
  poi.id === BELL ? { ...poi, facing: SOUTH } : poi,
)
export const COURTYARD_TEMPLATES: Readonly<Record<string, TemplateDef>> = {
  ...drawn,
  [BELL]: facingSouth(drawn[BELL], toCamera.find(({ id }) => id === BELL)?.facing ?? SOUTH),
}
export const COURTYARD_USABLES: readonly UsableDef[] = usablesOf(PLACES, COURTYARD_PROPS)
