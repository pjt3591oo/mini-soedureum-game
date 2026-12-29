// 정적 충돌체의 자리와 거리(06의 10.1절). 원과 방향 박스뿐이고 높이는 판정에 쓰지 않는다.
import type { Structure } from '../../data/world/structures.ts'
import type { DeepReadonly, Vec2 } from '../../shared/types.ts'
import { BLOCK, GROUND } from './ground.ts'
import { clearsBanks, pushFromBank } from './land.ts'
import { clearsShore, FOOT, pushFromShore, shoreDistance } from './shore.ts'
import { clampToWalkable } from './walkable.ts'
import type { Collider, SimWorld } from './world.ts'

type Kind = Structure['kind']
/** 발치에 흩거나 걸린 것, 밟고 지나는 것, 문이 따로 막는 문짝과 창살 */
const OPEN: ReadonlySet<Kind> = new Set([
  ...(['ashDrift', 'hangingChain', 'coldLeaf', 'wedgeLeaf', 'gateGrille', 'wedge'] as const),
  ...(['barredWindow', 'steps', 'jetty', 'waterReed', 'folkMat'] as const),
  ...(['castShutter', 'meltRun', 'canalEdge'] as const),
  'iceFall',
])
const ROUND: ReadonlySet<Kind> = new Set([
  ...(['clusteredPillar', 'fallenBell', 'lamp', 'quenchVat', 'brazier'] as const),
  ...(['spireTip', 'chimney', 'deadTree', 'wayTree', 'charKiln'] as const),
  ...(['slagHeap', 'castLadle'] as const),
  ...(['greatBell', 'firepit', 'cauldronRig'] as const),
  ...(['castPillar', 'crucible', 'meltVat'] as const),
  ...(['flowPillar', 'streetLamp', 'streetWell'] as const),
  'pipeFlare',
  'blastFurnace',
  'bellowsTower',
])
/** 두 설주만 막아 가운데로 지나가는 틀과 그 구멍의 반폭(m) */
const POSTS: Partial<Record<Kind, number>> = {
  lancetDoorway: 1.1,
  sideBellFrame: 0.62,
  gateFrame: 1.95,
  lanternRope: 2.7,
  scrapLine: 2.7,
  castDoorway: 1.9,
  chainHoist: 1.2,
  streetArch: 1.9,
  hangingBell: 1.35,
  outerGate: 4,
  gantryCrane: 6,
}

/** 공중 버팀의 받침 깊이(m) */
const PIER = 1.3

/** 구조물이 막는 자리 */
export function collidersOf(structure: DeepReadonly<Structure>): Collider[] {
  const { kind, x, z, facing, width, height, depth } = structure
  if (OPEN.has(kind)) return []
  const base = {
    x,
    z,
    halfX: width / 2,
    halfZ: depth / 2,
    facing,
    bottom: 0,
    top: height,
    gate: null,
  }
  if (ROUND.has(kind)) return [{ ...base, kind: 'circle' }]
  if (kind === 'flyingButtress') {
    // 아치는 머리 위로 지난다. 앞쪽의 받침만 막는다(render/build/foundryProps.ts의 PIER)
    const away = depth / 2 - PIER / 2
    const at = { x: x - away * Math.sin(facing), z: z + away * Math.cos(facing) }
    return [{ ...base, ...at, kind: 'box', halfZ: PIER / 2 }]
  }
  // 문틀과 곁종 틀은 두 설주만 막아 가운데로 달빛이 지난다
  const inner = POSTS[kind]
  if (inner === undefined) return [{ ...base, kind: 'box' }]
  const halfX = (width / 2 - inner) / 2
  return [-1, 1].map((side) => {
    const away = side * (inner + halfX)
    return {
      ...base,
      kind: 'box',
      halfX,
      x: x + away * Math.cos(facing),
      z: z + away * Math.sin(facing),
    }
  })
}

/** 수평 거리. 안쪽이면 0 이하 */
export function distanceToCollider(at: Readonly<Vec2>, collider: Readonly<Collider>): number {
  const dx = at.x - collider.x
  const dz = at.z - collider.z
  if (collider.kind === 'circle') return Math.hypot(dx, dz) - collider.halfX
  const cos = Math.cos(collider.facing)
  const sin = Math.sin(collider.facing)
  const outX = Math.abs(dx * cos + dz * sin) - collider.halfX
  const outZ = Math.abs(dz * cos - dx * sin) - collider.halfZ
  return Math.hypot(Math.max(outX, 0), Math.max(outZ, 0)) + Math.min(Math.max(outX, outZ), 0)
}

const PASSES = 3
const near: number[] = []

/** 겹친 충돌체와 땅의 경계에서 밀어낸다. 벽에 비스듬히 닿은 몸은 벽을 따라 미끄러진다. 다 풀렸으면 true다 */
export function pushOut(world: SimWorld, body: Vec2, radius: number): boolean {
  const { land } = world
  for (let pass = 0; pass < PASSES; pass++) {
    let moved = false
    const count = world.queryColliders(body.x, body.z, radius, near)
    for (let i = 0; i < count; i++) {
      if (pushFrom(world.colliders[near[i]], body, radius)) moved = true
    }
    if (land) {
      if (pushFromBank(land, body)) moved = true
      if (pushFromShore(land, body)) moved = true
    }
    body.x = clampToWalkable(world, body.x)
    body.z = clampToWalkable(world, body.z)
    if (!moved) return true
  }
  return false
}

/** 밀어내기가 남겨도 되는 겹침(m) */
const LEFT_OVER = 0.01

/**
 * 충돌체와 땅의 경계 사이에 눌려 있는가. 충돌체에는 몸보다 작은 원으로 잰다. 큰 적은 한 칸 폭의 길을
 * 어깨가 조금 묻힌 채 지나기 때문이다. 플레이어(0.4 m)는 몸 전체로 잰다
 */
function isCrushed(world: SimWorld, at: Readonly<Vec2>, radius: number): boolean {
  const { land } = world
  if (land && shoreDistance(land, at.x, at.z) < FOOT - LEFT_OVER) return true
  const core = Math.max(Math.min(radius, 0.4), radius * 0.6) - LEFT_OVER
  const count = world.queryColliders(at.x, at.z, core, near)
  for (let i = 0; i < count; i++) {
    if (distanceToCollider(at, world.colliders[near[i]]) < core) return true
  }
  return false
}

const back: Vec2 = { x: 0, z: 0 }

/**
 * 겹침을 푼다. 충돌체와 물가 사이의 좁은 틈처럼 서로 되미는 자리면 (fromX, fromZ)로 돌아간다. 그 사이에서
 * 떨거나 반대쪽으로 밀려 들어가 갇히지 않는다. 돌아갈 자리도 눌려 있으면(문이 그 위로 닫혔다) 민 자리에 둔다
 */
export function settleBody(
  world: SimWorld,
  body: Vec2,
  radius: number,
  fromX: number,
  fromZ: number,
): boolean {
  if (pushOut(world, body, radius) || !world.land || !isCrushed(world, body, radius)) return true
  back.x = fromX
  back.z = fromZ
  if (isCrushed(world, back, radius)) return true
  body.x = fromX
  body.z = fromZ
  return false
}

/** 순간 이동과 깨어남처럼 아무 데나 놓인 몸을 설 수 있는 자리로 옮긴다. 막힌 땅이면 가장 가까운 걷는 칸이다 */
export function placeBody(world: SimWorld, body: Vec2, radius: number): void {
  const { land } = world
  if (!land) {
    pushOut(world, body, radius)
    return
  }
  const cell = Math.floor(body.z) * land.size + Math.floor(body.x)
  if ((land.blocked[cell] & (GROUND | BLOCK.cutOff)) === 0) {
    pushOut(world, body, radius)
    if (!isCrushed(world, body, radius)) return
  }
  const [i, j] = [Math.floor(body.x), Math.floor(body.z)]
  for (let ring = 0; ring < land.size; ring++) {
    let least = Number.POSITIVE_INFINITY
    for (let dj = -ring; dj <= ring; dj++) {
      for (let di = -ring; di <= ring; di += Math.abs(dj) === ring ? 1 : 2 * ring) {
        const away = di * di + dj * dj
        if (away >= least || world.walk.clearanceAt(i + di, j + dj) === 0) continue
        least = away
        body.x = i + di + 0.5
        body.z = j + dj + 0.5
      }
    }
    if (least < Number.POSITIVE_INFINITY) break
  }
  pushOut(world, body, radius)
}

function pushFrom(collider: Readonly<Collider>, body: Vec2, radius: number): boolean {
  const dx = body.x - collider.x
  const dz = body.z - collider.z
  if (collider.kind === 'circle') {
    const reach = collider.halfX + radius
    const away = Math.hypot(dx, dz)
    if (away >= reach) return false
    // 한가운데면 방향이 없으므로 동쪽으로 민다
    body.x = collider.x + (away > 0 ? (dx / away) * reach : reach)
    body.z = collider.z + (away > 0 ? (dz / away) * reach : 0)
    return true
  }
  const cos = Math.cos(collider.facing)
  const sin = Math.sin(collider.facing)
  let along = dx * cos + dz * sin
  let across = dz * cos - dx * sin
  const { halfX, halfZ } = collider
  const outX = Math.abs(along) - halfX
  const outZ = Math.abs(across) - halfZ
  if (outX <= 0 && outZ <= 0) {
    // 중심이 박스 안이다. 가까운 면으로 뺀다
    if (outX > outZ) along = (along < 0 ? -1 : 1) * (halfX + radius)
    else across = (across < 0 ? -1 : 1) * (halfZ + radius)
  } else {
    const gapX = Math.max(outX, 0)
    const gapZ = Math.max(outZ, 0)
    const gap = Math.hypot(gapX, gapZ)
    if (gap >= radius) return false
    const grow = radius / gap
    if (gapX > 0) along = (along < 0 ? -1 : 1) * (halfX + gapX * grow)
    if (gapZ > 0) across = (across < 0 ? -1 : 1) * (halfZ + gapZ * grow)
  }
  body.x = collider.x + along * cos - across * sin
  body.z = collider.z + along * sin + across * cos
  return true
}

/** 한 번에 이보다 멀리 옮기지 않는다. 가장 얇은 벽(0.6 m)을 건너뛰지 못한다 */
const MAX_STRIDE = 0.25

/** 몸을 옮기며 벽을 푼다. 벽에 막혀 바라던 거리의 절반도 못 갔으면 true */
export function moveBody(
  world: SimWorld,
  body: Vec2,
  dx: number,
  dz: number,
  radius: number,
): boolean {
  const wanted = Math.hypot(dx, dz)
  if (wanted === 0) return false
  const { x, z } = body
  const steps = Math.ceil(wanted / MAX_STRIDE)
  for (let i = 0; i < steps; i++) {
    const fromX = body.x
    const fromZ = body.z
    body.x += dx / steps
    body.z += dz / steps
    if (!settleBody(world, body, radius, fromX, fromZ)) break
  }
  return Math.hypot(body.x - x, body.z - z) < wanted / 2
}

/**
 * 반경 `radius`인 원을 (x, z)에서 (dx, dz)만큼 쓸어 벽에 처음 닿는 비율 0~1을 구한다. 닿지 않으면 1이다.
 * 투사체와 긴 돌진처럼 한 틱에 멀리 가는 것에 쓴다.
 */
export function castWalls(
  world: SimWorld,
  x: number,
  z: number,
  dx: number,
  dz: number,
  radius: number,
): number {
  const length = Math.hypot(dx, dz)
  if (length === 0) return 1
  const count = world.queryColliders(x + dx / 2, z + dz / 2, length / 2 + radius, near)
  const at = { x, z }
  let gone = 0
  // 가장 가까운 벽까지의 거리만큼은 어느 쪽으로 가도 닿지 않는다
  while (gone < length) {
    let gap = Number.POSITIVE_INFINITY
    for (let i = 0; i < count; i++) {
      gap = Math.min(gap, distanceToCollider(at, world.colliders[near[i]]) - radius)
    }
    if (gap <= 1e-4) return gone / length
    gone += gap
    at.x = x + (dx * gone) / length
    at.z = z + (dz * gone) / length
  }
  return 1
}

/** 땅의 경계에 붙어 선 몸도 앞이 막히지 않게 원을 줄인 만큼(m) */
const FOOT_SLACK = 0.05

/**
 * 반경 `radius`인 몸이 (x, z)에서 (dx, dz)만큼 곧장 갈 수 있는가. 충돌체에 더해 땅의 경계를 본다.
 * `intoBanks`가 거짓이면 닫힌 둑도 막힌 것으로 본다
 */
export function canGo(
  world: SimWorld,
  x: number,
  z: number,
  dx: number,
  dz: number,
  radius: number,
  intoBanks = false,
): boolean {
  if (castWalls(world, x, z, dx, dz, radius) < 1) return false
  const { land } = world
  if (!land) return true
  if (!intoBanks && !clearsBanks(land, x, z, dx, dz)) return false
  return clearsShore(land, x, z, dx, dz, Math.min(radius, FOOT - FOOT_SLACK))
}
