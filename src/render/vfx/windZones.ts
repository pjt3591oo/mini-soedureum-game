// 능선의 바람 구간(02의 2.4절, 01의 5.4절): 경계의 점선과 바람 깃대, 한 방향으로 흐르는 재.
// 구간은 뷰의 `world.windZones`가 정한다. 빛나는 것은 점선뿐이고 바람은 재와 천의 움직임으로 보인다.
import {
  BufferAttribute,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Scene,
  Uniform,
  Vector2,
  Vector4,
} from 'three'
import { createRng, nextFloat } from '../../shared/rng.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { PREMULTIPLIED } from '../materials/character.ts'
import { createShaderMaterial, joinChunks } from '../materials/shaderSource.ts'
import ashFragment from '../shaders/ashWind.frag?raw'
import pennantFragment from '../shaders/pennant.frag?raw'
import pennantVertex from '../shaders/pennant.vert?raw'
import ashVertex from '../shaders/zoneWind.vert?raw'
import type { RenderView } from '../types.ts'
import { createWindLine, ribbon, subdivide, type WindLine } from './windLines.ts'

/** 바람이 부는 쪽. 화면의 오른쪽이다(04의 룩 장면) */
export const WIND_WAY = { x: Math.SQRT1_2, z: Math.SQRT1_2 } as const
/** 깃대의 사이(m), 경계에서 밖으로 물린 거리(m), 한 번에 그리는 수 */
const POLES = { apart: 9, out: 0.45, most: 32 }
/** 이보다 멀면 그리지 않는다(m) */
const REACH = { line: 40, pole: 42, ash: 26 }
/** 재 하나가 맡는 넓이(m²)와 한 번에 가는 거리(m) */
const ASH = { area: 1.6, run: 8 }

type Zone = readonly Readonly<Vec2>[]
const twiceArea = (zone: Zone) =>
  zone.reduce((sum, a, i) => {
    const b = zone[(i + 1) % zone.length]
    return sum + a.x * b.z - b.x * a.z
  }, 0)
const isInside = (zone: Zone, x: number, z: number) =>
  zone.reduce((inside, a, i) => {
    const b = zone[(i + 1) % zone.length]
    const crosses = a.z > z !== b.z > z && x < a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x)
    return crosses ? !inside : inside
  }, false)

/** 경계를 따라 고르게 선 깃대. 꺾인 자리마다 하나가 서고 그 사이를 나눈다 */
export function polesOf(zone: Zone): [x: number, z: number][] {
  const sign = Math.sign(twiceArea(zone))
  return zone.flatMap((a, i) => {
    const b = zone[(i + 1) % zone.length]
    const long = Math.hypot(b.x - a.x, b.z - a.z)
    const [dx, dz] = [(b.x - a.x) / long, (b.z - a.z) / long]
    const count = Math.max(Math.round(long / POLES.apart), 1)
    return Array.from({ length: count }, (_, k): [number, number] => {
      const at = (long * k) / count
      return [a.x + dx * at + sign * dz * POLES.out, a.z + dz * at - sign * dx * POLES.out]
    })
  })
}

/** 구간의 안에서 나서 안에서 끝나는 재. [떠난 자리 x, z, 난수 셋] */
export function zoneAsh(zone: Zone, seed: number): number[][] {
  const rng = createRng(seed)
  const xs = zone.map(({ x }) => x)
  const zs = zone.map(({ z }) => z)
  const [x0, z0] = [Math.min(...xs), Math.min(...zs)]
  const [w, d] = [Math.max(...xs) - x0, Math.max(...zs) - z0]
  const out: number[][] = []
  for (let i = 0; i < (w * d) / ASH.area; i++) {
    const [x, z] = [x0 + w * nextFloat(rng), z0 + d * nextFloat(rng)]
    const seeds = [nextFloat(rng), nextFloat(rng), nextFloat(rng)]
    const end = isInside(zone, x + ASH.run * WIND_WAY.x, z + ASH.run * WIND_WAY.z)
    if (end && isInside(zone, x, z)) out.push([x, z, ...seeds])
  }
  return out
}

/** 여섯모 기둥과 가로 막대, 열 칸짜리 천. 천의 정점은 셰이더가 놓는다 */
export function pennantGeometry(): { spots: Float32Array; cloth: Float32Array; index: number[] } {
  const spots: number[] = []
  const cloth: number[] = []
  const index: number[] = []
  const tube = (y0: number, y1: number, r0: number, r1: number) => {
    const from = spots.length / 3
    for (let i = 0; i <= 5; i++) {
      const a = (i / 5) * 2 * Math.PI
      spots.push(r0 * Math.cos(a), y0, r0 * Math.sin(a), r1 * Math.cos(a), y1, r1 * Math.sin(a))
      cloth.push(-1, 0, -1, 0)
      if (i < 5) {
        const k = from + 2 * i
        index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
      }
    }
  }
  tube(0, 0.3, 0.16, 0.12)
  tube(0, 2.96, 0.055, 0.04)
  tube(2.96, 3.14, 0.07, 0.005)
  const [columns, rows] = [10, 3]
  const from = spots.length / 3
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      spots.push(0, 0, 0)
      cloth.push(i / columns, j / rows)
      if (i === columns || j === rows) continue
      const k = from + j * (columns + 1) + i
      index.push(k, k + columns + 1, k + 1, k + 1, k + columns + 1, k + columns + 2)
    }
  }
  return { spots: new Float32Array(spots), cloth: new Float32Array(cloth), index }
}

export interface WindZones {
  update(view: RenderView): void
  dispose(): void
}

export function createWindZones(scene: Scene, shared: SharedUniforms): WindZones {
  const lines: { line: WindLine; ash: Mesh; near(x: number, z: number): number }[] = []
  let poles: [x: number, z: number, seed: number][] = []
  let made: readonly unknown[] | null = null

  // ── 깃대 ──
  const { spots, cloth, index } = pennantGeometry()
  const pennant = new InstancedBufferGeometry()
  pennant.setAttribute('position', new BufferAttribute(spots, 3))
  pennant.setAttribute('aCloth', new BufferAttribute(cloth, 2))
  pennant.setIndex(index)
  const at = new InstancedBufferAttribute(new Float32Array(POLES.most * 3), 3)
  at.setUsage(DynamicDrawUsage)
  pennant.setAttribute('iAt', at)
  pennant.instanceCount = 0
  const pennantMaterial = createShaderMaterial(
    shared,
    { uWay: new Uniform(new Vector2(WIND_WAY.x, WIND_WAY.z)) },
    joinChunks(['common'], pennantVertex),
    joinChunks(['common', 'lighting', 'fog'], pennantFragment),
    { side: DoubleSide },
  )
  const pennants = new Mesh(pennant, pennantMaterial)
  pennants.renderOrder = 8.25
  // ── 재 ──
  const ashMaterial = createShaderMaterial(
    shared,
    { uWind: new Uniform(new Vector4(WIND_WAY.x, WIND_WAY.z, ASH.run, REACH.ash)) },
    joinChunks(['common'], ashVertex),
    joinChunks(['common', 'lighting', 'fog'], ashFragment),
    PREMULTIPLIED,
  )
  pennants.frustumCulled = false
  pennants.visible = false
  scene.add(pennants)

  const drop = () => {
    for (const { line, ash } of lines) {
      line.dispose()
      ash.geometry.dispose()
      scene.remove(line.mesh, ash)
    }
    lines.length = 0
  }

  const build = (zones: readonly Zone[]) => {
    drop()
    poles = []
    zones.forEach((zone, i) => {
      const closed = [...zone, zone[0]].map(({ x, z }) => [x, z] as const)
      const inward = twiceArea(zone) > 0 ? 1 : -1
      const line = createWindLine(shared, ribbon(subdivide(closed), true, inward), REACH.line)
      const motes = zoneAsh(zone, 0x3ed0 + i)
      const geometry = new InstancedBufferGeometry()
      geometry.setAttribute(
        'position',
        new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
      )
      geometry.setIndex([0, 1, 2, 0, 2, 3])
      const part = (from: number, to: number) =>
        new InstancedBufferAttribute(
          new Float32Array(motes.flatMap((mote) => mote.slice(from, to))),
          to - from,
        )
      geometry.setAttribute('iFrom', part(0, 2))
      geometry.setAttribute('aSeed', part(2, 5))
      geometry.instanceCount = motes.length
      const ash = new Mesh(geometry, ashMaterial)
      ash.renderOrder = 9.4
      ash.frustumCulled = false
      ash.visible = false
      ash.userData.warm = true
      const x = zone.map((each) => each.x)
      const z = zone.map((each) => each.z)
      const box = [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)]
      lines.push({
        line,
        ash,
        near: (px, pz) =>
          Math.hypot(Math.max(box[0] - px, 0, px - box[1]), Math.max(box[2] - pz, 0, pz - box[3])),
      })
      scene.add(line.mesh, ash)
      const rng = createRng(0x9e17 + i)
      poles.push(...polesOf(zone).map(([px, pz]) => [px, pz, nextFloat(rng)] as (typeof poles)[0]))
    })
  }

  return {
    update({ world, player }) {
      // 구간은 놀이 도중에 바뀌지 않는다. 자료가 다른 것일 때만 다시 만든다
      if (world.windZones !== made) {
        made = world.windZones
        build(world.windZones)
      }
      if (lines.length === 0) return
      const { x, z } = player
      for (const { line, ash, near } of lines) {
        const away = near(x, z)
        line.show = away < REACH.line ? 1 : 0
        ash.visible = away < REACH.ash
      }
      let count = 0
      for (const [px, pz, seed] of poles) {
        if (count === POLES.most) break
        if (Math.hypot(px - x, pz - z) > REACH.pole) continue
        at.setXYZ(count, px, pz, seed)
        count += 1
      }
      pennant.instanceCount = count
      pennants.visible = count > 0
      if (count > 0) at.needsUpdate = true
    },
    dispose() {
      drop()
      pennant.dispose()
      pennantMaterial.dispose()
      ashMaterial.dispose()
      scene.remove(pennants)
    },
  }
}
