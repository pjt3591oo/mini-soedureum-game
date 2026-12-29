// 숯막 숲의 공기(02의 4.2절, 05의 9.4절): 그을음 둑과 거기 뜬 연기, 켜진 숯가마의 불티와 낮은 연기, 내리는 재의 크기.
// 유니폼 uBank와 uWood는 여기서만 쓴다.
import {
  BufferAttribute,
  type BufferGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
  type ShaderMaterial,
} from 'three'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat } from '../../shared/rng.ts'
import { ashDepth } from '../build/terrainMap.ts'
import { BANKS, type SharedUniforms } from '../frame/uniforms.ts'
import {
  createBankMaterial,
  createKilnSmokeMaterial,
  createSparkMaterial,
} from '../materials/forest.ts'
import type { RenderView, RenderWorld } from '../types.ts'

/** 둑이 걷히는 시간(초)과 그동안 물러나는 거리(m) */
const CLEARING = { seconds: 4, retreat: 17 }
/** 숲에 드나들 때 내리는 재가 바뀌는 시간 상수(초) */
const WOOD_SECONDS = 1.6
/** 둑의 가장자리가 이보다 멀면 연기를 그리지 않는다(m). 안개가 17 m에서 다 찬다 */
const SMOKE_REACH = 24
/** 연기의 판: 바닥에서의 높이(m), 짙기, 무늬의 자리 */
const LAYERS = [
  [0.6, 0.85, 0.13],
  [1.4, 0.7, 0.47],
  [2.2, 0.5, 0.81],
] as const
const HALF = 24
const CELLS = 24
/** 가마마다의 불티 수와 보이는 거리(m) */
const SPARKS = { each: 9, reach: 30 }
/** 가마마다 땅에 깔리는 연기의 덩이 수 */
const PUFFS = 7

export interface Forest {
  update(view: RenderView, alpha: number): void
  dispose(): void
}

interface Bank {
  id: string
  x: number
  z: number
  radius: number
  /** 걷힌 정도 0~1. 처음 볼 때 정해진다 */
  gone: number
}

export function createForest(
  scene: Scene,
  shared: SharedUniforms,
  { banks: given = [], terrain, structures }: RenderWorld,
  heightAt: (x: number, z: number) => number,
): Forest {
  // 셰이더는 둥근 둑만 안다. 가장자리가 6 m에 걸쳐 짙어져 팔각형과 구분되지 않는다
  const banks = given.map(({ id, polygon }): Bank => {
    const mean = (of: (at: (typeof polygon)[number]) => number) =>
      polygon.reduce((sum, at) => sum + of(at), 0) / polygon.length
    const [x, z] = [mean((at) => at.x), mean((at) => at.z)]
    const radius = mean((at) => Math.hypot(at.x - x, at.z - z))
    return { ...{ id, x, z, radius }, gone: Number.NaN }
  })
  const depthAt = terrain?.ash ? ashDepth(terrain.ash) : null
  const made: Mesh<BufferGeometry, ShaderMaterial>[] = []
  const add = (geometry: BufferGeometry, material: ShaderMaterial, order: number) => {
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.renderOrder = order
    mesh.visible = false
    // 숨은 채로도 첫 프레임에 파이프라인을 만들어 둔다
    mesh.userData.warm = true
    scene.add(mesh)
    made.push(mesh)
    return mesh
  }

  const smoke = banks.length > 0 ? add(sheets(), createBankMaterial(shared), 8.3) : null

  const kilns = structures
    .filter(({ kind, state }) => kind === 'charKiln' && state === 'lit')
    .map(({ x, z, facing, depth }) => {
      const out = depth / 2 + 0.1
      const at = { x: x - out * Math.sin(facing), z: z + out * Math.cos(facing) }
      return { ...at, y: heightAt(at.x, at.z) }
    })
  const sparks =
    kilns.length > 0
      ? add(quads(kilns, 'iSpark', SPARKS.each), createSparkMaterial(shared), 8.7)
      : null
  const puffs =
    kilns.length > 0
      ? add(quads(kilns, 'iPuff', PUFFS), createKilnSmokeMaterial(shared), 8.4)
      : null

  let last = Number.NaN
  return {
    update({ player, world, time }, alpha) {
      const now = (time.tick + alpha) / TICKS_PER_SEC
      // 처음이거나 시계가 되돌아갔으면 곧바로 맞춘다
      const seconds = now >= last ? now - last : Number.POSITIVE_INFINITY
      last = now
      if (depthAt) {
        const goal = depthAt(player.x, player.z)
        const wood = shared.uWood
        wood.value += (goal - wood.value) * (1 - Math.exp(-seconds / WOOD_SECONDS))
      }
      for (const bank of banks) {
        const goal = (world.banks as Readonly<Record<string, boolean>>)[bank.id] ? 1 : 0
        if (Number.isNaN(bank.gone)) bank.gone = goal
        const step = seconds / CLEARING.seconds
        bank.gone += Math.min(Math.max(goal - bank.gone, -step), step)
      }
      const away = (bank: Bank) =>
        Math.abs(Math.hypot(bank.x - player.x, bank.z - player.z) - bank.radius)
      if (banks.length > BANKS) banks.sort((a, b) => away(a) - away(b))
      let isNear = false
      shared.uBank.value.forEach((out, i) => {
        const bank = banks[i]
        if (!bank || bank.gone >= 1) {
          out.set(0, 0, 0, 0)
          return
        }
        const { x, z, radius, gone } = bank
        const eased = gone * gone * (3 - 2 * gone)
        out.set(x, z, radius - CLEARING.retreat * eased, 1 - eased)
        if (Math.hypot(x - player.x, z - player.z) < radius + SMOKE_REACH) isNear = true
      })
      if (smoke) smoke.visible = isNear
      if (sparks && puffs) {
        sparks.visible = kilns.some(
          ({ x, z }) => Math.hypot(x - player.x, z - player.z) < SPARKS.reach,
        )
        puffs.visible = sparks.visible
      }
    },
    dispose() {
      for (const mesh of made) {
        mesh.geometry.dispose()
        mesh.material.dispose()
        scene.remove(mesh)
      }
    },
  }
}

/** 플레이어를 따라다니는 판 셋. 무늬와 짙기는 셰이더가 월드의 자리로 정한다 */
function sheets(): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry()
  const spots: number[] = []
  const index: number[] = []
  const step = (2 * HALF) / CELLS
  for (let j = 0; j <= CELLS; j++) {
    for (let i = 0; i <= CELLS; i++) {
      spots.push(i * step - HALF, 0, j * step - HALF)
      if (i === CELLS || j === CELLS) continue
      const a = j * (CELLS + 1) + i
      const b = a + CELLS + 1
      index.push(a, b, b + 1, a, b + 1, a + 1)
    }
  }
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3))
  geometry.setIndex(index)
  geometry.setAttribute('iLayer', new InstancedBufferAttribute(new Float32Array(LAYERS.flat()), 3))
  geometry.instanceCount = LAYERS.length
  return geometry
}

/** 가마마다 `count`개의 네모. 넷째 값은 씨앗이다 */
function quads(
  kilns: readonly { x: number; y: number; z: number }[],
  name: 'iSpark' | 'iPuff',
  count: number,
) {
  const geometry = new InstancedBufferGeometry()
  const corners = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0])
  geometry.setAttribute('position', new BufferAttribute(corners, 3))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  const rng = createRng(hash(name === 'iSpark' ? 'kilnSparks' : 'kilnPuffs'))
  const each = kilns.flatMap(({ x, y, z }) =>
    Array.from({ length: count }, () => [x, y, z, nextFloat(rng)]),
  )
  geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(each.flat()), 4))
  geometry.instanceCount = each.length
  return geometry
}
