// 하늘이 없는 장소(굴, 가라앉은 거리)의 소품. 모양과 상태가 같은 것을 한 드로우콜로 모으고 플레이어의 둘레만 담는다.
import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  type Scene,
  type ShaderMaterial,
} from 'three'
import type { DelveBake } from '../build/delveFloor.ts'
import { sampleDelve } from '../build/delveFloor.ts'
import { buildStructureMesh, meshKeyOf, type Shaped, statesOf } from '../build/structureMesh.ts'
import { POND_PAINTS } from '../materials/palette.ts'
import { toGeometry } from './props.ts'

/** 담는 거리와, 다시 담기까지 움직이는 거리(m) */
const REACH = 36
const REFILL_AFTER = 5
/** 소품에 밴 때: 쇳물이 튄 발치와 그을은 위(shaders/foundryGround.glsl의 foundryStain) */
const STAIN = 3.9
/** 상태가 바뀌는 것이 한 층에 함께 드는 수 */
const EXTRAS = 8

/** 바닥에서 빛을 읽는 데 쓰는 것. `edge`는 안쪽이 음수다 */
export interface LitFloor {
  readonly bake: DelveBake
  readonly edge: (x: number, z: number) => number
}
interface Placed {
  each: Shaped
  mesh: InstancedMesh
  baked: InstancedBufferAttribute
  matrix: Matrix4
  light: readonly [number, number, number, number]
}

export interface PlacedProps {
  /** 처음에 한 번. 앞서 놓은 것은 버린다 */
  place(floor: LitFloor, list: readonly Shaped[]): void
  /** `place`를 모양 하나씩 나눠 한다. `later`는 나중에 `swap`으로 들어올 것의 모양이다 */
  placing(
    floor: LitFloor,
    list: readonly Shaped[],
    later: readonly Shaped[],
  ): Generator<undefined, void>
  /** 지은 것을 남긴 채 감추고 다시 보인다 */
  setVisible(isVisible: boolean): void
  /** 실행 중에 바뀌는 것. 부를 때마다 앞의 것을 갈아 끼운다 */
  swap(list: readonly Shaped[]): void
  /** 멀리 움직였거나 `isChanged`면 둘레를 다시 담는다. `sink`는 바닥 밑으로 내려간 깊이(m)다 */
  follow(x: number, z: number, isChanged: boolean, sink?: (each: Shaped) => number): void
  clear(): void
}

export function createPlacedProps(scene: Scene, material: ShaderMaterial): PlacedProps {
  const layers = new Map<string, Pick<Placed, 'mesh' | 'baked'>>()
  let floor: LitFloor | null = null
  let fixed: Placed[] = []
  let extras: Placed[] = []
  let at = { x: Number.NaN, z: Number.NaN }
  const part = new Matrix4()

  const layerOf = (each: Shaped, state: string | undefined, most: number) => {
    const key = meshKeyOf(each, state)
    const found = layers.get(key)
    if (found) return found
    const geometry = toGeometry(buildStructureMesh(each, state, POND_PAINTS))
    // 나중에 바뀌어 들어올 것의 자리를 남긴다
    const room = most + EXTRAS
    const baked = new InstancedBufferAttribute(new Float32Array(room * 4), 4)
    baked.setUsage(DynamicDrawUsage)
    geometry.setAttribute('iBaked', baked)
    const mesh = new InstancedMesh(geometry, material, room)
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

  const around = new Float32Array(3)
  /** 둘레에서 걸을 수 있는 여덟 자리의 평균. 벽의 뒤는 어두운 땅속이라 세지 않는다 */
  const lightOn = (each: Shaped): Placed['light'] => {
    const sum = [0, 0, 0]
    let seen = 0
    const [cos, sin] = [Math.cos(each.facing), Math.sin(each.facing)]
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * 2 * Math.PI
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      const stretch = 1 / Math.max(Math.abs(c), Math.abs(s))
      const along = c * stretch * (each.width / 2 - 0.2)
      const across = s * stretch * (each.depth / 2 + 0.6)
      const x = each.x + along * cos - across * sin
      const z = each.z + along * sin + across * cos
      if (!floor || floor.edge(x, z) > 0) continue
      sampleDelve(floor.bake, x, z, around)
      for (let k = 0; k < 3; k++) sum[k] += around[k]
      seen += 1
    }
    const n = Math.max(seen, 1)
    return [sum[0] / n, 0, sum[2] / n, 1 + STAIN]
  }

  const put = (list: readonly Shaped[]): Placed[] => {
    const states = list.map((each) => each.state ?? statesOf(each)[0])
    const counts = countOf(list)
    return list.map((each, i) => ({
      each,
      ...layerOf(each, states[i], counts.get(meshKeyOf(each, states[i])) ?? 1),
      matrix: new Matrix4().makeRotationY(-each.facing).setPosition(each.x, 0, each.z),
      light: lightOn(each),
    }))
  }

  const countOf = (list: readonly Shaped[]) => {
    const counts = new Map<string, number>()
    for (const each of list) {
      const key = meshKeyOf(each, each.state ?? statesOf(each)[0])
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return counts
  }

  const clear = () => {
    for (const { mesh } of layers.values()) {
      mesh.geometry.dispose()
      mesh.dispose()
      scene.remove(mesh)
    }
    layers.clear()
    fixed = []
    extras = []
    floor = null
    at = { x: Number.NaN, z: Number.NaN }
  }

  return {
    clear,
    place(next, list) {
      clear()
      floor = next
      fixed = put(list)
    },
    *placing(next, list, later) {
      clear()
      const all = [...list, ...later]
      const counts = countOf(all)
      const seen = new Set<string>()
      for (const each of all) {
        const state = each.state ?? statesOf(each)[0]
        const key = meshKeyOf(each, state)
        if (seen.has(key)) continue
        seen.add(key)
        layerOf(each, state, counts.get(key) ?? 1).mesh.visible = false
        yield
      }
      floor = next
      fixed = put(list)
    },
    setVisible(isVisible) {
      for (const { mesh } of layers.values()) mesh.visible = isVisible
      at = { x: Number.NaN, z: Number.NaN }
    },
    swap(list) {
      extras = put(list)
    },
    follow(x, z, isChanged, sink) {
      if (!isChanged && Math.hypot(x - at.x, z - at.z) < REFILL_AFTER) return
      at = { x, z }
      for (const { mesh } of layers.values()) mesh.count = 0
      for (const list of [fixed, extras]) {
        for (const { each, mesh, baked, matrix, light } of list) {
          if (Math.hypot(each.x - x, each.z - z) > REACH) continue
          const i = mesh.count
          if (i >= baked.count) continue
          mesh.count = i + 1
          const down = sink?.(each) ?? 0
          mesh.setMatrixAt(
            i,
            down > 0 ? part.makeTranslation(0, -down, 0).premultiply(matrix) : matrix,
          )
          baked.setXYZW(i, ...light)
        }
      }
      for (const { mesh, baked } of layers.values()) {
        mesh.instanceMatrix.needsUpdate = true
        baked.needsUpdate = true
      }
    },
  }
}
