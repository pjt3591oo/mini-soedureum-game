// 성에다리(02의 9.8절, 04의 10.7절). 언 다리 여섯이 작은 몸통을 2 m 넘게 들고 있다. 위에서는 여섯 갈래의 가는 줄이다.
// 다리는 뒤에서 앞으로 물결처럼 차례로 딛는다. 앞다리 둘을 높이 들었다가 띠의 끝에 내리꽂는다.
// 앞다리는 팔, 뒷다리는 다리의 뼈이고 가운데 다리는 남는 뼈에 다시 푼다. 발끝의 자리가 곧 손발의 자리다.
import {
  type Act,
  breath,
  footAt,
  type Gait,
  POSE_AT,
  type Pose,
  sampleTrack,
  TAU,
  track,
} from '../motion.ts'
import { BONE_INDEX, BONE_STRIDE, type Frame3, pose, solveLimb } from '../skeleton.ts'
import { isMoving, reel } from './region.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

const [UPPER, LOWER] = [1.2, 1.62]
/** 가운데 두 다리의 발끝 */
export const MID = [POSE_AT.tool, POSE_AT.tool + 3] as const
const end = new Float32Array(3)

const FRAME: Frame3 = {
  hipHalf: 0.13,
  thigh: UPPER,
  shin: LOWER,
  spineAt: 0,
  chestAt: 0,
  neck: [0.3, 0],
  shoulder: [0.2, 0, 0.13],
  upperArm: UPPER,
  lowerArm: LOWER,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle(p, bones) {
    const { chest, hang, tail, footR, footL } = BONE_INDEX
    const c = chest * BONE_STRIDE
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1
      const at = MID[i]
      solveLimb(
        ...([bones, i ? footR : hang, i ? footL : tail] as const),
        bones[c + 9] + 0.03 * bones[c] + 0.17 * side * bones[c + 6],
        bones[c + 10] + 0.03 * bones[c + 1] + 0.17 * side * bones[c + 7],
        bones[c + 11] + 0.03 * bones[c + 2] + 0.17 * side * bones[c + 8],
        ...([p[at], p[at + 1], p[at + 2]] as const),
        ...([0, 0.5, side] as const),
        ...([UPPER, LOWER, true, end] as const),
      )
    }
  },
}
/** 팔의 뼈는 굽는 쪽을 등진다 */
const ELBOW = turned(Math.PI)
const leg = (upper: RigPart['bone'], lower: RigPart['bone'], wide: number, isArm = false) => {
  const rest = isArm ? { basis: ELBOW } : {}
  return [
    part('stiltThigh', upper, 'none', true, { scale: [wide, UPPER, wide], ...rest }),
    part('stiltShin', lower, 'none', true, { scale: [wide, LOWER, wide], ...rest }),
  ]
}
const PARTS: RigPart[] = [
  part('stiltBody', 'chest', 'none', true),
  ...leg('upperArmR', 'lowerArmR', 1.15, true),
  ...leg('upperArmL', 'lowerArmL', 1.15, true),
  ...leg('hang', 'tail', 1),
  ...leg('footR', 'footL', 1),
  ...leg('thighR', 'shinR', 1.05),
  ...leg('thighL', 'shinL', 1.05),
]
const GROUND = 0.015
const STAND = pose(null, {
  hips: [0, 2.06, 0, 0, 0.04, 0],
  handR: [0.92, GROUND, 0.62],
  elbowR: [0.6, 0.7, 0.6],
  handL: [0.92, GROUND, -0.62],
  elbowL: [0.6, 0.7, -0.6],
  tool: [0.02, GROUND, 1.02, -0.04, GROUND, -1.02],
  footR: [-0.86, GROUND, 0.66, 2.45],
  footL: [-0.82, GROUND, -0.7, -2.45],
})
/** 앞다리 둘을 머리 위로 세우고 몸을 뒤로 젖혔다 */
const REAR = pose(STAND, {
  hips: [-0.34, 1.98, 0, 0, -0.42, 0],
  handR: [1.16, 3.0, 0.42],
  elbowR: [-0.5, 1, 0.5],
  handL: [1.0, 3.14, -0.38],
  elbowL: [-0.5, 1, -0.5],
})
const STAB = pose(STAND, {
  hips: [0.66, 1.6, 0, 0, 0.42, 0],
  handR: [2.86, GROUND, 0.2],
  elbowR: [0.3, 1, 0.35],
  handL: [2.6, GROUND, -0.2],
  elbowL: [0.3, 1, -0.35],
})
/** 꽂힌 다리에 몸이 끌려 내려앉았다 */
const SAG = pose(STAB, { hips: [0.8, 1.44, 0.03, 0.06, 0.34, 0.1] })
const TUG = pose(STAB, {
  hips: [0.24, 1.86, 0, -0.08, -0.12, -0.06],
  handR: [2.62, 0.16, 0.24],
})
const STAGGER = pose(STAND, {
  hips: [-0.26, 1.86, 0.1, 0.3, -0.4, 0.34],
  handR: [0.9, 0.7, 0.9],
  tool: [0.02, 0.42, 1.24, -0.04, GROUND, -1.02],
})
const STABBING = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.5, pose: REAR, ease: 'soft' },
    { at: 0.86, pose: REAR, ease: 'even' },
    { at: 1, pose: STAB, ease: 'in' },
    { at: 1.8, pose: SAG, ease: 'out' },
    { at: 2.25, pose: SAG, ease: 'even' },
    { at: 2.55, pose: TUG, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const GAIT: Gait = { stance: 0.68, lift: 0.36, drag: 1, mid: 0 }
/** 발마다의 자리와 걸음의 차례. 한쪽은 뒤에서 앞으로 물결치고 반대쪽은 반 바퀴 늦다 */
const LEGS = [
  [POSE_AT.footR, 0],
  [MID[0], 0.3],
  [POSE_AT.handR, 0.6],
  [POSE_AT.footL, 0.5],
  [MID[1], 0.8],
  [POSE_AT.handL, 0.1],
] as const

/** 자세에 적힌 발의 자리를 가운데로 한 걸음. 다리가 넷이 넘는 몸이 쓴다 */
export function tread(
  out: Pose,
  at: number,
  act: Act,
  shift: number,
  gait: Gait,
  ground: number,
): void {
  const { along, up } = footAt(act.phase + shift, act.cycle, gait)
  out[at] += along * act.dirX
  out[at + 1] = ground + up
  out[at + 2] += along * act.dirZ
}

export const rimeStilt: Visual = {
  height: 2.3,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.5,
  pose(act: Act, out: Pose) {
    const { clock } = act
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(STABBING, attack.tick, attack.stages, 0.5, out)
      const { windup } = attack.stages
      const share = attack.tick / windup
      // 든 두 다리가 갈수록 벌벌 떤다
      if (share < 0.86) {
        out[POSE_AT.handR] += 0.07 * share * Math.sin(attack.tick * 0.9)
        out[POSE_AT.handL] -= 0.07 * share * Math.sin(attack.tick * 1.1)
      }
      return
    }
    if (reel(act, STAGGER, STAND, out)) return
    out.set(STAND)
    // 가는 다리 위에서 몸이 낭창거린다
    out[POSE_AT.hips + 1] += 0.04 * breath(clock, 2.9)
    out[POSE_AT.hips + 5] += 0.035 * breath(clock, 3.7)
    if (!isMoving(act)) {
      // 앞다리 하나로 언 땅을 두드려 본다
      const tap = Math.max(breath(clock, 4.7), 0) ** 6
      out[POSE_AT.handL + 1] += 0.3 * tap * Math.abs(Math.sin(clock * 9))
      out[POSE_AT.handL] += 0.18 * tap
      out[POSE_AT.hips + 4] += 0.06 * tap
      return
    }
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.05 * Math.sin(2 * turn)
    out[POSE_AT.hips + 2] += 0.07 * Math.sin(turn)
    out[POSE_AT.hips + 3] += 0.08 * Math.sin(turn - 0.7)
    out[POSE_AT.hips + 4] += 0.07 + 0.04 * Math.sin(2 * turn - 1)
    out[POSE_AT.hips + 5] += 0.07 * Math.sin(turn - 0.4)
    for (let i = 0; i < LEGS.length; i++) {
      tread(out, LEGS[i][0], act, LEGS[i][1], GAIT, GROUND)
    }
  },
}
