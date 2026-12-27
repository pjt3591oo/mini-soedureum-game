// 가라앉은 거리의 지도(02의 19절). 손으로 정한 네모 바닥에서 막힌 덩이와 변의 집을 셈해 낸다.
// 적는 좌표 (u, v)는 지도의 북서 귀에서 잰 m이고 2 m 눈금이다. 북쪽이 v 0이다.
// 카메라는 남서에서 북동을 본다. 2 m가 넘는 집은 바닥의 북쪽과 동쪽 변에만 서고, 남쪽과 서쪽 변에는 낮은 지붕과 둔덕만 놓는다.
import { hash } from '../../shared/hash.ts'
import type { Vec2 } from '../../shared/types.ts'
import type {
  StreetFloor,
  StreetLook,
  StreetMap,
  StreetQuarter,
  StreetSolid,
  StreetSpot,
} from './streetTypes.ts'
import { moduleAt, type Structure } from './structures.ts'

const CENTER: Vec2 = { x: 512, z: 512 }
const WIDTH = 240
const DEPTH = 200
const LEFT = CENTER.x - WIDTH / 2
const TOP = CENTER.z - DEPTH / 2
/** 지도 좌표를 월드 좌표로 */
export const streetAt = (u: number, v: number): Vec2 => ({ x: LEFT + u, z: TOP + v })

type Row = readonly [string, StreetLook, StreetQuarter, number, number, number, number]
/** 이름, 바닥, 구역, 서, 북, 동, 남 */
const FLOORS: readonly Row[] = [
  // ── 어귀: 계단을 내려서면 큰길이 동쪽으로 뻗는다 ──
  ['gatePlaza', 'plaza', 'gate', 8, 158, 38, 190],
  ['gateRoad', 'road', 'gate', 38, 168, 104, 178],
  ['midRoad', 'road', 'gate', 94, 116, 104, 168],
  ['westLane', 'lane', 'gate', 18, 110, 24, 158],
  ['wellLane', 'lane', 'gate', 24, 132, 70, 138],
  ['plateCourt', 'court', 'gate', 60, 122, 84, 146],
  ['plateLane', 'lane', 'gate', 68, 146, 74, 168],
  ['ashLane', 'lane', 'gate', 56, 178, 62, 186],
  ['ashCourt', 'court', 'gate', 50, 186, 70, 198],
  // ── 대장장이 골목 ──
  ['smithPlaza', 'plaza', 'smith', 12, 72, 44, 110],
  ['smithLane', 'lane', 'smith', 44, 88, 84, 94],
  ['forgeLane', 'lane', 'smith', 26, 40, 32, 72],
  ['forgeCourt', 'court', 'smith', 14, 14, 46, 40],
  ['roofLane', 'lane', 'smith', 46, 22, 92, 28],
  ['chainLane', 'lane', 'smith', 62, 28, 68, 88],
  ['moldAlley', 'lane', 'smith', 68, 52, 78, 58],
  ['moldCourt', 'court', 'smith', 78, 46, 92, 64],
  // ── 장터 ──
  ['market', 'plaza', 'market', 84, 80, 126, 116],
  ['bakerLane', 'lane', 'market', 100, 40, 106, 80],
  ['bakerCourt', 'court', 'market', 92, 14, 122, 40],
  ['cooperLane', 'lane', 'market', 106, 56, 134, 62],
  ['cooperCourt', 'court', 'market', 134, 40, 150, 66],
  ['eastRoad', 'road', 'market', 126, 92, 186, 102],
  ['belfryRoad', 'road', 'belfry', 176, 52, 186, 92],
  // ── 종루 마당 ──
  ['belfryYard', 'belfry', 'belfry', 156, 6, 222, 52],
  // ── 물 없는 수로 ──
  ['canalNorth', 'canal', 'canal', 138, 102, 148, 186],
  ['canalSouth', 'canal', 'canal', 148, 176, 226, 186],
  ['bridgeLane', 'lane', 'canal', 104, 150, 138, 156],
  ['dyerLane', 'lane', 'canal', 148, 130, 176, 136],
  ['dyerCourt', 'court', 'canal', 176, 120, 206, 148],
  ['sluiceLane', 'lane', 'canal', 188, 148, 194, 176],
  ['wallLane', 'lane', 'canal', 198, 84, 204, 120],
  ['wallAlley', 'lane', 'canal', 186, 78, 212, 84],
  ['wallCourt', 'court', 'canal', 212, 64, 232, 94],
  ['sumpCourt', 'court', 'canal', 214, 158, 232, 176],
  ['boatCourt', 'court', 'canal', 114, 176, 138, 192],
  ['netCourt', 'court', 'canal', 156, 154, 178, 168],
  ['netLane', 'lane', 'canal', 160, 136, 166, 154],
  ['netGap', 'lane', 'canal', 148, 158, 156, 164],
]

const floorOf = ([id, look, quarter, u0, v0, u1, v1]: Row): StreetFloor => ({
  ...{ id, look, quarter, ...streetAt((u0 + u1) / 2, (v0 + v1) / 2) },
  ...{ halfX: (u1 - u0) / 2, halfZ: (v1 - v0) / 2 },
})

// ── 격자 ──

const CELL = 2
/** 지도 밖으로 두르는 벽의 칸 수 */
const RIM = 4
const COLUMNS = WIDTH / CELL
const ROWS = DEPTH / CELL
const cells: (Row | null)[] = Array.from({ length: COLUMNS * ROWS }, () => null)
for (const row of FLOORS) {
  const [, , , u0, v0, u1, v1] = row
  for (let j = v0 / CELL; j < v1 / CELL; j++) {
    for (let i = u0 / CELL; i < u1 / CELL; i++) cells[j * COLUMNS + i] ??= row
  }
}
const floorAt = (i: number, j: number): Row | null =>
  i < 0 || j < 0 || i >= COLUMNS || j >= ROWS ? null : cells[j * COLUMNS + i]

/** 바닥의 여집합을 큰 네모부터 덮는다. 네모끼리 겹치지 않는다 */
function fillSolids(): StreetSolid[] {
  const columns = COLUMNS + 2 * RIM
  const rows = ROWS + 2 * RIM
  const left = Array.from(
    { length: columns * rows },
    (_, at) => !floorAt((at % columns) - RIM, Math.floor(at / columns) - RIM),
  )
  const solids: StreetSolid[] = []
  for (let at = 0; at < left.length; at++) {
    if (!left[at]) continue
    const [i, j] = [at % columns, Math.floor(at / columns)]
    let wide = 1
    while (i + wide < columns && left[at + wide]) wide += 1
    let deep = 1
    const isOpen = (row: number) => {
      for (let k = 0; k < wide; k++) if (!left[at + row * columns + k]) return false
      return true
    }
    while (j + deep < rows && isOpen(deep)) deep += 1
    for (let row = 0; row < deep; row++)
      left.fill(false, at + row * columns, at + row * columns + wide)
    const [halfX, halfZ] = [(wide * CELL) / 2, (deep * CELL) / 2]
    solids.push({ ...streetAt((i - RIM) * CELL + halfX, (j - RIM) * CELL + halfZ), halfX, halfZ })
  }
  return solids
}

// ── 변 ──

type Side = 'north' | 'east' | 'south' | 'west'
/** 바닥에서 덩이로 나가는 쪽과, 앞면이 바닥을 보는 `facing` */
const SIDES: Readonly<Record<Side, { di: number; dj: number; facing: number }>> = {
  north: { di: 0, dj: -1, facing: 0 },
  east: { di: 1, dj: 0, facing: Math.PI / 2 },
  south: { di: 0, dj: 1, facing: Math.PI },
  west: { di: -1, dj: 0, facing: -Math.PI / 2 },
}
interface Edge {
  side: Side
  /** 변의 줄(m)과, 변을 따라 잰 처음과 끝 */
  line: number
  from: number
  to: number
  /** 변 뒤의 덩이가 얼마나 두꺼운가(m) */
  thick: number
  row: Row
}

/** 이보다 두꺼우면 더 재지 않는다(m) */
const DEEP = 6

function edgesOf(side: Side): Edge[] {
  const { di, dj } = SIDES[side]
  const flat = dj !== 0
  const edges: Edge[] = []
  const [lines, along] = flat ? [ROWS, COLUMNS] : [COLUMNS, ROWS]
  for (let line = 0; line < lines; line++) {
    let open: Edge | null = null
    for (let k = 0; k <= along; k++) {
      const [i, j] = flat ? [k, line] : [line, k]
      const row = k < along ? floorAt(i, j) : null
      const isEdge = !!row && !floorAt(i + di, j + dj)
      if (!isEdge) {
        if (open) edges.push(open)
        open = null
        continue
      }
      let thick = CELL
      while (thick < DEEP && !floorAt(i + di * (1 + thick / CELL), j + dj * (1 + thick / CELL)))
        thick += CELL
      if (open && (open.thick !== thick || open.row !== row)) {
        edges.push(open)
        open = null
      }
      const at = (line + (di + dj > 0 ? 1 : 0)) * CELL
      open ??= { side, line: at, from: k * CELL, to: k * CELL, thick, row }
      open.to = (k + 1) * CELL
    }
  }
  return edges
}

/** 변의 `along` 자리에서 덩이 쪽으로 `out` m 들어간 곳. 음수면 바닥 쪽이다 */
function spotOn({ side, line }: Edge, along: number, out: number): Vec2 {
  const { di, dj } = SIDES[side]
  return dj !== 0 ? streetAt(along, line + dj * out) : streetAt(line + di * out, along)
}

type Kind = Parameters<typeof moduleAt>[0]
/** 앞면이 변에 맞게 덩이 안에 세운다 */
function stood(edge: Edge, along: number, kind: Kind, state?: string): Structure {
  const module = moduleAt(kind, CENTER, SIDES[edge.side].facing)
  return { ...module, ...spotOn(edge, along, module.depth / 2), ...(state && { state }) }
}

// ── 정해 둔 것 ──

/** 큰 것이 선 자리. 그 변에는 다른 것을 세우지 않는다 */
const EXIT = { u: 18, v: 158 }
const BELFRY = { u: 210, v: 6 }
const FIXED: readonly { side: Side; line: number; from: number; to: number }[] = [
  { side: 'north', line: EXIT.v, from: EXIT.u - 2.6, to: EXIT.u + 2.6 },
  { side: 'north', line: BELFRY.v, from: BELFRY.u - 4.6, to: BELFRY.u + 4.6 },
]

const YARD_CENTER = streetAt(188, 29)
const YARD_RADIUS = 18
/** 매단 종 셋. 가운데에서 10 m, 서로 120도다 */
const YARD_BELLS = [-90, 30, 150].map((degrees) => ({
  x: YARD_CENTER.x + 10 * Math.cos((degrees / 180) * Math.PI),
  z: YARD_CENTER.z + 10 * Math.sin((degrees / 180) * Math.PI),
}))

const spot = (id: string, u: number, v: number, facing = 0): StreetSpot => ({
  ...{ id, ...streetAt(u, v), facing },
})
const QUARTER = Math.PI / 4
const BELL = spot('poi.streetBell', 105, 93, QUARTER)
const PLATE = spot('poi.streetPlate', 72, 125, 0)
/** 막다른 곳마다 하나다. 차례가 저장의 번호이므로 줄을 옮기지 않는다 */
const CHESTS = [
  spot('poi.streetChest1', 60, 194, 0),
  spot('poi.streetChest2', 30, 17.5, 0),
  spot('poi.streetChest3', 88, 49.5, 0),
  spot('poi.streetChest4', 107, 17.5, 0),
  spot('poi.streetChest5', 146, 43.5, 0),
  spot('poi.streetChest6', 227, 67.5, 0),
  spot('poi.streetChest7', 228, 161.5, 0),
  spot('poi.streetChest8', 118, 188, 0),
]

const put = (kind: Kind, u: number, v: number, facing = 0, state?: string): Structure => ({
  ...moduleAt(kind, streetAt(u, v), facing),
  ...(state && { state }),
})

/** 바닥 안에 서서 막는 것 */
const PROPS: readonly Structure[] = [
  // 어귀. 굳은 쇳물이 광장의 귀를 삼켰다
  put('coldFlow', 33, 185.5, 0.3, 'warm'),
  put('streetArch', 46, 173.5, Math.PI / 2),
  put('barrels', 11, 180, 0.4),
  put('packCart', 84, 170.6, 0.2),
  put('coldFlow', 62, 142.5, 0.9),
  put('brazier', 80, 126),
  // 대장장이 골목
  put('streetWell', 27, 92),
  put('anvil', 18, 78, 0.5),
  put('brazier', 21.5, 77),
  put('anvil', 38, 104, 2.4),
  put('coldFlow', 40, 77, 0.2, 'warm'),
  put('crucible', 21, 24),
  put('moldRow', 38, 30, 0.2),
  put('crucible', 84, 60),
  // 장터
  put('shopStall', 92, 87, 0.15),
  put('shopStall', 117, 88, -0.2),
  put('shopStall', 114, 108, 0.3),
  put('barrels', 90, 108, 0.7),
  put('coldFlow', 122, 113, 0.2),
  put('coldFlow', 97, 35.5, 0.8, 'warm'),
  put('barrels', 137, 62, 1.2),
  put('streetArch', 132, 97.5, Math.PI / 2),
  put('streetArch', 181.5, 70, 0),
  // 수로
  put('coldFlow', 141, 118, 1.2),
  put('packCart', 145, 146, 1.1),
  put('coldFlow', 206, 183, 0.2, 'warm'),
  put('barrels', 200, 124, 0.3),
  put('crucible', 182, 143),
  put('coldFlow', 217, 90, 0.5),
  put('barrels', 173, 157, 0.2),
  // 종루 마당. 싸울 자리는 비우고 매단 종만 둔다
  ...YARD_BELLS.map((at, i) => ({
    ...moduleAt('hangingBell', at, QUARTER),
    key: `ringerBell:${i}`,
  })),
  { ...moduleAt('sideBellFrame', BELL, BELL.facing), key: `bell:${BELL.id}` },
  { ...moduleAt('inscriptionPlate', PLATE, PLATE.facing) },
  ...CHESTS.map((each) => ({
    ...moduleAt('chest', each, each.facing),
    key: `chest:${each.id}`,
  })),
]

// ── 변의 집과 등 ──

const HOUSES = ['lit', 'dark', 'shut', 'drowned', 'dark', 'drowned'] as const
const SHOPS: Partial<Record<StreetQuarter, readonly string[]>> = {
  smith: ['smith', 'founder'],
  market: ['baker', 'cooper', 'baker', 'smith'],
}

/** 북쪽이나 동쪽 변에 서는 높은 것 하나 */
function tallOn(edge: Edge, along: number): Structure {
  const [, look, quarter] = edge.row
  const seed = hash('street', edge.side, edge.line, along)
  const shops = SHOPS[quarter]
  if (shops && seed % 100 < (look === 'plaza' ? 75 : 35)) {
    return stood(edge, along, 'shopFront', shops[(seed >>> 8) % shops.length])
  }
  const isDead = look === 'canal' || quarter === 'belfry'
  const state = isDead ? HOUSES[1 + ((seed >>> 8) % 3)] : HOUSES[(seed >>> 8) % HOUSES.length]
  return stood(edge, along, 'houseFront', state)
}
function lowOn(edge: Edge, along: number): Structure {
  const seed = hash('street', edge.side, edge.line, along)
  if (seed % 100 < 30) return stood(edge, along, 'coldFlow', seed % 3 === 0 ? 'warm' : 'still')
  return stood(edge, along, 'houseRoof', seed % 2 === 0 ? 'slate' : 'caved')
}

/** 정해 둔 것이 선 만큼 변을 잘라 낸다 */
function cutFixed(edge: Edge): Edge[] {
  let left: Edge[] = [edge]
  for (const { side, line, from, to } of FIXED) {
    if (side !== edge.side || line !== edge.line) continue
    left = left.flatMap((each) =>
      [
        { ...each, to: Math.min(each.to, from) },
        { ...each, from: Math.max(each.from, to) },
      ].filter((part) => part.to - part.from > 0.5),
    )
  }
  return left
}

const HOUSE = 6
/** 등과 등 사이, 변에서 바닥 쪽으로 나온 거리(m) */
const LAMP_GAP = 10
const LAMP_IN = 0.85

function dressEdges(): { facades: Structure[]; lamps: Structure[] } {
  const facades: Structure[] = [
    { ...moduleAt('streetStair', streetAt(EXIT.u, EXIT.v - 1.2), 0) },
    { ...moduleAt('belfry', streetAt(BELFRY.u, BELFRY.v - 1.5), 0) },
  ]
  const lamps: Structure[] = []
  for (const side of ['north', 'east', 'south', 'west'] as const) {
    const isTall = side === 'north' || side === 'east'
    for (const edge of edgesOf(side).flatMap(cutFixed)) {
      const long = edge.to - edge.from
      const middle = (edge.from + edge.to) / 2
      const count = Math.floor(long / HOUSE)
      // 뒤가 얇으면 집이 건너편 골목으로 나온다
      const fits = edge.thick >= (isTall ? 2 : 4)
      if (count > 0 && fits) {
        const step = long / count
        for (let i = 0; i < count; i++) {
          const along = edge.from + step * (i + 0.5)
          facades.push(isTall ? tallOn(edge, along) : lowOn(edge, along))
          // 집과 집 사이는 식은 쇳물이 메운다
          if (isTall && i > 0 && step - HOUSE > 1) {
            facades.push(stood(edge, edge.from + step * i, 'flowPillar'))
          }
        }
      } else if (isTall && long >= 1.8) {
        facades.push(stood(edge, middle, 'flowPillar', edge.line % 3 === 0 ? 'warm' : 'still'))
      } else {
        const curbs = Math.max(Math.round(long / 4), 1)
        for (let i = 0; i < curbs; i++) {
          facades.push(stood(edge, edge.from + (long / curbs) * (i + 0.5), 'flowCurb'))
        }
      }
      if (!isTall || long < HOUSE) continue
      const posts = Math.max(Math.round(long / LAMP_GAP), 1)
      for (let i = 0; i < posts; i++) {
        const along = edge.from + (long / posts) * (i + 0.5)
        const at = spotOn(edge, along, -LAMP_IN)
        if (PROPS.some((prop) => Math.hypot(prop.x - at.x, prop.z - at.z) < 3.4)) continue
        const isLit = hash('streetLamp', side, edge.line, i) % 100 < 72
        lamps.push({ ...moduleAt('streetLamp', at, 0), state: isLit ? 'lit' : 'out' })
      }
    }
  }
  // 수로의 가장자리. 밟고 지난다
  for (const [, look, , u0, v0, u1, v1] of FLOORS) {
    if (look !== 'canal') continue
    const flat = u1 - u0 > v1 - v0
    const long = flat ? u1 - u0 : v1 - v0
    for (let at = 2; at < long; at += 4) {
      facades.push(
        put(
          'canalEdge',
          flat ? u0 + at : u0 + 0.3,
          flat ? v1 - 0.3 : v0 + at,
          flat ? 0 : Math.PI / 2,
        ),
      )
    }
  }
  return { facades, lamps }
}

const { facades, lamps } = dressEdges()
/** 들어서는 자리. 계단을 등지고 큰길 쪽을 본다 */
const START = streetAt(EXIT.u, EXIT.v + 5)

export const STREET_MAP: StreetMap = {
  area: { ...CENTER, halfX: WIDTH / 2, halfZ: DEPTH / 2 },
  start: { ...START, facing: 0 },
  floors: FLOORS.map(floorOf),
  solids: fillSolids(),
  facades,
  props: [...PROPS, ...lamps],
  bell: BELL,
  chests: CHESTS,
  plate: PLATE,
  exit: spot('poi.streetStair', EXIT.u, EXIT.v + 0.6, 0),
  yard: { ...YARD_CENTER, radius: YARD_RADIUS, bells: YARD_BELLS },
}

/** 이름으로 바닥을 찾는다 */
export function streetFloor(id: string): StreetFloor {
  const found = STREET_MAP.floors.find((each) => each.id === id)
  if (!found) throw new Error(`거리에 없는 바닥이다: ${id}`)
  return found
}
