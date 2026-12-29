// 마지막 스테이지, 대주조당. 옛 안뜰과 둘레길을 가운데 두고 바깥에 폐허가 된 주조 도시를 둘렀다.
// 진지에서 성문을 지나 거푸집 공장을 남쪽으로 내려가면 큰길이 열리고 그 끝에 대주조당의 문이 선다.
// 북쪽의 용광로 줄과 동쪽의 기중기 마당, 남쪽의 큰 물길은 고르는 길이다.
import type { Vec2 } from '../../../shared/types.ts'
import {
  COURTYARD_HEATABLES,
  COURTYARD_POIS,
  COURTYARD_ROAD,
  COURTYARD_TEMPLATES,
  COURTYARD_USABLES,
} from '../courtyardPlaces.ts'
import type { Point } from '../landStrips.ts'
import { POND_TEMPLATES, POND_USABLES } from '../pondPlaces.ts'
import { VALLEY_LAYOUT } from '../valleyLayout.ts'
import type { RoadDef } from '../worldDef.ts'
import { CITY_PACKS, OLD_PACKS } from './greatFoundryPacks.ts'
import {
  CITY_POIS,
  CITY_SIDE_POIS,
  CITY_TEMPLATES,
  CITY_USABLES,
  FOUNDRY_DISTRICTS,
} from './greatFoundryPlaces.ts'
import {
  AVENUE,
  CHANNEL,
  FOUNDRY_START,
  FOUNDRY_TERRAIN,
  FURNACE_ROW,
} from './greatFoundryTerrain.ts'
import { FOUNDRY_VILLAGE } from './greatFoundryVillage.ts'
import { type StageMap, villageUses, WHOLE } from './stageMap.ts'

const road = (kind: RoadDef['kind'], width: number, ...points: readonly Point[]): RoadDef => ({
  ...{ kind, width },
  points: points.map(([x, z]): Vec2 => ({ x, z })),
})

const REGION = VALLEY_LAYOUT.regions.find(({ id }) => id === 'region.greatFoundry')
if (!REGION) throw new Error('대주조당의 지역이 없다')

const ROADS: readonly RoadDef[] = [
  // 진지에서 성문까지
  road('runner', 6, [78, 268], [128, 284], [150, 303], [166, 311], [186, 314], [214, 324]),
  road('runner', 6, [214, 324], [238, 331], [262, 338], [284, 352]),
  // 거푸집 공장에서 큰길까지
  road(
    ...(['runner', 6] as const),
    ...([
      [284, 352],
      [302, 420],
      [272, 500],
      [218, 564],
      [268, 622],
      [206, 655],
    ] as const),
    ...([
      [240, 705],
      [206, 770],
      [238, 835],
      [296, 880],
    ] as const),
  ),
  // 의장대의 큰길
  road('runner', 9, AVENUE.from, AVENUE.to, [512, 664], [512, 637]),
  // 안쪽 둘레길
  road(
    ...(['innerRing', 8] as const),
    ...([
      [531, 633],
      [512, 637],
      [464, 627],
      [424, 600],
      [397, 560],
      [387, 512],
      [397, 464],
    ] as const),
    ...([
      [424, 424],
      [464, 397],
      [512, 387],
      [560, 397],
      [600, 424],
      [627, 464],
    ] as const),
    ...([
      [637, 512],
      [627, 560],
      [600, 600],
      [560, 627],
      [531, 633],
    ] as const),
  ),
  road('sidePath', 4, [512, 637], [512, 612]),
  // 용광로의 줄과 기중기 마당
  road('outerRing', 6, [284, 352], ...FURNACE_ROW.slice(1), [842, 335], [850, 420], [830, 505]),
  road('sidePath', 5, [512, 387], [508, 312], [512, 192]),
  road('sidePath', 4, [420, 205], [404, 300], [430, 402], [424, 424]),
  road('sidePath', 5, [637, 512], [712, 520], [790, 512], [830, 505]),
  // 큰 물길
  road('outerRing', 6, ...CHANNEL, [296, 880]),
  road('sidePath', 4, [512, 664], [512, 712], [546, 782], [616, 850], [620, 852]),
  road('sidePath', 4, [627, 560], [700, 640], [778, 762]),
  // 서쪽의 샛길
  road('sidePath', 5, [272, 500], [308, 509], [387, 512]),
  road('sidePath', 4, [268, 622], [336, 612], [394, 578], [397, 560]),
  road('sidePath', 4, [166, 311], [164, 372], [150, 400], [142, 432], [104, 456]),
  road('sidePath', 4, [164, 372], [204, 400], [238, 414], [276, 418], [302, 420]),
  road('sidePath', 4, [842, 335], [908, 300]),
  road('sidePath', 4, [850, 692], [916, 732]),
  COURTYARD_ROAD,
]

export const GREAT_FOUNDRY_MAP: StageMap = {
  id: 'stage.greatFoundry',
  layout: {
    ...VALLEY_LAYOUT,
    start: FOUNDRY_START,
    regions: [{ ...REGION, area: WHOLE, terrain: 'foundryCity', packs: REGION.packs }],
    roads: ROADS,
    pois: [...CITY_POIS, ...COURTYARD_POIS, ...CITY_SIDE_POIS],
    templates: {
      'poi.gateBell': POND_TEMPLATES['poi.gateBell'],
      ...COURTYARD_TEMPLATES,
      ...CITY_TEMPLATES,
    },
    gates: VALLEY_LAYOUT.gates.filter(({ id }) => id === 'gate.wedge'),
    banks: VALLEY_LAYOUT.banks.filter(({ id }) => id === 'bank.courtyard'),
    districts: FOUNDRY_DISTRICTS,
    heatables: COURTYARD_HEATABLES,
    windZones: [],
    handPacks: [...OLD_PACKS, ...CITY_PACKS],
    glades: [],
    trees: [],
    deepYards: [],
    usables: [
      ...CITY_USABLES,
      ...POND_USABLES.filter(({ poi }) => poi === 'poi.gateBell'),
      ...COURTYARD_USABLES,
      ...villageUses(FOUNDRY_VILLAGE),
    ],
  },
  terrains: { foundryCity: FOUNDRY_TERRAIN },
  village: FOUNDRY_VILLAGE,
  // 종 담금통은 안뜰의 안에 있다. 담장 너머의 둘레길이 아니라 안뜰의 길에서 간다
  ways: [
    [
      { x: 514, z: 562 },
      { x: 540, z: 566 },
      { x: 564, z: 562 },
    ],
  ],
  exit: null,
}
