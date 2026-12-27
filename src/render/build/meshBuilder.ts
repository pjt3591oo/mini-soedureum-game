// 면마다 정점을 갈라 각진 메시를 만든다(05의 5.4절). 치수는 m다.
import { nextFloat, type RngState } from '../../shared/rng.ts'

export type Point = readonly [x: number, y: number, z: number]

export interface MeshData {
  position: Float32Array
  /** 정규화 8비트 넷. 넷째는 쓰지 않는다 */
  normal: Int8Array
  /** `sqrt(선형 알베도)`를 담은 정규화 8비트 셋과 거칠기 */
  color: Uint8Array
  /** 그 정점이 속한 돌의 가운데와, 돌 단위로 사라지는가(1). 0이면 화소 단위로 부서진다 */
  anchor: Float32Array
}

export type Paint = (at: Point, normal: Point) => readonly [r: number, g: number, b: number]

/** 깎인 띠의 밝기. 닳은 모서리가 빛을 받아 덩어리의 윤곽을 긋는다 */
const WORN = 1.42

export class MeshBuilder {
  protected readonly positions: number[] = []
  protected readonly normals: number[] = []
  protected readonly tones: number[] = []
  private readonly anchors: number[] = []
  private anchor: Point | null = null

  /** `draw`가 넣은 면을 `at`에 선 돌 하나로 묶는다. 앞을 가리면 통째로 사라진다(05의 11.8절) */
  asStone(at: Point, draw: () => void): void {
    const outer = this.anchor
    this.anchor = at
    draw()
    this.anchor = outer
  }

  private pushAnchor(): void {
    if (this.anchor) this.anchors.push(...this.anchor, 1)
    else this.anchors.push(0, 0, 0, 0)
  }

  /** 볼록한 다각형. 점은 앞에서 볼 때 반시계 방향이다. `tone`은 알베도에 곱한다 */
  face(points: readonly Point[], tone = 1): void {
    const normal = faceNormal(points)
    if (!normal) return
    for (let i = 1; i + 1 < points.length; i++) {
      for (const point of [points[0], points[i], points[i + 1]]) {
        this.positions.push(...point)
        this.normals.push(...normal)
        this.tones.push(tone)
        this.pushAnchor()
      }
    }
  }

  /** 부드러운 면의 삼각형. 점마다 법선과 명암을 준다. 흙과 재에만 쓴다 */
  soft(points: readonly Point[], normals: readonly Point[], tones: readonly number[]): void {
    points.forEach((point, i) => {
      this.positions.push(...point)
      this.normals.push(...normals[i])
      this.tones.push(tones[i])
      this.pushAnchor()
    })
  }

  /** 축에 맞춘 상자의 모서리를 한 단 깎는다. `turn`은 y축, `lean`은 기울기(라디안) */
  block(...shape: Parameters<MeshBuilder['cutBlock']>): void {
    this.asStone(this.anchor ?? shape[0], () => this.cutBlock(...shape))
  }

  private cutBlock(
    center: Point,
    size: Point,
    bevel: number,
    tone = 1,
    turn = 0,
    lean: readonly [x: number, z: number] = [0, 0],
  ): void {
    const half = size.map((each) => each / 2)
    const b = Math.min(bevel, ...half.map((each) => each * 0.6))
    const place = ([x, y, z]: Point): Point => {
      const y1 = y * Math.cos(lean[0]) - z * Math.sin(lean[0])
      const z1 = y * Math.sin(lean[0]) + z * Math.cos(lean[0])
      const x2 = x * Math.cos(lean[1]) - y1 * Math.sin(lean[1])
      const y2 = x * Math.sin(lean[1]) + y1 * Math.cos(lean[1])
      return [
        center[0] + x2 * Math.cos(turn) - z1 * Math.sin(turn),
        center[1] + y2,
        center[2] + x2 * Math.sin(turn) + z1 * Math.cos(turn),
      ]
    }
    /** 축 `flat` 쪽 면의 모서리 점. 나머지 두 축은 깎인 만큼 안으로 든다 */
    const corner = (sign: readonly number[], flat: number): Point =>
      place([0, 1, 2].map((axis) => sign[axis] * (half[axis] - (axis === flat ? 0 : b))) as never)
    const push = (points: Point[], bright: number) => {
      // 바깥을 보게 감는다
      const normal = faceNormal(points)
      if (!normal) return
      const outward = points.reduce(
        (sum, point) =>
          sum + [0, 1, 2].reduce((dot, i) => dot + (point[i] - center[i]) * normal[i], 0),
        0,
      )
      this.face(outward < 0 ? points.reverse() : points, bright)
    }
    const signs = [-1, 1]
    for (let axis = 0; axis < 3; axis++) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3]
      const sign = [0, 0, 0]
      for (const s of signs) {
        const quad = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([a, c]) => {
          sign[axis] = s
          sign[u] = a
          sign[v] = c
          return corner(sign, axis)
        })
        push(quad, tone)
      }
      // 깎은 띠는 닳아서 밝다
      for (const a of signs) {
        for (const c of signs) {
          const strip = [
            [-1, u],
            [1, u],
            [1, v],
            [-1, v],
          ].map(([along, flat]) => {
            sign[axis] = along
            sign[u] = a
            sign[v] = c
            return corner(sign, flat)
          })
          push(strip, tone * WORN)
        }
      }
    }
    for (const x of signs) {
      for (const y of signs) {
        for (const z of signs) {
          push(
            [0, 1, 2].map((flat) => corner([x, y, z], flat)),
            tone * WORN,
          )
        }
      }
    }
  }

  /** 위아래로 선 각기둥. 단마다 반경이 달라질 수 있다 */
  column(
    center: readonly [x: number, z: number],
    sides: number,
    rings: readonly { y: number; radius: number }[],
    tone = 1,
    turn = 0,
  ): void {
    const at = (ring: number, side: number): Point => {
      const angle = turn + (side / sides) * 2 * Math.PI
      const { y, radius } = rings[ring]
      return [center[0] + radius * Math.cos(angle), y, center[1] + radius * Math.sin(angle)]
    }
    for (let ring = 0; ring + 1 < rings.length; ring++) {
      for (let side = 0; side < sides; side++) {
        this.face(
          [at(ring, side), at(ring + 1, side), at(ring + 1, side + 1), at(ring, side + 1)],
          tone,
        )
      }
    }
    const top = rings.length - 1
    this.face(
      Array.from({ length: sides }, (_, side) => at(top, sides - 1 - side)),
      tone,
    )
  }

  /** 바닥에 흩어진 돌덩이 */
  rubble(rng: RngState, x: number, z: number, size: number, tone = 1): void {
    const between = (min: number, max: number) => min + nextFloat(rng) * (max - min)
    const dims: Point = [
      size * between(0.8, 1.4),
      size * between(0.5, 0.9),
      size * between(0.7, 1.1),
    ]
    this.block([x, dims[1] * 0.42, z], dims, 0.04, tone * between(0.88, 1.1), between(0, Math.PI), [
      between(-0.35, 0.35),
      between(-0.35, 0.35),
    ])
  }

  build(paint: Paint): MeshData {
    const count = this.tones.length
    const normal = new Int8Array(count * 4)
    const color = new Uint8Array(count * 4)
    for (let i = 0; i < count; i++) {
      const at = this.positions.slice(i * 3, i * 3 + 3) as unknown as Point
      const n = this.normals.slice(i * 3, i * 3 + 3) as unknown as Point
      const albedo = paint(at, n)
      for (let c = 0; c < 3; c++) {
        normal[i * 4 + c] = Math.round(n[c] * 127)
        color[i * 4 + c] = Math.round(255 * Math.sqrt(Math.min(albedo[c] * this.tones[i], 1)))
      }
      color[i * 4 + 3] = 230
    }
    return {
      position: new Float32Array(this.positions),
      normal,
      color,
      anchor: new Float32Array(this.anchors),
    }
  }
}

export function faceNormal(points: readonly Point[]): Point | null {
  let x = 0
  let y = 0
  let z = 0
  // Newell의 식. 점이 겹친 다각형에서도 법선이 나온다
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]
    x += (a[1] - b[1]) * (a[2] + b[2])
    y += (a[2] - b[2]) * (a[0] + b[0])
    z += (a[0] - b[0]) * (a[1] + b[1])
  })
  const length = Math.hypot(x, y, z)
  return length < 1e-9 ? null : [x / length, y / length, z / length]
}
