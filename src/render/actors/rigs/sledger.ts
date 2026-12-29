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
  TAU,
  track,
} from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, joints, reel } from './region.ts'
import { soles, stride, tread } from './regionGait.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.24,
  thigh: 0.5,
  shin: 0.5,
  spineAt: 0.14,
  chestAt: 0.2,
  neck: [0.3, 0.68],
  shoulder: [0.02, 0.6, 0.72],
  upperArm: 0.62,
  lowerArm: 0.6,
  grip: 0.05,
  hangAt: 0,
  toolFree: false,
}
const PARTS: RigPart[] = [
  part('sledgerBody', 'chest', 'none', true),
  part('sledgerBelt', 'hips', 'none'),
  part('sledgerHead', 'head', 'none', true, { scale: [1.16, 1.12, 1.12] }),
  part('sledgeMaul', 'tool', 'none', true),
  ...joints({
    kind: 'iron',
    arm: [
      [2.4, 0.62],
      [2.5, 0.6],
    ],
    leg: [
      [2.4, 0.5],
      [2.5, 0.5],
    ],
    fist: 1.7,
  }),
  ...soles('iron', 1.8),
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
/** 넘기기 전에 메 쪽으로 푹 주저앉아 자루를 감아쥔다 */
const GRAB = pose(DRAG, {
  hips: [-0.06, 0.86, 0.1, 0.26, 0.4, 0.1],
  chest: [0.24, 0.2, 0.08],
  head: [-0.3, -0.24, 0],
  handR: [-0.4, 0.74, 0.86],
  handL: [0.1, 0.8, 0.4],
  tool: [0, 0, 0, 0.12, -1.9, 0],
})
const RAISE = pose(DRAG, {
  hips: [-0.22, 1.0, 0, 0.1, -0.14, 0],
  spine: [0, -0.06, 0],
  chest: [0, -0.1, 0],
  head: [0, 0.16, 0],
  handR: [-0.06, 2.36, 0.24],
  elbowR: [0.6, 0, 1],
  handL: [0.02, 2.2, -0.24],
  elbowL: [0.6, 0, -1],
  footR: [-0.36, ANKLE, 0.36, 0.5],
  footL: [0.3, ANKLE, -0.34, -0.2],
  tool: [0, 0, 0, 0, -0.62, 0],
})
/** 메의 무게가 뒤로 넘어가며 허리가 더 젖는다 */
const RAISE_DEEP = pose(RAISE, {
  hips: [-0.29, 0.97, 0, 0.12, -0.22, 0],
  chest: [0, -0.15, 0],
  handR: [-0.16, 2.38, 0.24],
  handL: [-0.08, 2.22, -0.24],
  tool: [0, 0, 0, 0, -0.86, 0],
})
const RAISE_FAR = pose(RAISE, {
  hips: [-0.3, 1.02, 0, 0, -0.26, 0],
  handR: [-0.22, 2.46, 0.24],
  handL: [-0.14, 2.3, -0.24],
  footR: [-0.42, ANKLE, 0.38, 0.5],
  tool: [0, 0, 0, 0, -1.15, 0],
})
const RAISE_FARTHER = pose(RAISE_FAR, {
  hips: [-0.38, 1.0, 0, 0, -0.34, 0],
  chest: [0, -0.18, 0],
  tool: [0, 0, 0, 0, -1.36, 0],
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
  toe: [0.4, 0],
  tool: [0, 0, 0, 0, 1.86, 0],
})
/** 땅을 친 메가 튀고 몸은 그 위로 쏠렸다 */
const JOLT = pose(SMASH, {
  hips: [0.22, 0.76, 0, 0, 0.6, 0.05],
  head: [0, -0.2, 0.1],
  handR: [0.92, 0.78, 0.16],
  handL: [0.76, 0.9, -0.18],
  tool: [0, 0, 0, 0, 1.8, 0],
})
const SMASH_DEEP = pose(SMASH, {
  hips: [0.22, 0.7, 0, 0, 0.62, 0],
  handR: [1.0, 0.56, 0.16],
  handL: [0.84, 0.66, -0.18],
  footL: [0.52, ANKLE, -0.36, -0.2],
  tool: [0, 0, 0, 0, 1.78, 0],
})
/** 메에 기대 어깨를 들썩인다 */
const SPENT = pose(SMASH_DEEP, {
  hips: [0.16, 0.66, 0, 0.06, 0.66, 0.05],
  head: [0.1, 0.1, 0.1],
  toe: [0, 0],
})
const STAGGER = pose(DRAG, {
  hips: [-0.2, 0.96, 0, 0.16, -0.14, 0.14],
  chest: [0.1, -0.06, 0.1],
  head: [0.2, -0.4, 0.26],
  handL: [0.36, 1.34, -0.86],
})
const FIRST = track([
  { at: 0, pose: DRAG, ease: 'even' },
  { at: 0.22, pose: GRAB, ease: 'soft' },
  { at: 0.64, pose: RAISE, ease: 'soft' },
  { at: 0.9, pose: RAISE_DEEP, ease: 'even' },
  { at: 1, pose: SMASH, ease: 'in' },
  { at: 1.5, pose: JOLT, ease: 'out' },
  { at: 2.2, pose: JOLT, ease: 'even' },
  { at: 3, pose: DRAG, ease: 'soft' },
])
const SECOND = track([
  { at: 0, pose: JOLT, ease: 'even' },
  { at: 0.62, pose: RAISE_FAR, ease: 'soft' },
  { at: 0.88, pose: RAISE_FARTHER, ease: 'even' },
  { at: 1, pose: SMASH_DEEP, ease: 'in' },
  { at: 2.05, pose: SMASH_DEEP, ease: 'even' },
  { at: 2.3, pose: SPENT, ease: 'soft' },
  { at: 2.6, pose: SPENT, ease: 'even' },
  { at: 3, pose: DRAG, ease: 'soft' },
])
const GAIT: Gait = { stance: 0.66, lift: 0.14, drag: 1, mid: 0.03 }
const TRUDGE = {
  ...{ bob: 0.09, shift: 0.09, tilt: 0.11, twist: 0.12, counter: 0.12, nod: 0.06 },
  ...{ swingR: 0.04, swingL: 0.24 },
}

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
    const { clock } = act
    if (!isMoving(act)) {
      // 깊은 숨에 등판이 들썩이고, 이따금 어깨를 돌려 메를 고쳐 쥔다
      const breathing = breath(clock, 2.9)
      const shrug = Math.max(breath(clock, 7.1), 0) ** 8
      out[POSE_AT.chest + 1] += 0.045 * breathing - 0.08 * shrug
      out[POSE_AT.hips + 1] += 0.018 * breathing
      out[POSE_AT.hips + 2] += 0.03 * breath(clock, 5.3)
      out[POSE_AT.head + 1] -= 0.05 * breathing
      out[POSE_AT.handL + 1] -= 0.03 * breathing
      out[POSE_AT.handR + 1] += 0.08 * shrug
      out[POSE_AT.chest + 2] -= 0.1 * shrug
      return
    }
    // 디딜 때마다 그쪽 어깨가 푹 꺼지고 메는 한 박자 늦게 끌려온다
    const turn = TAU * act.phase
    stride(out, act, TRUDGE)
    const drop = Math.max(Math.cos(2 * turn - 1.1), 0) ** 3
    out[POSE_AT.chest + 1] += 0.08 * drop
    out[POSE_AT.handR] += 0.09 * Math.sin(turn - 0.6)
    out[POSE_AT.tool + 3] += 0.1 * Math.sin(turn - 1.2)
    tread(out, act, GAIT, 0.45, 0.26)
  },
}
