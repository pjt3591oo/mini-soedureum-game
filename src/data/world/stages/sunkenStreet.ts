// 다섯째 스테이지, 가라앉은 거리의 윗동네. 끝의 계단 아래에 따로 된 거리(streetLayout.ts)가 있고, 거기서 옛 종지기를 꺾으면 깬다.
import { toRadians } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { STREET_GATE, STREET_REACH, STREET_STAIR } from '../../street.ts'
import type { Point } from '../landStrips.ts'
import type { DistrictDef, GateDef, RoadDef, WorldLayout } from '../worldDef.ts'
import { WORLD_DEF } from '../worldDef.ts'
import { exitUse, type StageMap, villageUses, WHOLE } from './stageMap.ts'
import { SUNKEN_HOUSES, SUNKEN_PACKS } from './sunkenStreetPlaced.ts'
import { SUNKEN_POIS, SUNKEN_TEMPLATES, SUNKEN_USABLES } from './sunkenStreetPlaces.ts'
import {
  BRIDGE_LINE,
  CANAL_LINE,
  EXIT_AT,
  EXIT_GATE,
  SUNKEN_START,
  SUNKEN_TERRAIN,
} from './sunkenStreetTerrain.ts'
import { LAMP_TOWN_VILLAGE } from './sunkenStreetVillage.ts'

const line = (...points: readonly Point[]): Vec2[] => points.map(([x, z]) => ({ x, z }))
const road = (kind: RoadDef['kind'], width: number, ...points: readonly Point[]): RoadDef => ({
  ...{ kind, width, points: line(...points) },
})

const ROADS: readonly RoadDef[] = [
  // 큰길: 둑길 → 마을 → 성문 → 큰 골목 → 장터
  road(
    ...(['runner', 6] as const),
    ...([
      [150, 806],
      [186, 786],
      [212, 762],
      [231, 751],
      [246, 732],
      [255.1, 713.8],
      [260.8, 695],
      [271.6, 668.8],
    ] as const),
    ...([
      [270, 640],
      [252, 600],
      [290, 556],
      [262, 505],
      [296, 456],
      [326, 428],
      [346, 406],
    ] as const),
    ...([
      [392, 392],
      [396, 391],
    ] as const),
  ),
  road('runner', 5, ...BRIDGE_LINE),
  road(
    ...(['runner', 6] as const),
    ...([
      [482, 372],
      [524, 344],
      [566, 318],
      [628, 331],
      [692, 366],
    ] as const),
  ),
  road('runner', 6, ...CANAL_LINE, [604, 582], [552, 597], [514, 622], [477.8, 625]),
  // 샛길
  road('sidePath', 4, [252, 600], [200, 594], [176, 548], [184, 500], [222, 480], [262, 505]),
  road('sidePath', 4, [290, 556], [344, 562], [368, 512], [350, 452], [350, 420]),
  road('sidePath', 4, [270, 640], [324, 637]),
  road('sidePath', 4, [334, 372], [318, 328], [286, 298], [262, 264]),
  road('sidePath', 4, [256, 268], [212, 286], [206, 338], [246, 376], [300, 392]),
  road('sidePath', 4, [566, 318], [592, 282], [612, 262], [662, 226], [700, 223]),
  road('sidePath', 4, [528, 344], [520, 292], [538, 246], [586, 254]),
  road(
    'outerRing',
    5,
    [690, 360],
    [742, 368],
    [765, 420],
    [764, 486],
    [728, 548],
    [668, 590],
    [612, 610],
    [566, 606],
  ),
  road('sidePath', 4, [764, 486], [814, 502]),
  road('sidePath', 4, [552, 597], [528, 549], [502, 510]),
  road('sidePath', 4, [494, 640], [506, 660], [511, 686]),
]

const ROW = 16
/** 청크를 빠짐없이 하나씩 나눈다. 큰 강이 서쪽과 동쪽을, 성문이 마을과 골목을 가른다 */
const districtOf = (chunk: number): string => {
  const [x, z] = [(chunk % ROW) * 64 + 32, Math.floor(chunk / ROW) * 64 + 32]
  if (x < 448) return z > 670 ? 'lampTown' : 'oldMarket'
  return z < 384 ? 'brokenSpire' : 'lastCourt'
}
const DISTRICTS: readonly DistrictDef[] = (
  ['lampTown', 'oldMarket', 'brokenSpire', 'lastCourt'] as const
).map((name) => ({
  ...{ id: `district.${name}`, bell: `poi.${name}Bell` },
  chunks: Array.from({ length: ROW * ROW }, (_, i) => i).filter((i) => districtOf(i) === name),
}))

const GATE: GateDef = {
  ...{ id: 'gate.sunkenExit', kind: 'yardGate', at: EXIT_GATE },
  ...{ facing: toRadians(-98), width: 10, opens: { need: 'cleared' } },
}
const EXIT = { ...EXIT_AT, facing: toRadians(-98), radius: 1.6 }

const LAYOUT: WorldLayout = {
  ...WORLD_DEF,
  ...{ start: SUNKEN_START, cornerCut: 140 },
  regions: [
    {
      ...{ id: 'region.sunkenStreet', area: WHOLE, terrain: 'sunkenStreet' },
      mediums: { water: 25, oil: 30, ash: 45 },
      scatter: [
        // 바람에 밀려 쌓인 재. 무너진 벽돌은 무리와 길을 막지 않게 자리를 정해 놓는다
        {
          ...({ kind: 'ashDrift', width: 1.8, height: 1.1, depth: 1.4 } as const),
          ...{ perChunk: 3, gap: 6, clearOf: 1 },
        },
      ],
      packs: { onRoadGap: [30, 40], offRoadGap: [60, 80] },
      ...{ packTable: [], roadElites: [] },
    },
  ],
  roads: ROADS,
  ...{ pois: SUNKEN_POIS, templates: SUNKEN_TEMPLATES },
  gates: [GATE],
  ...{ banks: [], barriers: [], districts: DISTRICTS, courtyard: null, heatables: [] },
  ...{ windZones: [], quietZones: [], packs: [] },
  handPacks: SUNKEN_PACKS,
  trees: SUNKEN_HOUSES,
  usables: [
    ...SUNKEN_USABLES,
    { kind: 'street', poi: STREET_STAIR, ...STREET_GATE, radius: STREET_REACH },
    ...villageUses(LAMP_TOWN_VILLAGE),
    exitUse('poi.lampTownBell', EXIT),
  ],
}

export const SUNKEN_STREET_MAP: StageMap = {
  ...{ id: 'stage.sunkenStreet', layout: LAYOUT, village: LAMP_TOWN_VILLAGE, exit: EXIT },
  terrains: { sunkenStreet: SUNKEN_TERRAIN },
  // 출구는 땅 밑의 거리를 지나야 닿는다. 화살표는 거리의 어귀로 이끈다
  ways: [[STREET_GATE, { x: 494, z: 640 }]],
}
