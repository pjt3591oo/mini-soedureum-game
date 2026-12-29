// 그을음꾼(02의 9.9절, 04의 10.8절). 웅크린 마른 몸이 굴뚝솔을 머리 위로 세워 들고 종종걸음을 친다. 위에서는 가시
// 돋친 검은 바퀴다. 떨어질 때는 솔을 아래로 향하고 다리를 접으며, 내려선 뒤에 솔을 휘둘러 그을음을 턴다.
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
  step,
  TAU,
  track,
} from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, joints, reel } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.11,
  thigh: 0.4,
  shin: 0.42,
  spineAt: 0.08,
  chestAt: 0.12,
  neck: [0.1, 0.5],
  shoulder: [0, 0.38, 0.23],
  upperArm: 0.36,
  lowerArm: 0.4,
  grip: 0.02,
  hangAt: 0,
  toolFree: false,
}
const PARTS: RigPart[] = [
  part('sweepBody', 'chest', 'none', true),
  part('sweepTails', 'drape', 'none'),
  part('sweepHead', 'head', 'none', true),
  part('sweepBrush', 'tool', 'none', true),
  ...joints({
    kind: 'rag',
    fist: 0.9,
    arm: [
      [0.8, 0.36],
      [0.75, 0.4],
    ],
    leg: [
      [1, 0.4],
      [0.8, 0.42],
    ],
    foot: 0.85,
  }),
]
const CROUCH = pose(null, {
  hips: [-0.1, 0.72, 0, 0, 0.42, 0],
  spine: [0, 0.14, 0],
  chest: [0, 0.16, 0],
  head: [0, -0.5, 0],
  handR: [0.06, 1.16, 0.34],
  elbowR: [-0.6, -0.4, 0.8],
  handL: [0.34, 0.7, -0.3],
  elbowL: [-0.6, 0.1, -0.9],
  footR: [-0.12, ANKLE, 0.22, 0.5],
  footL: [0.14, ANKLE, -0.2, -0.3],
  tool: [0, 0, 0, 0, -0.34, 0],
})
/** 떨어지는 중. 솔을 아래로 내밀고 다리를 접었다 */
const DROP = pose(CROUCH, {
  hips: [-0.1, 1.0, 0, 0, 0.5, 0],
  head: [0, -0.2, 0],
  handR: [0.24, 0.92, 0.16],
  handL: [0.2, 1.2, -0.06],
  footR: [-0.3, 0.72, 0.26, 0.5],
  footL: [-0.16, 0.6, -0.24, -0.3],
  tool: [0, 0, 0, 0, 2.7, 0],
  drape: [1.1, 0],
})
const LOAD = pose(CROUCH, {
  hips: [-0.2, 0.74, 0, 0.7, 0.24, 0],
  chest: [0.4, 0, 0],
  head: [-0.9, -0.3, 0],
  handR: [-0.3, 1.2, 0.5],
  handL: [-0.02, 1.14, 0.36],
  elbowL: [0.2, -0.4, -0.9],
  footR: [-0.36, ANKLE, 0.26, 0.8],
  tool: [0, 0, 0, 2.3, 1.2, 0],
  drape: [0.2, 0.4],
})
/** 짊어지기 앞에 솔을 왼쪽 아래로 찌른다 */
const POKE = pose(CROUCH, {
  hips: [-0.04, 0.66, 0, -0.3, 0.5, 0],
  chest: [-0.2, 0.1, 0],
  tool: [0, 0, 0, -0.3, 0.2, 0],
})
const SWEPT = pose(CROUCH, {
  hips: [0.08, 0.64, 0, -0.6, 0.5, 0],
  chest: [-0.4, 0.1, 0],
  head: [0.7, -0.5, 0],
  handR: [0.52, 0.72, -0.12],
  handL: [0.4, 0.78, -0.34],
  footR: [-0.3, ANKLE, 0.26, 0.4],
  footL: [0.36, ANKLE, -0.24, -0.4],
  tool: [0, 0, 0, -0.8, 1.5, 0],
  drape: [-0.1, -0.5],
})
/** 떨어져 솔로 바닥을 찍었다 */
const PLANT = pose(CROUCH, {
  hips: [-0.06, 0.52, 0, 0, 0.7, 0],
  head: [0, -0.7, 0],
  handR: [0.3, 0.92, 0.16],
  handL: [0.26, 1.1, -0.06],
  footR: [-0.3, ANKLE, 0.34, 0.7],
  footL: [-0.1, ANKLE, -0.34, -0.7],
  tool: [0, 0, 0, 0, 2.6, 0],
})
const STAGGER = pose(CROUCH, {
  hips: [-0.2, 0.8, 0, 0.2, -0.1, 0.16],
  head: [0.3, -0.5, 0.3],
  handL: [0.2, 1.2, -0.5],
  tool: [0, 0, 0, 0.6, -0.8, 0],
})
const SWEEP = track([
  { at: 0, pose: CROUCH, ease: 'even' },
  { at: 0.16, pose: POKE, ease: 'soft' },
  { at: 0.64, pose: LOAD, ease: 'soft' },
  { at: 0.88, pose: LOAD, ease: 'even' },
  { at: 1.5, pose: SWEPT, ease: 'out' },
  { at: 2.3, pose: SWEPT, ease: 'even' },
  { at: 3, pose: CROUCH, ease: 'soft' },
])
/** 처음 떨어질 때는 예고의 첫 틱부터 떠 있다. 웅크린 자세가 보이지 않는다 */
const FALL = track([
  { at: 0, pose: CROUCH, ease: 'even' },
  { at: 0.4, pose: DROP, ease: 'soft' },
  { at: 0.96, pose: DROP, ease: 'even' },
  { at: 1.2, pose: PLANT, ease: 'out' },
  { at: 2.3, pose: PLANT, ease: 'even' },
  { at: 3, pose: CROUCH, ease: 'soft' },
])
const GAIT: Gait = { stance: 0.46, lift: 0.14, drag: 1, mid: 0 }

export const sootSweep: Visual = {
  height: 1.7,
  frame: FRAME,
  parts: PARTS,
  cycle: (speed) => (speed > 2.6 ? 1.4 : 0.9),
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      const isFall = attack.id === 'attack.sweepDrop'
      sampleTrack(isFall ? FALL : SWEEP, attack.tick, attack.stages, 0.6, out)
      if (isFall && act.aloft > 0.3) mixPose(out, DROP, clamp01((act.aloft - 0.3) * 4), out)
      out[HEAT] = 0.8
      return
    }
    if (reel(act, STAGGER, CROUCH, out)) {
      out[HEAT] = 0.7
      return
    }
    out.set(CROUCH)
    if (act.aloft > 0) mixPose(CROUCH, DROP, clamp01(act.aloft * 4), out)
    out[HEAT] = 0.7
    if (act.aloft > 0) return
    const { clock } = act
    if (!isMoving(act)) {
      // 고개를 새처럼 뚝뚝 꺾어 보고, 이따금 솔을 털어 그을음을 떨군다
      const shake = Math.max(breath(clock, 4.7) - 0.8, 0) * 5
      out[POSE_AT.head] = 0.6 * Math.tanh(4 * breath(clock, 2.7))
      out[POSE_AT.head + 2] = 0.22 * Math.tanh(4 * breath(clock + 0.4, 3.9))
      out[POSE_AT.hips + 1] += 0.02 * breath(clock, 1.7)
      out[POSE_AT.chest + 1] += 0.05 * breath(clock, 1.7)
      out[POSE_AT.handL + 1] += 0.05 * breath(clock, 2.1)
      out[POSE_AT.tool + 3] = 0.3 * shake
      out[POSE_AT.tool + 4] += 0.1 * shake * Math.sin(28 * clock)
      out[POSE_AT.tool + 5] = 0.5 * clock
      out[POSE_AT.drape + 1] = 0.08 * breath(clock, 3.1)
      return
    }
    // 무릎을 굽힌 채 잰걸음을 친다. 어깨가 골반과 엇갈려 돌고 솔은 머리 위에서 늦게 휘청인다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.05 * Math.cos(2 * turn) - 0.03
    out[POSE_AT.hips + 2] += 0.04 * Math.sin(turn)
    out[POSE_AT.hips + 3] -= 0.16 * Math.cos(turn)
    out[POSE_AT.hips + 5] += 0.1 * Math.sin(turn)
    out[POSE_AT.chest] += 0.24 * Math.cos(turn - 0.5)
    out[POSE_AT.chest + 2] -= 0.12 * Math.sin(turn - 0.4)
    out[POSE_AT.head] -= 0.14 * Math.cos(turn - 0.9)
    out[POSE_AT.head + 1] += 0.1 * Math.cos(2 * turn - 1.2)
    out[POSE_AT.handL] -= 0.24 * Math.cos(turn - 0.3)
    out[POSE_AT.handL + 1] += 0.08 * Math.sin(turn)
    out[POSE_AT.handR + 1] += 0.04 * Math.cos(2 * turn - 0.6)
    out[POSE_AT.tool + 3] += 0.16 * Math.sin(turn - 0.9)
    out[POSE_AT.tool + 4] += 0.09 * Math.cos(2 * turn - 1.4)
    out[POSE_AT.tool + 5] = 0.5 * clock
    out[POSE_AT.drape] = 0.24 + 0.12 * Math.cos(2 * turn - 1.6)
    out[POSE_AT.drape + 1] = 0.2 * Math.sin(turn - 1.3)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
