// 숯막 마을과 그 둘레의 큰 소품(02의 4.2절): 재를 인 통나무 오두막, 숯 더미, 쓰러진 거목, 들린 뿌리.
// 카메라가 앞(+z)의 위에서 내려다보므로 문과 등과 삽은 모두 앞에 둔다.
import { dress } from './dressing.ts'
import type { MeshBuilder, Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import { beam, box, lathe, type Material, type PondKit, type Ring } from './pondKit.ts'
import { lantern } from './villageMesh.ts'

/** x로 눕힌 통나무. 양 끝의 마구리가 그을렸다 */
function logX(
  kit: PondKit,
  [x, y, z]: Point,
  half: number,
  radius: number,
  tone: number,
  material: Material = 'wood',
): void {
  kit.at(
    ([a, b, c]) => [x + b, y - a, z + c],
    () => {
      const rings: Ring[] = [
        { y: -half, radius: radius * 0.94, tone: 0.42 },
        { y: -half + 0.22, radius, tone },
        { y: half - 0.22, radius, tone: 0.42 },
        { y: half, radius: radius * 0.94, tone: 0.4 },
      ]
      lathe(kit.of(material), 6, rings, { caps: 'both', turn: Math.PI / 6 })
    },
  )
}

/**
 * 통나무 오두막 5.0 × 3.6 × 4.0. 통나무를 뉘어 쌓은 벽에 널지붕을 얹었고 지붕에 재가 두껍게 쌓였다.
 * 앞의 처마 밑에 문과 창과 매단 등이 있다
 */
export const logHut: Model = (kit, { width, height, depth }) => {
  const [halfX, halfZ] = [width / 2 - 0.12, depth / 2]
  /** 벽의 앞면과 처마의 끝 */
  const [face, back] = [halfZ - 0.75, -halfZ + 0.3]
  const ROWS = 6
  const r = 0.17
  const wall = 0.12 + ROWS * 2 * r
  const deep = (face - back) / 2
  const middle = (face + back) / 2
  kit.of('stone').block([0, 0.07, middle], [2 * halfX - 0.1, 0.2, 2 * deep + 0.2], 0.05, 0.7)
  // 속이 비치지 않게 막은 몸
  box(kit.of('iron'), [0, 0.95, middle], [2 * halfX - 0.4, 1.9, 2 * deep - 0.16], 0.35)
  for (let row = 0; row < ROWS; row++) {
    const y = 0.16 + r + row * 2 * r
    const tone = kit.between(0.72, 1.02)
    logX(kit, [0, y, face], halfX, r, tone)
    logX(kit, [0, y, back], halfX, r, tone * 0.85)
    for (const side of [-1, 1]) {
      const x = side * (halfX - 0.24)
      beam(
        kit,
        'wood',
        [x, y + r * 0.5, back - 0.12],
        [x, y + r * 0.5, face + 0.24],
        [2 * r - 0.03, 2 * r - 0.03],
        0.05,
        kit.between(0.7, 1),
      )
    }
  }
  // 박공. 지붕의 두 쪽이 만나는 데까지 널을 세웠다
  const top = height - 0.34
  const ridge = middle + 0.1
  for (const side of [-1, 1]) {
    const x = side * (halfX - 0.24)
    const gable: Point[] = [
      [x, wall - 0.05, back],
      [x, top - 0.1, ridge],
      [x, wall - 0.05, face],
    ]
    kit.of('wood').face(side > 0 ? gable : [...gable].reverse(), 0.62)
  }
  // 두 쪽 지붕. 앞은 처마를 길게 뺐다
  const eaves = [
    { z: halfZ - 0.02, y: wall - 0.16 },
    { z: -halfZ + 0.02, y: wall - 0.02 },
  ]
  for (const { z, y } of eaves) {
    const away = Math.sign(z - ridge)
    const BOARDS = 9
    for (let i = 0; i < BOARDS; i++) {
      const x = (i + 0.5 - BOARDS / 2) * (width / BOARDS)
      const lift = kit.between(-0.03, 0.03)
      beam(
        kit,
        'wood',
        [x, y + lift, z],
        [x, top + lift, ridge - away * 0.03],
        [0.09, width / BOARDS - 0.02],
        0,
        kit.between(0.5, 0.82),
      )
    }
    ashQuilt(kit, width, [y + 0.06, z - away * 0.3], [top + 0.08, ridge], away)
  }
  // 용마루에 쌓인 재
  beam(
    kit,
    'ash',
    [-width / 2 + 0.2, top + 0.12, ridge],
    [width / 2 - 0.2, top + 0.12, ridge],
    [0.2, 0.62],
    0.08,
    0.86,
  )
  // 흙으로 빚은 굴뚝
  lathe(
    kit.of('clay'),
    7,
    [
      { y: top - 0.9, radius: 0.3, tone: 0.8 },
      { y: height - 0.12, radius: 0.22, tone: 0.62 },
      { y: height - 0.12, radius: 0.28, tone: 0.5 },
      { y: height, radius: 0.26, tone: 0.2 },
    ],
    { x: 0.3 * width, z: back + 0.62 },
  )
  // 문과 창
  for (let i = 0; i < 4; i++) {
    box(
      kit.of('wood'),
      [-0.95 + i * 0.25, 0.94, face + 0.2],
      [0.24, 1.6, 0.08],
      kit.between(1.05, 1.35),
    )
  }
  for (const y of [0.45, 1.35]) box(kit.of('iron'), [-0.57, y, face + 0.25], [0.96, 0.08, 0.04], 2)
  for (const x of [-1.16, 0.02])
    beam(kit, 'wood', [x, 0.1, face + 0.2], [x, 1.86, face + 0.2], [0.14, 0.12], 0, 0.9)
  box(kit.of('wood'), [1.18, 1.18, face + 0.18], [0.86, 0.72, 0.06], 1.1)
  box(kit.of('pane'), [1.18, 1.18, face + 0.22], [0.64, 0.5, 0.04], 0.7)
  box(kit.of('iron'), [1.18, 1.18, face + 0.25], [0.05, 0.52, 0.04], 1)
  box(kit.of('iron'), [1.18, 1.18, face + 0.25], [0.66, 0.05, 0.04], 1)
  // 처마 기둥과 등
  for (const side of [-1, 1]) {
    const x = side * (halfX - 0.16)
    beam(kit, 'wood', [x, 0, halfZ - 0.24], [x, wall - 0.2, halfZ - 0.24], [0.15, 0.15], 0.03, 1)
  }
  lantern(kit, 0.32, wall - 0.12, halfZ - 0.24, 0.26)
  // 처마 밑의 살림
  if (kit.variant === 0) dress(kit, 'bucket', [halfX - 0.62, 0, face + 0.44], { turn: 0.6 })
  if (kit.variant === 1) dress(kit, 'bag', [halfX - 0.62, 0, face + 0.4], { scale: 0.7 })
  if (kit.variant === 2)
    dress(kit, 'axe', [halfX - 0.6, 0.05, face + 0.34], { lean: -0.2, scale: 0.95 })
}

/** 지붕을 덮은 재. 처마 쪽의 끝이 들쭉날쭉하게 흘러내렸다 */
function ashQuilt(
  kit: PondKit,
  width: number,
  [lowY, lowZ]: readonly [number, number],
  [topY, topZ]: readonly [number, number],
  away: number,
): void {
  const mesh = kit.of('ash')
  const PATCHES = 7
  const edge = Array.from({ length: PATCHES + 1 }, () => kit.between(0, 0.34))
  const at = (i: number, t: number, lift: number): Point => [
    (i / PATCHES - 0.5) * (width - 0.3),
    lowY + (topY - lowY) * t + lift,
    lowZ + (topZ - lowZ) * t,
  ]
  const quad = (points: Point[], tone: number) =>
    mesh.face(away > 0 ? points : [...points].reverse(), tone)
  for (let i = 0; i < PATCHES; i++) {
    const [a, b] = [edge[i], edge[i + 1]]
    const tone = kit.between(0.72, 0.95)
    quad([at(i, a, 0.03), at(i + 1, b, 0.03), at(i + 1, b, 0.13), at(i, a, 0.13)], 0.55 * tone)
    quad([at(i, a, 0.13), at(i + 1, b, 0.13), at(i + 1, 1, 0.1), at(i, 1, 0.1)], tone)
  }
}

/** 숯 더미 2.8 × 1.2 × 2.2. 구워 낸 숯을 널로 막아 쌓고 삽을 꽂았다 */
export const charHeap: Model = (kit, { width, height, depth }) => {
  const [halfX, halfZ] = [width / 2, depth / 2]
  const mesh = kit.of('char')
  const SIDES = 11
  const bulge = Array.from({ length: SIDES }, () => kit.between(0.88, 1))
  const at = (side: number, k: number, y: number): Point => {
    const angle = ((side % SIDES) / SIDES) * 2 * Math.PI
    const out = k * bulge[side % SIDES]
    return [(halfX - 0.06) * out * Math.cos(angle), y, (halfZ - 0.06) * out * Math.sin(angle)]
  }
  const rings = [
    [1, 0],
    [0.94, 0.4 * height],
    [0.62, 0.72 * height],
    [0.22, 0.94 * height],
  ] as const
  for (let i = 0; i + 1 < rings.length; i++) {
    const [[a, low], [b, high]] = [rings[i], rings[i + 1]]
    for (let side = 0; side < SIDES; side++) {
      mesh.face(
        [at(side, a, low), at(side, b, high), at(side + 1, b, high), at(side + 1, a, low)],
        kit.between(0.6, 1.15),
      )
    }
  }
  mesh.face(
    Array.from({ length: SIDES }, (_, i) => at(SIDES - 1 - i, 0.22, 0.94 * height)),
    1,
  )
  // 겉에 박힌 숯토막. 자른 면이 빛을 받는다
  for (let i = 0; i < 20; i++) {
    const angle = i * 2.4
    const k = Math.sqrt((i + 0.5) / 20) * 0.86
    const y = height * (0.98 - 0.62 * k * k)
    const long = kit.between(0.24, 0.42)
    mesh.block(
      [halfX * k * Math.cos(angle), y - 0.05, halfZ * k * Math.sin(angle)],
      [long, 0.13, 0.13],
      0.025,
      kit.between(0.8, 1.7),
      kit.between(0, Math.PI),
    )
  }
  mesh.block([0, height - 0.07, 0], [0.32, 0.13, 0.2], 0.03, 1.5, 0.4)
  // 앞을 막은 널
  for (const y of [0.16, 0.4])
    beam(kit, 'wood', [-halfX, y, halfZ - 0.03], [halfX, y, halfZ - 0.03], [0.2, 0.05], 0, 0.95)
  for (const side of [-1, 1]) {
    beam(
      kit,
      'wood',
      [side * (halfX - 0.1), 0, halfZ],
      [side * (halfX - 0.1), 0.62, halfZ],
      [0.1, 0.09],
      0,
      1.1,
    )
  }
}

/** 옹이 진 줄기의 겉면. 세로 골이 패여 있다. `knots`는 x를 따라 놓인 단이다 */
function bark(
  mesh: MeshBuilder,
  sides: number,
  knots: readonly { x: number; y: number; z: number; radius: number; tone: number }[],
  squashed: number,
): void {
  const at = (k: number, side: number): Point => {
    const { x, y, z, radius } = knots[k]
    const angle = (side / sides) * 2 * Math.PI
    const r = radius * (side % 2 === 0 ? 1 : 0.86)
    return [x, y + r * Math.sin(angle), z + squashed * r * Math.cos(angle)]
  }
  for (let k = 0; k + 1 < knots.length; k++) {
    for (let side = 0; side < sides; side++) {
      const tone = knots[k].tone * (side % 2 === 0 ? 1.08 : 0.8)
      mesh.face([at(k, side), at(k + 1, side), at(k + 1, side + 1), at(k, side + 1)], tone)
    }
  }
  const lid = (k: number) => Array.from({ length: sides }, (_, side) => at(k, side))
  mesh.face(lid(0), 0.3)
  mesh.face(lid(knots.length - 1).reverse(), 0.3)
}

/**
 * 쓰러진 거목의 한 토막 12 × 2.8 × 3.0. 속까지 탄 줄기에 재가 쌓였고, 부러진 가지가 위로 섰다.
 * 여럿을 이어 놓으면 골짜기를 가로지른 나무 한 그루가 된다
 */
export const fallenGiant: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  const r = Math.min(depth / 2, 1.5)
  const middle = height - r - 0.62
  const SPANS = 6
  const knots = Array.from({ length: SPANS + 1 }, (_, i) => {
    const isEnd = i === 0 || i === SPANS
    return {
      x: -half + (width * i) / SPANS,
      y: middle + (isEnd ? 0 : kit.between(-0.06, 0.06)),
      z: 0,
      radius: r * (isEnd ? 0.95 : kit.between(0.92, 1)),
      tone: kit.between(0.5, 0.8),
    }
  })
  bark(kit.of('char'), 16, knots, 1)
  // 껍질이 벗겨져 드러난 속살
  for (let i = 0; i < 5; i++) {
    const x = -half + 1.2 + (i * (width - 2.4)) / 4
    const angle = kit.between(0.5, 1.2)
    const [y, z] = [middle + r * 0.93 * Math.sin(angle), r * 0.93 * Math.cos(angle)]
    kit
      .of('wood')
      .block([x, y, z], [kit.between(1, 1.8), 0.1, 0.34], 0.03, kit.between(0.45, 0.7), 0, [
        angle - Math.PI / 2,
        0,
      ])
  }
  // 등에 쌓인 재
  for (let i = 0; i < 6; i++) {
    const x = -half + 0.9 + (i * (width - 1.8)) / 5
    kit
      .of('ash')
      .block(
        [x, middle + r * 0.95, kit.between(-0.16, 0.12)],
        [kit.between(2.1, 2.6), kit.between(0.14, 0.26), kit.between(0.8, 1.5)],
        0.09,
        kit.between(0.7, 0.95),
        kit.between(-0.12, 0.12),
      )
  }
  // 부러진 가지
  const LIMBS = [
    [-0.62, -0.3, 1],
    [0.12, 0.25, 0.8],
    [0.7, -0.15, 0.92],
  ] as const
  for (const [along, lean, tall] of LIMBS) {
    const x = along * half
    const from: Point = [x, middle + 0.6 * r, -0.2]
    const to: Point = [x + lean, middle + r + (height - middle - r) * tall, -0.35]
    beam(kit, 'char', from, to, [0.36, 0.34], 0.06, 0.75)
  }
  kit.rubble(5, half - 0.4, depth / 2 - 0.1, 0.24)
}

/** 땅에서 들린 거목의 뿌리 6 × 4.4 × 2.2. 흙덩이를 문 채 부챗살로 뻗었다 */
export const giantRoots: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  const hub: Point = [0, 0.42 * height, 0]
  // 뿌리가 문 흙덩이
  const clods = kit.of('stone')
  for (let i = 0; i < 13; i++) {
    const angle = (i / 13) * 2 * Math.PI
    const away = i % 2 === 0 ? 0.4 : 0.2
    clods.block(
      [
        hub[0] + away * half * Math.cos(angle),
        Math.max(hub[1] + away * height * 0.62 * Math.sin(angle), 0.4),
        kit.between(-0.22, 0.12) * depth,
      ],
      [kit.between(1, 1.45), kit.between(0.8, 1.15), 0.5 * depth],
      0.16,
      kit.between(0.42, 0.68),
      kit.between(-0.16, 0.16),
      [0, kit.between(-0.5, 0.5)],
    )
  }
  // 부챗살로 뻗은 뿌리. 끝이 가늘다
  const ROOTS = 11
  for (let i = 0; i < ROOTS; i++) {
    const angle = -0.12 * Math.PI + (i / (ROOTS - 1)) * 1.24 * Math.PI
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    const reach = i % 2 === 0 ? 1 : 0.84
    const point = (k: number, bend: number): Point => [
      Math.max(Math.min(hub[0] + k * reach * (half - 0.12) * c + bend, half - 0.1), -half + 0.1),
      Math.max(hub[1] + k * reach * (height - hub[1] - 0.12) * s, 0.12),
      (0.1 + 0.26 * k) * depth,
    ]
    const elbow = point(0.62, kit.between(-0.2, 0.2))
    beam(kit, 'char', point(0.12, 0), elbow, [0.36, 0.34], 0.05, kit.between(0.6, 0.85))
    beam(kit, 'char', elbow, point(1, 0), [0.2, 0.18], 0, kit.between(0.7, 0.95))
  }
  beam(
    kit,
    'char',
    [0, height - 0.5, 0.1 * depth],
    [0.12, height, 0.12 * depth],
    [0.16, 0.16],
    0,
    0.8,
  )
  // 뒤로 이어진 줄기의 그루
  for (const [side, tone] of [
    [-1, 0.5],
    [1, 0.62],
  ] as const) {
    kit.of('char').block([side * 0.5, hub[1], -0.3 * depth], [1, 1.7, 0.38 * depth], 0.2, tone)
  }
  kit.rubble(6, half - 0.5, depth / 2 - 0.2, 0.3)
}
