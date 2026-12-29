// 찌끼벌의 POI와 그 둘레의 건물(02의 3.1·4.3·8.2절). 적는 법은 `pondPlaces.ts`와 같다.
// 2 m가 넘는 굴뚝과 벽은 싸움터의 북쪽과 동쪽에만 둔다.

import { toRadians } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { mouthsIn } from '../delve.ts'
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
import { KEEPER_YARD } from './slagTerrain.ts'
import { ashAt, moduleAt, type Structure } from './structures.ts'
import type { GateDef, PoiDef, TemplateDef, UsableDef } from './worldDef.ts'

const ALTAR = at(922, 514)

/** 솥지기 터의 문. 바깥을 본다(02의 2.5절) */
export const KEEPER_YARD_GATE: GateDef = {
  ...{ id: 'gate.cauldronKeeper', kind: 'yardGate', at: { x: 886, z: 246 } },
  ...{ facing: toRadians(135), width: 10 },
  ...{ opens: { need: 'noWedgeInHand' }, yard: 'poi.keeperYard' },
}
/** 어귀. 문에서 바깥으로 3.4 m 나간 자리다. 솥지기에게 쓰러지면 여기서 일어난다 */
export const KEEPER_YARD_MOUTH: Readonly<Vec2> = at(883.6, 248.4)
export const KEEPER_YARD_BOSS: Readonly<Vec2> = at(KEEPER_YARD.x, KEEPER_YARD.z)

export const SLAG_PROPS: readonly PondProp[] = [
  prop('lamp', 'poi.stackBell', 718.5, 506.5),
  prop('lamp', 'poi.stackBell', 729.5, 507.5),
  prop('chest', 'poi.ladleCamp', 819, 591.5),
  prop('brazier', 'poi.ladleCamp', 806.5, 598),
  prop('anvil', 'poi.slagAltar', 922, 514),
  prop('brazier', 'poi.slagAltar', 923.5, 504.5),
  prop('brazier', 'poi.slagAltar', 931.5, 512.5),
  { ...prop('quenchVat', 'poi.rainVat', 902, 392), state: 'water' },
  prop('lamp', 'poi.rainVat', 906.5, 388),
  prop('chest', 'poi.pipeCamp', 788.5, 322),
  prop('brazier', 'poi.pipeCamp', 806, 342),
  prop('lamp', 'poi.mireBell', 874.5, 716.5),
  prop('lamp', 'poi.mireBell', 885, 717),
]

/** 찌끼 제단에서 파도가 나오는 자리 넷. 모루에서 12 m, 기둥 사이다 */
export const SLAG_WAVE_SPOTS: readonly Vec2[] = [15, 135, 195, 255].map((degrees) => ({
  x: ALTAR.x + 12 * Math.cos(toRadians(degrees)),
  z: ALTAR.z + 12 * Math.sin(toRadians(degrees)),
}))

const heap = (x: number, z: number, degrees = 0): Structure =>
  moduleAt('slagHeap', at(x, z), toRadians(degrees))
const stack = (x: number, z: number): Structure => moduleAt('chimney', at(x, z), 0)

/** (x, z)에서 `degrees` 쪽으로 이은 기름 관. P가 관 한 토막, 빈칸이 끊긴 2.4 m다 */
export function pipes(x: number, z: number, degrees: number, row: string): Structure[] {
  const facing = toRadians(degrees)
  const placed: Structure[] = []
  let along = 0
  for (const each of row) {
    const length = each === 'P' ? 4 : 2.4
    const middle = along + length / 2
    along += length
    if (each !== 'P') continue
    const spot = at(x + middle * Math.cos(facing), z + middle * Math.sin(facing))
    placed.push(moduleAt('oilPipe', spot, facing))
  }
  return placed
}

/** 가운데에서 `degrees`도, 담장 밖 `radius` m에 둘레길을 따라 늘어놓은 잔해 */
export function besideRing(degrees: number, radius: number, row: string): Structure[] {
  const angle = toRadians(degrees)
  return ruin(512 + radius * Math.cos(angle), 512 + radius * Math.sin(angle), degrees + 90 + 3, row)
}

/** 솥지기 터를 두른 찌끼 더미. 높은 굴뚝은 화면 위쪽에만 선다 */
function yardRing(): Structure[] {
  const ring: Structure[] = []
  for (let degrees = 0; degrees < 360; degrees += 9) {
    // 문이 난 쪽
    if (Math.abs(degrees - 135) < 24) continue
    const angle = toRadians(degrees)
    const away = degrees % 18 === 0 ? 24.5 : 25.3
    ring.push(
      heap(
        KEEPER_YARD.x + away * Math.cos(angle),
        KEEPER_YARD.z + away * Math.sin(angle),
        degrees * 5,
      ),
    )
  }
  return ring
}

const RUINS: Readonly<Record<string, readonly Structure[]>> = {
  'poi.stackBell': [
    sideBell(724, 504),
    ...mouthsIn('region.slagFlat'),
    ...ruin(730.5, 497, 72, 'BSW'),
    // 가스 굴뚝 셋. 끝에 바랜 불이 붙는다
    stack(719, 491),
    stack(726.5, 488),
    stack(735, 492.5),
    heap(715, 494, 30),
    heap(739, 500, 70),
    ashAt(at(727, 500), 1.6, 0.4),
    // ── 안쪽 둘레길의 동쪽 반. 북동쪽의 담장은 화면 아래쪽이 되므로 낮다 ──
    ...courtyardWall(98.6, 64.8, -1, 'LLrLLrLrLLrLLrLLrLrLLrrrrrrrrrrrrrrrrrrrrrrrrrrrrr'),
    ...besideRing(48, 137, 'rG r'),
    ...besideRing(22, 137, 'r Gr'),
    ...besideRing(-14, 137, 'SWB'),
    ...besideRing(-38, 137, 'LP r'),
    moduleAt('gableRubble', at(627, 580), 0.7),
    moduleAt('fallenBell', at(630, 441), 0.5),
    pillar(604, 578),
    stump(583, 623.5, 1.3),
    // 대주조당의 돌이 쇠찌끼로 바뀌는 곳
    ...ruin(651, 501, 4, 'SWB'),
    ...ruin(655, 527, 8, 'rG'),
    heap(664, 482, 20),
    heap(694, 494, 120),
    heap(690, 531, 200),
  ],
  'poi.ladleCamp': [
    // 엎어진 쇳물 바가지. 동쪽을 덮는다
    moduleAt('castLadle', at(825, 583), toRadians(30)),
    ...ruin(827, 594, 76, 'SW'),
    ...pipes(784, 576, 100, 'P P'),
    heap(787, 601, 40),
    heap(793, 608, 150),
    heap(822, 575, 10),
    stump(812, 603, 0.9),
    ashAt(at(816, 589), 1.7, 0.6),
    ashAt(at(803, 604), 1.5, 1.8),
    // 탕도와 샛길 가
    ...pipes(766, 543, 38, 'P'),
    heap(777, 579, 80),
    ...ruin(836, 551, -6, 'SWB'),
    heap(842, 638, 60),
    ...pipes(818, 640, 60, 'P'),
  ],
  'poi.slagAltar': [
    // 둘레의 기둥 여섯. 화면 아래쪽 둘은 밑동만 남았다
    pillar(933.6, 510.9),
    pillar(925.1, 502.4),
    pillar(913.5, 505.5),
    pillar(930.5, 522.5),
    stump(918.9, 525.6, 1.4),
    stump(910.4, 517.1, 1.4),
    ...ruin(917, 490, 3, 'SWBLP'),
    ...ruin(947, 505, 86, 'LSB'),
    stack(938, 494),
    heap(941, 526, 30),
    heap(932, 536, 110),
    ...pipes(906, 541, 12, 'P'),
    ashAt(at(929, 499), 1.6, 0.5),
    ashAt(at(913, 499), 1.4, 1.9),
  ],
  'poi.rainVat': [
    // 빗물이 모이는 벽의 귀퉁이: 북쪽과 동쪽
    ...ruin(897, 385, 2, 'WBS'),
    ...ruin(909.5, 387, 88, 'WB'),
    ashAt(at(906, 395.5), 1.3, 1.1),
    heap(912, 400, 30),
    // 담금통에서 야영지로 가는 길가
    heap(868, 370, 50),
    ...pipes(846, 384, 40, 'P'),
  ],
  'poi.pipeCamp': [
    // 끊긴 기름 관이 야영지를 두 겹으로 가른다
    ...pipes(779, 316.5, 0, 'PP P P'),
    ...pipes(777, 322, 94, 'P P'),
    ...pipes(803, 322, 88, 'P'),
    ...pipes(785, 347, 10, 'P P'),
    stack(783, 312.5),
    stack(797, 311),
    heap(776, 345, 70),
    stump(785, 335, 0.9),
    ashAt(at(791, 320), 1.6, 0.6),
    ...pipes(780, 280, 60, 'P'),
    // 솥지기 터로 오르는 길가
    ...ruin(853, 299, -62, 'BSW'),
    heap(821, 311, 20),
    heap(877, 278, 90),
  ],
  'poi.mireBell': [
    sideBell(880, 714),
    ...ruin(886.5, 707, 72, 'BSW'),
    heap(870, 721, 40),
    heap(889, 721, 100),
    moduleAt('gableRubble', at(888, 720), 0.8),
    ashAt(at(882, 712), 1.8, 0.3),
    // 수렁에 잠긴 관이 둑길을 따라간다
    ...pipes(890, 728, 86, 'P P  P'),
  ],
  'poi.keeperYard': [
    ...yardRing(),
    stack(899, 202),
    stack(917, 205),
    stack(928, 219),
    // 문의 양옆. 문(폭 10 m)의 끝에 기둥과 찌끼가 붙어 서서 새는 틈이 없다
    pillar(882.1, 242.1),
    pillar(889.9, 249.9),
    heap(880.9, 239.5, 10),
    heap(878.6, 237, 80),
    heap(892.5, 251.1, 30),
    heap(895, 253.4, 140),
  ],
}

// ── POI ──

const FLAT = { region: 'region.slagFlat', main: true } as const
const STACK = { ...FLAT, district: 'district.stack' } as const
const MIRE = { ...FLAT, district: 'district.mire' } as const

const PLACES: readonly Place[] = [
  { poi: { id: 'poi.stackBell', kind: 'sideBell', ...STACK, at: at(724, 504) }, radius: 6 },
  {
    poi: {
      ...{ id: 'poi.ladleCamp', kind: 'camp', ...STACK, at: at(806, 588) },
      elite: { enemy: 'enemy.lidbearer', mod: 'elite.echoing' },
    },
    radius: 18,
    spawns: [
      { x: 799, z: 589, size: 'medium' },
      { x: 815, z: 593, size: 'small', elite: true },
    ],
  },
  {
    poi: {
      ...{ id: 'poi.slagAltar', kind: 'anvilAltar', ...MIRE, at: ALTAR },
      ...{ gives: 'skill.sparkCast', wave: 'wave.slagAltar' },
    },
    radius: 14,
    stand: at(920.6, 515.4),
  },
  {
    poi: { id: 'poi.rainVat', kind: 'quenchVat', ...STACK, at: at(902, 392), medium: 'water' },
    radius: 5,
    stand: at(900.2, 393.8),
  },
  {
    poi: {
      ...{ id: 'poi.pipeCamp', kind: 'camp', ...STACK, at: at(798, 332) },
      elite: { enemy: 'enemy.lump', mod: 'elite.echoing' },
    },
    radius: 18,
    spawns: [
      { x: 798, z: 337, size: 'medium' },
      { x: 791, z: 330, size: 'small', elite: true },
    ],
  },
  { poi: { id: 'poi.mireBell', kind: 'sideBell', ...MIRE, at: at(880, 714) }, radius: 6 },
  {
    poi: {
      ...{ id: 'poi.keeperYard', kind: 'foremanYard', ...STACK, at: KEEPER_YARD_BOSS },
      boss: 'boss.cauldronKeeper',
    },
    radius: KEEPER_YARD.radius + 0.3,
  },
]

export const SLAG_POIS: readonly PoiDef[] = poisOf(PLACES)
export const SLAG_TEMPLATES: Readonly<Record<string, TemplateDef>> = templatesOf(
  PLACES,
  RUINS,
  SLAG_PROPS,
)
export const SLAG_USABLES: readonly UsableDef[] = usablesOf(PLACES, SLAG_PROPS)
