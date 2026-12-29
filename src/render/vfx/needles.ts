// 쇠침꾼이 쏜 침(02의 9.4절). 뷰의 투사체를 모두 드로우콜 하나로 그린다. 예고와 같은 청록으로 빛나지만 빛을 드리우지는 않는다.
import {
  AddEquation,
  BufferAttribute,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  type Scene,
  Uniform,
  Vector3,
} from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { EMISSIVE } from '../materials/palette.ts'
import { createShaderMaterial, joinChunks } from '../materials/shaderSource.ts'
import fragment from '../shaders/needle.frag?raw'
import vertex from '../shaders/needle.vert?raw'
import type { RenderView } from '../types.ts'

/** sim의 투사체 칸 수 */
const ROOM = 64
/** 띠의 반폭(m). 28 m에서도 3px가 남는다 */
const HALF_WIDTH = 0.05
/** 꼬리가 다 자라는 틱 */
const TAIL_TICKS = 6

/** 침 줄기로 그리지 않는 투사체 */
const UNNEEDLED: ReadonlySet<string> = new Set(['attack.wheelSpark', 'attack.ballRoll'])

export interface Needles {
  /** 이 프레임에 그린 수 */
  readonly count: number
  update(view: RenderView, alpha: number): void
  dispose(): void
}

export function createNeedles(scene: Scene, shared: SharedUniforms): Needles {
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3),
  )
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  const at = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4)
  const way = new InstancedBufferAttribute(new Float32Array(ROOM * 3), 3)
  for (const each of [at, way]) each.setUsage(DynamicDrawUsage)
  geometry.setAttribute('iAt', at)
  geometry.setAttribute('iWay', way)
  geometry.instanceCount = 0
  const material = createShaderMaterial(
    shared,
    { uSignal: new Uniform(new Vector3(...EMISSIVE.telegraph)) },
    vertex,
    joinChunks(['common', 'lighting', 'fog'], fragment),
    {
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    },
  )
  const mesh = new Mesh(geometry, material)
  mesh.renderOrder = 9.6
  mesh.frustumCulled = false
  mesh.visible = false
  scene.add(mesh)
  /** 칸마다 처음 본 세대와 틱 */
  const born: { gen: number; at: number }[] = []
  let count = 0

  return {
    get count() {
      return count
    },
    update({ projectiles, time }, alpha) {
      const t = (time.worldTickAge + alpha) / time.worldTickSpan
      const now = time.tick - time.worldTickAge + t
      count = 0
      for (let i = 0; i < projectiles.length && count < ROOM; i++) {
        const { alive, gen, id, x, y, z, px, py, pz, facing } = projectiles[i]
        // 플레이어의 불똥과 굴림바퀴의 불똥은 vfx/castSparks.ts, 불덩이와 끌날은 vfx/jobFx.ts가,
        // 구르는 찌끼 공은 actors/thrown.ts가 그린다
        if (!alive || id.startsWith('skill.') || UNNEEDLED.has(id)) continue
        if (born[i]?.gen !== gen) born[i] = { gen, at: now }
        // 땅에서 뜬 높이는 sim이 정한다
        at.setXYZW(count, px + (x - px) * t, py + (y - py) * t, pz + (z - pz) * t, HALF_WIDTH)
        const grown = Math.min((now - born[i].at) / TAIL_TICKS, 1)
        way.setXYZ(count, Math.cos(facing), Math.sin(facing), grown)
        count += 1
      }
      geometry.instanceCount = count
      mesh.visible = count > 0
      if (count === 0) return
      at.needsUpdate = true
      way.needsUpdate = true
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      scene.remove(mesh)
    },
  }
}
