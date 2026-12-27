// 삼각형을 줄인다. 겉모양이 가장 덜 바뀌는 모서리부터 접는다(이차 오차). 재료의 경계와 열린 가장자리는 지킨다.
type Vec = readonly [x: number, y: number, z: number]
export interface Face {
  points: readonly [Vec, Vec, Vec]
  /** 재료의 이름. 다른 재료끼리의 경계가 남는다 */
  role: string
  tone: number
}
export interface Mesh {
  points: Vec[]
  faces: { at: [number, number, number]; role: string; tone: number }[]
}

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (a: Vec): Vec => {
  const size = Math.hypot(...a) || 1
  return [a[0] / size, a[1] / size, a[2] / size]
}

/** 0.2 mm 안의 점을 하나로 붙이고 넓이가 없는 면을 버린다 */
export function weld(faces: readonly Face[]): Mesh {
  const points: Vec[] = []
  const seen = new Map<string, number>()
  const indexOf = (point: Vec) => {
    const key = point.map((each) => Math.round(each * 5000)).join()
    const found = seen.get(key)
    if (found !== undefined) return found
    seen.set(key, points.length)
    return points.push(point) - 1
  }
  const kept = faces.map(({ points: [a, b, c], role, tone }) => ({
    at: [indexOf(a), indexOf(b), indexOf(c)] as [number, number, number],
    role,
    tone,
  }))
  return { points, faces: kept.filter(({ at: [a, b, c] }) => a !== b && b !== c && c !== a) }
}

/** 이어진 덩이 가운데 대각선이 `size`(m)보다 작은 것을 버린다. 못대가리처럼 화면에 안 보이는 것이다 */
export function dropCrumbs({ points, faces }: Mesh, size: number): Mesh {
  const parent = points.map((_, i) => i)
  const rootOf = (i: number): number => {
    let at = i
    while (parent[at] !== at) {
      parent[at] = parent[parent[at]]
      at = parent[at]
    }
    return at
  }
  for (const { at } of faces) {
    parent[rootOf(at[1])] = rootOf(at[0])
    parent[rootOf(at[2])] = rootOf(at[0])
  }
  const boxes = new Map<number, { low: number[]; high: number[] }>()
  for (const { at } of faces) {
    for (const i of at) {
      const root = rootOf(i)
      const box = boxes.get(root) ?? { low: [9, 9, 9], high: [-9, -9, -9] }
      boxes.set(root, box)
      points[i].forEach((each, k) => {
        box.low[k] = Math.min(box.low[k], each)
        box.high[k] = Math.max(box.high[k], each)
      })
    }
  }
  const isBig = (i: number) => {
    const box = boxes.get(rootOf(i))
    return box !== undefined && Math.hypot(...box.high.map((each, k) => each - box.low[k])) >= size
  }
  return { points, faces: faces.filter(({ at }) => isBig(at[0])) }
}

/** 대칭 4×4 행렬의 위쪽 열 칸 */
type Quadric = Float64Array
const planeOf = (n: Vec, d: number, weight: number): Quadric =>
  Float64Array.of(
    ...[n[0] * n[0], n[0] * n[1], n[0] * n[2], n[0] * d, n[1] * n[1]],
    ...[n[1] * n[2], n[1] * d, n[2] * n[2], n[2] * d, d * d],
  ).map((each) => each * weight)
const errorAt = (q: Quadric, r: Quadric, [x, y, z]: Vec) => {
  const s = (i: number) => q[i] + r[i]
  return (
    x * (s(0) * x + 2 * (s(1) * y + s(2) * z + s(3))) +
    y * (s(4) * y + 2 * (s(5) * z + s(6))) +
    z * (s(7) * z + 2 * s(8)) +
    s(9)
  )
}

/** 삼각형이 `target`개가 될 때까지 접는다. 더 접으면 면이 뒤집히는 자리에서는 일찍 멈춘다 */
export function simplify(mesh: Mesh, target: number): Mesh {
  const points = [...mesh.points]
  let faces = mesh.faces.map((face) => ({ ...face, at: [...face.at] as [number, number, number] }))
  const quadrics = points.map((): Quadric => new Float64Array(10))
  const add = (i: number, q: Quadric) => {
    for (let k = 0; k < 10; k++) quadrics[i][k] += q[k]
  }
  const normalOf = ([a, b, c]: readonly number[]) =>
    cross(sub(points[b], points[a]), sub(points[c], points[a]))
  const edgesOf = () => {
    const edges = new Map<string, { a: number; b: number; faces: number[] }>()
    faces.forEach(({ at }, f) => {
      for (let k = 0; k < 3; k++) {
        const [a, b] = [Math.min(at[k], at[(k + 1) % 3]), Math.max(at[k], at[(k + 1) % 3])]
        const edge = edges.get(`${a},${b}`) ?? { a, b, faces: [] }
        edges.set(`${a},${b}`, edge)
        edge.faces.push(f)
      }
    })
    return edges
  }
  for (const { at } of faces) {
    const normal = normalOf(at)
    const n = unit(normal)
    // 넓이를 얕게 곱한다. 그대로 곱하면 얇은 널과 띠가 먼저 납작해진다
    const q = planeOf(n, -dot(n, points[at[0]]), (Math.hypot(...normal) / 2) ** 0.25)
    for (const i of at) add(i, q)
  }
  for (const { a, b, faces: beside } of edgesOf().values()) {
    const isSeam = beside.length !== 2 || faces[beside[0]].role !== faces[beside[1]].role
    if (!isSeam) continue
    const along = sub(points[b], points[a])
    for (const f of beside) {
      const n = unit(cross(along, normalOf(faces[f].at)))
      const q = planeOf(n, -dot(n, points[a]), 3 * dot(along, along) ** 0.25)
      add(a, q)
      add(b, q)
    }
  }
  for (let pass = 0; pass < 400 && faces.length > target; pass++) {
    const ranked = [...edgesOf().values()]
      .map(({ a, b }) => {
        const [p, q] = [points[a], points[b]]
        const middle: Vec = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]
        const [best] = [p, q, middle]
          .map((to) => ({ to, cost: errorAt(quadrics[a], quadrics[b], to) }))
          .sort((x, y) => x.cost - y.cost)
        // 오차가 같으면 짧은 모서리부터 접는다
        return { a, b, to: best.to, cost: best.cost + 1e-8 * Math.hypot(...sub(p, q)) }
      })
      .sort((x, y) => x.cost - y.cost)
    const around = points.map((): number[] => [])
    faces.forEach(({ at }, f) => {
      for (const i of at) around[i].push(f)
    })
    /** 한 번에 접는 것끼리는 이웃하지 않는다 */
    const touched = new Set<number>()
    const gone = new Set<number>()
    const most = Math.max(1, Math.ceil(ranked.length * 0.06))
    let folded = 0
    for (const { a, b, to } of ranked) {
      if (folded >= most || faces.length - gone.size <= target) break
      const near = [...new Set([...around[a], ...around[b]])]
      if (near.some((f) => faces[f].at.some((i) => touched.has(i)))) continue
      const dying = near.filter((f) => faces[f].at.includes(a) && faces[f].at.includes(b))
      // 두 끝이 함께 닿는 점이 사라지는 면의 꼭짓점뿐이어야 덩이가 납작하게 접히지 않는다
      const beside = (list: number[]) => new Set(list.flatMap((f) => faces[f].at))
      const [ofA, ofB] = [beside(around[a]), beside(around[b])]
      const shared = [...ofA].filter((i) => i !== a && i !== b && ofB.has(i))
      if (shared.length !== dying.length) continue
      const flips = near.some((f) => {
        if (dying.includes(f)) return false
        const { at } = faces[f]
        const [p, q, r] = at.map((i) => (i === a || i === b ? to : points[i]))
        const next = cross(sub(q, p), sub(r, p))
        return dot(unit(normalOf(at)), unit(next)) < 0.25 || Math.hypot(...next) < 1e-9
      })
      if (flips) continue
      // 앞뒤 면이 한 모서리에서 등을 맞대면 널이 종이가 된다
      const sides = new Map<string, Vec>()
      const isPaper = near.some((f) => {
        if (dying.includes(f)) return false
        const at = faces[f].at.map((i) => (i === b ? a : i))
        const [p, q, r] = at.map((i) => (i === a ? to : points[i]))
        const normal = unit(cross(sub(q, p), sub(r, p)))
        return at.some((from, k) => {
          const next = at[(k + 1) % 3]
          const key = `${Math.min(from, next)},${Math.max(from, next)}`
          const other = sides.get(key)
          sides.set(key, normal)
          return other !== undefined && dot(other, normal) < -0.9
        })
      })
      if (isPaper) continue
      for (const f of near) for (const i of faces[f].at) touched.add(i)
      for (const f of dying) gone.add(f)
      for (const f of around[b]) faces[f].at = faces[f].at.map((i) => (i === b ? a : i)) as never
      points[a] = to
      add(a, quadrics[b])
      folded++
    }
    if (folded === 0) break
    faces = faces.filter((_, f) => !gone.has(f))
  }
  // 쓰지 않는 점을 뺀다
  const order = new Map<number, number>()
  const used: Vec[] = []
  for (const { at } of faces) {
    for (const i of at) {
      if (order.has(i)) continue
      order.set(i, used.length)
      used.push(points[i])
    }
  }
  return {
    points: used,
    faces: faces.map((face) => ({ ...face, at: face.at.map((i) => order.get(i)) as never })),
  }
}
