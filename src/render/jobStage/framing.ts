// 직업 고르기의 구도: 네 사람의 자리와, 글이 덮는 몫을 뺀 나머지에 발과 머리가 들게 하는 화각.
// 카메라는 기울이지 않고 렌즈만 민다. 낮은 눈높이에서도 벽과 종이 곧게 선다.
import type { PerspectiveCamera } from 'three'
import type { JobSpot } from '../../shared/jobStage.ts'
import type { JobId } from '../../shared/jobs.ts'

export interface Place {
  x: number
  z: number
  /** 몸이 보는 쪽(라디안). 카메라 쪽은 π/2다 */
  facing: number
}
/** 어둠 속의 자리와 불빛 앞의 자리. 뒤로 갈수록 오른쪽인 비스듬한 한 줄이다 */
export const PLACES: Readonly<Record<JobId, { rest: Place; out: Place }>> = {
  'job.quencher': {
    rest: { x: -2.2, z: 0.2, facing: 1.2 },
    out: { x: -1.75, z: 1.1, facing: 1.22 },
  },
  'job.bellows': {
    rest: { x: -0.8, z: -0.05, facing: 1.35 },
    out: { x: -0.6, z: 1.1, facing: 1.3 },
  },
  'job.chain': {
    rest: { x: 0.72, z: -0.25, facing: 1.8 },
    out: { x: 0.6, z: 1.1, facing: 1.75 },
  },
  'job.edge': {
    rest: { x: 2.15, z: -0.4, facing: 1.95 },
    out: { x: 1.8, z: 1.1, facing: 1.9 },
  },
}

/** 화각을 재는 평면. 고른 사람이 서는 z다 */
const FRONT = 1.1
const DISTANCE = 7.4
const EYE = 0.92
/** 두건 끝까지의 키(m)와 화면 높이에서 차지할 몫 */
export const TALL = 1.86
const SHARE = 0.53
/** 머리 위에 제목이 설 자리까지 본 높이 */
const ROOM = 2.3
/** 양 끝의 사람이 무기까지 드는 너비 */
const WIDE = 6.5
/** 발과 글 사이. 쇳물이 지난다 */
const GAP = 0.055

/** 평면 위에서 화면에 담는 네모(m) */
export interface Framing {
  width: number
  height: number
  /** 화면 아래에서 발까지의 몫 */
  feet: number
  /** 카메라의 x와 화면 가운데의 x */
  eye: number
  middle: number
}

export function frameFor(aspect: number, reserved: number, lookX: number): Framing {
  const feet = Math.min(Math.max(reserved, 0.1), 0.5) + GAP
  const height = Math.max(TALL / SHARE, ROOM / (1 - feet), WIDE / aspect)
  return { width: height * aspect, height, feet, eye: lookX * 0.3, middle: lookX * 0.1 }
}

export function applyFraming(camera: PerspectiveCamera, framing: Framing): void {
  const { width, height, feet, eye, middle } = framing
  camera.position.set(eye, EYE, FRONT + DISTANCE)
  camera.rotation.set(0, 0, 0)
  camera.updateMatrixWorld()
  const scale = camera.near / DISTANCE
  const bottom = -feet * height - EYE
  camera.projectionMatrix.makePerspective(
    (middle - eye - width / 2) * scale,
    (middle - eye + width / 2) * scale,
    (bottom + height) * scale,
    bottom * scale,
    camera.near,
    camera.far,
  )
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}

/** 서 있는 사람이 화면에서 차지하는 자리 */
export function spotOf(framing: Framing, x: number, z: number, out: JobSpot): void {
  const { width, height, feet, eye, middle } = framing
  const near = DISTANCE / (DISTANCE + FRONT - z)
  const down = (y: number) => 1 - feet - ((y - EYE) * near + EYE) / height
  out.x = 0.5 + ((x - eye) * near + eye - middle) / width
  out.top = down(TALL)
  out.bottom = down(0)
  out.half = (0.52 * near) / width
}
