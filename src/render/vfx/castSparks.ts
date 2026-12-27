// 불똥 뿌리기의 불똥 다섯(02의 11절)과 굴림바퀴가 튕기며 뿌리는 불똥의 고리(02의 10.6절). 드로우콜 하나로 그린다.
// 투사체마다 앞선 쇳불 하나에 부스러기 넷이 뒤따라, 한 줄로 선 불방울이 아니라 뿌려진 쇳물로 읽힌다.
// 날아가는 띠의 모양은 쇠침과 같고(needle.vert) 색과 가장자리만 다르다. 예고색을 쓰지 않아 적의 침과 갈린다.
import {
  BufferAttribute,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
} from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { PREMULTIPLIED } from '../materials/character.ts'
import { color } from '../materials/marker.ts'
import { EMISSIVE } from '../materials/palette.ts'
import { createShaderMaterial } from '../materials/shaderSource.ts'
import fragment from '../shaders/castSpark.frag?raw'
import vertex from '../shaders/needle.vert?raw'
import type { RenderView } from '../types.ts'

/** 투사체 하나를 앞선 쇳불 하나와 뒤따르는 부스러기로 그린다 */
const SHARDS = 5
const ROOM = 32 * SHARDS
const HALF_WIDTH = 0.12
/** 굴림바퀴의 불똥은 피해야 하는 것이라 크고, 곧게 날아 처지지 않는다 */
const WHEEL_SIZE = 1.9
const TAIL_TICKS = 5
/** 땅에서 뜬 높이는 sim이 정한다. 거기에 솟았다 처지는 것만 더한다(m, 나는 틱) */
const FLIGHT = { arc: 0.4, sink: 0.45, ticks: 20 }

export interface CastSparks {
  update(view: RenderView, alpha: number): void
  dispose(): void
}

export function createCastSparks(scene: Scene, shared: SharedUniforms): CastSparks {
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
    { uCore: color(EMISSIVE.yellow), uCool: color(EMISSIVE.red) },
    vertex,
    fragment,
    { ...PREMULTIPLIED, side: DoubleSide },
  )
  const mesh = new Mesh(geometry, material)
  mesh.renderOrder = 9.6
  mesh.frustumCulled = false
  mesh.visible = false
  scene.add(mesh)
  /** 부스러기마다 정해진 어긋남 0~1 */
  const scatter = (i: number, k: number, salt: number) => {
    const v = Math.sin(i * 12.9898 + k * 39.425 + salt * 78.233) * 43758.5453
    return v - Math.floor(v)
  }
  /** 칸마다 처음 본 세대와 틱 */
  const born: { gen: number; at: number }[] = []

  return {
    update({ projectiles, time }, alpha) {
      const t = (time.worldTickAge + alpha) / time.worldTickSpan
      const now = time.tick - time.worldTickAge + t
      let count = 0
      for (let i = 0; i < projectiles.length && count < ROOM; i++) {
        const { alive, gen, id, x, y, z, px, py, pz, facing } = projectiles[i]
        const isWheel = id === 'attack.wheelSpark'
        if (!alive || !(isWheel || id === 'skill.sparkCast')) continue
        if (born[i]?.gen !== gen) born[i] = { gen, at: now }
        const age = Math.min((now - born[i].at) / FLIGHT.ticks, 1)
        const [shownX, shownZ] = [px + (x - px) * t, pz + (z - pz) * t]
        const shownY = py + (y - py) * t
        const grown = Math.min((now - born[i].at) / TAIL_TICKS, 1)
        const up = isWheel ? 0 : 4 * FLIGHT.arc * age * (1 - age) - FLIGHT.sink * age * age
        const [c, s] = [Math.cos(facing), Math.sin(facing)]
        for (let k = 0; k < SHARDS && count < ROOM; k++) {
          // 첫째가 판정의 자리다. 부스러기는 뒤에서 옆과 위로 흩어지며 저마다 다른 쪽으로 기운다
          const isLead = k === 0
          const behind = isLead ? 0 : (0.25 + 1.3 * scatter(i, k, 1)) * grown
          const side = isLead ? 0 : (scatter(i, k, 2) - 0.5) * 1.1 * (0.25 + 0.75 * age)
          const lift = isLead ? 0 : (scatter(i, k, 3) - 0.35) * 0.7 * (0.3 + 0.7 * age)
          const turn = isLead ? 0 : (scatter(i, k, 4) - 0.5) * 0.7
          const size = isLead ? 0.65 + 0.4 * scatter(i, 0, 5) : 0.28 + 0.34 * scatter(i, k, 5)
          at.setXYZW(
            count,
            shownX - behind * c - side * s,
            shownY + up + lift,
            shownZ - behind * s + side * c,
            HALF_WIDTH * size * (isWheel ? WHEEL_SIZE : 1),
          )
          const tail = isLead ? 1.5 + 0.9 * scatter(i, 0, 6) : 0.1 + 0.7 * scatter(i, k, 6)
          way.setXYZ(count, Math.cos(facing + turn), Math.sin(facing + turn), tail * grown)
          count += 1
        }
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
