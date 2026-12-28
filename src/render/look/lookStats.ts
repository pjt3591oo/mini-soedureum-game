// 읽은 화면에서 통계를 내는 순수 함수(05의 17.2절). 버퍼는 모두 크기가 같고 화소마다 네 값이다.
import { luminance, srgbToLinear } from '../post/toneMap.ts'

/** 식별 재질이 R에 쓰는 분류(05의 17.1절) */
export const CLASS = {
  none: 0,
  walkable: 1,
  blocked: 2,
  prop: 3,
  player: 4,
  enemy: 5,
  telegraphLine: 6,
  telegraphFill: 7,
  emissive: 8,
  outline: 9,
} as const

const LINEAR = Float64Array.from({ length: 256 }, (_, i) => srgbToLinear(i / 255))

/** 출력 화소의 상대 휘도 0~1 */
const lumaOf = (out: Uint8Array, at: number) =>
  0.2126 * LINEAR[out[at]] + 0.7152 * LINEAR[out[at + 1]] + 0.0722 * LINEAR[out[at + 2]]

/** 출력 화소의 명도 0~255(04의 5.1절) */
export const valueAt = (out: Uint8Array, at: number): number =>
  displayValueOfLuminance(lumaOf(out, at))
const displayValueOfLuminance = (y: number) =>
  255 * (y <= 0.0031308 ? 12.92 * y : 1.055 * y ** (1 / 2.4) - 0.055)

/** 0~1의 자리에 있는 값. 비면 null */
export function percentile(values: number[], at: number): number | null {
  if (values.length === 0) return null
  const sorted = Float64Array.from(values).sort()
  return sorted[Math.min(Math.floor(at * sorted.length), sorted.length - 1)]
}

export interface FullScreenStats {
  crushedPct: number
  clippedPct: number
  warmPct: number
  emissivePct: number
  tealLeakPct: number
}

/** 화면 전체를 세는 통계 다섯 */
export function countScreen(out: Uint8Array, ids: Uint8Array): FullScreenStats {
  const pixels = out.length / 4
  let crushed = 0
  let clipped = 0
  let warm = 0
  let emissive = 0
  let teal = 0
  for (let at = 0; at < out.length; at += 4) {
    const value = valueAt(out, at)
    const [r, g, b] = [out[at], out[at + 1], out[at + 2]]
    const id = ids[at]
    if (value <= 5) crushed += 1
    if (value >= 250) clipped += 1
    if (r >= 1.1 * b && value >= 35) warm += 1
    if (id === CLASS.telegraphLine || id === CLASS.emissive) emissive += 1
    else if (id !== CLASS.telegraphFill && value >= 130 && isTeal(r, g, b)) teal += 1
  }
  const pct = (count: number) => (100 * count) / pixels
  return {
    crushedPct: pct(crushed),
    clippedPct: pct(clipped),
    warmPct: pct(warm),
    emissivePct: pct(emissive),
    tealLeakPct: pct(teal),
  }
}

/** 색상 155~185°, HSV 채도 45% 이상 */
export function isTeal(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b)
  const spread = max - Math.min(r, g, b)
  if (max === 0 || spread / max < 0.45) return false
  const sector =
    max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4
  const hue = 60 * sector
  return hue >= 155 && hue <= 185
}

/** 가로줄에서 한 채널의 8비트 값이 그대로 이어지는 가장 긴 폭. 세 채널 가운데 가장 긴 것이다 */
export function longestRun(out: Uint8Array, width: number): number {
  let longest = 0
  for (let channel = 0; channel < 3; channel++) {
    for (let row = 0; row < out.length; row += width * 4) {
      let run = 1
      for (let x = 1; x < width; x++) {
        const at = row + x * 4 + channel
        run = out[at] === out[at - 4] ? run + 1 : 1
        if (run > longest) longest = run
      }
    }
  }
  return longest
}

export interface GroundBuffers {
  /** 최종 출력 */
  out: Uint8Array
  /** 안개를 섞기 전의 장면을 최종 패스에 통과시킨 출력 */
  clearOut: Uint8Array
  /** 톤매핑 전의 장면 값과, 거기서 안개를 뺀 값 */
  hdr: Float32Array
  clearHdr: Float32Array
  ids: Uint8Array
  /** 플레이어에서 잰 월드 xz, 종메 빛의 그림자, 달빛 가시도 */
  data: Float32Array
}

export interface GroundStats {
  unlitGroundMedian: number | null
  litGroundMedian: number | null
  litGroundP95: number | null
  bellRatio: number | null
  edgeSharePct: number | null
  unlitCoolOk: boolean | null
}

/** 예고 둘레 이 거리 안은 빛 없는 지면에서 뺀다(m) */
const TELEGRAPH_MARGIN = 0.3

/** 빛 밖의 B/R가 빛 안의 이 배는 되어야 불빛보다 차갑다고 본다. 지역마다 바탕색이 달라 푸른지는 따지지 않는다 */
const COOL = 1.1
/** 종메 빛의 세기를 재는 고리(m). 타격점 점광(반경 4 m)이 닿지 않는 쪽이 늘 남는 거리다 */
const BELL_RING = { near: 3, far: 4 }

/** 가장자리의 단차를 재는 폭(m)과 칸 */
const EDGE = { inside: 2.5, outside: 0.5, bin: 0.1, window: 0.5 }

/**
 * 빛 안팎의 명도 차이 가운데 가장 가파른 0.5 m가 차지하는 몫(%).
 * 크면 바닥에 찍힌 원이고, 작으면 반경을 읽을 수 없다. `r`과 `value`는 그림자 밖 지면의 화소다
 */
export function edgeShare(
  pixels: readonly { r: number; value: number }[],
  radius: number,
): number | null {
  const { inside, outside, bin, window } = EDGE
  const from = radius - inside
  const count = Math.round((inside + outside) / bin)
  const bins: number[][] = Array.from({ length: count + 1 }, () => [])
  const inner: number[] = []
  const outer: number[] = []
  for (const { r, value } of pixels) {
    bins[Math.round((r - from) / bin)]?.push(value)
    if (r >= from && r < from + 0.5) inner.push(value)
    if (r >= radius && r < radius + outside) outer.push(value)
  }
  const high = percentile(inner, 0.5)
  const low = percentile(outer, 0.5)
  // 단차가 없으면 가장자리도 없다
  if (high === null || low === null || high - low < 1) return null
  const profile = bins.map((values) => percentile(values, 0.5))
  const span = Math.round(window / bin)
  let steepest = 0
  for (let i = 0; i + span < profile.length; i++) {
    const a = profile[i]
    const b = profile[i + span]
    if (a !== null && b !== null) steepest = Math.max(steepest, a - b)
  }
  return (100 * steepest) / (high - low)
}

/**
 * 보행 지면의 통계. `telegraphSd`는 플레이어 기준 xz에서 예고까지의 부호 거리,
 * `isPointLit`은 점광이 닿는 자리인지다
 */
export function measureGround(
  { out, clearOut, hdr, clearHdr, ids, data }: GroundBuffers,
  radius: number,
  telegraphSd: (x: number, z: number) => number,
  isPointLit: (x: number, z: number) => boolean,
  readable: boolean,
): GroundStats {
  const unlit: number[] = []
  const unlitClear: number[] = []
  const lit: number[] = []
  const disc: number[] = []
  const ring: number[] = []
  const edge: { r: number; value: number }[] = []
  // 빛 밖과 빛 안의 빨강과 파랑의 합
  const outer = { red: 0, blue: 0 }
  const inner = { red: 0, blue: 0 }
  const lumaAt = (from: Float32Array, at: number) =>
    luminance([from[at], from[at + 1], from[at + 2]])
  for (let at = 0; at < out.length; at += 4) {
    if (ids[at] !== CLASS.walkable) continue
    const r = Math.hypot(data[at], data[at + 1])
    const shadow = data[at + 2]
    if (r < radius) disc.push(valueAt(out, at))
    if (r < 0.5 * radius && shadow < 0.5) {
      lit.push(valueAt(out, at))
      inner.red += out[at]
      inner.blue += out[at + 2]
    }
    if (r > 13 && r > radius + EDGE.outside) continue
    if (telegraphSd(data[at], data[at + 1]) <= TELEGRAPH_MARGIN) continue
    if (
      r >= BELL_RING.near &&
      r <= BELL_RING.far &&
      shadow < 0.5 &&
      !isPointLit(data[at], data[at + 1])
    ) {
      ring.push(lumaAt(hdr, at))
    }
    // 달그림자가 진 자리는 빛의 가장자리가 아니라 그림자의 가장자리를 재게 된다
    if (Math.abs(r - radius) < EDGE.inside + EDGE.bin && shadow < 0.1 && data[at + 3] >= 0.9) {
      edge.push({ r, value: valueAt(out, at) })
    }
    if (r > radius + 0.5 && r <= 13 && data[at + 3] >= 0.9) {
      // V9는 안개를 섞기 전의 값으로 잰다
      unlit.push(valueAt(readable ? clearOut : out, at))
      unlitClear.push(lumaAt(clearHdr, at))
      outer.red += out[at]
      outer.blue += out[at + 2]
    }
  }
  const middle = percentile(ring, 0.5)
  const base = percentile(unlitClear, 0.5)
  return {
    unlitGroundMedian: percentile(unlit, 0.5),
    litGroundMedian: percentile(lit, 0.5),
    litGroundP95: percentile(disc, 0.95),
    bellRatio: middle === null || base === null ? null : middle / base,
    edgeSharePct: edgeShare(edge, radius),
    unlitCoolOk:
      unlit.length === 0 || lit.length === 0
        ? null
        : outer.blue * inner.red >= COOL * outer.red * inner.blue,
  }
}

/** 상대 휘도 둘의 대비. 밝은 쪽을 위에 둔다 */
export const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

/** 윤곽을 자르는 길이(화소의 변). 읽혀야 하는 몸의 부품 가운데 작은 손 0.18 m가 28 m에서 8 px다 */
const SEGMENT = 8
/** 윤곽에서 안팎으로 보는 깊이(px) */
const DEPTH = 4
/** 이보다 적은 화소로는 띠의 밝기를 말하지 않는다 */
const MIN_PIXELS = 4
const ENEMY_CONTRAST = { normal: 1.8, readable: 3 } as const
/** 한쪽 테두리(50~58%)는 떨어지고, 다리가 어둠에 잠긴 몸은 남는 자리다(04의 16.3절) */
const FORM_SHARE = 60

export interface EnemyContour {
  entity: number
  /** 윤곽을 감싸는 상자의 가운데(출력 px, 왼쪽 위가 0) */
  at: [number, number]
  /** 윤곽의 구간 수와, 그 가운데 지면을 마주해 잴 수 있는 수 */
  segments: number
  measured: number
  /** 잰 구간 가운데 지면보다 밝아서, 어두워서 갈린 비율(%) */
  brightPct: number
  darkPct: number
  /** 잰 구간 가운데 상체의 수 */
  upperMeasured: number
  /** 상체의 구간만 센 갈린 비율(%). 상체가 지면을 마주하지 않으면 null */
  upperPct: number | null
}

/** 칸 × 층의 합과 수 */
const layers = (count: number) => ({
  sum: new Float64Array(count * DEPTH),
  pixels: new Uint32Array(count * DEPTH),
})

/** 변의 방향마다 나아가는 쪽과 바깥쪽. 몸을 오른쪽에 두고 돈다 */
const AHEAD = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const
const OUTWARD = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const

/**
 * 적마다 윤곽을 따라 `SEGMENT`씩 잘라, 몸 가장자리의 안쪽 띠와 바로 바깥의 지면을 견준다.
 * 안쪽은 두께 2 px의 띠 셋(깊이 0~2, 1~3, 2~4 px) 가운데 지면과 가장 크게 갈리는 것을 쓴다.
 * 띠의 밝기는 선형 휘도의 평균이라 가는 테두리일수록 밝아야 한다.
 * 바깥은 깊이 1~4 px의 지면이다. 첫 화소에는 확대와 MSAA로 몸이 섞인다.
 * 다른 적, 소품, 표식, 화면 끝을 마주한 구간은 잴 수 없는 것으로 친다
 */
export function measureContours(
  { out, ids }: Pick<GroundBuffers, 'out' | 'ids'>,
  width: number,
  readable: boolean,
): EnemyContour[] {
  const height = out.length / 4 / width
  const want = readable ? ENEMY_CONTRAST.readable : ENEMY_CONTRAST.normal
  /** 화소의 주인. 가독성 강화에서는 외곽선도 몸이다 */
  const owner = new Uint8Array(width * height)
  for (let i = 0; i < owner.length; i++) {
    const id = ids[i * 4]
    if (id === CLASS.enemy || (readable && id === CLASS.outline)) owner[i] = ids[i * 4 + 1]
  }
  const ownerAt = (x: number, y: number) =>
    x < 0 || y < 0 || x >= width || y >= height ? 0 : owner[y * width + x]
  const isGround = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false
    const id = ids[(y * width + x) * 4]
    return id === CLASS.walkable || id === CLASS.blocked
  }

  const seen = new Uint8Array(ids.length)
  const loops = new Map<number, [x: number, y: number, side: number][][]>()
  for (let start = 0; start < seen.length; start++) {
    const entity = owner[start >> 2]
    if (entity === 0 || seen[start]) continue
    let side = start & 3
    let x = (start >> 2) % width
    let y = Math.floor((start >> 2) / width)
    if (ownerAt(x + OUTWARD[side][0], y + OUTWARD[side][1]) === entity) continue
    const loop: [number, number, number][] = []
    while (!seen[(y * width + x) * 4 + side]) {
      seen[(y * width + x) * 4 + side] = 1
      loop.push([x, y, side])
      const nextX = x + AHEAD[side][0]
      const nextY = y + AHEAD[side][1]
      if (ownerAt(nextX, nextY) !== entity) {
        side = (side + 1) & 3
        continue
      }
      x = nextX
      y = nextY
      if (ownerAt(x + OUTWARD[side][0], y + OUTWARD[side][1]) !== entity) continue
      x += OUTWARD[side][0]
      y += OUTWARD[side][1]
      side = (side + 3) & 3
    }
    // 한 구간도 안 되는 점과 구멍은 윤곽이 아니다
    if (loop.length < SEGMENT) continue
    const own = loops.get(entity)
    if (own) own.push(loop)
    else loops.set(entity, [loop])
  }

  const result: EnemyContour[] = []
  for (const [entity, own] of loops) {
    let [x0, x1, y0, y1] = [width, 0, height, 0]
    for (const [x, y] of own.flat()) {
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
    const left = x0 - DEPTH
    const top = y0 - DEPTH
    const wide = x1 + DEPTH + 1 - left
    // 화소마다 가장 가까운 변과 그 변이 든 구간
    const near = new Float64Array(wide * (y1 + DEPTH + 1 - top)).fill(DEPTH)
    const segmentOf = new Int32Array(near.length).fill(-1)
    const edges: number[] = []
    const grounded: number[] = []
    for (const loop of own) {
      const pieces = Math.round(loop.length / SEGMENT)
      const first = edges.length
      for (let i = 0; i < pieces; i++) {
        edges.push(0)
        grounded.push(0)
      }
      for (const [i, [x, y, side]] of loop.entries()) {
        const segment = first + Math.floor((i * pieces) / loop.length)
        const [ox, oy] = OUTWARD[side]
        edges[segment] += 1
        if (isGround(x + ox, y + oy)) grounded[segment] += 1
        for (let py = y - DEPTH; py <= y + DEPTH; py++) {
          for (let px = x - DEPTH; px <= x + DEPTH; px++) {
            const cell = (py - top) * wide + px - left
            const away = Math.hypot(px - x - ox / 2, py - y - oy / 2)
            if (away >= near[cell]) continue
            near[cell] = away
            segmentOf[cell] = segment
          }
        }
      }
    }

    const inside = layers(edges.length)
    const outside = layers(edges.length)
    /** 양수면 상체의 구간이다 */
    const upper = new Int32Array(edges.length)
    for (const [cell, segment] of segmentOf.entries()) {
      if (segment < 0) continue
      const x = left + (cell % wide)
      const y = top + Math.floor(cell / wide)
      const isOwn = ownerAt(x, y) === entity
      if (!isOwn && !isGround(x, y)) continue
      const at = (y * width + x) * 4
      const { sum, pixels } = isOwn ? inside : outside
      const layer = segment * DEPTH + Math.floor(near[cell])
      sum[layer] += lumaOf(out, at)
      pixels[layer] += 1
      if (isOwn && ids[at] === CLASS.enemy) upper[segment] += ids[at + 2] === 1 ? 1 : -1
    }
    /** 구간의 띠 하나의 평균 휘도. 화소가 모자라면 null */
    const mean = (
      { sum, pixels }: ReturnType<typeof layers>,
      segment: number,
      from: number,
      to: number,
    ) => {
      let total = 0
      let count = 0
      for (let layer = segment * DEPTH + from; layer < segment * DEPTH + to; layer++) {
        total += sum[layer]
        count += pixels[layer]
      }
      return count < MIN_PIXELS ? null : total / count
    }

    const all = { measured: 0, bright: 0, dark: 0 }
    const head = { measured: 0, apart: 0 }
    for (let segment = 0; segment < edges.length; segment++) {
      const floor = mean(outside, segment, 1, DEPTH)
      if (floor === null || 2 * grounded[segment] < edges[segment]) continue
      let best: number | null = null
      for (let from = 0; from + 2 <= DEPTH; from++) {
        const band = mean(inside, segment, from, from + 2)
        if (band === null) continue
        if (best === null || contrast(band, floor) > contrast(best, floor)) best = band
      }
      if (best === null) continue
      const isApart = contrast(best, floor) >= want
      all.measured += 1
      if (isApart) all[best > floor ? 'bright' : 'dark'] += 1
      if (upper[segment] <= 0) continue
      head.measured += 1
      if (isApart) head.apart += 1
    }
    if (all.measured === 0) continue
    result.push({
      entity,
      // 버퍼의 첫 줄은 화면의 맨 아래다
      at: [Math.round((x0 + x1) / 2), Math.round(height - 1 - (y0 + y1) / 2)],
      segments: edges.length,
      measured: all.measured,
      brightPct: (100 * all.bright) / all.measured,
      darkPct: (100 * all.dark) / all.measured,
      upperMeasured: head.measured,
      upperPct: head.measured === 0 ? null : (100 * head.apart) / head.measured,
    })
  }
  return result.sort((a, b) => a.entity - b.entity)
}

/** 온몸의 윤곽과 상체의 윤곽이 저마다 `FORM_SHARE` 이상 갈려야 형태가 읽힌다 */
export const isFormRead = ({ brightPct, darkPct, upperPct }: EnemyContour): boolean =>
  brightPct + darkPct >= FORM_SHARE && (upperPct ?? 100) >= FORM_SHARE

/** 윤곽이 지면과 갈려 형태가 읽히는 적의 비율(%). 지면을 마주한 윤곽이 없는 적은 세지 않는다 */
export const contrastOfEnemies = (contours: readonly EnemyContour[]): number | null =>
  contours.length === 0 ? null : (100 * contours.filter(isFormRead).length) / contours.length

/** 주인공의 상체가 적의 상체보다 이만큼 밝아야 먼저 보인다고 센다 */
const LEAD = 1.3

export interface FigureStats {
  enemyUpperValue: number | null
  playerLeadPct: number | null
}

/** 적마다 상체의 명도 중앙값을 구해, 그 가운데 값과 주인공보다 뚜렷이 어두운 적의 비율(%)을 낸다 */
export function compareFigures({ out, ids }: Pick<GroundBuffers, 'out' | 'ids'>): FigureStats {
  const player: number[] = []
  const enemies = new Map<number, number[]>()
  for (let at = 0; at < ids.length; at += 4) {
    if (ids[at + 2] !== 1) continue
    if (ids[at] === CLASS.player) player.push(lumaOf(out, at))
    if (ids[at] !== CLASS.enemy) continue
    const own = enemies.get(ids[at + 1])
    if (own) own.push(lumaOf(out, at))
    else enemies.set(ids[at + 1], [lumaOf(out, at)])
  }
  const uppers = [...enemies.values()].map((lumas) => percentile(lumas, 0.5) ?? 0)
  const middle = percentile(uppers, 0.5)
  const hero = percentile(player, 0.5)
  const behind = uppers.filter(
    (each) => hero !== null && each < hero && contrast(hero, each) >= LEAD,
  )
  return {
    enemyUpperValue: middle === null ? null : displayValueOfLuminance(middle),
    playerLeadPct:
      hero === null || uppers.length === 0 ? null : (100 * behind.length) / uppers.length,
  }
}

/** 예고의 밝은 선과 도형 바깥 0.3 m 안 지면의 대비 */
export function contrastOfTelegraph(
  { out, ids, data }: Pick<GroundBuffers, 'out' | 'ids' | 'data'>,
  telegraphSd: (x: number, z: number) => number,
): number | null {
  const line: number[] = []
  const ground: number[] = []
  for (let at = 0; at < out.length; at += 4) {
    if (ids[at] === CLASS.telegraphLine) line.push(lumaOf(out, at))
    if (ids[at] !== CLASS.walkable) continue
    const sd = telegraphSd(data[at], data[at + 1])
    if (sd > 0 && sd <= TELEGRAPH_MARGIN) ground.push(lumaOf(out, at))
  }
  const bright = percentile(line, 0.5)
  const floor = percentile(ground, 0.5)
  return bright === null || floor === null ? null : contrast(bright, floor)
}

/** 플레이어만 그린 넓이 가운데 장면에서 몸이나 제 실루엣으로 보이는 비율(%) */
export function visiblePlayer(alone: Uint8Array, ids: Uint8Array): number | null {
  let area = 0
  let seen = 0
  for (let at = 0; at < alone.length; at += 4) {
    if (alone[at] !== CLASS.player) continue
    area += 1
    if (ids[at] === CLASS.player) seen += 1
    else if (ids[at] === CLASS.outline && ids[at + 1] === 0) seen += 1
  }
  return area === 0 ? null : (100 * seen) / area
}
