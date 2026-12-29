// 줄인 몸에 새 uv를 편다. 자료의 uv는 조각이 수천 개라 그림을 줄이면 색이 번지고 삼각형도 줄지 않는다.
// 비슷한 쪽을 보는 이웃 면을 한 조각으로 모아 평면에 눌러 펴고, 상자로 채워 넣는다.

type Vec = [number, number, number]

export interface Unwrapped {
  /** 새 점마다의 본디 점 번호와 uv(0~1) */
  origin: Uint32Array
  uv: Float32Array
  index: Uint32Array
  charts: number
}

/** 조각 사이의 여백(화소) */
const GAP = 3

function facesOf(position: Float32Array, index: Uint32Array) {
  const count = index.length / 3
  const normal = new Float32Array(count * 3)
  const area = new Float32Array(count)
  for (let f = 0; f < count; f++) {
    const [a, b, c] = [0, 1, 2].map((k) => index[f * 3 + k] * 3)
    const u = [0, 1, 2].map((k) => position[b + k] - position[a + k])
    const v = [0, 1, 2].map((k) => position[c + k] - position[a + k])
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const long = Math.hypot(...n)
    area[f] = long / 2
    for (let k = 0; k < 3; k++) normal[f * 3 + k] = n[k] / (long || 1)
  }
  return { count, normal, area }
}

function neighbours(index: Uint32Array, count: number): Int32Array {
  const near = new Int32Array(count * 3).fill(-1)
  const open = new Map<number, number>()
  for (let e = 0; e < index.length; e++) {
    const f = Math.floor(e / 3)
    const [a, b] = [index[e], index[f * 3 + ((e + 1) % 3)]]
    const key = Math.min(a, b) * 2 ** 26 + Math.max(a, b)
    const other = open.get(key)
    if (other === undefined) open.set(key, e)
    else {
      near[e] = Math.floor(other / 3)
      near[other] = f
      open.delete(key)
    }
  }
  return near
}

/** 이웃한 면을 평균 법선에서 크게 벗어나지 않는 동안 모은다 */
function grow(position: Float32Array, index: Uint32Array): { faces: number[]; normal: Vec }[] {
  const { count, normal, area } = facesOf(position, index)
  const near = neighbours(index, count)
  const chart = new Int32Array(count).fill(-1)
  const order = Array.from({ length: count }, (_, f) => f).sort((a, b) => area[b] - area[a])
  const facing = (f: number, n: readonly number[]) =>
    normal[f * 3] * n[0] + normal[f * 3 + 1] * n[1] + normal[f * 3 + 2] * n[2]
  const charts: { faces: number[]; normal: Vec }[] = []
  for (const limit of [0.5, 0.25]) {
    for (const seed of order) {
      if (chart[seed] >= 0) continue
      const id = charts.length
      const sum: Vec = [0, 0, 0]
      const mean: Vec = [normal[seed * 3], normal[seed * 3 + 1], normal[seed * 3 + 2]]
      const faces: number[] = []
      const queue = [seed]
      chart[seed] = id
      for (let q = 0; q < queue.length; q++) {
        const f = queue[q]
        faces.push(f)
        for (let k = 0; k < 3; k++) sum[k] += normal[f * 3 + k] * (area[f] + 1e-9)
        const long = Math.hypot(...sum) || 1
        for (let k = 0; k < 3; k++) mean[k] = sum[k] / long
        for (let e = 0; e < 3; e++) {
          const next = near[f * 3 + e]
          if (next < 0 || chart[next] >= 0 || facing(next, mean) < limit) continue
          chart[next] = id
          queue.push(next)
        }
      }
      // 첫 바퀴의 자투리는 풀어 다음 바퀴에 더 너그럽게 모은다
      if (limit > 0.5 && faces.length < 12) {
        for (const f of faces) chart[f] = -2
        continue
      }
      // 다 모은 평균에서 돌아선 면은 눌려 사라지므로 내놓는다
      const kept = faces.filter((f) => facing(f, mean) > 0.12)
      for (const f of faces) if (facing(f, mean) <= 0.12) chart[f] = -1
      if (kept.length === 0) {
        kept.push(seed)
        chart[seed] = id
      }
      charts.push({ faces: kept, normal: mean })
    }
    for (let f = 0; f < count; f++) if (chart[f] === -2) chart[f] = -1
  }
  for (let f = 0; f < count; f++) {
    if (chart[f] < 0) {
      charts.push({ faces: [f], normal: [normal[f * 3], normal[f * 3 + 1], normal[f * 3 + 2]] })
    }
  }
  return charts
}

/** `weightOf`는 점이 그림에서 차지할 배율이다. 얼굴은 크게 편다 */
export function unwrap(
  position: Float32Array,
  index: Uint32Array,
  side: number,
  weightOf: (vertex: number) => number,
): Unwrapped {
  const charts = grow(position, index)
  const origin: number[] = []
  const flat: number[] = []
  const out = new Uint32Array(index.length)
  const boxes = charts.map(({ faces, normal }) => {
    // 위를 되도록 v의 축으로 둔다
    const up: Vec = Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
    const along = up[0] * normal[0] + up[1] * normal[1] + up[2] * normal[2]
    const v = up.map((c, k) => c - normal[k] * along) as Vec
    const long = Math.hypot(...v)
    for (let k = 0; k < 3; k++) v[k] /= long
    const u: Vec = [
      v[1] * normal[2] - v[2] * normal[1],
      v[2] * normal[0] - v[0] * normal[2],
      v[0] * normal[1] - v[1] * normal[0],
    ]
    const seen = new Map<number, number>()
    const from = origin.length
    let scale = 0
    for (const f of faces) {
      for (let k = 0; k < 3; k++) {
        const old = index[f * 3 + k]
        let at = seen.get(old)
        if (at === undefined) {
          at = origin.length
          seen.set(old, at)
          origin.push(old)
          const p = [0, 1, 2].map((c) => position[old * 3 + c])
          flat.push(
            p[0] * u[0] + p[1] * u[1] + p[2] * u[2],
            p[0] * v[0] + p[1] * v[1] + p[2] * v[2],
          )
          scale += weightOf(old)
        }
        out[f * 3 + k] = at
      }
    }
    scale /= seen.size
    const [low, high] = [
      [Infinity, Infinity],
      [-Infinity, -Infinity],
    ]
    for (let i = from; i < origin.length; i++) {
      for (let k = 0; k < 2; k++) {
        low[k] = Math.min(low[k], flat[i * 2 + k])
        high[k] = Math.max(high[k], flat[i * 2 + k])
      }
    }
    return {
      ...{ from, to: origin.length, low, scale, x: 0, y: 0 },
      wide: (high[0] - low[0]) * scale,
      tall: (high[1] - low[1]) * scale,
    }
  })
  const order = [...boxes].sort((a, b) => b.tall - a.tall)
  /** 선반에 차례로 얹는다. 다 들어가면 참이다 */
  const fits = (k: number): boolean => {
    let [x, y, shelf] = [GAP, GAP, 0]
    for (const box of order) {
      const [w, h] = [Math.ceil(box.wide * k) + GAP, Math.ceil(box.tall * k) + GAP]
      if (x + w > side) {
        x = GAP
        y += shelf
        shelf = 0
      }
      if (x + w > side || y + h > side) return false
      box.x = x
      box.y = y
      x += w
      shelf = Math.max(shelf, h)
    }
    return true
  }
  let [low, high] = [1, side * 4]
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2
    if (fits(middle)) low = middle
    else high = middle
  }
  fits(low)
  const uv = new Float32Array(origin.length * 2)
  for (const box of boxes) {
    for (let i = box.from; i < box.to; i++) {
      uv[i * 2] = (box.x + (flat[i * 2] - box.low[0]) * box.scale * low) / side
      uv[i * 2 + 1] = (box.y + (flat[i * 2 + 1] - box.low[1]) * box.scale * low) / side
    }
  }
  return { origin: Uint32Array.from(origin), uv, index: out, charts: charts.length }
}
