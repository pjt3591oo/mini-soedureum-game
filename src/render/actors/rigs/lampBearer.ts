// 등지기(02의 9.9절, 04의 10.8절). 높은 모자를 쓴 키 큰 몸이 장대 끝에 거리의 등을 매달고 느리게 걷는다.
// 등은 늘 아래로 처져 걸음마다 흔들린다. 등이 깨지면 빈 장대만 남는다.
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
  hipHalf: 0.11,
  thigh: 0.55,
  shin: 0.55,
  spineAt: 0.1,
  chestAt: 0.16,
  neck: [0.06, 0.58],
  shoulder: [0, 0.42, 0.23],
  upperArm: 0.42,
  lowerArm: 0.44,
  grip: 0.02,
  hangAt: 1.53,
  toolFree: false,
}
const PARTS: RigPart[] = [
  part('bearerCoat', 'chest', 'none', true),
  part('bearerHat', 'head', 'none', true),
  part('lampPole', 'tool', 'none', true),
  part('bearerLamp', 'hang', 'none', true, { at: [0.2, 0, 0] }),
  ...joints({
    arm: [
      [1, 0.42],
      [0.9, 0.44],
    ],
    leg: [
      [0.95, 0.55],
      [0.85, 0.55],
    ],
    foot: 0.9,
  }),
]
const STAND = pose(null, {
  hips: [0, 1.12, 0, 0.1, 0.12, 0],
  spine: [0, 0.06, 0],
  chest: [0, 0.1, 0],
  head: [-0.1, -0.16, 0],
  handR: [0.42, 1.36, 0.26],
  elbowR: [-0.7, -0.5, 0.6],
  handL: [0.52, 1.66, 0.06],
  elbowL: [-0.3, -0.6, -0.8],
  footR: [-0.12, ANKLE, 0.16, 0.4],
  footL: [0.14, ANKLE, -0.13, -0.1],
  tool: [0, 0, 0, 0, 0.42, 0],
})
/** 등을 뒤로 젖혀 추처럼 당긴다 */
const HOIST = pose(STAND, {
  hips: [-0.2, 1.08, 0, 0.3, -0.14, 0],
  chest: [0.2, -0.12, 0],
  head: [-0.4, 0.1, 0],
  handR: [0.02, 1.72, 0.3],
  handL: [0.16, 2.0, 0.06],
  elbowL: [0.2, -0.3, -1],
  footR: [-0.46, ANKLE, 0.2, 0.6],
  tool: [0, 0, 0, 0, -0.5, 0],
  hang: [-0.5, 0],
})
const SMASH = pose(STAND, {
  hips: [0.26, 0.94, 0, -0.2, 0.42, 0],
  chest: [-0.2, 0.24, 0],
  head: [0.3, -0.5, 0],
  handR: [0.66, 1.02, 0.2],
  handL: [0.84, 1.2, 0.0],
  footR: [-0.5, ANKLE, 0.2, 0.5],
  footL: [0.56, ANKLE, -0.14, -0.1],
  tool: [0, 0, 0, 0, 1.24, 0],
  hang: [0.7, 0],
})
const STAGGER = pose(STAND, {
  hips: [-0.2, 1.06, 0, 0.2, -0.26, 0.12],
  chest: [0.2, -0.2, 0.12],
  head: [0.2, -0.3, 0.25],
  handL: [0.3, 1.5, -0.5],
  footR: [-0.4, ANKLE, 0.16, 0.4],
  tool: [0, 0, 0, 0.4, -0.1, 0],
  hang: [-0.4, 0.4],
})
const SWING = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.62, pose: HOIST, ease: 'soft' },
  { at: 0.88, pose: HOIST, ease: 'even' },
  { at: 1, pose: SMASH, ease: 'in' },
  { at: 2.2, pose: SMASH, ease: 'even' },
  { at: 3, pose: STAND, ease: 'soft' },
])
const GAIT: Gait = { stance: 0.62, lift: 0.1, drag: 1, mid: 0 }

export const lampBearer: Visual = {
  height: 2.5,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.35,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const flicker = 0.9 + 0.06 * breath(act.clock, 0.83) + 0.04 * breath(act.clock, 0.31)
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(SWING, attack.tick, attack.stages, 1, out)
      out[HEAT] = 1
      return
    }
    if (reel(act, STAGGER, STAND, out)) {
      out[HEAT] = flicker
      return
    }
    out.set(STAND)
    out[HEAT] = flicker
    if (!isMoving(act)) {
      out[POSE_AT.chest + 1] += 0.03 * breath(act.clock, 3.7)
      out[POSE_AT.hang] += 0.12 * breath(act.clock, 2.9)
      out[POSE_AT.hang + 1] += 0.09 * breath(act.clock, 3.7)
      out[POSE_AT.head] += 0.3 * breath(act.clock, 5.9) ** 3
      return
    }
    // 외투 자락 밑으로 발이 짧게 끌리고 등이 한 박자 늦게 흔들린다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.025 * Math.cos(2 * turn) - 0.025
    out[POSE_AT.hips + 5] += 0.045 * Math.sin(turn)
    out[POSE_AT.tool + 4] += 0.05 * Math.sin(2 * turn)
    out[POSE_AT.hang] += 0.26 * Math.sin(2 * turn - 1.1)
    out[POSE_AT.hang + 1] += 0.16 * Math.sin(turn - 0.8)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
