// 구조물, 문, 흩뿌린 소품의 자리(06의 9.2절 4·5단계).
import type { Structure } from '../../data/world/structures.ts'
import type { GateDef, PoiDef, WorldLayout } from '../../data/world/worldDef.ts'
import { CHUNK_SIZE } from '../../shared/constants.ts'
import { hash } from '../../shared/hash.ts'
import { TAU } from '../../shared/math.ts'
import { createRng, nextFloat, type RngState } from '../../shared/rng.ts'
import type { Vec2 } from '../../shared/types.ts'
import { collidersOf } from './collide.ts'
import { distanceToLine } from './geometry.ts'
import type { Collider } from './world.ts'

/** 길 폭의 양옆에 비우는 거리(02의 2.4절) */
export const ROAD_MARGIN = 2
/** 시작 지점 둘레에 비우는 반경(m) */
const START_CLEAR = 8
/** 소품이 설 자리를 찾아 보는 횟수 */
const TRIES = 6
/** 가장자리를 찾아보는 방향 */
const EDGE_LOOKS = Array.from({ length: 8 }, (_, i) => [
  Math.cos((i * TAU) / 8),
  Math.sin((i * TAU) / 8),
])
const GATE = { depth: 0.8, height: 4 }

/** 청크나 길의 번호와 용도마다 새 스트림이다. 만드는 차례가 결과에 들어가지 않는다 */
export const streamOf = (seed: number, index: number, purpose: string): RngState =>
  createRng(hash(seed, index, purpose))

/** 땅에 놓인 구조물. `y`는 바닥의 높이다 */
export interface PlacedStructure extends Structure {
  y: number
}

/** 지역 좌표를 월드로 옮긴다 */
export function fromLocal(at: Readonly<Vec2>, facing: number, { x, z }: Readonly<Vec2>): Vec2 {
  const cos = Math.cos(facing)
  const sin = Math.sin(facing)
  return { x: at.x + x * cos - z * sin, z: at.z + x * sin + z * cos }
}

/** POI를 쓰려고 서는 자리 */
export const standOf = ({ templates }: WorldLayout, { at, facing, template }: PoiDef): Vec2 =>
  fromLocal(at, facing, templates[template].stand ?? { x: 0, z: 0 })

export function placePoiStructures(
  layout: WorldLayout,
  heightAt: (x: number, z: number) => number,
): PlacedStructure[] {
  return layout.pois.flatMap(({ at, facing, template }) =>
    layout.templates[template].structures.map((each) => {
      const spot = fromLocal(at, facing, each)
      // 물가의 벽은 저마다 다른 높이에 선다
      return { ...each, ...spot, facing: each.facing + facing, y: heightAt(spot.x, spot.z) }
    }),
  )
}

export function scatterStructures(
  layout: WorldLayout,
  regions: Uint8Array,
  blocked: Uint8Array,
  heightAt: (x: number, z: number) => number,
  seed: number,
  built: readonly PlacedStructure[] = [],
): PlacedStructure[] {
  const { size, roads, pois, templates, gates, start, glades = [] } = layout
  const placed: PlacedStructure[] = []
  const isClear = (x: number, z: number, radius: number) =>
    Math.hypot(x - start.x, z - start.z) > START_CLEAR + radius &&
    pois.every(
      ({ at, template }) => Math.hypot(x - at.x, z - at.z) > templates[template].radius + radius,
    ) &&
    glades.every((each) => Math.hypot(x - each.x, z - each.z) > each.radius + radius) &&
    gates.every(({ at, width }) => Math.hypot(x - at.x, z - at.z) > width + radius) &&
    roads.every(
      ({ points, closed, width }) =>
        distanceToLine(x, z, points, closed) > width / 2 + ROAD_MARGIN + radius,
    )

  /** 막힌 땅이면서 여덟 방향 가운데 한 곳이 `reach` 안에서 걷는 땅이다 */
  const isEdge = (x: number, z: number, reach: number) =>
    EDGE_LOOKS.some(([dx, dz]) => {
      const [i, j] = [Math.floor(x + dx * reach), Math.floor(z + dz * reach)]
      return i >= 0 && j >= 0 && i < size && j < size && blocked[j * size + i] === 0
    })

  const chunks = size / CHUNK_SIZE
  for (let chunk = 0; chunk < chunks * chunks; chunk++) {
    const left = (chunk % chunks) * CHUNK_SIZE
    const top = Math.floor(chunk / chunks) * CHUNK_SIZE
    // 청크의 가운데가 든 지역의 소품을 놓는다
    const middle = (top + CHUNK_SIZE / 2) * size + left + CHUNK_SIZE / 2
    const here: { x: number; z: number; radius: number }[] = []
    const home = regions[middle]
    layout.regions[home]?.scatter.forEach((prop, index) => {
      const rng = streamOf(seed, chunk, `scatter${index}`)
      const radius = Math.hypot(prop.width, prop.depth) / 2
      // 이웃 청크의 소품과도 간격이 남도록 청크의 가장자리를 비운다
      const inset = radius + prop.gap / 2
      const { clearOf } = prop
      const near =
        clearOf === undefined
          ? []
          : built.flatMap((each) => {
              const keep = Math.hypot(each.width, each.depth) / 2 + radius + clearOf
              const isNear =
                Math.abs(each.x - left - CHUNK_SIZE / 2) < CHUNK_SIZE / 2 + keep &&
                Math.abs(each.z - top - CHUNK_SIZE / 2) < CHUNK_SIZE / 2 + keep
              return isNear ? [{ x: each.x, z: each.z, keep }] : []
            })
      for (let n = 0; n < prop.perChunk; n++) {
        for (let tried = 0; tried < TRIES; tried++) {
          const x = left + inset + nextFloat(rng) * (CHUNK_SIZE - 2 * inset)
          const z = top + inset + nextFloat(rng) * (CHUNK_SIZE - 2 * inset)
          const facing = nextFloat(rng) * TAU
          const isOpen = blocked[Math.floor(z) * size + Math.floor(x)] === 0
          if (prop.onEdge ? isOpen || !isEdge(x, z, prop.onEdge) : !isOpen) continue
          if (prop.homeOnly && regions[Math.floor(z) * size + Math.floor(x)] !== home) continue
          const apart = here.every(
            (each) => Math.hypot(x - each.x, z - each.z) >= radius + each.radius + prop.gap,
          )
          if (!apart || !isClear(x, z, radius)) continue
          if (near.some((each) => Math.hypot(x - each.x, z - each.z) < each.keep)) continue
          here.push({ x, z, radius })
          const { kind, width, height, depth } = prop
          placed.push({ kind, x, z, facing, width, height, depth, y: heightAt(x, z) })
          break
        }
      }
    })
  }
  return placed
}

/** 구조물이 막는 자리를 바닥 높이만큼 올린 것 */
export const solidsOf = (structure: PlacedStructure): Collider[] =>
  collidersOf(structure).map((each) => ({
    ...each,
    bottom: each.bottom + structure.y,
    top: each.top + structure.y,
  }))

export const gateCollider = ({ id, at, facing, width }: GateDef, y: number): Collider => ({
  kind: 'box',
  x: at.x,
  z: at.z,
  halfX: width / 2,
  halfZ: GATE.depth / 2,
  facing: facing + Math.PI / 2,
  bottom: y,
  top: y + GATE.height,
  gate: id,
})
