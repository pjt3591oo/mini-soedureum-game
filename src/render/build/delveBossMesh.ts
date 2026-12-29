// 모루등과 굴림바퀴의 파트 형상(04의 10.5절). 모루등은 이 빠진 큰 모루가 등에 눌어붙은 네 발의 쇠, 굴림바퀴는 썩은
// 물레방아와 그 굴대에 꿰여 비틀린 몸이다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import type { RngState } from '../../shared/rng.ts'
import { coreOf, forge, ironOf, ring } from './commonFoesMesh.ts'
import { hull, wornIron } from './delveFoesMesh.ts'
import { CRACK_WIDTH, crackOf, crust, plateFace, plateRim, TINTED, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder, Ring } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'
import { beam, fringe, grime, isFull, links, matte } from './regionFoesMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

/** 물레바퀴의 치수(m). 리그와 효과가 함께 쓴다 */
export const WHEEL = { outer: 1.95, felloe: 1.62, inner: 1.36, half: 0.42, hub: 0.36 }
/** 테의 조각 하나가 덮는 각. 여덟이면 한 바퀴다 */
const SEGMENT = Math.PI / 4

type Turn = readonly [yaw: number, tilt: number, roll: number]
/** 옮기고 돌린 자리에 두드려 만든 덩이를 놓는다 */
function lay(part: PartBuilder, at: Point, turn: Turn, rings: readonly Ring[], tone = 1): void {
  part.at(at, turn as Point, () => forge(part, rings, tone))
}
/** 겹쳐 건 쇠판 한 장. 위 끝이 `at`이고 `yaw` 쪽을 보며 아래로 늘어진다. `flare`만큼 아래가 들린다 */
function shingle(
  part: PartBuilder,
  at: Point,
  yaw: number,
  flare: number,
  long: number,
  wide: number,
  tone = 1,
): void {
  lay(
    part,
    at,
    [yaw, -flare, 0],
    [
      ring(-long, 0.03, 0.62 * wide, 0.02, 0.1 * wide, 0.7),
      ring(-0.55 * long, 0.055, wide, 0.02, 0, 0.95),
      ring(0.05, 0.05, 0.86 * wide, 0, 0, 1.2),
    ],
    tone,
  )
}
/** 누운 등뼈 안에서 세상의 좌표(+x 앞, +y 위)로 그린다. 뼈의 +y가 앞이고 +x가 배 쪽이다 */
const upright = (part: PartBuilder, draw: () => void) =>
  part.at([0, 0, 0], [0, -Math.PI / 2, 0], draw)
/** 두꺼운 못 머리 */
function rivet(part: PartBuilder, at: Point, tip: Point, half = 0.05): void {
  beam(part, at, tip, half, 0.7 * half, 1.25)
}

const SOUND_WOOD = [0.9, 1.06, 0.78] as const
/** 물에 불어 검게 썩은 나무 */
const rotten = ({ foes }: PartPalette, k = 0.5): Finish => matte(times(foes.log, k), 0.9, 1.4)

/** 테의 한 조각. `boards`는 물받이 판의 길이(바깥 끝까지의 비율)이고 0이면 빠졌다 */
function rim(
  { part, colors }: Workshop,
  boards: readonly [number, number],
  /** 테 두 겹의 안쪽이 파인 깊이(m) */
  worn: readonly [left: number, right: number],
): void {
  const wood = rotten(colors, 0.36)
  const { outer, felloe, inner, half } = WHEEL
  const steps = isFull(part) ? 2 : 1
  ;[-1, 1].forEach((side, i) => {
    const [near, far] = [side * (half - 0.14), side * half]
    const [low, high] = side > 0 ? [near, far] : [far, near]
    const at = (r: number, k: number, z: number): Point => {
      const angle = SEGMENT * (k / steps - 0.5) * 1.03
      const thin = r === inner ? worn[i] * (k === 0 ? 1 : 0.35) : 0
      return [(r + thin) * Math.cos(angle), (r + thin) * Math.sin(angle), z]
    }
    part.use(wood)
    const last = steps
    for (let k = 0; k < steps; k++) {
      const [a, b] = [k, k + 1]
      part.face([at(felloe, a, high), at(felloe, a, low), at(felloe, b, low), at(felloe, b, high)])
      part.face(
        [at(inner, a, low), at(inner, a, high), at(inner, b, high), at(inner, b, low)],
        0.55,
      )
      part.face(
        [at(felloe, a, high), at(felloe, b, high), at(inner, b, high), at(inner, a, high)],
        SOUND_WOOD[(i + k) % 3],
      )
      part.face(
        [at(felloe, b, low), at(felloe, a, low), at(inner, a, low), at(inner, b, low)],
        SOUND_WOOD[(i + k + 1) % 3] * 0.8,
      )
    }
    // 어긋난 이음매로 끝이 보인다
    part.face([at(felloe, 0, low), at(felloe, 0, high), at(inner, 0, high), at(inner, 0, low)], 0.6)
    part.face(
      [at(felloe, last, high), at(felloe, last, low), at(inner, last, low), at(inner, last, high)],
      0.6,
    )
  })
  boards.forEach((reach, i) => {
    if (reach === 0) return
    const angle = SEGMENT * (i - 0.5) * 0.5
    const long = inner - 0.1 + (outer - inner + 0.1) * reach
    part.use(wood)
    // 물을 받던 쪽으로 조금 누웠다. 부러진 판은 한쪽 귀가 뾰족하다
    part.at([0, 0, 0], [0, Math.PI / 2 - angle, 0], () => {
      const broken = reach < 0.95
      hull(part, [
        { y: inner - 0.1, x: 0.05, hx: 0.03, hz: half - 0.02, cut: 0.012, tone: 0.75 },
        {
          ...{ y: broken ? long - 0.1 : long, z: broken ? 0.06 : 0, cut: 0.012 },
          ...{ hx: 0.05, hz: half - (broken ? 0.12 : 0.01) },
        },
      ])
      if (broken) part.spike([0, long - 0.14, 0.2], [0.02, long + 0.05, 0.24], 0.09, 4, 0.9)
    })
  })
}
/** 테에 덧대어 못으로 조인 쇠 */
function patch(part: PartBuilder, angle: number, wide: number, reach = 0): void {
  const { felloe, inner, half } = WHEEL
  const mid = (felloe + inner) / 2
  part.at([0, 0, 0], [0, Math.PI / 2 - angle, 0], () => {
    for (const side of [-1, 1]) {
      hull(part, [
        { y: inner - 0.05, z: side * half, hx: wide, hz: 0.04, cut: 0.015, tone: 0.8 },
        { y: felloe + 0.05 + reach, z: side * half, hx: wide * 0.9, hz: 0.045, cut: 0.015 },
      ])
      rivet(
        part,
        [0.4 * wide, mid + 0.06, side * half],
        [0.4 * wide, mid + 0.06, side * (half + 0.09)],
      )
    }
    hull(part, [
      { y: felloe + 0.01, hx: wide * 0.9, hz: half + 0.03, cut: 0.015 },
      { y: felloe + 0.06, hx: wide * 0.9, hz: half + 0.03, cut: 0.015 },
    ])
  })
}

export const DELVE_BOSS_SHAPES = {
  // ── 모루등 ──────────────────────────────────
  /** 뒷몸. 잘록한 허리와 굵은 볼기에 두드린 판을 비늘처럼 겹쳤다 */
  anvilRear({ part, colors }: Workshop) {
    part.weather = grime({ soot: [0.45, -0.3], axis: 0, rust: 0.6, wear: 0.4 })
    part.use(TINTED)
    forge(part, [
      ring(-0.66, 0.14, 0.18, -0.02, 0, 0.7),
      ring(-0.46, 0.34, 0.4, -0.02, 0, 0.9),
      ring(-0.14, 0.45, 0.54, -0.02),
      ring(0.18, 0.36, 0.44, -0.02, 0, 0.8),
      ring(0.48, 0.25, 0.33, -0.08, 0, 0.7),
      ring(0.86, 0.34, 0.46, -0.06, 0, 0.8),
    ])
    upright(part, () => {
      const skin: Finish = { ...crust(colors), color: times(colors.shell, 0.4) }
      // 허리를 감은 갈비테. 사이로 어두운 속이 보인다
      part.use(skin)
      for (const [x, r, lean] of [
        [0.34, 0.42, 0.2],
        [0.56, 0.42, 0.05],
      ]) {
        for (const side of [-1, 1]) {
          beam(part, [x, 0.34, 0.12 * side], [x - lean, 0.12, r * side], 0.075, 0.07)
          beam(part, [x - lean, 0.12, r * side], [x - 0.3 * lean, -0.24, 0.3 * side], 0.07, 0.045)
        }
      }
      // 볼기의 판. 앞의 것이 뒤의 것을 덮는다
      for (const [x, y, z, yaw, flare, long, wide, tone] of [
        [-0.5, 0.2, 0.18, 2.7, 0.5, 0.42, 0.24, 0.8],
        [-0.48, 0.18, -0.2, -2.6, 0.42, 0.5, 0.25, 0.9],
        [-0.3, 0.32, 0.4, 1.9, 0.5, 0.56, 0.28, 0.95],
        [-0.3, 0.32, -0.4, -1.85, 0.6, 0.48, 0.3, 0.85],
        [0.02, 0.36, 0.38, 1.4, 0.46, 0.5, 0.25, 1.1],
        [0.04, 0.36, -0.38, -1.45, 0.4, 0.58, 0.24, 1.05],
      ]) {
        shingle(part, [x, y, z], yaw, flare, long, wide, tone)
      }
      // 등줄기의 마디. 뒤로 갈수록 작다
      part.use(ironOf(colors, 0.34))
      for (const [x, y, size, roll] of [
        [0.5, 0.4, 0.13, 0.1],
        [0.22, 0.46, 0.15, -0.12],
        [-0.1, 0.48, 0.16, 0.08],
        [-0.38, 0.4, 0.12, -0.1],
      ]) {
        lay(
          part,
          [x, y, 0],
          [0, -0.3, roll],
          [ring(-0.1, size, size * 1.1, 0, 0, 0.7), ring(size, 0.4 * size, 0.6 * size, -0.05)],
        )
      }
      // 엉치에 박혀 굳은 부러진 집게 자루
      beam(part, [-0.44, 0.24, 0.1], [-0.92, 0.42, 0.26], 0.06, 0.045, 0.9)
    })
  },
  /** 앞몸. 모루에 눌려 어깨가 넓게 퍼졌다. 등에 균열이 모였고, 모루가 떨어져 나가면 드러난다 */
  anvilFore({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.6, -0.2], axis: 0, rust: 0.55, wear: 0.4 })
    part.use({ ...crust(colors), color: times(colors.shell, 0.3) })
    forge(part, [
      ring(-0.5, 0.34, 0.42, -0.06, 0, 0.7),
      ring(-0.16, 0.5, 0.6, -0.02, 0, 0.85),
      ring(0.26, 0.56, 0.72, 0, 0),
      ring(0.6, 0.42, 0.56, 0.08, 0, 0.9),
      ring(0.84, 0.24, 0.32, 0.16, 0, 0.6),
    ])
    part.use(crackOf(colors))
    for (const [z, sway] of [
      [0.02, 0.1],
      [-0.2, -0.07],
      [0.22, 0.07],
    ]) {
      part.crack(
        [
          [-2, 0.56, z],
          [-2, 0.32, z + sway],
          [-2, 0.06, z - sway],
          [-2, -0.2, z + sway],
          [-2, -0.42, z],
        ],
        [1, 0, 0],
        1.9 * CRACK_WIDTH,
        rng,
      )
    }
    upright(part, () => {
      const plates: Finish = { ...crust(colors), color: times(colors.shell, 0.46) }
      // 모루를 얹던 자리. 녹아 붙은 받침이 이 빠진 턱처럼 솟았다
      part.use(wornIron(colors, 0.38))
      for (const [x, z, high, lean] of [
        [-0.3, 0.46, 0.34, 0.25],
        [0.24, 0.5, 0.24, 0.3],
        [-0.22, -0.48, 0.28, -0.3],
        [0.32, -0.46, 0.36, -0.2],
      ]) {
        lay(
          part,
          [x, 0.42, z],
          [0, 0, lean],
          [ring(-0.12, 0.2, 0.13, 0, 0, 0.7), ring(high, 0.1, 0.08, 0.03)],
        )
      }
      // 옆구리에 세 겹으로 걸린 판
      part.use(plates)
      for (const [x, y, z, yaw, flare, long, wide, tone] of [
        [-0.28, 0.06, 0.52, 1.75, 0.34, 0.56, 0.24, 0.75],
        [-0.26, 0.08, -0.52, -1.8, 0.3, 0.48, 0.25, 0.8],
        [0.0, 0.2, 0.62, 1.6, 0.42, 0.6, 0.25, 0.95],
        [0.02, 0.2, -0.62, -1.55, 0.46, 0.66, 0.24, 0.9],
        [0.62, 0.3, 0.32, 0.75, 0.55, 0.5, 0.28, 1.05],
        [0.64, 0.32, -0.3, -0.7, 0.6, 0.44, 0.3, 1.1],
        [0.76, 0.42, 0.02, 0, 0.7, 0.34, 0.26, 1.2],
      ]) {
        shingle(part, [x, y, z], yaw, flare, long, wide, tone)
      }
      // 배 밑으로 흘러 굳은 쇳물
      part.use(matte(times(colors.foes.slag, 0.55), 0.6))
      for (const [x, z, long, half] of [
        [0.18, 0.2, 0.42, 0.13],
        [-0.12, -0.16, 0.56, 0.15],
        [0.34, -0.2, 0.3, 0.1],
      ]) {
        part.spike([x, -0.34, z], [x - 0.04, -0.4 - long, z], half, 5, 0.9)
      }
    })
  },
  /** 어깨 사이에 묻힌 머리. 두들겨 뭉개진 쇠메에 눌린 이마판과 매달린 아래턱이 붙었다 */
  anvilHead({ part, colors }: Workshop) {
    part.weather = grime({ soot: [0.35, -0.1], axis: 0, rust: 0.55, wear: 0.5 })
    upright(part, () => {
      part.use(coreOf(colors))
      lay(
        part,
        [-0.2, 0.02, 0],
        [0, Math.PI / 2, 0],
        [ring(0, 0.24, 0.3, 0, 0, 0.8), ring(0.42, 0.17, 0.22, 0.02)],
      )
      // 뭉개진 메머리. 앞면이 넓게 퍼졌다
      part.use(wornIron(colors, 0.34))
      lay(
        part,
        [0.12, 0, 0],
        [0, Math.PI / 2, 0.06],
        [
          ring(-0.06, 0.18, 0.22, 0.0, 0, 0.8),
          ring(0.2, 0.17, 0.2, 0.02, 0, 0.9),
          ring(0.36, 0.22, 0.27, 0.03, 0.01, 1.15),
          ring(0.44, 0.18, 0.23, 0.03, 0.01),
        ],
      )
      // 이마에서 뒷덜미까지 덮은 판과, 한쪽으로 처진 덧판
      part.use({ ...crust(colors), color: times(colors.shell, 0.5) })
      lay(
        part,
        [-0.16, 0.24, 0],
        [0, Math.PI / 2 + 0.24, 0],
        [
          ring(-0.1, 0.05, 0.3, 0, 0, 0.8),
          ring(0.26, 0.075, 0.33, -0.01),
          ring(0.6, 0.05, 0.2, 0.02, 0, 1.2),
        ],
      )
      shingle(part, [0.12, 0.2, 0.25], 1.45, 0.24, 0.36, 0.17, 0.9)
      shingle(part, [0.06, 0.2, -0.26], -1.5, 0.3, 0.28, 0.2, 1)
      // 벌어진 집게 같은 아래턱
      part.use(ironOf(colors, 0.3))
      for (const side of [-1, 1]) {
        beam(part, [-0.1, -0.18, 0.2 * side], [0.24, -0.32, 0.2 * side], 0.08, 0.065)
        beam(part, [0.24, -0.32, 0.2 * side], [0.5, -0.24, 0.1 * side], 0.065, 0.04, 1.15)
      }
    })
  },
  /**
   * 이 빠지고 두드려 닳은 모루. 원점이 허리의 가운데, 쇠뿔이 +x, 윗면이 y 0.52다. 길이 2.5 m.
   * 윗덩이가 둘로 갈라져 그 틈이 달아 있다
   */
  anvilBlock({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.5, 0.2], rust: 0.5, wear: 0.7 })
    const face: Finish = { ...wornIron(colors, 0.5), edge: 1.6 }
    part.use(wornIron(colors, 0.27))
    forge(part, [
      ring(-0.52, 0.74, 0.56, 0, 0, 0.7),
      ring(-0.34, 0.68, 0.52, 0.01, 0, 0.9),
      ring(-0.16, 0.36, 0.3, 0, 0, 0.75),
      ring(0.04, 0.38, 0.32, 0, 0, 0.9),
      ring(0.22, 0.62, 0.44, -0.02, 0, 0.8),
    ])
    // 갈라진 두 덩이와 그 사이의 단 속살
    part.use(crackOf(colors))
    lay(part, [0.1, 0.32, 0], [0.24, 0.06, 0], [ring(-0.14, 0.09, 0.42), ring(0.15, 0.07, 0.46)])
    part.use(face)
    lay(
      part,
      [0.5, 0.34, 0.01],
      [0.12, 0.05, 0.03],
      [
        { ...ring(-0.16, 0.34, 0.44, 0, 0, 0.8), cut: 0.08 },
        { ...ring(0.02, 0.36, 0.5, -0.01, 0, 1), cut: 0.07 },
        { ...ring(0.17, 0.34, 0.47, -0.02, -0.01, 1.1), cut: 0.07 },
      ],
    )
    lay(
      part,
      [-0.46, 0.34, 0],
      [0.02, -0.03, -0.02],
      [
        { ...ring(-0.15, 0.42, 0.42, 0.02, 0, 0.8), cut: 0.08 },
        { ...ring(0.02, 0.48, 0.51, 0, 0, 1), cut: 0.07 },
        { ...ring(0.17, 0.45, 0.47, 0.01, 0.02, 1.1), cut: 0.07 },
      ],
    )
    // 떨어져 나간 귀. 남은 턱만 낮게 붙어 있다
    lay(
      part,
      [-0.98, 0.28, -0.24],
      [0.1, 0, 0.1],
      [ring(-0.12, 0.16, 0.2, 0, 0, 0.8), ring(0.1, 0.1, 0.15, -0.02)],
    )
    // 뒤축과, 끝이 뭉개져 처진 쇠뿔
    hull(part, [
      { y: 0.16, x: -0.92, z: 0.13, hx: 0.12, hz: 0.24, cut: 0.05, tone: 0.75 },
      { y: 0.3, x: -1.04, z: 0.13, hx: 0.19, hz: 0.32, cut: 0.05 },
      { y: 0.51, x: -1.04, z: 0.13, hx: 0.19, hz: 0.31, cut: 0.05, tone: 1.1 },
    ])
    part.at([0.76, 0.3, 0], [0.03, Math.PI / 2 - 0.02, 0], () => {
      hull(part, [
        { y: -0.02, hx: 0.18, hz: 0.37, cut: 0.12, tone: 0.8 },
        { y: 0.24, x: -0.02, hx: 0.17, hz: 0.31, cut: 0.11 },
        { y: 0.52, x: -0.05, hx: 0.13, hz: 0.21, cut: 0.08, tone: 1.1 },
        { y: 0.74, x: -0.07, hx: 0.07, hz: 0.1, cut: 0.03 },
      ])
    })
    // 연장을 꽂던 네모 구멍
    if (isFull(part)) {
      part.use(matte([0.004, 0.004, 0.005], 0.9))
      hull(part, [
        { y: 0.49, x: -0.76, z: 0.16, hx: 0.1, hz: 0.1, cut: 0.01, open: true },
        { y: 0.518, x: -0.76, z: 0.16, hx: 0.1, hz: 0.1, cut: 0.01 },
      ])
    }
    // 허리에 감긴 사슬. 두 바퀴가 엇갈린다
    part.use(ironOf(colors, 0.36))
    for (const [y, tilt, size] of [
      [-0.1, 0.14, 0.055],
      [0.06, -0.16, 0.05],
    ]) {
      part.at([0, y, 0], [0, tilt, tilt], () => {
        const loop: Point[] = [
          [0.44, 0, 0.26],
          [-0.44, 0, 0.26],
          [-0.44, 0, -0.26],
          [0.44, 0, -0.26],
        ]
        loop.forEach((from, i) => {
          links(part, from, loop[(i + 1) % 4], i % 2 ? 2 : 4, size)
        })
      })
    }
    // 윗면에서 넘쳐 옆으로 흘러 굳은 쇳물. 방울이 맺힌 채 굳었다
    part.use(matte(times(colors.foes.slag, 0.5), 0.5))
    lay(
      part,
      [-0.3, 0.5, 0.3],
      [0.3, 0.02, 0],
      [ring(-0.04, 0.3, 0.26, 0, 0, 0.8), ring(0.05, 0.2, 0.18, 0, 0.02, 1.2)],
    )
    for (const [x, z, long, wide] of [
      [-0.44, 0.53, 0.62, 0.11],
      [-0.2, 0.55, 0.84, 0.13],
      [-0.02, 0.52, 0.44, 0.09],
      [0.52, -0.53, 0.5, 0.11],
    ]) {
      const out = Math.sign(z) * 0.05
      forge(part, [
        ring(0.5 - long, 0.5 * wide, 0.05, x, z - out, 0.7),
        ring(0.6 - long, 0.85 * wide, 0.085, x, z - 0.4 * out, 0.9),
        ring(0.62 - 0.5 * long, 0.6 * wide, 0.05, x, z, 0.9),
        ring(0.53, wide, 0.07, x, z - out, 1.2),
      ])
    }
    part.use(crackOf(colors))
    for (const side of [-1, 1]) {
      part.crack(
        [
          [0.12, 0.2, 2 * side],
          [-0.02, 0.06, 2 * side],
          [0.1, -0.1, 2 * side],
          [-0.04, -0.34, 2 * side],
          [0.06, -0.48, 2 * side],
        ],
        [0, 0, -side],
        1.3 * CRACK_WIDTH,
        rng,
      )
    }
  },
  /** 앞몸과 모루를 잇는 사슬. 원점에서 +y로 1 m이고 리그가 팽팽하게 늘인다 */
  anvilTether({ part, colors }: Workshop) {
    part.use(ironOf(colors, 0.4))
    links(part, [0, 0, 0], [0, 1, 0], 6, 0.062)
  },
  /** 모루의 뒤축에 매달린 끊어진 사슬과 갈고리. 원점이 매단 자리다 */
  anvilTail({ part, colors }: Workshop) {
    part.use(ironOf(colors, 0.4))
    links(part, [0, 0.04, 0.12], [-0.03, -0.72, 0.14], 5, 0.06)
    links(part, [0.02, 0.04, -0.14], [0.02, -0.42, -0.16], 3, 0.055)
    beam(part, [-0.03, -0.72, 0.14], [0.1, -0.9, 0.14], 0.05, 0.045)
    beam(part, [0.1, -0.9, 0.14], [0.22, -0.78, 0.14], 0.045, 0.02, 1.2)
  },
  /** 위팔. 어깨에 바위 같은 덩이가 얹혔다. 어깨가 원점이고 팔꿈치가 y −0.62다 */
  anvilUpper({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.6, 0.1], rust: 0.5, wear: 0.4 })
    part.use(TINTED)
    forge(part, [
      ring(-0.7, 0.13, 0.14, 0, 0, 0.6),
      ring(-0.5, 0.19, 0.19, 0, 0, 0.8),
      ring(-0.18, 0.25, 0.25, 0.02, 0, 1),
      ring(0.16, 0.2, 0.2, 0, 0, 0.8),
    ])
    part.use({ ...crust(colors), color: times(colors.shell, 0.44) })
    lay(
      part,
      [-0.02, 0.06, 0],
      [0, 0, 0],
      [
        ring(-0.26, 0.24, 0.24, 0, 0, 0.7),
        ring(-0.04, 0.34, 0.33, 0, 0, 0.95),
        ring(0.2, 0.26, 0.25, 0, 0, 1.15),
        ring(0.3, 0.13, 0.13),
      ],
    )
    shingle(part, [-0.2, -0.24, 0], Math.PI, 0.2, 0.36, 0.16, 0.9)
  },
  /** 손목으로 갈수록 굵은 아래팔. 부서진 족쇄가 채워졌다. 손목이 y −0.62다 */
  anvilLower({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.7, 0], rust: 0.55, wear: 0.45 })
    part.use(TINTED)
    forge(part, [
      ring(-0.64, 0.22, 0.22, 0, 0, 0.7),
      ring(-0.44, 0.27, 0.27, 0, 0, 0.95),
      ring(-0.2, 0.2, 0.21, -0.02, 0, 0.85),
      ring(0.1, 0.16, 0.17, -0.02, 0, 0.75),
    ])
    part.use(ironOf(colors, 0.34))
    lay(
      part,
      [0, -0.5, 0],
      [0, 0.08, 0.06],
      [ring(-0.08, 0.3, 0.3, 0, 0, 0.8), ring(0.08, 0.3, 0.3, 0, 0, 1.1)],
    )
    links(part, [0.24, -0.46, 0.2], [0.3, -0.76, 0.3], 3, 0.05)
    // 팔꿈치의 뿔
    part.use({ ...crust(colors), color: times(colors.shell, 0.44) })
    lay(
      part,
      [-0.12, 0.02, 0],
      [Math.PI, 0.5, 0],
      [ring(-0.24, 0.1, 0.15, 0, 0, 0.8), ring(0.06, 0.13, 0.16), ring(0.24, 0.05, 0.06, 0.02)],
    )
  },
  /** 땅을 다지는 주먹. 세 마디가 저마다 닳았다. 손목이 원점이고 y −0.42가 바닥이다 */
  anvilFist({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.45, -0.05], rust: 0.5, wear: 0.7 })
    part.use({ ...crust(colors), color: times(colors.shell, 0.3) })
    forge(part, [
      ring(-0.34, 0.22, 0.27, 0, 0, 0.7),
      ring(-0.16, 0.27, 0.3, 0.01, 0, 0.95),
      ring(0.06, 0.2, 0.21, 0, 0, 0.8),
    ])
    part.use(wornIron(colors, 0.4))
    for (const [z, low, x] of [
      [-0.2, -0.37, 0.19],
      [0.0, -0.42, 0.26],
      [0.2, -0.39, 0.21],
    ]) {
      hull(part, [
        { y: low, x: x - 0.02, z, hx: 0.1, hz: 0.085, cut: 0.035, tone: 0.75 },
        { y: low + 0.17, x, z, hx: 0.13, hz: 0.095, cut: 0.05, tone: 1.15 },
        { y: low + 0.27, x: x - 0.05, z, hx: 0.07, hz: 0.07, cut: 0.03 },
      ])
    }
    // 안으로 접힌 엄지
    beam(part, [-0.02, -0.16, -0.28], [0.2, -0.34, -0.34], 0.085, 0.07)
  },
  /** 뒷다리의 허벅지. 고관절이 원점이고 무릎이 y −0.66이다 */
  anvilThigh({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.7, 0.1], rust: 0.5, wear: 0.4 })
    part.use(TINTED)
    forge(part, [
      ring(-0.74, 0.13, 0.14, 0, 0, 0.7),
      ring(-0.5, 0.18, 0.18, 0.02, 0, 0.85),
      ring(-0.16, 0.29, 0.25, -0.02),
      ring(0.18, 0.24, 0.2, -0.04, 0, 0.8),
    ])
    part.use({ ...crust(colors), color: times(colors.shell, 0.4) })
    lay(
      part,
      [0.12, -0.6, 0],
      [0, 0.1, 0],
      [ring(-0.14, 0.08, 0.13, 0, 0, 0.8), ring(0.04, 0.12, 0.18), ring(0.2, 0.06, 0.12)],
    )
  },
  /** 뒤로 꺾인 정강이. 발목이 y −0.62다 */
  anvilShin({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.6, 0], rust: 0.5, wear: 0.4 })
    part.use(TINTED)
    forge(part, [
      ring(-0.64, 0.15, 0.16, 0, 0, 0.65),
      ring(-0.42, 0.14, 0.15, -0.01, 0, 0.85),
      ring(-0.16, 0.2, 0.19, -0.05),
      ring(0.08, 0.13, 0.14, 0, 0, 0.8),
    ])
    part.use(ironOf(colors, 0.3))
    lay(
      part,
      [0, -0.5, 0],
      [0, -0.1, 0.08],
      [ring(-0.05, 0.19, 0.2, 0, 0, 0.8), ring(0.05, 0.19, 0.2)],
    )
  },
  /** 뭉툭한 뒷발. 발목이 원점이고 갈라진 발굽 셋이 앞을 판다 */
  anvilFoot({ part, colors }: Workshop) {
    part.use(TINTED)
    hull(part, [
      { y: -0.09, x: 0.02, hx: 0.24, hz: 0.21, cut: 0.07, tone: 0.55 },
      { y: 0.02, x: 0, hx: 0.21, hz: 0.19, cut: 0.06, tone: 0.9 },
      { y: 0.14, x: -0.04, hx: 0.13, hz: 0.14, cut: 0.05 },
    ])
    part.use(wornIron(colors, 0.3))
    for (const z of [-0.14, 0, 0.14]) {
      part.spike([0.16, -0.02, z], [0.42 - Math.abs(z), -0.09, z * 1.25], 0.075, 4, 1.1)
    }
  },
  /** 모루등의 외피판. 가운데가 원점이고 겉이 +x다. 두 겹으로 두드려 붙였고 귀 하나가 떨어졌다 */
  anvilPlate({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-2, -1.9], rust: 0.45, wear: 0.35 })
    const [face, edge] = [plateFace(colors), plateRim(colors)]
    part.at([0, 0, 0], [0, Math.PI / 2, 0], () => {
      part.use(edge)
      hull(part, [
        { y: -0.07, hx: 0.48, hz: 0.4, cut: 0.16, tone: 0.8 },
        { y: 0.03, hx: 0.52, hz: 0.43, cut: 0.18 },
      ])
      part.use({ ...face, edge: 1.35 })
      hull(part, [
        { y: 0.02, x: -0.13, hx: 0.36, hz: 0.38, cut: 0.12 },
        { y: 0.1, x: -0.13, hx: 0.32, hz: 0.35, cut: 0.11 },
      ])
      part.at([0.24, 0, 0.03], [0.1, -0.1, 0], () => {
        hull(
          part,
          [
            { y: 0.0, hx: 0.24, hz: 0.33, cut: 0.1 },
            { y: 0.07, hx: 0.21, hz: 0.3, cut: 0.09 },
          ],
          0.86,
        )
      })
      for (const [x, z] of [
        [-0.36, -0.22],
        [-0.36, 0.22],
        [0.02, -0.26],
        [0.02, 0.26],
        [0.32, 0.2],
      ]) {
        rivet(part, [x, 0.06, z], [x, 0.16, z], 0.06)
      }
    })
  },

  // ── 굴림바퀴 ─────────────────────────────────
  /** 테의 8분의 1. 원점이 바퀴의 가운데, 축이 z이고 +x에 걸친다. 판이 닳았어도 제자리에 있다 */
  millRim(shop: Workshop) {
    const { part, colors } = shop
    part.weather = grime({ soot: [1.3, 1.9], axis: 0, rust: 0.2, wear: 0.15 })
    rim(shop, [1, 0.9], [0.02, 0.05])
    part.use(ironOf(colors, 0.26))
    patch(part, SEGMENT * 0.5, 0.1)
  },
  /** 부서진 조각. 판 하나가 빠지고 하나는 부러졌다. 찢어진 자리에 쇠를 덧댔다 */
  millRimSplit(shop: Workshop) {
    const { part, colors } = shop
    part.weather = grime({ soot: [1.3, 1.9], axis: 0, rust: 0.3, wear: 0.15 })
    rim(shop, [0, 0.5], [0.13, 0.02])
    part.use(ironOf(colors, 0.3))
    patch(part, SEGMENT * 0.5, 0.13, 0.04)
    part.use(rotten(colors, 0.4))
    const { felloe, half } = WHEEL
    part.spike([felloe - 0.05, -0.34, -half + 0.1], [felloe + 0.2, -0.46, -0.36], 0.1, 4)
  },
  /** 쇳물이 덮쳐 굳고 물풀이 감긴 조각 */
  millRimClad(shop: Workshop) {
    const { part, colors } = shop
    part.weather = grime({ soot: [1.2, 1.9], axis: 0, rust: 0.4, wear: 0.3 })
    rim(shop, [0.96, 0], [0.04, 0.09])
    const { felloe, inner, half } = WHEEL
    part.use(matte(times(colors.foes.slag, 0.55), 0.55))
    lay(
      part,
      [felloe - 0.03, 0.16, -0.06],
      [0, Math.PI / 2 - 0.1, 0],
      [
        ring(-0.36, 0.2, 0.3, 0, 0, 0.7),
        ring(-0.12, 0.34, half + 0.06, 0, 0, 0.9),
        ring(0.08, 0.26, 0.36, -0.03),
        ring(0.2, 0.12, 0.2, -0.05),
      ],
    )
    for (const [y, z, long] of [
      [0.02, half + 0.01, 0.42],
      [0.24, half - 0.02, 0.3],
      [0.1, -half - 0.03, 0.5],
    ]) {
      part.spike([felloe - 0.1, y, z], [inner - long + 0.12, y - 0.04, z], 0.1, 4, 0.9)
    }
    // 젖어 들러붙은 물풀
    part.use(matte(times(colors.foes.moss, 0.4), 0.95))
    for (const [y, z, lean] of [
      [-0.34, half + 0.03, 0.12],
      [-0.2, half + 0.04, -0.1],
      [-0.28, -half - 0.03, 0.1],
    ]) {
      beam(part, [felloe + 0.04, y, z], [inner - 0.24, y + lean, z], 0.05, 0.02)
    }
  },
  /** 양쪽의 바퀴살. 성한 것이 여섯, 부러진 것이 셋이고 몇은 휘어 덧대었다 */
  millSpokes({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-2, -1.9], rust: 0.15, wear: 0.2 })
    const { inner, half } = WHEEL
    const wood = rotten(colors, 0.33)
    const steel = ironOf(colors, 0.3)
    const spot = (angle: number, r: number, z: number): Point => [
      r * Math.cos(angle),
      r * Math.sin(angle),
      z,
    ]
    for (const [side, slots] of [
      [1, [1, 1, 0.55, 1, 1, 0.4]],
      [-1, [1, 0.62, 1, 1, 0, 1]],
    ] as const) {
      const z = side * (half - 0.08)
      slots.forEach((reach, i) => {
        if (reach === 0) return
        const angle = ((i + (side > 0 ? 0.5 : 0.18)) / 6) * 2 * Math.PI
        const bend = 0.09 * Math.sin(5 * i + side)
        const far = inner + 0.06
        part.use(wood)
        if (reach < 1) {
          const end = 0.2 + (far - 0.2) * reach
          beam(part, spot(angle, 0.2, z), spot(angle, end, z), 0.074, 0.07, 0.8)
          part.spike(spot(angle, end - 0.04, z), spot(angle + 0.1, end + 0.18, z), 0.09, 4, 1.1)
          return
        }
        const mid = spot(angle + bend, 0.82, z)
        beam(part, spot(angle, 0.2, z), mid, 0.075, 0.073, 0.85)
        beam(part, mid, spot(angle, far, z), 0.073, 0.07, 1.1)
        if (i % 2) return
        part.use(steel)
        beam(part, spot(angle + bend, 0.7, z), spot(angle + bend * 0.7, 0.96, z), 0.1, 0.1)
      })
    }
  },
  /** 바퀴통과 휜 굴대. 통의 틈이 달아 있고 사슬이 감겼다. 축이 z다 */
  millHub({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-2, -1.9], rust: 0.6, wear: 0.5 })
    const { hub, half } = WHEEL
    const sides = isFull(part) ? 12 : 8
    const [iron, dark, hot] = [
      wornIron(colors, 0.34),
      matte(times(colors.shell, 0.1), 0.6),
      crackOf(colors),
    ]
    const hoops: [z: number, r: number, finish: Finish, tone: number][] = [
      [-half - 0.42, 0.001, iron, 1],
      [-half - 0.42, 0.2, iron, 1],
      [-half - 0.1, 0.19, dark, 1.4],
      [-half - 0.08, hub * 1.05, iron, 1.1],
      [-half + 0.1, hub, hot, 1],
      [-half + 0.26, hub * 0.94, iron, 1],
      [half - 0.26, hub, hot, 1],
      [half - 0.1, hub * 0.96, iron, 1.1],
      [half + 0.08, hub * 1.05, dark, 1.4],
      [half + 0.1, 0.19, iron, 1],
      [half + 0.42, 0.2, iron, 1],
      [half + 0.42, 0.001, iron, 1],
    ]
    const at = (k: number, i: number): Point => {
      const angle = (i / sides) * 2 * Math.PI
      return [hoops[k][1] * Math.cos(angle), hoops[k][1] * Math.sin(angle), hoops[k][0]]
    }
    for (let k = 0; k + 1 < hoops.length; k++) {
      part.use(hoops[k][2])
      for (let i = 0; i < sides; i++) {
        const tone = hoops[k][3] * (0.86 + 0.07 * ((i * 5 + k) % 5))
        part.face([at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i)], tone)
      }
    }
  },
  /**
   * 굴대에 꿰여 비틀린 몸. 등은 왼쪽 바깥으로 비어져 나왔고 허리는 살 사이에 끼었으며 엉덩이는 오른쪽에 눌렸다.
   * 원점이 바퀴의 가운데다
   */
  millBody({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.7, 0.2], rust: 0.55, wear: 0.4 })
    const { half } = WHEEL
    // 살 사이에 낀 허리. 굴대를 감고 뒤틀렸다
    part.use(coreOf(colors))
    lay(
      part,
      [0.02, 0, 0],
      [0.1, 0.35, 0],
      [
        ring(-0.72, 0.22, 0.18, 0.1, 0, 0.8),
        ring(-0.3, 0.44, 0.24, 0),
        ring(0.3, 0.46, 0.24, 0, 0, 1.2),
        ring(0.74, 0.26, 0.18, -0.08),
      ],
    )
    // 왼쪽으로 불거진 등과 어깨
    const skin: Finish = { ...crust(colors), color: times(colors.shell, 0.3) }
    const plates: Finish = { ...crust(colors), color: times(colors.shell, 0.44) }
    part.use(skin)
    lay(
      part,
      [-0.04, 0.02, -half - 0.36],
      [0.2, 0.42, 0],
      [
        ring(-0.62, 0.2, 0.16, 0, 0, 0.6),
        ring(-0.3, 0.36, 0.27, 0, 0, 0.8),
        ring(0.16, 0.48, 0.34, 0, 0),
        ring(0.5, 0.4, 0.28, -0.02, 0, 1.1),
        ring(0.7, 0.18, 0.15, -0.02),
      ],
    )
    part.use(plates)
    for (const [x, y, z, yaw, flare, long, wide, tone] of [
      [-0.02, 0.62, -1.02, -1.5, 0.3, 0.5, 0.3, 1.1],
      [-0.3, 0.36, -0.96, -2.1, 0.34, 0.6, 0.26, 0.9],
      [0.22, 0.2, -1.08, -1.4, 0.2, 0.56, 0.24, 0.8],
      [-0.34, 0.56, -0.7, 2.9, 0.4, 0.6, 0.26, 1],
    ]) {
      shingle(part, [x, y, z], yaw, flare, long, wide, tone)
    }
    // 등줄기에서 솟은 부러진 살 두 자루
    part.use(rotten(colors, 0.5))
    part.spike([-0.16, 0.56, -0.72], [-0.42, 1.12, -0.84], 0.09, 4, 1)
    part.spike([0.1, 0.6, -0.86], [0.02, 1.0, -1.02], 0.075, 4, 0.9)
    // 오른쪽에 눌린 엉덩이와, 굴대를 문 어깨
    part.use(skin)
    lay(
      part,
      [0, 0.0, half + 0.34],
      [-0.2, -0.3, 0],
      [
        ring(-0.46, 0.16, 0.13, 0, 0, 0.6),
        ring(-0.16, 0.32, 0.24, 0, 0, 0.85),
        ring(0.2, 0.34, 0.26, 0),
        ring(0.42, 0.18, 0.15, 0, 0, 1.15),
      ],
    )
    part.use(plates)
    shingle(part, [0.02, 0.36, half + 0.52], 1.5, 0.3, 0.52, 0.28, 1)
    shingle(part, [-0.26, 0.24, half + 0.42], 2.4, 0.36, 0.5, 0.22, 0.85)
  },
  /** 낮게 내민 머리. 찌그러진 물받이가 삿갓처럼 덮었고 그 밑이 비어 어둡다. 목뼈가 원점이다 */
  millHead({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.35, 0.1], rust: 0.6, wear: 0.4 })
    part.at([0, 0, -WHEEL.half - 0.36], [-0.12, 0, 0], () => {
      part.use(coreOf(colors))
      lay(
        part,
        [-0.3, 0.02, 0],
        [0, Math.PI / 2 + 0.1, 0],
        [ring(0, 0.24, 0.24, 0, 0, 0.8), ring(0.4, 0.17, 0.18), ring(0.62, 0.15, 0.16)],
      )
      // 우그러진 덮개. 앞이 들리고 한쪽 귀가 접혔다
      part.use({ ...crust(colors), color: times(colors.shell, 0.42) })
      lay(
        part,
        [-0.1, 0.2, 0],
        [0, Math.PI / 2 + 0.16, 0.1],
        [
          ring(-0.24, 0.06, 0.2, 0.02, 0, 0.8),
          ring(0.12, 0.09, 0.32, 0, 0),
          ring(0.56, 0.05, 0.3, 0.03, 0, 1.15),
        ],
      )
      shingle(part, [0.14, 0.18, -0.28], -1.5, 0.12, 0.42, 0.26, 0.95)
      shingle(part, [0.06, 0.16, 0.27], 1.6, 0.2, 0.3, 0.22, 0.85)
      // 물갈퀴 같은 아래턱의 쇠살 셋
      part.use(ironOf(colors, 0.36))
      for (const [z, long] of [
        [-0.14, 0.46],
        [0, 0.54],
        [0.13, 0.4],
      ]) {
        beam(part, [0.02, -0.12, z], [0.1 + 0.6 * long, -0.34, z * 1.2], 0.05, 0.03)
      }
    })
  },
  /** 굴대에 매달려 늘 아래로 처지는 것: 끊긴 사슬, 물풀, 끌려온 나무 조각 */
  millDrag({ part, colors, rng }: Workshop) {
    const { half, hub } = WHEEL
    part.use(ironOf(colors, 0.36))
    links(part, [-0.06, -hub, -half - 0.3], [-0.12, -1.42, -half - 0.34], 8, 0.062)
    links(part, [0.1, -0.2, half + 0.3], [0.04, -1.1, half + 0.34], 6, 0.058)
    part.use(rotten(colors, 0.45))
    beam(part, [-0.34, -1.4, -half - 0.34], [0.12, -1.5, -half - 0.36], 0.08, 0.06)
    part.use(matte(times(colors.foes.reed, 0.42), 0.95))
    for (const side of [-1, 1]) {
      fringe(part, rng, {
        ...{ y: -0.24, z: side * (half + 0.34), rx: 0.26, rz: 0.2 },
        ...{ count: 7, drop: [0.3, 0.8], out: 0.03, blunt: 0.35 },
      })
    }
  },
  /** 뿌리처럼 마디진 위팔. 팔꿈치가 y −0.98이다 */
  millUpper({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-1, 0], rust: 0.5, wear: 0.4 })
    part.use(TINTED)
    forge(part, [
      ring(-1.06, 0.15, 0.15, 0, 0, 0.65),
      ring(-0.9, 0.2, 0.2, -0.01, 0, 1),
      ring(-0.72, 0.13, 0.14, 0.02, 0, 0.7),
      ring(-0.46, 0.22, 0.22, 0.03, 0, 1.05),
      ring(-0.24, 0.17, 0.17, 0, 0, 0.8),
      ring(0.02, 0.27, 0.26, 0, 0, 1.1),
      ring(0.22, 0.17, 0.17, 0, 0, 0.9),
    ])
    part.use(ironOf(colors, 0.34))
    lay(
      part,
      [0.01, -0.34, 0],
      [0, 0.16, 0.1],
      [ring(-0.06, 0.24, 0.24, 0, 0, 0.8), ring(0.06, 0.25, 0.25, 0, 0, 1.1)],
    )
    part.use({ ...crust(colors), color: times(colors.shell, 0.42) })
    shingle(part, [-0.16, 0.18, 0], Math.PI, 0.3, 0.44, 0.24, 1)
  },
  /** 손목으로 갈수록 굵어지는 아래팔. 끊긴 족쇄 사슬을 감았다. 손목이 y −0.96이다 */
  millLower({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-1, 0], rust: 0.55, wear: 0.4 })
    part.use(TINTED)
    forge(part, [
      ring(-0.99, 0.18, 0.18, 0, 0, 0.7),
      ring(-0.78, 0.27, 0.25, 0, 0, 1),
      ring(-0.5, 0.24, 0.23, -0.02, 0, 0.9),
      ring(-0.28, 0.16, 0.16, -0.02, 0, 0.7),
      ring(-0.04, 0.2, 0.2, -0.03, 0, 1),
      ring(0.12, 0.13, 0.13, -0.02, 0, 0.9),
    ])
    part.use(ironOf(colors, 0.36))
    for (const [y, tilt] of [
      [-0.84, 0.14],
      [-0.62, -0.18],
    ]) {
      lay(
        part,
        [0, y, 0],
        [0, tilt, 0.5 * tilt],
        [ring(-0.055, 0.29, 0.275, 0, 0, 0.75), ring(0.055, 0.29, 0.275, 0, 0, 1.1)],
      )
    }
    links(part, [0.22, -0.84, -0.18], [0.34, -1.24, -0.24], 3, 0.052)
    // 팔꿈치의 옹이
    part.use(rotten(colors, 0.4))
    part.spike([-0.12, 0, 0], [-0.4, 0.14, 0], 0.13, 5, 1.1)
  },
  /** 바퀴살을 움켜쥐는 갈퀴손. 굵은 손가락 셋이 앞으로 굽고 엄지가 맞선다. y −0.42가 바닥이다 */
  millHand({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.45, 0], rust: 0.5, wear: 0.6 })
    part.use({ ...crust(colors), color: times(colors.shell, 0.3) })
    forge(part, [
      ring(-0.24, 0.17, 0.25, 0.03, 0, 0.8),
      ring(-0.08, 0.2, 0.26, 0.02),
      ring(0.06, 0.17, 0.18, 0, 0, 0.8),
    ])
    part.use(wornIron(colors, 0.36))
    for (const [z, out, low] of [
      [-0.2, 0.3, -0.36],
      [0, 0.36, -0.38],
      [0.2, 0.3, -0.34],
    ]) {
      beam(part, [0.06, -0.16, z], [out, low + 0.12, 1.1 * z], 0.09, 0.085, 0.85)
      beam(part, [out - 0.02, low + 0.16, 1.1 * z], [out - 0.1, -0.4, 1.12 * z], 0.08, 0.05, 1.15)
    }
    beam(part, [-0.08, -0.16, 0.12], [-0.1, -0.39, 0.06], 0.085, 0.055, 0.95)
  },
  /** 테에 걸쳐 못 박은 외피판. 가운데가 원점이고 겉이 +x(바깥)다 */
  millPlate({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-2, -1.9], rust: 0.45, wear: 0.35 })
    const [face, edge] = [plateFace(colors), plateRim(colors)]
    part.at([0, 0, 0], [0, Math.PI / 2, 0], () => {
      part.use(edge)
      hull(part, [
        { y: -0.1, hx: 0.5, hz: 0.52, cut: 0.1, tone: 0.8 },
        { y: 0.03, hx: 0.54, hz: 0.56, cut: 0.14 },
      ])
      part.use({ ...face, edge: 1.35 })
      for (const [x, z, lean] of [
        [-0.27, 0.02, 0.05],
        [0.26, -0.03, -0.06],
      ]) {
        part.at([x, 0, z], [lean, lean, 0], () => {
          hull(part, [
            { y: 0.0, hx: 0.24, hz: 0.51, cut: 0.09 },
            { y: 0.1, hx: 0.2, hz: 0.47, cut: 0.08 },
          ])
        })
        for (const side of [-0.32, 0.32]) rivet(part, [x, 0.07, side], [x, 0.18, side], 0.065)
      }
    })
    // 테의 옆을 문 꺾쇠
    part.use(ironOf(colors, 0.34))
    for (const side of [-1, 1]) {
      beam(part, [0.02, 0, 0.52 * side], [-0.42, 0, 0.5 * side], 0.09, 0.07)
    }
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
