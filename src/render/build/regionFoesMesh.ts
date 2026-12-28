// 지역마다의 새 적 열 종과, 비틀쇠에 붙는 지역의 조각(04의 10.7절). 위에서 내려다봐 저마다 다른 도형으로 읽힌다:
// 진흙뜀이는 납작한 원, 갈고리꾼은 갓과 긴 줄, 숯개는 불빛 줄이 선 긴 막대, 장작꾼은 가로로 누운 더미,
// 찌끼게는 옆으로 누운 타원, 쇳물뱉이는 그을린 공과 나팔, 서리방울은 떠 있는 흰 종, 바람연은 세모, 거푸집 병사는 네모,
// 큰메꾼은 큰 덩치와 메다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { hull } from './delveFoesMesh.ts'
import { CRACK_WIDTH, crackOf, crust, cut, scorched, TINTED, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder, Weather } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

type Rgb = readonly [r: number, g: number, b: number]

/** 새 적의 겉칠. 값은 materials/palette.ts가 준다 */
export interface FoePaints {
  mud: Rgb
  moss: Rgb
  reed: Rgb
  hat: Rgb
  char: Rgb
  log: Rgb
  bark: Rgb
  crab: Rgb
  copper: Rgb
  patina: Rgb
  frost: Rgb
  ice: Rgb
  sail: Rgb
  dye: Rgb
  cast: Rgb
  blued: Rgb
  /** 가라앉은 거리: 그을은 외투, 도가니 흙, 어두운 종의 청동, 묻은 재, 굳은 쇳물 */
  coat: Rgb
  clay: Rgb
  bronze: Rgb
  ash: Rgb
  slag: Rgb
  /** 지역에 하나씩 사는 다섯 종: 거머리의 기름과 찌꺼기, 고드름등의 언 가죽, 벌의 녹 */
  oil: Rgb
  sludge: Rgb
  hoar: Rgb
  crust: Rgb
}

export interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

interface Loop {
  y: number
  x?: number
  z?: number
  rx: number
  rz: number
  finish: Finish
  tone?: number
  /** 성긴 껍데기에서는 건너뛴다 */
  fine?: boolean
}

export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
const ramp = (low: number, high: number, v: number): number => {
  const t = Math.min(Math.max((v - low) / (high - low), 0), 1)
  return t * t * (3 - 2 * t)
}
/** 자리로만 정해지는 부드러운 얼룩 0~1. 이웃한 면이 같은 꼭짓점에서 같은 값을 갖는다 */
function blot([x, y, z]: Point, scale: number, seed: number): number {
  const p = [x * scale + seed * 17.3, y * scale + seed * 5.1, z * scale - seed * 9.7]
  const [i, f] = [p.map(Math.floor), p.map((v) => ramp(0, 1, v - Math.floor(v)))]
  const corner = (k: number) => {
    const [a, b, c] = [i[0] + (k & 1), i[1] + ((k >> 1) & 1), i[2] + (k >> 2)]
    const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453
    return v - Math.floor(v)
  }
  let sum = 0
  for (let k = 0; k < 8; k++) {
    const weight = (n: number, on: number) => (on ? f[n] : 1 - f[n])
    sum += corner(k) * weight(0, k & 1) * weight(1, (k >> 1) & 1) * weight(2, k >> 2)
  }
  return sum
}
const SOOT: Rgb = [0.016, 0.015, 0.016]
const RUST: Rgb = [0.1, 0.047, 0.026]
const WORN: Rgb = [0.25, 0.25, 0.25]
interface Grime {
  /** 그을음이 짙은 끝과 옅은 끝. 파트의 `axis`(0 x, 1 y) 자리다 */
  soot?: readonly [dark: number, clear: number]
  axis?: 0 | 1
  /** 녹이 번진 몫 0~1 */
  rust?: number
  /** 모서리가 닳아 쇠가 드러난 몫 0~1 */
  wear?: number
  /** 얼룩으로만 앉는 다른 색 */
  patch?: { color: Rgb; share: number }
}
/** 그을음, 녹, 닳은 모서리를 겹친 때(04의 10.7절). 한 덩이가 한 색으로 보이지 않게 한다 */
export function grime(options: Grime): Weather {
  const { soot = [-0.4, 0.4], axis = 1, rust = 0.5, wear = 0.3, patch } = options
  return (at, finish, isEdge) => {
    let color = finish.color as Rgb
    color = mix(color, RUST, rust * ramp(0.45, 0.75, blot(at, 7, 1)))
    if (patch) {
      const edge = 1 - patch.share
      color = mix(color, patch.color, ramp(edge - 0.06, edge + 0.06, blot(at, 5, 2)))
    }
    if (isEdge) color = mix(color, WORN, wear * ramp(0.5, 0.8, blot(at, 11, 3)))
    const low = ramp(soot[1], soot[0], at[axis])
    color = mix(color, SOOT, 0.72 * low * (0.6 + 0.5 * blot(at, 6, 4)))
    const tone = (0.62 + 0.62 * blot(at, 9, 5)) * (isEdge ? 1.1 : 0.84)
    return { color, tone }
  }
}

const mottle = (rng: RngState) => Array.from({ length: 11 }, () => 0.72 + 0.5 * nextFloat(rng))
export const matte = (color: Rgb, rough = 0.85, edge?: number): Finish => ({ color, rough, edge })

/** 타원의 고리를 아래에서 위로 이은 그릇. 네 방향의 끝점은 변의 수가 줄어도 그대로다 */
export function vat(part: PartBuilder, full: number, loops: readonly Loop[], rng: RngState): void {
  const tones = mottle(rng)
  const sides = part.detail === 'full' ? full : Math.max(full - 4, full > 8 ? 8 : 4)
  const shown = part.detail === 'shell' ? loops.filter(({ fine }) => !fine) : loops
  const at = ({ y, x = 0, z = 0, rx, rz }: Loop, i: number): Point => {
    const angle = (i / sides) * 2 * Math.PI
    return [x + rx * Math.cos(angle), y, z + rz * Math.sin(angle)]
  }
  const cap = (loop: Loop, isTop: boolean) => {
    const points = Array.from({ length: sides }, (_, i) => at(loop, i))
    part.use(loop.finish).face(isTop ? points.reverse() : points, isTop ? 1 : 0.6)
  }
  cap(shown[0], false)
  for (let k = 0; k + 1 < shown.length; k++) {
    const [a, b] = [shown[k], shown[k + 1]]
    part.use(a.finish)
    for (let i = 0; i < sides; i++) {
      const tone = (a.tone ?? 1) * tones[(i * 5 + k * 3) % tones.length]
      part.face([at(a, i), at(b, i), at(b, i + 1), at(a, i + 1)], tone)
    }
  }
  cap(shown[shown.length - 1], true)
}

/** 두 점을 잇는 네모난 막대. 가는 것은 모서리를 깎지 않아 삼각형이 열둘이다 */
export function beam(
  part: PartBuilder,
  from: Point,
  to: Point,
  r0: number,
  r1 = r0,
  tone = 1,
): void {
  const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  const flat = Math.hypot(dx, dz)
  const long = Math.hypot(flat, dy)
  part.at(from, [Math.atan2(dz, dx), Math.atan2(flat, dy), 0], () => {
    if (Math.max(r0, r1) > 0.075) {
      hull(
        part,
        [
          { y: 0, hx: r0, hz: r0, cut: 0.3 * r0 },
          { y: long, hx: r1, hz: r1, cut: 0.3 * r1 },
        ],
        tone,
      )
      return
    }
    const loop = (y: number, r: number): Point[] => [
      [r, y, -r],
      [r, y, r],
      [-r, y, r],
      [-r, y, -r],
    ]
    const [low, high] = [loop(0, r0), loop(long, r1)]
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      part.face([low[i], high[i], high[j], low[j]], tone * (i % 2 ? 1 : 1.12))
    }
    part.face([...high].reverse(), tone)
    part.face(low, tone * 0.8)
  })
}
/** 얇은 세모꼴 돛. 앞뒤를 모두 덮는다. 점은 위에서 볼 때 앞, 오른쪽, 뒤의 차례다 */
function sheet(part: PartBuilder, corners: readonly Point[], thick: number, tone = 1): void {
  const points = [...corners].reverse()
  const [top, low] = [thick, -thick].map((d) => points.map(([x, y, z]): Point => [x, y + d, z]))
  part.face(top, tone)
  part.face([...low].reverse(), tone * 0.7)
  points.forEach((_, i) => {
    const j = (i + 1) % points.length
    part.face([low[i], low[j], top[j], top[i]], tone * 1.25)
  })
}
export const isFull = (part: PartBuilder) => part.detail === 'full'

export const REGION_FOE_SHAPES = {
  // ── 함께 쓰는 마디 ─────────────────────────────
  /** 팔다리의 마디. 관절에서 −y로 1 m다. 색은 적마다 다르다 */
  foeLimb({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -1, x: 0.01, hx: 0.05, hz: 0.05, cut: 0.018, tone: 0.75 },
      { y: -0.5, hx: 0.085, hz: 0.08, cut: 0.03 },
      { y: 0.05, hx: 0.065, hz: 0.065, cut: 0.02 },
    ])
  },
  /** 발과 주먹. 관절 아래 0.1 m가 바닥이다 */
  foeFoot({ part }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -0.1, x: 0.07, hx: 0.17, hz: 0.1, cut: 0.05, tone: 0.8 },
      { y: 0.06, x: 0.01, hx: 0.08, hz: 0.07, cut: 0.03 },
    ])
  },

  // ── 진흙뜀이 ─────────────────────────────────
  /** 바닥에 붙은 두꺼비 꼴. 등에 이끼가 앉고 볼록한 쇠못 눈이 둘이다 */
  hopperBody({ part, colors, rng }: Workshop) {
    part.weather = grime({
      soot: [-0.2, 0.14],
      rust: 0.25,
      wear: 0,
      patch: { color: colors.foes.moss, share: 0.36 },
    })
    const { mud, moss } = colors.foes
    const [wet, back] = [matte(times(mud, 0.85), 0.8), matte(times(mud, 1.2), 0.9)]
    vat(
      part,
      12,
      [
        { y: -0.2, x: -0.02, rx: 0.36, rz: 0.4, finish: wet, tone: 0.6 },
        { y: -0.08, x: 0.02, rx: 0.52, rz: 0.56, finish: wet },
        { y: 0.06, x: 0.03, rx: 0.55, rz: 0.58, finish: back },
        { y: 0.2, x: -0.03, rx: 0.44, rz: 0.47, finish: matte(times(mud, 1.1), 0.95), fine: true },
        { y: 0.32, x: -0.08, rx: 0.27, rz: 0.3, finish: matte(mix(mud, moss, 0.6), 0.95) },
        { y: 0.38, x: -0.1, rx: 0.1, rz: 0.12, finish: back },
      ],
      rng,
    )
    if (isFull(part)) {
      // 넓게 찢어진 입과 등의 녹 혹
      part.use(matte(times(mud, 0.12), 0.5))
      for (const z of [-0.2, 0.2]) {
        part.at([0.46, 0.0, z * 0.9], [z * 2.2, 0, 0], () => {
          hull(part, [
            { y: -0.025, hx: 0.05, hz: 0.2, cut: 0.01 },
            { y: 0.025, hx: 0.05, hz: 0.2, cut: 0.01 },
          ])
        })
      }
      part.use(matte(times(RUST, 1.2), 0.9))
      for (const [x, y, z] of [
        [-0.3, 0.2, 0.26],
        [-0.34, 0.2, -0.2],
        [0.02, 0.24, 0.22],
        [0.0, 0.26, -0.24],
        [-0.2, 0.32, 0.02],
      ]) {
        part.spike([x, y, z], [x * 1.1, Math.min(y + 0.13, 0.4), z * 1.1], 0.08, 4)
      }
    }
    for (const z of [-0.24, 0.24]) {
      part.use(back)
      beam(part, [0.24, 0.12, z], [0.3, 0.38, z * 1.1], 0.11, 0.1)
      part.use(matte(times(colors.brass, 0.7), 0.5))
      beam(part, [0.32, 0.31, z * 1.12], [0.42, 0.32, z * 1.2], 0.07, 0.05, 1.5)
    }
  },

  // ── 갈고리꾼 ─────────────────────────────────
  /** 어깨에서 정강이까지 곧게 떨어지는 갈대 도롱이 */
  gafferCoat({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.75, 0.2], rust: 0.3, wear: 0 })
    const { reed } = colors.foes
    vat(
      part,
      8,
      [
        { y: -0.72, rx: 0.2, rz: 0.25, finish: matte(times(reed, 0.5)) },
        { y: -0.2, rx: 0.15, rz: 0.18, finish: matte(times(reed, 0.8)) },
        { y: 0.3, rx: 0.14, rz: 0.22, finish: matte(reed) },
        { y: 0.48, rx: 0.08, rz: 0.1, finish: matte(reed) },
      ],
      rng,
    )
    if (part.detail === 'shell') return
    part.use(matte(times(reed, 1.2)))
    part.curtain(rng, {
      ...{ y: 0.42, rx: 0.13, rz: 0.2, teeth: 7, drop: [0.3, 0.5], out: 0.05, gap: 0.6 },
    })
  },
  /** 넓은 삿갓과 그 밑의 어두운 얼굴. 위에서는 밝은 원으로 보인다 */
  gafferHat({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.0, 0.1], rust: 0.45, wear: 0 })
    const { hat } = colors.foes
    const straw = matte(hat, 0.9)
    const dark = matte(times(hat, 0.25), 0.9)
    vat(
      part,
      12,
      [
        { y: -0.12, x: 0.02, rx: 0.07, rz: 0.07, finish: matte([0.02, 0.022, 0.025], 0.6) },
        { y: 0.06, x: 0.03, rx: 0.1, rz: 0.1, finish: matte([0.02, 0.022, 0.025], 0.6) },
        { y: 0.07, rx: 0.44, rz: 0.44, finish: dark },
        { y: 0.1, rx: 0.44, rz: 0.44, finish: straw },
        { y: 0.17, rx: 0.3, rz: 0.3, finish: dark, tone: 2.4, fine: true },
        { y: 0.19, rx: 0.26, rz: 0.26, finish: straw, tone: 1.1, fine: true },
        { y: 0.34, rx: 0.03, rz: 0.03, finish: dark },
      ],
      rng,
    )
  },
  /** 갈고리 장대. 쥔 자리에서 +y로 2.3, −y로 0.9 m다 */
  gaffPole({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.9, 0.4] })
    part.use(matte(times(colors.wood, 0.9), 0.8, 1.4))
    hull(part, [
      { y: -0.9, hx: 0.028, hz: 0.028, cut: 0.01 },
      { y: 1.95, hx: 0.026, hz: 0.026, cut: 0.01 },
    ])
    part.use(cut(colors))
    beam(part, [0, 1.9, 0], [0, 2.3, 0], 0.045, 0.012, 1.3)
    beam(part, [0, 1.98, 0], [0.2, 2.08, 0], 0.04, 0.034, 1.3)
    beam(part, [0.19, 2.09, 0], [0.24, 1.82, 0], 0.034, 0.01, 1.3)
  },

  // ── 숯개 ────────────────────────────────────
  // 등뼈가 누운 몸이라 +y가 앞, −x가 등이다
  /** 좁고 깊은 가슴. 등을 따라 불씨가 비치는 쐐기가 줄지어 섰다 */
  houndFore({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.2, -0.1], axis: 0, rust: 0.35 })
    const black = matte(times(colors.foes.char, 1.5), 0.85, 1.6)
    vat(
      part,
      8,
      [
        { y: -0.12, x: 0.0, rx: 0.13, rz: 0.12, finish: black, tone: 0.8 },
        { y: 0.12, x: 0.03, rx: 0.2, rz: 0.16, finish: black },
        { y: 0.34, x: 0.03, rx: 0.21, rz: 0.17, finish: black, tone: 1.3 },
        { y: 0.5, x: -0.02, rx: 0.11, rz: 0.1, finish: black },
      ],
      rng,
    )
    part.use(crackOf(colors))
    for (const [y, tall] of [
      [-0.02, 0.17],
      [0.18, 0.22],
      [0.38, 0.2],
    ]) {
      part.spike([-0.12, y, 0], [-0.16 - tall, y - 0.12, 0], 0.08, 4)
    }
  },
  houndRear({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.2, -0.1], axis: 0, rust: 0.35 })
    const black = matte(times(colors.foes.char, 1.5), 0.85, 1.6)
    vat(
      part,
      8,
      [
        { y: -0.2, x: 0.02, rx: 0.08, rz: 0.08, finish: black },
        { y: -0.04, x: 0.01, rx: 0.15, rz: 0.15, finish: black, tone: 1.2 },
        { y: 0.3, x: -0.01, rx: 0.12, rz: 0.11, finish: black },
      ],
      rng,
    )
    part.use(crackOf(colors))
    part.spike([-0.1, 0.0, 0], [-0.28, -0.12, 0], 0.07, 4)
    part.spike([-0.09, 0.2, 0], [-0.26, 0.08, 0], 0.07, 4)
  },
  /** 길게 나온 주둥이와 누운 귀. 원점에서 +y로 뻗는다 */
  houndHead({ part, colors }: Workshop) {
    part.weather = grime({ soot: [0.2, -0.05], axis: 0, rust: 0.3 })
    const { char } = colors.foes
    part.use(matte(times(char, 1.5), 0.7, 1.6))
    beam(part, [0, -0.08, 0], [0.02, 0.2, 0], 0.09, 0.11)
    beam(part, [-0.01, 0.16, 0], [0.03, 0.5, 0], 0.085, 0.05)
    part.use(matte(char, 0.7, 1.6))
    beam(part, [0.09, 0.14, 0], [0.16, 0.42, 0], 0.05, 0.03)
    for (const z of [-0.09, 0.09]) part.spike([-0.07, 0.1, z], [-0.2, -0.16, z * 1.9], 0.055, 3)
    part.use(crackOf(colors))
    for (const z of [-0.075, 0.075]) part.spike([-0.05, 0.2, z], [-0.1, 0.27, z * 1.5], 0.035, 3)
  },
  /** 끝이 타는 가는 꼬리 */
  houndTail({ part, colors }: Workshop) {
    part.weather = grime({ rust: 0.3 })
    part.use(matte(times(colors.foes.char, 1.5), 0.85, 1.6))
    beam(part, [-0.12, 0.02, 0], [-0.4, 0.16, 0], 0.045, 0.035)
    part.use(crackOf(colors))
    part.spike([-0.38, 0.15, 0], [-0.66, 0.38, 0], 0.05, 4)
  },

  // ── 장작꾼 ──────────────────────────────────
  /** 떡 벌어진 상체와 두건 쓴 머리, 가슴을 가로지른 멜빵 */
  loggerBody({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.2, 0.4], rust: 0.3, wear: 0.1 })
    const { bark, char } = colors.foes
    vat(
      part,
      8,
      [
        { y: -0.14, rx: 0.2, rz: 0.26, finish: matte(times(bark, 0.6)) },
        { y: 0.14, x: 0.02, rx: 0.27, rz: 0.4, finish: matte(bark) },
        { y: 0.4, x: 0.02, rx: 0.25, rz: 0.44, finish: matte(times(bark, 1.2)) },
        { y: 0.56, x: 0.06, rx: 0.14, rz: 0.2, finish: matte(times(bark, 1.2)) },
      ],
      rng,
    )
    part.use(matte(times(char, 2.2), 0.9))
    beam(part, [0.12, 0.44, 0], [0.2, 0.76, 0], 0.15, 0.1)
    if (!isFull(part)) return
    part.use(matte(times(colors.leather, 1.2), 0.8))
    for (const z of [-0.22, 0.22]) beam(part, [0.24, 0.0, z * 0.6], [0.2, 0.5, z], 0.05)
  },
  /** 등에 가로로 쌓은 장작. 밝게 팬 끝이 양옆으로 나온다. 원점이 바닥의 앞이다 */
  logPack({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.45], rust: 0.35, wear: 0 })
    const { log, bark } = colors.foes
    const [end, skin] = [matte(log, 0.9), matte(times(bark, 1.6), 0.95)]
    const logs = [
      [-0.12, 0.12, 0.7, 0.12],
      [-0.36, 0.12, 0.66, 0.125],
      [-0.12, 0.35, 0.62, 0.12],
      [-0.36, 0.35, 0.72, 0.12],
      [-0.22, 0.57, 0.66, 0.125],
    ]
    for (const [x, y, half, r] of logs) {
      const sides = part.detail === 'full' ? 8 : 4
      const spot = (i: number, z: number): Point => {
        const angle = (i / sides) * 2 * Math.PI
        return [x + r * Math.cos(angle), y + r * Math.sin(angle), z]
      }
      for (let i = 0; i < sides; i++) {
        // 쪼갠 장작이라 한 면씩 밝은 속살이 보인다
        part.use(i % 4 === 1 ? end : skin)
        part.face([spot(i, half), spot(i, -half), spot(i + 1, -half), spot(i + 1, half)])
      }
      const face = Array.from({ length: sides }, (_, i) => i)
      part.use(end)
      part.face(
        face.map((i) => spot(i, half)),
        1.2,
      )
      part.face(
        face.reverse().map((i) => spot(i, -half)),
        1.2,
      )
    }
    part.use(matte(times(colors.leather, 0.6), 0.9))
    for (const z of [-0.36, 0.36]) {
      beam(part, [-0.02, 0.02, z], [-0.08, 0.66, z], 0.035)
      if (isFull(part)) beam(part, [-0.08, 0.655, z], [-0.46, 0.5, z], 0.035)
    }
  },
  /** 손에 든 장작. 가운데가 원점이고 z로 누웠다. 한쪽 끝이 탄다 */
  logHeld({ part, colors }: Workshop) {
    part.weather = grime({ rust: 0.3, wear: 0 })
    const { log, bark } = colors.foes
    part.use(matte(times(bark, 1.6), 0.95))
    beam(part, [0, 0, -0.34], [0, 0, 0.16], 0.09)
    part.use(matte(log, 0.9))
    beam(part, [0, 0, -0.37], [0, 0, -0.33], 0.085)
    part.use(crackOf(colors))
    beam(part, [0, 0, 0.15], [0, 0, 0.4], 0.095, 0.05)
  },

  // ── 찌끼게 ──────────────────────────────────
  /** 옆으로 넓은 납작한 껍데기. 층층이 굳은 찌끼라 턱이 졌고 틈이 벌겋다 */
  crabShell({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.2], rust: 0.7, wear: 0.35 })
    const { crab } = colors.foes
    const [low, top] = [matte(times(crab, 0.6), 0.9), matte(crab, 0.92)]
    const hot = crackOf(colors)
    vat(
      part,
      12,
      [
        { y: -0.16, rx: 0.3, rz: 0.5, finish: low, tone: 0.5 },
        { y: -0.02, rx: 0.42, rz: 0.72, finish: hot },
        { y: 0.03, rx: 0.42, rz: 0.72, finish: low, tone: 0.6, fine: true },
        { y: 0.05, rx: 0.5, rz: 0.82, finish: top },
        { y: 0.15, x: -0.02, rx: 0.42, rz: 0.7, finish: low, tone: 1.4, fine: true },
        { y: 0.17, x: -0.02, rx: 0.36, rz: 0.6, finish: top, tone: 1.15 },
        { y: 0.28, x: -0.05, rx: 0.2, rz: 0.36, finish: top, tone: 0.9 },
        { y: 0.32, x: -0.06, rx: 0.08, rz: 0.15, finish: top },
      ],
      rng,
    )
    part.use(top)
    for (const z of [-0.12, 0.12]) {
      part.use(low)
      beam(part, [0.36, 0.08, z], [0.5, 0.26, z * 1.3], 0.035, 0.03)
      part.use(hot)
      beam(part, [0.49, 0.25, z * 1.3], [0.53, 0.32, z * 1.32], 0.05, 0.04)
    }
    if (!isFull(part)) return
    // 등딱지 금 사이로 쇳물이 비친다
    part.use(hot)
    for (const path of [
      [
        [0.42, 1, -0.3],
        [0.16, 1, -0.2],
        [0.04, 1, -0.32],
        [-0.3, 1, -0.24],
      ],
      [
        [0.04, 1, -0.32],
        [0.06, 1, -0.52],
        [-0.04, 1, -0.74],
      ],
      [
        [0.4, 1, 0.34],
        [0.12, 1, 0.28],
        [0.0, 1, 0.44],
        [0.05, 1, 0.72],
      ],
    ]) {
      part.crack(path.map(toPoint), [0, -1, 0], 0.036, rng)
    }
    part.use(top)
    for (const z of [-0.62, -0.32, -0.02, 0.28, 0.6]) {
      part.spike([-0.24, 0.1, z], [-0.5, 0.24, z * 1.15], 0.08, 4)
    }
  },
  /** 한쪽의 다리 셋. +z로 뻗는다. 반대쪽은 돌려 쓴다 */
  crabLegs({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.35, 0.1], rust: 0.5 })
    part.use(matte(times(colors.foes.crab, 0.8), 0.9, 1.4))
    for (const turn of [-0.55, 0, 0.55]) {
      part.at([0, 0, 0], [turn, 0, 0], () => {
        beam(part, [0, 0, 0.36], [0, 0.18, 0.8], 0.05, 0.05)
        beam(part, [0, 0.18, 0.79], [0, -0.33, 1.02], 0.045, 0.015)
      })
    }
  },
  /** 큰 집게. 손목에서 −y로 벌어진다 */
  crabClaw({ part, colors }: Workshop) {
    part.weather = grime({ soot: [0.1, -0.45], rust: 0.7, wear: 0.5 })
    const { crab } = colors.foes
    part.use(matte(times(crab, 1.15), 0.9, 1.4))
    hull(part, [
      { y: -0.3, hx: 0.12, hz: 0.2, cut: 0.04 },
      { y: -0.1, hx: 0.13, hz: 0.18, cut: 0.05 },
      { y: 0.06, hx: 0.06, hz: 0.07, cut: 0.03 },
    ])
    part.use(matte(times(crab, 1.5), 0.85, 1.4))
    beam(part, [0, -0.27, 0.12], [0, -0.68, 0.05], 0.09, 0.025)
    beam(part, [0, -0.27, -0.13], [0, -0.54, -0.1], 0.06, 0.02)
  },

  // ── 쇳물뱉이 ─────────────────────────────────
  /** 두드려 편 구리 배. 이음띠 둘에 푸른 녹이 앉고 배 앞의 화구가 벌겋다 */
  spewBelly({ part, colors, rng }: Workshop) {
    part.weather = grime({
      soot: [-0.4, 0.3],
      rust: 0.45,
      patch: { color: colors.foes.patina, share: 0.27 },
    })
    const { copper } = colors.foes
    const skin = matte(copper, 0.8)
    vat(
      part,
      12,
      [
        { y: -0.42, rx: 0.2, rz: 0.2, finish: matte(times(copper, 0.3), 0.6) },
        { y: -0.26, x: 0.03, rx: 0.42, rz: 0.42, finish: skin, tone: 0.7 },
        { y: -0.04, x: 0.06, rx: 0.54, rz: 0.52, finish: crackOf(colors) },
        { y: 0.0, x: 0.06, rx: 0.54, rz: 0.52, finish: skin },
        { y: 0.24, x: 0.02, rx: 0.44, rz: 0.43, finish: skin, tone: 1.15 },
        { y: 0.4, x: -0.02, rx: 0.26, rz: 0.26, finish: skin, tone: 0.5 },
        { y: 0.46, x: -0.02, rx: 0.24, rz: 0.24, finish: skin },
      ],
      rng,
    )
    part.use(crackOf(colors))
    beam(part, [0.5, 0.0, 0], [0.63, 0.0, 0], 0.15, 0.12)
    part.use(matte(times(copper, 0.35), 0.5))
    for (const z of [-0.08, 0, 0.08]) {
      if (isFull(part)) beam(part, [0.618, -0.14, z], [0.618, 0.14, z], 0.02)
    }
  },
  /** 앞으로 휜 목과 나팔 주둥이. 원점이 목 밑이다 */
  spewNeck({ part, colors, rng }: Workshop) {
    part.weather = grime({
      soot: [0.62, 0.2],
      rust: 0.4,
      patch: { color: colors.foes.patina, share: 0.25 },
    })
    const { copper } = colors.foes
    part.use(matte(times(copper, 0.85), 0.75, 1.4))
    beam(part, [0, -0.08, 0], [0.04, 0.26, 0], 0.13, 0.1)
    part.use(matte(times(copper, 0.6), 0.85, 1.3))
    beam(part, [0.03, 0.22, 0], [0.16, 0.5, 0], 0.11, 0.09)
    part.use(matte(times(copper, 0.85), 0.75, 1.4))
    beam(part, [0.12, 0.48, 0], [0.44, 0.52, 0], 0.09, 0.08)
    part.at([0.42, 0.52, 0], [0, Math.PI / 2, 0], () => {
      const lip = matte(times(copper, 1.1), 0.6)
      vat(
        part,
        8,
        [
          { y: 0, rx: 0.08, rz: 0.08, finish: lip },
          { y: 0.2, rx: 0.2, rz: 0.2, finish: lip },
          { y: 0.25, rx: 0.2, rz: 0.2, finish: lip, tone: 0.5 },
          { y: 0.19, rx: 0.1, rz: 0.1, finish: crackOf(colors) },
        ],
        rng,
      )
    })
  },

  // ── 서리방울 ─────────────────────────────────
  /** 떠 있는 종. 원점이 매단 고리의 밑이고 아래로 0.95 m다. 입술에 고드름이 돌아가며 섰다 */
  frostBell({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-1.0, -0.35], rust: 0.45, wear: 0 })
    const { frost, ice } = colors.foes
    const [skin, rime] = [matte(frost, 0.7), matte(ice, 0.85)]
    const dark = matte(times(frost, 0.12), 0.8)
    vat(
      part,
      12,
      [
        { y: -0.82, rx: 0.3, rz: 0.3, finish: dark },
        { y: -0.95, rx: 0.52, rz: 0.52, finish: rime },
        { y: -0.84, rx: 0.52, rz: 0.52, finish: skin, tone: 0.8 },
        { y: -0.56, rx: 0.39, rz: 0.39, finish: rime, fine: true },
        { y: -0.5, rx: 0.38, rz: 0.38, finish: skin },
        { y: -0.14, rx: 0.3, rz: 0.3, finish: rime, tone: 1.1 },
        { y: 0, rx: 0.16, rz: 0.16, finish: rime },
        { y: 0.1, rx: 0.06, rz: 0.06, finish: dark, tone: 4 },
      ],
      rng,
    )
    part.use(rime)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * Math.PI + 0.2
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const long = i % 2 ? 0.34 : 0.2
      if (i % 2 || isFull(part)) {
        part.spike([0.4 * c, -0.9, 0.4 * s], [0.42 * c, -0.92 - long, 0.42 * s], 0.07, 3)
      }
    }
    // 앞뒤를 가른 금. 어두운 틈이라 빛나지 않는다
    if (!isFull(part)) return
    part.use(dark)
    beam(part, [0.31, -0.22, 0.06], [0.375, -0.5, -0.05], 0.03, 0.035)
    beam(part, [0.375, -0.5, -0.05], [0.48, -0.86, 0.09], 0.035, 0.04)
    beam(part, [-0.33, -0.3, 0.02], [-0.48, -0.86, 0.12], 0.03, 0.04)
  },
  /** 종 밑으로 늘어진 사슬 한 가닥과 끝의 추. 아래로 0.8 m다 */
  frostChain({ part, colors }: Workshop) {
    part.weather = grime({ rust: 0.6 })
    part.use(matte(times(colors.foes.frost, 0.34), 0.5))
    const links = part.detail === 'shell' ? 1 : 4
    for (let i = 0; i < links; i++) {
      const [a, b] = [(i / links) * 0.68, ((i + 0.8) / links) * 0.68]
      beam(part, [0, -a, 0], [0, -b, 0], links === 1 ? 0.04 : i % 2 ? 0.028 : 0.05)
    }
    beam(part, [0, -0.62, 0], [0, -0.8, 0], 0.07, 0.045, 1.3)
  },

  // ── 바람연 ──────────────────────────────────
  /** 한쪽 날개. +z로 0.95 m 뻗은 세모 돛과 앞테. 앞 끝은 갈아 낸 날이다 */
  kiteWing({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.62, 0.0], axis: 0, rust: 0.3, wear: 0 })
    const { sail, dye } = colors.foes
    part.use(matte(sail, 0.95))
    sheet(
      part,
      [
        [0.5, 0, 0],
        [0.06, 0.02, 0.5],
        [-0.5, 0, 0.0],
      ].map(toPoint),
      0.012,
    )
    // 바깥 폭은 낡아 어둡고, 물든 천은 끝에만 남았다
    part.use(matte(times(sail, 0.62), 0.95))
    sheet(
      part,
      [
        [0.06, 0.02, 0.5],
        [-0.192, 0.026, 0.788],
        [-0.5, 0, 0.0],
      ].map(toPoint),
      0.012,
    )
    part.use(matte(dye, 0.95))
    sheet(
      part,
      [
        [-0.192, 0.026, 0.788],
        [-0.36, 0.03, 0.98],
        [-0.5, 0, 0.0],
      ].map(toPoint),
      0.012,
    )
    if (isFull(part)) {
      // 돛을 받치는 살 셋
      part.use(matte(times(sail, 0.15), 0.9))
      beam(part, [0.3, 0.012, 0.1], [-0.3, 0.02, 0.44], 0.014)
      beam(part, [0.1, 0.012, 0.06], [-0.36, 0.015, 0.2], 0.014)
      beam(part, [0.04, 0.03, 0.5], [-0.42, 0.02, 0.5], 0.014)
    }
    part.use(cut(colors))
    beam(part, [0.52, 0, 0], [0.06, 0.02, 0.5], 0.03, 0.03, 1.4)
    beam(part, [0.06, 0.02, 0.5], [-0.38, 0.03, 1.0], 0.03, 0.008, 1.4)
  },
  /** 두 날개를 잇는 등살과 부리 */
  kiteSpine({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.6, 0.3], axis: 0 })
    part.use(matte(times(colors.foes.sail, 0.2), 0.8))
    beam(part, [-0.54, 0, 0], [0.4, 0.02, 0], 0.045, 0.08)
    part.use(cut(colors))
    beam(part, [0.36, 0.02, 0], [0.78, -0.04, 0], 0.085, 0.012, 1.3)
    part.use(matte(times(colors.foes.sail, 0.2), 0.8))
    beam(part, [0.2, 0.04, -0.02], [-0.1, 0.24, 0.0], 0.03, 0.012)
  },
  /** 매듭이 달린 긴 꼬리. −x로 1.3 m다 */
  kiteTail({ part, colors }: Workshop) {
    part.weather = grime({ rust: 0.4, wear: 0 })
    const { sail, dye } = colors.foes
    part.use(matte(times(sail, 0.3), 0.9))
    beam(part, [0, 0, 0], [-1.3, 0, 0], 0.014)
    for (const [i, x] of [-0.35, -0.7, -1.05].entries()) {
      part.use(matte(i % 2 ? dye : sail, 0.95))
      const wing = 0.15 - 0.025 * i
      sheet(
        part,
        [
          [x + 0.05, 0, wing],
          [x - 0.05, 0, -wing],
          [x - 0.12, 0, 0.0],
        ].map(toPoint),
        0.01,
      )
    }
  },

  // ── 거푸집 병사 ───────────────────────────────
  /** 상자 같은 갑옷. 네모난 어깨판까지 한 틀로 찍어 옆의 이음매가 남았다 */
  guardBody({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.5, 0.35], rust: 0.75, wear: 0.4 })
    const { cast } = colors.foes
    const iron = matte(cast, 0.82, 1.3)
    part.use(iron)
    hull(part, [
      { y: -0.2, hx: 0.17, hz: 0.24, cut: 0.03, tone: 0.75 },
      { y: 0.06, hx: 0.18, hz: 0.26, cut: 0.03 },
      { y: 0.42, x: 0.01, hx: 0.21, hz: 0.33, cut: 0.03 },
    ])
    part.use(matte(times(cast, 1.25), 0.82, 1.25))
    for (const z of [-0.42, 0.42]) {
      hull(part, [
        { y: 0.2, z, hx: 0.17, hz: 0.12, cut: 0.02 },
        { y: 0.5, z, hx: 0.19, hz: 0.14, cut: 0.02 },
      ])
    }
    // 앞치마 판과 가슴의 네모난 표
    part.use(iron)
    hull(part, [
      { y: -0.52, x: 0.15, hx: 0.03, hz: 0.16, cut: 0.01 },
      { y: -0.14, x: 0.17, hx: 0.03, hz: 0.2, cut: 0.01 },
    ])
    if (!isFull(part)) return
    part.use(matte(times(cast, 0.3), 0.7))
    beam(part, [0.185, 0.0, 0], [0.205, 0.4, 0], 0.018)
  },
  /** 네모난 투구. 앞에 가로 틈 하나, 위에 납작한 탕구가 남았다 */
  guardHelm({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.25], rust: 0.6, wear: 0.4 })
    const { cast } = colors.foes
    part.use(matte(times(cast, 1.15), 0.82, 1.3))
    hull(part, [
      { y: -0.04, x: 0.01, hx: 0.16, hz: 0.16, cut: 0.02 },
      { y: 0.3, x: 0.01, hx: 0.17, hz: 0.17, cut: 0.02 },
    ])
    part.use(matte(times(cast, 0.5), 0.6, 1.5))
    hull(part, [
      { y: 0.3, x: -0.02, hx: 0.06, hz: 0.06, cut: 0.01 },
      { y: 0.42, x: -0.02, hx: 0.07, hz: 0.07, cut: 0.01 },
    ])
    part.use(crackOf(colors))
    hull(part, [
      { y: 0.13, x: 0.16, hx: 0.025, hz: 0.12, cut: 0.005 },
      { y: 0.18, x: 0.165, hx: 0.025, hz: 0.12, cut: 0.005 },
    ])
  },
  /** 창. 쥔 자리에서 +y로 1.5, −y로 0.95 m다 */
  guardSpear({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.9, 0.6], rust: 0.6 })
    part.use(matte(times(colors.foes.cast, 0.32), 0.6, 1.5))
    hull(part, [
      { y: -0.95, hx: 0.026, hz: 0.026, cut: 0.008 },
      { y: 1.12, hx: 0.026, hz: 0.026, cut: 0.008 },
    ])
    part.use(cut(colors))
    hull(part, [
      { y: 1.06, hx: 0.05, hz: 0.03, cut: 0.01, tone: 1.3 },
      { y: 1.18, hx: 0.1, hz: 0.026, cut: 0.01, tone: 1.4 },
      { y: 1.5, hx: 0.008, hz: 0.006, cut: 0.002 },
    ])
  },

  // ── 큰메꾼 ──────────────────────────────────
  /** 산처럼 굽은 상체. 푸른빛 도는 쇠에 놋쇠 띠를 둘렀다 */
  sledgerBody({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.3, 0.6], rust: 0.7, wear: 0.4 })
    const { blued } = colors.foes
    const [skin, band] = [matte(times(blued, 1.2), 0.85), matte(times(colors.brass, 0.45), 0.8)]
    vat(
      part,
      12,
      [
        { y: -0.3, rx: 0.34, rz: 0.42, finish: matte(times(blued, 0.5), 0.7) },
        { y: 0.0, x: 0.03, rx: 0.43, rz: 0.52, finish: band },
        { y: 0.08, x: 0.03, rx: 0.44, rz: 0.55, finish: skin },
        { y: 0.44, x: 0.0, rx: 0.5, rz: 0.76, finish: skin, tone: 1.2 },
        { y: 0.72, x: -0.06, rx: 0.42, rz: 0.66, finish: skin, tone: 1.4 },
        { y: 0.9, x: -0.08, rx: 0.2, rz: 0.32, finish: skin, tone: 1.3 },
      ],
      rng,
    )
    // 어깨에 솟은 놋쇠 못 넷
    part.use(band)
    for (const [x, z] of [
      [0.02, 0.5],
      [-0.2, 0.42],
      [0.02, -0.5],
      [-0.2, -0.42],
    ]) {
      part.spike([x, 0.68, z], [x * 1.4, 0.96, z * 1.2], 0.09, 4)
    }
    part.use(crackOf(colors))
    part.crack(
      [
        [2, 0.6, 0.16],
        [2, 0.42, 0.02],
        [2, 0.28, 0.12],
        [2, 0.1, -0.04],
      ],
      [-1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
  },
  /** 어깨 사이에 묻힌 작은 머리 */
  sledgerHead({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.2], rust: 0.5, wear: 0.4 })
    part.use(matte(times(colors.foes.blued, 1.7), 0.8, 1.4))
    hull(part, [
      { y: -0.1, x: 0.04, hx: 0.14, hz: 0.14, cut: 0.04 },
      { y: 0.14, x: 0.02, hx: 0.15, hz: 0.15, cut: 0.05 },
      { y: 0.26, x: -0.02, hx: 0.08, hz: 0.09, cut: 0.03 },
    ])
    part.use(crackOf(colors))
    for (const z of [-0.07, 0.07]) beam(part, [0.16, 0.06, z], [0.2, 0.06, z], 0.03)
  },
  /** 큰 메. 쥔 자리에서 +y로 1.5 m 끝에 통나무만 한 머리가 가로놓였다 */
  sledgeMaul({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.4, 1.3], rust: 0.7, wear: 0.6 })
    const { blued } = colors.foes
    part.use(matte(times(colors.wood, 0.6), 0.8, 1.4))
    hull(part, [
      { y: -0.4, hx: 0.05, hz: 0.05, cut: 0.02 },
      { y: 1.2, hx: 0.06, hz: 0.06, cut: 0.02 },
    ])
    const steel = matte(times(blued, 1.7), 0.8, 1.5)
    part.at([0, 1.44, 0], [0, Math.PI / 2, 0], () => {
      part.use(steel)
      hull(part, [
        { y: -0.56, hx: 0.3, hz: 0.3, cut: 0.06 },
        { y: 0.56, hx: 0.3, hz: 0.3, cut: 0.06 },
      ])
      part.use(matte(times(colors.brass, 0.4), 0.7))
      for (const y of [-0.4, 0.4]) {
        hull(part, [
          { y: y - 0.07, hx: 0.325, hz: 0.325, cut: 0.06 },
          { y: y + 0.07, hx: 0.325, hz: 0.325, cut: 0.06 },
        ])
      }
    })
  },

  // ── 비틀쇠의 지역 조각 ───────────────────────────
  // 등의 혹이 놓이는 자리(가슴의 [−0.12, 0.38, 0.03])가 원점이다. 혹 대신 붙는다
  /** 못골: 물에서 건져 올린 등. 물풀이 어깨에서 허리까지 걸렸다 */
  regionWeed({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.25], rust: 0.5, wear: 0.2 })
    const { moss, mud } = colors.foes
    lump(part, colors, rng)
    part.use(matte(times(moss, 1.15), 0.9))
    part.curtain(rng, {
      ...{ y: 0.14, x: 0, z: -0.1, rx: 0.2, rz: 0.24, teeth: 6, drop: [0.42, 0.66], out: 0.05 },
      gap: 0.15,
    })
    part.use(matte(times(mud, 1.5), 0.9))
    part.spike([-0.05, 0.12, 0.08], [-0.2, 0.3, 0.2], 0.03, 3)
    part.spike([-0.08, 0.12, -0.02], [-0.26, 0.32, 0.04], 0.03, 3)
  },
  /** 숯막 숲: 등에 박힌 타다 만 말뚝 셋. 끝이 아직 벌겋다 */
  regionStake({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.25], rust: 0.5, wear: 0.2 })
    lump(part, colors, rng)
    for (const [from, to] of [
      [
        [-0.08, 0.0, -0.18],
        [-0.4, 0.52, -0.34],
      ],
      [
        [-0.1, 0.0, 0.04],
        [-0.5, 0.36, 0.1],
      ],
      [
        [-0.04, 0.06, 0.14],
        [-0.2, 0.46, 0.34],
      ],
    ] as const) {
      const mid = [0, 1, 2].map((k) => from[k] + 0.72 * (to[k] - from[k])) as unknown as Point
      part.use(matte(times(colors.foes.char, 1.4), 0.9, 1.5))
      beam(part, from, mid, 0.07, 0.055)
      part.use(crackOf(colors))
      beam(part, mid, to, 0.058, 0.025)
    }
  },
  /** 찌끼벌: 넓적하게 굳은 찌끼 판 둘을 지붕처럼 졌다 */
  regionSlab({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.25], rust: 0.5, wear: 0.2 })
    const { crab } = colors.foes
    lump(part, colors, rng)
    for (const [at, turn, wide] of [
      [[-0.16, 0.12, 0.2], [0.2, -0.5, 0.45], 0.27],
      [[-0.14, 0.2, -0.2], [-0.2, -0.45, -0.4], 0.31],
    ] as const) {
      part.at(at, turn, () => {
        part.use(crackOf(colors))
        hull(part, [
          { y: -0.05, hx: wide * 0.85, hz: wide * 0.85, cut: 0.14 },
          { y: 0, hx: wide * 0.85, hz: wide * 0.85, cut: 0.14 },
        ])
        part.use(matte(times(crab, 0.7), 0.85, 1.4))
        hull(part, [
          { y: 0, hx: wide, hz: wide, cut: 0.14 },
          { y: 0.09, hx: wide * 0.9, hz: wide * 0.9, cut: 0.14 },
        ])
      })
    }
  },
  /** 식은 능선: 등을 뚫고 자란 서릿발 */
  regionRime({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.25], rust: 0.5, wear: 0.2 })
    const { ice } = colors.foes
    lump(part, colors, rng)
    part.use(matte(ice, 0.4))
    for (const [from, to, r] of [
      [[-0.06, 0.08, -0.2], [-0.24, 0.66, -0.36], 0.09],
      [[-0.1, 0.06, -0.04], [-0.44, 0.52, -0.02], 0.1],
      [[-0.06, 0.06, 0.12], [-0.24, 0.42, 0.34], 0.08],
      [[-0.16, -0.06, 0.04], [-0.54, 0.12, 0.16], 0.07],
      [[0.02, 0.12, -0.3], [0.04, 0.44, -0.56], 0.07],
    ] as const) {
      part.spike(from, to, r, 4, 1.1)
    }
  },
  /** 대주조당: 덜 떼어 낸 네모난 거푸집 틀을 등에 졌다 */
  regionMold({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.25], rust: 0.5, wear: 0.2 })
    const iron = matte(times(colors.foes.cast, 0.95), 0.5, 1.5)
    lump(part, colors, rng)
    part.use(iron)
    const [w, h] = [0.34, 0.3]
    beam(part, [-0.3, h, -w], [-0.3, h, w], 0.055)
    beam(part, [-0.26, -h, -w], [-0.26, -h, w], 0.055)
    beam(part, [-0.26, -h, -w], [-0.3, h, -w], 0.055)
    beam(part, [-0.26, -h, w], [-0.3, h, w], 0.055)
    part.use(matte(times(colors.foes.cast, 0.4), 0.6))
    hull(part, [
      { y: -h, x: -0.22, hx: 0.04, hz: w, cut: 0.01 },
      { y: h, x: -0.25, hx: 0.04, hz: w, cut: 0.01 },
    ])
  },
}
const toPoint = (p: readonly number[]) => p as unknown as Point

/** 지역 조각 밑의 굽은 등. 색은 인스턴스가 준다 */
export function lump(part: PartBuilder, colors: PartPalette, rng: RngState): void {
  part.use({ ...crust(colors), color: null }).cast(
    [
      { y: -0.2, x: 0.02, z: -0.02, rx: 0.22, rz: 0.27 },
      { y: -0.02, x: -0.01, z: -0.06, rx: 0.25, rz: 0.27 },
      { y: 0.13, x: 0, z: -0.15, rx: 0.15, rz: 0.16 },
    ],
    rng,
    { sides: 8, lumps: 0.06, openBottom: true },
  )
  part.use(scorched(colors))
}
