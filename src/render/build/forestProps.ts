// 숯막 숲의 소품(04의 9.2절 29~31번): 고사목, 숯가마, 장작 더미.
// 고사목은 한 화면에 수십 그루가 서므로 삼각형을 300개 안으로 둔다.
import { dress } from './dressing.ts'
import type { MeshBuilder, Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import { type Arch, archHeight, archStones, beam, box, lathe, type PondKit } from './pondKit.ts'

/** 숯이 된 나무의 밝기. 재 덮인 땅에 검은 세로줄을 긋는다 */
const CHAR = 0.5

interface Knot {
  x?: number
  z?: number
  y: number
  radius: number
  tone?: number
}

/** 세로 홈이 진 줄기. 다발 기둥처럼 골과 마루가 번갈아 선다. `knots`의 끝은 뾰족하게 모인다 */
function flutedTrunk(mesh: MeshBuilder, lobes: number, turn: number, knots: readonly Knot[]): void {
  const sides = 2 * lobes
  const at = ({ x = 0, z = 0, y, radius }: Knot, side: number): Point => {
    const angle = turn + (side / sides) * 2 * Math.PI
    const r = radius * (side % 2 === 0 ? 1 : 0.62)
    return [x + r * Math.cos(angle), y, z + r * Math.sin(angle)]
  }
  for (let i = 0; i + 1 < knots.length; i++) {
    const [low, high] = [knots[i], knots[i + 1]]
    for (let side = 0; side < sides; side++) {
      const quad =
        high.radius === 0
          ? [at(low, side), at(high, side), at(low, side + 1)]
          : [at(low, side), at(high, side), at(high, side + 1), at(low, side + 1)]
      mesh.face(quad, low.tone ?? CHAR)
    }
  }
}

/**
 * 고사목 0.6 × 6.0 × 0.6. 숯이 된 다발 기둥이고 끝이 창처럼 갈라졌다. 가지는 사람 키보다 높은 곳에만 있고
 * 가파르게 위로 뻗어 수직선을 거든다
 */
export const deadTree: Model = (kit, { width, height }) => {
  const r = width / 2
  const turn = kit.between(0, Math.PI)
  const wood = kit.of('iron')
  const lean = kit.between(0.04, 0.1)
  const way = kit.between(0, 2 * Math.PI)
  /** 줄기의 가운데. 위로 갈수록 조금 기운다 */
  const axis = (y: number) => {
    const t = (y / height) ** 2
    return { x: lean * t * Math.cos(way), z: lean * t * Math.sin(way) }
  }
  const knot = (y: number, radius: number, tone: number): Knot => ({ ...axis(y), y, radius, tone })
  flutedTrunk(wood, 5, turn, [
    knot(0, r * 1.04, 0.42),
    knot(0.42, r * 0.86, 0.5),
    knot(0.36 * height, r * 0.66, 0.56),
    knot(0.68 * height, r * 0.5, 0.62),
    knot(0.8 * height, r * 0.36, 0.72),
    { ...axis(height), y: height, radius: 0 },
  ])
  // 갈라진 끝
  for (let i = 0; i < 2; i++) {
    const angle = turn + 1.1 + i * kit.between(2.4, 3.4)
    const { x, z } = axis(0.7 * height)
    const out = (reach: number, y: number): Point => [
      x + reach * Math.cos(angle),
      y,
      z + reach * Math.sin(angle),
    ]
    const top = height * kit.between(0.84, 0.95)
    spike(wood, out(r * 0.3, 0.66 * height), out(r * 0.95, top), 0.075, 0.66)
  }
  for (let i = 0; i < 3; i++) {
    const angle = turn + i * 2.25 + kit.between(-0.3, 0.3)
    const low = height * (0.4 + 0.13 * i) + kit.between(-0.2, 0.2)
    const reach = kit.between(0.58, 0.8) * (1 - 0.14 * i)
    const base = axis(low)
    const at = (out: number, y: number): Point => [
      base.x + out * Math.cos(angle),
      y,
      base.z + out * Math.sin(angle),
    ]
    const elbow = at(0.72 * reach, low + 0.5)
    beam(kit, 'iron', at(0.06, low), elbow, [0.11, 0.1], 0, 0.6)
    spike(wood, elbow, at(reach, low + kit.between(1.25, 1.7)), 0.055, 0.72)
  }
}

/**
 * 재 밖으로 나온 타다 남은 덤불 0.8 × 1.2 × 0.8. 무릎보다 낮아 싸움과 예고를 가리지 않는다. 크기는 골풀의 것이고
 * 그 안에 낮게 선다
 */
export const charStubs: Model = (kit, { width }) => {
  const mesh = kit.of('iron')
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4 + kit.between(-0.3, 0.3)
    const away = (0.1 + 0.1 * i) * 0.5 * width
    const base: Point = [away * Math.cos(angle), -0.02, away * Math.sin(angle)]
    const tall = kit.between(0.16, 0.44) * (i % 3 === 0 ? 1.15 : 0.8)
    const out = kit.between(0.02, 0.16)
    const top: Point = [base[0] + out * Math.cos(angle), tall, base[2] + out * Math.sin(angle)]
    spike(mesh, base, top, kit.between(0.022, 0.04), 0.45)
  }
}

/** `from`에서 `to`로 가늘어지는 세모뿔. 삼각형 4개 */
function spike(mesh: MeshBuilder, from: Point, to: Point, radius: number, tone: number): void {
  const at = (i: number): Point => {
    const angle = (i / 4) * 2 * Math.PI
    return [from[0] + radius * Math.cos(angle), from[1], from[2] + radius * Math.sin(angle)]
  }
  for (let i = 0; i < 4; i++) mesh.face([at(i), to, at(i + 1)], tone)
}

/** 아궁이의 앞면이 놓인 자리(앞쪽 끝에서 잰 깊이, m)와 구멍 */
const MOUTH = { deep: 0.44, arch: { half: 0.5, spring: 0.62, rise: 0.78 } as Arch }

/**
 * 숯가마 4.0 × 3.2 × 4.0. 흙과 재를 덮은 봉긋한 가마에 통나무를 기대 눌렀다. 앞(+z)에 첨두 아궁이가 있고,
 * `lit`이면 바랜 불이 남아 있다
 */
export const charKiln: Model = (kit, { width, height, depth }, state) => {
  const isLit = state === 'lit'
  const r = width / 2
  const squash = depth / width
  const front = depth / 2 - MOUTH.deep
  const SIDES = 14
  /** 앞쪽은 평평하게 깎여 아궁이가 붙는다 */
  const at = (y: number, radius: number, side: number): Point => {
    const angle = ((side + 0.5) / SIDES) * 2 * Math.PI
    const z = squash * radius * Math.sin(angle)
    return [radius * Math.cos(angle), y, Math.min(z, front)]
  }
  const rings = [
    { y: 0, radius: r, tone: 0.62 },
    { y: 0.42, radius: r * 0.99, tone: 0.42 },
    { y: 0.5, radius: r * 0.95, tone: 0.78 },
    { y: 0.38 * height, radius: r * 0.88, tone: 0.86 },
    { y: 0.6 * height, radius: r * 0.7, tone: 0.92 },
    { y: 0.8 * height, radius: r * 0.44, tone: 0.8 },
    { y: 0.89 * height, radius: r * 0.27, tone: 0.42 },
    { y: height, radius: r * 0.2, tone: 0.2 },
  ]
  const earth = kit.of('stone')
  for (let i = 0; i + 1 < rings.length; i++) {
    const [low, high] = [rings[i], rings[i + 1]]
    for (let side = 0; side < SIDES; side++) {
      const quad = [
        at(low.y, low.radius, side),
        at(high.y, high.radius, side),
        at(high.y, high.radius, side + 1),
        at(low.y, low.radius, side + 1),
      ]
      earth.face(quad, low.tone * kit.between(0.9, 1.1))
    }
  }
  const last = rings[rings.length - 1]
  earth.face(
    Array.from({ length: SIDES }, (_, i) => at(last.y, last.radius, SIDES - 1 - i)),
    0.15,
  )
  // 덮개를 누르는 그은 통나무
  for (let i = 0; i < 7; i++) {
    const angle = -0.36 * Math.PI + (i / 6) * -1.28 * Math.PI + kit.between(-0.08, 0.08)
    const point = (away: number, y: number): Point => [
      away * r * Math.cos(angle),
      y,
      squash * away * r * Math.sin(angle),
    ]
    const [low, middle, high] = [
      point(0.99, 0.08),
      point(0.93, 0.4 * height),
      point(0.52, 0.8 * height),
    ]
    beam(kit, 'iron', low, middle, [0.15, 0.15], 0, 0.62)
    beam(kit, 'iron', middle, high, [0.15, 0.14], 0, 0.66)
  }
  porch(kit, front, isLit)
  kit.rubble(3, r - 0.1, squash * r - 0.1, 0.26)
}

/** 첨두 아궁이. 홍예 뒤의 판이 속이다. 불은 바닥에만 남아 위로 갈수록 검다 */
function porch(kit: PondKit, front: number, isLit: boolean): void {
  const { arch } = MOUTH
  const thick = 0.3
  const depth = MOUTH.deep - 0.02
  const z = front + depth / 2
  for (const side of [-1, 1]) {
    const x = side * (arch.half + thick / 2)
    kit.of('stone').block([x, arch.spring / 2, z], [thick, arch.spring, depth], 0.04, 1.02)
  }
  kit.at(
    ([x, y, back]) => [x, y, back + z],
    () => archStones(kit, arch, 3, thick, depth),
  )
  const inner = front + 0.02
  const slice = (low: number, high: number, mesh: MeshBuilder, tone: number) => {
    const half = (y: number) => {
      // 구멍의 높이가 y가 되는 x를 줄여 가며 찾는다
      let x = arch.half
      while (x > 0.01 && archHeight(arch, x) < y) x -= 0.02
      return Math.max(x, 0.01)
    }
    const [a, b] = [half(low), half(high)]
    mesh.face(
      [
        [-a, low, inner],
        [a, low, inner],
        [b, high, inner],
        [-b, high, inner],
      ],
      tone,
    )
  }
  const top = arch.spring + arch.rise
  if (!isLit) slice(0, arch.spring, kit.of('iron'), 0.12)
  else {
    // 바닥의 불빛이 위로 가며 검은 그을음에 먹힌다
    const glow = [0.5, 0.6, 0.42, 0.26, 0.13, 0.05]
    const step = arch.spring / glow.length
    for (const [i, tone] of glow.entries()) {
      slice(i * step, (i + 1) * step, kit.of('ember'), tone)
    }
    // 재 속의 숯덩이
    for (const [x, size] of [
      [-0.26, 0.2],
      [0.08, 0.24],
      [0.32, 0.16],
    ]) {
      box(kit.of('iron'), [x, size / 2, inner + 0.12], [size, size, 0.16], 0.3)
    }
  }
  slice(arch.spring, 0.6 * arch.spring + 0.4 * top, kit.of('iron'), 0.1)
  slice(0.6 * arch.spring + 0.4 * top, top, kit.of('iron'), 0.08)
}

/** 장작 더미 2.4 × 1.2 × 1.2. 끝이 탄 통나무를 세모로 쌓았다. 통나무는 x로 눕는다 */
export const logPile: Model = (kit, { width, height, depth }) => {
  // 나무를 패던 도끼를 맨 위에 눕히거나, 묶던 줄을 발치에 두거나, 비워 둔다
  if (kit.variant === 1)
    dress(kit, 'axe', [-0.1, height + 0.01, -0.06], { lean: Math.PI / 2, turn: 1.35, scale: 0.95 })
  if (kit.variant === 2)
    dress(kit, 'rope', [0.3 * width, 0.02, depth / 2 + 0.1], { turn: 1, scale: 0.9 })
  const r = height / (2 + 2 * Math.sqrt(3))
  const pitch = (depth - 2 * r) / 2
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 3 - layer; i++) {
      const isLong = i === 0
      const half = (width / 2) * (isLong ? 1 : kit.between(0.88, 0.98))
      const y = r + layer * r * Math.sqrt(3)
      const z = pitch * (i - (2 - layer) / 2)
      const tone = kit.between(0.72, 1.05)
      const burnt = half * kit.between(0.42, 0.8)
      kit.at(
        ([a, b, c]) => [b, y - a, z + c],
        () =>
          lathe(
            kit.of('wood'),
            8,
            [
              { y: -half, radius: r * 0.92, tone: 0.34 },
              { y: -burnt, radius: r, tone },
              { y: burnt, radius: r, tone: 0.34 },
              { y: half, radius: r * 0.92, tone: 0.5 },
            ],
            { caps: 'both', turn: Math.PI / 8 },
          ),
      )
    }
  }
}
