// 그릴 땅의 자료와 거기서 바로 나오는 값(05의 12.1절). 메인 스레드와 Worker가 같은 것을 읽는다.
import type { Vec2 } from '../../shared/types.ts'
import type { FixedLight } from './bake.ts'
import type { FarLand } from './farLands.ts'
import type { FoundryFloor } from './foundryFloor.ts'
import type { HeightAt } from './terrainMesh.ts'

/** 고인 액체의 종류. 0은 없음이다 */
export const LIQUID = { none: 0, water: 1, oil: 2 } as const

/** 돌을 깐 길. 점이 하나면 둥근 마당이다 */
export interface PavedLine {
  readonly points: readonly Readonly<Vec2>[]
  readonly width: number
  readonly closed?: boolean
}

/** 재가 쌓인 숲. 땅은 희고 불에 덴 자리만 검다(02의 4.2절) */
export interface AshLand {
  /** 숲의 둘레. 안쪽에 재가 쌓인다 */
  readonly polygon: readonly Readonly<Vec2>[]
  readonly burns: readonly Burn[]
}
/** 불에 덴 자리. `inner`가 있으면 거기서 `radius`까지의 고리만 검다 */
export interface Burn extends Readonly<Vec2> {
  readonly radius: number
  readonly inner?: number
}

/** 들판의 터 하나: 가운데, 자국의 종류, 자국이 닿는 반경(m) */
export interface DeepYardMark {
  readonly x: number
  readonly z: number
  readonly mark: 'crush' | 'rut'
  readonly radius: number
}

export interface TerrainMap {
  /** 월드 한 변(m). 64의 배수다 */
  readonly size: number
  /** 격자점 (size + 1)²개의 높이(m). 못의 바닥은 `settlePools`가 파 둔 값이다 */
  readonly heights: Float32Array
  /** 1 m 칸마다 걸을 수 있으면 1. 소품이 선 칸도 땅은 땅이라 1이다 */
  readonly open: Uint8Array
  /** 1 m 칸마다 `LIQUID` */
  readonly liquid: Uint8Array
  /** 액체가 있는 칸의 수면 높이(m) */
  readonly surface: Float32Array
  /**
   * 물이 모두 이 높이(m)로 이어진 땅이면 적는다. 바닥은 이미 이보다 낮고 물가의 선은 땅의 비탈이 정한다.
   * 빼면 `settlePools`가 웅덩이마다 수면을 정하고 바닥을 판다
   */
  readonly level?: number
  /** `level`과 함께 쓴다. 기름의 높이가 물과 다르면 적는다(m) */
  readonly oilLevel?: number
  readonly paved: readonly PavedLine[]
  readonly lamps: readonly FixedLight[]
  readonly fires: readonly FixedLight[]
  /** 재가 쌓인 숲. 없으면 흙과 돌뿐이다 */
  readonly ash?: AshLand
  /** 찌끼벌과 식은 능선. 없으면 그 무늬를 그리지 않는다 */
  readonly slag?: FarLand
  readonly ridge?: FarLand
  /** 대주조당 안뜰의 판석과 쇳물 줄기. 없으면 그리지 않는다 */
  readonly foundry?: FoundryFloor
  /** 가라앉은 거리의 윗동네면 참이다. 바닥을 `sunkenFloor.ts`가 정한다 */
  readonly sunken?: boolean
  /** 새 보스가 서는 들판의 터. 땅에 눌린 자국이 진다 */
  readonly deepYards?: readonly DeepYardMark[]
}

/** 격자점의 높이. 월드 밖은 가장자리의 값이다. `terrainY`에 넘기면 메시 위의 높이가 된다 */
export const gridHeight =
  ({ heights, size }: Pick<TerrainMap, 'heights' | 'size'>): HeightAt =>
  (x, z) => {
    const i = Math.min(Math.max(Math.round(x), 0), size)
    const j = Math.min(Math.max(Math.round(z), 0), size)
    return heights[j * (size + 1) + i]
  }

/** 격자점에 닿은 네 칸 가운데 걸을 수 있는 칸이 있는가. 경계선이 걸을 수 있는 마지막 격자점에 놓인다 */
export const isOpenPoint =
  ({ open, size }: Pick<TerrainMap, 'open' | 'size'>) =>
  (x: number, z: number): boolean => {
    for (let j = Math.max(z - 1, 0); j <= Math.min(z, size - 1); j++) {
      for (let i = Math.max(x - 1, 0); i <= Math.min(x, size - 1); i++) {
        if (open[j * size + i] !== 0) return true
      }
    }
    return false
  }

/** 수면은 물가의 가장 낮은 곳보다 이만큼 낮다(m) */
const FREEBOARD = 0.12
/** 물가에서 1 m 들어갈 때마다 깊어지는 정도와 가장 깊은 바닥(m) */
const BED = { slope: 0.4, deepest: 1.4 }

/**
 * 이어진 칸마다 평평한 수면을 하나 정하고 그 밑의 바닥을 판다. sim의 땅에는 못의 바닥이 없다.
 * 파는 곳은 네 칸이 모두 액체인 격자점뿐이라 걸을 수 있는 땅의 높이는 그대로다
 */
export function settlePools(
  size: number,
  heights: Float32Array,
  liquid: Uint8Array,
): { heights: Float32Array<ArrayBuffer>; surface: Float32Array<ArrayBuffer> } {
  const row = size + 1
  const bed = Float32Array.from(heights)
  const surface = new Float32Array(size * size)
  const done = new Uint8Array(size * size)
  const isWet = (i: number, j: number) =>
    i >= 0 && j >= 0 && i < size && j < size && liquid[j * size + i] !== LIQUID.none
  /** 격자점에 닿은 네 칸이 모두 액체인가 */
  const isInside = (i: number, j: number) =>
    isWet(i - 1, j - 1) && isWet(i, j - 1) && isWet(i - 1, j) && isWet(i, j)

  for (let start = 0; start < liquid.length; start++) {
    if (liquid[start] === LIQUID.none || done[start] !== 0) continue
    const pool = [start]
    done[start] = 1
    let level = Number.POSITIVE_INFINITY
    for (const cell of pool) {
      const i = cell % size
      const j = Math.floor(cell / size)
      for (const [pi, pj] of [
        [i, j],
        [i + 1, j],
        [i, j + 1],
        [i + 1, j + 1],
      ]) {
        if (!isInside(pi, pj)) level = Math.min(level, heights[pj * row + pi])
      }
      for (const [ni, nj] of [
        [i - 1, j],
        [i + 1, j],
        [i, j - 1],
        [i, j + 1],
      ]) {
        const next = nj * size + ni
        if (!isWet(ni, nj) || done[next] !== 0) continue
        done[next] = 1
        pool.push(next)
      }
    }
    for (const cell of pool) surface[cell] = level - FREEBOARD
  }

  // 물가까지의 칸 수를 앞뒤로 한 번씩 훑어 구한다
  const far = new Float32Array(row * row)
  const relax = (i: number, j: number, side: 1 | -1) => {
    if (!isInside(i, j)) return
    const at = j * row + i
    const near = Math.min(far[at - side], far[at - side * row]) + 1
    far[at] = side === 1 ? near : Math.min(far[at], near)
  }
  for (let j = 1; j < size; j++) for (let i = 1; i < size; i++) relax(i, j, 1)
  for (let j = size - 1; j > 0; j--) for (let i = size - 1; i > 0; i--) relax(i, j, -1)
  for (let j = 1; j < size; j++) {
    for (let i = 1; i < size; i++) {
      const at = j * row + i
      if (far[at] === 0) continue
      const depth = Math.min(far[at] * BED.slope, BED.deepest)
      bed[at] = Math.min(bed[at], surface[j * size + i] - depth)
    }
  }
  return { heights: bed, surface }
}

/** 선분까지의 거리 */
function distanceToSegment(x: number, z: number, a: Readonly<Vec2>, b: Readonly<Vec2>): number {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const length = dx * dx + dz * dz
  const t = length === 0 ? 0 : ((x - a.x) * dx + (z - a.z) * dz) / length
  const along = Math.min(Math.max(t, 0), 1)
  return Math.hypot(x - a.x - dx * along, z - a.z - dz * along)
}

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1)

/** 숲의 경계에서 안팎으로 이만큼에 걸쳐 재가 짙어진다(m) */
const ASH_SPREAD = 16

/** (x, z)에 쌓인 재 0~1 */
export function ashDepth({ polygon }: AshLand): (x: number, z: number) => number {
  return (x, z) => {
    let least = ASH_SPREAD
    let isInside = false
    polygon.forEach((a, i) => {
      const b = polygon[(i + 1) % polygon.length]
      least = Math.min(least, distanceToSegment(x, z, a, b))
      if (a.z > z !== b.z > z && x < a.x + ((z - a.z) * (b.x - a.x)) / (b.z - a.z)) {
        isInside = !isInside
      }
    })
    return 0.5 + ((isInside ? 0.5 : -0.5) * least) / ASH_SPREAD
  }
}

/** (x, z)가 불에 덴 정도 0~1. 가장자리는 1.2 m에 걸쳐 옅어진다 */
export function burntAt({ burns }: AshLand): (x: number, z: number) => number {
  return (x, z) =>
    burns.reduce((most, { x: bx, z: bz, radius, inner }) => {
      const away = Math.hypot(x - bx, z - bz)
      const out = clamp01((radius - away) / 1.2)
      return Math.max(
        most,
        inner === undefined ? out : Math.min(out, clamp01((away - inner) / 1.2)),
      )
    }, 0)
}

/** 길의 가장자리까지의 거리(m). 길 안이 음수다. `reach`보다 먼 길은 보지 않는다 */
export function pavedDistance(
  paved: readonly PavedLine[],
  center: Readonly<Vec2>,
  around: number,
  reach: number,
): (x: number, z: number) => number {
  const near: { a: Readonly<Vec2>; b: Readonly<Vec2>; half: number }[] = []
  for (const { points, width, closed } of paved) {
    const half = width / 2
    const last = closed || points.length === 1 ? points.length : points.length - 1
    for (let i = 0; i < last; i++) {
      const a = points[i]
      const b = points[(i + 1) % points.length]
      if (distanceToSegment(center.x, center.z, a, b) < around + half + reach) {
        near.push({ a, b, half })
      }
    }
  }
  return (x, z) => {
    let least = reach
    for (const { a, b, half } of near) {
      least = Math.min(least, distanceToSegment(x, z, a, b) - half)
    }
    return least
  }
}
