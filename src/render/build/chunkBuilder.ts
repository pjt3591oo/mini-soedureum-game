// 청크 하나의 메시, 라이트맵, 소품이 받는 빛, 수면(06의 9.5절). Worker가 부르고, Worker가 없으면 메인 스레드가 부른다.
import type { Structure } from '../../data/world/structures.ts'
import { CHUNK_SIZE } from '../../shared/constants.ts'
import { type BakeInput, bakeRows, fixedLight, LIGHTMAP_SIZE, moonVisibility } from './bake.ts'
import { boundingRadius, unpackColliders } from './colliders.ts'
import { landShare, yardAway } from './farLands.ts'
import { runShare } from './foundryFloor.ts'
import { sunkenShare } from './sunkenFloor.ts'
import {
  ashDepth,
  burntAt,
  gridHeight,
  isOpenPoint,
  LIQUID,
  pavedDistance,
  type TerrainMap,
} from './terrainMap.ts'
import { buildTerrainMesh, terrainY } from './terrainMesh.ts'

/** 월드 한 변의 청크 수. 청크 번호는 `행 × 16 + 열`이다. 점등 텍스처의 텍셀 번호와 같다 */
export const CHUNK_ROW = 16
export const chunkAt = (x: number, z: number) =>
  Math.floor(z / CHUNK_SIZE) * CHUNK_ROW + Math.floor(x / CHUNK_SIZE)

/** 만드는 데 드는 자료. Worker마다 사본을 한 번 받는다 */
export interface ChunkSource {
  readonly terrain: TerrainMap
  /** `packColliders`가 담은 것. 지형의 턱도 들어 있다 */
  readonly colliders: Float32Array
  readonly structures: readonly Structure[]
}

export interface ChunkData {
  /** 격자점의 지역 좌표와 법선. 삼각형의 차례는 청크마다 같아 넣지 않는다 */
  readonly position: Float32Array<ArrayBuffer>
  readonly normal: Int8Array<ArrayBuffer>
  /** 격자점마다 길의 가장자리까지의 거리, 물가에 가까운 정도, 쌓인 재, 불에 덴 정도. 셰이더의 짝은 terrain.frag다 */
  readonly ground: Uint8Array<ArrayBuffer>
  /** 격자점마다 찌끼벌인 정도, 식은 능선인 정도, 보스의 터 가운데까지의 거리, 안뜰의 쇳물 줄기에 가까운 정도. 짝은 farGround.glsl과 foundryGround.glsl이다 */
  readonly land: Uint8Array<ArrayBuffer>
  /** R 달빛, G 가로등, B 고정 불, A AO */
  readonly bake: Uint8Array<ArrayBuffer>
  /** 이 청크에 선 소품마다 달빛, 가로등, 고정 불. 순서는 `structures`와 같다 */
  readonly props: Float32Array<ArrayBuffer>
  /** 수면의 삼각형. x, y, z와 액체의 종류 */
  readonly pools: Float32Array<ArrayBuffer>
  readonly low: number
  readonly high: number
}

/** 옮길 때 넘기는 버퍼 */
export const buffersOf = (data: ChunkData): ArrayBuffer[] =>
  [data.position, data.normal, data.ground, data.land, data.bake, data.props, data.pools].map(
    ({ buffer }) => buffer,
  )

/** `structures`에서 청크마다 거기 선 소품의 번호 */
export function structuresByChunk(structures: readonly Structure[]): Map<number, number[]> {
  const found = new Map<number, number[]>()
  structures.forEach(({ x, z }, index) => {
    const chunk = chunkAt(x, z)
    const list = found.get(chunk)
    if (list) list.push(index)
    else found.set(chunk, [index])
  })
  return found
}

/** 이보다 먼 길은 재지 않는다(m). 셰이더의 PAVED_REACH와 같다 */
const PAVED_REACH = 8
/** 물가에서 이만큼까지 땅이 젖는다(m) */
const SHORE_REACH = 2.5

export type BuildSteps = Generator<void, ChunkData>
export type ChunkBuilder = (chunk: number) => BuildSteps

export function createChunkBuilder({ terrain, colliders, structures }: ChunkSource): ChunkBuilder {
  const pointAt = gridHeight(terrain)
  const heightAt = (x: number, z: number) => terrainY(pointAt, x, z)
  const isOpen = isOpenPoint(terrain)
  const { size, open } = terrain
  const isWalkable = (x: number, z: number) =>
    x >= 0 && z >= 0 && x < size && z < size && open[Math.floor(z) * size + Math.floor(x)] !== 0
  const all = unpackColliders(colliders)
  const byChunk = structuresByChunk(structures)
  const lights = { lamps: terrain.lamps, fires: terrain.fires }

  return function* build(chunk) {
    const originX = (chunk % CHUNK_ROW) * CHUNK_SIZE
    const originZ = Math.floor(chunk / CHUNK_ROW) * CHUNK_SIZE
    const mesh = buildTerrainMesh(originX, originZ, pointAt, isOpen)
    const ground = groundOf(terrain, originX, originZ)
    let low = Number.POSITIVE_INFINITY
    let high = Number.NEGATIVE_INFINITY
    for (let i = 1; i < mesh.position.length; i += 3) {
      low = Math.min(low, mesh.position[i])
      high = Math.max(high, mesh.position[i])
    }
    yield
    // 이 청크에 그림자를 드리울 수 없는 것을 먼저 버린다
    const near = all.filter((each) => {
      const reach = boundingRadius(each) + Math.max((each.top - low) * 1.1, 2)
      const outX = Math.max(originX - each.x, each.x - originX - CHUNK_SIZE)
      const outZ = Math.max(originZ - each.z, each.z - originZ - CHUNK_SIZE)
      return Math.max(outX, outZ) < reach
    })
    const input = { originX, originZ, heightAt, flat: false, isWalkable, colliders: near }
    const bake = new Uint8Array(LIGHTMAP_SIZE * LIGHTMAP_SIZE * 4)
    const spots = byChunk.get(chunk) ?? []
    const isNear = (x: number, z: number, radius: number) =>
      x > originX - radius &&
      z > originZ - radius &&
      x < originX + CHUNK_SIZE + radius &&
      z < originZ + CHUNK_SIZE + radius
    const lit: BakeInput = {
      ...input,
      lamps: lights.lamps.filter(({ x, z, radius }) => isNear(x, z, radius + 3)),
      fires: lights.fires.filter(({ x, z, radius }) => isNear(x, z, radius + 3)),
    }
    yield* bakeRows(lit, bake)
    const props = new Float32Array(spots.length * 3)
    spots.forEach((index, i) => {
      props.set(bakeStructure(structures[index], lit), i * 3)
    })
    return {
      position: mesh.position as Float32Array<ArrayBuffer>,
      normal: mesh.normal as Int8Array<ArrayBuffer>,
      ground,
      land: landOf(terrain, originX, originZ),
      bake,
      props,
      pools: poolsOf(terrain, originX, originZ),
      low,
      high,
    }
  }
}

/** 끝까지 한 번에 만든다 */
export function finish(steps: BuildSteps): ChunkData {
  for (;;) {
    const { done, value } = steps.next()
    if (done) return value
  }
}

const VERTS = CHUNK_SIZE + 1

function groundOf(terrain: TerrainMap, originX: number, originZ: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(VERTS * VERTS * 4)
  const half = CHUNK_SIZE / 2
  const center = { x: originX + half, z: originZ + half }
  const paved = pavedDistance(terrain.paved, center, half * Math.SQRT2, PAVED_REACH)
  const { size, liquid, ash } = terrain
  const ashAt = ash && ashDepth(ash)
  const burnt =
    ash &&
    burntAt({
      ...ash,
      burns: ash.burns.filter(
        ({ x, z, radius }) => Math.hypot(x - center.x, z - center.z) < half * Math.SQRT2 + radius,
      ),
    })
  const reach = Math.ceil(SHORE_REACH)
  /** 가장 가까운 액체 칸까지의 거리(m) */
  const shoreAt = (x: number, z: number) => {
    let least = SHORE_REACH
    for (let j = Math.max(z - reach, 0); j < Math.min(z + reach, size); j++) {
      for (let i = Math.max(x - reach, 0); i < Math.min(x + reach, size); i++) {
        if (liquid[j * size + i] === LIQUID.none) continue
        const outX = Math.max(i - x, x - i - 1, 0)
        const outZ = Math.max(j - z, z - j - 1, 0)
        least = Math.min(least, Math.hypot(outX, outZ))
      }
    }
    return least
  }
  for (let j = 0; j < VERTS; j++) {
    for (let i = 0; i < VERTS; i++) {
      const at = (j * VERTS + i) * 4
      const road = Math.max(paved(originX + i, originZ + j), -PAVED_REACH)
      out[at] = Math.round(255 * (0.5 + (0.5 * road) / PAVED_REACH))
      out[at + 1] = Math.round(255 * (1 - shoreAt(originX + i, originZ + j) / SHORE_REACH))
      if (ashAt) out[at + 2] = Math.round(255 * ashAt(originX + i, originZ + j))
      if (burnt) out[at + 3] = Math.round(255 * burnt(originX + i, originZ + j))
    }
  }
  return out
}

function landOf(terrain: TerrainMap, originX: number, originZ: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(VERTS * VERTS * 4)
  const { slag, ridge, foundry } = terrain
  if (terrain.sunken) {
    for (let i = 0; i < VERTS * VERTS; i++)
      sunkenShare(originX + (i % VERTS), originZ + Math.floor(i / VERTS)).forEach((share, k) => {
        out[i * 4 + k] = Math.round(255 * share)
      })
    return out
  }
  if (!slag && !ridge && !foundry) return out
  for (let j = 0; j < VERTS; j++) {
    for (let i = 0; i < VERTS; i++) {
      const at = (j * VERTS + i) * 4
      const [x, z] = [originX + i, originZ + j]
      if (slag) out[at] = Math.round(255 * landShare(slag, x, z))
      if (ridge) out[at + 1] = Math.round(255 * landShare(ridge, x, z))
      out[at + 2] = Math.round(255 * yardAway([slag, ridge], x, z))
      if (foundry) out[at + 3] = Math.round(255 * runShare(foundry, x, z))
    }
  }
  return out
}

const QUAD = [
  [0, 0],
  [0, 1],
  [1, 1],
  [0, 0],
  [1, 1],
  [1, 0],
] as const
/** 이어진 물의 판 한 변(m). 땅에 묻힌 데까지 넓게 깔아 물가가 칸을 따라 꺾이지 않는다 */
const SHEET = 4

function poolsOf(terrain: TerrainMap, originX: number, originZ: number): Float32Array<ArrayBuffer> {
  const { size, liquid, surface, level, oilLevel = level } = terrain
  const out: number[] = []
  if (level !== undefined) {
    const kindIn = (left: number, top: number) => {
      for (let z = top; z < top + SHEET; z++) {
        for (let x = left; x < left + SHEET; x++) {
          const kind = liquid[z * size + x]
          if (kind !== LIQUID.none) return kind
        }
      }
      return LIQUID.none
    }
    for (let j = 0; j < CHUNK_SIZE; j += SHEET) {
      for (let i = 0; i < CHUNK_SIZE; i += SHEET) {
        const kind = kindIn(originX + i, originZ + j)
        if (kind === LIQUID.none) continue
        const y = kind === LIQUID.oil ? (oilLevel ?? level) : level
        for (const [di, dj] of QUAD) out.push(i + di * SHEET, y, j + dj * SHEET, kind)
      }
    }
    return new Float32Array(out)
  }
  for (let j = 0; j < CHUNK_SIZE; j++) {
    for (let i = 0; i < CHUNK_SIZE; i++) {
      const cell = (originZ + j) * size + originX + i
      const kind = liquid[cell]
      if (kind === LIQUID.none) continue
      const y = surface[cell]
      for (const [di, dj] of QUAD) out.push(i + di, y, j + dj, kind)
    }
  }
  return new Float32Array(out)
}

const AROUND = Array.from({ length: 8 }, (_, i) => (i / 8) * 2 * Math.PI)

/** 바닥 둘레 8점의 평균(05의 8.4절). 달빛은 자기 그림자를 뺀다. 가로등은 점등을 곱하기 전이다 */
function bakeStructure(each: Structure, input: BakeInput): [number, number, number] {
  const own = input.colliders.find((c) => Math.hypot(c.x - each.x, c.z - each.z) < 0.01)
  const cos = Math.cos(each.facing)
  const sin = Math.sin(each.facing)
  const halfX = each.width / 2 + 0.3
  const halfZ = each.depth / 2 + 0.3
  const floor = input.heightAt(each.x, each.z)
  const near = input.colliders.filter(
    (c) =>
      Math.hypot(c.x - each.x, c.z - each.z) <
      Math.hypot(halfX, halfZ) + boundingRadius(c) + Math.max(c.top - floor + 1, 0) * 1.1,
  )
  const between = input.colliders.filter(
    (c) => c !== own && Math.hypot(c.x - each.x, c.z - each.z) < 12,
  )
  // 굴뚝 끝의 불은 제 몸의 위에 있어 제 옆면을 비추지 못한다
  const fires = input.fires.filter(
    (light) => light.y < floor + 5 || Math.hypot(light.x - each.x, light.z - each.z) > 0.01,
  )
  const sum: [number, number, number] = [0, 0, 0]
  for (const angle of AROUND) {
    // 정사각형 둘레로 민 여덟 방향을 바닥의 폭과 깊이에 맞춘다
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const stretch = 1 / Math.max(Math.abs(c), Math.abs(s))
    const along = c * stretch * halfX
    const across = s * stretch * halfZ
    const x = each.x + along * cos - across * sin
    const z = each.z + along * sin + across * cos
    const y = input.heightAt(x, z)
    sum[0] += moonVisibility(input, near, x, y, z, own) / AROUND.length
    sum[1] += fixedLight(input.lamps, between, x, y, z) / AROUND.length
    sum[2] += fixedLight(fires, between, x, y, z) / AROUND.length
  }
  return sum
}
