// 전투 방과 고정 장면의 정적 소품. 종류와 모양마다 InstancedMesh 하나를 쓴다(05의 12.2절).
import {
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  type Object3D,
  type Scene,
} from 'three'
import { CHUNK_SIZE } from '../../shared/constants.ts'
import { moonVisibility } from '../build/bake.ts'
import { boundingRadius } from '../build/colliders.ts'
import type { MeshData } from '../build/meshBuilder.ts'
import {
  buildStructureMesh,
  isStretched,
  type MeshKind,
  meshKeyOf,
  statesOf,
} from '../build/structureMesh.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { POND_PAINTS } from '../materials/palette.ts'
import { createPropMaterial } from '../materials/surface.ts'
import type { RenderWorld } from '../types.ts'
import { debrisSpots } from './debris.ts'
import type { Ground } from './ground.ts'

export interface Props {
  readonly meshes: readonly Object3D[]
  dispose(): void
}

export function toGeometry({ position, normal, color, anchor }: MeshData): BufferGeometry {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('aNormal', new BufferAttribute(normal, 4, true))
  geometry.setAttribute('aColor', new BufferAttribute(color, 4, true))
  geometry.setAttribute('aAnchor', new BufferAttribute(anchor, 4))
  return geometry
}

/** 세계의 구조물과, 보행 경계 밖에 흩는 돌 무더기 */
type Structure = Omit<RenderWorld['structures'][number], 'kind'> & { readonly kind: MeshKind }

export function createProps(
  scene: Scene,
  shared: SharedUniforms,
  world: RenderWorld,
  ground: Ground,
  x: number,
  z: number,
): Props {
  const material = createPropMaterial(shared)
  const groups = new Map<string, Structure[]>()
  const placed: readonly Structure[] = [
    ...world.structures,
    ...debrisSpots(ground.isWalkable, x, z),
  ]
  for (const each of placed) {
    if (!isActive(each.x, x) || !isActive(each.z, z)) continue
    const key = meshKeyOf(each, statesOf(each)[0])
    const group = groups.get(key)
    if (group) group.push(each)
    else groups.set(key, [each])
  }

  const matrix = new Matrix4()
  const meshes = [...groups.values()].map((list) => {
    const [first] = list
    const geometry = toGeometry(buildStructureMesh(first, statesOf(first)[0], POND_PAINTS))
    const baked = new Float32Array(list.length * 4)
    const mesh = new InstancedMesh(geometry, material, list.length)
    list.forEach((each, i) => {
      matrix.makeRotationY(-each.facing)
      // 채움 소품과 더미만 크기가 제각각이다. 나머지는 모듈의 크기 그대로다
      if (isStretched(each)) scaleColumns(matrix, each.width, each.height, each.depth)
      matrix.setPosition(each.x, ground.heightAt(each.x, each.z), each.z)
      mesh.setMatrixAt(i, matrix)
      baked.set(bakeStructure(each, world, ground), i * 4)
    })
    geometry.setAttribute('iBaked', new InstancedBufferAttribute(baked, 4))
    mesh.frustumCulled = false
    mesh.renderOrder = 2
    mesh.userData.look = 'prop'
    scene.add(mesh)
    return mesh
  })
  return {
    meshes,
    dispose() {
      material.dispose()
      for (const mesh of meshes) {
        mesh.geometry.dispose()
        mesh.dispose()
        scene.remove(mesh)
      }
    },
  }
}

export function scaleColumns(matrix: Matrix4, x: number, y: number, z: number): void {
  const e = matrix.elements
  for (let row = 0; row < 3; row++) {
    e[row] *= x
    e[4 + row] *= y
    e[8 + row] *= z
  }
}

/** 같은 축에서 이웃한 청크까지인가. 넓은 월드는 worldProps.ts가 40 m로 추린다 */
const isActive = (at: number, center: number) =>
  Math.abs(Math.floor(at / CHUNK_SIZE) - Math.floor(center / CHUNK_SIZE)) <= 1

const around = Array.from({ length: 8 }, (_, i) => (i / 8) * 2 * Math.PI)

/**
 * 바닥 둘레 8점의 평균. 달빛은 자기 그림자를 빼고 다시 구한다. 면이 등졌는지는 면 항이 정하므로,
 * 자기 그림자까지 넣으면 달을 보는 면이 절반으로 어두워진다.
 */
function bakeStructure(each: Structure, world: RenderWorld, ground: Ground): number[] {
  const own = world.colliders.find((c) => c.x === each.x && c.z === each.z)
  const reach = (own ? boundingRadius(own) : Math.max(each.width, each.depth) / 2) + 0.3
  const near = world.colliders.filter(
    (c) => Math.hypot(c.x - each.x, c.z - each.z) < reach + boundingRadius(c) + c.top * 1.1,
  )
  const cos = Math.cos(each.facing)
  const sin = Math.sin(each.facing)
  const halfX = each.width / 2 + 0.3
  const halfZ = each.depth / 2 + 0.3
  const sampled = new Float32Array(3)
  const sum = [0, 0, 0]
  for (const angle of around) {
    // 정사각형 둘레로 민 여덟 방향을 바닥의 폭과 깊이에 맞춘다
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const stretch = 1 / Math.max(Math.abs(c), Math.abs(s))
    const along = c * stretch * halfX
    const across = s * stretch * halfZ
    const px = each.x + along * cos - across * sin
    const pz = each.z + along * sin + across * cos
    ground.sample(px, pz, sampled)
    sum[0] += moonVisibility(
      { heightAt: ground.heightAt, flat: true },
      near,
      px,
      ground.heightAt(px, pz),
      pz,
      own,
    )
    sum[1] += sampled[1]
    sum[2] += sampled[2]
  }
  return [sum[0] / 8, sum[1] / 8, sum[2] / 8, 1]
}
