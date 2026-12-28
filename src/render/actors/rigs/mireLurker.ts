// 물밑이(02의 9.8절, 04의 10.7절). 진흙과 물풀을 뒤집어쓰고 엎드린 넓은 쐐기에 긴 팔이 둘이다. 다리가 없어 팔로 끌며 온다.
// 잠기면 등과 물풀만 남는다. 솟으면 앞몸을 세우고, 오른팔을 뒤로 끝까지 뺐다가 앞을 통째로 후린다.
// 등뼈가 누워 있다. 뼈의 +y가 앞이고 −x가 등이다.
import {
  type Act,
  breath,
  clamp01,
  mixPose,
  POSE_AT,
  type Pose,
  sampleTrack,
  smooth,
  TAU,
  track,
} from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { isMoving, joints, LIMBLESS, reel } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.1,
  shin: 0.1,
  spineAt: 0.1,
  chestAt: 0.1,
  neck: [0.04, 0.5],
  shoulder: [0.02, 0.26, 0.66],
  upperArm: 0.7,
  lowerArm: 0.76,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
const PARTS: RigPart[] = [
  part('lurkerBack', 'chest', 'none', true),
  part('lurkerHead', 'head', 'none', true),
  part('lurkerHand', 'handR', 'none', true),
  part('lurkerHand', 'handL', 'none', true),
  ...joints({
    arm: [
      [1.75, 0.7],
      [1.45, 0.76],
    ],
  }),
]
const PALM = 0.3
const CROUCH = pose(null, {
  ...LIMBLESS,
  hips: [-0.16, 0.36, 0, 0, 1.44, 0],
  chest: [0, 0.02, 0],
  head: [0, 0.14, 0],
  handR: [0.86, PALM, 1.2],
  elbowR: [-0.5, 0.35, 1],
  handL: [0.86, PALM, -1.2],
  elbowL: [-0.5, 0.35, -1],
})
/** 잠겼다. 팔과 머리는 물 밑이고 등마루와 물풀만 나온다 */
export const SUNK = pose(CROUCH, {
  hips: [-0.16, -0.06, 0, 0, 1.56, 0],
  head: [0, 0.4, 0],
  handR: [0.5, -0.42, 1.0],
  elbowR: [-0.6, 0.1, 0.8],
  handL: [0.5, -0.42, -1.0],
  elbowL: [-0.6, 0.1, -0.8],
})
/** 앞몸을 세우고 오른팔을 뒤로 뺐다 */
const LOAD = pose(CROUCH, {
  hips: [-0.34, 0.6, 0.08, 0.62, 0.86, 0.1],
  head: [-0.5, 0.5, 0],
  handR: [-0.86, 0.95, 1.5],
  elbowR: [-0.4, 0.9, -0.5],
  handL: [0.62, PALM, -0.84],
})
const SWEEP = pose(CROUCH, {
  hips: [0.02, 0.48, 0, -0.1, 1.12, 0],
  head: [0.2, 0.3, 0],
  handR: [1.95, 0.5, 0.8],
  elbowR: [0, 0.6, 1],
  handL: [0.24, PALM, -1.2],
})
const PAST = pose(SWEEP, {
  hips: [0.04, 0.42, 0, -0.78, 1.2, -0.1],
  head: [0.5, 0.3, 0],
  handR: [1.5, 0.42, -1.05],
  elbowR: [0.9, 0.6, 0.4],
  handL: [-0.26, PALM, -1.2],
})
const STAGGER = pose(CROUCH, {
  hips: [-0.34, 0.5, 0, 0.3, 0.98, 0.26],
  head: [0.3, 0.7, 0],
  handR: [0.3, 0.9, 1.3],
  handL: [0.44, 0.6, -1.3],
})
const SWING = track(
  [
    { at: 0, pose: CROUCH, ease: 'even' },
    { at: 0.55, pose: LOAD, ease: 'soft' },
    { at: 0.86, pose: LOAD, ease: 'even' },
    { at: 1.06, pose: SWEEP, ease: 'in' },
    { at: 1.95, pose: PAST, ease: 'out' },
    { at: 2.4, pose: PAST, ease: 'even' },
    { at: 3, pose: CROUCH, ease: 'soft' },
  ],
  true,
)
/** 솟을 때 두 팔로 바닥을 짚어 몸을 떠민다 */
const HEAVE = pose(CROUCH, {
  hips: [-0.1, 0.72, 0, 0, 0.92, 0],
  head: [0, 0.3, 0],
  handR: [0.66, PALM, 1.0],
  handL: [0.66, PALM, -1.0],
})

/** 한 팔이 앞으로 나가 짚고 몸을 끈다 */
function haul(out: Pose, at: number, turn: number): void {
  const reach = Math.cos(turn)
  out[at] += 0.4 * reach
  out[at + 1] += 0.34 * Math.max(Math.sin(turn + Math.PI), 0)
}

export const mireLurker: Visual = {
  height: 0.8,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.5,
  pose(act: Act, out: Pose) {
    const { motion, clock } = act
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(SWING, attack.tick, attack.stages, 0.9, out)
      return
    }
    if (reel(act, STAGGER, CROUCH, out)) return
    if (motion === 'sunk') {
      out.set(SUNK)
      // 물결에 등이 느리게 오르내린다
      out[POSE_AT.hips + 1] += 0.035 * breath(clock, 3.7)
      out[POSE_AT.hips + 5] += 0.04 * breath(clock, 5.3)
      return
    }
    if (motion === 'rise') {
      const t = clamp01(act.tick / Math.max(act.ticks, 1))
      if (t < 0.55) mixPose(SUNK, HEAVE, smooth(t / 0.55), out)
      else mixPose(HEAVE, CROUCH, smooth((t - 0.55) / 0.45), out)
      return
    }
    out.set(CROUCH)
    out[POSE_AT.chest + 1] += 0.03 * breath(clock, 2.3)
    if (!isMoving(act)) {
      out[POSE_AT.head] += 0.25 * breath(clock, 4.3) ** 3
      return
    }
    const turn = TAU * act.phase
    haul(out, POSE_AT.handR, turn)
    haul(out, POSE_AT.handL, turn + Math.PI)
    out[POSE_AT.hips + 3] += 0.16 * Math.sin(turn)
    out[POSE_AT.hips + 5] += 0.08 * Math.cos(turn)
    out[POSE_AT.hips + 1] += 0.04 * Math.abs(Math.sin(turn))
    out[POSE_AT.head] -= 0.18 * Math.sin(turn - 0.5)
  },
}
