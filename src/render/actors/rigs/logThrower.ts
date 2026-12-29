// 장작꾼(02의 9.8절, 04의 10.7절). 등에 가로로 쌓은 장작이 어깨보다 넓다. 위에서는 밝은 줄무늬 네모다.
// 예고가 끝나기 34틱 전에 장작이 손을 떠나고, 거두는 동안 등에서 새것을 뽑는다.
import { LOG_FLIGHT_TICKS } from '../../../data/regionFoes.ts'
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
import { attach, BONE_INDEX, type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, joints, reel } from './region.ts'
import { soles, stride, tread } from './regionGait.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.16,
  thigh: 0.34,
  shin: 0.34,
  spineAt: 0.08,
  chestAt: 0.12,
  neck: [0.12, 0.5],
  shoulder: [0.02, 0.4, 0.42],
  upperArm: 0.34,
  lowerArm: 0.34,
  grip: -0.08,
  hangAt: 0,
  toolFree: false,
  // 지게는 등에 얹혀 몸보다 늦게 기운다. 앞치마의 칸이 그 각이다
  settle(p, bones) {
    const lean = Math.min(Math.max(p[POSE_AT.drape], -0.3), 0.3)
    const roll = Math.min(Math.max(p[POSE_AT.drape + 1], -0.3), 0.3)
    attach(bones, BONE_INDEX.chest, BONE_INDEX.tail, -0.26, -0.02, 0, 0, lean, roll)
  },
}
const PARTS: RigPart[] = [
  part('loggerBody', 'chest', 'none', true),
  part('loggerHood', 'head', 'none', true),
  part('loggerApron', 'hips', 'none'),
  part('logPack', 'tail', 'none', true),
  part('logHeld', 'tool', 'none', true),
  ...joints({
    kind: 'lump',
    fist: 1.05,
    arm: [
      [1.5, 0.34],
      [1.45, 0.34],
    ],
    leg: [
      [1.6, 0.34],
      [1.45, 0.34],
    ],
  }),
  ...soles('lump', 1.1),
]
const STAND = pose(null, {
  hips: [0.02, 0.72, 0, 0, 0.22, 0],
  spine: [0, 0.12, 0],
  chest: [0, 0.12, 0],
  handR: [0.44, 0.82, 0.36],
  elbowR: [-0.5, -0.4, 0.9],
  handL: [0.34, 0.7, -0.46],
  elbowL: [-0.6, 0.1, -0.8],
  footR: [-0.02, ANKLE, 0.24, 0.35],
  footL: [0.04, ANKLE, -0.24, -0.35],
})
/** 불붙은 장작을 무릎 앞에 내렸다가 */
const DIP = pose(STAND, {
  hips: [0.06, 0.64, 0, -0.16, 0.36, 0],
  chest: [-0.14, 0.18, 0],
  handR: [0.52, 0.62, 0.26],
  handL: [0.44, 0.68, -0.3],
  tool: [0, 0, 0, -0.2, 0, 0],
})
/** 머리 뒤로 들어 올린다. 짐까지 함께 젖는다 */
const HEAVE = pose(STAND, {
  hips: [-0.2, 0.67, 0, 0.5, -0.2, 0],
  chest: [0.4, -0.12, 0],
  head: [-0.7, 0, 0],
  handR: [-0.28, 1.84, 0.46],
  elbowR: [-0.4, 0.2, 1],
  handL: [0.5, 1.2, -0.3],
  footR: [-0.36, ANKLE, 0.26, 0.6],
  footL: [0.3, ANKLE, -0.24, -0.1],
  tool: [0, 0, 0, 0.4, 0, 0],
})
const HEAVE_DEEP = pose(HEAVE, {
  hips: [-0.27, 0.63, 0, 0.58, -0.27, 0.05],
  chest: [0.46, -0.16, 0.05],
  handR: [-0.38, 1.82, 0.46],
  handL: [0.52, 1.28, -0.24],
})
const HURL = pose(STAND, {
  hips: [0.2, 0.64, 0, -0.42, 0.5, 0],
  spine: [-0.1, 0.16, 0],
  chest: [-0.36, 0.28, 0],
  head: [0.4, -0.3, 0],
  handR: [0.84, 1.06, 0.0],
  elbowR: [-0.1, 0.3, 1],
  handL: [-0.2, 0.8, -0.6],
  footR: [-0.4, ANKLE, 0.24, 0.5],
  footL: [0.42, ANKLE, -0.24, -0.1],
  toe: [0.5, 0],
})
/** 던진 팔이 왼무릎까지 감기고 짐에 떠밀려 휘청인다 */
const FOLLOW = pose(HURL, {
  hips: [0.28, 0.6, -0.04, -0.6, 0.58, -0.08],
  handR: [0.62, 0.66, -0.3],
  handL: [-0.26, 0.96, -0.6],
})
/** 어깨 너머로 새 장작을 잡았다 */
const DRAW = pose(STAND, {
  hips: [0.0, 0.7, 0, 0.2, 0.14, 0.06],
  chest: [0.2, 0.0, 0.1],
  head: [0.5, 0.1, 0],
  handR: [-0.24, 1.5, 0.52],
  elbowR: [0.2, 0.4, 1],
})
const STAGGER = pose(STAND, {
  hips: [-0.22, 0.68, 0, 0.26, -0.32, 0.18],
  chest: [0.24, -0.24, 0.18],
  head: [0.1, -0.3, 0.2],
  handR: [0.24, 1.3, 0.66],
  handL: [0.24, 1.2, -0.62],
})
/** 70틱 예고 가운데 손을 떠나는 때 */
const RELEASE = (70 - LOG_FLIGHT_TICKS) / 70
const TOSS = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.09, pose: DIP, ease: 'soft' },
  { at: 0.28, pose: HEAVE, ease: 'soft' },
  { at: RELEASE - 0.08, pose: HEAVE_DEEP, ease: 'even' },
  { at: RELEASE, pose: HURL, ease: 'in' },
  { at: RELEASE + 0.16, pose: FOLLOW, ease: 'out' },
  { at: 1.2, pose: FOLLOW, ease: 'even' },
  { at: 2.3, pose: DRAW, ease: 'soft' },
  { at: 2.5, pose: DRAW, ease: 'even' },
  { at: 3, pose: STAND, ease: 'soft' },
])
const GAIT: Gait = { stance: 0.62, lift: 0.12, drag: 1, mid: 0.02 }
/** 무거운 짐에 온몸이 좌우로 뒤뚱거린다 */
const WADDLE = {
  ...{ bob: 0.055, shift: 0.1, tilt: 0.2, twist: 0.2, counter: 0.06, nod: 0.05 },
  ...{ swingR: 0.05, swingL: 0.16 },
}
/** 손을 떠난 장작을 감추는 깊이(m) */
const HIDDEN = -9

export const logThrower: Visual = {
  height: 1.6,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 0.9,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      const { windup, strike, recover } = attack.stages
      sampleTrack(TOSS, attack.tick, attack.stages, 0.8, out)
      out[HEAT] = 1
      const isAway =
        attack.tick > windup - LOG_FLIGHT_TICKS && attack.tick < windup + strike + 0.4 * recover
      if (isAway) out[POSE_AT.tool + 1] = HIDDEN
      return
    }
    if (reel(act, STAGGER, STAND, out)) {
      out[HEAT] = 0.7
      return
    }
    out.set(STAND)
    out[HEAT] = 0.86 + 0.1 * breath(act.clock, 0.7)
    const { clock } = act
    if (!isMoving(act)) {
      // 이따금 무릎을 굽혔다 펴며 짐을 추켜올린다
      const hitch = Math.max(breath(clock, 4.9), 0) ** 10
      out[POSE_AT.chest + 1] += 0.035 * breath(clock, 2.2) - 0.1 * hitch
      out[POSE_AT.hips + 1] += 0.05 * hitch
      out[POSE_AT.hips + 5] += 0.03 * breath(clock, 3.7)
      out[POSE_AT.hips + 2] += 0.02 * breath(clock, 3.7)
      out[POSE_AT.handR + 1] += 0.03 * breath(clock, 2.2) + 0.04 * hitch
      out[POSE_AT.drape] += 0.16 * hitch
      out[POSE_AT.head + 1] += 0.05 * breath(clock, 3.1)
      return
    }
    const turn = TAU * act.phase
    stride(out, act, WADDLE)
    // 쌓은 장작은 반 박자 늦게 넘어간다
    out[POSE_AT.drape] += 0.05 * Math.cos(2 * turn - 1.7)
    out[POSE_AT.drape + 1] += 0.14 * Math.sin(turn - 1.5)
    tread(out, act, GAIT, 0.4, 0.17)
  },
}
