// 물에 잠긴 마을의 고딕 모듈(04의 9.2절). 뾰족창 벽, 문틀, 다발 기둥은 propMesh.ts에 이미 있다.
import type { MeshBuilder, Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import {
  type Arch,
  archHeight,
  beam,
  box,
  brick,
  brokenTop,
  type Flat,
  lathe,
  masonry,
  type PondKit,
  prism,
  turned,
} from './pondKit.ts'

/** 민벽 4.0 × 4.0 × 0.6. 아래 0.6 m가 0.1 m 두껍다 */
export const plainWall: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  masonry(kit, { left: -half, right: half, depth, course: 0.6, topAt: () => 0.6 })
  masonry(kit, {
    left: -half,
    right: half,
    bottom: 0.6,
    depth: depth - 0.1,
    course: 0.5,
    topAt: brokenTop(kit, half, height, Math.min(1.1, 0.3 * height)),
  })
  kit.rubble(6, half, depth / 2, 0.3)
}

/** 무너진 벽 끝 2.0 × 0.6~3.5 × 0.6. +x 쪽으로 내려간다 */
export const brokenWallEnd: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  const steps = Math.max(3, Math.round(width / 0.55))
  masonry(kit, {
    left: -half,
    right: half,
    depth,
    course: 0.5,
    topAt: (x) => {
      const step = Math.min(Math.floor(((x + half) / width) * steps), steps - 1)
      return step === 0 ? height : height - ((height - 0.6) * step) / (steps - 1)
    },
  })
  // 무너져 내린 돌이 낮은 쪽 발치에 쌓였다
  for (let i = 0; i < 3; i++) {
    kit
      .of('stone')
      .block(
        [half + kit.between(-0.2, 0.15), 0.11, kit.between(-0.45, 0.45)],
        [kit.between(0.45, 0.7), 0.28, kit.between(0.34, 0.46)],
        0.05,
        kit.between(0.85, 1.05),
        kit.between(0, Math.PI),
        [kit.between(-0.15, 0.15), kit.between(-0.12, 0.12)],
      )
  }
  kit.rubble(4, half, depth / 2, 0.28)
}

/** 버팀벽 0.9 × 4.5 × 1.8. 뒤(−z)가 벽에 붙고 두 단으로 물러난다 */
export const buttress: Model = (kit, { width, height, depth }) => {
  const stone = kit.of('stone')
  const back = -depth / 2
  const tiers = [
    { low: 0, high: 0.47 * height, deep: depth },
    { low: 0.47 * height, high: 0.84 * height, deep: 0.58 * depth },
  ]
  /** (앞으로 나온 거리, 높이)의 윤곽을 폭으로 뽑는다 */
  const slab = (outline: readonly Flat[], tone: number) =>
    kit.at(turned(-Math.PI / 2), () => {
      const flat = outline.map(([out, y]): Flat => [-(back + out), y])
      prism(stone, flat.reverse(), -width / 2, width / 2, tone, tone * 1.15)
    })
  tiers.forEach(({ low, high, deep }, tier) => {
    const rows = Math.round((high - low) / 0.5)
    const tall = (high - low) / rows
    for (let row = 0; row < rows; row++) {
      const y = low + (row + 0.5) * tall
      const cut = deep * (row % 2 === 0 ? 0.42 : 0.62)
      for (const [from, to] of [
        [0, cut],
        [cut, deep],
      ]) {
        const at: Point = [0, y, back + (from + to) / 2]
        const wide = width - (tier === 0 ? 0 : 0.1)
        const thick = wide - kit.between(0, 0.04)
        const tone = kit.between(0.84, 1.14)
        stone.asStone(at, () => {
          // 줄눈은 앞면에서도 돌보다 들어가야 한다. 나와 있으면 앞이 검은 판으로 덮인다
          const inset = to === deep ? 0.08 : 0
          box(stone, [0, y, at[2] - inset / 2], [wide - 0.13, tall, to - from - inset], 0.36)
          // 줄눈이 보이는 쪽으로 깎은 면을 둔다. 앞의 돌은 앞면이고 뒤의 돌은 옆면이다
          if (to === deep) brick(stone, at, [thick, tall - 0.035, to - from - 0.035], tone)
          else {
            kit.at(turned(Math.PI / 2, 0, 0, at[2]), () => {
              brick(stone, [0, y, 0], [to - from - 0.035, tall - 0.035, thick], tone)
            })
          }
        })
      }
    }
    // 빗물을 흘리는 비탈돌. 두 단으로 물러나는 쐐기의 윤곽을 만든다
    const next = tier === 0 ? tiers[1].deep - 0.06 : 0
    const top = tier === 0 ? high + 0.62 : height
    stone.asStone([0, high + 0.2, back + deep * 0.75], () => {
      slab(
        [
          [next, high],
          [deep + 0.0, high],
          [deep, high + 0.12],
          [next, top],
        ],
        1.25,
      )
    })
  })
  kit.rubble(4, width / 2, depth / 2, 0.28)
}

/** 원으로 막는 기둥의 팔각 밑돌. 윗모서리가 닳아 밝다 */
function footing(stone: MeshBuilder, width: number, squash: number, high: number, tone: number) {
  const radius = 0.52 * width
  stone.asStone([0, high / 2, 0], () => {
    lathe(
      stone,
      8,
      [
        { y: 0, radius },
        { y: high - 0.06, radius, tone: 1.42 },
        { y: high, radius: radius - 0.07 },
      ],
      { turn: Math.PI / 8, squash, tone },
    )
  })
}

/** 첨탑 꼭지 1.0 × 3.2 × 1.0. 모루 제단을 두른 첨두 기둥도 이것이다 */
export const spireTip: Model = (kit, { width, height, depth }) => {
  const stone = kit.of('stone')
  const squash = depth / width
  const r = (width / 2) * Math.SQRT2
  const options = { turn: Math.PI / 4, squash }
  // 충돌체가 원이라 밑돌도 팔각이다. 네모면 귀가 원 밖으로 나와 발이 파묻힌다
  footing(stone, width, squash, 0.3, 1.05)
  stone.block([0, 0.41, 0], [0.8 * width, 0.24, 0.8 * depth], 0.06, 0.95)
  const waist = 0.5 * height
  // 몸은 세 토막이다. 토막 사이가 조금 어긋나 쌓은 돌로 보인다
  for (let i = 0; i < 3; i++) {
    const low = 0.53 + ((waist - 0.53) * i) / 3
    const high = 0.53 + ((waist - 0.53) * (i + 1)) / 3
    const wide = (0.62 - 0.03 * i) * width
    stone.block(
      [0, (low + high) / 2, 0],
      [wide, high - low - 0.02, wide * squash],
      0.05,
      kit.between(0.9, 1.1),
      kit.between(-0.03, 0.03),
    )
  }
  lathe(
    stone,
    4,
    [
      { y: waist - 0.03, radius: 0.6 * r, tone: 1.1 },
      { y: waist + 0.05, radius: 0.76 * r, tone: 1.35 },
      { y: waist + 0.17, radius: 0.76 * r, tone: 1.2 },
      { y: waist + 0.2, radius: 0.66 * r },
      { y: height, radius: 0 },
    ],
    options,
  )
  // 네 면의 작은 박공. 뿔이 밋밋한 말뚝으로 보이지 않게 한다
  for (let i = 0; i < 4; i++) {
    kit.at(turned((i * Math.PI) / 2), () => {
      const g = 0.21 * width
      const y = waist + 0.17
      prism(
        stone,
        [
          [-g, y],
          [g, y],
          [0, y + 0.52],
        ],
        0.1 * width,
        0.35 * width,
        1.2,
        1.4,
      )
    })
  }
  kit.rubble(3, width / 2, depth / 2, 0.24)
}

/** 굴뚝 아가리에 붙은 바랜 가스 불. 바람에 한쪽으로 누운 혀 셋이다. 흔들리지 않는다(04의 6.6절) */
function gasFlame(kit: PondKit, top: number, radius: number, squash: number): void {
  lathe(
    kit.of('ember'),
    8,
    [
      { y: top - 0.26, radius, tone: 0.35 },
      { y: top - 0.1, radius: 0.5 * radius, tone: 0.8 },
      { y: top - 0.02, radius: 0 },
    ],
    { turn: Math.PI / 8, squash, caps: 'none' },
  )
  for (const [x, z, r, tall, lean] of [
    [0, 0, 0.21, 0.95, 0.34],
    [0.15, 0.13, 0.13, 0.62, 0.3],
    [-0.16, -0.08, 0.12, 0.5, 0.2],
  ]) {
    // 가운데가 부르고 끝이 바람 쪽으로 눕는다
    const swayed = ([px, py, pz]: Point): Point => {
      const t = Math.max(py - top + 0.2, 0) / tall
      return [px + Math.SQRT1_2 * lean * t * t, py, pz + Math.SQRT1_2 * lean * t * t]
    }
    kit.at(swayed, () =>
      lathe(
        kit.of('fire'),
        6,
        [
          { y: top - 0.2, radius: 0.6 * r, tone: 0.42 },
          { y: top - 0.2 + 0.3 * tall, radius: r, tone: 0.8 },
          { y: top - 0.2 + 0.65 * tall, radius: 0.6 * r, tone: 0.55 },
          { y: top - 0.2 + tall, radius: 0 },
        ],
        { x, z, caps: 'none' },
      ),
    )
  }
}

/** 굴뚝 1.8 × 7.0 × 1.8. 위로 좁아지는 팔각. 입구에 테 하나 */
export const chimney: Model = (kit, { width, height, depth }, state) => {
  const stone = kit.of('stone')
  const squash = depth / width
  const r = width / 2
  const rows = Math.max(6, Math.round((height - 0.7) / 0.52))
  const radiusAt = (y: number) => r * (0.94 - 0.34 * (y / height))
  for (let row = 0; row < rows; row++) {
    const low = ((height - 0.7) * row) / rows
    const high = ((height - 0.7) * (row + 1)) / rows
    for (let side = 0; side < 8; side++) {
      const at = (i: number, y: number, inset: number): Point => {
        const angle = Math.PI / 8 + (i * Math.PI) / 4 + (row % 2) * 0.03
        const reach = radiusAt(low) - inset
        return [reach * Math.cos(angle), y, reach * squash * Math.sin(angle)]
      }
      const tone = kit.between(0.8, 1.16)
      stone.face(
        [
          at(side, low, 0),
          at(side, high - 0.05, 0),
          at(side + 1, high - 0.05, 0),
          at(side + 1, low, 0),
        ],
        tone,
      )
      // 켜 사이의 홈
      stone.face(
        [
          at(side, high - 0.05, 0),
          at(side, high, 0.06),
          at(side + 1, high, 0.06),
          at(side + 1, high - 0.05, 0),
        ],
        0.55,
      )
    }
  }
  const mouth = radiusAt(height)
  const options = { turn: Math.PI / 8, squash, caps: 'none' } as const
  lathe(
    stone,
    8,
    [
      { y: height - 0.72, radius: mouth, tone: 1 },
      { y: height - 0.56, radius: mouth + 0.17, tone: 1.35 },
      { y: height - 0.3, radius: mouth + 0.17, tone: 1.3 },
      { y: height - 0.24, radius: mouth + 0.04, tone: 0.8 },
      { y: height, radius: mouth, tone: 0.55 },
      { y: height, radius: mouth - 0.17 },
    ],
    options,
  )
  lathe(
    stone,
    8,
    [
      { y: height - 0.6, radius: mouth - 0.2, tone: 0.12 },
      { y: height, radius: mouth - 0.17 },
    ],
    { ...options, inward: true },
  )
  if (state === 'lit') gasFlame(kit, height, mouth - 0.2, squash)
  lathe(stone, 8, [{ y: height - 0.6, radius: mouth - 0.2 }], {
    turn: Math.PI / 8,
    squash,
    tone: 0.08,
  })
  footing(stone, width, squash, 0.36, 0.95)
  kit.rubble(5, r, depth / 2, 0.3)
}

/** 창살 창 0.9 × 2.8 × 0.2. 뾰족창 벽의 구멍에 끼운다. 세로 살은 셋이다 */
export const barredWindow: Model = (kit, { width, height, depth }) => {
  const iron = kit.of('iron')
  const arch: Arch = { half: width / 2, spring: 0.72 * height, rise: 0.28 * height }
  const thick = Math.min(depth, 0.09)
  for (const i of [-1, 0, 1]) {
    const x = i * 0.27 * width
    const top = archHeight(arch, Math.abs(x) + thick / 2)
    box(iron, [x, top / 2, 0], [thick, top, thick], 1.4)
  }
  for (const y of [0.24, 0.62]) {
    box(iron, [0, y * height, 0], [width, 0.11, depth * 0.7], 1.2)
  }
}

/** 계단 3.0 × 0.9 × 1.8. 다섯 단. 앞(+z)에서 뒤로 오른다 */
export const steps: Model = (kit, { width, height, depth }) => {
  const stone = kit.of('stone')
  const COUNT = 5
  const rise = height / COUNT
  for (let i = 0; i < COUNT; i++) {
    const front = depth / 2 - (depth * i) / COUNT
    // 아랫단은 윗단 밑으로 조금만 들어간다. 묻힌 면을 그리지 않는다
    const deep = Math.min(depth / COUNT + 0.14, front + depth / 2)
    const cuts = Math.max(2, Math.round(width / 1.1))
    let from = -width / 2
    for (let k = 0; k < cuts; k++) {
      const last = k === cuts - 1
      const to = last ? width / 2 : -width / 2 + (width * (k + 1)) / cuts + kit.between(-0.15, 0.15)
      const sink = kit.between(0, 0.03)
      stone.block(
        [(from + to) / 2, (rise * (i + 1)) / 2 - sink / 2, front - deep / 2 - kit.between(0, 0.03)],
        [to - from - 0.02, rise * (i + 1) - sink, deep],
        0.035,
        kit.between(0.9, 1.16),
      )
      from = to
    }
  }
  kit.rubble(3, width / 2, depth / 2, 0.2)
}

/** 난간 3.0 × 1.0 × 0.3. 낮은 뾰족 아치의 반복. 변주마다 윗돌 하나가 빠진다 */
export const railing: Model = (kit, { width, height, depth }) => {
  const stone = kit.of('stone')
  const bays = Math.max(1, Math.round(width))
  const pitch = width / bays
  stone.block([0, 0.09, 0], [width, 0.18, depth], 0.04, 0.95)
  const lost = Math.floor(kit.between(0, bays + 0.999))
  for (let i = 0; i <= bays; i++) {
    const wide = 0.22
    const x = Math.min(
      Math.max(-width / 2 + i * pitch, -width / 2 + wide / 2),
      width / 2 - wide / 2,
    )
    stone.block(
      [x, 0.18 + (height - 0.36) / 2, 0],
      [wide, height - 0.36, depth * 0.8],
      0.035,
      kit.between(0.9, 1.1),
    )
    if (i === bays) continue
    const middle = -width / 2 + (i + 0.5) * pitch
    // 두 갈래가 가운데에서 만나는 작은 첨두
    for (const side of [-1, 1]) {
      const foot: Point = [middle + side * (pitch / 2 - 0.1), 0.5 * height, 0]
      beam(kit, 'stone', foot, [middle, height - 0.22, 0], [0.12, depth * 0.55], 0, 1.15)
    }
    if (i !== lost) {
      stone.block(
        [middle, height - 0.09, 0],
        [pitch - 0.02, 0.18, depth],
        0.04,
        kit.between(1, 1.2),
      )
    }
  }
}

/** 못골의 소품이 물가에 남기는 말뚝 */
export function pile(kit: PondKit, x: number, z: number, low: number, high: number): void {
  lathe(
    kit.of('wood'),
    6,
    [
      { y: low, radius: 0.12, tone: 0.8 },
      { y: high - 0.07, radius: 0.11, tone: 1.3 },
      { y: high, radius: 0.07, tone: 1.4 },
    ],
    { x, z, turn: kit.between(0, 1) },
  )
}
