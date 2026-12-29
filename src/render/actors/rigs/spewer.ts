// 쇳물뱉이(02의 9.8절, 04의 10.7절). 처진 구리 독에 마디진 목이 서고 그 끝에 나팔이 매달렸다. 뿜기 전에 배가 부풀고 목이 뒤로 젖는다.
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
  TAU,
  track,
} from '../motion.ts'
import { attach, BONE_INDEX, type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, joints, reel } from './region.ts'
import { soles, stride, tread } from './regionGait.ts'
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
  // 나팔은 목 끝에서 한 박자 늦게 끄덕인다. 매달린 것의 칸이 그 각이다
  settle(p, bones) {
    const [nod, sway] = [p[POSE_AT.hang], p[POSE_AT.hang + 1]]
    attach(bones, BONE_INDEX.head, BONE_INDEX.hang, 0.22, 0.53, 0, 0.6 * sway, nod, 0)
  },
}
const PARTS: RigPart[] = [
  part('spewBelly', 'chest', 'none', true, { swells: true }),
  part('spewNeck', 'head', 'none', true),
  part('spewHorn', 'hang', 'none', true),
  ...joints({
    kind: 'iron',
    arm: [
      [0.9, 0.2],
      [1, 0.2],
    ],
    fist: 0.8,
    leg: [
      [1.7, 0.24],
      [1.6, 0.24],
    ],
  }),
  ...soles('iron', 1.3),
]
const STAND = pose(null, {
  hips: [-0.04, 0.5, 0, 0, 0, 0],
  spine: [0, 0.04, 0],
  head: [0, 0.02, 0],
  handR: [0.4, 0.86, 0.6],
  elbowR: [-0.3, -0.4, 1],
  handL: [0.4, 0.86, -0.6],
  elbowL: [-0.3, -0.4, -1],
  footR: [0, ANKLE, 0.28, 0.5],
  footL: [0, ANKLE, -0.28, -0.5],
  hang: [0.2, 0],
})
/** 앞으로 숙여 숨을 다 뱉고 */
const EMPTY = pose(STAND, {
  hips: [0.0, 0.46, 0, 0, 0.16, 0],
  head: [0, 0.34, 0],
  tool: [-0.07, 0, 0, 0, 0, 0],
  hang: [0.5, 0],
})
/** 들이켜 배가 부풀고 목이 뒤로 젖었다 */
const GULP = pose(STAND, {
  hips: [-0.16, 0.52, 0, 0, -0.24, 0],
  head: [0, -0.62, 0],
  handR: [0.1, 1.1, 0.72],
  handL: [0.1, 1.1, -0.72],
  footR: [-0.06, ANKLE, 0.34, 0.7],
  footL: [-0.06, ANKLE, -0.34, -0.7],
  tool: [0.22, 0, 0, 0, 0, 0],
  hang: [-0.3, 0],
})
/** 터질 듯이 더 부푼다 */
const BRIM = pose(GULP, {
  hips: [-0.2, 0.55, 0, 0, -0.3, 0],
  head: [0, -0.82, 0],
  tool: [0.29, 0, 0, 0, 0, 0],
  hang: [-0.5, 0],
})
const SPEW = pose(STAND, {
  hips: [0.1, 0.42, 0, 0, 0.3, 0],
  head: [-0.4, 0.44, 0],
  handR: [-0.1, 0.78, 0.68],
  handL: [-0.1, 0.78, -0.68],
  footR: [-0.16, ANKLE, 0.34, 0.7],
  footL: [0.12, ANKLE, -0.32, -0.5],
  tool: [0.05, 0, 0, 0, 0, 0],
  hang: [0.1, 0],
})
const SPENT = pose(SPEW, {
  hips: [0.12, 0.4, 0, 0.1, 0.32, 0],
  head: [0.4, 0.44, 0],
  tool: [-0.1, 0, 0, 0, 0, 0],
})
/** 목이 축 늘어져 바닥을 본다 */
const DROOP = pose(STAND, {
  hips: [0.02, 0.44, 0, 0.06, 0.12, 0],
  head: [0.1, 0.78, 0.1],
  handR: [0.34, 0.74, 0.56],
  handL: [0.34, 0.74, -0.56],
  tool: [-0.1, 0, 0, 0, 0, 0],
  hang: [0.7, 0],
})
const STAGGER = pose(STAND, {
  hips: [-0.18, 0.5, 0, 0.2, -0.32, 0.2],
  head: [0.4, -0.6, 0.34],
  handR: [0.16, 1.16, 0.66],
  handL: [0.16, 1.08, -0.66],
  hang: [-0.4, 0.3],
})
const VOMIT = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.18, pose: EMPTY, ease: 'soft' },
    { at: 0.62, pose: GULP, ease: 'soft' },
    { at: 0.88, pose: BRIM, ease: 'even' },
    { at: 1, pose: SPEW, ease: 'in' },
    { at: 1.95, pose: SPENT, ease: 'soft' },
    { at: 2.25, pose: DROOP, ease: 'soft' },
    { at: 2.5, pose: DROOP, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const GAIT: Gait = { stance: 0.6, lift: 0.1, drag: 1, mid: 0 }
/** 배를 내밀고 짧은 다리로 뒤뚱거린다 */
const LUG = {
  ...{ bob: 0.04, shift: 0.08, tilt: 0.16, twist: 0.2, counter: 0.0, nod: 0.05 },
  ...{ swingR: 0.05, swingL: 0.05 },
}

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
    const { clock } = act
    out[POSE_AT.tool] = 0.035 * breath(clock, 1.5)
    if (!isMoving(act)) {
      // 끓는 배가 들썩이고 이따금 딸꾹질하듯 목이 튄다
      const hiccup = Math.max(breath(clock, 4.3), 0) ** 14
      out[POSE_AT.tool] += 0.05 * hiccup
      out[POSE_AT.hips + 1] += 0.012 * breath(clock, 1.5) + 0.03 * hiccup
      out[POSE_AT.head] += 0.25 * breath(clock, 3.9)
      out[POSE_AT.head + 1] += 0.05 * breath(clock, 2.6) - 0.22 * hiccup
      out[POSE_AT.hang] += 0.08 * breath(clock, 2.1) - 0.3 * hiccup
      return
    }
    // 배가 출렁이고 목은 반대로, 나팔은 더 늦게 흔들린다
    const turn = TAU * act.phase
    stride(out, act, LUG)
    out[POSE_AT.tool] += 0.045 * Math.cos(2 * turn - 0.9)
    out[POSE_AT.head + 2] -= 0.2 * Math.sin(turn - 1)
    out[POSE_AT.head + 1] += 0.08 * Math.cos(2 * turn - 0.8)
    out[POSE_AT.hang] += 0.16 * Math.cos(2 * turn - 2)
    out[POSE_AT.hang + 1] += 0.35 * Math.sin(turn - 1.8)
    tread(out, act, GAIT, 0.35, 0.2)
  },
}
