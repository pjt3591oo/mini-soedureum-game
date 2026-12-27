// 놓인 자리로 정하는 포커스 이동(06의 13.3절). 칸이 가로세로로 놓인 화면에서 쓴다.

export interface Box {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}
export type Direction = 'up' | 'down' | 'left' | 'right'

export const DIRECTIONS: Readonly<Record<string, Direction>> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
}

/** 줄이 어긋난 것보다 같은 줄에 있는 것을 먼저 고른다 */
const ASIDE = 3
/** 맞닿은 칸의 소수점 차이 */
const TOUCH = 2

/** 그 방향으로 가장 가까운 칸의 번호. 없으면 제자리다 */
export function nearestBox(boxes: readonly Box[], at: number, direction: Direction): number {
  const from = boxes[at]
  if (!from) return boxes.length > 0 ? 0 : -1
  let best = at
  let least = Number.POSITIVE_INFINITY
  boxes.forEach((to, index) => {
    if (index === at) return
    const ahead = {
      up: from.top - to.bottom,
      down: to.top - from.bottom,
      left: from.left - to.right,
      right: to.left - from.right,
    }[direction]
    if (ahead < -TOUCH) return
    const upright = direction === 'up' || direction === 'down'
    const aside = upright
      ? Math.max(to.left - from.right, from.left - to.right, 0)
      : Math.max(to.top - from.bottom, from.top - to.bottom, 0)
    // 폭이 다른 줄로 건너갈 때 가운데가 가까운 칸을 고른다
    const offset = upright
      ? Math.abs(to.left + to.right - from.left - from.right)
      : Math.abs(to.top + to.bottom - from.top - from.bottom)
    const cost = ahead + aside * ASIDE + offset / 100
    if (cost < least) {
      least = cost
      best = index
    }
  })
  return best
}
