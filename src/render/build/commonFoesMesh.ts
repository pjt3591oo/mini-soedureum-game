// 가장 자주 나오는 비틀쇠, 뚜껑지기, 튐쇠의 파트 형상과 공용 팔(04의 10.2·10.5절). 셋은 떼로 나오므로 머리와 어깨, 등, 팔의
// 끝을 세 벌씩 두고 개체마다 바꿔 끼운다. 한 몸은 어두운 속심, 그 위의 갈비와 판, 매달린 조각의 세 크기로 짓는다.
// 치수는 m, +x가 앞, +z가 오른쪽이다. 껍데기의 색은 인스턴스에서 받아 지역마다 달라진다.
import { hash } from '../../shared/hash.ts'
import { createRng, type RngState } from '../../shared/rng.ts'
import { drum, hull } from './delveFoesMesh.ts'
import { CRACK_WIDTH, crackOf, cut, TINTED, times, tintedCrust } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder, Ring } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'
import { beam } from './regionFoesMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

/** 단면 하나: 높이, 앞뒤와 옆의 반폭, 옮긴 자리, 명암 */
export const ring = (y: number, hx: number, hz: number, x = 0, z = 0, tone = 1): Ring => ({
  ...{ y, hx, hz, x, z, tone },
})
/** 두드려 만든 덩이. 가까이서는 면이 어긋나고 얼룩지며, 윤곽만 쓰는 메시는 곧은 덩이다 */
export function forge(part: PartBuilder, rings: readonly Ring[], tone = 1, scatter = 0.01): void {
  if (part.detail !== 'full') {
    // 깎는 폭을 줄여 네 면이 제 반폭에 서게 한다. 그러지 않으면 큰 덩이의 윤곽이 1 cm 넘게 안으로 든다
    hull(
      part,
      rings.map((each) => ({ ...each, cut: 0.01 })),
      tone,
    )
    return
  }
  part.loft(rings, tone, scatter, createRng(hash('forge', rings.length, rings[0].y, rings[0].hx)))
}
/** 지역의 색을 받는 껍데기. 면의 여섯에 하나는 녹이 앉아 짙다 */
export const skinOf = (colors: PartPalette): Finish => ({
  ...tintedCrust(colors),
  smooth: 0.35,
  rust: { color: [0.06, 0.036, 0.026], share: 0.15, clean: [0.68, 1.2] },
})
/** 판 사이로 드러난 그을린 속심 */
export const coreOf = ({ shell }: PartPalette): Finish => ({
  color: times(shell, 0.1),
  rough: 0.7,
  smooth: 0.4,
})
/** 매단 쇠붙이. 닳은 모서리만 밝다 */
export const ironOf = ({ shell }: PartPalette, k = 0.26): Finish => ({
  color: times(shell, k),
  rough: 0.5,
  edge: 1.9,
})
/** 기름과 그을음에 전 헝겊 */
export const ragOf = ({ leather }: PartPalette, k = 0.45): Finish => ({
  color: times(leather, k),
  rough: 0.95,
})

/** 찢긴 자락 한 가닥. `yaw`가 바깥이고 아래로 갈수록 좁아진다. `flare`만큼 끝이 밖으로 들린다 */
export function tatter(
  part: PartBuilder,
  at: Point,
  yaw: number,
  long: number,
  wide: number,
  flare = 0.1,
  skew = 0,
  tone = 1,
): void {
  part.at(at, [yaw, -flare, 0], () => {
    const loops = (
      [
        [0, 0.012, 0, 0.016, wide],
        [0.025, -0.55 * long, 0.4 * skew, 0.02, 0.86 * wide],
        [0, -long, skew, 0.008, 0.3 * wide],
      ] as const
    ).map(([x, y, z, hx, hz]): Point[] => [
      [x + hx, y, z - hz],
      [x + hx, y, z + hz],
      [x - hx, y, z + hz],
      [x - hx, y, z - hz],
    ])
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        // 위 마디가 아래 마디의 그늘을 만든다
        part.face(
          [loops[k + 1][i], loops[k][i], loops[k][j], loops[k + 1][j]],
          tone * (k ? 0.72 : 1) * (i % 2 ? 0.8 : 1),
        )
      }
    }
    part.face([...loops[0]].reverse(), tone)
    part.face(loops[2], 0.6 * tone)
  })
}
/** 고리가 번갈아 누운 사슬 */
export function links(part: PartBuilder, from: Point, to: Point, count: number, half = 0.034) {
  for (let i = 0; i < count; i++) {
    const at = (t: number): Point => [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
      from[2] + (to[2] - from[2]) * t,
    ]
    const wide = i % 2 ? half : 0.55 * half
    beam(part, at(i / count), at((i + 0.86) / count), wide, wide, i % 2 ? 1.1 : 0.7)
  }
}
/** 갈비 한 대. 앞이 처진 띠다 */
function rib(part: PartBuilder, y: number, hx: number, hz: number, tilt: number, x = 0, roll = 0) {
  part.at([x, y, 0], [0, tilt, roll], () => {
    forge(part, [ring(-0.03, hx, hz, 0, 0, 0.85), ring(0.028, hx + 0.014, hz + 0.016)])
  })
}
const isFull = (part: PartBuilder) => part.detail === 'full'

export const COMMON_FOE_SHAPES = {
  // ── 함께 쓰는 아래팔. 팔꿈치가 원점이고 손목이 y −0.4다 ─────────
  /** 헝겊을 감은 마른 팔과, 더듬는 긴 손가락 */
  strapForearm({ part }: Workshop) {
    part.use(TINTED)
    forge(part, [
      ring(-0.42, 0.034, 0.036, 0, 0, 0.7),
      ring(-0.27, 0.042, 0.042, 0, 0, 0.9),
      ring(-0.1, 0.06, 0.056, -0.012),
      ring(0.05, 0.044, 0.044, -0.01, 0, 1.1),
    ])
    // 뒤로 튀어나온 팔꿈치
    part.spike([-0.03, -0.03, 0], [-0.12, 0.05, 0], 0.045, 4, 1.15)
    if (isFull(part)) {
      for (const [y, tilt] of [
        [-0.2, 0.25],
        [-0.33, -0.2],
      ]) {
        part.at([0, y, 0], [0, tilt, 0], () =>
          hull(part, [ring(-0.028, 0.057, 0.056, 0, 0, 0.45), ring(0.028, 0.062, 0.06, 0, 0, 0.6)]),
        )
      }
    }
    forge(part, [ring(-0.5, 0.036, 0.062, 0.014, 0, 0.8), ring(-0.39, 0.042, 0.046)])
    for (const [z, long] of [
      [-0.05, 0.17],
      [0, 0.21],
      [0.05, 0.18],
    ]) {
      const tip: Point = [0.09, -0.48 - long, z * 1.7]
      part.spike([0.016, -0.47, z], tip, 0.026, 4, 1.05)
    }
    part.spike([0.03, -0.43, -0.03], [0.13, -0.53, -0.05], 0.026, 4, 0.9)
  },
  /** 벌어진 소매 판과 네모난 주먹 */
  plateForearm({ part }: Workshop) {
    part.use(TINTED)
    forge(part, [ring(-0.44, 0.045, 0.046, 0, 0, 0.35), ring(0.04, 0.054, 0.054, 0, 0, 0.35)])
    forge(part, [
      ring(-0.37, 0.09, 0.086, 0.004, 0, 0.8),
      ring(-0.22, 0.064, 0.066, 0, 0, 0.95),
      ring(-0.06, 0.082, 0.08, -0.008),
      ring(0.02, 0.07, 0.07, -0.01, 0, 1.15),
    ])
    part.spike([-0.05, -0.05, 0], [-0.15, 0.08, 0], 0.055, 4, 1.2)
    forge(part, [
      ring(-0.56, 0.062, 0.082, 0.014, 0, 0.75),
      ring(-0.49, 0.08, 0.096, 0.01),
      ring(-0.41, 0.06, 0.066, 0, 0, 0.5),
    ])
    hull(part, [ring(-0.55, 0.018, 0.076, 0.088, 0, 0.8), ring(-0.48, 0.022, 0.084, 0.094, 0, 1.2)])
  },

  // ── 비틀쇠 ────────────────────────────────────
  /** 옆으로 벌어진 골반과 앞뒤의 헝겊 */
  shamblerHips({ part }: Workshop) {
    part.use(TINTED)
    forge(part, [
      ring(-0.15, 0.07, 0.11, 0, 0, 0.6),
      ring(-0.04, 0.115, 0.185, 0, 0, 0.95),
      ring(0.06, 0.12, 0.2, -0.01, 0, 1.1),
      ring(0.12, 0.08, 0.13, 0, 0, 0.6),
    ])
    for (const side of [-1, 1]) {
      part.spike([-0.02, 0.04, side * 0.15], [-0.07, 0.16, side * 0.26], 0.06, 4, 1.2)
    }
    tatter(part, [0.1, 0.05, -0.02], 0.1, 0.42, 0.075, 0.12, 0.04, 0.8)
    tatter(part, [-0.11, 0.05, 0.05], Math.PI - 0.2, 0.36, 0.09, 0.16, -0.05, 0.7)
  },
  /** 마른 허리 위로 갈비가 선 굽은 흉통. 어깨의 덩이는 벌마다 따로 얹는다 */
  shamblerChest({ part, colors, rng }: Workshop) {
    part.use(coreOf(colors))
    forge(part, [
      ring(-0.28, 0.07, 0.085, -0.01),
      ring(-0.1, 0.08, 0.105, 0.01, 0, 1.3),
      ring(0.08, 0.13, 0.18, 0.005),
      ring(0.28, 0.13, 0.2, -0.02),
    ])
    part.use(skinOf(colors))
    rib(part, -0.06, 0.112, 0.145, 0.2, 0.01)
    rib(part, 0.04, 0.142, 0.19, 0.22, 0.005, -0.05)
    rib(part, 0.14, 0.162, 0.225, 0.22, 0, -0.08)
    // 목덜미까지 흘러 덮은 등판. 왼쪽이 높다
    forge(part, [
      ring(0.2, 0.15, 0.24, -0.02, 0, 0.7),
      ring(0.3, 0.185, 0.28, -0.035, -0.02),
      ring(0.42, 0.135, 0.2, -0.06, -0.05, 1.1),
      ring(0.49, 0.06, 0.09, -0.08, -0.06, 1.2),
    ])
    for (const [z, lift] of [
      [0.3, 0],
      [-0.31, 0.04],
    ]) {
      forge(part, [
        ring(0.12 + lift, 0.07, 0.066, 0, z, 0.7),
        ring(0.25 + lift, 0.1, 0.09, -0.005, z),
        ring(0.35 + lift, 0.06, 0.06, -0.015, z * 0.94, 1.15),
      ])
    }
    // 배를 잇는 힘줄과 등뼈의 마디
    if (part.detail !== 'shell') {
      for (const z of [-1, 1]) beam(part, [0.03, -0.27, z * 0.075], [0.07, -0.02, z * 0.13], 0.026)
      for (const y of [-0.2, -0.08, 0.04]) {
        part.spike([-0.07, y, 0], [-0.2, y + 0.06, 0], 0.045, 4, 1.1)
      }
    }
    part.use(crackOf(colors))
    part.crack(
      [
        [1, 0.4, 0.12],
        [1, 0.31, 0.02],
        [1, 0.24, 0.08],
        [1, 0.05, 0],
      ],
      [-1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
  },
  /** 첫째 벌의 머리: 가슴 앞으로 길게 흘러내리다 굳은 촛농 */
  shamblerHead({ part, colors }: Workshop) {
    part.use(coreOf(colors))
    beam(part, [-0.24, -0.02, 0], [0.02, 0.05, 0], 0.09, 0.07)
    part.use(skinOf(colors))
    forge(part, [
      ring(-0.1, 0.05, 0.06, 0.08, 0.01, 0.6),
      ring(0.02, 0.095, 0.1, 0.05, 0, 0.85),
      ring(0.12, 0.12, 0.125, 0.0),
      ring(0.21, 0.07, 0.085, -0.07, -0.02, 1.15),
    ])
    part.at([0.09, 0.12, 0], [0, 0.55, 0], () =>
      hull(part, [ring(-0.02, 0.075, 0.13, 0, 0, 0.7), ring(0.03, 0.06, 0.115, 0, 0, 1.2)]),
    )
    for (const [x, z, low, half] of [
      [0.12, 0.0, -0.3, 0.05],
      [0.09, 0.075, -0.2, 0.04],
      [0.09, -0.08, -0.13, 0.042],
      [-0.02, 0.105, -0.12, 0.035],
      [-0.03, -0.105, -0.17, 0.035],
    ]) {
      part.spike([x, 0.03, z], [x + 0.03, low, z * 1.1], half, 4, 0.9)
    }
  },
  /** 둘째 벌의 머리: 엎어진 채 눌어붙은 도가니를 뒤집어썼다 */
  shamblerPail({ part, colors }: Workshop) {
    part.use(coreOf(colors))
    beam(part, [-0.24, -0.04, 0], [0.03, 0.06, 0], 0.075, 0.07)
    beam(part, [0.02, 0.1, 0], [0.09, -0.12, 0.01], 0.075, 0.03, 1.4)
    const [skin, dark] = [skinOf(colors), coreOf(colors)]
    part.at([0.05, 0.02, 0], [0.25, 0.42, 0.14], () => {
      drum(
        part,
        8,
        [
          { y: 0.02, r: 0.15, finish: dark },
          { y: 0, r: 0.185, finish: skin, tone: 0.8 },
          { y: 0.05, r: 0.18, finish: skin, tone: 0.55 },
          { y: 0.06, r: 0.15, finish: skin },
          { y: 0.2, r: 0.125, finish: skin, tone: 1.15 },
          { y: 0.26, r: 0.075, finish: skin, tone: 0.5 },
          { y: 0.255, r: 0.001, finish: skin },
        ],
        [0.8, 1.1, 0.92, 1.18, 0.74, 1, 1.12],
      )
      // 테에서 넘쳐 굳은 줄기
      part.use(skin)
      part.spike([0.13, 0.04, 0.05], [0.17, -0.14, 0.06], 0.04, 4)
      part.spike([0.0, 0.04, -0.15], [0.02, -0.2, -0.17], 0.045, 4)
      part.spike([-0.1, 0.2, 0.02], [-0.2, 0.31, 0.06], 0.04, 4, 1.2)
    })
  },
  /** 셋째 벌의 머리: 좁고 납작한 토막에 가로 못이 꿰였다 */
  shamblerPinned({ part, colors }: Workshop) {
    part.use(coreOf(colors))
    beam(part, [-0.24, -0.04, 0], [0.01, 0.02, 0], 0.095, 0.075)
    part.use(skinOf(colors))
    forge(part, [
      ring(-0.17, 0.045, 0.05, 0.1, 0, 0.65),
      ring(-0.02, 0.09, 0.075, 0.07, 0, 0.9),
      ring(0.12, 0.115, 0.082, 0.02),
      ring(0.25, 0.06, 0.07, -0.06, 0, 1.2),
    ])
    // 목을 두른 깃
    part.at([-0.07, -0.04, 0], [0, 0.75, 0], () =>
      forge(part, [ring(-0.04, 0.12, 0.14, 0, 0, 0.6), ring(0.03, 0.15, 0.17, 0, 0, 1.05)]),
    )
    part.use(ironOf(colors, 0.5))
    beam(part, [0.03, 0.08, -0.25], [0.05, 0.11, 0.21], 0.028, 0.028)
    beam(part, [0.029, 0.079, -0.28], [0.03, 0.081, -0.24], 0.055, 0.055, 1.2)
    links(part, [0.05, 0.1, 0.19], [0.07, -0.18, 0.2], 4, 0.03)
  },
  /** 첫째 벌의 어깨: 부푼 왼어깨와 뿔처럼 남은 탕도 둘 */
  shamblerHorn({ part, colors }: Workshop) {
    part.use(skinOf(colors))
    forge(part, [
      ring(0.02, 0.09, 0.075, 0, -0.38, 0.6),
      ring(0.18, 0.165, 0.135, 0, -0.38, 0.85),
      ring(0.36, 0.175, 0.15, -0.02, -0.34),
      ring(0.52, 0.1, 0.09, -0.05, -0.28, 1.15),
      ring(0.6, 0.04, 0.045, -0.06, -0.27, 1.2),
    ])
    part.use(cut(colors))
    part.spike([0, 0.42, -0.42], [0.07, 0.69, -0.63], 0.07, 5, 0.9)
    part.spike([-0.1, 0.44, -0.36], [-0.25, 0.75, -0.44], 0.06, 5, 0.8)
    part.use(skinOf(colors))
    for (const [x, z, low] of [
      [0.12, -0.42, -0.12],
      [-0.08, -0.47, -0.17],
    ]) {
      part.spike([x, 0.16, z], [x * 1.1, low, z * 1.05], 0.05, 4, 0.8)
    }
  },
  /** 둘째 벌의 어깨: 등을 찢고 부챗살로 휘어 선 탕도 셋 */
  shamblerRack({ part, colors }: Workshop) {
    for (const [z, lean, tall, back] of [
      [-0.2, -0.26, 0.42, -0.2],
      [-0.02, 0.0, 0.5, -0.27],
      [0.17, 0.2, 0.34, -0.2],
    ]) {
      const elbow: Point = [back - 0.1, 0.36 + 0.55 * tall, z + 0.6 * lean]
      part.use(skinOf(colors))
      beam(part, [-0.12, 0.3, z], elbow, 0.062, 0.05)
      part.use(cut(colors))
      beam(part, elbow, [back + 0.05, 0.36 + tall, z + lean], 0.046, 0.034, 0.75)
    }
    // 셋을 가로지른 부러진 띠
    part.use(ironOf(colors, 0.4))
    beam(part, [-0.27, 0.55, -0.34], [-0.29, 0.58, 0.28], 0.032, 0.026)
    part.use(ragOf(colors))
    tatter(part, [-0.28, 0.56, -0.2], Math.PI, 0.36, 0.07, 0.2, 0.05)
    if (part.detail !== 'shell') {
      tatter(part, [-0.29, 0.57, 0.14], Math.PI, 0.27, 0.06, 0.2, -0.04)
    }
  },
  /** 셋째 벌의 어깨: 두 어깨를 가로지른 굵은 멍에와 끝에 매달린 사슬 */
  shamblerYoke({ part, colors }: Workshop) {
    part.use(ironOf(colors, 0.34))
    beam(part, [-0.02, 0.5, -0.6], [-0.06, 0.41, 0.0], 0.062, 0.085)
    beam(part, [-0.06, 0.41, 0.0], [-0.02, 0.34, 0.54], 0.085, 0.062)
    part.use(cut(colors))
    beam(part, [-0.017, 0.507, -0.65], [-0.022, 0.497, -0.57], 0.085, 0.085, 0.7)
    beam(part, [-0.022, 0.345, 0.5], [-0.016, 0.332, 0.59], 0.085, 0.085, 0.7)
    part.use(ironOf(colors, 0.42))
    links(part, [-0.02, 0.46, -0.6], [0.1, 0.02, -0.62], 5)
    links(part, [-0.02, 0.3, 0.52], [0.06, 0.02, 0.53], 3)
    // 사슬 끝의 추
    part.use(skinOf(colors))
    forge(part, [ring(-0.13, 0.045, 0.045, 0.12, -0.62), ring(0.03, 0.075, 0.07, 0.1, -0.62)])
  },
  /** 등에 굳은 쇳물 혹. 지역에서는 그 지역의 조각이 대신한다 */
  shamblerHump({ part, colors, rng }: Workshop) {
    part.use(skinOf(colors))
    forge(part, [
      ring(-0.24, 0.15, 0.2, 0.02, 0, 0.65),
      ring(-0.08, 0.215, 0.24, -0.02, -0.03, 0.9),
      ring(0.06, 0.2, 0.2, -0.03, -0.07),
      ring(0.17, 0.1, 0.12, 0, -0.1, 1.15),
    ])
    // 층을 지어 흘러내린 자락
    for (const [y, z, low, half] of [
      [0.02, 0.12, -0.42, 0.065],
      [0.04, -0.06, -0.5, 0.075],
      [0, -0.2, -0.36, 0.06],
    ]) {
      part.spike([-0.17, y, z], [-0.21, low, z * 1.1], half, 5, 0.85)
    }
    part.use(crackOf(colors))
    part.crack(
      [
        [-1, 0.14, -0.14],
        [-1, 0.04, -0.06],
        [-1, -0.04, 0.03],
        [-1, -0.18, 0.1],
      ],
      [1, -0.3, 0],
      CRACK_WIDTH,
      rng,
    )
    // 거푸집의 탕구. 짧게 부러졌다. 몸 전체가 주물임을 알린다
    part.use(cut(colors))
    beam(part, [-0.14, 0.03, 0.1], [-0.3, 0.06, 0.17], 0.066, 0.05, 0.62)
  },
  /** 왼쪽 허리에서 땅까지 흘러내려 굳은 쇳물. 그쪽 다리를 끈다 */
  shamblerDrape({ part }: Workshop) {
    part.use(TINTED)
    for (const [yaw, long, wide, flare] of [
      [-1.0, 0.44, 0.085, 0.12],
      [-1.75, 0.64, 0.105, 0.2],
      [-2.5, 0.56, 0.095, 0.22],
      [-3.2, 0.4, 0.08, 0.2],
    ]) {
      const at: Point = [0.12 * Math.cos(yaw), 0.08, 0.17 * Math.sin(yaw)]
      tatter(part, at, yaw, long, wide, flare, 0.03, 1.05)
    }
  },
  /** 왼 아래팔. 쇳물이 손까지 덮어 몽둥이가 됐다 */
  shamblerClub({ part }: Workshop) {
    part.use(TINTED)
    forge(part, [
      ring(-0.64, 0.075, 0.08, 0.02, 0, 0.7),
      ring(-0.52, 0.125, 0.135, 0.01, 0, 0.95),
      ring(-0.38, 0.11, 0.115, 0, 0, 1.1),
      ring(-0.26, 0.07, 0.072, 0, 0, 0.6),
      ring(-0.08, 0.088, 0.084, -0.01),
      ring(0.05, 0.05, 0.05, 0, 0, 1.1),
    ])
    part.spike([0.05, -0.56, 0.05], [0.08, -0.74, 0.08], 0.05, 4, 0.9)
    part.spike([-0.03, -0.56, -0.05], [-0.05, -0.78, -0.07], 0.055, 4)
    part.spike([-0.07, -0.42, 0.03], [-0.2, -0.36, 0.07], 0.05, 4, 1.15)
  },
  /** 왼 아래팔이 길고 납작한 쇳조각으로 이어졌다 */
  shamblerShard({ part }: Workshop) {
    part.use(TINTED)
    forge(part, [
      ring(-0.4, 0.052, 0.045, 0, 0, 0.6),
      ring(-0.12, 0.07, 0.06, -0.01, 0, 0.95),
      ring(0.05, 0.045, 0.045, 0, 0, 1.1),
    ])
    forge(part, [
      ring(-0.86, 0.02, 0.012, 0.07, 0, 0.9),
      ring(-0.6, 0.085, 0.026, 0.035, 0, 1.15),
      ring(-0.36, 0.115, 0.036, 0, 0),
      ring(-0.26, 0.06, 0.04, -0.01, 0, 0.7),
    ])
    part.spike([-0.06, -0.42, 0], [-0.19, -0.27, 0], 0.045, 4, 1.1)
  },
  /** 왼 손목의 끊긴 족쇄와 쇠공이 */
  shamblerShackle({ part }: Workshop) {
    part.use(TINTED)
    forge(part, [
      ring(-0.42, 0.045, 0.045, 0, 0, 0.7),
      ring(-0.12, 0.068, 0.062, -0.01, 0, 0.95),
      ring(0.05, 0.045, 0.045, 0, 0, 1.1),
    ])
    hull(part, [ring(-0.36, 0.085, 0.085, 0, 0, 0.8), ring(-0.27, 0.085, 0.085, 0, 0, 1.2)])
    links(part, [0, -0.4, 0], [0.02, -0.62, 0], 3, 0.036)
    forge(part, [
      ring(-0.83, 0.07, 0.07, 0.03, 0, 0.7),
      ring(-0.74, 0.105, 0.105, 0.025),
      ring(-0.62, 0.06, 0.06, 0.02, 0, 1.15),
    ])
  },

  // ── 뚜껑지기 ───────────────────────────────────
  /** 넓은 골반과 겹쳐 드리운 허벅지 판 */
  lidbearerHips({ part }: Workshop) {
    part.use(TINTED)
    forge(part, [
      ring(-0.16, 0.09, 0.14, 0, 0, 0.5),
      ring(-0.02, 0.15, 0.21, 0, 0, 0.8),
      ring(0.09, 0.15, 0.2, 0, 0, 1.1),
      ring(0.15, 0.11, 0.15, 0, 0, 0.5),
    ])
    for (const [yaw, long] of [
      [1.35, 0.26],
      [-1.35, 0.3],
      [Math.PI, 0.24],
      [2.35, 0.2],
      [-2.4, 0.33],
    ]) {
      const at: Point = [0.12 * Math.cos(yaw), 0.07, 0.19 * Math.sin(yaw)]
      part.at(at, [yaw, -0.24, 0], () => {
        hull(part, [ring(-long, 0.018, 0.09, 0.03, 0, 0.75), ring(0.02, 0.03, 0.1, 0.01, 0, 1.05)])
        // 겹친 윗판은 옆에만 둔다
        if (part.detail === 'shell' || Math.abs(yaw) > 2) return
        hull(part, [ring(-0.1, 0.02, 0.1, 0.045, 0, 1), ring(0.03, 0.02, 0.09, 0.03, 0, 1.25)])
      })
    }
  },
  /** 좁은 배 위로 어깨가 떡 벌어진 상체. 머리를 받친 높은 깃이 있다 */
  lidbearerTorso({ part, colors, rng }: Workshop) {
    part.use(coreOf(colors))
    forge(part, [
      ring(-0.24, 0.1, 0.13),
      ring(0, 0.12, 0.17, 0, 0, 1.3),
      ring(0.18, 0.15, 0.24),
      ring(0.4, 0.12, 0.2, -0.01),
    ])
    part.use(skinOf(colors))
    rib(part, -0.04, 0.145, 0.19, 0.05)
    // 가슴판과 등판. 등은 가운데 이랑이 섰다
    forge(part, [
      ring(0.08, 0.155, 0.215, -0.005, 0, 0.75),
      ring(0.24, 0.215, 0.29, -0.015),
      ring(0.37, 0.2, 0.29, -0.03, 0, 1.1),
      ring(0.45, 0.13, 0.2, -0.03, 0, 1.2),
    ])
    forge(part, [
      ring(0.02, 0.03, 0.05, -0.19, 0, 0.8),
      ring(0.3, 0.05, 0.075, -0.225, 0, 1.1),
      ring(0.47, 0.03, 0.04, -0.17, 0, 1.2),
    ])
    part.at([-0.05, 0.47, 0], [0, 0.22, 0], () =>
      forge(part, [ring(-0.05, 0.14, 0.17, 0, 0, 0.6), ring(0.07, 0.165, 0.2, -0.01, 0, 1.15)]),
    )
    // 어깨마다 겹친 판 둘
    for (const side of [-1, 1]) {
      part.at([-0.01, 0.35, side * 0.3], [0, 0, side * 0.5], () => {
        forge(part, [ring(-0.17, 0.12, 0.05, 0, side * 0.045, 0.7), ring(0, 0.135, 0.085)])
        forge(part, [ring(-0.05, 0.13, 0.095, 0, side * 0.02), ring(0.08, 0.085, 0.06, 0, 0, 1.2)])
      })
    }
    // 식으며 맺힌 돌기. 금보다 앞으로 나온다
    part.spike([0.16, 0.33, 0.1], [0.245, 0.27, 0.11], 0.05, 4, 1.15)
    part.spike([-0.22, 0.3, 0.03], [-0.33, 0.24, 0.03], 0.05, 4, 1.1)
    part.use(crackOf(colors))
    for (const [toward, z] of [
      [-1, 0.16],
      [-1, -0.17],
      [1, -0.08],
    ]) {
      part.crack(
        [
          [2 * toward, 0.4, z],
          [2 * toward, 0.28, z * 0.6],
          [2 * toward, 0.2, z * 0.95],
          [2 * toward, 0.03, z * 0.55],
        ],
        [-toward, 0, 0],
        CRACK_WIDTH,
        rng,
      )
    }
  },
  /** 첫째 벌의 머리: 처마를 내민 납작한 모루 */
  lidbearerHead({ part, colors }: Workshop) {
    part.use(coreOf(colors))
    forge(part, [ring(-0.08, 0.1, 0.11), ring(0.12, 0.115, 0.12, 0.02, 0, 1.2)])
    part.use(skinOf(colors))
    forge(part, [
      ring(0.08, 0.17, 0.15, 0.035, 0, 0.6),
      ring(0.13, 0.205, 0.165, 0.045),
      ring(0.18, 0.18, 0.15, 0.02, 0, 1.15),
      ring(0.25, 0.09, 0.1, -0.02, 0, 1.2),
    ])
    for (const [z, low] of [
      [-0.09, -0.07],
      [0.02, -0.12],
      [0.1, -0.03],
    ]) {
      part.spike([0.17, 0.11, z], [0.19, low, z], 0.034, 4, 0.8)
    }
    beam(part, [-0.12, 0.13, 0], [-0.27, 0.2, 0], 0.075, 0.04, 1.1)
  },
  /** 둘째 벌의 머리: 이랑이 선 둥근 투구와 목 뒤의 덮개 */
  lidbearerDome({ part, colors }: Workshop) {
    part.use(coreOf(colors))
    forge(part, [ring(-0.08, 0.1, 0.11), ring(0.1, 0.11, 0.115, 0.02, 0, 1.2)])
    const skin = skinOf(colors)
    part.at([0.01, 0.05, 0], [0, 0.12, 0], () =>
      drum(
        part,
        8,
        [
          { y: 0, r: 0.175, finish: skin, tone: 0.8 },
          { y: 0.045, r: 0.18, finish: skin, tone: 0.5 },
          { y: 0.05, r: 0.155, finish: skin },
          { y: 0.17, r: 0.13, finish: skin, tone: 1.12 },
          { y: 0.25, r: 0.06, finish: skin, tone: 1.2 },
          { y: 0.255, r: 0.001, finish: skin },
        ],
        [0.82, 1.08, 0.94, 1.16, 0.78, 1.02],
      ),
    )
    part.use(skin)
    beam(part, [0.17, 0.12, 0], [-0.02, 0.33, 0], 0.03, 0.035, 1.2)
    beam(part, [-0.02, 0.33, 0], [-0.2, 0.12, 0], 0.035, 0.03, 1.1)
    for (const z of [-0.09, 0.02, 0.12]) {
      tatter(part, [-0.14, 0.07, z], Math.PI, 0.17, 0.045, 0.35, 0, 0.9)
    }
  },
  /** 셋째 벌의 머리: 못을 박은 좁고 높은 통 */
  lidbearerCask({ part, colors }: Workshop) {
    part.use(coreOf(colors))
    forge(part, [ring(-0.08, 0.1, 0.11), ring(0.08, 0.105, 0.11, 0.02, 0, 1.2)])
    part.use(skinOf(colors))
    forge(part, [
      ring(0.0, 0.135, 0.125, 0.03, 0, 0.75),
      ring(0.2, 0.12, 0.115, 0.015),
      ring(0.33, 0.125, 0.12, -0.01, 0, 1.1),
      ring(0.35, 0.09, 0.09, -0.01, 0, 0.35),
    ])
    part.use(ironOf(colors, 0.42))
    hull(part, [ring(0.1, 0.142, 0.135, 0.024, 0, 0.8), ring(0.16, 0.14, 0.133, 0.02, 0, 1.2)])
    beam(part, [0.02, 0.13, -0.2], [0.02, 0.14, 0.21], 0.045)
    beam(part, [0.13, 0.03, 0], [0.17, 0.3, 0], 0.03, 0.024, 1.2)
  },
  /** 첫째 벌의 왼어깨: 뾰족한 탕구가 솟은 혹 */
  lidbearerSpur({ part, colors }: Workshop) {
    part.use(skinOf(colors))
    forge(part, [
      ring(0.27, 0.14, 0.1, -0.02, -0.34, 0.75),
      ring(0.42, 0.15, 0.12, -0.03, -0.31),
      ring(0.52, 0.08, 0.07, -0.04, -0.28, 1.2),
    ])
    part.use(cut(colors))
    part.spike([-0.05, 0.46, -0.31], [-0.17, 0.78, -0.42], 0.075, 5, 0.85)
    part.spike([0.04, 0.42, -0.38], [0.06, 0.58, -0.56], 0.06, 4, 0.8)
  },
  /** 둘째 벌: 등에 진 부러진 주물틀 */
  lidbearerFrame({ part, colors }: Workshop) {
    part.use(ironOf(colors, 0.36))
    beam(part, [-0.29, -0.1, -0.24], [-0.33, 0.76, -0.27], 0.045)
    beam(part, [-0.29, -0.1, 0.2], [-0.32, 0.56, 0.23], 0.045)
    beam(part, [-0.31, 0.46, -0.36], [-0.31, 0.42, 0.34], 0.042)
    beam(part, [-0.29, 0.08, -0.32], [-0.29, 0.06, 0.28], 0.04)
    part.use(skinOf(colors))
    forge(part, [
      ring(0.1, 0.05, 0.13, -0.34, -0.02, 0.7),
      ring(0.36, 0.07, 0.17, -0.35, -0.03),
      ring(0.5, 0.04, 0.1, -0.34, -0.08, 1.2),
    ])
  },
  /** 셋째 벌: 왼어깨에서 오른쪽 허리로 멘 굵은 사슬 다발 */
  lidbearerCoil({ part, colors }: Workshop) {
    part.use(ironOf(colors, 0.44))
    links(part, [-0.06, 0.5, -0.36], [-0.32, 0.24, -0.08], 3, 0.055)
    links(part, [-0.32, 0.24, -0.08], [-0.22, -0.12, 0.26], 3, 0.055)
    links(part, [-0.02, 0.5, -0.38], [0.2, 0.22, -0.16], 3, 0.055)
    // 등에 걸린 갈고리
    part.use(cut(colors))
    beam(part, [-0.32, 0.26, -0.1], [-0.4, -0.02, -0.16], 0.036, 0.034, 0.9)
    beam(part, [-0.4, -0.02, -0.16], [-0.5, 0.06, -0.22], 0.034, 0.014, 0.9)
    part.use(skinOf(colors))
    forge(part, [
      ring(0.38, 0.12, 0.09, -0.03, -0.32, 0.8),
      ring(0.5, 0.09, 0.07, -0.04, -0.3, 1.1),
    ])
  },

  // ── 튐쇠. 등뼈가 누워 있어 +y가 앞, −x가 등이다 ─────────────
  /** 깊은 가슴과 솟은 어깻죽지. 앞이 좁다 */
  lungerFore({ part, colors, rng }: Workshop) {
    part.use(coreOf(colors))
    forge(part, [
      ring(-0.36, 0.09, 0.12, -0.01),
      ring(-0.14, 0.13, 0.18, 0, 0, 1.3),
      ring(0.14, 0.17, 0.2, 0.01),
      ring(0.42, 0.08, 0.09),
    ])
    part.use(skinOf(colors))
    for (const [y, hx, hz] of [
      [-0.22, 0.13, 0.19],
      [-0.09, 0.165, 0.24],
    ]) {
      part.at([0.0, y, 0], [0, 0.28, 0], () =>
        forge(part, [ring(-0.035, hx, hz, 0, 0, 0.8), ring(0.035, hx + 0.015, hz + 0.015)]),
      )
    }
    forge(part, [
      ring(0, 0.165, 0.235, -0.02, 0, 0.75),
      ring(0.13, 0.2, 0.26, -0.035),
      ring(0.29, 0.145, 0.17, -0.02, 0, 1.1),
      ring(0.44, 0.075, 0.095, 0.01, 0, 1.1),
    ])
    for (const side of [-1, 1]) {
      forge(part, [
        ring(-0.05, 0.08, 0.06, -0.08, side * 0.25, 0.7),
        ring(0.13, 0.13, 0.1, -0.09, side * 0.25),
        ring(0.27, 0.06, 0.05, -0.05, side * 0.19, 1.15),
      ])
      // 등 쪽으로 솟은 어깨뼈
      part.spike([-0.15, 0.12, side * 0.23], [-0.33, 0.0, side * 0.31], 0.065, 4, 1.2)
    }
    part.use(crackOf(colors))
    for (const side of [-1, 1]) {
      part.crack(
        [
          [-1, 0.32, side * 0.05],
          [-1, 0.18, side * 0.12],
          [-1, 0.05, side * 0.1],
          [-1, -0.06, side * 0.17],
        ],
        [1, 0, 0],
        CRACK_WIDTH,
        rng,
      )
    }
  },
  /** 치솟은 엉덩이와 뒤로 부푼 두 볼기 */
  lungerRear({ part }: Workshop) {
    part.use(TINTED)
    forge(part, [
      ring(-0.26, 0.06, 0.08, 0.0, 0, 0.7),
      ring(-0.1, 0.13, 0.2, -0.02),
      ring(0.1, 0.13, 0.19, -0.01, 0, 0.9),
      ring(0.3, 0.09, 0.12, 0, 0, 0.6),
    ])
    for (const side of [-1, 1]) {
      forge(part, [
        ring(-0.2, 0.08, 0.06, 0, side * 0.23, 0.75),
        ring(-0.05, 0.16, 0.105, 0.0, side * 0.27),
        ring(0.13, 0.09, 0.07, 0.03, side * 0.24, 1.1),
      ])
    }
    for (const [y, tall] of [
      [-0.14, 0.12],
      [0.02, 0.15],
      [0.18, 0.12],
    ]) {
      part.spike([-0.11, y, 0], [-0.12 - tall, y - 0.08, 0], 0.055, 4, 1.15)
    }
  },
  /** 첫째 벌의 머리: 쐐기 끝의 긴 외뿔 */
  lungerHead({ part, colors }: Workshop) {
    part.use(skinOf(colors))
    forge(part, [
      ring(-0.14, 0.08, 0.09, 0, 0, 0.6),
      ring(0.02, 0.12, 0.145, -0.02),
      ring(0.18, 0.085, 0.1, 0, 0, 1.1),
      ring(0.32, 0.04, 0.045, 0.03, 0, 1.1),
    ])
    for (const side of [-1, 1]) {
      part.spike([-0.04, 0.02, side * 0.11], [-0.12, -0.2, side * 0.24], 0.055, 4, 0.9)
    }
    part.use(cut(colors)).spike([-0.05, 0.1, 0], [-0.1, 0.62, 0.02], 0.075, 5)
  },
  /** 둘째 벌의 머리: 넓은 보습과 앞으로 휜 어금니 둘 */
  lungerPlow({ part, colors }: Workshop) {
    part.use(skinOf(colors))
    forge(part, [
      ring(-0.14, 0.09, 0.1, 0, 0, 0.6),
      ring(0.03, 0.12, 0.17, -0.02),
      ring(0.2, 0.075, 0.2, 0.02, 0, 0.9),
      ring(0.33, 0.022, 0.15, 0.06, 0, 1.2),
    ])
    part.use(cut(colors))
    for (const side of [-1, 1]) {
      const bend: Point = [-0.04, 0.32, side * 0.27]
      beam(part, [-0.02, 0.1, side * 0.15], bend, 0.05, 0.04, 0.9)
      part.spike(bend, [-0.12, 0.6, side * 0.17], 0.045, 4)
    }
    part.spike([-0.1, 0.06, 0], [-0.24, 0.2, 0], 0.055, 4)
  },
  /** 셋째 벌의 머리: 위아래로 갈라진 긴 부리와 뒤로 누운 볏 */
  lungerBeak({ part, colors }: Workshop) {
    part.use(skinOf(colors))
    forge(part, [
      ring(-0.14, 0.085, 0.09, 0, 0, 0.6),
      ring(0.03, 0.13, 0.12, -0.02),
      ring(0.16, 0.09, 0.085, -0.01, 0, 1.1),
    ])
    forge(part, [
      ring(0.1, 0.05, 0.075, -0.06, 0, 0.9),
      ring(0.36, 0.036, 0.05, -0.065, 0, 1.1),
      ring(0.6, 0.012, 0.014, -0.01, 0, 1.2),
    ])
    forge(part, [ring(0.08, 0.035, 0.06, 0.07, 0, 0.7), ring(0.44, 0.012, 0.018, 0.08, 0, 0.9)])
    part.use(cut(colors))
    for (const [z, back] of [
      [-0.07, -0.26],
      [0, -0.34],
      [0.07, -0.26],
    ]) {
      part.spike([-0.1, 0.04, z], [-0.27, back + 0.06, z * 2.4], 0.045, 4, 0.85)
    }
  },
  /** 첫째 벌의 등: 비스듬히 박힌 주물 판. 위쪽 끝이 부러져 뾰족하다 */
  lungerPlate({ part, colors, rng }: Workshop) {
    part.at([0, 0, 0], [0, 0.62, 0], () => {
      part.use(skinOf(colors))
      forge(part, [
        ring(-0.055, 0.14, 0.18, 0, 0, 0.6),
        ring(0, 0.17, 0.23),
        ring(0.05, 0.12, 0.17, -0.02, 0, 1.15),
      ])
      part.use(cut(colors)).spike([-0.1, 0, 0.04], [-0.42, 0.01, 0.07], 0.085, 5, 0.85)
      part.spike([-0.12, 0, -0.1], [-0.3, 0, -0.14], 0.06, 4, 0.75)
    })
    part.use(crackOf(colors))
    part.crack(
      [
        [-1, 0.13, -0.12],
        [-1, 0.07, -0.04],
        [-1, 0.08, 0.05],
        [-1, 0, 0.13],
      ],
      [1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
  },
  /** 둘째 벌의 등: 뒤로 누워 꺾인 탕도 한 쌍 */
  lungerSprue({ part, colors }: Workshop) {
    part.use(skinOf(colors))
    forge(part, [ring(-0.14, 0.07, 0.17, 0.01, 0, 0.7), ring(0.05, 0.08, 0.14, 0, 0, 1.1)])
    for (const side of [-1, 1]) {
      const bend: Point = [-0.26, -0.03, side * 0.17]
      beam(part, [-0.02, 0, side * 0.09], bend, 0.06, 0.05)
      part.use(cut(colors))
      beam(part, bend, [-0.38, -0.24 + side * 0.05, side * 0.19], 0.048, 0.04, 0.8)
      part.use(skinOf(colors))
    }
  },
  /** 셋째 벌의 등: 뒤로 겹쳐 덮은 껍질과 낮은 이랑 */
  lungerScute({ part, colors }: Workshop) {
    part.use(skinOf(colors))
    part.at([-0.02, 0, 0], [0, -0.3, 0], () => {
      forge(part, [
        ring(-0.2, 0.05, 0.26, -0.05, 0, 0.75),
        ring(-0.02, 0.09, 0.24, -0.02),
        ring(0.13, 0.05, 0.14, 0.01, 0, 1.15),
      ])
      forge(part, [ring(-0.24, 0.05, 0.05, -0.13, 0, 0.9), ring(0.1, 0.03, 0.035, -0.08, 0, 1.25)])
    })
    part.use(cut(colors))
    for (const side of [-1, 1]) {
      part.spike([-0.05, -0.12, side * 0.21], [-0.12, -0.27, side * 0.34], 0.05, 4, 0.8)
    }
  },
  /** 마디가 진 꼬리. 끝에 갈고리가 섰다 */
  lungerTail({ part }: Workshop) {
    part.use(TINTED)
    beam(part, [-0.16, 0.04, 0], [-0.4, -0.02, 0.01], 0.085, 0.055, 0.8)
    beam(part, [-0.38, -0.02, 0.01], [-0.62, -0.15, 0], 0.07, 0.04)
    beam(part, [-0.6, -0.14, 0], [-0.8, -0.13, 0.02], 0.052, 0.03, 0.9)
    part.spike([-0.76, -0.14, 0.02], [-0.88, 0.08, 0.02], 0.05, 4, 1.2)
  },
  /** 앞다리의 아래 마디와 갈퀴 발. 팔꿈치에서 발목까지 0.44다 */
  lungerPaw({ part }: Workshop) {
    part.use(TINTED)
    forge(part, [
      ring(-0.45, 0.06, 0.056, 0.01, 0, 0.6),
      ring(-0.34, 0.04, 0.04, 0, 0, 0.85),
      ring(-0.12, 0.066, 0.056, -0.01),
      ring(0.06, 0.045, 0.045, 0, 0, 1.1),
    ])
    part.spike([-0.03, -0.06, 0], [-0.15, 0.09, 0], 0.05, 4, 1.15)
    for (const z of [-0.055, 0, 0.055]) {
      part.spike([0.03, -0.42, z], [0.2, -0.5, z * 1.9], 0.034, 4, 1.1)
    }
  },
}
