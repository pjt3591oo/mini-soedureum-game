// 갈고리꾼(02의 9.8절, 04의 10.7절). 삿갓을 쓴 마른 몸이 몸보다 긴 장대를 앞으로 비껴 든다. 위에서는 밝은 원과 긴 줄이다.
// 찌를 때는 장대가 손 안에서 미끄러져 띠의 끝까지 나간다.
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
import { isMoving, joints, reel } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.53,
  shin: 0.53,
  spineAt: 0.1,
  chestAt: 0.14,
  neck: [0.04, 0.54],
  shoulder: [0, 0.4, 0.21],
  upperArm: 0.4,
  lowerArm: 0.42,
  grip: 0.02,
  hangAt: 0,
  toolFree: false,
}
const PARTS: RigPart[] = [
  part('gafferCoat', 'chest', 'none', true),
  part('gafferHat', 'head', 'none', true),
  part('gaffPole', 'tool', 'none', true),
  ...joints({
    arm: [
      [0.9, 0.4],
      [0.78, 0.42],
    ],
    leg: [
      [0.95, 0.53],
      [0.8, 0.53],
    ],
    foot: 0.8,
  }),
]
const STAND = pose(null, {
  hips: [0, 1.08, 0, 0.12, 0.1, 0],
  spine: [0, 0.08, 0],
  chest: [0, 0.1, 0],
  head: [-0.1, -0.12, 0],
  handR: [0.3, 1.18, 0.3],
  elbowR: [-0.7, -0.4, 0.7],
  handL: [0.52, 1.36, 0.0],
  elbowL: [-0.3, -0.6, -0.8],
  footR: [-0.14, ANKLE, 0.16, 0.4],
  footL: [0.16, ANKLE, -0.13, -0.1],
  tool: [0, 0, 0, 0, 0.82, 0],
})
const LOAD = pose(STAND, {
  hips: [-0.24, 1.0, 0, 0.5, 0.02, 0],
  chest: [0.36, 0.0, 0],
  head: [-0.7, -0.1, 0],
  handR: [-0.5, 1.4, 0.32],
  elbowR: [-0.6, 0.5, 0.9],
  handL: [0.24, 1.34, 0.06],
  footR: [-0.5, ANKLE, 0.2, 0.6],
  footL: [0.24, ANKLE, -0.14, -0.1],
  tool: [-0.4, 0, -0.1, 0, 1.5, 0],
})
const THRUST = pose(STAND, {
  hips: [0.3, 0.9, 0, -0.3, 0.36, 0],
  chest: [-0.36, 0.2, 0],
  head: [0.5, -0.5, 0],
  handR: [0.86, 1.02, 0.06],
  elbowR: [-0.3, 0.3, 1],
  handL: [0.5, 1.06, -0.12],
  footR: [-0.54, ANKLE, 0.2, 0.5],
  footL: [0.62, ANKLE, -0.14, -0.1],
  tool: [0.85, -0.05, 0, 0, 1.64, 0],
})
const PULL = pose(THRUST, { tool: [0.5, 0, 0, 0, 1.62, 0], hips: [0.16, 0.96, 0, -0.1, 0.2, 0] })
const STAGGER = pose(STAND, {
  hips: [-0.2, 1.02, 0, 0.2, -0.28, 0.12],
  chest: [0.2, -0.22, 0.14],
  head: [0.2, -0.3, 0.25],
  handR: [0.1, 1.5, 0.6],
  handL: [0.3, 1.4, -0.5],
  footR: [-0.4, ANKLE, 0.16, 0.4],
  tool: [0, 0, 0, 0.5, -0.2, 0],
})
const POKE = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.6, pose: LOAD, ease: 'soft' },
  { at: 0.88, pose: LOAD, ease: 'even' },
  { at: 1, pose: THRUST, ease: 'in' },
  { at: 2.15, pose: THRUST, ease: 'even' },
  { at: 2.5, pose: PULL, ease: 'soft' },
  { at: 3, pose: STAND, ease: 'soft' },
])
const GAIT: Gait = { stance: 0.6, lift: 0.14, drag: 1, mid: 0 }

export const gaffer: Visual = {
  height: 2.3,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.5,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(POKE, attack.tick, attack.stages, 1, out)
      return
    }
    if (reel(act, STAGGER, STAND, out)) return
    out.set(STAND)
    if (!isMoving(act)) {
      out[POSE_AT.hips + 5] += 0.03 * breath(act.clock, 4.1)
      out[POSE_AT.tool + 4] += 0.08 * breath(act.clock, 3.3)
      out[POSE_AT.head] += 0.3 * breath(act.clock, 5.3) ** 3
      return
    }
    // 물속을 걷듯 무릎을 높이 들고 장대 끝이 위아래로 낭창거린다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.035 * Math.cos(2 * turn) - 0.03
    out[POSE_AT.hips + 5] += 0.05 * Math.sin(turn)
    out[POSE_AT.tool + 4] += 0.07 * Math.sin(2 * turn)
    out[POSE_AT.head + 1] += 0.06 * Math.cos(2 * turn - 0.6)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
