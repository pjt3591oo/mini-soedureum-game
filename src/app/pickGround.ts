// 화면의 점을 땅으로 옮긴다(06의 14.2절). 흔들기 전 카메라로 구해 화면이 흔들려도 조준은 떨리지 않는다.
// 각도는 render/frame/camera.ts와 함께 shared/camera.ts에서 읽는다. pickGround.test.ts가 두 식이 서로 역인지 본다.
import { CAMERA_FOV, CAMERA_PITCH } from '../shared/camera.ts'
import { toRadians } from '../shared/math.ts'
import type { Vec2 } from '../shared/types.ts'

const HALF_FOV_TAN = Math.tan(toRadians(CAMERA_FOV / 2))
const PITCH = toRadians(CAMERA_PITCH)
const SIN = Math.sin(PITCH)
const COS = Math.cos(PITCH)

export interface CameraPose {
  /** 카메라가 보는 땅의 점 */
  x: number
  z: number
  /** 주시점까지의 거리(m) */
  distance: number
}

/** 화면 좌표(CSS px)가 가리키는, 주시점과 같은 높이의 땅 */
export function pickGround(
  { x, z, distance }: Readonly<CameraPose>,
  screenX: number,
  screenY: number,
  width: number,
  height: number,
): Vec2 {
  const across = ((2 * screenX - width) / height) * HALF_FOV_TAN
  const up = ((height - 2 * screenY) / height) * HALF_FOV_TAN
  // 시선은 화면 위쪽 끝에서도 아래를 본다. 그래서 늘 땅과 만난다
  const reach = (distance * SIN) / (SIN - COS * up)
  const right = across * reach
  // 화면 위(북동)로 나아간 거리. 카메라는 주시점에서 남서쪽으로 cos만큼 물러나 있다
  const forward = reach * (COS + SIN * up) - distance * COS
  return {
    x: x + (right + forward) * Math.SQRT1_2,
    z: z + (right - forward) * Math.SQRT1_2,
  }
}
