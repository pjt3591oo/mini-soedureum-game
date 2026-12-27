// 지면 표식의 인스턴스(05의 13절). 매질 고리 → 겹고리 → 담금 고리·끓음 띠 → 예고의 차례로 덮는다.
import {
  BufferAttribute,
  type BufferGeometry,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
} from 'three'
import type { Medium } from '../../shared/ids.ts'
import {
  buildPlateMesh,
  PLATE_SIZES,
  type PlateSpot,
  placePlate,
  tilePlates,
} from '../build/plate.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { createMarkerMaterial } from '../materials/marker.ts'

/** 셰이더(marker.frag)와 같은 번호 */
const KIND = { circle: 0, sector: 1, lane: 2, feet: 3, boil: 4, quench: 5, medium: 6 } as const
const MEDIUM_INDEX: Record<Medium, number> = { water: 0, oil: 1, ash: 2 }
/** 묶음의 차례가 덮는 차례다 */
const GROUPS = { medium: 0, feet: 1, signal: 2, telegraph: 3 } as const
type Group = keyof typeof GROUPS
const MAX_PER_GROUP = 32
const FIRST_ORDER = 5

export interface Markers {
  /** `sees`는 모서리가 (x, z)이고 한 변이 `size`인 판이 화면에 걸치는가. 예고의 판은 걸치는 것만 그린다 */
  begin(sees?: (x: number, z: number, size: number) => boolean): void
  /** `light/shapes.ts`가 채운 예고 칸 하나. `bright`는 취소돼 옅어지는 예고의 남은 비율이고 `fill`은 채움의 진하기다 */
  telegraph(a: Float32Array, b: Float32Array, at: number, bright?: number, fill?: number): void
  /** 열기 0~100과 강공격을 모은 비율 0~1. 모으는 동안에만 겹고리 바깥에 호가 하나 더 선다 */
  feetRings(x: number, z: number, heat: number, charge: number): void
  boilBand(x: number, z: number, radius: number, held: boolean, pulse: number): void
  /** `level`은 둘레를 그은 정도 0~1이다 */
  quenchRing(x: number, z: number, radius: number, pulse: number, level: number): void
  mediumRing(x: number, z: number, radius: number, medium: Medium): void
  finish(): void
  dispose(): void
}

/** 띠가 32 m 판에 걸치는가. 판을 감싼 원으로 넉넉히 본다 */
function touchesLane(
  { size, x, z }: PlateSpot,
  fromX: number,
  fromZ: number,
  facing: number,
  length: number,
  spread: number,
): boolean {
  const half = PLATE_SIZES[size] / 2
  const [dx, dz] = [x + half - fromX, z + half - fromZ]
  const along = dx * Math.cos(facing) + dz * Math.sin(facing)
  const across = Math.abs(dz * Math.cos(facing) - dx * Math.sin(facing))
  const reach = half * Math.SQRT2
  return along > -reach && along < length + reach && across < spread + reach
}

export function createMarkers(scene: Scene, shared: SharedUniforms): Markers {
  const material = createMarkerMaterial(shared)
  const plates = PLATE_SIZES.map((size) => {
    const { position, index } = buildPlateMesh(size)
    return { position: new BufferAttribute(position, 3), index: new BufferAttribute(index, 1) }
  })
  const layers = Object.values(GROUPS).flatMap((group) =>
    plates.map(({ position, index }) => {
      const geometry = new InstancedBufferGeometry()
      geometry.setAttribute('position', position)
      geometry.setIndex(index)
      const attributes = ['iPlace', 'iShape', 'iLook'].map((name) => {
        const attribute = new InstancedBufferAttribute(new Float32Array(MAX_PER_GROUP * 4), 4)
        attribute.setUsage(DynamicDrawUsage)
        geometry.setAttribute(name, attribute)
        return attribute
      })
      geometry.instanceCount = 0
      const mesh = new Mesh<BufferGeometry>(geometry, material)
      mesh.frustumCulled = false
      mesh.visible = false
      mesh.renderOrder = FIRST_ORDER + group * 0.1
      mesh.userData.look = 'marker'
      scene.add(mesh)
      return { mesh, geometry, attributes }
    }),
  )
  let isSeen: Parameters<Markers['begin']>[0]
  const spot: PlateSpot = { size: 0, x: 0, z: 0 }
  /** 띠 하나를 덮는 판들. 부를 때마다 다시 쓴다 */
  const tiles: PlateSpot[] = []

  const add = (
    group: Group,
    kind: number,
    x: number,
    z: number,
    facing: number,
    size: number,
    spread: number,
    bright: number,
    progress: number,
    fill = 1,
    inner = 0,
  ) => {
    if (group === 'telegraph' && isSeen?.(spot.x, spot.z, PLATE_SIZES[spot.size]) === false) return
    const layer = layers[GROUPS[group] * PLATE_SIZES.length + spot.size]
    const at = layer.geometry.instanceCount
    if (at >= MAX_PER_GROUP) return
    layer.geometry.instanceCount = at + 1
    const [place, shape, look] = layer.attributes
    place.setXYZW(at, x, z, facing, kind)
    shape.setXYZW(at, size, spread, inner, 1 - fill)
    look.setXYZW(at, bright, progress, spot.x, spot.z)
  }
  const ring = (
    group: Group,
    kind: number,
    x: number,
    z: number,
    reach: number,
    size: number,
    spread: number,
    bright: number,
    progress = 0,
  ) => {
    placePlate(x - reach, z - reach, x + reach, z + reach, spot)
    add(group, kind, x, z, 0, size, spread, bright, progress)
  }

  return {
    begin(sees) {
      isSeen = sees
      for (const { geometry } of layers) geometry.instanceCount = 0
    },
    telegraph(a, b, at, bright = 1, fill = 1) {
      const o = at * 4
      const [x, z, kind, progress] = [a[o], a[o + 1], a[o + 2], a[o + 3]]
      const [size, spread, facing] = [b[o], b[o + 1], b[o + 2]]
      if (kind === KIND.lane) {
        const dx = Math.cos(facing)
        const dz = Math.sin(facing)
        const endX = x + dx * size
        const endZ = z + dz * size
        const wideX = Math.abs(dz) * spread
        const wideZ = Math.abs(dx) * spread
        // 60 m의 진자 띠는 가장 큰 판에도 담기지 않아 판을 나눠 잇는다
        tilePlates(
          Math.min(x, endX) - wideX,
          Math.min(z, endZ) - wideZ,
          Math.max(x, endX) + wideX,
          Math.max(z, endZ) + wideZ,
          tiles,
        )
        for (const { size: order, x: tileX, z: tileZ } of tiles) {
          spot.size = order
          spot.x = tileX
          spot.z = tileZ
          if (tiles.length === 1 || touchesLane(spot, x, z, facing, size, spread)) {
            add('telegraph', kind, x, z, facing, size, spread, bright, progress, fill)
          }
        }
        return
      }
      placePlate(x - size, z - size, x + size, z + size, spot)
      add('telegraph', kind, x, z, facing, size, spread, bright, progress, fill, b[o + 3])
    },
    feetRings(x, z, heat, charge) {
      ring('feet', KIND.feet, x, z, charge > 0 ? 1.55 : 1.3, heat, charge, 1)
    },
    boilBand(x, z, radius, held, pulse) {
      ring('signal', KIND.boil, x, z, radius + 0.1, radius, held ? 1 : 0, held ? 0.5 : pulse)
    },
    quenchRing(x, z, radius, pulse, level) {
      ring('signal', KIND.quench, x, z, radius + 0.1, radius, 0, pulse, level)
    },
    mediumRing(x, z, radius, medium) {
      ring('medium', KIND.medium + MEDIUM_INDEX[medium], x, z, radius + 0.15, radius, 0, 1)
    },
    finish() {
      for (const { mesh, geometry, attributes } of layers) {
        mesh.visible = geometry.instanceCount > 0
        if (mesh.visible) for (const each of attributes) each.needsUpdate = true
      }
    },
    dispose() {
      material.dispose()
      for (const { mesh, geometry } of layers) {
        geometry.dispose()
        scene.remove(mesh)
      }
    },
  }
}
