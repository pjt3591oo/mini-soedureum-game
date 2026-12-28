// 직업 고르기의 무대: 화덕 아가리가 뚫린 벽, 앞을 가로지르는 탕도, 모루, 매달린 식은 종.
// 카메라가 +z에서 낮게 본다. 그래서 앞을 보는 면만 정성 들여 만들고 뒤와 옆은 비운다.
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat } from '../../shared/rng.ts'
import type { Point } from '../build/meshBuilder.ts'
import { type Finish, PartBuilder, type PartMeshData } from '../build/partBuilder.ts'
import type { Rgb } from '../post/toneMap.ts'

/** 화덕 아가리의 가운데와 크기(m). 벽의 앞면은 `z`다 */
export const HEARTH = { x: 1.55, z: -3.3, half: 1.28, spring: 0.95, rise: 1.1, sill: 0.42 } as const
/** 바닥을 가로지르는 탕도. 쇳물이 흐른다 */
export const RUNNER = { z: 2.05, half: 0.2, y: 0.03 } as const
/** 종의 아가리 가운데 */
export const BELL = { x: -2.45, y: 0.98, z: -2.3, radius: 1.22, high: 1.62 } as const
export const ANVIL = { x: 0.16, z: -1.35 } as const

const STONE: Rgb = [0.105, 0.098, 0.092]
const PAVE: Rgb = [0.085, 0.083, 0.082]
const IRON: Rgb = [0.05, 0.05, 0.053]
const BRONZE: Rgb = [0.13, 0.092, 0.05]
const WOOD: Rgb = [0.09, 0.062, 0.04]

const stone = (color: Rgb): Finish => ({ color, rough: 0.86, smooth: 0.15 })
const iron = (rough = 0.44): Finish => ({ color: IRON, rough, edge: 2.4 })

type Spread = (low: number, high: number) => number
const spreadOf = (name: string): Spread => {
  const rng = createRng(hash('jobStage', name))
  return (low, high) => low + (high - low) * nextFloat(rng)
}

/** 무대의 움직이지 않는 것 모두. 한 번에 그린다 */
export function buildForge(): PartMeshData {
  const part = new PartBuilder('full')
  floor(part)
  wall(part)
  hearthRim(part)
  runner(part)
  posts(part)
  bell(part)
  return part.buildPart()
}

/** 그림자를 드리우는 것이라 따로 둔다 */
export function buildAnvil(): PartMeshData {
  const part = new PartBuilder('full')
  const between = spreadOf('anvil')
  part.at([ANVIL.x, 0, ANVIL.z], [0.22, 0, 0], () => {
    part.use({ color: WOOD, rough: 0.9, smooth: 0.4 })
    part.column(
      [0, 0],
      11,
      [
        { y: 0, radius: 0.36 },
        { y: 0.1, radius: 0.33 },
        { y: 0.46, radius: 0.31 },
        { y: 0.49, radius: 0.29 },
      ],
      1,
    )
    part.use(iron(0.5))
    for (const y of [0.13, 0.37]) {
      part.loft([
        { y, hx: 0.34, hz: 0.34, cut: 0.17 },
        { y: y + 0.05, hx: 0.34, hz: 0.34, cut: 0.17 },
      ])
    }
    part.use(iron(0.36))
    part.loft([
      { y: 0.48, hx: 0.27, hz: 0.17, cut: 0.05 },
      { y: 0.55, hx: 0.25, hz: 0.15, cut: 0.05 },
      { y: 0.61, hx: 0.13, hz: 0.09, cut: 0.03 },
      { y: 0.68, hx: 0.14, hz: 0.09, cut: 0.03 },
      { y: 0.75, hx: 0.34, hz: 0.13, cut: 0.03 },
      { y: 0.87, hx: 0.36, hz: 0.135, cut: 0.02 },
    ])
    // 뿔
    part.at([-0.32, 0.815, 0], [0, 0, 0], () => part.spike([0, 0, 0], [-0.4, 0.035, 0], 0.09, 8))
    // 위에 놓인 달군 쇠막대. 식어 가는 중이다
    part.use({ color: IRON, rough: 0.6, glow: 0.72 })
    part.block([0.1, 0.892, 0.0], [0.44, 0.045, 0.06], 0.012, 1, between(0.15, 0.2))
  })
  return part.buildPart()
}

/** 판석. 가운데는 닳아 낮고 줄눈이 깊다 */
function floor(part: PartBuilder): void {
  const between = spreadOf('floor')
  const rows = [-3.1, -2.45, -1.85, -1.2, -0.55, 0.1, 0.72, 1.36, 2.72, 3.4, 4.1, 4.85, 5.7]
  rows.forEach((z, row) => {
    const deep = 0.62
    for (let x = -7.4 + (row % 2) * 0.45; x < 7.4; ) {
      const wide = between(0.72, 1.35)
      part.use(stone(PAVE))
      part.block(
        [x + wide / 2, -0.09 + between(-0.012, 0.01), z],
        [wide - 0.028, 0.18, deep - 0.026],
        0.022,
        between(0.7, 1.12),
        between(-0.008, 0.008),
        [between(-0.008, 0.008), between(-0.006, 0.006)],
      )
      x += wide
    }
  })
}

/** 아가리의 안쪽인가 */
const isMouth = (x: number, y: number, room = 0): boolean => {
  const dx = Math.abs(x - HEARTH.x)
  if (dx > HEARTH.half + room) return false
  if (y < HEARTH.sill - 0.05) return false
  if (y < HEARTH.spring) return true
  return ((y - HEARTH.spring) / (HEARTH.rise + room)) ** 2 + (dx / (HEARTH.half + room)) ** 2 < 1
}

function wall(part: PartBuilder): void {
  const between = spreadOf('wall')
  const tall = 0.42
  for (let row = 0; row < 11; row++) {
    const y = tall * (row + 0.5)
    for (let x = -8.4 + (row % 2) * 0.4; x < 8.4; ) {
      const wide = between(0.6, 1.05)
      const middle = x + wide / 2
      x += wide
      // 틀의 돌이 덮는 만큼까지 비운다
      if (isMouth(middle, y, 0.3)) continue
      const near = Math.hypot((middle - HEARTH.x) * 0.8, y - 1.3)
      const soot = Math.min(1, 0.32 + 0.16 * near)
      part.use(stone(STONE))
      part.block(
        [middle, y, HEARTH.z - 0.4 + between(-0.035, 0.045)],
        [wide - 0.03, tall - 0.028, 0.8],
        0.035,
        between(0.72, 1.2) * soot,
        0,
        [between(-0.012, 0.012), between(-0.01, 0.01)],
      )
    }
  }
}

/** 아가리의 홍예돌과 쇠 테, 턱, 안의 잉걸 바닥 */
function hearthRim(part: PartBuilder): void {
  const between = spreadOf('rim')
  const { x, z, half, spring, rise, sill } = HEARTH
  part.use(stone(STONE))
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y = (i + 0.5) * (spring / 3)
      part.block(
        [x + side * (half + 0.24), y, z + 0.06],
        [0.52 - (i % 2) * 0.05, spring / 3 - 0.02, 0.62],
        0.05,
        between(0.6, 0.85),
      )
    }
  }
  const count = 13
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * (i + 0.5)) / count
    const key = i === (count - 1) / 2
    const reach = key ? 0.34 : 0.27
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    part.at(
      [x + (half + reach) * c, spring + (rise + reach) * s, z + (key ? 0.12 : 0.06)],
      // 바깥을 보게 눕힌다
      [0, Math.PI / 2 - angle, 0],
      () =>
        part.block(
          [0, 0, 0],
          [key ? 0.42 : 0.345, reach * 2, key ? 0.7 : 0.6],
          0.045,
          between(0.55, 0.85),
        ),
    )
  }
  // 턱. 쇠판을 덧댔다
  part.block([x, sill / 2, z + 0.12], [2 * half + 0.1, sill, 0.76], 0.05, 0.6)
  part.use(iron(0.5))
  part.block([x, sill + 0.02, z + 0.16], [2 * half + 0.3, 0.07, 0.8], 0.02, 1)
  for (let i = -3; i <= 3; i++) {
    part.block([x + i * 0.42, sill - 0.1, z + 0.55], [0.09, 0.22, 0.06], 0.02, 1.2)
  }
  // 아가리를 두른 쇠 테. 화면에서 불의 가장자리를 끊는다
  const ring = 26
  for (let i = 0; i < ring; i++) {
    const angle = (Math.PI * (i + 0.5)) / ring
    part.at(
      [x + (half - 0.005) * Math.cos(angle), spring + (rise - 0.005) * Math.sin(angle), z + 0.3],
      [0, Math.PI / 2 - angle, 0],
      () => part.block([0, 0, 0], [(Math.PI * half) / ring + 0.01, 0.07, 0.16], 0.015, 1),
    )
  }
  // 드리운 창살 넷. 안의 불을 갈라 윤곽을 만든다
  for (const dx of [-0.84, -0.3, 0.3, 0.84]) {
    const top = spring + rise * Math.sqrt(1 - (dx / half) ** 2)
    part.at([x + dx, top + 0.05, z + 0.22], [0, 0, 0], () => {
      part.loft([
        { y: -0.62 + Math.abs(dx) * 0.2, hx: 0.028, hz: 0.028 },
        { y: 0, hx: 0.034, hz: 0.034 },
      ])
      part.spike([0, -0.6 + Math.abs(dx) * 0.2, 0], [0, -0.76 + Math.abs(dx) * 0.2, 0], 0.045, 4)
    })
  }
  // 잉걸 더미
  for (let i = 0; i < 90; i++) {
    const at = between(-1, 1)
    const size = between(0.09, 0.2)
    part.use({ color: [0.02, 0.018, 0.017], rough: 0.95, glow: between(0.45, 1) })
    part.block(
      [
        x + at * (half - 0.08),
        sill + 0.06 + between(0, 0.2) * (1 - at * at),
        z + between(-0.5, 0.1),
      ],
      [size, size * 0.7, size],
      0.02,
      1,
      between(0, 3),
      [between(-0.5, 0.5), between(-0.5, 0.5)],
    )
  }
}

/** 탕도의 두 턱. 쇳물은 따로 그린다 */
function runner(part: PartBuilder): void {
  const between = spreadOf('runner')
  const { z, half } = RUNNER
  for (const side of [-1, 1]) {
    for (let x = -7.2; x < 7.2; x += 0.9) {
      part.use(iron(0.55))
      part.block(
        [
          x + 0.45,
          (side > 0 ? -0.055 : -0.005) + between(-0.006, 0.006),
          z + side * (half + 0.075),
        ],
        [0.885, 0.16, 0.15],
        0.03,
        between(0.8, 1.15),
      )
      if (Math.round(x / 0.9) % 2) continue
      part.block(
        [x + 0.45, side > 0 ? 0.02 : 0.07, z + side * (half + 0.085)],
        [0.075, 0.05, 0.075],
        0.02,
        1.5,
      )
    }
  }
}

/** 벽 앞의 기둥과 들보, 드리운 쇠사슬과 갈고리, 벽에 걸린 연장 */
function posts(part: PartBuilder): void {
  const between = spreadOf('posts')
  part.use({ color: WOOD, rough: 0.92, smooth: 0.2, edge: 1.4 })
  for (const x of [-4.7, 4.55]) {
    part.block([x, 2.4, -2.1], [0.42, 4.9, 0.42], 0.05, 0.9)
    part.at([x, 2.3, -2.1], [0, x < 0 ? -0.72 : 0.72, 0], () =>
      part.block([0, 0.9, 0], [0.2, 1.7, 0.24], 0.03, 0.8),
    )
    part.use(iron(0.5))
    for (const y of [0.35, 1.5]) part.block([x, y, -2.1], [0.48, 0.12, 0.48], 0.02, 1.1)
    part.use({ color: WOOD, rough: 0.92, smooth: 0.2, edge: 1.4 })
  }
  for (const [x, z, end] of [
    [3.55, -1.75, 1.95],
    [4.05, -0.7, 1.55],
    [-0.62, -2.5, 2.1],
    [-4.1, 0.1, 1.7],
  ]) {
    hanging(part, x, z, end, between(0, 1))
  }
  // 집게와 망치. 화덕 오른쪽 벽에 걸렸다
  part.use(iron(0.42))
  for (const [i, x] of [3.4, 3.72, 4.02].entries()) {
    part.at([x, 1.75, HEARTH.z + 0.1], [0, 0.03 * (i - 1), 0], () => {
      part.block([0, -0.35, 0], [0.04, 0.95, 0.04], 0.01, 1.4)
      if (i === 1) part.block([0, 0.16, 0.03], [0.26, 0.13, 0.13], 0.02, 1.6)
      else part.block([0.05, 0.13, 0], [0.12, 0.2, 0.05], 0.02, 1.4)
    })
  }
}

/** 위에서 드리운 쇠사슬과 끝의 갈고리 */
function hanging(part: PartBuilder, x: number, z: number, end: number, turn: number): void {
  part.use(iron(0.5))
  const long = 0.13
  let i = 0
  for (let y = end + 0.16; y < 4.4; y += long * 0.78) {
    part.at([x, y, z], [turn + (i % 2) * (Math.PI / 2), 0, 0], () => {
      for (const side of [-1, 1]) {
        part.block([side * 0.034, 0, 0], [0.018, long, 0.02], 0.005, 1.3)
        part.block([0, side * long * 0.45, 0], [0.07, 0.018, 0.02], 0.005, 1.4)
      }
    })
    i += 1
  }
  part.at([x, end, z], [turn, 0, 0], () => {
    for (let k = 0; k < 7; k++) {
      const angle = Math.PI * (0.15 + k * 0.22)
      part.at([0.075 * Math.cos(angle) - 0.0, -0.075 * Math.sin(angle), 0], [0, angle, 0], () =>
        part.block([0, 0, 0], [0.032, 0.062, 0.032], 0.006, 1.4),
      )
    }
    part.block([0, 0.09, 0], [0.03, 0.2, 0.03], 0.006, 1.4)
  })
}

/** 식은 종. 매끈한 옆선에 띠 셋과 용뉴, 벌어진 금 하나 */
function bell(part: PartBuilder): void {
  const { x, y, z, radius, high } = BELL
  // 아래에서 위로: 높이와 반경의 비율
  const line: readonly (readonly [number, number])[] = [
    [0, 1],
    [0.03, 1.01],
    [0.075, 0.96],
    [0.15, 0.86],
    [0.17, 0.875],
    [0.185, 0.875],
    [0.205, 0.83],
    [0.32, 0.735],
    [0.45, 0.665],
    [0.47, 0.685],
    [0.485, 0.685],
    [0.505, 0.65],
    [0.62, 0.61],
    [0.75, 0.575],
    [0.77, 0.595],
    [0.785, 0.595],
    [0.8, 0.56],
    [0.9, 0.5],
    [0.96, 0.4],
    [1, 0.22],
  ]
  const sides = 44
  part.use({ color: BRONZE, rough: 0.4, smooth: 0.92 })
  const at = (ring: number, i: number, inner = 0): Point => {
    const angle = (i / sides) * 2 * Math.PI
    const r = radius * line[ring][1] - inner
    return [x + r * Math.cos(angle), y + high * line[ring][0], z + r * Math.sin(angle)]
  }
  for (let ring = 0; ring + 1 < line.length; ring++) {
    for (let i = 0; i < sides; i++) {
      const tone = 0.92 + 0.12 * Math.sin(i * 2.7 + ring)
      part.face([at(ring, i), at(ring + 1, i), at(ring + 1, i + 1), at(ring, i + 1)], tone)
    }
  }
  // 입술의 두께와 어두운 속
  for (let i = 0; i < sides; i++) {
    part.use({ color: BRONZE, rough: 0.4, smooth: 0.3 })
    part.face([at(0, i, 0.13), at(0, i), at(0, i + 1), at(0, i + 1, 0.13)], 1.3)
    part.use({ color: IRON, rough: 0.9 })
    part.face([at(6, i, 0.13), at(0, i, 0.13), at(0, i + 1, 0.13), at(6, i + 1, 0.13)], 0.3)
  }
  part.use(iron(0.5))
  for (const side of [-1, 1]) {
    part.block([x + side * 0.16, y + high + 0.16, z], [0.1, 0.42, 0.14], 0.03, 1.2)
  }
  part.block([x, y + high + 0.38, z], [0.5, 0.1, 0.16], 0.03, 1.2)
  part.use({ color: WOOD, rough: 0.92, edge: 1.4 })
  part.block([x, y + high + 0.62, z], [5.6, 0.34, 0.36], 0.05, 0.9)
}
