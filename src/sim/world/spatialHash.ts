// 셀 2 m의 균일 격자 색인(06의 10.1절). 결과는 언제나 번호가 작은 것부터다.
import type { Shape } from '../../shared/types.ts'
import { distanceToCollider } from './collide.ts'
import { overlapsShape, shapeReach } from './shapes.ts'
import type { Collider } from './world.ts'

const CELL = 2
/** 한 축의 칸 수보다 크다. 월드 밖의 좌표도 겹치지 않는다 */
const ROW = 4096
const cellOf = (value: number) => Math.floor(value / CELL)
const keyOf = (cx: number, cz: number) => (cz + ROW / 2) * ROW + cx + ROW / 2

/**
 * 앞의 `count`개만 남기고 번호 순으로 세운다. 질의는 매 틱 수백 번이라 새 메모리를 잡지 않아야 한다.
 * 길이를 먼저 0으로 줄이면 배열이 자리를 버리고 다시 잡으므로, 덮어쓴 뒤 남는 만큼만 자른다
 */
function finish(out: number[], count: number): number {
  if (out.length !== count) out.length = count
  for (let i = 1; i < count; i++) {
    const each = out[i]
    let at = i
    for (; at > 0 && out[at - 1] > each; at--) out[at] = out[at - 1]
    out[at] = each
  }
  return count
}

/** `out`의 앞 `count`개에 있는가 */
function holds(out: readonly number[], count: number, index: number): boolean {
  for (let i = 0; i < count; i++) if (out[i] === index) return true
  return false
}

/** 정적 충돌체의 색인. 한 번 만들어 계속 쓴다 */
export function buildColliderIndex(
  colliders: readonly Collider[],
): (x: number, z: number, r: number, out: number[]) => number {
  const cells = new Map<number, number[]>()
  colliders.forEach((each, index) => {
    const reach = each.kind === 'circle' ? each.halfX : Math.hypot(each.halfX, each.halfZ)
    for (let cz = cellOf(each.z - reach); cz <= cellOf(each.z + reach); cz++) {
      for (let cx = cellOf(each.x - reach); cx <= cellOf(each.x + reach); cx++) {
        const key = keyOf(cx, cz)
        const cell = cells.get(key)
        if (cell) cell.push(index)
        else cells.set(key, [index])
      }
    }
  })
  const at = { x: 0, z: 0 }
  return (x, z, r, out) => {
    let count = 0
    at.x = x
    at.z = z
    for (let cz = cellOf(z - r); cz <= cellOf(z + r); cz++) {
      for (let cx = cellOf(x - r); cx <= cellOf(x + r); cx++) {
        const cell = cells.get(keyOf(cx, cz))
        if (!cell) continue
        for (const index of cell) {
          if (holds(out, count, index) || distanceToCollider(at, colliders[index]) > r) continue
          out[count++] = index
        }
      }
    }
    return finish(out, count)
  }
}

/** 색인이 읽는 몸. `isTarget`이 거짓이면 질의에서 빠진다 */
export interface IndexedBody {
  readonly x: number
  readonly z: number
  readonly radius: number
  readonly isTarget: boolean
  /** 몸의 가운데에서 보는 쪽으로 뻗은 부분. 몸처럼 맞는다 */
  readonly facing?: number
  readonly neck?: { length: number; radius: number } | undefined
}

/** 목의 축에서 (x, z)에 가장 가까운 자리 */
export function neckNear(
  { x: fromX, z: fromZ, facing = 0 }: IndexedBody,
  { length }: { length: number },
  x: number,
  z: number,
): { x: number; z: number } {
  const dirX = Math.cos(facing)
  const dirZ = Math.sin(facing)
  const along = Math.min(Math.max((x - fromX) * dirX + (z - fromZ) * dirZ, 0), length)
  return { x: fromX + along * dirX, z: fromZ + along * dirZ }
}

/** 목을 따라 놓은 원들로 본다 */
function hitsNeck(
  body: IndexedBody,
  shape: Readonly<Shape>,
  x: number,
  z: number,
  facing: number,
): boolean {
  const { neck } = body
  if (!neck) return false
  const count = Math.ceil(neck.length / neck.radius)
  for (let i = 1; i <= count; i++) {
    const along = (neck.length * i) / count
    const bx = body.x + along * Math.cos(body.facing ?? 0)
    const bz = body.z + along * Math.sin(body.facing ?? 0)
    if (overlapsShape(shape, x, z, facing, bx, bz, neck.radius)) return true
  }
  return false
}

/** 몸의 칸을 나눠 담는 통의 수. 두 칸이 한 통에 들 수 있어 꺼낼 때 칸을 다시 견준다 */
const BUCKETS = 256
const bucketOf = (key: number) => Math.imul(key, 0x9e3779b1) >>> 24

/**
 * 움직이는 개체의 색인. 매 틱 `rebuild`로 다시 만든다. 배열의 크기가 몸의 수로 정해져 있어,
 * 넓은 월드를 돌아다녀도 새 칸을 위해 메모리를 잡지 않는다.
 * 질의는 번호를 `out`에 담고 개수를 돌려준다. 색인을 만든 뒤 죽은 개체는 걸러 준다.
 */
export class BodyIndex<T extends IndexedBody> {
  private readonly bodies: readonly T[]
  /** 통마다 첫 몸의 번호와, 몸마다 같은 통의 다음 번호. 없으면 -1 */
  private readonly heads = new Int32Array(BUCKETS)
  private readonly next: Int32Array
  private readonly keys: Int32Array
  private widest = 0
  private readonly circle = { kind: 'circle' as const, radius: 0.5 }

  constructor(bodies: readonly T[]) {
    this.bodies = bodies
    this.heads.fill(-1)
    this.next = new Int32Array(bodies.length)
    this.keys = new Int32Array(bodies.length)
  }

  rebuild(): void {
    this.heads.fill(-1)
    this.widest = 0
    for (let index = 0; index < this.bodies.length; index++) {
      const body = this.bodies[index]
      if (!body.isTarget) continue
      const key = keyOf(cellOf(body.x), cellOf(body.z))
      const bucket = bucketOf(key)
      this.keys[index] = key
      this.next[index] = this.heads[bucket]
      this.heads[bucket] = index
      const { neck } = body
      this.widest = Math.max(this.widest, body.radius, neck ? neck.length + neck.radius : 0)
    }
  }

  /** 도형과 몸이 겹치는 것 */
  queryShape(shape: Readonly<Shape>, x: number, z: number, facing: number, out: number[]): number {
    this.collect(x, z, shapeReach(shape), out)
    let kept = 0
    for (const index of out) {
      const body = this.bodies[index]
      const { x: bx, z: bz, radius } = body
      if (overlapsShape(shape, x, z, facing, bx, bz, radius) || hitsNeck(body, shape, x, z, facing))
        out[kept++] = index
    }
    return finish(out, kept)
  }

  /** 중심에서 몸의 가장자리까지가 r 이하인 것 */
  queryCircle(x: number, z: number, r: number, out: number[]): number {
    this.circle.radius = r
    return this.queryShape(this.circle, x, z, 0, out)
  }

  querySector(
    x: number,
    z: number,
    facing: number,
    radius: number,
    degrees: number,
    out: number[],
  ): number {
    return this.queryShape({ kind: 'sector', radius, degrees }, x, z, facing, out)
  }

  queryLane(
    x: number,
    z: number,
    facing: number,
    length: number,
    width: number,
    out: number[],
  ): number {
    return this.queryShape({ kind: 'lane', length, width }, x, z, facing, out)
  }

  /** 반경 r인 원이 (dx, dz)만큼 지나가며 스친 것. 처음 닿은 것은 부르는 쪽이 거리로 고른다 */
  castCircle(x: number, z: number, dx: number, dz: number, r: number, out: number[]): number {
    const length = Math.hypot(dx, dz)
    this.collect(x + dx / 2, z + dz / 2, length / 2 + r, out)
    let kept = 0
    for (const index of out) {
      const body = this.bodies[index]
      const toX = body.x - x
      const toZ = body.z - z
      const t = length > 0 ? Math.min(Math.max((toX * dx + toZ * dz) / length ** 2, 0), 1) : 0
      if (Math.hypot(toX - dx * t, toZ - dz * t) <= r + body.radius) out[kept++] = index
    }
    return finish(out, kept)
  }

  /** r 안에 걸칠 수 있는 후보 */
  private collect(x: number, z: number, r: number, out: number[]): void {
    let count = 0
    const reach = r + this.widest
    for (let cz = cellOf(z - reach); cz <= cellOf(z + reach); cz++) {
      for (let cx = cellOf(x - reach); cx <= cellOf(x + reach); cx++) {
        const key = keyOf(cx, cz)
        for (let index = this.heads[bucketOf(key)]; index >= 0; index = this.next[index]) {
          if (this.keys[index] === key && this.bodies[index].isTarget) out[count++] = index
        }
      }
    }
    finish(out, count)
  }
}
