// 굴 "깊은 거푸집"의 바닥(04의 9.5절). 이은 굴(data의 DelveMap)에서 보행 경계, 방마다의 바닥 재질, 고정 불, 구운 빛을 낸다.
// 엔진을 쓰지 않는 순수 함수다. 셰이더의 짝은 shaders/delveGround.glsl이다.
import type { DelveMap, DelvePieceId, DelveRoom } from '../../data/world/delvePieces.ts'
import type { Structure } from '../../data/world/structures.ts'
import type { ColliderView } from '../../sim/world/world.ts'
import { decodeFixedLight, encodeFixedLight, type FixedLight, fixedLight } from './bake.ts'
import { distanceTo } from './colliders.ts'

/** 바닥의 재질. 주철판, 주물 모래, 내화벽돌, 둥글게 깐 쇠 */
export type DelveFloorLook = 'plate' | 'sand' | 'brick' | 'ring'
export interface DelveLook {
  floor: DelveFloorLook
  /** 벽마다 차례로 돌려 쓰는 모습(build/delveMesh.ts의 castWall) */
  walls: readonly string[]
  pillar: 'iron' | 'brick'
  /** 바닥 밖이 쇳물 못이다 */
  pit?: true
}

/** 방 조각마다의 모습. 이웃하기 쉬운 조각끼리 바닥과 벽이 겹치지 않게 나눴다 */
export const DELVE_LOOKS: Readonly<Record<DelvePieceId, DelveLook>> = {
  'piece.square': { floor: 'plate', walls: ['panel', 'panel', 'pipe'], pillar: 'iron' },
  'piece.pillars': { floor: 'brick', walls: ['brick', 'panel', 'panel'], pillar: 'brick' },
  'piece.round': { floor: 'ring', walls: ['pipe', 'panel', 'panel'], pillar: 'iron' },
  'piece.bridgeEast': { floor: 'plate', walls: ['pipe'], pillar: 'iron', pit: true },
  'piece.bridgeNorth': { floor: 'plate', walls: ['pipe'], pillar: 'iron', pit: true },
  'piece.fork': { floor: 'sand', walls: ['mold', 'pipe', 'mold'], pillar: 'iron' },
  'piece.runners': { floor: 'brick', walls: ['pipe', 'brick', 'pipe'], pillar: 'brick' },
  'piece.moldYard': { floor: 'sand', walls: ['mold', 'mold', 'panel'], pillar: 'iron' },
  'piece.crossing': { floor: 'ring', walls: ['brick', 'panel', 'brick'], pillar: 'brick' },
  'piece.hoists': { floor: 'plate', walls: ['panel', 'mold', 'pipe'], pillar: 'iron' },
  'piece.hall': { floor: 'brick', walls: ['brick', 'panel', 'brick', 'pipe'], pillar: 'brick' },
  'piece.basin': { floor: 'ring', walls: ['panel', 'brick', 'pipe'], pillar: 'iron' },
}

/** 네모이거나 모서리를 잘라 낸 방의 끝까지의 거리(m). 안쪽이 음수다 */
export function roomEdge({ x, z, floor }: DelveRoom, px: number, pz: number): number {
  const [dx, dz] = [Math.abs(px - x), Math.abs(pz - z)]
  const { halfX, halfZ, cut } = floor
  return Math.max(dx - halfX, dz - halfZ, (dx + dz - (halfX + halfZ - cut)) * Math.SQRT1_2)
}

/** 걸을 수 있는 바닥의 끝까지의 거리(m). 안쪽이 음수다 */
export function delveEdge({ rooms, passages }: DelveMap, x: number, z: number): number {
  let least = Number.POSITIVE_INFINITY
  for (const room of rooms) least = Math.min(least, roomEdge(room, x, z))
  for (const { x: px, z: pz, halfX, halfZ } of passages) {
    least = Math.min(least, Math.max(Math.abs(x - px) - halfX, Math.abs(z - pz) - halfZ))
  }
  return least
}

/** 가장 가까운 방. 이음 길에서도 하나를 준다 */
export function roomAt({ rooms }: DelveMap, x: number, z: number): DelveRoom {
  let best = rooms[0]
  let least = Number.POSITIVE_INFINITY
  for (const room of rooms) {
    const away = roomEdge(room, x, z)
    if (away >= least) continue
    least = away
    best = room
  }
  return best
}

const CURB = { height: 0.9, depth: 0.7 }
/** 다리의 긴 변에 놓인 것인가 */
const alongPit = ({ x, z, floor }: DelveRoom, at: Readonly<{ x: number; z: number }>) =>
  floor.halfX > floor.halfZ
    ? Math.abs(at.x - x) < floor.halfX && Math.abs(at.z - z) > floor.halfZ
    : Math.abs(at.z - z) < floor.halfZ && Math.abs(at.x - x) > floor.halfX

/**
 * 방마다 벽과 기둥의 모습을 정한다. 규칙이 시드로 고른 벽 대신 조각마다 정한 벽을 써서 방이 서로 다르게 보인다.
 * 벽은 놓인 차례가 아니라 자리로 골라 같은 굴이면 늘 같다
 */
export function dressDelve(map: DelveMap): Structure[] {
  return map.structures.map((each) => {
    if (each.kind !== 'castPillar' && each.kind !== 'castWall') return each
    const room = roomAt(map, each.x, each.z)
    const { walls, pillar, pit } = DELVE_LOOKS[room.piece]
    if (each.kind === 'castPillar') return { ...each, state: pillar }
    if (pit && alongPit(room, each)) {
      // 다리의 옆은 낮은 난간이라 양쪽의 쇳물 못이 내려다보인다
      return { ...each, kind: 'castCurb', height: CURB.height, depth: CURB.depth, state: undefined }
    }
    // 이음 길의 벽은 놓인 그대로 관이 지난다
    if (each.state !== undefined && roomEdge(room, each.x, each.z) > 1) return each
    const step = Math.round((each.x + each.z) / 4)
    return { ...each, state: walls[((step % walls.length) + walls.length) % walls.length] }
  })
}

// ── 고정 불 ──

/** 구조물이 내는 빛. 높이, 반경, 앞면 쪽으로 내놓은 거리(m) */
const GLOWS: Partial<Record<string, readonly [y: number, radius: number, front: number]>> = {
  'crucible:hot': [6.8, 8.5, 0],
  'meltVat:hot': [4.8, 11, 0],
  'meltRun:hot': [1.4, 5, 0],
  'castWall:brick': [1.6, 6, 1],
  'chainHoist:still': [4.7, 7, 0.8],
  'castDoorway:still': [4.6, 6.5, 0.9],
}
/** 못의 가에 놓는 불의 간격과 높이, 반경(m) */
const PIT = { step: 5, y: 2.6, radius: 7.5 }

export function delveFires(map: DelveMap, structures: readonly Structure[]): FixedLight[] {
  const fires = structures.flatMap(({ kind, state, x, z, facing }) => {
    const glow = GLOWS[`${kind}:${state ?? DEFAULTS[kind] ?? 'still'}`]
    if (!glow) return []
    const [y, radius, front] = glow
    return [{ x: x - front * Math.sin(facing), z: z + front * Math.cos(facing), y, radius }]
  })
  for (const { piece, x, z, floor } of map.rooms) {
    if (!DELVE_LOOKS[piece].pit) continue
    const isWide = floor.halfX > floor.halfZ
    const long = isWide ? floor.halfX : floor.halfZ
    const across = (isWide ? floor.halfZ : floor.halfX) + 0.8
    for (let at = -long + PIT.step / 2; at < long; at += PIT.step) {
      for (const side of [-across, across]) {
        const spot = isWide ? { x: x + at, z: z + side } : { x: x + side, z: z + at }
        fires.push({ ...spot, y: PIT.y, radius: PIT.radius })
      }
    }
  }
  return fires
}
const DEFAULTS: Partial<Record<string, string>> = {
  crucible: 'hot',
  meltVat: 'hot',
  meltRun: 'hot',
}

// ── 바닥의 메시와 구운 빛 ──

/** 바닥 밖으로 그리는 폭과, 쇳물 못이 뻗는 폭, 못의 깊이(m) */
const APRON = 5
const PIT_REACH = 15
export const PIT_DEPTH = 3.6
/** 구운 빛의 한 칸(m) */
export const DELVE_TEXEL = 0.5

export interface DelveFloorMesh {
  /** 월드 좌표다 */
  position: Float32Array
  /** 넷째 성분은 보행 경계까지의 거리다(build/terrainMesh.ts와 같다) */
  normal: Int8Array
  /** 모래, 벽돌, 둥근 쇠, 쇳물 못인 정도. 나머지는 주철판이다 */
  land: Uint8Array
  /** 방의 가운데에서 잰 자리(m) */
  spot: Float32Array
  index: Uint32Array
}

/** 못인 정도 0~1. 다른 방의 바닥이나 이음 길에 가까우면 없다 */
export function pitShare(map: DelveMap, x: number, z: number): number {
  const room = map.rooms.find(
    (each) => DELVE_LOOKS[each.piece].pit && roomEdge(each, x, z) < PIT_REACH,
  )
  if (!room || roomEdge(room, x, z) < 1.5) return 0
  const { halfX, halfZ } = room.floor
  const isWide = halfX > halfZ
  // 다리의 양옆에만 있다. 끝에는 벽이 선다
  const along = isWide ? Math.abs(x - room.x) - halfX : Math.abs(z - room.z) - halfZ
  if (along > -0.5) return 0
  const others = map.rooms.filter((each) => each !== room)
  return others.every((each) => roomEdge(each, x, z) > 2.5) ? 1 : 0
}

export function buildDelveFloor(map: DelveMap): DelveFloorMesh {
  const { area } = map
  const margin = PIT_REACH + 1
  const fromX = Math.floor(area.x - area.halfX - margin)
  const fromZ = Math.floor(area.z - area.halfZ - margin)
  const wide = Math.ceil(area.x + area.halfX + margin) - fromX
  const deep = Math.ceil(area.z + area.halfZ + margin) - fromZ
  const row = wide + 1
  const ids = new Int32Array(row * (deep + 1)).fill(-1)
  const position: number[] = []
  const normal: number[] = []
  const land: number[] = []
  const spot: number[] = []
  const index: number[] = []
  const vertex = (i: number, j: number): number => {
    const at = j * row + i
    if (ids[at] >= 0) return ids[at]
    const [x, z] = [fromX + i, fromZ + j]
    const room = roomAt(map, x, z)
    const edge = delveEdge(map, x, z)
    const pit = pitShare(map, x, z)
    const { floor } = DELVE_LOOKS[room.piece]
    // 이음 길은 어디서나 주철판이다
    const own = roomEdge(room, x, z) < 0.6 ? 255 : 0
    position.push(x, pit > 0 ? -PIT_DEPTH : 0, z)
    normal.push(0, 127, 0, Math.round(127 * (0.5 + Math.min(Math.max(edge, -4), 4) / 8) - 0.5))
    land.push(
      floor === 'sand' ? own : 0,
      floor === 'brick' ? own : 0,
      floor === 'ring' ? own : 0,
      pit * 255,
    )
    spot.push(x - room.x, z - room.z)
    ids[at] = position.length / 3 - 1
    return ids[at]
  }
  for (let j = 0; j < deep; j++) {
    for (let i = 0; i < wide; i++) {
      const [x, z] = [fromX + i + 0.5, fromZ + j + 0.5]
      if (delveEdge(map, x, z) > APRON && pitShare(map, x, z) === 0) continue
      const [a, b] = [vertex(i, j), vertex(i + 1, j)]
      const [c, d] = [vertex(i, j + 1), vertex(i + 1, j + 1)]
      index.push(a, c, d, a, d, b)
    }
  }
  return {
    position: Float32Array.from(position),
    normal: Int8Array.from(normal),
    land: Uint8Array.from(land),
    spot: Float32Array.from(spot),
    index: Uint32Array.from(index),
  }
}

export interface DelveBake {
  x: number
  z: number
  /** 가로와 세로의 칸 수 */
  width: number
  height: number
  /** R 위에서 드는 빛, G는 쓰지 않는다, B 고정 불, A 벽 밑의 그늘. 청크의 라이트맵과 같은 뜻이다 */
  data: Uint8Array
}

/** 벽 밑이 어두워지는 폭(m) */
const SHELTER = 1.6
/** 하늘이 없는 장소의 바닥. `sky`는 위에서 드는 빛 0~1이고 없으면 어디나 1이다 */
export interface UnderPlan {
  readonly area: DelveMap['area']
  /** 걸을 수 있는 바닥의 끝까지의 거리(m). 안쪽이 음수다 */
  readonly edge: (x: number, z: number) => number
  readonly sky?: (x: number, z: number) => number
}

export const bakeDelve = (
  map: DelveMap,
  colliders: readonly ColliderView[],
  fires: readonly FixedLight[],
): DelveBake =>
  bakeUnder({ area: map.area, edge: (x, z) => delveEdge(map, x, z) }, colliders, fires)

/** 바닥 전체를 한 장에 굽는다. 칸이 0.5 m라 굴은 들어서는 순간에 메인 스레드에서 해도 된다 */
export const bakeUnder = (...given: Parameters<typeof bakeSlices>): DelveBake =>
  finish(bakeSlices(...given))

/** 남은 조각을 이어서 다 한다 */
export function finish<T>(slices: Generator<unknown, T>): T {
  for (;;) {
    const { done, value } = slices.next()
    if (done) return value as T
  }
}

/** 같은 일을 타일 하나씩 나눠 한다. 넓은 거리는 여러 프레임에 걸쳐 굽는다 */
export function* bakeSlices(
  { area, edge, sky = () => 1 }: UnderPlan,
  colliders: readonly ColliderView[],
  fires: readonly FixedLight[],
): Generator<undefined, DelveBake> {
  const x = Math.floor(area.x - area.halfX - APRON)
  const z = Math.floor(area.z - area.halfZ - APRON)
  const width = Math.ceil((2 * (area.halfX + APRON) + 1) / DELVE_TEXEL)
  const height = Math.ceil((2 * (area.halfZ + APRON) + 1) / DELVE_TEXEL)
  const data = new Uint8Array(width * height * 4)
  const TILE = 16
  for (let tz = 0; tz < height; tz += TILE) {
    for (let tx = 0; tx < width; tx += TILE) {
      const cx = x + (tx + TILE / 2) * DELVE_TEXEL
      const cz = z + (tz + TILE / 2) * DELVE_TEXEL
      const half = (TILE / 2) * DELVE_TEXEL * Math.SQRT2
      if (edge(cx, cz) > half + APRON) continue
      const lit = fires.filter((f) => Math.hypot(f.x - cx, f.z - cz) < f.radius + half)
      const near = colliders.filter((c) => Math.hypot(c.x - cx, c.z - cz) < half + 14)
      for (let j = tz; j < Math.min(tz + TILE, height); j++) {
        for (let i = tx; i < Math.min(tx + TILE, width); i++) {
          const [px, pz] = [x + i * DELVE_TEXEL, z + j * DELVE_TEXEL]
          let away = SHELTER
          for (const each of near) away = Math.min(away, distanceTo(each, px, pz))
          const shade = 1 - Math.max(away, 0) / SHELTER
          const at = (j * width + i) * 4
          data[at] = Math.round(255 * sky(px, pz) * (1 - 0.6 * shade))
          data[at + 2] = encodeFixedLight(fixedLight(lit, near, px, 0, pz))
          data[at + 3] = Math.round(255 * (1 - 0.08 * shade))
        }
      }
      yield
    }
  }
  return { x, z, width, height, data }
}

/** 구운 빛을 이어 읽는다. [위에서 드는 빛, 가로등(없음), 고정 불]의 E0 배수 꼴은 sampleBaked와 같다 */
export function sampleDelve(bake: DelveBake, x: number, z: number, out: Float32Array): void {
  const u = Math.min(Math.max((x - bake.x) / DELVE_TEXEL, 0), bake.width - 1.001)
  const v = Math.min(Math.max((z - bake.z) / DELVE_TEXEL, 0), bake.height - 1.001)
  const [i, j] = [Math.floor(u), Math.floor(v)]
  const [fu, fv] = [u - i, v - j]
  const at = (j * bake.width + i) * 4
  const below = at + bake.width * 4
  const { data } = bake
  for (let c = 0; c < 3; c++) {
    const top = data[at + c] * (1 - fu) + data[at + 4 + c] * fu
    const bottom = data[below + c] * (1 - fu) + data[below + 4 + c] * fu
    out[c] = top * (1 - fv) + bottom * fv
  }
  out[0] /= 255
  out[1] = 0
  out[2] = decodeFixedLight(out[2])
}
