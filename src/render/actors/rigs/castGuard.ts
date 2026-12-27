// 거푸집 병사(02의 9.8절, 04의 10.7절). 네모난 투구와 어깨다. 한 틀에서 찍어 흔들림도 크기의 흩어짐도 없다.
// 창을 곧게 세우고 무릎을 뻣뻣이 들어 걷다가, 함께 눕혀 내지른다.
import {
  type Act,
  ANKLE,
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
  hipHalf: 0.13,
  thigh: 0.42,
  shin: 0.42,
  spineAt: 0.1,
  chestAt: 0.14,
  neck: [0.0, 0.46],
  shoulder: [0, 0.34, 0.4],
  upperArm: 0.32,
  lowerArm: 0.32,
  grip: 0.02,
  hangAt: 0,
  toolFree: false,
}
const PARTS: RigPart[] = [
  part('guardBody', 'chest', 'none', true),
  part('guardHelm', 'head', 'none', true),
  part('guardSpear', 'tool', 'none', true),
  ...joints({
    arm: [
      [1.25, 0.32],
      [1.25, 0.32],
    ],
    leg: [
      [1.4, 0.42],
      [1.35, 0.42],
    ],
    foot: 1.05,
  }),
]
const STAND = pose(null, {
  hips: [0, 0.92, 0, 0, 0, 0],
  handR: [0.3, 1.12, 0.46],
  elbowR: [-1, -0.3, 0.2],
  handL: [0.06, 0.88, -0.48],
  elbowL: [-1, 0, -0.1],
  footR: [0, ANKLE, 0.15, 0.1],
  footL: [0, ANKLE, -0.15, -0.1],
})
const LEVEL = pose(STAND, {
  hips: [-0.12, 0.84, 0, 0.4, 0.04, 0],
  head: [-0.4, 0, 0],
  handR: [-0.34, 1.16, 0.42],
  elbowR: [-1, 0.3, 0.4],
  handL: [0.4, 1.12, 0.12],
  elbowL: [-0.2, -0.6, -1],
  footR: [-0.34, ANKLE, 0.18, 0.5],
  footL: [0.22, ANKLE, -0.15, 0],
  tool: [0, 0, 0, 0, 1.56, 0],
})
const THRUST = pose(LEVEL, {
  hips: [0.24, 0.8, 0, -0.3, 0.16, 0],
  head: [0.3, -0.14, 0],
  handR: [0.8, 1.1, 0.14],
  elbowR: [-0.2, 0, 1],
  handL: [0.62, 1.06, -0.1],
  footR: [-0.44, ANKLE, 0.18, 0.4],
  footL: [0.52, ANKLE, -0.15, 0],
  tool: [0.7, 0, 0, 0, 1.6, 0],
})
const STAGGER = pose(STAND, {
  hips: [-0.2, 0.88, 0, 0.1, -0.3, 0.1],
  head: [0.1, -0.2, 0.1],
  handR: [0.1, 1.4, 0.7],
  handL: [0.2, 1.2, -0.7],
  footR: [-0.36, ANKLE, 0.16, 0.2],
  tool: [0, 0, 0, 0, -0.4, 0],
})
const LUNGE = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.4, pose: LEVEL, ease: 'out' },
  { at: 0.88, pose: LEVEL, ease: 'even' },
  { at: 1, pose: THRUST, ease: 'in' },
  { at: 2.3, pose: THRUST, ease: 'even' },
  { at: 3, pose: STAND, ease: 'soft' },
])
const GAIT: Gait = { stance: 0.56, lift: 0.2, drag: 1, mid: 0 }

export const castGuard: Visual = {
  height: 1.95,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.25,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(LUNGE, attack.tick, attack.stages, 0.3, out)
      out[HEAT] = 1
      return
    }
    if (reel(act, STAGGER, STAND, out)) {
      out[HEAT] = 0.8
      return
    }
    out.set(STAND)
    out[HEAT] = 0.8
    if (!isMoving(act)) return
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.03 * Math.cos(2 * turn) - 0.03
    out[POSE_AT.handL] -= 0.26 * Math.cos(turn)
    out[POSE_AT.handL + 1] += 0.08 * Math.abs(Math.cos(turn))
    out[POSE_AT.handR + 1] += 0.03 * Math.cos(2 * turn)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
