// 틈과 겹친 조각이 많은 본디 겉을 물 샐 틈 없는 한 겹으로 다시 뜬다. 그래야 고르게 줄고 uv 조각도 크다.
// 겉에서 `THICK`만큼 떨어진 자리를 격자로 재고(surface nets), 다 뜬 점을 본디 겉으로 다시 붙인다.
import { type Body, createFinder, nearest } from './bake.ts'

export interface Skinless {
  position: Float32Array
  index: Uint32Array
}

export function remesh(body: Body, cell: number): Skinless {
  const { position, index } = body
  const thick = 0.95 * cell
  const low = [Infinity, Infinity, Infinity]
  const high = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < position.length; i++) {
    low[i % 3] = Math.min(low[i % 3], position[i])
    high[i % 3] = Math.max(high[i % 3], position[i])
  }
  for (let k = 0; k < 3; k++) low[k] -= 3 * cell
  const size = [0, 1, 2].map((k) => Math.ceil((high[k] + 3 * cell - low[k]) / cell) + 1)
  const [sx, sy, sz] = size
  const at = (x: number, y: number, z: number) => (x * sy + y) * sz + z
  // 겉까지의 거리의 제곱
  const field = new Float32Array(sx * sy * sz).fill((2 * cell) ** 2)
  const q = new Float64Array(3)
  const share = new Float64Array(3)
  const from = [0, 0, 0]
  const to = [0, 0, 0]
  for (let f = 0; f < index.length; f += 3) {
    const [a, b, c] = [index[f] * 3, index[f + 1] * 3, index[f + 2] * 3]
    for (let k = 0; k < 3; k++) {
      const [p0, p1, p2] = [position[a + k], position[b + k], position[c + k]]
      from[k] = Math.ceil((Math.min(p0, p1, p2) - 1.5 * cell - low[k]) / cell)
      to[k] = Math.floor((Math.max(p0, p1, p2) + 1.5 * cell - low[k]) / cell)
    }
    for (let x = from[0]; x <= to[0]; x++) {
      q[0] = low[0] + x * cell
      for (let y = from[1]; y <= to[1]; y++) {
        q[1] = low[1] + y * cell
        for (let z = from[2]; z <= to[2]; z++) {
          q[2] = low[2] + z * cell
          const o = at(x, y, z)
          field[o] = Math.min(field[o], nearest(position, a, b, c, q, share))
        }
      }
    }
  }
  for (let i = 0; i < field.length; i++) field[i] = Math.sqrt(field[i]) - thick
  // 바깥에서 닿지 않는 빈 곳은 속이다
  const outside = new Uint8Array(field.length)
  const stack = [0]
  outside[0] = 1
  const steps = [sy * sz, -sy * sz, sz, -sz, 1, -1]
  while (stack.length > 0) {
    const i = stack.pop() as number
    const z = i % sz
    const y = Math.floor(i / sz) % sy
    const x = Math.floor(i / (sy * sz))
    const open = [x < sx - 1, x > 0, y < sy - 1, y > 0, z < sz - 1, z > 0]
    for (let k = 0; k < 6; k++) {
      const next = i + steps[k]
      if (!open[k] || outside[next] || field[next] <= 0) continue
      outside[next] = 1
      stack.push(next)
    }
  }
  for (let i = 0; i < field.length; i++) if (field[i] > 0 && !outside[i]) field[i] = -thick

  const vertexOf = new Int32Array(field.length).fill(-1)
  const points: number[] = []
  const quads: number[] = []
  const corner = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1])
  const edges = corner.flatMap((_, a) =>
    [1, 2, 4].filter((bit) => !(a & bit)).map((bit) => [a, a | bit]),
  )
  for (let x = 0; x < sx - 1; x++) {
    for (let y = 0; y < sy - 1; y++) {
      for (let z = 0; z < sz - 1; z++) {
        const v = corner.map(([i, j, k]) => field[at(x + i, y + j, z + k)])
        const inside = v.reduce((n, each) => n + (each < 0 ? 1 : 0), 0)
        if (inside === 0 || inside === 8) continue
        const sum = [0, 0, 0]
        let crossed = 0
        for (const [a, b] of edges) {
          if (v[a] < 0 === v[b] < 0) continue
          const t = v[a] / (v[a] - v[b])
          for (let k = 0; k < 3; k++) sum[k] += corner[a][k] + (corner[b][k] - corner[a][k]) * t
          crossed++
        }
        vertexOf[at(x, y, z)] = points.length / 3
        for (let k = 0; k < 3; k++) points.push(low[k] + ([x, y, z][k] + sum[k] / crossed) * cell)
      }
    }
  }
  const strides = [sy * sz, sz, 1]
  for (let x = 1; x < sx - 1; x++) {
    for (let y = 1; y < sy - 1; y++) {
      for (let z = 1; z < sz - 1; z++) {
        const o = at(x, y, z)
        for (let k = 0; k < 3; k++) {
          const [a, b] = [field[o] < 0, field[o + strides[k]] < 0]
          if (a === b) continue
          const [u, w] = [strides[(k + 1) % 3], strides[(k + 2) % 3]]
          const ring = [vertexOf[o - u - w], vertexOf[o - w], vertexOf[o], vertexOf[o - u]]
          if (!a) ring.reverse()
          quads.push(ring[0], ring[1], ring[2], ring[0], ring[2], ring[3])
        }
      }
    }
  }
  const out = { position: Float32Array.from(points), index: Uint32Array.from(quads) }
  smooth(out, 4)
  settle(body, out, thick)
  smooth(out, 5)
  return out
}

/** 잔주름을 편다. 폈다 되부풀려 몸이 여위지 않는다. 주름은 결의 그림이 대신 낸다 */
function smooth({ position, index }: Skinless, times: number): void {
  const count = position.length / 3
  const sum = new Float32Array(position.length)
  const degree = new Uint16Array(count)
  for (let turn = 0; turn < times * 2; turn++) {
    sum.fill(0)
    degree.fill(0)
    for (let e = 0; e < index.length; e++) {
      const [a, b] = [index[e], index[e % 3 === 2 ? e - 2 : e + 1]]
      degree[a]++
      for (let k = 0; k < 3; k++) sum[a * 3 + k] += position[b * 3 + k]
    }
    const by = turn % 2 === 0 ? 0.6 : -0.62
    for (let i = 0; i < count; i++) {
      if (degree[i] === 0) continue
      for (let k = 0; k < 3; k++) {
        const o = i * 3 + k
        position[o] += (sum[o] / degree[i] - position[o]) * by
      }
    }
  }
}

/** 부푼 점을 본디 겉으로 되돌린다 */
function settle(body: Body, { position, index }: Skinless, thick: number): void {
  const normal = normalsOf(position, index)
  const find = createFinder(body)
  const p = new Float64Array(3)
  const n = new Float64Array(3)
  for (let i = 0; i < position.length; i += 3) {
    p.set(position.subarray(i, i + 3))
    n.set(normal.subarray(i, i + 3))
    const hit = find.search(p, n)
    const share = hit < 0 ? 0 : 0.88
    for (let k = 0; k < 3; k++) {
      const there =
        hit < 0
          ? p[k] - n[k] * thick
          : [0, 1, 2].reduce(
              (sum, v) => sum + body.position[body.index[hit * 3 + v] * 3 + k] * find.share[v],
              0,
            )
      position[i + k] += (there - p[k]) * (share || 1)
    }
  }
}

export function normalsOf(position: Float32Array, index: Uint32Array): Float32Array {
  const out = new Float32Array(position.length)
  for (let f = 0; f < index.length; f += 3) {
    const [a, b, c] = [index[f] * 3, index[f + 1] * 3, index[f + 2] * 3]
    const [ux, uy, uz] = [0, 1, 2].map((k) => position[b + k] - position[a + k])
    const [vx, vy, vz] = [0, 1, 2].map((k) => position[c + k] - position[a + k])
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    for (const o of [a, b, c]) for (let k = 0; k < 3; k++) out[o + k] += n[k]
  }
  for (let i = 0; i < out.length; i += 3) {
    const long = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1
    for (let k = 0; k < 3; k++) out[i + k] /= long
  }
  return out
}
