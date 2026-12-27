// 도가니쥐(02의 9.9절, 04의 10.8절). 정강이 높이의 낮은 네발이 깨진 도가니를 지고 떼로 달린다.
// 위에서는 속이 벌건 고리 열둘이 흐르는 것으로 보인다. 물기 전에는 엉덩이를 들어 도가니를 앞으로 쏟을 듯 기울인다.
import {
  type Act,
  ANKLE,
  breath,
  type Gait,
  POSE_AT,
  type Pose,
  sampleTrack,
  step,
  TAU,
  track,
} from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, joints, reel } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.15,
  shin: 0.15,
  spineAt: 0,
  chestAt: 0,
  neck: [0.3, 0.02],
  shoulder: [0.2, -0.02, 0.1],
  upperArm: 0.14,
  lowerArm: 0.15,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
const PARTS: RigPart[] = [
  part('ratBody', 'chest', 'none', true),
  part('ratHead', 'head', 'none', true),
  part('ratTail', 'drape', 'none', false, { at: [-0.3, 0.02, 0] }),
  ...joints({
    arm: [
      [0.55, 0.14],
      [0.42, 0.15],
    ],
    leg: [
      [0.75, 0.15],
      [0.45, 0.15],
    ],
  }),
]
const PAW = 0.03
const SCURRY = pose(null, {
  hips: [0, 0.27, 0, 0, 0.04, 0],
  handR: [0.26, PAW, 0.14],
  elbowR: [-1, 0.2, 0.2],
  handL: [0.26, PAW, -0.14],
  elbowL: [-1, 0.2, -0.2],
  footR: [-0.14, ANKLE - 0.05, 0.16, 0.2],
  footL: [-0.14, ANKLE - 0.05, -0.16, -0.2],
})
const COIL = pose(SCURRY, {
  hips: [-0.1, 0.24, 0, 0, 0.3, 0],
  head: [0, -0.4, 0],
  handR: [0.2, PAW, 0.2],
  handL: [0.2, PAW, -0.2],
  drape: [-0.7, 0],
})
const LEAP = pose(SCURRY, {
  hips: [0.2, 0.36, 0, 0, -0.16, 0],
  head: [0, -0.3, 0],
  handR: [0.62, 0.3, 0.1],
  handL: [0.62, 0.3, -0.1],
  footR: [-0.26, 0.2, 0.12, 0],
  footL: [-0.26, 0.2, -0.12, 0],
  drape: [0.5, 0],
})
const STAGGER = pose(SCURRY, {
  hips: [-0.12, 0.3, 0, 0.3, -0.5, 0.4],
  head: [0.3, 0.4, 0.3],
  handR: [0.2, 0.3, 0.24],
  handL: [0.24, 0.2, -0.22],
})
const BITE = track(
  [
    { at: 0, pose: SCURRY, ease: 'even' },
    { at: 0.6, pose: COIL, ease: 'soft' },
    { at: 0.86, pose: COIL, ease: 'even' },
    { at: 1, pose: LEAP, ease: 'in' },
    { at: 2, pose: LEAP, ease: 'even' },
    { at: 3, pose: SCURRY, ease: 'soft' },
  ],
  true,
)
const FORE: Gait = { stance: 0.38, lift: 0.1, drag: 1, mid: 0.24 }
const HIND: Gait = { ...FORE, mid: -0.12 }

export const crucibleRat: Visual = {
  height: 0.6,
  frame: FRAME,
  parts: PARTS,
  cycle: (speed) => (speed > 2.6 ? 0.9 : 0.55),
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(BITE, attack.tick, attack.stages, 0.3, out)
      out[HEAT] = 0.8 + 0.2 * Math.min(attack.tick / attack.stages.windup, 1)
      return
    }
    if (reel(act, STAGGER, SCURRY, out)) {
      out[HEAT] = 0.7
      return
    }
    out.set(SCURRY)
    out[HEAT] = 0.76 + 0.08 * breath(act.clock, 0.9)
    if (!isMoving(act)) {
      // 코를 쳐들고 두리번거린다
      out[POSE_AT.head] = 0.5 * breath(act.clock, 1.9) ** 3
      out[POSE_AT.head + 1] = -0.2 + 0.1 * breath(act.clock, 0.4)
      out[POSE_AT.drape + 1] = 0.4 * breath(act.clock, 1.3)
      return
    }
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.035 * Math.sin(turn)
    out[POSE_AT.hips + 4] += 0.16 * Math.sin(turn + 0.6)
    out[POSE_AT.hips + 5] += 0.06 * Math.sin(turn * 0.5)
    out[POSE_AT.drape] += 0.2 * Math.sin(turn - 1.2)
    out[POSE_AT.drape + 1] += 0.3 * Math.sin(turn * 0.5)
    step(out, POSE_AT.handR, act, 0, FORE, PAW)
    step(out, POSE_AT.handL, act, 0.14, FORE, PAW)
    step(out, POSE_AT.footR, act, 0.5, HIND, ANKLE - 0.05)
    step(out, POSE_AT.footL, act, 0.64, HIND, ANKLE - 0.05)
  },
}
