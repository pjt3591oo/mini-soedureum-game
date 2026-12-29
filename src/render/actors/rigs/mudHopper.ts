// 진흙뜀이(02의 9.8절, 04의 10.7절). 바닥에 붙은 납작한 두꺼비다. 걷지 않고 뛴다. 뜬 높이는 규칙이 주고(act.aloft)
// 몸은 그만큼 뒷다리를 뻗는다. 내려올 때는 앞발을 내밀고, 내려앉으면 납작하게 눌렸다가 되튄다.
import {
  type Act,
  ANKLE,
  breath,
  clamp01,
  mixPose,
  POSE_AT,
  type Pose,
  sampleTrack,
  track,
} from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { joints, reel } from './region.ts'
import { soles } from './regionGait.ts'
import { attackOf, part, type RigPart, SWELL, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.3,
  thigh: 0.34,
  shin: 0.36,
  spineAt: 0,
  chestAt: 0,
  neck: [0.32, 0.06],
  shoulder: [0.28, 0, 0.34],
  upperArm: 0.2,
  lowerArm: 0.22,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
const PARTS: RigPart[] = [
  part('hopperBody', 'chest', 'none', true, { swells: true }),
  part('hopperHead', 'head', 'none', true),
  ...joints({
    kind: 'beast',
    arm: [
      [1.1, 0.2],
      [1, 0.22],
    ],
    leg: [
      [1.9, 0.34],
      [1.3, 0.36],
    ],
  }),
  ...soles('beast', 1.3),
]
/** 가장 높이 뜬 `aloft01`(data/regionFoes.ts의 HOP) */
const TOP = 0.28

const SQUAT = pose(null, {
  hips: [0, 0.31, 0, 0, -0.14, 0],
  head: [0, 0.1, 0],
  handR: [0.44, 0.05, 0.44],
  elbowR: [-0.2, 0.3, 1],
  handL: [0.44, 0.05, -0.44],
  elbowL: [-0.2, 0.3, -1],
  footR: [-0.1, ANKLE, 0.56, 0.7],
  footL: [-0.1, ANKLE, -0.56, -0.7],
})
/** 땅을 밀고 길게 펴졌다 */
const LEAP = pose(SQUAT, {
  hips: [0.1, 0.42, 0, 0, -0.42, 0],
  head: [0, 0.2, 0],
  handR: [0.3, 0.22, 0.46],
  handL: [0.3, 0.22, -0.46],
  footR: [-0.54, 0.02, 0.36, 0.4],
  footL: [-0.54, 0.02, -0.36, -0.4],
  toe: [0.9, 0.9],
  tool: [-0.08, 0, 0, 0, 0, 0],
})
/** 앞발을 내밀고 떨어진다. 뒷다리는 배 밑에 접혔다 */
const REACH = pose(SQUAT, {
  hips: [0.06, 0.42, 0, 0, 0.24, 0],
  head: [0, -0.34, 0],
  handR: [0.66, 0.16, 0.4],
  handL: [0.66, 0.16, -0.4],
  footR: [-0.34, 0.16, 0.5, 0.6],
  footL: [-0.34, 0.16, -0.5, -0.6],
  toe: [0.5, 0.5],
  tool: [-0.05, 0, 0, 0, 0, 0],
})
const COIL = pose(SQUAT, {
  hips: [-0.1, 0.24, 0, 0, -0.3, 0],
  head: [0, 0.34, 0],
  handR: [0.4, 0.05, 0.48],
  handL: [0.4, 0.05, -0.48],
  tool: [0.1, 0, 0, 0, 0, 0],
})
/** 떠나기 직전까지 더 눌린다 */
const COIL_DEEP = pose(COIL, {
  hips: [-0.15, 0.2, 0, 0, -0.36, 0],
  head: [0, 0.44, 0],
  tool: [0.15, 0, 0, 0, 0, 0],
})
/** 배로 땅을 찍어 옆으로 퍼졌다 */
const SPLAT = pose(SQUAT, {
  hips: [0.06, 0.19, 0, 0, 0.08, 0],
  head: [0, 0.3, 0],
  handR: [0.52, 0.05, 0.62],
  handL: [0.52, 0.05, -0.62],
  footR: [-0.2, ANKLE, 0.72, 0.9],
  footL: [-0.2, ANKLE, -0.72, -0.9],
  tool: [0.26, 0, 0, 0, 0, 0],
})
/** 눌린 몸이 한 번 되튀었다 */
const REBOUND = pose(SQUAT, {
  hips: [0.02, 0.36, 0, 0, -0.06, 0],
  head: [0, -0.16, 0],
  tool: [-0.05, 0, 0, 0, 0, 0],
})
/** 뛰다가 내려앉은 자세. 찍을 때보다 얕다 */
const LAND = pose(SQUAT, {
  hips: [0.08, 0.23, 0, 0, 0.06, 0],
  head: [0, 0.32, 0],
  handR: [0.5, 0.05, 0.52],
  handL: [0.5, 0.05, -0.52],
  tool: [0.13, 0, 0, 0, 0, 0],
})
const STAGGER = pose(SQUAT, {
  hips: [-0.16, 0.42, 0, 0.3, -0.72, 0.3],
  head: [0.3, -0.5, 0.3],
  handR: [0.3, 0.6, 0.46],
  handL: [0.3, 0.5, -0.5],
})
// 예고 44틱 가운데 마지막 20틱을 떠 있다
const STOMP = track(
  [
    { at: 0, pose: SQUAT, ease: 'even' },
    { at: 0.12, pose: REBOUND, ease: 'soft' },
    { at: 0.36, pose: COIL, ease: 'out' },
    { at: 0.5, pose: COIL_DEEP, ease: 'even' },
    { at: 0.6, pose: LEAP, ease: 'out' },
    { at: 0.76, pose: LEAP, ease: 'even' },
    { at: 0.92, pose: REACH, ease: 'soft' },
    { at: 1, pose: SPLAT, ease: 'in' },
    { at: 1.9, pose: SPLAT, ease: 'even' },
    { at: 2.3, pose: REBOUND, ease: 'soft' },
    { at: 2.6, pose: LAND, ease: 'soft' },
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
    // 빠르기는 뜬 높이보다 늦게 오른다. 아직 느리면 오르는 중이고, 땅에서 아직 빠르면 막 내려앉은 것이다
    const late = clamp01((act.speed - 3.6) / 1.1)
    const up = Math.min((1.6 * act.aloft) / TOP, 1)
    if (act.aloft > 0) {
      mixPose(LEAP, REACH, late, out)
      mixPose(late > 0.5 ? LAND : SQUAT, out, up, out)
      return
    }
    mixPose(SQUAT, LAND, clamp01(act.speed / 2.6), out)
    // 턱 밑이 부풀었다 꺼지고 이따금 고개를 까딱인다
    const croak = Math.max(breath(act.clock, 1.1), 0)
    out[SWELL] += 0.08 * croak
    out[POSE_AT.hips + 4] -= 0.05 * croak
    out[POSE_AT.head + 1] -= 0.12 * croak - 0.3 * Math.max(breath(act.clock, 3.7), 0) ** 9
    out[POSE_AT.head + 2] += 0.12 * breath(act.clock, 2.9) ** 3
  },
}
