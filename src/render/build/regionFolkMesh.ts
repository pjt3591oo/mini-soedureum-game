// 지역의 적 가운데 두 발로 선 다섯(04의 10.7절): 갈고리꾼, 숯장작꾼, 쇳물뱉이, 주물 병사, 큰메꾼. 위에서 내려다봐
// 갈고리꾼은 갓과 긴 줄, 장작꾼은 가로로 누운 더미, 쇳물뱉이는 그을린 독과 나팔, 주물 병사는 네모난 어깨,
// 큰메꾼은 겹친 등판과 메다. 치수는 m, +x가 앞, +z가 오른쪽이다.
import { hull } from './delveFoesMesh.ts'
import { CRACK_WIDTH, crackOf, cut, times } from './finishes.ts'
import type { Point } from './meshBuilder.ts'
import {
  beam,
  fringe,
  grime,
  isFull,
  links,
  matte,
  mix,
  plate,
  vat,
  type Workshop,
} from './regionFoesMesh.ts'

const SIDES = [1, -1] as const

export const REGION_FOLK_SHAPES = {
  // ── 갈고리꾼 ─────────────────────────────────
  /** 마른 몸통에 갈대 도롱이를 두 층 둘렀다. 왼쪽 어깨에 그물 뭉치를 멨다 */
  gafferCoat({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.3, 0.4], rust: 0.3, wear: 0 })
    const { reed, moss } = colors.foes
    vat(
      part,
      8,
      [
        { y: -0.24, rx: 0.1, rz: 0.13, finish: matte(times(reed, 0.35)) },
        { y: 0.06, x: 0.01, rx: 0.12, rz: 0.15, finish: matte(times(reed, 0.45)) },
        { y: 0.34, x: -0.02, rx: 0.13, rz: 0.2, finish: matte(times(reed, 0.7)) },
        { y: 0.5, x: 0.02, rx: 0.075, rz: 0.09, finish: matte(times(reed, 0.4)) },
        { y: 0.62, x: 0.04, rx: 0.085, rz: 0.095, finish: matte(times(reed, 0.4)) },
      ],
      rng,
    )
    part.use(matte(times(reed, 0.85)))
    fringe(part, rng, {
      ...{ y: 0.24, x: -0.01, rx: 0.13, rz: 0.18, count: 12, drop: [0.3, 0.46], out: 0.07 },
    })
    part.use(matte(times(reed, 1.35)))
    fringe(part, rng, {
      ...{ y: 0.47, x: -0.01, rx: 0.1, rz: 0.17, count: 12, drop: [0.2, 0.36], out: 0.11 },
    })
    // 세운 깃
    part.use(matte(times(reed, 1.1)))
    fringe(part, rng, {
      ...{ y: 0.44, x: 0.0, rx: 0.07, rz: 0.09, count: 8, drop: [-0.2, -0.13], out: 0.05 },
      from: 0.7,
      to: 5.6,
    })
    part.use(matte(times(mix(reed, moss, 0.6), 0.7), 0.95))
    part.at([-0.08, 0.42, -0.19], [0.3, -0.2, -0.6], () => {
      hull(part, [
        { y: -0.07, hx: 0.11, hz: 0.08, cut: 0.04, tone: 0.7 },
        { y: 0.03, hx: 0.12, hz: 0.09, cut: 0.045 },
        { y: 0.09, hx: 0.06, hz: 0.05, cut: 0.02, tone: 1.2 },
      ])
    })
  },
  /** 허리에서 무릎까지 벌어진 아랫자락. 왼쪽 뒤에 고기 광주리를, 오른쪽에 갈고리를 달았다 */
  gafferSkirt({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.55, 0.1], rust: 0.35, wear: 0 })
    const { reed } = colors.foes
    part.use(matte(times(reed, 0.7)))
    fringe(part, rng, {
      ...{ y: 0.1, rx: 0.12, rz: 0.15, count: 13, drop: [0.42, 0.7], out: 0.11, blunt: 0.6 },
      from: 0.35,
      to: 6.0,
    })
    part.use(matte(times(colors.leather, 0.8), 0.85))
    hull(part, [
      { y: 0.05, hx: 0.135, hz: 0.165, cut: 0.05 },
      { y: 0.12, hx: 0.13, hz: 0.16, cut: 0.05, tone: 1.2 },
    ])
    part.use(matte(times(colors.wood, 0.7), 0.9))
    part.at([-0.2, -0.04, -0.17], [0.2, -0.25, 0], () => {
      hull(part, [
        { y: -0.15, hx: 0.075, hz: 0.09, cut: 0.035, tone: 0.7 },
        { y: 0.02, hx: 0.105, hz: 0.12, cut: 0.045 },
        { y: 0.1, hx: 0.07, hz: 0.085, cut: 0.03, tone: 1.2 },
        { y: 0.13, hx: 0.085, hz: 0.1, cut: 0.035, tone: 0.8 },
      ])
    })
    part.use(cut(colors))
    beam(part, [0.08, 0.04, 0.17], [0.09, -0.16, 0.21], 0.014)
    beam(part, [0.09, -0.16, 0.21], [0.16, -0.12, 0.22], 0.014, 0.005)
  },
  /** 한쪽이 처지고 살이 뜯긴 삿갓과 그 밑의 어두운 두건. 위에서는 밝은 원으로 보인다 */
  gafferHat({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.0, 0.1], rust: 0.45, wear: 0 })
    const { hat } = colors.foes
    const straw = matte(hat, 0.9)
    const dark = matte(times(hat, 0.25), 0.9)
    const hood = matte([0.02, 0.022, 0.025], 0.7)
    vat(
      part,
      8,
      [
        { y: -0.13, x: 0.01, rx: 0.075, rz: 0.08, finish: hood },
        { y: -0.02, x: 0.03, rx: 0.1, rz: 0.1, finish: hood, tone: 1.6 },
        { y: 0.09, x: 0.02, rx: 0.09, rz: 0.09, finish: hood },
      ],
      rng,
    )
    // 두건 밑으로 늘어진 헝겊
    part.use(matte(times(colors.foes.reed, 0.5), 0.95))
    fringe(part, rng, {
      ...{ y: 0.02, x: 0.0, rx: 0.1, rz: 0.1, count: 6, drop: [0.14, 0.26], out: 0.03 },
      from: 1.6,
      to: 4.7,
    })
    part.at([0, 0, 0], [0, 0.05, -0.07], () => {
      vat(
        part,
        12,
        [
          { y: 0.06, x: 0.0, rx: 0.4, rz: 0.4, finish: dark },
          { y: 0.085, x: 0.0, rx: 0.41, rz: 0.41, finish: straw },
          { y: 0.17, x: -0.01, rx: 0.28, rz: 0.28, finish: dark, tone: 2 },
          { y: 0.185, x: -0.01, rx: 0.25, rz: 0.25, finish: straw, tone: 1.1 },
          { y: 0.28, x: -0.03, rx: 0.1, rz: 0.1, finish: dark, tone: 1.6 },
          { y: 0.36, x: -0.05, rx: 0.03, rz: 0.03, finish: dark },
        ],
        rng,
      )
      part.use(straw)
      fringe(part, rng, {
        ...{ y: 0.088, rx: 0.4, rz: 0.4, count: 13, drop: [-0.005, 0.06], out: 0.045, blunt: 0.75 },
      })
    })
  },
  /** 갈고리 장대. 쥔 자리에서 +y로 2.3, −y로 0.9 m다 */
  gaffPole({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.9, 0.4] })
    part.use(matte(times(colors.wood, 0.9), 0.8, 1.4))
    hull(part, [
      { y: -0.9, x: 0.01, hx: 0.022, hz: 0.022, cut: 0.008 },
      { y: 0.2, x: 0.0, hx: 0.032, hz: 0.032, cut: 0.012 },
      { y: 1.1, x: 0.012, hx: 0.03, hz: 0.03, cut: 0.012, tone: 0.9 },
      { y: 1.95, x: 0, hx: 0.024, hz: 0.024, cut: 0.008 },
    ])
    // 새끼로 감은 자리와 늘어진 줄
    part.use(matte(times(colors.foes.reed, 1.4), 0.95))
    hull(part, [
      { y: 1.66, hx: 0.04, hz: 0.04, cut: 0.014 },
      { y: 1.92, hx: 0.046, hz: 0.046, cut: 0.016 },
    ])
    beam(part, [0, 1.68, 0.03], [-0.1, 1.4, 0.05], 0.014, 0.008)
    part.use(cut(colors))
    beam(part, [0, 1.88, 0], [0, 2.3, 0], 0.05, 0.01, 1.3)
    beam(part, [0, 1.96, 0], [0.17, 2.07, 0], 0.044, 0.036, 1.3)
    beam(part, [0.16, 2.07, 0], [0.25, 1.98, 0], 0.036, 0.028, 1.3)
    beam(part, [0.245, 1.99, 0], [0.22, 1.77, 0], 0.028, 0.006, 1.3)
  },

  // ── 장작꾼 ──────────────────────────────────
  /** 짐에 눌려 굽은 넓은 상체. 가슴을 가로지른 멜빵과 기운 가죽 */
  loggerBody({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.25, 0.4], rust: 0.3, wear: 0.1 })
    const { bark } = colors.foes
    vat(
      part,
      8,
      [
        { y: -0.16, x: 0.02, rx: 0.2, rz: 0.24, finish: matte(times(bark, 0.5)) },
        { y: 0.0, x: 0.07, rx: 0.25, rz: 0.3, finish: matte(times(bark, 0.9)) },
        { y: 0.17, x: 0.04, rx: 0.23, rz: 0.33, finish: matte(times(bark, 0.8)) },
        { y: 0.4, x: -0.02, rx: 0.25, rz: 0.42, finish: matte(times(bark, 1.2)) },
        { y: 0.54, x: -0.03, rx: 0.17, rz: 0.27, finish: matte(times(bark, 1.1)) },
      ],
      rng,
    )
    // 두꺼운 어깨 덧댐. 오른쪽이 크다
    part.use(matte(times(colors.leather, 0.9), 0.85))
    for (const side of SIDES) {
      const big = side > 0 ? 1.15 : 0.92
      part.at([-0.01, 0.42, 0.35 * side], [0, 0, 0.55 * side], () => {
        hull(part, [
          { y: -0.06, hx: 0.2 * big, hz: 0.14 * big, cut: 0.06, tone: 0.7 },
          { y: 0.06, hx: 0.17 * big, hz: 0.12 * big, cut: 0.05 },
          { y: 0.12, hx: 0.09 * big, hz: 0.07 * big, cut: 0.03, tone: 1.2 },
        ])
      })
    }
    part.use(matte(times(colors.leather, 0.5), 0.8))
    for (const side of SIDES) {
      beam(part, [0.27, -0.02, 0.1 * side], [0.25, 0.32, 0.2 * side], 0.04, 0.036)
      beam(part, [0.25, 0.31, 0.2 * side], [0.06, 0.55, 0.23 * side], 0.036)
    }
    if (isFull(part)) beam(part, [0.29, 0.13, -0.15], [0.29, 0.14, 0.15], 0.03)
  },
  /** 앞으로 숙인 두건. 목덜미에서 어깨로 자락이 이어진다 */
  loggerHood({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.25], rust: 0.2, wear: 0 })
    const { char, bark } = colors.foes
    part.use(matte(times(mix(char, bark, 0.5), 1.4), 0.95))
    hull(part, [
      { y: -0.1, x: -0.02, hx: 0.14, hz: 0.16, cut: 0.06, tone: 0.7 },
      { y: 0.06, x: 0.03, hx: 0.14, hz: 0.13, cut: 0.05 },
      { y: 0.2, x: 0.05, hx: 0.12, hz: 0.105, cut: 0.05, tone: 1.15 },
      { y: 0.29, x: -0.02, hx: 0.05, hz: 0.05, cut: 0.02 },
    ])
    fringe(part, rng, {
      ...{ y: -0.02, x: -0.01, rx: 0.13, rz: 0.15, count: 9, drop: [0.1, 0.2], out: 0.07 },
    })
    // 얼굴이 있을 자리는 어둡다
    part.use(matte([0.012, 0.011, 0.012], 0.9))
    hull(part, [
      { y: 0.0, x: 0.14, hx: 0.036, hz: 0.07, cut: 0.02 },
      { y: 0.17, x: 0.15, hx: 0.036, hz: 0.065, cut: 0.025 },
    ])
  },
  /** 무릎까지 오는 가죽 앞치마와 허리춤의 쐐기 */
  loggerApron({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.35, 0.05], rust: 0.3, wear: 0.1 })
    part.use(matte(times(colors.leather, 0.7), 0.85))
    hull(part, [
      { y: -0.02, x: 0.01, hx: 0.21, hz: 0.25, cut: 0.08, tone: 0.8 },
      { y: 0.09, x: 0.01, hx: 0.2, hz: 0.24, cut: 0.08, tone: 1.2 },
    ])
    fringe(part, rng, {
      ...{ y: 0.03, x: 0.01, rx: 0.2, rz: 0.23, count: 9, drop: [0.24, 0.38], out: 0.06 },
      blunt: 0.8,
      from: -1.1,
      to: 1.1,
    })
    fringe(part, rng, {
      ...{ y: 0.03, x: 0.01, rx: 0.2, rz: 0.23, count: 7, drop: [0.16, 0.28], out: 0.05 },
      blunt: 0.7,
      from: 1.9,
      to: 4.4,
    })
    part.use(cut(colors))
    beam(part, [0.02, 0.08, 0.26], [0.03, -0.16, 0.29], 0.05, 0.012, 1.1)
  },
  /** 지게에 가로로 쌓은 장작. 굵기와 길이가 저마다 다르고 팬 끝만 밝다. 원점이 바닥의 앞이다 */
  logPack({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.45], rust: 0.35, wear: 0 })
    const { log, bark } = colors.foes
    const [end, skin] = [matte(log, 0.9), matte(times(bark, 1.6), 0.95)]
    const logs = [
      [-0.12, 0.12, 0.02, 0.66, 0.12, 0.03],
      [-0.37, 0.12, -0.04, 0.62, 0.135, -0.04],
      [-0.11, 0.35, -0.06, 0.58, 0.105, -0.05],
      [-0.35, 0.37, 0.05, 0.7, 0.12, 0.06],
      [-0.22, 0.57, -0.02, 0.56, 0.11, -0.09],
      [-0.44, 0.56, 0.1, 0.42, 0.08, 0.12],
    ]
    for (const [k, [x, y, z, half, r, skew]] of logs.entries()) {
      const sides = part.detail === 'full' ? 7 : part.detail === 'trace' ? 6 : 4
      const spot = (i: number, s: number): Point => {
        const angle = ((i + k * 0.3) / sides) * 2 * Math.PI
        const [ex, ey] = [x + skew * s, y + 0.4 * skew * s]
        return [ex + r * Math.cos(angle), ey + r * Math.sin(angle), z + half * s]
      }
      for (let i = 0; i < sides; i++) {
        // 쪼갠 장작이라 한 면씩 밝은 속살이 보인다
        part.use(i === (k * 3) % 7 ? end : skin)
        part.face([spot(i, 1), spot(i, -1), spot(i + 1, -1), spot(i + 1, 1)], i % 2 ? 0.85 : 1.1)
      }
      const ring = Array.from({ length: sides }, (_, i) => i)
      part.use(end)
      part.face(
        ring.map((i) => spot(i, 1)),
        1.2,
      )
      part.face(
        ring.reverse().map((i) => spot(i, -1)),
        1.2,
      )
    }
    // 지게의 두 다리와 묶은 새끼
    part.use(matte(times(colors.wood, 0.45), 0.9))
    for (const side of SIDES) {
      beam(part, [0.03, -0.2, 0.26 * side], [-0.02, 0.78, 0.16 * side], 0.036, 0.03)
      if (isFull(part)) beam(part, [0.02, -0.03, 0.25 * side], [-0.5, -0.02, 0.25 * side], 0.032)
    }
    part.use(matte(times(colors.leather, 0.6), 0.9))
    for (const z of [-0.33, 0.35]) {
      if (isFull(part)) beam(part, [0.0, 0.46, z], [-0.2, 0.7, z], 0.028)
      if (isFull(part)) beam(part, [-0.2, 0.69, z], [-0.49, 0.62, z], 0.028)
    }
    beam(part, [-0.5, 0.06, 0.35], [-0.56, -0.16, 0.37], 0.022, 0.014)
  },
  /** 손에 든 장작. 가운데가 원점이고 z로 누웠다. 한쪽 끝이 탄다 */
  logHeld({ part, colors }: Workshop) {
    part.weather = grime({ rust: 0.3, wear: 0 })
    const { log, bark, char } = colors.foes
    part.use(matte(times(bark, 1.6), 0.95))
    beam(part, [0, 0, -0.34], [0.01, 0, 0.08], 0.085, 0.095)
    part.use(matte(times(char, 1.4), 0.95))
    beam(part, [0.01, 0, 0.06], [0.0, 0, 0.2], 0.1, 0.09)
    part.use(matte(log, 0.9))
    beam(part, [0, 0, -0.37], [0, 0, -0.33], 0.085)
    part.use(crackOf(colors))
    beam(part, [0, 0, 0.18], [0, 0, 0.4], 0.09, 0.045)
    part.use(matte(times(bark, 1.3), 0.95))
    part.spike([0.05, 0.05, -0.1], [0.12, 0.12, -0.2], 0.03, 3)
  },

  // ── 쇳물뱉이 ─────────────────────────────────
  /** 처진 구리 독. 두드려 편 판을 띠로 묶었고 앞에 쇠살 화구, 등에 그을린 굴뚝이 있다 */
  spewBelly({ part, colors, rng }: Workshop) {
    part.weather = grime({
      soot: [-0.4, 0.25],
      rust: 0.45,
      patch: { color: colors.foes.patina, share: 0.2 },
    })
    const { copper } = colors.foes
    const skin = matte(times(copper, 0.95), 0.8)
    const band = matte(times(colors.foes.blued, 0.7), 0.7, 1.5)
    vat(
      part,
      12,
      [
        { y: -0.44, x: 0.02, rx: 0.2, rz: 0.24, finish: matte(times(copper, 0.3), 0.6) },
        { y: -0.3, x: 0.07, rx: 0.42, rz: 0.44, finish: skin, tone: 0.75 },
        { y: -0.1, x: 0.09, rx: 0.52, rz: 0.53, finish: crackOf(colors) },
        { y: -0.065, x: 0.09, rx: 0.52, rz: 0.53, finish: band },
        { y: 0.0, x: 0.07, rx: 0.5, rz: 0.51, finish: skin },
        { y: 0.2, x: 0.01, rx: 0.36, rz: 0.4, finish: skin, tone: 0.55 },
        { y: 0.23, x: 0.0, rx: 0.37, rz: 0.41, finish: skin, tone: 1.1 },
        { y: 0.38, x: -0.03, rx: 0.24, rz: 0.27, finish: band },
        { y: 0.45, x: -0.03, rx: 0.2, rz: 0.22, finish: skin },
      ],
      rng,
    )
    // 화구의 틀과 쇠살
    part.use(band)
    beam(part, [0.48, -0.05, 0], [0.64, -0.06, 0], 0.2, 0.17)
    part.use(crackOf(colors))
    beam(part, [0.62, -0.06, 0], [0.655, -0.06, 0], 0.125, 0.12)
    part.use(matte(times(copper, 0.35), 0.5))
    for (const z of [-0.07, 0, 0.07]) {
      if (isFull(part)) beam(part, [0.655, -0.19, z], [0.655, 0.07, z], 0.013)
    }
    // 어깨를 덮은 판. 왼쪽은 덧댄 조각이 하나 더 있다
    part.use(matte(times(copper, 1.25), 0.75, 1.4))
    for (const side of SIDES) {
      part.at([0.03, 0.24, 0.36 * side], [0, 0.1, 0.75 * side], () => {
        hull(part, [
          { y: -0.08, hx: 0.2, hz: 0.15, cut: 0.06, tone: 0.7 },
          { y: 0.06, hx: 0.17, hz: 0.13, cut: 0.05 },
          { y: 0.11, hx: 0.08, hz: 0.07, cut: 0.03, tone: 1.2 },
        ])
      })
    }
    part.use(matte(times(colors.foes.patina, 0.7), 0.85, 1.4))
    part.at([0.3, 0.05, -0.36], [-0.85, 0.35, 0], () => {
      hull(part, [
        { y: -0.12, x: 0.03, hx: 0.03, hz: 0.13, cut: 0.01 },
        { y: 0.12, x: 0.01, hx: 0.03, hz: 0.11, cut: 0.01, tone: 1.2 },
      ])
    })
    // 등의 굴뚝
    part.use(matte(times(colors.foes.blued, 0.55), 0.8, 1.4))
    beam(part, [-0.26, 0.1, 0.14], [-0.46, 0.3, 0.17], 0.08, 0.075)
    beam(part, [-0.44, 0.27, 0.17], [-0.47, 0.62, 0.19], 0.076, 0.06)
    beam(part, [-0.47, 0.6, 0.19], [-0.475, 0.68, 0.195], 0.074, 0.07, 1.3)
  },
  /** 마디진 목. 원점이 목 밑이고 끝은 나팔의 뿌리(0.2, 0.52)다 */
  spewNeck({ part, colors }: Workshop) {
    part.weather = grime({
      soot: [-0.1, 0.35],
      rust: 0.5,
      patch: { color: colors.foes.patina, share: 0.18 },
    })
    const { copper } = colors.foes
    const [skin, ring] = [
      matte(times(copper, 0.65), 0.85, 1.3),
      matte(times(copper, 1.15), 0.7, 1.5),
    ]
    const path: readonly (readonly [Point, Point, number, number])[] = [
      [[-0.02, -0.08, 0], [-0.03, 0.12, 0], 0.15, 0.125],
      [[-0.03, 0.1, 0], [0.0, 0.29, 0], 0.115, 0.105],
      [[0.0, 0.27, 0], [0.08, 0.43, 0], 0.1, 0.095],
      [[0.07, 0.41, 0], [0.22, 0.53, 0], 0.092, 0.085],
    ]
    for (const [from, to, r0, r1] of path) {
      part.use(skin)
      beam(part, from, to, r0 * 0.86, r1 * 0.86)
      // 마디마다 두른 굵은 테
      part.use(ring)
      const near = [0, 1, 2].map((k) => from[k] + 0.62 * (to[k] - from[k])) as unknown as Point
      beam(part, near, to, r1 * 1.12, r1 * 1.05)
    }
    // 턱 밑으로 흘러 굳은 쇳물
    part.use(crackOf(colors))
    beam(part, [0.09, 0.02, 0.02], [0.14, 0.32, 0.01], 0.022, 0.03)
    part.use(matte(times(colors.foes.blued, 0.6), 0.7))
    links(part, [0.0, 0.16, 0.12], [0.06, 0.4, 0.1], 4, 0.022, 0.1)
  },
  /** 나팔 주둥이. 원점이 뿌리고 +x로 벌어진다. 입술이 우그러지고 쇳물이 흘러 굳었다 */
  spewHorn({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [0.34, 0.05], axis: 0, rust: 0.4 })
    const { copper } = colors.foes
    const lip = matte(times(copper, 1.15), 0.65)
    part.at([-0.04, 0, 0], [0, Math.PI / 2, 0], () => {
      vat(
        part,
        8,
        [
          { y: -0.03, rx: 0.09, rz: 0.09, finish: lip, tone: 0.7 },
          { y: 0.12, rx: 0.095, rz: 0.1, finish: lip },
          { y: 0.26, x: 0.01, rx: 0.15, rz: 0.17, finish: lip, tone: 1.1 },
          { y: 0.34, x: 0.02, rx: 0.21, rz: 0.24, finish: lip, tone: 1.2 },
          { y: 0.36, x: 0.02, rx: 0.19, rz: 0.22, finish: lip, tone: 0.4 },
          { y: 0.27, x: 0.01, rx: 0.1, rz: 0.11, finish: crackOf(colors) },
        ],
        rng,
      )
    })
    part.use(matte(times(copper, 0.45), 0.8))
    for (const [z, long] of [
      [0.06, 0.13],
      [-0.03, 0.08],
      [-0.1, 0.1],
    ]) {
      part.spike([0.29, -0.17, z], [0.31, -0.2 - long, z], 0.032, 4)
    }
  },

  // ── 주물 병사 ────────────────────────────────
  /** 한 틀로 찍은 갑옷. 배의 판이 겹치고 가슴판이 앞으로 나왔다. 어깨에서 등까지 이음매의 지느러미가 남았다 */
  guardBody({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.35, 0.35], rust: 0.6, wear: 0.45 })
    const { cast } = colors.foes
    const iron = matte(cast, 0.82, 1.3)
    const bright = matte(times(cast, 1.25), 0.82, 1.3)
    const dark = matte(times(cast, 0.22), 0.8)
    part.use(dark)
    hull(part, [
      { y: -0.3, hx: 0.11, hz: 0.15, cut: 0.04 },
      { y: 0.1, hx: 0.13, hz: 0.18, cut: 0.04 },
      { y: 0.55, hx: 0.1, hz: 0.11, cut: 0.04 },
    ])
    // 아래로 벌어지며 겹친 배의 판 셋
    part.use(iron)
    for (const [y, x, wide] of [
      [-0.21, 0.0, 0.0],
      [-0.11, 0.005, 0.012],
      [-0.01, 0.01, 0.026],
    ]) {
      hull(part, [
        { y, x, hx: 0.155 + wide, hz: 0.2 + wide, cut: 0.045, tone: 0.8 },
        { y: y + 0.12, x, hx: 0.13 + wide, hz: 0.17 + wide, cut: 0.045, tone: 1.1 },
      ])
    }
    // 가슴판. 가운데가 앞으로 나온 배 꼴이다
    hull(part, [
      { y: 0.07, x: 0.02, hx: 0.16, hz: 0.21, cut: 0.05, tone: 0.75 },
      { y: 0.16, x: 0.035, hx: 0.21, hz: 0.27, cut: 0.07 },
      { y: 0.36, x: 0.015, hx: 0.2, hz: 0.3, cut: 0.06, tone: 1.1 },
      { y: 0.47, x: -0.01, hx: 0.13, hz: 0.22, cut: 0.05 },
    ])
    // 목을 두른 깃
    part.use(bright)
    hull(part, [
      { y: 0.42, x: 0.0, hx: 0.12, hz: 0.13, cut: 0.04, tone: 0.7 },
      { y: 0.53, x: 0.01, hx: 0.165, hz: 0.175, cut: 0.05 },
      { y: 0.5, x: 0.01, hx: 0.12, hz: 0.13, cut: 0.04, tone: 0.2 },
    ])
    // 네모난 어깨. 위판이 아래판 둘을 덮는다
    for (const side of SIDES) {
      part.at([0, 0.4, 0.41 * side], [0, 0, 0.14 * side], () => {
        part.use(iron)
        hull(part, [
          { y: -0.24, z: 0.015 * side, hx: 0.15, hz: 0.11, cut: 0.03, tone: 0.75 },
          { y: -0.12, hx: 0.14, hz: 0.1, cut: 0.03 },
        ])
        hull(part, [
          { y: -0.15, z: 0.015 * side, hx: 0.175, hz: 0.13, cut: 0.03, tone: 0.8 },
          { y: -0.02, hx: 0.16, hz: 0.12, cut: 0.03 },
        ])
        part.use(bright)
        hull(part, [
          { y: -0.05, z: 0.015 * side, hx: 0.2, hz: 0.155, cut: 0.035, tone: 0.85 },
          { y: 0.07, hx: 0.19, hz: 0.145, cut: 0.035, tone: 1.1 },
          { y: 0.12, z: -0.02 * side, hx: 0.12, hz: 0.09, cut: 0.03 },
        ])
      })
    }
    // 왼어깨에 떼지 않은 탕구와 앞뒤로 삐져나온 쇠 지느러미
    part.use(matte(times(cast, 0.55), 0.6, 1.5))
    part.at([-0.04, 0.5, -0.42], [0.2, -0.1, -0.2], () => {
      hull(part, [
        { y: 0, hx: 0.05, hz: 0.05, cut: 0.012 },
        { y: 0.13, hx: 0.064, hz: 0.064, cut: 0.016, tone: 1.3 },
      ])
    })
    part.use(matte(times(cast, 0.6), 0.7, 1.3))
    beam(part, [0.235, 0.1, 0], [0.225, 0.42, 0], 0.024, 0.018)
    beam(part, [-0.165, 0.1, 0], [-0.185, 0.4, 0], 0.028, 0.022)
  },
  /** 허리띠와 그 밑에 매달린 치마 판. 앞의 긴 판은 끝이 부러졌고 오른쪽에 사슬이 늘어졌다 */
  guardFauld({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.05], rust: 0.7, wear: 0.4 })
    const { cast } = colors.foes
    part.use(matte(times(colors.leather, 0.45), 0.8))
    hull(part, [
      { y: 0.02, hx: 0.16, hz: 0.2, cut: 0.05 },
      { y: 0.11, hx: 0.155, hz: 0.195, cut: 0.05, tone: 1.2 },
    ])
    part.use(matte(times(cast, 0.85), 0.82, 1.3))
    // 앞, 뒤, 양옆
    plate(
      part,
      [
        [0.15, 0.06, -0.1],
        [0.15, 0.06, 0.1],
        [0.235, -0.3, 0.12],
        [0.245, -0.38, 0.02],
        [0.23, -0.26, -0.12],
      ],
      [0.026, 0, 0],
    )
    plate(
      part,
      [
        [-0.15, 0.06, -0.13],
        [-0.15, 0.06, 0.13],
        [-0.22, -0.27, 0.16],
        [-0.22, -0.25, -0.16],
      ],
      [-0.026, 0, 0],
      0.9,
    )
    for (const side of SIDES) {
      plate(
        part,
        [
          [0.13, 0.05, 0.19 * side],
          [-0.13, 0.05, 0.19 * side],
          [-0.16, -0.2, 0.28 * side],
          [0.16, -0.23, 0.28 * side],
        ],
        [0, 0, 0.026 * side],
        1.1,
      )
    }
    part.use(matte(times(cast, 0.35), 0.6))
    links(part, [0.17, 0.04, 0.1], [0.06, 0.02, 0.24], 5, 0.02, 0.12)
  },
  /** 네모난 투구. 이마판이 턱판을 덮고 그 사이의 틈이 벌겋다. 위에 납작한 탕구가 남았다 */
  guardHelm({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.1, 0.2], rust: 0.55, wear: 0.45 })
    const { cast } = colors.foes
    part.use(matte(times(cast, 0.3), 0.8))
    hull(part, [
      { y: -0.08, x: -0.01, hx: 0.11, hz: 0.11, cut: 0.04 },
      { y: 0.24, x: 0.0, hx: 0.14, hz: 0.14, cut: 0.04 },
    ])
    part.use(crackOf(colors))
    hull(part, [
      { y: 0.12, x: 0.1, hx: 0.062, hz: 0.125, cut: 0.01 },
      { y: 0.18, x: 0.1, hx: 0.062, hz: 0.125, cut: 0.01 },
    ])
    part.use(matte(times(cast, 1.05), 0.82, 1.3))
    // 턱판, 뒷덜미, 뒤로 꺾인 정수리
    hull(part, [
      { y: -0.09, x: 0.04, hx: 0.12, hz: 0.1, cut: 0.03, tone: 0.75 },
      { y: 0.03, x: 0.035, hx: 0.155, hz: 0.145, cut: 0.04 },
      { y: 0.125, x: 0.02, hx: 0.155, hz: 0.155, cut: 0.03 },
    ])
    part.use(matte(times(cast, 1.25), 0.82, 1.3))
    hull(part, [
      { y: 0.17, x: 0.015, hx: 0.18, hz: 0.165, cut: 0.035, tone: 0.8 },
      { y: 0.24, x: 0.01, hx: 0.175, hz: 0.165, cut: 0.035 },
      { y: 0.33, x: -0.03, hx: 0.11, hz: 0.12, cut: 0.03, tone: 1.1 },
    ])
    hull(part, [
      { y: -0.06, x: -0.17, hx: 0.03, hz: 0.14, cut: 0.01, tone: 0.8 },
      { y: 0.2, x: -0.14, hx: 0.035, hz: 0.15, cut: 0.012 },
    ])
    part.use(matte(times(cast, 0.5), 0.6, 1.5))
    hull(part, [
      { y: 0.31, x: -0.04, hx: 0.045, hz: 0.045, cut: 0.01 },
      { y: 0.42, x: -0.05, hx: 0.065, hz: 0.065, cut: 0.014, tone: 1.3 },
    ])
  },
  /** 창. 쥔 자리에서 +y로 1.5, −y로 0.95 m다 */
  guardSpear({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.9, 0.6], rust: 0.6 })
    part.use(matte(times(colors.foes.cast, 0.32), 0.6, 1.5))
    hull(part, [
      { y: -0.95, hx: 0.012, hz: 0.012, cut: 0.004 },
      { y: -0.82, hx: 0.036, hz: 0.036, cut: 0.012 },
      { y: -0.76, hx: 0.026, hz: 0.026, cut: 0.008 },
      { y: 1.02, hx: 0.028, hz: 0.028, cut: 0.008 },
    ])
    // 날 밑의 마디와 옆으로 나온 돌기
    part.use(matte(times(colors.foes.cast, 0.8), 0.7, 1.4))
    hull(part, [
      { y: 0.94, hx: 0.04, hz: 0.04, cut: 0.012 },
      { y: 1.04, hx: 0.055, hz: 0.05, cut: 0.016, tone: 1.2 },
    ])
    beam(part, [0, 1.0, -0.12], [0, 1.0, 0.12], 0.028)
    part.use(cut(colors))
    hull(part, [
      { y: 1.03, hx: 0.036, hz: 0.026, cut: 0.01, tone: 1.1 },
      { y: 1.16, hx: 0.1, hz: 0.028, cut: 0.012, tone: 1.4 },
      { y: 1.32, hx: 0.062, hz: 0.022, cut: 0.008, tone: 1.3 },
      { y: 1.5, hx: 0.006, hz: 0.005, cut: 0.002 },
    ])
  },

  // ── 큰메꾼 ──────────────────────────────────
  /** 산처럼 굽은 상체. 겹친 등판이 목덜미부터 허리까지 덮고, 처진 배를 띠 둘로 졸라맸다. 가슴에 사슬을 감았다 */
  sledgerBody({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.35, 0.5], rust: 0.6, wear: 0.45 })
    const { blued } = colors.foes
    const skin = matte(times(blued, 0.85), 0.88)
    const steel = matte(times(blued, 1.6), 0.8, 1.4)
    const band = matte(times(colors.brass, 0.4), 0.8)
    vat(
      part,
      10,
      [
        { y: -0.36, x: 0.0, rx: 0.27, rz: 0.33, finish: matte(times(blued, 0.4), 0.8) },
        { y: -0.16, x: 0.08, rx: 0.4, rz: 0.43, finish: skin },
        { y: 0.02, x: 0.1, rx: 0.4, rz: 0.44, finish: skin, tone: 0.8 },
        { y: 0.18, x: 0.04, rx: 0.37, rz: 0.47, finish: skin },
        { y: 0.42, x: -0.02, rx: 0.42, rz: 0.6, finish: skin, tone: 1.2 },
        { y: 0.66, x: -0.12, rx: 0.36, rz: 0.55, finish: skin, tone: 1.1 },
        { y: 0.84, x: -0.18, rx: 0.17, rz: 0.27, finish: skin },
      ],
      rng,
    )
    // 배를 졸라맨 띠 둘과 앞의 고리
    part.use(band)
    for (const [y, x, wide] of [
      [-0.2, 0.08, 0.44],
      [0.05, 0.095, 0.46],
    ]) {
      hull(part, [
        { y, x, hx: wide - 0.05, hz: wide - 0.02, cut: 0.2 },
        { y: y + 0.075, x, hx: wide - 0.045, hz: wide - 0.015, cut: 0.2 },
      ])
    }
    part.use(steel)
    beam(part, [0.49, 0.03, 0.04], [0.52, 0.15, 0.04], 0.075, 0.07)
    // 등판 넷. 위의 것이 아래 것을 덮는다
    for (const [x, y, wide, long, tilt, z] of [
      [-0.38, 0.12, 0.38, 0.2, -0.12, 0.03],
      [-0.42, 0.34, 0.49, 0.21, 0.08, -0.03],
      [-0.37, 0.57, 0.53, 0.22, 0.42, 0.02],
      [-0.23, 0.78, 0.42, 0.21, 0.92, -0.03],
    ]) {
      part.at([x, y, z], [0, tilt, 0.05 * Math.sign(z)], () => {
        hull(part, [
          { y: -long, x: -0.055, hx: 0.05, hz: wide, cut: 0.03, tone: 0.75 },
          { y: long * 0.9, x: 0.02, hx: 0.04, hz: wide * 0.7, cut: 0.03, tone: 1.15 },
        ])
      })
    }
    // 어깨. 오른쪽은 두 겹의 큰 판, 왼쪽은 깨진 판에 못이 박혔다
    part.at([-0.02, 0.62, 0.66], [0, 0.05, 0.5], () => {
      hull(part, [
        { y: -0.2, z: 0.06, hx: 0.25, hz: 0.16, cut: 0.07, tone: 0.75 },
        { y: 0.0, z: 0.02, hx: 0.24, hz: 0.16, cut: 0.07 },
      ])
      hull(part, [
        { y: -0.05, z: 0.02, hx: 0.31, hz: 0.22, cut: 0.09, tone: 0.8 },
        { y: 0.1, hx: 0.28, hz: 0.2, cut: 0.08, tone: 1.1 },
        { y: 0.18, hx: 0.16, hz: 0.11, cut: 0.05 },
      ])
    })
    part.at([-0.02, 0.6, -0.64], [0, -0.05, -0.55], () => {
      hull(part, [
        { y: -0.1, hx: 0.25, hz: 0.19, cut: 0.08, tone: 0.8 },
        { y: 0.06, hx: 0.24, hz: 0.17, cut: 0.07 },
        { y: 0.13, hx: 0.13, hz: 0.1, cut: 0.04, tone: 1.1 },
      ])
    })
    part.use(band)
    for (const [x, z, tall] of [
      [0.12, -0.66, 0.2],
      [-0.06, -0.7, 0.26],
      [-0.22, -0.6, 0.18],
    ]) {
      part.spike([x, 0.68, z], [x * 1.3, 0.72 + tall, z * 1.14], 0.065, 4)
    }
    // 오른어깨에서 왼허리로 감아 내린 사슬
    part.use(matte(times(blued, 0.75), 0.6))
    links(part, [0.2, 0.7, 0.44], [0.42, 0.42, 0.16], 3, 0.05)
    links(part, [0.42, 0.42, 0.16], [0.48, 0.14, -0.22], 4, 0.05)
    links(part, [0.48, 0.14, -0.22], [0.43, -0.36, -0.3], 4, 0.05)
    part.use(crackOf(colors))
    part.crack(
      [
        [2, 0.52, -0.1],
        [2, 0.4, -0.2],
        [2, 0.3, -0.12],
        [2, 0.16, -0.02],
      ],
      [-1, 0, 0],
      CRACK_WIDTH,
      rng,
    )
  },
  /** 어깨 사이에 낮게 묻힌 머리. 이마의 판이 눌러 내려왔고 넓은 턱받이에 잠겼다 */
  sledgerHead({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.14, 0.15], rust: 0.5, wear: 0.45 })
    const { blued } = colors.foes
    part.use(matte(times(blued, 1.1), 0.85, 1.3))
    hull(part, [
      { y: -0.24, x: -0.04, hx: 0.17, hz: 0.24, cut: 0.08, tone: 0.6 },
      { y: -0.08, x: 0.03, hx: 0.21, hz: 0.25, cut: 0.09 },
      { y: -0.05, x: 0.02, hx: 0.16, hz: 0.19, cut: 0.07, tone: 0.3 },
    ])
    part.use(matte(times(blued, 1.4), 0.8, 1.4))
    hull(part, [
      { y: -0.1, x: 0.07, hx: 0.13, hz: 0.13, cut: 0.05, tone: 0.8 },
      { y: 0.04, x: 0.05, hx: 0.15, hz: 0.155, cut: 0.05, tone: 0.5 },
      { y: 0.1, x: 0.04, hx: 0.15, hz: 0.155, cut: 0.05 },
    ])
    part.use(matte(times(blued, 1.9), 0.8, 1.5))
    hull(part, [
      { y: 0.08, x: 0.06, hx: 0.18, hz: 0.18, cut: 0.06, tone: 0.85 },
      { y: 0.16, x: 0.03, hx: 0.17, hz: 0.175, cut: 0.06 },
      { y: 0.25, x: -0.04, hx: 0.09, hz: 0.1, cut: 0.04, tone: 1.1 },
    ])
    beam(part, [0.21, 0.13, 0.01], [-0.06, 0.27, 0.01], 0.035, 0.03)
    part.use(crackOf(colors))
    for (const side of SIDES) {
      beam(part, [0.18, 0.045, 0.045 * side], [0.18, 0.035, 0.125 * side], 0.024, 0.02)
    }
  },
  /** 허리에 두른 무거운 판과 해진 가죽 자락 */
  sledgerBelt({ part, colors, rng }: Workshop) {
    part.weather = grime({ soot: [-0.4, 0.1], rust: 0.6, wear: 0.4 })
    const { blued } = colors.foes
    part.use(matte(times(colors.leather, 0.5), 0.85))
    hull(part, [
      { y: -0.1, hx: 0.28, hz: 0.36, cut: 0.12, tone: 0.7 },
      { y: 0.12, hx: 0.29, hz: 0.36, cut: 0.12 },
    ])
    fringe(part, rng, {
      ...{ y: 0.0, rx: 0.29, rz: 0.36, count: 10, drop: [0.3, 0.52], out: 0.1, blunt: 0.75 },
    })
    part.use(matte(times(blued, 1.5), 0.8, 1.4))
    for (const side of SIDES) {
      const low = side > 0 ? -0.38 : -0.28
      plate(
        part,
        [
          [0.2, 0.08, 0.36 * side],
          [-0.2, 0.08, 0.36 * side],
          [-0.22, low + 0.06, 0.48 * side],
          [0.02, low - 0.04, 0.5 * side],
          [0.22, low + 0.02, 0.48 * side],
        ],
        [0, 0, 0.04 * side],
      )
    }
    plate(
      part,
      [
        [0.31, 0.08, -0.16],
        [0.31, 0.08, 0.16],
        [0.41, -0.4, 0.12],
        [0.41, -0.44, -0.1],
      ],
      [0.04, 0, 0],
      0.9,
    )
  },
  /** 큰 메. 쥔 자리에서 +y로 1.5 m 끝에 통나무만 한 머리가 가로놓였다. 치는 면이 벌어지고 한 귀가 나갔다 */
  sledgeMaul({ part, colors }: Workshop) {
    part.weather = grime({ soot: [-0.4, 1.3], rust: 0.7, wear: 0.6 })
    const { blued } = colors.foes
    part.use(matte(times(colors.wood, 0.5), 0.8, 1.4))
    hull(part, [
      { y: -0.42, x: 0.01, hx: 0.06, hz: 0.06, cut: 0.02 },
      { y: -0.34, x: 0.01, hx: 0.044, hz: 0.044, cut: 0.016 },
      { y: 0.5, x: -0.012, hx: 0.052, hz: 0.052, cut: 0.02 },
      { y: 1.2, hx: 0.062, hz: 0.062, cut: 0.02 },
    ])
    part.use(matte(times(blued, 1.0), 0.7, 1.5))
    hull(part, [
      { y: 1.0, hx: 0.085, hz: 0.085, cut: 0.03 },
      { y: 1.2, hx: 0.13, hz: 0.12, cut: 0.04, tone: 1.2 },
    ])
    const steel = matte(times(blued, 1.7), 0.8, 1.5)
    part.at([0, 1.44, 0], [0, Math.PI / 2, 0], () => {
      part.use(steel)
      hull(part, [
        { y: -0.56, hx: 0.31, hz: 0.31, cut: 0.1 },
        { y: -0.46, hx: 0.3, hz: 0.3, cut: 0.06, tone: 0.85 },
        { y: -0.34, hx: 0.25, hz: 0.25, cut: 0.06, tone: 0.9 },
        { y: 0.34, hx: 0.25, hz: 0.25, cut: 0.06, tone: 0.85 },
        { y: 0.46, hx: 0.3, hz: 0.3, cut: 0.06 },
        { y: 0.56, x: 0.02, hx: 0.27, hz: 0.29, cut: 0.1 },
      ])
      part.use(matte(times(colors.brass, 0.4), 0.7))
      for (const y of [-0.2, 0.2]) {
        hull(part, [
          { y: y - 0.06, hx: 0.275, hz: 0.275, cut: 0.06 },
          { y: y + 0.06, hx: 0.275, hz: 0.275, cut: 0.06 },
        ])
      }
    })
    part.use(matte(times(blued, 0.75), 0.6))
    links(part, [0.1, 1.14, 0.1], [0.12, 0.8, 0.14], 3, 0.038)
  },
}
