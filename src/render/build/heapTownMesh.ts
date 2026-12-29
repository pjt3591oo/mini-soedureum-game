// 더미 마을의 살림(02의 4.3절): 뒤집힌 쇳물 바가지를 지붕으로 인 집, 쇠판을 덧댄 담, 새는 관에 붙은 기름 불, 줄에 건
// 쇠붙이. 찌끼에서 주운 것만으로 지었다. 앞은 +z이고 불은 구역의 종을 울려야 켜진다.
import { dress } from './dressing.ts'
import type { Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import { beam, box, lathe, type Material, type PondKit, shift, turned } from './pondKit.ts'
import { coals, forgedBar, lantern } from './villageMesh.ts'

/** 주워 온 판의 재질. 쇠가 가장 많고 나무와 녹슨 구리가 드문드문 섞인다 */
const SCRAPS: readonly Material[] = ['iron', 'iron', 'wood', 'iron', 'hide', 'iron', 'bronze']

/** `a`에서 `b`까지 쇠판을 겹쳐 댄 벽. 판마다 높이와 기울기와 색이 어긋난다. 겉은 진행 방향의 왼쪽(-z)이다 */
function patched(
  kit: PondKit,
  a: readonly [x: number, z: number],
  b: readonly [x: number, z: number],
  height: number,
): void {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
  const length = Math.hypot(dx, dz)
  const count = Math.max(2, Math.round(length / 0.72))
  const wide = length / count
  kit.at(turned(Math.atan2(dz, dx), a[0], 0, a[1]), () => {
    for (let i = 0; i < count; i++) {
      const material = SCRAPS[Math.floor(kit.between(0, SCRAPS.length))]
      const tall = height * kit.between(0.86, 1)
      const out = i % 2 ? 0.035 : 0
      const tone = kit.between(0.85, 1.35)
      const x = (i + 0.5) * wide
      box(kit.of(material), [x, tall / 2, -out], [wide + 0.05, tall, 0.09], tone)
      // 위아래로 이어 붙인 자리와 못
      const seam = tall * kit.between(0.4, 0.66)
      box(kit.of('iron'), [x, seam, -out - 0.05], [wide - 0.06, 0.09, 0.05], 1.5)
      for (const side of [-1, 1])
        box(kit.of('iron'), [x + side * 0.24, seam, -out - 0.085], [0.05, 0.05, 0.03], 2.4)
    }
  })
}

/** 관 끝에 붙은 불. 속이 밝고 끝이 가늘다 */
function flame(kit: PondKit, x: number, y: number, z: number, size: number): void {
  lathe(
    kit.of('coal'),
    6,
    [
      { y, radius: 0.16 * size },
      { y: y + 0.22 * size, radius: 0.27 * size },
      { y: y + 0.6 * size, radius: 0.15 * size },
      { y: y + size, radius: 0 },
    ],
    { x, z, caps: 'both' },
  )
  lathe(
    kit.of('pane'),
    5,
    [
      { y: y + 0.4 * size, radius: 0.2 * size },
      { y: y + 0.76 * size, radius: 0.15 * size },
      { y: y + 1.16 * size, radius: 0 },
    ],
    { x: x + 0.09 * size, z: z + 0.1 * size, turn: 0.4, caps: 'both' },
  )
}

/** 뒤집어 얹은 바가지. 테가 처마가 되고 바닥이 용마루가 된다 */
function ladleRoof(kit: PondKit, width: number, height: number, depth: number): void {
  const r = width / 2 - 0.04
  const [low, z] = [2.02, -0.3]
  const rise = height - low - 0.12
  lathe(
    kit.of('iron'),
    18,
    [
      { y: low, radius: r, tone: 1.35 },
      { y: low + 0.26, radius: r, tone: 1.6 },
      { y: low + 0.3, radius: 0.93 * r, tone: 0.95 },
      { y: low + 0.46 * rise, radius: 0.84 * r, tone: 1.15 },
      { y: low + 0.5 * rise, radius: 0.88 * r, tone: 1.6 },
      { y: low + 0.6 * rise, radius: 0.88 * r, tone: 1.3 },
      { y: low + 0.63 * rise, radius: 0.8 * r, tone: 0.9 },
      { y: low + 0.9 * rise, radius: 0.62 * r, tone: 1.2 },
      { y: low + rise, radius: 0.48 * r, tone: 1 },
    ],
    { z, squash: (depth / 2 + 0.1) / r, caps: 'both', turn: 0.1 },
  )
  // 매달던 귀와, 굳어 흘러내린 쇳물 자국
  for (const side of [-1, 1])
    box(kit.of('iron'), [side * 0.86 * r, low + 0.55 * rise, z], [0.4, 0.5, 0.62], 1.4)
  for (const angle of [0.7, 1.5, 2.5, 4.4]) {
    const spot = (away: number, y: number): Point => [
      away * r * Math.cos(angle),
      low + y * rise,
      z + away * (depth / 2 + 0.1) * Math.sin(angle),
    ]
    beam(kit, 'stone', spot(0.63, 0.92), spot(0.84, 0.42), [0.09, 0.34], 0, 0.85)
  }
}

/** 바가지 집 6.0 × 4.6 × 4.4. 하는 일을 말하는 물건은 모두 처마 앞에 내놓는다 */
export const ladleHouse: Model = (kit, { width, height, depth }, state) => {
  const [half, back, front] = [width / 2 - 0.36, -depth / 2 + 0.14, 1.1]
  const middle = (front + back) / 2
  // 빛이 새지 않는 속
  box(kit.of('iron'), [0, 1.08, middle], [2 * half - 0.1, 2.16, front - back - 0.1], 0.32)
  patched(kit, [half, front], [-half, front], 2.1)
  patched(kit, [-half, back], [half, back], 2.1)
  patched(kit, [-half, front], [-half, back], 2.1)
  patched(kit, [half, back], [half, front], 2.1)
  ladleRoof(kit, width, height, depth)
  // 문: 관을 잘라 세운 틀과 안에서 새는 불빛
  const door = state === 'home' ? 0.5 : -1.55
  box(kit.of('iron'), [door, 0.86, front + 0.1], [1.06, 1.72, 0.1], 0.3)
  box(kit.of('pane'), [door, 1.24, front + 0.16], [0.6, 0.62, 0.04], 0.9)
  for (const side of [-1, 1]) {
    forgedBar(
      kit,
      [door + side * 0.58, 0, front + 0.16],
      [door + side * 0.58, 1.86, front + 0.16],
      0.14,
    )
    box(kit.of('iron'), [door + side * 0.16, 1.24, front + 0.2], [0.05, 0.64, 0.05], 1.2)
  }
  forgedBar(kit, [door - 0.66, 1.86, front + 0.16], [door + 0.66, 1.86, front + 0.16], 0.16)
  // 뒤로 세운 연기 관. 끝이 꺾였다
  lathe(
    kit.of('iron'),
    8,
    [
      { y: 1.9, radius: 0.2, tone: 1 },
      { y: height - 0.5, radius: 0.2, tone: 1.4 },
      { y: height - 0.48, radius: 0.27, tone: 1.5 },
      { y: height, radius: 0.27, tone: 0.5 },
    ],
    { x: half - 0.55, z: back + 0.3 },
  )
  if (state === 'smith') smithFront(kit, front)
  else if (state === 'shop') shopFront(kit, front)
  else if (state === 'store') storeFront(kit, front)
  else homeFront(kit, front)
  kit.rubble(5, half, depth / 2 - 0.2, 0.2)
}

/** 도가니를 잘라 만든 화덕과 연장 */
function smithFront(kit: PondKit, front: number): void {
  const z = front + 0.5
  lathe(
    kit.of('iron'),
    10,
    [
      { y: 0, radius: 0.42, tone: 0.9 },
      { y: 0.3, radius: 0.4, tone: 1.1 },
      { y: 0.42, radius: 0.55, tone: 1.4 },
      { y: 0.86, radius: 0.56, tone: 1.6 },
    ],
    { x: 1.2, z },
  )
  coals(kit, 1.2, 0.84, z, 0.44, 0.44)
  forgedBar(kit, [1.1, 0.98, z], [0.62, 1.24, z + 0.42], 0.05)
  dress(kit, 'whetstone', [0.05, 0, z], { turn: 1.4, scale: 0.8, tone: 1.1 })
  dress(kit, 'bucketIron', [2.2, 0, z + 0.1], { turn: 0.6, scale: 0.9 })
  for (const [i, x] of [-0.6, -0.28, 0.06].entries())
    dress(kit, i === 1 ? 'pickaxe' : 'sword', [x, 1.62, front + 0.18], {
      ...{ roll: Math.PI, scale: 0.8, tone: 1.4 },
    })
  lantern(kit, 2.1, 2, front + 0.5, 0.28)
}

/** 바퀴 축에 얹은 판과 주워 모은 물건 */
function shopFront(kit: PondKit, front: number): void {
  const z = front + 0.62
  kit.of('iron').block([0.85, 0.74, z], [3.1, 0.1, 0.72], 0.02, 1.4)
  for (const x of [-0.5, 2.2]) dress(kit, 'barrel', [x, 0, z], { scale: [0.8, 0.74, 0.8] })
  const top = 0.8
  dress(kit, 'bottles', [-0.3, top, z], { scale: 1.5 })
  dress(kit, 'potionTall', [0.16, top, z + 0.1], { scale: 1.5 })
  dress(kit, 'potionRound', [0.42, top, z - 0.08], { scale: 1.6 })
  dress(kit, 'bag', [0.86, top, z], { turn: 0.4, scale: 0.55 })
  dress(kit, 'pot', [1.36, top, z], { scale: 1.1 })
  dress(kit, 'chain', [1.76, top, z], { scale: 0.7 })
  dress(kit, 'vase', [2.12, top, z], { scale: 0.7 })
  dress(kit, 'pennant', [0.7, 1.96, front + 0.24], { scale: 0.6 })
  lantern(kit, -0.62, 2, front + 0.5, 0.26)
  lantern(kit, 2.3, 2, front + 0.5, 0.26)
}

/** 자물쇠를 채운 궤와 통 */
function storeFront(kit: PondKit, front: number): void {
  const z = front + 0.54
  dress(kit, 'crate', [-0.1, 0, z], { turn: 0.1, tone: 1.1 })
  dress(kit, 'chest', [1.12, 0, z + 0.04], { turn: -0.12, scale: 1.05, tone: 1.2 })
  dress(kit, 'barrel', [2.2, 0, z - 0.06], { turn: 0.7, scale: 0.92 })
  dress(kit, 'rope', [0.5, 0, z + 0.3], { scale: 0.6 })
  dress(kit, 'chain', [1.1, 1.3, front + 0.16], { scale: 0.8 })
  lantern(kit, 0.4, 2, front + 0.5, 0.28)
}

/** 냄비와 널린 천 */
function homeFront(kit: PondKit, front: number): void {
  const z = front + 0.56
  dress(kit, 'cauldron', [-1.5, 0, z], { scale: 0.7, tone: 1.2 })
  dress(kit, 'bench', [1.9, 0, z], { turn: 0.06, scale: 0.8 })
  dress(kit, 'bucket', [-0.6, 0, z + 0.1], { turn: 0.5, scale: 0.8 })
  for (const [i, x] of [-2.1, -1.62, -1.1].entries())
    box(
      kit.of(i === 1 ? 'dyed' : 'linen'),
      [x, 1.42, front + 0.18],
      [0.42, 0.72 - 0.1 * i, 0.03],
      0.9,
    )
  forgedBar(kit, [-2.45, 1.8, front + 0.18], [-0.8, 1.8, front + 0.18], 0.05)
  lantern(kit, 1.5, 2, front + 0.5, 0.26)
}

/** 쇠판 담 4.0 × 2.2 × 0.5. 관을 박아 세우고 판을 기댔다 */
export const scrapWall: Model = (kit, { width, height }) => {
  const half = width / 2
  box(kit.of('iron'), [0, 0.42 * height, 0], [width - 0.1, 0.84 * height, 0.12], 0.4)
  patched(kit, [-half + 0.02, -0.08], [half - 0.02, -0.08], 0.94 * height)
  patched(kit, [half - 0.02, 0.08], [-half + 0.02, 0.08], 0.92 * height)
  for (const [i, x] of [-half + 0.16, 0.1, half - 0.16].entries()) {
    lathe(
      kit.of('iron'),
      7,
      [
        { y: 0, radius: 0.13, tone: 1.1 },
        { y: height * (i === 1 ? 0.96 : 1), radius: 0.12, tone: 1.6 },
      ],
      { x, z: 0.13 },
    )
  }
  forgedBar(kit, [-half + 0.1, 0.72 * height, 0.2], [half - 0.1, 0.62 * height, 0.2], 0.08)
}

/** 새는 관 1.4 × 2.6 × 1.4. 땅에서 솟아 꺾인 끝에 기름 불이 붙었고 밑에 받침 냄비가 있다 */
export const pipeFlare: Model = (kit, { width, height }) => {
  const r = width / 2
  const iron = kit.of('iron')
  lathe(
    iron,
    9,
    [
      { y: 0, radius: 0.94 * r, tone: 0.8 },
      { y: 0.46, radius: 0.98 * r, tone: 1.3 },
      { y: 0.56, radius: 0.98 * r, tone: 0.4 },
    ],
    {},
  )
  const top = height - 1.1
  lathe(
    iron,
    9,
    [
      { y: 0.5, radius: 0.2, tone: 1 },
      { y: 0.94, radius: 0.2, tone: 1.6 },
      { y: 0.96, radius: 0.28, tone: 1.6 },
      { y: 1.12, radius: 0.28, tone: 1 },
      { y: 1.14, radius: 0.2, tone: 1.3 },
      { y: top, radius: 0.2, tone: 1.5 },
      { y: top + 0.02, radius: 0.3, tone: 1.6 },
      { y: top + 0.18, radius: 0.32, tone: 0.5 },
    ],
    { x: -0.08 },
  )
  // 옆구리에서 가지 친 관과 잠기지 않는 손잡이
  forgedBar(kit, [-0.08, 1.04, 0], [0.42, 1.04, 0.18], 0.13)
  kit.of('bronze').block([0.46, 1.04, 0.2], [0.07, 0.34, 0.34], 0.02, 1.4)
  flame(kit, -0.08, top + 0.12, 0, 0.84)
  coals(kit, 0.08, 0.5, 0.1, 0.42, 0.42)
}

/** 쇠붙이를 건 줄 6.0 × 3.2 × 0.4. 톱니, 냄비, 판이 바람에 부딪친다 */
export const scrapLine: Model = (kit, { width, height }) => {
  const half = width / 2 - 0.15
  for (const side of [-1, 1]) {
    lathe(
      kit.of('iron'),
      7,
      [
        { y: 0, radius: 0.15, tone: 1 },
        { y: 0.5, radius: 0.13, tone: 1.4 },
        { y: height, radius: 0.1, tone: 1.6 },
      ],
      { x: side * half },
    )
    kit.of('stone').block([side * half, 0.12, 0], [0.3, 0.26, 0.36], 0.05, 1)
  }
  const at = (t: number): Point => [half * t, height - 0.2 - 0.5 * (1 - t * t), 0]
  const STEPS = 9
  for (let i = 0; i < STEPS; i++)
    forgedBar(kit, at((2 * i) / STEPS - 1), at((2 * (i + 1)) / STEPS - 1), 0.05, 1.4)
  for (let i = 0; i < 9; i++) {
    const [x, y] = at(-0.86 + i * 0.215)
    const long = kit.between(0.2, 0.42)
    forgedBar(kit, [x, y, 0], [x, y - long, 0], 0.025, 1.8)
    const low = y - long
    if (i % 4 === 1) lantern(kit, x, low + 0.05, 0, 0.26)
    else if (i % 4 === 3) dress(kit, 'pot', [x, low - 0.26, 0], { scale: 0.9, tone: 1.3 })
    else if (i % 4 === 2) gear(kit, x, low - 0.24, kit.between(0.2, 0.27))
    else {
      const material = i === 4 ? 'bronze' : 'iron'
      kit.at(
        (point) => shift(x, low - 0.24, 0)(turned(kit.variant * 0.2 + i)(point)),
        () => box(kit.of(material), [0, 0, 0], [0.3, 0.46, 0.05], 1.7),
      )
    }
  }
}

/** 이가 빠진 톱니 */
function gear(kit: PondKit, x: number, y: number, radius: number): void {
  const TEETH = 8
  kit.of('iron').block([x, y, 0], [1.3 * radius, 1.3 * radius, 0.07], 0.02, 1.9)
  for (let i = 0; i < TEETH; i++) {
    if (i === 5) continue
    const angle = (i / TEETH) * 2 * Math.PI
    const spot: Point = [x + radius * Math.cos(angle), y + radius * Math.sin(angle), 0]
    box(kit.of('iron'), spot, [0.42 * radius, 0.42 * radius, 0.06], 1.6)
  }
}
