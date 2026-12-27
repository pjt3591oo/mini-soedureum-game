import type { SimWorld } from './world.ts'

/** 가장자리를 뺀 범위로 좌표 하나를 되돌린다. 월드가 정사각형이라 x와 z에 함께 쓴다 */
export function clampToWalkable({ def }: SimWorld, value: number): number {
  return Math.min(Math.max(value, def.edgeBand), def.size - def.edgeBand)
}
