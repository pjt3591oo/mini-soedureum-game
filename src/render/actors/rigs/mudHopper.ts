// 진흙뜀이(02의 9.8절, 04의 10.7절). 바닥에 붙은 납작한 두꺼비다. 걷지 않고 뛴다. 뜬 높이는 규칙이 주고(act.aloft)
// 몸은 그만큼 뒷다리를 뻗는다. 내려앉으면 옆으로 퍼진다.
import {
  type Act,
  ANKLE,
  breath,
  mixPose,
  POSE_AT,
  type Pose,
  sampleTrack,
  track,
} from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { joints, reel } from './region.ts'
import { attackOf, part, type RigPart, SWELL, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.3,
  thigh: 0.34,
  shin: 0.36,
  spineAt: 0,
  chestAt: 0,
  neck: [0.3, 0.1],
  shoulder: [0.28, 0, 0.34],
  upperArm: 0.2,
  lowerArm: 0.22,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
const PARTS: RigPart[] = [
  part('hopperBody', 'chest', 'none', true, { swells: true }),
  ...joints({
    arm: [
      [1.1, 0.2],
      [1, 0.22],
    ],
    leg: [
      [1.9, 0.34],
      [1.3, 0.36],
    ],
    foot: 1.35,
  }),
]
/** 가장 높이 뜬 `aloft01`(data/regionFoes.ts의 HOP) */
const TOP = 0.28

const SQUAT = pose(null, {
  hips: [0, 0.31, 0, 0, -0.14, 0],
  handR: [0.46, 0.05, 0.46],
  elbowR: [-0.2, 0.3, 1],
  handL: [0.46, 0.05, -0.46],
  elbowL: [-0.2, 0.3, -1],
  footR: [-0.1, ANKLE, 0.6, 0.7],
  footL: [-0.1, ANKLE, -0.6, -0.7],
})
const LEAP = pose(SQUAT, {
  hips: [0.1, 0.42, 0, 0, -0.32, 0],
  handR: [0.62, 0.4, 0.5],
  handL: [0.62, 0.4, -0.5],
  footR: [-0.5, 0.0, 0.42, 0.5],
  footL: [-0.5, 0.0, -0.42, -0.5],
  tool: [-0.08, 0, 0, 0, 0, 0],
})
const COIL = pose(SQUAT, {
  hips: [-0.1, 0.24, 0, 0, -0.3, 0],
  handR: [0.4, 0.05, 0.5],
  handL: [0.4, 0.05, -0.5],
  tool: [0.1, 0, 0, 0, 0, 0],
})
/** 배로 땅을 찍어 옆으로 퍼졌다 */
const SPLAT = pose(SQUAT, {
  hips: [0.06, 0.2, 0, 0, 0.06, 0],
  handR: [0.52, 0.05, 0.62],
  handL: [0.52, 0.05, -0.62],
  footR: [-0.2, ANKLE, 0.74, 0.9],
  footL: [-0.2, ANKLE, -0.74, -0.9],
  tool: [0.24, 0, 0, 0, 0, 0],
})
const STAGGER = pose(SQUAT, {
  hips: [-0.14, 0.4, 0, 0.3, -0.6, 0.25],
  handR: [0.3, 0.6, 0.5],
  handL: [0.3, 0.5, -0.56],
})
// 예고 44틱 가운데 마지막 20틱을 떠 있다
const STOMP = track(
  [
    { at: 0, pose: SQUAT, ease: 'even' },
    { at: 0.46, pose: COIL, ease: 'soft' },
    { at: 0.6, pose: LEAP, ease: 'out' },
    { at: 0.9, pose: LEAP, ease: 'even' },
    { at: 1, pose: SPLAT, ease: 'in' },
    { at: 1.9, pose: SPLAT, ease: 'even' },
    { at: 3, pose: SQUAT, ease: 'soft' },
  ],
  true,
)

export const mudHopper: Visual = {
  height: 0.75,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.2,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(STOMP, attack.tick, attack.stages, 0.5, out)
      if (attack.tick < 0.46 * attack.stages.windup) {
        out[POSE_AT.hips + 5] += 0.05 * Math.sin(attack.tick * 1.3)
      }
      return
    }
    if (reel(act, STAGGER, SQUAT, out)) return
    mixPose(SQUAT, LEAP, Math.min((1.6 * act.aloft) / TOP, 1), out)
    if (act.aloft > 0) return
    // 턱 밑이 부풀었다 꺼진다
    const croak = Math.max(breath(act.clock, 1.1), 0)
    out[SWELL] = 0.09 * croak
    out[POSE_AT.hips + 4] -= 0.05 * croak
  },
}
