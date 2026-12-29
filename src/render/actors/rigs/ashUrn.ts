// 재항아리(02의 9.7절, 04의 12.3절). 배가 부른 항아리가 짧은 두 다리로 뒤뚱거린다. 걸을 때마다 뚜껑이 달그락거리고,
// 다칠수록 배의 금이 벌어진다. 깨지면 안에 든 것이 쏟아진다.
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
  hipHalf: 0.24,
  thigh: 0.21,
  shin: 0.2,
  spineAt: 0.08,
  chestAt: 0.1,
  neck: [0, 1.01],
  shoulder: [0.04, 0.56, 0.56],
  upperArm: 0.38,
  lowerArm: 0.36,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
/** 뚜껑이 들린 높이는 `head`가 못 적는다. 기울기로만 달그락거린다 */
const PARTS: RigPart[] = [
  part('urnBody', 'chest', 'none', true),
  part('urnLid', 'head', 'none', true),
  ...joints({
    arm: [
      [1.2, 0.38],
      [1.25, 0.36],
    ],
    leg: [
      [1.5, 0.21],
      [1.6, 0.2],
    ],
    fist: 1.25,
    foot: 1.3,
    kind: 'lump',
  }),
]

const STAND = pose(null, {
  hips: [0, 0.45, 0, 0, 0.0, 0],
  handR: [0.52, 0.86, 0.4],
  elbowR: [-0.3, 0.1, 1],
  handL: [0.52, 0.86, -0.4],
  elbowL: [-0.3, 0.1, -1],
  footR: [0, ANKLE, 0.27, 0.35],
  footL: [0.02, ANKLE, -0.27, -0.35],
})
/** 배를 뒤로 젖혔다가 통째로 들이받는다 */
const LEAN = pose(STAND, {
  hips: [-0.2, 0.44, 0, 0, -0.34, 0],
  head: [0, -0.16, 0],
  handR: [0.1, 1.5, 0.76],
  handL: [0.1, 1.5, -0.76],
  footR: [-0.16, ANKLE, 0.3, 0.4],
  footL: [0.14, ANKLE, -0.3, -0.4],
})
const BUTT = pose(STAND, {
  hips: [0.24, 0.42, 0, 0, 0.5, 0],
  head: [0, 0.2, 0],
  handR: [0.7, 0.7, 0.72],
  handL: [0.7, 0.7, -0.72],
  footR: [-0.14, ANKLE, 0.3, 0.4],
  footL: [0.24, ANKLE, -0.3, -0.4],
})
/** 들이받기 전에 앞으로 한 번 기우뚱한다 */
const TIP = pose(STAND, {
  hips: [0.05, 0.42, 0, 0, 0.14, 0.06],
  head: [0, 0.1, 0.05],
})
/** 들이받은 뒤 제 배의 무게에 뒤로 되튄다 */
const REBOUND = pose(STAND, {
  hips: [-0.04, 0.45, 0, 0.08, -0.14, 0.1],
  head: [0, -0.2, 0.1],
  handR: [0.4, 1.1, 0.7],
  handL: [0.4, 1.0, -0.7],
})
const BELLY = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.2, pose: TIP, ease: 'soft' },
    { at: 0.66, pose: LEAN, ease: 'soft' },
    { at: 0.88, pose: LEAN, ease: 'even' },
    { at: 1, pose: BUTT, ease: 'in' },
    { at: 2.0, pose: BUTT, ease: 'even' },
    { at: 2.5, pose: REBOUND, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
/** 온몸을 뒤로 젖혀 두 발이 뜨도록 치켜든다 */
const HOIST = pose(STAND, {
  hips: [-0.12, 0.92, 0, 0, -0.42, 0],
  head: [0, -0.3, 0],
  handR: [0.16, 2.0, 0.72],
  elbowR: [-0.2, -0.2, 1],
  handL: [0.16, 2.0, -0.72],
  elbowL: [-0.2, -0.2, -1],
  footR: [0.1, 0.56, 0.32, 0.5],
  footL: [0.16, 0.52, -0.32, -0.5],
})
/** 통째로 주저앉는다. 다리가 배 밑에 깔린다 */
const SQUASH = pose(STAND, {
  hips: [0.34, 0.24, 0, 0, 0.3, 0],
  head: [0, 0.3, 0],
  handR: [0.9, 0.34, 0.78],
  elbowR: [-0.2, 0.5, 1],
  handL: [0.9, 0.34, -0.78],
  elbowL: [-0.2, 0.5, -1],
  footR: [0.16, ANKLE, 0.44, 0.8],
  footL: [0.2, ANKLE, -0.44, -0.8],
})
const SLAM = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.3, pose: SQUASH, ease: 'soft' },
    { at: 0.62, pose: HOIST, ease: 'out' },
    { at: 0.9, pose: HOIST, ease: 'even' },
    { at: 1, pose: SQUASH, ease: 'in' },
    { at: 2.3, pose: SQUASH, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const STAGGER = pose(STAND, {
  hips: [-0.1, 0.45, 0, 0.1, -0.2, 0.18],
  head: [0.2, -0.3, 0.3],
  handR: [0.3, 1.3, 0.8],
  handL: [0.4, 1.1, -0.8],
})
const GAIT: Gait = { stance: 0.6, lift: 0.1, drag: 1, mid: 0 }

export const ashUrn: Visual = {
  height: 1.95,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 0.72,
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock } = act
    const attack = attackOf(act)
    if (attack) {
      const isSlam = attack.id === 'attack.urnSlam'
      sampleTrack(isSlam ? SLAM : BELLY, attack.tick, attack.stages, 1.3, out)
      // 들린 동안 안의 것이 덜컥거린다
      if (isSlam && attack.tick < attack.stages.windup) {
        const held = smooth(clamp01((attack.tick / attack.stages.windup - 0.5) / 0.2))
        out[POSE_AT.head + 1] += 0.09 * held * Math.sin(attack.tick * 1.1)
        out[POSE_AT.hips + 5] += 0.03 * held * Math.sin(attack.tick * 0.7)
      }
      return
    }
    if (motion === 'stagger' || motion === 'groggy') {
      mixPose(STAGGER, STAND, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
      return
    }
    out.set(STAND)
    if (motion !== 'walk' && motion !== 'run') {
      out[POSE_AT.hips + 5] += 0.03 * breath(clock, 2.9)
      // 안에서 무엇이 뒤척인다
      const stir = smooth(clamp01(4 * breath(clock, 4.7) - 3))
      out[POSE_AT.head + 1] += 0.16 * stir * Math.sin(clock * 31)
      out[POSE_AT.chest + 2] += 0.03 * stir * Math.sin(clock * 23)
      return
    }
    const turn = TAU * act.phase
    out[POSE_AT.hips + 5] += 0.17 * Math.sin(turn)
    out[POSE_AT.hips + 2] += 0.05 * Math.sin(turn)
    out[POSE_AT.hips + 1] += 0.03 * Math.cos(2 * turn)
    out[POSE_AT.hips + 3] -= 0.16 * Math.cos(turn)
    out[POSE_AT.hips + 4] += 0.05 * Math.cos(2 * turn - 0.6)
    out[POSE_AT.chest + 2] -= 0.05 * Math.sin(turn - 0.8)
    out[POSE_AT.head + 2] -= 0.2 * Math.sin(turn - 0.7)
    out[POSE_AT.head + 1] += 0.09 * Math.cos(2 * turn - 1.4)
    // 두 팔은 배를 안고 무게를 따라 쓸린다
    out[POSE_AT.handR] -= 0.09 * Math.cos(turn - 0.5)
    out[POSE_AT.handL] += 0.09 * Math.cos(turn - 0.5)
    out[POSE_AT.handR + 1] += 0.06 * Math.sin(turn)
    out[POSE_AT.handL + 1] -= 0.06 * Math.sin(turn)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
