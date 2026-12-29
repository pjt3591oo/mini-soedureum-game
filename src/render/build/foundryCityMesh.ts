// 폐허가 된 주조 도시와 문앞 진지의 큰 것(02의 4.5절): 바깥 성벽과 탑과 성문, 용광로, 거푸집 공장의 벽, 의장대의
// 돌상, 문형 기중기, 투석기, 천막, 말뚝 방벽. 막는 것의 크기는 `structures.ts`의 표와 같다. 앞은 +z다.
// 둔덕에 걸쳐 서는 것은 밑을 땅속까지 내려 떠 보이지 않게 한다.
import type { Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import {
  beam,
  box,
  type Flat,
  lathe,
  type Material,
  type PondKit,
  prism,
  shift,
  turned,
} from './pondKit.ts'
import { forgedBar, lantern } from './villageMesh.ts'

const TAU = 2 * Math.PI
/** 비탈에 선 것의 밑이 내려가는 깊이(m) */
const ROOT = 2.6

interface Courses {
  left: number
  right: number
  low: number
  high: number
  /** 면이 서는 z와 돌이 뒤로 들어간 깊이(m) */
  face: number
  deep: number
  tall: number
  wide: number
  material?: Material
  tone?: number
  /** 이 자리의 돌은 빠졌다 */
  gone?: (x: number, y: number) => boolean
}

/** 앞에서 보이는 벽면에 엇갈려 쌓은 돌. 돌마다 색과 튀어나온 정도가 다르다 */
function courses(kit: PondKit, at: Courses): void {
  const { left, right, low, high, face, deep, tall, wide, material = 'stone', tone = 1, gone } = at
  const rows = Math.max(1, Math.round((high - low) / tall))
  const step = (high - low) / rows
  const count = Math.max(1, Math.round((right - left) / wide))
  const span = (right - left) / count
  for (let row = 0; row < rows; row++) {
    const y = low + (row + 0.5) * step
    for (let i = 0; i <= count; i++) {
      const from = Math.max(left, left + (i - (row % 2 ? 0.5 : 0)) * span)
      const to = Math.min(right, left + (i + 1 - (row % 2 ? 0.5 : 0)) * span)
      if (to - from < 0.2 || gone?.((from + to) / 2, y)) continue
      const out = kit.between(-0.06, 0)
      kit
        .of(material)
        .block(
          [(from + to) / 2, y, face + out - deep / 2],
          [to - from - 0.03, step - 0.03, deep],
          0.06,
          tone * kit.between(0.78, 1.16),
        )
    }
  }
}

/** 못 박은 쇠띠 */
function band(kit: PondKit, left: number, right: number, y: number, z: number, tall = 0.26): void {
  box(kit.of('iron'), [(left + right) / 2, y, z], [right - left, tall, 0.1], 1.35)
  const count = Math.max(2, Math.round((right - left) / 0.7))
  for (let i = 0; i < count; i++) {
    const x = left + ((i + 0.5) * (right - left)) / count
    box(kit.of('iron'), [x, y, z + 0.07], [0.11, 0.11, 0.08], 2.2)
  }
}

/** 성가퀴 한 줄. 사이사이 이가 빠졌다 */
function merlons(kit: PondKit, half: number, low: number, high: number, z: number, deep: number) {
  const count = Math.max(2, Math.round((2 * half) / 1.5))
  const wide = (2 * half) / count
  for (let i = 0; i < count; i++) {
    const broken = kit.between(0, 1) < 0.2 && i > 0
    const top = broken ? low + 0.4 * (high - low) : high
    const x = -half + (i + 0.5) * wide
    kit
      .of('stone')
      .block([x, (low + top) / 2, z], [0.62 * wide, top - low, deep], 0.07, kit.between(1, 1.3))
    if (!broken) box(kit.of('iron'), [x, top - 0.06, z], [0.66 * wide, 0.12, deep + 0.06], 1.4)
  }
}

/** 성벽 6.0 × 6.4 × 3.0. 쇳물을 부어 메운 이음과 활 구멍이 있다. `scarred`는 돌덩이에 맞아 패였다 */
export const rampart: Model = (kit, { width, height, depth }, state) => {
  const half = width / 2
  const walk = height - 1.2
  const isScarred = state === 'scarred'
  // 속. 겉의 돌이 빠지면 이것이 보인다
  box(
    kit.of('stone'),
    [0, (walk - ROOT) / 2, 0],
    [width - 0.02, walk + ROOT - 0.1, depth - 0.9],
    0.42,
  )
  const hit = (x: number, y: number) => isScarred && Math.hypot(x - 0.5, 1.1 * (y - 3.1)) < 1.25
  for (const turn of [0, Math.PI]) {
    kit.at(turned(turn), () => {
      // 아랫단은 앞으로 나와 밑이 넓다
      const foot = { left: -half, right: half, low: -0.6, high: 1.1, tall: 0.85, wide: 1.5 }
      courses(kit, { ...foot, face: depth / 2, deep: 0.5, tone: 0.8 })
      courses(kit, {
        ...{ left: -half, right: half, low: 1.1, high: walk, tall: 0.68, wide: 1.2 },
        ...{ face: depth / 2 - 0.22, deep: 0.34 },
        ...(turn === 0 && { gone: hit }),
      })
      band(kit, -half, half, walk - 0.35, depth / 2 - 0.16)
      merlons(kit, half, walk, height, depth / 2 - 0.42, 0.6)
    })
  }
  // 위로 걷는 길
  box(kit.of('stone'), [0, walk - 0.04, 0], [width, 0.12, depth - 0.5], 1.05)
  const face = depth / 2 - 0.2
  if (isScarred) {
    // 맞은 자리에 박힌 돌과 드러난 쇠심
    kit.of('stone').block([0.45, 3, face - 0.42], [0.9, 0.85, 0.7], 0.2, 0.7, 0.5, [0.3, 0.4])
    for (const [x, y] of [
      [-0.35, 3.7],
      [1.2, 3.5],
      [0.9, 2.3],
    ])
      beam(kit, 'iron', [x, y, face - 0.4], [x + 0.18, y - 0.25, face + 0.12], [0.07, 0.07], 0, 1.6)
  } else {
    for (const x of [-1.5, 1.5]) {
      box(kit.of('char'), [x, 3.1, face + 0.03], [0.16, 1.3, 0.04], 0.4)
      box(kit.of('char'), [x, 3.2, face + 0.03], [0.6, 0.16, 0.04], 0.4)
      box(kit.of('iron'), [x, 3.85, face + 0.05], [0.8, 0.16, 0.12], 1.4)
    }
  }
  // 이음의 버팀
  for (const x of [-half + 0.28, half - 0.28])
    kit.of('stone').block([x, 1.9, face + 0.02], [0.5, 3.8, 0.34], 0.08, 0.95)
  kit.rubble(5, half - 0.4, depth / 2 - 0.1, 0.34)
}

/** 성탑 6.0 × 9.6 × 6.0. 모난 몸에 쇠테를 둘렀고 윗단이 밖으로 나왔다 */
export const rampartTower: Model = (kit, { width, height, depth }) => {
  const [half, wide] = [width / 2, depth / 2]
  const crown = height - 2.2
  const body = half - 0.45
  box(
    kit.of('stone'),
    [0, (crown - ROOT) / 2, 0],
    [2 * body - 0.4, crown + ROOT, 2 * (wide - 0.65)],
    0.4,
  )
  for (let side = 0; side < 4; side++) {
    kit.at(turned((side * Math.PI) / 2), () => {
      courses(kit, {
        ...{ left: -half, right: half, low: -0.8, high: 1.4, tall: 1.1, wide: 1.6 },
        ...{ face: half, deep: 0.5, tone: 0.78 },
      })
      courses(kit, {
        ...{ left: -body, right: body, low: 1.4, high: crown, tall: 0.86, wide: 1.45 },
        ...{ face: body, deep: 0.34 },
      })
      for (const y of [2.1, 4.6]) band(kit, -body, body, y, body + 0.05, 0.34)
      // 윗단을 받치는 까치발
      for (let i = 0; i < 4; i++) {
        const x = -body + 0.5 + (i * (2 * body - 1)) / 3
        kit.of('stone').block([x, crown - 0.3, body + 0.16], [0.42, 0.75, 0.5], 0.08, 1.05)
      }
      kit.of('stone').block([0, crown + 0.34, half - 0.36], [width, 0.7, 0.72], 0.08, 1.12)
      merlons(kit, half - 0.3, crown + 0.68, height, half - 0.36, 0.6)
      box(kit.of('char'), [0, 5.9, body + 0.02], [0.26, 1.7, 0.06], 0.4)
      box(kit.of('iron'), [0, 6.8, body + 0.06], [0.8, 0.2, 0.14], 1.4)
    })
  }
  box(kit.of('stone'), [0, crown + 0.56, 0], [width - 1, 0.2, depth - 1], 0.85)
}

/** 바깥 성문 13 × 9 × 3.4. 두 문설주 사이 8 m가 트였고, 부서진 창살이 위에 걸렸다 */
export const outerGate: Model = (kit, { width, height, depth }) => {
  const [half, inner] = [width / 2, 4]
  const post = half - inner
  const spring = 4.4
  for (const side of [-1, 1]) {
    const middle = side * (inner + post / 2)
    kit.at(shift(middle, 0, 0), () => {
      box(
        kit.of('stone'),
        [0, (height - 1.4 - ROOT) / 2, 0],
        [post - 0.5, height - 1.4 + ROOT, depth - 0.7],
        0.42,
      )
      for (let turn = 0; turn < 4; turn++) {
        const isFront = turn % 2 === 0
        const [run, face] = isFront ? [post / 2, depth / 2] : [depth / 2, post / 2]
        kit.at(turned((turn * Math.PI) / 2), () => {
          courses(kit, {
            ...{ left: -run, right: run, low: -0.6, high: 1.2, tall: 0.9, wide: 1.3 },
            ...{ face, deep: 0.36, tone: 0.8 },
          })
          courses(kit, {
            ...{ left: -run + 0.1, right: run - 0.1, low: 1.2, high: height - 1.3 },
            ...{ face: face - 0.12, deep: 0.28, tall: 0.92, wide: 1.5 },
          })
          band(kit, -run + 0.1, run - 0.1, 3.2, face - 0.06, 0.3)
        })
      }
      merlons(kit, post / 2 - 0.05, height - 1.3, height, depth / 2 - 0.4, 0.6)
      merlons(kit, post / 2 - 0.05, height - 1.3, height, 0.4 - depth / 2, 0.6)
    })
  }
  // 쐐깃돌을 두른 낮은 홍예
  const STONES = 11
  const lift = 2.1
  const arch = (t: number, out: number): Flat => {
    const angle = Math.PI * (1 - t)
    return [(inner + out) * Math.cos(angle), spring + (lift + out) * Math.sin(angle)]
  }
  for (const z of [depth / 2 - 0.4, 0.4 - depth / 2]) {
    for (let i = 0; i < STONES; i++) {
      const [a, b] = [i / STONES + 0.004, (i + 1) / STONES - 0.004]
      prism(
        kit.of('stone'),
        [arch(a, 0), arch(a, 0.9), arch(b, 0.9), arch(b, 0)].reverse(),
        z - 0.4,
        z + 0.4,
        kit.between(0.95, 1.3),
      )
    }
  }
  // 홍예 위의 벽과 이름판
  const top = height - 1.3
  box(kit.of('stone'), [0, (7.3 + top) / 2, 0], [2 * inner + 0.4, top - 7.3, depth - 0.8], 0.9)
  for (const x of [-3.2, 3.2]) box(kit.of('stone'), [x, 7, 0], [1.8, 0.8, depth - 1.1], 0.85)
  courses(kit, {
    ...{ left: -inner, right: inner, low: 7.3, high: top, tall: 0.42, wide: 1.1 },
    ...{ face: depth / 2 - 0.2, deep: 0.24, tone: 1.05 },
  })
  merlons(kit, inner, top, height - 0.15, depth / 2 - 0.5, 0.6)
  box(kit.of('bronze'), [0, 7.35, depth / 2 - 0.08], [2.4, 0.9, 0.16], 1.3)
  lathe(
    kit.of('bronze'),
    8,
    [
      { y: 6.55, radius: 0.55, tone: 1.3 },
      { y: 7.1, radius: 0.36, tone: 1.5 },
      { y: 7.5, radius: 0.12, tone: 1.4 },
    ],
    { z: depth / 2 + 0.06, squash: 0.5, caps: 'both' },
  )
  // 끌어올리다 부러진 창살
  for (let i = 0; i < 9; i++) {
    const x = -3.4 + i * 0.85
    const reach = lift * Math.sqrt(1 - (x / inner) ** 2)
    const drop = [0.7, 1.5, 0.9, 0.4, 1.7, 1.1, 0.5, 1.3, 0.8][i]
    forgedBar(kit, [x, spring + reach + 0.2, 0], [x, spring + reach - drop, 0], 0.16)
  }
  forgedBar(kit, [-3.7, 5.3, 0], [3.7, 5.6, 0], 0.16)
  for (const side of [-1, 1])
    kit
      .of('stone')
      .block([side * (inner + 0.5), 0.3, depth / 2 - 0.55], [0.9, 0.6, 0.6], 0.1, 0.9, side * 0.3)
}

/** 용광로 7.0 × 10 × 7.0. 배가 부른 몸을 쇠테가 죄고 앞에 쇳물 구멍이 있다. `lit`은 속에 불씨가 남았다 */
export const blastFurnace: Model = (kit, { width, height }, state) => {
  const r = width / 2
  const isLit = state === 'lit'
  const SIDES = 14
  lathe(kit.of('stone'), SIDES, [
    { y: -ROOT, radius: 0.97 * r, tone: 0.7 },
    { y: 0.9, radius: 0.97 * r, tone: 0.95 },
    { y: 1.1, radius: 0.9 * r, tone: 1.25 },
  ])
  const shell = [
    { y: 1.1, radius: 0.88 * r, tone: 0.75 },
    { y: 3.4, radius: 0.93 * r, tone: 0.95 },
    { y: 5.4, radius: 0.8 * r, tone: 1 },
    { y: 7.6, radius: 0.62 * r, tone: 0.9 },
    { y: height - 1.2, radius: 0.55 * r, tone: 1 },
  ]
  lathe(kit.of('hide'), SIDES, shell, { caps: 'none' })
  /** 몸의 겉까지의 거리 */
  const girth = (y: number) => {
    const i = Math.max(
      0,
      shell.findIndex((each) => each.y >= y),
    )
    const [a, b] = [shell[Math.max(i - 1, 0)], shell[i]]
    return a === b ? a.radius : a.radius + ((b.radius - a.radius) * (y - a.y)) / (b.y - a.y)
  }
  for (const y of [1.9, 3.4, 4.8, 6.2, 7.6]) {
    const out = girth(y) + 0.09
    lathe(kit.of('iron'), SIDES, [
      { y: y - 0.17, radius: out - 0.08, tone: 0.8 },
      { y: y - 0.15, radius: out, tone: 1.4 },
      { y: y + 0.15, radius: out, tone: 1.7 },
      { y: y + 0.17, radius: out - 0.08, tone: 1.6 },
    ])
  }
  // 세로로 죄는 쇠
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * TAU + 0.35
    const at = (y: number, out: number): Point => [
      (girth(y) + out) * Math.cos(angle),
      y,
      (girth(y) + out) * Math.sin(angle),
    ]
    for (const [from, to] of [
      [1.1, 3.4],
      [3.4, 5.4],
      [5.4, 7.6],
    ])
      beam(kit, 'iron', at(from, 0.06), at(to, 0.06), [0.24, 0.2], 0, 1.25)
  }
  // 아가리의 테와 원료를 붓던 대
  const mouth = 0.55 * r
  lathe(
    kit.of('iron'),
    SIDES,
    [
      { y: height - 1.4, radius: mouth, tone: 0.9 },
      { y: height - 1, radius: 1.32 * mouth, tone: 1.3 },
      { y: height, radius: 1.32 * mouth, tone: 1.6 },
      { y: height, radius: 1.06 * mouth, tone: 1.5 },
    ],
    { caps: 'none' },
  )
  lathe(
    kit.of('iron'),
    SIDES,
    [
      { y: height - 1, radius: mouth, tone: 0.5 },
      { y: height, radius: 1.06 * mouth, tone: 0.8 },
    ],
    { inward: true, caps: 'none' },
  )
  lathe(kit.of(isLit ? 'heat0' : 'char'), SIDES, [
    { y: height - 1.1, radius: 0.98 * mouth },
    { y: height - 0.85, radius: 0.98 * mouth },
  ])
  // 쇳물 구멍. 앞의 홍예와 그 밑의 홈
  const front = 0.94 * r
  box(kit.of('stone'), [0, 1.3, front - 0.5], [2.5, 2.6, 0.95], 0.8)
  box(kit.of('iron'), [0, 2.66, front - 0.46], [2.8, 0.26, 1], 1.5)
  box(kit.of(isLit ? 'heat1' : 'char'), [0, 1.15, front - 0.01], [1.1, 1.3, 0.06], isLit ? 1 : 0.4)
  for (const x of [-0.72, 0.72]) box(kit.of('iron'), [x, 1.2, front], [0.26, 1.7, 0.14], 1.5)
  box(kit.of(isLit ? 'melt' : 'iron'), [0, 0.32, front + 0.1], [0.5, 0.1, 0.3], 1)
  // 옆구리의 바람 관
  for (const side of [-1, 1]) {
    const x = side * 0.93 * r
    beam(kit, 'iron', [side * 0.6 * r, 5.2, 1], [x - side * 0.25, 4.3, 1.1], [0.5, 0.5], 0.08, 1.2)
    beam(kit, 'iron', [x - side * 0.25, 4.4, 1.1], [x - side * 0.25, 0.4, 1.1], [0.48, 0.48], 0.08)
  }
}

/** 거푸집 공장의 앞벽 9.0 × 7.2 × 2.4. 홍예 셋이 뚫렸고 지붕의 쇠 갈비가 남았다. `fallen`은 한쪽이 무너졌다 */
export const moldHall: Model = (kit, { width, height, depth }, state) => {
  const half = width / 2
  const isFallen = state === 'fallen'
  const face = depth / 2 - 0.5
  const eave = 5.2
  const wall = (x: number) => (isFallen && x > 0.6 ? 1.7 + 1.1 * Math.abs(Math.sin(5 * x)) : eave)
  box(kit.of('stone'), [0, -ROOT / 2, 0], [width - 0.1, ROOT, depth - 0.2], 0.6)
  kit.of('stone').block([0, 0.3, 0], [width, 0.6, depth], 0.08, 0.9)
  // 어두운 속
  box(kit.of('char'), [-half / 2, 2.4, -0.5], [half - 0.2, 4.4, 0.9], 0.35)
  box(kit.of('char'), [half / 2, isFallen ? 1 : 2.4, -0.5], [half, isFallen ? 1.6 : 4.4, 0.9], 0.35)
  // 기둥 넷과 그 사이의 창
  const bay = (width - 1.1) / 3
  for (let i = 0; i < 4; i++) {
    const x = -half + 0.55 + i * bay
    const top = wall(x)
    courses(kit, {
      ...{ left: x - 0.5, right: x + 0.5, low: 0.6, high: top, tall: 0.62, wide: 1 },
      ...{ face: face + 0.32, deep: 0.9, material: 'hide', tone: 0.72 },
    })
    if (top === eave) kit.of('stone').block([x, top, face], [1.2, 0.36, 1.1], 0.08, 1.15)
  }
  for (let i = 0; i < 3; i++) {
    const x = -half + 0.55 + (i + 0.5) * bay
    const gap = bay / 2 - 0.5
    const isOpen = isFallen && x > 0.4
    courses(kit, {
      ...{ left: x - gap, right: x + gap, low: 0.6, high: 1.5, tall: 0.45, wide: 0.7 },
      ...{ face, deep: 0.5, material: 'hide', tone: 0.62 },
    })
    if (isOpen) continue
    // 낮은 홍예와 그 위의 벽
    for (let k = 0; k < 5; k++) {
      const [a, b] = [k, k + 1].map((each) => Math.PI * (1 - each / 5))
      const spot = (angle: number, out: number): Flat => [
        x + (gap + out) * Math.cos(angle),
        3.5 + (0.6 + out) * Math.sin(angle),
      ]
      prism(
        kit.of('stone'),
        [spot(a, -0.02), spot(b, -0.02), spot(b, 0.42), spot(a, 0.42)],
        face - 0.4,
        face + 0.12,
        kit.between(0.9, 1.2),
      )
    }
    courses(kit, {
      ...{ left: x - gap, right: x + gap, low: 4.4, high: eave, tall: 0.4, wide: 0.7 },
      ...{ face, deep: 0.5, material: 'hide', tone: 0.7 },
    })
    for (const dx of [-0.4, 0.4])
      box(kit.of('iron'), [x + dx, 2.6, face - 0.2], [0.1, 2.3, 0.1], 1.3)
    box(kit.of('iron'), [x, 2.7, face - 0.18], [2 * gap, 0.1, 0.1], 1.3)
  }
  const span = isFallen ? half + 0.6 : width
  kit.of('iron').block([-half + span / 2, eave + 0.2, 0.1], [span - 0.1, 0.24, 1.5], 0.05, 1.25)
  // 지붕을 받치던 쇠 갈비. 덮개는 없다
  const ribs = isFallen ? [0, 1] : [0, 1, 2, 3]
  for (const i of ribs) {
    const x = -half + 0.55 + i * bay
    beam(kit, 'iron', [x, eave + 0.2, face], [x, height - 0.1, -0.2], [0.24, 0.2], 0.03, 1.3)
    beam(kit, 'iron', [x, height - 0.1, -0.2], [x, eave + 0.4, -depth / 2 + 0.2], [0.24, 0.2])
  }
  const right = -half + 0.55 + (ribs.length - 1) * bay
  for (const [y, z] of [
    [height - 0.1, -0.2],
    [6.2, 0.32],
  ])
    beam(kit, 'iron', [-half + 0.35, y, z], [right + 0.3, y, z], [0.2, 0.2], 0, 1.4)
  if (isFallen) {
    // 쏟아진 벽돌과 떨어진 갈비
    for (let i = 0; i < 12; i++)
      kit
        .of(i % 3 ? 'hide' : 'stone')
        .block(
          [kit.between(1, half - 0.5), kit.between(0.7, 1.5), kit.between(-0.6, 0.5)],
          [kit.between(0.5, 0.95), kit.between(0.35, 0.6), kit.between(0.4, 0.7)],
          0.08,
          kit.between(0.6, 0.95),
          kit.between(0, 3),
          [kit.between(-0.5, 0.5), kit.between(-0.5, 0.5)],
        )
    beam(kit, 'iron', [1.2, 3.6, 0.1], [half - 0.3, 0.9, 0.6], [0.24, 0.2], 0.03, 1.4)
  }
}

/** 의장대의 돌상 2.0 × 5.6 × 2.0. 투구를 숙이고 두 손으로 세운 쇠메를 짚었다. `broken`은 무릎 위가 없다 */
export const guardStatue: Model = (kit, { width, height, depth }, state) => {
  const [half, wide] = [width / 2, depth / 2]
  const stone = kit.of('stone')
  stone.block([0, 0.22, 0], [width, 0.44, depth], 0.07, 0.85)
  stone.block([0, 0.85, 0], [width - 0.34, 0.86, depth - 0.34], 0.06, 1)
  stone.block([0, 1.36, 0], [width - 0.16, 0.2, depth - 0.16], 0.05, 1.25)
  box(kit.of('bronze'), [0, 0.86, wide - 0.15], [0.9, 0.46, 0.06], 1.3)
  const foot = 1.46
  // 두 다리와 늘어진 앞치마 갑옷
  for (const side of [-1, 1]) {
    stone.block([side * 0.32, foot + 0.12, 0.12], [0.42, 0.24, 0.7], 0.07, 1.1)
    stone.block([side * 0.32, foot + 0.7, 0], [0.4, 1.1, 0.46], 0.09, side < 0 ? 0.95 : 1.05)
  }
  if (state === 'broken') {
    // 부러진 자리와 발치에 떨어진 투구
    stone.block([-0.32, foot + 1.36, 0], [0.38, 0.34, 0.42], 0.12, 1.3, 0.4, [0.3, 0.2])
    stone.block([0.5, foot + 0.3, 0.5], [0.52, 0.5, 0.5], 0.14, 1.1, 0.7, [0.5, 0.3])
    for (const [x, z, size] of [
      [-0.6, 0.62, 0.3],
      [0.1, 0.72, 0.24],
      [0.66, -0.4, 0.34],
    ])
      stone.block([x, foot + size / 3, z], [size, 0.7 * size, size], 0.06, 1, x * 5)
    // 상이 없어도 자리의 높이는 남은 쇠메 자루가 알린다
    beam(kit, 'iron', [0.02, foot, 0.62], [0.12, height - 0.05, 0.5], [0.13, 0.13], 0.02, 1.2)
    return
  }
  const scale = (height - foot) / 4.14
  const y = (value: number) => foot + value * scale
  lathe(
    stone,
    8,
    [
      { y: y(1.05), radius: 0.66, tone: 0.8 },
      { y: y(1.9), radius: 0.48, tone: 1 },
      { y: y(2), radius: 0.5, tone: 1.3 },
      { y: y(2.7), radius: 0.68, tone: 1.1 },
      { y: y(3.1), radius: 0.56, tone: 1.3 },
      { y: y(3.24), radius: 0.26, tone: 1 },
    ],
    { squash: 0.72, caps: 'both', turn: Math.PI / 8 },
  )
  // 어깨 갑옷과 쇠메를 짚은 두 팔
  for (const side of [-1, 1]) {
    stone.block([side * 0.72, y(2.95), 0], [0.52, 0.46, 0.66], 0.13, 1.25, 0, [0, side * 0.3])
    beam(
      kit,
      'stone',
      [side * 0.74, y(2.75), 0.06],
      [side * 0.5, y(2.05), 0.38],
      [0.28, 0.28],
      0.06,
    )
    beam(
      kit,
      'stone',
      [side * 0.5, y(2.08), 0.36],
      [side * 0.08, y(2.02), 0.62],
      [0.24, 0.24],
      0.05,
    )
  }
  // 숙인 투구. 눈구멍은 가로로 검다
  stone.block([0, y(3.55), 0.06], [0.5, 0.62, 0.56], 0.13, 1.2, 0, [0.22, 0])
  box(kit.of('char'), [0, y(3.52), 0.36], [0.36, 0.08, 0.05], 0.4)
  prism(
    stone,
    [
      [-0.07, y(3.76)],
      [0.07, y(3.76)],
      [0.04, height],
      [-0.04, height],
    ],
    -0.3,
    0.22,
    1.3,
  )
  // 거꾸로 짚은 쇠메
  beam(kit, 'iron', [0, foot + 0.4, 0.66], [0, y(2.3), 0.66], [0.13, 0.13], 0.02, 1.5)
  kit.of('iron').block([0, foot + 0.24, 0.62], [0.9, 0.42, 0.42], 0.06, 1.6)
  // 등의 망토
  prism(
    stone,
    [
      [-0.76, foot + 0.06],
      [0.76, foot + 0.06],
      [0.52, y(3)],
      [-0.52, y(3)],
    ],
    -0.52,
    -0.34,
    0.85,
  )
  kit.rubble(3, half - 0.1, wide - 0.1, 0.18)
}

/** 문형 기중기 14 × 8.4 × 2.0. 두 다리 사이로 지나다닌다. 가로 들보에 사슬과 갈고리가 걸렸다 */
export const gantryCrane: Model = (kit, { width, height, depth }) => {
  const [half, wide] = [width / 2, depth / 2]
  const beamY = height - 1.1
  for (const side of [-1, 1]) {
    const x = side * (half - 0.5)
    kit.of('stone').block([x, 0.25, 0], [1, 0.5, depth], 0.08, 0.95)
    for (const z of [-1, 1]) {
      const foot: Point = [x, 0.4, z * (wide - 0.26)]
      const top: Point = [x, beamY - 0.3, z * 0.36]
      beam(kit, 'iron', foot, top, [0.36, 0.32], 0.05, 1.15)
      kit.of('iron').block([x, 0.6, z * (wide - 0.28)], [0.7, 0.3, 0.5], 0.05, 1.5)
    }
    for (let i = 0; i < 3; i++) {
      const [a, b] = [i, i + 1].map((k) => 1 + (k * (beamY - 1.8)) / 3)
      const out = (y: number) => (wide - 0.3) * (1 - y / beamY) + 0.34 * (y / beamY)
      const flip = i % 2 ? 1 : -1
      beam(kit, 'iron', [x, a, flip * out(a)], [x, b, -flip * out(b)], [0.16, 0.12], 0, 1.4)
      beam(kit, 'iron', [x, b, -out(b)], [x, b, out(b)], [0.16, 0.14], 0, 1.3)
    }
    // 다리와 들보를 잇는 버팀
    beam(kit, 'iron', [x, beamY - 2, 0], [x - side * 2, beamY - 0.2, 0], [0.26, 0.24], 0.03, 1.2)
  }
  // 살을 엮은 들보
  for (const y of [beamY - 0.3, height - 0.14])
    for (const z of [-0.42, 0.42])
      beam(kit, 'iron', [-half, y, z], [half, y, z], [0.24, 0.2], 0.03, 1.45)
  const BAYS = 9
  for (let i = 0; i < BAYS; i++) {
    const [a, b] = [i, i + 1].map((k) => -half + 0.3 + (k * (width - 0.6)) / BAYS)
    for (const z of [-0.42, 0.42]) {
      const [low, high] = i % 2 ? [height - 0.2, beamY - 0.2] : [beamY - 0.2, height - 0.2]
      beam(kit, 'iron', [a, low, z], [b, high, z], [0.13, 0.1], 0, 1.2)
    }
    if (i % 2) box(kit.of('iron'), [a, height - 0.16, 0], [0.16, 0.14, 0.9], 1.2)
  }
  // 달아 놓은 도르래 상자와 사슬, 갈고리
  const hang = 1.9
  kit.of('iron').block([hang, height - 0.36, 0], [1.6, 0.62, 1.2], 0.08, 1.3)
  for (const z of [-0.3, 0.3])
    lathe(
      kit.of('iron'),
      8,
      [
        { y: beamY - 0.62, radius: 0.3, tone: 1.6 },
        { y: beamY - 0.44, radius: 0.3, tone: 1.6 },
      ],
      { x: hang, z, caps: 'both' },
    )
  const drop = 2.9
  for (let y = beamY - 0.6, i = 0; y > drop + 0.4; y -= 0.3, i++)
    box(
      kit.of('iron'),
      [hang, y, 0],
      i % 2 ? [0.2, 0.3, 0.07] : [0.07, 0.3, 0.2],
      kit.between(1.2, 1.7),
    )
  kit.of('iron').block([hang, drop + 0.2, 0], [0.5, 0.5, 0.36], 0.07, 1.5)
  const hook: Point[] = [
    [hang, drop, 0],
    [hang, drop - 0.45, 0],
    [hang + 0.2, drop - 0.75, 0],
    [hang + 0.5, drop - 0.7, 0],
    [hang + 0.62, drop - 0.36, 0],
  ]
  hook.slice(1).forEach((to, i) => {
    beam(kit, 'iron', hook[i], to, [0.2 - 0.02 * i, 0.2], 0.03, 1.6)
  })
}

/** 바퀴 하나. x축으로 구른다 */
function cartWheel(kit: PondKit, x: number, y: number, z: number, r: number): void {
  const SIDES = 10
  for (let i = 0; i < SIDES; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / SIDES) * TAU)
    const rim = (angle: number): Point => [x + r * Math.cos(angle), y + r * Math.sin(angle), z]
    beam(kit, i % 2 ? 'wood' : 'iron', rim(a), rim(b), [0.12, 0.13], 0, 1.4)
  }
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI
    const [dx, dy] = [(r - 0.03) * Math.cos(angle), (r - 0.03) * Math.sin(angle)]
    beam(kit, 'wood', [x - dx, y - dy, z], [x + dx, y + dy, z], [0.09, 0.08], 0, 1.1)
  }
  kit.of('iron').block([x, y, z], [0.24, 0.24, 0.2], 0.04, 1.8)
}

/** 투석기 4.6 × 5.6 × 2.6. 추를 단 긴 팔이 +x 쪽으로 던진다. `broken`은 팔이 부러져 누웠다 */
export const trebuchet: Model = (kit, { width, height, depth }, state) => {
  const [half, wide] = [width / 2, depth / 2]
  const isBroken = state === 'broken'
  const axle = 3.1
  for (const side of [-1, 1]) {
    const z = side * (wide - 0.5)
    beam(kit, 'wood', [-half + 0.05, 0.66, z], [half - 0.05, 0.66, z], [0.34, 0.3], 0.04, 1.15)
    for (const x of [-half + 0.62, half - 0.62]) cartWheel(kit, x, 0.56, side * (wide - 0.2), 0.52)
    // 세모로 선 틀
    beam(kit, 'wood', [-1.25, 0.7, z], [0, axle + 0.2, side * 0.5], [0.3, 0.26], 0.04, 1.3)
    beam(kit, 'wood', [1.25, 0.7, z], [0, axle + 0.2, side * 0.5], [0.3, 0.26], 0.04, 1.2)
    beam(
      kit,
      'wood',
      [-0.72, 1.85, side * 0.72],
      [0.72, 1.85, side * 0.72],
      [0.2, 0.18],
      0.02,
      1.35,
    )
    kit.of('iron').block([0, axle + 0.16, side * 0.5], [0.5, 0.5, 0.36], 0.07, 1.7)
  }
  for (const x of [-half + 0.4, 0, half - 0.4])
    beam(kit, 'wood', [x, 0.66, -wide + 0.45], [x, 0.66, wide - 0.45], [0.26, 0.26], 0.03, 1.05)
  forgedBar(kit, [0, axle + 0.16, -0.66], [0, axle + 0.16, 0.66], 0.18)
  // 팔. 짧은 끝에 추가, 긴 끝에 줄이 달렸다
  const pivot: Point = [0, axle + 0.16, 0]
  const tail: Point = isBroken ? [-1.15, 1.7, 0.1] : [1.15, 2.25, 0]
  const tip: Point = isBroken ? [1.3, height - 0.18, 0] : [-half + 0.1, height - 0.14, 0]
  beam(kit, 'wood', tail, pivot, [0.4, 0.36], 0.05, 1.35)
  beam(kit, 'wood', pivot, tip, [0.28, 0.26], 0.04, 1.35)
  for (const t of [0.25, 0.55]) {
    const spot = pivot.map((each, i) => each + (tip[i] - each) * t) as unknown as Point
    box(kit.of('hide'), spot, [0.3, 0.36, 0.34], 1.2)
  }
  if (isBroken) {
    beam(kit, 'wood', [-half + 0.3, 0.9, 0.3], [-0.2, 0.95, -0.4], [0.26, 0.24], 0.04, 1.4)
    kit.of('iron').block([-1.3, 1.15, 0.1], [0.95, 0.8, 0.9], 0.1, 1.1, 0.3, [0.2, 0.3])
    return
  }
  kit.of('iron').block([1.2, 1.62, 0], [1.05, 1.05, 0.98], 0.1, 1.15)
  for (const y of [1.3, 1.92]) box(kit.of('iron'), [1.2, y, 0], [1.12, 0.12, 1.04], 1.8)
  // 던질 돌과 줄
  beam(kit, 'hide', [tip[0], tip[1], 0], [-1.35, 1.25, 0], [0.06, 0.06], 0, 1.3)
  kit.of('stone').block([-1.35, 1.1, 0], [0.62, 0.56, 0.6], 0.16, 1.1, 0.4)
}

/** 진지의 천막 4.2 × 2.7 × 3.2. 앞자락을 걷어 올렸고 안에 등이 걸렸다 */
export const campTent: Model = (kit, { width, height, depth }) => {
  const [half, wide] = [width / 2 - 0.12, depth / 2 - 0.12]
  const cloth: Material = kit.variant === 1 ? 'moss' : kit.variant === 2 ? 'hide' : 'sack'
  const [eave, ridge] = [1.35, height - 0.22]
  const mesh = kit.of(cloth)
  // 용마루가 x로 누운 지붕
  const roof = (side: number, low: number, tone: number) => {
    const COUNT = 5
    for (let i = 0; i < COUNT; i++) {
      const [a, b] = [i, i + 1].map((k) => -half + (k * 2 * half) / COUNT)
      const sag = (x: number) => 0.13 * Math.cos((x / half) * (Math.PI / 2))
      const tri = (x: number, t: number): Point => [
        x,
        ridge + (low - ridge) * t - sag(x) * (1 - 0.4 * t),
        side * (wide + 0.06) * t,
      ]
      const quad = [tri(a, 0), tri(a, 1), tri(b, 1), tri(b, 0)]
      const shade = tone * (i % 2 ? 0.9 : 1.06)
      mesh.face(side > 0 ? quad : [...quad].reverse(), shade)
    }
  }
  roof(1, eave, 1.05)
  roof(-1, eave, 0.85)
  // 벽자락. 앞의 가운데는 트였다
  box(mesh, [0, eave / 2, -wide], [2 * half, eave, 0.07], 0.7)
  for (const side of [-1, 1]) {
    box(mesh, [side * half, eave / 2, 0], [0.07, eave, 2 * wide], 0.8)
    box(mesh, [side * (half - 0.5), eave / 2, wide], [1, eave, 0.08], 0.95)
  }
  for (const side of [-1, 1])
    kit.at(turned(Math.PI / 2, side * half, 0, 0), () =>
      prism(
        mesh,
        [
          [-wide, eave - 0.02],
          [wide, eave - 0.02],
          [0, ridge - 0.06],
        ],
        -0.035,
        0.035,
        0.82,
      ),
    )
  box(kit.of('char'), [0, 0.62, -0.3], [2 * half - 0.2, 1.2, 2 * wide - 0.8], 0.4)
  // 기둥과 말뚝, 문 위로 걷은 자락
  for (const x of [-half, half])
    beam(kit, 'wood', [x, 0, 0], [x, height, 0], [0.13, 0.13], 0.02, 1.2)
  beam(kit, 'wood', [-half - 0.08, ridge + 0.03, 0], [half + 0.08, ridge + 0.03, 0], [0.12, 0.12])
  beam(kit, cloth, [-0.75, eave - 0.08, wide + 0.02], [0.75, eave - 0.08, wide + 0.02], [0.2, 0.2])
  lantern(kit, 0.62, eave - 0.55, wide + 0.02)
  // 안에서 새는 불빛과 문가의 자리
  box(kit.of('pane'), [0, 0.7, 0.14 + wide - 0.86], [1.1, 0.5, 0.04], 0.6)
  box(kit.of('sack'), [0, 0.06, wide - 0.16], [1.2, 0.12, 0.5], 1)
}

/** 말뚝 방벽 4.0 × 1.7 × 0.9. 앞으로 기운 말뚝을 통나무와 쇠사슬로 묶고 흙 자루를 괴었다 */
export const palisade: Model = (kit, { width, height, depth }) => {
  const half = width / 2
  const COUNT = 7
  for (let i = 0; i < COUNT; i++) {
    const x = -half + 0.24 + (i * (width - 0.48)) / (COUNT - 1)
    const top = height * (i === 2 ? 1 : kit.between(0.84, 0.99))
    const lean = 0.2
    beam(kit, 'wood', [x, 0, -0.12], [x, top - 0.32, lean - 0.08], [0.2, 0.2], 0.03, 1.05)
    // 뾰족하게 깎은 끝에 쇠를 씌웠다
    lathe(
      kit.of(i % 2 ? 'iron' : 'wood'),
      5,
      [
        { y: top - 0.42, radius: 0.13, tone: 1.4 },
        { y: top, radius: 0 },
      ],
      { x, z: lean - 0.07, caps: 'both' },
    )
  }
  for (const y of [0.5, 1])
    beam(kit, 'wood', [-half + 0.04, y, 0.1], [half - 0.04, y, 0.1], [0.17, 0.15], 0.02, 1.3)
  for (const x of [-half + 0.5, half - 0.5])
    beam(kit, 'wood', [x, 1.05, 0], [x, 0.05, -depth / 2 + 0.12], [0.16, 0.16], 0.02, 1.1)
  for (let i = 0; i < 5; i++) {
    const x = -half + 0.5 + i * ((width - 1) / 4)
    kit
      .of('sack')
      .block(
        [x, 0.17, depth / 2 - 0.24],
        [0.74, 0.32, 0.4],
        0.12,
        kit.between(0.75, 1.1),
        kit.between(-0.12, 0.12),
      )
    if (i % 2)
      kit
        .of('sack')
        .block([x + 0.3, 0.44, depth / 2 - 0.27], [0.7, 0.28, 0.36], 0.11, kit.between(0.8, 1.15))
  }
}
