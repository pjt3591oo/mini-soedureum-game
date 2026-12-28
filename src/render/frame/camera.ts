// 카메라의 숫자(05의 4.3절, 04의 4.1절). 엔진을 쓰지 않는다.
import { CAMERA_FOV, CAMERA_PITCH } from '../../shared/camera.ts'
import { toRadians } from '../../shared/math.ts'

export const FOV_DEGREES = CAMERA_FOV
export const NEAR = 5
export const FAR = 60

const PITCH = toRadians(CAMERA_PITCH)
/** 주시점에서 카메라로 가는 단위 벡터. 남서쪽 하늘 */
export const TO_CAMERA = [
  -Math.cos(PITCH) * Math.SQRT1_2,
  Math.sin(PITCH),
  Math.cos(PITCH) * Math.SQRT1_2,
] as const

/** 화면 오른쪽(남동)과, 화면 위쪽(카메라 좌표의 위) */
const RIGHT = [Math.SQRT1_2, 0, Math.SQRT1_2] as const
const UP = [
  TO_CAMERA[1] * RIGHT[2] - TO_CAMERA[2] * RIGHT[1],
  TO_CAMERA[2] * RIGHT[0] - TO_CAMERA[0] * RIGHT[2],
  TO_CAMERA[0] * RIGHT[1] - TO_CAMERA[1] * RIGHT[0],
] as const

/** 주시점에서 (dx, dy, dz) 떨어진 점의 화면 좌표(px). 왼쪽 위가 (0, 0)이다 */
export function projectToScreen(
  dx: number,
  dy: number,
  dz: number,
  distance: number,
  width: number,
  height: number,
): { x: number; y: number } {
  const along = (axis: readonly [number, number, number]) =>
    dx * axis[0] + dy * axis[1] + dz * axis[2]
  const depth = distance - along(TO_CAMERA)
  const focal = height / 2 / Math.tan((FOV_DEGREES * Math.PI) / 360)
  return {
    x: width / 2 + (focal * along(RIGHT)) / depth,
    y: height / 2 - (focal * along(UP)) / depth,
  }
}
