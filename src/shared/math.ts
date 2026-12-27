// 순수 함수. 각도는 라디안이고 +x(동)가 0, +z(남) 쪽으로 커진다(01의 4.1절).
import type { Vec2 } from './types.ts'

export const TAU = 2 * Math.PI

export const clamp = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), high)

export const toRadians = (degrees: number) => (degrees * Math.PI) / 180

/** `from`에서 `to`로 도는 짧은 쪽의 각. −π~π */
export const angleDelta = (from: number, to: number) => {
  const turn = to - from
  return turn - TAU * Math.round(turn / TAU)
}

/** 짧은 쪽으로 `most`까지만 돈 각 */
export const turnToward = (from: number, to: number, most: number) =>
  from + clamp(angleDelta(from, to), -most, most)

export const distance = (a: Readonly<Vec2>, b: Readonly<Vec2>) => Math.hypot(b.x - a.x, b.z - a.z)

/** `from`에서 `to`를 보는 방위각 */
export const angleTo = (from: Readonly<Vec2>, to: Readonly<Vec2>) =>
  Math.atan2(to.z - from.z, to.x - from.x)
