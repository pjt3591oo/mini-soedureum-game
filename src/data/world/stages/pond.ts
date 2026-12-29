// 첫 스테이지 못골(02의 4.1절). 시작 못에서 물목 마을과 못가 제단까지는 옛 못골 그대로이고, 북쪽의 옛 출구 너머가
// 새 땅이다: 물에 잠긴 논에서 갈대밭과 물막이 둑이 양옆으로 갈라졌다가 물레방아 골에서 다시 만나 굴림바퀴의 터에 닿는다.
import type { PoiId } from '../../../shared/ids.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { QUEST_BOARD } from '../../quests.ts'
import { MORE_PACKS } from '../morePacks.ts'
import { OUTER_POIS, OUTER_TEMPLATES } from '../outerPlaces.ts'
import { POND_PACKS, packDefsOf, packRowsOf } from '../pondPacks.ts'
import { POND_POIS, POND_TEMPLATES } from '../pondPlaces.ts'
import { VALLEY_LAYOUT } from '../valleyLayout.ts'
import { POND_FOLK } from '../villageFolk.ts'
import { VILLAGE_PATHS } from '../villagePlaces.ts'
import type { DistrictDef, PoiDef, RegionDef, RoadDef, WorldLayout } from '../worldDef.ts'
import { newReeds, newTrees, OLD_TREES } from './pondDress.ts'
import { NEW_PACKS } from './pondPacks.ts'
import { NEW_MAIN_POIS, NEW_SIDE_POIS, NEW_TEMPLATES, NEW_USABLES } from './pondPlaces.ts'
import { POND_EXIT_GATE, POND_STAGE_TERRAIN, WHEEL_YARD } from './pondTerrain.ts'
import { exitUse, type StageMap, type StageVillage, villageUses, WHOLE } from './stageMap.ts'

const line = (...points: readonly (readonly [x: number, z: number])[]): Vec2[] =>
  points.map(([x, z]) => ({ x, z }))

// ── 옛 못골에서 그대로 쓰는 것 ──

/** 쐐기문 종은 여섯째 스테이지의 것이다. 잔교는 샛길의 끝이라 권하는 차례에서 뺀다 */
const OLD_POIS: readonly PoiDef[] = [
  ...POND_POIS.filter(({ id }) => id !== 'poi.gateBell').map((poi) =>
    poi.id === 'poi.jettyBell' ? { ...poi, main: false } : poi,
  ),
  ...OUTER_POIS.filter(({ id }) => id === 'poi.washPlate'),
]
const isOld = (id: PoiId) => OLD_POIS.some((poi) => poi.id === id)

/** `morePacks.ts`에서 못골에 선 것 */
const MORE_HERE: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 55, 56, 57, 58, 59, 60, 61, 62]
const OLD_PACK_IDS: ReadonlySet<string> = new Set([
  ...POND_PACKS.map(({ id }) => id),
  ...MORE_PACKS.map(({ id }) => id).filter((id) => MORE_HERE.some((no) => id === `pack.more${no}`)),
])
const OLD_PACKS = (VALLEY_LAYOUT.handPacks ?? []).filter(({ id }) => OLD_PACK_IDS.has(id))

// ── 길 ──

const [OLD_RUNNER] = VALLEY_LAYOUT.roads
const ROADS: readonly RoadDef[] = [
  {
    // 큰길. 터의 목에서 골과 논을 지나 못골의 옛 길로 이어진다
    ...{ kind: 'runner', width: 7 },
    points: [
      ...line(
        ...([
          [660, 257],
          [667, 270],
          [669, 292],
          [664, 324],
          [624, 347],
          [586, 374],
          [562, 410],
        ] as const),
        ...([
          [584, 446],
          [604, 484],
          [598, 528],
          [566, 572],
          [546, 606],
          [526, 642],
          [515, 676],
        ] as const),
      ),
      // 첫 점 (512, 637)은 옛 앞마당의 것이다
      ...OLD_RUNNER.points.slice(1),
    ],
  },
  ...VALLEY_LAYOUT.roads.filter(
    ({ kind, points: [from] }) => kind === 'sidePath' && from.x === 598 && from.z === 832,
  ),
  {
    // 갈대밭을 지나 빨래터로
    ...{ kind: 'sidePath', width: 4 },
    points: line(
      ...([
        [526, 642],
        [488, 622],
        [430, 604],
        [384, 588],
        [332, 566],
      ] as const),
      ...([
        [288, 594],
        [254, 632],
        [228, 680],
        [222, 716],
        [226, 742],
      ] as const),
    ),
  },
  {
    // 갈대밭에서 골로 돌아 오르는 물가
    ...{ kind: 'sidePath', width: 4 },
    points: line(
      ...([
        [332, 566],
        [298, 520],
        [300, 472],
        [344, 432],
      ] as const),
      ...([
        [400, 418],
        [452, 426],
        [510, 416],
        [562, 410],
      ] as const),
    ),
  },
  {
    // 물막이 둑을 건너 수문까지
    ...{ kind: 'sidePath', width: 4 },
    points: line(
      ...([
        [546, 606],
        [600, 606],
        [634, 598],
        [700, 588],
        [758, 570],
      ] as const),
      ...([
        [780, 567],
        [826, 540],
        [850, 498],
      ] as const),
    ),
  },
  {
    // 수문에서 골의 끝으로
    ...{ kind: 'sidePath', width: 4 },
    points: line(
      ...([
        [850, 498],
        [847, 430],
        [804, 390],
        [748, 352],
        [688, 332],
        [664, 324],
      ] as const),
    ),
  },
  { kind: 'sidePath', width: 4, points: line([780, 567], [800, 630], [810, 678]) },
  // 출구의 둑
  { kind: 'sidePath', width: 4, points: line([640, 221], [640, 190]) },
]

// ── 지역과 구역 ──

const PLACED_PACKS = [...OLD_PACKS, ...NEW_PACKS]
const OLD_REGION = VALLEY_LAYOUT.regions.find(({ id }) => id === 'region.pondVillage') as RegionDef
const REGION: RegionDef = {
  ...OLD_REGION,
  ...{ area: WHOLE, terrain: 'pondStage', exits: undefined },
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
  {
    ...{ id: 'district.sluice', bell: 'poi.sluiceBell' },
    chunks: chunks([11, 5, 8], ...rows(12, 15, 0, 8)),
  },
  { id: 'district.jetty', bell: 'poi.jettyBell', chunks: chunks(...rows(11, 15, 9, 15)) },
  {
    ...{ id: 'district.paddy', bell: 'poi.paddyBell' },
    chunks: chunks([8, 0, 8], [8, 10, 15], ...rows(9, 10, 0, 15), [11, 0, 4]),
  },
  {
    id: 'district.millrace',
    bell: 'poi.millBell',
    chunks: chunks(...rows(0, 7, 0, 15), [8, 9, 9]),
  },
]

// ── 마을과 출구 ──

const VILLAGE: StageVillage = {
  ...{ bell: 'poi.sluiceBell', at: { x: 374, z: 877 }, near: 15, far: 34 },
  ...{ folk: POND_FOLK, board: QUEST_BOARD, paths: VILLAGE_PATHS },
}
const EXIT = { x: 640, z: 192, facing: Math.PI / 2, radius: 1.6 } as const

const POIS: readonly PoiDef[] = [...OLD_POIS, ...NEW_SIDE_POIS, ...NEW_MAIN_POIS]
const TEMPLATES: WorldLayout['templates'] = {
  ...Object.fromEntries(
    Object.entries({ ...POND_TEMPLATES, ...OUTER_TEMPLATES }).filter(([id]) => isOld(id as PoiId)),
  ),
  ...NEW_TEMPLATES,
}

/** 나무와 갈대를 두지 않는 자리 */
const CLEAR = [
  ...NEW_PACKS.map(({ at }) => ({ ...at, radius: 8.5 })),
  ...[...NEW_SIDE_POIS, ...NEW_MAIN_POIS].map(({ at, template }) => ({
    ...at,
    radius: TEMPLATES[template].radius,
  })),
  { ...POND_EXIT_GATE, radius: 12 },
  { x: WHEEL_YARD.x, z: WHEEL_YARD.z, radius: 26 },
]
/** 템플릿의 구조물이 선 월드의 자리 */
const BUILT = [...NEW_SIDE_POIS, ...NEW_MAIN_POIS].flatMap(({ at, facing, template }) =>
  TEMPLATES[template].structures.map(({ x, z }) => ({
    x: at.x + x * Math.cos(facing) - z * Math.sin(facing),
    z: at.z + x * Math.sin(facing) + z * Math.cos(facing),
  })),
)
const AROUND = { roads: ROADS, clear: CLEAR, built: BUILT }

const LAYOUT: WorldLayout = {
  ...VALLEY_LAYOUT,
  regions: [REGION],
  roads: ROADS,
  pois: POIS,
  templates: TEMPLATES,
  gates: [
    ...VALLEY_LAYOUT.gates.filter(({ id }) => id === 'gate.cold'),
    {
      ...{ id: 'gate.wheelWeir', kind: 'yardGate', at: POND_EXIT_GATE },
      ...{ facing: Math.PI / 2, width: 10, opens: { need: 'cleared' } },
    },
  ],
  banks: [],
  barriers: [],
  districts: DISTRICTS,
  courtyard: null,
  heatables: [],
  windZones: [],
  quietZones: [],
  packs: [...VALLEY_LAYOUT.packs, ...packDefsOf(NEW_PACKS)],
  handPacks: PLACED_PACKS,
  glades: [
    ...NEW_PACKS.map(({ at }) => ({ ...at, radius: 9 })),
    { x: WHEEL_YARD.x, z: WHEEL_YARD.z, radius: 26 },
  ],
  // 굴림바퀴가 이야기의 끝에 서므로 시작 못에는 되울림의 터가 없다
  deepYards: [],
  trees: [...OLD_TREES, ...newTrees(AROUND), ...newReeds(AROUND)],
  usables: [
    ...(VALLEY_LAYOUT.usables ?? []).filter(
      ({ kind, poi }) => kind !== 'npc' && kind !== 'board' && kind !== 'street' && isOld(poi),
    ),
    ...NEW_USABLES,
    ...villageUses(VILLAGE),
    exitUse(VILLAGE.bell, EXIT),
  ],
}

export const POND_MAP: StageMap = {
  ...{ id: 'stage.pond', layout: LAYOUT, village: VILLAGE, exit: EXIT },
  terrains: { pondStage: POND_STAGE_TERRAIN },
  // 보스의 터는 길을 비워 둔 빈 땅이다. 어귀에서 터를 지나 출구의 길로 잇는다
  ways: [
    line([660, 257], [640, 240], [640, 221]),
    // 기름 담금통은 북쪽과 동쪽이 벽이다. 트인 서쪽으로 든다
    line([484, 891], [486, 900], [490, 905], [498, 907]),
  ],
}
