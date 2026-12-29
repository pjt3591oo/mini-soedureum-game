// 카메라가 지금 보는 자리. 장비 화면이 내 몸의 부위를 창에서 찾을 때 읽는다. lootTags.tsx가 프레임마다 적는다.
import { signal } from '@preact/signals'
import type { Vec2 } from '../shared/types.ts'
import { CAMERA } from './bridge.ts'

export interface CameraNow {
  readonly x: number
  readonly z: number
  readonly distance: number
}
export const cameraNow = signal<CameraNow>({ x: 0, z: 0, distance: CAMERA.distance })

/** 이보다 덜 움직였으면 적지 않는다(m). 읽는 화면을 프레임마다 다시 그리지 않는다 */
const STILL = 0.02

export function noteCamera(focus: Readonly<Vec2>, distance: number): void {
  const old = cameraNow.peek()
  const moved = Math.hypot(focus.x - old.x, focus.z - old.z)
  if (moved > STILL || old.distance !== distance) {
    cameraNow.value = { x: focus.x, z: focus.z, distance }
  }
}
