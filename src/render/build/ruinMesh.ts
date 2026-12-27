// 폐허의 소품(04의 9.2절): 무너진 문틀, 곁종 틀, 떨어져 깨진 종, 누운 아치, 쇠사슬, 재 더미.
// 지역 좌표는 폭이 x, 앞면이 +z, 바닥이 y = 0이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import type { MeshBuilder, Point } from './meshBuilder.ts'

/** 재료마다 따로 쌓고 마지막에 한 메시로 잇는다 */
export interface Kit {
  stone: MeshBuilder
  bronze: MeshBuilder
  iron: MeshBuilder
  ash: MeshBuilder
}

type Between = (min: number, max: number) => number
const rangeOf =
  (rng: RngState): Between =>
  (min, max) =>
    min + nextFloat(rng) * (max - min)

/** 두 원호가 꼭짓점에서 만나는 뾰족 아치. `half`는 안쪽 반폭, `spring`은 원호가 시작하는 높이다 */
export interface Lancet {
  half: number
  spring: number
}
export const DOORWAY: Lancet = { half: 1.1, spring: 2.6 }
const BELL_FRAME: Lancet = { half: 0.62, spring: 2.05 }

/** 가운데에서 x만큼 떨어진 자리의 구멍 높이 */
export function lancetHeight({ half, spring }: Lancet, x: number): number {
  const reach = Math.abs(x) + half
  return reach >= 2 * half ? 0 : spring + Math.sqrt((2 * half) ** 2 - reach ** 2)
}

/** 아치의 한쪽을 홍예돌로 쌓는다. 꼭짓점까지 `count`개 가운데 `keep`개만 남았다 */
function archSide(
  mesh: MeshBuilder,
  between: Between,
  { half, spring }: Lancet,
  side: 1 | -1,
  count: number,
  keep: number,
  thick: number,
  depth: number,
): void {
  const radius = 2 * half + thick / 2
  const step = Math.PI / 3 / count
  for (let i = 0; i < keep; i++) {
    const angle = (i + 0.5) * step
    const turn = side > 0 ? angle : Math.PI - angle
    mesh.block(
      [-side * half + side * radius * Math.cos(angle), spring + radius * Math.sin(angle), 0],
      [thick, radius * step * 1.02 - 0.03, depth + between(-0.05, 0.05)],
      0.05,
      between(0.88, 1.15),
      0,
      [0, turn],
    )
  }
}

/** 돌을 켜켜이 쌓은 문설주. `top`에서 끝나고, 부서졌으면 윗돌이 기운다 */
function post(
  mesh: MeshBuilder,
  between: Between,
  x: number,
  top: number,
  width: number,
  depth: number,
  broken: boolean,
): void {
  mesh.block([x, 0.2, 0], [width + 0.22, 0.4, depth + 0.2], 0.07, 1.05)
  let y = 0.4
  while (y < top - 0.05) {
    const tall = Math.min(between(0.42, 0.62), top - y)
    const last = broken && y + tall >= top - 0.05
    mesh.block(
      [x + between(-0.02, 0.02), y + tall / 2, 0],
      [width + between(-0.04, 0.04), tall - 0.03, depth + between(-0.05, 0.05)],
      0.045,
      between(0.86, 1.14),
      0,
      last ? [between(-0.12, 0.12), between(-0.16, 0.16)] : [0, 0],
    )
    y += tall
  }
}

/** 뾰족 아치 문틀 3.2 × 4.8 × 0.8. 한쪽 원호만 꼭짓점 너머까지 버티고 섰다 */
export function brokenDoorway({ stone }: Kit, rng: RngState): void {
  const between = rangeOf(rng)
  const { half, spring } = DOORWAY
  const width = 0.5
  const at = half + width / 2
  post(stone, between, -at, spring, width, 0.8, false)
  post(stone, between, at, spring, width, 0.8, false)
  archSide(stone, between, DOORWAY, -1, 6, 6, width, 0.8)
  archSide(stone, between, DOORWAY, 1, 6, 2, width, 0.8)
  // 앞뒤로 덧댄 가는 기둥
  for (const side of [-1, 1]) {
    for (const face of [-1, 1]) {
      const rings = [
        { y: 0.4, radius: 0.1 },
        { y: spring - 0.12, radius: 0.09 },
        { y: spring, radius: 0.16 },
        { y: spring + 0.12, radius: 0.16 },
      ]
      stone.column([side * (half + 0.1), face * 0.42], 6, rings, 1.3)
    }
  }
  // 떨어진 홍예돌이 부러진 쪽 발치에 쌓였다
  for (let i = 0; i < 6; i++) {
    stone.block(
      [between(0.7, 2.1), between(0.12, 0.3), between(-1.2, 1.2)],
      [between(0.4, 0.55), between(0.34, 0.44), between(0.5, 0.75)],
      0.05,
      between(0.8, 1.05),
      between(0, Math.PI),
      [between(-0.4, 0.4), between(-0.4, 0.4)],
    )
  }
  for (let i = 0; i < 9; i++) {
    stone.rubble(rng, between(-2, 2.3), between(-1.3, 1.3), between(0.12, 0.28), 0.9)
  }
}

/** 누운 아치 3.0 × 1.0 × 2.0. 통째로 넘어져 홍예돌이 제 차례대로 바닥에 누웠다 */
export function fallenArch({ stone }: Kit, rng: RngState): void {
  const between = rangeOf(rng)
  const half = 0.95
  const radius = 2 * half
  const count = 5
  const step = Math.PI / 3 / count
  for (const side of [1, -1] as const) {
    for (let i = 0; i < count; i++) {
      // 꼭짓점의 돌은 제자리에서 밀려났다
      const slip = i === count - 1 ? between(0.15, 0.35) : between(0, 0.08)
      const angle = (i + 0.5) * step
      stone.block(
        [
          side * (radius * Math.cos(angle) - half + slip),
          between(0.1, 0.2),
          0.9 - radius * Math.sin(angle) - slip,
        ],
        [0.46, 0.42, radius * step * 1.12],
        0.05,
        between(0.85, 1.12),
        side > 0 ? -angle : angle,
        [between(-0.1, 0.1), between(-0.12, 0.12)],
      )
    }
  }
  // 함께 쓰러진 문설주 토막
  stone.block([-1.05, 0.3, 1.25], [0.5, 0.5, 0.95], 0.06, 1, 0.5, [0.1, 0.16])
  stone.block([1.2, 0.42, 1.1], [0.52, 0.95, 0.5], 0.06, 1.05, 0.3, [0.32, -0.2])
  for (let i = 0; i < 9; i++) {
    stone.rubble(rng, between(-1.6, 1.6), between(-1, 1.6), between(0.1, 0.26), 0.9)
  }
}

/** 종의 옆선. t는 어깨에서 입까지 0~1, 값은 반경 ÷ 입의 반경 */
const BELL_LINE = [
  [0, 0.2],
  [0.06, 0.46],
  [0.18, 0.56],
  [0.45, 0.63],
  [0.7, 0.74],
  [0.88, 0.9],
  [0.96, 1],
  [1, 1],
] as const

/**
 * 종 하나. 축은 y이고 입이 아래다. `lost(칸, 단)`이 참인 조각은 떨어져 나갔다.
 * 안쪽 면을 따로 둬 깨진 틈으로 어두운 속과 살의 두께가 보인다
 */
function bell(
  mesh: MeshBuilder,
  place: (at: Point) => Point,
  radius: number,
  height: number,
  sides: number,
  thick: number,
  lost: (side: number, ring: number) => boolean,
): void {
  const at = (ring: number, side: number, inset: number): Point => {
    const [t, r] = BELL_LINE[ring]
    const angle = (side / sides) * 2 * Math.PI
    const reach = Math.max(r * radius - inset, 0.02)
    return place([reach * Math.cos(angle), height * (1 - t), reach * Math.sin(angle)])
  }
  const last = BELL_LINE.length - 1
  for (let ring = 0; ring < last; ring++) {
    // 입술과 허리의 띠는 닳아서 밝다
    const tone = ring >= 5 ? 1.35 : ring === 3 ? 1.12 : 0.92
    for (let side = 0; side < sides; side++) {
      if (lost(side, ring)) continue
      const outer = [
        at(ring, side, 0),
        at(ring, side + 1, 0),
        at(ring + 1, side + 1, 0),
        at(ring + 1, side, 0),
      ]
      mesh.face(outer, tone)
      const inner = [
        at(ring, side, thick),
        at(ring + 1, side, thick),
        at(ring + 1, side + 1, thick),
        at(ring, side + 1, thick),
      ]
      mesh.face(inner, 0.32)
      // 깨진 단면은 새 쇠라 가장 밝다
      const right = (side + 1) % sides
      const left = (side + sides - 1) % sides
      if (lost(right, ring)) mesh.face([outer[1], inner[3], inner[2], outer[2]], 1.7)
      if (lost(left, ring)) mesh.face([outer[3], inner[1], inner[0], outer[0]], 1.7)
      if (ring === last - 1 || lost(side, ring + 1))
        mesh.face([outer[3], outer[2], inner[2], inner[1]], 1.5)
      if (ring > 0 && lost(side, ring - 1)) mesh.face([outer[1], outer[0], inner[0], inner[3]], 1.6)
    }
  }
  mesh.face(
    Array.from({ length: sides }, (_, side) => at(0, sides - 1 - side, 0)),
    0.8,
  )
}

/** 곁종 틀 1.8 × 3.4 × 0.8. 뾰족 아치 아래 높이 0.9의 종 */
export function bellFrame(kit: Kit, rng: RngState): void {
  const { stone, bronze, iron } = kit
  const between = rangeOf(rng)
  const { half, spring } = BELL_FRAME
  const width = 0.28
  for (const side of [-1, 1] as const) {
    post(stone, between, side * (half + width / 2), spring, width, 0.62, false)
    archSide(stone, between, BELL_FRAME, side, 4, 4, width, 0.62)
  }
  iron.block([0, 2.42, 0], [2 * half + 0.1, 0.12, 0.14], 0.03, 1)
  iron.block([0, 2.3, 0], [0.12, 0.2, 0.12], 0.03, 1.2)
  bell(
    bronze,
    ([x, y, z]) => [x, y + 1.32, z],
    0.44,
    0.9,
    12,
    0.06,
    () => false,
  )
  for (let i = 0; i < 6; i++) {
    stone.rubble(rng, between(-1.2, 1.2), between(-0.8, 0.8), between(0.1, 0.24), 0.9)
  }
}

/** 고리 하나. 네 변을 각진 막대로 잇는다 */
function link(mesh: MeshBuilder, at: Point, along: Point, across: Point, tone: number): void {
  const LONG = 0.17
  const WIDE = 0.1
  const BAR = 0.034
  const out: Point = [
    along[1] * across[2] - along[2] * across[1],
    along[2] * across[0] - along[0] * across[2],
    along[0] * across[1] - along[1] * across[0],
  ]
  const point = (a: number, b: number, c: number): Point =>
    [0, 1, 2].map((i) => at[i] + along[i] * a + across[i] * b + out[i] * c) as never
  const bar = (a0: number, a1: number, b0: number, b1: number) => {
    const c = BAR
    const p = (a: number, b: number, k: number) => point(a, b, k)
    // 여섯 면. 안쪽 끝은 다른 막대에 묻혀도 그대로 둔다
    const faces: [Point[], number][] = [
      [[p(a0, b0, c), p(a1, b0, c), p(a1, b1, c), p(a0, b1, c)], 1.25],
      [[p(a0, b1, -c), p(a1, b1, -c), p(a1, b0, -c), p(a0, b0, -c)], 1.25],
      [[p(a0, b0, -c), p(a1, b0, -c), p(a1, b0, c), p(a0, b0, c)], 0.8],
      [[p(a0, b1, c), p(a1, b1, c), p(a1, b1, -c), p(a0, b1, -c)], 0.8],
      [[p(a0, b0, c), p(a0, b1, c), p(a0, b1, -c), p(a0, b0, -c)], 1],
      [[p(a1, b0, -c), p(a1, b1, -c), p(a1, b1, c), p(a1, b0, c)], 1],
    ]
    for (const [points, shade] of faces) mesh.face(points, tone * shade)
  }
  bar(-LONG, LONG, WIDE - 2 * BAR, WIDE)
  bar(-LONG, LONG, -WIDE, -WIDE + 2 * BAR)
  bar(LONG - 2 * BAR, LONG, -WIDE + 2 * BAR, WIDE - 2 * BAR)
  bar(-LONG, -LONG + 2 * BAR, -WIDE + 2 * BAR, WIDE - 2 * BAR)
}

/** 꺾은선을 따라 고리를 0.27 m마다 건다. 한 고리 걸러 90°씩 돈다 */
function chain(mesh: MeshBuilder, between: Between, path: readonly Point[]): void {
  let carry = 0
  let count = 0
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b] = [path[i], path[i + 1]]
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const length = Math.hypot(d[0], d[1], d[2])
    const along = d.map((each) => each / length) as unknown as Point
    // 늘어진 줄은 앞을, 누운 줄은 위를 기준으로 삼는다
    const flat = Math.abs(along[1]) < 0.7
    const side: Point = flat
      ? [-along[2] / Math.hypot(along[0], along[2]), 0, along[0] / Math.hypot(along[0], along[2])]
      : [1, 0, 0]
    const dot = side[0] * along[0] + side[1] * along[1] + side[2] * along[2]
    const raw = side.map((each, k) => each - dot * along[k])
    const size = Math.hypot(raw[0], raw[1], raw[2])
    const u = raw.map((each) => each / size) as unknown as Point
    const v: Point = [
      along[1] * u[2] - along[2] * u[1],
      along[2] * u[0] - along[0] * u[2],
      along[0] * u[1] - along[1] * u[0],
    ]
    let t = carry
    for (; t < length; t += 0.27) {
      // 바닥에 누운 고리는 세워지지 않고 비스듬히 기댄다
      const turn = (count % 2 === 0 ? 0 : flat ? 0.9 : Math.PI / 2) + between(-0.15, 0.15)
      const across = u.map(
        (each, k) => each * Math.cos(turn) + v[k] * Math.sin(turn),
      ) as unknown as Point
      const at = a.map((each, k) => each + along[k] * t) as unknown as Point
      link(mesh, at, along, across, between(0.85, 1.15))
      count += 1
    }
    carry = t - length
  }
}

/** 쇠사슬 0.3 × 4.0 × 0.3. 벽에 박힌 고리에서 늘어져 바닥에 서린다 */
export function hangingChain({ iron }: Kit, rng: RngState): void {
  const between = rangeOf(rng)
  iron.block([0, 3.92, -0.08], [0.3, 0.3, 0.24], 0.05, 1.1)
  const path: Point[] = [
    [0, 3.8, 0.06],
    [0.03, 0.3, 0.14],
    [0.12, 0.07, 0.36],
  ]
  for (let i = 0; i < 7; i++) {
    const angle = 0.6 + i * 0.95
    const reach = 0.42 - i * 0.03
    path.push([
      0.1 + reach * Math.cos(angle),
      0.07 + 0.02 * i,
      0.62 + reach * 0.8 * Math.sin(angle),
    ])
  }
  chain(iron, between, path)
}

/** 틀에서 떨어져 깨진 종. 옆으로 누워 입을 앞으로 벌렸고, 끊어진 사슬이 끌린다 */
export function fallenBell({ stone, bronze, iron, ash }: Kit, rng: RngState): void {
  const between = rangeOf(rng)
  const radius = 0.95
  const height = 1.75
  // 축을 눕혀 입이 +z의 위쪽을 본다. 어두운 속이 카메라에 보이고 아래쪽은 땅에 묻혔다
  const tilt = 1.8
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)]
  const place = ([x, y, z]: Point): Point => {
    const up = y - height * 0.35
    return [x, up * c + z * s + 0.62, -up * s + z * c]
  }
  const sides = 18
  // 위쪽 옆구리가 입술부터 허리까지 쪼개져 나갔다
  const gap = [13, 14, 15]
  bell(bronze, place, radius, height, sides, 0.1, (side, ring) => {
    if (side === gap[1]) return ring >= 2
    if (side === gap[0]) return ring >= 5
    return side === gap[2] && ring >= 4
  })
  // 속에 매달렸던 추
  const clapper = place([0.12, height * 0.2, 0.3])
  iron.block(clapper, [0.24, 0.24, 0.5], 0.06, 0.9, 0.2, [0.3, 0])
  // 떨어져 나간 조각이 앞에 엎어졌다
  bronze.block([0.95, 0.12, 1.35], [0.62, 0.1, 0.5], 0.03, 1.1, 0.7, [0.2, 0.24])
  bronze.block([-0.7, 0.08, 1.6], [0.34, 0.1, 0.28], 0.03, 1.15, 2, [-0.18, 0.1])
  // 종을 걸던 고리와 끊어진 사슬
  const crown = place([0, height + 0.1, 0])
  iron.block([crown[0], crown[1], crown[2]], [0.3, 0.26, 0.3], 0.05, 1.1, 0, [0.3, 0])
  chain(iron, between, [
    [crown[0] - 0.05, crown[1] - 0.12, crown[2] - 0.2],
    [-0.35, 0.07, -1.75],
    [-1.1, 0.06, -1.95],
    [-1.7, 0.06, -1.5],
    [-2.3, 0.06, -1.55],
  ])
  // 종 속에 고인 재. 청동 밖으로 비어져 나오지 않게 입 안쪽에만 둔다
  mound(ash, rng, -0.05, 0.5, 0.78, 0.3)
  for (let i = 0; i < 8; i++) {
    stone.rubble(rng, between(-1.5, 1.6), between(-1.4, 1.6), between(0.1, 0.24), 0.9)
  }
}

/** 재가 쌓인 낮은 둔덕. 돌과 달리 각이 없다. 바깥 고리를 땅 밑에 묻어 땅과 만나는 선이 톱니로 보이지 않게 한다 */
function mound(
  mesh: MeshBuilder,
  rng: RngState,
  x: number,
  z: number,
  radius: number,
  height: number,
): void {
  const between = rangeOf(rng)
  const SIDES = 24
  const RINGS = 5
  const waves = [2, 3, 5].map((n) => ({ n, phase: between(0, 2 * Math.PI), size: 0.26 / n ** 0.5 }))
  /** 가운데에서 `away`(0~1)만큼 나간 자리 */
  const at = (away: number, angle: number): Point => {
    const wide = 1 + waves.reduce((sum, w) => sum + w.size * Math.sin(w.n * angle + w.phase), 0)
    const reach = away * radius * wide
    // 불룩한 봉우리에서 완만한 자락으로 내린다. 굽이는 가운데에서 0이라 꼭짓점이 별로 갈라지지 않는다
    const bump = 0.14 * away * (1 - away) * 4 * Math.sin(2 * angle + waves[1].phase + 5 * away)
    const y = height * ((1 - away * away) ** 2 + bump) - 0.02 - 0.12 * away ** 3
    return [x + reach * Math.cos(angle), y, z + reach * Math.sin(angle)]
  }
  const normal = (away: number, angle: number): Point => {
    if (away === 0) return [0, 1, 0]
    const [a, b] = [at(Math.max(away - 0.06, 0), angle), at(away + 0.06, angle)]
    const mid = away
    const [c, d] = [at(mid, angle - 0.12), at(mid, angle + 0.12)]
    const [u, v] = [b, d].map((to, k) => to.map((each, i) => each - (k === 0 ? a : c)[i]))
    const n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]
    const size = Math.hypot(n[0], n[1], n[2])
    return [n[0] / size, n[1] / size, n[2] / size]
  }
  // 가장자리는 바닥의 돌과 같은 밝기로 가라앉는다
  const shade = (away: number, angle: number) =>
    (1.05 - 0.4 * away ** 1.5) *
    (1 +
      0.16 * Math.sin(4 * angle + 9 * away + waves[0].phase) * Math.sin(7 * away + waves[1].phase))
  for (let ring = 0; ring < RINGS; ring++) {
    const [near, far] = [ring / RINGS, (ring + 1) / RINGS]
    for (let side = 0; side < SIDES; side++) {
      const [a, b] = [side, side + 1].map((each) => (each / SIDES) * 2 * Math.PI)
      const push = (spots: readonly (readonly [number, number])[]) =>
        mesh.soft(
          spots.map(([away, angle]) => at(away, angle)),
          spots.map(([away, angle]) => normal(away, angle)),
          spots.map(([away, angle]) => shade(away, angle)),
        )
      push([
        [near, a],
        [far, b],
        [far, a],
      ])
      if (ring > 0) {
        push([
          [near, a],
          [near, b],
          [far, b],
        ])
      }
    }
  }
}

/** 재 더미. 폭 2 m쯤이고 0.4 m를 넘지 않는다. 타다 남은 토막이 박혀 있다 */
export function ashDrift({ ash, stone, iron }: Kit, rng: RngState): void {
  const between = rangeOf(rng)
  mound(ash, rng, 0, 0, 1, 0.42)
  mound(ash, rng, between(0.4, 0.7), between(-0.4, 0.4), 0.6, 0.2)
  for (let i = 0; i < 3; i++) {
    const angle = between(0, 2 * Math.PI)
    const reach = between(0.2, 0.7)
    iron.block(
      [reach * Math.cos(angle), 0.2, reach * Math.sin(angle)],
      [between(0.4, 0.75), 0.11, 0.12],
      0.03,
      0.7,
      between(0, Math.PI),
      [0, between(0.15, 0.5)],
    )
  }
  for (let i = 0; i < 4; i++) {
    const angle = between(0, 2 * Math.PI)
    stone.rubble(rng, 0.8 * Math.cos(angle), 0.8 * Math.sin(angle), between(0.1, 0.2), 0.8)
  }
}
