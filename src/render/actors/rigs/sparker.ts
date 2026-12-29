// 부싯돌이(02의 9절, 04의 12.3절). 무릎 높이의 쇠부스러기가 등에 불씨 주머니를 지고 종종거린다.
// 터지기 전에는 주저앉아 주머니가 부풀고 밝아진다. 떼 속에서는 이 밝은 주머니가 표지다.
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
import { attackOf, part, type RigPart, SWELL, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.17,
  shin: 0.17,
  spineAt: 0.04,
  chestAt: 0.06,
  neck: [0.1, 0.2],
  shoulder: [0.05, 0.1, 0.16],
  upperArm: 0.15,
  lowerArm: 0.16,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
/** 주머니가 달아오른 정도를 적는 칸 */
const HEAT = POSE_AT.chain + 1

const PARTS: RigPart[] = [
  part('sparkerBody', 'chest', 'upper', true),
  part('sparkerPouch', 'chest', 'none', true, { at: [-0.2, 0.22, 0], swells: true }),
  ...joints({
    arm: [
      [0.5, 0.15],
      [0.55, 0.16],
    ],
    leg: [
      [0.62, 0.17],
      [0.68, 0.17],
    ],
    foot: 0.62,
    kind: 'beast',
  }),
]

const STAND = pose(null, {
  hips: [-0.02, 0.36, 0, 0, 0.3, 0],
  spine: [0, 0.1, 0],
  chest: [0, 0.1, 0],
  handR: [0.26, 0.36, 0.22],
  elbowR: [-0.6, 0.3, 0.8],
  handL: [0.26, 0.36, -0.22],
  elbowL: [-0.6, 0.3, -0.8],
  footR: [-0.02, ANKLE, 0.13, 0.3],
  footL: [0.02, ANKLE, -0.13, -0.3],
})
const RUN = pose(STAND, {
  hips: [-0.02, 0.36, 0, 0, 0.55, 0],
  // 두 팔을 뒤로 젖히고 달린다
  handR: [-0.12, 0.6, 0.34],
  elbowR: [-0.3, 0.8, 0.8],
  handL: [-0.12, 0.6, -0.34],
  elbowL: [-0.3, 0.8, -0.8],
})
/** 터지기 직전. 넓게 주저앉아 팔을 치켜든다 */
const FUSE = pose(STAND, {
  hips: [0, 0.26, 0, 0, -0.1, 0],
  chest: [0, -0.1, 0],
  handR: [0.12, 0.82, 0.3],
  elbowR: [0, 0.2, 1],
  handL: [0.12, 0.82, -0.3],
  elbowL: [0, 0.2, -1],
  footR: [0.02, ANKLE, 0.2, 0.7],
  footL: [0.02, ANKLE, -0.2, -0.7],
})
const STAGGER = pose(STAND, {
  hips: [-0.12, 0.38, 0, 0.2, -0.4, 0.15],
  handR: [0.1, 0.8, 0.3],
  handL: [0.14, 0.7, -0.34],
  footL: [0.14, ANKLE + 0.08, -0.13, 0],
})
const GAIT: Gait = { stance: 0.4, lift: 0.12, drag: 1, mid: 0 }

export const sparker: Visual = {
  height: 0.95,
  frame: FRAME,
  parts: PARTS,
  cycle: (speed) => (speed > 3 ? 0.95 : 0.62),
  crack: (pose) => pose[HEAT],
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock } = act
    const attack = attackOf(act)
    if (attack) {
      const t = clamp01(attack.tick / attack.stages.windup)
      mixPose(STAND, FUSE, smooth(clamp01(3 * t)), out)
      // 갈수록 빠르게 부풀었다 꺼진다. 마지막에는 가장 크게 부푼 채다
      const beat = 0.5 + 0.5 * Math.sin(TAU * (1.5 * t + 3.5 * t * t))
      out[SWELL] = 0.12 * t + (0.3 * t + 0.14) * Math.max(beat, smooth(clamp01((t - 0.8) / 0.2)))
      out[HEAT] = 0.74 + 0.26 * Math.max(beat, t)
      const shake = 0.05 * t * Math.sin(attack.tick * 1.9)
      out[POSE_AT.hips + 5] += shake
      out[POSE_AT.head + 2] += shake
      return
    }
    if (motion === 'stagger' || motion === 'groggy') {
      mixPose(STAGGER, STAND, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
      out[HEAT] = 0.7
      return
    }
    const pulse = breath(clock, 0.9)
    if (motion !== 'walk' && motion !== 'run') {
      out.set(STAND)
      out[POSE_AT.hips + 1] += 0.012 * breath(clock, 1.3)
      // 가끔 고개를 갸웃한다
      out[POSE_AT.chest] += 0.35 * smooth(clamp01(3 * breath(clock, 3.1) - 1.6))
      // 짐이 무거워 이따금 등을 추스른다
      const hitch = smooth(clamp01(5 * breath(clock, 4.3) - 4))
      out[POSE_AT.hips + 1] += 0.04 * hitch
      out[POSE_AT.hips + 4] += 0.16 * hitch
      out[POSE_AT.hips + 5] += 0.05 * breath(clock, 2.1)
      out[HEAT] = 0.72 + 0.06 * pulse
      out[SWELL] = 0.03 * pulse
      return
    }
    mixPose(STAND, RUN, smooth(clamp01((act.speed - 1.2) / 2)), out)
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.05 * Math.abs(Math.sin(turn))
    out[POSE_AT.hips + 5] += 0.16 * Math.sin(turn)
    // 등짐이 한 박자 늦게 반대로 쏠려 몸이 갈지자로 끌린다
    out[POSE_AT.hips + 2] += 0.03 * Math.sin(turn)
    out[POSE_AT.hips + 3] -= 0.18 * Math.cos(turn)
    out[POSE_AT.chest] += 0.3 * Math.cos(turn - 0.6)
    out[POSE_AT.chest + 2] -= 0.14 * Math.sin(turn - 0.9)
    out[POSE_AT.chest + 1] += 0.09 * Math.cos(2 * turn - 0.8)
    out[POSE_AT.handR] -= 0.07 * Math.cos(turn)
    out[POSE_AT.handL] += 0.07 * Math.cos(turn)
    out[SWELL] = 0.05 * Math.abs(Math.cos(turn))
    out[HEAT] = 0.76 + 0.08 * pulse
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
