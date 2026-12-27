// 장작꾼(02의 9.8절, 04의 10.7절). 등에 가로로 쌓은 장작이 어깨보다 넓다. 위에서는 밝은 줄무늬 네모다.
// 예고가 끝나기 34틱 전에 장작이 손을 떠나고, 거두는 동안 등에서 새것을 뽑는다.
import { LOG_FLIGHT_TICKS } from '../../../data/regionFoes.ts'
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
  hipHalf: 0.16,
  thigh: 0.34,
  shin: 0.34,
  spineAt: 0.08,
  chestAt: 0.12,
  neck: [0.12, 0.5],
  shoulder: [0.02, 0.4, 0.42],
  upperArm: 0.34,
  lowerArm: 0.34,
  grip: -0.08,
  hangAt: 0,
  toolFree: false,
}
const PARTS: RigPart[] = [
  part('loggerBody', 'chest', 'none', true),
  part('logPack', 'chest', 'none', true, { at: [-0.26, -0.02, 0] }),
  part('logHeld', 'tool', 'none', true),
  ...joints({
    arm: [
      [1.5, 0.34],
      [1.45, 0.34],
    ],
    leg: [
      [1.6, 0.34],
      [1.45, 0.34],
    ],
    foot: 1.15,
  }),
]
const STAND = pose(null, {
  hips: [0.02, 0.72, 0, 0, 0.22, 0],
  spine: [0, 0.12, 0],
  chest: [0, 0.12, 0],
  handR: [0.44, 0.82, 0.36],
  elbowR: [-0.5, -0.4, 0.9],
  handL: [0.34, 0.7, -0.46],
  elbowL: [-0.6, 0.1, -0.8],
  footR: [-0.02, ANKLE, 0.24, 0.35],
  footL: [0.04, ANKLE, -0.24, -0.35],
})
const HEAVE = pose(STAND, {
  hips: [-0.2, 0.68, 0, 0.5, -0.2, 0],
  chest: [0.4, -0.12, 0],
  head: [-0.7, 0, 0],
  handR: [-0.34, 1.7, 0.5],
  elbowR: [-0.4, 0.2, 1],
  handL: [0.5, 1.2, -0.3],
  footR: [-0.36, ANKLE, 0.26, 0.6],
  footL: [0.3, ANKLE, -0.24, -0.1],
  tool: [0, 0, 0, 0.4, 0, 0],
})
const HURL = pose(STAND, {
  hips: [0.18, 0.66, 0, -0.4, 0.46, 0],
  chest: [-0.4, 0.26, 0],
  handR: [0.84, 1.06, 0.0],
  elbowR: [-0.1, 0.3, 1],
  handL: [-0.2, 0.8, -0.6],
  footR: [-0.4, ANKLE, 0.24, 0.5],
  footL: [0.42, ANKLE, -0.24, -0.1],
})
/** 어깨 너머로 새 장작을 잡았다 */
const DRAW = pose(STAND, {
  chest: [0.2, 0.0, 0.1],
  handR: [-0.24, 1.5, 0.52],
  elbowR: [0.2, 0.4, 1],
})
const STAGGER = pose(STAND, {
  hips: [-0.18, 0.7, 0, 0.2, -0.22, 0.12],
  chest: [0.2, -0.2, 0.14],
  handR: [0.3, 1.3, 0.7],
  handL: [0.3, 1.2, -0.66],
})
/** 70틱 예고 가운데 손을 떠나는 때 */
const RELEASE = (70 - LOG_FLIGHT_TICKS) / 70
const TOSS = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.3, pose: HEAVE, ease: 'soft' },
  { at: RELEASE - 0.1, pose: HEAVE, ease: 'even' },
  { at: RELEASE, pose: HURL, ease: 'in' },
  { at: 1.4, pose: HURL, ease: 'even' },
  { at: 2.3, pose: DRAW, ease: 'soft' },
  { at: 2.5, pose: DRAW, ease: 'even' },
  { at: 3, pose: STAND, ease: 'soft' },
])
const GAIT: Gait = { stance: 0.6, lift: 0.1, drag: 1, mid: 0 }
/** 손을 떠난 장작을 감추는 깊이(m) */
const HIDDEN = -9

export const logThrower: Visual = {
  height: 1.6,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 0.9,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      const { windup, strike, recover } = attack.stages
      sampleTrack(TOSS, attack.tick, attack.stages, 0.8, out)
      out[HEAT] = 1
      const isAway =
        attack.tick > windup - LOG_FLIGHT_TICKS && attack.tick < windup + strike + 0.4 * recover
      if (isAway) out[POSE_AT.tool + 1] = HIDDEN
      return
    }
    if (reel(act, STAGGER, STAND, out)) {
      out[HEAT] = 0.7
      return
    }
    out.set(STAND)
    out[HEAT] = 0.86 + 0.1 * breath(act.clock, 0.7)
    if (!isMoving(act)) {
      out[POSE_AT.chest + 1] += 0.03 * breath(act.clock, 2.2)
      return
    }
    // 무거운 짐에 뒤뚱거린다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 5] += 0.12 * Math.sin(turn)
    out[POSE_AT.hips + 1] += 0.03 * Math.cos(2 * turn) - 0.02
    out[POSE_AT.chest + 2] -= 0.07 * Math.sin(turn - 0.5)
    out[POSE_AT.handL] -= 0.12 * Math.cos(turn)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
