// 도가니쥐(02의 9.9절, 04의 10.8절). 정강이 높이의 낮은 네발이 깨진 도가니를 지고 떼로 달린다.
// 위에서는 속이 벌건 고리 열둘이 흐르는 것으로 보인다. 도가니는 등에 묶인 짐이라 걸음마다 한 박자 늦게 출렁인다. 물기 전에는 엉덩이를 들어 도가니를 앞으로 쏟을 듯 기울인다.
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
import { attach, BONE_INDEX, type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, joints, reel } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.15,
  shin: 0.15,
  spineAt: 0,
  chestAt: 0,
  neck: [0.3, 0.02],
  shoulder: [0.2, -0.02, 0.1],
  upperArm: 0.14,
  lowerArm: 0.15,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle(p, bones) {
    // 도가니는 등에서 제 밑을 축으로 까딱인다
    const { chest, drape, hang } = BONE_INDEX
    const [pitch, roll] = [0.45 * p[POSE_AT.hang] - 0.2, 0.45 * p[POSE_AT.hang + 1]]
    attach(bones, chest, hang, -0.07, 0.12, 0, 0, pitch, roll)
    // 꼬리는 엉덩이에 물려 있다. 몸이 숙어도 떨어지지 않는다
    const [lift, sway] = [p[POSE_AT.drape], 0.6 * p[POSE_AT.drape + 1]]
    attach(bones, chest, drape, -0.29, 0.02, 0, sway, lift, 0)
  },
}
const PARTS: RigPart[] = [
  part('ratBody', 'chest', 'none', true),
  part('ratPot', 'hang', 'none', true),
  part('ratHead', 'head', 'none', true),
  part('ratTail', 'drape', 'none'),
  ...joints({
    kind: 'beast',
    arm: [
      [0.55, 0.14],
      [0.42, 0.15],
    ],
    leg: [
      [0.75, 0.15],
      [0.45, 0.15],
    ],
  }),
]
const PAW = 0.03
const SCURRY = pose(null, {
  hips: [0, 0.27, 0, 0, 0.04, 0],
  handR: [0.26, PAW, 0.14],
  elbowR: [-1, 0.2, 0.2],
  handL: [0.26, PAW, -0.14],
  elbowL: [-1, 0.2, -0.2],
  footR: [-0.14, ANKLE - 0.05, 0.16, 0.2],
  footL: [-0.14, ANKLE - 0.05, -0.16, -0.2],
})
const COIL = pose(SCURRY, {
  hips: [-0.1, 0.24, 0, 0, 0.3, 0],
  head: [0, -0.4, 0],
  handR: [0.2, PAW, 0.2],
  handL: [0.2, PAW, -0.2],
  drape: [0.45, 0],
  hang: [0.5, 0],
})
const LEAP = pose(SCURRY, {
  hips: [0.2, 0.36, 0, 0, -0.16, 0],
  head: [0, -0.3, 0],
  handR: [0.62, 0.3, 0.1],
  handL: [0.62, 0.3, -0.1],
  footR: [-0.26, 0.2, 0.12, 0],
  footL: [-0.26, 0.2, -0.12, 0],
  drape: [-0.25, 0],
  hang: [-0.7, 0],
})
/** 문 채로 앞발을 짚고 고개를 턴다. 도가니가 앞으로 쏠린다 */
const WORRY = pose(SCURRY, {
  hips: [0.16, 0.25, 0, 0.16, 0.2, 0.12],
  head: [0.5, 0.2, 0.3],
  handR: [0.42, PAW, 0.16],
  handL: [0.44, PAW, -0.14],
  hang: [1.0, 0.3],
})
const STAGGER = pose(SCURRY, {
  hips: [-0.12, 0.3, 0, 0.3, -0.5, 0.4],
  head: [0.3, 0.4, 0.3],
  handR: [0.2, 0.3, 0.24],
  handL: [0.24, 0.2, -0.22],
})
const BITE = track(
  [
    { at: 0, pose: SCURRY, ease: 'even' },
    { at: 0.6, pose: COIL, ease: 'soft' },
    { at: 0.86, pose: COIL, ease: 'even' },
    { at: 1, pose: LEAP, ease: 'in' },
    { at: 1.7, pose: LEAP, ease: 'even' },
    { at: 2.3, pose: WORRY, ease: 'soft' },
    { at: 3, pose: SCURRY, ease: 'soft' },
  ],
  true,
)
const FORE: Gait = { stance: 0.42, lift: 0.1, drag: 1, mid: 0.24 }
const HIND: Gait = { ...FORE, lift: 0.12, mid: -0.12 }

export const crucibleRat: Visual = {
  height: 0.6,
  frame: FRAME,
  parts: PARTS,
  cycle: (speed) => (speed > 2.6 ? 0.78 : 0.42),
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const { clock } = act
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(BITE, attack.tick, attack.stages, 0.3, out)
      out[HEAT] = 0.8 + 0.2 * Math.min(attack.tick / attack.stages.windup, 1)
      return
    }
    if (reel(act, STAGGER, SCURRY, out)) {
      out[HEAT] = 0.7
      return
    }
    out.set(SCURRY)
    out[HEAT] = 0.76 + 0.08 * breath(clock, 0.9)
    if (!isMoving(act)) {
      // 코를 쳐들고 잘게 킁킁대며 두리번거린다. 이따금 짐을 추켜올린다
      const heave = Math.max(breath(clock, 3.7) - 0.8, 0) * 5
      out[POSE_AT.head] = 0.6 * breath(clock, 1.9) ** 3
      out[POSE_AT.head + 1] = -0.2 + 0.1 * breath(clock, 0.4)
      out[POSE_AT.hips + 1] += 0.012 * breath(clock, 0.7) - 0.05 * heave * (1 - heave)
      out[POSE_AT.hips + 5] += 0.07 * breath(clock, 2.3) + 0.1 * heave * Math.sin(24 * clock)
      out[POSE_AT.hang + 1] = -0.5 * heave * Math.sin(24 * clock - 1)
      out[POSE_AT.drape] += 0.1 * breath(clock, 1.7)
      out[POSE_AT.drape + 1] = 0.4 * breath(clock, 1.3)
      return
    }
    // 두 앞발과 두 뒷발이 거의 함께 닿는 종종걸음이다. 등이 접혔다 펴지고 도가니는 내려앉을 때 앞뒤로 찧는다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.032 * Math.sin(turn)
    out[POSE_AT.hips + 3] += 0.08 * Math.sin(turn + 0.4)
    out[POSE_AT.hips + 4] += 0.17 * Math.sin(turn + 0.6)
    out[POSE_AT.hips + 5] += 0.1 * Math.cos(turn)
    out[POSE_AT.head + 1] -= 0.14 * Math.sin(turn - 0.3)
    out[POSE_AT.head] -= 0.07 * Math.sin(turn - 0.4)
    out[POSE_AT.hang] = 0.62 * Math.sin(turn - 1.4) + 0.16 * Math.sin(2 * turn - 0.8)
    out[POSE_AT.hang + 1] = 0.5 * Math.cos(turn - 1.5)
    out[POSE_AT.drape] += 0.24 * Math.sin(turn - 1.6)
    out[POSE_AT.drape + 1] += 0.34 * Math.cos(turn - 2.0)
    step(out, POSE_AT.handR, act, 0, FORE, PAW)
    step(out, POSE_AT.handL, act, 0.18, FORE, PAW)
    step(out, POSE_AT.footR, act, 0.5, HIND, ANKLE - 0.05)
    step(out, POSE_AT.footL, act, 0.68, HIND, ANKLE - 0.05)
  },
}
