// 꺾은선과 다각형의 거리, 칸 채우기. 월드 생성과 검증이 함께 쓴다.
import type { Vec2 } from '../../shared/types.ts'

type Points = readonly Readonly<Vec2>[]

export function distanceToSegment(
  x: number,
  z: number,
  a: Readonly<Vec2>,
  b: Readonly<Vec2>,
): number {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const length2 = dx * dx + dz * dz
  const t =
    length2 === 0 ? 0 : Math.min(Math.max(((x - a.x) * dx + (z - a.z) * dz) / length2, 0), 1)
  const outX = x - a.x - dx * t
  const outZ = z - a.z - dz * t
  // 칸마다 부르는 함수라 hypot보다 훨씬 빠른 sqrt를 쓴다
  return Math.sqrt(outX * outX + outZ * outZ)
}

export function distanceToLine(x: number, z: number, points: Points, closed = false): number {
  let least = Number.POSITIVE_INFINITY
  for (let i = closed ? 0 : 1; i < points.length; i++) {
    const from = points[(i + points.length - 1) % points.length]
    least = Math.min(least, distanceToSegment(x, z, from, points[i]))
  }
  return least
}

export function insidePolygon(x: number, z: number, polygon: Points): boolean {
  let inside = false
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]
    const b = polygon[(i + 1) % polygon.length]
    if (a.z > z !== b.z > z && x < crossing(a, b, z)) inside = !inside
  }
  return inside
}

/** 변까지의 거리. 안쪽이 양수다 */
export const depthIn = (x: number, z: number, polygon: Points): number =>
  distanceToLine(x, z, polygon, true) * (insidePolygon(x, z, polygon) ? 1 : -1)

/** 이웃한 두 다각형이 변을 어느 차례로 적어도 같은 값이 나오게 위 끝점에서 잰다 */
function crossing(a: Readonly<Vec2>, b: Readonly<Vec2>, z: number): number {
  const [top, low] = a.z < b.z ? [a, b] : [b, a]
  return top.x + ((z - top.z) / (low.z - top.z)) * (low.x - top.x)
}

/** 가운데가 다각형 안에 드는 1 m 칸을 모두 부른다. 변을 나눠 가진 두 다각형은 칸을 겹치거나 비우지 않는다 */
export function eachCellIn(polygon: Points, size: number, visit: (cell: number) => void): void {
  const crossings: number[] = []
  for (let j = 0; j < size; j++) {
    const z = j + 0.5
    crossings.length = 0
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i]
      const b = polygon[(i + 1) % polygon.length]
      if (a.z > z !== b.z > z) crossings.push(crossing(a, b, z))
    }
    crossings.sort((a, b) => a - b)
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      const from = Math.max(Math.ceil(crossings[k] - 0.5), 0)
      const to = Math.min(Math.ceil(crossings[k + 1] - 0.5), size)
      for (let i = from; i < to; i++) visit(j * size + i)
    }
  }
}

/** 꺾은선을 따라 `step`(m)마다의 자리. 끝점도 담는다 */
export interface LineSample extends Vec2 {
  /** 첫 점부터의 길이(m) */
  along: number
  /** 선이 나아가는 방향의 단위 벡터 */
  dirX: number
  dirZ: number
}

export function sampleLine(points: Points, closed: boolean, step: number): LineSample[] {
  const samples: LineSample[] = []
  const line = closed ? [...points, points[0]] : points
  let gone = 0
  let next = 0
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]
    const b = line[i]
    const length = Math.hypot(b.x - a.x, b.z - a.z)
    if (length === 0) continue
    const dirX = (b.x - a.x) / length
    const dirZ = (b.z - a.z) / length
    for (; next < gone + length; next += step) {
      const t = next - gone
      samples.push({ x: a.x + dirX * t, z: a.z + dirZ * t, along: next, dirX, dirZ })
    }
    gone += length
    if (i === line.length - 1) samples.push({ x: b.x, z: b.z, along: gone, dirX, dirZ })
  }
  return samples
}
