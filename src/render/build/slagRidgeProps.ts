// 찌끼벌과 식은 능선의 큰 소품: 찌끼 더미, 엎어진 쇳물 바가지, 기름 관, 풀무 갈비,
// 그리고 막지 않는 그림: 수렁 가의 딱지, 벼랑의 돌 선반, 비탈의 디딤돌. 막는 것의 크기는 `structures.ts`의 표와 같다.
import type { Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import { beam, box, lathe, type Material, type PondKit } from './pondKit.ts'

/** 한 층의 옆면과 윗면. 층마다 모난 정도와 밀려난 쪽이 달라 돌려 깎은 뿔로 보이지 않는다 */
interface Tier {
  /** 층의 밑과 위(m), 밑의 반경(m) */
  low: number
  high: number
  reach: number
  /** 위로 가며 좁아지는 비율과, 층이 밀려난 거리(m) */
  taper: number
  slide: readonly [x: number, z: number]
}

/** 모난 층을 쌓는다. `bulge`가 각도마다의 반경을 준다 */
function heapTiers(kit: PondKit, material: Material, sides: number, tiers: readonly Tier[]): void {
  const mesh = kit.of(material)
  tiers.forEach(({ low, high, reach, taper, slide }) => {
    const turn = kit.between(0, Math.PI)
    const bulge = Array.from({ length: sides }, () => kit.between(0.86, 1))
    const tilt = Array.from({ length: sides }, () => kit.between(-0.2, 0) * (high - low))
    const at = (side: number, k: number, y: number): Point => {
      const angle = turn + ((side % sides) / sides) * 2 * Math.PI
      const out = reach * k * bulge[side % sides]
      return [slide[0] + out * Math.cos(angle), y, slide[1] + out * Math.sin(angle)]
    }
    const rim = (side: number) => high + tilt[side % sides]
    for (let side = 0; side < sides; side++) {
      const next = side + 1
      const tone = kit.between(0.78, 1.12)
      const belt = high - 0.24 * (high - low)
      mesh.face(
        [
          at(side, 1, low),
          at(side, 1 - 0.5 * taper, belt),
          at(next, 1 - 0.5 * taper, belt),
          at(next, 1, low),
        ],
        0.72 * tone,
      )
      // 먼저 굳은 윗가는 닳아 밝다
      mesh.face(
        [
          at(side, 1 - 0.5 * taper, belt),
          at(side, 1 - taper, rim(side)),
          at(next, 1 - taper, rim(next)),
          at(next, 1 - 0.5 * taper, belt),
        ],
        1.34 * tone,
      )
      mesh.face(
        [
          at(side, 1 - taper, rim(side)),
          [slide[0], high, slide[1]],
          at(next, 1 - taper, rim(next)),
        ],
        0.96 * tone,
      )
    }
  })
}

/** 쇠찌끼 더미 3.2 × 1.7 × 3.2. 쏟아붓고 식은 덩이 둘이 어긋나게 얹혔고, 깨져 나온 두꺼운 판이 비스듬히 기댔다. 윗면은 무디다 */
export const slagHeap: Model = (kit, { width, height }) => {
  const r = width / 2
  const lean = kit.between(0, 2 * Math.PI)
  const toward = (angle: number, k: number): [number, number] => [
    k * r * Math.cos(angle),
    k * r * Math.sin(angle),
  ]
  heapTiers(kit, 'iron', 9, [
    { low: 0, high: 0.52 * height, reach: r, taper: 0.3, slide: [0, 0] },
    { low: 0.3 * height, high: height, reach: 0.52 * r, taper: 0.34, slide: toward(lean, 0.22) },
  ])
  // 판은 언덕의 등 쪽에 기대 사선을 긋는다
  for (const [turn, k, tall] of [
    [2.3, 0.52, 0.5],
    [3.5, 0.6, 0.42],
    [4.6, 0.62, 0.34],
  ]) {
    const angle = lean + turn + kit.between(-0.25, 0.25)
    const [x, z] = toward(angle, k)
    const size: Point = [0.62 * r * kit.between(0.8, 1.1), 0.17 * height, 0.5 * r]
    kit
      .of('iron')
      .block([x, tall * height, z], size, 0.07, kit.between(0.95, 1.2), angle, [
        kit.between(-0.12, 0.12),
        -kit.between(0.35, 0.62),
      ])
  }
}

/** 수렁 가에 말려 올라온 굳은 딱지. 낮고 납작하다 */
export const slagCrust: Model = (kit, { width, height }) => {
  const r = width / 2
  const lean = kit.between(0, 2 * Math.PI)
  heapTiers(kit, 'stone', 7, [
    { low: -0.3, high: 0.7 * height, reach: r, taper: 0.16, slide: [0, 0] },
    {
      ...{ low: 0.4 * height, high: height, reach: 0.55 * r, taper: 0.24 },
      slide: [0.3 * r * Math.cos(lean), 0.3 * r * Math.sin(lean)],
    },
  ])
}

/** 바람에 깎인 수평의 돌 선반. 단단한 켜는 처마처럼 나오고 무른 켜는 패였다. 앞면(+z)이 아래쪽이다 */
export const rockShelf: Model = (kit, { width, height, depth }) => {
  const stone = kit.of('stone')
  const CORNERS = 9
  let low = 0
  let step = 0
  while (low < height - 0.05) {
    const left = height - low
    const thick = left < 0.7 ? left : Math.min(kit.between(0.34, 0.62), left - 0.3)
    const t = low / height
    // 위로 갈수록 뒤로 물러나고 좌우로 어긋난다
    const halfX = (width / 2) * kit.between(0.84, 1.04) * (1 - 0.14 * t)
    const halfZ = (depth / 2) * kit.between(0.86, 1) * (1 - 0.24 * t)
    const x = kit.between(-0.07, 0.07) * width
    const z = halfZ - depth / 2 + kit.between(0, 0.08)
    const turn = kit.between(0, 0.6)
    const outline = Array.from({ length: CORNERS }, (_, i): readonly [number, number] => {
      const angle = turn + (i / CORNERS) * 2 * Math.PI
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      // 모가 둥근 네모꼴을 고르지 않게 깨뜨린다
      const reach = kit.between(0.86, 1.04) / (Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2) ** (1 / 3.2)
      return [reach * c, reach * s]
    })
    const at = (i: number, k: number, y: number): Point => {
      const [c, s] = outline[i % CORNERS]
      return [x + halfX * c * k, y, z + halfZ * s * k]
    }
    const tone = kit.between(0.82, 1.12)
    const high = low + thick
    const neck = low + (step === 0 ? 0 : 0.24 * thick)
    for (let i = 0; i < CORNERS; i++) {
      const wall = tone * kit.between(0.88, 1.1)
      const band = (from: number, a: number, to: number, b: number, bright: number) =>
        stone.face([at(i, a, from), at(i, b, to), at(i + 1, b, to), at(i + 1, a, from)], bright)
      if (step > 0) band(low - 0.02, 0.86, neck, 1, 0.42)
      band(neck, 1, high - 0.07, 0.985, wall)
      band(high - 0.07, 0.985, high, 0.95, 1.4 * wall)
    }
    stone.face(
      Array.from({ length: CORNERS }, (_, i) => at(CORNERS - 1 - i, 0.95, high)),
      1.04 * tone,
    )
    low = high
    step += 1
  }
}

/** 엎어진 쇳물 바가지 7.0 × 3.6 × 7.0. 테가 땅에 묻혔고 양옆에 매달던 귀가 있다 */
export const castLadle: Model = (kit, { width, height }) => {
  const r = width / 2
  lathe(
    kit.of('iron'),
    20,
    [
      { y: 0, radius: 0.94 * r, tone: 0.6 },
      { y: 0.5, radius: 0.94 * r, tone: 1.3 },
      { y: 0.58, radius: 0.87 * r, tone: 0.8 },
      { y: 0.5 * height, radius: 0.8 * r, tone: 1.25 },
      { y: 0.53 * height, radius: 0.84 * r, tone: 1 },
      { y: 0.6 * height, radius: 0.84 * r, tone: 1.35 },
      { y: 0.63 * height, radius: 0.77 * r, tone: 0.82 },
      { y: 0.9 * height, radius: 0.68 * r, tone: 1.2 },
      { y: height, radius: 0.55 * r, tone: 0.95 },
    ],
    { turn: Math.PI / 20 },
  )
  for (const side of [-1, 1]) {
    const x = side * 0.9 * r
    box(kit.of('iron'), [x, 0.56 * height, 0], [0.2 * r, 0.9, 1.1], 1.1)
  }
  // 굳어 흘러내린 쇳물 자국
  for (let i = 0; i < 4; i++) {
    const angle = 0.5 + i * 1.7 + kit.between(-0.2, 0.2)
    const spot = (away: number, y: number): Point => [
      away * r * Math.cos(angle),
      y,
      away * r * Math.sin(angle),
    ]
    beam(kit, 'stone', spot(0.68, 0.9 * height), spot(0.79, 0.62 * height), [0.12, 0.5], 0, 0.7)
  }
}

/** 끊긴 기름 관 4.0 × 1.5 × 1.5. x로 눕고 두 끝에 테가 있다. 속은 검다 */
export const oilPipe: Model = (kit, { width, height }) => {
  const r = height / 2
  const half = width / 2
  const laid = ([a, b, c]: Point): Point => [b, r - a, c]
  kit.at(laid, () => {
    lathe(
      kit.of('iron'),
      12,
      [
        { y: -half, radius: r, tone: 1.2 },
        { y: -half + 0.24, radius: r, tone: 0.8 },
        { y: -half + 0.24, radius: 0.86 * r, tone: 0.95 },
        { y: half - 0.24, radius: 0.86 * r, tone: 0.8 },
        { y: half - 0.24, radius: r, tone: 1.2 },
        { y: half, radius: r, tone: 1.1 },
      ],
      { caps: 'both', turn: Math.PI / 12 },
    )
    // 구멍. 테보다 조금 나온 검은 마개다
    for (const side of [-1, 1]) {
      const ends = [side * (half + 0.004), side * (half - 0.05)].sort((p, q) => p - q)
      lathe(
        kit.of('iron'),
        12,
        ends.map((y) => ({ y, radius: 0.7 * r, tone: 0.16 })),
        { caps: 'both', turn: Math.PI / 12 },
      )
    }
  })
}

/** 풀무 갈비 0.8 × 5.0 × 2.6. 앞(+z)으로 휘어 숙인 큰 살이다. 밑동은 받침돌에 박혔다 */
export const bellowsRib: Model = (kit, { width, height, depth }) => {
  const back = -depth / 2
  const spine = (t: number): Point => [
    0,
    0.3 + (height - 0.5) * Math.sin((t * Math.PI) / 2),
    back + 0.42 + (depth - 0.6) * (1 - Math.cos((t * Math.PI) / 2)),
  ]
  const STEPS = 6
  for (let i = 0; i < STEPS; i++) {
    const thick = 0.84 - 0.08 * i
    const [from, to] = [spine(i / STEPS), spine((i + 1) / STEPS)]
    beam(kit, 'iron', from, to, [thick, 0.78 * width * (1 - 0.06 * i)], 0.05, 1 + 0.05 * i)
  }
  // 가죽을 물던 고리
  for (const t of [0.35, 0.62]) {
    const [x, y, z] = spine(t)
    box(kit.of('bronze'), [x, y, z], [0.94 * width, 0.22, 0.72], 1)
  }
  kit.of('stone').block([0, 0.3, back + 0.55], [width, 0.6, 1.1], 0.06, 1)
}
