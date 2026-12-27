// 선택 자리의 POI와 둘레의 구조물(02의 3.1·8.1~8.3절): 비문 넷, 고개 제단 둘, 거푸집 굴 넷.
import { toRadians } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { PITS, type PitName, type PitShape } from './outerTerrain.ts'
import {
  at,
  FACE_CAMERA,
  type Place,
  type PondProp,
  pillar,
  poisOf,
  prop,
  ruin,
  stump,
  templatesOf,
  usablesOf,
} from './pondPlaces.ts'
import { ashAt, moduleAt, type Structure } from './structures.ts'
import type { PoiDef, RoadDef, TemplateDef, UsableDef } from './worldDef.ts'

// ── 비문 ──

/** 02의 8.2절: 쇠판 하나와 등받이 벽 한 폭. 앞면이 카메라를 본다 */
const plateAt = ({ x, z }: Readonly<Vec2>): Structure[] => [
  moduleAt('inscriptionPlate', at(x, z), FACE_CAMERA),
  // 쇠판의 뒤, 화면 위쪽
  moduleAt('plainWall', at(x + 0.6, z - 0.6), FACE_CAMERA),
  stump(x - 2.6, z - 3.2, 1.1),
]

export const PLATES = {
  'poi.washPlate': at(396, 784),
  'poi.ledgerPlate': at(118, 310),
  'poi.inspectPlate': at(752, 704),
  'poi.watchPlate': at(628, 296),
} as const

// ── 고개 제단 ──

const WEST_ALTAR = at(228, 228)
const EAST_ALTAR = at(784, 238)

const waveSpots = ({ x, z }: Readonly<Vec2>): Vec2[] =>
  [15, 135, 195, 255].map((degrees) => ({
    x: x + 12 * Math.cos(toRadians(degrees)),
    z: z + 12 * Math.sin(toRadians(degrees)),
  }))
/** 파도가 나오는 자리 넷. 모루에서 12 m, 기둥 사이다 */
export const WEST_WAVE_SPOTS: readonly Vec2[] = waveSpots(WEST_ALTAR)
export const EAST_WAVE_SPOTS: readonly Vec2[] = waveSpots(EAST_ALTAR)

/** 모루 둘레의 첨두 기둥 여섯. 화면 아래쪽은 밑동만 남았다 */
const altarPillars = ({ x, z }: Readonly<Vec2>, degrees: readonly number[]): Structure[] =>
  degrees.map((each) => {
    const spot = at(x + 12 * Math.cos(toRadians(each)), z + 12 * Math.sin(toRadians(each)))
    return each > 80 && each < 190 ? stump(spot.x, spot.z, 1.4) : pillar(spot.x, spot.z)
  })

// ── 굴 ──

const last = <T>(list: readonly T[]): T => list[list.length - 1]
/** 끝 칸의 시렁과 상자. 시렁은 화면 위쪽 벽에 붙고 상자는 그 곁이다 */
const pitProps = (name: PitName): PondProp[] => {
  const { x, z } = last(PITS[name].rooms)
  const { x: doorX, z: doorZ } = PITS[name].rooms[0]
  return [
    prop('rattleRack', `poi.${name}`, x + 2.6, z - 3.4),
    prop('chest', `poi.${name}`, x + 4.6, z + 0.6),
    prop('brazier', `poi.${name}`, x - 1.8, z - 5),
    prop('lamp', `poi.${name}`, doorX - 4, doorZ - 4.6),
  ]
}

const block = (x: number, z: number, facing: number, width: number): Structure => ({
  ...{ kind: 'filler', x, z, facing, width, height: 0.9, depth: 1.1 },
})

/**
 * 칸과 칸 사이의 칸막이. 구덩이 벽의 등에 거푸집의 테가 얹혀 있어 옆 칸의 적이 서로 보거나 쏘지 못한다.
 * 통로만 비운다
 */
function partitions({ center, necks }: PitShape): Structure[] {
  return necks.flatMap(({ x, z, angle }) => {
    const ring = Math.hypot(x - center.x, z - center.z)
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)]
    const along = (away: number, width: number) =>
      block(center.x + away * dx, center.z + away * dz, angle, width)
    const inner = ring - 3.2
    return [
      along(inner - 2, 4),
      along(inner - 6, 4),
      along(ring + 3.2 + 2, 4),
      along(ring + 3.2 + 6, 4),
      // 가운데의 흙벽 너머로 마주 보는 칸을 가린다
      block(center.x + 2.5 * dx, center.z + 2.5 * dz, angle + Math.PI / 2, 4),
    ]
  })
}

/** 가운데 칸들의 부서진 거푸집. 통로를 막지 않게 벽에 붙인다. 첫 칸의 바깥쪽은 입구다 */
function molds({ center, rooms }: PitShape): Structure[] {
  return rooms.slice(1, -1).map(({ x, z }) => {
    const out = Math.atan2(z - center.z, x - center.x)
    const spot = at(x + 5.4 * Math.cos(out), z + 5.4 * Math.sin(out))
    // 화면 아래쪽 벽에는 낮은 돌만 둔다
    const isNear = Math.cos(out - toRadians(135)) > 0.2
    return isNear
      ? stump(spot.x, spot.z, 0.9)
      : { ...moduleAt('moldFrame', spot, out + Math.PI / 2), height: 2 }
  })
}

const RUINS: Readonly<Record<string, readonly Structure[]>> = {
  'poi.washPlate': [
    ...plateAt(PLATES['poi.washPlate']),
    // 둑길을 따라 남은 말뚝. 지도에는 없는 길이다
    stump(382.5, 846, 0.8),
    stump(393.5, 822, 0.8),
    stump(389, 800, 0.8),
    ashAt(at(400, 789), 1.3, 0.6),
  ],
  'poi.ledgerPlate': [
    ...plateAt(PLATES['poi.ledgerPlate']),
    moduleAt('logPile', at(112.5, 304.5), 0.5),
    moduleAt('logPile', at(123.5, 303), 2.6),
    stump(152, 310.5, 0.8),
    stump(138, 317.5, 0.8),
  ],
  'poi.inspectPlate': [
    ...plateAt(PLATES['poi.inspectPlate']),
    moduleAt('slagHeap', at(759.5, 699), 0.6),
    moduleAt('slagHeap', at(745, 698), 2),
    stump(776, 645, 0.8),
    stump(757, 672, 0.8),
  ],
  'poi.watchPlate': [
    ...plateAt(PLATES['poi.watchPlate']),
    ...ruin(634, 288.5, 60, 'SW'),
    stump(617.5, 280, 0.8),
  ],
  'poi.westPassAltar': [
    ...altarPillars(WEST_ALTAR, [155, 175, 216, 236, 276, 310]),
    // 화면 위쪽의 바람막이 담
    ...ruin(224, 205, 8, 'SWBLP'),
    ashAt(at(219, 217), 1.5, 0.5),
    ashAt(at(236, 215), 1.6, 1.4),
    // 숲의 나무가 능선의 돌로 바뀌는 곳
    moduleAt('deadTree', at(206.5, 275), 0.4),
    moduleAt('deadTree', at(222, 258), 1.2),
    moduleAt('logPile', at(201.5, 284), 0.9),
    ...ruin(276, 201, -4, 'SWB'),
    stump(300, 222.5, 1.1),
    ...ruin(352, 199, -12, 'BSW'),
  ],
  'poi.eastPassAltar': [
    ...altarPillars(EAST_ALTAR, [345, 285, 225, 45, 105, 165]),
    ...ruin(779, 214, 4, 'SWBLP'),
    ...ruin(806, 230, 84, 'SW'),
    ashAt(at(790, 224), 1.6, 0.5),
    ashAt(at(776, 222), 1.4, 1.9),
    // 능선의 돌이 쇠찌끼로 바뀌는 곳
    ...ruin(756, 240, 20, 'BS'),
    moduleAt('slagHeap', at(799, 276), 0.6),
    moduleAt('slagHeap', at(786, 290), 2),
    stump(817, 304, 1.1),
  ],
  ...Object.fromEntries(
    Object.entries(PITS).map(([name, shape]) => [
      `poi.${name}`,
      [...partitions(shape), ...molds(shape)],
    ]),
  ),
}

export const OUTER_PROPS: readonly PondProp[] = [
  prop('anvil', 'poi.westPassAltar', WEST_ALTAR.x, WEST_ALTAR.z),
  prop('brazier', 'poi.westPassAltar', 229.5, 218.5),
  prop('brazier', 'poi.westPassAltar', 218.6, 226),
  prop('anvil', 'poi.eastPassAltar', EAST_ALTAR.x, EAST_ALTAR.z),
  prop('brazier', 'poi.eastPassAltar', 785.5, 228.5),
  prop('brazier', 'poi.eastPassAltar', 793.5, 236.5),
  ...(Object.keys(PITS) as PitName[]).flatMap(pitProps),
]

// ── POI ──

const WOOD = { region: 'region.charWood', district: 'district.stoke', main: false } as const
const MIRE = { region: 'region.slagFlat', district: 'district.mire', main: false } as const
const STEP = { region: 'region.coldRidge', district: 'district.step', main: false } as const
const LEEWARD = { region: 'region.coldRidge', district: 'district.leeward', main: false } as const

type PlateId = keyof typeof PLATES
const plate = (id: PlateId, where: Omit<PoiDef, 'id' | 'kind' | 'at' | 'facing' | 'template'>) => ({
  poi: { id, kind: 'inscription' as const, ...where, at: PLATES[id] },
  radius: 4,
  stand: at(PLATES[id].x - 1.2, PLATES[id].z + 1.2),
})

/**
 * 굴 하나. 템플릿은 가운데의 흙벽만 고른다. 반경 24 m를 고르면 벽까지 닦인다. 서는 자리는 시렁 앞이다
 */
const pit = (
  name: PitName,
  where: Omit<PoiDef, 'id' | 'kind' | 'at' | 'facing' | 'template' | 'wave'>,
): Place => {
  const { center, rooms } = PITS[name]
  const end = last(rooms)
  return {
    poi: { id: `poi.${name}`, kind: 'moldPit', ...where, at: center, wave: `wave.${name}` },
    radius: 1,
    stand: at(end.x + 1, end.z - 1),
    spawns: rooms.map((each, i) => ({
      ...{ x: each.x, z: each.z, size: 'small' as const },
      ...(i === rooms.length - 1 && where.elite && { elite: true as const }),
    })),
  }
}

const PLACES: readonly Place[] = [
  plate('poi.washPlate', {
    region: 'region.pondVillage',
    district: 'district.sluice',
    main: false,
  }),
  plate('poi.ledgerPlate', WOOD),
  plate('poi.inspectPlate', MIRE),
  plate('poi.watchPlate', STEP),
  {
    poi: {
      ...{ id: 'poi.westPassAltar', kind: 'anvilAltar', ...LEEWARD, at: WEST_ALTAR },
      ...{ gives: 'skill.runnerHook', wave: 'wave.westPassAltar' },
    },
    radius: 14,
    stand: at(226.6, 229.4),
  },
  {
    poi: {
      ...{ id: 'poi.eastPassAltar', kind: 'anvilAltar', ...STEP, at: EAST_ALTAR },
      ...{ gives: 'skill.echoStake', wave: 'wave.eastPassAltar' },
    },
    radius: 14,
    stand: at(782.6, 239.4),
  },
  pit('nearPit', {
    ...{ region: 'region.greatFoundry', district: 'district.stoke', main: false },
    elite: { enemy: 'enemy.lidbearer', mod: 'elite.pulling' },
  }),
  pit('charPit', {
    ...{ ...WOOD, behind: 'bank.charWood' },
    elite: { enemy: 'enemy.lunger', mod: 'elite.echoing' },
  }),
  // 주인인 덩이쇠에는 수식이 없다
  pit('slagPit', { ...MIRE, behind: 'bank.slagFlat' }),
  pit('ridgePit', {
    ...{ ...LEEWARD, behind: 'bank.coldRidge' },
    elite: { enemy: 'enemy.lump', mod: 'elite.plated' },
  }),
]

export const OUTER_POIS: readonly PoiDef[] = poisOf(PLACES)
export const OUTER_TEMPLATES: Readonly<Record<string, TemplateDef>> = templatesOf(
  PLACES,
  RUINS,
  OUTER_PROPS,
)
export const OUTER_USABLES: readonly UsableDef[] = [
  ...usablesOf(PLACES, OUTER_PROPS),
  ...Object.entries(PLATES).map(
    ([poi, { x, z }]): UsableDef => ({
      ...{ kind: 'plate', poi: poi as PlateId, x, z, radius: 0.5 },
    }),
  ),
]

/** 흩뿌린 나무와 돌을 두지 않는 자리 */
export const OUTER_GLADES: readonly (Vec2 & { radius: number })[] = Object.values(PITS).map(
  ({ center }) => ({ ...center, radius: 27 }),
)

const line = (...points: readonly (readonly [x: number, z: number])[]): Vec2[] =>
  points.map(([x, z]) => ({ x, z }))

/** 02의 2.4절. 바깥 둘레길의 지역 사이 두 토막과 둘레길 굴의 샛길. 길의 순번이 밀리지 않게 배치의 맨 끝에 더한다 */
export const OUTER_ROADS: readonly RoadDef[] = [
  {
    ...{ kind: 'outerRing', width: 6 },
    points: line([188, 290], [212, 252], [262, 212], [330, 214], [404, 196]),
  },
  {
    ...{ kind: 'outerRing', width: 6 },
    points: line([730, 240], [770, 256], [804, 300], [816, 340]),
  },
  { kind: 'sidePath', width: 4, points: line([404, 575], [386, 585]) },
]
