// 큰메꾼(02의 9.8절, 04의 10.7절). 사람 키의 한 배 반이고 메를 뒤로 끌며 걷는다. 머리 위로 넘겨 두 번 친다.
// 첫 내리침이 끝나면 선 자리에서 바로 더 크게 넘긴다.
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
  hipHalf: 0.24,
  thigh: 0.5,
  shin: 0.5,
  spineAt: 0.14,
  chestAt: 0.2,
  neck: [0.26, 0.76],
  shoulder: [0.02, 0.6, 0.72],
  upperArm: 0.62,
  lowerArm: 0.6,
  grip: 0.05,
  hangAt: 0,
  toolFree: false,
}
const PARTS: RigPart[] = [
  part('sledgerBody', 'chest', 'none', true),
  part('sledgerHead', 'head', 'none', true),
  part('sledgeMaul', 'tool', 'none', true),
  ...joints({
    arm: [
      [2.4, 0.62],
      [2.5, 0.6],
    ],
    leg: [
      [2.4, 0.5],
      [2.5, 0.5],
    ],
    fist: 1.7,
    foot: 1.9,
  }),
]
/** 메는 오른손에서 뒤로 끌린다 */
const DRAG = pose(null, {
  hips: [0, 0.98, 0, -0.14, 0.24, 0],
  spine: [0, 0.12, 0],
  chest: [0, 0.14, 0],
  head: [0.1, -0.3, 0],
  handR: [-0.24, 0.86, 0.94],
  elbowR: [-0.6, 0.3, 0.8],
  handL: [0.5, 0.8, -0.8],
  elbowL: [-0.6, 0.2, -0.8],
  footR: [-0.1, ANKLE, 0.32, 0.4],
  footL: [0.12, ANKLE, -0.32, -0.3],
  tool: [0, 0, 0, 0.12, -1.98, 0],
})
const RAISE = pose(DRAG, {
  hips: [-0.2, 1.0, 0, 0.1, -0.12, 0],
  spine: [0, -0.04, 0],
  chest: [0, -0.08, 0],
  head: [0, 0.1, 0],
  handR: [-0.06, 2.36, 0.24],
  elbowR: [0.6, 0, 1],
  handL: [0.02, 2.2, -0.24],
  elbowL: [0.6, 0, -1],
  footR: [-0.36, ANKLE, 0.36, 0.5],
  footL: [0.3, ANKLE, -0.34, -0.2],
  tool: [0, 0, 0, 0, -0.75, 0],
})
const RAISE_FAR = pose(RAISE, {
  hips: [-0.3, 1.02, 0, 0, -0.26, 0],
  handR: [-0.22, 2.46, 0.24],
  handL: [-0.14, 2.3, -0.24],
  tool: [0, 0, 0, 0, -1.25, 0],
})
const SMASH = pose(DRAG, {
  hips: [0.14, 0.84, 0, 0, 0.5, 0],
  spine: [0, 0.2, 0],
  chest: [0, 0.2, 0],
  head: [0, -0.5, 0],
  handR: [0.9, 0.72, 0.16],
  elbowR: [-0.2, 0.4, 1],
  handL: [0.74, 0.86, -0.18],
  elbowL: [-0.2, 0.4, -1],
  footR: [-0.4, ANKLE, 0.36, 0.5],
  footL: [0.42, ANKLE, -0.34, -0.2],
  tool: [0, 0, 0, 0, 1.86, 0],
})
const SMASH_DEEP = pose(SMASH, {
  hips: [0.22, 0.7, 0, 0, 0.62, 0],
  handR: [1.0, 0.56, 0.16],
  handL: [0.84, 0.66, -0.18],
  tool: [0, 0, 0, 0, 1.78, 0],
})
const STAGGER = pose(DRAG, {
  hips: [-0.16, 0.98, 0, 0.1, -0.06, 0.1],
  head: [0.2, -0.3, 0.2],
  handL: [0.4, 1.3, -0.9],
})
const FIRST = track([
  { at: 0, pose: DRAG, ease: 'even' },
  { at: 0.64, pose: RAISE, ease: 'soft' },
  { at: 0.88, pose: RAISE, ease: 'even' },
  { at: 1, pose: SMASH, ease: 'in' },
  { at: 2.2, pose: SMASH, ease: 'even' },
  { at: 3, pose: DRAG, ease: 'soft' },
])
const SECOND = track([
  { at: 0, pose: SMASH, ease: 'even' },
  { at: 0.66, pose: RAISE_FAR, ease: 'soft' },
  { at: 0.86, pose: RAISE_FAR, ease: 'even' },
  { at: 1, pose: SMASH_DEEP, ease: 'in' },
  { at: 2.5, pose: SMASH_DEEP, ease: 'even' },
  { at: 3, pose: DRAG, ease: 'soft' },
])
const GAIT: Gait = { stance: 0.64, lift: 0.14, drag: 1, mid: 0 }

export const sledger: Visual = {
  height: 2.5,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.4,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      const keys = attack.id === 'attack.sledgeSecond' ? SECOND : FIRST
      sampleTrack(keys, attack.tick, attack.stages, 1.4, out)
      out[HEAT] = 0.8
      return
    }
    if (reel(act, STAGGER, DRAG, out)) {
      out[HEAT] = 0.7
      return
    }
    out.set(DRAG)
    out[HEAT] = 0.6
    if (!isMoving(act)) {
      out[POSE_AT.chest + 1] += 0.03 * breath(act.clock, 2.9)
      out[POSE_AT.hips + 1] += 0.015 * breath(act.clock, 2.9)
      return
    }
    // 디딜 때마다 어깨가 푹 꺼지고 메는 한 박자 늦게 끌려온다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.05 * Math.cos(2 * turn) - 0.05
    out[POSE_AT.hips + 5] += 0.09 * Math.sin(turn)
    out[POSE_AT.chest + 2] += 0.08 * Math.sin(turn - 0.7)
    out[POSE_AT.handL] -= 0.2 * Math.cos(turn)
    out[POSE_AT.handR] += 0.08 * Math.sin(2 * turn)
    out[POSE_AT.tool + 3] += 0.08 * Math.sin(turn - 1)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
