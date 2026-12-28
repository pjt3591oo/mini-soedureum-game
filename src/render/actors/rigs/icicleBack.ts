// 고드름등(02의 9.8절, 04의 10.7절). 둥글게 웅크린 네발의 등에 흰 고드름이 부챗살로 섰다. 뒤뚱거리며 거리를 두고,
// 쏘기 전에 바싹 엎드려 등을 부풀렸다가 한 번에 털어 낸다. 등뼈가 누워 있다. 뼈의 +y가 앞이고 −x가 등이다.
import {
  type Act,
  ANKLE,
  breath,
  clamp01,
  type Gait,
  POSE_AT,
  type Pose,
  sampleTrack,
  step,
  TAU,
  track,
} from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { isMoving, joints, reel } from './region.ts'
import { attackOf, part, type RigPart, SWELL, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.26,
  thigh: 0.26,
  shin: 0.28,
  spineAt: 0.12,
  chestAt: 0.16,
  neck: [0.06, 0.42],
  shoulder: [0.12, 0.2, 0.3],
  upperArm: 0.26,
  lowerArm: 0.3,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
const PARTS: RigPart[] = [
  part('rimeHump', 'chest', 'none', true),
  part('rimeSpines', 'chest', 'none', true, { swells: true }),
  part('rimeHead', 'head', 'none', true),
  ...joints({
    arm: [
      [1.7, 0.26],
      [1.4, 0.3],
    ],
    leg: [
      [1.8, 0.26],
      [1.4, 0.28],
    ],
    fist: 1.15,
    foot: 1.2,
  }),
]
const PAW = 0.1
const STAND = pose(null, {
  hips: [-0.32, 0.6, 0, 0, 1.5, 0],
  chest: [0, 0.06, 0],
  head: [0, 0.34, 0],
  handR: [0.34, PAW, 0.42],
  elbowR: [-0.9, 0.2, 0.5],
  handL: [0.34, PAW, -0.42],
  elbowL: [-0.9, 0.2, -0.5],
  footR: [-0.42, ANKLE, 0.38, 0.3],
  footL: [-0.42, ANKLE, -0.38, -0.3],
})
/** 엎드려 등을 부풀렸다 */
const PUFF = pose(STAND, {
  hips: [-0.38, 0.5, 0, 0, 1.72, 0],
  head: [0, 0.6, 0],
  handR: [0.32, PAW, 0.54],
  handL: [0.32, PAW, -0.54],
  footR: [-0.44, ANKLE, 0.48, 0.5],
  footL: [-0.44, ANKLE, -0.48, -0.5],
  tool: [0.34, 0, 0, 0, 0, 0],
})
/** 튕기듯 몸을 일으키며 털어 냈다. 고드름이 짧아졌다 */
const SHED = pose(STAND, {
  hips: [-0.26, 0.72, 0, 0, 1.3, 0],
  head: [0, 0.1, 0],
  handR: [0.44, 0.24, 0.46],
  handL: [0.44, 0.24, -0.46],
  tool: [-0.4, 0, 0, 0, 0, 0],
})
const SPENT = pose(STAND, {
  hips: [-0.34, 0.54, 0, 0, 1.6, 0],
  head: [0, 0.5, 0],
  tool: [-0.34, 0, 0, 0, 0, 0],
})
const STAGGER = pose(STAND, {
  hips: [-0.44, 0.62, 0, 0.3, 1.16, 0.3],
  head: [0.4, 0, 0.2],
  handR: [0.3, 0.44, 0.56],
  handL: [0.3, 0.2, -0.5],
})
const FAN = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.86, pose: PUFF, ease: 'soft' },
    { at: 0.95, pose: PUFF, ease: 'even' },
    { at: 1.1, pose: SHED, ease: 'in' },
    { at: 1.9, pose: SPENT, ease: 'out' },
    { at: 2.3, pose: SPENT, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const FORE: Gait = { stance: 0.52, lift: 0.12, drag: 1, mid: 0.32 }
const HIND: Gait = { ...FORE, mid: -0.42 }

export const icicleBack: Visual = {
  height: 1.35,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 0.8,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(FAN, attack.tick, attack.stages, 0.5, out)
      const { windup } = attack.stages
      if (attack.tick < windup) {
        // 부풀수록 잘게 떤다
        const t = clamp01(attack.tick / windup)
        out[SWELL] += 0.05 * t * Math.sin(attack.tick * 1.7)
        out[POSE_AT.hips + 5] += 0.03 * t * Math.sin(attack.tick * 1.3)
      }
      return
    }
    if (reel(act, STAGGER, STAND, out)) return
    out.set(STAND)
    out[SWELL] = 0.05 * breath(act.clock, 2.6)
    if (!isMoving(act)) {
      out[POSE_AT.head] += 0.35 * breath(act.clock, 4.1) ** 3
      out[POSE_AT.chest + 1] += 0.03 * breath(act.clock, 2.6)
      return
    }
    const turn = TAU * act.phase
    out[POSE_AT.hips + 5] += 0.1 * Math.sin(turn)
    out[POSE_AT.hips + 1] += 0.03 * Math.cos(2 * turn)
    out[POSE_AT.head] -= 0.14 * Math.sin(turn)
    step(out, POSE_AT.handR, act, 0.5, FORE, PAW)
    step(out, POSE_AT.handL, act, 0, FORE, PAW)
    step(out, POSE_AT.footR, act, 0, HIND, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, HIND, ANKLE)
  },
}
