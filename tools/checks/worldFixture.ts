// 월드 생성기와 검증기를 시험하는 320 m 월드. 게임의 배치가 아니다. 규칙마다 걸릴 것이 하나씩은 있다.

import { moduleAt, type Structure } from '../../src/data/world/structures.ts'
import type {
  BarrierDef,
  PoiDef,
  RegionDef,
  TemplateDef,
  WorldLayout,
} from '../../src/data/world/worldDef.ts'
import type { Vec2 } from '../../src/shared/types.ts'
import type { Terrains } from '../../src/sim/world/ground.ts'
import type { PackSpawn } from '../../src/sim/world/packs.ts'
import type { ReachCounts } from './worldRules.ts'

const EAST = 0
const SOUTH = Math.PI / 2
const WEST = Math.PI
const CENTER = { x: 160, z: 160 }

const line = (...points: [x: number, z: number][]): Vec2[] => points.map(([x, z]) => ({ x, z }))

/** 중심에서 `from`도부터 `to`도까지의 호. +x가 0도이고 남쪽으로 커진다 */
function arc(center: Vec2, radius: number, from: number, to: number, count: number): Vec2[] {
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / count) * Math.PI) / 180
    return { x: center.x + radius * Math.cos(angle), z: center.z + radius * Math.sin(angle) }
  })
}
const ring = (center: Vec2, radius: number, count: number) =>
  arc(center, radius, 0, 360, count).slice(0, count)

const stone = (x: number, z: number, facing: number, width: number): Structure => ({
  ...{ kind: 'filler', x, z, facing, width, height: 1.2, depth: 0.8 },
})

/** 동쪽(지역 좌표의 +x)만 트인 둥근 담 */
const YARD_RADIUS = 12
const yardWall = ring({ x: 0, z: 0 }, YARD_RADIUS, 36).flatMap(({ x, z }, i) =>
  i <= 1 || i === 35 ? [] : [stone(x, z, Math.atan2(z, x) + SOUTH, 2.4)],
)

const TEMPLATES: Record<string, TemplateDef> = {
  bell: {
    radius: 6,
    structures: [moduleAt('sideBellFrame', { x: 0, z: 0 }, 0)],
    spawns: [],
  },
  camp: {
    radius: 16,
    structures: [moduleAt('gableRubble', { x: -8, z: 3 }, 0.4), stone(6, -9, 0.2, 2)],
    spawns: [
      { x: 3, z: 3, size: 'medium' },
      { x: -4, z: -6, size: 'small', elite: true },
    ],
  },
  vat: { radius: 5, structures: [stone(-3, 0, SOUTH, 3)], spawns: [] },
  pit: { radius: 6, structures: [stone(-4, 0, SOUTH, 3)], spawns: [] },
  yard: { radius: YARD_RADIUS + 1, structures: yardWall, spawns: [] },
  greatBell: {
    radius: 8,
    // 종이 중심을 막는다
    stand: { x: 2.5, z: 0 },
    structures: [moduleAt('fallenBell', { x: 0, z: 0 }, 0)],
    spawns: [],
  },
}

const COMMON = {
  scatter: [
    { kind: 'clusteredPillar', width: 0.9, height: 4, depth: 0.9, perChunk: 8, gap: 2.5 },
    { kind: 'filler', width: 2, height: 0.8, depth: 1, perChunk: 4, gap: 3 },
  ],
  packs: { onRoadGap: [40, 50], offRoadGap: [60, 80] },
  packTable: [
    { pack: 'pack.scattered', weight: 60 },
    { pack: 'pack.mixed', weight: 35 },
    { pack: 'pack.largeLunger', weight: 5, minWedges: 1 },
  ],
  roadElites: [],
} as const

const REGIONS: RegionDef[] = [
  {
    ...COMMON,
    id: 'region.pondVillage',
    area: { polygon: line([160, 160], [0, 236], [0, 320], [320, 320], [320, 236]) },
    level: [1, 2],
    mediums: { water: 65, oil: 0, ash: 35 },
    terrain: 'low',
    packTable: [
      { pack: 'pack.scattered', weight: 60 },
      { pack: 'pack.mixed', weight: 40, from: 'poi.testPondBell' },
    ],
    exits: 1,
  },
  {
    ...COMMON,
    id: 'region.charWood',
    area: { polygon: line([160, 160], [0, 0], [0, 236]) },
    mediums: { water: 35, oil: 0, ash: 65 },
    terrain: 'wavy',
    roadElites: [{ enemy: 'enemy.shambler', mod: 'elite.echoing' }],
  },
  {
    ...COMMON,
    id: 'region.slagFlat',
    area: { polygon: line([160, 160], [320, 236], [320, 0]) },
    mediums: { water: 0, oil: 65, ash: 35 },
    terrain: 'mire',
  },
  {
    ...COMMON,
    id: 'region.coldRidge',
    area: { polygon: line([160, 160], [320, 0], [0, 0]) },
    mediums: { water: 40, oil: 40, ash: 20 },
    terrain: 'steps',
    roadElites: [{ enemy: 'enemy.lunger', mod: 'elite.chilling' }],
  },
  {
    ...COMMON,
    id: 'region.greatFoundry',
    area: { circle: CENTER, radius: 70 },
    mediums: { water: 20, oil: 40, ash: 40 },
    terrain: 'flat',
  },
]

const POIS: PoiDef[] = [
  {
    ...{ id: 'poi.testPondBell', kind: 'sideBell', region: 'region.pondVillage' },
    ...{ district: 'district.testPond', at: { x: 124, z: 270 }, facing: EAST, template: 'bell' },
    main: true,
  },
  {
    ...{ id: 'poi.testJettyBell', kind: 'sideBell', region: 'region.pondVillage' },
    ...{ district: 'district.testJetty', at: { x: 258, z: 262 }, facing: EAST, template: 'bell' },
    main: true,
  },
  {
    ...{ id: 'poi.testOilVat', kind: 'quenchVat', region: 'region.pondVillage' },
    ...{ district: 'district.testJetty', at: { x: 196, z: 284 }, facing: EAST, template: 'vat' },
    ...{ main: true, medium: 'oil' },
  },
  {
    ...{ id: 'poi.testGateBell', kind: 'sideBell', region: 'region.greatFoundry' },
    ...{ district: 'district.testGate', at: { x: 176, z: 222 }, facing: EAST, template: 'bell' },
    main: true,
  },
  {
    ...{ id: 'poi.testWestBell', kind: 'sideBell', region: 'region.charWood' },
    ...{ district: 'district.testWest', at: { x: 96, z: 110 }, facing: EAST, template: 'bell' },
    main: true,
  },
  {
    ...{ id: 'poi.testWestYard', kind: 'foremanYard', region: 'region.charWood' },
    ...{ district: 'district.testWest', at: { x: 52, z: 160 }, facing: EAST, template: 'yard' },
    ...{ main: true, boss: 'boss.charMother' },
  },
  {
    ...{ id: 'poi.testWestPit', kind: 'moldPit', region: 'region.charWood' },
    ...{ district: 'district.testWest', at: { x: 44, z: 78 }, facing: EAST, template: 'pit' },
    ...{ main: false, behind: 'bank.charWood' },
  },
  {
    ...{ id: 'poi.testEastBell', kind: 'sideBell', region: 'region.slagFlat' },
    ...{ district: 'district.testEast', at: { x: 224, z: 110 }, facing: EAST, template: 'bell' },
    main: true,
  },
  {
    ...{ id: 'poi.testEastYard', kind: 'foremanYard', region: 'region.slagFlat' },
    ...{ district: 'district.testEast', at: { x: 268, z: 160 }, facing: WEST, template: 'yard' },
    ...{ main: true, boss: 'boss.cauldronKeeper' },
  },
  {
    ...{ id: 'poi.testEastPit', kind: 'moldPit', region: 'region.slagFlat' },
    ...{ district: 'district.testEast', at: { x: 276, z: 78 }, facing: WEST, template: 'pit' },
    ...{ main: false, behind: 'bank.slagFlat' },
  },
  {
    ...{ id: 'poi.testNorthYard', kind: 'foremanYard', region: 'region.coldRidge' },
    ...{ district: 'district.testWest', at: { x: 160, z: 48 }, facing: SOUTH, template: 'yard' },
    ...{ main: true, boss: 'boss.greatBellows' },
  },
  {
    ...{ id: 'poi.testCamp', kind: 'camp', region: 'region.coldRidge' },
    ...{ district: 'district.testWest', at: { x: 100, z: 50 }, facing: EAST, template: 'camp' },
    ...{ main: true, elite: { enemy: 'enemy.lump', mod: 'elite.plated' } },
  },
  {
    ...{ id: 'poi.testAshVat', kind: 'quenchVat', region: 'region.coldRidge' },
    ...{ district: 'district.testEast', at: { x: 222, z: 50 }, facing: EAST, template: 'vat' },
    ...{ main: true, medium: 'ash' },
  },
  {
    ...{ id: 'poi.testGreatBell', kind: 'greatBell', region: 'region.greatFoundry' },
    ...{ district: null, at: CENTER, facing: SOUTH, template: 'greatBell' },
    ...{ main: true, behind: 'bank.courtyard', boss: 'boss.bellTongue' },
  },
]

const yardGate = (id: string, yard: PoiDef['id'], at: Vec2, facing: number) =>
  ({
    id,
    kind: 'yardGate',
    at,
    facing,
    width: 6.8,
    opens: { need: 'noWedgeInHand' },
    yard,
  }) as const

/** 못골의 둘레, 시작 못의 둘레, 안뜰의 담 */
const BARRIERS: BarrierDef[] = [
  {
    polygon: [
      ...line([0, 236]),
      ...arc(CENTER, 70, 154.6, 25.4, 16),
      ...line([320, 236], [320, 320], [0, 320]),
    ],
    width: 6,
    gaps: [{ at: { x: 160, z: 233 }, width: 11 }],
  },
  {
    polygon: line([10, 236], [86, 236], [86, 310], [10, 310]),
    width: 4,
    gaps: [{ at: { x: 84, z: 266 }, width: 6 }],
  },
  {
    polygon: ring(CENTER, 27, 32),
    width: 2.5,
    gaps: [{ at: { x: 160, z: 186 }, width: 5 }],
  },
]

const LAYOUT: WorldLayout = {
  ...{ size: 320, edgeBand: 30, cornerCut: 80, start: { x: 60, z: 266 } },
  regions: REGIONS,
  roads: [
    { kind: 'innerRing', width: 5, points: ring(CENTER, 40, 16), closed: true },
    {
      ...{ kind: 'runner', width: 6 },
      points: line([160, 200], [160, 250], [110, 252], [92, 266], [60, 266]),
    },
    { kind: 'runner', width: 6, points: line([120, 160], [66, 160]) },
    { kind: 'runner', width: 6, points: line([200, 160], [254, 160]) },
    { kind: 'runner', width: 6, points: line([160, 120], [160, 62]) },
    {
      ...{ kind: 'outerRing', width: 5 },
      points: line([82, 160], [82, 100], [112, 78], [208, 78], [238, 100], [238, 160]),
    },
    { kind: 'sidePath', width: 4, points: line([160, 250], [200, 256], [250, 262]) },
    { kind: 'sidePath', width: 4, points: line([160, 200], [160, 170]) },
  ],
  pois: POIS,
  templates: TEMPLATES,
  gates: [
    {
      ...{ id: 'gate.testCold', kind: 'coldGate', at: { x: 84, z: 266 }, facing: EAST, width: 7 },
      opens: { need: 'heatable' },
    },
    {
      ...{ id: 'gate.testWedge', kind: 'wedgeGate', at: { x: 160, z: 186 }, facing: SOUTH },
      ...{ width: 6, opens: { need: 'sootStage', at: 0 } },
    },
    yardGate('gate.testWestYard', 'poi.testWestYard', { x: 64, z: 160 }, EAST),
    yardGate('gate.testEastYard', 'poi.testEastYard', { x: 256, z: 160 }, WEST),
    yardGate('gate.testNorthYard', 'poi.testNorthYard', { x: 160, z: 60 }, SOUTH),
  ],
  banks: [
    { id: 'bank.charWood', polygon: ring({ x: 44, z: 78 }, 14, 8), clearsAt: 2 },
    { id: 'bank.slagFlat', polygon: ring({ x: 276, z: 78 }, 14, 8), clearsAt: 1 },
    { id: 'bank.courtyard', polygon: ring(CENTER, 23, 32), clearsAt: 0 },
  ],
  barriers: BARRIERS,
  // 청크 번호 = 행 × 5 + 열
  districts: [
    {
      ...{ id: 'district.testWest', bell: 'poi.testWestBell' },
      chunks: [0, 1, 2, 5, 6, 7, 10, 11],
    },
    { id: 'district.testEast', bell: 'poi.testEastBell', chunks: [3, 4, 8, 9, 13, 14] },
    { id: 'district.testGate', bell: 'poi.testGateBell', chunks: [12, 17] },
    { id: 'district.testPond', bell: 'poi.testPondBell', chunks: [15, 16, 20, 21, 22] },
    { id: 'district.testJetty', bell: 'poi.testJettyBell', chunks: [18, 19, 23, 24] },
  ],
  courtyard: {
    ...{ center: CENTER, radius: 27, level: [9, 11], packGap: [30, 35] },
    packTable: [{ pack: 'pack.scattered', weight: 1 }],
  },
  heatables: [
    { kind: 'wedge', at: { x: 152, z: 190 } },
    { kind: 'wedge', at: { x: 154, z: 193 } },
    { kind: 'wedge', at: { x: 167, z: 191 } },
    { kind: 'bellPlate', at: { x: 150, z: 160 } },
  ],
  windZones: [line([176, 68], [200, 68], [200, 88], [176, 88])],
  quietZones: [line([140, 187], [180, 187], [180, 212], [140, 212])],
  packs: [
    {
      ...{ id: 'pack.scattered', size: 'small' },
      members: [{ enemy: 'enemy.shambler', min: 3, max: 4 }],
    },
    {
      ...{ id: 'pack.mixed', size: 'medium' },
      members: [
        { enemy: 'enemy.shambler', min: 4, max: 4 },
        { enemy: 'enemy.lidbearer', min: 1, max: 1 },
        { enemy: 'enemy.lunger', min: 2, max: 2 },
      ],
    },
    {
      ...{ id: 'pack.largeLunger', size: 'large' },
      members: [
        { enemy: 'enemy.shambler', min: 7, max: 7 },
        { enemy: 'enemy.lidbearer', min: 3, max: 3 },
        { enemy: 'enemy.lunger', min: 2, max: 4 },
      ],
    },
  ],
}

/** 손으로 센, 상태마다 닿는 POI의 수. 14곳에서 둑 뒤는 단 2·1·0에 하나씩 열리고, 쐐기를 들면 꺾지 않은 터가 잠긴다 */
export const FIXTURE_REACH: ReachCounts = {
  ...{ '0-': 11, '1+': 9, '1-': 12, '2+': 11, '2-': 13, '3+': 13, '3-': 14 },
}

/** 생성기가 다루는 땅의 갈래: 평지, 물결, 걸을 수 없는 수렁, 오를 수 없는 단 */
export const FIXTURE_TERRAINS: Terrains = {
  flat: { height: () => 0 },
  low: { height: (x, z, noise) => 0.25 * noise(x / 30, z / 30) },
  wavy: { height: (x, z, noise) => 0.75 * noise(x / 40, z / 40) },
  mire: {
    height: (x, z, noise) => 1.5 * noise(x / 50, z / 50),
    blocks: (x, z, noise) => noise(x / 18 + 100, z / 18) > 0.55,
  },
  steps: {
    height: (x, z, noise) => 1.5 * Math.round(1.4 * noise(x / 45, z / 45)),
  },
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] extends object ? Mutable<T[K]> : T[K] }
/** 시험이 망가뜨릴 수 있는 사본 */
export type EditableLayout = Mutable<WorldLayout>
export const createFixture = (): EditableLayout => structuredClone(LAYOUT) as EditableLayout

/** 자리만 문서의 월드 크기(1,024 m)로 늘린 것. 규칙은 지키지 않는다. 시간과 메모리만 잰다 */
export function createFullSizeFixture(): WorldLayout {
  const layout = createFixture()
  const scale = 1024 / layout.size
  const { roads, pois, gates, heatables, banks, barriers, windZones, quietZones } = layout
  const areas = layout.regions.map(({ area }) => area)
  const points = [
    ...areas.flatMap((area) => ('polygon' in area ? area.polygon : [area.circle])),
    ...roads.flatMap((road) => road.points),
    ...[...pois, ...gates, ...heatables].map(({ at }) => at),
    ...[...banks, ...barriers].flatMap(({ polygon }) => polygon),
    ...barriers.flatMap(({ gaps }) => gaps.map(({ at }) => at)),
    ...[...windZones, ...quietZones].flat(),
    layout.start,
  ]
  // 중심을 여러 곳이 함께 가리켜도 한 번만 늘린다
  for (const each of new Set(points)) {
    each.x *= scale
    each.z *= scale
  }
  for (const area of areas) if ('radius' in area) area.radius *= scale
  // 틈의 자리가 띠에서 밀려난 만큼 넓혀 두 쪽이 이어지게 한다
  for (const { gaps } of barriers) for (const gap of gaps) gap.width *= scale
  for (const region of layout.regions) {
    region.packs = { onRoadGap: [60, 70], offRoadGap: [120, 150] }
  }
  return { ...layout, size: 1024, cornerCut: 140, courtyard: null, districts: [] }
}

/** 무리를 시험할 때 쓴다. 아직 만들지 않은 덩이쇠 대신 지금 있는 원형이 야영지의 정예다 */
export function createPackFixture(): WorldLayout {
  const layout = createFixture()
  for (const poi of layout.pois) {
    if (poi.elite) poi.elite = { enemy: 'enemy.lidbearer', mod: 'elite.echoing' }
  }
  return layout as WorldLayout
}

/** 졸개와 뒤에 섞은 새 적을 뺀 무리. 먼저 손으로 놓은 배치가 그대로인지 볼 때 쓴다 */
export const withoutMinors = (spawns: readonly PackSpawn[]): PackSpawn[] =>
  spawns.map((each) => ({
    ...each,
    members: each.members.filter(({ minor, mixed }) => !minor && !mixed),
  }))
