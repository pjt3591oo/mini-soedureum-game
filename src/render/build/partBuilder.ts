// 인물의 파트를 만드는 도구(05의 11.2절). 면마다 재질을 적고, 외곽선용 매끈한 법선을 함께 굽는다.
import { hash } from '../../shared/hash.ts'
import { createRng, nextFloat, type RngState } from '../../shared/rng.ts'
import { faceNormal, MeshBuilder, type Point } from './meshBuilder.ts'

type Rgb = readonly [r: number, g: number, b: number]

export interface PartMeshData {
  position: Float32Array
  /** 넷째 성분은 인스턴스 색의 마스크. 1이면 색을 인스턴스에서 받고, 그보다 작으면 그만큼 섞는다 */
  normal: Int8Array
  /** `sqrt(선형 알베도)`. 마스크가 1인 곳은 `sqrt(명암 / TINT_RANGE)`다. 넷째는 거칠기 */
  color: Uint8Array
  /** 외곽선용 매끈한 법선. 넷째 성분은 발광 마스크 */
  smooth: Int8Array
}

/** 인스턴스 색에 곱하는 명암의 최댓값. 닳은 모서리는 1보다 밝다 */
export const TINT_RANGE = 1.25

/** null이면 색을 인스턴스에서 받는다 */
export interface Finish {
  color: Rgb | null
  rough: number
  /** 발광 마스크 0~1 */
  glow?: number
  /** 깎인 모서리가 밝은 정도. 닳은 쇠는 크다 */
  edge?: number
  /** 깎인 모서리의 거칠기. 없으면 면과 같다 */
  edgeRough?: number
  /** 녹. 거친 덩이의 면 가운데 `share`만큼은 `color`로 짙게 앉고, 나머지는 `clean`의 범위에서 조금씩 다르다 */
  rust?: { color: Rgb; share: number; clean: readonly [low: number, high: number] }
  /** 이웃한 면과 이어 보이는 정도 0~1. 천은 크고 주물은 작다. 60° 넘게 꺾인 곳은 늘 각이 선다 */
  smooth?: number
}

/** 녹았다 굳은 덩어리의 단면. 둥근 네모다 */
export interface Melt {
  y: number
  x?: number
  z?: number
  rx: number
  rz: number
  /** 이 단부터 다음 단까지의 명암 */
  tone?: number
}

export interface CastOptions {
  sides?: number
  /** 겉이 울퉁불퉁한 정도. 반경에 견준 비율이다 */
  lumps?: number
  tone?: number
  /** 다른 덩이 속에 묻힌 끝은 막지 않는다 */
  openTop?: boolean
  openBottom?: boolean
}

export interface CurtainOptions {
  y: number
  x?: number
  z?: number
  rx: number
  rz: number
  /** 두르는 각(라디안). 0이 앞이고 오른쪽으로 돈다. 없으면 한 바퀴다 */
  from?: number
  to?: number
  /** 흘러내린 줄기의 수와 길이의 범위(m) */
  teeth: number
  drop: readonly [min: number, max: number]
  /** 아래층에서 튀어나온 두께(m) */
  out: number
  tone?: number
  /** 줄기 사이가 파인 깊이. 줄기 길이에 견준 비율이다 */
  gap?: number
}

/** 가로로 자른 단면. 모서리를 깎은 네모다 */
export interface Ring {
  y: number
  x?: number
  z?: number
  /** 반폭 */
  hx: number
  hz: number
  /** 이 단부터 다음 단까지의 명암. 그을음이 앉은 곳을 어둡게 한다 */
  tone?: number
  /** 깎는 폭. 없으면 짧은 쪽 반폭의 0.42배 */
  cut?: number
  /** 끝 단이 다른 덩이 속에 묻혀 보이지 않으면 막는 면을 만들지 않는다 */
  open?: boolean
}

/** 꼭짓점마다 때를 입힌다. `isEdge`면 면의 가장자리라 닳는다 */
export type Weather = (at: Point, finish: Finish, isEdge: boolean) => { color: Rgb; tone: number }
/** 이보다 넓은 면은 가운데에 점을 하나 더 두어 때가 번질 자리를 만든다(m²) */
const WEATHER_AREA = 0.02

const IDENTITY = (point: Point) => point

/**
 * `shell`은 외곽선과 실루엣이 쓰는 성긴 껍데기다. 윤곽만 남기고 면을 절반 아래로 줄인다.
 * `trace`는 윤곽 밑그림이 쓴다. 1~2 px의 빛이 이 윤곽에 서므로 몸과 1 px 안에서 맞아야 한다
 */
export type Detail = 'full' | 'trace' | 'shell'

export class PartBuilder extends MeshBuilder {
  private readonly finishes: Finish[] = []
  private finish: Finish = { color: null, rough: 0.8 }
  private place: (point: Point) => Point = IDENTITY
  /** 얼룩의 난수. 모양의 난수와 갈라 두어 `coarse`에서도 같은 모양이 나온다 */
  private readonly stains = createRng(hash('partStain'))

  /** 있으면 빛나지 않는 제 색의 면에 때를 입힌다 */
  weather: Weather | null = null

  readonly detail: Detail
  private readonly coarse: boolean
  constructor(detail: Detail = 'full') {
    super()
    this.detail = detail
    this.coarse = detail === 'shell'
  }

  use(finish: Finish): this {
    this.finish = finish
    return this
  }

  /** `draw` 안에서 넣은 면을 옮기고 돌린다. 각은 라디안이고 y축, z축, x축의 차례로 곱한다 */
  at(move: Point, turn: Point, draw: () => void): void {
    const outer = this.place
    const [yaw, tilt, roll] = turn
    const [cy, sy, ct, st, cr, sr] = [
      Math.cos(yaw),
      Math.sin(yaw),
      Math.cos(tilt),
      Math.sin(tilt),
      Math.cos(roll),
      Math.sin(roll),
    ]
    this.place = ([x, y, z]) => {
      const y1 = y * cr - z * sr
      const z1 = y * sr + z * cr
      const x2 = x * ct + y1 * st
      const y2 = -x * st + y1 * ct
      return outer([move[0] + x2 * cy - z1 * sy, move[1] + y2, move[2] + x2 * sy + z1 * cy])
    }
    draw()
    this.place = outer
  }

  override face(points: readonly Point[], tone = 1): void {
    const before = this.tones.length
    const placed = points.map(this.place)
    const { weather, finish } = this
    const { color } = finish
    if (!weather || !color || finish.glow) {
      super.face(placed, tone)
      for (let i = before; i < this.tones.length; i++) this.finishes.push(finish)
      return
    }
    // 밑면은 위에서 보이지 않는다
    const isSplit =
      this.detail === 'full' &&
      areaOf(placed) > WEATHER_AREA &&
      (faceNormal(placed)?.[1] ?? 0) > -0.5
    const middle = [0, 1, 2].map(
      (k) => placed.reduce((sum, point) => sum + point[k], 0) / placed.length,
    ) as unknown as Point
    if (isSplit) {
      placed.forEach((point, i) => {
        super.face([middle, point, placed[(i + 1) % placed.length]], tone)
      })
    } else super.face(placed, tone)
    for (let i = before; i < this.tones.length; i++) {
      const at = this.positions.slice(i * 3, i * 3 + 3) as unknown as Point
      const worn = weather(at, finish, !isSplit || distance(at, middle) > 1e-6)
      this.tones[i] *= worn.tone
      this.finishes.push({ ...finish, color: worn.color })
    }
  }

  /**
   * 단면을 아래에서 위로 이은 덩어리. 넓은 면 넷 사이에 좁은 경사면이 생긴다.
   * `rough`를 주면 꼭짓점을 그만큼 흩어 면을 둘로 가른다. 식다 만 쇳덩이로 보인다.
   */
  loft(rings: readonly Ring[], tone = 1, scatter = 0, rng?: RngState): void {
    const shake = () => (rng && scatter > 0 ? (nextFloat(rng) * 2 - 1) * scatter : 0)
    // 밑그림의 메시는 깎인 모서리를 한 점으로 모은다. 크게 깎은 판은 윤곽이 달라지므로 그대로 둔다
    const isBoxy =
      this.detail === 'trace' && scatter === 0 && rings.every(({ cut = 0 }) => cut < 0.13)
    const sides = isBoxy ? 4 : 8
    const loops = rings.map(({ y, x = 0, z = 0, hx, hz, cut }): Point[] => {
      const c = Math.min(cut ?? 0.42 * Math.min(hx, hz), 0.95 * Math.min(hx, hz))
      const [bx, bz] = [hx - 0.1 * c, hz - 0.1 * c]
      const boxy = [
        [bx, -bz],
        [bx, bz],
        [-bx, bz],
        [-bx, -bz],
      ]
      const beveled = [
        [hx, -hz + c],
        [hx, hz - c],
        [hx - c, hz],
        [-hx + c, hz],
        [-hx, hz - c],
        [-hx, -hz + c],
        [-hx + c, -hz],
        [hx - c, -hz],
      ]
      return (isBoxy ? boxy : beveled).map(
        ([px, pz]): Point => [x + px + shake(), y + shake(), z + pz + shake()],
      )
    })
    const flat = this.finish
    const worn: Finish = { ...flat, rough: flat.edgeRough ?? flat.rough }
    const [dull, clean] = flat.rust?.clean ?? [0.92, 1.16]
    for (let ring = 0; ring + 1 < loops.length; ring++) {
      const [low, high] = [loops[ring], loops[ring + 1]]
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides
        // 깎인 모서리는 닳아서 밝고, 거친 덩이는 면마다 녹의 깊이가 다르다
        const stain = scatter > 0 && rng ? dull + (clean - dull) * nextFloat(this.stains) : 1
        const isRusted = !!flat.rust && !!rng && nextFloat(this.stains) < flat.rust.share
        const bright =
          tone * (rings[ring].tone ?? 1) * stain * (i % 2 === 0 ? 1 : (flat.edge ?? 1.16))
        this.finish = i % 2 === 0 ? flat : worn
        if (flat.rust && isRusted) this.finish = { ...flat, color: flat.rust.color, rough: 0.9 }
        if (scatter === 0) {
          this.face([low[i], high[i], high[j], low[j]], bright)
          continue
        }
        // 어긋난 네모는 짧은 대각선으로 갈라 면마다 제 방향을 갖게 한다
        if (distance(low[i], high[j]) < distance(high[i], low[j])) {
          this.face([low[i], high[i], high[j]], bright)
          this.face([low[i], high[j], low[j]], bright * 0.96)
        } else {
          this.face([low[i], high[i], low[j]], bright)
          this.face([high[i], high[j], low[j]], bright * 0.96)
        }
      }
    }
    this.finish = flat
    if (!rings[rings.length - 1].open) this.face([...loops[loops.length - 1]].reverse(), tone)
    if (!rings[0].open) this.face(loops[0], tone * 0.8)
  }

  /** 면 하나를 녹과 얼룩의 난수로 칠한다 */
  private stained(points: readonly Point[], tone: number): void {
    const flat = this.finish
    const [dull, clean] = flat.rust?.clean ?? [0.86, 1.14]
    const stain = dull + (clean - dull) * nextFloat(this.stains)
    if (flat.rust && nextFloat(this.stains) < flat.rust.share) {
      this.finish = { ...flat, color: flat.rust.color, rough: 0.84 }
    }
    this.face(points, tone * stain)
    this.finish = flat
  }

  /** 거푸집에서 흘러나와 굳은 덩어리. 단면을 아래에서 위로 잇고, 겉은 층마다 다르게 부푼다 */
  cast(rings: readonly Melt[], rng: RngState, options: CastOptions = {}): void {
    const { lumps = 0.08, tone = 1, openTop = false, openBottom = false } = options
    const full = options.sides ?? 10
    // 밑그림은 가는 팔다리만 변을 줄인다. 몸통까지 줄이면 1~2 px의 줄이 얼룩진다
    const isThinned = this.detail === 'trace' && full < 9
    const sides = this.coarse ? Math.ceil(full / 2) : isThinned ? full - 1 : full
    const phase = [0, 1, 2].map(() => nextFloat(rng) * 2 * Math.PI)
    // 변이 줄어 안으로 파고든 만큼 부풀린다
    const puff = this.coarse ? 1.06 : 1
    const loops = rings.map(({ y, x = 0, z = 0, rx, rz }, ring): Point[] => {
      const bumps = Array.from({ length: full }, () => nextFloat(rng) * 2 - 1)
      return Array.from({ length: sides }, (_, i): Point => {
        // 단마다 반 칸씩 어긋나 세로줄이 서지 않는다
        const angle = ((i + (ring % 2) * 0.5) / sides) * 2 * Math.PI
        const [c, s] = [Math.cos(angle), Math.sin(angle)]
        const square = (Math.abs(c) ** 2.7 + Math.abs(s) ** 2.7) ** (-1 / 2.7)
        const swell =
          1 +
          lumps *
            (0.6 * Math.cos(2 * angle + phase[0] + 5 * y) +
              0.5 * Math.cos(3 * angle + phase[1] - 9 * y) +
              0.7 * bumps[Math.floor((i * full) / sides)])
        const r = square * swell * puff
        const sag = lumps * 0.35 * Math.min(rx, rz) * Math.cos(angle + phase[2])
        return [x + rx * c * r, y + sag, z + rz * s * r]
      })
    })
    for (let ring = 0; ring + 1 < loops.length; ring++) {
      const [low, high] = [loops[ring], loops[ring + 1]]
      const bright = tone * (rings[ring].tone ?? 1)
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides
        if (ring % 2 === 0) {
          this.stained([low[i], high[i], low[j]], bright)
          this.stained([low[j], high[i], high[j]], bright)
        } else {
          this.stained([low[i], high[i], high[j]], bright)
          this.stained([low[i], high[j], low[j]], bright)
        }
      }
    }
    if (!openTop) this.face([...loops[loops.length - 1]].reverse(), tone)
    if (!openBottom) this.face(loops[0], tone * 0.6)
  }

  /**
   * 아래층 위로 흘러넘쳐 굳은 쇳물의 층. 아래 끝이 길고 짧은 줄기로 갈라지고 밑은 그늘이다.
   * 천에 쓰면 처진 자락이 된다.
   */
  curtain(rng: RngState, options: CurtainOptions): void {
    const { y, x = 0, z = 0, rx, rz, from = 0, to = 2 * Math.PI } = options
    const { teeth, drop, out, tone = 1, gap = 0.3 } = options
    const isLoop = to - from > 6.28
    // 한 줄기는 골 하나와 끝이 둥근 두 기둥이다
    const count = teeth * 3
    let long = 0
    const columns = Array.from({ length: count + 1 }, (_, i) => {
      if (i % 3 !== 2) long = drop[0] + (drop[1] - drop[0]) * nextFloat(rng)
      const jitter = isLoop ? 0 : 0.3 * (nextFloat(rng) - 0.5)
      return {
        angle: from + ((to - from) * (i + jitter)) / count,
        reach: long * (i % 3 === 0 ? gap : i % 3 === 1 ? 1 : 0.9),
        swell: out * (i % 3 === 0 ? 0.35 : 1),
      }
    })
    if (isLoop) columns[count] = { ...columns[0], angle: columns[0].angle + 2 * Math.PI }
    const at = (i: number, grow: number, fall: number): Point => {
      const { angle } = columns[i]
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      const square = (Math.abs(c) ** 2.7 + Math.abs(s) ** 2.7) ** (-1 / 2.7)
      return [x + (rx + grow) * c * square, y - fall, z + (rz + grow) * s * square]
    }
    /** 위에서 아래로: 속에 묻힌 끝, 넘친 어깨, 맺힌 방울, 말린 밑 */
    const rows = [
      { grow: () => -0.02, fall: () => -out * 0.8, tone: 1.12 },
      {
        grow: (i: number) => columns[i].swell,
        fall: (i: number) => columns[i].reach * 0.22,
        tone: 1,
      },
      {
        grow: (i: number) => columns[i].swell * 0.95,
        fall: (i: number) => columns[i].reach * 0.8,
        tone: 0.8,
      },
      {
        grow: (i: number) => columns[i].swell * 0.2,
        fall: (i: number) => columns[i].reach,
        tone: 0.3,
      },
    ]
    // 성긴 껍데기는 줄기마다 골과 끝 하나씩, 어깨와 밑만 잇는다
    const shown = this.coarse ? [rows[1], rows[3]] : rows
    for (let i = 0; i < count; i += this.coarse && i % 3 === 1 ? 2 : 1) {
      const inGap = i % 3 !== 1 ? 0.7 : 1
      const next = this.coarse && i % 3 === 1 ? i + 2 : i + 1
      for (let row = 0; row + 1 < shown.length; row++) {
        const [up, low] = [shown[row], shown[row + 1]]
        const points = [
          at(i, low.grow(i), low.fall(i)),
          at(i, up.grow(i), up.fall(i)),
          at(next, up.grow(next), up.fall(next)),
          at(next, low.grow(next), low.fall(next)),
        ]
        this.stained(points, tone * up.tone * inGap)
      }
    }
  }

  /** 뾰족한 덩어리. 밑면의 가운데에서 끝점으로 좁아진다 */
  spike(base: Point, tip: Point, half: number, sides = 4, tone = 1): void {
    const axis = unit(minus(tip, base))
    const side = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]))
    const other = cross(axis, side)
    const loop = Array.from({ length: sides }, (_, i): Point => {
      const angle = ((i + 0.5) / sides) * 2 * Math.PI
      const [c, s] = [half * Math.cos(angle), half * Math.sin(angle)]
      return [0, 1, 2].map((k) => base[k] + side[k] * c + other[k] * s) as unknown as Point
    })
    for (let i = 0; i < sides; i++) {
      this.face([loop[i], loop[(i + 1) % sides], tip], i % 2 ? tone : tone * 1.1)
    }
    this.face([...loop].reverse(), tone * 0.8)
  }

  /**
   * 이미 만든 표면을 따라 붙는 갈라진 선. `path`의 점마다 `toward` 방향으로 광선을 쏘아 표면을 찾는다.
   * 폭은 점마다 들쭉날쭉하다. 표면을 벗어난 구간은 그리지 않는다.
   */
  crack(path: readonly Point[], toward: Point, width: number, rng: RngState): void {
    if (this.detail !== 'full') return
    const solid = this.positions.length
    const direction = unit(toward)
    const dense: Point[] = []
    path.forEach((point, i) => {
      const next = path[i + 1]
      dense.push(point)
      if (next) dense.push(mixPoint(point, next, 1 / 3), mixPoint(point, next, 2 / 3))
    })
    const edges = dense.map((point, i) => {
      const along = minus(dense[Math.min(i + 1, dense.length - 1)], dense[Math.max(i - 1, 0)])
      const across = unit(cross(unit(along), direction))
      const last = i === 0 || i === dense.length - 1
      const half = (width / 2) * (last ? 0.3 : 0.72 + 0.56 * nextFloat(rng))
      return [half, -half].map((offset) =>
        this.surfaceAt(
          [0, 1, 2].map((k) => point[k] + across[k] * offset) as unknown as Point,
          direction,
          solid,
        ),
      )
    })
    for (let i = 0; i + 1 < edges.length; i++) {
      const [a, b] = edges[i]
      const [d, c] = edges[i + 1]
      if (!a || !b || !c || !d) continue
      for (const triangle of [
        [a, b, c],
        [a, c, d],
      ]) {
        const normal = faceNormal(triangle)
        if (!normal) continue
        const facing =
          normal[0] * direction[0] + normal[1] * direction[1] + normal[2] * direction[2]
        super.face(facing > 0 ? [...triangle].reverse() : triangle, 1)
        for (let k = 0; k < 3; k++) this.finishes.push(this.finish)
      }
    }
  }

  /** 광선이 처음 만나는 면. 면에서 조금 띄운 점을 돌려준다 */
  private surfaceAt(from: Point, direction: Point, solid: number): Point | null {
    let nearest = Number.POSITIVE_INFINITY
    const p = this.positions
    for (let t = 0; t < solid; t += 9) {
      const a: Point = [p[t], p[t + 1], p[t + 2]]
      const u = minus([p[t + 3], p[t + 4], p[t + 5]], a)
      const v = minus([p[t + 6], p[t + 7], p[t + 8]], a)
      const n = cross(u, v)
      const speed = dot(n, direction)
      if (speed >= -1e-9) continue
      const distanceAlong = dot(n, minus(a, from)) / speed
      if (distanceAlong < 0 || distanceAlong >= nearest) continue
      const w = minus(from.map((c, k) => c + direction[k] * distanceAlong) as unknown as Point, a)
      const area = dot(n, n)
      const s = dot(cross(w, v), n) / area
      const q = dot(cross(u, w), n) / area
      if (s < 0 || q < 0 || s + q > 1) continue
      nearest = distanceAlong
    }
    if (nearest === Number.POSITIVE_INFINITY) return null
    return from.map((c, k) => c + direction[k] * (nearest - 0.018)) as unknown as Point
  }

  /**
   * `mask`는 색을 직접 정한 면에 인스턴스 색을 섞는 양이다. 허리에서 매질 몸색으로 바뀌는 곳에 쓴다.
   * 아래를 보는 면은 어둡다. 인물은 화면 공간 가려짐을 받지 않으므로 여기서 굽는다.
   */
  buildPart(mask: (at: Point) => number = () => 0): PartMeshData {
    const count = this.tones.length
    const normal = new Int8Array(count * 4)
    const color = new Uint8Array(count * 4)
    const smooth = new Int8Array(count * 4)
    const sums = new Map<string, [number, number, number]>()
    const keyOf = (i: number) =>
      [0, 1, 2].map((k) => Math.round(this.positions[i * 3 + k] * 500)).join()
    for (let i = 0; i < count; i++) {
      const sum = sums.get(keyOf(i)) ?? [0, 0, 0]
      for (let k = 0; k < 3; k++) sum[k] += this.normals[i * 3 + k]
      sums.set(keyOf(i), sum)
    }
    /** 이어 보이는 면끼리 나눠 갖는 명암. 면마다 끊기면 천이 종이접기로 보인다 */
    const tones = new Map<string, [sum: number, count: number]>()
    for (let i = 0; i < count; i++) {
      if (this.finishes[i].smooth !== 1) continue
      const shared = tones.get(keyOf(i)) ?? [0, 0]
      tones.set(keyOf(i), [shared[0] + this.tones[i], shared[1] + 1])
    }
    for (let i = 0; i < count; i++) {
      const at = this.positions.slice(i * 3, i * 3 + 3) as unknown as Point
      const { color: own, rough, glow = 0, smooth: soft = 0 } = this.finishes[i]
      const flat = unit(sums.get(keyOf(i)) as Point)
      const face = this.normals.slice(i * 3, i * 3 + 3) as unknown as Point
      const down = soft === 1 ? flat[1] : face[1]
      const shared = soft === 1 ? tones.get(keyOf(i)) : undefined
      const bright = shared ? shared[0] / shared[1] : this.tones[i]
      const tone = bright * (0.55 + 0.45 * Math.min(Math.max((down + 0.9) / 1.1, 0), 1))
      // 1은 명암만 담았다는 표시다
      const amount = own ? Math.min(mask(at), 0.97) : 1
      const shown =
        soft > 0 && dot(face, flat) > (soft === 1 ? 0.1 : 0.5)
          ? unit(mixPoint(face, flat, soft))
          : face
      for (let k = 0; k < 3; k++) {
        const albedo = own ? own[k] : 1 / TINT_RANGE
        normal[i * 4 + k] = Math.round(shown[k] * 127)
        smooth[i * 4 + k] = Math.round(flat[k] * 127)
        color[i * 4 + k] = Math.round(255 * Math.sqrt(Math.min(albedo * tone, 1)))
      }
      normal[i * 4 + 3] = Math.round(amount * 127)
      smooth[i * 4 + 3] = Math.round(glow * 127)
      color[i * 4 + 3] = Math.round(rough * 255)
    }
    return { position: new Float32Array(this.positions), normal, color, smooth }
  }
}

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const areaOf = (points: readonly Point[]): number => {
  const sum = [0, 0, 0]
  for (let i = 1; i + 1 < points.length; i++) {
    const n = cross(minus(points[i], points[0]), minus(points[i + 1], points[0]))
    for (let k = 0; k < 3; k++) sum[k] += n[k] / 2
  }
  return Math.hypot(...sum)
}
const distance = (a: Point, b: Point) => Math.hypot(...minus(a, b))
const mixPoint = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
function unit(a: Point): Point {
  const length = Math.hypot(...a)
  return length < 1e-9 ? [0, 1, 0] : [a[0] / length, a[1] / length, a[2] / length]
}
