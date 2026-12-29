// 바람막이 마을과 넓힌 능선의 구조물(04의 9.4절): 눈을 인 낮은 돌집, 가죽 천막, 풀무 갈비로 세운 가림막, 돌담,
// 벼랑에 언 물줄기, 버려진 풀무 탑. 카메라가 앞(+z)의 위에서 내려다보므로 불이 있는 문은 앞에 두고, 지붕의 눈은
// 앞 처마에서 끊어 그 밑의 돌과 불빛이 보이게 한다.
import { dress } from './dressing.ts'
import type { Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import { beam, box, lathe, type PondKit, prism } from './pondKit.ts'
import { coals, lantern } from './villageMesh.ts'

/** 길이 `width`의 메쌓은 돌 줄. 켜마다 돌의 폭이 달라 줄눈이 어긋난다 */
function course(
  kit: PondKit,
  { from, to, y, z, tall, deep }: Record<'from' | 'to' | 'y' | 'z' | 'tall' | 'deep', number>,
): void {
  const count = Math.max(Math.round((to - from) / kit.between(0.52, 0.78)), 1)
  const wide = (to - from) / count
  for (let i = 0; i < count; i++) {
    kit
      .of('stone')
      .block(
        [from + (i + 0.5) * wide, y + tall / 2, z + kit.between(-0.03, 0.03)],
        [wide - 0.02, tall - 0.01, deep * kit.between(0.9, 1)],
        0.06,
        kit.between(0.72, 1.12),
      )
  }
}

/** 바람에 쓸려 한쪽이 두꺼운 눈 이랑 */
function drift(kit: PondKit, [x, y, z]: Point, [w, h, d]: Point): void {
  kit.of('snow').block([x, y + h / 2, z], [w, h, d], Math.min(h * 0.55, 0.16), kit.between(0.86, 1))
}

/** 낮은 돌집 4.6 × 3 × 3.2. 허리를 낮춘 벽에 널지붕을 얹고 눈이 그 위를 눌렀다 */
export const leeHouse: Model = (kit, { width, height, depth }) => {
  const [half, back, front] = [width / 2, -depth / 2, depth / 2 - 0.5]
  const wall = 0.48
  const top = 1.62
  const rows = 4
  const tall = top / rows
  const door = { left: 0.35, right: 1.35 }
  for (let row = 0; row < rows; row++) {
    const y = row * tall
    course(kit, { from: -half, to: half, y, z: back + wall / 2, tall, deep: wall })
    course(kit, { from: -half, to: door.left, y, z: front, tall, deep: wall })
    course(kit, { from: door.right, to: half, y, z: front, tall, deep: wall })
    for (const side of [-1, 1])
      kit
        .of('stone')
        .block(
          [side * (half - wall / 2), y + tall / 2, (back + front) / 2],
          [wall, tall - 0.01, front - back - 0.2],
          0.06,
          kit.between(0.76, 1.02),
        )
  }
  // 문. 가죽을 드리웠고 그 틈으로 화덕의 불이 샌다
  const middle = (door.left + door.right) / 2
  box(kit.of('iron'), [middle, top / 2, front - 0.2], [1.02, top, 0.1], 0.3)
  box(kit.of('pane'), [middle - 0.14, 0.62, front - 0.12], [0.34, 1.1, 0.04], 0.9)
  prism(
    kit.of('hide'),
    [
      [middle + 0.02, 0.1],
      [door.right, 0.04],
      [door.right, top],
      [door.left, top],
      [middle - 0.02, 0.9],
    ],
    front - 0.06,
    front + 0.02,
    1.25,
  )
  beam(
    kit,
    'wood',
    [door.left - 0.2, top + 0.06, front + 0.1],
    [door.right + 0.2, top + 0.06, front + 0.1],
    [0.2, 0.3],
    0.03,
    1.2,
  )
  // 낮은 창
  box(kit.of('iron'), [-1.15, 1.02, front + 0.23], [0.62, 0.46, 0.06], 0.7)
  box(kit.of('pane'), [-1.15, 1.02, front + 0.265], [0.46, 0.32, 0.03], 1)
  box(kit.of('iron'), [-1.15, 1.02, front + 0.29], [0.05, 0.34, 0.03], 0.9)
  // 앞뒤로 숙인 지붕과 눈
  const ridge = height - 0.42
  const gable = (z0: number, z1: number) =>
    prism(
      kit.of('stone'),
      [
        [z0, top],
        [z1, top],
        [(z0 + z1) / 2, ridge - 0.1],
      ],
      0,
      0.3,
      0.8,
    )
  for (const x of [-half + 0.05, half - 0.35])
    kit.at(
      ([a, y, b]) => [b + x, y, -a],
      () => gable(-front, -back),
    )
  const slab = (z: number, lift: number, thick: number, out: number, material: 'wood' | 'snow') => {
    const middleZ = (front + back) / 2
    const reach = (front - back) / 2 + out
    const edge = z > 0 ? middleZ + reach : middleZ - reach
    const low = top - 0.12 + lift
    const outline: [number, number][] = [
      [edge, low],
      [edge, low + thick],
      [middleZ, ridge + lift + thick],
      [middleZ, ridge + lift],
    ]
    // (z, y) 윤곽을 x로 뽑는다. 앞쪽 지붕은 감는 쪽이 반대다
    kit.at(
      ([a, y, b]) => [b, y, -a],
      () =>
        prism(
          kit.of(material),
          (z > 0 ? outline.reverse() : outline).map(([a, y]) => [-a, y] as const),
          -half - (material === 'snow' ? 0 : 0.03),
          half + (material === 'snow' ? 0 : 0.03),
          material === 'snow' ? 0.94 : 0.8,
        ),
    )
  }
  slab(1, 0, 0.12, 0.26, 'wood')
  slab(-1, 0, 0.12, 0, 'wood')
  slab(1, 0.12, 0.2, 0.12, 'snow')
  slab(-1, 0.12, 0.2, 0, 'snow')
  // 바람에 날리지 않게 지붕에 얹은 돌
  for (const x of [-1.5, -0.5, 0.45, 1.5])
    kit
      .of('stone')
      .block(
        [x + kit.between(-0.15, 0.15), top + 0.42, front - 0.02],
        [0.36, 0.22, 0.3],
        0.06,
        kit.between(0.9, 1.2),
        kit.between(-0.4, 0.4),
      )
  // 굴뚝
  kit
    .of('stone')
    .block([-half + 0.72, height / 2 + 0.6, back + 0.62], [0.6, height - 1.2, 0.6], 0.06, 0.92)
  box(kit.of('iron'), [-half + 0.72, height - 0.03, back + 0.62], [0.4, 0.06, 0.4], 0.35)
  drift(kit, [-1.3, 0, front + 0.34], [1.6, 0.24, 0.32])
}

/** 가죽 천막 3.6 × 2.7 × 3. 앞이 트였고 안에 숯을 담은 화덕이 있다 */
export const leeTent: Model = (kit, { width, height, depth }) => {
  const [half, back, front] = [width / 2, -depth / 2, depth / 2 - 0.42]
  const peak = height - 0.34
  /** 옆면 한 폭. 바깥 거죽과 안쪽이 따로 보인다 */
  const side = (sign: number) => {
    const folds = 4
    for (let i = 0; i < folds; i++) {
      const [z0, z1] = [i, i + 1].map((k) => front + ((back - front) * k) / folds)
      const sag = (i % 2) * 0.05
      const outline: [number, number][] = [
        [sign * half, 0],
        [sign * (half - 0.12), 0],
        [0, peak - 0.1 - sag],
        [0, peak - sag],
        [sign * half * 0.63, peak * 0.4 - sag],
      ]
      prism(
        kit.of(i % 2 === 0 ? 'hide' : 'sack'),
        sign > 0 ? outline.reverse() : outline,
        z1,
        z0,
        i % 2 === 0 ? 1.25 : 0.62,
      )
    }
  }
  side(-1)
  side(1)
  // 뒷자락
  prism(
    kit.of('hide'),
    [
      [-half + 0.06, 0],
      [half - 0.06, 0],
      [0, peak - 0.08],
    ],
    back,
    back + 0.1,
    0.85,
  )
  for (const z of [front - 0.04, back + 0.16])
    for (const sign of [-1, 1])
      beam(
        kit,
        'wood',
        [sign * (half - 0.16), 0, z],
        [-sign * 0.16, height, z],
        [0.1, 0.1],
        0.015,
        1.3,
      )
  beam(kit, 'wood', [0, peak + 0.02, back], [0, peak + 0.02, front + 0.1], [0.11, 0.11], 0.015, 1.2)
  // 마루와 자락에 앉은 눈. 앞은 온기에 녹았다
  for (const sign of [-1, 1]) {
    const outline: [number, number][] = [
      [sign * 0.62, peak * 0.68],
      [0, peak + 0.06],
      [0, peak + 0.2],
      [sign * 0.66, peak * 0.68 + 0.13],
    ]
    prism(
      kit.of('snow'),
      sign > 0 ? outline.reverse() : outline,
      back + 0.02,
      front - 0.62,
      sign > 0 ? 0.88 : 1,
    )
    drift(kit, [sign * (half - 0.14), 0, back / 2], [0.28, 0.3, 1.5])
  }
  // 안의 화덕과 깔개
  box(kit.of('sack'), [0, 0.03, front - 0.9], [2.3, 0.06, 1.5], 0.8)
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * 2 * Math.PI
    kit
      .of('stone')
      .block(
        [0.44 * Math.cos(angle), 0.14, front - 0.2 + 0.3 * Math.sin(angle)],
        [0.26, 0.24, 0.2],
        0.05,
        kit.between(0.8, 1.1),
        angle,
      )
  }
  coals(kit, 0, 0.1, front - 0.2, 0.3, 0.2)
  dress(kit, 'bag', [-0.86, 0.05, front - 0.8], { scale: 0.7, turn: 0.5 })
  dress(kit, 'crate', [0.82, 0.05, front - 0.9], { scale: 0.55, turn: 0.3 })
  lantern(kit, 0.02, peak - 0.12, front + 0.14, 0.22)
}

/** 풀무 갈비 넷에 가죽을 메운 바람 가림막 5 × 3.6 × 1.1. 뒤(−z)에서 부는 바람에 앞으로 배가 불렀다 */
export const ribScreen: Model = (kit, { width, height, depth }) => {
  const back = -depth / 2
  const spine = (x: number, t: number, out = 0): Point => [
    x,
    height * Math.sin((t * Math.PI) / 2),
    back + 0.24 + out + (depth - 0.42) * (1 - Math.cos((t * Math.PI) / 2)),
  ]
  const ribs = [-width / 2 + 0.16, -width / 6, width / 6, width / 2 - 0.16]
  const STEPS = 5
  for (const x of ribs) {
    for (let i = 0; i < STEPS; i++)
      beam(
        kit,
        'iron',
        spine(x, i / STEPS),
        spine(x, (i + 0.98) / STEPS),
        [0.3 - 0.03 * i, 0.26],
        0.03,
        1.1 + 0.06 * i,
      )
    kit.of('stone').block([x, 0.2, back + 0.36], [0.32, 0.4, 0.62], 0.06, 0.95)
  }
  // 갈비 사이에 메운 가죽. 폭마다 기운 자리와 색이 다르다
  ribs.slice(1).forEach((right, bay) => {
    const left = ribs[bay]
    const PANELS = 4
    for (let i = 0; i < PANELS; i++) {
      const [t0, t1] = [0.06 + (i / PANELS) * 0.78, 0.06 + ((i + 1) / PANELS) * 0.78]
      const torn = bay === 1 && i === PANELS - 1 ? 0.36 : 0
      const [a, b] = [spine(left + 0.1, t0, -0.04), spine(right - 0.1, t0, -0.04)]
      const [c, d] = [spine(right - 0.1 - torn, t1, -0.04), spine(left + 0.1, t1, -0.04)]
      const hide = kit.of((bay + i) % 3 === 0 ? 'sack' : 'hide')
      const tone = kit.between(0.8, 1.2)
      hide.face([a, b, c, d], tone)
      const behind = ([x, y, z]: Point): Point => [x, y, z - 0.05]
      hide.face([a, b, c, d].map(behind).reverse(), tone * 0.8)
      // 두 겹의 가장자리
      hide.face([d, c, behind(c), behind(d)], tone * 1.2)
      hide.face([b, a, behind(a), behind(b)], tone * 0.6)
      hide.face([b, behind(b), behind(c), c], tone)
      hide.face([d, behind(d), behind(a), a], tone)
    }
    beam(
      kit,
      'sack',
      spine(left, 0.45, 0.06),
      spine(right, 0.45, 0.06),
      [0.07, 0.07],
      0,
      kit.between(0.9, 1.2),
    )
    drift(kit, [(left + right) / 2, 0, back + 0.22], [right - left - 0.3, 0.34, 0.4])
  })
}

/** 메쌓은 돌담 4 × 1.15 × 0.9. 위에 눈이 얹혔다 */
export const snowWall: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  const body = height - 0.18
  for (let row = 0; row < 3; row++) {
    const inset = row * 0.05
    course(kit, {
      ...{ from: -half + inset, to: half - inset, y: (row * body) / 3, z: 0 },
      ...{ tall: body / 3, deep: depth - row * 0.12 },
    })
  }
  const parts = 3
  for (let i = 0; i < parts; i++) {
    const wide = (width - 0.3) / parts
    const x = -half + 0.15 + (i + 0.5) * wide
    drift(
      kit,
      [x, body - 0.03, kit.between(-0.05, 0.05)],
      [wide + 0.02, i === 1 ? 0.21 : kit.between(0.14, 0.2), depth - 0.28],
    )
  }
}

/** 벼랑에 언 물줄기 2.6 × 3 × 1. 등이 벼랑이고 앞으로 고드름이 늘어섰다. 막지 않는다 */
export const iceFall: Model = (kit, { width, height, depth }) => {
  const ice = kit.of('ice')
  const COLUMNS = 7
  for (let i = 0; i < COLUMNS; i++) {
    const t = (i + 0.5) / COLUMNS - 0.5
    const x = t * (width - 0.36)
    // 가운데가 가장 굵고 앞으로 나온다
    const swell = 1 - 2 * Math.abs(t)
    const top = i === 3 ? height : height * kit.between(0.72, 0.96)
    const radius = 0.17 + 0.09 * swell
    lathe(
      ice,
      6,
      [
        { y: 0, radius: radius * 1.6, tone: 0.8 },
        { y: 0.24, radius, tone: kit.between(0.86, 1.05) },
        { y: top * 0.55, radius: radius * 0.72, tone: kit.between(0.95, 1.15) },
        { y: top, radius: radius * 1.12, tone: 1 },
      ],
      { x, z: -depth / 2 + 0.3 + 0.3 * swell, turn: kit.between(0, 1) },
    )
  }
  // 떨어지다 만 고드름
  for (let i = 0; i < 6; i++) {
    const x = (i / 5 - 0.5) * (width - 0.5)
    const y = height * kit.between(0.66, 0.78)
    lathe(
      ice,
      5,
      [
        { y: y - kit.between(0.6, 1.1), radius: 0 },
        { y, radius: 0.1 },
      ],
      { x, z: 0.12 + kit.between(-0.08, 0.12), tone: 1.2 },
    )
  }
  drift(kit, [0, 0, depth / 2 - 0.3], [width - 0.5, 0.2, 0.55])
}

/** 버려진 풀무 탑 7 × 9 × 7. 둥근 돌 몸통의 북쪽 위가 무너졌고, 찢긴 풀무의 갈비가 둘레에 매달렸다 */
export const bellowsTower: Model = (kit, { width, height }) => {
  const r = width / 2
  const SIDES = 14
  const ROWS = 9
  const tall = (height - 2.7) / ROWS
  for (let row = 0; row < ROWS; row++) {
    const y = row * tall
    const reach = r * (0.94 - 0.018 * row) - 0.3
    for (let i = 0; i < SIDES; i++) {
      const angle = ((i + (row % 2) * 0.5) / SIDES) * 2 * Math.PI
      // 위의 켜는 뒤와 오른쪽이 무너져 이가 빠졌다
      const gone = row > 5 && Math.sin(angle) < 0.75 - (row - 5) * 0.42
      if (gone && row > 6) continue
      const wide = (2 * Math.PI * reach) / SIDES
      kit
        .of('stone')
        .block(
          [reach * Math.cos(angle), y + tall / 2, reach * Math.sin(angle)],
          [0.62, tall - 0.03, wide - 0.03],
          0.08,
          kit.between(0.72, 1.1),
          angle,
        )
    }
  }
  // 속이 비쳐 보이지 않게 막은 검은 바닥
  lathe(
    kit.of('iron'),
    SIDES,
    [
      { y: 0, radius: r * 0.8 },
      { y: 5.6 * tall, radius: r * 0.76 },
    ],
    { tone: 0.4 },
  )
  // 두른 쇠테 둘
  for (const y of [1.9, 4.5]) {
    const reach = r * 0.95 - (y / height) * 0.5
    lathe(
      kit.of('iron'),
      SIDES * 2,
      [
        { y, radius: reach },
        { y: y + 0.3, radius: reach },
      ],
      { tone: 1.5, caps: 'both' },
    )
  }
  // 바람구멍. 앞의 아래쪽에 있다
  const mouth = r * 0.93
  kit.of('iron').block([0, 1.0, mouth - 0.2], [1.7, 1.7, 0.4], 0.1, 0.5)
  kit.of('bronze').block([0, 1.92, mouth - 0.16], [2.1, 0.26, 0.5], 0.05, 1.2)
  for (const x of [-0.95, 0.95])
    kit.of('bronze').block([x, 1.0, mouth - 0.16], [0.24, 1.7, 0.5], 0.05, 1)
  // 꼭대기에 남은 풀무의 갈비. 바깥으로 벌어졌다가 가운데로 휜다
  const crown = ROWS * tall
  const RIBS = 9
  for (let i = 0; i < RIBS; i++) {
    // 뒤쪽 하나는 떨어져 나갔다
    if (i === 6) continue
    const angle = 0.2 + (i / RIBS) * 2 * Math.PI
    const out = (away: number, y: number): Point => [
      away * Math.cos(angle),
      y,
      away * Math.sin(angle),
    ]
    const tip = i % 3 === 1 ? height - 0.9 : height - 0.12
    const bends = [
      out(r * 0.8, crown - 1.7),
      out(r * 0.93, crown + 0.5),
      out(r * 0.8, crown + 1.6),
      out(r * 0.46, tip),
    ]
    for (let k = 0; k + 1 < bends.length; k++)
      beam(kit, 'iron', bends[k], bends[k + 1], [0.42 - 0.07 * k, 0.34], 0.04, 1.2 + 0.25 * k)
  }
  // 갈비 셋에 걸린 찢긴 가죽
  for (const i of [0, 2]) {
    const corner = (step: number, away: number, y: number): Point => {
      const angle = 0.2 + ((i + step) / RIBS) * 2 * Math.PI
      return [away * Math.cos(angle), y, away * Math.sin(angle)]
    }
    const sheet = [
      corner(0.06, r * 0.9, crown + 0.4),
      corner(0.94, r * 0.9, crown + 0.1),
      corner(0.8, r * 0.8, crown + 1.5),
      corner(0.06, r * 0.79, crown + 1.6),
    ]
    kit.of('hide').face([...sheet].reverse(), 1.1)
    // 안쪽 면은 조금 안으로 들여 겉과 겹치지 않게 한다
    const inside = sheet.map(([x, y, z]): Point => [0.97 * x, y, 0.97 * z])
    kit.of('hide').face(inside, 0.7)
  }
  // 무너진 턱과 남은 켜에 쌓인 눈
  for (let i = 0; i < SIDES; i++) {
    if (i % 4 === 3) continue
    const angle = ((i + 0.5) / SIDES) * 2 * Math.PI
    const isWhole = Math.sin(angle) >= 0.75 - (ROWS - 1 - 5) * 0.42
    const row = isWhole ? ROWS : 7
    const reach = r * (0.94 - 0.018 * (row - 1)) - 0.3
    kit
      .of('snow')
      .block(
        [reach * Math.cos(angle), row * tall + 0.05, reach * Math.sin(angle)],
        [0.56, 0.16, 1.15],
        0.07,
        kit.between(0.88, 1),
        angle,
      )
  }
  drift(kit, [-1.6, 0, r * 0.9], [1.5, 0.3, 0.5])
  drift(kit, [1.9, 0, r * 0.84], [1.3, 0.24, 0.5])
}
