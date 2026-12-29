// 입거푸집(02의 9.8절, 04의 10.7절). 뒤의 경첩으로 이어진 거푸집 두 쪽이 세로로 물려 여닫힌다. 속에 덜 식은 쇳물이 비친다.
// 진흙뜀이처럼 뛰어 다닌다(act.aloft). 뜨면 두 쪽이 벌어지고 내려앉으면 닫힌다. 물기 전에는 책처럼 활짝 펼친다.
import { HOP } from '../../../data/regionFoes.ts'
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
import { attach, BONE_INDEX, type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, joints, reel } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

/** 한 쪽이 벌어진 각(라디안)을 적는 칸 */
export const OPEN = POSE_AT.tool + 1

const FRAME: Frame3 = {
  hipHalf: 0.2,
  thigh: 0.28,
  shin: 0.3,
  spineAt: 0.1,
  chestAt: 0.1,
  neck: [0, 0.6],
  shoulder: [0, 0, 0.1],
  upperArm: 0.1,
  lowerArm: 0.1,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle(p, bones) {
    const { chest, tool, hang } = BONE_INDEX
    attach(bones, chest, tool, 0, 0, 0, p[OPEN], 0, 0)
    attach(bones, chest, hang, 0, 0, 0, -p[OPEN], 0, 0)
  },
}
const PARTS: RigPart[] = [
  part('moldRight', 'tool', 'none', true),
  part('moldLeft', 'hang', 'none', true),
  part('moldHinge', 'chest', 'none', true),
  part('moldChain', 'drape', 'none', true, { at: [-0.16, 0.42, -0.2], scale: [1.2, 1, 1.2] }),
  ...joints({
    kind: 'iron',
    leg: [
      [1.7, 0.28],
      [1.55, 0.3],
    ],
    foot: 1.35,
  }),
]
const NO_ARMS = {
  ...{ handR: [0, 0, 0.2], elbowR: [1, 0, 0] },
  ...{ handL: [0, 0, -0.2], elbowL: [1, 0, 0] },
} as const
const STAND = pose(null, {
  ...NO_ARMS,
  hips: [-0.34, 0.6, 0, 0, 0.02, 0],
  footR: [-0.2, ANKLE, 0.3, 0.5],
  footL: [-0.2, ANKLE, -0.3, -0.5],
  tool: [0, 0.05, 0, 0, 0, 0],
})
/** 뜬 몸. 무거운 두 쪽이 벌어지고 다리가 처진다 */
const LEAP = pose(STAND, {
  hips: [-0.28, 0.74, 0, 0, -0.2, 0],
  footR: [-0.46, 0.2, 0.24, 0.4],
  footL: [-0.46, 0.2, -0.24, -0.4],
  tool: [0, 0.5, 0, 0, 0, 0],
})
const SQUAT = pose(STAND, {
  hips: [-0.36, 0.5, 0, 0, 0.12, 0],
  footR: [-0.16, ANKLE, 0.36, 0.7],
  footL: [-0.16, ANKLE, -0.36, -0.7],
  tool: [0, 0.0, 0, 0, 0, 0],
})
/** 두 쪽을 책처럼 펼치고 뒤로 물러앉았다 */
const GAPE = pose(STAND, {
  hips: [-0.52, 0.54, 0, 0, -0.26, 0],
  footR: [-0.34, ANKLE, 0.36, 0.7],
  footL: [-0.34, ANKLE, -0.36, -0.7],
  tool: [0, 1.32, 0, 0, 0, 0],
})
const WIDE = pose(GAPE, {
  hips: [-0.58, 0.52, 0, 0, -0.34, 0],
  tool: [0, 1.5, 0, 0, 0, 0],
})
/** 몸을 던져 다물었다 */
const SNAP = pose(STAND, {
  hips: [0.34, 0.64, 0, 0, 0.26, 0],
  footR: [0.4, ANKLE + 0.02, 0.32, 0.5],
  footL: [0.54, ANKLE, -0.32, -0.5],
  tool: [0, 0, 0, 0, 0, 0],
})
/** 문 채로 무게에 끌려 앞이 땅에 닿았다 */
const CHEW = pose(SNAP, { hips: [0.36, 0.56, 0, 0, 0.42, 0.1] })
const STAGGER = pose(STAND, {
  hips: [-0.5, 0.58, 0.05, 0.3, -0.34, 0.26],
  footR: [-0.4, ANKLE + 0.04, 0.32, 0.4],
  tool: [0, 0.8, 0, 0, 0, 0],
})
const BITE = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.12, pose: SQUAT, ease: 'soft' },
    { at: 0.5, pose: GAPE, ease: 'out' },
    { at: 0.9, pose: WIDE, ease: 'even' },
    { at: 1.02, pose: SNAP, ease: 'in' },
    { at: 1.6, pose: CHEW, ease: 'out' },
    { at: 2.4, pose: CHEW, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)

export const moldMaw: Visual = {
  height: 1.45,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.2,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const { clock } = act
    const attack = attackOf(act)
    if (attack) {
      const { tick, stages } = attack
      const { windup, strike, recover } = stages
      sampleTrack(BITE, tick, stages, 0.5, out)
      const after = (tick - windup - strike) / recover
      // 두 번 씹고 나서야 놓는다
      if (after > 0.05 && after < 0.45) {
        const chew = Math.sin(Math.PI * 2 * ((after - 0.05) / 0.4)) ** 2
        out[OPEN] += 0.2 * chew
        out[POSE_AT.hips + 5] += 0.07 * Math.sin(Math.PI * 4 * after)
      }
      out[HEAT] = 0.5 + 0.5 * clamp01(tick / windup)
      return
    }
    if (reel(act, STAGGER, STAND, out)) {
      out[HEAT] = 0.8
      return
    }
    const up = clamp01((1.5 * act.aloft) / HOP.height)
    if (act.aloft > 0) {
      mixPose(STAND, LEAP, up, out)
      out[HEAT] = 0.6 + 0.2 * up
      return
    }
    out.set(STAND)
    out[HEAT] = 0.55 + 0.1 * breath(clock, 1.7)
    // 숨 쉬듯 틈이 벌어졌다가 이따금 딱 다문다
    const idle = Math.max(breath(clock, 3.4), 0)
    out[OPEN] += 0.13 * idle ** 2
    out[POSE_AT.hips + 1] += 0.02 * breath(clock, 2.3)
    out[POSE_AT.hips + 5] += 0.04 * breath(clock, 4.1)
  },
}
