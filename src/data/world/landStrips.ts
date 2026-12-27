// 걷는 땅을 선분과 원의 묶음으로 적는 도구. 숯막 숲, 찌끼벌, 식은 능선, 안쪽 둘레길이 함께 쓴다.
import { clamp } from '../../shared/math.ts'

export type Point = readonly [x: number, z: number]
/** `from`에서 `to`까지, 양옆으로 `half`(m)인 걷는 땅. 나머지는 둘레의 상자다 */
export interface Strip {
  from: Point
  to: Point
  half: number
  left: number
  right: number
  top: number
  bottom: number
}

export const strip = (from: Point, to: Point, half: number): Strip => ({
  ...{ from, to, half },
  left: Math.min(from[0], to[0]) - half,
  right: Math.max(from[0], to[0]) + half,
  top: Math.min(from[1], to[1]) - half,
  bottom: Math.max(from[1], to[1]) + half,
})
export const disc = (x: number, z: number, half: number): Strip => strip([x, z], [x, z], half)
export const chain = (half: number, ...points: readonly Point[]): Strip[] =>
  points.slice(1).map((to, i) => strip(points[i], to, half))

export function distanceToStrip(x: number, z: number, { from, to }: Strip): number {
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const length2 = dx * dx + dz * dz
  const t = length2 === 0 ? 0 : clamp(((x - from[0]) * dx + (z - from[1]) * dz) / length2, 0, 1)
  const outX = x - from[0] - dx * t
  const outZ = z - from[1] - dz * t
  return Math.sqrt(outX * outX + outZ * outZ)
}

/** 이보다 먼 곳은 가장자리까지의 거리를 재지 않는다(m) */
export const FAR = 14

/** 가장자리까지의 거리. 안쪽이 양수이고 `least`보다 작아지지 않는다 */
export function depthIn(x: number, z: number, strips: readonly Strip[], least = -FAR): number {
  let depth = least
  for (const each of strips) {
    const { left, right, top, bottom, half } = each
    // 상자에서 떨어진 만큼은 반드시 밖이다. 대부분 여기서 걸러진다
    if (Math.max(left - x, x - right, top - z, z - bottom) >= -depth) continue
    depth = Math.max(depth, half - distanceToStrip(x, z, each))
  }
  return depth
}

/** 화면 아래쪽(남서쪽)으로 갈수록 걷는 땅에서 멀어지면 1이다 */
export function leanToCamera(
  x: number,
  z: number,
  depth: number,
  depthAt: (x: number, z: number) => number,
): number {
  if (depth <= -FAR + 2) return 0
  return clamp((depth - depthAt(x - 1.5, z + 1.5)) / 2.12, 0, 1)
}

/** 0에서 1까지 부드럽게 오른다 */
export const rise = (t: number): number => {
  const u = clamp(t, 0, 1)
  return u * u * (3 - 2 * u)
}
