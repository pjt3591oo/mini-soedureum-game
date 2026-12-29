// 찌끼벌 스테이지의 지점과 건물. 옛 벌의 것은 slagPlaces.ts와 outerPlaces.ts에서 그대로 가져오고 새 땅의 것을 더한다.
// 2 m가 넘는 것은 싸움터의 북쪽과 동쪽에만 둔다.
import type { PoiId } from '../../../shared/ids.ts'
import { toRadians } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { OUTER_POIS, OUTER_TEMPLATES, OUTER_USABLES } from '../outerPlaces.ts'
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
  TO_CAMERA,
  templatesOf,
  usablesOf,
} from '../pondPlaces.ts'
import { pipes, SLAG_POIS, SLAG_TEMPLATES, SLAG_USABLES } from '../slagPlaces.ts'
import { ashAt, moduleAt, type Structure } from '../structures.ts'
import type { PoiDef, TemplateDef, UsableDef } from '../worldDef.ts'
import { IRON_RIVER, RIDGE_GATE } from './slagFlatTerrain.ts'
import { HEAP_BELL, HEAP_STRUCTURES } from './slagFlatVillage.ts'

type Kind = Parameters<typeof moduleAt>[0]
const put = (kind: Kind, x: number, z: number, degrees = 45, state?: string): Structure => ({
  ...moduleAt(kind, at(x, z), toRadians(degrees)),
  ...(state && { state }),
})
const heap = (x: number, z: number) => put('slagHeap', x, z, (x * 7 + z * 3) % 360)
const stack = (x: number, z: number) => put('chimney', x, z, 0)
const flare = (x: number, z: number) => put('pipeFlare', x, z)
const ladle = (x: number, z: number, degrees = 30) => put('castLadle', x, z, degrees)

/** 두 점 사이의 관 다리. 양옆에 관을 뉘어 난간으로 쓴다. 화면 아래쪽은 이가 빠졌다 */
function pipeBridge(a: Readonly<Vec2>, b: Readonly<Vec2>, half: number, rows: [string, string]) {
  const angle = Math.atan2(b.z - a.z, b.x - a.x)
  return rows.flatMap((row, i) => {
    const side = i === 0 ? -half : half
    return pipes(
      a.x - side * Math.sin(angle),
      a.z + side * Math.cos(angle),
      (angle * 180) / Math.PI,
      row,
    )
  })
}

/** 강의 가운데로 굳은 쇳물 줄기가 드러났다. 밟고 지난다 */
const RIVER_CRUST: readonly Structure[] = IRON_RIVER.slice(1).flatMap(([x, z], i) => {
  const [fromX, fromZ] = IRON_RIVER[i]
  const length = Math.hypot(x - fromX, z - fromZ)
  const angle = Math.atan2(z - fromZ, x - fromX)
  return Array.from({ length: Math.floor(length / 3.95) }, (_, n) => {
    const along = (n + 0.5) * 3.95
    const side = 1.5 * Math.sin((along + i * 40) / 9)
    const middle = at(
      fromX + along * Math.cos(angle) - side * Math.sin(angle),
      fromZ + along * Math.sin(angle) + side * Math.cos(angle),
    )
    return { ...moduleAt('meltRun', middle, angle), state: 'cool' }
  })
})

// ── 새 지점의 둘레 ──

const RUINS: Readonly<Record<string, readonly Structure[]>> = {
  'poi.heapTownBell': [
    ...HEAP_STRUCTURES,
    // 마을로 드는 길과 나가는 길
    // 마을 북쪽의 더미 자락
    heap(163, 657),
    heap(169, 657.5),
    heap(175, 657.5),
    heap(181, 658),
    heap(186.5, 658.5),
    heap(191.5, 661),
    heap(100, 671),
    heap(108, 706),
    flare(96, 674),
    ladle(130, 684, 10),
    ...pipes(118, 712, 24, 'P P'),
    heap(226, 724),
    flare(262, 722),
    heap(236, 754),
    ...pipes(268, 736, 80, 'P'),
    // 마을 앞에서 수렁의 둑길까지
    stack(284, 684),
    heap(278, 668),
    ladle(269, 640, 70),
    heap(243, 634),
    ...pipes(243, 606, 80, 'P'),
    stack(258, 546),
    heap(222, 548),
    put('moldFrame', 250, 548, 20),
    ...pipes(226, 580, 10, 'P P'),
    // 남쪽 수렁의 관 다리
    ...pipeBridge({ x: 266, z: 746 }, { x: 322, z: 772 }, 4.6, ['PPP PPP PPP PP', 'PP  P  PP   P']),
  ],
  'poi.ladleFieldBell': [
    sideBell(356, 500),
    ...ruin(361, 492, 40, 'BSW'),
    heap(344, 494),
    ashAt(at(360, 498), 1.6, 0.4),
    // 둑길 가
    stack(284, 497),
    heap(262, 521),
    ...pipes(292, 508, -20, 'P  P'),
    flare(318, 478),
    // 바가지들의 들판. 쇳물을 붓다 만 채로 엎어 두었다
    ladle(383, 499, 10),
    ladle(343, 536, 60),
    ladle(416, 520, 100),
    ladle(381, 574, 40),
    ladle(356, 590, 20),
    ladle(414, 606, 80),
    ladle(440, 584, 130),
    ladle(406, 563, 160),
    put('crucible', 394, 512, 0, 'cold'),
    put('crucible', 428, 603, 0, 'cold'),
    put('chainHoist', 402, 506, 30),
    put('chainHoist', 372, 550, 70),
    put('siegeCart', 392, 590, 110),
    heap(349, 520),
    heap(430, 540),
    heap(348, 566),
    flare(422, 566),
    flare(376, 536),
    stump(392, 553, 0.9),
    ashAt(at(402, 576), 1.7, 0.6),
    ashAt(at(372, 512), 1.5, 1.8),
  ],
  'poi.dripVat': [
    ...ruin(451, 567, 6, 'WB'),
    stack(470, 566),
    flare(452, 572),
    ashAt(at(466, 572), 1.3, 1.1),
    // ── 굳은 쇳물 강 ──
    ...RIVER_CRUST,
    // 둑에 엉긴 쇳물
    put('coldFlow', 455, 486, 70),
    put('coldFlow', 486, 484, 65),
    put('flowCurb', 460, 516, 80),
    put('flowCurb', 490, 522, 80),
    put('coldFlow', 455, 610, 100),
    put('coldFlow', 484, 604, 96),
    put('flowCurb', 483, 642, 92),
    put('coldFlow', 456, 660, 88),
    put('flowPillar', 490, 706, 0),
    put('coldFlow', 502, 720, 65),
    put('flowCurb', 474, 726, 65),
    put('coldFlow', 487, 748, 62),
    heap(432, 440),
    stack(456, 432),
    // 찌끼 산으로 건너는 관 다리
    ...pipeBridge({ x: 497, z: 551.7 }, { x: 545, z: 546.3 }, 5.1, [
      'PPP PPP PPP P',
      'PP  P  PP  P',
    ]),
    flare(492, 540),
    flare(553, 535),
  ],
  'poi.peakCamp': [
    // 산마루. 쏟다 멈춘 바가지와 굴뚝이 멀리서도 보인다
    stack(578, 385),
    stack(588, 389),
    ladle(600, 402, 40),
    put('chainHoist', 570, 390, 10),
    heap(560, 397),
    heap(590, 414),
    ...pipes(561, 412, 70, 'P'),
    ashAt(at(576, 396), 1.7, 0.6),
    // 고갯길
    ladle(578, 489, 20),
    heap(554, 505),
    heap(612, 473),
    stack(604, 472),
    flare(570, 487),
    flare(618, 494),
    put('moldRow', 563, 462, 80),
    heap(545, 548),
    heap(563, 533),
    stack(566, 531),
    // 산마루에서 동쪽 고개까지
    heap(628, 344),
    flare(612, 351),
    ladle(630, 361, 50),
    stack(656, 289),
    heap(640, 292),
    ...pipes(650, 312, -60, 'P'),
    flare(684, 254),
    heap(702, 254),
    ...ruin(698, 268, 20, 'rG'),
    // 강의 머리에서 오르는 길
    ladle(502, 369, 15),
    heap(484, 384),
    flare(512, 369),
  ],
  'poi.wharfCamp': [
    // 무너진 하역장. 짐수레와 거푸집이 줄지어 녹슬었다
    stack(136, 437),
    stack(147, 436),
    put('chainHoist', 142, 442, 0),
    put('moldRow', 127, 446, 60),
    put('siegeCart', 130, 458, 30),
    ladle(156, 452, 80),
    ...pipes(124, 468, 20, 'P'),
    heap(152, 468),
    ashAt(at(140, 450), 1.7, 0.6),
    // 바가지 들판에서 하역장까지
    ladle(188, 516, 25),
    heap(172, 538),
    flare(176, 514),
    put('siegeCart', 160, 502, 60),
    heap(196, 536),
    // 하역장의 북쪽
    ladle(158, 374, 60),
    heap(140, 392),
    flare(168, 378),
  ],
  'poi.scavengerPlate': [
    put('inscriptionPlate', 222, 340),
    put('plainWall', 222.6, 339.4),
    stump(219.4, 336.8, 1.1),
    ladle(234, 336, 0),
    flare(212, 336),
    heap(236, 354),
    ...pipes(206, 352, 30, 'P'),
    // 북쪽 샛길
    stack(304, 335),
    ladle(312, 344, 45),
    heap(290, 344),
    flare(296, 336),
    put('moldRow', 302, 368, 15),
    ladle(370, 392, 100),
    heap(352, 400),
    flare(362, 386),
    ...pipes(366, 416, 40, 'P'),
    put('coldFlow', 336, 430, 70),
  ],
  'poi.riverPlate': [
    put('inscriptionPlate', 520, 768),
    put('plainWall', 520.6, 767.4),
    stump(517.4, 764.8, 1.1),
    heap(526, 776),
    put('flowPillar', 528, 766, 0),
  ],
  'poi.pipeFieldBell': [
    sideBell(552, 806),
    ...ruin(558, 797, 45, 'BSW'),
    ashAt(at(556, 803), 1.6, 0.4),
    // 관 밭. 끊긴 관이 겹겹이 누웠다
    ...pipes(536, 790, 20, 'PP'),
    ...pipes(540, 832, 45, 'P P'),
    ...pipes(568, 814, 75, 'PP'),
    flare(544, 794),
    flare(566, 802),
    heap(566, 826),
    stack(560, 789),
    // 마을 남쪽에서 강까지
    ladle(346, 766, 20),
    heap(326, 790),
    flare(334, 764),
    ...pipes(346, 796, 10, 'P P'),
    ladle(402, 728, 60),
    heap(388, 732),
    ...pipes(400, 756, -40, 'P'),
    // 남서쪽 굽이
    flare(346, 836),
    heap(364, 832),
    ...pipes(342, 852, 60, 'P P'),
    stack(424, 855),
    stack(436, 859),
    ladle(414, 860, 130),
    ...pipes(404, 884, 15, 'PP P'),
    heap(438, 880),
    flare(430, 860),
    ...pipes(480, 838, 30, 'P P'),
    heap(502, 846),
    flare(494, 838),
  ],
  'poi.sumpCamp': [
    // 기름 웅덩이. 관이 모두 이리로 새어 든다
    put('crucible', 690, 843, 0, 'cold'),
    stack(698, 841),
    stack(709, 850),
    ...pipes(672, 850, -30, 'PP'),
    ...pipes(700, 878, 0, 'P P'),
    ladle(710, 860, 20),
    heap(676, 872),
    flare(681, 847),
    ashAt(at(690, 854), 1.7, 0.6),
    // 관 밭에서 오는 길과 검수장으로 가는 길
    ladle(618, 824, 40),
    heap(602, 830),
    flare(608, 822),
    ...pipes(622, 854, 20, 'P'),
    ...pipes(640, 834, 24, 'P P'),
    heap(752, 786),
    flare(738, 786),
    ...pipeBridge({ x: 747, z: 784 }, { x: 751.6, z: 718 }, 4.2, [
      'PP PPP PP PPP PP P',
      'P  P   PP   P  PP',
    ]),
  ],
  'poi.pipeEndCamp': [
    stack(556, 918),
    stack(566, 921),
    ...pipes(546, 922, -10, 'P'),
    ...pipes(570, 926, 70, 'PP'),
    ...pipes(543, 942, 30, 'P'),
    ladle(541, 930, 0),
    ashAt(at(556, 928), 1.7, 0.6),
    heap(612, 892),
    flare(596, 886),
    heap(594, 910),
  ],
}

const PROPS: readonly PondProp[] = [
  { ...prop('quenchVat', 'poi.dripVat', 462, 576), state: 'oil' },
  prop('lamp', 'poi.ladleFieldBell', 351, 503.5),
  prop('lamp', 'poi.ladleFieldBell', 361.5, 503),
  prop('lamp', 'poi.dripVat', 466.5, 574),
  prop('lamp', 'poi.pipeFieldBell', 546.5, 808.5),
  prop('lamp', 'poi.pipeFieldBell', 557, 809),
  prop('chest', 'poi.wharfCamp', 146, 449),
  prop('brazier', 'poi.wharfCamp', 128, 466),
  prop('chest', 'poi.peakCamp', 583, 393),
  prop('brazier', 'poi.peakCamp', 574, 412),
  prop('chest', 'poi.sumpCamp', 699, 853),
  prop('brazier', 'poi.sumpCamp', 688, 872),
  prop('chest', 'poi.pipeEndCamp', 562, 927),
  prop('brazier', 'poi.pipeEndCamp', 553, 943),
]

const FLAT = { region: 'region.slagFlat', district: null } as const
const camp = (
  id: PoiId,
  center: Vec2,
  enemy: 'enemy.lidbearer' | 'enemy.lump' | 'enemy.slagRoller' | 'enemy.spewer',
): Place => ({
  poi: {
    ...{ id, kind: 'camp', ...FLAT, main: false, at: center },
    elite: { enemy, mod: 'elite.echoing' },
  },
  radius: 17,
  spawns: [{ ...center, size: 'medium', elite: true }],
})
const plate = (id: PoiId, x: number, z: number): Place => ({
  poi: { id, kind: 'inscription', ...FLAT, main: false, at: at(x, z) },
  radius: 4,
  stand: at(x - 1.2, z + 1.2),
})
const bell = (id: PoiId, center: Vec2, main: boolean): Place => ({
  ...{ poi: { id, kind: 'sideBell', ...FLAT, main, at: { ...center } }, radius: 6 },
})

const PLACES: readonly Place[] = [
  bell('poi.heapTownBell', HEAP_BELL, true),
  bell('poi.ladleFieldBell', at(356, 500), true),
  {
    poi: {
      id: 'poi.dripVat',
      kind: 'quenchVat',
      ...FLAT,
      main: true,
      at: at(462, 576),
      medium: 'oil',
    },
    ...{ radius: 5, stand: at(460.2, 577.8) },
  },
  camp('poi.wharfCamp', at(140, 456), 'enemy.lidbearer'),
  plate('poi.scavengerPlate', 222, 340),
  camp('poi.peakCamp', at(576, 402), 'enemy.lump'),
  plate('poi.riverPlate', 520, 768),
  bell('poi.pipeFieldBell', at(552, 806), false),
  camp('poi.sumpCamp', at(690, 860), 'enemy.spewer'),
  camp('poi.pipeEndCamp', at(556, 934), 'enemy.slagRoller'),
]
const PLATES = ['poi.scavengerPlate', 'poi.riverPlate'] as const

// ── 옛 벌의 지점 ──

const OLD_OUTER: readonly PoiId[] = ['poi.eastPassAltar', 'poi.inspectPlate', 'poi.slagPit']
const isKept = ({ poi }: Pick<UsableDef, 'poi'>) => OLD_OUTER.includes(poi)
/** 끝 보스까지 권하는 차례. 수렁 종은 샛길이다 */
const OLD_POIS: readonly PoiDef[] = [
  ...SLAG_POIS.map((each) => (each.id === 'poi.mireBell' ? { ...each, main: false } : each)),
  ...OUTER_POIS.filter(({ id }) => OLD_OUTER.includes(id)).map((each) => ({
    ...{ ...each, region: 'region.slagFlat' as const, main: false },
  })),
]

/** 템플릿의 구조물을 월드 좌표에서 고르고 더한다 */
function remade(
  id: PoiId,
  isKeptAt: (spot: Readonly<Vec2>) => boolean,
  more: readonly Structure[] = [],
): TemplateDef {
  const template = SLAG_TEMPLATES[id]
  const center = SLAG_POIS.find((each) => each.id === id)?.at ?? at(0, 0)
  const [cos, sin] = [Math.cos(TO_CAMERA), Math.sin(TO_CAMERA)]
  return {
    ...template,
    structures: [
      ...template.structures.filter(({ x, z }) =>
        isKeptAt({ x: center.x + x * cos - z * sin, z: center.z + x * sin + z * cos }),
      ),
      ...more.map((each) => {
        const [dx, dz] = [each.x - center.x, each.z - center.z]
        return {
          ...{ ...each, x: dx * cos + dz * sin, z: dz * cos - dx * sin },
          facing: each.facing - TO_CAMERA,
        }
      }),
    ],
  }
}

/** 능선으로 나가는 문의 둘레. 목의 양옆을 기둥과 찌끼가 채운다 */
const EXIT_RUINS: readonly Structure[] = [
  pillar(RIDGE_GATE.x - 4.2, RIDGE_GATE.z + 0.6),
  pillar(RIDGE_GATE.x + 4.2, RIDGE_GATE.z + 0.6),
  heap(RIDGE_GATE.x - 6.6, RIDGE_GATE.z + 1.4),
  heap(RIDGE_GATE.x + 6.6, RIDGE_GATE.z + 1),
  stack(RIDGE_GATE.x + 9.6, RIDGE_GATE.z - 1.4),
  flare(RIDGE_GATE.x + 8, RIDGE_GATE.z + 9),
  flare(RIDGE_GATE.x - 9, RIDGE_GATE.z + 12),
  moduleAt('buttress', at(RIDGE_GATE.x - 4, RIDGE_GATE.z - 8), FACE_CAMERA),
]

export const SLAG_STAGE_POIS: readonly PoiDef[] = [
  ...poisOf(PLACES),
  ...OLD_POIS.filter(({ main }) => !main),
  ...OLD_POIS.filter(({ main }) => main),
]
export const SLAG_STAGE_TEMPLATES: Readonly<Record<string, TemplateDef>> = {
  ...SLAG_TEMPLATES,
  ...Object.fromEntries(OLD_OUTER.map((id) => [id, OUTER_TEMPLATES[id]])),
  // 굴뚝 종의 템플릿에는 대주조당의 담장과 둘레길의 잔해가 들어 있다. 이 땅에는 대주조당이 없다
  'poi.stackBell': remade('poi.stackBell', ({ x }) => x > 648),
  'poi.keeperYard': remade('poi.keeperYard', () => true, EXIT_RUINS),
  ...templatesOf(PLACES, RUINS, PROPS),
}
export const SLAG_STAGE_USABLES: readonly UsableDef[] = [
  ...usablesOf(PLACES, PROPS),
  ...PLATES.map((poi): UsableDef => {
    const { x, z } = PLACES.find((each) => each.poi.id === poi)?.poi.at ?? at(0, 0)
    return { kind: 'plate', poi, x, z, radius: 0.5 }
  }),
  ...SLAG_USABLES,
  ...OUTER_USABLES.filter(isKept),
]
