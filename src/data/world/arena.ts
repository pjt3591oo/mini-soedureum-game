// M1 전투 방. 구조물의 자리가 정본이고 충돌체와 그림이 모두 여기서 나온다.
// 카메라가 남서쪽에서 보므로 높은 벽은 북쪽과 동쪽(화면 위)에만 두고, 남쪽과 서쪽은 허리 아래의 돌로 막는다(04의 9.2절).
import type { Vec2 } from '../../shared/types.ts'
import type { WaveSize } from '../waves.ts'
import { ashAt, moduleAt, type Structure } from './structures.ts'
import { WORLD_DEF, type WorldDef } from './worldDef.ts'

export interface ArenaDef {
  center: Vec2
  /** 방의 안쪽 한 변(m). 가운데가 `center`인 정사각형이다 */
  size: number
  /** 적이 나오는 자리와 플레이어의 거리(m) */
  spawnDistance: { min: number; max: number }
  firstWaveTicks: number
  /** 되풀이할 무리의 크기 */
  sizes: readonly WaveSize[]
  /** 회차의 첫 끓음 창이 흐르기 전에 기다리는 틱 */
  firstBoilTicks: number
  restTicks: number
  /** 이 수의 무리만 되풀이한다. null이면 소·중·대를 차례로 낸다 */
  fixedCount: number | null
}

/** 방이 든 구역. 뷰의 `districts`와 render의 구역이 같은 이름을 쓴다 */
export const ARENA_DISTRICT = 'district.arena'

/** 청크 (5, 14)의 가운데. 방이 청크 하나에 들어가 라이트맵이 한 장이면 된다 */
export const ARENA_CENTER: Readonly<Vec2> = { x: 352, z: 928 }
export const ARENA_SIZE = 40
/** 벽이 선 자리까지 땅을 깐다 */
export const ARENA_GROUND = {
  x: ARENA_CENTER.x - ARENA_SIZE / 2 - 1.5,
  z: ARENA_CENTER.z - ARENA_SIZE / 2 - 1.5,
  size: ARENA_SIZE + 3,
} as const
/** 사람이 노는 방은 첫 적이 빨리 닿게 가까이서 나온다. 재는 방은 06의 17.3절을 따른다 */
export const ARENA_SPAWN_DISTANCE = {
  play: { min: 11, max: 18 },
  measure: { min: 15, max: 20 },
} as const

/** `floor(z / 64) × 16 + floor(x / 64)`. 방이 든 청크 하나다 */
export const ARENA_CHUNKS = [14 * 16 + 5]
/** 구역의 곁종 틀이 선 자리 */
export const ARENA_BELL: Readonly<Vec2> = { x: ARENA_CENTER.x + 13.5, z: ARENA_CENTER.z - 13.5 }

/** 방의 가운데에서 시작한다. 나머지는 실제 월드와 같다 */
export const ARENA_WORLD: WorldDef = { ...WORLD_DEF, start: { ...ARENA_CENTER } }

const HALF = ARENA_SIZE / 2
const SOUTH = Math.PI / 2
/** 화면 가로 방향. 앞면이 카메라를 본다 */
const FACE_CAMERA = Math.PI / 4

/** 방의 가운데에서 동쪽으로 dx, 남쪽으로 dz */
const at = (dx: number, dz: number): Vec2 => ({ x: ARENA_CENTER.x + dx, z: ARENA_CENTER.z + dz })

/** 북쪽과 동쪽의 뾰족창 벽. 북쪽 가운데 한 칸은 무너진 문이다 */
function tallWalls(): Structure[] {
  const walls: Structure[] = []
  for (let i = 0; i < ARENA_SIZE / 4; i++) {
    const along = -HALF + 2 + 4 * i
    if (i === 4) {
      walls.push(moduleAt('lancetDoorway', at(along, -HALF - 0.4), 0))
      // 쏟아진 박공이 문을 막았다
      walls.push(moduleAt('gableRubble', at(along, -HALF - 0.4), 0))
    } else walls.push(moduleAt('lancetWall', at(along, -HALF - 0.3), 0))
    walls.push(moduleAt('lancetWall', at(HALF + 0.3, along), SOUTH))
  }
  return walls
}

/** 남쪽과 서쪽의 무너진 밑돌. 이웃한 돌이 0.2 m씩 겹쳐 틈이 없다 */
function lowWalls(): Structure[] {
  const stones: Structure[] = []
  for (let i = 0; i <= ARENA_SIZE / 2; i++) {
    const along = -HALF + 2 * i
    // 높이만 들쭉날쭉하다. 막는 자리는 곧다
    const size = { width: 2.2, height: 0.75 + 0.15 * ((i * 7) % 4), depth: 1.2 }
    stones.push({ kind: 'filler', ...at(along, HALF + 0.6), facing: 0, ...size })
    stones.push({ kind: 'filler', ...at(-HALF - 0.6, along), facing: SOUTH, ...size })
  }
  return stones
}

export const ARENA_STRUCTURES: readonly Structure[] = [
  ...tallWalls(),
  ...lowWalls(),
  // 벽을 따라 선 기둥. 튐쇠의 돌진을 막을 자리가 된다
  moduleAt('clusteredPillar', at(-12, -13), 0),
  moduleAt('clusteredPillar', at(3, -13), 0),
  moduleAt('clusteredPillar', at(13, -4), 0),
  moduleAt('clusteredPillar', at(13, 10), 0),
  moduleAt('sideBellFrame', ARENA_BELL, FACE_CAMERA),
  // 허리 아래의 장애물
  moduleAt('fallenBell', at(-8, -4), FACE_CAMERA - 0.5),
  moduleAt('gableRubble', at(6, 9), FACE_CAMERA + 0.35),
  moduleAt('hangingChain', at(HALF - 0.14, 0), SOUTH),
  moduleAt('hangingChain', at(-8, -HALF + 0.14), 0),
  ashAt(at(-15, -16), 1.6, 0.4),
  ashAt(at(-4, -17), 1.2, 2.1),
  ashAt(at(10, -17), 1.4, 1.2),
  ashAt(at(17, -8), 1.5, 0.9),
  ashAt(at(17, 5), 1.3, 2.6),
  ashAt(at(-17, 6), 1.4, 0.2),
  ashAt(at(-9, 16), 1.2, 1.7),
  ashAt(at(12, 16), 1.6, 0.6),
]
