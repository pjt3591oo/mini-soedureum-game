// 할 일까지 걷는 길. 물과 담장이 직선을 막으므로 배치의 길을 따라 가리킨다.
import type { RoadDef } from '../data/world/worldDef.ts'
import type { Vec2 } from '../shared/types.ts'

/** 길의 꼭짓점. 할 일까지의 길이와 그리로 가는 다음 꼭짓점을 안다 */
interface Node extends Vec2 {
  left: number
  next: Node | null
}

export interface RouteStep {
  /** 지금 향할 점 */
  toward: Vec2
  /** 걸어서 남은 거리(m) */
  left: number
}

/** 샛길의 끝이 이 안에 다른 길을 두면 이어진 것이다(m) */
const SIDE_REACH = 5

const between = (a: Readonly<Vec2>, b: Readonly<Vec2>) => Math.hypot(a.x - b.x, a.z - b.z)

/** 선분에서 `at`에 가장 가까운 점 */
function nearestOn(from: Readonly<Vec2>, to: Readonly<Vec2>, at: Readonly<Vec2>): Vec2 {
  const [dx, dz] = [to.x - from.x, to.z - from.z]
  const span = dx * dx + dz * dz
  const t = span > 0 ? ((at.x - from.x) * dx + (at.z - from.z) * dz) / span : 0
  const share = Math.min(Math.max(t, 0), 1)
  return { x: from.x + dx * share, z: from.z + dz * share }
}

function nearestEdge(edges: readonly [Node, Node][], at: Readonly<Vec2>) {
  let found = { index: 0, spot: nearestOn(...edges[0], at) }
  let gap = between(found.spot, at)
  edges.forEach((edge, index) => {
    const spot = nearestOn(...edge, at)
    const next = between(spot, at)
    if (next >= gap) return
    gap = next
    found = { index, spot }
  })
  return found
}

/**
 * 돌려주는 함수는 지금 자리에서 가장 가까운 길로 나가 `ahead` m 앞의 점을 준다.
 * 할 일은 가장 가까운 길에서 곧게 닿는 것으로 친다. `paths`는 그렇게 하면 벽에 막히는 곳의 오솔길이다.
 * 첫 점이 가장 가까운 길에 이어진다
 */
export function createRoute(
  roads: readonly Pick<RoadDef, 'points'>[],
  paths: readonly (readonly Vec2[])[],
  goal: Readonly<Vec2>,
  ahead: number,
): (at: Readonly<Vec2>) => RouteStep {
  const nodes = new Map<string, Node>()
  const nodeAt = ({ x, z }: Readonly<Vec2>): Node => {
    const key = `${x}:${z}`
    const node = nodes.get(key) ?? { x, z, left: Number.POSITIVE_INFINITY, next: null }
    nodes.set(key, node)
    return node
  }
  const line = (points: readonly Vec2[]) =>
    points.slice(1).map((to, i): [Node, Node] => [nodeAt(points[i]), nodeAt(to)])
  const edges = roads.flatMap(({ points }) => line(points))
  /** 가장 가까운 길을 갈라 거기서부터 잇는다 */
  const attach = (points: readonly Vec2[]) => {
    const { index, spot } = nearestEdge(edges, points[0])
    const foot = nodeAt(spot)
    const [from, to] = edges[index]
    edges.splice(index, 1, [from, foot], [foot, to], ...line([foot, ...points]))
  }
  // 다른 길의 옆구리에서 갈라진 샛길은 꼭짓점을 나누지 않는다. 끝이 길의 폭 안에 있으면 잇는다
  const joints = roads.flatMap(({ points }, road) =>
    [points[0], points[points.length - 1]]
      .filter(
        (end) =>
          !roads.some(
            (other, i) => i !== road && other.points.some(({ x, z }) => x === end.x && z === end.z),
          ),
      )
      .map((end) => ({ end, own: new Set(line(points).flat()) })),
  )
  for (const { end, own } of joints) {
    const others = edges.filter(([a, b]) => !own.has(a) || !own.has(b))
    if (others.length === 0) continue
    const { index, spot } = nearestEdge(others, end)
    if (between(spot, end) > SIDE_REACH) continue
    const [from, to] = others[index]
    const foot = nodeAt(spot)
    edges.splice(edges.indexOf(others[index]), 1, [from, foot], [foot, to], [foot, nodeAt(end)])
  }
  for (const path of paths) attach(path)
  attach([goal])
  nodeAt(goal).left = 0

  // 꼭짓점이 스물 남짓이라 줄어드는 것이 없을 때까지 훑는다
  for (let changed = true; changed; ) {
    changed = false
    for (const [a, b] of edges) {
      for (const [near, far] of [
        [a, b],
        [b, a],
      ]) {
        const left = near.left + between(near, far)
        if (near === far || left >= far.left) continue
        far.left = left
        far.next = near
        changed = true
      }
    }
  }

  return (at) => {
    const { index, spot } = nearestEdge(edges, at)
    const via = (node: Node) => between(spot, node) + node.left
    const [a, b] = edges[index]
    let next = via(a) < via(b) ? a : b
    const left = between(at, spot) + via(next)
    let rest = ahead
    let here: Vec2 = spot
    while (next.next && between(here, next) < rest) {
      rest -= between(here, next)
      here = next
      next = next.next
    }
    const step = between(here, next)
    const share = step > 0 ? Math.min(rest / step, 1) : 0
    const toward = { x: here.x + (next.x - here.x) * share, z: here.z + (next.z - here.z) * share }
    return { toward, left }
  }
}
