// 새 uv의 화소마다 본디 몸에서 가장 가까운 자리를 찾는다. 색과 결은 paint.ts가 그 자리의 것을 옮긴다.

/** 본디 몸과 줄인 몸. 자리와 법선은 같은 좌표다 */
export interface Body {
  position: Float32Array
  normal: Float32Array
  uv: Float32Array
  index: Uint32Array
}

/** 화소 하나의 칸 수: 본디 uv, 본디 그림의 x축과 y축이 가리키는 쪽, 본디 법선. 모두 새 그림의 축에서 쟀다 */
export const TEXEL = 8
export interface Lookup {
  side: number
  /** 첫 칸이 음수면 빈 화소다 */
  data: Float32Array
}

const CELL = 0.014

function gridOf({ position, index }: Body) {
  const low = [Infinity, Infinity, Infinity]
  const high = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < position.length; i++) {
    low[i % 3] = Math.min(low[i % 3], position[i])
    high[i % 3] = Math.max(high[i % 3], position[i])
  }
  const size = [0, 1, 2].map((k) => Math.ceil((high[k] - low[k]) / CELL) + 1)
  const starts = new Uint32Array(size[0] * size[1] * size[2] + 1)
  const cover = (f: number, put: (cell: number) => void) => {
    const from = [0, 0, 0]
    const to = [0, 0, 0]
    for (let k = 0; k < 3; k++) {
      const [a, b, c] = [0, 1, 2].map((v) => position[index[f * 3 + v] * 3 + k])
      from[k] = Math.floor((Math.min(a, b, c) - low[k]) / CELL)
      to[k] = Math.floor((Math.max(a, b, c) - low[k]) / CELL)
    }
    for (let x = from[0]; x <= to[0]; x++) {
      for (let y = from[1]; y <= to[1]; y++) {
        for (let z = from[2]; z <= to[2]; z++) put((x * size[1] + y) * size[2] + z)
      }
    }
  }
  const count = index.length / 3
  for (let f = 0; f < count; f++) cover(f, (cell) => starts[cell + 1]++)
  for (let i = 1; i < starts.length; i++) starts[i] += starts[i - 1]
  const next = starts.slice()
  const faces = new Uint32Array(starts[starts.length - 1])
  for (let f = 0; f < count; f++) {
    cover(f, (cell) => {
      faces[next[cell]++] = f
    })
  }
  return { low, size, starts, faces }
}

/** 삼각형에서 점에 가장 가까운 자리의 무게 셋을 `out`에 쓰고 거리의 제곱을 돌려준다 */
export function nearest(
  p: Float32Array,
  a: number,
  b: number,
  c: number,
  q: Float64Array,
  out: Float64Array,
): number {
  const [ax, ay, az] = [p[a], p[a + 1], p[a + 2]]
  const [ux, uy, uz] = [p[b] - ax, p[b + 1] - ay, p[b + 2] - az]
  const [vx, vy, vz] = [p[c] - ax, p[c + 1] - ay, p[c + 2] - az]
  const [wx, wy, wz] = [q[0] - ax, q[1] - ay, q[2] - az]
  const uu = ux * ux + uy * uy + uz * uz
  const uv = ux * vx + uy * vy + uz * vz
  const vv = vx * vx + vy * vy + vz * vz
  const wu = wx * ux + wy * uy + wz * uz
  const wv = wx * vx + wy * vy + wz * vz
  const det = uu * vv - uv * uv
  let s = 0
  let t = 0
  if (det > 1e-18) {
    s = (vv * wu - uv * wv) / det
    t = (uu * wv - uv * wu) / det
  }
  if (det <= 1e-18 || s < 0 || t < 0 || s + t > 1) {
    // 세 변 가운데 가까운 쪽
    const clamp = (x: number) => Math.min(Math.max(x, 0), 1)
    let best = Infinity
    const consider = (s1: number, t1: number) => {
      const d =
        (wx - ux * s1 - vx * t1) ** 2 +
        (wy - uy * s1 - vy * t1) ** 2 +
        (wz - uz * s1 - vz * t1) ** 2
      if (d < best) {
        best = d
        s = s1
        t = t1
      }
    }
    consider(uu > 0 ? clamp(wu / uu) : 0, 0)
    consider(0, vv > 0 ? clamp(wv / vv) : 0)
    const ee = uu - 2 * uv + vv
    const e = ee > 0 ? clamp((uu - uv - wu + wv) / ee) : 0
    consider(1 - e, e)
  }
  out[0] = 1 - s - t
  out[1] = s
  out[2] = t
  return (wx - ux * s - vx * t) ** 2 + (wy - uy * s - vy * t) ** 2 + (wz - uz * s - vz * t) ** 2
}

/** 점 `q`에서 가장 가까운 본디 면을 찾는다. `n`은 그 점의 법선이다 */
export interface Finder {
  /** 면의 번호. 없으면 -1이다. 그 면의 무게 셋을 `share`에 적는다 */
  search(q: Float64Array, n: Float64Array): number
  readonly share: Float64Array
}
export function createFinder(high: Body): Finder {
  const grid = gridOf(high)
  const share = new Float64Array(3)
  const best = new Float64Array(3)
  const seen = new Int32Array(high.index.length / 3).fill(-1)
  let stamp = 0
  const search = (q: Float64Array, n: Float64Array): number => {
    stamp++
    const at = [0, 1, 2].map((k) => Math.floor((q[k] - grid.low[k]) / CELL))
    let found = -1
    let score = Infinity
    for (let ring = 0; ring <= 6; ring++) {
      if (found >= 0 && ((ring - 1) * CELL) ** 2 > score) break
      for (let x = at[0] - ring; x <= at[0] + ring; x++) {
        if (x < 0 || x >= grid.size[0]) continue
        for (let y = at[1] - ring; y <= at[1] + ring; y++) {
          if (y < 0 || y >= grid.size[1]) continue
          const isEdge = Math.abs(x - at[0]) === ring || Math.abs(y - at[1]) === ring
          for (let z = at[2] - ring; z <= at[2] + ring; z += isEdge || ring === 0 ? 1 : 2 * ring) {
            if (z < 0 || z >= grid.size[2]) continue
            const cell = (x * grid.size[1] + y) * grid.size[2] + z
            for (let i = grid.starts[cell]; i < grid.starts[cell + 1]; i++) {
              const f = grid.faces[i]
              if (seen[f] === stamp) continue
              seen[f] = stamp
              const [a, b, c] = [0, 1, 2].map((k) => high.index[f * 3 + k] * 3)
              const d = nearest(high.position, a, b, c, q, share)
              if (d > score) continue
              let facing = 0
              for (let k = 0; k < 3; k++) facing += high.normal[a + k] * n[k]
              // 등을 돌린 안쪽 겉은 멀리 있는 것으로 친다
              const total = d + (facing < 0.1 ? 0.03 ** 2 : 0)
              if (total < score) {
                score = total
                found = f
                best.set(share)
              }
            }
          }
        }
      }
    }
    return found
  }
  return { search, share: best }
}

export function lookup(high: Body, low: Body, side: number): Lookup {
  const { search, share: best } = createFinder(high)
  const data = new Float32Array(side * side * TEXEL).fill(-1)
  const q = new Float64Array(3)
  const n = new Float64Array(3)

  for (let f = 0; f < low.index.length; f += 3) {
    const v = [0, 1, 2].map((k) => low.index[f + k])
    const x = v.map((i) => low.uv[i * 2] * side)
    const y = v.map((i) => low.uv[i * 2 + 1] * side)
    const det = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
    if (Math.abs(det) < 1e-9) continue
    // 이 면에서 새 u와 v가 커지는 쪽
    const p = v.map((i) => [0, 1, 2].map((k) => low.position[i * 3 + k]))
    const gu = [0, 1, 2].map(
      (k) => ((p[1][k] - p[0][k]) * (y[2] - y[0]) - (p[2][k] - p[0][k]) * (y[1] - y[0])) / det,
    )
    const gv = [0, 1, 2].map(
      (k) => ((p[2][k] - p[0][k]) * (x[1] - x[0]) - (p[1][k] - p[0][k]) * (x[2] - x[0])) / det,
    )
    for (
      let py = Math.max(Math.floor(Math.min(...y)) - 1, 0);
      py <= Math.min(Math.max(...y) + 1, side - 1);
      py++
    ) {
      for (
        let px = Math.max(Math.floor(Math.min(...x)) - 1, 0);
        px <= Math.min(Math.max(...x) + 1, side - 1);
        px++
      ) {
        const [dx, dy] = [px + 0.5 - x[0], py + 0.5 - y[0]]
        let s = (dx * (y[2] - y[0]) - dy * (x[2] - x[0])) / det
        let t = (dy * (x[1] - x[0]) - dx * (y[1] - y[0])) / det
        const o = (py * side + px) * TEXEL
        const out = Math.max(-s, -t, s + t - 1)
        // 가장자리의 반 화소 밖까지 칠한다. 이미 칠한 화소는 안쪽 것이 이긴다
        if (out > 0 && data[o] >= 0) continue
        if (out * Math.sqrt(Math.abs(det)) > 1.2) continue
        s = Math.min(Math.max(s, 0), 1)
        t = Math.min(Math.max(t, 0), 1 - s)
        const w = [1 - s - t, s, t]
        for (let k = 0; k < 3; k++) {
          q[k] = p[0][k] * w[0] + p[1][k] * w[1] + p[2][k] * w[2]
          n[k] = v.reduce((sum, i, j) => sum + low.normal[i * 3 + k] * w[j], 0)
        }
        const long = Math.hypot(n[0], n[1], n[2]) || 1
        for (let k = 0; k < 3; k++) n[k] /= long
        const hit = search(q, n)
        if (hit < 0) continue
        write(o, hit, gu, gv)
      }
    }
  }

  /** 새 그림의 두 축(면에 눕혔다)에서 본디 그림의 축과 법선을 잰다 */
  function write(o: number, hit: number, gu: number[], gv: number[]) {
    const c = [0, 1, 2].map((k) => high.index[hit * 3 + k])
    const uv = [0, 1].map((k) => c.reduce((sum, i, j) => sum + high.uv[i * 2 + k] * best[j], 0))
    const own = [0, 1, 2].map((k) =>
      c.reduce((sum, i, j) => sum + high.normal[i * 3 + k] * best[j], 0),
    )
    const e1 = [0, 1, 2].map((k) => high.position[c[1] * 3 + k] - high.position[c[0] * 3 + k])
    const e2 = [0, 1, 2].map((k) => high.position[c[2] * 3 + k] - high.position[c[0] * 3 + k])
    const [u1, u2] = [1, 2].map((j) => high.uv[c[j] * 2] - high.uv[c[0] * 2])
    const [v1, v2] = [1, 2].map((j) => high.uv[c[j] * 2 + 1] - high.uv[c[0] * 2 + 1])
    const turn = Math.sign(u1 * v2 - u2 * v1) || 1
    const across = e1.map((e, k) => (e * v2 - e2[k] * v1) * turn)
    // 결의 그림은 위가 +y이고 v는 아래로 커진다
    const down = e1.map((e, k) => (e2[k] * u1 - e * u2) * -turn)
    const flatten = (g: readonly number[]) => {
      const along = g[0] * n[0] + g[1] * n[1] + g[2] * n[2]
      const lying = g.map((each, k) => each - n[k] * along)
      const long = Math.hypot(...lying) || 1
      return lying.map((each) => each / long)
    }
    const [tu, tv] = [flatten(gu), flatten(gv)]
    const measure = (g: readonly number[]) => {
      const long = Math.hypot(...g) || 1
      return [tu, tv].map((axis) => axis.reduce((sum, a, k) => sum + (a * g[k]) / long, 0))
    }
    data.set([...uv, ...measure(across), ...measure(down), ...measure(own)], o)
  }
  return { side, data }
}
