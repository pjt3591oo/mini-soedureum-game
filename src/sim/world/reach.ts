// 보행 격자를 네 방향으로 채운다. 모서리를 가로지르는 대각선을 막으면 닿는 칸은 여덟 방향과 같다.
import type { Vec2 } from '../../shared/types.ts'

/** 닿지 않는 칸 */
export const UNREACHED = -1

/** 칸마다 `start`에서의 걸음 수. `closed`는 지금 닫힌 문과 둑의 칸이다 */
export function flood(
  blocked: Uint8Array,
  size: number,
  start: Readonly<Vec2>,
  closed?: Uint8Array,
): Int32Array {
  const steps = new Int32Array(blocked.length).fill(UNREACHED)
  const queue = new Int32Array(blocked.length)
  let tail = 0
  const enter = (cell: number, step: number) => {
    if (blocked[cell] !== 0 || steps[cell] !== UNREACHED || closed?.[cell]) return
    steps[cell] = step
    queue[tail++] = cell
  }
  enter(Math.floor(start.z) * size + Math.floor(start.x), 0)
  for (let head = 0; head < tail; head++) {
    const cell = queue[head]
    const step = steps[cell] + 1
    const i = cell % size
    if (i > 0) enter(cell - 1, step)
    if (i < size - 1) enter(cell + 1, step)
    if (cell >= size) enter(cell - size, step)
    if (cell < blocked.length - size) enter(cell + size, step)
  }
  return steps
}

/** 상호작용 거리(01의 7.2절, m). POI의 서는 자리에서 이 안의 칸에 닿으면 닿은 것으로 본다 */
export const ANCHOR_REACH = 2

/** `at`에 닿는 가장 적은 걸음 수. 닿지 않으면 `UNREACHED` */
export function stepsTo(steps: Int32Array, size: number, at: Readonly<Vec2>): number {
  let least = UNREACHED
  for (let j = Math.floor(at.z - ANCHOR_REACH); j <= at.z + ANCHOR_REACH; j++) {
    for (let i = Math.floor(at.x - ANCHOR_REACH); i <= at.x + ANCHOR_REACH; i++) {
      if (i < 0 || j < 0 || i >= size || j >= size) continue
      if (Math.hypot(i + 0.5 - at.x, j + 0.5 - at.z) > ANCHOR_REACH) continue
      const step = steps[j * size + i]
      if (step !== UNREACHED && (least === UNREACHED || step < least)) least = step
    }
  }
  return least
}
