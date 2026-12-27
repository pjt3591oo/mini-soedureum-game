// 모루등과 굴림바퀴의 파트 형상(04의 10.5절). 모루등은 갈라진 큰 모루를 진 네 발의 쇠, 굴림바퀴는 물받이 판을 두른
// 물레바퀴가 굴대의 두 팔로 일어선 것이다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import type { RngState } from '../../shared/rng.ts'
import { hull, wornIron } from './delveFoesMesh.ts'
import { CRACK_WIDTH, crackOf, crust, scorched, TINTED, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

/** 물레바퀴의 치수(m). 리그와 효과가 함께 쓴다 */
export const WHEEL = { outer: 1.95, felloe: 1.62, inner: 1.36, half: 0.42, hub: 0.36 }
/** 테의 조각 하나가 덮는 각. 여덟이면 한 바퀴다 */
const SEGMENT = Math.PI / 4

export const DELVE_BOSS_SHAPES = {
  // ── 모루등 ──────────────────────────────────
  /** 누운 등뼈의 뒷몸. +y가 앞이고 +x가 배 쪽이다 */
  anvilRear({ part, rng }: Workshop) {
    part.use(TINTED).cast(
      [
        { y: -0.42, x: 0.02, rx: 0.3, rz: 0.4, tone: 0.7 },
        { y: -0.1, rx: 0.48, rz: 0.62 },
        { y: 0.3, x: -0.02, rx: 0.44, rz: 0.56 },
        { y: 0.6, x: -0.02, rx: 0.36, rz: 0.46 },
      ],
      rng,
      { sides: 11, lumps: 0.1, openTop: true },
    )
  },
  /** 모루에 눌려 넓게 퍼진 앞몸. 등(−x)에 균열이 모였다. 모루가 떨어져 나가면 드러난다 */
  anvilFore({ part, colors, rng }: Workshop) {
    part.use(crust(colors)).cast(
      [
        { y: -0.55, x: 0.0, rx: 0.4, rz: 0.52, tone: 0.8 },
        { y: -0.1, x: -0.02, rx: 0.56, rz: 0.76 },
        { y: 0.4, x: 0.0, rx: 0.54, rz: 0.78 },
        { y: 0.74, x: 0.06, rx: 0.32, rz: 0.46 },
      ],
      rng,
      { sides: 12, lumps: 0.05, openBottom: true },
    )
    // 모루를 얹던 안장. 닳아 매끈하다
    part.use(wornIron(colors, 0.42))
    for (const z of [-0.44, 0.44]) {
      part.at([-0.52, 0.12, z], [0, 0, 0], () => {
        hull(part, [
          { y: -0.44, hx: 0.14, hz: 0.1, cut: 0.03 },
          { y: 0.44, hx: 0.14, hz: 0.1, cut: 0.03 },
        ])
      })
    }
    part.use(crackOf(colors))
    for (const [z, sway] of [
      [0, 0.09],
      [-0.17, -0.06],
      [0.18, 0.06],
    ]) {
      part.crack(
        [
          [-2, 0.6, z],
          [-2, 0.34, z + sway],
          [-2, 0.06, z - sway],
          [-2, -0.24, z + sway],
          [-2, -0.46, z],
        ],
        [1, 0, 0],
        1.7 * CRACK_WIDTH,
        rng,
      )
    }
  },
  /** 낮게 내민 뭉툭한 머리. 이마가 두껍고 아래턱이 짧다 */
  anvilHead({ part, colors, rng }: Workshop) {
    part.use(scorched(colors)).cast(
      [
        { y: -0.2, x: 0.02, rx: 0.24, rz: 0.26 },
        { y: 0.2, x: 0.08, rx: 0.2, rz: 0.2 },
        { y: 0.42, x: 0.1, rx: 0.13, rz: 0.15 },
      ],
      rng,
      { sides: 8, lumps: 0.06 },
    )
    part.use(wornIron(colors, 0.5))
    part.at([-0.16, 0.18, 0], [0, 0.16, 0], () => {
      hull(part, [
        { y: -0.28, hx: 0.12, hz: 0.3, cut: 0.05 },
        { y: 0.3, hx: 0.1, hz: 0.2, cut: 0.05 },
      ])
    })
  },
  /** 갈라진 큰 모루. 원점이 허리의 가운데, 쇠뿔이 +x, 윗면이 y 0.52다. 길이 2.5 m */
  anvilBlock({ part, colors, rng }: Workshop) {
    const face = wornIron(colors, 0.66)
    const body = wornIron(colors, 0.4)
    part.use(body)
    hull(part, [
      { y: -0.52, hx: 0.66, hz: 0.5, cut: 0.1, tone: 0.8 },
      { y: -0.34, hx: 0.62, hz: 0.46, cut: 0.1 },
      { y: -0.14, hx: 0.36, hz: 0.28, cut: 0.09, tone: 0.85 },
      { y: 0.08, hx: 0.4, hz: 0.3, cut: 0.09 },
      { y: 0.2, hx: 0.72, hz: 0.42, cut: 0.08, open: true },
    ])
    part.use(face)
    hull(part, [
      { y: 0.2, x: -0.08, hx: 0.82, hz: 0.43, cut: 0.07 },
      { y: 0.52, x: -0.08, hx: 0.84, hz: 0.45, cut: 0.07 },
    ])
    // 앞으로 뻗은 쇠뿔. 눕혀 쌓는다
    part.at([0.74, 0.32, 0], [0, Math.PI / 2 - 0.07, 0], () => {
      hull(part, [
        { y: 0, hx: 0.17, hz: 0.33, cut: 0.1 },
        { y: 0.36, x: -0.03, hx: 0.13, hz: 0.24, cut: 0.08 },
        { y: 0.78, x: -0.09, hx: 0.04, hz: 0.06, cut: 0.02 },
      ])
    })
    // 뒤의 꼬리 단
    hull(part, [
      { y: 0.26, x: -1.04, hx: 0.18, hz: 0.26, cut: 0.05 },
      { y: 0.535, x: -1.04, hx: 0.18, hz: 0.28, cut: 0.05 },
    ])
    part.use(crackOf(colors))
    // 윗면을 가로질러 양옆의 허리까지 내려온 금
    for (const [x, sway] of [
      [0.22, 0.12],
      [-0.36, -0.1],
    ]) {
      part.crack(
        [
          [x, 2, -0.4],
          [x + sway, 2, -0.14],
          [x - sway, 2, 0.12],
          [x + sway * 0.6, 2, 0.4],
        ],
        [0, -1, 0],
        1.5 * CRACK_WIDTH,
        rng,
      )
      for (const side of [-1, 1]) {
        part.crack(
          [
            [x + (side > 0 ? sway * 0.6 : 0), 0.48, 2 * side],
            [x - sway * 0.6, 0.26, 2 * side],
            [x * 0.7, 0.0, 2 * side],
            [x * 0.9, -0.28, 2 * side],
          ],
          [0, 0, -side],
          1.4 * CRACK_WIDTH,
          rng,
        )
      }
    }
  },

  // ── 굴림바퀴 ─────────────────────────────────
  /** 테의 8분의 1. 원점이 바퀴의 가운데, 축이 z이고 +x에 걸친다. 물받이 판 둘이 바깥으로 나왔다 */
  millRim({ part, colors }: Workshop) {
    const wood: Finish = { color: times(colors.wood, 0.34), rough: 0.85, edge: 1.5 }
    const iron = wornIron(colors, 0.4)
    const { outer, felloe, inner, half } = WHEEL
    const steps = part.detail === 'full' ? 2 : 1
    const at = (r: number, k: number, z: number): Point => {
      const angle = SEGMENT * (k / steps - 0.5)
      return [r * Math.cos(angle), r * Math.sin(angle), z]
    }
    // 두 겹의 테. 사이가 비어 물받이가 보인다
    for (const side of [-1, 1]) {
      const [near, far] = [side * (half - 0.13), side * half]
      const [low, high] = side > 0 ? [near, far] : [far, near]
      for (let k = 0; k < steps; k++) {
        part.use(iron)
        part.face(
          [
            at(felloe, k, high),
            at(felloe, k, low),
            at(felloe, k + 1, low),
            at(felloe, k + 1, high),
          ],
          1.2,
        )
        part.face(
          [at(inner, k, low), at(inner, k, high), at(inner, k + 1, high), at(inner, k + 1, low)],
          0.5,
        )
        part.use(wood)
        part.face([
          at(felloe, k, high),
          at(felloe, k + 1, high),
          at(inner, k + 1, high),
          at(inner, k, high),
        ])
        part.face(
          [at(felloe, k + 1, low), at(felloe, k, low), at(inner, k, low), at(inner, k + 1, low)],
          0.8,
        )
      }
    }
    // 물받이 판. 뒤로 조금 누웠다
    for (const turn of [-0.25, 0.25]) {
      const angle = SEGMENT * turn
      const mid = (outer + inner) / 2
      part.at(
        [mid * Math.cos(angle), mid * Math.sin(angle), 0],
        [0, Math.PI / 2 - angle, 0],
        () => {
          part.use(wood)
          const long = outer - mid
          hull(part, [
            { y: -(mid - inner) - 0.02, hx: 0.035, hz: half - 0.04, cut: 0.015 },
            { y: long, hx: 0.045, hz: half - 0.02, cut: 0.015 },
          ])
        },
      )
    }
    // 판을 조인 쇠못
    part.use(crust(colors))
    part.spike([felloe - 0.12, 0, half - 0.02], [felloe - 0.12, 0, half + 0.05], 0.06, 4, 1.4)
    part.spike([felloe - 0.12, 0, -half + 0.02], [felloe - 0.12, 0, -half - 0.05], 0.06, 4, 1.4)
  },
  /** 지름을 가로지르는 살 하나(양쪽). 원점이 가운데이고 ±x로 뻗는다 */
  millSpoke({ part, colors }: Workshop) {
    part.use({ color: times(colors.wood, 0.42), rough: 0.85, edge: 1.5 })
    for (const turn of [Math.PI / 2, -Math.PI / 2]) {
      part.at([0, 0, 0], [0, turn, 0], () => {
        hull(part, [
          { y: 0.2, hx: 0.09, hz: 0.12, cut: 0.03, open: true },
          { y: WHEEL.inner + 0.08, hx: 0.065, hz: 0.09, cut: 0.02, open: true },
        ])
      })
    }
  },
  /** 바퀴통과 굴대. 가운데의 틈이 달아 있다. 축이 z다 */
  millHub({ part, colors }: Workshop) {
    const { hub, half } = WHEEL
    const sides = part.detail === 'full' ? 12 : 8
    const [iron, dark, hot] = [
      wornIron(colors, 0.5),
      { color: times(colors.shell, 0.14), rough: 0.6 } as Finish,
      crackOf(colors),
    ]
    const hoops: [z: number, r: number, finish: Finish, tone: number][] = [
      [-half - 0.42, 0.001, iron, 1],
      [-half - 0.42, 0.17, iron, 1],
      [-half - 0.1, 0.19, dark, 1.4],
      [-half - 0.08, hub * 0.9, iron, 1.1],
      [-half + 0.1, hub, hot, 1],
      [-half + 0.26, hub, iron, 1],
      [half - 0.26, hub, hot, 1],
      [half - 0.1, hub, iron, 1.1],
      [half + 0.08, hub * 0.9, dark, 1.4],
      [half + 0.1, 0.19, iron, 1],
      [half + 0.42, 0.17, iron, 1],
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
} as const satisfies Record<string, (workshop: Workshop) => void>
