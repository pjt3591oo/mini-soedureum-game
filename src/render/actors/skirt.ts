// 옷자락이 다리를 덮는다. 굳은 한 조각이면 무릎이 뚫고 나오므로, 정점을 자세마다 다리 밖으로 옮긴다.
// 허리에서 늘어진 실 여러 가닥으로 본다. 가닥은 곧게 처지려 하고, 다리에 닿으면 그만큼 들린다. 길이는 그대로다.
import { buildPartMesh, type PartPalette } from '../build/partMesh.ts'
import type { RigPart, Visual } from './rigs/visual.ts'
import { BONE_INDEX, BONE_STRIDE, type Bone } from './skeleton.ts'

/** 자락의 한 단. 뼈에서 잰 높이와 앞뒤, 옆의 반경(m)이다 */
export interface SkirtRow {
  readonly y: number
  readonly f: number
  readonly s: number
}
export interface SkirtSpec {
  readonly bone: Extract<Bone, 'drape' | 'hips'>
  readonly rows: readonly SkirtRow[]
}

const STRANDS = 36
const KNOTS = 14
/** 천의 두께와 주름이 다리에서 떨어지는 거리(m) */
const ROOM = 0.03
/** 바닥에서 뜨는 거리(m) */
const FLOOR = 0.015
const TAU = 2 * Math.PI
const MOST = 2.5
const STEP = 0.14
/** 자락의 윗단이 밀려 나는 끝과, 한 번에 들리는 높이(m), 그 횟수 */
const BULGE = 0.035
const LIFT = 0.015
const LIFTS = 6
/** 허리띠에서는 천이 다리에 붙는다(m) */
const SNUG = 0.02

/** 다리 하나를 채운 공: 뼈 안의 자리와 반경 */
interface Ball {
  bone: number
  x: number
  y: number
  z: number
  r: number
}

/** 파트의 정점을 길이로 나눠 저마다 공 하나로 감싼다. 신은 앞뒤로, 다리는 위아래로 길다 */
function ballsOf(part: RigPart, colors: PartPalette): Ball[] {
  const { position } = buildPartMesh(part.shape, colors, 'full')
  const long = part.bone.startsWith('foot') ? 0 : 1
  const count = long === 1 ? 12 : 5
  const points: [number, number, number][] = []
  for (let i = 0; i < position.length; i += 3) {
    points.push(toBone(part, position[i], position[i + 1], position[i + 2]))
  }
  let [low, high] = [Infinity, -Infinity]
  for (const p of points) {
    low = Math.min(low, p[long])
    high = Math.max(high, p[long])
  }
  const step = (high - low) / count
  return Array.from({ length: count + 1 }, (_, i): Ball | null => {
    const at = low + i * step
    const near = points.filter((p) => Math.abs(p[long] - at) <= step * 0.8)
    if (near.length === 0) return null
    const middle = [0, 1, 2].map((k) => {
      const values = near.map((p) => p[k])
      return (Math.min(...values) + Math.max(...values)) / 2
    })
    middle[long] = at
    const across = near.map((p) =>
      Math.hypot(...[0, 1, 2].filter((k) => k !== long).map((k) => p[k] - middle[k])),
    )
    const bone = BONE_INDEX[part.bone] * BONE_STRIDE
    return { bone, x: middle[0], y: middle[1], z: middle[2], r: Math.max(...across) }
  }).filter((ball) => ball !== null)
}

const NONE = [0, 0, 0] as const
const ONE = [1, 1, 1] as const
const UNTURNED = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1])
/** 파트의 점을 뼈의 좌표로 옮긴다 */
function toBone(
  { at = NONE, scale = ONE, basis }: RigPart,
  px: number,
  py: number,
  pz: number,
): [number, number, number] {
  const [x, y, z] = [px * scale[0], py * scale[1], pz * scale[2]]
  if (!basis) return [x + at[0], y + at[1], z + at[2]]
  return [
    basis[0] * x + basis[3] * y + basis[6] * z + at[0],
    basis[1] * x + basis[4] * y + basis[7] * z + at[1],
    basis[2] * x + basis[5] * y + basis[8] * z + at[2],
  ]
}

/** 형상의 처음 정점. 뒤에 쓰는 배열이 바뀌어도 그대로다 */
export interface Cloth {
  readonly position: Float32Array
  /** 네 칸에 하나씩. 넷째 칸은 건드리지 않는다 */
  readonly normals: readonly Int8Array[]
}
/** 자세마다 고쳐 쓰는 배열. `from`은 이 파트의 첫 정점이다 */
export interface ClothOut {
  readonly position: Float32Array
  readonly normals: readonly Int8Array[]
  readonly from: number
}

export interface Skirt {
  /** 뼈대에 맞춰 가닥을 놓는다 */
  solve(bones: Float32Array): void
  /** 파트의 정점을 가닥에 맞춰 옮긴다 */
  bend(part: RigPart, cloth: Cloth, out: ClothOut): void
  /** 가닥의 마디가 다리에 파고든 가장 깊은 거리(m). 검사가 읽는다 */
  depth(): number
}

/** 정점 하나가 매인 자리: 가닥, 마디(소수), 마디에서 벗어난 거리 둘 */
const TIES = 4
const PLACED = 12

export function createSkirt({ bone, rows }: SkirtSpec, visual: Visual, colors: PartPalette): Skirt {
  const balls = visual.parts
    .filter((part) => /^(thigh|shin|foot)/.test(part.bone) && !part.color)
    .flatMap((part) => ballsOf(part, colors))
  const top = rows[0].y
  const bottom = rows[rows.length - 1].y
  const gap = (top - bottom) / (KNOTS - 1)
  const size = STRANDS * KNOTS
  const restR = new Float32Array(size)
  /** 마디의 반경, 높이, 들린 각, 옆으로 비낀 각 */
  const [r, h, tilt, skew] = Array.from({ length: 4 }, () => new Float32Array(size))
  const [cos, sin] = [new Float32Array(STRANDS), new Float32Array(STRANDS)]
  const radius = (angle: number, y: number) => {
    let i = 0
    while (i < rows.length - 2 && rows[i + 1].y > y) i++
    const k = (rows[i].y - y) / (rows[i].y - rows[i + 1].y)
    const f = rows[i].f + (rows[i + 1].f - rows[i].f) * k
    const s = rows[i].s + (rows[i + 1].s - rows[i].s) * k
    return 1 / Math.hypot(Math.cos(angle) / f, Math.sin(angle) / s)
  }
  for (let c = 0; c < STRANDS; c++) {
    const angle = (c / STRANDS) * TAU
    cos[c] = Math.cos(angle)
    sin[c] = Math.sin(angle)
    for (let k = 0; k < KNOTS; k++) restR[c * KNOTS + k] = radius(angle, top - gap * k)
  }

  const own = BONE_INDEX[bone] * BONE_STRIDE
  /** 자락의 좌표로 옮긴 공: 자리 셋과 반경 */
  const near = new Float32Array(balls.length * 4)
  // 가닥 하나의 면에서 본 공: 나아간 거리, 높이, 남은 반경의 제곱
  const cut = new Float32Array(balls.length * 3)
  let cuts = 0
  let [floorAt, floorR, floorC, floorS, floorUp] = [0, 0, 0, 0, 1]

  const aim = (c: number) => {
    cuts = 0
    for (let i = 0; i < near.length; i += 4) {
      const ahead = near[i] * cos[c] + near[i + 2] * sin[c]
      const aside = near[i + 2] * cos[c] - near[i] * sin[c]
      const left = near[i + 3] ** 2 - aside * aside
      if (left <= 0 || ahead + near[i + 3] <= 0) continue
      cut[cuts] = ahead
      cut[cuts + 1] = near[i + 1]
      cut[cuts + 2] = left
      cuts += 3
    }
    floorR = floorC * cos[c] + floorS * sin[c]
  }
  /** 높이 `y`에서 다리의 바깥까지의 거리 */
  const reach = (y: number) => {
    let far = -1
    for (let i = 0; i < cuts; i += 3) {
      const wide = cut[i + 2] - (y - cut[i + 1]) ** 2
      if (wide > 0) far = Math.max(far, cut[i] + Math.sqrt(wide))
    }
    return far
  }
  const isFree = (at: number, y: number) =>
    at >= reach(y) && (Number.isNaN(floorAt) || floorAt + at * floorR + y * floorUp >= FLOOR)

  const hang = (c: number) => {
    aim(c)
    const o = c * KNOTS
    // 무릎을 높이 들면 허벅지의 뿌리가 허리띠에 닿는다. 자락의 윗단도 그만큼 밀려 나고 들린다
    let [x, y] = [restR[o], top]
    for (let i = 0; i < LIFTS && reach(y) - SNUG > x; i++) {
      x = Math.min(reach(y) - SNUG, restR[o] + BULGE)
      if (reach(y) - SNUG > x) y += LIFT
    }
    r[o] = x
    h[o] = y
    tilt[o] = 0
    for (let k = 1; k < KNOTS; k++) {
      const out = restR[o + k] - restR[o + k - 1]
      const long = Math.hypot(out, gap)
      const rest = Math.atan2(out, gap)
      const free = (a: number) => isFree(x + long * Math.sin(a), y - long * Math.cos(a))
      let a = rest
      if (!free(a)) {
        let blocked = a
        while (a < MOST && !free(a)) {
          blocked = a
          a += STEP
        }
        let open = a
        for (let i = 0; i < 5; i++) {
          const half = (blocked + open) / 2
          if (free(half)) open = half
          else blocked = half
        }
        a = open
      }
      x += long * Math.sin(a)
      y -= long * Math.cos(a)
      r[o + k] = x
      h[o + k] = y
    }
  }
  /** 다리에 걸린 가닥이 옆 가닥을 당긴다. 천막처럼 이어진다 */
  const spread = () => {
    for (let pass = 0; pass < 3; pass++) {
      for (let k = 0; k < KNOTS; k++) {
        let before = (STRANDS - 1) * KNOTS + k
        let was = r[before] - restR[before]
        const first = r[k] - restR[k]
        let wasH = h[before]
        const firstH = h[k]
        for (let c = 0; c < STRANDS; c++) {
          const o = c * KNOTS + k
          const after = c + 1 < STRANDS ? o + KNOTS : k
          const isLast = c + 1 === STRANDS
          const mean = (was + (isLast ? first : r[after] - restR[after])) / 2
          const meanH = (wasH + (isLast ? firstH : h[after])) / 2
          was = r[o] - restR[o]
          wasH = h[o]
          if (mean > was) {
            r[o] = restR[o] + mean
            h[o] = Math.max(wasH, meanH)
          }
          before = o
        }
      }
    }
  }

  /** 겹친 정점을 하나로 묶은 자리들. 삼각형마다 따로 둔 정점이 여섯 배쯤이라 묶어 셈한다 */
  interface Tied {
    readonly held: Float32Array
    /** 정점마다 몇 번째 자리인가 */
    readonly of: Uint32Array
    /** 이번 자세에서 자리마다의 점 셋과, 법선을 돌리는 행렬 아홉 */
    readonly now: Float32Array
  }
  const ties = new WeakMap<Cloth, Tied>()
  const tie = (part: RigPart, cloth: Cloth): Tied => {
    const before = ties.get(cloth)
    if (before) return before
    const { position } = cloth
    const seen = new Map<string, number>()
    const of = new Uint32Array(position.length / 3)
    const held: number[] = []
    for (let i = 0; i < of.length; i++) {
      const p = i * 3
      const key = `${position[p]},${position[p + 1]},${position[p + 2]}`
      let at = seen.get(key)
      if (at === undefined) {
        at = seen.size
        seen.set(key, at)
        const [x, y, z] = toBone(part, position[p], position[p + 1], position[p + 2])
        const strand = ((Math.atan2(z, x) / TAU + 1) % 1) * STRANDS
        const knot = Math.min(Math.max((top - y) / gap, 0), KNOTS - 1.001)
        held.push(strand, knot, Math.hypot(x, z) - blend(restR, strand, knot))
        held.push(y - (top - gap * knot))
      }
      of[i] = at
    }
    const made = { held: new Float32Array(held), of, now: new Float32Array(seen.size * PLACED) }
    ties.set(cloth, made)
    return made
  }
  const blend = (field: Float32Array, strand: number, knot: number) => {
    const c = Math.floor(strand) % STRANDS
    const next = (c + 1) % STRANDS
    const k = Math.floor(knot)
    const [u, v] = [strand - Math.floor(strand), knot - k]
    const [a, b] = [c * KNOTS + k, next * KNOTS + k]
    return (
      (field[a] * (1 - v) + field[a + 1] * v) * (1 - u) +
      (field[b] * (1 - v) + field[b + 1] * v) * u
    )
  }

  return {
    solve(bones) {
      balls.forEach((ball, i) => {
        const o = ball.bone
        let [x, y, z] = [0, 0, 0]
        for (let k = 0; k < 3; k++) {
          const d =
            bones[o + 9 + k] +
            bones[o + k] * ball.x +
            bones[o + 3 + k] * ball.y +
            bones[o + 6 + k] * ball.z -
            bones[own + 9 + k]
          x += d * bones[own + k]
          y += d * bones[own + 3 + k]
          z += d * bones[own + 6 + k]
        }
        near[i * 4] = x
        near[i * 4 + 1] = y
        near[i * 4 + 2] = z
        near[i * 4 + 3] = ball.r + ROOM
      })
      // 구르거나 누우면 바닥이 자락의 아래가 아니다
      floorUp = bones[own + 4]
      floorC = bones[own + 1]
      floorS = bones[own + 7]
      floorAt = floorUp > 0.6 ? bones[own + 10] : Number.NaN
      for (let c = 0; c < STRANDS; c++) hang(c)
      spread()
      for (let c = 0; c < STRANDS; c++) {
        const [left, right] = [(c + STRANDS - 1) % STRANDS, (c + 1) % STRANDS]
        for (let k = 0; k < KNOTS; k++) {
          const o = c * KNOTS + k
          // 옆 가닥에 당겨 마디가 몰린 곳이 있어 두 마디 건너와 옆 가닥까지 함께 본다
          const [up, down] = [o - Math.min(k, 2), o + Math.min(KNOTS - 1 - k, 2)]
          let [out, fall] = [0, 0]
          for (const side of [0, left - c, right - c]) {
            out += r[down + side * KNOTS] - r[up + side * KNOTS]
            fall += h[up + side * KNOTS] - h[down + side * KNOTS]
          }
          const lean = Math.atan2(out, fall)
          tilt[o] = lean - Math.atan2(restR[down] - restR[up], (down - up) * gap)
          const [l, m] = [left * KNOTS + k, right * KNOTS + k]
          const wide = (2 * TAU) / STRANDS
          skew[o] =
            Math.atan2((r[m] - r[l]) / wide, r[o]) -
            Math.atan2((restR[m] - restR[l]) / wide, restR[o])
        }
      }
    },
    bend(part, cloth, { position, normals, from }) {
      const { held, of, now } = tie(part, cloth)
      const { at = NONE, scale = ONE, basis = UNTURNED } = part
      for (let t = 0, o = 0; t < held.length; t += TIES, o += PLACED) {
        const [strand, knot, er, eh] = [held[t], held[t + 1], held[t + 2], held[t + 3]]
        const angle = (strand / STRANDS) * TAU
        const [ca, sa] = [Math.cos(angle), Math.sin(angle)]
        const lean = blend(tilt, strand, knot)
        const [ct, st] = [Math.cos(lean), Math.sin(lean)]
        const turn = blend(skew, strand, knot)
        const [cs, ss] = [Math.cos(turn), Math.sin(turn)]
        // 주름과 두께는 휜 천의 겉에 직각으로 선다
        const proud = er * ct - eh * st
        const far = blend(r, strand, knot) + proud * cs
        const x = far * ca + proud * ss * sa - at[0]
        const y = blend(h, strand, knot) + er * st + eh * ct - at[1]
        const z = far * sa - proud * ss * ca - at[2]
        // 바깥, 위, 옆의 축이 휜 천에서 향하는 곳
        const [ox, oz] = [ca * cs + sa * ss, sa * cs - ca * ss]
        const [wx, wz] = [ca * ss - sa * cs, sa * ss + ca * cs]
        for (let k = 0; k < 3; k++) {
          const [bx, by, bz] = [basis[k * 3], basis[k * 3 + 1], basis[k * 3 + 2]]
          now[o + k] = (bx * x + by * y + bz * z) / scale[k]
          const out = (bx * ox + bz * oz) * ct + by * st
          const up = by * ct - (bx * ox + bz * oz) * st
          const side = bx * wx + bz * wz
          for (let j = 0; j < 3; j++) {
            const [nx, ny, nz] = [basis[j * 3], basis[j * 3 + 1], basis[j * 3 + 2]]
            const [outward, aside] = [nx * ca + nz * sa, nz * ca - nx * sa]
            now[o + 3 + k * 3 + j] =
              ((out * outward + up * ny + side * aside) * scale[k]) / scale[j]
          }
        }
      }
      for (let i = 0; i < of.length; i++) {
        const o = of[i] * PLACED
        const p = (from + i) * 3
        position[p] = now[o]
        position[p + 1] = now[o + 1]
        position[p + 2] = now[o + 2]
        const [q, g] = [(from + i) * 4, i * 4]
        for (let n = 0; n < normals.length; n++) {
          const rest = cloth.normals[n]
          const to = normals[n]
          const [x, y, z] = [rest[g], rest[g + 1], rest[g + 2]]
          const a = now[o + 3] * x + now[o + 4] * y + now[o + 5] * z
          const b = now[o + 6] * x + now[o + 7] * y + now[o + 8] * z
          const c = now[o + 9] * x + now[o + 10] * y + now[o + 11] * z
          const long = 127 / (Math.sqrt(a * a + b * b + c * c) || 1)
          to[q] = a * long
          to[q + 1] = b * long
          to[q + 2] = c * long
        }
      }
    },
    depth() {
      let most = 0
      for (let c = 0; c < STRANDS; c++) {
        aim(c)
        for (let k = 1; k < KNOTS; k++) {
          const o = c * KNOTS + k
          for (let i = 0; i < cuts; i += 3) {
            // 마디가 공 안에 든 깊이. 여유(ROOM)까지는 천이 덮은 것이다
            const away = Math.hypot(r[o] - cut[i], h[o] - cut[i + 1])
            most = Math.max(most, Math.sqrt(cut[i + 2]) - away - ROOM)
          }
        }
      }
      return most
    },
  }
}

/** 형상의 정점을 다시 만들어 처음 모습을 잡아 둔다 */
export const copyCloth = (position: Float32Array, normals: readonly Int8Array[]): Cloth => ({
  position: position.slice(),
  normals: normals.map((each) => each.slice()),
})
