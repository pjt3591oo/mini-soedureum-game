// 못골의 시설(04의 9.2절 14~21, 24번). 위에서 내려다보아 윤곽만으로 종류를 알고, 상태는 빛과 모양으로 읽힌다.
import { dress, shapeOf } from './dressing.ts'
import type { Point } from './meshBuilder.ts'
import {
  type Arch,
  archHeight,
  archRadius,
  archStones,
  beam,
  box,
  disc,
  type Flat,
  lathe,
  leaned,
  type Material,
  type PondKit,
  prism,
  type Ring,
  shift,
  turned,
} from './pondKit.ts'

export interface Size {
  /** x, y, z로 뻗는 크기(m) */
  width: number
  height: number
  depth: number
}
export type Model = (kit: PondKit, size: Size, state: string) => void

const EIGHTH = Math.PI / 8

/** 켜켜이 쌓은 설주. 받침까지 폭 `width`, 깊이 `depth` 안에 든다 */
function jamb(kit: PondKit, x: number, top: number, width: number, depth: number): void {
  const stone = kit.of('stone')
  stone.block([x, 0.21, 0], [width, 0.42, depth], 0.06, 1.05)
  const rows = Math.max(2, Math.round((top - 0.42) / 0.5))
  const tall = (top - 0.42) / rows
  for (let i = 0; i < rows; i++) {
    stone.block(
      [x, 0.42 + (i + 0.5) * tall, 0],
      [width - 0.07, tall - 0.025, depth - 0.12 + kit.between(-0.04, 0.04)],
      0.045,
      kit.between(0.86, 1.14),
    )
  }
}

// ── 첨두문. 식은 쇠문과 쐐기문 ──────────────────────────────────

/** 문틀의 폭에서 설주를 뺀 구멍 */
export function gateArch({ width, height }: Pick<Size, 'width' | 'height'>): Arch {
  const crown = 0.1 * height
  const spring = 0.3 * height
  return { half: width / 2 - gateJamb(width), spring, rise: height - crown - spring }
}
/** 설주 하나의 폭(m). 문이 열려도 이만큼은 막혀야 한다 */
export const gateJamb = (width: number) => 0.11 * width

/** 문짝 두께(m)와, 다 열렸을 때 돌아간 각 */
const LEAF = { thick: 0.16, open: (94 * Math.PI) / 180 }

/** 두 문짝의 경첩 자리와 방향. `gateLeaf` 메시 하나를 두 번 놓는다. `open`은 0~1이다 */
export function gateLeafPoses(width: number, open: number) {
  const { half } = gateArch({ width, height: 5 })
  const swing = LEAF.open * open
  // 오른쪽 문짝은 왼쪽을 반 바퀴 돌린 것이다. 앞뒤가 같은 모양이라 뒤집은 메시가 필요 없다
  return [
    { x: -half, z: 0, turn: -swing },
    { x: half, z: 0, turn: Math.PI + swing },
  ] as const
}

export const gateFrame: Model = (kit, size) => {
  const { width, depth } = size
  const arch = gateArch(size)
  const wide = gateJamb(width)
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - wide / 2)
    jamb(kit, x, arch.spring, wide, depth)
    // 설주 앞뒤에 덧댄 가는 기둥. 첨두의 어깨까지 선이 이어진다
    for (const face of [-1, 1]) {
      lathe(
        kit.of('stone'),
        6,
        [
          { y: 0.42, radius: 0.12 },
          { y: arch.spring - 0.16, radius: 0.11, tone: 1.1 },
          { y: arch.spring - 0.04, radius: 0.19, tone: 1.15 },
          { y: arch.spring + 0.12, radius: 0.19 },
        ],
        { x: side * (arch.half + 0.14), z: face * (depth / 2 - 0.12), tone: 1.28 },
      )
    }
    // 문짝을 문 경첩 돌
    for (const y of [0.7, arch.spring - 0.35]) {
      box(kit.of('iron'), [side * (arch.half + 0.02), y, 0], [0.16, 0.24, 0.34], 1.2)
    }
  }
  archStones(kit, arch, 5, 0.1 * size.height, depth)
  // 문턱. 닫힌 문 밑으로 빛이 새지 않는다
  kit.of('stone').block([0, 0.03, 0], [2 * arch.half, 0.1, 0.5], 0.03, 0.8)
  kit.rubble(5, width / 2, depth / 2)
}

/** 쇠문에 번진 열과 그 반경(m). 두드리는 자리에서 번져 나가고 멀수록 한 단씩 식는다 */
const HEAT_STATES = ['cold', 'warm', 'hot', 'bright']
const HEAT_REACH = [0, 0.95, 1.6, 2.4]
/** 두드리는 자리의 높이(m) */
const BOSS = 1.42

/** 쐐기문의 상태마다 채워진 쐐기 자리의 수 */
const WEDGES_IN = { cold: 0, one: 1, two: 2, three: 3, open: 3 } as const

/** 왼쪽 문짝. 경첩이 x = 0이고 +x 끝이 가운데 이음새다 */
const gateLeaf =
  (isWedge: boolean): Model =>
  (kit, size, state) => {
    const arch = gateArch(size)
    const { half } = arch
    const iron = kit.of('iron')
    const t = LEAF.thick / 2
    const topAt = (x: number) => archHeight(arch, half - x) - 0.03
    const heat = Math.max(HEAT_STATES.indexOf(state), 0)
    const reach = HEAT_REACH[heat]
    const hottest = `heat${Math.max(heat - 1, 0)}` as Material

    const curve = Array.from({ length: 8 }, (_, i): Flat => {
      const x = half * (1 - i / 7)
      return [x, topAt(x)]
    })
    prism(iron, [[0, 0.06], [half, 0.06], ...curve], -t, t, 0.62, 0.9)

    for (const face of [1, -1]) {
      const place = turned(face > 0 ? 0 : Math.PI, face > 0 ? 0 : half, 0, 0)
      kit.at(place, () => {
        /** 앞뒤 어느 면에서도 이음새에서 잰다 */
        const from = (away: number) => (face > 0 ? half - away : away)
        const top = (away: number) => topAt(half - away)
        // 세로 살. 가운데 선이 꼭짓점까지 간다
        const ribs = [0.07, half * 0.36, half * 0.68, half - 0.08]
        ribs.forEach((away, i) => {
          const high = top(away + (i === 0 ? 0.06 : 0.07)) - 0.02
          const wide = i === 0 ? 0.14 : 0.13
          box(
            iron,
            [from(away), (high + 0.1) / 2, t + 0.035],
            [wide, high - 0.1, 0.09],
            i === 0 ? 1.7 : 1.15,
          )
        })
        /** 달궈진 겉면. 점마다 두드린 자리에서 먼 만큼 어두워 열이 번져 나간 것으로 보인다 */
        const hot = (a: number, b: number, low: number, high: number, z: number) => {
          const awayFrom = (away: number, y: number) => Math.hypot(away, y - BOSS) / reach
          const middle = awayFrom((a + b) / 2, (low + high) / 2)
          if (heat === 0 || middle >= 1) return
          const level = Math.max(heat - 1 - Math.floor(middle * heat), 0)
          const [near, far] = face > 0 ? [b, a] : [a, b]
          const corners = [
            [near, low],
            [far, low],
            [far, high],
            [near, high],
          ]
          for (const triangle of [
            [0, 1, 2],
            [0, 2, 3],
          ]) {
            kit.of(`heat${level}` as Material).soft(
              triangle.map((k): Point => [from(corners[k][0]), corners[k][1], z]),
              triangle.map((): Point => [0, 0, 1]),
              triangle.map((k) => {
                const [away, y] = corners[k]
                return Math.max(1.05 - awayFrom(away, y), 0.02)
              }),
            )
          }
        }
        // 가운데 선은 토막마다 식는다
        for (let y = 0.12; y + 0.24 < top(0.14); y += 0.24) hot(0, 0.14, y, y + 0.24, t + 0.082)
        // 가로띠와 그 사이의 판. 열은 판을 타고 번진다
        const bands = [0.2, 0.95, 1.7, 2.45, 3.2]
        bands.forEach((y, row) => {
          const long = Array.from({ length: 24 }, (_, i) => (half * (24 - i)) / 24).find(
            (away) => top(away) > y + 0.16,
          )
          if (!long) return
          iron.block([from(long / 2), y, t + 0.05], [long - 0.02, 0.19, 0.12], 0.03, 1.02)
          for (let i = 0; i < 3; i++) {
            const [a, b] = [ribs[i] + 0.07, ribs[i + 1] - 0.065]
            const high = Math.min(bands[row + 1] ?? 9, top(b) + 0.05) - 0.12
            if (high - y < 0.3) continue
            box(
              iron,
              [from((a + b) / 2), (y + 0.12 + high) / 2, t + 0.012],
              [b - a - 0.03, high - y - 0.16, 0.024],
              0.86,
            )
            const middle = (y + 0.12 + high) / 2
            hot(a + 0.015, b - 0.015, y + 0.14, middle, t + 0.027)
            hot(a + 0.015, b - 0.015, middle, high - 0.02, t + 0.027)
          }
          // 못머리
          for (const away of [ribs[1], ribs[2]]) {
            if (away > long - 0.1) continue
            box(iron, [from(away), y, t + 0.12], [0.12, 0.12, 0.07], 1.75)
          }
        })
        const edge = from(0)
        const inward = face > 0 ? -1 : 1
        /** 이음새에 붙은 반쪽 무늬. 두 문짝이 닫히면 하나가 된다 */
        const half2 = (points: readonly Flat[], out: number, into: Material, tone: number) => {
          const outline = points.map(([away, y]): Flat => [edge + inward * away, y])
          prism(kit.of(into), face > 0 ? outline : outline.reverse(), t, t + out, tone, tone * 1.3)
        }
        if (isWedge) {
          // 받침 자리와 같은 쐐기 자리 셋이 이음새에 있다. 위가 넓다. 앞마당에 박은 수만큼 아래부터 찬다
          for (const [i, y] of [0.55, 1.5, 2.45].entries()) {
            const isFilled = i < WEDGES_IN[state as keyof typeof WEDGES_IN]
            half2(
              [
                [0, y],
                [0, y + 0.72],
                [0.4, y + 0.72],
                [0.2, y],
              ],
              0.2,
              'bronze',
              1.15,
            )
            half2(
              [
                [0, y + 0.12],
                [0, y + 0.6],
                [0.26, y + 0.6],
                [0.13, y + 0.12],
              ],
              isFilled ? 0.34 : 0.23,
              isFilled ? 'brass' : 'iron',
              isFilled ? 0.6 : 0.3,
            )
          }
        } else {
          // 두드리는 자리. 닳아서 밝은 둥근 쇠판이 문의 한가운데에 있다
          const boss = (r: number) =>
            Array.from({ length: 5 }, (_, i): Flat => {
              const angle = (i / 4) * Math.PI
              return [r * Math.sin(angle), BOSS + r * Math.cos(angle)]
            })
          half2(boss(0.62), 0.16, 'iron', 1.1)
          half2(boss(0.44), 0.24, heat > 0 ? hottest : 'iron', heat > 0 ? 1 : 2.1)
        }
      })
    }
  }

export const coldLeaf = gateLeaf(false)
export const wedgeLeaf = gateLeaf(true)

/** 문틀과 두 문짝을 한 메시로 묶은 것. 상태가 `open`이면 뒤(−z)로 열려 있다 */
const wholeGate =
  (leaf: Model): Model =>
  (kit, size, state) => {
    gateFrame(kit, size, state)
    for (const { x, z, turn } of gateLeafPoses(size.width, state === 'open' ? 1 : 0)) {
      kit.at(turned(turn, x, 0, z), () => leaf(kit, size, state))
    }
  }
export const coldGate = wholeGate(coldLeaf)
export const wedgeGate = wholeGate(wedgeLeaf)

/** 첨두문보다 넓은 길을 막을 때 양옆에 세우는 창살의 자리. x는 문의 가운데에서 잰다 */
export function gateSidePanels(total: number, gate = 5) {
  const width = (total - gate) / 2
  if (width <= 0) return []
  const x = gate / 2 + width / 2
  return [
    { x: -x, width },
    { x, width },
  ]
}

/** 문 옆 창살 2.5 × 3.2 × 0.4. 열리면 살이 문턱 속으로 내려가 끝만 남고 길이 트인다 */
export const gateGrille: Model = (kit, { width, height, depth }, state) => {
  const iron = kit.of('iron')
  const isOpen = state === 'open'
  kit.of('stone').block([0, 0.04, 0], [width, 0.08, depth], 0.025, 1)
  const count = Math.max(2, Math.round(width / 0.34))
  for (let i = 0; i < count; i++) {
    const x = -width / 2 + ((i + 0.5) * width) / count
    // 가운데 살이 높아 문의 첨두와 어울린다
    const full = i % 2 === 0 ? height : height - 0.28
    const top = isOpen ? 0.13 : full
    if (!isOpen) box(iron, [x, (top - 0.3) / 2, 0], [0.09, top - 0.3, 0.09], 1.25)
    lathe(
      iron,
      4,
      [
        { y: isOpen ? 0.06 : top - 0.32, radius: 0.1, tone: 1.6 },
        { y: top, radius: 0 },
      ],
      { x, turn: Math.PI / 4 },
    )
  }
  if (isOpen) return
  for (const y of [0.4, 0.55 * height, height - 0.55]) {
    iron.block([0, y, 0], [width, 0.13, 0.15], 0.03, 1.2)
  }
}

// ── 쐐기 0.9 × 1.6 × 0.6 ─────────────────────────────────────

/** 쐐기문 앞 받침 자리와 거기에 끼운 쐐기. `socket`은 빈 구멍, `driven`은 다 박힌 것이다 */
export const wedge: Model = (kit, { width: w, height: h, depth: d }, state) => {
  const stone = kit.of('stone')
  const iron = kit.of('iron')
  // 구멍을 두른 테. 땅은 팔 수 없으므로 안을 검게 칠해 깊이로 보이게 한다
  const [outX, outZ] = [w / 2 + 0.24, d / 2 + 0.24]
  for (const side of [-1, 1]) {
    stone.block([0, 0.07, side * (outZ - 0.12)], [2 * outX, 0.14, 0.24], 0.04, 1.25)
    stone.block([side * (outX - 0.12), 0.07, 0], [0.24, 0.14, 2 * outZ - 0.48], 0.04, 1.15)
  }
  box(iron, [0, 0.02, 0], [2 * outX - 0.46, 0.04, 2 * outZ - 0.46], 0.08)
  // 네 귀의 청동 못이 쐐기문의 청동 자리와 짝을 이룬다
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      box(kit.of('bronze'), [x * (outX - 0.12), 0.15, z * (outZ - 0.12)], [0.14, 0.05, 0.14], 1.5)
    }
  }
  if (state === 'socket') return
  const sunk = state === 'driven' ? 0.72 * h : 0
  const heat = HEAT_STATES.indexOf(state)
  /** 높이 `y`에서의 반폭과 반깊이. 위가 넓다 */
  const at = (y: number, i: number, k: number): Point => {
    const t = y / h
    return [i * w * (0.2 + 0.26 * t), y - sunk, k * d * (0.22 + 0.24 * t)]
  }
  const slab = (material: Material, low: number, high: number, tone: number) => {
    const mesh = kit.of(material)
    const corners = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ]
    corners.forEach(([i, k], n) => {
      const [ni, nk] = corners[(n + 1) % 4]
      mesh.face([at(low, i, k), at(low, ni, nk), at(high, ni, nk), at(high, i, k)], tone)
    })
  }
  // 열은 두드리는 머리에서 아래로 번진다
  const neck = h - 0.24
  const cuts = [0, 0.3 * h, 0.58 * h, neck]
  for (let i = 0; i < 3; i++) {
    const level = heat - (3 - i)
    if (cuts[i + 1] <= sunk) continue
    slab(
      level >= 0 ? (`heat${level}` as Material) : 'iron',
      cuts[i],
      cuts[i + 1],
      level >= 0 ? 0.8 : 1,
    )
  }
  const top = heat > 0 ? (`heat${heat - 1}` as Material) : 'iron'
  iron.block([0, h - 0.13 - sunk, 0], [w, 0.24, d], 0.05, 1.3)
  box(kit.of(top), [0, h - 0.01 - sunk, 0], [w - 0.16, 0.02, d - 0.16], heat > 0 ? 0.9 : 2)
}

// ── 곁종 틀 1.8 × 3.4 × 0.8 ─────────────────────────────────

export const sideBellFrame: Model = (kit, { width, height, depth }) => {
  // 종지기가 두고 간 줄과 물통. 설주의 발치라 밟는 길을 비켜 있다
  dress(kit, 'ropeLoose', [width / 2 + 0.02, 0, depth / 2 + 0.1], { turn: 0.7, scale: 0.62 })
  dress(kit, 'bucket', [-width / 2 - 0.06, 0, depth / 2 + 0.12], { turn: 0.4, scale: 1.05 })
  const stone = kit.of('stone')
  const iron = kit.of('iron')
  const wide = 0.28
  // 충돌체는 두 설주만 막는다(sim/world/collide.ts). 구멍의 반폭을 거기에 맞춘다
  const arch: Arch = { half: width / 2 - wide, spring: 0.55 * height, rise: 0.3 * height }
  for (const side of [-1, 1]) jamb(kit, side * (width / 2 - wide / 2), arch.spring, wide, depth)
  archStones(kit, arch, 3, wide, depth * 0.74)
  const top =
    arch.spring + Math.sqrt((archRadius(arch) + wide) ** 2 - (archRadius(arch) - arch.half) ** 2)
  // 꼭대기의 쇠 침. 멀리서 문틀과 갈린다
  lathe(
    iron,
    4,
    [
      { y: top - 0.1, radius: 0.13 },
      { y: top + 0.04, radius: 0.13, tone: 1.4 },
      { y: height, radius: 0 },
    ],
    { tone: 1.3 },
  )
  const yoke = 0.715 * height
  iron.block([0, yoke, 0], [2 * arch.half + 0.12, 0.15, 0.18], 0.035, 1.15)
  iron.block([0, yoke - 0.13, 0], [0.16, 0.18, 0.16], 0.03, 1.3)

  // 종. 입이 아래다. 닦인 띠 둘은 구역에 불이 들어오면 황동빛으로 드러난다
  const mouth = yoke - 1.12
  const at = (t: number, r: number, tone = 1): Ring => ({
    y: mouth + 0.9 * t,
    radius: 0.44 * r,
    tone,
  })
  const parts: [Material, Ring[]][] = [
    ['polished', [at(0, 1), at(0.1, 1.01)]],
    ['bronze', [at(0.1, 1.01), at(0.1, 0.98, 1.2), at(0.28, 0.8), at(0.28, 0.84)]],
    ['polished', [at(0.28, 0.84), at(0.5, 0.75)]],
    [
      'bronze',
      [at(0.5, 0.75), at(0.5, 0.71, 1), at(0.8, 0.6, 1.2), at(0.93, 0.48, 0.95), at(1, 0.2, 0.9)],
    ],
  ]
  for (const [material, rings] of parts) lathe(kit.of(material), 12, rings, { caps: 'none' })
  lathe(kit.of('bronze'), 12, [at(1, 0.2)], {})
  lathe(kit.of('bronze'), 12, [at(0, 0.93, 0.3), at(0.9, 0.42, 0.2)], {
    inward: true,
    caps: 'none',
  })
  lathe(
    iron,
    6,
    [
      { y: mouth - 0.1, radius: 0.07 },
      { y: mouth, radius: 0.1, tone: 1.3 },
      { y: mouth + 0.12, radius: 0.05 },
    ],
    { caps: 'both' },
  )
  // 두 설주를 잇는 낮은 단
  stone.block([0, 0.07, 0], [2 * arch.half, 0.14, depth * 0.8], 0.04, 0.9)
  kit.rubble(4, width / 2, depth / 2, 0.2)
}

// ── 가로등 0.5 × 3.2 × 0.5 ──────────────────────────────────

export const lamp: Model = (kit, { width, height, depth }) => {
  const iron = kit.of('iron')
  const r = Math.min(width, depth) / 2
  kit.of('stone').block([0, 0.13, 0], [2 * r, 0.26, 2 * r], 0.05, 1.1)
  // 등롱은 아래가 넓다. 창이 위로 누워 내려다보는 카메라에 보인다
  const foot = height - 1.12
  lathe(iron, 6, [
    { y: 0.26, radius: 0.13, tone: 1.2 },
    { y: 0.42, radius: 0.075 },
    { y: foot * 0.55, radius: 0.07, tone: 1.3 },
    { y: foot * 0.55 + 0.06, radius: 0.12, tone: 1.4 },
    { y: foot * 0.55 + 0.14, radius: 0.12, tone: 1.2 },
    { y: foot * 0.55 + 0.2, radius: 0.065 },
    { y: foot - 0.1, radius: 0.065, tone: 1.2 },
    { y: foot, radius: r * 1.2, tone: 1.4 },
    { y: foot + 0.08, radius: r * 1.36 },
  ])
  const [low, high] = [foot + 0.08, foot + 0.62]
  const corner = (y: number, grow = 0) => r * (0.94 - (0.42 * (y - low)) / (high - low)) + grow
  const quarter = Math.PI / 4
  lathe(
    kit.of('pane'),
    4,
    [
      { y: low, radius: corner(low) * Math.SQRT2 },
      { y: high, radius: corner(high) * Math.SQRT2 },
    ],
    { turn: quarter, caps: 'none' },
  )
  for (const [i, k] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const edge = (y: number): Point => [i * corner(y, 0.005), y, k * corner(y, 0.005)]
    beam(kit, 'iron', edge(low), edge(high), [0.06, 0.06], 0, 1.4)
  }
  lathe(
    iron,
    4,
    [
      { y: high, radius: corner(high, 0.05) * Math.SQRT2, tone: 1.5 },
      { y: high + 0.06, radius: corner(high, 0.05) * Math.SQRT2 },
      { y: height, radius: 0 },
    ],
    { turn: quarter, tone: 1.1 },
  )
}

// ── 담금통 1.8 × 1.0 × 1.8 ──────────────────────────────────

/** 상태는 담긴 매질이고, `empty`면 다시 차기를 기다리는 빈 통이다 */
export const quenchVat: Model = (kit, { width, height, depth }, state) => {
  const r = width / 2
  const squash = depth / width
  const wood = kit.of('wood')
  const iron = kit.of('iron')
  // 널을 이은 통. 널마다 밝기를 달리해 이음이 보인다
  for (let i = 0; i < 8; i++) {
    const angle = (i + 0.5) * 2 * EIGHTH
    const next = angle + 2 * EIGHTH
    const at = (a: number, y: number, k: number): Point => [
      k * r * Math.cos(a),
      y,
      k * r * squash * Math.sin(a),
    ]
    const middle = (angle + next) / 2
    const flat = Math.cos(EIGHTH)
    for (const [a, b] of [
      [angle, middle],
      [middle, next],
    ]) {
      const [ka, kb] = [a === middle ? flat : 1, b === middle ? flat : 1]
      wood.face(
        [
          at(a, 0, 0.97 * ka),
          at(a, height - 0.08, 0.95 * ka),
          at(b, height - 0.08, 0.95 * kb),
          at(b, 0, 0.97 * kb),
        ],
        kit.between(0.78, 1.2),
      )
    }
  }
  const options = { turn: EIGHTH, squash, caps: 'none' } as const
  for (const y of [0.2, 0.62]) {
    lathe(
      iron,
      8,
      [
        { y: y * height, radius: 0.93 * r, tone: 1.5 },
        { y: y * height + 0.005, radius: 0.99 * r },
        { y: y * height + 0.13, radius: 0.99 * r, tone: 1.6 },
        { y: y * height + 0.135, radius: 0.93 * r },
      ],
      options,
    )
  }
  // 두툼한 테. 위에서 여덟모의 고리로 보인다
  lathe(
    iron,
    8,
    [
      { y: height - 0.14, radius: 0.95 * r, tone: 1.2 },
      { y: height - 0.12, radius: r, tone: 1.2 },
      { y: height - 0.03, radius: r, tone: 1.7 },
      { y: height, radius: 0.96 * r, tone: 1.35 },
      { y: height, radius: 0.8 * r },
    ],
    options,
  )
  const isEmpty = state === 'empty'
  const level = isEmpty ? 0.12 * height : 0.84 * height
  lathe(
    wood,
    8,
    [
      { y: level, radius: 0.8 * r, tone: 0.45 },
      { y: height, radius: 0.8 * r },
    ],
    { ...options, inward: true },
  )
  if (isEmpty) disc(wood, level, 0.8 * r, squash, 0.3)
  else if (state === 'ash') {
    disc(kit.of('ash'), level, 0.8 * r, squash, 0.55)
    lathe(
      kit.of('ash'),
      8,
      [
        { y: level, radius: 0.66 * r, tone: 0.65 },
        { y: level + 0.09, radius: 0.36 * r, tone: 0.75 },
        { y: level + 0.12, radius: 0 },
      ],
      { ...options, turn: 0 },
    )
  } else {
    const liquid = kit.of(state === 'water' ? 'water' : 'oil')
    disc(liquid, level, 0.8 * r, squash, 0.26)
    // 겉면에 비친 하늘. 가장자리로 풀려 사라져야 종이가 아니라 광택으로 보인다
    const sheen = (x: number, z: number, long: number, wide: number, tone: number) => {
      const at = (i: number): Point => {
        const angle = (i * Math.PI) / 5
        const [u, v] = [long * Math.cos(angle), wide * Math.sin(angle)]
        return [(x + 0.86 * u + 0.5 * v) * r, level + 0.004, (z + 0.5 * u - 0.86 * v) * r * squash]
      }
      const up: Point = [0, 1, 0]
      for (let i = 0; i < 10; i++) {
        liquid.soft(
          [[x * r, level + 0.004, z * r * squash], at(i), at(i + 1)],
          [up, up, up],
          [tone, 0.26, 0.26],
        )
      }
    }
    sheen(-0.08, 0.22, 0.5, 0.26, 1.1)
    sheen(0.3, -0.26, 0.3, 0.12, 0.8)
  }
  // 테에 걸쳐 둔 집게. 담그는 통임을 알린다
  beam(
    kit,
    'iron',
    [0.6 * r, height + 0.01, 0.84 * r * squash],
    [0.1 * r, height * 0.78, -0.1 * r],
    [0.07, 0.08],
    0,
    1.5,
  )
}

// ── 모루 1.6 × 1.0 × 0.8 ────────────────────────────────────

export const anvil: Model = (kit, { width, height, depth }) => {
  const stone = kit.of('stone')
  const [w, h, d] = [width, height, depth]
  // 받침은 네 면에 첨두 홈이 난 돌이다
  stone.block([0.06 * w, 0.21 * h, 0], [0.8 * w, 0.42 * h, d], 0.06, 0.95)
  for (const face of [1, -1]) {
    kit.at(turned(face > 0 ? 0 : Math.PI, face > 0 ? 0 : 0.12 * w), () => {
      const x = 0.06 * w
      const lancet: Flat[] = [
        [x - 0.16 * w, 0.02],
        [x + 0.16 * w, 0.02],
        [x + 0.16 * w, 0.18 * h],
        [x + 0.09 * w, 0.28 * h],
        [x, 0.35 * h],
        [x - 0.09 * w, 0.28 * h],
        [x - 0.16 * w, 0.18 * h],
      ]
      prism(stone, lancet, d / 2 - 0.02, d / 2 + 0.004, 0.32)
    })
  }
  // 쇠는 구운 소품이다. 받침 위에 뿔을 -x로 두고 앉힌다
  kit.at(
    ([x, y, z]) => [x * (w / 1.6), y * h, z * (d / 0.8)],
    () => dress(kit, 'anvil', ANVIL_IRON.at, { turn: Math.PI, scale: ANVIL_IRON.scale }),
  )
}

/** 1.6 × 1.0 × 0.8 받침에 앉은 쇠의 자리와 크기 */
const ANVIL_IRON = { at: [0.085, 0.415, 0], scale: [1.44, 1.04, 1.75] } as const

/** 위의 쇠를 이루는 삼각형의 꼭짓점. 달아오른 모루의 껍데기가 그대로 겹친다(vfx/greatBellows.ts) */
export function anvilIron(): Point[] {
  const { at, scale } = ANVIL_IRON
  return shapeOf('anvil').faces.flatMap(({ points }) =>
    points.map(
      ([x, y, z]): Point => [at[0] - x * scale[0], at[1] + y * scale[1], at[2] - z * scale[2]],
    ),
  )
}

// ── 화로 0.8 × 1.1 × 0.8 ────────────────────────────────────

export const brazier: Model = (kit, { width, height, depth }) => {
  const r = width / 2
  const squash = depth / width
  const iron = kit.of('iron')
  const rim = 0.64 * height
  for (let i = 0; i < 3; i++) {
    const angle = Math.PI / 2 + (i * 2 * Math.PI) / 3
    const foot = (k: number, y: number): Point => [
      k * r * Math.cos(angle),
      y,
      k * r * squash * Math.sin(angle),
    ]
    beam(kit, 'iron', foot(0.88, 0.02), foot(0.5, 0.52 * height), [0.09, 0.09], 0, 1.3)
  }
  const options = { turn: EIGHTH, squash, caps: 'none' } as const
  lathe(
    iron,
    8,
    [
      { y: 0.4 * height, radius: 0.3 * r, tone: 0.7 },
      { y: 0.52 * height, radius: 0.72 * r },
      { y: rim - 0.07, radius: 0.94 * r, tone: 1.5 },
      { y: rim - 0.06, radius: r, tone: 1.3 },
      { y: rim, radius: r, tone: 1.8 },
      { y: rim, radius: 0.84 * r },
    ],
    options,
  )
  lathe(
    iron,
    8,
    [
      { y: rim - 0.12, radius: 0.8 * r, tone: 0.8 },
      { y: rim, radius: 0.84 * r },
    ],
    { ...options, inward: true },
  )
  lathe(
    kit.of('ember'),
    8,
    [
      { y: rim - 0.09, radius: 0.82 * r, tone: 0.2 },
      { y: rim, radius: 0.5 * r, tone: 0.3 },
      { y: rim + 0.05, radius: 0 },
    ],
    options,
  )
  // 타다 남은 숯이 불 위에 얹혔다
  for (let i = 0; i < 4; i++) {
    const angle = 0.5 + i * 1.6
    iron.block(
      [0.5 * r * Math.cos(angle), rim, 0.5 * r * squash * Math.sin(angle)],
      [0.13, 0.09, 0.09],
      0.025,
      0.35,
      angle,
      [0.3, 0.2],
    )
  }
  // 불꽃은 가운데가 높은 뾰족한 덩이 넷이다
  const tall = height - rim
  for (const [x, z, high, wide] of [
    [0, 0, 1, 0.17],
    [-0.34, 0.16, 0.62, 0.12],
    [0.32, 0.2, 0.72, 0.12],
    [0.06, -0.36, 0.55, 0.12],
  ]) {
    lathe(
      kit.of('fire'),
      5,
      [
        // 밑동과 끝의 밝기가 달라야 희게 뭉치지 않고 갈래가 보인다
        { y: rim - 0.04, radius: 0.7 * wide, tone: 0.24 },
        { y: rim + 0.3 * high * tall, radius: wide, tone: 0.62 },
        { y: rim + high * tall, radius: 0 },
      ],
      { x: x * r, z: z * r * squash, turn: x * 7 },
    )
  }
}

// ── 상자 1.1 × 0.7 × 0.7 ────────────────────────────────────

export const chest: Model = (kit, { width: w, height: h, depth: d }, state) => {
  const wood = kit.of('wood')
  const iron = kit.of('iron')
  const seat = 0.62 * h
  const isOpen = state === 'open'
  const wall = 0.09
  if (isOpen) {
    const deep = seat / 2
    wood.block([0, deep, d / 2 - wall / 2 - 0.02], [w - 0.04, seat, wall], 0.025, 1.05)
    wood.block([0, deep, -d / 2 + wall / 2 + 0.02], [w - 0.04, seat, wall], 0.025, 0.7)
    for (const side of [-1, 1]) {
      wood.block([side * (w / 2 - wall / 2 - 0.02), deep, 0], [wall, seat, d - 0.06], 0.025, 0.9)
    }
    box(wood, [0, 0.05, 0], [w - 0.1, 0.08, d - 0.1], 0.25)
  } else wood.block([0, seat / 2, 0], [w - 0.04, seat, d - 0.04], 0.03, 1)

  // 거푸집 상자의 쇠띠 둘과 네 귀
  for (const x of [-0.27 * w, 0.27 * w]) {
    box(iron, [x, seat / 2, d / 2 - 0.02], [0.13, seat, 0.05], 1.7)
    box(iron, [x, seat / 2, -d / 2 + 0.02], [0.13, seat, 0.05], 1.5)
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      box(iron, [x * (w / 2 - 0.06), 0.07, z * (d / 2 - 0.06)], [0.13, 0.14, 0.13], 1.5)
    }
  }
  const lid = () => {
    const y = seat + 0.01
    const roof: Flat[] = [
      [-d / 2, y],
      [d / 2, y],
      [d / 2, y + 0.35 * (h - seat)],
      [0.24 * d, h],
      [-0.24 * d, h],
      [-d / 2, y + 0.35 * (h - seat)],
    ]
    /** 뚜껑의 단면을 x로 뽑는다. 윤곽의 가로가 +z가 되게 돌린다 */
    const slice = (material: Material, from: number, to: number, grow: number, tone: number) =>
      kit.at(turned(-Math.PI / 2), () => {
        const middle = (y + h) / 2
        const flipped = roof.map(([z, high]): Flat => [-z * grow, middle + (high - middle) * grow])
        prism(kit.of(material), flipped.reverse(), from, to, tone, tone * 1.15)
      })
    slice('wood', -w / 2 + 0.02, w / 2 - 0.02, 0.97, 1.05)
    for (const x of [-0.27 * w, 0.27 * w]) slice('iron', x - 0.065, x + 0.065, 1.03, 1.65)
    box(kit.of('brass'), [0, seat + 0.03, d / 2 + 0.01], [0.17, 0.19, 0.06], 1.1)
  }
  // 열린 뚜껑은 뒤로 젖혀져 그대로 남는다
  if (isOpen) kit.at(leaned(-1.92, seat, -d / 2 + 0.03), lid)
  else lid()
}

// ── 방울 시렁 2.4 × 1.9 × 0.5 ────────────────────────────────

/** 고리 하나에 매달린 방울. 배가 부르고 아래에 틈이 났다 */
function rattle(kit: PondKit, x: number, top: number, r: number): void {
  const iron = kit.of('iron')
  const brass = kit.of('brass')
  box(iron, [x, top - 0.09, 0], [0.06, 0.18, 0.06], 1.4)
  const y = top - 0.18 - 1.05 * r
  lathe(
    brass,
    8,
    [
      { y: y - r, radius: 0.32 * r, tone: 0.75 },
      { y: y - 0.62 * r, radius: 0.8 * r, tone: 0.95 },
      { y: y - 0.12 * r, radius: r, tone: 1.05 },
      { y: y + 0.12 * r, radius: r, tone: 0.9 },
      { y: y + 0.66 * r, radius: 0.76 * r, tone: 1 },
      { y: y + 1.02 * r, radius: 0.24 * r, tone: 1.2 },
    ],
    { x, caps: 'both', turn: EIGHTH },
  )
  for (const face of [1, -1])
    box(iron, [x, y - 0.42 * r, face * 0.86 * r], [0.9 * r, 0.07, 0.12], 0.25)
}

/** 상태마다 고리에 남은 방울 수 */
const RATTLES_LEFT: Record<string, number> = { full: 3, two: 2, one: 1, taken: 0 }

/** 고르고 난 자리에는 빈 고리만 남는다 */
export const rattleRack: Model = (kit, { width: w, height: h, depth: d }, state) => {
  const iron = kit.of('iron')
  const post = w / 2 - 0.13
  for (const side of [-1, 1]) {
    const x = side * post
    beam(kit, 'wood', [x, 0, d / 2 - 0.08], [x, h - 0.22, 0.04], [0.15, 0.15], 0.03, 1.05)
    beam(kit, 'wood', [x, 0, -d / 2 + 0.08], [x, h - 0.22, -0.04], [0.15, 0.15], 0.03, 0.9)
    lathe(
      iron,
      4,
      [
        { y: h - 0.3, radius: 0.17, tone: 1.4 },
        { y: h - 0.12, radius: 0.17, tone: 1.4 },
        { y: h, radius: 0 },
      ],
      { x, turn: Math.PI / 4 },
    )
    box(iron, [x, 0.3 * h, 0], [0.13, 0.1, 0.62 * d], 1.2)
  }
  const rail = h - 0.27
  kit.of('wood').block([0, rail, 0], [w - 0.12, 0.15, 0.17], 0.035, 1.2)
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.29 * w
    box(iron, [x, rail, 0], [0.12, 0.19, 0.21], 1.7)
    if (i + 1 < RATTLES_LEFT[state]) rattle(kit, x, rail - 0.09, i === 0 ? 0.27 : 0.23)
    else box(iron, [x, rail - 0.16, 0], [0.06, 0.16, 0.06], 1.3)
  }
}

// ── 비문 쇠판 1.0 × 1.4 × 0.2 ─────────────────────────────────

export const inscriptionPlate: Model = (kit, { width: w, height: h, depth: d }) => {
  const iron = kit.of('iron')
  kit.of('stone').block([0, 0.1, 0], [w, 0.2, d + 0.16], 0.05, 1.05)
  const tilt = 0.13
  const half = 0.43 * w
  const outline = (inset: number): Flat[] => [
    [-half + inset, 0.14 + inset],
    [half - inset, 0.14 + inset],
    [half - inset, 0.62 * h],
    [0.55 * half, 0.86 * h - 0.6 * inset],
    [0, (h - 1.3 * inset) / Math.cos(tilt) - 0.02],
    [-0.55 * half, 0.86 * h - 0.6 * inset],
    [-half + inset, 0.62 * h],
  ]
  kit.at(
    (at) => shift(0, 0, 0.07)(leaned(-tilt, 0.1, 0)(at)),
    () => {
      prism(iron, outline(0), -0.06, 0.05, 1.1, 1.5)
      prism(iron, outline(0.08), 0.05, 0.075, 1.5, 1.7)
      // 글 대신 가로 홈 넷
      for (let i = 0; i < 4; i++) {
        const wide = [0.52, 0.6, 0.44, 0.56][i] * w
        box(iron, [0, 0.68 * h - i * 0.145 * h, 0.077], [wide, 0.07, 0.012], 0.25)
      }
    },
  )
  kit.rubble(3, w / 2, d / 2 + 0.08, 0.18)
}
