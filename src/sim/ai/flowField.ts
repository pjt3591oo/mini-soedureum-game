// 흐름장(06의 10.2절). 플레이어가 선 칸을 가운데로 한 48×48칸에서 플레이어까지의 비용을 다익스트라로 구한다.
import type { Vec2 } from '../../shared/types.ts'
import { canGo } from '../world/collide.ts'
import type { SimWorld } from '../world/world.ts'

export interface FlowField {
  /** 문이나 둑이 바뀌었다. 다음 4단계가 순서를 기다리지 않고 다시 만든다 */
  stale: boolean
  /** 4단계가 15틱마다 부른다. (x, z)는 플레이어의 자리다 */
  rebuild(x: number, z: number): void
  /**
   * (x, z)에서 플레이어 쪽으로 가는 단위 방향을 `out`에 쓴다. 창 밖이거나 길이 없으면 false다.
   * `radius`가 0.65보다 크면 여유 거리 2칸 이상인 칸만 지난다
   */
  directionAt(x: number, z: number, radius: number, out: Vec2): boolean
}

const SIZE = 48
const HALF = SIZE / 2
/** 창의 둘레에 막힌 칸을 한 줄 둘러 이웃을 볼 때 범위를 따지지 않는다 */
const ROW = SIZE + 2
const CELLS = ROW * ROW
const FAR = 0xffff
/** 비용이 가장 큰 걸음(14)보다 하나 많은 통이면 순환해서 쓸 수 있다 */
const BUCKETS = 15
/** 이보다 큰 몸은 여유 거리 2칸 이상인 칸만 지난다 */
const NARROW_RADIUS = 0.65
/** 벽에 붙은 몸이 나갈 길을 재는 원의 반경이 몸보다 작은 만큼(m) */
const SLACK = 0.15

/** 직선 넷이 먼저다. 대각선의 `sides`는 함께 비어 있어야 하는 두 칸이다 */
const STEPS = [
  { by: 1, cost: 10, sides: null },
  { by: -1, cost: 10, sides: null },
  { by: ROW, cost: 10, sides: null },
  { by: -ROW, cost: 10, sides: null },
  { by: ROW + 1, cost: 14, sides: [ROW, 1] },
  { by: ROW - 1, cost: 14, sides: [ROW, -1] },
  { by: -ROW + 1, cost: 14, sides: [-ROW, 1] },
  { by: -ROW - 1, cost: 14, sides: [-ROW, -1] },
] as const

export function createFlowField(world: SimWorld): FlowField {
  const goal = { x: 0, z: 0 }
  /** 창의 (0, 0) 칸이 든 월드 칸. 둘레 한 줄을 더한 배열의 번호는 `cellOf`가 센다 */
  let left = 0
  let top = 0
  const clearance = new Uint8Array(CELLS)
  const buckets: number[][] = Array.from({ length: BUCKETS }, () => [])
  const narrow = { need: 1, ready: false, cost: new Uint16Array(CELLS) }
  const wide = { need: 2, ready: false, cost: new Uint16Array(CELLS) }

  const cellOf = (x: number, z: number): number => {
    const i = Math.floor(x) - left
    const j = Math.floor(z) - top
    return i < 0 || j < 0 || i >= SIZE || j >= SIZE ? -1 : (j + 1) * ROW + i + 1
  }

  function flood({ need, cost }: typeof narrow): void {
    cost.fill(FAR)
    const start = cellOf(goal.x, goal.z)
    cost[start] = 0
    buckets[0].push(start)
    let waiting = 1
    for (let at = 0; waiting > 0; at++) {
      const bucket = buckets[at % BUCKETS]
      // 걸음의 비용이 통의 수보다 작아서 도는 동안 이 통에는 새로 들어오지 않는다
      for (const cell of bucket) {
        if (cost[cell] !== at) continue
        for (const { by, cost: step, sides } of STEPS) {
          const next = cell + by
          if (clearance[next] < need || cost[next] <= at + step) continue
          // 벽에 붙어 선 플레이어의 칸은 막혀 있을 수 있다. 그 칸으로 드는 마지막 걸음은 모서리를 보지 않는다
          if (sides && cell !== start) {
            if (clearance[cell + sides[0]] < need || clearance[cell + sides[1]] < need) continue
          }
          cost[next] = at + step
          buckets[(at + step) % BUCKETS].push(next)
          waiting += 1
        }
      }
      waiting -= bucket.length
      bucket.length = 0
    }
  }

  return {
    stale: false,
    rebuild(x, z) {
      this.stale = false
      goal.x = x
      goal.z = z
      left = Math.floor(x) - HALF
      top = Math.floor(z) - HALF
      for (let j = 0; j < SIZE; j++) {
        for (let i = 0; i < SIZE; i++) {
          clearance[(j + 1) * ROW + i + 1] = world.walk.clearanceAt(left + i, top + j)
        }
      }
      flood(narrow)
      narrow.ready = true
      wide.ready = false
    },
    directionAt(x, z, radius, out) {
      const cell = cellOf(x, z)
      if (cell < 0 || !narrow.ready) return false
      let field = narrow
      if (radius > NARROW_RADIUS) {
        // 큰 적이 물을 때만 만든다
        if (!wide.ready) flood(wide)
        wide.ready = true
        if (wide.cost[cell] !== FAR || wayOut(wide.cost, cell, x, z, radius) >= 0) field = wide
      }
      const next =
        field.cost[cell] === FAR
          ? wayOut(field.cost, cell, x, z, radius)
          : lowestAround(field.cost, cell)
      if (next < 0) return false
      // 플레이어의 칸에 닿았으면 플레이어를, 아니면 다음 칸의 가운데를 본다
      const atGoal = field.cost[next] === 0
      const dx = (atGoal ? goal.x : left + (next % ROW) - 0.5) - x
      const dz = (atGoal ? goal.z : top + Math.floor(next / ROW) - 0.5) - z
      const away = Math.hypot(dx, dz)
      if (away === 0) return false
      out.x = dx / away
      out.z = dz / away
      return true
    },
  }

  /** 다음에 디딜 칸. 플레이어의 칸이면 그대로다 */
  function lowestAround(cost: Uint16Array, cell: number): number {
    let least = cost[cell]
    let best = cell
    for (const { by, sides } of STEPS) {
      const next = cell + by
      if (cost[next] >= least) continue
      if (sides && cost[next] > 0) {
        if (cost[cell + sides[0]] === FAR || cost[cell + sides[1]] === FAR) continue
      }
      least = cost[next]
      best = next
    }
    return best
  }

  /**
   * 벽에 붙은 몸은 막힌 칸에 서 있을 수 있다. 둘레 두 칸에서 벽을 지나지 않고 갈 수 있는
   * 가장 가까운 길을 찾는다. 곁종의 두 설주 사이처럼 좁은 데서도 앞뒤로 빠져나온다. 없으면 -1
   */
  function wayOut(cost: Uint16Array, cell: number, x: number, z: number, radius: number): number {
    const row = Math.floor(cell / ROW)
    const column = cell % ROW
    let least = Number.POSITIVE_INFINITY
    let best = -1
    for (let j = Math.max(row - 2, 1); j <= Math.min(row + 2, SIZE); j++) {
      for (let i = Math.max(column - 2, 1); i <= Math.min(column + 2, SIZE); i++) {
        const each = j * ROW + i
        if (cost[each] === FAR) continue
        const dx = left + i - 0.5 - x
        const dz = top + j - 0.5 - z
        const total = cost[each] + 10 * Math.hypot(dx, dz)
        if (total >= least) continue
        // 둑 안으로 밀려난 몸은 둑을 가로질러 나온다
        if (!canGo(world, x, z, dx, dz, radius - SLACK, true)) continue
        least = total
        best = each
      }
    }
    return best
  }
}
