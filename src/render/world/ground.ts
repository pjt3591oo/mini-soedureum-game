// 전투 방과 고정 장면의 땅. 높이 0의 작은 평면이라 준비할 때 메인 스레드에서 한 번에 굽는다.
// 높이가 있는 넓은 월드는 streamedGround.ts가 청크로 나눠 붙인다.
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  LinearFilter,
  Mesh,
  RGBAFormat,
  type Scene,
  UnsignedByteType,
} from 'three'
import { CHUNK_SIZE } from '../../shared/constants.ts'
import { bakeChunk, LIGHTMAP_SIZE } from '../build/bake.ts'
import { buildTerrainMesh } from '../build/terrainMesh.ts'
import { HEIGHT_TEXTURE_SIZE, type SharedUniforms } from '../frame/uniforms.ts'
import { sampleBaked } from '../light/bakedSampler.ts'
import { createTerrainMaterial } from '../materials/terrain.ts'
import type { RenderWorld } from '../types.ts'

const heightAt = (_x: number, _z: number) => 0

export interface Ground {
  readonly meshes: readonly Mesh[]
  isWalkable(x: number, z: number): boolean
  heightAt(x: number, z: number): number
  /** 달빛 가시도, 가로등, 고정 불을 `out`에 쓴다 */
  sample(x: number, z: number, out: Float32Array): void
  dispose(): void
}

/** (x, z)가 든 청크와 그 둘레 3×3 가운데 땅이 있는 것을 만든다 */
export function createGround(
  scene: Scene,
  shared: SharedUniforms,
  world: RenderWorld,
  x: number,
  z: number,
): Ground {
  const { ground } = world
  const isWalkable = (px: number, pz: number) =>
    px >= ground.x && px <= ground.x + ground.size && pz >= ground.z && pz <= ground.z + ground.size
  const firstX = Math.floor(x / CHUNK_SIZE) - 1
  const firstZ = Math.floor(z / CHUNK_SIZE) - 1
  const maps = new Map<number, Uint8Array>()
  const meshes: Mesh[] = []
  const textures: DataTexture[] = []
  const keyOf = (cx: number, cz: number) => cz * 4096 + cx

  for (let cz = firstZ; cz < firstZ + 3; cz++) {
    for (let cx = firstX; cx < firstX + 3; cx++) {
      const originX = cx * CHUNK_SIZE
      const originZ = cz * CHUNK_SIZE
      const apart =
        originX >= ground.x + ground.size ||
        originX + CHUNK_SIZE <= ground.x ||
        originZ >= ground.z + ground.size ||
        originZ + CHUNK_SIZE <= ground.z
      if (apart) continue

      const map = bakeChunk({
        originX,
        originZ,
        heightAt,
        flat: true,
        isWalkable,
        colliders: world.colliders,
        // 등과 불이 있는 소품은 M0의 장면에 없다
        lamps: [],
        fires: [],
      })
      maps.set(keyOf(cx, cz), map)
      const texture = new DataTexture(
        map as Uint8Array<ArrayBuffer>,
        LIGHTMAP_SIZE,
        LIGHTMAP_SIZE,
        RGBAFormat,
        UnsignedByteType,
      )
      texture.minFilter = LinearFilter
      texture.magFilter = LinearFilter
      texture.generateMipmaps = false
      texture.needsUpdate = true
      textures.push(texture)

      const data = buildTerrainMesh(originX, originZ, heightAt, isWalkable)
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new BufferAttribute(data.position, 3))
      geometry.setAttribute('aNormal', new BufferAttribute(data.normal, 4, true))
      geometry.setIndex(new BufferAttribute(data.index, 1))
      const mesh = new Mesh(geometry, createTerrainMaterial(shared, texture, originX, originZ))
      mesh.position.set(originX, 0, originZ)
      mesh.updateMatrixWorld()
      mesh.matrixAutoUpdate = false
      mesh.renderOrder = 1
      mesh.userData.look = 'ground'
      scene.add(mesh)
      meshes.push(mesh)
    }
  }

  // 활성 3×3의 높이. 소품의 윗면이 지면에 가까운지 견줄 때 읽는다
  const heights = shared.tHeight.value.image.data as Float32Array
  for (let j = 0; j < HEIGHT_TEXTURE_SIZE; j++) {
    for (let i = 0; i < HEIGHT_TEXTURE_SIZE; i++) {
      heights[j * HEIGHT_TEXTURE_SIZE + i] = heightAt(
        firstX * CHUNK_SIZE + i,
        firstZ * CHUNK_SIZE + j,
      )
    }
  }
  shared.tHeight.value.needsUpdate = true
  shared.uHeightOrigin.value.set(firstX * CHUNK_SIZE, firstZ * CHUNK_SIZE)

  return {
    meshes,
    isWalkable,
    heightAt,
    sample(px, pz, out) {
      const cx = Math.floor(px / CHUNK_SIZE)
      const cz = Math.floor(pz / CHUNK_SIZE)
      sampleBaked(maps.get(keyOf(cx, cz)), px - cx * CHUNK_SIZE, pz - cz * CHUNK_SIZE, out)
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose()
        ;(mesh.material as { dispose(): void }).dispose()
        scene.remove(mesh)
      }
      for (const texture of textures) texture.dispose()
    },
  }
}
