// 거푸골의 배치(02의 2절). 못골을 지나면 안쪽 둘레길이 숯막 숲, 찌끼벌, 식은 능선을 잇고 세 지역은 어느 순서로든
// 돈다. 셋째 쐐기를 박으면 안뜰이 열린다. 바깥 둘레길은 고개 둘로 세 지역을 잇는다.
// 비문, 고개 제단, 거푸집 굴은 고르는 자리이고 `outerPlaces.ts`에 있다.

import type { Vec2 } from '../../shared/types.ts'
import { DEEP_YARDS, DELVE_GATES, DELVE_MOUTH, frontOf } from '../delve.ts'
import { QUEST_BOARD } from '../quests.ts'
import { STREET_GATE, STREET_REACH, STREET_STAIR } from '../street.ts'
import { VILLAGE_BELL } from '../village.ts'
import { COURTYARD_PACK_DEFS, COURTYARD_PACK_ROWS, COURTYARD_PACKS } from './courtyardPacks.ts'
import {
  COURTYARD_HEATABLES,
  COURTYARD_POIS,
  COURTYARD_ROAD,
  COURTYARD_TEMPLATES,
  COURTYARD_USABLES,
} from './courtyardPlaces.ts'
import { BELL_YARD } from './courtyardTerrain.ts'
import { FOREST_PACK_DEFS, FOREST_PACK_ROWS, FOREST_PACKS } from './forestPacks.ts'
import { CHAR_YARD_GATE, FOREST_POIS, FOREST_TEMPLATES, FOREST_USABLES } from './forestPlaces.ts'
import { CHAR_YARD } from './forestTerrain.ts'
import { withMinors } from './minors.ts'
import { MORE_PACK_DEFS, MORE_PACK_ROWS, MORE_PACKS } from './morePacks.ts'
import { OUTER_PACK_DEFS, OUTER_PACK_ROWS, OUTER_PACKS, PASS_PACKS } from './outerPacks.ts'
import {
  OUTER_GLADES,
  OUTER_POIS,
  OUTER_ROADS,
  OUTER_TEMPLATES,
  OUTER_USABLES,
} from './outerPlaces.ts'
import { POND_PACK_DEFS, POND_PACK_ROWS, POND_PACKS } from './pondPacks.ts'
import { POND_POIS, POND_TEMPLATES, POND_USABLES } from './pondPlaces.ts'
import { RIDGE_PACK_DEFS, RIDGE_PACK_ROWS, RIDGE_PACKS } from './ridgePacks.ts'
import {
  BELLOWS_ANVILS,
  BELLOWS_YARD_GATE,
  RIDGE_POIS,
  RIDGE_TEMPLATES,
  RIDGE_USABLES,
} from './ridgePlaces.ts'
import { BELLOWS_YARD } from './ridgeTerrain.ts'
import { SLAG_PACK_DEFS, SLAG_PACK_ROWS, SLAG_PACKS } from './slagPacks.ts'
import { KEEPER_YARD_GATE, SLAG_POIS, SLAG_TEMPLATES, SLAG_USABLES } from './slagPlaces.ts'
import { KEEPER_YARD } from './slagTerrain.ts'
import { FOUNDRY_CENTER, WALL_RADIUS } from './valleyTerrain.ts'
import { POND_FOLK } from './villageFolk.ts'
import { WAY_TREES } from './wayTrees.ts'
import { type PackDef, type RegionDef, WORLD_DEF, type WorldLayout } from './worldDef.ts'

const line = (...points: readonly (readonly [x: number, z: number])[]): Vec2[] =>
  points.map(([x, z]) => ({ x, z }))

/** 대주조당의 가운데를 두른 다각형. 남쪽 끝 (512, 512 + radius)가 꼭짓점이다 */
const ring = (radius: number, count: number, center: Readonly<Vec2> = FOUNDRY_CENTER): Vec2[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count
    return {
      x: center.x + radius * Math.cos(angle),
      z: center.z + radius * Math.sin(angle),
    }
  })

/** 크기는 `structures.ts`의 모듈과 같다 */
const DEAD_TREE = { kind: 'deadTree', width: 0.6, height: 6, depth: 0.6 } as const
const SLAG_HEAP = { kind: 'slagHeap', width: 3.2, height: 1.7, depth: 3.2 } as const
const FALLEN_STONE = { kind: 'filler', width: 1.6, height: 0.6, depth: 1 } as const

/** 판정 순서는 02의 2.2절. 매질의 비중은 4절의 시트다 */
const REGIONS: readonly RegionDef[] = [
  {
    id: 'region.pondVillage',
    area: {
      polygon: line(
        ...([
          [512, 512],
          [352, 716],
          [250, 826],
          [90, 1024],
        ] as const),
        ...([
          [934, 1024],
          [770, 835],
          [672, 712],
        ] as const),
      ),
    },
    level: [1, 2],
    mediums: { water: 65, oil: 0, ash: 35 },
    terrain: 'pond',
    scatter: [{ kind: 'filler', width: 1.6, height: 0.6, depth: 1, perChunk: 3, gap: 7 }],
    packs: { onRoadGap: [60, 70], offRoadGap: [120, 150] },
    // 무리는 `handPacks`가 정한다. 앞의 세 줄은 손으로 놓은 무리를 빼면 쓰이는 표다
    packTable: [
      { pack: 'pack.scattered', weight: 60 },
      { pack: 'pack.oneLid', weight: 40, from: 'poi.oilVat' },
      { pack: 'pack.mixed', weight: 35, from: 'poi.millCamp' },
      ...POND_PACK_ROWS,
      ...MORE_PACK_ROWS,
    ],
    roadElites: [],
    exits: 1,
  },
  {
    id: 'region.charWood',
    area: {
      polygon: line(
        ...([
          [512, 512],
          [330, 330],
          [200, 212],
          [0, 16],
        ] as const),
        ...([
          [0, 1024],
          [90, 1024],
          [250, 826],
          [352, 716],
        ] as const),
      ),
    },
    mediums: { water: 35, oil: 0, ash: 65 },
    terrain: 'charWood',
    scatter: [
      // 길가와 숲속의 고사목. 큰 적도 지나게 줄기 사이를 띄운다(02의 4.2절)
      { ...DEAD_TREE, perChunk: 34, gap: 3, clearOf: 2.5 },
      { kind: 'logPile', width: 2.4, height: 1.2, depth: 1.2, perChunk: 2, gap: 8, clearOf: 3 },
      // 둔덕에 빽빽이 늘어서 숲이 막힌 것을 보여 주는 줄기
      { ...DEAD_TREE, perChunk: 60, gap: 1.2, onEdge: 6, clearOf: 0.4 },
    ],
    packs: { onRoadGap: [60, 70], offRoadGap: [120, 150] },
    // 무리는 `handPacks`가 정한다. 앞의 네 줄은 손으로 놓은 무리를 빼면 쓰이는 표다
    packTable: [
      { pack: 'pack.scattered', weight: 30 },
      { pack: 'pack.oneLid', weight: 15 },
      { pack: 'pack.hunt', weight: 20 },
      { pack: 'pack.mixed', weight: 35 },
      ...FOREST_PACK_ROWS,
      ...OUTER_PACK_ROWS,
      ...MORE_PACK_ROWS,
    ],
    // 셋째는 바깥 둘레길에 선다
    roadElites: [
      { enemy: 'enemy.lunger', mod: 'elite.echoing' },
      { enemy: 'enemy.shambler', mod: 'elite.echoing' },
      { enemy: 'enemy.shambler', mod: 'elite.echoing' },
    ],
  },
  {
    id: 'region.slagFlat',
    area: {
      polygon: line(
        ...([
          [512, 512],
          [672, 712],
          [770, 835],
          [934, 1024],
        ] as const),
        ...([
          [1024, 1024],
          [1024, 16],
          [826, 204],
          [694, 338],
        ] as const),
      ),
    },
    mediums: { water: 0, oil: 65, ash: 35 },
    terrain: 'slagFlat',
    scatter: [
      { ...SLAG_HEAP, homeOnly: true, perChunk: 2, gap: 9, clearOf: 4 },
      // 수렁 가를 따라 굳은 찌끼
      { ...SLAG_HEAP, homeOnly: true, perChunk: 5, gap: 5, onEdge: 3, clearOf: 1 },
    ],
    packs: { onRoadGap: [60, 70], offRoadGap: [120, 150] },
    // 무리는 `handPacks`가 정한다. 앞의 네 줄은 손으로 놓은 무리를 빼면 쓰이는 표다(02의 4절)
    packTable: [
      { pack: 'pack.scattered', weight: 20 },
      { pack: 'pack.oneLid', weight: 25 },
      { pack: 'pack.needles', weight: 25 },
      { pack: 'pack.mixed', weight: 30 },
      ...SLAG_PACK_ROWS,
      ...OUTER_PACK_ROWS,
      ...MORE_PACK_ROWS,
    ],
    // 덩이쇠, 비틀쇠, 쇠침꾼
    roadElites: [
      { enemy: 'enemy.lump', mod: 'elite.echoing' },
      { enemy: 'enemy.shambler', mod: 'elite.echoing' },
      { enemy: 'enemy.needler', mod: 'elite.echoing' },
    ],
  },
  {
    id: 'region.coldRidge',
    area: {
      polygon: line(
        ...([
          [512, 512],
          [694, 338],
          [826, 204],
          [1024, 16],
          [1024, 0],
        ] as const),
        ...([
          [0, 0],
          [0, 16],
          [200, 212],
          [330, 330],
        ] as const),
      ),
    },
    mediums: { water: 40, oil: 40, ash: 20 },
    terrain: 'coldRidge',
    scatter: [
      { ...FALLEN_STONE, homeOnly: true, perChunk: 2, gap: 9, clearOf: 4 },
      // 벼랑 끝에 걸친 돌
      { ...FALLEN_STONE, homeOnly: true, perChunk: 5, gap: 5, onEdge: 3, clearOf: 1 },
    ],
    packs: { onRoadGap: [60, 70], offRoadGap: [120, 150] },
    // 무리는 `handPacks`가 정한다. 앞의 넷은 손으로 놓은 무리를 빼면 쓰이는 표다(02의 4절)
    packTable: [
      { pack: 'pack.oneLid', weight: 15 },
      { pack: 'pack.hunt', weight: 20 },
      { pack: 'pack.needles', weight: 30 },
      { pack: 'pack.mixed', weight: 35 },
      ...RIDGE_PACK_ROWS,
      ...OUTER_PACK_ROWS,
      ...MORE_PACK_ROWS,
    ],
    // 셋째는 바깥 둘레길에 선다
    roadElites: [
      { enemy: 'enemy.shambler', mod: 'elite.echoing' },
      { enemy: 'enemy.lidbearer', mod: 'elite.echoing' },
      { enemy: 'enemy.needler', mod: 'elite.echoing' },
    ],
  },
  {
    id: 'region.greatFoundry',
    area: { circle: FOUNDRY_CENTER, radius: 195 },
    mediums: { water: 20, oil: 40, ash: 40 },
    terrain: 'approach',
    scatter: [],
    packs: { onRoadGap: [60, 70], offRoadGap: [120, 150] },
    // 안쪽 둘레길의 무리는 이웃한 지역의 것이다
    packTable: [
      { pack: 'pack.scattered', weight: 1 },
      ...FOREST_PACK_ROWS,
      ...SLAG_PACK_ROWS,
      ...RIDGE_PACK_ROWS,
      ...MORE_PACK_ROWS,
    ],
    // 둘레길의 북쪽 반에 선다
    roadElites: [
      { enemy: 'enemy.lunger', mod: 'elite.echoing' },
      { enemy: 'enemy.lidbearer', mod: 'elite.echoing' },
    ],
  },
]

const PACKS: readonly PackDef[] = [
  {
    ...{ id: 'pack.scattered', size: 'small' },
    members: [{ enemy: 'enemy.shambler', min: 3, max: 4 }],
  },
  {
    ...{ id: 'pack.oneLid', size: 'small' },
    members: [
      { enemy: 'enemy.shambler', min: 3, max: 3 },
      { enemy: 'enemy.lidbearer', min: 1, max: 1 },
    ],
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
    ...{ id: 'pack.hunt', size: 'small' },
    members: [
      { enemy: 'enemy.shambler', min: 1, max: 1 },
      { enemy: 'enemy.lunger', min: 3, max: 3 },
    ],
  },
  ...POND_PACK_DEFS,
  {
    // 위 단에서 쏘는 쇠침꾼(02의 9.6절 '단 위 쇠침')
    ...{ id: 'pack.needles', size: 'small' },
    members: [
      { enemy: 'enemy.shambler', min: 2, max: 2 },
      { enemy: 'enemy.needler', min: 2, max: 2 },
    ],
  },
  ...FOREST_PACK_DEFS,
  ...SLAG_PACK_DEFS,
  ...RIDGE_PACK_DEFS,
  ...COURTYARD_PACK_DEFS,
  ...OUTER_PACK_DEFS,
  ...MORE_PACK_DEFS,
]

/** 02의 5절 표. `[행, 첫 열, 끝 열]`이다 */
const chunks = (...rows: readonly (readonly [row: number, from: number, to: number])[]) =>
  rows.flatMap(([row, from, to]) =>
    Array.from({ length: to - from + 1 }, (_, i) => row * 16 + from + i),
  )

/** 무리 둘레에 줄기를 두지 않는 반경(m). 몰이의 원과 구르기가 든다 */
const GLADE = 11

export const VALLEY_LAYOUT: WorldLayout = {
  ...WORLD_DEF,
  cornerCut: 140,
  regions: REGIONS,
  roads: [
    {
      // 남쪽 탕도
      ...{ kind: 'runner', width: 8 },
      points: line(
        ...([
          [512, 637],
          [512, 707],
          [520, 748],
          [560, 790],
          [598, 832],
        ] as const),
        ...([
          [572, 872],
          [512, 892],
          [440, 884],
          [388, 868],
          [396, 884],
        ] as const),
        ...([
          [424, 896],
          [412, 912],
          [385, 935],
          [350, 926],
          [334, 944],
        ] as const),
      ),
    },
    // 못골 샛길
    { kind: 'sidePath', width: 4, points: line([598, 832], [650, 872], [700, 884], [738, 896]) },
    // 안쪽 둘레길에서 쐐기문 앞마당과 숲 쪽. 고리의 나머지는 맨 끝에 더한 토막이 잇는다
    {
      ...{ kind: 'innerRing', width: 8 },
      points: line([531, 633], [512, 637], [464, 627], [424, 600], [397, 560], [387, 512]),
    },
    // 쐐기문 앞마당 길
    { kind: 'sidePath', width: 4, points: line([512, 637], [512, 612]) },
    {
      // 서쪽 탕도
      ...{ kind: 'runner', width: 8 },
      points: line(
        ...([
          [387, 512],
          [318, 512],
          [280, 496],
          [240, 444],
          [180, 428],
          [128, 466],
        ] as const),
        ...([
          [98, 520],
          [140, 580],
          [172, 640],
          [168, 700],
          [150, 740],
          [136, 778],
        ] as const),
      ),
    },
    // 숲 샛길
    { kind: 'sidePath', width: 4, points: line([172, 640], [224, 664], [262, 704], [274, 734]) },
    // 바깥 둘레길의 숲 토막. 북쪽 끝에서 고개로 이어진다
    { kind: 'outerRing', width: 6, points: line([240, 444], [196, 360], [188, 290]) },
    // ── 여기부터 벌과 능선에서 더했다. 길의 순번을 읽는 데가 있어 앞에 끼우지 않는다 ──
    {
      // 안쪽 둘레길의 나머지. 숲 어귀에서 북쪽과 동쪽을 돌아 앞마당에 닿아 고리를 닫는다
      ...{ kind: 'innerRing', width: 8 },
      points: line(
        ...([
          [387, 512],
          [397, 464],
          [424, 424],
          [464, 397],
          [512, 387],
          [560, 397],
        ] as const),
        ...([
          [600, 424],
          [627, 464],
          [637, 512],
          [627, 560],
          [600, 600],
          [560, 627],
        ] as const),
        [531, 633],
      ),
    },
    {
      // 동쪽 탕도
      ...{ kind: 'runner', width: 8 },
      points: line(
        ...([
          [637, 512],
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
    // 벌 샛길
    { kind: 'sidePath', width: 4, points: line([806, 570], [826, 628], [862, 672], [876, 706]) },
    {
      // 북쪽 탕도
      ...{ kind: 'runner', width: 8 },
      points: line(
        ...([
          [512, 387],
          [508, 312],
          [468, 272],
          [418, 252],
          [404, 196],
          [420, 140],
        ] as const),
        ...([
          [486, 128],
          [552, 124],
          [604, 142],
          [650, 180],
          [690, 150],
          [720, 108],
        ] as const),
      ),
    },
    // 능선 샛길
    { kind: 'sidePath', width: 4, points: line([404, 196], [348, 166], [316, 160], [310, 160]) },
    {
      // 바깥 둘레길의 능선 토막. 양 끝에서 두 고개로 이어진다
      ...{ kind: 'outerRing', width: 6 },
      points: line([404, 196], [468, 272], [560, 276], [650, 236], [730, 240]),
    },
    COURTYARD_ROAD,
    ...OUTER_ROADS,
  ],
  pois: [
    ...POND_POIS,
    ...FOREST_POIS,
    ...SLAG_POIS,
    ...RIDGE_POIS,
    ...COURTYARD_POIS,
    ...OUTER_POIS,
  ],
  templates: {
    ...POND_TEMPLATES,
    ...FOREST_TEMPLATES,
    ...SLAG_TEMPLATES,
    ...RIDGE_TEMPLATES,
    ...COURTYARD_TEMPLATES,
    ...OUTER_TEMPLATES,
  },
  gates: [
    {
      ...{ id: 'gate.cold', kind: 'coldGate', at: { x: 412, z: 912 } },
      // 길이 8 m라 그만큼은 막아야 한다. 첨두문(5 m)의 양옆은 창살이다
      ...{ facing: -Math.PI / 4, width: 10, opens: { need: 'heatable' } },
    },
    {
      ...{ id: 'gate.wedge', kind: 'wedgeGate', at: { x: 512, z: 612 } },
      ...{ facing: Math.PI / 2, width: 7, opens: { need: 'sootStage', at: 0 } },
    },
    CHAR_YARD_GATE,
    KEEPER_YARD_GATE,
    BELLOWS_YARD_GATE,
  ],
  banks: [
    { id: 'bank.courtyard', polygon: ring(97, 32), clearsAt: 0 },
    {
      // 재 덮인 굴
      ...{ id: 'bank.charWood', clearsAt: 2 },
      polygon: line(
        ...([
          [150, 238],
          [126, 262],
          [90, 262],
          [66, 238],
        ] as const),
        ...([
          [66, 202],
          [90, 178],
          [126, 178],
          [150, 202],
        ] as const),
      ),
    },
    {
      // 찌끼 굴
      ...{ id: 'bank.slagFlat', clearsAt: 2 },
      polygon: line(
        ...([
          [926, 836],
          [902, 860],
          [866, 860],
          [842, 836],
        ] as const),
        ...([
          [842, 800],
          [866, 776],
          [902, 776],
          [926, 800],
        ] as const),
      ),
    },
    {
      // 얼음 굴
      ...{ id: 'bank.coldRidge', clearsAt: 1 },
      polygon: line(
        ...([
          [382, 94],
          [358, 118],
          [322, 118],
          [298, 94],
        ] as const),
        ...([
          [298, 58],
          [322, 34],
          [358, 34],
          [382, 58],
        ] as const),
      ),
    },
  ],
  // 못골의 둘레와 시작 못은 지형 함수의 깊은 물이 막는다. 띠로 두르는 것은 안뜰의 담장뿐이다
  barriers: [
    {
      polygon: ring(WALL_RADIUS, 64),
      width: 3,
      gaps: [{ at: { x: 512, z: 610.5 }, width: 6 }],
    },
  ],
  districts: [
    {
      ...{ id: 'district.sluice', bell: 'poi.sluiceBell' },
      chunks: chunks([10, 6, 8], [11, 5, 8], [12, 4, 8], [13, 3, 8], [14, 3, 8], [15, 2, 8]),
    },
    {
      ...{ id: 'district.jetty', bell: 'poi.jettyBell' },
      chunks: chunks([10, 9, 9], [11, 9, 10], [12, 9, 11], [13, 9, 11], [14, 9, 12], [15, 9, 13]),
    },
    {
      ...{ id: 'district.gate', bell: 'poi.gateBell' },
      chunks: chunks([6, 6, 9], [7, 6, 9], [8, 6, 9], [9, 6, 9]),
    },
    {
      ...{ id: 'district.stoke', bell: 'poi.stokeBell' },
      chunks: chunks(
        ...([
          [1, 0, 0],
          [2, 0, 1],
          [3, 0, 2],
          [4, 0, 3],
          [5, 0, 4],
        ] as const),
        ...([
          [6, 0, 5],
          [7, 0, 5],
          [8, 0, 5],
          [9, 3, 5],
        ] as const),
      ),
    },
    {
      ...{ id: 'district.ash', bell: 'poi.ashBell' },
      chunks: chunks(
        ...([
          [9, 0, 2],
          [10, 0, 5],
          [11, 0, 4],
          [12, 0, 3],
        ] as const),
        ...([
          [13, 0, 2],
          [14, 0, 2],
          [15, 0, 1],
        ] as const),
      ),
    },
    {
      id: 'district.stack',
      bell: 'poi.stackBell',
      chunks: chunks(
        [1, 15, 15],
        [2, 14, 15],
        [3, 13, 15],
        [4, 12, 15],
        [5, 11, 15],
        [6, 10, 15],
        [7, 10, 14],
        [8, 10, 13],
        [9, 10, 12],
        [10, 10, 10],
      ),
    },
    {
      id: 'district.mire',
      bell: 'poi.mireBell',
      chunks: chunks(
        [7, 15, 15],
        [8, 14, 15],
        [9, 13, 15],
        [10, 11, 15],
        [11, 11, 15],
        [12, 12, 15],
        [13, 12, 15],
        [14, 13, 15],
        [15, 14, 15],
      ),
    },
    {
      id: 'district.step',
      bell: 'poi.stepBell',
      chunks: chunks([0, 8, 15], [1, 8, 14], [2, 7, 13], [3, 6, 12], [4, 6, 11], [5, 5, 10]),
    },
    {
      id: 'district.leeward',
      bell: 'poi.leewardBell',
      chunks: chunks([0, 0, 7], [1, 1, 7], [2, 2, 6], [3, 3, 5], [4, 4, 5]),
    },
  ],
  courtyard: {
    ...{ center: FOUNDRY_CENTER, radius: WALL_RADIUS, level: [9, 11], packGap: [40, 45] },
    packTable: COURTYARD_PACK_ROWS,
  },
  heatables: [
    ...line([490, 615], [498, 617], [522, 616]).map((at) => ({ kind: 'wedge', at }) as const),
    ...BELLOWS_ANVILS.map((at) => ({ kind: 'bellowsAnvil', at }) as const),
    ...COURTYARD_HEATABLES,
  ],
  // 02의 8.4절. 계단밭, 갈비, 고갯마루
  windZones: [
    line([452, 98], [528, 98], [528, 150], [452, 150]),
    line([600, 120], [640, 120], [640, 176], [600, 176]),
    line([672, 216], [744, 216], [744, 262], [672, 262]),
  ],
  quietZones: [
    // 종의 혀 터
    ring(BELL_YARD.radius + 2, 32, BELL_YARD),
    // 쐐기문 앞마당과 거기까지 오르는 길. 이번 판의 마지막 무리는 못골의 끝에 있다
    line([470, 606], [554, 606], [554, 706], [470, 706]),
  ],
  packs: PACKS,
  handPacks: withMinors([
    ...POND_PACKS,
    ...FOREST_PACKS,
    ...SLAG_PACKS,
    ...RIDGE_PACKS,
    ...COURTYARD_PACKS,
    ...OUTER_PACKS,
    ...MORE_PACKS,
  ]),
  // 야영지와 제단은 템플릿의 반경이, 나머지 무리는 여기가 비운다
  glades: [
    ...OUTER_GLADES,
    ...[...FOREST_PACKS, ...SLAG_PACKS, ...RIDGE_PACKS, ...PASS_PACKS].map(({ at }) => ({
      ...at,
      radius: GLADE,
    })),
    // 숯어미 터의 둘레는 손으로 세운 나무뿐이다. 화면 아래쪽이 빽빽하면 전장을 가린다
    { ...CHAR_YARD, radius: 28 },
    ...[KEEPER_YARD, BELLOWS_YARD].map((yard) => ({ ...yard, radius: 30 })),
  ],
  deepYards: DEEP_YARDS,
  trees: WAY_TREES,
  usables: [
    ...POND_USABLES,
    ...FOREST_USABLES,
    ...SLAG_USABLES,
    ...RIDGE_USABLES,
    ...COURTYARD_USABLES,
    ...OUTER_USABLES,
    ...POND_FOLK.map(({ id, x, z }) => ({
      ...{ kind: 'npc' as const, npc: id, poi: VILLAGE_BELL },
      ...{ x, z, radius: 0.5 },
    })),
    {
      kind: 'board',
      poi: VILLAGE_BELL,
      x: QUEST_BOARD.x,
      z: QUEST_BOARD.z,
      radius: QUEST_BOARD.radius,
    },
    { kind: 'street', poi: STREET_STAIR, ...STREET_GATE, radius: STREET_REACH },
    ...DELVE_GATES.map((gate) => ({
      ...{ kind: 'delve' as const, poi: gate.bell, ...frontOf(gate), radius: DELVE_MOUTH.radius },
    })),
  ],
}
