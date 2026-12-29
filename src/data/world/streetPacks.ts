// 가라앉은 거리의 무리(02의 19.3절). 자리는 바닥의 네모 안에서 시드로 골라 늘 같다. 벽손은 벽에, 그을음꾼은 지붕 밑에 선다.
import { hash } from '../../shared/hash.ts'
import type { EliteId, EnemyId, Medium } from '../../shared/ids.ts'
import type { Vec2 } from '../../shared/types.ts'
import { STREET_MAP, streetAt } from './streetMap.ts'
import type { HandPackDef, HandPackMember, PackId } from './worldDef.ts'

type Foe = readonly [enemy: EnemyId, count: number, minor?: 'minor']
interface Crowd {
  id: PackId
  /** 지도 좌표(m) */
  u: number
  v: number
  /** 가운데에서 이만큼 벌려 선다(m) */
  spread: number
  foes: readonly Foe[]
  elite?: readonly [EnemyId, EliteId]
}

const rats = (count = 12): Foe => ['enemy.crucibleRat', count, 'minor']
const lamps = (count = 1): Foe => ['enemy.lampBearer', count]
const hands = (count = 1): Foe => ['enemy.wallHand', count]
const sweeps = (count: number): Foe => ['enemy.sootSweep', count, 'minor']
const sheets = (count: number): Foe => ['enemy.sootSheet', count, 'minor']
const husks = (count: number): Foe => ['enemy.shambler', count, 'minor']
const lungers = (count: number): Foe => ['enemy.lunger', count, 'minor']
const guards = (count: number): Foe => ['enemy.castGuard', count]

/** 저장이 청크 안의 순번으로 죽은 정예를 기억한다. 새 무리는 맨 뒤에 더한다 */
const CROWDS: readonly Crowd[] = [
  // ── 어귀 ──
  { id: 'pack.streetMouth', u: 56, v: 173, spread: 7, foes: [rats(), lamps()] },
  {
    id: 'pack.streetRoad',
    u: 87,
    v: 173,
    spread: 7,
    foes: [husks(6), rats(6), lamps(), guards(1)],
  },
  {
    id: 'pack.streetWest',
    u: 21,
    v: 128,
    spread: 11,
    foes: [husks(4), sweeps(3), lamps(), sheets(3)],
  },
  { id: 'pack.streetWell', u: 46, v: 135, spread: 9, foes: [rats(), hands()] },
  {
    id: 'pack.streetPlate',
    u: 73,
    v: 135,
    spread: 9,
    foes: [lamps(2), guards(2), husks(6), sweeps(2)],
  },
  {
    ...{ id: 'pack.streetAsh', u: 60, v: 191, spread: 8, foes: [rats(9), hands(), sheets(4)] },
    elite: ['enemy.castGuard', 'elite.echoing'],
  },
  {
    id: 'pack.streetMid',
    u: 99,
    v: 141,
    spread: 9,
    foes: [lungers(3), rats(6), sweeps(2), lamps(), sheets(3)],
  },
  // ── 대장장이 골목 ──
  { id: 'pack.smithNorth', u: 29, v: 81, spread: 9, foes: [guards(3), husks(8), lamps()] },
  { id: 'pack.smithSouth', u: 36, v: 102, spread: 9, foes: [rats(), hands(2)] },
  { id: 'pack.smithLane', u: 60, v: 91, spread: 10, foes: [rats(7), sweeps(3), sheets(3)] },
  { id: 'pack.forgeLane', u: 29, v: 56, spread: 9, foes: [husks(6), lungers(2), hands()] },
  {
    ...{ id: 'pack.forgeCourt', u: 30, v: 28, spread: 11, foes: [rats(), guards(2), lamps()] },
    elite: ['enemy.sledger', 'elite.pulling'],
  },
  { id: 'pack.roofLane', u: 74, v: 25, spread: 11, foes: [sweeps(3), rats(6), lamps(), sheets(4)] },
  { id: 'pack.chainLane', u: 65, v: 56, spread: 11, foes: [husks(8), hands(), lungers(2)] },
  {
    ...{ id: 'pack.moldCourt', u: 85, v: 56, spread: 8, foes: [rats(8), sweeps(2), sheets(3)] },
    elite: ['enemy.lampBearer', 'elite.echoing'],
  },
  // ── 장터 ──
  { id: 'pack.marketWest', u: 91, v: 110, spread: 6, foes: [husks(8), guards(2), lamps()] },
  {
    id: 'pack.marketEast',
    u: 122,
    v: 100,
    spread: 7,
    foes: [rats(9), sweeps(2), lamps(), sheets(3)],
  },
  {
    id: 'pack.bakerLane',
    u: 103,
    v: 62,
    spread: 10,
    foes: [husks(4), lungers(2), hands(), sheets(4)],
  },
  {
    ...{ id: 'pack.bakerCourt', u: 107, v: 28, spread: 11, foes: [rats(14), lamps(2)] },
    elite: ['enemy.castGuard', 'elite.pulling'],
  },
  {
    ...{
      id: 'pack.cooperCourt',
      u: 142,
      v: 53,
      spread: 10,
      foes: [husks(4), sweeps(3), hands(), sheets(4)],
    },
    elite: ['enemy.lidbearer', 'elite.chilling'],
  },
  { id: 'pack.eastRoad', u: 156, v: 97, spread: 9, foes: [rats(), guards(2), lamps(2)] },
  { id: 'pack.belfryRoad', u: 181, v: 78, spread: 10, foes: [husks(8), guards(2), hands(2)] },
  // ── 수로 ──
  { id: 'pack.canalNorth', u: 143, v: 126, spread: 11, foes: [rats(14), sweeps(2)] },
  {
    ...{ id: 'pack.canalBend', u: 143, v: 164, spread: 11 },
    foes: [['enemy.slagCrab', 3], husks(8), lamps()],
  },
  { id: 'pack.canalSouth', u: 186, v: 181, spread: 11, foes: [rats(14), lamps(2), sweeps(2)] },
  {
    id: 'pack.dyerCourt',
    u: 192,
    v: 134,
    spread: 14,
    foes: [guards(3), rats(10), lamps(2), hands()],
  },
  {
    id: 'pack.netCourt',
    u: 167,
    v: 161,
    spread: 8,
    foes: [husks(4), sweeps(3), hands(), sheets(4)],
  },
  {
    id: 'pack.wallLane',
    u: 201,
    v: 104,
    spread: 10,
    foes: [husks(4), sweeps(2), lamps(), sheets(4)],
  },
  {
    ...{ id: 'pack.wallCourt', u: 222, v: 79, spread: 11, foes: [rats(), hands(2), sweeps(2)] },
    elite: ['enemy.sledger', 'elite.echoing'],
  },
  { id: 'pack.sumpCourt', u: 223, v: 168, spread: 8, foes: [rats(8), lamps(), hands(), sheets(4)] },
  { id: 'pack.boatCourt', u: 126, v: 184, spread: 9, foes: [rats(10), guards(2), lamps()] },
]

// ── 자리 ──

/** 바닥의 변과 선 것에서 이만큼 떨어진다(m) */
const FROM_WALL = 1.5
/** 벽손은 벽에 붙어 선다. 큰 몸이 지날 만큼은 비운다 */
const HAND_FROM_WALL = 1.1
const APART = 1.15

const { floors, props } = STREET_MAP
const isFloor = (x: number, z: number) =>
  floors.some((each) => Math.abs(x - each.x) < each.halfX && Math.abs(z - each.z) < each.halfZ)
const AROUND = [0, 1, 2, 3, 4, 5, 6, 7].map((turn) => (turn / 8) * 2 * Math.PI)
/** 둘레 `room` m가 모두 바닥이고 선 것이 없는가 */
const isRoomy = (x: number, z: number, room: number) =>
  isFloor(x, z) &&
  AROUND.every((turn) => isFloor(x + room * Math.cos(turn), z + room * Math.sin(turn))) &&
  props.every((prop) => {
    const reach = Math.max(prop.width, prop.depth) / 2
    return Math.hypot(prop.x - x, prop.z - z) > reach + room - 0.5
  })

/** 가까운 북쪽이나 동쪽 벽. 없으면 null이다. `facing`은 벽에서 길을 본다 */
function wallNear(x: number, z: number): { facing: number } | null {
  if (!isFloor(x, z - HAND_FROM_WALL - 0.3)) return { facing: Math.PI / 2 }
  if (!isFloor(x + HAND_FROM_WALL + 0.3, z)) return { facing: Math.PI }
  return null
}

/** 바닥이 이어진 자리만 고른다. 벽 너머의 골목에 서지 않는다 */
function reachOf({ u, v, spread }: Crowd): Vec2[] {
  const center = streetAt(u, v)
  const key = (i: number, j: number) => `${i},${j}`
  const seen = new Set([key(0, 0)])
  const spots: Vec2[] = []
  const queue: [number, number][] = [[0, 0]]
  for (const [i, j] of queue) {
    spots.push({ x: center.x + i, z: center.z + j })
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const [ni, nj] = [i + di, j + dj]
      if (seen.has(key(ni, nj)) || Math.hypot(ni, nj) > spread) continue
      if (!isFloor(center.x + ni, center.z + nj)) continue
      seen.add(key(ni, nj))
      queue.push([ni, nj])
    }
  }
  return spots
}

const MEDIUMS: readonly Medium[] = ['oil', 'ash', 'ash', 'water']

function packOf(crowd: Crowd): HandPackDef {
  const { id, u, v, foes, elite } = crowd
  const at = streetAt(u, v)
  const order = reachOf(crowd)
    .map((spot, i) => ({ ...spot, rank: hash(id, i) }))
    .sort((a, b) => a.rank - b.rank)
  const taken: Vec2[] = []
  const members: HandPackMember[] = []
  const stand = (enemy: EnemyId, rest: Pick<HandPackMember, 'minor' | 'elite'>) => {
    const isHand = enemy === 'enemy.wallHand'
    const found = order.find(
      ({ x, z }) =>
        (isHand
          ? isRoomy(x, z, HAND_FROM_WALL - 0.2) && wallNear(x, z)
          : isRoomy(x, z, FROM_WALL)) &&
        taken.every((each) => Math.hypot(each.x - x, each.z - z) > (isHand ? 5 : APART)),
    )
    if (!found) throw new Error(`${id}에 ${enemy}가 설 자리가 없다`)
    const { x, z } = found
    taken.push({ x, z })
    const facing = isHand ? wallNear(x, z)?.facing : undefined
    members.push({
      ...{ enemy, medium: MEDIUMS[hash(id, members.length, 'medium') % MEDIUMS.length] },
      ...{ dx: x - at.x, dz: z - at.z, ...rest, ...(facing !== undefined && { facing }) },
    })
  }
  if (elite) stand(elite[0], { elite: elite[1] })
  // 자리를 가리는 벽손이 먼저 선다
  for (const [enemy, count] of foes.filter(([enemy]) => enemy === 'enemy.wallHand')) {
    for (let i = 0; i < count; i++) stand(enemy, {})
  }
  for (const [enemy, count, minor] of foes) {
    if (enemy === 'enemy.wallHand') continue
    for (let i = 0; i < count; i++) stand(enemy, minor ? { minor: true } : {})
  }
  return { id, at, members }
}

export const STREET_PACKS: readonly HandPackDef[] = CROWDS.map(packOf)
