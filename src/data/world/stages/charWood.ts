// 둘째 스테이지 숯막 숲(02의 4.2절). 서쪽의 옛 숲은 그대로이고 동쪽이 새 땅이다: 남동쪽 끝에서 들어 숯막 마을을 지나면
// 타 버린 비탈에서 세 갈래로 갈린다. 가운데는 숯 나르던 길, 북쪽은 버려진 가마터와 거목의 골짜기, 남쪽은 재 웅덩이다.
// 셋은 옛 숲에서 다시 만나 숯어미의 터에 닿고, 출구는 터의 동쪽 아래에 있다.
import type { PoiId } from '../../../shared/ids.ts'
import { toRadians } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { CHAR_YARD_GATE, FOREST_POIS, FOREST_TEMPLATES } from '../forestPlaces.ts'
import { CHAR_YARD } from '../forestTerrain.ts'
import { OUTER_POIS, OUTER_ROADS, OUTER_TEMPLATES } from '../outerPlaces.ts'
import { packDefsOf, packRowsOf } from '../pondPacks.ts'
import { VALLEY_LAYOUT } from '../valleyLayout.ts'
import type { PoiDef, RegionDef, RoadDef, TemplateDef, WorldLayout } from '../worldDef.ts'
import { oldRegionAt } from './baseline.ts'
import { CHAR_WOOD_DISTRICTS, districtOf } from './charWoodDistricts.ts'
import { NEW_PACKS } from './charWoodPacks.ts'
import { NEW_MAIN_POIS, NEW_SIDE_POIS, NEW_TEMPLATES, NEW_USABLES } from './charWoodPlaces.ts'
import { CHAR_WOOD_TERRAIN, EXIT_GATE, EXIT_SPOT, KILN_TOWN } from './charWoodTerrain.ts'
import { KILN_VILLAGE } from './charWoodVillage.ts'
import { exitUse, type StageMap, villageUses, WHOLE } from './stageMap.ts'

const START: Readonly<Vec2> = { x: 906, z: 918 }

const line = (...points: readonly (readonly [x: number, z: number])[]): Vec2[] =>
  points.map(([x, z]) => ({ x, z }))

// ── 옛 숲에서 그대로 쓰는 것 ──

const OUTER_HERE: readonly PoiId[] = [
  ...(['poi.ledgerPlate', 'poi.westPassAltar', 'poi.nearPit', 'poi.charPit'] as const),
]
const rehome = (poi: PoiDef): PoiDef => ({
  ...{ ...poi, region: 'region.charWood', district: districtOf(poi.at) },
})
const OLD_SIDE = OUTER_POIS.filter(({ id }) => OUTER_HERE.includes(id)).map(rehome)
const OLD_MAIN = FOREST_POIS.map(rehome)
const isOld = (id: PoiId) => [...OLD_SIDE, ...OLD_MAIN].some((poi) => poi.id === id)

/** 대주조당의 가운데. 담장이 이 거리에 둘러섰다(m) */
const FOUNDRY = { x: 512, z: 512, from: 95, to: 102 }
/** 이 스테이지에는 대주조당이 없다. 부뚜막 종의 둘레에 딸려 있던 담장을 뺀다 */
function withoutWall({ at, facing }: PoiDef, template: TemplateDef): TemplateDef {
  const [cos, sin] = [Math.cos(facing), Math.sin(facing)]
  return {
    ...template,
    structures: template.structures.filter(({ x, z }) => {
      const [px, pz] = [at.x + x * cos - z * sin, at.z + x * sin + z * cos]
      const away = Math.hypot(px - FOUNDRY.x, pz - FOUNDRY.z)
      const onRoad = Math.hypot(px - ON_NEW_ROAD.x, pz - ON_NEW_ROAD.z) < ON_NEW_ROAD.radius
      return !onRoad && (away < FOUNDRY.from || away > FOUNDRY.to)
    }),
  }
}
/** 재 웅덩이에서 탕도로 오르는 새 샛길 위에 놓였던 잔해 */
const ON_NEW_ROAD = { x: 457.5, z: 639.5, radius: 5 }
const stoke = OLD_MAIN.find(({ id }) => id === 'poi.stokeBell') as PoiDef

const TEMPLATES: WorldLayout['templates'] = {
  ...Object.fromEntries(
    Object.entries({ ...FOREST_TEMPLATES, ...OUTER_TEMPLATES }).filter(([id]) =>
      isOld(id as PoiId),
    ),
  ),
  [stoke.template]: withoutWall(stoke, FOREST_TEMPLATES[stoke.template]),
  ...NEW_TEMPLATES,
}

/** 숲의 무리만 남긴다. 고개와 둘레길에 섰던 다른 지역의 무리는 `charWoodPacks.ts`가 숲의 것으로 바꿔 세운다 */
const REPLACED: ReadonlySet<string> = new Set(['pack.woodEdge', 'pack.passSaddle', 'pack.more40'])
const OLD_PACKS = (VALLEY_LAYOUT.handPacks ?? []).filter(({ id, at, poi }) =>
  poi ? isOld(poi) : oldRegionAt(at) === 'region.charWood' && !REPLACED.has(id),
)

// ── 길 ──

const road = (
  kind: RoadDef['kind'],
  width: number,
  ...points: readonly (readonly [x: number, z: number])[]
): RoadDef => ({ kind, width, points: line(...points) })

/** 옛 숲의 탕도, 샛길, 바깥 둘레길 */
const OLD_ROADS = VALLEY_LAYOUT.roads.filter(({ points: [from] }) =>
  [
    [387, 512],
    [172, 640],
    [240, 444],
  ].some(([x, z]) => from.x === x && from.z === z),
)
const ROADS: readonly RoadDef[] = [
  // 시작에서 마을을 지나 타 버린 비탈로, 숯 나르던 길로 옛 숲의 어귀까지
  road(
    ...(['runner', 7] as const),
    ...([
      [906, 918],
      [872, 898],
      [842, 868],
      [827, 844],
      [812, 825],
      [800, 818],
    ] as const),
    ...([
      [784, 810],
      [766, 788],
      [750, 742],
      [738, 704],
      [722, 680],
      [700, 654],
    ] as const),
    ...([
      [662, 638],
      [636, 652],
      [614, 670],
      [570, 654],
      [530, 632],
      [494, 636],
    ] as const),
    ...([
      [464, 627],
      [424, 600],
      [397, 560],
      [387, 512],
    ] as const),
  ),
  // 안쪽 둘레길의 북쪽 토막은 없다. 첫 점이 (387, 512)인 것 가운데 탕도만 쓴다
  ...OLD_ROADS.filter(({ kind }) => kind !== 'innerRing'),
  OUTER_ROADS[0],
  OUTER_ROADS[2],
  // 버려진 가마터를 지나 거목의 골짜기로
  road(
    ...(['outerRing', 6] as const),
    ...([
      [722, 680],
      [758, 640],
      [780, 634],
      [810, 602],
      [830, 556],
      [836, 524],
    ] as const),
    ...([
      [836, 496],
      [832, 464],
      [804, 414],
      [748, 374],
      [700, 354],
      [644, 344],
    ] as const),
    ...([
      [580, 352],
      [520, 342],
      [474, 314],
      [444, 262],
      [420, 218],
      [404, 196],
    ] as const),
  ),
  road('sidePath', 4, [836, 524], [872, 504], [912, 522], [930, 560], [934, 586]),
  // 뿌리가 들린 자리로 도는 길
  road(
    ...(['sidePath', 4] as const),
    ...([
      [520, 342],
      [510, 316],
      [522, 274],
      [562, 228],
      [606, 206],
      [624, 200],
    ] as const),
    ...([
      [660, 202],
      [694, 212],
      [736, 250],
      [745, 302],
      [724, 350],
      [700, 354],
    ] as const),
  ),
  // 덤불 밭
  road('sidePath', 4, [560, 350], [540, 400], [500, 440], [446, 470], [397, 500], [387, 512]),
  road('sidePath', 4, [500, 440], [556, 484], [596, 536], [614, 600], [616, 640], [614, 670]),
  // 마을의 서쪽에서 재 웅덩이로
  road(
    ...(['outerRing', 6] as const),
    ...([
      [800, 818],
      [792, 832],
      [764, 848],
      [716, 864],
      [664, 856],
      [632, 862],
    ] as const),
    ...([
      [566, 868],
      [520, 848],
      [498, 847],
      [474, 832],
      [456, 804],
      [430, 768],
      [422, 728],
    ] as const),
    ...([
      [378, 748],
      [334, 764],
      [286, 757],
      [278, 748],
    ] as const),
  ),
  road('sidePath', 4, [632, 862], [628, 820], [646, 764], [630, 712], [614, 670]),
  road('sidePath', 4, [422, 728], [440, 676], [464, 627]),
  // 출구
  road(
    ...(['sidePath', 5] as const),
    ...([
      [160, 716],
      [196, 750],
      [214, 794],
      [205, 832],
      [198, 856],
      [187, 889],
      [EXIT_SPOT.x, EXIT_SPOT.z - 2],
    ] as const),
  ),
  road('sidePath', 4, [278, 748], [246, 790], [212, 820]),
]

const OLD_REGION = VALLEY_LAYOUT.regions.find(({ id }) => id === 'region.charWood') as RegionDef
const REGION: RegionDef = {
  ...{ ...OLD_REGION, area: WHOLE, terrain: 'charWoodStage' },
  packTable: [...OLD_REGION.packTable, ...packRowsOf(NEW_PACKS)],
}

const EXIT = { ...EXIT_SPOT, facing: toRadians(288), radius: 1.6 } as const

const LAYOUT: WorldLayout = {
  ...VALLEY_LAYOUT,
  start: START,
  regions: [REGION],
  roads: ROADS,
  pois: [...OLD_SIDE, ...NEW_SIDE_POIS, ...NEW_MAIN_POIS, ...OLD_MAIN],
  templates: TEMPLATES,
  gates: [
    CHAR_YARD_GATE,
    {
      ...{ id: 'gate.charWoodExit', kind: 'wedgeGate', at: EXIT_GATE },
      ...{ facing: toRadians(288.4), width: 10, opens: { need: 'cleared' } },
    },
  ],
  banks: VALLEY_LAYOUT.banks.filter(({ id }) => id === 'bank.charWood'),
  barriers: [],
  districts: CHAR_WOOD_DISTRICTS,
  courtyard: null,
  // 출구의 문 앞, 길에서 한 걸음 비켜난 자리
  heatables: [{ kind: 'wedge', at: { x: 199.1, z: 863 } }],
  windZones: [],
  quietZones: [],
  packs: [...VALLEY_LAYOUT.packs, ...packDefsOf(NEW_PACKS)],
  handPacks: [...OLD_PACKS, ...NEW_PACKS],
  glades: [
    ...(VALLEY_LAYOUT.glades ?? []).filter((each) => oldRegionAt(each) === 'region.charWood'),
    { x: 366, z: 596, radius: 27 },
    ...NEW_PACKS.map(({ at }) => ({ ...at, radius: 9 })),
    { ...CHAR_YARD, radius: 28 },
    { ...START, radius: 12 },
    { ...KILN_TOWN, radius: 38 },
    { x: 199, z: 858, radius: 13 },
    { ...EXIT_SPOT, radius: 11 },
  ],
  deepYards: [],
  trees: (VALLEY_LAYOUT.trees ?? []).filter((each) => oldRegionAt(each) === 'region.charWood'),
  usables: [
    ...(VALLEY_LAYOUT.usables ?? []).filter(
      ({ kind, poi }) => kind !== 'npc' && kind !== 'board' && kind !== 'street' && isOld(poi),
    ),
    ...NEW_USABLES,
    ...villageUses(KILN_VILLAGE),
    exitUse(KILN_VILLAGE.bell, EXIT),
  ],
}

export const CHAR_WOOD_MAP: StageMap = {
  ...{ id: 'stage.charWood', layout: LAYOUT, village: KILN_VILLAGE, exit: EXIT },
  terrains: { charWoodStage: CHAR_WOOD_TERRAIN },
  ways: [
    // 숯막 제단의 동쪽 벽을 북으로 돌아 나간다
    line([148, 594], [140, 594], [118, 594]),
    // 벌목장은 장작 더미가 북쪽과 동쪽을 막았다. 트인 북서쪽으로 든다
    line([192, 651], [193, 664], [199, 671], [204, 676]),
  ],
}
