// 솥지기의 파트 형상(04의 10.2·10.5절). 굽은 등에 지름 2.4 m의 솥을 졌다. 오른손은 국자로 굳었다.
// 거북이나 요리사로 보이지 않게 솥은 입을 위로 벌리고 테와 귀가 뚜렷하며, 몸은 두 다리로 선 쇳덩이다.
// 치수는 m, +x가 앞, +z가 오른쪽이다.
import { nextFloat, type RngState } from '../../shared/rng.ts'
import {
  CRACK_WIDTH,
  crackOf,
  crust,
  plateFace,
  plateRim,
  scorched,
  TINTED,
  times,
} from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'
import type { PartPalette } from './partMesh.ts'

interface Workshop {
  part: PartBuilder
  rng: RngState
  colors: PartPalette
}

/** 솥 안의 기름이 앉은 높이와 반경(솥의 좌표). vfx/cauldronKeeper.ts가 여기에 달아오른 겉을 띄운다 */
export const POT_OIL = { y: 1.13, radius: 0.95 }
/** 솥의 바깥 테. 여기서 기름이 넘친다 */
export const POT_LIP = { y: 1.55, radius: 1.12 }

interface Hoop {
  y: number
  r: number
  finish: Finish
  tone?: number
}

/** 물레로 깎은 듯 둥근 그릇. 겉에서 테를 넘어 안으로 잇는다. 네 방향의 끝점은 변의 수가 줄어도 그대로다 */
function drum(part: PartBuilder, sides: number, hoops: readonly Hoop[], tones: readonly number[]) {
  const at = ({ y, r }: Hoop, i: number): Point => {
    const angle = (i / sides) * 2 * Math.PI
    return [r * Math.cos(angle), y, r * Math.sin(angle)]
  }
  for (let k = 0; k + 1 < hoops.length; k++) {
    const [a, b] = [hoops[k], hoops[k + 1]]
    part.use(a.finish)
    for (let i = 0; i < sides; i++) {
      const tone = (a.tone ?? 1) * tones[(i * 5 + k * 3) % tones.length]
      part.face([at(a, i), at(b, i), at(b, i + 1), at(a, i + 1)], tone)
    }
  }
}

export const KEEPER_SHAPES = {
  keeperHips({ part, rng }: Workshop) {
    part.use(TINTED).cast(
      [
        { y: -0.3, rx: 0.26, rz: 0.36, tone: 0.6 },
        { y: -0.04, rx: 0.34, rz: 0.46 },
        { y: 0.24, rx: 0.33, rz: 0.44 },
      ],
      rng,
      { sides: 10, lumps: 0.08, openTop: true },
    )
    // 솥에서 흘러 굳은 기름이 허리에서 무릎까지 늘어졌다
    part.curtain(rng, {
      y: 0.14,
      rx: 0.34,
      rz: 0.46,
      teeth: 9,
      drop: [0.3, 0.72],
      out: 0.07,
      gap: 0.3,
      tone: 1.1,
    })
  },
  keeperChest({ part, colors, rng }: Workshop) {
    // 솥의 무게에 눌린 넓은 등. 가슴 뼈가 원점이고 어깨가 y 0.45다
    part.use(scorched(colors)).cast(
      [
        { y: -0.22, rx: 0.33, rz: 0.42 },
        { y: 0.12, rx: 0.38, rz: 0.56 },
        { y: 0.44, rx: 0.36, rz: 0.6 },
      ],
      rng,
      { sides: 11, lumps: 0.06, openTop: true, openBottom: true },
    )
    part.use(crust(colors)).cast(
      [
        { y: 0.34, rx: 0.4, rz: 0.66 },
        { y: 0.54, x: 0.02, rx: 0.36, rz: 0.56 },
        { y: 0.7, x: 0.08, rx: 0.2, rz: 0.3 },
      ],
      rng,
      { sides: 11, lumps: 0.08, openBottom: true },
    )
    part.curtain(rng, {
      y: 0.4,
      rx: 0.38,
      rz: 0.63,
      teeth: 9,
      drop: [0.22, 0.5],
      out: 0.07,
      gap: 0.35,
    })
    // 솥을 진 쇠멜빵 둘. 가슴에서 어깨를 넘어 등으로 간다
    part.use({ color: times(colors.shell, 0.62), rough: 0.5, edge: 1.5 })
    for (const z of [-0.34, 0.34]) {
      part.at([0.36, 0.2, z], [0, -0.12, 0], () => {
        part.loft([
          { y: -0.3, hx: 0.05, hz: 0.09, cut: 0.02 },
          { y: 0.3, hx: 0.06, hz: 0.1, cut: 0.02 },
        ])
      })
      part.at([0.08, 0.58, z], [0, Math.PI / 2 - 0.25, 0], () => {
        part.loft([
          { y: -0.4, hx: 0.06, hz: 0.1, cut: 0.02 },
          { y: 0.3, hx: 0.06, hz: 0.1, cut: 0.02 },
        ])
      })
    }
    part.use(crackOf(colors))
    for (const [z, sway] of [
      [-0.13, 0.05],
      [0.12, -0.05],
    ]) {
      part.crack(
        [
          [2, 0.42, z + sway],
          [2, 0.24, z - sway],
          [2, 0.08, z + sway],
          [2, -0.14, z],
        ],
        [-1, 0, 0],
        1.2 * CRACK_WIDTH,
        rng,
      )
    }
  },
  keeperHead({ part, colors, rng }: Workshop) {
    // 솥에 눌려 앞으로 밀려난 작은 머리. 집게 끝처럼 뭉툭한 쐐기이고 쇳물이 얼굴을 덮어 흘렀다
    part.use(scorched(colors)).cast(
      [
        { y: -0.16, x: -0.06, rx: 0.15, rz: 0.16 },
        { y: 0.06, x: 0.02, rx: 0.2, rz: 0.17 },
      ],
      rng,
      { sides: 8, lumps: 0.05, openTop: true, openBottom: true },
    )
    part.use(crust(colors)).loft(
      [
        { y: 0.0, x: 0.05, hx: 0.23, hz: 0.19, cut: 0.07 },
        { y: 0.16, x: 0.02, hx: 0.23, hz: 0.2, cut: 0.08 },
        { y: 0.28, x: -0.06, hx: 0.13, hz: 0.13, cut: 0.05 },
      ],
      1.05,
      0.014,
      rng,
    )
    part.curtain(rng, {
      y: 0.08,
      x: 0.05,
      rx: 0.21,
      rz: 0.17,
      from: -0.6 * Math.PI,
      to: 0.6 * Math.PI,
      teeth: 5,
      drop: [0.14, 0.34],
      out: 0.035,
      gap: 0.4,
    })
  },
  /** 솥. 원점이 바닥이고 입이 +y다. 지름 2.4, 높이 1.6 */
  keeperPot({ part, colors, rng }: Workshop) {
    const sides = part.detail === 'full' ? 16 : part.detail === 'trace' ? 12 : 8
    const tones = Array.from({ length: 11 }, () => 0.84 + 0.3 * nextFloat(rng))
    const iron: Finish = { color: times(colors.shell, 0.55), rough: 0.55 }
    const soot: Finish = { color: times(colors.shell, 0.18), rough: 0.6 }
    const rim: Finish = { color: times(colors.shell, 1.05), rough: 0.5 }
    const inside: Finish = { color: times(colors.shell, 0.1), rough: 0.7 }
    const full: Hoop[] = [
      { y: 0, r: 0.3, finish: soot, tone: 0.7 },
      { y: 0.08, r: 0.66, finish: soot },
      { y: 0.36, r: 1.02, finish: soot, tone: 1.4 },
      { y: 0.74, r: 1.16, finish: iron },
      { y: 1.08, r: 1.12, finish: iron, tone: 0.95 },
      { y: 1.3, r: 1.02, finish: soot },
      // 두툼한 테. 위에서 지름 2.4 m의 고리로 읽힌다
      { y: 1.34, r: 1.2, finish: rim, tone: 0.8 },
      { y: 1.5, r: 1.2, finish: rim },
      { y: 1.55, r: 1.12, finish: rim, tone: 1.1 },
      { y: 1.53, r: 0.99, finish: inside, tone: 1.4 },
      { y: 1.05, r: 0.95, finish: inside, tone: 0.5 },
      { y: 1.0, r: 0.001, finish: inside },
    ]
    const hoops =
      part.detail === 'full' ? full : full.filter((_, i) => i !== 1 && i !== 9 && i !== 5)
    part.use(soot).face(
      Array.from({ length: sides }, (_, i): Point => {
        const angle = (i / sides) * 2 * Math.PI
        return [0.3 * Math.cos(angle), 0, 0.3 * Math.sin(angle)]
      }),
      0.6,
    )
    drum(part, sides, hoops, tones)
    // 테를 넘어 흐르다 굳은 찌끼. 앞쪽이 길다
    if (part.detail !== 'shell') {
      part.use({ ...crust(colors), color: times(colors.shell, 0.4), rough: 0.5 })
      for (const [from, to, teeth, drop] of [
        [-0.5, 0.75, 5, 0.62],
        [2.5, 3.5, 4, 0.5],
        [4.1, 4.6, 2, 0.74],
      ]) {
        part.curtain(rng, {
          y: 1.36,
          rx: 0.985,
          rz: 0.985,
          from,
          to,
          teeth,
          drop: [0.4 * drop, drop],
          out: 0.16,
          gap: 0.4,
        })
      }
    }
    // 두 귀. 손이 여기를 쥔다
    part.use({ color: times(colors.shell, 0.8), rough: 0.5, edge: 1.5 })
    for (const side of [-1, 1]) {
      for (const [x, y, hx, hy] of [
        [-0.2, 1.1, 0.06, 0.13],
        [0.2, 1.1, 0.06, 0.13],
        [0, 1.2, 0.26, 0.06],
      ]) {
        part.at([x, y, 1.22 * side], [0, 0, 0], () => {
          part.loft([
            { y: -hy, hx, hz: 0.13, cut: 0.025 },
            { y: hy, hx, hz: 0.13, cut: 0.025 },
          ])
        })
      }
    }
    // 다칠수록 솥에도 금이 간다
    part.use(crackOf(colors))
    for (const turn of [0.5, 2.35, 4.0]) {
      const spot = (y: number, swing: number): Point => [
        2 * Math.cos(turn + swing),
        y,
        2 * Math.sin(turn + swing),
      ]
      part.crack(
        [spot(1.02, 0.1), spot(0.84, -0.04), spot(0.66, 0.05), spot(0.4, -0.06)],
        [-Math.cos(turn), 0, -Math.sin(turn)],
        1.1 * CRACK_WIDTH,
        rng,
      )
    }
  },
  /** 국자로 굳은 오른손. 원점이 손목이고 −y로 뻗으며, 오목한 쪽이 +x다 */
  keeperLadle({ part, colors, rng }: Workshop) {
    part.use(crust(colors)).cast(
      [
        { y: -0.34, x: -0.06, rx: 0.1, rz: 0.13 },
        { y: -0.12, x: -0.01, rx: 0.12, rz: 0.13 },
        { y: 0.08, rx: 0.13, rz: 0.13 },
      ],
      rng,
      { sides: 8, lumps: 0.1, openTop: true, openBottom: true },
    )
    const sides = part.detail === 'full' ? 12 : 8
    const iron: Finish = { color: times(colors.shell, 0.6), rough: 0.5 }
    const rim: Finish = { color: times(colors.shell, 1.05), rough: 0.5 }
    const inside: Finish = { color: times(colors.shell, 0.12), rough: 0.6 }
    const tones = Array.from({ length: 7 }, () => 0.86 + 0.28 * nextFloat(rng))
    // 그릇의 축을 +x로 눕힌다
    part.at([-0.16, -0.62, 0], [0, Math.PI / 2, 0], () => {
      part.use(iron).face(
        Array.from({ length: sides }, (_, i): Point => {
          const angle = (i / sides) * 2 * Math.PI
          return [0.16 * Math.cos(angle), -0.04, 0.16 * Math.sin(angle)]
        }),
      )
      drum(
        part,
        sides,
        [
          { y: -0.04, r: 0.16, finish: iron, tone: 0.7 },
          { y: 0.08, r: 0.33, finish: iron },
          { y: 0.26, r: 0.4, finish: rim },
          { y: 0.33, r: 0.42, finish: rim, tone: 1.1 },
          { y: 0.32, r: 0.33, finish: inside, tone: 1.3 },
          { y: 0.12, r: 0.2, finish: inside, tone: 0.8 },
          { y: 0.1, r: 0.001, finish: inside },
        ],
        tones,
      )
    })
  },
  /** 외피판. 솥의 배를 감싸게 굽은 쇠껍질. 가운데가 원점이고 겉이 +x다 */
  keeperPlate({ part, colors, rng }: Workshop) {
    const [face, rim] = [plateFace(colors), plateRim(colors)]
    const [long, wide] = [0.4, 0.31]
    const rough = Array.from({ length: 12 }, () => nextFloat(rng))
    const columns = 4
    /** 옆으로 넷으로 나눈 세로줄. 아래가 좁고 위아래 끝은 고르지 않게 뜯겼다 */
    const at = (i: number, up: boolean, out: number, inset: number): Point => {
      const across = (2 * i) / columns - 1
      const corner = Math.abs(across) === 1 ? 0.16 : 0
      const y = up
        ? long - corner - inset - 0.05 * rough[i]
        : -long + corner + inset + 0.05 * rough[i + 5]
      const z = across * (wide - inset) * (up ? 1 : 0.86)
      return [out - 1.3 * z * z - 0.35 * y * y, y, z]
    }
    const row = (up: boolean, out: number, inset: number) =>
      Array.from({ length: columns + 1 }, (_, i) => at(i, up, out, inset))
    const loop = (out: number, inset: number) => [
      ...row(true, out, inset),
      ...row(false, out, inset).reverse(),
    ]
    const [back, edge, front] = [loop(-0.05, 0), loop(0.03, 0), loop(0.08, 0.05)]
    const count = back.length
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count
      part.use(rim).face([back[i], back[j], edge[j], edge[i]], 1.2)
      part.use(face).face([edge[i], edge[j], front[j], front[i]], 1.15)
    }
    for (let i = 0; i < columns; i++) {
      const low = count - 1 - i
      part
        .use(face)
        .face([front[i], front[i + 1], front[low - 1], front[low]], 0.9 + 0.2 * rough[i])
      part.use(rim).face([back[low], back[low - 1], back[i + 1], back[i]], 0.5)
    }
  },
} as const satisfies Record<string, (workshop: Workshop) => void>
