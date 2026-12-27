// 예고 도형의 부호 거리(05의 13.3절). 안쪽이 음수다. 셰이더의 짝은 shapes.glsl이다.
import type { DeepReadonly, Shape } from '../../shared/types.ts'
import type { HazardView } from '../../sim/view.ts'

export const MAX_TELEGRAPHS = 16
const KIND = { circle: 0, sector: 1, lane: 2 } as const

/** 유니폼 한 칸. A는 (중심 xz, 종류, 진행), B는 (치수 둘, 방향, 0) */
export type TelegraphA = [x: number, z: number, kind: number, progress: number]
export type TelegraphB = [size: number, spread: number, facing: number, unused: number]

/** 그릴 것이 없으면(터 전체, 공중) false */
export function writeTelegraph(hazard: HazardView, a: Float32Array, b: Float32Array, at: number) {
  const { shape, x, z, facing } = hazard
  if (!hazard.alive || !hazard.ground || !shape) return false
  writeShape(shape, x, z, facing, hazard.elapsed / hazard.total, a, b, at)
  return true
}

/** 한꺼번에 선 예고는 채움을 나눠 갖는다. 다섯이 함께 차오르면 흰 재에서 넓은 섬광 여럿으로 세어진다. 셋까지는 그대로다 */
export function volleyFill(
  hazards: readonly HazardView[],
  { attack, elapsed }: HazardView,
): number {
  let count = 0
  for (const each of hazards) {
    if (each.alive && each.ground && each.attack === attack && each.elapsed === elapsed) count += 1
  }
  return Math.min(3 / count, 1)
}

/** 지형에 넘길 예고를 플레이어에게 가까운 순으로 16개까지 담고 담은 수를 돌려준다. 표식은 이 제한과 상관없이 모두 그린다 */
export function pickTelegraphs(
  hazards: readonly HazardView[],
  x: number,
  z: number,
  a: Float32Array,
  b: Float32Array,
): number {
  let count = 0
  for (const hazard of hazards) {
    if (count < MAX_TELEGRAPHS) {
      if (writeTelegraph(hazard, a, b, count)) count += 1
      continue
    }
    // 넘치면 가장 먼 칸보다 가까운 것만 바꿔 넣는다
    let far = 0
    let farthest = -1
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      const away = Math.hypot(a[i * 4] - x, a[i * 4 + 1] - z)
      if (away <= farthest) continue
      farthest = away
      far = i
    }
    if (Math.hypot(hazard.x - x, hazard.z - z) < farthest) writeTelegraph(hazard, a, b, far)
  }
  return count
}

export function writeShape(
  shape: DeepReadonly<Shape>,
  x: number,
  z: number,
  facing: number,
  progress: number,
  a: Float32Array,
  b: Float32Array,
  at: number,
): void {
  const o = at * 4
  a[o] = x
  a[o + 1] = z
  a[o + 2] = KIND[shape.kind]
  a[o + 3] = progress
  b[o + 2] = facing
  if (shape.kind === 'lane') {
    b[o] = shape.length
    b[o + 1] = shape.width / 2
  } else {
    b[o] = shape.radius
    b[o + 1] = shape.kind === 'sector' ? (shape.degrees * Math.PI) / 360 : Math.PI
  }
}

export function telegraphDistance(
  a: Float32Array,
  b: Float32Array,
  at: number,
  x: number,
  z: number,
): number {
  const o = at * 4
  const dx = x - a[o]
  const dz = z - a[o + 1]
  const cos = Math.cos(b[o + 2])
  const sin = Math.sin(b[o + 2])
  const along = dx * cos + dz * sin
  const across = Math.abs(dz * cos - dx * sin)
  switch (a[o + 2]) {
    case KIND.circle:
      return Math.hypot(dx, dz) - b[o]
    case KIND.sector:
      return Math.max(
        Math.hypot(dx, dz) - b[o],
        across * Math.cos(b[o + 1]) - along * Math.sin(b[o + 1]),
      )
    default:
      return Math.max(Math.abs(along - b[o] / 2) - b[o] / 2, across - b[o + 1])
  }
}
