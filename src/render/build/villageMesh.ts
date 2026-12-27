// 물목 마을의 가게와 살림(04의 9.4절). 카메라가 앞(+z)의 위에서 내려다보므로 지붕은 뒤쪽 절반만 덮고,
// 화덕, 좌판, 궤짝처럼 하는 일을 말하는 것은 모두 지붕 앞에 둔다.
// 가게 하나를 메시 하나로 묶어 드로우콜을 아낀다.
import { dress } from './dressing.ts'
import type { Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import {
  beam,
  box,
  lathe,
  leaned,
  type Material,
  type PondKit,
  prism,
  shift,
  turned,
} from './pondKit.ts'

const EIGHTH = Math.PI / 8

/** 앞이 낮은 지붕. 가로 널을 여러 줄 겹쳐 비늘처럼 보이게 한다 */
function roof(
  kit: PondKit,
  options: {
    left: number
    right: number
    /** 앞 처마와 뒤 용마루의 (y, z) */
    eave: readonly [y: number, z: number]
    ridge: readonly [y: number, z: number]
    rows: number
    board: number
  },
): void {
  const { left, right, eave, ridge, rows, board } = options
  const [rise, run] = [ridge[0] - eave[0], eave[1] - ridge[1]]
  const slope = Math.atan2(rise, run)
  const step = Math.hypot(rise, run) / rows
  for (let row = 0; row < rows; row++) {
    const t = (row + 0.5) / rows
    const place = shift(0, eave[0] + rise * t, eave[1] - run * t)
    kit.at(
      (at) => place(leaned(slope)(at)),
      () => {
        const count = Math.round((right - left) / board)
        const wide = (right - left) / count
        for (let i = 0; i < count; i++) {
          // 낡아 들뜬 널과 빠진 끝
          const lift = kit.between(-0.012, 0.03)
          const slip = kit.between(-0.04, 0.05)
          kit
            .of('wood')
            .block(
              [left + (i + 0.5) * wide, lift + 0.02, slip],
              [wide - 0.015, 0.06, step + 0.1],
              0.012,
              kit.between(0.62, 1.12),
            )
        }
      },
    )
  }
}

/** 매단 등. 구역의 종을 울려야 창이 켜진다. `y`는 고리의 높이다 */
export function lantern(kit: PondKit, x: number, y: number, z: number, size = 0.26): void {
  const iron = kit.of('iron')
  box(iron, [x, y - size * 0.18, z], [0.03, size * 0.36, 0.03], 1.4)
  lathe(
    iron,
    6,
    [
      { y: y - size * 0.62, radius: size * 0.68, tone: 1.5 },
      { y: y - size * 0.3, radius: size * 0.16 },
    ],
    { x, z, caps: 'both' },
  )
  lathe(
    kit.of('pane'),
    6,
    [
      { y: y - size * 1.5, radius: size * 0.42 },
      { y: y - size * 1.05, radius: size * 0.56 },
      { y: y - size * 0.62, radius: size * 0.46 },
    ],
    { x, z, caps: 'none' },
  )
  lathe(
    iron,
    6,
    [
      { y: y - size * 1.62, radius: size * 0.34 },
      { y: y - size * 1.5, radius: size * 0.5 },
    ],
    { x, z, tone: 1.3, caps: 'both' },
  )
}

export const forgedBar = (kit: PondKit, a: Point, b: Point, thick = 0.05, tone = 1.7) =>
  beam(kit, 'iron', a, b, [thick, thick], 0, tone)

/** 숯 무더기. 구역에 불이 들어오면 달아오르고 그 전에는 검은 숯이다 */
export function coals(kit: PondKit, x: number, y: number, z: number, halfX: number, halfZ: number) {
  const LUMPS = 11
  for (let i = 0; i < LUMPS; i++) {
    const angle = i * 2.4
    const away = Math.sqrt((i + 0.5) / LUMPS)
    const size = kit.between(0.13, 0.22)
    const spot: Point = [
      x + halfX * away * Math.cos(angle),
      y + size * 0.3 + 0.08 * (1 - away),
      z + halfZ * away * Math.sin(angle),
    ]
    const isHot = i % 4 !== 3
    kit
      .of(isHot ? 'coal' : 'iron')
      .block(spot, [size, size * 0.8, size], 0.03, isHot ? kit.between(0.6, 1.1) : 0.7, angle)
  }
}

// ── 대장간 ──────────────────────────────────────────────────

/** 왼쪽은 연장을 건 벽과 작업대, 오른쪽은 갓과 굴뚝을 인 화덕이다 */
export const forgeShed: Model = (kit, { width, height, depth }) => {
  const [half, back] = [width / 2, -depth / 2]
  const stone = kit.of('stone')
  const wood = kit.of('wood')
  // 바닥에 깐 판석
  for (let i = 0; i < 5; i++) {
    stone.block(
      [-half + (i + 0.5) * (width / 5), 0.04, 0.05],
      [width / 5 - 0.05, 0.12, depth - 0.2],
      0.03,
      kit.between(0.75, 1),
    )
  }
  // 허리까지 돌, 그 위는 널을 댄 뒷벽
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 6; i++) {
      const wide = width / 6
      stone.block(
        [-half + (i + 0.5) * wide, 0.3 + row * 0.4, back + 0.2],
        [wide - 0.03, 0.38, 0.36],
        0.04,
        kit.between(0.82, 1.12),
      )
    }
  }
  const planks = 14
  for (let i = 0; i < planks; i++) {
    const wide = width / planks
    box(
      wood,
      [-half + (i + 0.5) * wide, 1.95, back + 0.12],
      [wide - 0.02, 1.95, 0.08 + kit.between(0, 0.03)],
      kit.between(0.7, 1.05),
    )
  }
  // 지붕을 받친 기둥과 까치발
  const eaveZ = -0.28
  for (const x of [-half + 0.12, -0.15]) {
    beam(kit, 'wood', [x, 0.1, eaveZ], [x, 2.5, eaveZ], [0.18, 0.18], 0.025, 1.05)
    beam(kit, 'wood', [x, 1.95, eaveZ], [x + 0.5, 2.42, eaveZ], [0.09, 0.09], 0, 0.9)
  }
  beam(kit, 'wood', [-half - 0.1, 2.5, eaveZ], [half + 0.1, 2.5, eaveZ], [0.16, 0.16], 0.02, 1.1)
  roof(kit, {
    left: -half - 0.22,
    right: half + 0.22,
    eave: [2.56, eaveZ + 0.22],
    ridge: [3.45, back - 0.1],
    rows: 4,
    board: 0.42,
  })

  // 화덕. 앞면의 아궁이와 위의 숯이 함께 달아오른다
  const x = 1.55
  for (const [side, wide] of [
    [-0.62, 0.4],
    [0.62, 0.4],
  ] as const) {
    for (let row = 0; row < 2; row++) {
      stone.block(
        [x + side, 0.27 + row * 0.38, 0.3],
        [wide, 0.36, 1.2],
        0.045,
        kit.between(0.9, 1.15),
      )
    }
  }
  stone.block([x, 0.71, 0.3], [0.86, 0.26, 1.2], 0.04, 1.05)
  stone.block([x, 0.3, 0.1], [0.86, 0.56, 0.7], 0.03, 0.5)
  coals(kit, x, 0.12, 0.62, 0.3, 0.16)
  // 숯을 담은 턱
  for (const side of [-1, 1]) {
    stone.block([x + side * 0.72, 0.93, 0.3], [0.2, 0.18, 1.16], 0.035, 1.2)
  }
  stone.block([x, 0.93, 0.8], [1.24, 0.18, 0.18], 0.035, 1.25)
  coals(kit, x, 0.86, 0.36, 0.54, 0.32)
  // 갓과 굴뚝. 숯보다 뒤에 서서 불을 가리지 않는다
  kit.at(turned(EIGHTH * 2, x, 0, -0.62), () => {
    lathe(
      stone,
      4,
      [
        { y: 0.2, radius: 0.66, tone: 0.8 },
        { y: 1.75, radius: 0.66, tone: 0.95 },
        { y: 2.5, radius: 0.42, tone: 1.05 },
        { y: height - 0.24, radius: 0.38, tone: 1.1 },
        { y: height - 0.22, radius: 0.5, tone: 1.2 },
        { y: height, radius: 0.5, tone: 0.5 },
      ],
      {},
    )
  })
  // 화덕에 꽂아 둔 쇠막대
  forgedBar(kit, [x + 0.15, 1.0, 0.3], [x + 0.42, 1.24, 1.12], 0.045)

  // 풀무
  kit.at(turned(0.1, 0.45, 0, 0.35), () => {
    prism(
      kit.of('hide'),
      [
        [-0.5, 0.5],
        [0.34, 0.66],
        [0.34, 0.76],
        [-0.5, 1.04],
      ],
      -0.27,
      0.27,
      0.9,
      1.1,
    )
    beam(kit, 'wood', [-0.6, 0.46, 0], [0.42, 0.65, 0], [0.06, 0.64], 0.015, 1.1)
    beam(kit, 'wood', [-0.72, 1.12, 0], [0.42, 0.79, 0], [0.06, 0.64], 0.015, 1.25)
    for (const z of [-0.24, 0.24])
      beam(kit, 'wood', [-0.2, 0.1, z], [-0.2, 0.5, z], [0.08, 0.08], 0, 0.9)
  })

  // 작업대와 벼리던 날. 옆에 숫돌, 화덕 앞에 담금 물통
  const table = -1.88
  const top = 0.86
  dress(kit, 'workbench', [table, 0.1, 0.32], { scale: [0.84, 0.85, 0.74], tone: 1.1 })
  dress(kit, 'sword', [table + 0.3, top + 0.02, 0.38], { lean: Math.PI / 2, turn: 1.75, tone: 1.6 })
  forgedBar(kit, [table - 0.66, top + 0.03, 0.12], [table - 0.05, top + 0.03, 0.22], 0.06, 2.4)
  dress(kit, 'drawers', [table + 0.02, top - 0.88 * 0.9, 0.42], { scale: 0.9 })
  dress(kit, 'whetstone', [-0.72, 0.1, 0.4], { turn: Math.PI / 2 + 0.12, scale: 0.84, tone: 1.1 })
  dress(kit, 'bucketIron', [0.66, 0.1, 0.95], { turn: 0.5, scale: 0.88 })
  dress(kit, 'rope', [-2.35, 0.1, 0.98], { scale: 0.72 })

  // 벽에 건 연장: 집게, 망치, 낫, 고리. 처마 밑으로 보이는 높이다
  const wall = back + 0.42
  beam(kit, 'wood', [-half + 0.25, 1.56, wall], [-0.3, 1.56, wall], [0.09, 0.07], 0, 1.25)
  {
    const at = -1.86
    forgedBar(kit, [at - 0.09, 1.5, wall + 0.04], [at + 0.07, 0.98, wall + 0.04], 0.04, 2.2)
    forgedBar(kit, [at + 0.09, 1.5, wall + 0.04], [at - 0.07, 0.98, wall + 0.04], 0.04, 2.2)
  }
  beam(kit, 'wood', [-1.55, 1.54, wall + 0.05], [-1.55, 1.02, wall + 0.05], [0.045, 0.045], 0, 1.5)
  kit.of('iron').block([-1.55, 1.36, wall + 0.07], [0.27, 0.13, 0.13], 0.02, 2.3)
  dress(kit, 'shield', [-2.34, 1.3, wall + 0.02], { scale: 1.12, tone: 1.25 })
  for (const at of [-1.18, -0.94])
    dress(kit, 'sword', [at, 1.5, wall + 0.08], { roll: Math.PI, scale: 0.85, tone: 1.3 })
  dress(kit, 'pickaxe', [-0.52, 1.2, wall + 0.1], { scale: 0.7, tone: 1.2 })
  // 처마에 건 가게의 깃발
  for (const [at, scale] of [
    [-half + 0.34, 0.52],
    [half - 0.32, 0.58],
  ])
    dress(kit, 'pennant', [at, 2.5, eaveZ + 0.13], { scale })
  lantern(kit, -1.4, 2.42, eaveZ + 0.14, 0.3)
  kit.rubble(4, half - 0.3, depth / 2 - 0.1, 0.18)
}

// ── 좌판 ───────────────────────────────────────────────────

/** 줄무늬 차양 아래의 선반과, 병과 바구니를 늘어놓은 판 */
export const shopStall: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  const back = -depth / 2 + 0.1
  const wood = kit.of('wood')
  for (const side of [-1, 1]) {
    const x = side * (half - 0.09)
    beam(kit, 'wood', [x, 0, back], [x, height - 0.1, back], [0.12, 0.12], 0.02, 1.1)
    beam(kit, 'wood', [x, 0, 0.06], [x, 1.86, 0.06], [0.1, 0.1], 0.02, 1.1)
  }
  // 차양. 물들인 천과 바랜 천이 번갈아 간다
  const strips = 8
  const [low, high] = [1.92, height - 0.05]
  const [front, rear] = [0.2, back - 0.1]
  const slope = Math.atan2(high - low, front - rear)
  const long = Math.hypot(high - low, front - rear)
  for (let i = 0; i < strips; i++) {
    const wide = (width + 0.08) / strips
    const x = -(width + 0.08) / 2 + (i + 0.5) * wide
    const cloth = kit.of(i % 2 === 0 ? 'dyed' : 'linen')
    const sag = 0.03 * Math.sin((i + 0.5) * 2.1)
    kit.at(
      (at) => shift(0, (low + high) / 2 - sag, (front + rear) / 2)(leaned(slope)(at)),
      () => box(cloth, [x, 0, 0], [wide, 0.045, long], kit.between(0.9, 1.1)),
    )
    // 앞으로 늘어진 단
    prism(
      cloth,
      [
        [x - wide / 2, low - 0.2],
        [x, low - 0.3],
        [x + wide / 2, low - 0.2],
        [x + wide / 2, low + 0.02 - sag],
        [x - wide / 2, low + 0.02 - sag],
      ],
      front - 0.02,
      front + 0.02,
      0.85,
    )
  }
  // 뒤의 선반 두 단
  for (const y of [0.55, 1.12]) {
    wood.block([0, y, back + 0.16], [width - 0.2, 0.06, 0.36], 0.012, 1.15)
  }
  const shelf = back + 0.18
  const goods = ['vase', 'bottle', 'vaseWide', 'potionTall', 'vase', 'bottles', 'vaseWide'] as const
  const sizes = { vase: 0.66, bottle: 0.95, vaseWide: 0.52, potionTall: 1.25, bottles: 1.7 }
  goods.forEach((id, i) => {
    const spot: Point = [-half + 0.36 + i * 0.41, 1.15, shelf]
    dress(kit, id, spot, {
      turn: kit.between(-3, 3) * (id === 'bottles' ? 0.05 : 1),
      scale: sizes[id],
    })
  })
  dress(kit, 'books', [-0.9, 0.58, shelf], { turn: 1.4, scale: 1.1 })
  dress(kit, 'bag', [0.7, 0.58, shelf], { scale: 0.5 })
  // 판. 앞에 천을 드리웠다
  const z = depth / 2 - 0.28
  wood.block([0, 0.82, z], [width - 0.1, 0.09, 0.56], 0.018, 1.3)
  for (const side of [-1, 1]) {
    beam(kit, 'wood', [side * (half - 0.2), 0, z], [side * (half - 0.2), 0.8, z], [0.12, 0.4], 0.02)
  }
  for (let i = 0; i < 6; i++) {
    const wide = (width - 0.5) / 6
    const x = -(width - 0.5) / 2 + (i + 0.5) * wide
    box(kit.of('dyed'), [x, 0.55, z + 0.24 + (i % 2) * 0.03], [wide, 0.5, 0.03], i % 2 ? 1.05 : 0.8)
  }
  const top = 0.865
  dress(kit, 'potionTall', [-1.4, top, z - 0.06], { scale: 1.45 })
  dress(kit, 'potionRound', [-1.2, top, z + 0.12], { scale: 1.6 })
  dress(kit, 'potionWide', [-1.02, top, z - 0.08], { scale: 1.5 })
  dress(kit, 'trayApples', [-0.52, top + 0.05, z], { lean: 0.16, scale: [0.95, 1, 1.05] })
  basket(kit, [0.08, top, z], 0.23, 'plant')
  dress(kit, 'bag', [0.5, top, z - 0.03], { turn: 0.5, scale: 0.52 })
  dress(kit, 'coins', [0.78, top, z + 0.16], { turn: 1, scale: 1.2 })
  dress(kit, 'vase', [0.92, top, z - 0.08], { scale: 0.72, tone: 1.1 })
  dress(kit, 'bottle', [1.16, top, z + 0.05], { scale: 1.1 })
  dress(kit, 'potionTall', [1.37, top, z - 0.04], { turn: 2, scale: 1.35, as: { dyed: 'moss' } })
  lantern(kit, half - 0.25, 1.86, 0.24, 0.24)
  lantern(kit, -half + 0.25, 1.86, 0.24, 0.24)
}

/** 속이 보이는 바구니. 둥근 물건을 소복이 담는다 */
function basket(kit: PondKit, [x, y, z]: Point, radius: number, fill: Material): void {
  lathe(
    kit.of('sack'),
    8,
    [
      { y, radius: radius * 0.74, tone: 0.8 },
      { y: y + radius * 0.62, radius, tone: 1.15 },
      { y: y + radius * 0.72, radius, tone: 0.55 },
    ],
    { x, z },
  )
  for (let i = 0; i < 5; i++) {
    const angle = (i / 4) * 2 * Math.PI
    const away = i === 4 ? 0 : radius * 0.5
    kit
      .of(fill)
      .block(
        [x + away * Math.cos(angle), y + radius * (i === 4 ? 1 : 0.84), z + away * Math.sin(angle)],
        [radius * 0.52, radius * 0.44, radius * 0.52],
        radius * 0.13,
        kit.between(1.1, 1.6),
        angle,
      )
  }
}

// ── 수레, 창고 ────────────────────────────────────────────────

/** 짐을 산처럼 쌓은 외바퀴 축의 손수레. 끌채가 왼쪽이다 */
export const packCart: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  const wide = depth / 2
  const wood = kit.of('wood')
  const bed = 0.62
  for (let i = 0; i < 4; i++) {
    const z = -0.42 + i * 0.28
    wood.block([0.28, bed, z], [1.95, 0.07, 0.26], 0.015, kit.between(0.9, 1.25))
  }
  for (const z of [-0.5, 0.5]) {
    beam(
      kit,
      'wood',
      [-half + 0.02, 0.48, z * 0.8],
      [half, bed - 0.05, z],
      [0.09, 0.09],
      0.015,
      1.2,
    )
    beam(kit, 'wood', [-0.66, bed + 0.24, z], [half - 0.05, bed + 0.24, z], [0.07, 0.05], 0, 1.15)
    for (const x of [-0.62, 0.25, 1.15]) {
      beam(kit, 'wood', [x, bed, z], [x, bed + 0.28, z], [0.07, 0.06], 0, 1)
    }
  }
  beam(kit, 'wood', [-half + 0.06, 0.48, -0.42], [-half + 0.06, 0.48, 0.42], [0.07, 0.07], 0, 1.3)
  beam(kit, 'wood', [-0.78, 0, 0.36], [-0.78, 0.56, 0.36], [0.07, 0.07], 0, 0.9)
  beam(kit, 'wood', [-0.78, 0, -0.36], [-0.78, 0.56, -0.36], [0.07, 0.07], 0, 0.9)
  for (const side of [-1, 1]) wheel(kit, 0.42, 0.5, side * (wide - 0.09), 0.5)

  // 짐: 궤짝, 둘둘 만 천, 자루, 맨 위의 이불 보따리
  dress(kit, 'crate', [0.86, bed + 0.04, 0], { turn: Math.PI / 2, scale: [0.86, 0.6, 0.72] })
  dress(kit, 'rope', [0.86, bed + 0.6, 0.02], { turn: 0.4, scale: 0.82 })
  dress(kit, 'bag', [-0.36, bed + 0.03, 0.2], { turn: 0.4, scale: 0.72 })
  dress(kit, 'bag', [0.16, bed + 0.03, -0.18], { turn: 2.2, scale: 0.8, as: { sack: 'linen' } })
  dress(kit, 'bag', [0.24, bed + 0.03, 0.28], { turn: 4, scale: 0.6, as: { sack: 'hide' } })
  for (const [y, z, material] of [
    [bed + 0.6, -0.2, 'dyed'],
    [bed + 0.6, 0.12, 'linen'],
    [bed + 0.82, -0.04, 'moss'],
  ] as const) {
    kit.at(
      ([x, up, deep]) => [up + 0.3, y - x, deep + z],
      () => {
        lathe(
          kit.of(material),
          8,
          [
            { y: -0.52, radius: 0.12, tone: 0.8 },
            { y: -0.5, radius: 0.165, tone: 1.05 },
            { y: 1.02, radius: 0.165, tone: 0.8 },
            { y: 1.04, radius: 0.12, tone: 0.8 },
          ],
          { caps: 'both' },
        )
      },
    )
  }
  // 짐 위에 세운 작은 등과 매단 냄비
  beam(kit, 'wood', [-0.6, bed, -0.46], [-0.6, height, -0.46], [0.06, 0.06], 0, 1.2)
  beam(kit, 'wood', [-0.6, height - 0.04, -0.5], [-0.6, height - 0.04, 0.1], [0.05, 0.05], 0, 1.2)
  lantern(kit, -0.6, height - 0.07, 0.04, 0.24)
  dress(kit, 'pot', [half - 0.16, bed - 0.26, 0.6], { lean: Math.PI / 2, scale: 0.78 })
  dress(kit, 'shield', [-0.2, bed + 0.2, 0.53], { scale: 0.8, tone: 1.1 })
}

/** z를 축으로 도는 바퀴 */
export function wheel(kit: PondKit, x: number, y: number, z: number, radius: number): void {
  const SIDES = 10
  for (let i = 0; i < SIDES; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / SIDES) * 2 * Math.PI)
    const at = (angle: number): Point => [
      x + (radius - 0.045) * Math.cos(angle),
      y + (radius - 0.045) * Math.sin(angle),
      z,
    ]
    beam(kit, 'wood', at(a), at(b), [0.085, 0.09], 0, i % 2 ? 1.25 : 1.05)
  }
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI
    const [dx, dy] = [(radius - 0.06) * Math.cos(angle), (radius - 0.06) * Math.sin(angle)]
    beam(kit, 'wood', [x - dx, y - dy, z], [x + dx, y + dy, z], [0.055, 0.05], 0, 1.1)
  }
  kit.of('iron').block([x, y, z], [0.16, 0.16, 0.14], 0.03, 1.6)
}

/** 낮은 돌집. 쇠띠를 두른 문에 큰 자물쇠가 달리고 옆에 궤짝을 쌓았다 */
export const storeHut: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  const stone = kit.of('stone')
  const right = 0.72
  const [back, face] = [-depth / 2, depth / 2 - 0.42]
  // 몸
  const middle = (-half + right) / 2
  const span = right + half
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4; i++) {
      const isDoor = (i === 1 || i === 2) && row < 3
      const wide = span / 4
      stone.block(
        [-half + (i + 0.5) * wide, 0.25 + row * 0.48, (back + face) / 2 - (isDoor ? 0.08 : 0)],
        [wide - 0.02, 0.47, face - back - (isDoor ? 0.18 : 0)],
        0.045,
        kit.between(0.85, 1.12),
      )
    }
  }
  roof(kit, {
    left: -half - 0.04,
    right: right + 0.12,
    eave: [1.53, face - 0.02],
    ridge: [height - 0.06, back - 0.12],
    rows: 3,
    board: 0.38,
  })
  // 문
  const door = middle
  for (let i = 0; i < 4; i++) {
    box(
      kit.of('wood'),
      [door - 0.39 + i * 0.26, 0.72, face - 0.1],
      [0.25, 1.36, 0.1],
      kit.between(1.05, 1.35),
    )
  }
  for (const y of [0.35, 1.1]) box(kit.of('iron'), [door, y, face - 0.04], [1.08, 0.1, 0.05], 2)
  for (const side of [-1, 1])
    stone.block([door + side * 0.62, 0.74, face - 0.02], [0.18, 1.46, 0.2], 0.03, 1.3)
  kit.of('brass').block([door + 0.18, 0.72, face + 0.02], [0.24, 0.28, 0.1], 0.03, 1.3)
  box(kit.of('iron'), [door + 0.18, 0.7, face + 0.08], [0.05, 0.1, 0.02], 0.4)
  stone.block([door, 0.06, face + 0.2], [1.3, 0.14, 0.34], 0.03, 1.15)
  // 맡아 둔 궤짝. 상자마다 창고 문과 같은 황동 자물쇠를 채웠다
  const crate = (at: Point, turn: number, size: Point) => {
    dress(kit, 'crate', at, { turn, scale: size })
    kit.at(turned(turn, ...at), () =>
      kit.of('brass').block([0, 0.44 * size[1], 0.45 * size[2]], [0.13, 0.15, 0.06], 0.01, 1.25),
    )
  }
  crate([1.17, 0.02, 0.33], 0.05, [0.84, 0.76, 0.76])
  crate([1.17, 0.02, -0.36], -0.05, [0.9, 0.8, 0.8])
  dress(kit, 'chest', [1.15, 0.73, -0.32], { turn: 0.2, scale: 0.6, tone: 0.8 })
  kit.at(turned(0.2, 1.15, 0.73, -0.32), () =>
    kit.of('brass').block([0, 0.22, 0.23], [0.12, 0.13, 0.06], 0.01, 1.25),
  )
  dress(kit, 'shield', [0.45, 0.98, face + 0.02], { scale: 0.72, tone: 1.15 })
  dress(kit, 'ropeLoose', [-half + 0.42, 0, face + 0.5], { turn: 0.6, scale: 0.72 })
  lantern(kit, -half + 0.2, 1.52, face + 0.16, 0.26)
  kit.rubble(4, half - 0.2, depth / 2 - 0.2, 0.16)
}

// ── 불가와 살림 ───────────────────────────────────────────────

/** 돌을 두른 불. 세발에 솥을 걸었다 */
export const firepit: Model = (kit, { width, height }) => {
  const radius = width / 2
  const STONES = 9
  for (let i = 0; i < STONES; i++) {
    const angle = (i / STONES) * 2 * Math.PI
    const away = radius - 0.16
    kit.at(turned(angle, away * Math.cos(angle), 0, away * Math.sin(angle)), () => {
      kit
        .of('stone')
        .block([0, 0.2, 0], [0.3, kit.between(0.38, 0.46), 0.4], 0.06, kit.between(0.9, 1.2))
    })
  }
  lathe(kit.of('ash'), 8, [{ y: 0.16, radius: radius - 0.2 }], { tone: 0.5 })
  coals(kit, 0, 0.18, 0, radius - 0.3, radius - 0.3)
  for (const [a, b] of [
    [0.3, 3.3],
    [2.2, 5.4],
  ]) {
    beam(
      kit,
      'char',
      [0.36 * Math.cos(a), 0.26, 0.36 * Math.sin(a)],
      [0.36 * Math.cos(b), 0.34, 0.36 * Math.sin(b)],
      [0.1, 0.1],
      0.02,
    )
  }
  for (let i = 0; i < 3; i++) {
    const angle = 0.5 + (i / 3) * 2 * Math.PI
    forgedBar(
      kit,
      [(radius - 0.02) * Math.cos(angle), 0.1, (radius - 0.02) * Math.sin(angle)],
      [-0.03 * Math.cos(angle), height - 0.02, -0.03 * Math.sin(angle)],
      0.045,
      1.8,
    )
  }
  forgedBar(kit, [0, height - 0.08, 0], [0, 0.86, 0], 0.025, 1.5)
  dress(kit, 'cauldron', [0, 0.52, 0], { turn: 0.5, scale: 0.46, tone: 1.1 })
  for (const [angle, turn] of [
    [0.95, 0.4],
    [2.5, 2.4],
  ]) {
    const away = radius - 0.17
    const spot: Point = [away * Math.cos(angle), 0.42, away * Math.sin(angle)]
    dress(kit, 'mug', spot, { turn, scale: 1.15, tone: 1.25 })
  }
}

export const bench: Model = (kit, { width, height }) =>
  dress(kit, 'bench', [0, 0, 0], { scale: [width / 2.78, height / 0.53, 0.94], tone: 1.15 })

/** 두 기둥 사이의 줄에 등 다섯과 조각천을 매달았다. 가운데로 지나다닌다 */
export const lanternRope: Model = (kit, { width, height }) => {
  const half = width / 2 - 0.13
  // 기둥 발치에 기대 둔 짐
  dress(kit, 'trayApples', [-half + 0.1, 0.02, 0.42], { turn: 0.12, as: { clay: 'moss' } })
  dress(kit, 'bag', [half + 0.08, 0, 0.4], { turn: 1, scale: 0.42 })
  dress(kit, 'rope', [half - 0.42, 0.02, 0.44], { scale: 0.6 })
  for (const side of [-1, 1]) {
    const x = side * half
    kit.of('stone').block([x, 0.16, 0], [0.32, 0.34, 0.34], 0.05, 1.05)
    beam(kit, 'wood', [x, 0.2, 0], [x, height, 0], [0.14, 0.14], 0.025, 1.2)
    box(kit.of('iron'), [x, height - 0.22, 0], [0.18, 0.07, 0.18], 1.6)
  }
  const at = (t: number): Point => [
    half * t,
    height - 0.14 - 0.42 * (1 - t * t),
    0.03 * Math.sin(5 * t),
  ]
  const STEPS = 10
  for (let i = 0; i < STEPS; i++) {
    const [a, b] = [at((i / STEPS) * 2 - 1), at(((i + 1) / STEPS) * 2 - 1)]
    beam(kit, 'sack', a, b, [0.035, 0.035], 0, 0.9)
  }
  for (let i = 0; i < 5; i++) {
    const [x, y, z] = at(-0.76 + i * 0.38)
    lantern(kit, x, y, z, i % 2 === 0 ? 0.3 : 0.24)
  }
  for (let i = 0; i < 6; i++) {
    const [x, y, z] = at(-0.93 + i * 0.372)
    const long = kit.between(0.24, 0.36)
    prism(
      kit.of((['dyed', 'linen', 'moss'] as const)[i % 3]),
      [
        [x, y - long],
        [x + 0.1, y],
        [x - 0.1, y],
      ],
      z - 0.01,
      z + 0.01,
    )
  }
}

export const woodFence: Model = (kit, { width, height }) => {
  const half = width / 2
  if (kit.variant === 0) {
    // 기둥에 건 줄과 발치의 물통
    dress(kit, 'rope', [0.02, 0.62, 0.1], { lean: Math.PI / 2, scale: [0.8, 0.6, 0.8] })
    dress(kit, 'bucket', [0.72, 0, 0.3], { turn: 0.6, scale: 1.1 })
  } else dress(kit, 'ropeLoose', [-0.8, 0.01, 0.36], { scale: 0.8 })
  for (let i = 0; i < 3; i++) {
    const x = -half + 0.07 + i * (half - 0.07)
    const top = i === 1 ? height : height - kit.between(0.04, 0.16)
    kit.at(leaned(kit.between(-0.03, 0.03)), () =>
      beam(kit, 'wood', [x, 0, 0], [x, top, 0], [0.13, 0.13], 0.03, 1.2),
    )
  }
  for (const y of [0.4, 0.74]) {
    beam(
      kit,
      'wood',
      [-half, y + kit.between(-0.05, 0.05), 0.075],
      [half, y + kit.between(-0.05, 0.05), 0.075],
      [0.1, 0.05],
      0,
      kit.between(1.1, 1.4),
    )
  }
}

/** 가게 옆의 살림. 대장간 옆에는 벼린 무기를 꽂은 틀, 좌판 옆에는 눕힌 술통과 과일이 선다 */
export const barrels: Model = (kit, { width, height, depth }) => {
  const [half, deep] = [width / 2, depth / 2]
  if (kit.variant === 2) {
    dress(kit, 'weaponStand', [-0.24, 0, 0.12], { scale: [0.8, 0.86, 0.86], tone: 1.4 })
    for (const [x, turn] of [
      [-0.55, 0.1],
      [-0.3, -0.06],
      [0.06, 0.05],
    ])
      dress(kit, 'sword', [x, 0.8, 0.19], {
        roll: Math.PI,
        lean: -0.16,
        turn,
        scale: 0.82,
        tone: 1.8,
      })
    dress(kit, 'barrel', [half - 0.36, 0, -deep + 0.38], { scale: [1.02, 1.1, 1.02] })
    dress(kit, 'bucket', [half - 0.26, 0, deep - 0.24], { turn: 0.8, scale: 1.05 })
    return
  }
  if (kit.variant === 0) {
    dress(kit, 'cask', [-half + 0.58, 0, -deep + 0.36], { scale: [0.82, 0.82, 0.86] })
    dress(kit, 'barrelApples', [half - 0.37, 0, -deep + 0.4], { turn: 1, scale: 1.02 })
    dress(kit, 'trayApples', [-0.36, 0.02, deep - 0.24], { turn: 0.1, as: { clay: 'plant' } })
    dress(kit, 'bag', [half - 0.42, 0, deep - 0.28], { turn: 0.5, scale: 0.7 })
    return
  }
  dress(kit, 'barrel', [-half + 0.38, 0, -deep + 0.38], { scale: height / 0.9 })
  dress(kit, 'barrel', [half - 0.38, 0, -deep + 0.38], { turn: 2 })
  dress(kit, 'bag', [half - 0.42, 0, deep - 0.29], { scale: 0.8 })
}

/** 사람이 선 자리에 깐 둥근 깔개. 밟고 지난다 */
export const folkMat: Model = (kit, { width }) => {
  // 등 뒤에 내려놓은 제 물건. 말을 거는 앞쪽은 비운다
  if (kit.variant === 0) {
    dress(kit, 'books', [-0.62, 0, -0.42], { turn: 0.5, scale: 1.25 })
    dress(kit, 'coins', [-0.3, 0.04, -0.62], { scale: 1.3 })
  } else if (kit.variant === 1) {
    dress(kit, 'tray', [-0.55, 0.02, -0.55], { turn: 0.5, scale: 0.8 })
  } else {
    dress(kit, 'pouch', [-0.6, 0, -0.36], { turn: 0.6, scale: 1.7 })
    dress(kit, 'mug', [-0.36, 0, -0.62], { turn: 2, scale: 1.2 })
  }
  const radius = width / 2 + 0.17
  for (const [i, material] of (['hide', 'sack', 'hide'] as const).entries()) {
    lathe(
      kit.of(material),
      12,
      [
        { y: 0, radius: radius * (1 - 0.24 * i) },
        { y: 0.035 + 0.008 * i, radius: radius * (0.97 - 0.24 * i), tone: 0.7 + 0.1 * i },
      ],
      {},
    )
  }
}
