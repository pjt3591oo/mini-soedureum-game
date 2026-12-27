// 쇳물뱉이(02의 9.8절, 04의 10.7절). 구리 배가 공처럼 둥글고 긴 목 끝이 나팔이다. 뿜기 전에 배가 부풀고 목이 뒤로 젖는다.
// 뿜는 동안 주둥이가 부채꼴을 한 번 훑는다.
import {
  type Act,
  ANKLE,
  breath,
  clamp01,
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
  hipHalf: 0.22,
  thigh: 0.24,
  shin: 0.24,
  spineAt: 0.1,
  chestAt: 0.28,
  neck: [0, 0.4],
  shoulder: [0.1, 0.2, 0.42],
  upperArm: 0.2,
  lowerArm: 0.2,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
const PARTS: RigPart[] = [
  part('spewBelly', 'chest', 'none', true, { swells: true }),
  part('spewNeck', 'head', 'none', true),
  ...joints({
    arm: [
      [0.9, 0.2],
      [0.8, 0.2],
    ],
    leg: [
      [1.7, 0.24],
      [1.6, 0.24],
    ],
    foot: 1.3,
  }),
]
const STAND = pose(null, {
  hips: [-0.04, 0.5, 0, 0, 0, 0],
  spine: [0, 0.04, 0],
  head: [0, 0.06, 0],
  handR: [0.36, 0.9, 0.62],
  elbowR: [-0.3, -0.4, 1],
  handL: [0.36, 0.9, -0.62],
  elbowL: [-0.3, -0.4, -1],
  footR: [0, ANKLE, 0.28, 0.5],
  footL: [0, ANKLE, -0.28, -0.5],
})
/** 들이켜 배가 부풀고 목이 뒤로 젖었다 */
const GULP = pose(STAND, {
  hips: [-0.16, 0.52, 0, 0, -0.24, 0],
  head: [0, -0.7, 0],
  handR: [0.1, 1.1, 0.72],
  handL: [0.1, 1.1, -0.72],
  footR: [-0.06, ANKLE, 0.34, 0.7],
  footL: [-0.06, ANKLE, -0.34, -0.7],
  tool: [0.24, 0, 0, 0, 0, 0],
})
const SPEW = pose(STAND, {
  hips: [0.08, 0.44, 0, 0, 0.26, 0],
  head: [-0.4, 0.42, 0],
  handR: [-0.1, 0.8, 0.68],
  handL: [-0.1, 0.8, -0.68],
  footR: [-0.16, ANKLE, 0.34, 0.7],
  footL: [0.12, ANKLE, -0.32, -0.5],
  tool: [0.04, 0, 0, 0, 0, 0],
})
const SPENT = pose(SPEW, { head: [0.4, 0.42, 0], tool: [-0.08, 0, 0, 0, 0, 0] })
const DROOP = pose(STAND, { head: [0, 0.7, 0], tool: [-0.08, 0, 0, 0, 0, 0] })
const STAGGER = pose(STAND, {
  hips: [-0.16, 0.5, 0, 0.16, -0.26, 0.16],
  head: [0.4, -0.5, 0.3],
  handR: [0.2, 1.2, 0.7],
  handL: [0.2, 1.1, -0.7],
})
const VOMIT = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.62, pose: GULP, ease: 'soft' },
    { at: 0.86, pose: GULP, ease: 'even' },
    { at: 1, pose: SPEW, ease: 'in' },
    { at: 1.95, pose: SPENT, ease: 'soft' },
    { at: 2.3, pose: DROOP, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const GAIT: Gait = { stance: 0.6, lift: 0.1, drag: 1, mid: 0 }

export const spewer: Visual = {
  height: 1.9,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 0.7,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      const { windup, strike } = attack.stages
      sampleTrack(VOMIT, attack.tick, attack.stages, 0.8, out)
      const isOut = attack.tick >= windup && attack.tick < windup + strike
      out[HEAT] = attack.tick < windup + strike ? 0.6 + 0.4 * clamp01(attack.tick / windup) : 0.6
      if (isOut) out[POSE_AT.head + 1] += 0.05 * Math.sin(attack.tick * 2.3)
      return
    }
    if (reel(act, STAGGER, STAND, out)) {
      out[HEAT] = 0.6
      return
    }
    out.set(STAND)
    out[HEAT] = 0.6 + 0.1 * breath(act.clock, 1.5)
    out[POSE_AT.tool] = 0.03 * breath(act.clock, 1.5)
    out[POSE_AT.head] += 0.25 * breath(act.clock, 3.9)
    if (!isMoving(act)) return
    // 배를 내밀고 짧은 다리로 뒤뚱거린다. 목은 반대로 흔들린다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 5] += 0.15 * Math.sin(turn)
    out[POSE_AT.head + 2] -= 0.2 * Math.sin(turn - 0.6)
    out[POSE_AT.head + 1] += 0.08 * Math.cos(2 * turn)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
