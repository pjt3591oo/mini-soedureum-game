// 공기(05의 13.7절): 낮은 안개 판 셋, 떠다니는 재, 무너진 문틀을 지나는 달빛. 움직임은 모두 셰이더가 시각에서 구한다.
import {
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
  type ShaderMaterial,
} from 'three'
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat } from '../../shared/rng.ts'
import { buildShafts } from '../build/shaftMesh.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import {
  createAirMaterial,
  createMistMaterial,
  createShaftMaterial,
} from '../materials/atmosphere.ts'
import type { Quality, RenderWorld } from '../types.ts'

/** 환경 입자의 수. 화면의 입자 상한에서 떼어 둔다(particles.ts) */
export const AIR_COUNT: Record<Quality, number> = { low: 50, medium: 120, high: 220 }
/** 안개 판: 높이(m), 가장 짙은 불투명도, 무늬의 자리. 재 더미(0.5 m 아래)를 가르지 않게 그 위에 둔다 */
const LAYERS = [
  [0.55, 0.34, 0.1],
  [0.8, 0.28, 0.43],
  [1.1, 0.2, 0.77],
] as const
const HALF = 22
/** 안개 판의 칸(2 m)이 한 변에 놓인 수. 땅의 높낮이를 따라 휜다 */
const CELLS = 22
const SHAFT_GAIN = 0.055

export interface Atmosphere {
  setQuality(quality: Quality): void
  dispose(): void
}

export function createAtmosphere(
  scene: Scene,
  shared: SharedUniforms,
  world: RenderWorld,
  quality: Quality,
  heightAt: (x: number, z: number) => number,
): Atmosphere {
  const made: Mesh<BufferGeometry, ShaderMaterial>[] = []
  const add = (geometry: BufferGeometry, material: ShaderMaterial, order: number) => {
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.renderOrder = order
    scene.add(mesh)
    made.push(mesh)
  }

  const sheet = new InstancedBufferGeometry()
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
  sheet.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3))
  sheet.setIndex(index)
  sheet.setAttribute('iLayer', new InstancedBufferAttribute(new Float32Array(LAYERS.flat()), 3))
  sheet.instanceCount = LAYERS.length
  add(sheet, createMistMaterial(shared), 8.2)

  const openings = world.structures.filter(({ kind }) => kind === 'lancetDoorway')
  if (openings.length > 0) {
    const { position, beam, height } = buildShafts(
      openings.map(({ x, z, facing }) => ({ x, z, facing, ground: heightAt(x, z) })),
    )
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(position, 3))
    geometry.setAttribute('aBeam', new BufferAttribute(beam, 3))
    geometry.setAttribute('aHeight', new BufferAttribute(height, 1))
    add(geometry, createShaftMaterial(shared, SHAFT_GAIN), 8.4)
  }

  const flakes = new InstancedBufferGeometry()
  const corners = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0])
  flakes.setAttribute('position', new BufferAttribute(corners, 3))
  flakes.setIndex([0, 1, 2, 0, 2, 3])
  const rng = createRng(hash('air'))
  const seeds = Float32Array.from({ length: AIR_COUNT.high * 4 }, () => nextFloat(rng))
  flakes.setAttribute('iSeed', new InstancedBufferAttribute(seeds, 4))
  add(flakes, createAirMaterial(shared), 8.6)

  const setQuality = (next: Quality) => {
    flakes.instanceCount = AIR_COUNT[next]
  }
  setQuality(quality)
  return {
    setQuality,
    dispose() {
      for (const mesh of made) {
        mesh.geometry.dispose()
        mesh.material.dispose()
        scene.remove(mesh)
      }
    },
  }
}
