// 넓은 월드의 소품(05의 12.2절). 종류와 모양마다 InstancedMesh 하나에 가까운 것만 담는다.
import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  type Scene,
} from 'three'
import type { Structure } from '../../data/world/structures.ts'
import { chunkAt, structuresByChunk } from '../build/chunkBuilder.ts'
import { landShare } from '../build/farLands.ts'
import { yardShare } from '../build/foundryFloor.ts'
import { gateLeafPoses } from '../build/pondMesh.ts'
import {
  buildStructureMesh,
  isStretched,
  meshKeyOf,
  type Shaped,
  statesOf,
} from '../build/structureMesh.ts'
import { ashDepth } from '../build/terrainMap.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { POND_PAINTS } from '../materials/palette.ts'
import { createPropMaterial } from '../materials/surface.ts'
import type { PropStates } from './propStates.ts'
import { type Props, scaleColumns, toGeometry } from './props.ts'
import type { StreamedGround, WorldSource } from './streamedGround.ts'

/** 길섶의 나무는 풀과 함께 그린다(flora.ts) */
const isDrawn = ({ kind }: Pick<Structure, 'kind'>) => kind !== 'wayTree'
/** 담는 거리와, 다시 담기까지 움직이는 거리(m) */
const REACH = 40
const REFILL_AFTER = 8
/** 문이 다 열리기까지의 틱 */
const SWING_TICKS = 70

export interface WorldProps extends Props {
  /** 프레임마다 한 번. 움직였거나 청크가 바뀌었을 때만 다시 담는다 */
  follow(x: number, z: number): void
}

interface Layer {
  mesh: InstancedMesh
  baked: InstancedBufferAttribute
}
interface Placed {
  each: Shaped
  /** 상태마다의 층. 바뀌지 않는 것은 하나다 */
  layers: ReadonlyMap<string | undefined, Layer>
  layer: Layer
  matrix: Matrix4
  chunk: number
  /** 청크의 `props`에서 차지하는 순번 */
  order: number
  /** 쌓인 재 0~1, 찌끼벌이면 1~2, 식은 능선이면 2~3, 안뜰이면 3~4. 셰이더의 짝은 ash.glsl의 ashOn, farGround.glsl의 farStain, foundryGround.glsl의 foundryStain이다 */
  ash: number
  x: number
  z: number
}

export function createWorldProps(
  scene: Scene,
  shared: SharedUniforms,
  { structures, readProps, terrain }: WorldSource,
  ground: StreamedGround,
): WorldProps {
  const material = createPropMaterial(shared)
  const layers = new Map<string, Layer>()
  const capacity = mostWithin(structures.filter(isDrawn), (each) =>
    meshKeyOf(each, statesOf(each)[0]),
  )
  const makeLayer = (each: Shaped, state: string | undefined): Layer => {
    const key = meshKeyOf(each, state)
    const found = layers.get(key)
    if (found) return found
    // 상태가 무엇이든 놓인 수는 같다. 문짝은 하나로 적은 것을 두 번 그린다
    const most = capacity.get(meshKeyOf(each, statesOf(each)[0])) ?? 1
    const count = isLeaf(each) ? 2 * most : most
    const geometry = toGeometry(buildStructureMesh(each, state, POND_PAINTS))
    const baked = new InstancedBufferAttribute(new Float32Array(count * 4), 4)
    baked.setUsage(DynamicDrawUsage)
    geometry.setAttribute('iBaked', baked)
    const mesh = new InstancedMesh(geometry, material, count)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.renderOrder = 2
    mesh.userData.look = 'prop'
    scene.add(mesh)
    const layer = { mesh, baked }
    layers.set(key, layer)
    return layer
  }

  const ashAt = terrain.ash ? ashDepth(terrain.ash) : () => 0
  const { slag, ridge, foundry } = terrain
  /** 경계의 값이 이웃한 뜻으로 넘어가지 않게 양 끝을 조금 남긴다 */
  const farAt = (x: number, z: number) => {
    const slagged = slag ? landShare(slag, x, z) : 0
    if (slagged > 0) return 1.02 + 0.96 * slagged
    const ridged = ridge ? landShare(ridge, x, z) : 0
    if (ridged > 0) return 2.02 + 0.96 * ridged
    // 주조 도시의 돌에도 그을음이 옅게 배었다
    const cast = foundry ? Math.max(yardShare(foundry, x, z), foundry.channel ? 0.35 : 0) : 0
    return cast > 0 ? 3.02 + 0.96 * cast : 0
  }
  /** 수렁의 딱지는 비탈의 발치가 아니라 제자리의 땅이나 기름의 겉면에 얹힌다 */
  const crustFloor = (x: number, z: number) =>
    Math.max(ground.heightAt(x, z), (terrain.oilLevel ?? Number.NEGATIVE_INFINITY) - 0.12)
  const placed: Placed[] = []
  for (const [chunk, list] of structuresByChunk(structures)) {
    list.forEach((index, order) => {
      const each = structures[index]
      if (!isDrawn(each)) return
      const states = statesOf(each)
      const own = new Map(states.map((state) => [state, makeLayer(each, state)]))
      const layer = makeLayer(each, each.state ?? states[0])
      const matrix = new Matrix4().makeRotationY(-each.facing)
      if (isStretched(each)) scaleColumns(matrix, each.width, each.height, each.depth)
      // 문은 여러 조각이 한 바닥에 서야 어긋나지 않는다
      const floor = isGatePart(each)
        ? ground.heightAt(each.x, each.z)
        : lowestUnder(each, ground.heightAt)
      const y =
        each.kind === 'jetty'
          ? Math.max(floor, JETTY_BASE)
          : each.state === 'crust'
            ? crustFloor(each.x, each.z)
            : floor
      matrix.setPosition(each.x, y, each.z)
      const ash = CLEAN.has(each.kind)
        ? 0
        : farAt(each.x, each.z) || ashAt(each.x, each.z) * (SWEPT.has(each.kind) ? 0.35 : 1)
      placed.push({
        ...{ each, layers: own, layer, matrix, chunk, order, ash },
        ...{ x: each.x, z: each.z },
      })
    })
  }
  const changing = placed.filter(({ each }) => each.key !== undefined)
  const doors = createDoors()

  /** 상태가 바뀐 시설의 층을 바꾼다. 다시 담아야 하면 true다 */
  const applyStates = (states: PropStates): boolean => {
    let isChanged = doors.update(states)
    for (const spot of changing) {
      const { each, layers: own, layer } = spot
      const key = each.key ?? ''
      const state =
        each.kind === 'gateGrille'
          ? doors.openness(key) >= 1
            ? 'open'
            : 'shut'
          : (states.states[key] ?? each.state)
      const next = own.get(state) ?? own.get(each.state) ?? layer
      if (next === layer) continue
      spot.layer = next
      isChanged = true
    }
    return isChanged
  }
  const part = new Matrix4()
  const push = (
    { mesh, baked }: Layer,
    matrix: Matrix4,
    light: Float32Array,
    { order, ash }: Placed,
  ) => {
    const i = mesh.count
    mesh.count = i + 1
    mesh.setMatrixAt(i, matrix)
    baked.setXYZW(i, light[order * 3], light[order * 3 + 1], light[order * 3 + 2], 1 + ash)
  }

  let atX = Number.NaN
  let atZ = Number.NaN
  let seen = -1
  return {
    meshes: [...layers.values()].map(({ mesh }) => mesh),
    follow(x, z) {
      const isChanged = readProps ? applyStates(readProps()) : false
      // 처음에는 거리가 NaN이라 늘 담는다
      if (!isChanged && Math.hypot(x - atX, z - atZ) < REFILL_AFTER && seen === ground.revision)
        return
      atX = x
      atZ = z
      seen = ground.revision
      for (const { mesh } of layers.values()) mesh.count = 0
      for (const spot of placed) {
        const { each, layer, matrix, chunk, x: px, z: pz } = spot
        if (Math.hypot(px - x, pz - z) > REACH || !ground.isResident(chunk)) continue
        const light = ground.dataOf(chunk)?.props
        if (!light) continue
        const open = isGatePart(each) ? doors.openness(each.key ?? '') : 0
        if (isLeaf(each)) {
          for (const { x: along, z: across, turn } of gateLeafPoses(each.width, open)) {
            part.makeRotationY(-turn).setPosition(along, 0, across).premultiply(matrix)
            push(layer, part, light, spot)
          }
        } else if (each.kind === 'gateGrille' && open < 1) {
          part.makeTranslation(0, -open * each.height, 0).premultiply(matrix)
          push(layer, part, light, spot)
        } else push(layer, matrix, light, spot)
      }
      for (const { mesh, baked } of layers.values()) {
        mesh.instanceMatrix.needsUpdate = true
        baked.needsUpdate = true
      }
    },
    dispose() {
      material.dispose()
      for (const { mesh } of layers.values()) {
        mesh.geometry.dispose()
        mesh.dispose()
        scene.remove(mesh)
      }
    },
  }
}

/** 재가 앉지 않는 것과, 쓰느라 털어 내 발치에만 쌓인 것 */
const CLEAN: ReadonlySet<string> = new Set(['wedge', 'greatBell', 'bellPlate'])
const SWEPT: ReadonlySet<string> = new Set(['quenchVat', 'anvil', 'brazier', 'chest', 'charKiln'])

const isLeaf = ({ kind }: Shaped) => kind === 'coldLeaf' || kind === 'wedgeLeaf'
const isGatePart = (each: Shaped) =>
  isLeaf(each) || each.kind === 'gateFrame' || each.kind === 'gateGrille'

/** 문마다 열린 정도 0~1. 여닫는 일은 sim이 한 틱에 끝내고 여기서는 문짝이 돌아가는 모습만 센다 */
export function createDoors() {
  const seen = new Map<string, { isOpen: boolean; since: number }>()
  const openness = new Map<string, number>()
  return {
    openness: (gate: string) => openness.get(gate) ?? 0,
    /** 움직이는 문이 있으면 true */
    update({ gates, tick }: PropStates): boolean {
      let isMoving = false
      for (const [id, isOpen] of Object.entries(gates)) {
        let door = seen.get(id)
        if (!door) {
          // 처음 볼 때 이미 열려 있으면 움직이지 않는다
          door = { isOpen, since: Number.NEGATIVE_INFINITY }
          seen.set(id, door)
        } else if (door.isOpen !== isOpen) {
          door.isOpen = isOpen
          // 열린 문이 닫히는 것은 되돌린 때뿐이라 움직임 없이 닫는다
          door.since = isOpen ? tick : Number.NEGATIVE_INFINITY
        }
        const t = Math.min(Math.max((tick - door.since) / SWING_TICKS, 0), 1)
        const now = isOpen ? t * t * (3 - 2 * t) : 0
        if (now === openness.get(id)) continue
        openness.set(id, now)
        isMoving = true
      }
      return isMoving
    },
  }
}

/** 담는 원은 이웃한 3×3 청크를 벗어나지 않는다. 그 가운데 가장 많은 수를 미리 잡는다 */
function mostWithin(
  structures: readonly Structure[],
  keyOf: (each: Structure) => string,
): Map<string, number> {
  const inChunk = new Map<string, number>()
  for (const each of structures) {
    const key = `${keyOf(each)}@${chunkAt(each.x, each.z)}`
    inChunk.set(key, (inChunk.get(key) ?? 0) + 1)
  }
  const most = new Map<string, number>()
  for (const at of inChunk.keys()) {
    const [key, chunk] = at.split('@')
    // 가운데 청크에는 그 종류가 없을 수 있어 둘레의 아홉 자리를 모두 가운데로 놓아 본다
    for (const center of around(Number(chunk))) {
      const sum = around(center).reduce((n, each) => n + (inChunk.get(`${key}@${each}`) ?? 0), 0)
      most.set(key, Math.max(most.get(key) ?? 0, sum))
    }
  }
  return most
}
const around = (chunk: number) =>
  [-17, -16, -15, -1, 0, 1, 15, 16, 17].map((offset) => chunk + offset)

/** 잔교의 밑동(m). 바닥이 깊어도 널은 수면 위에 있고 말뚝의 끝은 물 아래에 감춰진다 */
const JETTY_BASE = -0.3

/** 바닥이 걸친 땅의 가장 낮은 곳. 비탈에 선 소품의 아랫단이 뜨지 않는다 */
function lowestUnder(each: Structure, heightAt: (x: number, z: number) => number): number {
  const cos = Math.cos(each.facing)
  const sin = Math.sin(each.facing)
  let lowest = heightAt(each.x, each.z)
  const across = Math.max(1, Math.ceil(each.width))
  const deep = Math.max(1, Math.ceil(each.depth))
  for (let j = 0; j <= deep; j++) {
    for (let i = 0; i <= across; i++) {
      const u = (i / across - 0.5) * each.width
      const v = (j / deep - 0.5) * each.depth
      const y = heightAt(each.x + u * cos - v * sin, each.z + u * sin + v * cos)
      lowest = Math.min(lowest, y)
    }
  }
  return lowest
}
