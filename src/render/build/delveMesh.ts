// 깊은 거푸집(도전 굴)의 방 조각(04의 9.5절): 벽, 난간, 기둥, 문, 쇳물 도랑, 도가니. 땅속 주조 공방이다.
// 지역 좌표는 폭이 x, 앞면(+z)이 방 안, 바닥이 y = 0이다. 높은 벽은 화면의 위쪽에만 서므로 앞면이 가장 공들인 면이다.
import { dress } from './dressing.ts'
import type { Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import {
  type Arch,
  archHeight,
  archStones,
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

const TAU = 2 * Math.PI

/** 눕힌 관. 지름과 이음새의 테를 x축을 따라 쌓는다 */
function pipe(
  kit: PondKit,
  [x0, x1]: readonly [number, number],
  y: number,
  z: number,
  radius: number,
  tone = 1,
): void {
  kit.at(
    ([px, py, pz]) => [py, y - px, pz + z],
    () => {
      lathe(
        kit.of('iron'),
        8,
        [
          { y: x0, radius, tone },
          { y: x1, radius },
        ],
        { caps: 'both' },
      )
      for (let x = x0 + 0.5; x < x1; x += 1.5) {
        lathe(
          kit.of('iron'),
          8,
          [
            { y: x - 0.09, radius: radius * 1.3, tone: 1.5 },
            { y: x + 0.09, radius: radius * 1.3 },
          ],
          { caps: 'both', tone },
        )
      }
    },
  )
}

/** 세로로 선 사슬. 고리 하나가 0.24 m다 */
function chain(kit: PondKit, x: number, z: number, top: number, low: number): void {
  const count = Math.max(1, Math.round((top - low) / 0.24))
  for (let i = 0; i < count; i++) {
    const y = top - (i + 0.5) * ((top - low) / count)
    const size: Point = i % 2 ? [0.05, 0.27, 0.14] : [0.14, 0.27, 0.05]
    box(kit.of('iron'), [x, y, z], size, 1.5)
  }
}

/** 위를 보는 쇳물의 겉면과, 가에 엉겨 식은 껍질 */
function meltDisc(kit: PondKit, y: number, radius: number, isHot: boolean, x = 0, z = 0): void {
  const SIDES = 16
  lathe(kit.of(isHot ? 'melt' : 'iron'), SIDES, [{ y, radius }], { x, z, tone: isHot ? 1 : 0.5 })
  const count = Math.round(radius * 5)
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU + kit.between(-0.2, 0.2)
    const away = radius * kit.between(0.78, 0.97)
    const size = radius * kit.between(0.16, 0.3)
    kit
      .of(isHot && i % 3 === 0 ? 'heat0' : 'iron')
      .block(
        [x + away * Math.cos(angle), y + 0.015, z + away * Math.sin(angle)],
        [size, 0.07, size * 0.8],
        0.03,
        kit.between(0.55, 0.9),
        angle,
      )
  }
}

/** 부서진 윗선. 벽마다 이가 빠진 자리가 다르다 */
const brokenCap = (kit: PondKit, half: number, y: number, depth: number, rows = 5): void => {
  const wide = (2 * half) / rows
  const whole = Math.floor(kit.between(0, rows))
  for (let i = 0; i < rows; i++) {
    const tall = i === whole ? 0.62 : kit.between(0.08, 0.5)
    kit
      .of('stone')
      .block(
        [-half + (i + 0.5) * wide, y + tall / 2, 0],
        [wide - 0.03, tall, depth],
        0.06,
        kit.between(0.8, 1.05),
      )
  }
}

// ── 높은 벽 4.0 × 3.8 × 0.8 ───────────────────────────────────

/** 벽의 뼈대: 굽도리, 속벽, 부서진 윗선. 앞면의 장식은 상태마다 다르다 */
function wallCore(
  kit: PondKit,
  width: number,
  height: number,
  depth: number,
  dark: number,
): number {
  const half = width / 2
  const top = height - 0.62
  const back = -depth / 2
  const face = depth / 2 - 0.26
  // 굽도리는 앞뒤로 조금 나와 벽이 바닥에서 솟은 것으로 보인다
  for (let i = 0; i < 3; i++) {
    kit
      .of('stone')
      .block(
        [-half + ((i + 0.5) * width) / 3, 0.24, 0],
        [width / 3 - 0.02, 0.48, depth],
        0.07,
        kit.between(0.9, 1.1),
      )
  }
  const tall = (top - 0.48) / 3
  for (let row = 0; row < 3; row++) {
    const shiftX = row % 2 ? 0.5 : 0
    for (let i = 0; i < 3; i++) {
      const from = Math.max(-half + (i - shiftX) * (width / 3), -half)
      const to = i === 2 ? half : -half + (i + 1 - shiftX) * (width / 3)
      kit
        .of('stone')
        .block(
          [(from + to) / 2, 0.48 + (row + 0.5) * tall, (back + face) / 2],
          [to - from - 0.02, tall - 0.02, face - back],
          0.05,
          dark * kit.between(0.85, 1.12),
        )
    }
  }
  brokenCap(kit, half, top, depth - 0.1)
  return face
}

/** 첨두로 끝나는 쇠 붙임기둥. 벽의 양 끝에 서서 나란한 벽을 잇는다 */
function pilaster(kit: PondKit, x: number, height: number, z: number, wide = 0.34): void {
  const iron = kit.of('iron')
  iron.block([x, 0.3, z], [wide + 0.1, 0.6, 0.34], 0.06, 1.5)
  iron.block([x, height / 2 + 0.2, z], [wide, height - 0.9, 0.24], 0.05, 1.3)
  const top = height - 0.25
  prism(
    iron,
    [
      [x - wide / 2 - 0.05, top - 0.42],
      [x + wide / 2 + 0.05, top - 0.42],
      [x, top],
    ],
    z - 0.15,
    z + 0.15,
    1.7,
    1.5,
  )
}

function panelWall(kit: PondKit, width: number, height: number, face: number): void {
  const iron = kit.of('iron')
  // 세 장의 주철판. 한 장은 어긋나 붙었고 한 장은 아래가 녹아 붉다
  const wide = (width - 0.5) / 3
  const odd = Math.floor(kit.between(0, 3))
  for (let i = 0; i < 3; i++) {
    const x = -width / 2 + 0.25 + (i + 0.5) * wide
    const low = i === odd ? 0.62 : 0.5
    const high = height - (i === odd ? 1.05 : 0.8)
    const middle = (low + high) / 2
    iron.block([x, middle, face + 0.05], [wide - 0.05, high - low, 0.1], 0.04, kit.between(0.8, 1))
    // 판의 테두리와 X자 갈비
    for (const side of [-1, 1]) {
      const edge = x + side * (wide / 2 - 0.1)
      iron.block([edge, middle, face + 0.14], [0.13, high - low, 0.12], 0.03, 1.45)
      iron.block(
        [x, side > 0 ? high - 0.08 : low + 0.08, face + 0.14],
        [wide - 0.26, 0.15, 0.12],
        0.03,
        1.5,
      )
      beam(
        kit,
        'iron',
        [x - side * (wide / 2 - 0.2), low + 0.2, face + 0.12],
        [x + side * (wide / 2 - 0.2), high - 0.2, face + 0.12],
        [0.1, 0.08],
        0,
        1.25,
      )
    }
    iron.block([x, middle, face + 0.17], [0.28, 0.28, 0.14], 0.06, 1.7, 0, [0, Math.PI / 4])
  }
}

function brickWall(kit: PondKit, width: number, height: number, face: number): void {
  // 내화벽돌. 가운데의 아궁이에는 숯이 남아 있다
  const arch: Arch = { half: 0.62, spring: 1.15, rise: 0.95 }
  const isFurnace = kit.variant !== 1
  const COURSE = 0.3
  for (let row = 0; row * COURSE + 0.5 < height - 0.75; row++) {
    const y = 0.5 + (row + 0.5) * COURSE
    const count = 6
    const wide = width / count
    for (let i = 0; i <= count; i++) {
      const from = Math.max(-width / 2 + (i - (row % 2) / 2) * wide, -width / 2)
      const to = Math.min(-width / 2 + (i + 1 - (row % 2) / 2) * wide, width / 2)
      if (to - from < 0.1) continue
      const middle = (from + to) / 2
      if (isFurnace && Math.abs(middle) < arch.half + 0.35 && y < archHeight(arch, middle) + 0.3)
        continue
      // 군데군데 이가 빠져 속이 보인다
      if (kit.between(0, 1) < 0.05) continue
      const isPale = kit.between(0, 1) < 0.2
      box(
        kit.of(isPale ? 'stone' : 'clay'),
        [middle, y, face + 0.09 + kit.between(-0.03, 0.02)],
        [to - from - 0.035, COURSE - 0.035, 0.18],
        (isPale ? 1.15 : 0.62) * kit.between(0.75, 1.15),
      )
    }
  }
  if (!isFurnace) {
    // 아궁이가 없는 벽에는 그을린 쇠띠를 두 줄 둘렀다
    for (const y of [1.2, 2.4]) {
      kit.of('iron').block([0, y, face + 0.2], [width - 0.1, 0.2, 0.1], 0.03, 1.4)
      for (let i = 0; i < 5; i++) {
        kit
          .of('iron')
          .block([-width / 2 + 0.4 + i * 0.8, y, face + 0.25], [0.15, 0.15, 0.08], 0.03, 1.9)
      }
    }
    return
  }
  kit.at(shift(0, 0, face + 0.06), () => archStones(kit, arch, 4, 0.3, 0.36))
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      kit
        .of('stone')
        .block(
          [side * (arch.half + 0.15), 0.48 + (i + 0.5) * 0.335, face + 0.06],
          [0.3, 0.32, 0.36],
          0.045,
          kit.between(0.95, 1.15),
        )
    }
  }
  // 검은 속과 창살, 그 밑의 숯
  box(kit.of('char'), [0, 1.2, face + 0.02], [2 * arch.half, 1.5, 0.05], 0.5)
  const slots = [-0.42, -0.14, 0.14, 0.42]
  for (const x of slots) box(kit.of('iron'), [x, 1.25, face + 0.16], [0.09, 1.3, 0.08], 1.5)
  box(kit.of('heat1'), [0, 0.68, face + 0.07], [1.1, 0.3, 0.1], 1)
  box(kit.of('melt'), [0, 0.57, face + 0.1], [0.95, 0.13, 0.1], 1)
  for (let i = 0; i < 6; i++) {
    kit
      .of(i % 2 ? 'char' : 'heat0')
      .block(
        [-0.45 + i * 0.18, 0.66 + kit.between(-0.03, 0.08), face + 0.17],
        [0.2, 0.17, 0.12],
        0.04,
        1.1,
        kit.between(0, 1),
      )
  }
}

/** 벽감 둘에 반으로 가른 종 거푸집이 서 있다 */
function moldWall(kit: PondKit, width: number, height: number, face: number): void {
  const arch: Arch = { half: 0.62, spring: 1.5, rise: 1.05 }
  for (const x of [-width / 4, width / 4]) {
    kit.at(shift(x, 0.35, face + 0.04), () => {
      archStones(kit, arch, 4, 0.24, 0.32)
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          kit
            .of('stone')
            .block(
              [side * (arch.half + 0.12), 0.13 + (i + 0.5) * 0.45, 0],
              [0.24, 0.43, 0.32],
              0.04,
              kit.between(0.95, 1.15),
            )
        }
      }
      box(kit.of('char'), [0, 1.25, -0.04], [2 * arch.half, 2.2, 0.05], 0.55)
      // 종 모양의 틀. 앞으로 부른 반쪽이다
      lathe(
        kit.of('bronze'),
        10,
        [
          { y: 0.16, radius: 0.56, tone: 1.5 },
          { y: 0.3, radius: 0.55, tone: 0.95 },
          { y: 0.8, radius: 0.4, tone: 1.35 },
          { y: 0.9, radius: 0.42, tone: 0.95 },
          { y: 1.35, radius: 0.32, tone: 0.9 },
          { y: 1.6, radius: 0.14 },
          { y: 1.75, radius: 0.12 },
        ],
        { squash: 0.42, caps: 'both', tone: kit.between(0.9, 1.15) },
      )
      kit.of('iron').block([0, 1.0, 0.21], [0.95, 0.13, 0.12], 0.03, 1.6)
    })
  }
  kit.of('iron').block([0, height - 0.75, face + 0.12], [width - 0.1, 0.2, 0.22], 0.05, 1.4)
}

/** 바람과 기름이 지나는 관. 이음새 하나가 새어 붉게 달았다 */
function pipeWall(kit: PondKit, width: number, height: number, face: number): void {
  const half = width / 2
  const z = face + 0.11
  for (const [y, radius] of [
    [height - 1.15, 0.13],
    [height - 1.62, 0.115],
  ])
    pipe(kit, [-half, half], y, z, radius, kit.between(1.1, 1.35))
  const drop = kit.between(-0.6, 0.6)
  for (const [x, low] of [
    [drop - 0.75, 0.5],
    [drop + 0.55, 1.15],
  ]) {
    lathe(
      kit.of('iron'),
      8,
      [
        { y: low, radius: 0.13, tone: 1.2 },
        { y: height - 1.5, radius: 0.13 },
      ],
      { x, z: z + 0.02, caps: 'both' },
    )
    for (const y of [low + 0.08, (low + height - 1.5) / 2]) {
      lathe(
        kit.of('iron'),
        8,
        [
          { y, radius: 0.19, tone: 1.7 },
          { y: y + 0.14, radius: 0.19 },
        ],
        { x, z, caps: 'both' },
      )
    }
  }
  // 둥근 눈금판과 여닫이 바퀴
  const wheelAt: Point = [drop + 0.55, 1.62, z + 0.16]
  for (let i = 0; i < 6; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / 6) * TAU)
    beam(
      kit,
      'bronze',
      [wheelAt[0] + 0.26 * Math.cos(a), wheelAt[1] + 0.26 * Math.sin(a), wheelAt[2]],
      [wheelAt[0] + 0.26 * Math.cos(b), wheelAt[1] + 0.26 * Math.sin(b), wheelAt[2]],
      [0.08, 0.08],
      0,
      1.9,
    )
  }
  for (const turn of [0, Math.PI / 2]) {
    const [c, s] = [0.25 * Math.cos(turn), 0.25 * Math.sin(turn)]
    beam(
      kit,
      'bronze',
      [wheelAt[0] - c, wheelAt[1] - s, wheelAt[2]],
      [wheelAt[0] + c, wheelAt[1] + s, wheelAt[2]],
      [0.06, 0.06],
      0,
      1.6,
    )
  }
  // 새는 이음새에서 흘러 굳은 쇳물
  const leak = drop - 0.75
  box(kit.of('heat0'), [leak, 0.27, face + 0.22], [0.36, 0.06, 0.14], 1)
  kit.of('iron').block([leak, 0.12, face + 0.24], [0.7, 0.24, 0.24], 0.06, 0.9)
}

/** 방의 북쪽과 동쪽을 막는 높은 벽 */
export const castWall: Model = (kit, { width, height, depth }, state) => {
  const face = wallCore(kit, width, height, depth, state === 'brick' ? 0.75 : 0.95)
  if (state === 'brick') brickWall(kit, width, height, face)
  else if (state === 'mold') moldWall(kit, width, height, face)
  else if (state === 'pipe') pipeWall(kit, width, height, face)
  else panelWall(kit, width, height, face)
  if (state !== 'brick') {
    const x = width / 2 - 0.17
    pilaster(kit, -x, height, face + 0.06)
    pilaster(kit, x, height, face + 0.06)
  }
}

/** 방의 남쪽과 서쪽을 막는 낮은 턱. 카메라와 플레이어 사이에 서므로 허리를 넘지 않는다 */
export const castCurb: Model = (kit, { width, height, depth }) => {
  const count = Math.max(2, Math.round(width / 1.3))
  const wide = width / count
  for (let i = 0; i < count; i++) {
    const x = -width / 2 + (i + 0.5) * wide
    kit
      .of('stone')
      .block(
        [x, (height - 0.2) / 2, 0],
        [wide - 0.03, height - 0.2, depth - 0.08],
        0.06,
        kit.between(0.82, 1.1),
      )
    // 위를 덮은 쇠판. 윗면이 화면에 가장 넓게 보인다
    kit
      .of('iron')
      .block([x, height - 0.1, 0], [wide - 0.04, 0.2, depth], 0.05, kit.between(1.15, 1.5))
  }
  for (let i = 0; i <= count; i++) {
    const x = Math.min(Math.max(-width / 2 + i * wide, -width / 2 + 0.12), width / 2 - 0.12)
    kit.of('iron').block([x, height - 0.06, 0], [0.2, 0.18, depth + 0.04], 0.04, 1.75)
  }
}

// ── 기둥, 문 ─────────────────────────────────────────────────

/** 천장을 받치던 기둥. 위는 부러졌다 */
export const castPillar: Model = (kit, { width, height }, state) => {
  const r = width / 2
  const isBrick = state === 'brick'
  const turn = Math.PI / 8
  kit.of('stone').block([0, 0.2, 0], [1.5 * r, 0.4, 1.5 * r], 0.08, 1.1)
  lathe(
    kit.of('stone'),
    8,
    [
      { y: 0, radius: r * 0.98, tone: 0.95 },
      { y: 0.34, radius: r * 0.98, tone: 1.35 },
      { y: 0.44, radius: r * 0.88 },
    ],
    { turn },
  )
  if (isBrick) {
    const rows = 9
    const tall = (height - 1.1) / rows
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i < 6; i++) {
        const angle = ((i + (row % 2) / 2) / 6) * TAU
        const reach = r * 0.62
        kit.of(row % 4 === 3 ? 'stone' : 'clay').asStone([0, 0.44 + (row + 0.5) * tall, 0], () => {
          kit.at(turned(angle), () =>
            box(
              kit.of(row % 4 === 3 ? 'stone' : 'clay'),
              [reach / 1.4, 0.44 + (row + 0.5) * tall, 0],
              [reach * 0.98, tall - 0.03, r * 0.72],
              (row % 4 === 3 ? 1.15 : 0.62) * kit.between(0.8, 1.15),
            ),
          )
        })
      }
    }
    for (const y of [1.1, 2.7]) {
      lathe(
        kit.of('iron'),
        10,
        [
          { y, radius: r * 0.86, tone: 1.6 },
          { y: y + 0.18, radius: r * 0.86 },
        ],
        { caps: 'both' },
      )
    }
  } else {
    const rings = 3
    const tall = (height - 1.1) / rings
    for (let i = 0; i < rings; i++) {
      const y = 0.44 + i * tall
      const radius = r * (0.68 - 0.04 * i)
      lathe(
        kit.of('iron'),
        8,
        [
          { y, radius, tone: kit.between(0.95, 1.15) },
          { y: y + tall - 0.2, radius: radius * 0.97, tone: 1.6 },
          { y: y + tall - 0.18, radius: radius * 1.2, tone: 1.4 },
          { y: y + tall, radius: radius * 1.2 },
        ],
        { turn },
      )
    }
    // 네 귀의 가는 기둥이 고딕의 다발 기둥을 잇는다
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * TAU + Math.PI / 4
      lathe(
        kit.of('iron'),
        5,
        [
          { y: 0.4, radius: 0.12, tone: 1.35 },
          { y: height - 0.7, radius: 0.11 },
        ],
        { x: r * 0.76 * Math.cos(angle), z: r * 0.76 * Math.sin(angle) },
      )
    }
  }
  // 부러진 머리
  const low = height - 0.66
  kit.of('stone').block([0, low + 0.14, 0], [1.45 * r, 0.28, 1.45 * r], 0.08, 1.2)
  kit.of('stone').block([-0.15 * r, low + 0.42, 0.1 * r], [0.9 * r, 0.48, r], 0.09, 0.95, 0.3)
  kit.rubble(4, r * 0.95, r * 0.95, 0.26)
}

/** 방과 방 사이의 첨두 문틀. 안쪽 반폭 1.9 */
const DOOR_INNER = 1.9
export const castDoorway: Model = (kit, { width, height, depth }) => {
  const jamb = width / 2 - DOOR_INNER
  const iron = kit.of('iron')
  const stone = kit.of('stone')
  const arch: Arch = { half: DOOR_INNER, spring: 1.7, rise: height - 0.62 - 1.7 }
  for (const side of [-1, 1]) {
    const x = side * (DOOR_INNER + jamb / 2)
    stone.block([x, 0.25, 0], [jamb, 0.5, depth], 0.07, 1.15)
    for (let i = 0; i < 3; i++) {
      stone.block(
        [x, 0.5 + (i + 0.5) * 0.4, 0],
        [jamb - 0.06, 0.38, depth - 0.12],
        0.05,
        kit.between(0.85, 1.1),
      )
    }
    // 앞뒤로 덧댄 쇠기둥. 첨두 꼭지로 끝난다
    for (const z of [-1, 1])
      iron.block([x, 1.0, z * (depth / 2 - 0.06)], [0.22, 1.5, 0.12], 0.03, 1.6)
    lathe(
      iron,
      4,
      [
        { y: 2.6, radius: 0.36, tone: 1.5 },
        { y: 2.9, radius: 0.36, tone: 1.2 },
        { y: 3.85, radius: 0 },
      ],
      { x: side * (width / 2 - 0.27), turn: Math.PI / 4, caps: 'both' },
    )
    stone.block(
      [side * (width / 2 - 0.27), 2.15, 0],
      [0.54, 0.95, depth - 0.16],
      0.06,
      kit.between(0.9, 1.05),
    )
  }
  archStones(kit, arch, 6, 0.55, depth)
  // 문 위에 걸린 거푸집 쇠판. 들어가는 쪽과 나오는 쪽에서 모두 보인다
  for (const z of [-1, 1]) {
    prism(
      iron,
      [
        [-0.34, height - 0.7],
        [0, height - 1.12],
        [0.34, height - 0.7],
        [0, height - 0.12],
      ],
      z > 0 ? depth / 2 - 0.04 : -depth / 2 - 0.05,
      z > 0 ? depth / 2 + 0.05 : -depth / 2 + 0.04,
      1.9,
      1.5,
    )
  }
}

/** 문틀에 끼는 쇠 덧문. 틈마다 안의 열이 비친다. 열리면 바닥으로 가라앉는다 */
export const castShutter: Model = (kit, { width, height, depth }) => {
  const iron = kit.of('iron')
  const rows = 5
  const tall = height / rows
  // 틈으로 새는 빛
  box(kit.of('heat1'), [0, height / 2 - 0.05, 0], [width - 0.16, height - 0.35, depth * 0.3], 1)
  for (let row = 0; row < rows; row++) {
    const y = (row + 0.5) * tall
    // 위로 갈수록 좁아져 첨두에 맞는다
    const wide = width * (row < 3 ? 1 : row === 3 ? 0.82 : 0.5)
    iron.block([0, y, 0], [wide, tall - 0.07, depth * 0.8], 0.05, kit.between(0.85, 1.1))
    for (const x of [-0.36, 0, 0.36])
      iron.block([x * wide, y, 0], [0.18, tall - 0.18, depth], 0.04, 1.7)
  }
  for (const side of [-1, 1])
    iron.block([side * (width / 2 - 0.1), tall * 1.5, 0], [0.2, tall * 3, depth], 0.04, 1.5)
}

// ── 쇳물 ───────────────────────────────────────────────────

/** 바닥에 묻은 쇳물 도랑 4.0 × 1.4. 걸어서 지난다 */
export const meltRun: Model = (kit, { width, height, depth }, state) => {
  const isHot = state !== 'cool'
  const half = width / 2
  const wide = depth / 2
  box(kit.of(isHot ? 'melt' : 'iron'), [0, 0.03, 0], [width, 0.07, depth - 0.5], isHot ? 1 : 0.55)
  const count = Math.max(2, Math.round(width / 1.3))
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const long = width / count
      kit
        .of('iron')
        .block(
          [-half + (i + 0.5) * long, height / 2 - 0.02, side * (wide - 0.14)],
          [long - 0.03, height, 0.26],
          0.05,
          kit.between(1.05, 1.5),
        )
    }
  }
  // 떠내려가다 가에 붙은 껍질
  for (let i = 0; i < 7; i++) {
    const side = i % 2 ? 1 : -1
    const size = kit.between(0.2, 0.42)
    kit
      .of(isHot && i % 3 === 0 ? 'heat0' : 'iron')
      .block(
        [kit.between(-half + 0.3, half - 0.3), 0.075, side * kit.between(0.12, wide - 0.4)],
        [size, 0.05, size * 0.6],
        0.02,
        kit.between(0.5, 0.85),
        kit.between(-0.5, 0.5),
      )
  }
}

/** 도가니. 쇠 고리에 걸린 큰 그릇에 쇳물이 찼고 주둥이로 흘러내린다 */
export const crucible: Model = (kit, { width, height, depth }, state) => {
  const isHot = state !== 'cold'
  const r = Math.min(width, depth) / 2
  const iron = kit.of('iron')
  const rim = height - 0.5
  // 불을 땐 받침
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * TAU
    kit
      .of('stone')
      .block(
        [0.8 * r * Math.cos(angle), 0.27, 0.8 * r * Math.sin(angle)],
        [0.42, 0.54, 0.62],
        0.06,
        kit.between(0.8, 1.1),
        angle,
      )
  }
  lathe(kit.of(isHot ? 'heat1' : 'char'), 10, [{ y: 0.36, radius: 0.66 * r }])
  const shell = [
    { y: 0.52, radius: 0.42 * r, tone: 0.8 },
    { y: 0.8, radius: 0.72 * r, tone: 0.95 },
    { y: 1.35, radius: 0.88 * r, tone: 1.6 },
    { y: 1.4, radius: 0.96 * r, tone: 1.5 },
    { y: 1.58, radius: 0.96 * r, tone: 1.4 },
    { y: 1.62, radius: 0.88 * r, tone: 1 },
    { y: rim - 0.16, radius: 0.92 * r, tone: 1.7 },
    { y: rim, radius: r, tone: 1.9 },
    { y: rim, radius: 0.82 * r },
  ]
  lathe(iron, 14, shell, { caps: 'none' })
  lathe(
    iron,
    14,
    [
      { y: rim - 0.34, radius: 0.8 * r, tone: 0.9 },
      { y: rim, radius: 0.82 * r },
    ],
    { inward: true, caps: 'none' },
  )
  meltDisc(kit, rim - 0.2, 0.81 * r, isHot)
  // 걸이의 두 기둥
  for (const side of [-1, 1]) {
    beam(kit, 'iron', [side * 0.98 * r, 0, 0], [side * 0.98 * r, height, 0], [0.2, 0.14], 0.03, 1.5)
    prism(
      iron,
      [
        [side * 0.98 * r - 0.16, height - 0.34],
        [side * 0.98 * r + 0.16, height - 0.34],
        [side * 0.98 * r, height],
      ],
      -0.14,
      0.14,
      1.8,
    )
  }
  // 앞의 주둥이와 흘러 굳은 줄기
  iron.block([0, rim - 0.1, 0.9 * r], [0.5, 0.24, 0.24], 0.05, 1.8)
  box(kit.of(isHot ? 'melt' : 'iron'), [0, rim + 0.005, 0.9 * r], [0.26, 0.06, 0.26], 1)
  if (isHot) {
    box(kit.of('melt'), [0, (rim + 0.9) / 2, 1.0 * r], [0.15, rim - 0.9, 0.06], 1)
    box(kit.of('heat1'), [0.02, 0.7, 0.99 * r], [0.24, 0.5, 0.08], 1)
  }
}

/** 둥근 마당 가운데의 쇳물 웅덩이. 지름 5 */
export const meltVat: Model = (kit, { width, height }, state) => {
  const isHot = state !== 'cold'
  const r = width / 2
  const COUNT = 16
  for (let i = 0; i < COUNT; i++) {
    const angle = ((i + 0.5) / COUNT) * TAU
    const wide = (TAU * (r - 0.3)) / COUNT
    const isRib = i % 4 === 0
    const at: Point = [(r - 0.34) * Math.cos(angle), 0, (r - 0.34) * Math.sin(angle)]
    const place = turned(angle - Math.PI / 2, ...at)
    kit.at(place, () => {
      kit
        .of('stone')
        .block(
          [0, (height - 0.18) / 2, 0],
          [wide, height - 0.18, 0.62],
          0.06,
          kit.between(0.8, 1.1),
        )
      kit
        .of('iron')
        .block([0, height - 0.12, 0], [wide - 0.03, 0.2, 0.66], 0.05, isRib ? 1.9 : 1.25)
      if (isRib) {
        kit.of('iron').block([0, height / 2, 0.29], [0.34, height - 0.1, 0.1], 0.04, 1.6)
        box(kit.of('heat0'), [0, 0.42, 0.345], [0.13, 0.36, 0.02], 1)
      }
    })
  }
  meltDisc(kit, height - 0.3, r - 0.6, isHot)
  // 가운데에 뜬 검은 섬 몇 조각
  for (let i = 0; i < 6; i++) {
    const [angle, away] = [i * 2.4, r * kit.between(0.1, 0.5)]
    const size = kit.between(0.3, 0.7)
    kit
      .of(isHot && i % 2 ? 'heat0' : 'iron')
      .block(
        [away * Math.cos(angle), height - 0.28, away * Math.sin(angle)],
        [size, 0.07, size * 0.7],
        0.03,
        0.6,
        angle,
      )
  }
}

// ── 살림 ───────────────────────────────────────────────────

/** 줄지어 식는 모래 거푸집. 가운데 것은 막 부어 주둥이가 붉다 */
export const moldRow: Model = (kit, { width, height, depth }) => {
  const count = Math.max(2, Math.round(width / 1.05))
  const wide = width / count
  const fresh = Math.floor(count / 2)
  for (let i = 0; i < count; i++) {
    const x = -width / 2 + (i + 0.5) * wide
    const tall = i === fresh ? height : height * kit.between(0.72, 0.95)
    for (let k = 0; k < 2; k++) {
      const y = (k + 0.5) * (tall / 2)
      kit
        .of('iron')
        .block([x, y, 0], [wide - 0.1, tall / 2 - 0.03, depth - 0.1], 0.05, kit.between(0.85, 1.15))
      for (const z of [-1, 1])
        kit.of('iron').block([x, y, z * (depth / 2 - 0.05)], [wide - 0.04, 0.14, 0.1], 0.03, 1.6)
    }
    // 두 틀을 죄는 집게와 모래로 채운 윗면
    for (const side of [-1, 1])
      box(
        kit.of('bronze'),
        [x + side * (wide / 2 - 0.12), tall / 2, depth / 2 - 0.03],
        [0.12, 0.34, 0.1],
        1.7,
      )
    box(kit.of('sack'), [x, tall - 0.02, 0], [wide - 0.34, 0.05, depth - 0.4], 0.55)
    lathe(
      kit.of('iron'),
      8,
      [
        { y: tall - 0.02, radius: 0.24, tone: 1.6 },
        { y: tall + 0.04, radius: 0.2 },
      ],
      { x },
    )
    lathe(kit.of(i === fresh ? 'melt' : 'char'), 8, [{ y: tall + 0.05, radius: 0.13 }], { x })
  }
  dress(kit, 'bucketIron', [width / 2 - 0.2, 0, depth / 2 + 0.22], { turn: 0.5, scale: 0.85 })
}

/** 쇠 문형 기중기. 사슬에 작은 쇳물 바가지가 걸렸다. 다리 사이로 지난다 */
export const chainHoist: Model = (kit, { width, height, depth }) => {
  const x = width / 2 - 0.15
  for (const side of [-1, 1]) {
    kit.of('stone').block([side * x, 0.2, 0], [0.3, 0.4, depth], 0.05, 1.15)
    beam(kit, 'iron', [side * x, 0.3, 0], [side * x, height - 0.9, 0], [0.26, 0.26], 0.04, 1.35)
    beam(kit, 'iron', [side * x, height - 1.0, 0], [0, height - 0.1, 0], [0.24, 0.2], 0.03, 1.5)
    beam(
      kit,
      'iron',
      [side * x, height - 1.9, 0],
      [side * (x - 0.75), height - 1.0, 0],
      [0.13, 0.13],
      0,
      1.3,
    )
  }
  beam(kit, 'iron', [-x, height - 1.0, 0], [x, height - 1.0, 0], [0.26, 0.24], 0.04, 1.6)
  kit.of('bronze').block([0, height - 1.12, 0], [0.5, 0.36, 0.34], 0.06, 1.8)
  chain(kit, 0.3, 0, height - 1.2, 2.75)
  chain(kit, -0.35, 0.04, height - 1.2, 2.5)
  // 머리보다 높이 매단 바가지
  lathe(
    kit.of('iron'),
    8,
    [
      { y: 2.05, radius: 0.18, tone: 0.8 },
      { y: 2.2, radius: 0.32, tone: 1.1 },
      { y: 2.52, radius: 0.38, tone: 1.7 },
      { y: 2.58, radius: 0.38 },
    ],
    { x: 0.3, caps: 'both' },
  )
  lathe(kit.of('heat1'), 8, [{ y: 2.6, radius: 0.3 }], { x: 0.3 })
  beam(kit, 'iron', [-0.02, 2.55, 0], [0.3, 2.85, 0], [0.06, 0.06], 0, 1.6)
  beam(kit, 'iron', [0.62, 2.55, 0], [0.3, 2.85, 0], [0.06, 0.06], 0, 1.6)
}

// ── 들판의 굴 입구 6.0 × 4.6 × 3.0 ─────────────────────────────────

/** 땅으로 꺼져 드는 화덕의 아가리. 첨두 틀 안에서 붉은 빛이 비치고 앞으로 계단이 내려간다 */
export const delveMouth: Model = (kit, { width, height, depth }) => {
  const front = depth / 2
  const stone = kit.of('stone')
  const iron = kit.of('iron')
  const arch: Arch = { half: 1.35, spring: 1.35, rise: 1.75 }
  const wallZ = 0.35
  // 뒤를 덮은 찌끼 언덕. 굴이 땅속으로 이어진다
  const heap = [
    [0, 0.5, -0.74, 4.9, 1.0, 1.22],
    [-0.9, 1.35, -0.72, 2.6, 0.9, 1.15],
    [1.0, 1.3, -0.72, 2.4, 0.8, 1.15],
    [0.1, 2.15, -0.78, 2.9, 0.9, 1.15],
    [-0.25, 2.95, -0.72, 1.7, 0.8, 1.0],
  ]
  for (const [x, y, z, w, h, d] of heap)
    kit
      .of('iron')
      .block([x, y, z], [w, h, d], 0.22, kit.between(0.6, 0.8), kit.between(-0.12, 0.12), [
        kit.between(-0.08, 0.08),
        kit.between(-0.06, 0.06),
      ])
  // 겹으로 물러나는 두 첨두 틀
  kit.at(shift(0, 0, wallZ), () => {
    archStones(
      kit,
      { half: arch.half + 0.42, spring: arch.spring, rise: arch.rise + 0.4 },
      6,
      0.5,
      0.95,
    )
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        stone.block(
          [side * (arch.half + 0.67), (i + 0.5) * 0.45, 0],
          [0.52, 0.43, 0.95],
          0.06,
          kit.between(0.9, 1.12),
        )
        stone.block(
          [side * (arch.half + 0.21), (i + 0.5) * 0.45, -0.12],
          [0.42, 0.43, 0.6],
          0.05,
          kit.between(0.7, 0.85),
        )
      }
    }
  })
  kit.at(shift(0, 0, wallZ - 0.12), () => archStones(kit, arch, 5, 0.42, 0.6))
  // 어둠, 그 속의 붉은 빛과 세로 창살
  box(kit.of('char'), [0, 1.55, wallZ - 0.36], [2 * arch.half + 0.2, 3.0, 0.1], 0.4)
  for (const [w, h, material] of [
    [1.9, 0.75, 'heat0'],
    [1.35, 0.48, 'heat1'],
    [0.8, 0.26, 'melt'],
  ] as const) {
    const points: Flat[] = [
      [-w / 2, 0.1],
      [w / 2, 0.1],
      [w * 0.36, 0.1 + h * 0.75],
      [0, 0.1 + h * 1.35],
      [-w * 0.36, 0.1 + h * 0.75],
    ]
    const z = wallZ - 0.31 + (material === 'heat0' ? 0 : material === 'heat1' ? 0.03 : 0.06)
    prism(kit.of(material), points, z, z + 0.03)
  }
  for (const x of [-0.9, -0.45, 0, 0.45, 0.9]) {
    const tall = archHeight(arch, x) - 0.1
    // 아래가 끊겨 사람이 드나든다
    beam(kit, 'iron', [x, tall, wallZ], [x, 1.9 + 0.25 * Math.abs(x), wallZ], [0.1, 0.1], 0, 1.7)
  }
  // 양옆의 굴뚝 같은 첨탑
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.42)
    stone.block([x, 0.35, 0.3], [0.84, 0.7, 1.1], 0.09, 1.1)
    stone.block([x, 1.25, 0.25], [0.68, 1.1, 0.85], 0.07, 0.95)
    stone.block([x, 2.25, 0.25], [0.58, 0.9, 0.7], 0.07, 1.05)
    const tall = side < 0 ? height : height - 0.75
    lathe(
      iron,
      4,
      [
        { y: 2.66, radius: 0.48, tone: 1.6 },
        { y: 2.9, radius: 0.44, tone: 1.15 },
        { y: tall, radius: side < 0 ? 0 : 0.2 },
      ],
      { x, z: 0.25, turn: Math.PI / 4, caps: 'both' },
    )
    // 쇠테 두른 화로
    lathe(
      iron,
      8,
      [
        { y: 0, radius: 0.16, tone: 1.1 },
        { y: 0.55, radius: 0.14, tone: 1.3 },
        { y: 0.8, radius: 0.34, tone: 1.8 },
        { y: 0.92, radius: 0.36 },
      ],
      { x: side * 1.95, z: front - 0.42 },
    )
    kit.of('ember').block([side * 1.95, 1.0, front - 0.42], [0.36, 0.22, 0.36], 0.08, 1, 0.5)
    kit.of('fire').block([side * 1.95, 1.16, front - 0.42], [0.18, 0.2, 0.18], 0.07, 1, 0.2)
    chain(kit, side * 1.05, wallZ + 0.5, 2.55, side < 0 ? 1.3 : 1.75)
  }
  // 닳은 문지방. 가운데로 쇳물이 흐르다 굳은 홈이 있다
  for (let i = 0; i < 3; i++) {
    const z = wallZ + 0.42 + i * 0.36
    for (const side of [-1, 1])
      stone.block(
        [side * 0.82, 0.13 - i * 0.03, z],
        [1.3 - 0.1 * i, 0.26 - 0.06 * i, 0.35],
        0.04,
        kit.between(1, 1.25),
      )
    box(kit.of(i === 0 ? 'heat1' : 'heat0'), [0, 0.06, z], [0.24, 0.05, 0.34], 1)
  }
  dress(kit, 'pickaxe', [2.45, 0.05, front - 0.2], {
    lean: -0.35,
    turn: 0.4,
    scale: 1.2,
    tone: 1.6,
  })
  kit.rubble(9, width / 2 - 0.2, front - 0.1, 0.36)
}

// ── 습격받는 수레 3.2 × 2.2 × 1.8 ────────────────────────────────

/** 바퀴 하나가 빠져 기운 짐수레. 천을 씌운 활대와 술통이 멀리서도 읽힌다 */
export const siegeCart: Model = (kit, { width, height, depth }) => {
  const [half, wide] = [width / 2, depth / 2]
  const wood = kit.of('wood')
  const bed = 0.72
  const left = -half + 0.55
  for (let i = 0; i < 5; i++)
    wood.block(
      [(left + half) / 2, bed, -0.6 + i * 0.3],
      [half - left, 0.1, 0.28],
      0.02,
      kit.between(1, 1.35),
    )
  for (const side of [-1, 1]) {
    const z = side * (wide - 0.22)
    for (const y of [bed + 0.2, bed + 0.46])
      beam(kit, 'wood', [left, y, z], [half - 0.04, y, z], [0.17, 0.08], 0.015, 1.35)
    for (const x of [left + 0.1, (left + half) / 2, half - 0.1])
      beam(kit, 'wood', [x, bed - 0.1, z], [x, bed + 0.62, z], [0.11, 0.1], 0.015, 1.15)
    beam(
      kit,
      'wood',
      [left + 0.2, bed - 0.12, side * 0.4],
      [-half + 0.04, 0.3, side * 0.3],
      [0.1, 0.1],
    )
    // 쇠테를 두른 큰 바퀴
    for (const x of [left + 0.45, half - 0.55]) {
      const at = side * (wide - 0.12)
      const SIDES = 10
      for (let i = 0; i < SIDES; i++) {
        const [a, b] = [i, i + 1].map((k) => (k / SIDES) * TAU)
        const rim = (angle: number): Point => [
          x + 0.5 * Math.cos(angle),
          0.56 + 0.5 * Math.sin(angle),
          at,
        ]
        beam(kit, i % 2 ? 'wood' : 'iron', rim(a), rim(b), [0.1, 0.1], 0, 1.4)
      }
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI
        const [dx, dy] = [0.48 * Math.cos(angle), 0.48 * Math.sin(angle)]
        beam(kit, 'wood', [x - dx, 0.56 - dy, at], [x + dx, 0.56 + dy, at], [0.07, 0.06], 0, 1.15)
      }
      kit.of('iron').block([x, 0.56, at], [0.2, 0.2, 0.17], 0.04, 1.8)
    }
  }
  // 활대에 씌운 천. 앞쪽 절반은 찢겨 짐이 보인다
  const hoop = (x: number, y: number, z: number): Point => [x, y, z]
  const line: Flat[] = [
    [-0.66, bed + 0.5],
    [-0.62, bed + 0.95],
    [-0.36, height - 0.1],
    [0, height],
    [0.36, height - 0.1],
    [0.62, bed + 0.95],
    [0.66, bed + 0.5],
  ]
  for (const x of [left + 0.35, half - 0.08]) {
    for (let i = 0; i + 1 < line.length; i++)
      beam(
        kit,
        'wood',
        hoop(x, line[i][1], line[i][0]),
        hoop(x, line[i + 1][1], line[i + 1][0]),
        [0.08, 0.08],
        0,
        1.3,
      )
  }
  const cloth = kit.of('linen')
  const [from, to] = [0.35, half - 0.06]
  for (let i = 0; i + 1 < line.length; i++) {
    const [[z0, y0], [z1, y1]] = [line[i], line[i + 1]]
    const tone = [0.75, 0.95, 1.25, 1.3, 1.1, 0.95][i]
    const torn = from + (i % 2 ? 0.18 : -0.1)
    const outer: Point[] = [
      [torn, y0 + 0.03, z0 * 1.04],
      [to, y0 + 0.03, z0 * 1.04],
      [to, y1 + 0.03, z1 * 1.04],
      [torn, y1 + 0.03, z1 * 1.04],
    ]
    cloth.face([...outer].reverse(), tone)
    // 안쪽 면은 조금 들여 겹치지 않게 한다
    const lining = outer.map(([x, y, z]): Point => [x, y - 0.012, z * 0.985])
    cloth.face(lining, tone * 0.5)
  }
  dress(kit, 'barrel', [left + 0.42, bed + 0.05, 0.28], { turn: 0.3, scale: 0.72 })
  dress(kit, 'barrel', [left + 0.5, bed + 0.05, -0.34], { turn: 1.1, scale: 0.78, tone: 1.15 })
  dress(kit, 'crate', [0.15, bed + 0.05, 0.15], { turn: 0.2, scale: 0.72 })
  dress(kit, 'bag', [0.85, bed + 0.05, 0.25], { turn: 0.7, scale: 0.9 })
  dress(kit, 'bag', [0.95, bed + 0.05, -0.25], { turn: 2.6, scale: 0.95, as: { sack: 'dyed' } })
  dress(kit, 'shield', [0.1, bed - 0.3, wide - 0.14], { scale: 0.95, as: { wood: 'dyed' } })
  dress(kit, 'rope', [-half + 0.7, 0, 0.35], { turn: 1, scale: 0.8 })
  // 이끌던 이의 등
  beam(
    kit,
    'wood',
    [left + 0.02, bed, -0.62],
    [left + 0.02, height - 0.1, -0.62],
    [0.08, 0.08],
    0,
    1.3,
  )
  beam(
    kit,
    'wood',
    [left + 0.02, height - 0.14, -0.66],
    [left + 0.02, height - 0.14, -0.2],
    [0.07, 0.07],
    0,
    1.3,
  )
  kit.of('fire').block([left + 0.02, height - 0.42, -0.26], [0.18, 0.26, 0.18], 0.05, 1)
  kit.of('iron').block([left + 0.02, height - 0.25, -0.26], [0.26, 0.1, 0.26], 0.04, 1.7)
}

// ── 갈라진 땅 ────────────────────────────────────────────────

/** 갈라진 땅의 반경(m). 뷰의 자리에 맞춰 render/world/eventProps.ts가 놓는다 */
export const RIFT_RADIUS = 3.2

/** 별 모양으로 갈라진 금과 그 가로 일어선 흙덩이. 걷는 데는 영향이 없어 발목 높이를 넘지 않는다 */
export const rift: Model = (kit) => {
  const ARMS = 7
  const heat = (from: Point, to: Point, a: number, b: number, material: Material, y: number) => {
    const [dx, dz] = [to[0] - from[0], to[2] - from[2]]
    const long = Math.hypot(dx, dz)
    const [nx, nz] = [-dz / long, dx / long]
    kit.of(material).face([
      [from[0] - nx * a, y, from[2] - nz * a],
      [from[0] + nx * a, y, from[2] + nz * a],
      [to[0] + nx * b, y, to[2] + nz * b],
      [to[0] - nx * b, y, to[2] - nz * b],
    ])
  }
  for (let arm = 0; arm < ARMS; arm++) {
    let angle = (arm / ARMS) * TAU + kit.between(-0.2, 0.2)
    let at: Point = [0.35 * Math.cos(angle), 0, 0.35 * Math.sin(angle)]
    // 긴 금과 짧은 금이 번갈아 뻗는다
    const reach = RIFT_RADIUS * (arm % 2 ? kit.between(0.5, 0.68) : kit.between(0.9, 1.05))
    const STEPS = 5
    for (let i = 0; i < STEPS; i++) {
      angle += (i % 2 ? 1 : -1) * kit.between(0.35, 0.85)
      const step = reach / STEPS
      const next: Point = [at[0] + step * Math.cos(angle), 0, at[2] + step * Math.sin(angle)]
      const [a, b] = [i, i + 1].map((k) => 0.2 * (1 - k / STEPS) ** 1.3 + 0.015)
      heat(at, next, a + 0.13, b + 0.09, 'char', 0.03)
      heat(at, next, a, b, 'heat0', 0.045)
      heat(at, next, a * 0.62, b * 0.5, i < 3 ? 'melt' : 'heat1', 0.06)
      // 금의 양쪽으로 들린 돌
      for (const side of [-1, 1]) {
        const away = a + kit.between(0.26, 0.4)
        const [mx, mz] = [(at[0] + next[0]) / 2, (at[2] + next[2]) / 2]
        const size = kit.between(0.26, 0.5) * (1 - 0.09 * i)
        kit
          .of('stone')
          .block(
            [mx - side * away * Math.sin(angle), size * 0.12, mz + side * away * Math.cos(angle)],
            [size * 1.35, size * 0.55, size],
            0.05,
            kit.between(0.75, 1.1),
            angle,
            [side * kit.between(0.2, 0.5), kit.between(-0.15, 0.15)],
          )
      }
      at = next
    }
  }
  kit.of('char').face(
    Array.from({ length: 10 }, (_, i): Point => {
      const angle = -(i / 10) * TAU
      return [0.5 * Math.cos(angle), 0.035, 0.5 * Math.sin(angle)]
    }),
  )
  lathe(kit.of('melt'), 9, [{ y: 0.065, radius: 0.33 }])
}

// ── 나가는 자리 3.0 × 4.8 × 3.0 ───────────────────────────────────

/** 사람을 태우는 들림판. 바닥은 둥근 쇠판이고 사슬 셋이 어둠 속으로 올라간다. 밟고 지나므로 턱이 낮다 */
export const delveLift: Model = (kit, { width, height }) => {
  const radius = width / 2
  const iron = kit.of('iron')
  lathe(
    iron,
    16,
    [
      { y: 0, radius, tone: 1.1 },
      { y: 0.1, radius, tone: 1.9 },
      { y: 0.1, radius: radius - 0.22, tone: 0.7 },
      { y: 0.06, radius: radius - 0.24, tone: 1.15 },
    ],
    { caps: 'both' },
  )
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * TAU
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    beam(
      kit,
      'iron',
      [0.4 * c, 0.08, 0.4 * s],
      [(radius - 0.24) * c, 0.08, (radius - 0.24) * s],
      [0.12, 0.05],
      0.01,
      1.6,
    )
  }
  lathe(
    kit.of('bronze'),
    10,
    [
      { y: 0.05, radius: 0.42, tone: 1.6 },
      { y: 0.13, radius: 0.36 },
    ],
    {
      caps: 'both',
    },
  )
  for (let i = 0; i < 3; i++) {
    const angle = -Math.PI / 2 + (i / 3) * TAU
    const [x, z] = [(radius - 0.1) * Math.cos(angle), (radius - 0.1) * Math.sin(angle)]
    iron.block([x, 0.2, z], [0.22, 0.28, 0.22], 0.05, 1.8, -angle)
    chain(kit, x, z, height, 0.32)
  }
  // 뒤쪽 사슬에 건 등
  const back = -(radius - 0.1)
  beam(kit, 'iron', [0, 2.6, back], [0, 2.6, back + 0.5], [0.07, 0.07], 0, 1.6)
  kit.of('fire').block([0, 2.28, back + 0.45], [0.2, 0.3, 0.2], 0.05, 1)
  iron.block([0, 2.48, back + 0.45], [0.3, 0.1, 0.3], 0.04, 1.8)
  iron.block([0, 2.08, back + 0.45], [0.26, 0.08, 0.26], 0.03, 1.8)
}
