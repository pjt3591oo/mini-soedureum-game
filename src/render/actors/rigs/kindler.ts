// 불돋이(02의 9절, 04의 12.3절). 마르고 키가 크다. 등의 불통에서 굴뚝이, 손에서 긴 부지깽이가 머리 위로 선다.
// 뒤에 서서 부지깽이로 허공을 저어 둘레의 적을 달군다. 떼 위로 솟은 두 줄이 먼저 노릴 표지다.
import {
  type Act,
  ANKLE,
  breath,
  clamp01,
  type Gait,
  mixPose,
  POSE_AT,
  type Pose,
  sampleTrack,
  smooth,
  step,
  TAU,
  track,
} from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { joints } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.48,
  shin: 0.47,
  spineAt: 0.1,
  chestAt: 0.14,
  neck: [0.05, 0.6],
  shoulder: [0, 0.44, 0.22],
  upperArm: 0.38,
  lowerArm: 0.38,
  grip: 0.04,
  hangAt: 0,
  toolFree: false,
}
const HEAT = POSE_AT.chain + 1
const PARTS: RigPart[] = [
  part('kindlerSkirt', 'hips', 'lower'),
  part('kindlerTorso', 'chest', 'none', true),
  part('kindlerHead', 'head', 'none', true),
  part('kindlerCan', 'chest', 'none', true, { at: [-0.3, 0.02, 0], scale: [1.05, 1, 1.05] }),
  part('kindlerPoker', 'tool', 'none', true),
  ...joints({
    arm: [
      [0.68, 0.38],
      [0.74, 0.38],
    ],
    leg: [
      [0.74, 0.48],
      [0.8, 0.47],
    ],
    fist: 0.8,
    foot: 0.92,
  }),
]

const STAND = pose(null, {
  hips: [0, 1.0, 0, 0, 0.1, 0],
  spine: [0, 0.08, 0],
  chest: [0, 0.1, 0],
  head: [0, -0.12, 0],
  handR: [0.36, 1.14, 0.42],
  elbowR: [-0.7, -0.3, 0.7],
  handL: [0.16, 0.92, -0.34],
  elbowL: [-0.9, 0, -0.5],
  footR: [-0.04, ANKLE, 0.14, 0.3],
  footL: [0.06, ANKLE, -0.13, -0.2],
  tool: [0, 0, 0, 0, 0.08, 0],
})
/** 두 손으로 부지깽이를 치켜들고 젓는다 */
const STIR = pose(STAND, {
  hips: [-0.04, 1.0, 0, 0.1, 0.0, 0],
  chest: [0.1, -0.06, 0],
  head: [0, -0.3, 0],
  handR: [0.34, 1.66, 0.3],
  elbowR: [-0.5, -0.4, 1],
  handL: [0.36, 1.36, 0.04],
  elbowL: [-0.3, -0.6, -1],
  tool: [0, 0, 0, 0.2, 0.3, 0],
})
const LOAD = pose(STAND, {
  hips: [-0.16, 0.96, 0, 0.4, -0.02, 0],
  chest: [0.4, 0, 0],
  head: [-0.7, -0.1, 0],
  handR: [-0.2, 1.42, 0.46],
  elbowR: [-0.6, 0.4, 0.9],
  handL: [0.36, 1.3, 0.02],
  footR: [-0.32, ANKLE, 0.18, 0.5],
  footL: [0.24, ANKLE, -0.14, -0.1],
  tool: [0, 0, 0, 0.05, 1.25, 0],
})
const THRUST = pose(STAND, {
  hips: [0.18, 0.88, 0, -0.2, 0.28, 0],
  chest: [-0.3, 0.16, 0],
  head: [0.4, -0.34, 0],
  handR: [0.72, 1.1, 0.12],
  handL: [0.3, 1.06, -0.2],
  footR: [-0.36, ANKLE, 0.18, 0.4],
  footL: [0.44, ANKLE, -0.14, -0.1],
  tool: [0, 0, 0, 0.0, 1.68, 0],
})
/** 찌르기에 앞서 부지깽이를 앞으로 툭 내민다 */
const FEINT = pose(STAND, {
  hips: [0.05, 0.98, 0, -0.08, 0.18, 0],
  chest: [-0.08, 0.16, 0],
  handR: [0.48, 1.1, 0.34],
  tool: [0, 0, 0, 0, 0.45, 0],
})
/** 찌른 끝이 무게에 끌려 바닥에 닿는다 */
const DROOP = pose(THRUST, {
  hips: [0.16, 0.82, 0, -0.3, 0.38, -0.05],
  chest: [-0.36, 0.26, 0],
  head: [0.36, -0.1, 0],
  handR: [0.66, 0.94, 0.06],
  tool: [0, 0, 0, 0, 1.95, 0],
})
const POKE = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.18, pose: FEINT, ease: 'soft' },
  { at: 0.65, pose: LOAD, ease: 'soft' },
  { at: 0.88, pose: LOAD, ease: 'even' },
  { at: 1, pose: THRUST, ease: 'in' },
  { at: 1.9, pose: THRUST, ease: 'even' },
  { at: 2.35, pose: DROOP, ease: 'soft' },
  { at: 3, pose: STAND, ease: 'soft' },
])
const STAGGER = pose(STAND, {
  hips: [-0.16, 0.96, 0, 0.2, -0.24, 0.1],
  chest: [0.2, -0.2, 0.14],
  head: [0.2, -0.3, 0.2],
  handR: [0.1, 1.5, 0.6],
  handL: [0.3, 1.3, -0.5],
  footR: [-0.36, ANKLE, 0.16, 0.4],
  tool: [0, 0, 0, 0.5, -0.4, 0],
})
const GAIT: Gait = { stance: 0.58, lift: 0.12, drag: 1, mid: 0 }

export const kindler: Visual = {
  height: 2.05,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.3,
  crack: (pose) => pose[HEAT],
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock } = act
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(POKE, attack.tick, attack.stages, 1, out)
      out[HEAT] = 0.85
      return
    }
    if (motion === 'stagger' || motion === 'groggy') {
      mixPose(STAGGER, STAND, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
      out[HEAT] = 0.7
      return
    }
    const turn = TAU * act.phase
    if (motion !== 'walk' && motion !== 'run') {
      // 서 있는 동안에는 늘 불을 돋운다
      out.set(STIR)
      const wind = TAU * (clock / 1.7)
      out[POSE_AT.handR] += 0.1 * Math.cos(wind)
      out[POSE_AT.handR + 2] += 0.1 * Math.sin(wind)
      out[POSE_AT.handL] += 0.05 * Math.cos(wind)
      out[POSE_AT.tool + 3] += 0.35 * Math.sin(wind)
      out[POSE_AT.tool + 4] += 0.16 * Math.cos(wind)
      out[POSE_AT.chest + 2] += 0.05 * Math.sin(wind)
      out[POSE_AT.hips + 1] += 0.012 * breath(clock, 1.7)
      out[POSE_AT.hips + 5] += 0.035 * breath(clock, 4.9)
      out[POSE_AT.hips + 2] += 0.03 * breath(clock, 4.9)
      // 젓다 말고 굴뚝의 불을 돌아본다
      const glance = smooth(clamp01(4 * breath(clock, 6.7) - 3))
      out[POSE_AT.head] -= 0.7 * glance
      out[POSE_AT.head + 1] -= 0.12 * glance
      out[HEAT] = 0.86 + 0.12 * Math.sin(wind)
      return
    }
    out.set(STAND)
    out[POSE_AT.hips + 1] += 0.02 * Math.cos(2 * turn) - 0.02
    out[POSE_AT.hips + 3] = -0.12 * Math.cos(turn)
    // 키가 커 등짐이 위에서 크게 흔들린다. 어깨는 골반과 엇갈리고 머리는 끝에 따라온다
    out[POSE_AT.hips + 2] += 0.03 * Math.sin(turn)
    out[POSE_AT.hips + 5] += 0.07 * Math.sin(turn)
    out[POSE_AT.chest] += 0.18 * Math.cos(turn - 0.6)
    out[POSE_AT.chest + 2] -= 0.08 * Math.sin(turn - 0.7)
    out[POSE_AT.chest + 1] += 0.05 * Math.cos(2 * turn - 0.8)
    out[POSE_AT.head + 1] += 0.06 * Math.cos(2 * turn - 1.6)
    out[POSE_AT.head + 2] += 0.05 * Math.sin(turn - 1.4)
    // 지팡이처럼 짚는다
    out[POSE_AT.handR] += 0.14 * Math.cos(turn)
    out[POSE_AT.handR + 1] += 0.06 * Math.max(Math.sin(turn), 0)
    out[POSE_AT.handL] -= 0.12 * Math.cos(turn)
    out[HEAT] = 0.78
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
