// 물밑이(02의 9.8절, 04의 10.7절). 진흙과 물풀을 뒤집어쓰고 엎드린 넓은 쐐기에 긴 팔이 둘이다. 다리가 없어 팔로 끌며 온다.
// 짚은 손은 땅에 붙어 있고 몸이 그 손을 지나 쏠린다. 허리와 꼬리는 뒤에서 늦게 끌린다. 잠기면 등과 물풀만 남는다. 솟으면 앞몸을 세우고, 오른팔을 뒤로 끝까지 뺐다가 앞을 통째로 후린다.
// 등뼈가 누워 있다. 뼈의 +y가 앞이고 −x가 등이다.
import {
  type Act,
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
import { attach, BONE_INDEX, type Frame3, pose } from '../skeleton.ts'
import { isMoving, joints, LIMBLESS, reel } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.1,
  shin: 0.1,
  spineAt: 0.1,
  chestAt: 0.1,
  neck: [0.0, 0.6],
  shoulder: [0.02, 0.26, 0.66],
  upperArm: 0.7,
  lowerArm: 0.76,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle(p, bones) {
    // 꼬리는 골반 뒤에서 좌우로 따로 휜다
    const { hips, tail } = BONE_INDEX
    attach(bones, hips, tail, 0, -0.16, 0, 0, 0.4 * p[POSE_AT.drape], p[POSE_AT.drape + 1])
  },
}
const PARTS: RigPart[] = [
  part('lurkerBack', 'chest', 'none', true),
  part('lurkerHead', 'head', 'none', true),
  part('lurkerTail', 'tail', 'none'),
  part('lurkerHand', 'handR', 'none', true),
  part('lurkerHand', 'handL', 'none', true),
  ...joints({
    kind: 'lump',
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
  drape: [0, -0.5],
})
/** 후리기 바로 앞의 작은 반대 동작. 앞으로 숙이며 오른손을 짚어 민다 */
const DIP = pose(CROUCH, {
  hips: [-0.06, 0.32, 0, -0.16, 1.54, -0.06],
  head: [0.2, 0.0, 0],
  handR: [1.02, PALM, 1.0],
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
  drape: [0, 0.7],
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
    { at: 0.14, pose: DIP, ease: 'soft' },
    { at: 0.6, pose: LOAD, ease: 'soft' },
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

/** 디딘 손은 몸이 나아간 만큼 뒤로 간다 */
const HAUL: Gait = { stance: 0.56, lift: 0.36, drag: 1, mid: 0.84 }

export const mireLurker: Visual = {
  height: 0.8,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.4,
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
      out[POSE_AT.drape + 1] = 0.3 * breath(clock, 4.3)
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
      // 숨에 어깨가 들리고, 이따금 고개를 들어 한쪽을 더듬는다. 왼손은 진흙을 긁는다
      out[POSE_AT.hips + 1] += 0.025 * breath(clock, 2.3)
      out[POSE_AT.hips + 5] += 0.04 * breath(clock, 3.9)
      out[POSE_AT.head] += 0.45 * breath(clock, 5.7) ** 3
      out[POSE_AT.head + 1] -= 0.22 * Math.max(breath(clock, 5.7), 0) ** 2
      const scrape = Math.max(breath(clock, 4.1), 0)
      out[POSE_AT.handL] -= 0.2 * scrape
      out[POSE_AT.handL + 1] += 0.1 * scrape * (1 - scrape)
      out[POSE_AT.drape + 1] = 0.16 * breath(clock, 4.9)
      return
    }
    const turn = TAU * act.phase
    step(out, POSE_AT.handR, act, 0, HAUL, PALM)
    step(out, POSE_AT.handL, act, 0.5, HAUL, PALM)
    // 짚은 팔 쪽으로 몸이 실리고, 끌어당기는 힘에 앞몸이 두 번 솟는다
    out[POSE_AT.hips] += 0.07 * Math.sin(2 * turn - 0.6)
    out[POSE_AT.hips + 1] += 0.05 * Math.cos(2 * turn - 1.6)
    out[POSE_AT.hips + 2] += 0.07 * Math.sin(turn)
    out[POSE_AT.hips + 3] += 0.17 * Math.cos(turn - 0.5)
    out[POSE_AT.hips + 4] -= 0.07 * Math.cos(2 * turn - 1.6)
    out[POSE_AT.chest + 2] += 0.16 * Math.sin(turn - 0.4)
    out[POSE_AT.head] -= 0.24 * Math.cos(turn - 1.3)
    out[POSE_AT.head + 1] += 0.12 * Math.cos(2 * turn - 2.4)
    out[POSE_AT.drape + 1] = 0.42 * Math.cos(turn - 2.2)
  },
}
