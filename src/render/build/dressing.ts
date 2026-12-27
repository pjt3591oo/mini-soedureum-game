// 구운 소품(tools/props)을 모델 안에 놓는다. 재료의 이름과 밝기만 받아 와 색과 결은 게임의 것을 쓴다(04의 9.4절).
import { BAKED_PROPS, BAKED_ROLES, BAKED_STEP, BAKED_TONE } from './bakedProps.ts'
import type { Point } from './meshBuilder.ts'
import { leaned, type Material, type PondKit, shift, turned } from './pondKit.ts'

export type Dressing = keyof typeof BAKED_PROPS
interface Shape {
  faces: readonly { points: readonly [Point, Point, Point]; role: Material; tone: number }[]
}

const ROLES: readonly Material[] = BAKED_ROLES
const shapes = new Map<Dressing, Shape>()

export function shapeOf(id: Dressing): Shape {
  const found = shapes.get(id)
  if (found) return found
  const bytes = Uint8Array.from(atob(BAKED_PROPS[id]), (each) => each.charCodeAt(0))
  const view = new DataView(bytes.buffer)
  const [count, faceCount] = [view.getUint16(0, true), view.getUint16(2, true)]
  const pointAt = (i: number) =>
    [0, 2, 4].map((lane) => view.getInt16(4 + i * 6 + lane, true) * BAKED_STEP) as unknown as Point
  const faces = Array.from({ length: faceCount }, (_, f) => {
    const from = 4 + count * 6 + f * 8
    const at = [0, 2, 4].map((lane) => pointAt(view.getUint16(from + lane, true)))
    return {
      points: at as unknown as [Point, Point, Point],
      role: ROLES[view.getUint8(from + 6)],
      tone: view.getUint8(from + 7) * BAKED_TONE,
    }
  })
  const shape = { faces }
  shapes.set(id, shape)
  return shape
}

/** 재료마다의 밝기. 작은 것은 발치의 그을음색에 묻히므로 큰 모듈의 같은 재료보다 밝게 둔다 */
const GAIN: Partial<Record<Material, number>> = {
  iron: 2.3,
  wood: 1.5,
  brass: 0.95,
  glass: 1.4,
  sack: 1.15,
  hide: 1.4,
}

interface Placing {
  /** y축으로 도는 각(라디안) */
  turn?: number
  /** 제자리에서 앞(+)이나 뒤(−)로 눕히는 각. 도는 것보다 먼저 한다 */
  lean?: number
  /** 제자리에서 옆으로 눕히는 각. 가장 먼저 한다 */
  roll?: number
  scale?: number | Point
  tone?: number
  /** 다른 재료로 바꿔 칠한다 */
  as?: Partial<Record<Material, Material>>
}

/** 원본의 바닥 가운데가 `at`에 온다 */
export function dress(
  kit: PondKit,
  id: Dressing,
  at: Point,
  { turn = 0, lean = 0, roll = 0, scale = 1, tone = 1, as = {} }: Placing = {},
): void {
  const [sx, sy, sz] = typeof scale === 'number' ? [scale, scale, scale] : scale
  const [c, s] = [Math.cos(roll), Math.sin(roll)]
  const move = shift(...at)
  const spin = turned(turn)
  const tip = leaned(lean)
  kit.at(
    ([x, y, z]) => move(spin(tip([x * c - y * s, x * s + y * c, z]))),
    () => {
      for (const { points, role, tone: own } of shapeOf(id).faces) {
        const material = as[role] ?? role
        const face = points.map(([x, y, z]): Point => [x * sx, y * sy, z * sz])
        kit.of(material).face(face, own * tone * (GAIN[material] ?? 1))
      }
    },
  )
}
