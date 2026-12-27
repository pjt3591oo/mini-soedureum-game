// 정적 충돌체와 광선의 만남. 구이와 극좌표 맵이 함께 쓴다.
import type { ColliderView } from '../../sim/world/world.ts'

/** 광선이 충돌체의 윤곽을 지나는 구간. 시작점에서 잰 거리다 */
export interface Span {
  near: number
  far: number
}

/**
 * (x, z)에서 단위 벡터 (dx, dz)로 뻗은 직선과 충돌체 윤곽의 구간을 `out`에 쓴다.
 * 만나지 않으면 false다. 시작점의 뒤쪽이면 음수가 된다.
 */
export function crossCollider(
  collider: ColliderView,
  x: number,
  z: number,
  dx: number,
  dz: number,
  out: Span,
): boolean {
  const cx = collider.x - x
  const cz = collider.z - z
  if (collider.kind === 'circle') {
    const along = cx * dx + cz * dz
    const across = cx * dz - cz * dx
    const inside = collider.halfX ** 2 - across ** 2
    if (inside <= 0) return false
    const half = Math.sqrt(inside)
    out.near = along - half
    out.far = along + half
    return true
  }
  const cos = Math.cos(collider.facing)
  const sin = Math.sin(collider.facing)
  out.near = Number.NEGATIVE_INFINITY
  out.far = Number.POSITIVE_INFINITY
  return (
    clipSlab(-(cx * cos + cz * sin), dx * cos + dz * sin, collider.halfX, out) &&
    clipSlab(-(cz * cos - cx * sin), dz * cos - dx * sin, collider.halfZ, out)
  )
}

/** 1차원에서 origin + t × speed가 ±half 안에 있는 t로 구간을 좁힌다 */
function clipSlab(origin: number, speed: number, half: number, span: Span): boolean {
  if (Math.abs(speed) < 1e-9) return Math.abs(origin) < half
  const a = (-half - origin) / speed
  const b = (half - origin) / speed
  span.near = Math.max(span.near, Math.min(a, b))
  span.far = Math.min(span.far, Math.max(a, b))
  return span.near < span.far
}

/** 점에서 충돌체 윤곽까지의 수평 거리. 안쪽이면 음수 */
export function distanceTo(collider: ColliderView, x: number, z: number): number {
  const dx = x - collider.x
  const dz = z - collider.z
  if (collider.kind === 'circle') return Math.hypot(dx, dz) - collider.halfX
  const cos = Math.cos(collider.facing)
  const sin = Math.sin(collider.facing)
  const outX = Math.abs(dx * cos + dz * sin) - collider.halfX
  const outZ = Math.abs(dz * cos - dx * sin) - collider.halfZ
  return Math.hypot(Math.max(outX, 0), Math.max(outZ, 0)) + Math.min(Math.max(outX, outZ), 0)
}

/** 중심에서 가장 먼 윤곽까지의 거리 */
export const boundingRadius = (collider: ColliderView) =>
  collider.kind === 'circle' ? collider.halfX : Math.hypot(collider.halfX, collider.halfZ)

/** 충돌체 하나가 Worker로 가는 배열에서 차지하는 칸(06의 16절) */
const PACKED = 8

/** kind(원 0, 박스 1), x, z, halfX, halfZ, facing, bottom, top. 문은 여닫히므로 구이에 넣지 않는다 */
export function packColliders(colliders: readonly ColliderView[]): Float32Array<ArrayBuffer> {
  const still = colliders.filter(({ gate }) => gate === null)
  const out = new Float32Array(still.length * PACKED)
  still.forEach((each, i) => {
    const { x, z, halfX, halfZ, facing, bottom, top } = each
    out.set([each.kind === 'circle' ? 0 : 1, x, z, halfX, halfZ, facing, bottom, top], i * PACKED)
  })
  return out
}

export function unpackColliders(packed: Float32Array): ColliderView[] {
  return Array.from({ length: packed.length / PACKED }, (_, i) => {
    const [kind, x, z, halfX, halfZ, facing, bottom, top] = packed.subarray(
      i * PACKED,
      (i + 1) * PACKED,
    )
    const shape = kind === 0 ? 'circle' : 'box'
    return { kind: shape, x, z, halfX, halfZ, facing, bottom, top, gate: null }
  })
}
