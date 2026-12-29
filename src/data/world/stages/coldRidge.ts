// 넷째 스테이지 식은 능선(02의 4.4절). 남쪽 끝의 어귀에서 바람막이 마을을 지나면 길이 둘로 갈린다. 동쪽은 얼어붙은
// 계단밭과 바람 부는 고개, 서쪽은 돌비탈이고 무너진 다리에서 다시 만난다. 고드름 골짜기를 오르면 옛 능선이고 그 끝이
// 큰풀무의 터다. 계단밭의 북동쪽에서는 버려진 풀무 탑을 지나 가운데 마당이나 동쪽 고개로도 오를 수 있다.
import type { PoiId } from '../../../shared/ids.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { DELVE_GATES, DELVE_MOUTH, frontOf } from '../../delve.ts'
import { MORE_PACKS } from '../morePacks.ts'
import { OUTER_POIS, OUTER_ROADS, OUTER_TEMPLATES } from '../outerPlaces.ts'
import { packDefsOf, packRowsOf } from '../pondPacks.ts'
import { RIDGE_PACKS } from '../ridgePacks.ts'
import { BELLOWS_ANVILS, BELLOWS_YARD_GATE, RIDGE_POIS, RIDGE_TEMPLATES } from '../ridgePlaces.ts'
import { BELLOWS_YARD } from '../ridgeTerrain.ts'
import { VALLEY_LAYOUT } from '../valleyLayout.ts'
import type {
  DistrictDef,
  PoiDef,
  RegionDef,
  RoadDef,
  TemplateDef,
  WorldLayout,
} from '../worldDef.ts'
import { NEW_PACKS } from './coldRidgePacks.ts'
import {
  EXIT_STRUCTURES,
  NEW_MAIN_POIS,
  NEW_SIDE_POIS,
  NEW_TEMPLATES,
  NEW_USABLES,
  RIDGE_EXIT,
  RIDGE_EXIT_GATE,
  RIDGE_WEDGE,
} from './coldRidgePlaces.ts'
import { COLD_RIDGE_TERRAIN, RIDGE_START } from './coldRidgeTerrain.ts'
import { LEE_VILLAGE } from './coldRidgeVillage.ts'
import { exitUse, type StageMap, villageUses, WHOLE } from './stageMap.ts'

const line = (...points: readonly (readonly [x: number, z: number])[]): Vec2[] =>
  points.map(([x, z]) => ({ x, z }))

// ── 옛 능선에서 그대로 쓰는 것 ──

const OUTER_HERE: readonly PoiId[] = ['poi.watchPlate', 'poi.ridgePit']
const OLD_POIS: readonly PoiDef[] = [
  ...RIDGE_POIS,
  ...OUTER_POIS.filter(({ id }) => OUTER_HERE.includes(id)),
]
const isOld = (id: PoiId) => OLD_POIS.some((poi) => poi.id === id)

/** `morePacks.ts`에서 능선에 선 것 */
const isMore = (id: string) => {
  const no = Number(id.replace('pack.more', ''))
  return (no >= 32 && no <= 47) || (no >= 75 && no <= 81)
}
const OLD_PACK_IDS: ReadonlySet<string> = new Set([
  ...RIDGE_PACKS.map(({ id }) => id),
  ...MORE_PACKS.map(({ id }) => id).filter(isMore),
  ...['pack.passSaddle', 'pack.passStep'],
])
/** 이보다 남쪽은 옛 대주조당의 둘레길이던 땅이다 */
const OLD_SOUTH = 345
const OLD_PACKS = (VALLEY_LAYOUT.handPacks ?? []).filter(
  ({ id, at, poi }) => (poi ? isOld(poi) : OLD_PACK_IDS.has(id)) && at.z < OLD_SOUTH,
)

/** 옛 둘레길의 담장까지 거느린 템플릿에서 능선에 선 것만 남긴다 */
function northOnly({ at, facing, template }: PoiDef, from: TemplateDef): TemplateDef {
  const structures = from.structures.filter(
    ({ x, z }) => at.z + x * Math.sin(facing) + z * Math.cos(facing) < OLD_SOUTH,
  )
  return template === 'poi.stepBell' ? { ...from, structures } : from
}
/** 월드 좌표의 구조물을 템플릿의 지역 좌표로 옮겨 얹는다 */
function withMore(
  { at, facing }: PoiDef,
  from: TemplateDef,
  more: TemplateDef['structures'],
): TemplateDef {
  const [cos, sin] = [Math.cos(facing), Math.sin(facing)]
  const moved = more.map((each) => {
    const [dx, dz] = [each.x - at.x, each.z - at.z]
    return {
      ...each,
      ...{ x: dx * cos + dz * sin, z: dz * cos - dx * sin, facing: each.facing - facing },
    }
  })
  return { ...from, structures: [...from.structures, ...moved] }
}
const OLD_SOURCES = { ...RIDGE_TEMPLATES, ...OUTER_TEMPLATES }
const OLD_TEMPLATES = Object.fromEntries(
  OLD_POIS.map((poi) => {
    const template = northOnly(poi, OLD_SOURCES[poi.template])
    const isYard = poi.id === 'poi.bellowsYard'
    return [poi.template, isYard ? withMore(poi, template, EXIT_STRUCTURES) : template]
  }),
)

// ── 길 ──

const isNorth = ({ points }: RoadDef) => points.every(({ z }) => z < 395)
const OLD_ROADS: readonly RoadDef[] = [
  ...VALLEY_LAYOUT.roads.filter(
    (road) => isNorth(road) && !OUTER_ROADS.includes(road) && road.points.some(({ x }) => x > 380),
  ),
  // 두 고개
  ...OUTER_ROADS.filter(
    ({ points }) => points.some(({ z }) => z === 212) || points.some(({ x }) => x === 804),
  ),
]
const NEW_ROADS: readonly RoadDef[] = [
  {
    // 어귀에서 마을의 남쪽을 지나 계단밭과 고개를 넘어 다릿목까지
    ...{ kind: 'runner', width: 8 },
    points: line(
      ...([
        [452, 950],
        [462, 922],
        [474, 896],
        [520, 889],
        [560, 882],
        [604, 868],
      ] as const),
      ...([
        [660, 866],
        [694, 854],
        [728, 836],
        [742, 812],
        [738, 786],
        [716, 764],
      ] as const),
      ...([
        [698, 744],
        [668, 716],
        [636, 696],
        [566, 658],
        [506, 642],
        [464, 635],
      ] as const),
    ),
  },
  // 무너진 다리
  { kind: 'sidePath', width: 5, points: line([464, 635], [444, 630], [372, 612], [349, 610]) },
  {
    // 고드름 골짜기를 올라 옛 능선으로
    ...{ kind: 'runner', width: 7 },
    points: line(
      ...([
        [349, 610],
        [328, 566],
        [354, 522],
        [320, 484],
        [338, 448],
      ] as const),
      ...([
        [362, 426],
        [424, 416],
        [470, 404],
        [512, 387],
      ] as const),
    ),
  },
  {
    // 골 아래로 다리를 돌아가는 길
    ...{ kind: 'sidePath', width: 5 },
    points: line(
      ...([
        [464, 635],
        [456, 662],
        [436, 690],
        [396, 692],
        [358, 668],
      ] as const),
      ...([
        [350, 640],
        [349, 610],
      ] as const),
    ),
  },
  {
    // 마을에서 서쪽으로 도는 돌비탈
    ...{ kind: 'sidePath', width: 5 },
    points: line(
      ...([
        [474, 896],
        [408, 900],
        [374, 893],
        [322, 866],
        [296, 836],
      ] as const),
      ...([
        [266, 814],
        [264, 780],
        [274, 744],
        [300, 720],
        [326, 700],
        [358, 668],
      ] as const),
    ),
  },
  {
    // 계단밭의 동쪽 끝을 돌아 다시 큰길로
    ...{ kind: 'sidePath', width: 5 },
    points: line(
      ...([
        [694, 854],
        [716, 876],
        [768, 890],
        [806, 868],
        [814, 842],
      ] as const),
      ...([
        [770, 838],
        [728, 836],
      ] as const),
    ),
  },
  {
    // 버려진 풀무 탑으로 가는 등성이
    ...{ kind: 'outerRing', width: 6 },
    points: line(
      ...([
        [738, 786],
        [780, 782],
        [792, 752],
        [822, 716],
        [838, 666],
      ] as const),
      ...([
        [826, 610],
        [796, 576],
        [764, 552],
      ] as const),
    ),
  },
  {
    // 탑에서 동쪽 고개로
    ...{ kind: 'outerRing', width: 6 },
    points: line(
      ...([
        [764, 552],
        [774, 524],
        [806, 482],
        [830, 428],
        [818, 384],
        [816, 340],
      ] as const),
    ),
  },
  {
    // 탑에서 가운데 마당으로
    ...{ kind: 'sidePath', width: 5 },
    points: line([764, 552], [738, 546], [700, 534], [664, 522], [602, 506]),
  },
  {
    // 고개에서 가운데 마당을 지나 옛 능선으로
    ...{ kind: 'outerRing', width: 6 },
    points: line(
      ...([
        [566, 658],
        [578, 644],
        [592, 592],
        [602, 540],
        [602, 506],
        [570, 462],
        [548, 424],
        [512, 387],
      ] as const),
    ),
  },
  {
    // 골짜기에서 갈라져 서쪽 고개로 오르는 뒷길
    ...{ kind: 'sidePath', width: 5 },
    points: line(
      ...([
        [320, 484],
        [270, 496],
        [224, 470],
        [206, 428],
        [184, 380],
        [196, 334],
        [188, 290],
      ] as const),
    ),
  },
  // 비문으로 드는 샛길 둘
  { kind: 'sidePath', width: 4, points: line([464, 635], [472, 596], [475, 588]) },
  { kind: 'sidePath', width: 4, points: line([738, 546], [730, 512], [705, 465]) },
  // 출구
  { kind: 'sidePath', width: 4, points: line([700, 142], [712, 137.5], [752, 134.3]) },
]
const ROADS = [...OLD_ROADS, ...NEW_ROADS]

// ── 지역과 구역 ──

const OLD_REGION = VALLEY_LAYOUT.regions.find(({ id }) => id === 'region.coldRidge') as RegionDef
const REGION: RegionDef = {
  ...OLD_REGION,
  ...{ area: WHOLE, terrain: 'coldRidgeStage' },
  packTable: [...OLD_REGION.packTable, ...packRowsOf(NEW_PACKS)],
}

/** 청크의 [행, 첫 열, 끝 열] */
const chunks = (...rows: readonly (readonly [row: number, from: number, to: number])[]) =>
  rows.flatMap(([row, from, to]) =>
    Array.from({ length: to - from + 1 }, (_, i) => row * 16 + from + i),
  )
const rows = (first: number, last: number, from: number, to: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => [first + i, from, to] as const)

const DISTRICTS: readonly DistrictDef[] = [
  { id: 'district.lee', bell: 'poi.leeTownBell', chunks: chunks(...rows(11, 15, 0, 15)) },
  { id: 'district.gale', bell: 'poi.galeBell', chunks: chunks(...rows(6, 10, 7, 15)) },
  {
    ...{ id: 'district.icicle', bell: 'poi.icicleBell' },
    chunks: chunks([5, 0, 4], ...rows(6, 10, 0, 6)),
  },
  {
    ...{ id: 'district.step', bell: 'poi.stepBell' },
    chunks: chunks(...rows(0, 1, 8, 15), [2, 7, 15], ...rows(3, 4, 6, 15), [5, 5, 15]),
  },
  {
    ...{ id: 'district.leeward', bell: 'poi.leewardBell' },
    chunks: chunks(...rows(0, 1, 0, 7), [2, 0, 6], ...rows(3, 4, 0, 5)),
  },
]

const LAYOUT: WorldLayout = {
  ...VALLEY_LAYOUT,
  start: RIDGE_START,
  regions: [REGION],
  roads: ROADS,
  pois: [
    ...OUTER_POIS.filter(({ id }) => OUTER_HERE.includes(id)),
    ...NEW_SIDE_POIS,
    ...NEW_MAIN_POIS,
    ...RIDGE_POIS,
  ],
  templates: { ...OLD_TEMPLATES, ...NEW_TEMPLATES },
  gates: [BELLOWS_YARD_GATE, RIDGE_EXIT_GATE],
  banks: VALLEY_LAYOUT.banks.filter(({ id }) => id === 'bank.coldRidge'),
  barriers: [],
  districts: DISTRICTS,
  courtyard: null,
  heatables: [
    ...BELLOWS_ANVILS.map((at) => ({ kind: 'bellowsAnvil', at }) as const),
    { kind: 'wedge', at: RIDGE_WEDGE },
  ],
  // 02의 8.4절. 옛 능선의 셋에 바람 부는 고개, 탑으로 가는 등성이, 서쪽 뒷길을 더했다
  windZones: [
    ...(VALLEY_LAYOUT.windZones ?? []),
    line([536, 630], [594, 630], [594, 686], [536, 686]),
    line([802, 594], [852, 594], [852, 646], [802, 646]),
    line([168, 340], [212, 340], [212, 390], [168, 390]),
  ],
  quietZones: [],
  packs: [...VALLEY_LAYOUT.packs, ...packDefsOf(NEW_PACKS)],
  handPacks: [...OLD_PACKS, ...NEW_PACKS],
  glades: [
    ...[...OLD_PACKS, ...NEW_PACKS].map(({ at }) => ({ ...at, radius: 10 })),
    { x: 340, z: 76, radius: 27 },
    { x: BELLOWS_YARD.x, z: BELLOWS_YARD.z, radius: 30 },
    { x: LEE_VILLAGE.at.x, z: LEE_VILLAGE.at.z, radius: LEE_VILLAGE.far },
    { ...RIDGE_EXIT_GATE.at, radius: 14 },
  ],
  deepYards: [],
  // 바람이 센 돌땅이라 나무가 거의 없다. 옛 어귀의 몇 그루만 남긴다
  trees: (VALLEY_LAYOUT.trees ?? []).filter(({ x, z }) => z < OLD_SOUTH && x > 380 && x < 850),
  usables: [
    ...(VALLEY_LAYOUT.usables ?? []).filter(
      ({ kind, poi }) =>
        kind !== 'npc' && kind !== 'board' && kind !== 'delve' && kind !== 'street' && isOld(poi),
    ),
    ...NEW_USABLES,
    ...DELVE_GATES.filter(({ region }) => region === 'region.coldRidge').map((gate) => ({
      ...{ kind: 'delve' as const, poi: gate.bell, ...frontOf(gate), radius: DELVE_MOUTH.radius },
    })),
    ...villageUses(LEE_VILLAGE),
    exitUse(LEE_VILLAGE.bell, RIDGE_EXIT),
  ],
}

export const COLD_RIDGE_MAP: StageMap = {
  ...{ id: 'stage.coldRidge', layout: LAYOUT, village: LEE_VILLAGE, exit: RIDGE_EXIT },
  terrains: { coldRidgeStage: COLD_RIDGE_TERRAIN },
  ways: [
    // 마을의 눈담이 트인 곳
    line([451, 897], [452, 888], [458, 880], [473, 875]),
    // 버팀벽 야영지의 북쪽은 턱이다. 동쪽으로 나간다
    line([413, 231], [402, 232], [391, 234]),
  ],
}
