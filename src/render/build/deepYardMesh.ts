// 새 보스가 서는 들판의 터에 흩어진 조각(04의 9.5절): 부서진 모루와 부러진 바퀴. 모두 땅에 반쯤 묻혀 발목 높이를
// 넘지 않는다. 막지 않으므로 밟고 지난다. 지역 좌표는 폭이 x, 바닥이 y = 0이다.
import { ANVIL_SHARD, WHEEL_SHARD } from '../../data/world/yardShards.ts'
import type { Point } from './meshBuilder.ts'
import type { Model } from './pondFacilities.ts'
import { beam, box, type Flat, lathe, type PondKit, prism, turned } from './pondKit.ts'

const TAU = 2 * Math.PI

/** 깨진 면. 녹슬지 않은 속이라 겉보다 밝다 */
const FRESH = 4.4

/** 놓인 크기로 늘인다. 모양은 기본 크기로 짠다 */
const sized = (kit: PondKit, k: number, draw: () => void) =>
  kit.at(([x, y, z]) => [x * k, y * k, z * k], draw)

/** `length`만큼 -x에서 +x로 누운 몸. 뒤쪽이 들리고 앞쪽이 묻힌다 */
const lying =
  (sink: number, pitch: number) =>
  ([x, y, z]: Point): Point => [
    x * Math.cos(pitch) - y * Math.sin(pitch),
    y * Math.cos(pitch) + x * Math.sin(pitch) + sink,
    z,
  ]

/** 부서진 모루의 한 조각: 뿔, 뒤축, 갈라진 윗면 */
export const anvilShard: Model = (kit, { width }, state) => {
  const iron = kit.of('iron')
  sized(kit, width / ANVIL_SHARD[0], () => {
    if (state === 'horn') {
      kit.at(lying(0.06, -0.09), () => {
        // 뿔은 끝으로 갈수록 가늘고, 부러진 쪽은 거친 네모다
        kit.at(
          ([x, y, z]) => [y - 0.1, -x, z],
          () =>
            lathe(
              iron,
              9,
              [
                { y: 0, radius: 0.25, tone: 2.8 },
                { y: 0.42, radius: 0.21, tone: 3 },
                { y: 0.7, radius: 0.12, tone: 3.3 },
                { y: 0.86, radius: 0.02 },
              ],
              { caps: 'both' },
            ),
        )
        iron.block([-0.3, 0.02, 0.02], [0.42, 0.42, 0.52], 0.05, 2.7, 0.06)
        iron.block([-0.52, 0.03, -0.06], [0.12, 0.3, 0.34], 0.03, FRESH, 0.2, [0.2, 0.3])
      })
      return
    }
    if (state === 'heel') {
      kit.at(lying(0.02, 0.13), () => {
        const side: Flat[] = [
          [-0.52, -0.2],
          [0.34, -0.2],
          [0.5, 0.02],
          [0.56, 0.24],
          [-0.46, 0.24],
        ]
        prism(iron, side, -0.3, 0.3, 2.7, 3)
        // 연장을 꽂던 네모 구멍
        box(kit.of('char'), [0.28, 0.242, 0.04], [0.13, 0.012, 0.13], 0.6)
        iron.block([-0.52, 0.02, 0.05], [0.1, 0.34, 0.46], 0.03, FRESH, 0.12, [0, 0.2])
      })
      iron.block([-0.68, 0.05, 0.3], [0.24, 0.16, 0.18], 0.03, 3, 0.8, [0.3, 0.2])
      return
    }
    // 두 쪽으로 갈라진 윗면. 금을 사이에 두고 서로 기울었다
    iron.block([-0.36, 0.1, -0.04], [0.68, 0.2, 0.62], 0.04, 3, 0.1, [0.1, -0.13])
    iron.block([0.36, 0.08, 0.06], [0.6, 0.2, 0.58], 0.04, 2.7, -0.16, [-0.12, 0.16])
    iron.block([0.0, 0.05, -0.02], [0.08, 0.2, 0.5], 0.02, FRESH, 0.05, [0, 0.1])
    iron.block([0.1, 0.05, 0.38], [0.2, 0.14, 0.16], 0.03, 3, 0.5, [0.2, 0.3])
  })
}

/** 테의 바깥 반경(m)과 한 조각이 덮는 각 */
const RIM = { radius: 1.75, tall: 0.24, wide: 0.3, half: 0.62 }

/** 부러진 물레바퀴의 한 조각: 테, 살, 통 */
export const wheelShard: Model = (kit, { width }, state) => {
  const [wood, iron] = [kit.of('wood'), kit.of('iron')]
  sized(kit, width / WHEEL_SHARD[0], () => {
    if (state === 'rim') {
      const COUNT = 5
      const step = (2 * RIM.half) / COUNT
      for (let i = 0; i < COUNT; i++) {
        const angle = -RIM.half + (i + 0.5) * step
        const y = 0.05 + 0.03 * i
        const place = (radius: number): Point => [
          radius * Math.sin(angle),
          y,
          radius * Math.cos(angle) - RIM.radius + 0.12,
        ]
        const long = RIM.radius * step
        wood.block(
          place(RIM.radius - 0.16),
          [long * 0.98, RIM.tall, RIM.wide],
          0.03,
          kit.between(1.1, 1.5),
          -angle,
        )
        // 가운데 칸은 쇠띠가 벗겨졌다
        if (i === 2) continue
        iron.block(
          place(RIM.radius + 0.02),
          [long * 1.06, RIM.tall * 1.1, 0.06],
          0.015,
          1.4,
          -angle,
        )
      }
      // 테에 남은 살의 그루터기와, 물을 받던 판
      beam(kit, 'wood', [0.1, 0.12, -0.2], [0.22, 0.07, -0.62], [0.15, 0.14], 0, 1.3)
      wood.block([-0.72, 0.13, -0.06], [0.36, 0.05, 0.42], 0.015, 1.7, 0.4, [0.12, 0.2])
      return
    }
    if (state === 'spoke') {
      beam(kit, 'wood', [-1.05, 0.03, 0.06], [0.72, 0.15, -0.05], [0.19, 0.17], 0.02, 1.4)
      // 부러진 끝은 결을 따라 셋으로 찢겼다
      for (const [dz, dy, long] of [
        [-0.06, 0.03, 0.34],
        [0.0, -0.02, 0.46],
        [0.06, 0.05, 0.24],
      ]) {
        beam(
          kit,
          'wood',
          [0.68, 0.14 + dy, -0.05 + dz],
          [0.7 + long, 0.16 + 1.4 * dy, -0.07 + 2.2 * dz],
          [0.05, 0.05],
          0,
          1.9,
        )
      }
      iron.block([-0.74, 0.06, 0.04], [0.14, 0.23, 0.25], 0.02, 1.5, -0.06, [0, 0.07])
      beam(kit, 'wood', [-0.3, 0.05, 0.42], [0.5, 0.06, 0.28], [0.13, 0.1], 0.02, 1.2)
      return
    }
    // 통: 기울어 묻힌 북 모양에 쇠테 둘, 살이 꽂혔던 그루터기 넷
    kit.at(lying(-0.06, 0.12), () => {
      lathe(wood, 12, [
        { y: 0, radius: 0.4, tone: 1.1 },
        { y: 0.26, radius: 0.4, tone: 1.4 },
      ])
      lathe(iron, 12, [
        { y: 0.16, radius: 0.44, tone: 1.5 },
        { y: 0.24, radius: 0.44, tone: 1.5 },
      ])
      lathe(iron, 8, [
        { y: 0.255, radius: 0.17, tone: 1.6 },
        { y: 0.3, radius: 0.15, tone: 0.5 },
      ])
      for (const [i, long] of [0.34, 0.6, 0.22, 0.46].entries()) {
        kit.at(turned((i / 4) * TAU + 0.5), () =>
          wood.block([0.4 + long / 2, 0.1, 0], [long, 0.15, 0.15], 0.02, 1.4, 0, [0, -0.08]),
        )
      }
    })
  })
}
