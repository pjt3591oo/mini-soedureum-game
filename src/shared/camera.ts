// 카메라의 숫자(04의 4.1절). 그리는 쪽(render), 조준(app), 화면 밖 표시(ui)가 같은 값을 읽는다.
// sim은 카메라를 모른다. '화면 밖'은 01의 4.6절에 고정된 직사각형이다.

/** 세로 시야각과, 땅을 내려다보는 각(°) */
export const CAMERA_FOV = 30
export const CAMERA_PITCH = 46

/** 주시점까지의 거리(m). 설정에서 고른다 */
export const CAMERA_DISTANCES = [20, 24, 28, 32] as const
export type CameraDistance = (typeof CAMERA_DISTANCES)[number]
export const CAMERA_DISTANCE: CameraDistance = 20
