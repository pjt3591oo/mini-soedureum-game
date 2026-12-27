// 숯막 숲의 POI와 그 둘레의 건물(02의 3.1·4.2·8.2절). 적는 법은 `pondPlaces.ts`와 같다.
// 2 m가 넘는 벽과 가마는 싸움터의 북쪽과 동쪽에만 둔다. 줄기만 가는 고사목은 어느 쪽에나 선다.

import { toRadians } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { mouthsIn } from '../delve.ts'
import { CHAR_YARD } from './forestTerrain.ts'
import {
  at,
  courtyardWall,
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
import { ashAt, moduleAt, type Structure } from './structures.ts'
import type { GateDef, PoiDef, TemplateDef, UsableDef } from './worldDef.ts'

const BELL = at(303, 497)
const KILN = at(222, 424)
const ALTAR = at(116, 594)
const ASH_BELL = at(278, 742)

/** 숯어미 터의 문. 바깥을 본다(02의 2.5절) */
export const CHAR_YARD_GATE: GateDef = {
  ...{ id: 'gate.charMother', kind: 'yardGate', at: { x: 136, z: 778 } },
  ...{ facing: toRadians(299), width: 10 },
  ...{ opens: { need: 'noWedgeInHand' }, yard: 'poi.charMotherYard' },
}
/** 어귀. 숯어미에게 쓰러지면 문 바로 밖의 여기서 일어난다. 싸움을 시작하는 선은 문 안쪽이다 */
export const CHAR_YARD_MOUTH: Readonly<Vec2> = at(137.6, 775)
/** 숯어미가 서는 자리와 나방 떼가 들어오는 가장자리 여섯(02의 10.1절) */
export const CHAR_YARD_BOSS: Readonly<Vec2> = at(CHAR_YARD.x, CHAR_YARD.z)
export const CHAR_YARD_MOTHS: readonly Vec2[] = [0, 60, 120, 180, 240, 330].map((degrees) => ({
  x: CHAR_YARD.x + 17.5 * Math.cos(toRadians(degrees)),
  z: CHAR_YARD.z + 17.5 * Math.sin(toRadians(degrees)),
}))

export const FOREST_PROPS: readonly PondProp[] = [
  prop('lamp', 'poi.stokeBell', 298, 493.5),
  prop('lamp', 'poi.stokeBell', 309, 495),
  prop('brazier', 'poi.kilnCamp', 214, 427),
  prop('chest', 'poi.kilnCamp', 209, 414.5),
  prop('quenchVat', 'poi.eavesVat', 112, 454),
  prop('lamp', 'poi.eavesVat', 116.5, 450),
  prop('anvil', 'poi.charAltar', 116, 594),
  prop('brazier', 'poi.charAltar', 117.5, 584.5),
  prop('brazier', 'poi.charAltar', 125.5, 592.5),
  prop('chest', 'poi.logCamp', 206.5, 676),
  prop('brazier', 'poi.logCamp', 199, 690),
  prop('lamp', 'poi.ashBell', 272.5, 744.5),
  prop('lamp', 'poi.ashBell', 283, 745),
]

/** 숯마당 제단에서 파도가 나오는 자리 넷. 못가 제단과 같이 모루에서 12 m, 기둥 사이다 */
export const CHAR_WAVE_SPOTS: readonly Vec2[] = [15, 135, 195, 255].map((degrees) => ({
  x: ALTAR.x + 12 * Math.cos(toRadians(degrees)),
  z: ALTAR.z + 12 * Math.sin(toRadians(degrees)),
}))

const tree = (x: number, z: number, degrees = 0): Structure =>
  moduleAt('deadTree', at(x, z), toRadians(degrees))
const kiln = (x: number, z: number, degrees = 45): Structure =>
  moduleAt('charKiln', at(x, z), toRadians(degrees))

/** (x, z)에서 `degrees` 쪽으로 이어 쌓은 장작 더미 `count`개. 사이에 틈이 없다 */
function logs(x: number, z: number, degrees: number, count: number): Structure[] {
  const facing = toRadians(degrees)
  return Array.from({ length: count }, (_, i) => {
    const along = 1.2 + 2.3 * i
    const spot = at(x + along * Math.cos(facing), z + along * Math.sin(facing))
    return moduleAt('logPile', spot, facing)
  })
}

/**
 * 숯어미 터를 두른 고사목. 길을 막는 것은 재 둔덕이고 나무는 둘레를 보여 준다. 화면 아래쪽은 성기게 세우고
 * 사이를 장작으로 메워 전장을 가리지 않는다
 */
function yardRing(): Structure[] {
  const ring: Structure[] = []
  for (let degrees = 0; degrees < 360; degrees += 7.5) {
    // 문이 난 쪽
    if (Math.abs(degrees - 299) < 20) continue
    const nearCamera = degrees > 75 && degrees < 195
    const angle = toRadians(degrees)
    const spot = (away: number) => ({
      x: CHAR_YARD.x + away * Math.cos(angle),
      z: CHAR_YARD.z + away * Math.sin(angle),
    })
    if (!nearCamera || degrees % 30 === 0) {
      ring.push(moduleAt('deadTree', spot(degrees % 15 === 0 ? 21.6 : 23), angle))
    } else if (degrees % 15 === 0) {
      ring.push(moduleAt('logPile', spot(22), angle + Math.PI / 2))
    }
  }
  return ring
}

const RUINS: Readonly<Record<string, readonly Structure[]>> = {
  'poi.stokeBell': [
    sideBell(BELL.x, BELL.z),
    ...mouthsIn('region.charWood'),
    // 무너진 숯가마와 벽 한 조각
    kiln(306, 486),
    ...ruin(292, 487.5, -8, 'BSW'),
    moduleAt('gableRubble', at(312, 499), 0.4),
    ashAt(at(302.5, 489.5), 1.8, 0.4),
    ashAt(at(297, 497), 1.3, 1.7),
    // ── 안쪽 둘레길. 안뜰의 담장이 앞마당에서 북쪽 끝까지 이어진다 ──
    ...courtyardWall(98.6, 115.2, 1, 'LrLLrLrLLLrLrrLLrLLrLrLLrLLrLrLLrLL'),
    // 길 바깥쪽. 화면 아래라 낮다
    ...ruin(462, 641, 199, 'rG r'),
    ...ruin(415, 611, 224, 'r Gr'),
    ...ruin(386, 571, 243, 'rr G'),
    stump(440, 628, 1.4),
    stump(400, 588, 1.2),
    moduleAt('gableRubble', at(446, 604), 0.9),
    moduleAt('fallenBell', at(407, 552), 0.6),
    pillar(425, 583),
    pillar(405, 527),
    ashAt(at(396, 522), 1.7, 0.8),
    ashAt(at(436, 596), 1.4, 1.2),
    // 대주조당의 돌이 숲의 나무로 바뀌는 곳
    ...ruin(352, 502, 180, 'SWB'),
    ...ruin(361, 521.5, 176, 'R R'),
    tree(334, 502, 30),
    tree(329, 521, 80),
    tree(322, 499, 10),
  ],
  'poi.kilnCamp': [
    // 숯가마 셋. 북쪽과 동쪽에 둘러선다
    kiln(207, 405.5, 30),
    kiln(243.5, 416, 60),
    kiln(236, 401, 50),
    ...logs(201, 412, 95, 2),
    ...logs(199, 420, 75, 2),
    ...logs(196, 407, -20, 2),
    ...ruin(243, 423, 80, 'SW'),
    stump(202, 426, 0.9),
    ashAt(at(211, 408.5), 1.9, 0.5),
    ashAt(at(240, 412), 1.7, 1.4),
    ashAt(at(233, 406), 1.5, 2),
  ],
  'poi.eavesVat': [
    // 재에 묻힌 처마: 북쪽과 동쪽 벽
    ...ruin(106.5, 447.5, 2, 'WDS'),
    ...ruin(119, 449, 88, 'WB'),
    ...logs(105, 451, 88, 2),
    ashAt(at(109, 450), 1.9, 0.3),
    ashAt(at(115.5, 453), 1.4, 1.1),
    ashAt(at(107.5, 457), 1.6, 2.2),
  ],
  'poi.charAltar': [
    // 둘레의 기둥 여섯. 화면 아래쪽 둘은 밑동만 남았다
    pillar(127.6, 590.9),
    pillar(119.1, 582.4),
    pillar(107.5, 585.5),
    pillar(124.5, 602.5),
    stump(112.9, 605.6, 1.4),
    stump(104.4, 597.1, 1.4),
    ...ruin(104, 571, 3, 'SWBLP'),
    ...ruin(141, 598, 85, 'LSB'),
    ...logs(93, 606, 65, 3),
    ...logs(110, 617, 10, 2),
    kiln(133, 611, 20),
    ashAt(at(121, 580), 1.6, 0.5),
    ashAt(at(107, 580), 1.4, 1.9),
    ashAt(at(98, 590), 1.7, 0.9),
  ],
  'poi.logCamp': [
    // 장작 더미가 벽을 이룬 골목. 서쪽(탕도)과 북쪽(샛길)에서 든다
    ...logs(181, 677.5, 4, 6),
    ...logs(182, 691.5, 2, 5),
    // 상자가 있는 안쪽 마당
    ...logs(201, 670.5, 3, 4),
    ...logs(212, 673, 86, 5),
    ...logs(193, 696, 8, 4),
    kiln(209, 692, 60),
    ...logs(188, 670, 0, 2),
    stump(196, 673, 1.1),
    ashAt(at(204, 673), 1.7, 0.6),
    ashAt(at(209, 685), 1.5, 1.8),
  ],
  'poi.ashBell': [
    sideBell(ASH_BELL.x, ASH_BELL.z),
    ...ruin(284.5, 735, 72, 'BSW'),
    // 재에 반쯤 묻혔다
    ashAt(at(280, 740), 2.2, 0.3),
    ashAt(at(275.5, 741), 1.8, 1.4),
    ashAt(at(279, 745), 1.4, 2.4),
    ashAt(at(284, 741), 1.9, 0.9),
    ...logs(268, 749, 20, 2),
    moduleAt('gableRubble', at(286, 748), 0.8),
  ],
  'poi.charMotherYard': [
    ...yardRing(),
    // 문의 양옆. 문(폭 10 m)의 끝에 기둥과 장작이 붙어 서서 새는 틈이 없다
    pillar(131.2, 775.3),
    pillar(140.8, 780.7),
    ...logs(130.7, 775.1, 209, 3),
    ...logs(141.3, 780.9, 29, 3),
    tree(127, 770),
    tree(147, 777),
  ],
}

// ── POI ──

const WOOD = { region: 'region.charWood', main: true } as const
const STOKE = { ...WOOD, district: 'district.stoke' } as const
const ASH = { ...WOOD, district: 'district.ash' } as const

const PLACES: readonly Place[] = [
  // 02의 표보다 서북쪽으로 3 m 물렸다. 종틀이 탕도의 옆 2 m에 걸린다
  { poi: { id: 'poi.stokeBell', kind: 'sideBell', ...STOKE, at: BELL }, radius: 6 },
  {
    poi: {
      ...{ id: 'poi.kilnCamp', kind: 'camp', ...STOKE, at: KILN },
      elite: { enemy: 'enemy.lidbearer', mod: 'elite.echoing' },
    },
    radius: 18,
    spawns: [
      { x: 222, z: 427, size: 'medium' },
      { x: 212, z: 418, size: 'small', elite: true },
    ],
  },
  {
    poi: { id: 'poi.eavesVat', kind: 'quenchVat', ...STOKE, at: at(112, 454), medium: 'oil' },
    radius: 5,
    stand: at(113.6, 455.8),
  },
  {
    poi: {
      ...{ id: 'poi.charAltar', kind: 'anvilAltar', ...ASH, at: ALTAR },
      ...{ gives: 'skill.bellowsBreath', wave: 'wave.charAltar' },
    },
    radius: 14,
    stand: at(114.6, 595.4),
  },
  {
    poi: {
      ...{ id: 'poi.logCamp', kind: 'camp', ...ASH, at: at(194, 684) },
      elite: { enemy: 'enemy.lunger', mod: 'elite.echoing' },
    },
    radius: 18,
    spawns: [
      { x: 192, z: 684, size: 'medium' },
      { x: 203, z: 680, size: 'small', elite: true },
    ],
  },
  { poi: { id: 'poi.ashBell', kind: 'sideBell', ...ASH, at: ASH_BELL }, radius: 6 },
  {
    poi: {
      ...{ id: 'poi.charMotherYard', kind: 'foremanYard', ...ASH, at: CHAR_YARD_BOSS },
      boss: 'boss.charMother',
    },
    // 탕도의 끝(문)이 담에서 5 m 안이어야 한다
    radius: CHAR_YARD.radius + 0.5,
  },
]

export const FOREST_POIS: readonly PoiDef[] = poisOf(PLACES)
export const FOREST_TEMPLATES: Readonly<Record<string, TemplateDef>> = templatesOf(
  PLACES,
  RUINS,
  FOREST_PROPS,
)
export const FOREST_USABLES: readonly UsableDef[] = usablesOf(PLACES, FOREST_PROPS)
