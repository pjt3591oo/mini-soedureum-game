// 무대의 불티. 화덕에서 느리게 떠오르는 것과, 무기가 닿을 때 튀는 것이 한 벌을 나눠 쓴다.
import {
  type Blending,
  CustomBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  type ShaderMaterial,
  type Vector4,
} from 'three'
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat } from '../../shared/rng.ts'
import { HEARTH, RUNNER } from './forgeSet.ts'

/** 미리 곱한 알파. 알파가 0이면 더하는 빛이 된다 */
export const OVER = {
  blending: CustomBlending as Blending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
  transparent: true,
  depthWrite: false,
} as const

const DRIFT = 70
const BURST = 60
const COUNT = DRIFT + BURST

export function createSparks(material: ShaderMaterial) {
  const plane = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.index = plane.index
  geometry.setAttribute('position', plane.getAttribute('position'))
  const place = new Float32Array(COUNT * 4)
  const move = new Float32Array(COUNT * 4)
  const attributes = [place, move].map((array) =>
    new InstancedBufferAttribute(array, 4).setUsage(DynamicDrawUsage),
  )
  geometry.setAttribute('iPlace', attributes[0])
  geometry.setAttribute('iMove', attributes[1])
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 3

  const rng = createRng(hash('jobStage', 'sparks'))
  const between = (low: number, high: number) => low + (high - low) * nextFloat(rng)
  const life = new Float32Array(COUNT)
  const span = new Float32Array(COUNT).fill(1)
  const size = new Float32Array(COUNT)

  const rise = (i: number) => {
    const at = i * 4
    // 셋에 하나는 탕도에서 오른다
    const melt = i % 3 === 0
    place[at] = melt ? between(-4, 4) : HEARTH.x + between(-1, 1) * HEARTH.half
    place[at + 1] = melt ? 0.05 : between(0.5, 1.4)
    place[at + 2] = melt ? RUNNER.z + between(-0.12, 0.12) : HEARTH.z + between(0.2, 0.6)
    move[at] = between(-0.25, 0.12)
    move[at + 1] = between(0.18, melt ? 0.45 : 0.6)
    move[at + 2] = melt ? between(-0.1, 0.1) : between(0.1, 0.75)
    span[i] = between(2.4, 5.5)
    life[i] = span[i]
    size[i] = between(0.009, 0.018)
  }
  for (let i = 0; i < DRIFT; i++) {
    rise(i)
    life[i] = between(0, span[i])
  }
  let next = 0

  return {
    mesh,
    /** 때린 자리에서 튄다 */
    burst(tip: Vector4) {
      for (let k = 0; k < 26; k++) {
        const i = DRIFT + (next++ % BURST)
        const at = i * 4
        const angle = between(0, 2 * Math.PI)
        const speed = between(0.4, 2.6)
        place[at] = tip.x
        place[at + 1] = Math.max(tip.y, 0.04)
        place[at + 2] = tip.z
        move[at] = Math.cos(angle) * speed
        move[at + 1] = between(0.5, 3)
        move[at + 2] = Math.sin(angle) * speed
        span[i] = between(0.35, 1.1)
        life[i] = span[i]
        size[i] = between(0.006, 0.012)
      }
    },
    update(seconds: number, clock: number) {
      for (let i = 0; i < COUNT; i++) {
        const at = i * 4
        life[i] -= seconds
        if (life[i] <= 0) {
          if (i < DRIFT) rise(i)
          else {
            place[at + 3] = 0
            continue
          }
        }
        if (i >= DRIFT) {
          move[at + 1] -= 6.5 * seconds
          if (place[at + 1] < 0.02 && move[at + 1] < 0) move[at + 1] *= -0.35
        } else move[at] += Math.sin(clock * 0.7 + i * 1.7) * 0.12 * seconds
        for (let c = 0; c < 3; c++) place[at + c] += move[at + c] * seconds
        const left = life[i] / span[i]
        // 나고 질 때 서서히 밝고 어두워진다
        move[at + 3] = Math.min(left * 1.6, i < DRIFT ? (1 - left) * 5 : 1, 1)
        place[at + 3] = size[i]
      }
      for (const each of attributes) each.needsUpdate = true
    },
    dispose() {
      geometry.dispose()
      plane.dispose()
      material.dispose()
    },
  }
}
