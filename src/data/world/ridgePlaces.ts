// 식은 능선의 POI와 그 둘레의 건물(02의 3.1·4.4·8.2절). 적는 법은 `pondPlaces.ts`와 같다.
// 버팀벽과 풀무 갈비처럼 높은 것은 싸움터의 북쪽과 동쪽에만 둔다.

import { toRadians } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { mouthsIn } from '../delve.ts'
import {
  at,
  courtyardWall,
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
} from './pondPlaces.ts'
import { BELLOWS_YARD } from './ridgeTerrain.ts'
import { besideRing } from './slagPlaces.ts'
import { ashAt, moduleAt, type Structure } from './structures.ts'
import type { GateDef, PoiDef, TemplateDef, UsableDef } from './worldDef.ts'

const ALTAR = at(432, 120)

/** 큰풀무 터의 문. 바깥을 본다(02의 2.5절) */
export const BELLOWS_YARD_GATE: GateDef = {
  ...{ id: 'gate.greatBellows', kind: 'yardGate', at: { x: 720, z: 108 } },
  ...{ facing: toRadians(132), width: 10 },
  ...{ opens: { need: 'noWedgeInHand' }, yard: 'poi.bellowsYard' },
}
/** 어귀. 문에서 바깥으로 3.4 m 나간 자리다. 큰풀무에게 쓰러지면 여기서 일어난다 */
export const BELLOWS_YARD_MOUTH: Readonly<Vec2> = at(717.7, 110.5)
/** 벽에 박힌 몸통과 좌우로 도는 주둥이(02의 10.3절). 그 뒤는 벽이다 */
export const BELLOWS_BODY: Readonly<Vec2> = at(736, 74)
export const BELLOWS_NOZZLE: Readonly<Vec2> = at(736, 78)
/** 달굼 사물인 모루 셋. 배치의 `heatables`에 `bellowsAnvil`로 들어간다 */
export const BELLOWS_ANVILS: readonly Vec2[] = [at(729, 88), at(743, 88), at(736, 92)]

export const RIDGE_PROPS: readonly PondProp[] = [
  prop('lamp', 'poi.stepBell', 512.5, 302.5),
  prop('lamp', 'poi.stepBell', 523, 303),
  prop('chest', 'poi.buttressCamp', 389, 235),
  prop('brazier', 'poi.buttressCamp', 401, 251),
  prop('anvil', 'poi.ridgeAltar', 432, 120),
  prop('brazier', 'poi.ridgeAltar', 433.5, 110.5),
  prop('brazier', 'poi.ridgeAltar', 441.5, 118.5),
  prop('chest', 'poi.ribCamp', 575, 97.5),
  prop('brazier', 'poi.ribCamp', 563, 112),
  { ...prop('quenchVat', 'poi.cinderVat', 662, 190), state: 'ash' },
  prop('lamp', 'poi.cinderVat', 666.5, 186),
  prop('lamp', 'poi.leewardBell', 298.5, 161),
  prop('lamp', 'poi.leewardBell', 308, 152.5),
]

/** 바람막이 제단에서 파도가 나오는 자리 넷. 모루에서 12 m, 기둥 사이다 */
export const RIDGE_WAVE_SPOTS: readonly Vec2[] = [15, 135, 195, 255].map((degrees) => ({
  x: ALTAR.x + 12 * Math.cos(toRadians(degrees)),
  z: ALTAR.z + 12 * Math.sin(toRadians(degrees)),
}))

/** (x, z)에서 `degrees` 쪽으로 `gap` m마다 세운 버팀벽 `count`개. 앞면은 그 쪽에서 +90°다 */
const buttresses = (x: number, z: number, degrees: number, gap: number, count: number) =>
  Array.from({ length: count }, (_, i): Structure => {
    const facing = toRadians(degrees)
    const spot = at(x + i * gap * Math.cos(facing), z + i * gap * Math.sin(facing))
    return moduleAt('buttress', spot, facing)
  })
/** 풀무 갈비 한 대. `degrees`가 휘어 숙인 쪽이다 */
const rib = (x: number, z: number, degrees: number): Structure =>
  moduleAt('bellowsRib', at(x, z), toRadians(degrees - 90))

/** 터를 두른 갈비. 화면 아래쪽은 무너진 밑동만 남아 전장을 가리지 않는다 */
function yardRing(): Structure[] {
  const ring: Structure[] = []
  for (let degrees = 0; degrees < 360; degrees += 10) {
    // 문이 난 쪽과 풀무가 박힌 북쪽 벽
    if (Math.abs(degrees - 132) < 24 || Math.abs(degrees - 270) < 28) continue
    const angle = toRadians(degrees)
    const spot = (away: number) =>
      at(BELLOWS_YARD.x + away * Math.cos(angle), BELLOWS_YARD.z + away * Math.sin(angle))
    const isNear = degrees > 50 && degrees < 215
    if (!isNear) ring.push(rib(spot(24.4).x, spot(24.4).z, degrees + 180))
    else if (degrees % 20 === 0) ring.push(stump(spot(23.8).x, spot(23.8).z, 1.2))
    else ring.push(moduleAt('gableRubble', spot(24.6), angle + Math.PI / 2))
  }
  return ring
}

const RUINS: Readonly<Record<string, readonly Structure[]>> = {
  'poi.stepBell': [
    sideBell(518, 300),
    ...mouthsIn('region.coldRidge'),
    ...ruin(524.5, 293, 72, 'BSW'),
    ashAt(at(520, 297), 1.4, 0.5),
    stump(505, 293, 1.1),
    // 첫 단의 양옆에 선 버팀벽
    ...buttresses(537, 325, 75, 5, 2),
    ...ruin(494, 330, 80, 'r G'),
    // ── 안쪽 둘레길의 북쪽 반. 담장이 화면 아래쪽이라 낮고, 숲에 가까워지며 높아진다 ──
    ...courtyardWall(98.6, -48.5, -1, 'rrrrrrrrrrrrrrrrrrrrrrrrrrLrrLLrLrLLLrLrLLrLLrLLrLLL'),
    ...besideRing(-62, 137, 'SWB r'),
    ...besideRing(-112, 137, 'LPr S'),
    ...besideRing(-136, 137, 'rG r'),
    ...besideRing(-158, 137, 'r Gr'),
    moduleAt('spireTip', at(485, 380), 0.7),
    moduleAt('gableRubble', at(545, 402), 1.2),
    pillar(424, 436),
    stump(456, 412, 1.2),
    stump(574, 416, 1.2),
    ...ruin(526, 358, 88, 'WB'),
  ],
  'poi.buttressCamp': [
    // 단을 받친 버팀벽 줄. 그 위에 쇠침꾼이 선다
    ...buttresses(386.5, 226, 0, 5.2, 4),
    ...ruin(374, 236, 84, 'r Gr'),
    ...ruin(384, 262, 8, 'rr G'),
    stump(398, 236.5, 1),
    pillar(383, 233),
    ashAt(at(392, 232), 1.6, 0.6),
    // 계단밭을 가르는 돌담
    ...ruin(449, 285, 40, 'r G'),
    ...ruin(478, 260, 6, 'SWB'),
  ],
  'poi.ridgeAltar': [
    // 둘레의 기둥 여섯. 화면 아래쪽 둘은 밑동만 남았다
    pillar(443.6, 116.9),
    pillar(435.1, 108.4),
    pillar(423.5, 111.5),
    pillar(440.5, 128.5),
    stump(428.4, 130.9, 1.4),
    stump(420.4, 123.1, 1.4),
    // 바람을 막는 담
    ...ruin(419, 98, 3, 'SWBLPW'),
    ...ruin(455, 105, 80, 'SW'),
    ...buttresses(409, 112, 100, 6, 2),
    ashAt(at(438, 104), 1.5, 0.5),
    ...ruin(398, 176, 60, 'rG'),
    stump(424, 160, 1.3),
  ],
  'poi.ribCamp': [
    // 줄지어 선 풀무 갈비. 북쪽과 동쪽에서 마당 위로 휜다
    ...[551, 556.5, 562, 567.5].map((x) => rib(x, 92, 90)),
    ...[96, 101.5, 107, 112.5].map((z) => rib(584, z, 180)),
    ...ruin(546, 101, 95, 'r G'),
    ...ruin(560, 90, 0, 'W'),
    stump(578, 101, 1),
    ashAt(at(572, 95), 1.6, 0.7),
    // 갈비 바람 구간의 가
    ...[592, 598].map((x) => rib(x, 123.5, 90)),
    ...ruin(618, 137, 38, 'r'),
    stump(604, 158, 1.2),
  ],
  'poi.cinderVat': [
    ...ruin(657.5, 182.5, 2, 'WS'),
    ...ruin(669.5, 185, 88, 'WB'),
    ashAt(at(659, 187), 1.9, 0.3),
    ashAt(at(665, 193), 1.5, 1.1),
    ...buttresses(633, 156, 38, 6, 2),
    // 큰풀무 터로 오르는 길가
    ...ruin(696, 160, -40, 'r G'),
    ...ruin(677, 149, -34, 'SW'),
  ],
  'poi.leewardBell': [
    sideBell(304, 158),
    ...ruin(294, 150, 6, 'BSW'),
    moduleAt('gableRubble', at(297, 165), 0.8),
    ...ruin(356, 156, 24, 'SWB'),
    ...ruin(352, 182, 26, 'r r'),
  ],
  'poi.bellowsYard': [
    ...yardRing(),
    // 풀무가 박힌 북쪽 벽. 몸통의 뒤로는 돌아가지 못한다
    ...ruin(722.5, 71.5, 0, 'WSWSWSWSWS'),
    ...BELLOWS_ANVILS.map((spot) => moduleAt('anvil', spot, FACE_CAMERA)),
    // 문의 양옆. 문(폭 10 m)의 끝에 기둥과 밑돌이 붙어 서서 새는 틈이 없다
    pillar(715.9, 104.3),
    pillar(724.1, 111.7),
    ...ruin(715.6, 104, 222, 'rr'),
    ...ruin(724.4, 112, 42, 'rr'),
    ...ruin(641, 223, -14, 'SWB'),
    ...buttresses(700, 222, 3, 8, 3),
    ...ruin(570, 257, -20, 'BSW'),
  ],
}

// ── POI ──

const RIDGE = { region: 'region.coldRidge', main: true } as const
const STEP = { ...RIDGE, district: 'district.step' } as const
const LEEWARD = { ...RIDGE, district: 'district.leeward' } as const

const PLACES: readonly Place[] = [
  { poi: { id: 'poi.stepBell', kind: 'sideBell', ...STEP, at: at(518, 300) }, radius: 6 },
  {
    poi: {
      ...{ id: 'poi.buttressCamp', kind: 'camp', ...STEP, at: at(398, 244) },
      elite: { enemy: 'enemy.lunger', mod: 'elite.echoing' },
    },
    radius: 18,
    spawns: [
      { x: 399, z: 246, size: 'medium' },
      { x: 391, z: 239, size: 'small', elite: true },
    ],
  },
  {
    poi: {
      ...{ id: 'poi.ridgeAltar', kind: 'anvilAltar', ...LEEWARD, at: ALTAR },
      ...{ gives: 'skill.anvilStance', wave: 'wave.ridgeAltar' },
    },
    radius: 14,
    stand: at(430.6, 121.4),
  },
  {
    poi: {
      ...{ id: 'poi.ribCamp', kind: 'camp', ...STEP, at: at(566, 106) },
      elite: { enemy: 'enemy.lump', mod: 'elite.echoing' },
    },
    radius: 18,
    spawns: [
      { x: 562, z: 109, size: 'medium' },
      { x: 573, z: 102, size: 'small', elite: true },
    ],
  },
  {
    poi: { id: 'poi.cinderVat', kind: 'quenchVat', ...STEP, at: at(662, 190), medium: 'ash' },
    radius: 5,
    stand: at(660.2, 191.8),
  },
  { poi: { id: 'poi.leewardBell', kind: 'sideBell', ...LEEWARD, at: at(304, 158) }, radius: 6 },
  {
    poi: {
      ...{ id: 'poi.bellowsYard', kind: 'foremanYard', ...STEP },
      ...{ at: at(BELLOWS_YARD.x, BELLOWS_YARD.z), boss: 'boss.greatBellows' },
    },
    radius: BELLOWS_YARD.radius + 0.3,
    // 가운데에는 모루가 섰다
    stand: at(736, 97),
  },
]

export const RIDGE_POIS: readonly PoiDef[] = poisOf(PLACES)
export const RIDGE_TEMPLATES: Readonly<Record<string, TemplateDef>> = templatesOf(
  PLACES,
  RUINS,
  RIDGE_PROPS,
)
export const RIDGE_USABLES: readonly UsableDef[] = usablesOf(PLACES, RIDGE_PROPS)
