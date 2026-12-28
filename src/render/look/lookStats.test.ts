import { describe, expect, test } from 'vitest'
import { limitOf as harnessLimitOf, STAT_IDS, VARIANT_IDS } from '../../../tools/browser/look.ts'
import { limitOf } from './limits.ts'
import {
  CLASS,
  compareFigures,
  contrast,
  contrastOfEnemies,
  contrastOfTelegraph,
  countScreen,
  type EnemyContour,
  edgeShare,
  isFormRead,
  isTeal,
  longestRun,
  measureContours,
  measureGround,
  percentile,
  valueAt,
  visiblePlayer,
} from './lookStats.ts'

const pixels = (...list: [number, number, number][]) =>
  Uint8Array.from(list.flatMap(([r, g, b]) => [r, g, b, 255]))

describe('화면 전체의 통계', () => {
  test('어두움, 밝음, 따뜻함, 녹청을 따로 센다', () => {
    const out = pixels([0, 0, 0], [255, 255, 255], [120, 80, 60], [98, 232, 206])
    const ids = pixels([0, 0, 0], [0, 0, 0], [1, 0, 0], [0, 0, 0])
    expect(countScreen(out, ids)).toEqual({
      crushedPct: 25,
      clippedPct: 25,
      warmPct: 25,
      emissivePct: 0,
      tealLeakPct: 25,
    })
    ids[12] = CLASS.telegraphLine
    expect(countScreen(out, ids)).toMatchObject({ emissivePct: 25, tealLeakPct: 0 })
  })

  test('예고색은 녹청이고 물 광택은 아니다', () => {
    expect(isTeal(0x62, 0xe8, 0xce)).toBe(true)
    expect(isTeal(0xa9, 0xbc, 0xd6)).toBe(false)
  })

  test('띠의 폭은 줄을 넘어 이어지지 않고 가장 긴 채널을 낸다', () => {
    const out = pixels([1, 1, 7], [2, 1, 7], [3, 2, 7], [3, 1, 7], [4, 2, 8], [5, 1, 9])
    expect(longestRun(out, 3)).toBe(3)
  })
})

test('백분위', () => {
  expect(percentile([], 0.5)).toBeNull()
  expect(percentile([3, 1, 2], 0.5)).toBe(2)
  expect(
    percentile(
      Array.from({ length: 100 }, (_, i) => i),
      0.95,
    ),
  ).toBe(95)
})

const displayOf = (r: number, g: number, b: number) => valueAt(Uint8Array.from([r, g, b]), 0)

test('지면의 통계는 자리와 그림자와 예고로 화소를 고른다', () => {
  // r = 1.5(가운데), 3.5(밝음), 3.5(그림자), −3.5(점광), 8(빛 밖), 8(예고 옆), 8(달그림자), 8(소품)
  const at = [1.5, 3.5, 3.5, -3.5, 8, 9, 8, 8]
  const data = Float32Array.from(at.flatMap((x, i) => [x, i, i === 2 ? 1 : 0, i === 6 ? 0 : 1]))
  data.forEach((_, i) => {
    if (i % 4 === 1) data[i] = 0
  })
  const gray = (values: number[]) => values.flatMap((v) => [v, v, v, 1])
  const out = Uint8Array.from(gray([70, 60, 26, 90, 24, 200, 200, 200]))
  // 빛 없는 지면은 빛 안보다 차다
  out[4 * 4 + 2] = 40
  const stats = measureGround(
    {
      out,
      clearOut: Uint8Array.from(gray([70, 60, 26, 90, 26, 200, 200, 200])),
      hdr: Float32Array.from(gray([0.1, 0.075, 0.025, 0.2, 0.02, 1, 1, 1])),
      clearHdr: Float32Array.from(gray([0.1, 0.075, 0.025, 0.2, 0.025, 1, 1, 1])),
      ids: Uint8Array.from(gray([1, 1, 1, 1, 1, 1, 1, 3])),
      data,
    },
    6,
    // r = 9의 화소만 예고 둘레에 있다
    (x) => (x === 9 ? 0.2 : 5),
    (x) => x < 0,
    false,
  )
  expect(stats.unlitGroundMedian).toBeCloseTo(displayOf(24, 24, 40), 6)
  expect(stats.litGroundMedian).toBeCloseTo(70, 6)
  expect(stats.litGroundP95).toBeCloseTo(90, 6)
  expect(stats.bellRatio).toBeCloseTo(3, 5)
  expect(stats.unlitCoolOk).toBe(true)
})

test('빛 밖의 지면이 빛 안보다 10% 넘게 차가워야 한다. 바탕이 무채색이거나 갈색이어도 된다', () => {
  const cool = (outside: number[], inside: number[]) =>
    measureGround(
      {
        out: Uint8Array.from([...outside, 255, ...inside, 255]),
        clearOut: Uint8Array.from([...outside, 255, ...inside, 255]),
        hdr: new Float32Array(8),
        clearHdr: new Float32Array(8),
        ids: Uint8Array.from([CLASS.walkable, 0, 0, 0, CLASS.walkable, 0, 0, 0]),
        data: Float32Array.from([8, 0, 0, 1, 1, 0, 0, 1]),
      },
      6,
      () => 5,
      () => false,
      false,
    ).unlitCoolOk
  expect(cool([30, 30, 30], [110, 100, 100])).toBe(true)
  expect(cool([30, 30, 30], [109, 100, 100])).toBe(false)
  expect(cool([60, 50, 40], [100, 80, 60])).toBe(true)
  expect(cool([60, 50, 40], [60, 50, 40])).toBe(false)
})

describe('빛의 가장자리', () => {
  /** 빛 안 60, 밖 26에서 마지막 `width`에 걸쳐 꺼진다 */
  const disc = (width: number) =>
    Array.from({ length: 800 }, (_, i) => {
      const r = i / 100
      const t = Math.min(Math.max((r - 6 + width) / width, 0), 1)
      return { r, value: 60 - 34 * t * t * (3 - 2 * t) }
    })
  test('좁으면 크고 넓으면 작다', () => {
    expect(edgeShare(disc(0.5), 6)).toBeGreaterThan(90)
    expect(edgeShare(disc(1.5), 6)).toBeGreaterThan(40)
    expect(edgeShare(disc(1.5), 6)).toBeLessThan(50)
    expect(edgeShare(disc(2.4), 6)).toBeLessThan(35)
  })
  test('안팎의 밝기가 같으면 재지 못한다', () => {
    expect(
      edgeShare(
        disc(1.5).map(({ r }) => ({ r, value: 60 })),
        6,
      ),
    ).toBeNull()
  })
})

test('합격선이 하니스의 표와 같다', () => {
  for (const id of STAT_IDS) {
    for (const variant of VARIANT_IDS) {
      expect(limitOf(id, variant), `${id} ${variant}`).toEqual(harnessLimitOf(id, variant))
    }
  }
})

describe('인물과 표식의 통계', () => {
  const W = 60
  const H = 50
  /** 지면으로 채운 화면. `paint`가 화소를 덮는다 */
  const screen = (ground: number) => {
    const out = new Uint8Array(W * H * 4).fill(ground)
    const ids = new Uint8Array(W * H * 4)
    const data = new Float32Array(W * H * 4)
    for (let at = 0; at < ids.length; at += 4) ids[at] = CLASS.walkable
    const paint = (x: number, y: number, value: number, id: number, entity = 0, part = 0) => {
      const at = (y * W + x) * 4
      out.fill(value, at, at + 3)
      ids.set([id, entity, part], at)
    }
    return { out, ids, data, paint }
  }

  test('주인공의 상체보다 1.3:1 넘게 어두운 적을 센다', () => {
    const { out, ids, paint } = screen(60)
    for (let x = 0; x < 5; x++) {
      paint(x, 0, 170, CLASS.player, 0, 1)
      // 아랫도리는 세지 않는다
      paint(x, 1, 250, CLASS.player, 0, 0)
      paint(x, 2, 110, CLASS.enemy, 1, 1)
      paint(x, 3, 160, CLASS.enemy, 2, 1)
      paint(x, 4, 120, CLASS.enemy, 3, 1)
      paint(x, 5, 220, CLASS.enemy, 4, 1)
    }
    const stats = compareFigures({ out, ids })
    expect(stats.enemyUpperValue).toBeCloseTo(160, 6)
    expect(stats.playerLeadPct).toBe(50)
    expect(compareFigures(screen(60))).toEqual({ enemyUpperValue: null, playerLeadPct: null })
  })

  test('예고선은 도형 밖 0.3 m 안의 지면과 견준다', () => {
    const { out, ids, data, paint } = screen(60)
    for (let at = 0; at < data.length; at += 4) data[at] = ((at / 4) % W) * 0.1
    for (let y = 0; y < H; y++) {
      paint(10, y, 200, CLASS.telegraphLine)
      for (let x = 14; x < W; x++) paint(x, y, 190, CLASS.walkable)
    }
    const value = contrastOfTelegraph({ out, ids, data }, (x) => x - 1)
    expect(value).toBeCloseTo(contrast(0.578, 0.0452), 1)
    expect(contrastOfTelegraph({ out, ids, data }, () => -1)).toBeNull()
  })

  test('플레이어는 몸과 제 실루엣만 보이는 것으로 센다', () => {
    const alone = new Uint8Array(16)
    const ids = new Uint8Array(16)
    for (let at = 0; at < 16; at += 4) alone[at] = CLASS.player
    ids.set([CLASS.player, 0, 0, 0, CLASS.outline, 0, 0, 0, CLASS.outline, 3, 0, 0, CLASS.prop])
    expect(visiblePlayer(alone, ids)).toBe(50)
    expect(visiblePlayer(new Uint8Array(16), ids)).toBeNull()
  })
})

describe('적의 윤곽', () => {
  const W = 120
  const H = 120
  /** 28 m의 비틀쇠만 한 몸(키 79 px). 머리, 몸통, 무릎까지 늘어진 두 팔이 상체고 두 다리가 하체다 */
  const partAt = (x: number, y: number): 'upper' | 'lower' | null => {
    const isIn = (x0: number, x1: number, y0: number, y1: number) =>
      x >= x0 && x < x1 && y >= y0 && y < y1
    if (isIn(53, 67, 20, 32) || isIn(36, 84, 32, 40) || isIn(48, 72, 40, 66)) return 'upper'
    if (isIn(36, 43, 40, 80) || isIn(77, 84, 40, 80)) return 'upper'
    return isIn(50, 58, 66, 99) || isIn(62, 70, 66, 99) ? 'lower' : null
  }
  type Paint = (x: number, y: number) => number
  /** `body`와 `ground`는 명도를 낸다. `rim`이 값을 내면 바깥에서 2 px까지 그 명도로 덮는다 */
  const draw = (
    ground: Paint,
    body: Paint,
    rim: (x: number, y: number, side: readonly [number, number]) => number | null = () => null,
    backdrop: (x: number, y: number) => number = () => CLASS.walkable,
  ) => {
    const out = new Uint8Array(W * H * 4)
    const ids = new Uint8Array(W * H * 4)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const at = (y * W + x) * 4
        const part = partAt(x, y)
        ids.set(part ? [CLASS.enemy, 1, part === 'upper' ? 1 : 0] : [backdrop(x, y)], at)
        let value = part ? body(x, y) : ground(x, y)
        for (const side of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ] as const) {
          const isEdge =
            !partAt(x + side[0], y + side[1]) || !partAt(x + 2 * side[0], y + 2 * side[1])
          if (part && isEdge) value = rim(x, y, side) ?? value
        }
        out.fill(value, at, at + 3)
      }
    }
    return { out, ids }
  }
  const measure = (screen: ReturnType<typeof draw>, readable = false): EnemyContour => {
    const found = measureContours(screen, W, readable)
    expect(found).toHaveLength(1)
    return found[0]
  }
  /** 갈린 비율, 상체의 갈린 비율, 형태가 읽히는가 */
  const verdict = (contour: EnemyContour) => ({
    all: Math.round(contour.brightPct + contour.darkPct),
    upper: contour.upperPct === null ? null : Math.round(contour.upperPct),
    read: isFormRead(contour),
  })
  const flat = (value: number) => () => value
  // 04의 5.1절: 빛 밖의 지면 26, 달그림자 17, V1의 빛 안 70
  const [UNLIT, SHADOW, LIT, IRON] = [26, 17, 70, 14]

  test('어둠에 묻힌 적은 갈리는 구간이 없다', () => {
    // 가장 검은 몸도 명도 26의 지면과 1.2:1밖에 안 된다
    expect(verdict(measure(draw(flat(UNLIT), flat(0))))).toEqual({ all: 0, upper: 0, read: false })
  })

  test('빛 안의 검은 적은 테두리 없이도 어두운 쪽으로 갈린다', () => {
    const contour = measure(draw(flat(LIT), flat(IRON)))
    expect(contour).toMatchObject({ brightPct: 0, darkPct: 100, upperPct: 100 })
    expect(contour.at).toEqual([60, 60])
    expect(contour.measured).toBeGreaterThan(0.9 * contour.segments)
    // 룩 장면에서 잰 상체의 몫은 가운데 값이 0.71이다
    expect(contour.upperMeasured / contour.measured).toBeGreaterThan(0.65)
    expect(contour.upperMeasured / contour.measured).toBeLessThan(0.75)
  })

  test('그림자와 한쪽이 통째로 붙은 적은 떨어지고, 발치만 붙은 적은 읽힌다', () => {
    const beside = draw((x) => (x < 60 ? SHADOW : LIT), flat(IRON))
    expect(verdict(measure(beside)).read).toBe(false)
    const behind = draw((_, y) => (y < 70 ? SHADOW : LIT), flat(IRON))
    expect(verdict(measure(behind))).toMatchObject({ read: false })
    // 그림자는 1.0 m를 넘지 않는다. 발에서 1.0 m, 한쪽
    const feet = draw((x, y) => (x < 60 && y > 53 ? SHADOW : LIT), flat(IRON))
    expect(verdict(measure(feet)).read).toBe(true)
  })

  test('흰 덩어리는 이 통계를 넘는다. 막는 것은 상체 명도의 상한이다', () => {
    const white = draw(flat(UNLIT), flat(180))
    expect(verdict(measure(white))).toEqual({ all: 100, upper: 100, read: true })
    expect(compareFigures(white).enemyUpperValue).toBeCloseTo(180, 6)
    expect(harnessLimitOf('enemyUpperValue', 'V1')).toEqual({ kind: 'atMost', max: 110 })
    // 상한 아래의 옅은 회색은 두 통계를 모두 넘는다. 검은 쇠인지는 눈으로 본다
    const pale = draw(flat(UNLIT), flat(106))
    expect(verdict(measure(pale)).read).toBe(true)
    expect(compareFigures(pale).enemyUpperValue).toBeLessThan(110)
  })

  test('테두리가 한쪽만 있으면 반달이라 떨어지고, 둘러 있으면 읽힌다', () => {
    const oneSide = verdict(
      measure(draw(flat(UNLIT), flat(IRON), (_x, _y, [dx]) => (dx > 0 ? 100 : null))),
    )
    expect(oneSide.read).toBe(false)
    const corner = verdict(
      measure(draw(flat(UNLIT), flat(IRON), (_x, _y, [dx, dy]) => (dx > 0 || dy < 0 ? 100 : null))),
    )
    expect(corner.all).toBeGreaterThan(40)
    expect(corner.read).toBe(false)
    expect(verdict(measure(draw(flat(UNLIT), flat(IRON), flat(100))))).toEqual({
      all: 100,
      upper: 100,
      read: true,
    })
  })

  test('빛 밖에서는 상체의 윤곽만 서도 읽히고, 다리의 윤곽만 서면 떨어진다', () => {
    const only = (part: string) =>
      verdict(
        measure(draw(flat(UNLIT), flat(IRON), (x, y) => (partAt(x, y) === part ? 100 : null))),
      )
    expect(only('upper').read).toBe(true)
    expect(only('lower').read).toBe(false)
  })

  test('가는 테두리는 밝아야 하고, 지면과 같은 밝기의 테두리 안쪽이 검으면 갈린다', () => {
    const thin = (value: number) =>
      measure(
        draw(flat(UNLIT), flat(IRON), (x, y, [dx, dy]) => (partAt(x + dx, y + dy) ? null : value)),
      )
    expect(isFormRead(thin(75))).toBe(false)
    expect(isFormRead(thin(100))).toBe(true)
    expect(measure(draw(flat(LIT), flat(IRON), flat(LIT))).darkPct).toBeGreaterThan(90)
  })

  test('지면과 결만 같은 얼룩진 몸은 갈리지 않는다', () => {
    const noise: Paint = (x, y) => 40 + ((x * 7919 + y * 104729 + x * y * 31) % 40)
    expect(verdict(measure(draw(noise, noise))).all).toBeLessThan(10)
  })

  test('지면이 아닌 것을 마주한 구간은 세지 않는다', () => {
    const half = draw(flat(LIT), flat(IRON), undefined, (x) => (x < 60 ? CLASS.prop : 1))
    const contour = measure(half)
    expect(contour.measured).toBeLessThan(0.65 * contour.segments)
    expect(contour.darkPct).toBe(100)
    expect(
      measureContours(draw(flat(LIT), flat(IRON), undefined, flat(CLASS.prop)), W, false),
    ).toEqual([])
    expect(contrastOfEnemies([])).toBeNull()
  })

  test('가독성 강화에서는 외곽선까지 몸으로 보고 3:1로 잰다', () => {
    const grey = draw(flat(41), flat(85))
    expect(isFormRead(measure(grey))).toBe(true)
    expect(isFormRead(measure(grey, true))).toBe(false)
    const { out, ids } = draw(flat(41), flat(IRON))
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const isRing = !partAt(x, y) && [-1, 0, 1].some((d) => partAt(x + d, y) || partAt(x, y + d))
        if (!isRing) continue
        ids.set([CLASS.outline, 1, 0], (y * W + x) * 4)
        out.fill(227, (y * W + x) * 4, (y * W + x) * 4 + 3)
      }
    }
    expect(verdict(measure({ out, ids }, true))).toEqual({ all: 100, upper: 100, read: true })
  })

  test('온몸과 상체가 저마다 60% 이상이어야 하고, 적의 비율로 낸다', () => {
    const base = { entity: 1, at: [0, 0], segments: 40, measured: 40, upperMeasured: 28 } as const
    const of = (brightPct: number, darkPct: number, upperPct: number | null): EnemyContour => ({
      ...base,
      at: [0, 0],
      brightPct,
      darkPct,
      upperPct,
    })
    const list = [of(30, 30, 60), of(59, 0, 100), of(80, 0, 59), of(0, 100, null)]
    expect(list.map(isFormRead)).toEqual([true, false, false, true])
    expect(contrastOfEnemies(list)).toBe(50)
  })
})
