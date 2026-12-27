// 가라앉은 거리의 모듈(04의 9.6절): 식은 쇳물에 반쯤 삼켜진 집과 가게, 지붕만 남은 집, 굳은 덩이, 거리 등, 종루.
// 지역 좌표는 폭이 x, 앞면이 +z, 바닥이 y = 0이다. 높은 것은 화면의 위쪽에만 서므로 앞면이 가장 공들인 면이다.
import { dress } from './dressing.ts'
import type { Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import {
  type Arch,
  archStones,
  beam,
  box,
  brokenTop,
  type Flat,
  lathe,
  type Material,
  masonry,
  type PondKit,
  prism,
  shift,
  turned,
} from './pondKit.ts'
import {
  apron,
  dribble,
  lantern,
  lattice,
  lumps,
  mound,
  opening,
  plankDoor,
  skin,
  slates,
  TAU,
} from './streetKit.ts'

const DOOR: Arch = { half: 0.56, spring: 1.35, rise: 0.85 }
const WINDOW: Arch = { half: 0.42, spring: 0.5, rise: 0.62 }

/** 나무로 짠 위층. 앞으로 한 뼘 내밀었다. 창 둘은 켜졌거나 검다 */
function upperFloor(
  kit: PondKit,
  half: number,
  [low, high]: readonly [number, number],
  z: number,
  isLit: boolean,
): void {
  const wood = kit.of('wood')
  const middle = (low + high) / 2
  box(kit.of('linen'), [0, middle, z - 0.2], [2 * half - 0.1, high - low, 0.36], 0.3)
  for (const y of [low + 0.1, high - 0.08]) {
    beam(kit, 'wood', [-half, y, z], [half, y, z], [0.2, 0.18], 0.03, 1.15)
  }
  const bays = 5
  for (let i = 0; i <= bays; i++) {
    const x = -half + 0.1 + (i * (2 * half - 0.2)) / bays
    beam(kit, 'wood', [x, low + 0.1, z + 0.01], [x, high - 0.1, z + 0.01], [0.16, 0.14], 0, 1.05)
    // 바닥을 받치는 들보의 머리
    wood.block([x, low - 0.12, z - 0.04], [0.2, 0.2, 0.4], 0.03, 1.2)
  }
  const step = (2 * half - 0.2) / bays
  const windows = kit.variant === 1 ? [0, 3] : kit.variant === 2 ? [2, 4] : [1, 3]
  for (let i = 0; i < bays; i++) {
    const x = -half + 0.1 + (i + 0.5) * step
    if (windows.includes(i)) {
      const lit = isLit && i !== windows[1]
      box(
        kit.of(lit ? 'fire' : 'char'),
        [x, middle + 0.05, z - 0.01],
        [step - 0.3, high - low - 0.75, 0.05],
        lit ? 1 : 0.5,
      )
      lattice(kit, x, low + 0.42, high - 0.32, (step - 0.3) / 2, z + 0.04)
      wood.block([x, low + 0.38, z + 0.07], [step - 0.1, 0.1, 0.2], 0.02, 1.3)
    } else {
      const side = i % 2 ? 1 : -1
      beam(
        kit,
        'wood',
        [x - side * (step / 2 - 0.05), low + 0.2, z],
        [x + side * (step / 2 - 0.05), high - 0.2, z],
        [0.13, 0.1],
        0,
        0.95,
      )
    }
  }
}

/** 거리의 북쪽과 동쪽에 선 집. 식은 쇳물이 문간까지 차올랐고 처마에서 흘러내렸다 */
export const houseFront: Model = (kit, { width, height, depth }, state) => {
  const half = width / 2
  const floor = 2.75
  const eaves = height - 0.95
  const face = 0.18
  kit.at(shift(0, 0, face - 0.35), () =>
    masonry(kit, {
      ...{ left: -half, right: half, depth: 0.7, course: 0.55 },
      topAt: () => floor - 0.1,
    }),
  )
  const isDrowned = state === 'drowned'
  const isLit = state === 'lit'
  const doorAt = [-1.5, 0.2, 1.6][kit.variant % 3]
  const seat = isDrowned ? 0.5 : 0.14
  opening(kit, { x: doorAt, sill: seat - 0.1, arch: DOOR, face })
  plankDoor(kit, doorAt, seat - 0.1, DOOR, face + 0.06)
  if (state === 'shut') {
    for (const [y, tip] of [
      [0.75, 0.12],
      [1.35, -0.16],
    ]) {
      beam(
        kit,
        'wood',
        [doorAt - 0.85, y - tip, face + 0.24],
        [doorAt + 0.85, y + tip, face + 0.24],
        [0.2, 0.06],
        0,
        1.6,
      )
    }
  }
  for (const x of [doorAt - 1.9, doorAt + 1.9]) {
    if (Math.abs(x) > half - 0.75) continue
    opening(kit, { x, sill: 1.05, arch: WINDOW, face, trim: 0.18, fill: isLit ? 'fire' : 'char' })
    lattice(kit, x, 1.08, 2.0, WINDOW.half - 0.05, face + 0.07)
    if (state === 'shut') box(kit.of('wood'), [x, 1.55, face + 0.12], [0.95, 0.9, 0.06], 0.9)
  }
  upperFloor(kit, half, [floor, eaves], depth / 2 - 0.12, isLit)
  slates(kit, half, [eaves - 0.12, depth / 2 + 0.18], [height - 0.15, -depth / 2 + 0.1], {
    lost: isDrowned ? 0.24 : 0.08,
  })
  box(kit.of('char'), [0, eaves / 2 + 0.6, -depth / 2 + 0.2], [width - 0.2, eaves, 0.3], 0.5)
  // 용마루와 굴뚝의 밑동
  kit.of('stone').block([0, height - 0.12, -depth / 2 + 0.14], [width, 0.2, 0.26], 0.05, 0.8)
  if (isLit) {
    const x = doorAt + (doorAt > 0 ? -0.95 : 0.95)
    beam(kit, 'iron', [x, 2.35, face], [x, 2.35, face + 0.42], [0.05, 0.05], 0, 1.6)
    lantern(kit, [x, 2.05, face + 0.42])
  }
  // 천장에서 쏟아져 지붕을 넘은 쇳물
  const spill = [2.1, -2.2, -0.3][kit.variant % 3]
  for (let i = 0; i < 3; i++) {
    const x = spill + (i - 1) * 0.42
    const low = i === 1 ? floor - 0.6 : kit.between(floor + 0.2, floor + 1)
    dribble(kit, [x, depth / 2 + 0.03], height - 0.7, low, kit.between(0.17, 0.26))
  }
  apron(kit, {
    ...{ half: half + 0.04, back: face - 0.1, reach: isDrowned ? depth / 2 - face + 0.14 : 0.85 },
    height: isDrowned ? 1.55 : 0.4,
    cells: isDrowned ? [16, 6] : [14, 4],
  })
}

/** 글자가 없는 매단 간판. 하는 일이 꼴로 보인다 */
function sign(kit: PondKit, x: number, y: number, z: number, emblem: () => void): void {
  beam(kit, 'iron', [x, y + 0.55, z - 0.5], [x, y + 0.55, z + 0.25], [0.07, 0.07], 0, 1.6)
  for (const dx of [-0.3, 0.3]) {
    beam(kit, 'iron', [x + dx, y + 0.35, z], [x + dx * 0.6, y + 0.55, z], [0.03, 0.03], 0, 1.6)
  }
  kit.of('wood').block([x, y, z], [0.86, 0.72, 0.09], 0.05, 0.9)
  box(kit.of('iron'), [x, y + 0.34, z], [0.92, 0.06, 0.13], 1.7)
  kit.at(shift(x, y, z + 0.06), emblem)
}

const SHOP_EMBLEMS: Record<string, (kit: PondKit) => void> = {
  smith(kit) {
    box(kit.of('brass'), [0, 0.12, 0], [0.5, 0.14, 0.05], 1.1)
    box(kit.of('brass'), [0, -0.12, 0], [0.1, 0.36, 0.05], 0.9)
  },
  cooper(kit) {
    lathe(
      kit.of('brass'),
      10,
      [
        { y: -0.24, radius: 0.15 },
        { y: 0, radius: 0.22 },
        { y: 0.24, radius: 0.15 },
      ],
      { squash: 0.18 },
    )
  },
  baker(kit) {
    lathe(
      kit.of('brass'),
      12,
      [
        { y: -0.16, radius: 0.24 },
        { y: 0.02, radius: 0.3 },
        { y: 0.2, radius: 0.1 },
      ],
      { squash: 0.16 },
    )
  },
  founder(kit) {
    lathe(
      kit.of('brass'),
      10,
      [
        { y: -0.24, radius: 0.27 },
        { y: -0.14, radius: 0.2 },
        { y: 0.1, radius: 0.15 },
        { y: 0.24, radius: 0.05 },
      ],
      { squash: 0.2 },
    )
  },
}

/** 가게마다 판 위와 옆에 남은 것 */
function wares(kit: PondKit, state: string, top: number, z: number): void {
  if (state === 'smith') {
    dress(kit, 'anvil', [-1.95, 0.45, z + 0.12], { turn: 0.4, scale: 1.1 })
    dress(kit, 'weaponStand', [1.9, 0.35, z - 0.12], { scale: 0.95 })
    dress(kit, 'whetstone', [0.7, top, z - 0.05], { scale: 0.7 })
    dress(kit, 'bucketIron', [-0.6, top, z])
  } else if (state === 'cooper') {
    for (const [x, y, dz, turn] of [
      [-2.0, 0.35, 0, 0],
      [2.05, 0.35, -0.05, 1],
      [1.35, 0.4, 0.12, 2],
    ])
      dress(kit, 'barrel', [x, y, z + dz], { turn })
    dress(kit, 'bucket', [-0.6, top, z], { turn: 0.5 })
    dress(kit, 'cask', [0.55, top, z - 0.02])
  } else if (state === 'baker') {
    dress(kit, 'tray', [-0.65, top, z], { turn: 0.1 })
    dress(kit, 'trayApples', [0.6, top, z], { turn: -0.15 })
    dress(kit, 'crate', [2.05, 0.35, z], { turn: 0.3 })
    dress(kit, 'bag', [-2.0, 0.4, z + 0.08])
  } else {
    // 종 짓던 집. 반쪽 틀과 못 다 부은 작은 종이 섰다
    for (const [x, k, material] of [
      [-1.95, 1.15, 'clay'],
      [1.85, 0.95, 'bronze'],
    ] as const) {
      lathe(
        kit.of(material),
        10,
        [
          { y: 0.3, radius: 0.46 * k, tone: 1.3 },
          { y: 0.42, radius: 0.44 * k },
          { y: 0.85 * k, radius: 0.32 * k, tone: 1.15 },
          { y: 1.15 * k, radius: 0.26 * k },
          { y: 1.32 * k, radius: 0.1 * k },
        ],
        { x, z: z - 0.02 },
      )
    }
    dress(kit, 'mug', [-0.5, top, z], { scale: 2 })
    dress(kit, 'chain', [0.5, top, z])
  }
}

/** 큰길의 가게. 판과 차양과 매단 간판이 있고 안에 켜 둔 등이 샌다 */
export const shopFront: Model = (kit, { width, height, depth }, state) => {
  const half = width / 2
  const back = -depth / 2
  const face = back + 0.75
  const floor = height - 1.35
  kit.at(shift(0, 0, back + 0.4), () =>
    masonry(kit, {
      ...{ left: -half, right: half, depth: 0.7, course: 0.58 },
      topAt: brokenTop(kit, half, height - 0.75, 0.55),
    }),
  )
  // 넓게 트인 가게의 속. 안쪽 깊이 등이 켜져 있다
  const bay: Arch = { half: 1.35, spring: 1.75, rise: 1.45 }
  opening(kit, { x: 0, sill: 0.1, arch: bay, face, trim: 0.3 })
  box(kit.of('fire'), [0.55, 1.75, face + 0.04], [0.5, 0.42, 0.03], 1)
  box(kit.of('wood'), [0, 1.35, face + 0.06], [2.5, 0.07, 0.1], 0.8)
  for (let i = 0; i < 5; i++) {
    box(
      kit.of(i % 2 ? 'clay' : 'glass'),
      [-0.95 + i * 0.36, 1.5, face + 0.07],
      [0.15, kit.between(0.16, 0.3), 0.08],
      1.3,
    )
  }
  // 판
  const counter = 1.02
  const z = depth / 2 - 0.5
  const wood = kit.of('wood')
  wood.block([0, counter - 0.06, z], [2.9, 0.12, 0.62], 0.03, 1.4)
  for (let i = 0; i < 6; i++) {
    box(wood, [-1.2 + i * 0.48, 0.5, z + 0.2], [0.44, 0.9, 0.06], kit.between(0.7, 1.05))
  }
  // 차양: 해진 천에 줄무늬. 기둥은 나무다
  const [top, low] = [floor + 0.1, floor - 0.42]
  for (let i = 0; i < 8; i++) {
    const x = -half + 0.35 + ((i + 0.5) * (width - 0.7)) / 8
    const wide = (width - 0.7) / 8 / 2
    const sag = 0.05 * Math.sin(i * 2.1 + kit.variant)
    const [y0, z0, y1, z1] = [top, face + 0.02, low - sag, depth / 2 + 0.06]
    const cloth = kit.of(i % 2 ? 'linen' : 'dyed')
    const tone = (i % 2 ? 0.2 : 0.42) * kit.between(0.85, 1.1)
    cloth.face(
      [
        [x - wide, y1, z1],
        [x + wide, y1, z1],
        [x + wide, y0, z0],
        [x - wide, y0, z0],
      ],
      tone,
    )
    const torn = low - sag - kit.between(0.1, 0.3)
    cloth.face(
      [
        [x - wide, torn, z1 + 0.01],
        [x + wide, torn + kit.between(-0.05, 0.1), z1 + 0.01],
        [x + wide, y1, z1],
        [x - wide, y1, z1],
      ],
      tone * 0.85,
    )
  }
  for (const x of [-half + 0.32, half - 0.32]) {
    beam(
      kit,
      'wood',
      [x, 0, depth / 2 - 0.05],
      [x, low + 0.05, depth / 2 - 0.05],
      [0.14, 0.14],
      0,
      1,
    )
  }
  wares(kit, state, counter, z)
  sign(kit, half - 1.05, height - 0.75, depth / 2 - 0.2, () => SHOP_EMBLEMS[state]?.(kit))
  dribble(kit, [-half + 0.9, face + 0.12], height - 1, 1.5, 0.24)
  dribble(kit, [-half + 1.25, face + 0.1], height - 1.15, 2.5, 0.16)
  lantern(kit, [-half + 0.85, low - 0.05, depth / 2 - 0.02])
  apron(kit, { half: half + 0.04, back: face - 0.1, reach: 0.95, height: 0.36, cells: [14, 4] })
}

/** 지붕만 남기고 잠긴 집. 거리의 남쪽과 서쪽에 두어 플레이어를 가리지 않는다 */
export const houseRoof: Model = (kit, { width, height, depth }, state) => {
  const half = width / 2 - 0.35
  const isCaved = state === 'caved'
  const reach = depth / 2 - 0.2
  slates(kit, half, [0.22, reach], [height - 0.12, 0.05], {
    ...{ rows: 4, count: 13, lost: isCaved ? 0.4 : 0.1, sag: isCaved ? 0.16 : 0.05 },
  })
  kit.at(turned(Math.PI), () =>
    slates(kit, half, [0.22, reach], [height - 0.12, 0.05], {
      ...{ rows: 4, count: 13, lost: 0.18, sag: isCaved ? 0.16 : 0.05 },
    }),
  )
  if (isCaved) {
    for (let i = 0; i < 6; i++) {
      const x = -half + 0.4 + (i * (2 * half - 0.8)) / 5
      beam(kit, 'wood', [x, 0.2, reach - 0.1], [x, height - 0.02, 0.02], [0.1, 0.12], 0, 1.5)
    }
  }
  for (let i = 0; i < 7; i++) {
    if (isCaved && (i === 2 || i === 3)) continue
    kit
      .of('stone')
      .block(
        [-half + ((i + 0.5) * 2 * half) / 7, height - 0.1, 0],
        [(2 * half) / 7 - 0.03, 0.17, 0.3],
        0.04,
        kit.between(0.75, 1),
      )
  }
  // 박공의 삼각 벽
  for (const side of [-1, 1]) {
    const gable: Flat[] = [
      [-reach + 0.1, 0],
      [reach - 0.1, 0],
      [0, height - 0.2],
    ]
    kit.at(turned(Math.PI / 2, side * (half - 0.12)), () =>
      prism(kit.of('stone'), gable, -0.1, 0.1, 0.8),
    )
  }
  // 둘레로 차올라 굳은 쇳물
  mound(kit, {
    half: [width / 2 + 0.05, depth / 2 + 0.05],
    height: 0.46,
    round: 0.45,
    cells: [26, 5],
  })
}

/** 달아오른 금 하나. 굳은 겉 위에 얹혀 흐른다 */
function seam(kit: PondKit, points: readonly Point[], wide: number): void {
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i], points[i + 1]]
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]]
    const long = Math.hypot(dx, dz) || 1
    const [nx, nz] = [-dz / long, dx / long]
    for (const [material, k, up] of [
      ['heat0', 1.7, 0.02],
      ['heat1', 0.6, 0.035],
    ] as const) {
      const w = wide * k * (1 - 0.5 * Math.abs((i + 0.5) / (points.length - 1) - 0.4))
      kit.of(material).face([
        [a[0] - nx * w, a[1] + up, a[2] - nz * w],
        [a[0] + nx * w, a[1] + up, a[2] + nz * w],
        [b[0] + nx * w, b[1] + up, b[2] + nz * w],
        [b[0] - nx * w, b[1] + up, b[2] - nz * w],
      ])
    }
  }
}

/** 길로 쏟아져 굳은 쇳물. 겹겹이 밀려온 혀가 주름져 있다 */
export const coldFlow: Model = (kit, { width, height, depth }, state) => {
  const [a, b] = [width / 2, depth / 2]
  // 두 겹의 단. 나중에 온 혀가 먼저 굳은 것 위에 얹혔다
  mound(kit, { half: [a, b], height: 0.62 * height, round: 0.38, cells: [24, 6] })
  const upper = { x: 0.12 * a, z: -0.12 * b, a: 0.66 * a, b: 0.66 * b }
  mound(kit, {
    ...{ at: [upper.x, upper.z], half: [upper.a, upper.b], low: 0.44 * height, tone: 1.1 },
    ...{ height: 0.56 * height, cells: [18, 5], round: 0.75 },
  })
  /** 겉의 높이를 어림한다. 금과 비어져 나온 살림이 여기에 얹힌다 */
  const y = (x: number, z: number) => {
    const at = (r: number) => Math.max(1 - r * r, 0) ** 0.4
    const lower = 0.62 * height * at(Math.hypot(x / a, z / b))
    const top = Math.hypot((x - upper.x) / upper.a, (z - upper.z) / upper.b)
    return Math.max(lower, top < 1 ? 0.44 * height + 0.53 * height * at(top) : 0)
  }
  if (state === 'warm') {
    for (const turn of [0.2, 2.2, 4.1]) {
      let [x, z] = [0.12 * a, -0.15 * b]
      const points: Point[] = []
      for (let i = 0; i < 9; i++) {
        points.push([x, y(x, z), z])
        const way = turn + 0.5 * Math.sin(i * 1.3 + turn) + 0.9 * (i % 2 ? 0.5 : -0.5)
        x += 0.1 * a * Math.cos(way)
        z += 0.1 * b * Math.sin(way)
      }
      seam(kit, points, 0.034)
    }
  }
  // 삼켜진 살림이 비어져 나왔다
  if (kit.variant === 0) {
    beam(
      kit,
      'wood',
      [-0.5 * a, 0.3, 0.3 * b],
      [-0.78 * a, 1.25, 0.42 * b],
      [0.14, 0.16],
      0.02,
      1.3,
    )
  } else if (kit.variant === 1) {
    dress(kit, 'barrel', [0.55 * a, 0.35, 0.4 * b], { roll: 0.9, turn: 0.5 })
  } else {
    dress(kit, 'chain', [-0.5 * a, y(-0.5 * a, 0.2 * b), 0.2 * b])
  }
}

/** 거리의 남쪽과 서쪽을 막는 턱. 카메라와 플레이어 사이라 무릎 위까지만 온다 */
export const flowCurb: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  const bend = lumps(kit, 2)
  skin(kit, 'iron', {
    cells: [12, 6],
    at: (u, v) => {
      const x = (2 * u - 1) * (half + 0.05)
      const turn = (v - 0.5) * Math.PI
      const end = 1 - 0.9 * Math.abs(2 * u - 1) ** 14
      const wide = (depth / 2) * (0.94 + 0.06 * bend(x, 3))
      return [
        x,
        height * end * (0.88 + 0.1 * bend(x, v)) * Math.max(Math.cos(turn), 0) ** 0.7 - 0.01,
        wide * Math.sin(turn),
      ]
    },
    tone: ([x, , z]) => 1.15 + 0.3 * bend(2.2 * x, 2.2 * z),
  })
  // 묻힌 담장의 갓돌
  for (let i = 0; i < 3; i++) {
    if (i === kit.variant) continue
    const x = -half + 0.7 + i * 1.3
    kit
      .of('stone')
      .block([x, height - 0.12, -0.05], [1.05, 0.2, 0.5], 0.05, kit.between(0.85, 1.1), 0.04 * i, [
        kit.between(-0.08, 0.08),
        kit.between(-0.08, 0.08),
      ])
  }
}

/** 천장에서 흘러 굳어 바닥까지 이어진 기둥 */
export const flowPillar: Model = (kit, { width, height }, state) => {
  const r = width / 2
  const SIDES = 10
  // 여러 줄기가 꼬여 한 기둥이 되었다
  lathe(
    kit.of('iron'),
    SIDES,
    [
      { y: 0, radius: r * 1.12, tone: 1.3 },
      { y: 0.16, radius: r * 1.02, tone: 1.15 },
      { y: 0.5, radius: r * 0.72, tone: 1 },
      { y: 1.4, radius: r * 0.5, tone: 0.95 },
      { y: 0.55 * height, radius: r * 0.44, tone: 0.8 },
      { y: 0.8 * height, radius: r * 0.36, tone: 0.65 },
      // 천장에서 끊긴 끝. 넓은 윗면이 있으면 위에서 볼 때 검은 판으로 보인다
      { y: 0.94 * height, radius: r * 0.3, tone: 0.55 },
      { y: height, radius: r * 0.08, tone: 0.5 },
    ],
    { squash: 0.92 },
  )
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * TAU + kit.between(-0.3, 0.3)
    const [x, z] = [Math.cos(angle), Math.sin(angle)]
    const low = kit.between(0.2, 1.6)
    dribble(kit, [0.36 * r * x, 0.36 * r * z], height * kit.between(0.55, 0.88), low, 0.2)
  }
  if (state === 'warm') {
    lathe(
      kit.of('heat0'),
      SIDES,
      [
        { y: 0.85, radius: r * 0.665 },
        { y: 0.93, radius: r * 0.65 },
      ],
      { squash: 0.92, caps: 'none' },
    )
  }
}

/** 쏟아진 밤부터 꺼지지 않은 거리 등. 기둥은 휘었고 발치가 쇳물에 잠겼다 */
export const streetLamp: Model = (kit, { height, width }, state) => {
  const iron = kit.of('iron')
  const tip = 0.09
  const lean = (y: number) => tip * (y / height) ** 2
  lathe(
    iron,
    8,
    [
      { y: 0, radius: width * 0.5, tone: 1.4 },
      { y: 0.1, radius: width * 0.42, tone: 1.2 },
      { y: 0.3, radius: 0.16, tone: 1.3 },
      { y: 0.42, radius: 0.1 },
    ],
    { squash: 0.95 },
  )
  let y = 0.35
  for (const [to, radius] of [
    [1.25, 0.075],
    [2.1, 0.062],
    [height - 0.62, 0.052],
  ]) {
    beam(kit, 'iron', [lean(y), y, 0], [lean(to), to, 0], [2 * radius, 2 * radius], 0.02, 1.7)
    lathe(
      iron,
      6,
      [
        { y: to - 0.05, radius: radius * 2 },
        { y: to + 0.04, radius: radius * 1.6 },
      ],
      {
        x: lean(to),
        tone: 2,
        caps: 'both',
      },
    )
    y = to
  }
  // 화살촉처럼 갈라진 받침 넷과 큰 등
  const at: Point = [lean(height), height - 0.47, 0]
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * TAU + Math.PI / 4
    const [c, s] = [0.17 * Math.cos(angle), 0.17 * Math.sin(angle)]
    beam(
      kit,
      'iron',
      [at[0], height - 0.72, 0],
      [at[0] + c, height - 0.56, s],
      [0.04, 0.04],
      0,
      1.8,
    )
  }
  lantern(kit, at, 1.45, state !== 'out')
}

/** 골목 어귀의 첨두 아치. 이맛돌에 종이 새겨졌다 */
export const streetArch: Model = (kit, { width, height, depth }) => {
  const arch: Arch = { half: width / 2 - 0.72, spring: 2.1, rise: 2.05 }
  archStones(kit, arch, 6, 0.42, depth * 0.8)
  for (const side of [-1, 1]) {
    const x = side * (arch.half + 0.3)
    kit.of('stone').block([x, 0.22, 0], [0.78, 0.44, depth], 0.07, 1.05)
    for (let i = 0; i < 4; i++) {
      kit
        .of('stone')
        .block(
          [x, 0.44 + (i + 0.5) * 0.415, 0],
          [0.58, 0.4, depth * 0.82],
          0.05,
          kit.between(0.88, 1.12),
        )
    }
    dribble(kit, [x - side * 0.1, depth * 0.38], 2.9, kit.between(0.5, 1.4), 0.17)
    // 아치 위에 얹힌 돌
    for (let i = 0; i < 2; i++) {
      kit
        .of('stone')
        .block(
          [side * (arch.half - 0.15 + 0.1 * i), 3.05 + i * 0.42, -0.02],
          [0.95 - 0.35 * i, 0.4, depth * 0.7],
          0.05,
          kit.between(0.8, 1),
        )
    }
  }
  lathe(
    kit.of('bronze'),
    8,
    [
      { y: height - 0.72, radius: 0.24, tone: 1.6 },
      { y: height - 0.62, radius: 0.2 },
      { y: height - 0.38, radius: 0.13 },
      { y: height - 0.26, radius: 0.03 },
    ],
    { z: depth * 0.36, squash: 0.5, caps: 'both' },
  )
}

/** 물이 마른 수로의 가. 발목 높이라 막지 않는다 */
export const canalEdge: Model = (kit, { width, height, depth }) => {
  for (let i = 0; i < 4; i++) {
    const wide = width / 4
    if (kit.variant === 2 && i === 1) continue
    kit
      .of('stone')
      .block(
        [-width / 2 + (i + 0.5) * wide, height / 2 - 0.05, kit.between(-0.03, 0.03)],
        [wide - 0.03, height, depth],
        0.05,
        kit.between(0.72, 0.95),
        kit.between(-0.02, 0.02),
      )
  }
  box(kit.of('iron'), [width / 2 - 0.5, height, 0.02], [0.09, 0.14, 0.09], 1.7)
}

/** 광장의 마른 샘. 물 대신 식은 쇳물이 굳었다 */
export const streetWell: Model = (kit, { width, height }) => {
  const r = width / 2
  const SIDES = 12
  for (let i = 0; i < SIDES; i++) {
    kit.at(turned((i / SIDES) * TAU), () => {
      kit
        .of('stone')
        .block(
          [0, 0.3, r - 0.18],
          [(TAU * (r - 0.1)) / SIDES - 0.03, 0.6, 0.36],
          0.05,
          kit.between(0.82, 1.12),
        )
    })
  }
  const bend = lumps(kit, 1.2)
  lathe(kit.of('iron'), SIDES, [{ y: 0.44, radius: r - 0.3 }], { tone: 1.3 })
  lathe(kit.of('iron'), 8, [
    { y: 0.42, radius: 0.5, tone: 1.4 },
    { y: 0.7, radius: 0.26, tone: 1.2 },
    { y: 1.0 + 0.04 * bend(0, 0), radius: 0.2 },
  ])
  // 가운데의 작은 종 받침
  lathe(
    kit.of('bronze'),
    10,
    [
      { y: height - 0.6, radius: 0.36, tone: 1.6 },
      { y: height - 0.5, radius: 0.31 },
      { y: height - 0.2, radius: 0.2, tone: 1.2 },
      { y: height, radius: 0.05 },
    ],
    { caps: 'both' },
  )
}

/** 종의 몸. `hot`이면 아가리부터 달아올라 어깨까지 번진다 */
function bellBody(kit: PondKit, y: number, r: number, isHot: boolean): void {
  const tall = 1.55 * r
  const at = (k: number) => y + k * tall
  const lower: Material = isHot ? 'heat1' : 'bronze'
  const waist: Material = isHot ? 'heat0' : 'bronze'
  const crown: Material = 'bronze'
  lathe(kit.of(lower), 16, [
    { y: at(0), radius: r, tone: isHot ? 0.8 : 1.7 },
    { y: at(0.07), radius: r * 0.99, tone: isHot ? 0.62 : 1 },
    { y: at(0.2), radius: r * 0.82, tone: isHot ? 0.36 : 1.05 },
    { y: at(0.26), radius: r * 0.79 },
  ])
  lathe(kit.of(waist), 16, [
    { y: at(0.26), radius: r * 0.79, tone: isHot ? 0.85 : 0.95 },
    { y: at(0.44), radius: r * 0.71, tone: isHot ? 0.42 : 1 },
    { y: at(0.62), radius: r * 0.63, tone: isHot ? 0.2 : 1 },
    { y: at(0.68), radius: r * 0.62 },
  ])
  lathe(kit.of(crown), 16, [
    { y: at(0.68), radius: r * 0.62, tone: 1 },
    { y: at(0.88), radius: r * 0.54, tone: 1 },
    { y: at(0.97), radius: r * 0.34, tone: 1 },
    { y: at(1), radius: r * 0.12 },
  ])
  // 도드라진 테 셋. 달면 테가 먼저 식어 한 단 어둡다
  for (const [k, radius] of [
    [0.1, 1.0],
    [0.3, 0.8],
    [0.66, 0.65],
  ]) {
    lathe(
      kit.of(isHot ? 'heat0' : 'bronze'),
      16,
      [
        { y: at(k), radius: radius * r, tone: isHot ? 0.5 - 0.5 * k : 1.5 },
        { y: at(k + 0.035), radius: radius * r + 0.02, tone: isHot ? 0.3 - 0.3 * k : 1.9 },
        { y: at(k + 0.07), radius: radius * r - 0.03 },
      ],
      { caps: 'none' },
    )
  }
  lathe(kit.of(isHot ? 'heat1' : 'char'), 16, [{ y: at(0) + 0.02, radius: r * 0.9 }], {
    caps: 'both',
    tone: isHot ? 1 : 0.6,
  })
}

/** 종루 마당에 매단 종. 적열로 치면 되돌아 운다. 2막에서는 떨어져 앉는다 */
export const hangingBell: Model = (kit, { width, height }, state) => {
  const x = width / 2 - 0.22
  for (const side of [-1, 1]) {
    kit.of('stone').block([side * x, 0.2, 0], [0.62, 0.4, 1], 0.06, 1)
    beam(
      kit,
      'wood',
      [side * x, 0.3, 0],
      [side * x * 0.94, height - 0.2, 0],
      [0.32, 0.32],
      0.04,
      1.2,
    )
    beam(
      kit,
      'wood',
      [side * x, height - 1.25, 0],
      [side * x * 0.42, height - 0.35, 0],
      [0.18, 0.18],
      0.03,
      1.05,
    )
    for (const y of [1.1, 2.6]) {
      kit.of('iron').block([side * x * 0.98, y, 0], [0.4, 0.13, 0.4], 0.03, 1.7)
    }
  }
  beam(
    kit,
    'wood',
    [-width / 2, height - 0.2, 0],
    [width / 2, height - 0.2, 0],
    [0.38, 0.4],
    0.05,
    1.3,
  )
  const r = 1.02
  if (state === 'fallen') {
    // 끊어진 사슬과, 비스듬히 박힌 종
    for (const dx of [-0.12, 0.14]) {
      box(kit.of('iron'), [dx, height - 0.62, 0], [0.09, 0.5, 0.09], 1.8)
    }
    kit.at(
      ([px, py, pz]) => {
        const [c, s] = [Math.cos(0.32), Math.sin(0.32)]
        return [px * c - py * s + 0.1, py * c + px * s + 0.1, pz + 0.05]
      },
      () => bellBody(kit, -0.12, r, false),
    )
    kit.rubble(8, 0.95, 0.7, 0.3)
    return
  }
  // 떨어질 자리의 쇠 받침. 추 밑으로 몸이 들어가지 않는다(sim/street/world.ts의 BELL_REST)
  lathe(kit.of('iron'), 14, [
    { y: 0, radius: 0.94, tone: 1.1 },
    { y: 0.24, radius: 0.86, tone: 1.7 },
    { y: 0.26, radius: 0.62, tone: 1.3 },
    { y: 0.12, radius: 0.5, tone: 0.6 },
  ])
  kit.of('char').block([0, 0.1, 0], [0.9, 0.06, 0.9], 0.02, 0.6)
  const low = 1.9
  bellBody(kit, low, r, state === 'hot')
  const top = low + 1.55 * r
  for (const dx of [-0.16, 0.16]) {
    box(kit.of('iron'), [dx, (top + height - 0.4) / 2, 0], [0.1, height - 0.35 - top, 0.12], 1.8)
  }
  // 추
  lathe(kit.of('iron'), 8, [
    { y: low - 0.32, radius: 0.02 },
    { y: low - 0.2, radius: 0.17, tone: 1.8 },
    { y: low - 0.02, radius: 0.12, tone: 1.4 },
    { y: low + 0.2, radius: 0.05 },
  ])
}

/** 종루. 거리의 북동 끝에 서서 어디서나 보인다. 꼭대기는 굳은 천장에 박혔다 */
export const belfry: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  const face = depth / 2 - 0.55
  kit.at(shift(0, 0, face - 0.55), () =>
    masonry(kit, {
      ...{ left: -half + 0.7, right: half - 0.7, depth: 1.1, course: 0.72 },
      topAt: (x) => (Math.abs(x) < 2.6 ? height - 1 : height - 2.6 - 0.35 * Math.abs(x)),
    }),
  )
  // 문과 그 위의 종 셋이 걸렸던 긴 창
  const door: Arch = { half: 1.15, spring: 1.9, rise: 1.7 }
  opening(kit, { x: 0, sill: 0.05, arch: door, face, trim: 0.4 })
  plankDoor(kit, 0, 0.05, door, face + 0.05)
  for (const x of [-1.7, 0, 1.7]) {
    const tall = x === 0 ? 1.9 : 1.35
    opening(kit, {
      ...{ x, sill: 4.75, face, trim: 0.26 },
      arch: { half: 0.55, spring: tall, rise: 1 },
      fill: x === 0 ? 'fire' : 'char',
    })
    for (let i = 0; i < 3; i++) {
      kit
        .of('wood')
        .block([x, 5.1 + i * 0.5, face + 0.1], [1.05, 0.09, 0.24], 0.02, 0.9, 0, [0.5, 0])
    }
  }
  kit.of('stone').block([0, 4.45, face + 0.08], [width - 2.2, 0.3, 0.5], 0.06, 1.15)
  // 양옆의 버팀벽과 첨탑
  for (const side of [-1, 1]) {
    const x = side * (half - 0.65)
    for (const [y, tall, wide, out] of [
      [0.6, 1.2, 1.3, 1.15],
      [2.1, 1.8, 1.1, 1.0],
      [3.9, 1.8, 0.95, 0.85],
      [5.6, 1.6, 0.8, 0.7],
    ]) {
      kit
        .of('stone')
        .block(
          [x, y, face - 0.6 + out / 2],
          [wide, tall - 0.03, out],
          0.08,
          kit.between(0.88, 1.08),
        )
    }
    lathe(
      kit.of('stone'),
      4,
      [
        { y: 6.4, radius: 0.62, tone: 1.1 },
        { y: 8.1, radius: 0.04 },
      ],
      { x, z: face - 0.3, turn: Math.PI / 4 },
    )
    lantern(kit, [side * 1.95, 2.9, face + 0.5], 1.3)
    beam(
      kit,
      'iron',
      [side * 1.95, 3.3, face],
      [side * 1.95, 3.3, face + 0.5],
      [0.07, 0.07],
      0,
      1.6,
    )
  }
  lathe(
    kit.of('stone'),
    4,
    [
      { y: height - 1.6, radius: 1.3, tone: 0.8 },
      { y: height, radius: 0.06 },
    ],
    { z: face - 0.6, turn: Math.PI / 4 },
  )
  for (const [x, low, wide] of [
    [-3.0, 1.2, 0.4],
    [-2.55, 3.1, 0.28],
    [2.75, 2.2, 0.36],
    [3.2, 0.8, 0.3],
    [0.9, 7.0, 0.3],
  ])
    dribble(kit, [x, face + 0.12], height - 1.6, low, wide)
  apron(kit, {
    ...{ half: half - 0.05, back: face - 0.2, reach: 0.72, height: 0.55 },
    cells: [20, 5],
  })
}

/** 거리로 내려가는 구멍. 갈라진 굳은 쇳물 밑으로 층계가 들고 그 끝에 거리의 창이 보인다 */
/** 어귀를 막은 껍질의 조각. 열릴 때 이대로 떨어진다(world/mouthBreak.ts). 어귀의 정면이 +z다 */
export const PLUG_SHARDS = [
  { at: [0, 1.5, 0.98], size: 1.15 },
  { at: [-0.95, 0.9, 0.92], size: 1.05 },
  { at: [0.98, 1, 0.92], size: 1.08 },
  { at: [-0.72, 2.12, 0.8], size: 0.95 },
  { at: [0.7, 2.2, 0.8], size: 0.92 },
  { at: [0.05, 0.5, 1.16], size: 1.05 },
  { at: [-0.05, 2.72, 0.72], size: 0.78 },
] as const
/** 조각이 제 면에서 돌아간 각(라디안) */
export const shardTilt = (index: number): number => index * 1.3

/** 어귀를 막은 굳은 쇳물. 이마에서 쏟아져 층계를 덮고, 겉은 금이 간 껍질이다 */
function mouthPlug(kit: PondKit, front: number): void {
  const bend = lumps(kit, 1.5)
  const top = 3.35
  skin(kit, 'iron', {
    cells: [14, 10],
    at: (u, v) => {
      const across = 2 * u - 1
      const y = top * (1 - v) ** 0.9
      const round = Math.sqrt(Math.max(1 - (Math.max(y - 1.2, 0) / (top - 1.2)) ** 2, 0))
      const half = 0.25 + 1.55 * round + 0.35 * v ** 3
      const belly = Math.sqrt(Math.max(1 - across ** 2, 0))
      const out = 0.24 + 0.24 * v + 0.85 * v ** 5
      return [
        half * across * (1 + 0.05 * bend(0, 3 * v)),
        y - 0.03,
        0.45 +
          (out + 0.07 * bend(2.2 * across, 2.6 * v)) * belly * Math.min(1, (front - 0.4) / 0.9),
      ]
    },
    tone: ([x, y]) => 0.8 + 0.25 * bend(1.7 * x, 1.7 * y),
  })
  PLUG_SHARDS.forEach(({ at: [x, y, z], size }, i) => {
    const [c, s] = [Math.cos(shardTilt(i)), Math.sin(shardTilt(i))]
    kit.at(
      ([px, py, pz]) => [
        x + size * (px * c - py * s),
        y + size * (px * s + py * c),
        z + size * pz - 0.12,
      ],
      () => shard(kit, SHARD),
    )
  })
}

const SHARD = { width: 1.4, height: 1.2, depth: 0.5 }
function shard(kit: PondKit, { width, height, depth }: typeof SHARD): void {
  const outline = [
    [-0.5, -0.32],
    [-0.12, -0.5],
    [0.36, -0.4],
    [0.5, 0.06],
    [0.2, 0.5],
    [-0.34, 0.38],
  ].map(([x, y]): [number, number] => [x * width, y * height])
  prism(kit.of('iron'), outline, -depth / 2, depth / 2, 1.2)
  // 겉에 붙은 도톰한 켜
  kit.of('iron').block([0.04, -0.02, depth / 2], [0.55 * width, 0.5 * height, 0.12], 0.05, 1.7)
}
export const plugShard: Model = (kit, size) => shard(kit, size)

export const streetMouth: Model = (kit, { width, height, depth }, state) => {
  const isShut = state === 'shut'
  const front = depth / 2
  const arch: Arch = { half: 1.5, spring: 1.3, rise: 1.6 }
  const wallZ = 0.3
  const stone = kit.of('stone')
  kit.at(shift(0, 0, wallZ), () => {
    archStones(kit, arch, 6, 0.46, 0.9)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        stone.block(
          [side * (arch.half + 0.24), (i + 0.5) * 0.433, 0],
          [0.5, 0.42, 0.9],
          0.06,
          kit.between(0.9, 1.12),
        )
      }
    }
  })
  box(kit.of('char'), [0, 1.45, wallZ - 0.4], [2 * arch.half + 0.2, 2.9, 0.08], 0.35)
  // 어둠 속에 아래로 멀어지는 지붕과 켜진 창. 막혀 있으면 보이지 않는다
  const homes = [
    [-0.95, 0.75, 0.16, 0.22],
    [-0.62, 1.05, 0.12, 0.17],
    [-0.1, 0.9, 0.13, 0.19],
    [0.42, 1.25, 0.1, 0.14],
    [0.85, 0.8, 0.15, 0.2],
    [0.2, 1.65, 0.07, 0.1],
  ]
  for (const [x, y, w, h] of isShut ? [] : homes) {
    box(kit.of('fire'), [x, y, wallZ - 0.34], [w, h, 0.03], 1)
    prism(
      kit.of('stone'),
      [
        [x - w * 1.9, y + h * 0.8],
        [x + w * 1.9, y + h * 0.8],
        [x, y + h * 2],
      ],
      wallZ - 0.36,
      wallZ - 0.32,
      0.35,
    )
  }
  // 층계 넷이 문지방으로 내려앉는다
  for (let i = 0; i < 4; i++) {
    stone.block(
      [0, 0.32 - i * 0.075, front - 0.2 - i * 0.28],
      [2 * arch.half - 0.1, 0.16, 0.3],
      0.03,
      1.1 - 0.16 * i,
    )
  }
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.6)
    stone.block([x, 0.4, front - 0.45], [0.7, 0.8, 0.7], 0.08, 1.1)
    beam(kit, 'iron', [x, 0.8, front - 0.45], [x, 2.1, front - 0.45], [0.11, 0.11], 0.02, 1.7)
    lantern(kit, [x, 2.4, front - 0.45], 1.5, !isShut)
  }
  // 위를 덮은 굳은 쇳물. 아치의 이마로 흘러내렸다
  const bend = lumps(kit, 2.6)
  skin(kit, 'iron', {
    cells: [16, 6],
    at: (u, v) => {
      const angle = Math.PI * u
      // 아치의 이마에서 뒤로 내려앉는다
      const [shrink, out] = [Math.cos((v * Math.PI) / 2), Math.sin((v * Math.PI) / 2)]
      const swell = 1 + 0.07 * bend(3 * u, 2 * v) * Math.sin(Math.PI * u)
      return [
        (width / 2 - 0.1) * Math.cos(angle) * (0.75 + 0.25 * shrink) * swell,
        (height - 0.1) * Math.sin(angle) ** 0.7 * shrink ** 0.7 * swell - 0.02,
        wallZ + 0.35 - out * (depth / 2 + wallZ + 0.3),
      ]
    },
    tone: ([x, , z]) => 1.05 + 0.3 * bend(2 * x, 2 * z),
  })
  // 굳은 겉의 앞 끝. 말려 내려와 아치의 이마에 붙는다
  skin(kit, 'iron', {
    cells: [16, 2],
    at: (u, v) => {
      const angle = Math.PI * (1 - u)
      const swell = (1 + 0.07 * bend(3 * (1 - u), 0) * Math.sin(Math.PI * u)) * (1 - v) + 0.68 * v
      return [
        (width / 2 - 0.1) * Math.cos(angle) * swell,
        (height - 0.1) * Math.sin(angle) ** 0.7 * swell - 0.02,
        wallZ + 0.35 + 0.16 * Math.sin(Math.PI * v) - 0.1 * v,
      ]
    },
    tone: () => 0.85,
  })
  for (const [x, low] of [
    [-1.75, 1.2],
    [-1.1, 2.5],
    [0.95, 2.35],
    [1.7, 0.9],
    [2.1, 1.7],
  ])
    dribble(kit, [x, wallZ + 0.42], 3.5 - 0.3 * Math.abs(x), low, 0.21)
  if (isShut) mouthPlug(kit, front)
}

/** 거리 안쪽의 나가는 자리. 층계가 천장의 틈으로 오르고 바깥의 푸른 빛이 든다 */
export const streetStair: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  const stone = kit.of('stone')
  const STEPS = 9
  for (let i = 0; i < STEPS; i++) {
    const y = ((i + 1) * 3.1) / STEPS
    const z = depth / 2 - 0.12 - (i * (depth - 0.3)) / STEPS
    stone.block([0, y / 2, z], [2.5, y, 0.3], 0.03, kit.between(0.88, 1.08))
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const tall = 1.2 + i * 0.75
      stone.block(
        [side * 1.55, tall / 2, depth / 2 - 0.35 - i * 0.55],
        [0.46, tall, 0.53],
        0.06,
        kit.between(0.8, 1.02),
      )
    }
    dribble(kit, [side * 2.0, depth * 0.1], height - 0.4, 0.5, 0.3)
    lantern(kit, [side * 1.55, 1.52, depth / 2 - 0.35], 1.3)
  }
  // 바깥 하늘이 보이는 틈
  const gap: Flat[] = [
    [-1.05, 2.7],
    [0.95, 2.6],
    [1.25, 3.7],
    [0.5, 4.35],
    [-0.7, 4.2],
    [-1.25, 3.5],
  ]
  prism(kit.of('sky'), gap, -depth / 2 + 0.16, -depth / 2 + 0.2)
  for (const [x, y, w, h] of [
    [-1.72, 2.6, 1.38, 3.9],
    [1.71, 2.5, 1.38, 3.8],
    [0, 4.35, 2.6, 0.55],
  ])
    kit.of('iron').block([x, y, -depth / 2 + 0.3], [w, h, 0.55], 0.2, 0.9, 0, [0, 0.04 * x])
  apron(kit, { half: half + 0.03, back: -0.1, reach: 0.8, height: 0.5, cells: [12, 4] })
}

/** 마을의 의뢰판. 지붕을 인 널에 종이가 겹겹이 붙었고 위에 작은 종이 달렸다 */
export const questBoard: Model = (kit, { width, height, depth }) => {
  const half = width / 2 - 0.25
  const wood = kit.of('wood')
  for (const side of [-1, 1]) {
    beam(kit, 'wood', [side * half, 0, 0], [side * half, height - 0.42, 0], [0.18, 0.2], 0.03, 1.2)
    kit.of('stone').block([side * half, 0.1, 0], [0.42, 0.24, 0.46], 0.05, 1)
    beam(
      kit,
      'wood',
      [side * half, 0.5, 0.05],
      [side * (half - 0.42), 0.86, 0.05],
      [0.1, 0.1],
      0,
      1,
    )
  }
  // 널 다섯 장
  for (let i = 0; i < 5; i++) {
    wood.block(
      [0, 0.93 + i * 0.27, -0.02],
      [2 * half - 0.16, 0.255, 0.08],
      0.015,
      kit.between(0.85, 1.1),
    )
  }
  for (const y of [0.76, 2.16]) {
    beam(kit, 'wood', [-half, y, 0.03], [half, y, 0.03], [0.1, 0.16], 0.02, 1.45)
  }
  // 종이. 크기와 기울기가 다르고 빨간 밀랍이나 놋못으로 붙였다
  const papers = [
    [-0.82, 1.72, 0.46, 0.6, 0.05],
    [-0.28, 1.6, 0.42, 0.52, -0.07],
    [0.24, 1.78, 0.4, 0.46, 0.04],
    [0.8, 1.66, 0.48, 0.64, -0.03],
    [-0.62, 1.1, 0.5, 0.4, -0.05],
    [0.02, 1.08, 0.38, 0.5, 0.08],
    [0.62, 1.12, 0.44, 0.4, 0.03],
  ] as const
  papers.forEach(([x, y, w, h, tip], i) => {
    const [c, s] = [Math.cos(tip), Math.sin(tip)]
    kit.at(
      ([px, py, pz]) => [x + px * c - py * s, y + px * s + py * c, 0.035 + 0.006 * i + pz],
      () => {
        box(kit.of('linen'), [0, 0, 0], [w, h, 0.012], i % 3 === 1 ? 0.85 : 1.15)
        // 글줄과 그림이 있는 자리
        for (let k = 0; k < 4; k++) {
          const wide = w * (k === 3 ? 0.4 : 0.72)
          box(
            kit.of('char'),
            [(wide - w * 0.72) / 2, h * (0.08 - 0.13 * k), 0.008],
            [wide, 0.018, 0.004],
            1,
          )
        }
        box(kit.of('char'), [0, h * 0.27, 0.008], [w * 0.3, h * 0.2, 0.004], 1.6)
        lathe(
          kit.of(i % 2 ? 'brass' : 'dyed'),
          6,
          [
            { y: 0, radius: 0.035 },
            { y: 0.02, radius: 0.03 },
          ],
          { z: 0, x: 0, tone: 1.6 },
        )
        box(kit.of(i % 2 ? 'brass' : 'dyed'), [0, h * 0.42, 0.018], [0.06, 0.06, 0.03], 1.8)
      },
    )
  })
  // 지붕
  slates(kit, width / 2, [height - 0.52, depth / 2 + 0.05], [height - 0.12, 0], {
    ...{ rows: 2, count: 8, lost: 0.03 },
  })
  kit.at(turned(Math.PI), () =>
    slates(kit, width / 2, [height - 0.52, depth / 2 + 0.05], [height - 0.12, 0], {
      ...{ rows: 2, count: 8, lost: 0.03 },
    }),
  )
  beam(
    kit,
    'wood',
    [-width / 2, height - 0.08, 0],
    [width / 2, height - 0.08, 0],
    [0.12, 0.14],
    0.02,
    1.3,
  )
  // 왼쪽에 등, 오른쪽에 알리는 작은 종
  kit.at(shift(-half + 0.02, 1.76, 0.2), () => lantern(kit, [0, 0, 0], 0.95))
  beam(kit, 'iron', [-half, 2.05, 0.05], [-half, 2.05, 0.32], [0.05, 0.05], 0, 1.7)
  lathe(
    kit.of('bronze'),
    8,
    [
      { y: 1.62, radius: 0.17, tone: 1.8 },
      { y: 1.68, radius: 0.14 },
      { y: 1.86, radius: 0.09, tone: 1.2 },
      { y: 1.93, radius: 0.02 },
    ],
    { x: half - 0.03, z: 0.2, caps: 'both' },
  )
  beam(kit, 'iron', [half, 1.97, 0.05], [half, 1.97, 0.34], [0.05, 0.05], 0, 1.7)
}
