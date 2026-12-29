// 셋째 스테이지, 찌끼벌(02의 4.3절). 서쪽 끝에서 들어 더미 마을을 지나 수렁의 둑길, 바가지들의 들판, 굳은 쇳물 강,
// 찌끼 산을 넘으면 옛 벌이다. 솥지기를 꺾고 터의 서쪽 문에 쐐기를 박으면 식은 능선으로 나간다.
import type { DistrictId, PoiId } from '../../../shared/ids.ts'
import { toRadians } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import { DEEP_YARDS, DELVE_GATES, DELVE_MOUTH, frontOf } from '../../delve.ts'
import type { Point } from '../landStrips.ts'
import { KEEPER_YARD_GATE } from '../slagPlaces.ts'
import { KEEPER_YARD } from '../slagTerrain.ts'
import { VALLEY_LAYOUT } from '../valleyLayout.ts'
import type { PoiDef, RegionDef, WorldLayout } from '../worldDef.ts'
import { oldRegionAt } from './baseline.ts'
import { SLAG_STAGE_PACKS } from './slagFlatPacks.ts'
import { SLAG_STAGE_POIS, SLAG_STAGE_TEMPLATES, SLAG_STAGE_USABLES } from './slagFlatPlaces.ts'
import { RIDGE_EXIT, RIDGE_GATE, WIDE_SLAG_TERRAIN } from './slagFlatTerrain.ts'
import { HEAP_TOWN } from './slagFlatVillage.ts'
import { exitUse, type StageMap, villageUses, WHOLE } from './stageMap.ts'

const REGION = 'region.slagFlat'
const line = (...points: readonly Point[]): Vec2[] => points.map(([x, z]) => ({ x, z }))
const isOld = (spot: Readonly<Vec2>) => oldRegionAt(spot) === REGION

// ── 구역. 청크마다 가장 가까운 곁종의 것이다 ──

const BELLS: readonly { id: DistrictId; bell: PoiId }[] = [
  { id: 'district.heapTown', bell: 'poi.heapTownBell' },
  { id: 'district.ladleField', bell: 'poi.ladleFieldBell' },
  { id: 'district.pipeField', bell: 'poi.pipeFieldBell' },
  { id: 'district.stack', bell: 'poi.stackBell' },
  { id: 'district.mire', bell: 'poi.mireBell' },
]
const CHUNK = 64
const OWNERS = Array.from({ length: 256 }, (_, chunk): DistrictId => {
  const [x, z] = [((chunk % 16) + 0.5) * CHUNK, (Math.floor(chunk / 16) + 0.5) * CHUNK]
  const away = BELLS.map(({ bell }) => {
    const at = SLAG_STAGE_POIS.find(({ id }) => id === bell)?.at ?? { x: 0, z: 0 }
    return Math.hypot(at.x - x, at.z - z)
  })
  return BELLS[away.indexOf(Math.min(...away))].id
})
const districtOf = ({ x, z }: Readonly<Vec2>) =>
  OWNERS[Math.floor(z / CHUNK) * 16 + Math.floor(x / CHUNK)]

const POIS: readonly PoiDef[] = SLAG_STAGE_POIS.map((each) => ({
  ...each,
  district: districtOf(each.at),
}))

const flat = VALLEY_LAYOUT.regions.find(({ id }) => id === REGION) as RegionDef
const { handPacks = [], glades = [], trees = [] } = VALLEY_LAYOUT

const EXIT = { ...RIDGE_EXIT, facing: toRadians(135), radius: 1.6 }

const LAYOUT: WorldLayout = {
  ...VALLEY_LAYOUT,
  start: { x: 84, z: 684 },
  regions: [{ ...flat, area: WHOLE }],
  roads: [
    {
      ...{ kind: 'runner', width: 8 },
      points: line(
        ...([
          [84, 684],
          [118, 696],
          [150, 704],
          [170, 706.5],
          [186, 714],
          [214, 740],
        ] as const),
        ...([
          [250, 742],
          [268, 692],
          [256, 622],
          [240, 560],
          [268, 508],
          [322, 488],
        ] as const),
        ...([
          [372, 520],
          [440, 556],
          [484, 559],
          [497, 551.5],
          [546, 546],
          [566, 502],
          [604, 484],
        ] as const),
        // 여기부터 옛 벌의 동쪽 탕도다
        ...([
          [640, 512],
          [712, 520],
          [762, 558],
          [806, 570],
          [858, 560],
          [900, 524],
        ] as const),
        ...([
          [916, 470],
          [894, 408],
          [848, 372],
          [816, 340],
          [850, 284],
          [886, 246],
        ] as const),
      ),
    },
    // 능선으로 나가는 문. 구멍의 반폭이 2 m가 못 되어 길을 서쪽으로 당겨 둔다.
    // 남동쪽에서 온 여덟 방향 걸음은 길의 5 m 안쪽을 지나 문의 가운데로 든다
    {
      kind: 'sidePath',
      width: 4,
      points: line([862, 270], [841.5, 252], [841.5, 241.5], [846, 230], [846, 212]),
    },
    // 수렁 종
    { kind: 'sidePath', width: 4, points: line([806, 570], [826, 628], [862, 672], [876, 706]) },
    {
      // 산마루에서 동쪽 고개를 넘어 옛 바깥 둘레길까지
      ...{ kind: 'outerRing', width: 6 },
      points: line(
        ...([
          [566, 502],
          [552, 456],
          [574, 414],
          [616, 366],
          [640, 312],
          [682, 270],
        ] as const),
        ...([
          [730, 240],
          [770, 256],
          [804, 300],
          [816, 340],
        ] as const),
      ),
    },
    {
      // 서북의 하역장을 도는 길
      ...{ kind: 'outerRing', width: 6 },
      points: line(
        ...([
          [240, 560],
          [180, 528],
          [144, 474],
          [150, 392],
          [214, 350],
          [296, 354],
        ] as const),
        ...([
          [352, 394],
          [400, 432],
          [446, 446],
          [470, 396],
          [524, 374],
          [564, 402],
        ] as const),
      ),
    },
    { kind: 'sidePath', width: 4, points: line([302, 354], [330, 420], [322, 488]) },
    // 굳은 쇳물 강은 길 없이 흐른다. 남쪽의 관 밭은 두 길로 든다
    {
      ...{ kind: 'outerRing', width: 6 },
      points: line(
        ...([
          [250, 742],
          [264, 745],
          [326, 774],
          [348, 814],
          [356, 846],
          [412, 872],
        ] as const),
        ...([
          [484, 856],
          [536, 818],
          [612, 840],
          [668, 858],
          [744, 802],
          [752, 712],
        ] as const),
      ),
    },
    { kind: 'sidePath', width: 4, points: line([326, 774], [394, 744], [470, 692]) },
    { kind: 'sidePath', width: 4, points: line([612, 840], [604, 900], [566, 930]) },
  ],
  pois: POIS,
  templates: SLAG_STAGE_TEMPLATES,
  gates: [
    KEEPER_YARD_GATE,
    {
      ...{ id: 'gate.slagFlat', kind: 'wedgeGate', at: RIDGE_GATE },
      ...{ facing: Math.PI / 2, width: 7, opens: { need: 'cleared' } },
    },
  ],
  banks: VALLEY_LAYOUT.banks.filter(({ id }) => id === 'bank.slagFlat'),
  barriers: [],
  districts: BELLS.map((each) => ({
    ...each,
    chunks: OWNERS.flatMap((owner, chunk) => (owner === each.id ? [chunk] : [])),
  })),
  courtyard: null,
  heatables: [{ kind: 'wedge', at: { x: RIDGE_GATE.x + 3, z: RIDGE_GATE.z + 14 } }],
  windZones: [],
  quietZones: [],
  handPacks: [
    ...handPacks.filter(({ poi, at }) => (poi ? POIS.some(({ id }) => id === poi) : isOld(at))),
    ...SLAG_STAGE_PACKS,
  ],
  glades: [
    ...glades.filter(isOld),
    ...SLAG_STAGE_PACKS.map(({ at }) => ({ ...at, radius: 9 })),
    { ...HEAP_TOWN.at, radius: 36 },
    { ...KEEPER_YARD, radius: 30 },
    { ...RIDGE_GATE, radius: 22 },
  ],
  deepYards: DEEP_YARDS.filter(({ region }) => region === REGION),
  trees: trees.filter(isOld),
  usables: [
    ...SLAG_STAGE_USABLES,
    ...DELVE_GATES.filter(({ region }) => region === REGION).map((gate) => ({
      ...{ kind: 'delve' as const, poi: gate.bell, ...frontOf(gate), radius: DELVE_MOUTH.radius },
    })),
    ...villageUses(HEAP_TOWN),
    exitUse('poi.heapTownBell', EXIT),
  ],
}

export const SLAG_FLAT_MAP: StageMap = {
  id: 'stage.slagFlat',
  layout: LAYOUT,
  terrains: { slagFlat: WIDE_SLAG_TERRAIN },
  village: HEAP_TOWN,
  exit: EXIT,
  // 관 야영지는 북쪽과 동쪽이 관으로 막혔다. 남쪽으로 든다
  ways: [line([812, 333], [801, 333], [790, 326])],
}
