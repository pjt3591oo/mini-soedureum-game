// 청크로 나눠 붙이고 떼는 땅(05의 12.1절, 12.3절). GPU 자원은 25칸을 미리 만들어 돌려 쓴다.
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  LinearFilter,
  Mesh,
  RGBAFormat,
  type Scene,
  type ShaderMaterial,
  Sphere,
  UnsignedByteType,
  type Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three'
import { CHUNK_SIZE } from '../../shared/constants.ts'
import type { FromWorker } from '../../workers/chunk.worker.ts'
import { LIGHTMAP_SIZE } from '../build/bake.ts'
import { CHUNK_ROW, type ChunkData, type ChunkSource, chunkAt } from '../build/chunkBuilder.ts'
import { packColliders } from '../build/colliders.ts'
import { ledgeBoxes } from '../build/ledges.ts'
import { gridHeight, isOpenPoint, settlePools, type TerrainMap } from '../build/terrainMap.ts'
import { buildTerrainIndex, terrainY } from '../build/terrainMesh.ts'
import { HEIGHT_TEXTURE_SIZE, type SharedUniforms } from '../frame/uniforms.ts'
import { sampleBaked } from '../light/bakedSampler.ts'
import { createTerrainMaterial } from '../materials/terrain.ts'
import { createWaterMaterial } from '../materials/water.ts'
import {
  createChunkStreamer,
  type StreamerStats,
  type WorkerEvents,
  type WorkerPort,
} from './chunkStreamer.ts'
import type { Ground } from './ground.ts'
import type { PropStates, StatefulWorld } from './propStates.ts'

/** 붙어 있을 수 있는 청크 5×5 */
const SLOTS = 25
const VERTS = CHUNK_SIZE + 1

/** 못의 바닥을 판 땅과, 지형의 턱을 더한 차폐체 */
export interface SettledWorld {
  world: StatefulWorld
  source: WorldSource
}

/** Worker에 보내는 것에 메인 스레드에서만 읽는 시설의 상태를 더했다 */
export interface WorldSource extends ChunkSource {
  readonly readProps?: () => PropStates
}

export function settleWorld(given: StatefulWorld): SettledWorld | null {
  if (!given.terrain) return null
  const { size, heights, liquid, level } = given.terrain
  const terrain: TerrainMap = {
    ...given.terrain,
    ...(level === undefined
      ? settlePools(size, heights, liquid)
      : { surface: new Float32Array(0) }),
  }
  const world: StatefulWorld = {
    ...given,
    colliders: [...given.colliders, ...ledgeBoxes(terrain)],
  }
  return {
    world,
    source: {
      terrain,
      colliders: packColliders(world.colliders),
      // 생성기가 더 붙인 값까지 옮기지 않는다
      structures: world.structures.map(
        ({ kind, x, z, facing, width, height, depth, state, key }) => ({
          ...{ kind, x, z, facing, width, height, depth },
          ...(state !== undefined && { state }),
          ...(key !== undefined && { key }),
        }),
      ),
      readProps: given.readProps,
    },
  }
}

export interface StreamedGround extends Ground {
  /** 그리기 전에 프레임마다 한 번 */
  follow(x: number, z: number): void
  /** 굴이 빌려 쓴 높이 텍스처를 다음 `follow`에서 다시 채운다 */
  reclaim(): void
  /** 둘레가 준비될 때까지 sim을 멈춘다 */
  readonly waiting: boolean
  /**
   * `where`의 둘레가 GPU에 다 올라갈 때 끝난다. 기다리는 동안에도 그리기가 `follow`를 부르므로
   * 자리를 그때그때 다시 묻는다. 한 자리를 붙들면 둘이 서로의 청크를 끝없이 취소한다
   */
  ready(where: () => { readonly x: number; readonly z: number }): Promise<void>
  dataOf(chunk: number): ChunkData | undefined
  isResident(chunk: number): boolean
  /** 청크가 붙거나 떨어질 때마다 커진다 */
  readonly revision: number
  stats(): StreamerStats & { uploadMaxMs: number }
}

interface Slot {
  mesh: Mesh<BufferGeometry, ShaderMaterial>
  pool: Mesh<BufferGeometry, ShaderMaterial>
  texture: DataTexture
  chunk: number
}

export function createStreamedGround(
  gl: WebGLRenderer,
  scene: Scene,
  shared: SharedUniforms,
  { terrain, colliders, structures }: ChunkSource,
  x: number,
  z: number,
): StreamedGround {
  const pointAt = gridHeight(terrain)
  const isWalkable = isOpenPoint(terrain)
  const heightAt = (px: number, pz: number) => terrainY(pointAt, px, pz)
  const index = new BufferAttribute(buildTerrainIndex(), 1)
  const water = createWaterMaterial(shared)
  const slots = Array.from({ length: SLOTS }, () =>
    createSlot(scene, shared, index, water, terrain),
  )
  let revision = 0
  let uploadMaxMs = 0

  const attach = (chunk: number, data: ChunkData) => {
    const slot = slots.find((each) => each.chunk < 0)
    if (!slot) throw new Error('빈 청크 칸이 없다')
    const start = performance.now()
    slot.chunk = chunk
    const originX = (chunk % CHUNK_ROW) * CHUNK_SIZE
    const originZ = Math.floor(chunk / CHUNK_ROW) * CHUNK_SIZE
    const { mesh, pool, texture } = slot
    // 크기가 같아 GPU의 버퍼와 텍스처를 새로 만들지 않고 내용만 갈아 끼운다
    texture.image.data = data.bake
    texture.needsUpdate = true
    gl.initTexture(texture)
    const { attributes, boundingSphere } = mesh.geometry
    for (const [name, array] of [
      ['position', data.position],
      ['aNormal', data.normal],
      ['aGround', data.ground],
      ['aLand', data.land],
    ] as const) {
      const attribute = attributes[name] as BufferAttribute
      attribute.array = array
      attribute.needsUpdate = true
    }
    const half = CHUNK_SIZE / 2
    boundingSphere?.center.set(half, (data.low + data.high) / 2, half)
    if (boundingSphere) {
      boundingSphere.radius = Math.hypot(half, half, (data.high - data.low) / 2)
    }
    ;(mesh.material.uniforms.uChunkOrigin.value as Vector2).set(originX, originZ)
    for (const each of [mesh, pool]) {
      each.position.set(originX, 0, originZ)
      each.updateMatrixWorld()
    }
    mesh.visible = true
    if (data.pools.length > 0) {
      pool.geometry.dispose()
      pool.geometry = new BufferGeometry()
      setPool(pool.geometry, data.pools)
      pool.geometry.boundingSphere = boundingSphere?.clone() ?? null
      pool.visible = true
    }
    revision += 1
    uploadMaxMs = Math.max(uploadMaxMs, performance.now() - start)
  }
  const detach = (chunk: number) => {
    const slot = slots.find((each) => each.chunk === chunk)
    if (!slot) return
    slot.chunk = -1
    slot.mesh.visible = false
    if (slot.pool.visible) slot.pool.geometry.dispose()
    slot.pool.visible = false
    revision += 1
  }

  const streamer = createChunkStreamer({
    source: { terrain, colliders, structures },
    spawn: spawnWorker,
    attach,
    detach,
    onLate(chunk, distance) {
      if (import.meta.env.DEV || import.meta.env.MODE === 'verify') {
        console.error(`[스트리밍] 청크 ${chunk}가 ${distance.toFixed(1)} m 앞에서 늦었다`)
      }
    },
    onTrouble: (message) => console.warn(`[스트리밍] ${message}`),
  })

  let heightChunk = -1
  /** 활성 3×3의 높이. 원천이 메인 스레드에 있어 Worker를 기다리지 않는다 */
  const recenterHeights = (px: number, pz: number) => {
    const chunk = chunkAt(px, pz)
    if (chunk === heightChunk) return
    heightChunk = chunk
    const originX = (Math.floor(px / CHUNK_SIZE) - 1) * CHUNK_SIZE
    const originZ = (Math.floor(pz / CHUNK_SIZE) - 1) * CHUNK_SIZE
    const heights = shared.tHeight.value.image.data as Float32Array
    for (let j = 0; j < HEIGHT_TEXTURE_SIZE; j++) {
      for (let i = 0; i < HEIGHT_TEXTURE_SIZE; i++) {
        heights[j * HEIGHT_TEXTURE_SIZE + i] = pointAt(originX + i, originZ + j)
      }
    }
    shared.tHeight.value.needsUpdate = true
    shared.uHeightOrigin.value.set(originX, originZ)
  }

  const follow = (px: number, pz: number) => {
    recenterHeights(px, pz)
    streamer.update(px, pz)
  }
  follow(x, z)

  return {
    meshes: slots.map(({ mesh }) => mesh),
    isWalkable,
    heightAt,
    sample(px, pz, out) {
      const map = streamer.dataOf(chunkAt(px, pz))?.bake
      sampleBaked(map, modulo(px), modulo(pz), out)
    },
    follow,
    reclaim() {
      heightChunk = -1
    },
    get waiting() {
      return streamer.waiting
    },
    async ready(where) {
      const followNow = () => {
        const { x: px, z: pz } = where()
        follow(px, pz)
      }
      followNow()
      while (streamer.waiting) {
        await new Promise((resolve) => setTimeout(resolve, 4))
        followNow()
      }
    },
    dataOf: streamer.dataOf,
    isResident: streamer.isResident,
    get revision() {
      return revision
    },
    stats: () => ({ ...streamer.stats(), uploadMaxMs }),
    dispose() {
      streamer.dispose()
      water.dispose()
      for (const { mesh, pool, texture } of slots) {
        for (const each of [mesh, pool]) {
          each.geometry.dispose()
          scene.remove(each)
        }
        mesh.material.dispose()
        texture.dispose()
      }
    },
  }
}

const modulo = (at: number) => at - Math.floor(at / CHUNK_SIZE) * CHUNK_SIZE

/** three는 `position`이 없는 메시를 그리지 않는다. 같은 버퍼를 두 이름으로 건다 */
function setPool(geometry: BufferGeometry, pools: Float32Array): void {
  const attribute = new BufferAttribute(pools, 4)
  geometry.setAttribute('position', attribute)
  geometry.setAttribute('aPool', attribute)
}

function createSlot(
  scene: Scene,
  shared: SharedUniforms,
  index: BufferAttribute,
  water: ShaderMaterial,
  { deepYards, sunken }: TerrainMap,
): Slot {
  const texture = new DataTexture(
    new Uint8Array(LIGHTMAP_SIZE * LIGHTMAP_SIZE * 4),
    LIGHTMAP_SIZE,
    LIGHTMAP_SIZE,
    RGBAFormat,
    UnsignedByteType,
  )
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = false

  const geometry = new BufferGeometry()
  const points = VERTS * VERTS
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points * 3), 3))
  geometry.setAttribute('aNormal', new BufferAttribute(new Int8Array(points * 4), 4, true))
  geometry.setAttribute('aGround', new BufferAttribute(new Uint8Array(points * 4), 4, true))
  geometry.setAttribute('aLand', new BufferAttribute(new Uint8Array(points * 4), 4, true))
  geometry.setIndex(index)
  geometry.boundingSphere = new Sphere(new Vector3(), 0)
  const mesh = new Mesh(
    geometry,
    createTerrainMaterial(shared, texture, 0, 0, true, deepYards, sunken),
  )
  mesh.renderOrder = 1
  mesh.userData.look = 'ground'

  // 빈 삼각형 하나로 첫 프레임에 파이프라인을 만들어 둔다
  const empty = new BufferGeometry()
  setPool(empty, new Float32Array(12))
  empty.boundingSphere = new Sphere(new Vector3(), 1e6)
  const pool = new Mesh(empty, water)
  pool.renderOrder = 2.5
  pool.userData.warm = true

  for (const each of [mesh, pool]) {
    each.visible = false
    scene.add(each)
  }
  return { mesh, pool, texture, chunk: -1 }
}

function spawnWorker({ message, died }: WorkerEvents): WorkerPort {
  const worker = new Worker(new URL('../../workers/chunk.worker.ts', import.meta.url), {
    type: 'module',
  })
  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => message(data)
  worker.onerror = (event) => died(event.message || '알 수 없는 오류')
  worker.onmessageerror = () => died('메시지를 풀지 못했다')
  return {
    post: (data) => worker.postMessage(data),
    terminate: () => worker.terminate(),
  }
}
