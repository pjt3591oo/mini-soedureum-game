// 쇳조각 도둑(02의 9절, 04의 12.3절). 제 몸보다 큰 자루를 어깨 너머로 지고 달아난다. 자루는 손과 따로 흔들려
// 뛸 때마다 등에서 들썩인다. 싸우지 않으므로 몸짓은 달리기, 두리번거리기, 넘어질 뻔하기, 땅으로 꺼지기다.
import {
  type Act,
  ANKLE,
  breath,
  clamp01,
  type Gait,
  mixPose,
  POSE_AT,
  type Pose,
  smooth,
  step,
  TAU,
} from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { joints } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.27,
  shin: 0.27,
  spineAt: 0.05,
  chestAt: 0.1,
  neck: [0.06, 0.3],
  shoulder: [0.02, 0.22, 0.19],
  upperArm: 0.28,
  lowerArm: 0.27,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
const PARTS: RigPart[] = [
  part('thiefBody', 'chest', 'none', true),
  part('thiefSack', 'tool', 'none', true),
  ...joints({
    arm: [
      [0.72, 0.28],
      [0.78, 0.27],
    ],
    leg: [
      [0.8, 0.27],
      [0.86, 0.27],
    ],
    fist: 0.85,
    foot: 0.9,
  }),
]

const STAND = pose(null, {
  hips: [0, 0.58, 0, 0, 0.36, 0],
  spine: [0, 0.14, 0],
  chest: [0, 0.14, 0],
  handR: [0.06, 1.14, 0.16],
  elbowR: [0.4, -0.3, 1],
  handL: [0.1, 1.08, -0.12],
  elbowL: [0.5, -0.4, -1],
  footR: [-0.04, ANKLE, 0.13, 0.3],
  footL: [0.08, ANKLE, -0.13, -0.3],
  tool: [-0.0, 1.16, 0.02, 0, 0.5, 0],
})
const RUN = pose(STAND, {
  hips: [0.04, 0.55, 0, 0, 0.66, 0],
  handR: [0.12, 1.06, 0.14],
  handL: [0.42, 0.86, -0.24],
  elbowL: [-0.6, 0.2, -0.8],
  tool: [0.06, 1.08, 0.02, 0, 0.86, 0],
})
const TRIP = pose(RUN, {
  hips: [0.1, 0.5, 0, 0.2, 0.9, 0.12],
  handL: [0.62, 0.6, -0.36],
  tool: [0.12, 1.12, 0.06, 0.2, 1.2, 0.2],
})
/** 땅으로 꺼진다 */
const DUCK = pose(STAND, {
  hips: [0, 0.3, 0, 0, 0.9, 0],
  handR: [0.2, 0.7, 0.16],
  handL: [0.4, 0.3, -0.2],
  tool: [0.02, 0.84, 0.02, 0, 0.3, 0],
})
const GAIT: Gait = { stance: 0.38, lift: 0.2, drag: 1, mid: 0 }

export const scrapThief: Visual = {
  height: 1.3,
  frame: FRAME,
  parts: PARTS,
  cycle: (speed) => (speed > 3 ? 1.7 : 0.95),
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock } = act
    if (attackOf(act)) {
      mixPose(STAND, DUCK, smooth(clamp01(tick / 14)), out)
      return
    }
    if (motion === 'stagger' || motion === 'groggy') {
      mixPose(TRIP, RUN, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
      return
    }
    if (motion !== 'walk' && motion !== 'run') {
      out.set(STAND)
      // 두리번거린다
      const look = breath(clock, 1.9)
      out[POSE_AT.chest] += 0.5 * smooth(clamp01(0.5 + look)) - 0.25
      out[POSE_AT.hips + 1] += 0.02 * breath(clock, 0.7)
      out[POSE_AT.tool + 5] += 0.05 * breath(clock, 1.1)
      out[POSE_AT.hips + 5] += 0.05 * breath(clock, 2.7)
      // 처지는 자루를 한 번씩 치켜 멘다
      const hitch = smooth(clamp01(5 * breath(clock, 4.9) - 4))
      out[POSE_AT.hips + 1] += 0.05 * hitch
      out[POSE_AT.tool + 1] += 0.1 * hitch
      out[POSE_AT.handR + 1] += 0.08 * hitch
      out[POSE_AT.handL + 1] += 0.08 * hitch
      return
    }
    mixPose(STAND, RUN, smooth(clamp01((act.speed - 1.5) / 2)), out)
    const turn = TAU * act.phase
    const bounce = Math.abs(Math.sin(turn))
    out[POSE_AT.hips + 1] += 0.06 * bounce
    out[POSE_AT.hips + 3] -= 0.2 * Math.cos(turn)
    // 짐이 얹힌 오른쪽으로 비틀리며, 가슴은 되돌고 머리는 흔들린다
    out[POSE_AT.hips + 5] += 0.12 * Math.sin(turn)
    out[POSE_AT.hips + 2] += 0.025 * Math.sin(turn)
    out[POSE_AT.chest] += 0.26 * Math.cos(turn - 0.5)
    out[POSE_AT.chest + 1] += 0.08 * Math.cos(2 * turn - 0.9)
    out[POSE_AT.chest + 2] -= 0.08 * Math.sin(turn - 0.7)
    // 자루는 반 박자 늦게 떨어진다
    out[POSE_AT.tool + 1] += 0.09 * Math.abs(Math.sin(turn - 0.6))
    out[POSE_AT.tool + 4] += 0.16 * Math.cos(2 * turn - 0.8)
    out[POSE_AT.tool + 5] += 0.18 * Math.sin(turn - 0.5)
    out[POSE_AT.handR + 1] += 0.09 * Math.abs(Math.sin(turn - 0.6))
    out[POSE_AT.handL] += 0.2 * Math.cos(turn)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
