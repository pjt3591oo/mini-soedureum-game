// 주조 도시의 건물. 길의 화면 위쪽 가장자리를 따라 공장의 벽, 용광로, 굴뚝을 늘어세우고 아래쪽에는 무릎 높이의
// 것만 둔다. 줄은 길의 꼭짓점에서 셈해 놓으므로 길을 옮기면 따라간다. 큰길과 성벽은 손으로 놓는다.
import { hash } from '../../../shared/hash.ts'
import { toRadians } from '../../../shared/math.ts'
import type { Vec2 } from '../../../shared/types.ts'
import type { Point } from '../landStrips.ts'
import { FACE_CAMERA } from '../pondPlaces.ts'
import { ashAt, moduleAt, type Structure } from '../structures.ts'
import {
  AVENUE,
  BREACH,
  CHANNEL,
  CITY_GATE,
  CRANE_YARD,
  FURNACE_ROW,
  foundryLand,
  HALL_YARD,
  PARADE,
  PLAZAS,
  RAMPART,
} from './greatFoundryTerrain.ts'

type Kind = Parameters<typeof moduleAt>[0]
type Piece = readonly [kind: Kind, state?: string]

const put = (kind: Kind, x: number, z: number, degrees = 45, state?: string): Structure => ({
  ...moduleAt(kind, { x, z }, toRadians(degrees)),
  ...(state && { state }),
})
const still = () => 0
/** 화면 위쪽(북동쪽)으로 얼마나 향하는가 −1~1 */
const upward = (nx: number, nz: number) => (nx - nz) / Math.SQRT2

/** 구조물의 앞면이 걷는 땅에 닿지도 너무 물러나지도 않는가. 굽은 모퉁이에서는 비운다 */
function fits({ x, z, facing, width, depth }: Structure): boolean {
  const [cos, sin] = [Math.cos(facing), Math.sin(facing)]
  const lands = [-1, 0, 1].map((side) => {
    const [dx, dz] = [(side * width) / 2, depth / 2]
    return foundryLand(x + dx * cos - dz * sin, z + dx * sin + dz * cos, still)
  })
  return Math.max(...lands) < -0.5 && Math.min(...lands) > -5
}

interface Row {
  half: number
  points: readonly Point[]
  /** 화면 위쪽에 차례로 세우는 것 */
  tall: readonly Piece[]
  /** 화면 아래쪽에 드문드문 놓는 낮은 것 */
  low?: readonly Piece[]
}

/** 길의 양옆에 건물을 늘어세운다 */
function rows({ half, points, tall, low = LOW }: Row): Structure[] {
  let turn = 0
  return points.slice(1).flatMap(([toX, toZ], i) => {
    const [fromX, fromZ] = points[i]
    const long = Math.hypot(toX - fromX, toZ - fromZ)
    const [dx, dz] = [(toX - fromX) / long, (toZ - fromZ) / long]
    return [1, -1].flatMap((side) => {
      const [nx, nz] = [side * dz, -side * dx]
      const up = upward(nx, nz)
      const pieces = up > -0.35 ? tall : low
      const placed: Structure[] = []
      for (let along = 2; along < long; ) {
        const [kind, state] = pieces[turn++ % pieces.length]
        const each = put(kind, 0, 0, 0, state)
        const away = half + 1.7 + each.depth / 2
        const spot = along + each.width / 2
        const made: Structure = {
          ...each,
          x: fromX + dx * spot + nx * away,
          z: fromZ + dz * spot + nz * away,
          // 앞면이 길을 본다
          facing: Math.atan2(nz, nx) + Math.PI / 2,
        }
        if (fits(made)) placed.push(made)
        along += each.width + (up > -0.35 ? 0.3 : 5 + (hash(turn, i) % 5))
      }
      return placed
    })
  })
}

const LOW: readonly Piece[] = [
  ['slagHeap'],
  ['moldRow'],
  ['castCurb'],
  ['gableRubble'],
  ['castCurb'],
]
const HALLS: readonly Piece[] = [
  ...([
    ['moldHall'],
    ['castWall', 'mold'],
    ['castPillar', 'brick'],
    ['castWall', 'brick'],
    ['chimney'],
    ['moldHall', 'fallen'],
    ['castWall', 'pipe'],
  ] as const),
  ...([['castPillar', 'iron'], ['brokenWallEnd'], ['slagHeap'], ['castWall', 'panel']] as const),
]
const FURNACES: readonly Piece[] = [
  ...([
    ['blastFurnace'],
    ['castWall', 'pipe'],
    ['chimney'],
    ['castWall', 'brick'],
    ['blastFurnace', 'lit'],
  ] as const),
  ...([
    ['castPillar', 'iron'],
    ['castWall', 'panel'],
    ['moldHall', 'fallen'],
    ['slagHeap'],
  ] as const),
]
const WORKS: readonly Piece[] = [
  ...([
    ['castWall', 'panel'],
    ['castPillar', 'iron'],
    ['moldHall'],
    ['slagHeap'],
    ['castWall', 'pipe'],
  ] as const),
  ...([['chimney', 'lit'], ['castWall', 'brick'], ['brokenWallEnd'], ['blastFurnace']] as const),
]
const BANKS: readonly Piece[] = [
  ...([
    ['castWall', 'pipe'],
    ['castWall', 'brick'],
    ['castPillar', 'brick'],
    ['slagHeap'],
  ] as const),
  ...([['moldHall', 'fallen'], ['castCurb'], ['chimney'], ['castWall', 'panel']] as const),
]

const STREETS: readonly Row[] = [
  {
    ...{ half: 15, tall: HALLS },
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
        [296, 880],
      ] as const),
    ],
  },
  { half: 16, points: FURNACE_ROW, tall: FURNACES },
  {
    ...{ half: 18, tall: WORKS },
    points: [
      [800, 262],
      [842, 335],
      [850, 420],
      [830, 505],
    ],
  },
  { half: 16, points: CHANNEL, tall: BANKS },
  { half: AVENUE.half, points: [AVENUE.from, AVENUE.to], tall: HALLS },
  // 샛길
  {
    ...{ half: 13, tall: WORKS },
    points: [
      [420, 205],
      [404, 300],
      [430, 402],
    ],
  },
  {
    ...{ half: 12, tall: BANKS },
    points: [
      [630, 556],
      [700, 640],
      [782, 758],
    ],
  },
  {
    ...{ half: 12, tall: BANKS },
    points: [
      [512, 712],
      [546, 782],
      [616, 850],
    ],
  },
  {
    ...{ half: 13, tall: HALLS },
    points: [
      [268, 622],
      [336, 612],
      [394, 578],
    ],
  },
  {
    ...{ half: 16, tall: WORKS },
    points: [
      [712, 520],
      [790, 512],
    ],
  },
  {
    ...{ half: 15, tall: FURNACES },
    points: [
      [512, 290],
      [512, 192],
    ],
  },
]

const PLAZA_WALLS = [HALLS, FURNACES, WORKS]

/** 둥근 마당의 화면 위쪽 둘레 */
function round(
  { x, z }: Readonly<Vec2>,
  radius: number,
  [from, to]: readonly [number, number],
  pieces: readonly Piece[],
): Structure[] {
  const placed: Structure[] = []
  let turn = 0
  for (let angle = toRadians(from); angle < toRadians(to); ) {
    const [kind, state] = pieces[turn++ % pieces.length]
    const each = put(kind, 0, 0, 0, state)
    const away = radius + 1.7 + each.depth / 2
    const step = (each.width + 0.4) / away
    const middle = angle + step / 2
    const made = {
      ...{ ...each, facing: middle + Math.PI / 2 },
      ...{ x: x + away * Math.cos(middle), z: z + away * Math.sin(middle) },
    }
    if (fits(made)) placed.push(made)
    angle += step
  }
  return placed
}

// ── 바깥 성벽 ──

function rampart(): Structure[] {
  const [gate, breach] = [CITY_GATE.z, BREACH.z]
  const run = (from: number, to: number): Structure[] => {
    const count = Math.max(1, Math.round((to - from) / 5.8))
    const step = (to - from) / count
    return Array.from({ length: count }, (_, i) =>
      put('rampart', RAMPART.x, from + step * (i + 0.5), 90, i % 5 === 3 ? 'scarred' : 'whole'),
    )
  }
  return [
    ...[RAMPART.from + 3, gate - 11, gate + 11, RAMPART.to - 3].map((z) =>
      put('rampartTower', RAMPART.x, z, 90),
    ),
    put('outerGate', CITY_GATE.x, gate, 90),
    ...run(RAMPART.from + 6, gate - 14),
    ...run(gate + 14, breach - 12),
    ...run(breach + 12, RAMPART.to - 6),
    // 무너진 틈의 양쪽 이빨
    put('brokenWallEnd', RAMPART.x, breach - 10.9, 90),
    put('brokenWallEnd', RAMPART.x, breach + 10.9, 270),
  ]
}

// ── 의장대의 큰길 ──

const [startX, startZ] = AVENUE.from
/** 큰길의 `along` m 앞, 오른쪽으로 `side` m */
const onAvenue = (along: number, side: number): Vec2 => ({
  x: startX + (along + side) / Math.SQRT2,
  z: startZ + (side - along) / Math.SQRT2,
})
const AVENUE_LONG = Math.hypot(AVENUE.to[0] - startX, AVENUE.to[1] - startZ)

function avenue(): Structure[] {
  const placed: Structure[] = []
  for (let along = 44, i = 0; along < AVENUE_LONG - 18; along += 15, i++) {
    for (const side of [-1, 1]) {
      const spot = onAvenue(along, side * 18.4)
      // 열에 하나는 쓰러지고 밑동만 남았다
      const isBroken = (i * 2 + (side + 1) / 2) % 7 === 3
      placed.push({
        ...moduleAt('guardStatue', spot, FACE_CAMERA),
        state: isBroken ? 'broken' : 'whole',
      })
      const between = onAvenue(along + 7.5, side * 19)
      if (i % 2 === 0) placed.push(moduleAt('brazier', between, FACE_CAMERA))
      else placed.push(moduleAt('banner', between, FACE_CAMERA))
    }
  }
  return placed
}

// ── 싸움터 안에 흩어진 것 ──

const SCATTERED: readonly Structure[] = [
  // 성벽 앞. 부서진 공성 장비
  put('trebuchet', 214, 372, 10, 'broken'),
  put('siegeCart', 186, 384, 30),
  put('siegeCart', 144, 390, 160),
  put('palisade', 176, 398, 62),
  put('palisade', 170, 412, 40),
  put('palisade', 122, 392, 30),
  put('palisade', 206, 408, 80),
  put('armsRack', 132, 384, 40),
  put('gableRubble', 224, 404, 50),
  put('gableRubble', 226, 384, 100),
  ashAt({ x: 192, z: 412 }, 2, 0.4),
  ashAt({ x: 152, z: 420 }, 1.7, 1.6),
  // 거푸집 공장
  put('moldRow', 300, 384, 82),
  put('moldRow', 292, 396, 82),
  put('moldFrame', 306, 432, 70),
  put('moldFrame', 280, 450, 100),
  put('crucible', 290, 470, 0, 'cold'),
  put('chainHoist', 256, 502, 45),
  put('moldRow', 246, 536, 130),
  put('moldFrame', 238, 520, 30),
  put('moldRow', 236, 598, 45),
  put('crucible', 262, 606, 0, 'hot'),
  put('moldFrame', 262, 632, 20),
  put('chainHoist', 224, 640, 40),
  put('moldRow', 226, 700, 65),
  put('moldFrame', 236, 726, 110),
  put('crucible', 206, 748, 0, 'cold'),
  put('moldRow', 218, 802, 62),
  put('moldFrame', 244, 826, 50),
  // 용광로의 줄. 식은 바가지와 굳은 못
  put('castLadle', 368, 218, 20),
  put('meltVat', 466, 191, 0, 'cold'),
  put('crucible', 556, 184, 0, 'hot'),
  put('castLadle', 666, 201, 50),
  put('meltVat', 736, 242, 0, 'hot'),
  put('moldRow', 344, 236, 150),
  put('moldRow', 590, 200, 0),
  put('moldFrame', 500, 250, 80),
  put('moldFrame', 524, 230, 10),
  // 기중기 마당
  put('gantryCrane', 806, 238, 25),
  put('gantryCrane', 776, 262, 45),
  put('gantryCrane', 838, 370, 15),
  put('gantryCrane', 858, 410, 100),
  put('cargoHeap', 822, 262, 20),
  put('moldRow', 790, 284, 30),
  put('castLadle', 822, 322, 40),
  put('chainHoist', 830, 392, 20),
  put('meltVat', 838, 447, 0, 'cold'),
  put('crucible', 822, 478, 0, 'hot'),
  put('moldRow', 758, 512, 0),
  // 큰 물길. 막힌 바가지와 부서진 관
  put('castLadle', 853, 572, 20),
  put('oilPipe', 880, 622, 70),
  put('crucible', 846, 668, 0, 'cold'),
  put('castLadle', 763, 779, 60),
  put('oilPipe', 710, 786, 150),
  put('meltVat', 656, 815, 0, 'cold'),
  put('oilPipe', 590, 866, 160),
  put('castLadle', 503, 881, 10),
  put('crucible', 421, 893, 0, 'cold'),
  put('moldFrame', 548, 776, 60),
  put('moldRow', 698, 642, 55),
  put('moldFrame', 738, 694, 40),
]

/** 바닥에 흐르다 굳은 쇳물. 막지 않는다 */
const RUNS: readonly Structure[] = CHANNEL.slice(1).flatMap(([toX, toZ], i) => {
  const [fromX, fromZ] = CHANNEL[i]
  const long = Math.hypot(toX - fromX, toZ - fromZ)
  const facing = Math.atan2(toZ - fromZ, toX - fromX)
  return Array.from({ length: Math.floor(long / 3.9) }, (_, k): Structure => {
    const t = ((k + 0.5) * 3.9) / long
    const isHot = (k + i * 3) % 9 < 2
    return {
      ...moduleAt(
        'meltRun',
        { x: fromX + (toX - fromX) * t, z: fromZ + (toZ - fromZ) * t },
        facing,
      ),
      state: isHot ? 'hot' : 'cool',
    }
  })
})

export const CITY_STRUCTURES: readonly Structure[] = [
  ...rampart(),
  ...avenue(),
  ...STREETS.flatMap(rows),
  ...round(CRANE_YARD, CRANE_YARD.radius, [-135, 40], WORKS),
  ...round(HALL_YARD, HALL_YARD.radius, [-110, 30], HALLS),
  ...round(PARADE, PARADE.radius, [-120, -70], HALLS),
  ...PLAZAS.flatMap((each, i) => round(each, each.radius, [-150, 55], PLAZA_WALLS[i % 3])),
  ...SCATTERED,
  ...RUNS,
]
