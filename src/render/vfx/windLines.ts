// 바람이 부는 자리의 점선 테두리(05의 13절). 큰풀무의 찬바람과 능선의 바람 구간이 함께 쓴다.
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, Uniform, Vector3 } from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import { PREMULTIPLIED } from '../materials/character.ts'
import { ABOVE_GROUND, borderColors } from '../materials/marker.ts'
import { createShaderMaterial, joinChunks } from '../materials/shaderSource.ts'
import fragment from '../shaders/windLine.frag?raw'
import vertex from '../shaders/windLine.vert?raw'

type Spot = readonly [x: number, z: number]
/** 05의 13.2절의 3단 테두리가 다 들어가는 폭(m) */
const WIDTH = 0.24
/** 지형의 굴곡을 따르는 마디(m) */
const STEP = 0.5

/** 꺾인 선을 마디로 자른다. 꺾인 자리는 남긴다 */
export function subdivide(points: readonly Spot[], step = STEP): Spot[] {
  const out: Spot[] = []
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i], points[i + 1]]
    const count = Math.max(Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step), 1)
    for (let k = 0; k < count; k++) {
      out.push([a[0] + ((b[0] - a[0]) * k) / count, a[1] + ((b[1] - a[1]) * k) / count])
    }
  }
  out.push(points[points.length - 1])
  return out
}

/** 선의 안쪽(`inward`가 +1이면 가는 쪽의 +90°)으로 두른 띠. 정점은 (자리 둘, 안으로 들어간 거리)다 */
export function ribbon(points: readonly Spot[], closed: boolean, inward: 1 | -1): BufferGeometry {
  const spots: number[] = []
  const along: number[] = []
  const index: number[] = []
  const last = points.length - 1
  const way = (a: Spot, b: Spot): Spot => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
  }
  let gone = 0
  points.forEach((point, i) => {
    if (i > 0) gone += Math.hypot(point[0] - points[i - 1][0], point[1] - points[i - 1][1])
    const back = i > 0 ? points[i - 1] : closed ? points[last - 1] : null
    const front = i < last ? points[i + 1] : closed ? points[1] : null
    const a = back ? way(back, point) : way(point, front as Spot)
    const b = front ? way(point, front) : a
    // 꺾인 자리는 두 변의 가운데로 뺀다
    const n: Spot = [-(a[1] + b[1]) * inward, (a[0] + b[0]) * inward]
    const k = 2 / Math.max(n[0] * n[0] + n[1] * n[1], 0.5)
    spots.push(
      point[0],
      point[1],
      0,
      point[0] + n[0] * k * WIDTH,
      point[1] + n[1] * k * WIDTH,
      WIDTH,
    )
    along.push(gone, gone)
    if (i < last) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3)
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3))
  geometry.setAttribute('aAlong', new BufferAttribute(new Float32Array(along), 1))
  geometry.setIndex(index)
  return geometry
}

export interface WindLine {
  readonly mesh: Mesh
  /** 도형을 놓는 자리와 방향 */
  readonly place: Vector3
  /** 0~1. 천천히 켜고 끄는 것은 쓰는 쪽이 한다 */
  show: number
  dispose(): void
}

/** `reach`는 플레이어에게서 이만큼 먼 곳부터 긋지 않는 거리(m)다 */
export function createWindLine(
  shared: SharedUniforms,
  geometry: BufferGeometry,
  reach: number,
): WindLine {
  const place = new Vector3()
  const show = new Uniform(0)
  const material = createShaderMaterial(
    shared,
    { ...borderColors(), uPlace: new Uniform(place), uShow: show, uReach: new Uniform(reach) },
    joinChunks(['common'], vertex),
    joinChunks(['common', 'look', 'lines'], fragment),
    { ...PREMULTIPLIED, ...ABOVE_GROUND, side: DoubleSide },
  )
  const mesh = new Mesh(geometry, material)
  mesh.renderOrder = 5.05
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.userData.look = 'marker'
  mesh.userData.warm = true
  return {
    mesh,
    place,
    get show() {
      return show.value
    },
    set show(value) {
      show.value = value
      mesh.visible = value > 0
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
