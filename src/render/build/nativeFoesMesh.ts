// 지역마다 하나씩 사는 다섯 종과, 어디서나 나오는 네 종에 붙는 지역의 조각(04의 10.7절). 위에서 내려다봐 서로 다른 도형이다:
// 물밑이는 어깨가 넓은 쐐기와 긴 두 팔, 그루터기는 나이테가 보이는 원과 둘레의 뿌리, 기름거머리는 번들거리는 짧은 줄,
// 고드름등은 부챗살로 선 흰 고드름, 기중쇠는 허공의 큰 갈고리다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { hull } from './delveFoesMesh.ts'
import { crackOf, cut, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'
import { beam, grime, matte, mix, vat, type Workshop } from './regionFoesMesh.ts'

type Rgb = readonly [r: number, g: number, b: number]

/** 못골의 물풀. 뒤로 눕는 가닥과 위로 선 줄기 */
function reeds(
  part: PartBuilder,
  color: Rgb,
  stems: readonly (readonly [from: Point, to: Point, half: number])[],
): void {
  part.use(matte(color, 0.9))
  for (const [i, [from, to, half]] of stems.entries()) {
    part.spike(from, to, half, 3, i % 2 ? 0.8 : 1.15)
  }
}

/** 둥근 단면의 옹이 진 나무. 원점에서 −y로 1 m다 */
function gnarl(part: PartBuilder, color: Rgb, rng: RngState): void {
  const bark = matte(color, 0.95)
  vat(
    part,
    6,
    [
      { y: -1, x: 0.02, rx: 0.045, rz: 0.045, finish: bark, tone: 0.8 },
      { y: -0.66, x: -0.03, rx: 0.1, rz: 0.09, finish: bark, tone: 1.1 },
      { y: -0.4, x: 0.02, rx: 0.075, rz: 0.08, finish: bark },
      { y: -0.14, x: -0.01, rx: 0.115, rz: 0.11, finish: bark, tone: 1.2 },
      { y: 0.06, rx: 0.08, rz: 0.08, finish: bark },
    ],
    rng,
  )
}

/** 주름진 겉의 한 단 */
export interface Fold {
  y: number
  x?: number
  z?: number
  rx: number
  rz: number
  finish: Finish
  tone?: number
  /** 골이 파인 깊이. 반경에 견준 비율이다 */
  groove?: number
  /** 끝이 찢긴 깊이(m). 양수면 마루가 아래로, 음수면 위로 뻗는다 */
  ragged?: number
  /** 이 단이 축을 돌아간 각 */
  twist?: number
  /** 성긴 껍데기에서는 건너뛴다 */
  fine?: boolean
}
interface FoldOptions {
  /** 마루마다 반경이 흩어지는 정도 */
  shake?: number
  openTop?: boolean
  openBottom?: boolean
  /** 한 바퀴를 다 두르지 않는 자락. 0이 앞(+x)이고 오른쪽(+z)으로 돈다 */
  arc?: readonly [from: number, to: number]
  /** 자락의 두께(m) */
  thick?: number
}
/**
 * 마루와 골이 번갈아 도는 겉. 나무껍질, 옷자락, 갈비처럼 결이 있는 몸에 쓴다.
 * 짝수 번째 점이 마루이고 골은 늘 그 안쪽이라, 마루만 남긴 성긴 메시도 윤곽이 같다.
 */
export function fold(
  part: PartBuilder,
  full: number,
  loops: readonly Fold[],
  rng: RngState,
  options: FoldOptions = {},
): void {
  const { shake = 0.05, openTop = false, openBottom = false, arc, thick = 0.02 } = options
  const roll = () => nextFloat(rng)
  const columns = Array.from({ length: full + 1 }, () => 1 + shake * (2 * roll() - 1))
  const grains = loops.map(() =>
    Array.from({ length: full + 1 }, () => [roll(), 0.86 + 0.28 * roll()] as const),
  )
  const shown = loops.map((_, k) => k).filter((k) => part.detail !== 'shell' || !loops[k].fine)
  const step = part.detail === 'full' ? 1 : 2
  const at = (k: number, at: number, inside = 0): Point => {
    const i = arc ? at : at % full
    const { y, x = 0, z = 0, rx, rz, groove = 0, ragged = 0, twist = 0 } = loops[k]
    const [from, to] = arc ?? [0, 2 * Math.PI]
    const angle = from + ((to - from) * i) / full + twist
    const isRidge = i % 2 === 0
    const r = isRidge ? columns[i] : (1 - groove) * Math.min(columns[i], 1 - shake)
    const torn = grains[k][i][0]
    return [
      x + (rx - inside) * r * Math.cos(angle),
      y + ragged * (isRidge ? -(0.35 + 0.65 * torn) : 0.4 * torn),
      z + (rz - inside) * r * Math.sin(angle),
    ]
  }
  for (let n = 0; n + 1 < shown.length; n++) {
    const [a, b] = [shown[n], shown[n + 1]]
    part.use(loops[a].finish)
    for (let i = 0; i < full; i += step) {
      // 마루에서 골로 드는 면은 어둡다. 빛이 낮아도 결이 읽힌다
      const lit = step === 1 && (loops[a].groove ?? 0) > 0 ? (i % 2 ? 0.8 : 1.1) : 1
      const tone = (loops[a].tone ?? 1) * grains[a][i][1] * lit
      part.face([at(a, i), at(b, i), at(b, i + step), at(a, i + step)], tone)
      if (!arc || part.detail === 'shell') continue
      const inner = [at(a, i + step, thick), at(b, i + step, thick), at(b, i, thick)]
      part.face([...inner, at(a, i, thick)], 0.45 * tone)
    }
  }
  const [low, high] = [shown[0], shown[shown.length - 1]]
  if (arc) {
    if (part.detail === 'shell') return
    part.use(loops[low].finish)
    for (let i = 0; i < full; i += step) {
      part.face([at(low, i, thick), at(low, i), at(low, i + step), at(low, i + step, thick)], 0.7)
      part.face(
        [at(high, i), at(high, i, thick), at(high, i + step, thick), at(high, i + step)],
        0.7,
      )
    }
    for (let n = 0; n + 1 < shown.length; n++) {
      const [a, b] = [shown[n], shown[n + 1]]
      part.face([at(a, 0, thick), at(b, 0, thick), at(b, 0), at(a, 0)], 0.9)
      part.face([at(a, full), at(b, full), at(b, full, thick), at(a, full, thick)], 0.9)
    }
    return
  }
  const cap = (k: number, isTop: boolean) => {
    const { x = 0, y, z = 0, finish } = loops[k]
    part.use(finish)
    for (let i = 0; i < full; i += step) {
      const [p, q] = isTop ? [at(k, i + step), at(k, i)] : [at(k, i), at(k, i + step)]
      part.face([[x, y, z], p, q], isTop ? 1 : 0.6)
    }
  }
  if (!openBottom) cap(low, false)
  if (!openTop) cap(high, true)
}

/** 두 점을 잇는 납작한 널. 끝은 `taper`만큼 좁아지고 `twist`만큼 축을 돌아 눕는다 */
export function plank(
  part: PartBuilder,
  from: Point,
  to: Point,
  [wide, thin]: readonly [wide: number, thin: number],
  { taper = 1, twist = 0, tone = 1 }: { taper?: number; twist?: number; tone?: number } = {},
): void {
  const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  const flat = Math.hypot(dx, dz)
  const long = Math.hypot(flat, dy)
  part.at(from, [Math.atan2(dz, dx), Math.atan2(flat, dy), 0], () => {
    part.at([0, 0, 0], [twist, 0, 0], () => {
      const loop = (y: number, k: number): Point[] => [
        [thin * k, y, -wide * k],
        [thin * k, y, wide * k],
        [-thin * k, y, wide * k],
        [-thin * k, y, -wide * k],
      ]
      const [low, high] = [loop(0, 1), loop(long, taper)]
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        part.face([low[i], high[i], high[j], low[j]], tone * (i % 2 ? 0.85 : 1.1))
      }
      part.face([...high].reverse(), 1.15 * tone)
      part.face(low, 0.8 * tone)
    })
  })
}

/** 번갈아 돌아선 고리로 늘어뜨린 사슬 */
export function links(
  part: PartBuilder,
  from: Point,
  to: Point,
  count: number,
  half: number,
): void {
  const at = (t: number) => from.map((v, k) => v + (to[k] - v) * t) as unknown as Point
  for (let i = 0; i < count; i++) {
    const twist = i % 2 ? Math.PI / 2 : 0
    plank(part, at(i / count), at((i + 1.15) / count), [half, 0.36 * half], { twist })
  }
}

/** 한 평면에 굽은 쇠. 점은 (x, y)이고 z로는 `flat`만큼 납작하다 */
function bentBar(
  part: PartBuilder,
  bend: readonly (readonly [x: number, y: number, r: number])[],
  flat: number,
): void {
  const sides = part.detail === 'full' ? 8 : 4
  const rings = bend.map(([x, y, r], k): Point[] => {
    const [ax, ay] = bend[Math.max(k - 1, 0)]
    const [bx, by] = bend[Math.min(k + 1, bend.length - 1)]
    const long = Math.hypot(bx - ax, by - ay)
    const [nx, ny] = [-(by - ay) / long, (bx - ax) / long]
    return Array.from({ length: sides }, (_, i): Point => {
      const angle = (i / sides) * 2 * Math.PI
      const [out, side] = [r * Math.cos(angle), r * flat * Math.sin(angle)]
      return [x + nx * out, y + ny * out, side]
    })
  })
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      const tone = 0.86 + 0.09 * ((i * 3 + k * 2) % 4)
      part.face([rings[k][j], rings[k + 1][j], rings[k + 1][i], rings[k][i]], tone)
    }
  }
  part.face([...rings[0]], 0.8)
  part.face([...rings[rings.length - 1]].reverse())
}

/** 결정으로 자란 고드름. 가운데가 조금 굵고 끝이 뾰족하다 */
function crystal(part: PartBuilder, base: Point, tip: Point, half: number, tone = 1): void {
  if (part.detail !== 'full') {
    part.spike(base, tip, half, 4, tone)
    return
  }
  const waist = [0, 1, 2].map((k) => base[k] + 0.42 * (tip[k] - base[k])) as unknown as Point
  plank(part, base, waist, [0.72 * half, 0.6 * half], { taper: 1.12, tone: 0.82 * tone })
  part.spike(waist, tip, half, 4, 1.12 * tone)
}
/** 누운 등에서 위(−x)로 세운다. 안에서 +y가 등 밖, +x가 앞이다 */
const ON_BACK: Point = [0, -Math.PI / 2, 0]
/** 물레의 축을 몸의 앞뒤로 눕힌다. 안에서 +y가 앞, −x가 등이다 */
const ALONG: Point = [0, Math.PI / 2, 0]

export const NATIVE_FOE_SHAPES = {
  // ── 물밑이 ──────────────────────────────────
  // 엎드린 등이라 +y가 앞, −x가 등이다
  /** 가라앉은 배의 늑재에 진흙이 엉겨 선 등. 두 어깨가 따로 솟고 허리는 잘록하다. 잠기면 이것만 물 위로 보인다 */
  lurkerBack({ part, colors, rng }: Workshop) {
    const { mud, moss, reed, bark } = colors.foes
    part.weather = grime({
      ...{ soot: [0.24, -0.06], axis: 0, rust: 0.2, wear: 0 },
      patch: { color: moss, share: 0.16 },
    })
    const [wet, back] = [matte(times(mud, 0.8), 0.6), matte(times(mud, 1.3), 0.85)]
    fold(
      part,
      16,
      [
        { y: -0.44, x: 0.03, rx: 0.17, rz: 0.3, finish: wet, groove: 0.1 },
        { y: -0.14, x: 0.01, rx: 0.22, rz: 0.4, finish: back, groove: 0.14 },
        { y: 0.14, x: -0.02, rx: 0.29, rz: 0.66, finish: back, groove: 0.1 },
        { y: 0.36, x: -0.01, rx: 0.27, rz: 0.7, finish: wet, groove: 0.08 },
        { y: 0.52, x: 0.05, rx: 0.15, rz: 0.36, finish: wet },
      ],
      rng,
    )
    // 따로 솟은 두 어깨. 왼쪽이 더 높다
    const cake = matte(mix(times(mud, 1.1), moss, 0.2), 0.95)
    for (const [z, wide, tall] of [
      [0.5, 0.27, 0.3],
      [-0.52, 0.31, 0.4],
    ]) {
      part.at([-0.08, 0.22, z], ON_BACK, () => {
        fold(
          part,
          8,
          [
            { y: -0.06, rx: wide, rz: wide * 0.92, finish: back, groove: 0.08 },
            { y: 0.6 * tall, x: -0.03, rx: 0.86 * wide, rz: 0.74 * wide, finish: cake },
            { y: tall, x: -0.08, rx: 0.4 * wide, rz: 0.34 * wide, finish: cake, tone: 1.15 },
          ],
          rng,
          { shake: 0.12, openBottom: true },
        )
      })
    }
    // 등을 뚫고 나온 배의 늑재와 용골
    part.use(matte(times(bark, 1.5), 0.9, 1.3))
    beam(part, [-0.25, 0.36, 0.02], [-0.28, -0.06, 0], 0.05, 0.055)
    beam(part, [-0.28, -0.06, 0], [-0.16, -0.52, -0.02], 0.055, 0.035)
    for (const [y, side, wide] of [
      [0.02, 1, 0.5],
      [0.0, -1, 0.46],
      [-0.19, 1, 0.42],
      [-0.22, -1, 0.43],
      [-0.38, 1, 0.33],
    ]) {
      plank(part, [-0.27, y, 0], [-0.2, y - 0.06, 0.8 * side * wide], [0.035, 0.03])
      plank(
        part,
        [-0.21, y - 0.05, 0.76 * side * wide],
        [0.06, y - 0.13, side * wide],
        [0.04, 0.03],
        {
          taper: 0.5,
        },
      )
    }
    // 부러진 노 하나가 왼쪽 어깨에 박혀 있다
    beam(part, [-0.2, 0.18, -0.26], [-0.62, -0.42, -0.4], 0.032, 0.028)
    plank(part, [-0.6, -0.39, -0.395], [-0.84, -0.74, -0.47], [0.085, 0.02], {
      taper: 0.7,
      twist: 0.5,
    })
    reeds(part, times(moss, 0.9), [
      [[-0.24, 0.16, 0.46], [-0.1, -0.5, 0.58], 0.06],
      [[-0.3, 0.12, 0.16], [-0.2, -0.62, 0.24], 0.06],
      [[-0.34, 0.16, -0.5], [-0.14, -0.46, -0.6], 0.065],
    ])
    reeds(part, times(reed, 1.5), [
      [[-0.24, 0.02, 0.3], [-0.74, -0.16, 0.4], 0.026],
      [[-0.24, 0.06, 0.36], [-0.58, -0.2, 0.56], 0.024],
      [[-0.24, -0.1, -0.1], [-0.6, -0.3, -0.06], 0.024],
    ])
  },
  /** 뒤로 끌리는 허리와 꼬리. 물풀이 길게 달렸다. 이은 자리가 원점이고 −y로 뻗는다 */
  lurkerTail({ part, colors, rng }: Workshop) {
    const { mud, moss } = colors.foes
    part.weather = grime({
      ...{ soot: [0.2, -0.06], axis: 0, rust: 0.2, wear: 0 },
      patch: { color: moss, share: 0.16 },
    })
    const wet = matte(times(mud, 1.05), 0.7)
    fold(
      part,
      8,
      [
        { y: -0.72, x: 0.12, rx: 0.03, rz: 0.05, finish: wet },
        { y: -0.42, x: 0.08, rx: 0.09, rz: 0.13, finish: wet, groove: 0.12 },
        { y: -0.12, x: 0.03, rx: 0.15, rz: 0.25, finish: wet, groove: 0.14 },
        { y: 0.1, x: 0.02, rx: 0.15, rz: 0.26, finish: wet },
      ],
      rng,
      { openTop: true },
    )
    reeds(part, times(moss, 0.85), [
      [[-0.1, 0.0, 0.14], [0.02, -0.78, 0.36], 0.05],
      [[-0.12, -0.05, -0.08], [0.04, -0.98, -0.16], 0.055],
      [[-0.06, -0.2, 0.04], [0.08, -1.05, 0.12], 0.045],
    ])
  },
  /** 어깨 앞으로 내민 넓은 머리. 가는 목, 삽처럼 넓은 이마판, 따로 벌어진 아래턱이다. 원점이 목이고 +y로 뻗는다 */
  lurkerHead({ part, colors, rng }: Workshop) {
    const { mud, moss, bark } = colors.foes
    part.weather = grime({ soot: [0.16, -0.06], axis: 0, rust: 0.25, wear: 0 })
    const skin = matte(times(mud, 1.2), 0.75)
    fold(
      part,
      8,
      [
        { y: -0.16, x: 0.02, rx: 0.13, rz: 0.17, finish: matte(times(mud, 0.7), 0.7) },
        { y: 0.12, x: 0.01, rx: 0.11, rz: 0.15, finish: skin },
      ],
      rng,
      { openTop: true, openBottom: true },
    )
    // 이마를 덮은 판과 그 밑의 어두운 틈
    part.use(skin)
    hull(part, [
      { y: 0.04, x: -0.05, hx: 0.08, hz: 0.17, cut: 0.05, tone: 0.85 },
      { y: 0.22, x: -0.07, hx: 0.09, hz: 0.3, cut: 0.06, tone: 1.1 },
      { y: 0.36, x: -0.03, hx: 0.06, hz: 0.31, cut: 0.04 },
      { y: 0.5, x: 0.03, hx: 0.025, hz: 0.2, cut: 0.015 },
    ])
    part.use(matte(times(mud, 0.25), 0.6))
    hull(part, [
      { y: 0.08, x: 0.05, hx: 0.05, hz: 0.18, cut: 0.02 },
      { y: 0.36, x: 0.06, hx: 0.03, hz: 0.22, cut: 0.015 },
    ])
    part.use(matte(times(mud, 0.95), 0.7))
    hull(part, [
      { y: 0.02, x: 0.1, hx: 0.05, hz: 0.18, cut: 0.03 },
      { y: 0.24, x: 0.13, hx: 0.045, hz: 0.25, cut: 0.03, tone: 1.1 },
      { y: 0.44, x: 0.12, hx: 0.02, hz: 0.16, cut: 0.012 },
    ])
    // 이마에 얹힌 부러진 널과, 입을 가리며 늘어진 물풀
    part.use(matte(times(bark, 1.6), 0.9, 1.3))
    plank(part, [-0.15, 0.02, 0.2], [-0.12, 0.42, -0.02], [0.07, 0.025], { taper: 0.8 })
    plank(part, [-0.14, 0.1, -0.24], [-0.1, 0.4, -0.2], [0.055, 0.025], { taper: 0.5 })
    reeds(part, times(moss, 0.7), [
      [[-0.03, 0.4, -0.24], [0.2, 0.44, -0.27], 0.05],
      [[0.0, 0.46, -0.1], [0.26, 0.5, -0.12], 0.055],
      [[0.0, 0.47, 0.06], [0.2, 0.53, 0.07], 0.05],
      [[-0.03, 0.42, 0.22], [0.27, 0.42, 0.24], 0.055],
    ])
    reeds(part, times(moss, 0.85), [
      [[-0.12, 0.2, -0.2], [-0.06, -0.34, -0.34], 0.055],
      [[-0.14, 0.16, 0.02], [-0.18, -0.42, 0.06], 0.055],
      [[-0.1, 0.18, 0.24], [0.06, -0.2, 0.36], 0.05],
    ])
  },
  /** 물갈퀴 손. 손목에서 −y로 펴진다. 마디가 굽은 손가락 셋 사이에 갈퀴가 걸렸다 */
  lurkerHand({ part, colors }: Workshop) {
    const { mud, moss } = colors.foes
    part.weather = grime({ soot: [-0.5, 0.0], rust: 0.2, wear: 0 })
    part.use(matte(times(mud, 1.25), 0.8))
    hull(part, [
      { y: -0.2, x: 0.0, hx: 0.07, hz: 0.17, cut: 0.04, tone: 0.9 },
      { y: -0.04, x: -0.01, hx: 0.09, hz: 0.12, cut: 0.04, tone: 1.1 },
      { y: 0.1, hx: 0.075, hz: 0.08, cut: 0.03 },
    ])
    for (const z of [-0.12, 0, 0.12]) {
      beam(part, [-0.03, -0.14, z], [-0.05, -0.36, z * 1.9], 0.05, 0.04, 1.1)
    }
    // 갈퀴
    part.use(matte(mix(times(mud, 0.8), moss, 0.4), 0.55))
    hull(part, [
      { y: -0.38, x: 0.0, hx: 0.014, hz: 0.24, cut: 0.005, tone: 0.8 },
      { y: -0.16, x: 0.0, hx: 0.02, hz: 0.14, cut: 0.008 },
    ])
    part.use(matte(mix(times(colors.foes.hat, 0.7), moss, 0.3), 0.7))
    for (const z of [-0.12, 0, 0.12]) {
      part.spike([-0.04, -0.34, z * 1.9], [0.06, -0.58, z * 2.3], 0.045, 4)
    }
  },

  // ── 그루터기 ─────────────────────────────────
  /** 타다 만 그루터기. 원점이 땅이다. 껍질의 골이 깊고 옹이와 부러진 가지가 돋았다. 갈라진 틈은 깨면 달아오른다 */
  stumpTrunk({ part, colors, rng }: Workshop) {
    const { char, bark, log, ash } = colors.foes
    part.weather = grime({ soot: [0.05, 0.8], rust: 0.12, wear: 0.15 })
    const [skin, coal] = [matte(times(bark, 1.3), 0.95), matte(times(char, 1.4), 0.9)]
    fold(
      part,
      20,
      [
        { y: 0.02, x: 0.02, rx: 0.49, rz: 0.47, finish: coal, groove: 0.26 },
        { y: 0.2, x: 0.01, rx: 0.4, rz: 0.41, finish: skin, groove: 0.2, twist: 0.06 },
        { y: 0.46, x: 0.03, rx: 0.35, rz: 0.36, finish: skin, groove: 0.16, twist: 0.16 },
        {
          y: 0.7,
          x: -0.02,
          rx: 0.36,
          rz: 0.35,
          finish: skin,
          groove: 0.17,
          twist: 0.24,
          tone: 1.15,
        },
        {
          y: 0.9,
          x: -0.04,
          rx: 0.41,
          rz: 0.4,
          finish: coal,
          groove: 0.1,
          twist: 0.3,
          ragged: -0.1,
        },
        // 잘린 면: 숯 테, 밝은 속, 숯 테, 잉걸
        { y: 0.86, x: -0.04, rx: 0.33, rz: 0.32, finish: matte(times(log, 0.75), 0.95) },
        { y: 0.84, x: -0.03, rx: 0.24, rz: 0.24, finish: coal, fine: true },
        { y: 0.83, x: -0.03, rx: 0.19, rz: 0.19, finish: matte(times(log, 0.5), 0.95) },
        { y: 0.82, x: -0.02, rx: 0.1, rz: 0.1, finish: crackOf(colors) },
      ],
      rng,
      { shake: 0.06 },
    )
    // 넘어가며 찢긴 속살. 뒤로만 높게 섰다
    part.use(matte(mix(times(log, 0.42), char, 0.6), 0.95))
    for (const [turn, tall, wide] of [
      [2.35, 0.16, 0.07],
      [2.7, 0.46, 0.09],
      [2.95, 0.24, 0.06],
      [3.3, 0.12, 0.09],
      [3.75, 0.34, 0.06],
      [4.0, 0.18, 0.05],
    ]) {
      const [c, s] = [Math.cos(turn), Math.sin(turn)]
      plank(
        part,
        [-0.04 + 0.34 * c, 0.76, 0.34 * s],
        [0.42 * c, 0.92 + tall, 0.4 * s],
        [wide, 0.045],
        {
          ...{ taper: 0.16, tone: 0.9 },
        },
      )
    }
    // 옹이 둘. 가운데가 썩어 검다
    for (const [turn, y, r] of [
      [1.15, 0.5, 0.13],
      [-2.1, 0.36, 0.11],
    ]) {
      const [c, s] = [Math.cos(turn), Math.sin(turn)]
      part.at([0.3 * c, y, 0.3 * s], [turn, Math.PI / 2, 0], () => {
        vat(
          part,
          8,
          [
            { y: 0, rx: r * 1.15, rz: r, finish: skin },
            { y: 0.1, rx: r * 0.9, rz: r * 0.78, finish: skin, tone: 1.3 },
            { y: 0.05, rx: r * 0.5, rz: r * 0.42, finish: matte(times(char, 0.5), 0.95) },
          ],
          rng,
        )
      })
    }
    // 왼쪽 어깨에서 꺾여 부러진 가지
    part.use(skin)
    beam(part, [-0.08, 0.66, -0.28], [-0.16, 0.86, -0.56], 0.095, 0.07)
    beam(part, [-0.16, 0.85, -0.55], [-0.08, 1.12, -0.66], 0.068, 0.04)
    part.use(coal)
    part.spike([-0.08, 1.08, -0.65], [-0.02, 1.3, -0.72], 0.05, 4)
    part.spike([-0.16, 0.84, -0.55], [-0.34, 0.98, -0.74], 0.045, 4)
    // 들뜬 껍질 조각과 층층이 돋은 버섯
    part.use(matte(times(bark, 1.7), 0.95))
    plank(part, [0.26, 0.28, 0.31], [0.32, 0.74, 0.35], [0.1, 0.02], { taper: 0.7, twist: 0.8 })
    plank(part, [-0.42, 0.24, 0.08], [-0.46, 0.66, 0.14], [0.11, 0.02], { taper: 0.6 })
    part.use(matte(mix(times(ash, 0.7), log, 0.3), 0.9))
    for (const [turn, y, r] of [
      [0.72, 0.3, 0.11],
      [0.5, 0.44, 0.08],
      [2.0, 0.66, 0.1],
    ]) {
      const [c, s] = [Math.cos(turn), Math.sin(turn)]
      part.at([0.39 * c, y, 0.39 * s], [turn, 0.12, 0], () => {
        hull(part, [
          { y: -0.025, hx: 0.7 * r, hz: r, cut: 0.4 * r, tone: 0.6 },
          { y: 0.02, hx: r, hz: 1.3 * r, cut: 0.38 * r, tone: 1.1 },
        ])
      })
    }
    // 앞을 세로로 가른 틈과 그 곁가지
    part.use(crackOf(colors))
    beam(part, [0.41, 0.14, 0.03], [0.375, 0.5, -0.05], 0.045, 0.065)
    beam(part, [0.375, 0.48, -0.05], [0.36, 0.92, 0.06], 0.065, 0.045)
    beam(part, [0.33, 0.48, -0.13], [0.24, 0.8, -0.27], 0.045, 0.03)
    beam(part, [0.33, 0.36, 0.16], [0.25, 0.6, 0.27], 0.045, 0.025)
    beam(part, [0.3, 0.88, 0.05], [0.04, 0.83, -0.02], 0.04, 0.03)
  },
  /** 땅을 짚는 뿌리 하나. 몸에서 −y로 1 m이고 +x로 휘어 오른다. 저마다 다른 때 딛는다 */
  stumpRoot({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-1, -0.3], rust: 0.12, wear: 0.1 })
    part.use(matte(times(colors.foes.bark, 1.25), 0.95))
    beam(part, [-0.02, 0.16, 0], [0.12, -0.3, 0.01], 0.14, 0.088)
    beam(part, [0.12, -0.27, 0.01], [0.1, -0.64, -0.02], 0.1, 0.062, 1.1)
    beam(part, [0.1, -0.6, -0.02], [0.0, -1, 0.02], 0.062, 0.016)
    beam(part, [0.13, -0.4, 0.04], [-0.02, -0.76, 0.24], 0.05, 0.014)
    beam(part, [0.12, -0.5, -0.05], [-0.03, -0.86, -0.18], 0.042, 0.012)
  },
  /** 뿌리 팔의 마디. 관절에서 −y로 1 m다 */
  rootLimb({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-1, -0.2], rust: 0.12, wear: 0.15 })
    const { bark } = colors.foes
    gnarl(part, times(bark, 1.45), rng)
    // 감아 오른 잔뿌리와 부러진 곁가지
    part.use(matte(times(bark, 1.0), 0.95))
    beam(part, [0.1, -0.04, 0.05], [0.02, -0.46, 0.1], 0.03, 0.03)
    beam(part, [0.02, -0.44, 0.1], [-0.08, -0.86, 0.0], 0.03, 0.016)
    part.spike([-0.08, -0.22, -0.04], [-0.24, -0.08, -0.1], 0.04, 4)
  },
  /** 뿌리 팔의 끝. 굵은 옹이에서 굽은 가닥 다섯이 갈라진다 */
  rootFist({ part, colors }: Workshop) {
    const { bark, char } = colors.foes
    part.weather = grime({ soot: [-0.4, 0.05], rust: 0.12, wear: 0.1 })
    part.use(matte(times(bark, 1.3), 0.95))
    hull(part, [
      { y: -0.2, x: 0.01, hx: 0.1, hz: 0.13, cut: 0.05, tone: 0.8 },
      { y: -0.06, x: -0.01, hx: 0.15, hz: 0.14, cut: 0.06, tone: 1.1 },
      { y: 0.1, hx: 0.08, hz: 0.08, cut: 0.03 },
    ])
    for (const [x, z, long] of [
      [0.1, 0.07, 0.46],
      [0.09, -0.09, 0.42],
      [-0.08, 0.09, 0.4],
      [-0.07, -0.1, 0.46],
      [0.01, 0.0, 0.44],
    ]) {
      const knee: Point = [x * 1.9, -0.3, z * 1.9]
      part.use(matte(times(bark, 1.1), 0.95))
      beam(part, [x, -0.1, z], knee, 0.05, 0.036)
      part.use(matte(times(char, 1.7), 0.9))
      part.spike([knee[0], -0.28, knee[2]], [x * 1.5, -long, z * 1.6], 0.042, 4)
    }
  },

  // ── 기름거머리 ────────────────────────────────
  /** 굵은 마디. 가운데가 원점이고 앞뒤로 0.3 m다. 등에 굳은 찌끼 판이 얹혔고 옆으로 기름이 늘어졌다 */
  leechRing({ part, colors, rng }: Workshop) {
    const { oil, sludge, crust: rusty } = colors.foes
    const skin = { color: times(oil, 1.4), rough: 0.24, smooth: 0.6 }
    const groove = matte(times(sludge, 0.75), 0.5)
    part.at([0, 0, 0], ALONG, () => {
      fold(
        part,
        12,
        [
          { y: -0.17, rx: 0.12, rz: 0.15, finish: groove },
          { y: -0.12, rx: 0.17, rz: 0.22, finish: skin, groove: 0.1 },
          { y: 0.03, x: -0.01, rx: 0.2, rz: 0.26, finish: skin, groove: 0.07, tone: 1.2 },
          { y: 0.13, rx: 0.15, rz: 0.2, finish: groove, groove: 0.1 },
          { y: 0.17, rx: 0.11, rz: 0.14, finish: groove },
        ],
        rng,
      )
    })
    // 앞 마디를 덮는 등판. 한쪽 귀가 깨졌다
    part.weather = grime({ soot: [-0.2, 0.1], axis: 0, rust: 0.5, wear: 0.4 })
    part.use(matte(times(rusty, 0.45), 0.7, 1.5))
    part.at([-0.02, 0.17, 0.02], [0.12, -0.2, 0.08], () => {
      hull(part, [
        { y: -0.02, hx: 0.16, hz: 0.19, cut: 0.07, tone: 0.7 },
        { y: 0.045, x: 0.01, hx: 0.12, hz: 0.13, cut: 0.05, tone: 1.1 },
      ])
    })
    part.weather = null
    part.use(skin)
    for (const [x, z] of [
      [0.04, 0.2],
      [-0.08, -0.21],
    ]) {
      part.spike([x, 0.0, z], [x - 0.12, -0.17, 1.5 * z], 0.05, 4)
    }
  },
  /** 가는 마디. 두 겹으로 주름지고 등에 돋은 혹이 한쪽으로 쏠렸다 */
  leechFold({ part, colors, rng }: Workshop) {
    const { oil, sludge } = colors.foes
    const skin = { color: times(oil, 1.1), rough: 0.24, smooth: 0.6 }
    const groove = matte(times(sludge, 0.6), 0.5)
    part.at([0, 0, 0], ALONG, () => {
      fold(
        part,
        12,
        [
          { y: -0.2, rx: 0.13, rz: 0.17, finish: skin },
          { y: -0.09, rx: 0.19, rz: 0.24, finish: groove, groove: 0.06, tone: 1.1 },
          { y: -0.01, rx: 0.14, rz: 0.18, finish: skin, groove: 0.04 },
          { y: 0.08, rx: 0.18, rz: 0.22, finish: skin, groove: 0.08, tone: 1.2 },
          { y: 0.19, rx: 0.11, rz: 0.15, finish: skin },
        ],
        rng,
      )
    })
    part.use(matte(times(sludge, 0.6), 0.45))
    part.spike([0.06, 0.14, 0.07], [0.0, 0.26, 0.09], 0.055, 5)
    part.spike([-0.09, 0.14, -0.06], [-0.17, 0.24, -0.08], 0.05, 5)
  },
  /** 꼬리. 뒤로 가늘어지다 끝의 빨판으로 땅을 문다 */
  leechTail({ part, colors, rng }: Workshop) {
    const { oil, sludge } = colors.foes
    const skin = { color: times(oil, 1.3), rough: 0.24, smooth: 0.6 }
    part.at([0, 0, 0], ALONG, () => {
      fold(
        part,
        8,
        [
          { y: -0.5, x: 0.1, rx: 0.12, rz: 0.15, finish: matte(times(sludge, 0.8), 0.5) },
          { y: -0.44, x: 0.08, rx: 0.06, rz: 0.07, finish: skin },
          { y: -0.24, x: 0.03, rx: 0.1, rz: 0.12, finish: skin, groove: 0.08 },
          { y: 0.0, rx: 0.16, rz: 0.21, finish: skin, groove: 0.08, tone: 1.2 },
          { y: 0.17, rx: 0.12, rz: 0.16, finish: skin },
        ],
        rng,
      )
    })
  },
  /** 앞의 빨판. 주름진 목 끝에 세 갈래 입술이 벌어지고 쇳니가 두 겹으로 돋았다 */
  leechMaw({ part, colors, rng }: Workshop) {
    const { oil, sludge } = colors.foes
    const skin = { color: times(oil, 1.5), rough: 0.24, smooth: 0.6 }
    part.at([0, 0, 0], ALONG, () => {
      fold(
        part,
        12,
        [
          { y: -0.18, rx: 0.13, rz: 0.17, finish: skin },
          { y: -0.06, rx: 0.17, rz: 0.21, finish: skin, groove: 0.08, tone: 1.15 },
          { y: 0.04, rx: 0.13, rz: 0.17, finish: matte(times(sludge, 0.6), 0.45), groove: 0.05 },
          { y: 0.17, rx: 0.19, rz: 0.25, finish: matte(times(sludge, 0.7), 0.45), groove: 0.16 },
          { y: 0.08, rx: 0.1, rz: 0.14, finish: matte(times(oil, 0.3), 0.6) },
        ],
        rng,
      )
      part.use(cut(colors))
      for (let i = 0; i < 10; i++) {
        const isFront = i % 2 === 0
        const turn = (i / 10) * 2 * Math.PI + 0.3
        const [c, s] = [Math.cos(turn), Math.sin(turn)]
        const [out, long] = isFront ? [1, 0.31] : [0.76, 0.24]
        part.spike(
          [0.15 * c * out, 0.12, 0.2 * s * out],
          [0.09 * c * out, long, 0.12 * s * out],
          isFront ? 0.034 : 0.026,
          3,
          isFront ? 1.2 : 0.8,
        )
      }
    })
  },

  // ── 고드름등 ─────────────────────────────────
  // 등뼈가 누워 있어 +y가 앞, −x가 등이다
  /** 어깨가 솟고 허리가 꺼진 언 몸. 등을 따라 얼음 판이 기와처럼 겹쳤고 배에 고드름이 늘어졌다 */
  rimeHump({ part, colors, rng }: Workshop) {
    const { hoar, frost, ice } = colors.foes
    part.weather = grime({
      ...{ soot: [0.3, -0.1], axis: 0, rust: 0.25, wear: 0.2 },
      patch: { color: frost, share: 0.18 },
    })
    const hide = matte(times(hoar, 0.85), 0.8, 1.4)
    fold(
      part,
      16,
      [
        { y: -0.6, x: 0.1, rx: 0.11, rz: 0.15, finish: hide },
        { y: -0.42, x: 0.03, rx: 0.26, rz: 0.36, finish: hide, groove: 0.12 },
        { y: -0.17, x: 0.03, rx: 0.25, rz: 0.31, finish: hide, groove: 0.18 },
        { y: 0.12, x: -0.07, rx: 0.36, rz: 0.44, finish: hide, groove: 0.12, tone: 1.15 },
        { y: 0.33, x: 0.0, rx: 0.27, rz: 0.36, finish: hide, groove: 0.1 },
        { y: 0.5, x: 0.09, rx: 0.15, rz: 0.19, finish: hide },
      ],
      rng,
    )
    // 겹쳐 언 등판. 뒤로 갈수록 작고 좌우로 어긋난다
    const slab = matte(mix(hoar, frost, 0.45), 0.6, 1.5)
    part.use(slab)
    for (const [x, y, z, wide, long, lean] of [
      [-0.34, 0.2, 0.03, 0.3, 0.17, 0.32],
      [-0.33, 0.0, -0.04, 0.34, 0.18, 0.1],
      [-0.22, -0.2, 0.03, 0.27, 0.17, -0.02],
      [-0.18, -0.38, -0.02, 0.21, 0.14, -0.3],
    ]) {
      part.at([x, y, z], [0, ON_BACK[1] + lean, 0], () => {
        hull(part, [
          { y: -0.05, hx: long, hz: wide, cut: 0.08, tone: 0.6 },
          { y: 0.04, x: -0.03, hx: 0.8 * long, hz: 0.74 * wide, cut: 0.07, tone: 1.15 },
        ])
      })
    }
    // 옆구리로 흘러내려 언 판
    for (const side of [-1, 1]) {
      part.use(slab)
      plank(part, [-0.2, 0.16, 0.36 * side], [0.06, 0.1, 0.47 * side], [0.15, 0.03], { taper: 0.6 })
      part.use(matte(times(ice, 0.8), 0.35))
      for (const [y, long] of [
        [0.22, 0.2],
        [0.06, 0.3],
        [-0.12, 0.18],
        [-0.36, 0.24],
      ]) {
        part.spike([0.1, y, 0.3 * side], [0.14 + long, y - 0.02, 0.31 * side], 0.04, 3)
      }
    }
  },
  /** 등에 부챗살로 선 고드름. 굵은 것 셋과 가는 것, 밑동에 엉긴 서리다. 몸과 따로 부풀고 늦게 흔들린다 */
  rimeSpines({ part, colors }: Workshop) {
    const { ice, frost } = colors.foes
    part.weather = grime({ soot: [0.1, -0.24], axis: 0, rust: 0.1, wear: 0 })
    for (const [i, [y, z, out, long, half]] of (
      [
        // 굵은 셋
        [0.12, -0.03, -0.06, 0.72, 0.115],
        [-0.08, 0.2, 0.46, 0.66, 0.105],
        [-0.14, -0.22, -0.5, 0.6, 0.1],
        // 가운데
        [0.3, 0.06, 0.12, 0.46, 0.075],
        [0.2, 0.24, 0.52, 0.48, 0.07],
        [0.18, -0.24, -0.46, 0.54, 0.075],
        [-0.2, 0.02, 0.05, 0.56, 0.08],
        [-0.36, 0.14, 0.3, 0.44, 0.07],
        [-0.38, -0.12, -0.34, 0.48, 0.07],
        // 잔것
        [0.06, 0.14, 0.2, 0.32, 0.05],
        [0.0, -0.14, -0.24, 0.36, 0.05],
        [0.28, -0.12, -0.3, 0.3, 0.045],
        [-0.26, 0.24, 0.7, 0.3, 0.05],
        [-0.28, -0.26, -0.72, 0.28, 0.05],
      ] as const
    ).entries()) {
      part.use(matte(i % 3 === 1 ? times(ice, 0.95) : mix(ice, frost, 0.55), 0.3))
      const lean = 0.5 * (y - 0.02) - 0.16
      const tip: Point = [-0.26 - long, y + lean * long * 1.4, z + out * long * 1.5]
      crystal(part, [-0.2, y, z], tip, half)
    }
  },
  /** 땅을 향한 뭉툭한 머리. 이마에 언 판이 덮이고 목에 서리 갈기, 턱에 고드름이 맺혔다. 원점에서 +y로 뻗는다 */
  rimeHead({ part, colors }: Workshop) {
    const { hoar, ice, frost } = colors.foes
    part.weather = grime({ soot: [0.2, -0.1], axis: 0, rust: 0.25, wear: 0.25 })
    part.use(matte(times(hoar, 0.8), 0.75, 1.5))
    hull(part, [
      { y: -0.14, hx: 0.13, hz: 0.15, cut: 0.05, tone: 0.8 },
      { y: 0.08, x: 0.0, hx: 0.15, hz: 0.18, cut: 0.06 },
      { y: 0.22, x: 0.04, hx: 0.11, hz: 0.13, cut: 0.04, tone: 0.9 },
      { y: 0.38, x: 0.08, hx: 0.06, hz: 0.09, cut: 0.03 },
    ])
    // 이마판 둘과 벌어진 턱
    part.use(matte(mix(hoar, frost, 0.5), 0.6, 1.5))
    part.at([-0.12, 0.08, 0.01], [0, ON_BACK[1] + 0.3, 0], () => {
      hull(part, [
        { y: -0.03, hx: 0.17, hz: 0.17, cut: 0.05, tone: 0.65 },
        { y: 0.035, x: -0.03, hx: 0.12, hz: 0.11, cut: 0.04, tone: 1.1 },
      ])
    })
    part.use(matte(times(hoar, 0.6), 0.75, 1.4))
    hull(part, [
      { y: 0.04, x: 0.15, hx: 0.04, hz: 0.12, cut: 0.02 },
      { y: 0.3, x: 0.17, hx: 0.025, hz: 0.08, cut: 0.012 },
    ])
    // 목을 두른 서리 갈기
    for (const [turn, long] of [
      [1.5, 0.24],
      [2.1, 0.3],
      [2.8, 0.26],
      [3.6, 0.32],
      [4.2, 0.26],
      [4.8, 0.22],
    ]) {
      const [c, s] = [Math.cos(turn), Math.sin(turn)]
      part.use(matte(times(frost, 0.85), 0.8))
      part.spike([0.1 * c, -0.02, 0.13 * s], [(0.1 + long) * c, -0.18, (0.13 + long) * s], 0.06, 4)
    }
    part.use(matte(ice, 0.35))
    for (const z of [-0.09, 0.02, 0.1]) {
      part.spike([0.16, 0.2, z * 0.7], [0.34 - Math.abs(z), 0.19, z * 0.8], 0.032, 3)
    }
  },

  // ── 기중쇠 ──────────────────────────────────
  /** 도르래 뭉치. 물방울꼴 볼판 둘 사이가 비어 바퀴가 보인다. 왼 볼판은 깨져 덧댔다. 원점이 바퀴의 가운데다 */
  craneBlock({ part, colors, rng }: Workshop) {
    const { cast, blued } = colors.foes
    part.weather = grime({ soot: [-0.5, 0.3], rust: 0.6, wear: 0.5 })
    const [face, strap] = [matte(times(cast, 1.05), 0.75, 1.5), matte(times(blued, 0.8), 0.5, 1.5)]
    for (const side of [-1, 1]) {
      const z = 0.17 * side
      const isBroken = side < 0
      part.use(face)
      hull(part, [
        { y: -0.42, z, hx: 0.11, hz: 0.035, cut: 0.02, tone: 0.8 },
        { y: -0.14, z, x: isBroken ? 0.03 : 0, hx: 0.27, hz: 0.04, cut: 0.025 },
        { y: 0.12, z, x: isBroken ? 0.08 : 0, hx: isBroken ? 0.22 : 0.31, hz: 0.04, cut: 0.025 },
        { y: isBroken ? 0.26 : 0.38, z, x: isBroken ? 0.1 : 0, hx: 0.14, hz: 0.035, cut: 0.02 },
      ])
      // 볼판을 세로로 조인 띠와 굴대의 너트
      part.use(strap)
      plank(part, [0, -0.44, 0.23 * side], [0, 0.42, 0.22 * side], [0.055, 0.02], {
        twist: Math.PI / 2,
      })
      part.use(matte(times(colors.brass, 0.3), 0.6, 1.3))
      part.at([0, 0, 0.2 * side], [0, 0, (side * Math.PI) / 2], () => {
        vat(
          part,
          8,
          [
            { y: 0, rx: 0.13, rz: 0.13, finish: strap },
            { y: 0.05, rx: 0.11, rz: 0.11, finish: matte(times(colors.brass, 0.3), 0.6) },
            { y: 0.12, rx: 0.07, rz: 0.07, finish: matte(times(colors.brass, 0.38), 0.6) },
          ],
          rng,
        )
      })
      part.use(strap)
      for (const [x, y] of [
        [0.17, -0.12],
        [-0.17, -0.12],
        [0.18, 0.13],
      ]) {
        part.spike([x, y, 0.2 * side], [x, y, 0.26 * side], 0.035, 5, 1.3)
      }
    }
    // 덧댄 판
    part.use(matte(times(colors.foes.crust, 0.9), 0.9, 1.3))
    plank(part, [-0.26, -0.06, -0.215], [-0.06, 0.3, -0.22], [0.09, 0.018], { twist: Math.PI / 2 })
    // 위의 멍에와 아래의 돌림 고리
    part.use(strap)
    beam(part, [0, 0.38, -0.22], [0, 0.38, 0.22], 0.075)
    part.use(face)
    hull(part, [
      { y: -0.46, hx: 0.08, hz: 0.08, cut: 0.03, tone: 0.8 },
      { y: -0.4, hx: 0.12, hz: 0.2, cut: 0.05 },
      { y: -0.33, hx: 0.1, hz: 0.19, cut: 0.04 },
    ])
    // 바퀴를 타고 넘은 쇠줄. 뒤쪽 끝이 풀려 갈라졌다
    part.use(matte(times(cast, 0.5), 0.7))
    beam(part, [-0.4, 0.06, 0], [-0.44, -0.36, 0.02], 0.04, 0.036)
    for (const z of [-0.06, 0.0, 0.07]) {
      part.spike([-0.44, -0.33, 0.02], [-0.44 - 0.9 * Math.abs(z), -0.56, 0.02 + z], 0.028, 3)
    }
  },
  /** 도르래 바퀴. 굴대가 z이고 홈이 파였다. 감아 올린 만큼 돈다. 살 하나가 부러져 도는 것이 보인다 */
  craneWheel({ part, colors, rng }: Workshop) {
    const { cast, blued } = colors.foes
    part.weather = grime({ rust: 0.7, wear: 0.6 })
    const [lip, bed] = [matte(times(cast, 0.9), 0.55, 1.6), matte(times(blued, 0.4), 0.6)]
    part.at([0, 0, 0], [0, 0, Math.PI / 2], () => {
      vat(
        part,
        12,
        [
          { y: -0.1, rx: 0.37, rz: 0.37, finish: lip, tone: 1.2 },
          { y: -0.05, rx: 0.4, rz: 0.4, finish: bed },
          { y: 0, rx: 0.33, rz: 0.33, finish: bed, fine: true },
          { y: 0.05, rx: 0.4, rz: 0.4, finish: lip, tone: 1.2 },
          { y: 0.1, rx: 0.37, rz: 0.37, finish: lip },
        ],
        rng,
      )
    })
    // 테에 박힌 못과 이 빠진 자리
    part.use(matte(times(blued, 0.6), 0.6, 1.4))
    for (const turn of [0.3, 1.5, 2.6, 4.4]) {
      const [c, s] = [Math.cos(turn), Math.sin(turn)]
      plank(part, [0.3 * c, 0.3 * s, 0], [0.42 * c, 0.42 * s, 0], [0.09, 0.045], { taper: 0.8 })
    }
  },
  /** 큰 갈고리. 원점이 목이고 아래로 1.2 m, 앞으로 벌어진다. 굽이가 가장 굵고 끝은 갈려 밝다 */
  craneBill({ part, colors }: Workshop) {
    const { cast, blued } = colors.foes
    part.weather = grime({ soot: [-1.2, 0], rust: 0.7, wear: 0.6 })
    part.use(matte(times(cast, 0.95), 0.7, 1.6))
    bentBar(
      part,
      [
        [0, 0.1, 0.08],
        [-0.03, -0.14, 0.09],
        [-0.17, -0.34, 0.12],
        [-0.31, -0.56, 0.15],
        [-0.33, -0.78, 0.18],
        [-0.2, -0.99, 0.2],
        [0.04, -1.09, 0.2],
        [0.28, -1.04, 0.18],
        [0.47, -0.88, 0.145],
        [0.57, -0.68, 0.1],
        [0.6, -0.52, 0.07],
      ],
      0.72,
    )
    part.use(cut(colors))
    part.spike([0.6, -0.55, 0], [0.6, -0.24, 0], 0.085, 4, 1.3)
    part.spike([0.6, -0.62, 0], [0.8, -0.8, 0], 0.07, 4, 1.1)
    // 목의 너트, 등에 덧댄 띠, 걸림쇠와 그 용수철
    part.use(matte(times(blued, 0.8), 0.5, 1.5))
    hull(part, [
      { y: -0.1, hx: 0.13, hz: 0.13, cut: 0.05, tone: 0.9 },
      { y: 0.02, x: 0.0, hx: 0.13, hz: 0.13, cut: 0.05 },
    ])
    beam(part, [-0.5, -0.76, 0], [-0.34, -1.1, 0], 0.045, 0.045)
    beam(part, [-0.34, -1.1, 0], [-0.02, -1.29, 0], 0.045, 0.03)
    part.use(matte(times(colors.brass, 0.3), 0.6))
    plank(part, [-0.1, -0.26, 0], [0.5, -0.5, 0], [0.05, 0.03], { taper: 0.6 })
    // 걸렸던 것이 남긴 끊긴 사슬
    part.use(matte(times(cast, 0.6), 0.7, 1.4))
    links(part, [0.16, -0.9, 0.05], [0.2, -1.42, 0.1], 5, 0.05)
    part.use(crackOf(colors))
    for (const z of [-0.145, 0.145]) {
      beam(part, [-0.27, -0.88, z], [-0.06, -1.05, z * 1.04], 0.03, 0.045)
      beam(part, [-0.06, -1.05, z * 1.04], [0.24, -1.05, z * 0.94], 0.045, 0.015)
    }
  },
  /** 위로 선 사슬 네 고리. 원점이 밑이고 위로 0.9 m다. 맨 위의 것은 끊겨 벌어졌다 */
  craneLinks({ part, colors }: Workshop) {
    part.weather = grime({ rust: 0.7, wear: 0.4 })
    part.use(matte(times(colors.foes.cast, 0.8), 0.65, 1.5))
    for (let i = 0; i < 4; i++) {
      const low = i * 0.22
      const isSide = i % 2 === 1
      const at = (out: number, y: number): Point => (isSide ? [0, y, out] : [out, y, 0])
      const isTorn = i === 3
      if (part.detail === 'shell' && !isTorn) {
        plank(part, at(0, low - 0.05), at(0, low + 0.31), isSide ? [0.132, 0.036] : [0.036, 0.132])
        continue
      }
      // 여섯모로 이은 고리 하나
      const ring: readonly (readonly [number, number])[] = [
        [0, -0.02],
        [0.1, 0.05],
        [0.1, 0.21],
        [0, 0.28],
        [-0.1, 0.21],
        [-0.1, 0.05],
      ]
      for (let k = 0; k < (isTorn ? 3 : 6); k++) {
        const [a, b] = [ring[k], ring[(k + 1) % 6]]
        beam(part, at(a[0], low + a[1]), at(b[0], low + b[1]), 0.036)
      }
      if (isTorn) beam(part, at(-0.02, low), at(-0.15, low + 0.12), 0.036, 0.02)
    }
  },

  // ── 작은 바퀴 ─────────────────────────────────
  // 굴림바퀴에서 떨어져 나와 저 혼자 구르는 짐수레 바퀴다. 굴대가 z이고 반지름은 0.74 m다
  /** 이 빠진 테와 살. 물받이 널이 고르지 않고 한 조각은 부러진 널로 덧대 묶었다 */
  wheeletRim({ part, colors }: Workshop) {
    const { bark, crust: rusty } = colors.foes
    part.weather = grime({ soot: [-0.7, 0.7], rust: 0.5, wear: 0.4 })
    const [wood, tire] = [
      matte(times(colors.wood, 0.36), 0.9, 1.4),
      matte(times(rusty, 0.7), 0.7, 1.4),
    ]
    const [outer, inner, half] = [0.63, 0.49, 0.125]
    const count = 16
    const step = part.detail === 'full' ? 1 : 2
    const at = (r: number, i: number, z: number): Point => {
      const angle = (i / count) * 2 * Math.PI
      // 고르지 않게 닳았다
      const worn = r * (1 + 0.02 * Math.sin(3 * angle + 1))
      return [worn * Math.cos(angle), worn * Math.sin(angle), z]
    }
    // 부러져 나간 두 칸은 비운다
    for (let i = 0; i < count - 2; i += step) {
      const j = i + step
      const tone = 0.85 + 0.12 * ((i * 5) % 4)
      part.use(tire)
      part.face(
        [at(outer, i, half), at(outer, i, -half), at(outer, j, -half), at(outer, j, half)],
        tone,
      )
      part.use(wood)
      part.face(
        [at(inner, i, -half), at(inner, i, half), at(inner, j, half), at(inner, j, -half)],
        0.5,
      )
      part.face(
        [at(inner, i, half), at(outer, i, half), at(outer, j, half), at(inner, j, half)],
        tone,
      )
      part.face(
        [at(outer, i, -half), at(inner, i, -half), at(inner, j, -half), at(outer, j, -half)],
        tone,
      )
    }
    part.use(wood)
    const last = count - 2
    part.face(
      [at(outer, 0, half), at(inner, 0, half), at(inner, 0, -half), at(outer, 0, -half)],
      1.2,
    )
    part.face(
      [
        at(inner, last, half),
        at(outer, last, half),
        at(outer, last, -half),
        at(inner, last, -half),
      ],
      1.2,
    )
    // 빈 곳을 건너지른 널 둘과 묶은 쇠띠
    part.use(matte(times(bark, 1.6), 0.95, 1.3))
    for (const z of [-0.15, 0.15]) {
      plank(part, at(0.58, 13.3, z), at(0.57, 16.7, z), [0.03, 0.075], { twist: 0 })
    }
    part.use(tire)
    for (const i of [13.6, 16.4]) {
      plank(part, at(0.46, i, 0), at(0.67, i, 0), [0.19, 0.04])
    }
    // 물받이 널. 몇은 빠지고 몇은 부러졌다
    part.use(wood)
    for (const [i, far, wide] of [
      [0.9, 0.741, 0.17],
      [2.3, 0.735, 0.15],
      [3.6, 0.7, 0.17],
      [5.1, 0.741, 0.17],
      [6.4, 0.72, 0.12],
      [8.0, 0.741, 0.17],
      [9.5, 0.735, 0.16],
      [11.0, 0.741, 0.17],
      [12.3, 0.69, 0.13],
      [15.0, 0.735, 0.15],
    ]) {
      plank(part, at(0.54, i, 0), at(far, i + 0.12, 0), [wide, 0.028], { tone: 1.1 })
    }
    // 살 여섯. 하나는 부러져 토막만 남았다
    part.use(matte(times(colors.wood, 0.46), 0.9, 1.4))
    for (const [k, far] of [0.52, 0.52, 0.26, 0.52, 0.52, 0.52].entries()) {
      const i = (k + 0.35) * (count / 6)
      plank(part, at(0.1, i, 0), at(far, i + 0.1, 0.02), [0.055, 0.035], {
        taper: k === 2 ? 0.4 : 0.85,
      })
    }
  },
  /** 바퀴통. 가운데의 틈이 달아 있다. 축이 z다 */
  wheeletHub({ part, colors, rng }: Workshop) {
    const { slag, crust: rusty } = colors.foes
    part.weather = grime({ rust: 0.6, wear: 0.5 })
    const [iron, band] = [matte(times(slag, 0.9), 0.7, 1.5), matte(times(rusty, 0.8), 0.7)]
    part.at([0, 0, 0], [0, 0, Math.PI / 2], () => {
      vat(
        part,
        12,
        [
          { y: -0.32, rx: 0.045, rz: 0.045, finish: iron },
          { y: -0.2, rx: 0.06, rz: 0.06, finish: iron, tone: 1.2, fine: true },
          { y: -0.19, rx: 0.13, rz: 0.13, finish: band, fine: true },
          { y: -0.12, rx: 0.15, rz: 0.15, finish: crackOf(colors) },
          { y: -0.05, rx: 0.15, rz: 0.15, finish: iron, fine: true },
          { y: 0.05, rx: 0.15, rz: 0.15, finish: crackOf(colors), fine: true },
          { y: 0.12, rx: 0.15, rz: 0.15, finish: band },
          { y: 0.19, rx: 0.13, rz: 0.13, finish: iron, tone: 1.2 },
          { y: 0.2, rx: 0.06, rz: 0.06, finish: iron, fine: true },
          { y: 0.36, rx: 0.045, rz: 0.045, finish: iron },
        ],
        rng,
      )
    })
  },
  /** 굴대 두 끝에 매달려 끌리는 끊긴 사슬과 멍에 토막. 바퀴와 함께 돌지 않고 늘 아래로 처진다 */
  wheeletDrag({ part, colors }: Workshop) {
    const { slag } = colors.foes
    part.weather = grime({ soot: [-0.6, 0], rust: 0.6, wear: 0.4 })
    part.use(matte(times(slag, 0.9), 0.7, 1.5))
    beam(part, [0, 0.06, 0.28], [-0.02, -0.12, 0.3], 0.04, 0.03)
    beam(part, [0, 0.06, -0.25], [-0.02, -0.12, -0.27], 0.04, 0.03)
    links(part, [-0.02, -0.1, 0.3], [-0.1, -0.52, 0.33], 5, 0.045)
    links(part, [-0.02, -0.1, -0.27], [-0.05, -0.34, -0.29], 3, 0.045)
    part.use(matte(times(colors.wood, 0.4), 0.9, 1.4))
    plank(part, [-0.02, -0.3, -0.29], [-0.12, -0.58, -0.32], [0.06, 0.03], { taper: 0.6 })
  },

  // ── 네 종에 붙는 지역의 조각 ─────────────────────────
  // 원점이 몸에 붙는 자리이고 +y가 밖이다. 크기 0.4 m 안쪽을 종마다 늘이고 돌려 쓴다
  /** 못골: 이끼 덩이와 축 늘어진 물풀 */
  localMoss({ part, colors, rng }: Workshop) {
    const { moss, reed } = colors.foes
    part.weather = grime({ soot: [-0.2, 0.1], rust: 0.15, wear: 0 })
    const soft = matte(times(moss, 0.9), 0.95)
    vat(
      part,
      7,
      [
        { y: -0.06, rx: 0.2, rz: 0.24, finish: soft },
        { y: 0.05, rx: 0.19, rz: 0.22, finish: soft, tone: 1.15 },
        { y: 0.12, rx: 0.08, rz: 0.1, finish: soft, tone: 1.2 },
      ],
      rng,
    )
    reeds(part, times(moss, 0.75), [
      [[-0.1, 0.04, 0.14], [-0.42, -0.16, 0.3], 0.05],
      [[-0.12, 0.04, -0.02], [-0.5, -0.12, -0.06], 0.055],
      [[-0.08, 0.04, -0.15], [-0.36, -0.18, -0.32], 0.05],
    ])
    reeds(part, times(reed, 1.8), [
      [[0.02, 0.08, 0.05], [-0.06, 0.42, 0.12], 0.024],
      [[-0.02, 0.08, -0.05], [-0.16, 0.36, -0.12], 0.024],
    ])
  },
  /** 숯막 숲: 박힌 채 그을린 가지와 위에 쌓인 흰 재 */
  localChar({ part, colors, rng }: Workshop) {
    const { char, ash, bark } = colors.foes
    part.weather = grime({ soot: [-0.1, 0.3], rust: 0.1, wear: 0 })
    vat(
      part,
      7,
      [
        { y: -0.06, rx: 0.19, rz: 0.22, finish: matte(times(char, 1.6), 0.9) },
        { y: 0.04, rx: 0.18, rz: 0.2, finish: matte(times(ash, 1.05), 0.98), tone: 1.2 },
        { y: 0.09, rx: 0.09, rz: 0.1, finish: matte(ash, 0.98), tone: 1.3 },
      ],
      rng,
    )
    part.use(matte(times(bark, 0.9), 0.95))
    for (const [x, z, long] of [
      [-0.06, 0.1, 0.44],
      [-0.1, -0.08, 0.36],
      [0.06, 0.0, 0.26],
    ]) {
      part.spike([x, 0, z], [x * 3.4, long, z * 2.6], 0.06, 4)
    }
  },
  /** 찌끼벌: 녹슨 쇠판과 거기서 흘러내린 기름 */
  localRust({ part, colors }: Workshop) {
    const { crust: rusty, oil } = colors.foes
    part.weather = grime({ soot: [-0.2, 0.05], rust: 0.4, wear: 0.3 })
    part.use(matte(rusty, 0.9, 1.3))
    part.at([-0.02, 0.04, 0.02], [0.4, -0.3, 0.12], () => {
      hull(part, [
        { y: -0.03, hx: 0.2, hz: 0.25, cut: 0.04 },
        { y: 0.05, hx: 0.17, hz: 0.22, cut: 0.04 },
      ])
    })
    part.at([-0.12, 0.1, -0.1], [-0.3, -0.5, -0.2], () => {
      hull(part, [
        { y: -0.03, hx: 0.14, hz: 0.13, cut: 0.05, tone: 1.3 },
        { y: 0.04, hx: 0.12, hz: 0.11, cut: 0.05 },
      ])
    })
    part.use({ color: times(oil, 1.2), rough: 0.24 })
    for (const [z, long] of [
      [0.14, 0.4],
      [-0.02, 0.5],
      [-0.18, 0.32],
    ]) {
      part.spike([-0.1, 0.07, z], [-0.1 - long, -0.12, z * 1.3], 0.065, 4)
    }
  },
  /** 식은 능선: 서리 덮개와 뾰족한 고드름 */
  localRime({ part, colors, rng }: Workshop) {
    const { ice, frost } = colors.foes
    part.weather = grime({ soot: [-0.2, -0.05], rust: 0.1, wear: 0 })
    vat(
      part,
      7,
      [
        { y: -0.06, rx: 0.2, rz: 0.24, finish: matte(frost, 0.8) },
        { y: 0.05, rx: 0.17, rz: 0.2, finish: matte(ice, 0.85), tone: 1.1 },
        { y: 0.1, rx: 0.07, rz: 0.09, finish: matte(ice, 0.85), tone: 1.1 },
      ],
      rng,
    )
    part.use(matte(ice, 0.35))
    for (const [x, z, long] of [
      [-0.05, 0.02, 0.48],
      [-0.09, 0.13, 0.34],
      [-0.07, -0.13, 0.38],
      [0.08, -0.03, 0.26],
    ]) {
      part.spike([x, 0, z], [x * 2.8, long, z * 2.2], 0.06, 4)
    }
  },
  /** 대주조당: 떼어 내지 않은 거푸집의 모서리와 탕구 */
  localMold({ part, colors }: Workshop) {
    const { cast } = colors.foes
    part.weather = grime({ soot: [-0.1, 0.25], rust: 0.45, wear: 0.5 })
    part.use(matte(times(cast, 1.2), 0.75, 1.5))
    hull(part, [
      { y: -0.05, hx: 0.21, hz: 0.26, cut: 0.02 },
      { y: 0.05, hx: 0.21, hz: 0.26, cut: 0.02 },
    ])
    part.use(matte(times(cast, 0.75), 0.7, 1.6))
    beam(part, [-0.17, 0.02, -0.24], [-0.17, 0.02, 0.24], 0.07)
    beam(part, [-0.14, 0.04, 0.2], [0.18, 0.04, 0.2], 0.06)
    hull(part, [
      { y: 0.0, x: 0.03, z: -0.06, hx: 0.07, hz: 0.07, cut: 0.02 },
      { y: 0.28, x: -0.02, z: -0.06, hx: 0.09, hz: 0.09, cut: 0.02 },
    ])
  },
  /** 가라앉은 거리: 굳은 그을음 더미와 부러진 굴뚝 토막 */
  localSoot({ part, colors, rng }: Workshop) {
    const { slag, clay, char } = colors.foes
    part.weather = grime({ soot: [-0.1, 0.35], rust: 0.2, wear: 0.1 })
    const cake = matte(times(slag, 0.7), 0.95)
    vat(
      part,
      7,
      [
        { y: -0.06, rx: 0.21, rz: 0.24, finish: cake },
        { y: 0.05, rx: 0.17, rz: 0.2, finish: matte(times(char, 1.8), 0.95) },
        { y: 0.13, rx: 0.08, rz: 0.1, finish: cake },
      ],
      rng,
    )
    part.at([-0.04, 0.06, 0.04], [0.5, -0.45, 0.2], () => {
      const brick = matte(times(clay, 1.1), 0.95)
      vat(
        part,
        6,
        [
          { y: 0, rx: 0.08, rz: 0.08, finish: brick },
          { y: 0.26, rx: 0.08, rz: 0.08, finish: brick, tone: 1.2 },
          { y: 0.26, rx: 0.11, rz: 0.11, finish: brick, tone: 1.3 },
          { y: 0.34, rx: 0.11, rz: 0.11, finish: matte(times(char, 0.5), 0.95) },
        ],
        rng,
      )
    })
  },
}
