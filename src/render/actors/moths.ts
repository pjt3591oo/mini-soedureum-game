// 그을음나방 떼(02의 9.3절). `view.moths`의 산 나방을 드로우콜 하나로 그린다. 그림자도 제 빛도 없다.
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
import { createShaderMaterial, joinChunks, LIT_BY_POINTS } from '../materials/shaderSource.ts'
import fragment from '../shaders/moth.frag?raw'
import vertex from '../shaders/moth.vert?raw'
import type { RenderView } from '../types.ts'

/** 02의 9.3절의 풀과, 죽어 떨어지는 동안 더 쓰는 칸 */
const MAX_MOTHS = 128
const MAX_FALLING = 24
const FALL_TICKS = 22

/** 정점마다 (앞, 위, 옆, 날개인가, 가장자리의 재) */
type Corner = readonly [x: number, y: number, z: number, wing: number, rim: number]

/** 접힌 삼각 날개 둘과 가는 몸. 폭이 0.25 m다 */
export function mothTriangles(): Corner[] {
  const out: Corner[] = []
  for (const side of [1, -1]) {
    const front: Corner = [0.05, 0, 0.008 * side, 1, 0]
    const back: Corner = [-0.045, 0, 0.008 * side, 1, 0]
    const fold: Corner = [-0.012, 0.018, 0.072 * side, 1, 0.55]
    const tip: Corner = [0.062, 0, 0.125 * side, 1, 1]
    const tail: Corner = [-0.085, 0, 0.082 * side, 1, 1]
    out.push(front, fold, tip, front, back, fold, back, tail, fold, tail, tip, fold)
  }
  const [nose, end]: Corner[] = [
    [0.075, 0, 0, 0, 0],
    [-0.085, 0, 0, 0, 0],
  ]
  const ring = [0, 1, 2].map((i): Corner => {
    const turn = (i / 3) * 2 * Math.PI + Math.PI / 2
    return [0.02, 0.02 * Math.sin(turn), 0.018 * Math.cos(turn), 0, 0]
  })
  for (let i = 0; i < 3; i++) {
    out.push(nose, ring[i], ring[(i + 1) % 3], end, ring[(i + 1) % 3], ring[i])
  }
  return out
}

export interface Moths {
  /** 산 나방의 수. 떨어지는 것은 세지 않는다 */
  readonly count: number
  update(view: RenderView, alpha: number): void
  dispose(): void
}

interface Seen {
  gen: number
  alive: boolean
  x: number
  y: number
  z: number
  facing: number
  diedAt: number
}

export function createMoths(
  scene: Scene,
  shared: SharedUniforms,
  heightAt: (x: number, z: number) => number,
): Moths {
  const corners = mothTriangles()
  const geometry = new InstancedBufferGeometry()
  const floats = (values: number[], size: number) =>
    new BufferAttribute(new Float32Array(values), size)
  geometry.setAttribute(
    'position',
    floats(
      corners.flatMap((corner) => corner.slice(0, 3)),
      3,
    ),
  )
  geometry.setAttribute(
    'aWing',
    floats(
      corners.flatMap(([, , , wing, rim]) => [wing, rim]),
      2,
    ),
  )
  const room = MAX_MOTHS + MAX_FALLING
  const at = new InstancedBufferAttribute(new Float32Array(room * 4), 4)
  const look = new InstancedBufferAttribute(new Float32Array(room * 3), 3)
  for (const each of [at, look]) each.setUsage(DynamicDrawUsage)
  geometry.setAttribute('iAt', at)
  geometry.setAttribute('iLook', look)
  geometry.instanceCount = 0
  const chunks = ['common', 'lighting', 'fog'] as const
  const material = createShaderMaterial(shared, {}, vertex, joinChunks(chunks, fragment), {
    side: DoubleSide,
    defines: { ...LIT_BY_POINTS },
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 8.3
  scene.add(mesh)

  const seen: Seen[] = []
  let shown = 0
  let alive = 0
  const write = (one: Seen, y: number, index: number, falling: number) => {
    if (shown === room) return
    at.setXYZW(shown, one.x, y, one.z, 1)
    look.setXYZ(shown, one.facing, (index * 2.399) % 6.283, falling)
    shown += 1
  }

  return {
    get count() {
      return alive
    },
    update({ moths, time }, alpha) {
      const t = (time.worldTickAge + alpha) / time.worldTickSpan
      const now = time.tick - time.worldTickAge + t
      shown = 0
      alive = 0
      for (let i = 0; i < moths.length; i++) {
        const moth = moths[i]
        let one = seen[i]
        if (!one) {
          if (!moth.alive) continue
          one = { gen: -1, alive: false, x: 0, y: 0, z: 0, facing: 0, diedAt: -1e9 }
          seen[i] = one
        }
        if (moth.alive) {
          const turn = moth.facing - moth.pfacing
          one.gen = moth.gen
          one.alive = true
          one.x = moth.px + (moth.x - moth.px) * t
          one.y = moth.py + (moth.y - moth.py) * t
          one.z = moth.pz + (moth.z - moth.pz) * t
          one.facing = moth.pfacing + (turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI))) * t
          // 뷰의 높이는 이미 땅의 높이를 더한 값이다
          write(one, one.y, i, 0)
          alive += 1
          continue
        }
        if (one.alive) {
          one.alive = false
          one.diedAt = now
        }
        // 꺼진 나방은 날개를 접고 그을음처럼 떨어진다
        const age = (now - one.diedAt) / FALL_TICKS
        if (age < 0 || age >= 1) continue
        const ground = heightAt(one.x, one.z)
        write(one, ground + (one.y - ground) * (1 - age * age), i, Math.max(age, 0.05))
      }
      geometry.instanceCount = shown
      mesh.visible = shown > 0
      if (shown === 0) return
      at.needsUpdate = true
      look.needsUpdate = true
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      scene.remove(mesh)
    },
  }
}
