// 찌끼게(02의 9.8절, 04의 10.7절). 옆으로 1.6 m인 납작한 껍데기에 다리 여섯과 큰 집게 둘이다. 옆으로 걷는다.
// 다리는 한쪽 셋이 한 파트라, 두 묶음이 번갈아 앞뒤로 젓는다.
import { type Act, breath, POSE_AT, type Pose, sampleTrack, TAU, track } from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, joints, reel, spin } from './region.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.2,
  thigh: 0.2,
  shin: 0.2,
  spineAt: 0,
  chestAt: 0.02,
  neck: [0.3, 0.1],
  shoulder: [0.24, 0.0, 0.52],
  upperArm: 0.42,
  lowerArm: 0.4,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  // 두 다리 묶음은 몸의 자리에서 위축으로 젓는다
  settle(p, bones) {
    const swing = p[POSE_AT.drape]
    spin(bones, 'hips', 'drape', 1, swing)
    spin(bones, 'hips', 'tail', 1, -swing + p[POSE_AT.drape + 1])
  },
}
const PARTS: RigPart[] = [
  part('crabShell', 'chest', 'none', true),
  part('crabLegs', 'drape', 'none'),
  part('crabLegs', 'tail', 'none', false, { basis: turned(Math.PI) }),
  part('crabClaw', 'handR', 'none', true, { scale: [1.25, 1.2, 1.25] }),
  part('crabClaw', 'handL', 'none', true, { scale: [1, 0.95, 1] }),
  ...joints({
    arm: [
      [1.1, 0.42],
      [1.1, 0.4],
    ],
  }),
]
const STAND = pose(null, {
  hips: [0, 0.42, 0, 0, 0, 0],
  handR: [0.76, 0.5, 0.62],
  elbowR: [0.3, 0.6, 1],
  handL: [0.72, 0.46, -0.6],
  elbowL: [0.3, 0.6, -1],
})
/** 큰 집게를 옆 뒤로 한껏 벌렸다 */
const OPEN = pose(STAND, {
  hips: [-0.12, 0.5, 0, 0.7, -0.12, -0.12],
  handR: [-0.1, 1.0, 1.24],
  elbowR: [-0.6, 0.8, 0.6],
  handL: [0.76, 0.6, -0.3],
})
const SWEEP = pose(STAND, {
  hips: [0.14, 0.34, 0, -0.1, 0.1, 0.06],
  handR: [1.02, 0.36, 0.3],
  elbowR: [0, 0.7, 1],
  handL: [0.3, 0.5, -0.9],
})
const PAST = pose(SWEEP, {
  hips: [0.1, 0.34, 0, -0.9, 0.06, 0.06],
  handR: [0.66, 0.32, -0.76],
  elbowR: [0.6, 0.7, 0.6],
  handL: [-0.3, 0.6, -0.9],
})
const STAGGER = pose(STAND, {
  hips: [-0.12, 0.46, 0, 0.2, -0.3, 0.24],
  handR: [0.4, 1.0, 0.9],
  handL: [0.4, 0.9, -0.9],
})
const CLAW = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.6, pose: OPEN, ease: 'soft' },
    { at: 0.86, pose: OPEN, ease: 'even' },
    { at: 1.1, pose: SWEEP, ease: 'in' },
    { at: 1.9, pose: PAST, ease: 'out' },
    { at: 2.4, pose: PAST, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)

export const slagCrab: Visual = {
  height: 0.85,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 0.8,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(CLAW, attack.tick, attack.stages, 0.8, out)
      out[HEAT] = 0.8
      return
    }
    if (reel(act, STAGGER, STAND, out)) {
      out[HEAT] = 0.7
      return
    }
    out.set(STAND)
    out[HEAT] = 0.66 + 0.1 * breath(act.clock, 1.9)
    // 집게를 번갈아 딱딱거린다
    out[POSE_AT.handR + 1] += 0.07 * breath(act.clock, 0.9)
    out[POSE_AT.handL + 1] += 0.07 * breath(act.clock, 1.1)
    if (!isMoving(act)) return
    const turn = TAU * act.phase
    out[POSE_AT.drape] = 0.3 * Math.sin(turn)
    out[POSE_AT.drape + 1] = 0.12 * Math.sin(2 * turn)
    out[POSE_AT.hips + 1] += 0.035 * Math.abs(Math.sin(turn))
    out[POSE_AT.hips + 5] += 0.07 * Math.sin(turn)
  },
}
