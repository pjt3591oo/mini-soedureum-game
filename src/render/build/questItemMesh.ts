// 의뢰가 되찾아 달라는 물건 다섯(04의 9.6절). 어두운 땅에서도 눈에 띄게 바랜 보자기 위에 놓인다.
import type { Model } from './pondFacilities.ts'
import { beam, box, lathe, shift, turned } from './pondKit.ts'

export const QUEST_ITEM_STATES = [
  'floatTag',
  'kilnPlate',
  'potHandle',
  'valveKey',
  'moldPin',
] as const

export const questItem: Model = (kit, { width, depth }, state) => {
  // 풀어 헤친 보자기. 네 귀가 들려 있다
  const [a, b] = [width / 2, depth / 2]
  const cloth = kit.of('linen')
  const corners = [
    [-a, -0.8 * b],
    [0.85 * a, -b],
    [a, 0.8 * b],
    [-0.8 * a, b],
  ] as const
  corners.forEach(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % 4]
    cloth.face(
      [
        [0, 0.05, 0],
        [nx, 0.03, nz],
        [(x + nx) * 0.42, 0.07, (z + nz) * 0.42],
        [x, 0.03, z],
      ],
      1.3 + 0.2 * (i % 2),
    )
  })
  const up = 0.1
  if (state === 'floatTag') {
    // 배에 달던 나무 물표와 삼줄
    kit.at(turned(0.5), () => {
      box(kit.of('wood'), [0, up, 0], [0.62, 0.09, 0.3], 1.7)
      box(kit.of('brass'), [0.08, up + 0.055, 0], [0.26, 0.03, 0.18], 1.3)
      box(kit.of('char'), [-0.22, up + 0.05, 0], [0.08, 0.03, 0.08])
      beam(kit, 'sack', [-0.22, up + 0.06, 0], [-0.42, 0.08, 0.2], [0.04, 0.04], 0, 1.3)
      beam(kit, 'sack', [-0.42, 0.08, 0.2], [-0.12, 0.08, 0.34], [0.04, 0.04], 0, 1.3)
    })
  } else if (state === 'kilnPlate') {
    // 가마의 이름을 새긴 쇠패
    kit.at(turned(-0.35), () => {
      box(kit.of('iron'), [0, up, 0], [0.56, 0.07, 0.42], 2)
      box(kit.of('brass'), [0, up + 0.04, -0.08], [0.4, 0.03, 0.06], 1.2)
      box(kit.of('brass'), [0, up + 0.04, 0.05], [0.28, 0.03, 0.06], 1.2)
      for (const x of [-0.23, 0.23]) {
        for (const z of [-0.16, 0.16]) box(kit.of('brass'), [x, up + 0.045, z], [0.05, 0.04, 0.05])
      }
    })
  } else if (state === 'potHandle') {
    // 도가니를 들던 쇠 손잡이
    beam(kit, 'iron', [-0.3, 0.1, 0.12], [-0.22, 0.38, 0], [0.08, 0.08], 0.01, 2)
    beam(kit, 'iron', [-0.22, 0.38, 0], [0.22, 0.38, 0], [0.08, 0.08], 0.01, 2)
    beam(kit, 'iron', [0.22, 0.38, 0], [0.3, 0.1, 0.12], [0.08, 0.08], 0.01, 2)
    beam(kit, 'wood', [-0.14, 0.38, 0], [0.14, 0.38, 0], [0.13, 0.13], 0.02, 1.8)
  } else if (state === 'valveKey') {
    // 바람길을 여닫는 열쇠
    kit.at(turned(0.7), () => {
      beam(kit, 'brass', [-0.34, up, 0], [0.26, up, 0], [0.08, 0.08], 0.01, 1.2)
      beam(kit, 'brass', [-0.34, up, -0.2], [-0.34, up, 0.2], [0.09, 0.09], 0.01, 1.2)
      box(kit.of('brass'), [0.26, up, 0.08], [0.09, 0.08, 0.14], 1.1)
      box(kit.of('brass'), [0.13, up, 0.07], [0.06, 0.08, 0.1], 1.1)
    })
  } else {
    // 거푸집의 두 짝을 맞추는 핀 둘
    for (const [x, z, tall] of [
      [-0.12, -0.05, 0.42],
      [0.16, 0.1, 0.3],
    ]) {
      kit.at(shift(x, 0.04, z), () =>
        lathe(kit.of('iron'), 7, [
          { y: 0, radius: 0.13, tone: 1.9 },
          { y: 0.07, radius: 0.13, tone: 2.1 },
          { y: 0.08, radius: 0.075, tone: 1.8 },
          { y: tall, radius: 0.035, tone: 2.1 },
        ]),
      )
    }
  }
}
