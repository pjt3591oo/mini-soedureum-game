// 물목 마을 한가운데의 큰 살림(04의 9.4절). 종 둘레에 서서 멀리서도 덩어리로 읽힌다.
// 카메라가 앞(+z)의 위에서 내려다보므로 높은 것은 뒤에, 낮은 것은 앞에 쌓는다. 값을 매긴 것처럼 늘어놓지 않는다.
import { dress } from './dressing.ts'
import type { Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import { beam, box, lathe, type Material, type PondKit, prism, turned } from './pondKit.ts'
import { coals, forgedBar, lantern, wheel } from './villageMesh.ts'

/** 껍질을 두른 통나무. 두 끝은 희게 베인 자리다 */
function log(kit: PondKit, a: Point, b: Point, radius: number, tone = 1): void {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const long = Math.hypot(dx, dz)
  kit.at(turned(Math.atan2(dz, dx), ...a), () =>
    kit.at(
      // 선 기둥을 x축으로 눕힌다
      ([x, y, z]) => [y, -x + (dy * y) / long, z],
      () => {
        lathe(
          kit.of('wood'),
          7,
          [
            { y: 0, radius },
            { y: long, radius: radius * 0.94 },
          ],
          { tone },
        )
        for (const [y, isTop] of [
          [0, false],
          [long, true],
        ] as const) {
          const face = Array.from({ length: 7 }, (_, i): Point => {
            const angle = (i / 7) * 2 * Math.PI
            return [radius * Math.cos(angle), y, radius * Math.sin(angle)]
          })
          kit.of('sack').face(isTop ? face.reverse() : face, 0.85)
        }
      },
    ),
  )
}

/** 천을 덮고 줄로 묶은 네모난 짐 */
function tarp(kit: PondKit, [x, z]: readonly [number, number], material: Material): void {
  const cloth = kit.of(material)
  cloth.block([x, 0.52, z], [1.0, 1.04, 1.5], 0.12, 1)
  cloth.block([x + 0.03, 1.2, z - 0.1], [0.84, 0.46, 1.14], 0.16, 1.18)
  // 바닥에 끌리는 단
  for (const side of [-1, 1])
    box(cloth, [x + side * 0.5, 0.13, z], [0.09, 0.26, 1.42 - 0.1 * side], 0.8)
  box(cloth, [x, 0.13, z + 0.76], [0.92, 0.26, 0.07], 0.85)
  for (const at of [-0.42, 0.36]) {
    box(kit.of('sack'), [x, 0.6, z + at], [1.05, 0.98, 0.07], 1.3)
    box(kit.of('sack'), [x + 0.03, 1.24, z + at], [0.9, 0.44, 0.07], 1.3)
  }
}

// ── 무기 진열대 ────────────────────────────────────────────────

/** 벼려 낸 칼과 도끼를 세워 식히는 큰 틀. 앞에는 방패를 기대고 옆에 숫돌이 돈다 */
export const armsRack: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  const back = -depth / 2 + 0.16
  for (const side of [-1, 1]) {
    const x = side * (half - 0.13)
    beam(kit, 'wood', [x, 0, back], [x, height, back], [0.2, 0.2], 0.03, 1.25)
    beam(kit, 'wood', [x, 0.09, back - 0.1], [x, 0.09, depth / 2], [0.18, 0.18], 0.03, 1)
    beam(kit, 'wood', [x, 0.12, depth / 2 - 0.16], [x, 1.15, back], [0.12, 0.12], 0, 1.1)
    box(kit.of('iron'), [x, height - 0.22, back], [0.25, 0.1, 0.25], 1.9)
  }
  for (const [y, tall] of [
    [height - 0.28, 0.2],
    [1.02, 0.15],
  ])
    beam(kit, 'wood', [-half + 0.1, y, back], [half - 0.1, y, back], [tall, 0.14], 0.02, 1.35)
  kit.of('wood').block([0, 0.24, back + 0.2], [width - 0.3, 0.14, 0.4], 0.02, 1.1)

  // 어른의 키만 한 날. 양손검과 도끼가 번갈아 선다
  const front = back + 0.16
  const arms = [
    ['sword', -1.08, 1.5],
    ['axe', -0.7, 1.55],
    ['sword', -0.32, 1.62],
    ['pickaxe', 0.1, 1.42],
    ['sword', 0.5, 1.5],
    ['axe', 0.9, 1.6],
  ] as const
  for (const [id, x, scale] of arms) {
    if (id === 'sword') {
      dress(kit, id, [x, 1.96, front], { roll: Math.PI, turn: 0.1, scale, tone: 2.6 })
    } else dress(kit, id, [x, 0.36, front], { turn: 0.15 * x, scale, tone: 2.2 })
  }
  dress(kit, 'shield', [-0.86, 0.36, depth / 2 - 0.24], { lean: -0.3, scale: 1.5, tone: 1.4 })
  dress(kit, 'shield', [0.02, 0.36, depth / 2 - 0.26], {
    ...{ lean: -0.34, turn: 0.1, scale: 1.3, tone: 1.2 },
    as: { wood: 'dyed' },
  })
  dress(kit, 'bucketIron', [0.9, 0, depth / 2 - 0.26], { turn: 0.7, scale: 1.25, tone: 1.2 })
  kit.rubble(3, half - 0.3, depth / 2 - 0.1, 0.16)
}

// ── 깃대 ───────────────────────────────────────────────────

const BANNERS = [
  ['dyed', 'linen'],
  ['moss', 'brass'],
  ['linen', 'dyed'],
] as const satisfies readonly (readonly [Material, Material])[]

/** 돌받침에 박은 깃대. 긴 천에 모루를 수놓았다 */
export const banner: Model = (kit, { width, height }) => {
  const [cloth, sign] = BANNERS[kit.variant]
  kit.of('stone').block([0, 0.17, 0], [width, 0.36, width], 0.07, 1.05)
  kit.of('stone').block([0, 0.45, 0], [width * 0.66, 0.26, width * 0.66], 0.06, 1.2)
  beam(kit, 'wood', [0, 0.4, 0], [0, height - 0.24, 0], [0.15, 0.15], 0.03, 1.3)
  for (const y of [0.66, height - 1.1]) box(kit.of('iron'), [0, y, 0], [0.21, 0.09, 0.21], 1.9)
  lathe(
    kit.of('brass'),
    6,
    [
      { y: height - 0.28, radius: 0.07 },
      { y: height - 0.18, radius: 0.12 },
      { y: height, radius: 0 },
    ],
    { tone: 1.2, caps: 'both' },
  )
  const [top, low, wing] = [height - 0.5, 1.98, 0.62]
  beam(kit, 'wood', [-0.76, top, 0.13], [0.76, top, 0.13], [0.09, 0.09], 0.015, 1.4)
  // 바람에 결이 진 세 폭. 아래는 제비 꼬리다
  const z = 0.14
  for (let i = 0; i < 4; i++) {
    const [a, b] = [-wing + i * 0.31, -wing + (i + 1) * 0.31]
    const [cutA, cutB] = [a, b].map((x) => low + 0.42 * (1 - Math.abs(x) / wing))
    const fold = i % 2 === 0 ? 0 : 0.035
    prism(
      kit.of(cloth),
      [
        [a, cutA],
        [b, cutB],
        [b, top],
        [a, top],
      ],
      z + fold,
      z + fold + 0.03,
      i % 2 === 0 ? 1.15 : 0.92,
    )
  }
  // 모루 무늬: 윗판, 허리, 굽. 천의 앞뒤에 같이 있다
  const middle = (top + low) / 2 + 0.2
  for (const [y, w, h] of [
    [0.2, 0.74, 0.18],
    [0.0, 0.26, 0.24],
    [-0.19, 0.52, 0.15],
  ])
    box(kit.of(sign), [0, middle + y, z + 0.033], [w, h, 0.1], 1.15)
  box(kit.of(sign), [0, top - 0.12, z + 0.033], [2 * wing, 0.07, 0.09], 1.1)
}

// ── 큰 가마솥 ────────────────────────────────────────────────

/** 마을의 끼니를 끓이는 솥. 굵은 세발에 걸고 옆에 장작을 쌓았다 */
export const cauldronRig: Model = (kit, { width, height }) => {
  const radius = width / 2
  for (let i = 0; i < 11; i++) {
    const angle = (i / 11) * 2 * Math.PI
    const away = 0.78
    kit.at(turned(angle, away * Math.cos(angle), 0, away * Math.sin(angle)), () =>
      kit
        .of('stone')
        .block([0, 0.18, 0], [0.32, kit.between(0.34, 0.44), 0.42], 0.06, kit.between(0.9, 1.2)),
    )
  }
  lathe(kit.of('ash'), 8, [{ y: 0.12, radius: 0.72 }], { tone: 0.5 })
  coals(kit, 0, 0.14, 0, 0.56, 0.56)
  for (let i = 0; i < 3; i++) {
    const angle = 0.52 + (i / 3) * 2 * Math.PI
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    const foot: Point = [(radius - 0.08) * c, 0, (radius - 0.08) * s]
    beam(kit, 'wood', foot, [-0.1 * c, height, -0.1 * s], [0.12, 0.12], 0.02, 1.25)
  }
  box(kit.of('iron'), [0, height - 0.2, 0], [0.34, 0.12, 0.34], 1.9)
  for (const x of [-0.5, 0.5]) forgedBar(kit, [0, height - 0.24, 0], [x, 1.42, 0], 0.045, 1.9)
  dress(kit, 'cauldron', [0, 0.44, 0], { scale: [1.42, 1.3, 1.42], tone: 0.7 })
  // 끓는 국. 솥의 아가리 바로 밑이다
  lathe(kit.of('clay'), 10, [{ y: 1.36, radius: 0.5 }], { tone: 0.6 })
  forgedBar(kit, [0.1, 1.3, 0.1], [0.42, 1.85, 0.3], 0.05, 1.7)
}

// ── 짐 더미 ─────────────────────────────────────────────────

/** 술통, 궤짝, 자루를 사람 키 넘게 쌓은 짐. 변주마다 주인공이 다르다 */
export const cargoHeap: Model = (kit, { width, depth }) => {
  const [half, deep] = [width / 2, depth / 2]
  if (kit.variant === 0) {
    // 눕혀 쌓은 술통 다섯과 그 위의 줄
    for (const [x, y] of [
      [-0.98, 0],
      [0.02, 0],
      [1.0, 0],
      [-0.48, 0.86],
      [0.52, 0.86],
    ])
      dress(kit, 'barrel', [x, y + 0.5, -deep + 1.24], {
        ...{ lean: -Math.PI / 2, scale: [1.38, 1.32, 1.38], tone: kit.between(0.9, 1.25) },
      })
    dress(kit, 'rope', [0.02, 1.85, -deep + 0.66], { scale: 1.15 })
    dress(kit, 'bag', [-0.5, 1.84, -deep + 0.6], { turn: 0.5, scale: 0.62 })
    for (const x of [-half + 0.12, half - 0.12])
      beam(kit, 'wood', [x, 0.1, -deep + 0.1], [x, 0.1, deep - 0.5], [0.2, 0.2], 0.03, 0.9)
    dress(kit, 'crate', [-0.96, 0, deep - 0.42], { turn: 0.08, scale: [1.0, 0.85, 0.85] })
    dress(kit, 'bag', [-0.02, 0, deep - 0.38], { turn: 0.4, scale: 1.12 })
    dress(kit, 'bag', [0.66, 0, deep - 0.4], { turn: 2.4, scale: 1.0, as: { sack: 'linen' } })
    dress(kit, 'barrelApples', [1.16, 0, deep - 0.42], { turn: 1, scale: 1.08 })
    return
  }
  // 궤짝 탑과 천을 덮은 짐
  const isTall = kit.variant === 1
  const side = isTall ? 1 : -1
  for (const [x, y, z, turn, size] of [
    [-1.02, 0, -0.42, 0.04, 1.14],
    [-0.02, 0, -0.44, -0.05, 1.12],
    [-0.82, 1.0, -0.42, 0.16, 1.24],
  ])
    dress(kit, 'crate', [side * x, y, z], {
      ...{ turn, scale: [size, size, size], tone: kit.between(0.9, 1.25) },
    })
  dress(kit, 'chest', [side * -0.02, 0.98, -0.42], { turn: -0.1 * side, scale: 0.8, tone: 1.1 })
  dress(kit, 'rope', [side * -0.82, 2.1, -0.42], { turn: 0.5, scale: 1.1 })
  tarp(kit, [side * 1.06, -0.16], isTall ? 'moss' : 'dyed')
  dress(kit, 'barrel', [side * -1.18, 0, deep - 0.4], { scale: 1.06 })
  dress(kit, 'bag', [side * -0.5, 0, deep - 0.4], { turn: 0.7, scale: 1.1 })
  dress(kit, 'bucket', [side * 0.12, 0, deep - 0.34], { turn: 0.8, scale: 1.2 })
}

// ── 긴 상 ───────────────────────────────────────────────────

/** 먹던 그릇이 남은 긴 상과 의자 둘. 한쪽 끝에 등을 세웠다 */
export const feastTable: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  const top = 0.86
  for (let i = 0; i < 4; i++) {
    const z = -0.42 + i * 0.28
    const slip = kit.between(-0.05, 0.05)
    kit
      .of('wood')
      .block([slip, top - 0.05, z], [width - 0.14, 0.1, 0.27], 0.02, kit.between(1.15, 1.5))
  }
  for (const x of [-half + 0.5, half - 0.5]) {
    for (const z of [-0.34, 0.34])
      beam(kit, 'wood', [x, 0, z * 1.15], [x, top - 0.1, -z * 0.8], [0.13, 0.13], 0.02, 1)
    beam(kit, 'wood', [x, top - 0.15, -0.5], [x, top - 0.15, 0.5], [0.1, 0.12], 0, 1)
  }
  beam(kit, 'wood', [-half + 0.5, 0.4, 0], [half - 0.5, 0.4, 0], [0.1, 0.1], 0, 1)
  for (const side of [-1, 1])
    dress(kit, 'bench', [side * 0.08, 0, side * (depth / 2 - 0.25)], {
      ...{ turn: side * 0.02, scale: [(width - 0.5) / 2.78, 0.92, 0.9], tone: 1.2 },
    })
  // 상을 가로지른 천과 먹던 것
  box(kit.of('dyed'), [0.1, top + 0.012, 0], [width * 0.62, 0.024, 0.46], 1.15)
  dress(kit, 'pot', [0.1, top + 0.02, 0], { scale: 1.35, tone: 1.2 })
  dress(kit, 'trayApples', [-0.72, top + 0.03, 0.02], { turn: 0.15, scale: 0.95 })
  dress(kit, 'vaseWide', [0.78, top + 0.02, -0.12], { scale: 0.62 })
  for (const [x, z, turn] of [
    [-1.2, 0.34, 0.4],
    [-0.3, -0.36, 2.4],
    [0.5, 0.36, 1.2],
    [1.05, 0.3, 4],
  ])
    dress(kit, 'mug', [x, top, z], { turn, scale: 1.5, tone: 1.3 })
  for (const [x, z] of [
    [-0.75, 0.36],
    [0.2, 0.38],
    [0.62, -0.37],
    [-0.95, -0.35],
  ])
    lathe(
      kit.of('clay'),
      8,
      [
        { y: top, radius: 0.11 },
        { y: top + 0.03, radius: 0.16 },
      ],
      { x, z },
    )
  const x = half - 0.18
  beam(kit, 'wood', [x, 0, -0.62], [x, height, -0.62], [0.12, 0.12], 0.02, 1.2)
  beam(kit, 'wood', [x, height - 0.1, -0.7], [x, height - 0.1, -0.16], [0.08, 0.08], 0, 1.3)
  lantern(kit, x, height - 0.12, -0.22, 0.34)
}

// ── 짐마차 ───────────────────────────────────────────────────

/** 숲에서 통나무와 숯 자루를 실어 온 네 바퀴 마차. 끌채가 왼쪽이다 */
export const loadWagon: Model = (kit, { width, height, depth }) => {
  const [half, wide] = [width / 2, depth / 2]
  const wood = kit.of('wood')
  const [left, bed] = [-half + 0.85, 0.86]
  for (let i = 0; i < 5; i++) {
    const z = -0.6 + i * 0.3
    wood.block(
      [(left + half) / 2, bed, z],
      [half - left, 0.09, 0.28],
      0.015,
      kit.between(0.95, 1.3),
    )
  }
  for (const side of [-1, 1]) {
    const z = side * (wide - 0.24)
    beam(kit, 'wood', [left, bed + 0.12, z], [half, bed + 0.12, z], [0.16, 0.09], 0.015, 1.3)
    beam(kit, 'wood', [left, bed + 0.44, z], [half, bed + 0.44, z], [0.13, 0.07], 0, 1.4)
    for (const x of [left + 0.1, (left + half) / 2, half - 0.08])
      beam(kit, 'wood', [x, bed - 0.06, z], [x, bed + 0.72, z], [0.1, 0.09], 0.015, 1.1)
    for (const x of [left + 0.42, half - 0.66]) wheel(kit, x, 0.56, side * (wide - 0.09), 0.56)
    // 끌채
    beam(kit, 'wood', [left + 0.2, bed - 0.14, side * 0.4], [-half, 0.42, side * 0.3], [0.1, 0.1])
  }
  beam(kit, 'wood', [-half + 0.07, 0.42, -0.42], [-half + 0.07, 0.42, 0.42], [0.1, 0.1], 0, 1.3)
  beam(kit, 'wood', [-half + 0.3, 0, 0], [-half + 0.3, 0.52, 0], [0.1, 0.1], 0, 1)
  for (const x of [left + 0.42, half - 0.66])
    beam(kit, 'wood', [x, 0.56, -wide + 0.2], [x, 0.56, wide - 0.2], [0.12, 0.12], 0, 0.9)

  // 수레 밑에 밀어 넣은 장작. 밑이 비어 보이지 않게 한다
  for (let i = 0; i < 5; i++) {
    const [z, slip] = [-0.62 + i * 0.31, kit.between(-0.1, 0.1)]
    log(kit, [left - 0.1 + slip, 0.15, z], [half - 0.2 + slip, 0.15, z], 0.16, 0.9)
  }
  dress(kit, 'bag', [-half + 0.62, 0, 0.28], { turn: 1, scale: 0.9 })

  // 짐: 앞은 통나무 여섯, 뒤는 숯 자루와 궤짝
  const from = half - 2.25
  for (const [y, z, tone] of [
    [0.2, -0.42, 1],
    [0.2, 0, 1.15],
    [0.2, 0.42, 0.95],
    [0.55, -0.21, 1.1],
    [0.55, 0.21, 0.9],
    [0.9, 0, 1.15],
  ]) {
    const slip = kit.between(-0.1, 0.1)
    log(kit, [from + slip, bed + y, z], [half - 0.08 + slip / 2, bed + y, z], 0.2, tone)
  }
  for (const x of [from + 0.4, half - 0.5])
    kit.of('sack').block([x, bed + 1.02, 0], [0.09, 0.2, 0.3], 0.02, 0.9)
  dress(kit, 'bag', [left + 0.36, bed + 0.05, 0.3], {
    turn: 0.4,
    scale: 1.05,
    as: { sack: 'hide' },
  })
  dress(kit, 'bag', [left + 0.36, bed + 0.05, -0.32], { turn: 2, scale: 1.12 })
  dress(kit, 'bag', [left + 0.42, bed + 0.62, 0], { turn: 3.4, scale: 0.85, as: { sack: 'linen' } })
  const post = left + 0.1
  beam(kit, 'wood', [post, bed, -0.6], [post, height, -0.6], [0.09, 0.09], 0, 1.2)
  beam(kit, 'wood', [post, height - 0.06, -0.66], [post, height - 0.06, 0], [0.07, 0.07], 0, 1.2)
  lantern(kit, post, height - 0.1, -0.06, 0.3)
}
