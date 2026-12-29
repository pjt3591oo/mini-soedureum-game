// 숯막, 더미, 바람막이, 등불, 문앞 마을 사람들의 옷과 소품(04의 10.6절). 옷본과 얼굴은 물목 사람들의 것(folkMesh.ts)을 쓴다.
// 멀리서 마을이 먼저 갈려야 한다: 숯막은 검은 가죽과 두건, 더미는 덧댄 쇠판, 바람막이는 부푼 털, 등불은 높은 모자와 등,
// 문앞은 투구와 갑옷이다. 한 마을 안에서는 머리에 쓴 것과 지닌 것이 사람을 가른다.
// 받은 모형을 입으면 몸통과 치마는 사라지고, 쓴 것과 어깨에 두른 것과 지닌 것만 남는다(`TOWN_WORN`).
import { times } from './finishes.ts'
import {
  belt,
  bundle,
  chunk,
  cloth,
  type FolkPaints,
  face,
  leather,
  metal,
  plain,
  rod,
  skirt,
  torso,
  type Workshop,
} from './folkMesh.ts'
import type { Finish, PartBuilder } from './partBuilder.ts'

type Rgb = readonly [r: number, g: number, b: number]
type Vec = readonly [x: number, y: number, z: number]
type Shape = (workshop: Workshop) => void
const SIDES = [-1, 1] as const

/** 그을린 가죽 */
const burnt = (C: FolkPaints): Finish => ({ ...leather(C), color: times(C.hide, 0.5) })
/** 주워 덧댄 쇠판 */
const scrap = (C: FolkPaints): Finish => ({
  ...metal(times(C.iron, 0.55)),
  rough: 0.62,
  rust: { color: times(C.rust, 0.8), share: 0.4, clean: [0.8, 1.15] },
})
/** 닦은 갑옷 */
const steel = (C: FolkPaints): Finish => ({ ...metal(times(C.iron, 0.8)), rough: 0.5 })
/** 털. 볕을 받은 끝이 밝다 */
const fur = (color: Rgb): Finish => ({ ...cloth(color), edge: 1.4, smooth: 0.5 })
const lit = (C: FolkPaints): Finish => ({ color: C.lamp, rough: 0.9, glow: 0.8, edge: 0.55 })
/** 사람마다 다른 머리칼. 색을 인스턴스에서 받는다 */
const HAIR: Finish = { color: null, rough: 0.84, edge: 1.15 }

/** 둘러친 털. 뭉치를 둥글게 늘어놓아 윤곽이 들쭉날쭉하다 */
function ruff(
  part: PartBuilder,
  color: Rgb,
  y: number,
  [rx, rz]: readonly [number, number],
  size: number,
  count = 11,
): void {
  part.use(fur(color))
  for (let i = 0; i < count; i++) {
    const angle = ((i + 0.5) / count) * 2 * Math.PI
    chunk(
      part,
      [rx * Math.cos(angle) - 0.01, y + 0.012 * (i % 2), rz * Math.sin(angle)],
      [size, size * (1.05 + 0.25 * (i % 2)), size * 1.25],
      [angle, 0.4, 0],
      0.9 + 0.12 * (i % 3),
    )
  }
}

/** 한쪽 어깨에 얹은 겹판 */
function pauldron(part: PartBuilder, finish: Finish, side: number, wide: number, grow = 1): void {
  part.use(finish)
  for (let i = 0; i < 3; i++) {
    chunk(
      part,
      [-0.005, 0.37 - 0.062 * i * grow, side * (wide + 0.035 * i)],
      [(0.23 - 0.02 * i) * grow, 0.075 * grow, 0.15 * grow],
      [0, 0, side * (0.42 + 0.24 * i)],
      1.1 - 0.1 * i,
    )
  }
}

/** 몸에 댄 네모 판과 네 귀의 못 */
function patch(part: PartBuilder, C: FolkPaints, at: Vec, size: Vec, turn: Vec, tone = 1): void {
  part.at(at, turn, () => {
    part.use(scrap(C))
    chunk(part, [0, 0, 0], size, [0, 0, 0], tone)
    part.use(metal(times(C.brass, 0.7)))
    for (const y of SIDES) {
      for (const z of SIDES) {
        chunk(part, [size[0] / 2, y * size[1] * 0.38, z * size[2] * 0.38], [0.014, 0.024, 0.024])
      }
    }
  })
}

/** 매단 등 하나. 창만 빛난다 */
function lantern(part: PartBuilder, C: FolkPaints, at: Vec, s = 1): void {
  part.at(at, [0, 0, 0], () => {
    part.use(metal(times(C.iron, 0.6))).loft([
      { y: 0.075 * s, hx: 0.075 * s, hz: 0.075 * s },
      { y: 0.13 * s, hx: 0.022 * s, hz: 0.022 * s },
    ])
    chunk(part, [0, -0.09 * s, 0], [0.13 * s, 0.03 * s, 0.13 * s])
    chunk(part, [0, 0.155 * s, 0], [0.014, 0.06 * s, 0.05 * s])
    part.use(lit(C)).loft([
      { y: -0.075 * s, hx: 0.05 * s, hz: 0.05 * s },
      { y: 0.01 * s, hx: 0.062 * s, hz: 0.062 * s },
      { y: 0.075 * s, hx: 0.054 * s, hz: 0.054 * s },
    ])
  })
}

/** 목덜미까지 덮고 얼굴만 내놓은 두건. `peak`는 뒤로 처진 끝이다 */
const hood = (part: PartBuilder, finish: Finish, peak = 0) =>
  part.use(finish).loft([
    { y: -0.07, x: -0.03, hx: 0.135, hz: 0.165, tone: 0.75 },
    { y: 0.06, x: -0.06, hx: 0.1, hz: 0.145 },
    { y: 0.2, x: -0.042, hx: 0.125, hz: 0.145 },
    { y: 0.29, x: -0.02, hx: 0.142, hz: 0.13 },
    { y: 0.36, x: -0.045 - peak * 0.3, hx: 0.09, hz: 0.085 },
    { y: 0.4 + peak * 0.4, x: -0.07 - peak, hx: 0.035, hz: 0.035 },
  ])
const hair = (part: PartBuilder, low: number) =>
  part.use(HAIR).loft([
    { y: low, x: -0.085, hx: 0.055, hz: 0.1 },
    { y: 0.2, x: -0.042, hx: 0.1, hz: 0.122 },
    { y: 0.31, x: -0.022, hx: 0.112, hz: 0.108 },
    { y: 0.345, x: -0.02, hx: 0.07, hz: 0.065 },
  ])
/** 이마를 두른 띠나 모자의 테 */
const band = (part: PartBuilder, finish: Finish, low: number, high: number, wide = 0) =>
  part.use(finish).loft([
    { y: low, x: -0.006, hx: 0.141 + wide, hz: 0.134 + wide },
    { y: high, x: -0.008, hx: 0.14 + wide, hz: 0.133 + wide },
  ])
/** 이마까지 덮은 납작한 가죽 모자 */
const skullcap = (part: PartBuilder, C: FolkPaints) =>
  part.use({ ...leather(C), color: times(C.hide, 0.65) }).loft([
    { y: 0.215, x: -0.01, hx: 0.142, hz: 0.136 },
    { y: 0.31, x: -0.016, hx: 0.13, hz: 0.124 },
    { y: 0.36, x: -0.02, hx: 0.07, hz: 0.066 },
  ])
/** 가슴에 드리운 군복의 종 무늬 */
function crest(part: PartBuilder, C: FolkPaints, x: number, y: number): void {
  part.use(cloth(times(C.linen, 0.9)))
  chunk(part, [x, y + 0.03, 0], [0.012, 0.1, 0.09])
  chunk(part, [x, y - 0.03, 0], [0.012, 0.03, 0.14])
}
/** 대장장이의 앞치마와 멜빵 */
function apron(part: PartBuilder, finish: Finish): void {
  part.use(finish)
  chunk(part, [0.174, 0.05, 0], [0.05, 0.41, 0.31], [0, 0.03, 0], 1.15)
  for (const side of SIDES) {
    chunk(part, [0.075, 0.335, side * 0.13], [0.24, 0.035, 0.055], [0, 0.42, 0], 1.3)
  }
}
/** 짧은 소매가 어깨를 덮은 끝 */
function caps(part: PartBuilder, color: Rgb, wide: number): void {
  part.use(cloth(color))
  for (const side of SIDES) chunk(part, [-0.01, 0.29, side * wide], [0.2, 0.17, 0.12])
}

/** 머리에 쓴 것과 어깨에 두른 것 */
const WORN = {
  // ── 숯막 ───────────────────────────────────────
  /** 재를 막는 넓은 머릿수건 */
  folkKilnVeil({ part, colors: { folk: C } }) {
    part.use(cloth(times(C.wool, 0.9))).loft([
      { y: -0.12, x: -0.09, hx: 0.075, hz: 0.17, tone: 0.75 },
      { y: 0.08, x: -0.075, hx: 0.085, hz: 0.155 },
      { y: 0.22, x: -0.03, hx: 0.135, hz: 0.142 },
      { y: 0.31, x: -0.02, hx: 0.128, hz: 0.118 },
      { y: 0.365, x: -0.03, hx: 0.07, hz: 0.065 },
    ])
    band(part, cloth(times(C.soot, 0.6)), 0.215, 0.255, 0.012)
  },
  folkKilnHood: ({ part, colors: { folk: C } }) => hood(part, cloth(times(C.soot, 0.7))),
  /** 끝이 뒤로 처진 두건 */
  folkKilnPeak: ({ part, colors: { folk: C } }) => hood(part, cloth(times(C.umber, 0.6)), 0.13),
  /** 검은 머릿수건과 코까지 올린 입 가리개 */
  folkKilnMask({ part, colors: { folk: C } }) {
    part.use(cloth(times(C.madder, 1.05))).loft([
      { y: -0.05, x: 0.03, hx: 0.075, hz: 0.085 },
      { y: 0.05, x: 0.03, hx: 0.108, hz: 0.105 },
      { y: 0.14, x: 0.022, hx: 0.125, hz: 0.118 },
    ])
    part.use(cloth(times(C.soot, 0.8))).loft([
      { y: 0.235, x: -0.012, hx: 0.137, hz: 0.13 },
      { y: 0.325, x: -0.022, hx: 0.112, hz: 0.104 },
      { y: 0.37, x: -0.03, hx: 0.055, hz: 0.05 },
    ])
  },
  /** 그을린 어깨걸이 */
  folkKilnCape({ part, colors: { folk: C } }) {
    part.use(cloth(times(C.soot, 0.7))).loft([
      { y: 0.1, x: -0.02, hx: 0.2, hz: 0.3, tone: 0.75 },
      { y: 0.3, x: -0.02, hx: 0.16, hz: 0.265 },
      { y: 0.42, x: -0.015, hx: 0.1, hz: 0.12 },
    ])
    part.use(metal(C.brass))
    chunk(part, [0.155, 0.32, 0], [0.04, 0.05, 0.09])
  },
  // ── 더미 ───────────────────────────────────────
  /** 솥뚜껑을 쓴 모자. 꼭지가 그대로 있다 */
  folkHeapLid({ part, colors: { folk: C } }) {
    part.use(scrap(C)).loft([
      { y: 0.225, hx: 0.25, hz: 0.25, cut: 0.145, tone: 0.7 },
      { y: 0.255, hx: 0.245, hz: 0.245, cut: 0.142 },
      { y: 0.33, x: -0.005, hx: 0.14, hz: 0.14, cut: 0.08 },
      { y: 0.355, x: -0.005, hx: 0.07, hz: 0.07, cut: 0.04 },
    ])
    part.use(metal(C.brass))
    chunk(part, [-0.005, 0.385, 0], [0.05, 0.06, 0.05])
  },
  /** 이마로 밀어 올린 쇠 가리개 */
  folkHeapVisor({ part, colors: { folk: C } }) {
    skullcap(part, C)
    part.at([0.115, 0.36, 0], [0, 0.85, 0], () => {
      part.use(scrap(C))
      chunk(part, [0, 0, 0], [0.035, 0.24, 0.24], [0, 0, 0], 1.2)
      part.use(plain(C.dark))
      chunk(part, [0.018, 0.03, 0], [0.012, 0.035, 0.15])
    })
  },
  /** 앞으로 묶은 머릿수건 */
  folkHeapKerchief({ part, colors: { folk: C } }) {
    part.use(cloth(times(C.ochre, 1.05))).loft([
      { y: 0.215, x: -0.012, hx: 0.14, hz: 0.134 },
      { y: 0.31, x: -0.02, hx: 0.125, hz: 0.117 },
      { y: 0.365, x: -0.025, hx: 0.06, hz: 0.055 },
    ])
    for (const side of SIDES) {
      chunk(part, [0.13, 0.335, side * 0.05], [0.04, 0.05, 0.11], [0, 0, side * 0.6], 1.2)
    }
  },
  /** 쇠판을 이어 붙인 머리쓰개 */
  folkHeapCap({ part, colors: { folk: C } }) {
    part.use(scrap(C)).loft([
      { y: 0.225, x: -0.01, hx: 0.142, hz: 0.136, tone: 0.85 },
      { y: 0.32, x: -0.015, hx: 0.128, hz: 0.122 },
      { y: 0.365, x: -0.02, hx: 0.075, hz: 0.07 },
    ])
    part.use(metal(times(C.brass, 0.7)))
    chunk(part, [-0.01, 0.35, 0], [0.24, 0.05, 0.03])
  },
  folkHeapPlates({ part, colors: { folk: C } }) {
    for (const side of SIDES) pauldron(part, scrap(C), side, 0.21)
  },
  /** 망치를 든 쪽에만 얹은 큰 어깨판 */
  folkHeapShoulder({ part, colors: { folk: C } }) {
    pauldron(part, scrap(C), 1, 0.25, 1.35)
    part.use(leather(C))
    chunk(part, [0.13, 0.2, 0.02], [0.03, 0.05, 0.5], [0, 0.03, 0.5], 1.2)
  },
  // ── 바람막이 ─────────────────────────────────────
  /** 귀를 덮은 높은 털모자 */
  folkLeeTall({ part, colors: { folk: C } }) {
    part.use(fur(times(C.umber, 0.7))).loft([
      { y: 0.215, x: -0.012, hx: 0.15, hz: 0.142 },
      { y: 0.34, x: -0.018, hx: 0.155, hz: 0.148 },
      { y: 0.44, x: -0.024, hx: 0.12, hz: 0.115 },
    ])
    for (const side of SIDES) {
      chunk(part, [-0.02, 0.1, side * 0.138], [0.13, 0.24, 0.045], [0, 0, side * -0.08])
    }
    band(part, cloth(times(C.slate, 1.1)), 0.22, 0.265, 0.018)
  },
  /** 이마에 두른 털 띠 */
  folkLeeBand: ({ part, colors: { folk: C } }) =>
    band(part, fur(times(C.wool, 0.9)), 0.215, 0.29, 0.006),
  /** 얼굴을 털로 두른 두건 */
  folkLeeHood({ part, colors: { folk: C } }) {
    hood(part, cloth(times(C.wool, 0.7)))
    part.use(fur(times(C.hairWhite, 0.85)))
    for (let i = 0; i < 9; i++) {
      const angle = -0.55 + (i / 8) * (Math.PI + 1.1)
      chunk(
        part,
        [0.075, 0.15 + 0.165 * Math.sin(angle), 0.142 * Math.cos(angle)],
        [0.09, 0.075, 0.075],
        [0, 0, angle],
        0.92 + 0.1 * (i % 2),
      )
    }
  },
  /** 납작한 털모자 */
  folkLeeCap: ({ part, colors: { folk: C } }) =>
    part.use(fur(times(C.wool, 0.65))).loft([
      { y: 0.215, x: -0.012, hx: 0.152, hz: 0.146 },
      { y: 0.3, x: -0.016, hx: 0.15, hz: 0.144 },
      { y: 0.335, x: -0.02, hx: 0.11, hz: 0.104 },
    ]),
  /** 등으로 넘긴 바람막이와 털깃 */
  folkLeeCloak({ part, colors: { folk: C } }) {
    part.use(cloth(times(C.indigo, 0.85))).loft([
      { y: -0.52, x: -0.24, z: -0.05, hx: 0.05, hz: 0.33, tone: 0.7 },
      { y: 0.0, x: -0.18, z: -0.03, hx: 0.06, hz: 0.29 },
      { y: 0.32, x: -0.09, hx: 0.12, hz: 0.24 },
    ])
    ruff(part, times(C.wool, 0.9), 0.34, [0.15, 0.21], 0.125)
  },
  folkLeeRuff: ({ part, colors: { folk: C } }) =>
    ruff(part, times(C.wool, 0.8), 0.34, [0.14, 0.2], 0.105),
  /** 가슴까지 덮은 두꺼운 털 어깨걸이 */
  folkLeeMantle({ part, colors: { folk: C } }) {
    part.use(fur(times(C.umber, 0.95))).loft([
      { y: 0.04, x: -0.02, hx: 0.235, hz: 0.33, tone: 0.75 },
      { y: 0.2, x: -0.02, hx: 0.21, hz: 0.32 },
      { y: 0.37, x: -0.015, hx: 0.14, hz: 0.21 },
    ])
    ruff(part, times(C.umber, 1.05), 0.05, [0.225, 0.315], 0.085, 14)
  },
  // ── 등불 ───────────────────────────────────────
  /** 챙이 앞으로 선 보닛 */
  folkLampBonnet({ part, colors: { folk: C } }) {
    part.use(cloth(times(C.indigo, 0.6))).loft([
      { y: 0.225, x: 0.005, hx: 0.17, hz: 0.158 },
      { y: 0.255, hx: 0.165, hz: 0.155 },
      { y: 0.27, x: -0.02, hx: 0.14, hz: 0.135 },
      { y: 0.37, x: -0.04, hx: 0.09, hz: 0.088 },
    ])
    part.use(cloth(times(C.madder, 0.75)))
    chunk(part, [-0.02, 0.275, 0.14], [0.09, 0.08, 0.03])
  },
  /** 놋쇠 테를 두른 둥근 모자 */
  folkLampRound({ part, colors: { folk: C } }) {
    part.use(cloth(times(C.indigo, 0.55))).loft([
      { y: 0.215, x: -0.008, hx: 0.14, hz: 0.133 },
      { y: 0.31, x: -0.014, hx: 0.134, hz: 0.127 },
      { y: 0.365, x: -0.02, hx: 0.08, hz: 0.075 },
    ])
    band(part, metal(C.brass), 0.22, 0.248, 0.004)
  },
  /** 옆으로 넘어간 챙모자 */
  folkLampCap({ part, colors: { folk: C } }) {
    part.use(cloth(times(C.ochre, 0.7))).loft([
      { y: 0.235, hx: 0.15, hz: 0.142 },
      { y: 0.3, x: -0.015, z: 0.012, hx: 0.17, hz: 0.165 },
      { y: 0.36, x: -0.03, z: 0.02, hx: 0.11, hz: 0.11 },
    ])
    chunk(part, [0.17, 0.242, 0], [0.1, 0.022, 0.19], [0, 0.2, 0], 0.8)
  },
  /** 챙 좁은 높은 모자 */
  folkLampTall({ part, colors: { folk: C } }) {
    part.use(cloth(times(C.indigo, 0.42))).loft([
      { y: 0.25, hx: 0.195, hz: 0.188, cut: 0.1 },
      { y: 0.27, hx: 0.193, hz: 0.186, cut: 0.1 },
      { y: 0.28, x: -0.006, hx: 0.138, hz: 0.132 },
      { y: 0.5, x: -0.02, hx: 0.132, hz: 0.126 },
    ])
    part.use(cloth(times(C.madder, 0.7))).loft([
      { y: 0.285, x: -0.006, hx: 0.143, hz: 0.137 },
      { y: 0.33, x: -0.008, hx: 0.142, hz: 0.136 },
    ])
  },
  /** 바랜 숄 */
  folkLampShawl({ part, colors: { folk: C } }) {
    part.use(cloth(times(C.madder, 0.65))).loft([
      { y: 0.04, x: -0.03, hx: 0.195, hz: 0.27, tone: 0.75 },
      { y: 0.24, x: -0.03, hx: 0.175, hz: 0.25 },
      { y: 0.4, x: -0.015, hx: 0.1, hz: 0.12 },
    ])
    part.use(metal(C.brass))
    chunk(part, [0.155, 0.25, 0], [0.03, 0.05, 0.05])
  },
  /** 턱까지 선 깃 */
  folkLampCollar({ part, colors: { folk: C } }) {
    part.use(cloth(times(C.indigo, 0.7)))
    for (const side of SIDES) {
      chunk(part, [-0.02, 0.41, side * 0.13], [0.22, 0.17, 0.03], [0, 0, side * -0.2], 1.1)
    }
    chunk(part, [-0.13, 0.41, 0], [0.03, 0.18, 0.24], [0, 0.15, 0], 1.1)
  },
  // ── 문앞 ───────────────────────────────────────
  /** 챙 둥근 투구와 앞뒤로 선 볏 */
  folkGateCrest({ part, colors: { folk: C } }) {
    part.use(steel(C)).loft([
      { y: 0.205, hx: 0.2, hz: 0.19, cut: 0.11, tone: 0.8 },
      { y: 0.235, hx: 0.185, hz: 0.175, cut: 0.1 },
      { y: 0.25, x: -0.006, hx: 0.145, hz: 0.137 },
      { y: 0.36, x: -0.012, hx: 0.12, hz: 0.11 },
      { y: 0.4, x: -0.014, hx: 0.05, hz: 0.045 },
    ])
    part.use(cloth(C.madder))
    chunk(part, [-0.015, 0.425, 0], [0.32, 0.1, 0.045], [0, 0, 0], 1.1)
    chunk(part, [-0.18, 0.35, 0], [0.07, 0.17, 0.045], [0, 0.3, 0])
  },
  /** 뒤로 젖힌 사슬 두건 */
  folkGateCoif({ part, colors: { folk: C } }) {
    part.use(metal(times(C.iron, 0.5))).loft([
      { y: -0.1, x: -0.03, hx: 0.135, hz: 0.165, tone: 0.8 },
      { y: 0.03, x: -0.045, hx: 0.105, hz: 0.14 },
      { y: 0.09, x: -0.07, hx: 0.08, hz: 0.12 },
    ])
    skullcap(part, C)
  },
  /** 귀덮개를 단 쇠 모자 */
  folkGateCap({ part, colors: { folk: C } }) {
    part.use(steel(C)).loft([
      { y: 0.225, x: -0.008, hx: 0.142, hz: 0.136 },
      { y: 0.315, x: -0.014, hx: 0.131, hz: 0.124 },
      { y: 0.375, x: -0.02, hx: 0.065, hz: 0.06 },
    ])
    part.use(leather(C))
    for (const side of SIDES) chunk(part, [0, 0.13, side * 0.128], [0.1, 0.19, 0.022])
  },
  /** 콧등을 가린 뾰족한 투구 */
  folkGateSpire({ part, colors: { folk: C } }) {
    part.use(steel(C)).loft([
      { y: 0.215, x: -0.006, hx: 0.143, hz: 0.136 },
      { y: 0.31, x: -0.01, hx: 0.122, hz: 0.115 },
      { y: 0.44, x: -0.016, hx: 0.02, hz: 0.02 },
    ])
    chunk(part, [0.155, 0.175, 0], [0.02, 0.13, 0.034], [0, 0, 0], 1.15)
    band(part, metal(C.brass), 0.215, 0.242, 0.006)
  },
  folkGatePlates({ part, colors: { folk: C } }) {
    for (const side of SIDES) pauldron(part, steel(C), side, 0.21, 1.05)
  },
  /** 겹판과 등의 망토 */
  folkGateMantle({ part, colors: { folk: C } }) {
    for (const side of SIDES) pauldron(part, steel(C), side, 0.22, 1.2)
    part.use(cloth(times(C.madder, 0.8))).loft([
      { y: -0.62, x: -0.27, hx: 0.035, hz: 0.29, tone: 0.75 },
      { y: 0.0, x: -0.22, hx: 0.04, hz: 0.25 },
      { y: 0.36, x: -0.12, hx: 0.06, hz: 0.19 },
    ])
  },
} satisfies Record<string, Shape>

/** 손에 들고 등에 진 것. 손의 것은 쥔 자리, 등의 것은 가슴뼈가 원점이다 */
const CARRIED = {
  /** 재를 긁는 긴 고무래 */
  folkAshRake({ part, colors: { folk: C, wood } }) {
    part.use(plain(wood, 1.3))
    rod(part, -1.05, 0.78, 0.022)
    part.use(metal(times(C.iron, 0.55)))
    chunk(part, [0, 0.8, 0], [0.05, 0.09, 0.46])
    for (let i = -2; i <= 2; i++) chunk(part, [0.07, 0.8, 0.095 * i], [0.13, 0.035, 0.028])
  },
  /** 숯섬 */
  folkCharPack({ part, colors: { folk: C } }) {
    part.use(plain(times(C.straw, 0.6)))
    for (const side of SIDES) chunk(part, [-0.215, 0.12, side * 0.2], [0.04, 0.9, 0.04])
    part.use(plain(times(C.straw, 0.75))).loft([
      { y: -0.28, x: -0.37, hx: 0.13, hz: 0.24, tone: 0.75 },
      { y: 0.1, x: -0.38, hx: 0.155, hz: 0.28 },
      { y: 0.36, x: -0.38, hx: 0.145, hz: 0.265, tone: 1.1 },
    ])
    part.use(plain(times(C.dark, 1.2), 1.8))
    for (let i = 0; i < 7; i++) {
      chunk(
        part,
        [-0.38 + 0.05 * Math.cos(i * 2.3), 0.4 + 0.03 * (i % 3), 0.07 * i - 0.21],
        [0.1, 0.09, 0.24],
        [i * 0.9, 0.2, i * 0.5],
      )
    }
  },
  /** 솥을 두드려 보는 검수 막대. 치수 고리가 달렸다 */
  folkGaugeRod({ part, colors: { folk: C } }) {
    part.use(metal(times(C.iron, 0.7)))
    rod(part, -1.02, 0.6, 0.019)
    part.use(metal(C.brass)).loft([
      { y: 0.58, hx: 0.03, hz: 0.03 },
      { y: 0.64, hx: 0.055, hz: 0.055, cut: 0.03 },
      { y: 0.7, hx: 0.03, hz: 0.03 },
    ])
    for (let i = 0; i < 8; i++) {
      const angle = ((i + 0.5) / 8) * 2 * Math.PI
      const at: Vec = [0, 0.36 + 0.13 * Math.sin(angle), 0.13 * Math.cos(angle)]
      chunk(part, at, [0.024, 0.11, 0.026], [0, 0, angle])
    }
  },
  /** 기름통 */
  folkOilCask({ part, colors: { folk: C, wood } }) {
    part.use(plain(times(wood, 0.8), 1.35)).loft([
      { y: -0.3, x: -0.37, hx: 0.15, hz: 0.17, cut: 0.08, tone: 0.75 },
      { y: 0.04, x: -0.37, hx: 0.19, hz: 0.21, cut: 0.1 },
      { y: 0.38, x: -0.37, hx: 0.15, hz: 0.17, cut: 0.08, tone: 1.1 },
    ])
    part.use(metal(times(C.iron, 0.6)))
    for (const y of [-0.19, 0.27]) {
      part.loft([
        { y: y - 0.025, x: -0.37, hx: 0.178, hz: 0.198, cut: 0.09 },
        { y: y + 0.025, x: -0.37, hx: 0.178, hz: 0.198, cut: 0.09 },
      ])
    }
    part.use(metal(C.brass))
    chunk(part, [-0.37, 0.42, 0.06], [0.05, 0.1, 0.05])
    chunk(part, [-0.37, -0.16, 0.24], [0.04, 0.04, 0.12])
  },
  /** 바람을 재는 긴 장대. 끝의 천이 뒤로 날린다 */
  folkWindPole({ part, colors: { folk: C, wood } }) {
    part.use(plain(wood, 1.3))
    rod(part, -1.05, 1.18, 0.024)
    part.use(metal(times(C.iron, 0.8)))
    chunk(part, [0, 1.2, 0], [0.05, 0.08, 0.05])
    part.use(cloth(times(C.madder, 0.95)))
    chunk(part, [-0.14, 1.09, 0], [0.26, 0.13, 0.016], [0, 0.12, 0])
    chunk(part, [-0.36, 1.055, 0.015], [0.24, 0.1, 0.016], [0.12, -0.08, 0], 0.9)
    chunk(part, [-0.55, 1.07, 0.01], [0.18, 0.06, 0.016], [-0.1, 0.2, 0], 1.05)
  },
  /** 소금 자루 셋 */
  folkSaltPack({ part, colors: { folk: C } }) {
    part.use(plain(times(C.hide, 0.8)))
    for (const side of SIDES) chunk(part, [-0.24, 0.12, side * 0.19], [0.04, 0.84, 0.04])
    bundle(part, [-0.42, -0.04, 0.1], 0.27, times(C.linen, 0.85), 0.15)
    bundle(part, [-0.42, 0.02, -0.18], 0.22, times(C.wool, 0.85), -0.2)
    bundle(part, [-0.4, 0.37, 0], 0.2, times(C.linen, 0.95), 0.1)
  },
  /** 손목에 건 등 */
  folkHandLamp: ({ part, colors: { folk: C } }) => lantern(part, C, [0.03, -0.24, 0], 1.35),
  /** 등 다섯이 걸린 시렁 */
  folkLampRack({ part, colors: { folk: C, wood } }) {
    part.use(plain(times(wood, 0.8), 1.3))
    for (const side of SIDES) chunk(part, [-0.21, 0.28, side * 0.2], [0.04, 1.16, 0.04])
    chunk(part, [-0.22, 0.86, 0], [0.045, 0.045, 0.96])
    chunk(part, [-0.22, 0.42, 0], [0.045, 0.045, 0.78])
    for (const z of [-0.42, 0, 0.42]) lantern(part, C, [-0.24, 0.63, z], 1.05)
    for (const z of [-0.3, 0.3]) lantern(part, C, [-0.27, 0.2, z], 1.05)
  },
  /** 서랍장 */
  folkDrawerPack({ part, colors: { folk: C, wood } }) {
    part.use(plain(times(wood, 0.75), 1.4))
    chunk(part, [-0.36, 0.12, 0], [0.24, 0.74, 0.5])
    chunk(part, [-0.36, 0.51, 0], [0.29, 0.045, 0.56], [0, 0, 0], 1.2)
    for (const y of [-0.13, 0.09, 0.31]) {
      for (const side of SIDES) {
        part.use(plain(times(wood, 1.05), 1.4))
        chunk(part, [-0.485, y, side * 0.118], [0.03, 0.18, 0.21])
        part.use(metal(C.brass))
        chunk(part, [-0.506, y, side * 0.118], [0.025, 0.03, 0.06])
      }
    }
  },
  /** 땅에 세운 긴 창. 날 옆에 갈고리가 있다 */
  folkSpear({ part, colors: { folk: C, wood } }) {
    part.use(plain(times(wood, 0.9), 1.3))
    rod(part, -1.08, 1.12, 0.024)
    part.use(steel(C)).loft([
      { y: 1.08, hx: 0.034, hz: 0.034 },
      { y: 1.2, hx: 0.018, hz: 0.07 },
      { y: 1.5, hx: 0.004, hz: 0.006 },
    ])
    chunk(part, [0, 1.12, 0.12], [0.022, 0.1, 0.17], [0, 0, 0.25])
    chunk(part, [0, 1.12, -0.09], [0.022, 0.05, 0.12], [0, 0, -0.5])
    part.use(cloth(times(C.madder, 0.9)))
    chunk(part, [-0.03, 0.98, 0], [0.03, 0.16, 0.09], [0, 0.1, 0])
  },
  /** 긴 국자 */
  folkLadle({ part, colors: { folk: C, wood } }) {
    part.use(plain(wood, 1.3))
    rod(part, -0.18, 0.4, 0.018)
    part.use(steel(C))
    rod(part, 0.38, 0.54, 0.013)
    part.loft([
      { y: 0.52, x: 0.03, hx: 0.06, hz: 0.075 },
      { y: 0.62, x: 0.03, hx: 0.07, hz: 0.085 },
    ])
  },
  /** 큰 냄비와 이불말이 */
  folkMessPack({ part, colors: { folk: C } }) {
    part.use(metal(times(C.iron, 0.4))).at([-0.33, 0.1, 0], [0, Math.PI / 2, 0], () => {
      part.loft([
        { y: -0.1, hx: 0.29, hz: 0.29, cut: 0.165, tone: 1.1 },
        { y: 0.06, hx: 0.26, hz: 0.26, cut: 0.15 },
        { y: 0.16, hx: 0.16, hz: 0.16, cut: 0.09, tone: 0.9 },
      ])
    })
    part.use(cloth(times(C.wool, 0.7)))
    chunk(part, [-0.31, 0.45, 0], [0.19, 0.19, 0.6])
  },
  /** 등에 멘 긴 방패 */
  folkBackShield({ part, colors: { folk: C } }) {
    part.at([-0.27, 0.02, 0], [0, 0, 0.12], () => {
      part.use(cloth(times(C.madder, 0.7)))
      chunk(part, [0, 0.06, 0], [0.045, 0.84, 0.48])
      part.use(steel(C))
      for (const side of SIDES) chunk(part, [-0.012, 0.06, side * 0.24], [0.06, 0.86, 0.035])
      for (const y of [-0.36, 0.48]) chunk(part, [-0.012, y, 0], [0.06, 0.035, 0.5])
      chunk(part, [-0.035, 0.08, 0], [0.05, 0.16, 0.16], [0, 0, 0], 1.2)
    })
  },
} satisfies Record<string, Shape>

export const TOWN_FOLK_SHAPES = {
  ...WORN,
  ...CARRIED,

  // ── 얼굴. 머리칼의 색만 사람마다 다르다 ─────────────────────
  folkFaceShort({ part, colors: { folk: C } }) {
    face(part, C, C.hairDark)
    hair(part, 0.06)
  },
  /** 두 갈래로 내린 머리 */
  folkFaceLong({ part, colors: { folk: C } }) {
    face(part, C, C.hairDark)
    hair(part, -0.02)
    for (const side of SIDES) {
      chunk(part, [0, -0.03, side * 0.128], [0.06, 0.28, 0.055], [0, 0, side * -0.1])
    }
  },
  folkFaceBeard({ part, colors: { folk: C } }) {
    face(part, C, C.hairDark, C.skinWarm)
    hair(part, 0.06)
    part.use(HAIR).loft([
      { y: -0.06, x: 0.088, hx: 0.022, hz: 0.036 },
      { y: 0.0, x: 0.078, hx: 0.055, hz: 0.08 },
      { y: 0.07, x: 0.062, hx: 0.08, hz: 0.103 },
      { y: 0.115, x: 0.055, hx: 0.084, hz: 0.112 },
    ])
  },
  folkFaceElder({ part, colors: { folk: C } }) {
    face(part, C, C.hairGray, C.skinWarm)
    hair(part, 0.02)
    part.use(HAIR).loft([
      { y: -0.19, x: 0.1, hx: 0.02, hz: 0.032 },
      { y: -0.05, x: 0.085, hx: 0.05, hz: 0.07 },
      { y: 0.07, x: 0.062, hx: 0.08, hz: 0.103 },
      { y: 0.115, x: 0.055, hx: 0.084, hz: 0.112 },
    ])
  },

  // ── 숯막 마을. 숯 묻은 앞치마와 두건 ──────────────────────
  folkKilnShortCoat({ part, colors: { folk: C } }) {
    skirt(part, times(C.soot, 0.7), -0.4, [0.205, 0.235], [0.16, 0.195])
    part.use(burnt(C))
    chunk(part, [0.2, -0.21, 0], [0.045, 0.64, 0.36], [0, -0.12, 0], 1.2)
    chunk(part, [0.24, -0.3, 0.07], [0.02, 0.15, 0.13], [0, -0.12, 0], 1.7)
    belt(part, C, 0.1, [0.172, 0.208])
    // 허리에 찬 부젓가락
    part.use(metal(times(C.iron, 0.6))).at([0, 0, -0.23], [0, 0.2, -0.1], () => {
      for (const side of SIDES) rod(part, -0.42, 0.12, 0.013, side * 0.018)
    })
  },
  folkKilnLongCoat({ part, colors: { folk: C } }) {
    skirt(part, times(C.soot, 0.85), -0.74, [0.29, 0.31], [0.145, 0.178])
    part.use(burnt(C))
    chunk(part, [0.205, -0.27, 0], [0.035, 0.74, 0.36], [0, -0.17, 0], 1.15)
    // 불똥에 탄 구멍을 기운 자리
    part.use(cloth(times(C.madder, 0.75)))
    chunk(part, [0.252, -0.42, -0.08], [0.02, 0.12, 0.1], [0, -0.17, 0.2])
    belt(part, C, 0.11, [0.156, 0.187])
  },
  folkKilnTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.umber, 0.6), 0.23)
    part.use(burnt(C))
    chunk(part, [0.156, 0.05, 0], [0.035, 0.36, 0.26], [0, 0.03, 0], 1.2)
  },
  folkKilnSmithTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.soot, 0.75), 0.33, 1.18)
    apron(part, burnt(C))
    caps(part, times(C.soot, 0.75), 0.31)
  },
  folkKilnGrocerTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.moss, 0.7), 0.22, 0.96)
    // 가슴을 가로지른 멜빵에 묶은 약초
    part.use(leather(C))
    chunk(part, [0.165, 0.1, 0], [0.025, 0.48, 0.05], [0, 0.02, 0.75], 1.3)
    part.use(plain(times(C.moss, 1.2)))
    for (const z of [-0.09, 0, 0.09]) {
      chunk(part, [0.185, 0.1 + z, z], [0.05, 0.12, 0.05], [0, 0.2, 0.75])
    }
  },

  // ── 더미 마을. 쇠판을 덧댄 옷 ──────────────────────────
  folkHeapShortCoat({ part, colors: { folk: C } }) {
    skirt(part, times(C.umber, 0.75), -0.38, [0.215, 0.245], [0.165, 0.205])
    patch(part, C, [0.215, -0.13, 0], [0.03, 0.34, 0.2], [0, -0.16, 0], 1.1)
    for (const side of SIDES) {
      patch(part, C, [0.06, -0.13, side * 0.225], [0.03, 0.3, 0.2], [side * 1.45, -0.1, 0])
    }
    belt(part, C, 0.1, [0.178, 0.218])
  },
  folkHeapLongCoat({ part, colors: { folk: C } }) {
    skirt(part, times(C.rust, 0.7), -0.68, [0.285, 0.305], [0.15, 0.182])
    patch(part, C, [0.212, -0.12, 0.05], [0.03, 0.26, 0.22], [0, -0.2, 0.06], 1.1)
    patch(part, C, [0.262, -0.4, -0.05], [0.03, 0.22, 0.2], [0, -0.2, -0.08], 0.9)
    belt(part, C, 0.11, [0.16, 0.192])
    // 기름때 묻은 걸레
    part.use(cloth(times(C.linen, 0.6)))
    chunk(part, [0.05, -0.1, 0.2], [0.09, 0.3, 0.03], [0.2, 0, -0.1])
  },
  folkHeapTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.umber, 0.8), 0.25, 1.16)
    patch(part, C, [0.18, 0.12, 0], [0.035, 0.3, 0.27], [0, 0.04, 0], 1.15)
    patch(part, C, [-0.17, 0.14, 0], [0.035, 0.34, 0.34], [Math.PI, 0.04, 0])
    part.use(metal(C.brass))
    chunk(part, [0.215, 0.2, 0.06], [0.014, 0.1, 0.07], [0, 0, 0.15], 1.2)
  },
  folkHeapSmithTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.soot, 0.9), 0.33, 1.18)
    apron(part, leather(C))
    patch(part, C, [0.205, 0.1, 0.03], [0.03, 0.2, 0.2], [0, 0.03, 0.12], 1.15)
    caps(part, times(C.umber, 0.7), 0.31)
  },
  folkHeapGrocerTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.ochre, 0.75), 0.23, 1.06)
    patch(part, C, [0.168, 0.02, 0], [0.03, 0.2, 0.28], [0, 0, 0])
    part.use(cloth(times(C.rust, 0.9))).loft([
      { y: 0.19, hx: 0.17, hz: 0.25, tone: 0.8 },
      { y: 0.4, x: -0.005, hx: 0.1, hz: 0.12 },
    ])
  },

  // ── 바람막이 마을. 털가죽과 바람막이 ───────────────────────
  folkLeeShortCoat({ part, colors: { folk: C } }) {
    skirt(part, times(C.hide, 0.75), -0.36, [0.23, 0.26], [0.165, 0.2])
    ruff(part, times(C.wool, 0.75), -0.35, [0.215, 0.245], 0.075, 12)
    belt(part, C, 0.09, [0.178, 0.213])
  },
  folkLeeLongCoat({ part, colors: { folk: C } }) {
    skirt(part, times(C.slate, 0.95), -0.7, [0.29, 0.31], [0.155, 0.188])
    ruff(part, times(C.wool, 0.85), -0.67, [0.275, 0.295], 0.08, 14)
    part.use(leather(C))
    chunk(part, [0.215, -0.28, 0.02], [0.02, 0.68, 0.05], [0, -0.17, 0], 1.2)
    belt(part, C, 0.11, [0.168, 0.2])
  },
  folkLeeTorso: ({ part, colors: { folk: C } }) => torso(part, times(C.slate, 0.9), 0.25, 1.06),
  /** 소매 없는 털조끼와 앞치마 */
  folkLeeSmithTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.umber, 0.9), 0.32, 1.16)
    part.use(fur(times(C.hide, 0.95))).loft([
      { y: -0.12, x: -0.015, hx: 0.17, hz: 0.225, tone: 0.8 },
      { y: 0.16, x: -0.012, hx: 0.19, hz: 0.29 },
      { y: 0.33, x: -0.012, hx: 0.15, hz: 0.3 },
    ])
    apron(part, burnt(C))
  },
  /** 껴입어 둥근 몸과 목도리 */
  folkLeeGrocerTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.wool, 0.68), 0.27, 1.32)
    part.use(cloth(times(C.madder, 0.85))).loft([
      { y: 0.3, x: 0.005, hx: 0.14, hz: 0.165 },
      { y: 0.42, x: 0.005, hx: 0.13, hz: 0.14 },
    ])
    chunk(part, [0.2, 0.17, -0.07], [0.03, 0.3, 0.09], [0, 0.02, 0.08], 1.1)
  },

  // ── 등불 마을. 낡은 도시 옷과 등불 ────────────────────────
  folkLampShortCoat({ part, colors: { folk: C } }) {
    skirt(part, times(C.indigo, 0.6), -0.34, [0.195, 0.225], [0.15, 0.182])
    belt(part, C, 0.1, [0.16, 0.192])
    lantern(part, C, [0.05, -0.16, 0.25], 0.9)
  },
  /** 뒤가 길고 단추가 두 줄인 외투 */
  folkLampLongCoat({ part, colors: { folk: C } }) {
    skirt(part, times(C.indigo, 0.5), -0.78, [0.25, 0.275], [0.145, 0.175])
    part.use(cloth(times(C.madder, 0.6)))
    chunk(part, [0.2, -0.32, 0], [0.03, 0.86, 0.12], [0, -0.12, 0])
    part.use(metal(times(C.brass, 0.9)))
    for (const side of SIDES) {
      for (const y of [0.04, -0.08, -0.2]) {
        chunk(part, [0.18 - 0.1 * y, y, side * 0.085], [0.02, 0.03, 0.03])
      }
    }
  },
  folkLampTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.indigo, 0.5), 0.225)
    part.use(cloth(times(C.indigo, 0.72)))
    for (const side of SIDES) {
      chunk(part, [0.15, 0.2, side * 0.085], [0.03, 0.3, 0.1], [0, 0.08, side * 0.28], 1.15)
    }
    part.use(cloth(times(C.linen, 0.8)))
    chunk(part, [0.13, 0.32, 0], [0.06, 0.12, 0.09], [0, 0.2, 0])
  },
  /** 단추 달린 조끼와 걷은 소매 */
  folkLampSmithTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.linen, 0.55), 0.29, 1.12)
    part.use(cloth(times(C.madder, 0.55))).loft([
      { y: -0.13, hx: 0.162, hz: 0.2, tone: 0.85 },
      { y: 0.18, x: 0.002, hx: 0.182, hz: 0.215 },
      { y: 0.36, x: -0.012, hx: 0.12, hz: 0.18 },
    ])
    part.use(metal(C.brass))
    for (const y of [-0.05, 0.06, 0.17]) chunk(part, [0.182, y, 0], [0.018, 0.03, 0.03])
    caps(part, times(C.linen, 0.55), 0.27)
  },
  folkLampGrocerTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.ochre, 0.6), 0.215, 0.95)
    part.use(cloth(times(C.indigo, 0.75))).loft([
      { y: 0.3, hx: 0.125, hz: 0.14 },
      { y: 0.42, hx: 0.105, hz: 0.11 },
    ])
    part.use(leather(C))
    for (const side of SIDES) {
      chunk(part, [0.148, 0.14, side * 0.11], [0.03, 0.4, 0.045], [0, 0.08, 0], 1.3)
    }
  },

  // ── 문앞 마을. 갑옷 입은 수비대 ─────────────────────────
  /** 넓적다리를 덮은 겹판 */
  folkGateShortCoat({ part, colors: { folk: C } }) {
    skirt(part, times(C.madder, 0.6), -0.36, [0.21, 0.24], [0.165, 0.2])
    part.use(steel(C))
    for (const side of SIDES) {
      for (let i = 0; i < 3; i++) {
        chunk(
          part,
          [0.11, -0.1 * i, side * (0.18 + 0.012 * i)],
          [0.2, 0.12, 0.05],
          [side * 0.55, -0.12, 0],
          1.1 - 0.12 * i,
        )
      }
    }
    belt(part, C, 0.1, [0.175, 0.21])
  },
  /** 사슬 자락 위에 앞뒤로 늘어뜨린 군복 */
  folkGateLongCoat({ part, colors: { folk: C } }) {
    skirt(part, times(C.iron, 0.4), -0.5, [0.235, 0.265], [0.16, 0.195])
    part.use(cloth(times(C.madder, 0.75)))
    for (const side of SIDES) {
      chunk(part, [side * 0.215, -0.27, 0], [0.03, 0.74, 0.26], [0, side * -0.1, 0], 1.05)
    }
    crest(part, C, 0.248, -0.38)
    belt(part, C, 0.1, [0.17, 0.205])
  },
  /** 가운데가 선 가슴받이 */
  folkGateTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.soot, 0.8), 0.27, 1.08)
    part.use(steel(C)).loft([
      { y: -0.1, x: 0.01, hx: 0.16, hz: 0.185, tone: 0.85 },
      { y: 0.12, x: 0.03, hx: 0.185, hz: 0.225, tone: 1.05 },
      { y: 0.33, hx: 0.14, hz: 0.21 },
    ])
    chunk(part, [0.212, 0.12, 0], [0.03, 0.38, 0.035], [0, 0.03, 0], 1.25)
  },
  /** 사슬 옷 위의 앞치마 */
  folkGateSmithTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.iron, 0.42), 0.33, 1.18)
    apron(part, leather(C))
  },
  /** 솜을 누빈 옷. 가로로 골이 진다 */
  folkGateGrocerTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.straw, 0.65), 0.255, 1.18)
    part.use(cloth(times(C.straw, 0.75)))
    for (const y of [-0.08, 0.02, 0.12, 0.22]) {
      part.loft([
        { y: y - 0.034, x: 0.003, hx: 0.183, hz: 0.232 },
        { y: y + 0.034, x: 0.003, hx: 0.183, hz: 0.232 },
      ])
    }
    part.use(cloth(times(C.madder, 0.8))).loft([
      { y: 0.31, hx: 0.12, hz: 0.14 },
      { y: 0.41, hx: 0.105, hz: 0.11 },
    ])
  },
  folkGateKeeperTorso({ part, colors: { folk: C } }) {
    torso(part, times(C.iron, 0.42), 0.26, 1.04)
    part.use(cloth(times(C.madder, 0.75)))
    chunk(part, [0.165, 0.1, 0], [0.03, 0.46, 0.26], [0, 0.03, 0], 1.1)
    crest(part, C, 0.186, 0.12)
  },
} satisfies Record<string, Shape>

/** 받은 모형을 입어도 남는 것 */
export const TOWN_WORN = Object.keys({ ...WORN, ...CARRIED }) as (
  | keyof typeof WORN
  | keyof typeof CARRIED
)[]
