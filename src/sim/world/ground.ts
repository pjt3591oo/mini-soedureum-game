// 땅의 높이와 땅 때문에 막힌 칸(06의 9.2절 1~4·6단계).
import type { WorldLayout } from '../../data/world/worldDef.ts'
import { clamp } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { distanceToLine, eachCellIn, sampleLine } from './geometry.ts'
import type { Noise } from './noise.ts'

/** 지역의 지형. 좌표는 월드 m */
export interface Terrain {
  height(x: number, z: number, noise: Noise): number
  /** 깊은 물과 수렁처럼 경사와 무관하게 걸을 수 없는 자리 */
  blocks?(x: number, z: number, noise: Noise): boolean
}
export type Terrains = Readonly<Record<string, Terrain>>

/** `blocked`의 비트. 0이면 걸을 수 있다 */
export const BLOCK = {
  edge: 1,
  slope: 2,
  ground: 4,
  barrier: 8,
  solid: 16,
  /** 문과 둑을 모두 열어도 시작 지점에서 닿지 않는다 */
  cutOff: 32,
} as const
/** 땅이 막은 칸의 비트. 구조물이 막은 칸은 충돌체가 따로 막는다 */
export const GROUND = BLOCK.edge | BLOCK.slope | BLOCK.ground | BLOCK.barrier

export const NO_REGION = 255

/** 이보다 가파르면 걸을 수 없다(1 m에 오르는 m) `[가설·M2]`. 0.5 m의 얕은 단은 오르고 1.5 m의 단은 막는다 */
export const WALK_SLOPE = 0.6
/** 가장자리 산비탈의 경사 */
const RIM_SLOPE = 1.2
/** 지역이 바뀌는 곳에서 두 지형을 섞는 폭의 절반(m) */
const BLEND = 8
/** 길과 POI의 바닥에서 원래 땅까지 이어지는 폭(m) */
const FEATHER = 6

const ease = (t: number) => t * t * (3 - 2 * t)

/** 가장자리 산비탈까지의 거리. 산비탈 안이면 음수다 */
export function rimDistance(layout: WorldLayout, x: number, z: number): number {
  const inX = Math.min(x, layout.size - x)
  const inZ = Math.min(z, layout.size - z)
  return Math.min(
    Math.min(inX, inZ) - layout.edgeBand,
    (inX + inZ - layout.cornerCut) * Math.SQRT1_2,
  )
}

/** 칸마다의 지역 번호. 원이 다각형보다 먼저다 */
export function paintRegions({ regions, size }: WorldLayout): Uint8Array {
  const cells = new Uint8Array(size * size).fill(NO_REGION)
  regions.forEach(({ area }, index) => {
    if ('polygon' in area) eachCellIn(area.polygon, size, (cell) => (cells[cell] = index))
  })
  regions.forEach(({ area }, index) => {
    if (!('circle' in area)) return
    eachCellNear(area.circle, area.radius, size, (cell, away) => {
      if (away <= area.radius) cells[cell] = index
    })
  })
  return cells
}

/** 가운데가 `at`에서 `reach` 둘레에 드는 칸과 그 거리 */
function eachCellNear(
  at: Readonly<Vec2>,
  reach: number,
  size: number,
  visit: (cell: number, away: number) => void,
): void {
  for (let j = Math.max(Math.floor(at.z - reach), 0); j < Math.min(at.z + reach, size); j++) {
    for (let i = Math.max(Math.floor(at.x - reach), 0); i < Math.min(at.x + reach, size); i++) {
      visit(j * size + i, Math.hypot(i + 0.5 - at.x, j + 0.5 - at.z))
    }
  }
}

/** 격자점 (size + 1)²개의 높이 */
export function buildHeights(
  layout: WorldLayout,
  regions: Uint8Array,
  terrains: Terrains,
  noise: Noise,
): Float32Array {
  const { size } = layout
  const row = size + 1
  const heights = new Float32Array(row * row)
  const shapes = layout.regions.map(({ terrain }) => terrainOf(terrains, terrain))
  const regionAt = (i: number, j: number) =>
    regions[clamp(j, 0, size - 1) * size + clamp(i, 0, size - 1)]
  const share = new Float64Array(NO_REGION + 1)

  for (let j = 0; j <= size; j++) {
    for (let i = 0; i <= size; i++) {
      const here = regionAt(i, j)
      const alone =
        regionAt(i - BLEND, j - BLEND) === here &&
        regionAt(i, j - BLEND) === here &&
        regionAt(i + BLEND, j - BLEND) === here &&
        regionAt(i - BLEND, j) === here &&
        regionAt(i + BLEND, j) === here &&
        regionAt(i - BLEND, j + BLEND) === here &&
        regionAt(i, j + BLEND) === here &&
        regionAt(i + BLEND, j + BLEND) === here
      let height = 0
      if (alone) height = shapes[here]?.height(i, j, noise) ?? 0
      else {
        share.fill(0)
        for (let dj = -BLEND; dj <= BLEND; dj++) {
          for (let di = -BLEND; di <= BLEND; di++) share[regionAt(i + di, j + dj)] += 1
        }
        const all = (2 * BLEND + 1) ** 2
        shapes.forEach((shape, index) => {
          if (share[index] > 0) height += (shape.height(i, j, noise) * share[index]) / all
        })
      }
      heights[j * row + i] = height + Math.max(-rimDistance(layout, i, j), 0) * RIM_SLOPE
    }
  }
  levelRoads(layout, heights)
  for (const { at, template } of layout.pois) {
    const radius = layout.templates[template].radius
    const level = heights[Math.round(at.z) * row + Math.round(at.x)]
    eachPointNear(at, radius + FEATHER, row, (point, away) => {
      const keep = ease(clamp((away - radius) / FEATHER, 0, 1))
      heights[point] = level + (heights[point] - level) * keep
    })
  }
  return heights
}

function terrainOf(terrains: Terrains, name: string): Terrain {
  if (!Object.hasOwn(terrains, name)) throw new Error(`없는 지형이다: ${name}`)
  return terrains[name]
}

function eachPointNear(
  at: Readonly<Vec2>,
  reach: number,
  row: number,
  visit: (point: number, away: number) => void,
): void {
  for (let j = Math.max(Math.ceil(at.z - reach), 0); j <= Math.min(at.z + reach, row - 1); j++) {
    for (let i = Math.max(Math.ceil(at.x - reach), 0); i <= Math.min(at.x + reach, row - 1); i++) {
      const away = Math.hypot(i - at.x, j - at.z)
      if (away < reach) visit(j * row + i, away)
    }
  }
}

/** 길의 바닥은 둘레의 가운뎃선 높이를 가까운 것일수록 크게 쳐서 고른 값이다. 갈래가 만나도 턱이 없다 */
function levelRoads({ roads, size }: WorldLayout, heights: Float32Array): void {
  const row = size + 1
  const sum = new Float32Array(heights.length)
  const weight = new Float32Array(heights.length)
  const keep = new Float32Array(heights.length).fill(1)
  for (const { points, closed, width } of roads) {
    const reach = width / 2 + FEATHER
    for (const at of sampleLine(points, closed ?? false, 1)) {
      const level = heights[Math.round(at.z) * row + Math.round(at.x)]
      eachPointNear(at, reach, row, (point, away) => {
        const near = (1 - away / reach) ** 2
        sum[point] += level * near
        weight[point] += near
        keep[point] = Math.min(keep[point], ease(clamp((away - width / 2) / FEATHER, 0, 1)))
      })
    }
  }
  for (let point = 0; point < heights.length; point++) {
    if (weight[point] === 0) continue
    const level = sum[point] / weight[point]
    heights[point] = level + (heights[point] - level) * keep[point]
  }
}

/** 칸의 네 귀에서 잰 가장 가파른 경사 */
export function slopeOf(heights: Float32Array, size: number, cell: number): number {
  const at = cell + Math.floor(cell / size)
  const nw = heights[at]
  const ne = heights[at + 1]
  const sw = heights[at + size + 1]
  const se = heights[at + size + 2]
  return Math.hypot(
    Math.max(Math.abs(ne - nw), Math.abs(se - sw)),
    Math.max(Math.abs(sw - nw), Math.abs(se - ne)),
  )
}

/** 땅 때문에 막힌 칸. 길과 POI의 바닥은 경사와 물을 메워 둔 자리다 */
export function blockGround(
  layout: WorldLayout,
  regions: Uint8Array,
  heights: Float32Array,
  terrains: Terrains,
  noise: Noise,
): Uint8Array {
  const { size } = layout
  const blocked = new Uint8Array(size * size)
  const shapes = layout.regions.map(({ terrain }) => terrainOf(terrains, terrain))
  for (let cell = 0; cell < blocked.length; cell++) {
    if (slopeOf(heights, size, cell) > WALK_SLOPE) blocked[cell] |= BLOCK.slope
    const shape = shapes[regions[cell]]
    if (shape?.blocks?.((cell % size) + 0.5, Math.floor(cell / size) + 0.5, noise)) {
      blocked[cell] |= BLOCK.ground
    }
  }
  const pave = (at: Readonly<Vec2>, radius: number) =>
    eachCellNear(at, radius, size, (cell, away) => {
      if (away <= radius) blocked[cell] = 0
    })
  for (const { points, closed, width } of layout.roads) {
    for (const at of sampleLine(points, closed ?? false, 0.5)) pave(at, width / 2)
  }
  for (const { at, template } of layout.pois) pave(at, layout.templates[template].radius)

  for (let cell = 0; cell < blocked.length; cell++) {
    const x = (cell % size) + 0.5
    if (rimDistance(layout, x, Math.floor(cell / size) + 0.5) < 0) blocked[cell] |= BLOCK.edge
  }
  for (const { polygon, width, gaps } of layout.barriers) {
    eachCellIn(polygon, size, (cell) => {
      const x = (cell % size) + 0.5
      const z = Math.floor(cell / size) + 0.5
      if (distanceToLine(x, z, polygon, true) > width) return
      if (gaps.some(({ at, width: gap }) => Math.hypot(x - at.x, z - at.z) <= gap / 2)) return
      blocked[cell] |= BLOCK.barrier
    })
  }
  return blocked
}
