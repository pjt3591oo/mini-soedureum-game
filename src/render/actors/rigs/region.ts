// 지역의 새 적 열 종이 함께 쓰는 것(04의 10.7절): 한 마디를 늘여 만드는 팔다리, 몸의 색, 맞은 자세, 뼈를 다시 놓는 도구
import { type Act, clamp01, mixPose, POSE_AT, type Pose, smooth } from '../motion.ts'
import { BONE_INDEX, BONE_STRIDE, type Bone } from '../skeleton.ts'
import { part, type RigPart, turned } from './visual.ts'

/** 불씨가 달아오른 정도를 적는 칸 */
export const HEAT = POSE_AT.chain + 1
export const heatOf = (pose: Pose): number => pose[HEAT]

/** 팔다리가 없는 몸의 남는 뼈. 굽는 쪽이 비면 축이 서지 않는다 */
export const LIMBLESS = {
  ...{ handR: [0, 1, 0.2], elbowR: [1, 0, 0], footR: [0, 1, 0.2, 0] },
  ...{ handL: [0, 1, -0.2], elbowL: [1, 0, 0], footL: [0, 1, -0.2, 0] },
} as const

type Joint = readonly [wide: number, long: number]
/** 팔다리의 네 벌(build/foeLimbs.ts): 헝겊을 감은 것, 쇠판을 댄 것, 짐승의 것, 굳은 덩이 */
export type LimbKind = 'rag' | 'iron' | 'beast' | 'lump'
/** 팔꿈치의 뼈는 뒤를 본다 */
const ELBOW = turned(Math.PI)
/** 팔다리 여덟 마디와 두 발. 같은 벌끼리는 떼가 섞여도 한 번에 그린다 */
export function joints(sizes: {
  arm?: readonly [upper: Joint, lower: Joint]
  leg?: readonly [thigh: Joint, shin: Joint]
  fist?: number
  foot?: number
  /** 팔이 다리와 같은 색이다 */
  lowerArms?: boolean
  kind?: LimbKind
  /** 팔만 다른 벌이다 */
  armKind?: LimbKind
}): RigPart[] {
  const { arm, leg, fist, foot, lowerArms = false, kind = 'rag', armKind = kind } = sizes
  const bar = (bone: Bone, [wide, long]: Joint, isArm: boolean, half: 'Upper' | 'Lower'): RigPart =>
    part(`${isArm ? armKind : kind}${half}`, bone, isArm && !lowerArms ? 'upper' : 'lower', isArm, {
      scale: [wide, long, wide],
      ...(isArm && half === 'Lower' ? { basis: ELBOW } : {}),
    })
  return (['R', 'L'] as const).flatMap((side) => [
    ...(arm
      ? [
          bar(`upperArm${side}`, arm[0], true, 'Upper'),
          bar(`lowerArm${side}`, arm[1], true, 'Lower'),
        ]
      : []),
    ...(fist
      ? [part(`${armKind}Fist`, `hand${side}`, 'upper', true, { scale: [fist, fist, fist] })]
      : []),
    ...(leg
      ? [bar(`thigh${side}`, leg[0], false, 'Upper'), bar(`shin${side}`, leg[1], false, 'Lower')]
      : []),
    ...(foot
      ? [
          part(`${kind}Foot`, `shin${side}`, 'lower', false, {
            ...{ at: [0, leg ? -leg[1][1] : 0, 0] as const, scale: [foot, 0.8, foot] as const },
          }),
        ]
      : []),
  ])
}

/** 맞은 자세면 쓰고 true를 돌려준다 */
export function reel({ motion, tick, ticks }: Act, hurt: Pose, rest: Pose, out: Pose): boolean {
  if (motion !== 'stagger' && motion !== 'groggy') return false
  mixPose(hurt, rest, 0.85 * smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
  return true
}
export const isMoving = ({ motion }: Act): boolean => motion === 'walk' || motion === 'run'

/** `from`의 뼈를 제 앞축(0)이나 위축(1)으로 돌려 `to`에 쓴다. 자리는 그대로다 */
export function spin(bones: Float32Array, from: Bone, to: Bone, axis: 0 | 1, angle: number): void {
  const [f, t] = [BONE_INDEX[from] * BONE_STRIDE, BONE_INDEX[to] * BONE_STRIDE]
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  const [keep, a, b] = axis === 0 ? [0, 3, 6] : [3, 6, 0]
  for (let k = 0; k < 3; k++) {
    const [u, v] = [bones[f + a + k], bones[f + b + k]]
    bones[t + keep + k] = bones[f + keep + k]
    bones[t + a + k] = u * c + v * s
    bones[t + b + k] = v * c - u * s
    bones[t + 9 + k] = bones[f + 9 + k]
  }
}
