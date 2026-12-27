// 구조물의 메시(04의 9.2절). 지역 좌표는 폭이 x, 앞면이 +z, 바닥이 y = 0이다.
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat, type RngState } from '../../shared/rng.ts'
import { MeshBuilder, type MeshData, type Paint, type Point } from './meshBuilder.ts'
import {
  ashDrift,
  bellFrame,
  brokenDoorway,
  fallenArch,
  fallenBell,
  hangingChain,
  type Kit,
} from './ruinMesh.ts'

/** `debris`는 마당 둘레에 무너진 돌 무더기다. 충돌체가 없다 */
export type PropKind =
  | 'lancetWall'
  | 'clusteredPillar'
  | 'filler'
  | 'debris'
  | 'lancetDoorway'
  | 'sideBellFrame'
  | 'fallenBell'
  | 'gableRubble'
  | 'hangingChain'
  | 'ashDrift'
/** 같은 모듈이 나란히 놓여도 똑같아 보이지 않게 모양을 셋 둔다(04의 9.1절) */
export const PROP_VARIANTS = 3

type Rgb = readonly [r: number, g: number, b: number]

/** 바닥에서 0.5 m까지 그을음색을 섞는다. 아래 끝에서 45%다(04의 11.2절) */
const stonePaint =
  (stone: Rgb, soot: Rgb): Paint =>
  ([, y]) => {
    const amount = 0.45 * Math.min(Math.max(1 - y / 0.5, 0), 1)
    const mix = (c: 0 | 1 | 2) => stone[c] + (soot[c] - stone[c]) * amount
    return [mix(0), mix(1), mix(2)]
  }

/** 재료마다의 알베도(선형) */
export interface PropPaints {
  stone: Rgb
  soot: Rgb
  bronze: Rgb
  /** 청동에 앉은 녹청 */
  patina: Rgb
  iron: Rgb
  ash: Rgb
}

/** 빗물이 흘러 고이는 아래쪽 면에 녹청이 짙다(04의 11.2절) */
const bronzePaint =
  ({ bronze, patina, soot }: PropPaints): Paint =>
  ([x, y, z], [, ny]) => {
    const streak = 0.5 + 0.5 * Math.sin(9 * x + 4 * Math.sin(3 * y + 5 * z))
    const green = 0.55 * streak * Math.min(Math.max(0.75 - 0.6 * ny, 0), 1)
    const low = 0.35 * Math.min(Math.max(1 - y / 0.4, 0), 1)
    const mix = (c: 0 | 1 | 2) => {
      const metal = bronze[c] + (patina[c] - bronze[c]) * green
      return metal + (soot[c] - metal) * low
    }
    return [mix(0), mix(1), mix(2)]
  }

type Shape = (kit: Kit, rng: RngState) => void
const SHAPES: Record<PropKind, Shape> = {
  lancetWall: ({ stone }, rng) => lancetWall(stone, rng),
  clusteredPillar: ({ stone }, rng) => clusteredPillar(stone, rng),
  filler: ({ stone }, rng) => filler(stone, rng),
  debris: ({ stone }, rng) => debris(stone, rng),
  lancetDoorway: brokenDoorway,
  sideBellFrame: bellFrame,
  fallenBell,
  gableRubble: fallenArch,
  hangingChain,
  ashDrift,
}

export function buildPropMesh(kind: PropKind, variant: number, paints: PropPaints): MeshData {
  const kit: Kit = {
    stone: new MeshBuilder(),
    bronze: new MeshBuilder(),
    iron: new MeshBuilder(),
    ash: new MeshBuilder(),
  }
  SHAPES[kind](kit, createRng(hash('propMesh', kind, variant)))
  return join([
    kit.stone.build(stonePaint(paints.stone, paints.soot)),
    kit.bronze.build(bronzePaint(paints)),
    kit.iron.build(() => paints.iron),
    kit.ash.build(() => paints.ash),
  ])
}

/** 재는 마지막에 둔다 */
function join(parts: readonly MeshData[]): MeshData {
  const count = parts.reduce((sum, { position }) => sum + position.length / 3, 0)
  const joined: MeshData = {
    position: new Float32Array(count * 3),
    normal: new Int8Array(count * 4),
    color: new Uint8Array(count * 4),
    anchor: new Float32Array(count * 4),
  }
  let at = 0
  for (const [i, { position, normal, color, anchor }] of parts.entries()) {
    joined.position.set(position, at * 3)
    joined.normal.set(normal, at * 4)
    joined.color.set(color, at * 4)
    joined.anchor.set(anchor, at * 4)
    // 재는 알파 0으로 셰이더에 알린다(surface.frag)
    if (i === parts.length - 1) {
      for (let k = 3; k < color.length; k += 4) joined.color[at * 4 + k] = 0
    }
    at += position.length / 3
  }
  return joined
}

// ── 뾰족창 벽 4.0 × 5.0 × 0.6 ─────────────────────────────────

const WALL = { half: 2, depth: 0.3, height: 5 }
const WINDOW = { centers: [-1, 1], half: 0.45, sill: 1.2, spring: 3.22, apex: 4 }
const COURSE = 0.46
/** 줄눈과, 돌이 빠지면 드러나는 속의 밝기 */
const MORTAR = 0.36
const CORE = 0.3

/** 높이 y에서 창 구멍의 반폭. 두 원호가 꼭짓점에서 만난다 */
function windowHalf(y: number, grow = 0): number {
  const { half, sill, spring } = WINDOW
  if (y < sill - grow) return 0
  if (y <= spring) return half + grow
  const radius = 2 * half + grow
  const inside = radius ** 2 - (y - spring) ** 2
  return inside <= half ** 2 ? 0 : Math.sqrt(inside) - half
}

function lancetWall(mesh: MeshBuilder, rng: RngState): void {
  const { half, depth } = WALL
  const between = (min: number, max: number) => min + nextFloat(rng) * (max - min)

  const { sill, spring, apex, centers } = WINDOW

  // 창 위의 무너진 윗선. 계단꼴로 부서졌다
  let x = -half
  while (x < half - 0.05) {
    const width = Math.min(between(0.42, 0.75), half - x)
    const tall = between(0.12, 1)
    mesh.block(
      [x + width / 2, apex + tall / 2 - 0.02, 0],
      [width - 0.02, tall + 0.04, depth * 2 + between(0, 0.05)],
      0.06,
      between(0.95, 1.2),
    )
    x += width
  }

  // 벽돌 켜. 몸통보다 조금 튀어나와 줄눈이 그늘로 보인다. 앞면의 줄눈이 벽을 가르는 칸이다
  const cells: { low: number; high: number; left: number; right: number }[] = []
  /** 그 자리의 칸. 앞을 가릴 때 칸에 든 것이 함께 사라진다 */
  const stoneAt = (x: number, y: number): Point => {
    const inside = Math.min(Math.max(x, -half + 0.01), half - 0.01)
    const level = Math.min(y, apex - 0.01)
    const cell = cells.find(
      (c) => level >= c.low && level < c.high && inside >= c.left && inside < c.right,
    )
    return cell ? [(cell.left + cell.right) / 2, (cell.low + cell.high) / 2, 0] : [x, y, 0]
  }
  for (const face of [1, -1]) {
    for (let row = 0; row * COURSE < apex - 0.05; row++) {
      const low = row * COURSE
      const high = Math.min(low + COURSE, apex)
      let left = -half - (row % 2) * 0.35
      while (left < half) {
        const right = left + between(0.6, 0.95)
        const [from, to] = [Math.max(left, -half), Math.min(right, half)]
        if (face > 0) cells.push({ low, high, left: from, right: to })
        for (const [a, b] of outsideWindows(from, to, low, high)) {
          if (b - a < 0.14) continue
          const proud = between(0.02, 0.055)
          const at: Point = [(a + b) / 2, (low + high) / 2, face * (depth + proud / 2 - 0.03)]
          const size: Point = [b - a - 0.035, high - low - 0.035, proud + 0.06]
          const tone = between(0.82, 1.18)
          mesh.asStone(stoneAt(at[0], at[1]), () => mesh.block(at, size, 0.022, tone))
        }
        left = right
      }
    }
  }
  for (const cell of cells) {
    const at: Point = [(cell.left + cell.right) / 2, (cell.low + cell.high) / 2, 0]
    mesh.asStone(at, () => wallCore(mesh, cell))
  }
  for (const c of centers) {
    // 창턱의 윗면과, 앞으로 내민 돌
    mesh.block([c, sill - 0.07, depth + 0.02], [1.16, 0.15, 0.2], 0.03, 1.4)
  }

  // 창틀. 앞면에만 도드라진 테를 두른다
  for (const c of centers) {
    for (const side of [-1, 1]) {
      const steps = [sill, 2.2, spring, 3.5, 3.72, 3.9, apex + 0.12]
      for (let i = 0; i + 1 < steps.length; i++) {
        const [low, high] = [steps[i], steps[i + 1]]
        const inner = [windowHalf(low + 1e-6), windowHalf(Math.min(high, apex))]
        const outer = [windowHalf(low + 1e-6, 0.13), windowHalf(high, 0.13)]
        const z = depth + 0.085
        const at = (h: number, y: number, depthAt: number): Point => [c + side * h, y, depthAt]
        const top = Math.min(high, apex)
        const front = [
          at(inner[0], low, z),
          at(outer[0], low, z),
          at(outer[1], high, z),
          at(inner[1], top, z),
        ]
        const outside = [
          at(outer[0], low, z),
          at(outer[0], low, depth),
          at(outer[1], high, depth),
          at(outer[1], high, z),
        ]
        const inside = [
          at(inner[0], low, depth),
          at(inner[0], low, z),
          at(inner[1], top, z),
          at(inner[1], top, depth),
        ]
        mesh.asStone(stoneAt(c + side * (outer[0] + 0.05), (low + high) / 2), () => {
          for (const [points, tone] of [
            [front, 1.5],
            [outside, 1.3],
            [inside, 0.5],
          ] as const) {
            mesh.face(side > 0 ? points : [...points].reverse(), tone)
          }
        })
      }
    }
  }

  // 두꺼운 밑동과 두 끝의 버팀. 끝에 두면 이웃한 칸과 이어져 한 기둥이 된다
  for (const face of [1, -1]) {
    mesh.block([0, 0.24, face * (depth + 0.03)], [half * 2, 0.48, 0.16], 0.05, 0.95)
  }
  for (const end of [-1, 1]) {
    for (const y of [0.5, 1.5, 2.5]) {
      mesh.block([end * (half - 0.16), y, depth + 0.1], [0.3, 1, 0.24], 0.05, 1.3)
    }
    mesh.block([end * (half - 0.16), 3.35, depth + 0.06], [0.24, 0.8, 0.16], 0.05, 1.35)
  }

  // 발치의 잔해
  for (let i = 0; i < 12; i++) {
    const front = nextFloat(rng) < 0.7 ? 1 : -1
    mesh.rubble(
      rng,
      between(-half, half),
      front * (depth + between(0.12, 0.62)),
      between(0.12, 0.34),
      0.95,
    )
  }
}

/** 벽돌 한 칸의 속. 이웃한 칸이 사라지면 드러나는 옆면과 윗면까지 막는다 */
function wallCore(
  mesh: MeshBuilder,
  cell: { low: number; high: number; left: number; right: number },
): void {
  const { depth } = WALL
  const { sill, spring, apex, centers, half } = WINDOW
  const levels = [cell.low, cell.high]
  for (const y of [sill, spring]) if (y > cell.low && y < cell.high) levels.push(y)
  for (let i = 1; i < 6; i++) {
    const y = spring + (apex - spring) * Math.sin((i / 6) * (Math.PI / 2))
    if (y > cell.low && y < cell.high) levels.push(y)
  }
  levels.sort((a, b) => a - b)
  for (let i = 0; i + 1 < levels.length; i++) {
    const [low, high] = [levels[i], levels[i + 1]]
    const isOpen = low >= sill
    const cuts = isOpen ? [windowHalf(low + 1e-6), windowHalf(high)] : [0, 0]
    /** 창 사이에 남은 벽. 네 점은 왼쪽 아래에서 반시계 방향이다 */
    const spans: [number, number, number, number][] = []
    let from = [-WALL.half, -WALL.half]
    if (isOpen) {
      for (const c of centers) {
        spans.push([from[0], c - cuts[0], c - cuts[1], from[1]])
        from = [c + cuts[0], c + cuts[1]]
      }
    }
    spans.push([from[0], WALL.half, WALL.half, from[1]])
    for (const [a, b, c, d] of spans) {
      const outline: Flat[] = [
        [a, low],
        [b, low],
        [c, high],
        [d, high],
      ]
      const piece = clipAt(clipAt(outline, cell.left, 1), cell.right, -1)
      if (piece.length < 3) continue
      mesh.face(
        piece.map(([x, y]): Point => [x, y, depth]),
        MORTAR,
      )
      mesh.face(piece.map(([x, y]): Point => [x, y, -depth]).reverse(), MORTAR)
      piece.forEach(([x0, y0], k) => {
        const [x1, y1] = piece[(k + 1) % piece.length]
        // 같은 칸을 가로로 나눈 자리는 드러나지 않는다
        const isInner = y0 === y1 && y0 !== cell.low && y0 !== cell.high && y0 !== sill
        if (isInner || (y0 === y1 && y0 === 0)) return
        const isJamb = centers.some((at) => Math.abs((x0 + x1) / 2 - at) <= half + 0.01)
        const isSill = y0 === sill && y1 === sill
        if (isSill && !(isJamb && !isOpen)) return
        mesh.face(
          [
            [x0, y0, depth],
            [x0, y0, -depth],
            [x1, y1, -depth],
            [x1, y1, depth],
          ],
          isSill ? 0.8 : isJamb && isOpen ? 0.55 : CORE,
        )
      })
    }
  }
}

type Flat = readonly [x: number, y: number]
/** 볼록한 다각형에서 x = `at`의 한쪽만 남긴다. `keep`이 1이면 오른쪽이다 */
function clipAt(points: readonly Flat[], at: number, keep: 1 | -1): Flat[] {
  return points.flatMap((a, i): Flat[] => {
    const b = points[(i + 1) % points.length]
    const [da, db] = [keep * (a[0] - at), keep * (b[0] - at)]
    const kept = da >= 0 ? [a] : []
    if (da * db >= 0) return kept
    return [...kept, [at, a[1] + ((b[1] - a[1]) * da) / (da - db)]]
  })
}

/** [a, b]에서 창과 창틀이 차지하는 폭을 뺀 나머지 */
function outsideWindows(a: number, b: number, low: number, high: number): [number, number][] {
  let spans: [number, number][] = [[a, b]]
  for (const c of WINDOW.centers) {
    const hole = Math.max(windowHalf(low + 0.01, 0.12), windowHalf(high - 0.01, 0.12))
    if (hole === 0) continue
    spans = spans.flatMap(([l, r]): [number, number][] =>
      r <= c - hole || l >= c + hole
        ? [[l, r]]
        : [
            [l, Math.min(r, c - hole)],
            [Math.max(l, c + hole), r],
          ],
    )
  }
  return spans.filter(([l, r]) => r > l)
}

// ── 다발 기둥 0.9 × 4.0 × 0.9 ────────────────────────────────

function clusteredPillar(mesh: MeshBuilder, rng: RngState): void {
  const between = (min: number, max: number) => min + nextFloat(rng) * (max - min)
  const eighth = Math.PI / 8
  // 굵은 기둥 하나에 가는 기둥 넷
  mesh.column(
    [0, 0],
    8,
    [
      { y: 0.4, radius: 0.31 },
      { y: 3.4, radius: 0.3 },
    ],
    0.62,
    eighth,
  )
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2
    const at = [0.3 * Math.cos(angle), 0.3 * Math.sin(angle)] as const
    mesh.column(
      at,
      6,
      [
        { y: 0.4, radius: 0.135 },
        { y: 3.4, radius: 0.13 },
      ],
      1.3,
      angle,
    )
  }
  // 받침 두 단과 허리의 테
  mesh.column(
    [0, 0],
    8,
    [
      { y: 0, radius: 0.6 },
      { y: 0.26, radius: 0.6 },
      { y: 0.32, radius: 0.54 },
      { y: 0.42, radius: 0.54 },
      { y: 0.5, radius: 0.44 },
    ],
    1.1,
    eighth,
  )
  mesh.column(
    [0, 0],
    8,
    [
      { y: 1.84, radius: 0.4 },
      { y: 1.9, radius: 0.47 },
      { y: 2, radius: 0.47 },
      { y: 2.06, radius: 0.4 },
    ],
    1.3,
    eighth,
  )
  // 벌어진 기둥머리와 부서진 윗면
  mesh.column(
    [0, 0],
    8,
    [
      { y: 3.3, radius: 0.42 },
      { y: 3.55, radius: 0.58 },
      { y: 3.7, radius: 0.6 },
      { y: 3.76, radius: 0.55 },
    ],
    1.25,
    eighth,
  )
  for (let i = 0; i < 3; i++) {
    const angle = between(0, 2 * Math.PI)
    mesh.block(
      [0.2 * Math.cos(angle), 3.8, 0.2 * Math.sin(angle)],
      [between(0.35, 0.6), between(0.12, 0.36), between(0.3, 0.5)],
      0.05,
      between(0.9, 1.05),
      between(0, Math.PI),
    )
  }
  for (let i = 0; i < 7; i++) {
    const angle = between(0, 2 * Math.PI)
    const far = between(0.7, 1.15)
    mesh.rubble(rng, far * Math.cos(angle), far * Math.sin(angle), between(0.12, 0.3), 0.95)
  }
}

// ── 마당 둘레의 돌 무더기. 폭 2 m쯤이고 0.7 m를 넘지 않는다 ─────────────

function debris(mesh: MeshBuilder, rng: RngState): void {
  const between = (min: number, max: number) => min + nextFloat(rng) * (max - min)
  // 큰 토막 하나 둘레에 작은 조각을 흩는다. 크기가 고르면 자갈밭으로 보인다
  const size = [between(0.5, 0.8), between(0.4, 0.6), between(0.3, 0.45)] as const
  mesh.block(
    [between(-0.2, 0.2), size[1] * 0.38, between(-0.2, 0.2)],
    size,
    0.06,
    between(0.8, 1),
    between(0, Math.PI),
    [between(-0.3, 0.3), between(-0.3, 0.3)],
  )
  for (let i = 0; i < 6; i++) {
    const angle = i * 2.4 + between(-0.4, 0.4)
    const far = between(0.45, 1.15)
    mesh.rubble(rng, far * Math.cos(angle), far * Math.sin(angle), between(0.1, 0.34), 0.9)
  }
}

// ── 부하 장면의 채움 소품. 1 × 1 × 1에 맞춘다 ────────────────────────

function filler(mesh: MeshBuilder, rng: RngState): void {
  const between = (min: number, max: number) => min + nextFloat(rng) * (max - min)
  let y = 0
  for (const [tall, width] of [
    [0.38, 1],
    [0.34, 0.86],
    [0.28, 0.66],
  ]) {
    mesh.block([0, y + tall / 2, 0], [width, tall, width], 0.04, between(0.88, 1.08))
    y += tall
  }
  mesh.column(
    [0.38, 0.38],
    5,
    [
      { y: 0, radius: 0.12 },
      { y: 0.5, radius: 0.09 },
    ],
    1,
  )
}
