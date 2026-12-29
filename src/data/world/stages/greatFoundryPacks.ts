// 주조 도시의 무리. 길을 따라 30 m쯤마다 한 떼가 서고 넓은 마당에는 둘씩 선다. 옛 안뜰과 둘레길의 무리는 그대로 둔다.
import type { EliteId, EnemyId, Medium, PoiId } from '../../../shared/ids.ts'
import type { CastId } from '../casts.ts'
import type { Point } from '../landStrips.ts'
import type { Structure } from '../structures.ts'
import { VALLEY_LAYOUT } from '../valleyLayout.ts'
import { FOUNDRY_CENTER } from '../valleyTerrain.ts'
import type { HandPackDef } from '../worldDef.ts'
import { CITY_STRUCTURES } from './greatFoundryCity.ts'
import { PLACE_STRUCTURES } from './greatFoundryPlaces.ts'
import {
  AVENUE,
  CHANNEL,
  FURNACE_ROW,
  foundryLand,
  GATE_TOWN,
  PLAZAS,
} from './greatFoundryTerrain.ts'
import { horde } from './horde.ts'

/** 옛 대주조당의 원에 들던 무리. 둘레길 굴의 것은 뺀다 */
const OLD_REACH = 195
export const OLD_PACKS: readonly HandPackDef[] = (VALLEY_LAYOUT.handPacks ?? []).filter(
  ({ at, poi }) =>
    Math.hypot(at.x - FOUNDRY_CENTER.x, at.z - FOUNDRY_CENTER.z) <= OLD_REACH &&
    poi !== 'poi.nearPit' &&
    !(at.x < 408 && at.z > 560 && at.z < 606),
)

const OIL: readonly Medium[] = ['oil', 'ash', 'oil', 'ash', 'water']
const ASH: readonly Medium[] = ['ash', 'oil', 'ash', 'water', 'ash']

interface March {
  points: readonly Point[]
  casts: readonly CastId[]
  /** 무리 사이(m) */
  every: number
  /** 첫 무리까지(m) */
  from?: number
  /** 길의 가운데에서 옆으로 벗어난 거리. 차례로 돌려 쓴다(m) */
  sides?: readonly number[]
}

const LEADS: Readonly<Partial<Record<CastId, readonly EnemyId[]>>> = {
  ranks: ['enemy.castGuard', 'enemy.castGuard'],
  hammers: ['enemy.sledger', 'enemy.castGuard'],
  gantry: ['enemy.craneHook', 'enemy.castGuard'],
  molds: ['enemy.moldMaw', 'enemy.moldMaw'],
  foundrySparks: ['enemy.castGuard', 'enemy.moldMaw'],
}
const ELITES: readonly EliteId[] = [
  'elite.plated',
  'elite.echoing',
  'elite.pulling',
  'elite.chilling',
]
const SPREAD = 6.4

const CROWDS: readonly CastId[] = ['ranks', 'gantry', 'hammers', 'molds', 'foundrySparks']

const MARCHES: readonly March[] = [
  // 싸움터마다 둘에서 넷이 둘러선다
  ...PLAZAS.map(
    ({ x, z, radius }, i): March => ({
      ...{ every: 23, from: 0, sides: [0] },
      casts: [CROWDS[i % CROWDS.length], CROWDS[(i + 2) % CROWDS.length]],
      points: [0, 90, 180, 270].map((turn): Point => {
        const angle = ((turn + 20 * i) * Math.PI) / 180
        return [x + (radius - 14) * Math.cos(angle), z + (radius - 14) * Math.sin(angle)]
      }),
    }),
  ),
  // 성벽 앞의 싸움터
  {
    ...{ every: 27, from: 0, casts: ['ranks', 'hammers', 'foundrySparks'], sides: [0] },
    points: [
      [140, 402],
      [204, 394],
    ],
  },
  {
    ...{ every: 25, from: 2, casts: ['hammers', 'ranks'], sides: [0] },
    points: [
      [150, 430],
      [106, 456],
    ],
  },
  // 거푸집 공장
  {
    ...{ every: 29, from: 34, casts: ['molds', 'ranks', 'gantry', 'molds', 'foundrySparks'] },
    points: [
      ...([
        [290, 350],
        [302, 420],
        [272, 500],
        [212, 562],
        [268, 622],
        [206, 655],
      ] as const),
      ...([
        [240, 705],
        [206, 770],
        [238, 835],
        [272, 862],
      ] as const),
    ],
  },
  // 틈으로 들어온 쪽과 서쪽 길목
  {
    every: 27,
    from: 12,
    casts: ['foundrySparks'],
    points: [
      [262, 416],
      [288, 420],
    ],
    sides: [0],
  },
  {
    every: 27,
    from: 16,
    casts: ['gantry'],
    points: [
      [272, 500],
      [308, 509],
    ],
    sides: [0],
  },
  {
    ...{ every: 29, from: 30, casts: ['hammers', 'gantry', 'ranks'], sides: [0] },
    points: [
      [268, 622],
      [336, 612],
      [384, 584],
    ],
  },
  // 의장대. 큰길의 양옆에 두 줄로 마주 섰다
  {
    ...{ every: 31, from: 46, casts: ['ranks', 'ranks', 'hammers'], sides: [-10] },
    points: [AVENUE.from, AVENUE.to],
  },
  {
    ...{ every: 31, from: 58, casts: ['ranks', 'foundrySparks', 'ranks'], sides: [10] },
    points: [AVENUE.from, AVENUE.to],
  },
  {
    every: 26,
    from: 0,
    casts: ['ranks', 'hammers'],
    points: [
      [284, 898],
      [314, 894],
    ],
    sides: [0],
  },
  // 용광로의 줄
  {
    ...{ every: 30, from: 42, casts: ['foundrySparks', 'gantry', 'ranks', 'molds', 'hammers'] },
    points: FURNACE_ROW,
  },
  {
    every: 29,
    from: 26,
    casts: ['ranks', 'gantry'],
    points: [
      [512, 192],
      [510, 296],
    ],
    sides: [0],
  },
  {
    ...{ every: 29, from: 34, casts: ['molds', 'hammers', 'foundrySparks'], sides: [0] },
    points: [
      [420, 205],
      [404, 300],
      [430, 398],
    ],
  },
  // 기중기 마당
  {
    every: 28,
    from: 0,
    casts: ['gantry', 'hammers'],
    points: [
      [776, 288],
      [832, 276],
    ],
    sides: [0],
  },
  {
    ...{ every: 28, from: 46, casts: ['gantry', 'ranks', 'gantry', 'molds'], sides: [-9, 9] },
    points: [
      [800, 262],
      [842, 335],
      [850, 420],
      [830, 505],
    ],
  },
  {
    every: 28,
    from: 34,
    casts: ['gantry', 'molds'],
    points: [
      [842, 335],
      [908, 300],
    ],
    sides: [0],
  },
  {
    ...{ every: 29, from: 34, casts: ['foundrySparks', 'ranks', 'hammers'], sides: [0] },
    points: [
      [712, 520],
      [790, 512],
      [830, 505],
    ],
  },
  // 큰 물길
  {
    ...{ every: 30, from: 26, casts: ['molds', 'foundrySparks', 'gantry', 'hammers', 'ranks'] },
    points: CHANNEL,
  },
  {
    ...{ every: 29, from: 34, casts: ['molds', 'hammers', 'gantry'], sides: [0] },
    points: [
      [850, 692],
      [916, 732],
    ],
  },
  {
    ...{ every: 29, from: 36, casts: ['ranks', 'molds', 'foundrySparks'], sides: [0] },
    points: [
      [512, 712],
      [546, 782],
      [616, 850],
    ],
  },
  {
    ...{ every: 29, from: 30, casts: ['gantry', 'hammers', 'molds', 'ranks'], sides: [0] },
    points: [
      [630, 556],
      [700, 640],
      [782, 758],
    ],
  },
]

/** 새 무리끼리의 가운데가 이보다 가까우면 뒤의 것을 뺀다(m) */
const APART = 19
/** 마을의 둘레와 쐐기문 종의 앞마당은 비운다 */
const QUIET = [
  { ...GATE_TOWN, radius: 50 },
  { x: 512, z: 652, radius: 48 },
  { x: 288, z: 346, radius: 22 },
  { x: 302, z: 874, radius: 17 },
  { x: 800, z: 270, radius: 17 },
]

function spotsOn({ points, every, from = 20, sides = [-6, 5, 0] }: March): [number, number][] {
  const spots: [number, number][] = []
  let next = from
  let passed = 0
  points.slice(1).forEach(([toX, toZ], i) => {
    const [fromX, fromZ] = points[i]
    const long = Math.hypot(toX - fromX, toZ - fromZ)
    const [dx, dz] = [(toX - fromX) / long, (toZ - fromZ) / long]
    for (; next <= passed + long; next += every) {
      const along = next - passed
      const side = sides[spots.length % sides.length]
      spots.push([fromX + dx * along - dz * side, fromZ + dz * along + dx * side])
    }
    passed += long
  })
  return spots
}

/** 밟고 지나는 것. 나머지는 비켜 선다 */
const FLAT: ReadonlySet<Structure['kind']> = new Set(['meltRun', 'ashDrift', 'folkMat'])
const SOLIDS = [...CITY_STRUCTURES, ...PLACE_STRUCTURES].filter(({ kind }) => !FLAT.has(kind))
/** 구조물과 가장자리에서 이만큼 떨어져 선다(m) */
const CLEAR = { solid: 1, edge: 1.9 }
const still = () => 0

/** 떼 하나가 온전히 설 자리인가 */
function isOpen({ at, members }: HandPackDef): boolean {
  const near = SOLIDS.filter(
    ({ x, z, width }) => Math.hypot(x - at.x, z - at.z) < SPREAD + width / 2 + 4,
  )
  return members.every(({ dx, dz }) => {
    const [x, z] = [at.x + dx, at.z + dz]
    if (foundryLand(x, z, still) < CLEAR.edge) return false
    return near.every((each) => {
      const [cos, sin] = [Math.cos(each.facing), Math.sin(each.facing)]
      const [outX, outZ] = [x - each.x, z - each.z]
      const across = Math.abs(outX * cos + outZ * sin) - each.width / 2
      const deep = Math.abs(outZ * cos - outX * sin) - each.depth / 2
      return Math.max(across, deep) > CLEAR.solid
    })
  })
}

/** 막혔으면 둘레의 가까운 자리부터 옮겨 본다 */
const SHIFTS: readonly Point[] = [
  [0, 0],
  ...[3, 6, 9].flatMap((away) =>
    Array.from({ length: 8 }, (_, i): Point => {
      const angle = (i * Math.PI) / 4
      return [away * Math.cos(angle), away * Math.sin(angle)]
    }),
  ),
]

const COUNTS = [22, 18, 24, 20, 26, 19]

/** 샛길 끝의 상자를 지키는 떼. 모두 정예가 이끈다 */
const CAMPS: readonly { poi: PoiId; at: Point; cast: CastId; count: number }[] = [
  { poi: 'poi.foundrySiegeCamp', at: [112, 446], cast: 'hammers', count: 24 },
  { poi: 'poi.foundryCraneCamp', at: [904, 302], cast: 'gantry', count: 24 },
  { poi: 'poi.foundryChannelCamp', at: [916, 746], cast: 'molds', count: 25 },
]
/** 야영지 둘레에서 떼가 온전히 설 첫 자리 */
const CAMP_PACKS: readonly HandPackDef[] = CAMPS.map(({ poi, at: [x, z], cast, count }, i) => {
  const made = horde(`pack.foundryCamp${i + 1}`, [x, z], {
    ...{ poi, cast, count, spread: SPREAD, mediums: i % 2 ? OIL : ASH },
    ...{ whole: LEADS[cast], elite: ELITES[i] },
  })
  const spots = SHIFTS.map(([dx, dz]) => ({ x: Math.round(x + dx), z: Math.round(z + dz) }))
  const at = spots.find((each) => isOpen({ ...made, at: each }))
  if (!at) throw new Error(`${poi}의 떼가 설 자리가 없다`)
  return { ...made, at }
})

function march(): HandPackDef[] {
  const placed: HandPackDef[] = []
  const isFree = (x: number, z: number) =>
    [...OLD_PACKS, ...CAMP_PACKS, ...placed].every(
      ({ at }) => Math.hypot(at.x - x, at.z - z) >= APART,
    ) && QUIET.every((each) => Math.hypot(each.x - x, each.z - z) >= each.radius)
  for (const each of MARCHES) {
    spotsOn(each).forEach(([x, z], i) => {
      const index = placed.length
      const cast = each.casts[i % each.casts.length]
      const made = horde(`pack.foundry${index + 1}`, [x, z], {
        ...{ cast, count: COUNTS[index % COUNTS.length], spread: SPREAD },
        mediums: index % 2 ? OIL : ASH,
        whole: LEADS[cast],
        // 셋에 하나는 정예가 이끈다
        ...(index % 3 === 1 && { elite: ELITES[((index - 1) / 3) % ELITES.length] }),
      })
      for (const [dx, dz] of SHIFTS) {
        const at = { x: Math.round(x + dx), z: Math.round(z + dz) }
        if (!isFree(at.x, at.z) || !isOpen({ ...made, at })) continue
        placed.push({ ...made, at })
        break
      }
    })
  }
  return placed
}
export const CITY_PACKS: readonly HandPackDef[] = [...march(), ...CAMP_PACKS]
