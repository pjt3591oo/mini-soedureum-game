// 지도의 자리 셈(04의 14.5절). 화면과 같은 방향이라 북동이 위다. DOM을 모르는 순수한 함수만 둔다.
import type { Vec2 } from '../../shared/types.ts'

/** 1 px이 뜻하는 거리(m). 뒤로 갈수록 가까이 본다 */
export const SCALES = [4, 2.8, 2, 1.4, 1] as const
export const FIRST_SCALE = 2
/** 이 단계부터 이름을 적는다 */
export const NAMES_FROM = 2

export interface MapView {
  /** 지도 가운데에 놓이는 월드의 점 */
  center: Vec2
  /** 1 px이 몇 m인가 */
  scale: number
  width: number
  height: number
}

const { SQRT1_2 } = Math

/** 월드의 차이(m)를 화면의 차이(m)로. 오른쪽이 +x, 아래가 +y다 */
export const turnToScreen = (dx: number, dz: number): Vec2XY => ({
  x: (dx + dz) * SQRT1_2,
  y: (dz - dx) * SQRT1_2,
})
export interface Vec2XY {
  x: number
  y: number
}

export function toScreen({ center, scale, width, height }: MapView, at: Readonly<Vec2>): Vec2XY {
  const { x, y } = turnToScreen(at.x - center.x, at.z - center.z)
  return { x: width / 2 + x / scale, y: height / 2 + y / scale }
}

export function toWorld({ center, scale, width, height }: MapView, x: number, y: number): Vec2 {
  const right = (x - width / 2) * scale * SQRT1_2
  const down = (y - height / 2) * scale * SQRT1_2
  return { x: center.x + right - down, z: center.z + right + down }
}

/** 캔버스의 `setTransform`에 그대로 넣는다. 그 뒤로는 월드 좌표(m)로 그린다 */
export function worldTransform(
  { center, scale, width, height }: MapView,
  ratio = 1,
): [number, number, number, number, number, number] {
  const k = (SQRT1_2 / scale) * ratio
  const { x, z } = center
  return [k, -k, k, k, (width / 2) * ratio - k * (x + z), (height / 2) * ratio - k * (z - x)]
}

/** 골짜기는 마름모로 놓인다. 그 밖으로 화면의 반을 넘겨 나가지 않게 가운데를 마름모 안에 둔다 */
export const clampCenter = ({ x, z }: Readonly<Vec2>, size: number): Vec2 => ({
  x: Math.min(Math.max(x, 0), size),
  z: Math.min(Math.max(z, 0), size),
})

/** 화면에서 (dx, dy) px만큼 옮겨 본다. 끌기면 부호를 뒤집어 넣는다 */
export function panBy(view: MapView, dx: number, dy: number, size: number): MapView {
  const center = toWorld(view, view.width / 2 + dx, view.height / 2 + dy)
  return { ...view, center: clampCenter(center, size) }
}

/** 한 단계 가까이(1)나 멀리(-1). 화면의 (x, y)에 있던 땅은 그 자리에 남는다 */
export function zoomAt(view: MapView, step: 1 | -1, x: number, y: number, size: number): MapView {
  const now = SCALES.indexOf(view.scale as (typeof SCALES)[number])
  const next = Math.min(Math.max((now < 0 ? 2 : now) + step, 0), SCALES.length - 1)
  const scale = SCALES[next]
  if (scale === view.scale) return view
  const under = toWorld(view, x, y)
  const after = toWorld({ ...view, scale }, x, y)
  const { center } = view
  const moved = { x: center.x + under.x - after.x, z: center.z + under.z - after.z }
  return { ...view, scale, center: clampCenter(moved, size) }
}

/** 화면의 점에서 `reach` px 안의 가장 가까운 것. 없으면 -1이다 */
export function nearestAt(
  view: MapView,
  spots: readonly Readonly<Vec2>[],
  x: number,
  y: number,
  reach: number,
): number {
  let found = -1
  let best = reach
  spots.forEach((spot, i) => {
    const at = toScreen(view, spot)
    const far = Math.hypot(at.x - x, at.y - y)
    if (far > best) return
    best = far
    found = i
  })
  return found
}

/** 보는 방향(라디안)을 지도 위의 각도로. 0이 위이고 시계 방향이다 */
export const facingOnMap = (facing: number): number => {
  const { x, y } = turnToScreen(Math.cos(facing), Math.sin(facing))
  return Math.atan2(x, -y)
}

const BAR_STEPS = [5, 10, 20, 25, 50, 100, 200, 300] as const
/** 축척 자. `most` px을 넘지 않는 가장 긴 떨어지는 거리(m)와 그 길이(px) */
export function scaleBar(scale: number, most: number): { far: number; long: number } {
  const far = [...BAR_STEPS].reverse().find((each) => each / scale <= most) ?? BAR_STEPS[0]
  return { far, long: far / scale }
}

/** 네모 밖의 것을 가장자리로 당긴다. 안이면 null이다. `half`는 가운데에서 가장자리까지다 */
export function pullToEdge(
  { x, y }: Readonly<Vec2XY>,
  half: number,
): (Vec2XY & { angle: number }) | null {
  const reach = Math.max(Math.abs(x), Math.abs(y))
  if (reach <= half) return null
  return { x: (x / reach) * half, y: (y / reach) * half, angle: Math.atan2(x, -y) }
}

export interface LabelBox {
  /** 가운데 */
  x: number
  y: number
  width: number
  height: number
}
const overlaps = (a: LabelBox, b: LabelBox) =>
  Math.abs(a.x - b.x) * 2 < a.width + b.width && Math.abs(a.y - b.y) * 2 < a.height + b.height

/** 겹친 넓이 */
const shared = (a: LabelBox, b: LabelBox) =>
  Math.max(0, Math.min(a.width, b.width, (a.width + b.width) / 2 - Math.abs(a.x - b.x))) *
  Math.max(0, Math.min(a.height, b.height, (a.height + b.height) / 2 - Math.abs(a.y - b.y)))

/** 이미 놓인 것과 겹치지 않는 첫 자리를 고른다. 모두 겹치면 가장 덜 겹치는 자리다. 고른 자리는 `taken`에 더한다 */
export function placeLabel(
  taken: LabelBox[],
  size: { width: number; height: number },
  spots: readonly { x: number; y: number }[],
): { x: number; y: number } {
  const boxes = spots.map(({ x, y }) => ({ x, y, ...size }))
  const covered = (box: LabelBox) => taken.reduce((sum, each) => sum + shared(box, each), 0)
  const free =
    boxes.find((box) => !taken.some((each) => overlaps(box, each))) ??
    boxes.reduce((best, box) => (covered(box) < covered(best) ? box : best))
  taken.push(free)
  return free
}
