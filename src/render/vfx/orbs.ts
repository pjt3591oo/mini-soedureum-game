// 생명 방울(01의 8.9절, 04의 13.3절). 물방울 꼴로 맺힌 따뜻한 기름이다. 바닥 가까이 떠서 천천히 돌고, 끌려오면 뒤로 꼬리를 문다.
// 전리품의 빛기둥과 달리 둥글고 낮고 저 혼자 빛나지 않는다시피 어둡다. 모형과 꼬리가 드로우콜 하나씩이다.
import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LatheGeometry,
  Mesh,
  type Scene,
  Vector2,
} from 'three'
import { ORBS } from '../../data/spree.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { PREMULTIPLIED } from '../materials/character.ts'
import { createShaderMaterial } from '../materials/shaderSource.ts'
import fragment from '../shaders/orb.frag?raw'
import vertex from '../shaders/orb.vert?raw'
import type { RenderView } from '../types.ts'

const ROOM = ORBS.max
/** 떨어진 뒤 다 맺히기까지(틱) */
const GROW_TICKS = 14
/** 떠 있는 높이와 줍기 직전에 오르는 높이(m) */
const HOVER = 0.42
const CHEST = 1
/** 이만큼 가까우면 가슴 높이로 떠오른다(m) */
const NEAR = 2.2
/** 꼬리의 길이(m). 한 틱에 움직인 거리의 배수이고 `most`를 넘지 않는다 */
const TAIL = { ticks: 7, most: 1.9 }

export interface Orbs {
  update(view: RenderView, alpha: number): void
  dispose(): void
}

/** 아래가 둥글고 위가 뾰족한 방울. 반지름 0.15 m, 높이 0.42 m다 */
function dropShape(): BufferGeometry {
  const profile = [
    [0, -0.15],
    [0.085, -0.125],
    [0.143, -0.05],
    [0.146, 0.03],
    [0.095, 0.13],
    [0.036, 0.215],
    [0, 0.27],
  ]
  return new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    9,
  )
}

export function createOrbs(
  scene: Scene,
  shared: SharedUniforms,
  heightAt: (x: number, z: number) => number,
): Orbs {
  /** 자리와 자란 정도 */
  const at = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4)
  /** 끌려가는 쪽, 꼬리의 길이, 씨앗 */
  const way = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4)
  for (const each of [at, way]) each.setUsage(DynamicDrawUsage)
  const layer = (base: BufferGeometry, part: 'body' | 'tail') => {
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', base.getAttribute('position'))
    geometry.setAttribute('normal', base.getAttribute('normal'))
    geometry.setIndex(base.getIndex())
    geometry.setAttribute('iAt', at)
    geometry.setAttribute('iWay', way)
    geometry.instanceCount = 0
    const isTail = part === 'tail'
    const material = createShaderMaterial(shared, {}, vertex, fragment, {
      ...(isTail ? PREMULTIPLIED : {}),
      defines: isTail ? { TAIL: 1 } : {},
    })
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.visible = false
    mesh.renderOrder = isTail ? 9.5 : 8.3
    mesh.userData.look = 'marker'
    scene.add(mesh)
    return { geometry, material, mesh }
  }
  const strip = new BufferGeometry()
  strip.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3),
  )
  strip.setAttribute('normal', new BufferAttribute(new Float32Array(12), 3))
  strip.setIndex([0, 1, 2, 0, 2, 3])
  const body = dropShape()
  const layers = [layer(body, 'body'), layer(strip, 'tail')]

  /** 칸마다 떨어진 때와 보이는 꼬리의 길이 */
  const born = Array.from({ length: ROOM }, () => ({ gen: -1, tick: 0, tail: 0 }))

  return {
    update({ orbs, player, time }, alpha) {
      const now = time.tick + alpha
      const [hx, hz] = [
        player.px + (player.x - player.px) * alpha,
        player.pz + (player.z - player.pz) * alpha,
      ]
      let count = 0
      const room = Math.min(orbs?.length ?? 0, ROOM)
      for (let i = 0; i < room; i++) {
        const orb = orbs?.[i]
        if (!orb?.alive) continue
        const own = born[i]
        if (own.gen !== orb.gen) {
          own.gen = orb.gen
          own.tick = time.tick
          own.tail = 0
        }
        const x = orb.px + (orb.x - orb.px) * alpha
        const z = orb.pz + (orb.z - orb.pz) * alpha
        const [dx, dz] = [orb.x - orb.px, orb.z - orb.pz]
        const step = Math.hypot(dx, dz)
        own.tail += (Math.min(step * TAIL.ticks, TAIL.most) - own.tail) * 0.2
        const near = Math.min(Math.max(1 - Math.hypot(x - hx, z - hz) / NEAR, 0), 1)
        const lift = step > 0 ? (CHEST - HOVER) * near : 0
        const bob = 0.05 * Math.sin(now * 0.07 + i * 1.7)
        const grown = Math.min(Math.max((now - own.tick) / GROW_TICKS, 0), 1)
        at.setXYZW(count, x, heightAt(x, z) + HOVER + lift + bob, z, grown)
        way.setXYZW(count, step > 0 ? dx / step : 1, step > 0 ? dz / step : 0, own.tail, i * 0.37)
        count += 1
      }
      for (const { geometry, mesh } of layers) {
        geometry.instanceCount = count
        mesh.visible = count > 0
      }
      if (count === 0) return
      at.needsUpdate = true
      way.needsUpdate = true
    },
    dispose() {
      for (const { geometry, material, mesh } of layers) {
        geometry.dispose()
        material.dispose()
        scene.remove(mesh)
      }
      body.dispose()
      strip.dispose()
    },
  }
}
