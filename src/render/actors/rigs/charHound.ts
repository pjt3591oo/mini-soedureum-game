// 숯개(02의 9.8절, 04의 10.7절). 좁고 긴 네발이다. 검은 몸의 등줄기를 따라 불씨가 비쳐 위에서는 불빛 한 줄로 읽힌다.
// 등뼈가 누워 있다. 뼈의 +y가 앞이고 +x가 배 쪽이다.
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
  hipHalf: 0.12,
  thigh: 0.36,
  shin: 0.4,
  spineAt: 0.12,
  chestAt: 0.24,
  neck: [-0.08, 0.46],
  shoulder: [0.1, 0.26, 0.13],
  upperArm: 0.32,
  lowerArm: 0.4,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
const PARTS: RigPart[] = [
  part('houndRear', 'hips', 'none', true),
  part('houndFore', 'chest', 'none', true),
  part('houndHead', 'head', 'none', true),
  part('houndTail', 'drape', 'none'),
  ...joints({
    arm: [
      [1.05, 0.32],
      [0.7, 0.4],
    ],
    leg: [
      [1.3, 0.36],
      [0.72, 0.4],
    ],
  }),
]
const PAW = 0.03
const PROWL = pose(null, {
  hips: [-0.42, 0.64, 0, 0, 1.52, 0],
  chest: [0, 0.04, 0],
  head: [0, 0.16, 0],
  handR: [0.36, PAW, 0.17],
  elbowR: [-1, 0.2, 0.1],
  handL: [0.36, PAW, -0.17],
  elbowL: [-1, 0.2, -0.1],
  footR: [-0.56, ANKLE - 0.04, 0.18, 0.1],
  footL: [-0.56, ANKLE - 0.04, -0.18, -0.1],
  drape: [0.1, 0],
})
/** 앞몸을 낮추고 엉덩이를 들었다 */
const CROUCH = pose(PROWL, {
  hips: [-0.54, 0.6, 0, 0, 1.8, 0],
  head: [0, -0.3, 0],
  handR: [0.32, PAW, 0.26],
  handL: [0.32, PAW, -0.26],
  footR: [-0.5, ANKLE, 0.22, 0.2],
  footL: [-0.5, ANKLE, -0.22, -0.2],
  drape: [-0.5, 0],
})
const LUNGE = pose(PROWL, {
  hips: [-0.3, 0.74, 0, 0, 1.46, 0],
  head: [0, -0.34, 0],
  handR: [0.86, 0.42, 0.14],
  handL: [0.86, 0.36, -0.14],
  footR: [-0.98, 0.4, 0.16, 0.1],
  footL: [-0.98, 0.34, -0.16, -0.1],
  drape: [0.3, 0],
})
/** 물어 비튼다 */
const BITE = pose(PROWL, {
  hips: [-0.3, 0.6, 0, 0, 1.62, 0],
  head: [0.4, 0.4, 0.4],
  handR: [0.66, PAW, 0.24],
  handL: [0.6, PAW, -0.24],
  footR: [-0.4, ANKLE, 0.2, 0.1],
  footL: [-0.5, ANKLE, -0.2, -0.1],
  drape: [-0.3, 0.4],
})
const STAGGER = pose(PROWL, {
  hips: [-0.54, 0.6, 0.05, 0.4, 1.3, 0.3],
  head: [0.4, -0.4, 0.3],
  handR: [0.26, 0.3, 0.36],
  footL: [-0.66, ANKLE, -0.3, -0.2],
})
const SNAP = track(
  [
    { at: 0, pose: PROWL, ease: 'even' },
    { at: 0.5, pose: CROUCH, ease: 'soft' },
    { at: 0.83, pose: CROUCH, ease: 'even' },
    { at: 0.94, pose: LUNGE, ease: 'out' },
    { at: 1.3, pose: LUNGE, ease: 'even' },
    { at: 1.75, pose: BITE, ease: 'in' },
    { at: 2.4, pose: BITE, ease: 'even' },
    { at: 3, pose: PROWL, ease: 'soft' },
  ],
  true,
)
const FORE: Gait = { stance: 0.36, lift: 0.2, drag: 1, mid: 0.36 }
const HIND: Gait = { ...FORE, mid: -0.5 }

export const charHound: Visual = {
  height: 0.95,
  frame: FRAME,
  parts: PARTS,
  cycle: (speed) => (speed > 2.6 ? 1.9 : 1),
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(SNAP, attack.tick, attack.stages, 0.5, out)
      const { windup } = attack.stages
      out[HEAT] = 0.7 + 0.3 * Math.min(attack.tick / windup, 1)
      if (attack.tick < 0.83 * windup) out[POSE_AT.hips + 5] += 0.03 * Math.sin(attack.tick * 1.7)
      return
    }
    if (reel(act, STAGGER, PROWL, out)) {
      out[HEAT] = 0.7
      return
    }
    out.set(PROWL)
    out[HEAT] = 0.74 + 0.08 * breath(act.clock, 1.3)
    if (!isMoving(act)) {
      out[POSE_AT.chest + 1] += 0.03 * breath(act.clock, 0.8)
      out[POSE_AT.head] += 0.4 * breath(act.clock, 3.7) ** 3
      out[POSE_AT.drape + 1] += 0.3 * breath(act.clock, 1.1)
      return
    }
    // 앞의 둘과 뒤의 둘이 번갈아 나가며 등이 접혔다 펴진다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.05 * Math.sin(turn)
    out[POSE_AT.hips + 4] += 0.16 * Math.sin(turn + 0.6)
    out[POSE_AT.chest + 1] -= 0.22 * Math.sin(turn)
    out[POSE_AT.head + 1] += 0.12 * Math.sin(turn - 0.6)
    out[POSE_AT.drape] += 0.2 * Math.sin(turn - 1.2)
    step(out, POSE_AT.handR, act, 0, FORE, PAW)
    step(out, POSE_AT.handL, act, 0.14, FORE, PAW)
    step(out, POSE_AT.footR, act, 0.5, HIND, ANKLE - 0.04)
    step(out, POSE_AT.footL, act, 0.64, HIND, ANKLE - 0.04)
  },
}
