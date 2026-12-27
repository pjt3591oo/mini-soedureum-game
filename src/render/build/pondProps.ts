// 못골에만 있는 소품(04의 9.2절 26~28번): 기운 수차, 나무 잔교, 물풀.
import type { Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import { pile } from './pondGothic.ts'
import { beam, box, lathe, leaned } from './pondKit.ts'

/** 수차가 선 자리에서 뒤로 기운 각(04의 9.2절) */
export const WHEEL_TILT = (12 * Math.PI) / 180

/**
 * 수차 지름 6.0 × 1.0. 바퀴의 판이 x–y로 서고 위가 뒤(−z)로 12° 기울었다. 살은 여덟이다.
 * 바닥이 y = 0이므로 물에 놓으면 바퀴의 아래가 잠긴다
 */
export const waterWheel: Model = (kit, { width, depth }) => {
  const wood = kit.of('wood')
  const iron = kit.of('iron')
  const RIM = 16
  const radius = width / 2
  const mid = radius - 0.15
  const cheek = 0.31 * depth
  const spin = kit.between(0, Math.PI / 8)
  const lost = Math.floor(kit.between(0, RIM))
  const at = (i: number, r: number, z: number): Point => {
    const angle = spin + (i / RIM) * 2 * Math.PI
    return [r * Math.cos(angle), radius + r * Math.sin(angle), z]
  }
  kit.at(leaned(-WHEEL_TILT, 0, 0), () => {
    for (const side of [-1, 1]) {
      const z = side * cheek
      for (let i = 0; i < RIM; i++) {
        // 부러져 나간 테 한 토막
        if (side > 0 && i === lost) continue
        beam(
          kit,
          'wood',
          at(i, mid, z),
          at(i + 1, mid, z),
          [0.29, 0.13],
          0,
          i % 2 === 0 ? 1.12 : 0.92,
        )
        // 테의 이음마다 쇠가 물려 있다
        if (i % 2 === 0) {
          beam(kit, 'iron', at(i, mid - 0.17, z), at(i, mid + 0.15, z), [0.18, 0.18], 0, 1.4)
        }
      }
      for (let i = 0; i < 8; i++) {
        beam(kit, 'wood', at(2 * i, 0.25, z), at(2 * i, mid, z), [0.15, 0.12], 0, 1.05)
      }
      // 바퀴를 받친 두 다리
      const out = side * 0.46 * depth
      for (const x of [-1, 1]) {
        beam(
          kit,
          'wood',
          [x * 0.3 * width, 0, out],
          [0, radius, out],
          [0.22, 0.08 * depth],
          0,
          0.72,
        )
      }
    }
    // 물받이 널. 몇 장은 떨어져 나갔다
    for (let i = 0; i < RIM; i++) {
      if (i === lost || kit.between(0, 1) < 0.16) continue
      beam(
        kit,
        'wood',
        at(i + 0.5, mid - 0.42, 0),
        at(i + 0.5, mid + 0.13, 0),
        [0.07, 2 * cheek - 0.13],
        0,
        kit.between(0.7, 1.15),
      )
    }
    // 축과 바퀴통
    kit.at(
      ([x, y, z]) => [x, radius - z, y],
      () => {
        const half = depth / 2
        lathe(
          iron,
          8,
          [
            { y: -half, radius: 0.13 },
            { y: half, radius: 0.13, tone: 1.6 },
          ],
          { caps: 'both', tone: 1.3 },
        )
        lathe(
          wood,
          8,
          [
            { y: -cheek - 0.1, radius: 0.36 },
            { y: cheek + 0.1, radius: 0.36 },
          ],
          { caps: 'both' },
        )
      },
    )
  })
  for (let i = 0; i < 3; i++) {
    box(
      wood,
      [kit.between(-2, 2), 0.05, 0.35 * depth + kit.between(0, 0.35)],
      [kit.between(0.5, 0.9), 0.09, 0.16],
      0.8,
    )
  }
}

/**
 * 나무 잔교 2.0 × 0.6 × 4.0. 길이가 z이고 널이 x로 놓인다. 널의 윗면이 `height`다.
 * 둑길에 덮어 놓을 때는 `height`를 0.12쯤으로 준다. 말뚝은 y = 0 아래로 1.2 m 더 내려간다
 */
export const jetty: Model = (kit, { width, height, depth }) => {
  const wood = kit.of('wood')
  const half = depth / 2
  for (const side of [-1, 1]) {
    beam(
      kit,
      'wood',
      [side * 0.32 * width, height - 0.17, -half],
      [side * 0.32 * width, height - 0.17, half],
      [0.18, 0.16],
      0,
      0.7,
    )
    const posts = Math.max(2, Math.round(depth / 2) + 1)
    for (let i = 0; i < posts; i++) {
      const z = -half + 0.14 + ((depth - 0.28) * i) / (posts - 1)
      // 한쪽 말뚝만 널 위로 솟아 잔교의 가장자리를 알린다
      const top = height + (side < 0 || i === 0 ? 0.44 : 0.1) + kit.between(-0.08, 0.08)
      pile(kit, side * (width / 2 - 0.12), z, -1.2, top)
    }
  }
  const count = Math.max(2, Math.round(depth / 0.4))
  const pitch = depth / count
  const lost = Math.floor(kit.between(1, count - 1))
  for (let i = 0; i < count; i++) {
    const z = -half + (i + 0.5) * pitch
    // 빠진 자리에는 부러진 널의 한쪽 끝만 남았다
    const isLost = i === lost
    const long = (width - 0.3) * (isLost ? 0.36 : kit.between(0.93, 1))
    const x = isLost ? -0.3 * width : kit.between(-0.03, 0.03)
    wood.block(
      [x, height - 0.04, z],
      [long, 0.08, pitch - kit.between(0.05, 0.11)],
      0.025,
      kit.between(0.8, 1.25),
      kit.between(-0.03, 0.03),
      [0, isLost ? 0.05 : 0],
    )
  }
}

/** 물풀 0.8 × 1.2 × 0.8. 칼날 같은 잎 일곱 */
export const waterReed: Model = (kit, { width, height, depth }) => {
  const plant = kit.of('plant')
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4 + kit.between(-0.3, 0.3)
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    const tall = height * (i === 0 ? 1 : kit.between(0.6, 0.94))
    const lean = i === 0 ? 0.25 : kit.between(0.55, 0.95)
    /** 잎의 가운데 선. 끝으로 갈수록 밖으로 휜다 */
    const spine = (t: number): Point => {
      const out = 0.08 + (0.5 * lean - 0.08) * t * t
      return [c * out * width, tall * t, s * out * depth]
    }
    const ring = (t: number, wide: number): Point[] => {
      const [x, y, z] = spine(t)
      return [
        [x - s * wide, y, z + c * wide],
        [x + c * wide * 0.4, y, z + s * wide * 0.4],
        [x + s * wide, y, z - c * wide],
        [x - c * wide * 0.3, y, z - s * wide * 0.3],
      ]
    }
    const [low, bend, tip] = [ring(0, 0.06), ring(0.55, 0.085), spine(1)]
    const tone = kit.between(0.75, 1.25)
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4
      plant.face([low[next], bend[next], bend[k], low[k]], tone * 0.8)
      plant.face([bend[next], tip, bend[k]], tone * (k < 2 ? 1.3 : 1.05))
    }
  }
}
