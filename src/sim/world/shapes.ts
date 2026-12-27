// 판정 도형과 몸(원)의 겹침. 예고, 휘두름, 폭발, 장판이 모두 이 함수로 판정한다.
import { angleDelta, toRadians } from '../../shared/math.ts'
import type { Shape } from '../../shared/types.ts'

/** (x, z)에 놓여 `facing`을 보는 도형이 (bodyX, bodyZ)의 반경 `radius`인 몸과 겹치는가 */
export function overlapsShape(
  shape: Readonly<Shape>,
  x: number,
  z: number,
  facing: number,
  bodyX: number,
  bodyZ: number,
  radius: number,
): boolean {
  const dx = bodyX - x
  const dz = bodyZ - z
  const away = Math.hypot(dx, dz)
  switch (shape.kind) {
    case 'circle':
      return away <= shape.radius + radius
    case 'sector': {
      if (away > shape.radius + radius) return false
      if (away <= radius) return true
      const half = toRadians(shape.degrees) / 2
      const turn = Math.abs(angleDelta(facing, Math.atan2(dz, dx)))
      if (turn <= half) return true
      // 가까운 쪽 옆면(선분)까지의 거리
      const out = turn - half
      if (out >= Math.PI / 2) return false
      const along = away * Math.cos(out)
      return along <= shape.radius
        ? away * Math.sin(out) <= radius
        : Math.hypot(along - shape.radius, away * Math.sin(out)) <= radius
    }
    case 'lane': {
      const along = dx * Math.cos(facing) + dz * Math.sin(facing)
      const across = dz * Math.cos(facing) - dx * Math.sin(facing)
      const gapX = Math.max(-along, along - shape.length, 0)
      const gapZ = Math.max(Math.abs(across) - shape.width / 2, 0)
      return Math.hypot(gapX, gapZ) <= radius
    }
  }
}

/** 도형을 놓은 자리에서 가장 먼 곳까지의 거리 */
export const shapeReach = (shape: Readonly<Shape>): number =>
  shape.kind === 'lane' ? Math.hypot(shape.length, shape.width / 2) : shape.radius
