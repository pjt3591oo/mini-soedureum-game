// 종의 혀의 파트 형상(04의 10.2·10.5절). 옛 주종 장인이 허리부터 종의 추에 굳었다. 윤곽은 긴 자루 끝의 둥근 추이고,
// 그 앞 어깨에서 사람의 윗몸이 앞으로 기울어 자라 나왔다. 목이 아니라 허리가 추에 물려 있어 매달린 사람으로 읽히지 않는다.
// 목 뒤의 깃은 깨진 종의 아가리이고, 허리에 작은 종 조각이 매달렸다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import { hull } from './delveFoesMesh.ts'
import { CRACK_WIDTH, crackOf, cut, plateFace, plateRim, times } from './finishes.ts'
import { drip, faceToward, forged, rivet } from './greatBellowsMesh.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'
import { beam, fringe, grime, isFull, links, matte, mix, plate } from './regionFoesMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

/** 추의 반경(m)과 자루 한 마디의 길이(m). 리그와 연출이 함께 쓴다 */
export const TONGUE = { ball: 0.7, rod: 0.94 }

/** 종을 닦던 기름에 전 쇠. 색은 매질의 몸색이고 미끈해서 하늘과 불빛이 길게 맺힌다 */
const OILED: Finish = { color: null, rough: 0.35, smooth: 0.9 }
/** 자루와 갑옷의 두드린 쇠. 닳은 모서리가 밝다 */
const iron = ({ shell }: PartPalette, k = 0.42): Finish => ({
  color: times(shell, k),
  rough: 0.52,
  edge: 1.6,
})
/** 종의 청동. 검게 그을었다 */
const bronze = ({ foes }: PartPalette, k = 1): Finish => ({
  color: times(foes.bronze, 0.72 * k),
  rough: 0.5,
  edge: 1.5,
})
/** 흘러 굳은 쇳물 */
const slag = ({ shell, foes }: PartPalette, k = 1): Finish => ({
  color: times(mix(times(shell, 0.36), foes.slag, 0.5), k),
  rough: 0.56,
  smooth: 0.6,
})
/** 쇳물에 절어 굳은 옷 */
const cloth = ({ foes }: PartPalette, k = 1): Finish => ({
  color: times(foes.coat, k),
  rough: 0.92,
})
const DARK: Finish = { color: [0.006, 0.006, 0.007], rough: 0.9 }

/** 청동의 때. 녹이 얼룩지고 아래가 그을었다 */
const verdigris = ({ foes }: PartPalette, soot: readonly [number, number], share = 0.3) =>
  grime({
    soot,
    rust: 0.25,
    wear: 0.5,
    patch: { color: mix(times(foes.bronze, 0.6), foes.patina, 0.42), share },
  })

/** 겉에 붙는 어두운 금. 점을 차례로 잇는 가는 띠이고 `out`이 겉쪽이다. 달아오르지 않는다 */
function seam(part: PartBuilder, path: readonly Point[], out: Point, wide: number): void {
  if (!isFull(part)) return
  part.use(DARK)
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b] = [path[i], path[i + 1]]
    const [w0, w1] = [i === 0 ? 0.2 * wide : wide, i + 2 === path.length ? 0.2 * wide : wide]
    const d: Point = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const side = [
      d[1] * out[2] - d[2] * out[1],
      d[2] * out[0] - d[0] * out[2],
      d[0] * out[1] - d[1] * out[0],
    ]
    const long = Math.hypot(...side) || 1
    const at = (p: Point, w: number) =>
      [0, 1, 2].map((k) => p[k] + (side[k] / long) * w) as unknown as Point
    faceToward(part, [at(a, w0), at(a, -w0), at(b, -w1), at(b, w1)], out, 1)
  }
}

/** 깨진 작은 종. `at`이 매단 끝이다 */
function smallBell(part: PartBuilder, colors: PartPalette, rng: RngState, r: number): void {
  part.use(bronze(colors, 1.2))
  forged(
    part,
    8,
    [
      { y: -2.3 * r, rx: r * 1.12, rz: r * 1.12, tone: 0.7 },
      { y: -2 * r, rx: r * 0.92, rz: r * 0.92 },
      { y: -1 * r, rx: r * 0.72, rz: r * 0.72, tone: 1.15 },
      { y: -0.35 * r, rx: r * 0.5, rz: r * 0.5 },
    ],
    rng,
    0.1,
    2,
  )
}

export const TONGUE_SHAPES = {
  /** 맨 위의 자루 한 마디. 아래 끝이 원점이고 +y로 뻗는다. 위 끝의 고리를 사슬이 문다 */
  tongueRod({ part, colors, rng }: Workshop) {
    const { rod } = TONGUE
    part.weather = grime({ soot: [0, 0.8], rust: 0.45, wear: 0.6 })
    part.use(iron(colors))
    forged(
      part,
      8,
      [
        { y: -0.06, rx: 0.15, rz: 0.15, tone: 0.8 },
        { y: 0.1, rx: 0.12, rz: 0.12 },
        { y: rod - 0.34, rx: 0.1, rz: 0.12, tone: 1.1 },
        { y: rod - 0.2, rx: 0.14, rz: 0.2 },
      ],
      rng,
      0.12,
    )
    // 이음 고리. 두 귀 사이로 굵은 빗장이 지나고 그 위를 사슬의 첫 고리가 문다
    for (const side of [1, -1]) {
      hull(part, [
        { y: rod - 0.26, z: side * 0.17, hx: 0.13, hz: 0.055 },
        { y: rod - 0.02, z: side * 0.18, hx: 0.12, hz: 0.055, tone: 1.2 },
        { y: rod + 0.07, z: side * 0.18, hx: 0.06, hz: 0.045 },
      ])
    }
    part.use(iron(colors, 0.62))
    beam(part, [0, rod - 0.05, -0.31], [0, rod - 0.05, 0.31], 0.055)
    seam(
      part,
      [
        [0.1, 0.06, 0.03],
        [0.118, 0.24, -0.02],
        [0.112, 0.42, 0.03],
      ],
      [1, 0, 0],
      0.012,
    )
  },
  /** 아래 두 마디. 부러진 데를 쇠테로 물렸고 사슬이 휘감았다 */
  tongueShaft({ part, colors, rng }: Workshop) {
    const { rod } = TONGUE
    part.weather = grime({ soot: [0, 0.8], rust: 0.45, wear: 0.6 })
    part.use(iron(colors))
    forged(
      part,
      8,
      [
        { y: -0.04, rx: 0.13, rz: 0.13, tone: 0.8 },
        { y: rod * 0.5, x: 0.02, z: -0.015, rx: 0.115, rz: 0.115, tone: 1.1 },
        { y: rod + 0.03, rx: 0.125, rz: 0.125 },
      ],
      rng,
      0.16,
    )
    part.use(iron(colors, 0.44))
    forged(
      part,
      8,
      [
        { y: rod - 0.19, rx: 0.16, rz: 0.16, tone: 0.8 },
        { y: rod - 0.15, rx: 0.2, rz: 0.2, tone: 1.2 },
        { y: rod - 0.03, rx: 0.2, rz: 0.2 },
        { y: rod + 0.02, rx: 0.15, rz: 0.15 },
      ],
      rng,
      0.05,
    )
    // 휘감아 올라간 사슬
    part.use(matte(times(colors.shell, 0.4), 0.55, 1.4))
    const turns = part.detail === 'shell' ? 4 : 8
    const at = (i: number): Point => {
      const a = (i / turns) * 2.6 * Math.PI
      return [0.18 * Math.cos(a), 0.08 + (0.62 * i) / turns, 0.18 * Math.sin(a)]
    }
    for (let i = 0; i < turns; i++) beam(part, at(i), at(i + 1), i % 2 ? 0.034 : 0.056)
    if (!isFull(part)) return
    part.weather = null
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) / 4) * 2 * Math.PI
      const [c, s] = [Math.cos(a), Math.sin(a)]
      rivet(part, [0.2 * c, rod - 0.09, 0.2 * s], [c, 0, s], 0.035, 0.03)
    }
  },
  /** 추. 가운데가 원점이다. 밑이 무거운 청동 덩이이고 치던 자리가 움푹하다. 위에서 기름이 흘러 굳었다 */
  tongueBall({ part, colors, rng }: Workshop) {
    const r = TONGUE.ball
    part.weather = verdigris(colors, [-0.75, 0.1], 0.34)
    part.use(bronze(colors))
    forged(
      part,
      16,
      [
        { y: -0.72, rx: 0.17, rz: 0.17, tone: 0.7 },
        { y: -0.6, rx: 0.36, rz: 0.36, tone: 0.8 },
        { y: -0.42, rx: 0.56, rz: 0.56, tone: 0.9 },
        { y: -0.18, rx: 0.68, rz: 0.68 },
        { y: 0.1, rx: 0.69, rz: 0.69, tone: 1.1 },
        { y: 0.32, rx: 0.59, rz: 0.59, tone: 1.1 },
        { y: 0.5, rx: 0.42, rz: 0.42, tone: 1.2 },
        { y: 0.68, rx: 0.24, rz: 0.24 },
      ],
      rng,
      0.15,
      2.1,
    )
    // 종을 치던 자리의 테. 부딪혀 닳아 가장 밝다
    part.weather = verdigris(colors, [-3, -2], 0.2)
    part.use(cut(colors))
    part.column(
      [0, 0],
      part.detail === 'shell' ? 8 : 12,
      [
        { y: -0.16, radius: r * 0.9 },
        { y: -0.13, radius: r * 1.05 },
        { y: 0.05, radius: r * 1.05 },
        { y: 0.08, radius: r * 0.9 },
      ],
      0.6,
    )
    // 종에서 떨어져 나올 때 함께 뜯긴 띠무늬
    part.use(bronze(colors, 1.5))
    forged(
      part,
      12,
      [
        { y: 0.29, rx: 0.63, rz: 0.63, tone: 0.8 },
        { y: 0.35, rx: 0.61, rz: 0.61, tone: 1.2 },
        { y: 0.38, rx: 0.55, rz: 0.55 },
      ],
      rng,
      0.04,
      2.1,
    )
    // 자루에서 추의 어깨로 감아 내린 굵은 사슬 둘
    part.weather = null
    part.use(matte(times(colors.shell, 0.4), 0.55, 1.4))
    for (const [from, turn] of [
      [2.1, 1.1],
      [-2.4, -0.9],
    ]) {
      const count = part.detail === 'shell' ? 3 : 6
      const at = (i: number): Point => {
        const t = i / count
        const high = 0.72 - 0.86 * t
        const wide = 0.19 + 0.56 * Math.sin(Math.min(1.15 * t, 1) * (Math.PI / 2))
        const a = from + turn * t
        return [wide * Math.cos(a), high, wide * Math.sin(a)]
      }
      for (let i = 0; i < count; i++) beam(part, at(i), at(i + 1), i % 2 ? 0.045 : 0.074)
    }
    part.use(OILED).curtain(rng, {
      ...{ y: 0.52, rx: 0.4, rz: 0.4, teeth: 6, drop: [0.3, 0.6], out: 0.1 },
      ...{ gap: 0.25, tone: 1.1 },
    })
    if (!isFull(part)) return
    // 종을 때려 납작하게 눌린 자국. 앞뒤의 치던 자리에 겹쳐 있고 모양이 저마다 다르다
    for (const [a, y, wide, tone] of [
      [2.86, 0.2, 0.17, 1.5],
      [3.25, 0.19, 0.12, 0.55],
      [3.05, -0.3, 0.2, 1.3],
      [-2.6, -0.27, 0.12, 0.5],
      [1.45, -0.28, 0.15, 1.25],
      [-1.2, -0.3, 0.13, 0.6],
    ]) {
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const deep = Math.sqrt(0.71 ** 2 - y * y)
      const mark = Array.from({ length: 5 }, (_, i): Point => {
        const b = (i / 5) * 2 * Math.PI + a
        const r = wide * (0.62 + 0.5 * nextFloat(rng))
        const [side, up] = [r * Math.cos(b), 0.55 * r * Math.sin(b)]
        const out = deep - 0.45 * up * Math.sign(y) - 0.7 * side * side
        return [c * out - s * side, y + up, s * out + c * side]
      })
      part.use(bronze(colors, tone))
      faceToward(part, mark, [c, 0, s], 1)
    }
    // 위에서 치던 자리까지 내려온 금
    seam(
      part,
      [
        [-0.42, 0.52, 0.3],
        [-0.5, 0.36, 0.42],
        [-0.46, 0.22, 0.53],
        [-0.58, 0.1, 0.5],
      ],
      [-0.65, 0.35, 0.67],
      0.026,
    )
    seam(
      part,
      [
        [-0.52, -0.18, -0.5],
        [-0.44, -0.32, -0.5],
        [-0.46, -0.44, -0.4],
        [-0.3, -0.56, -0.36],
      ],
      [-0.65, -0.35, -0.67],
      0.024,
    )
  },
  /** 추의 앞 어깨에 흘러 퍼진 허리. 녹은 옷자락이 추를 덮어 늘어졌고 줄기 끝마다 방울이 맺혔다. 원점은 추의 윗면 앞이다 */
  tongueMelt({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.6, 0.2], rust: 0.3, wear: 0.4 })
    part.use(slag(colors, 0.8))
    forged(
      part,
      12,
      [
        { y: -0.34, x: -0.02, rx: 0.52, rz: 0.56, tone: 0.7 },
        { y: -0.12, x: 0, rx: 0.42, rz: 0.48, tone: 0.95 },
        { y: 0.14, x: 0.02, rx: 0.33, rz: 0.41, tone: 1.1 },
        { y: 0.36, x: 0.02, rx: 0.27, rz: 0.36 },
      ],
      rng,
      0.16,
    )
    part.use(slag(colors, 1.15)).curtain(rng, {
      ...{ y: 0.06, x: 0.02, rx: 0.4, rz: 0.46, teeth: 7, drop: [0.34, 0.8], out: 0.09 },
      gap: 0.2,
    })
    // 추 위로 끌린 옷의 뒷자락
    part.use(cloth(colors, 1.2))
    fringe(part, rng, {
      ...{ y: 0.2, x: 0, rx: 0.36, rz: 0.44, count: 8, drop: [0.4, 0.74], out: 0.2 },
      ...{ from: 0.45 * Math.PI, to: 1.55 * Math.PI, blunt: 0.45 },
    })
    part.weather = null
    part.use(OILED)
    for (const [x, z, long] of [
      [0.5, 0.12, 0.3],
      [0.46, -0.24, 0.22],
      [0.3, 0.44, 0.26],
    ]) {
      drip(part, [x, -0.36, z], long, 0.06)
    }
  },
  /** 뒤틀린 배. 쇠띠 셋이 조였고 사슬을 허리띠처럼 둘렀다 */
  tongueWaist({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.3, 0.3], rust: 0.3, wear: 0.4 })
    part.use(cloth(colors, 0.9))
    forged(
      part,
      10,
      [
        { y: -0.16, rx: 0.27, rz: 0.36, tone: 0.8 },
        { y: 0.16, x: 0.02, rx: 0.22, rz: 0.29, tone: 0.9 },
        { y: 0.42, x: 0.02, rx: 0.24, rz: 0.34 },
        { y: 0.64, rx: 0.26, rz: 0.38 },
      ],
      rng,
      0.14,
    )
    part.use(iron(colors, 0.5))
    for (const [y, rx, rz, turn] of [
      [0.12, 0.25, 0.33, 0.12],
      [0.36, 0.27, 0.37, -0.1],
    ]) {
      part.at([0.02, y, 0], [0, 0.08, turn], () => {
        forged(
          part,
          8,
          [
            { y: -0.045, rx, rz },
            { y: 0.045, rx, rz },
          ],
          rng,
          0,
        )
      })
    }
    part.use(matte(times(colors.shell, 0.4), 0.55, 1.4))
    links(part, [0.22, -0.02, -0.34], [0.26, 0.06, 0.34], 6, 0.045, 0.07)
    links(part, [0.26, 0.06, 0.34], [-0.22, 0.02, 0.36], 4, 0.045, 0.05)
  },
  /** 가슴과 굽은 등. 갈비처럼 골이 진 속 위에 깨진 가슴판 두 쪽이 남았다. 앞과 등에 균열이 넷이다 */
  tongueTorso({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.3, 0.5], rust: 0.3, wear: 0.4 })
    part.use(iron(colors, 0.3))
    forged(
      part,
      12,
      [
        { y: -0.16, rx: 0.25, rz: 0.35, tone: 0.8 },
        { y: 0.06, x: 0.03, rx: 0.3, rz: 0.42, tone: 1.05 },
        { y: 0.28, x: 0.02, rx: 0.33, rz: 0.5, tone: 1.1 },
        { y: 0.48, x: -0.04, rx: 0.32, rz: 0.54, tone: 1.1 },
        { y: 0.64, x: -0.05, rx: 0.23, rz: 0.36, tone: 1.1 },
        { y: 0.76, x: 0.03, rx: 0.15, rz: 0.17 },
      ],
      rng,
      0.15,
    )
    // 갈비를 따라 두른 쇠 셋. 왼쪽은 하나가 부러졌다
    part.use(iron(colors, 0.46))
    const ribs = [
      [0.0, 0.3, 0.42, 1],
      [0.15, 0.34, 0.47, -1],
      [0.0, 0.3, 0.42, -1],
    ] as const
    for (const [y, rx, rz, side] of ribs) {
      const at = (a: number): Point => [
        0.03 + 1.06 * rx * Math.cos(a),
        y - 0.1 * Math.cos(a),
        side * 1.04 * rz * Math.sin(a),
      ]
      for (const [a, b] of [
        [0.35, 1],
        [1, 1.7],
        [1.7, 2.5],
      ]) {
        beam(part, at(a), at(b), 0.045, 0.045)
      }
    }
    // 등뼈의 쇠멍에. 몸을 추에 붙들어 둔 것이다
    part.use(bronze(colors, 1.1))
    for (const [x, y, r] of [
      [-0.3, 0.56, 0.1],
      [-0.33, 0.36, 0.11],
      [-0.29, 0.16, 0.1],
      [-0.25, -0.02, 0.09],
    ]) {
      part.spike([x + 0.06, y, 0], [x - 0.13, y - 0.04, 0], r, 4)
    }
    // 어깨를 덮어 흐른 쇳물. 오른쪽이 두껍다
    part.use(slag(colors)).curtain(rng, {
      ...{ y: 0.6, x: -0.04, rx: 0.28, rz: 0.46, teeth: 7, drop: [0.18, 0.5], out: 0.06 },
      gap: 0.35,
    })
    part.weather = null
    part.use(crackOf(colors))
    for (const [side, z, sway] of [
      [1, -0.17, 0.06],
      [1, 0.14, -0.06],
      [-1, 0.22, 0.07],
      [-1, -0.2, -0.06],
    ]) {
      part.crack(
        [
          [2 * side, 0.58, z + sway],
          [2 * side, 0.4, z - sway],
          [2 * side, 0.18, z + sway],
          [2 * side, -0.06, z],
        ],
        [-side, 0, 0],
        1.15 * CRACK_WIDTH,
        rng,
      )
    }
  },
  /** 목 뒤에 선 깃. 깨진 종의 아가리 조각이 어깨에 박혔다. 왼쪽이 높고 오른쪽은 부러졌다. 자루가 지나는 뒤는 비었다 */
  tongueCollar({ part, colors }: Workshop) {
    part.weather = verdigris(colors, [-0.6, -0.4], 0.36)
    const at = (a: number, r: number, y: number): Point => [
      -0.04 + r * 0.72 * Math.cos(a),
      y,
      r * Math.sin(a),
    ]
    for (const [from, to, low, high, flare] of [
      [-2.6, -2.05, -0.02, 0.46, 0.13],
      [-2.05, -1.5, -0.06, 0.6, 0.17],
      [-1.5, -1.02, -0.02, 0.36, 0.1],
      [1.3, 1.8, -0.04, 0.3, 0.09],
      [1.8, 2.4, -0.02, 0.4, 0.12],
    ]) {
      const middle = (from + to) / 2
      const push: Point = [0.045 * Math.cos(middle), 0, 0.045 * Math.sin(middle)]
      const [r0, r1] = [0.44, 0.44 + flare]
      part.use(bronze(colors, 1.15))
      plate(
        part,
        [
          at(from, r0, low),
          at(to, r0, low),
          at(to - 0.04, r1, high * 0.94),
          at(middle + 0.06, r1 + 0.02, high),
          at(from + 0.05, r1, high * 0.86),
        ],
        push,
        1.05,
      )
      if (!isFull(part)) continue
      // 종의 띠무늬
      part.use(bronze(colors, 1.7))
      const line = (a: number, r: number, y: number) => {
        const [x, h, z] = at(a, r, y)
        return [x + push[0] * 1.35, h, z + push[2] * 1.35] as const
      }
      const share = 0.62
      const r2 = r0 + flare * share
      const y2 = low + (high - low) * share
      const band = [line(to - 0.02, r2, y2), line(from + 0.03, r2, y2)]
      const top = [line(from + 0.03, r2 + 0.02, y2 + 0.05), line(to - 0.02, r2 + 0.02, y2 + 0.05)]
      faceToward(part, [...band, ...top], push, 1)
    }
  },
  /** 머리. 이목구비 없이 쇳물이 앞을 덮어 흐른 덩이다. 목이 굵고 앞으로 숙었으며 두건의 뒷자락이 늘어졌다 */
  tongueHead({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.2, 0.25], rust: 0.3, wear: 0.4 })
    part.use(iron(colors, 0.26))
    forged(
      part,
      10,
      [
        { y: -0.18, x: -0.05, rx: 0.17, rz: 0.19, tone: 0.6 },
        { y: 0.02, x: 0.02, rx: 0.18, rz: 0.17, tone: 0.8, fine: true },
        { y: 0.16, x: 0.06, rx: 0.23, rz: 0.2 },
        { y: 0.31, x: 0.02, rx: 0.21, rz: 0.19, tone: 1.1 },
        { y: 0.42, x: -0.05, rx: 0.12, rz: 0.12 },
      ],
      rng,
      0.14,
    )
    part.use(slag(colors, 1.15)).curtain(rng, {
      ...{ y: 0.32, x: 0.04, rx: 0.2, rz: 0.18, from: -0.65 * Math.PI, to: 0.65 * Math.PI },
      ...{ teeth: 5, drop: [0.26, 0.56], out: 0.055, gap: 0.35 },
    })
    part.use(cloth(colors, 1.1))
    fringe(part, rng, {
      ...{ y: 0.3, x: -0.02, rx: 0.2, rz: 0.19, count: 4, drop: [0.3, 0.5], out: 0.05 },
      ...{ from: 0.62 * Math.PI, to: 1.38 * Math.PI, blunt: 0.6 },
    })
  },
  /** 위팔. 어깨가 원점이고 -y로 뻗는다. 힘줄이 드러나도록 마르고 어깨에 깨진 견갑이 얹혔다 */
  tongueUpperArm({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.9, -0.1], rust: 0.3, wear: 0.4 })
    part.use(iron(colors, 0.3))
    forged(
      part,
      8,
      [
        { y: -0.96, rx: 0.1, rz: 0.1, tone: 0.8 },
        { y: -0.82, x: -0.02, rx: 0.13, rz: 0.12 },
        { y: -0.62, x: 0.01, rx: 0.105, rz: 0.1, tone: 0.8 },
        { y: -0.3, x: 0.03, rx: 0.15, rz: 0.13, tone: 1.1 },
        { y: 0.08, rx: 0.12, rz: 0.12 },
      ],
      rng,
      0.16,
    )
    part.use(iron(colors, 0.52))
    forged(
      part,
      8,
      [
        { y: -0.2, rx: 0.2, rz: 0.2, tone: 0.6 },
        { y: -0.02, rx: 0.225, rz: 0.225 },
        { y: 0.16, rx: 0.14, rz: 0.14 },
      ],
      rng,
      0.14,
    )
    part.use(cloth(colors, 1.1))
    fringe(part, rng, {
      ...{ y: -0.12, rx: 0.17, rz: 0.17, count: 6, drop: [0.2, 0.42], out: 0.03, blunt: 0.4 },
    })
  },
  /** 아래팔. 팔꿈치가 원점이다. 흘러 굳은 쇳물이 소매처럼 덮었고 손목에 끊긴 사슬이 남았다 */
  tongueForearm({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.1, -0.8], rust: 0.3, wear: 0.4 })
    part.use(iron(colors, 0.32))
    forged(
      part,
      8,
      [
        { y: -0.98, rx: 0.09, rz: 0.09, tone: 0.8 },
        { y: -0.7, rx: 0.1, rz: 0.095, tone: 0.9 },
        { y: -0.34, x: 0.02, rx: 0.15, rz: 0.13, tone: 1.1 },
        { y: -0.08, rx: 0.14, rz: 0.13 },
        { y: 0.08, x: -0.02, rx: 0.1, rz: 0.1 },
      ],
      rng,
      0.16,
    )
    part.use(iron(colors, 0.42))
    part.spike([-0.06, 0, 0], [-0.24, 0.07, 0], 0.11, 4)
    forged(
      part,
      8,
      [
        { y: -0.88, rx: 0.14, rz: 0.14 },
        { y: -0.76, rx: 0.145, rz: 0.145 },
      ],
      rng,
      0,
    )
    part.use(slag(colors, 1.1)).curtain(rng, {
      ...{ y: -0.04, x: 0.01, rx: 0.135, rz: 0.125, teeth: 4, drop: [0.24, 0.56], out: 0.045 },
      gap: 0.25,
    })
    part.use(matte(times(colors.shell, 0.4), 0.55, 1.4))
    links(part, [0, -0.82, 0.13], [0.02, -1.0, 0.205], 3, 0.038)
  },
  /** 손. 손목이 원점이다. 긴 손가락이 갈고리처럼 굳었다 */
  tongueHand({ part, colors }: Workshop) {
    part.weather = grime({ soot: [0.1, -0.45], rust: 0.3, wear: 0.3 })
    part.use(iron(colors, 0.28))
    hull(part, [
      { y: -0.24, x: 0.01, hx: 0.07, hz: 0.13 },
      { y: -0.1, hx: 0.085, hz: 0.12 },
      { y: 0.06, hx: 0.07, hz: 0.075, open: true },
    ])
    part.use(iron(colors, 0.36))
    const isShell = part.detail === 'shell'
    for (const [z, long, r] of [
      [-0.105, 0.2, 0.034],
      [-0.035, 0.25, 0.037],
      [0.04, 0.24, 0.037],
      [0.11, 0.17, 0.032],
    ]) {
      const knee: Point = [0.05, -0.22 - long * 0.62, z * 1.25]
      beam(part, [0.02, -0.2, z], knee, r, r * 0.9, 1.1)
      if (!isShell) beam(part, knee, [-0.02, -0.24 - long * 1.15, z * 1.3], r * 0.9, r * 0.45)
      else part.spike(knee, [-0.02, -0.24 - long * 1.15, z * 1.3], r, 4)
    }
    beam(part, [0.03, -0.1, -0.1], [0.12, -0.26, -0.16], 0.038, 0.022, 1.1)
  },
  /** 허리에 매달린 작은 종 조각 셋. 매단 자리가 원점이고 아래로 늘어진다. 하나는 반이 깨졌다 */
  tongueBells({ part, colors, rng }: Workshop) {
    part.weather = verdigris(colors, [-0.9, -0.4], 0.3)
    const chain = matte(times(colors.shell, 0.4), 0.55, 1.4)
    for (const [x, z, long, r] of [
      [0, 0, 0.3, 0.13],
      [-0.2, 0.04, 0.16, 0.1],
      [0.17, 0.03, 0.12, 0.085],
    ]) {
      part.use(chain)
      links(part, [x * 0.5, 0, z], [x, -long - 0.02, z], long > 0.2 ? 4 : 2, 0.03)
      part.at([x, -long, z], [0, x * 0.5, 0], () => smallBell(part, colors, rng, r))
    }
  },
  /** 외피판. 가운데가 원점이고 겉이 +x다. 깨진 종의 조각처럼 세로로 길고 활처럼 휘었다. 띠무늬 둘이 남았고 한 귀가 떨어졌다 */
  tonguePlate({ part, colors, rng }: Workshop) {
    // 모서리가 떨어져 나간 여덟 모의 조각. 아래에서 위로 (높이, 반폭)이다
    const outline = [
      [-0.42, 0.14],
      [-0.26, 0.31],
      [0.02, 0.35],
      [0.28, 0.31],
      [0.42, 0.18],
    ]
    const sweep = 0.09
    const cells = part.detail === 'shell' ? 1 : 2
    const thick = 0.05
    const face: Finish = {
      ...plateFace(colors),
      color: mix(times(colors.shell, 0.34), colors.foes.bronze, 0.55),
    }
    part.weather = verdigris(colors, [-0.7, -0.2], 0.3)
    const at = (row: number, t: number, x: number): Point => {
      const [y, half] = outline[row]
      return [x - sweep * ((half * t) / 0.35) ** 2, y, half * t]
    }
    for (let row = 0; row + 1 < outline.length; row++) {
      for (let i = 0; i < cells; i++) {
        const [a, b] = [(2 * i) / cells - 1, (2 * i + 2) / cells - 1]
        part.use(face)
        part.face(
          [at(row, a, thick), at(row + 1, a, thick), at(row + 1, b, thick), at(row, b, thick)],
          (row + i) % 2 ? 1.08 : 0.94,
        )
        part.use(plateRim(colors))
        part.face([
          at(row, b, -thick),
          at(row + 1, b, -thick),
          at(row + 1, a, -thick),
          at(row, a, -thick),
        ])
      }
      part.face(
        [at(row, -1, -thick), at(row + 1, -1, -thick), at(row + 1, -1, thick), at(row, -1, thick)],
        1.4,
      )
      part.face(
        [at(row, 1, thick), at(row + 1, 1, thick), at(row + 1, 1, -thick), at(row, 1, -thick)],
        1.4,
      )
    }
    for (let i = 0; i < cells; i++) {
      const [a, b] = [(2 * i) / cells - 1, (2 * i + 2) / cells - 1]
      part.face([at(4, a, thick), at(4, a, -thick), at(4, b, -thick), at(4, b, thick)], 1.15)
      part.face([at(0, a, -thick), at(0, a, thick), at(0, b, thick), at(0, b, -thick)])
    }
    if (isFull(part)) {
      // 종의 띠무늬
      part.use(bronze(colors, 1.8))
      for (const [y, half, tall] of [
        [0.2, 0.31, 0.035],
        [0.1, 0.31, 0.02],
        [-0.24, 0.31, 0.03],
      ]) {
        const spot = (t: number, h: number): Point => [
          thick + 0.009 - sweep * ((half * t) / 0.35) ** 2,
          h,
          half * t,
        ]
        for (const [p, q] of [
          [-0.98, 0],
          [0, 0.98],
        ]) {
          faceToward(
            part,
            [spot(p, y), spot(q, y), spot(q, y + tall), spot(p, y + tall)],
            [1, 0, 0],
            1,
          )
        }
      }
    }
    part.weather = null
    part.use(crackOf(colors)).crack(
      [
        [1, 0.36, -0.14],
        [1, 0.12, -0.05],
        [1, -0.08, -0.1],
        [1, -0.34, -0.05],
      ],
      [-1, 0, 0],
      0.03,
      rng,
    )
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
