// 닫힌 곳으로 몸이 새는 틈을 찾는다(06의 18.5절).
// 1 m 보행 격자는 1 m가 안 되는 틈을 막힌 것으로 본다. 닿는지를 볼 때는 안전하지만, 닿지 않는지를 볼 때는
// 새는 쪽이다. 그래서 막힌 칸만 잘게 나눠 다시 채운다.
import type { Vec2 } from '../../src/shared/types.ts'
import { distanceToCollider } from '../../src/sim/world/collide.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { BLOCK } from '../../src/sim/world/ground.ts'
import { UNREACHED } from '../../src/sim/world/reach.ts'

/** 한 칸을 나누는 수. 점의 간격은 0.1 m다 */
const PER_CELL = 10
/**
 * 틈을 재는 몸의 반경(m). 플레이어의 0.4보다 작다. 벽에 밀리는 몸은 제 폭보다 좁은 틈도 비집고 지난다.
 * `moveBody`로 재면 나란한 벽 사이는 0.6 m, 20도 기운 벽 사이는 0.5 m까지 지났다
 */
const SQUEEZED = 0.2
/** 몸이 지나는 길에서 가장 가까운 점은 간격의 반(대각선) 안에 있다. 그만큼 줄여 좁은 틈도 놓치지 않는다 */
const RADIUS = SQUEEZED - Math.SQRT1_2 / PER_CELL
/** 충돌체 때문에 막혀 잘게 다시 볼 칸의 비트. 땅이 막은 칸은 몸도 지나지 못하는 것으로 본다 */
const SOLID = BLOCK.solid | BLOCK.cutOff

const WALL = 0
const INSIDE = 1
const OUTSIDE = 2
const GAP = 3

export interface ClosedGates {
  /** 닫힌 문의 id */
  gates: ReadonlySet<string>
  /** 닫힌 문이 막은 칸 */
  gateCells: Uint8Array
}

/**
 * 문을 닫은 채로 닿는 곳(`inside`)에서 열어야 닿는 곳으로 몸이 지나갈 틈이 있으면 그 자리를 돌려준다.
 * 둑은 충돌체가 아니라 경계까지의 거리로 막아 틈이 없다. 그래서 `inside`와 `open`은 둑을 모두 연 채움이다
 */
export function findLeak(
  world: GeneratedWorld,
  { gates, gateCells }: ClosedGates,
  inside: Int32Array,
  open: Int32Array,
): Vec2 | null {
  const { size } = world.def
  const kinds = world.blocked.map((bits, cell) => {
    if ((bits & ~SOLID) !== 0) return WALL
    if (bits !== 0 || gateCells[cell]) return GAP
    if (inside[cell] !== UNREACHED) return INSIDE
    return open[cell] !== UNREACHED ? OUTSIDE : GAP
  })
  /** 틈일 수 있는 칸과 그 둘레의 칸만 본다 */
  const near = new Uint8Array(kinds.length)
  const borders: [cells: number[], cells: number[]] = [[], []]
  kinds.forEach((kind, cell) => {
    if (kind !== GAP) return
    for (const dj of [-size, 0, size]) {
      for (const di of [-1, 0, 1]) {
        const each = cell + dj + di
        if (near[each]) continue
        near[each] = 1
        if (kinds[each] === INSIDE) borders[0].push(each)
        if (kinds[each] === OUTSIDE) borders[1].push(each)
      }
    }
  })
  if (borders[0].length === 0 || borders[1].length === 0) return null
  // 어느 쪽에서 채워도 답이 같으므로 좁은 쪽에서 시작한다
  const fromInside = borders[0].length <= borders[1].length
  const goal = fromInside ? OUTSIDE : INSIDE

  const found: number[] = []
  const isFree = (x: number, z: number) => {
    const count = world.queryColliders(x, z, RADIUS, found)
    for (let i = 0; i < count; i++) {
      const collider = world.colliders[found[i]]
      if (collider.gate !== null && !gates.has(collider.gate)) continue
      if (distanceToCollider({ x, z }, collider) < RADIUS) return false
    }
    return true
  }

  const row = size * PER_CELL
  const middle = PER_CELL / 2
  const seen = new Map<number, Uint8Array>()
  const queue: number[] = []
  const enter = (i: number, j: number) => {
    const cell = Math.floor(j / PER_CELL) * size + Math.floor(i / PER_CELL)
    if (!near[cell] || kinds[cell] === WALL) return
    let marks = seen.get(cell)
    if (!marks) {
      marks = new Uint8Array(PER_CELL * PER_CELL)
      seen.set(cell, marks)
    }
    const at = (j % PER_CELL) * PER_CELL + (i % PER_CELL)
    if (marks[at]) return
    marks[at] = 1
    if (isFree((i + 0.5) / PER_CELL, (j + 0.5) / PER_CELL)) queue.push(j * row + i)
  }
  for (const cell of borders[fromInside ? 0 : 1]) {
    enter((cell % size) * PER_CELL + middle, Math.floor(cell / size) * PER_CELL + middle)
  }
  for (const point of queue) {
    const i = point % row
    const j = Math.floor(point / row)
    const cell = Math.floor(j / PER_CELL) * size + Math.floor(i / PER_CELL)
    if (kinds[cell] === goal && i % PER_CELL === middle && j % PER_CELL === middle) {
      return { x: (i + 0.5) / PER_CELL, z: (j + 0.5) / PER_CELL }
    }
    enter(i - 1, j)
    enter(i + 1, j)
    enter(i, j - 1)
    enter(i, j + 1)
  }
  return null
}
