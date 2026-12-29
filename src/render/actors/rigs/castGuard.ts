// 거푸집 병사(02의 9.8절, 04의 10.7절). 네모난 투구와 어깨다. 한 틀에서 찍어 자세도 크기도 흩어지지 않는다.
// 창을 곧게 세우고 무릎을 뻣뻣이 들어 걷다가, 함께 눕혀 내지른다.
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
  part('guardFauld', 'hips', 'none'),
  part('guardHelm', 'head', 'none', true),
  part('guardSpear', 'tool', 'none', true),
  ...joints({
    kind: 'iron',
    fist: 1.0,
    arm: [
      [1.25, 0.32],
      [1.25, 0.32],
    ],
    leg: [
      [1.4, 0.42],
      [1.35, 0.42],
    ],
  }),
  ...soles('iron', 1.1),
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
/** 창을 들었다가 눕힌다 */
const LIFT = pose(STAND, {
  hips: [0.04, 0.94, 0, -0.08, 0.04, 0],
  chest: [-0.04, -0.06, 0],
  handR: [0.32, 1.3, 0.44],
  handL: [0.28, 1.08, -0.3],
  tool: [0, 0, 0, 0, 0.2, 0],
})
const LEVEL = pose(STAND, {
  hips: [-0.14, 0.83, 0, 0.42, 0.04, 0],
  spine: [0.08, 0.04, 0],
  chest: [0.1, 0, 0],
  head: [-0.56, 0, 0],
  handR: [-0.36, 1.14, 0.44],
  elbowR: [-1, 0.3, 0.4],
  handL: [0.38, 1.12, 0.1],
  elbowL: [-0.2, -0.6, -1],
  footR: [-0.36, ANKLE, 0.19, 0.6],
  footL: [0.24, ANKLE, -0.15, 0],
  tool: [0, 0, 0, 0, 1.56, 0],
})
const LEVEL_DEEP = pose(LEVEL, {
  hips: [-0.2, 0.79, 0, 0.48, 0.0, 0],
  chest: [0.14, -0.03, 0],
  head: [-0.64, 0.04, 0],
  handR: [-0.44, 1.13, 0.42],
  handL: [0.32, 1.1, 0.12],
})
const THRUST = pose(LEVEL, {
  hips: [0.26, 0.78, 0, -0.32, 0.2, 0],
  spine: [-0.1, 0.06, 0],
  chest: [-0.12, 0.06, 0],
  head: [0.46, -0.26, 0],
  handR: [0.8, 1.1, 0.14],
  elbowR: [-0.2, 0, 1],
  handL: [0.62, 1.06, -0.1],
  footR: [-0.48, ANKLE, 0.18, 0.4],
  footL: [0.54, ANKLE, -0.15, 0],
  toe: [0.5, 0],
  tool: [0.7, 0, 0, 0, 1.6, 0],
})
/** 내지른 무게에 어깨가 한 뼘 더 나갔다 */
const LEAN = pose(THRUST, {
  hips: [0.32, 0.75, 0, -0.38, 0.27, 0],
  handR: [0.82, 1.05, 0.14],
  handL: [0.62, 1.0, -0.1],
  tool: [0.66, 0, 0, 0, 1.64, 0],
})
/** 발을 모으고 창을 세워 쿵 짚는다 */
const PLANT = pose(STAND, {
  hips: [0, 0.89, 0, 0, 0.05, 0],
  chest: [0, 0.05, 0],
  handR: [0.32, 1.06, 0.46],
})
const STAGGER = pose(STAND, {
  hips: [-0.24, 0.86, 0, 0.14, -0.36, 0.14],
  chest: [0.12, -0.14, 0.08],
  head: [0.1, -0.24, 0.16],
  handR: [0.06, 1.4, 0.66],
  handL: [0.16, 1.24, -0.66],
  footR: [-0.4, ANKLE, 0.16, 0.2],
  tool: [0, 0, 0, 0, -0.4, 0],
})
const LUNGE = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.16, pose: LIFT, ease: 'soft' },
  { at: 0.42, pose: LEVEL, ease: 'out' },
  { at: 0.9, pose: LEVEL_DEEP, ease: 'even' },
  { at: 1, pose: THRUST, ease: 'in' },
  { at: 1.6, pose: LEAN, ease: 'out' },
  { at: 2.3, pose: LEAN, ease: 'even' },
  { at: 2.72, pose: LIFT, ease: 'soft' },
  { at: 2.88, pose: PLANT, ease: 'in' },
  { at: 3, pose: STAND, ease: 'out' },
])
const GAIT: Gait = { stance: 0.56, lift: 0.2, drag: 1, mid: 0.02 }
/** 자로 잰 걸음. 좌우로 거의 실리지 않고 어깨만 엇갈려 돈다 */
const MARCH = {
  ...{ bob: 0.045, shift: 0.02, tilt: 0.025, twist: 0.07, counter: 0.1, nod: 0.02 },
  ...{ swingR: 0.03, swingL: 0.26 },
}

export const castGuard: Visual = {
  height: 1.95,
  frame: FRAME,
  parts: PARTS,
  drilled: true,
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
    if (!isMoving(act)) {
      // 숨은 쉬지 않는다. 떼가 한꺼번에 창 밑동을 들었다 놓는다
      const knock = Math.max(breath(act.clock, 3.2), 0) ** 12
      out[POSE_AT.handR + 1] += 0.09 * knock
      out[POSE_AT.chest + 1] -= 0.04 * knock
      out[POSE_AT.head + 1] += 0.02 * breath(act.clock, 4.7)
      return
    }
    const turn = TAU * act.phase
    stride(out, act, MARCH)
    // 디디는 순간 온몸이 딱 내려앉는다
    const stamp = Math.max(Math.cos(2 * turn - 0.5), 0) ** 6
    out[POSE_AT.hips + 1] -= 0.02 * stamp
    out[POSE_AT.chest + 1] += 0.05 * stamp
    out[POSE_AT.handR + 1] += 0.05 * Math.cos(2 * turn + 0.6)
    tread(out, act, GAIT, 0.5, 0.17)
  },
}
