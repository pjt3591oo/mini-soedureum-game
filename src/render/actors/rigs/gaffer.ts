// 갈고리꾼(02의 9.8절, 04의 10.7절). 삿갓을 쓴 마른 몸이 몸보다 긴 장대를 앞으로 비껴 든다. 위에서는 밝은 원과 긴 줄이다.
// 찌를 때는 장대가 손 안에서 미끄러져 띠의 끝까지 나간다.
import {
  type Act,
  ANKLE,
  breath,
  type Gait,
  POSE_AT,
  type Pose,
  sampleTrack,
  TAU,
  track,
} from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { isMoving, joints, reel } from './region.ts'
import { soles, stride, tread } from './regionGait.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.53,
  shin: 0.53,
  spineAt: 0.1,
  chestAt: 0.14,
  neck: [0.04, 0.54],
  shoulder: [0, 0.4, 0.21],
  upperArm: 0.4,
  lowerArm: 0.42,
  grip: 0.02,
  hangAt: 0,
  toolFree: false,
}
const PARTS: RigPart[] = [
  part('gafferCoat', 'chest', 'none', true),
  part('gafferSkirt', 'drape', 'none'),
  part('gafferHat', 'head', 'none', true),
  part('gaffPole', 'tool', 'none', true),
  ...joints({
    kind: 'rag',
    fist: 0.95,
    arm: [
      [0.9, 0.4],
      [0.78, 0.42],
    ],
    leg: [
      [0.95, 0.53],
      [0.8, 0.53],
    ],
  }),
  ...soles('rag', 0.85),
]
const STAND = pose(null, {
  hips: [0, 1.08, 0, 0.12, 0.1, 0],
  spine: [0, 0.08, 0],
  chest: [0, 0.1, 0],
  head: [-0.1, -0.12, 0],
  handR: [0.3, 1.18, 0.3],
  elbowR: [-0.7, -0.4, 0.7],
  handL: [0.52, 1.36, 0.0],
  elbowL: [-0.3, -0.6, -0.8],
  footR: [-0.14, ANKLE, 0.16, 0.4],
  footL: [0.16, ANKLE, -0.13, -0.1],
  tool: [0, 0, 0, 0, 0.82, 0],
})
/** 찌르기 전에 장대 끝을 한 번 내밀어 거리를 잰다 */
const FEEL = pose(STAND, {
  hips: [0.08, 1.04, 0, -0.06, 0.18, 0],
  chest: [-0.06, 0.12, 0],
  handR: [0.4, 1.14, 0.24],
  handL: [0.62, 1.3, -0.06],
  tool: [0.1, 0, 0, 0, 1.12, 0],
})
const LOAD = pose(STAND, {
  hips: [-0.28, 0.96, 0, 0.56, 0.0, 0.05],
  spine: [0.1, 0.04, 0],
  chest: [0.34, -0.04, 0.05],
  head: [-0.8, -0.04, 0],
  handR: [-0.54, 1.42, 0.34],
  elbowR: [-0.6, 0.5, 0.9],
  handL: [0.2, 1.32, 0.06],
  footR: [-0.52, ANKLE, 0.2, 0.7],
  footL: [0.26, ANKLE, -0.14, -0.1],
  tool: [-0.4, 0, -0.1, 0, 1.5, 0],
  drape: [-0.12, 0],
})
/** 끝까지 더 당겨 몸이 활처럼 휜다 */
const LOAD_DEEP = pose(LOAD, {
  hips: [-0.36, 0.9, 0, 0.64, -0.05, 0.08],
  chest: [0.4, -0.08, 0.06],
  head: [-0.94, 0.02, 0],
  handR: [-0.64, 1.46, 0.32],
  handL: [0.12, 1.3, 0.08],
  tool: [-0.5, 0, -0.1, 0, 1.54, 0],
})
const THRUST = pose(STAND, {
  hips: [0.32, 0.86, 0, -0.34, 0.4, 0],
  spine: [-0.1, 0.12, 0],
  chest: [-0.32, 0.18, 0],
  head: [0.56, -0.54, 0],
  handR: [0.86, 1.02, 0.06],
  elbowR: [-0.3, 0.3, 1],
  handL: [0.5, 1.06, -0.12],
  footR: [-0.58, ANKLE, 0.2, 0.5],
  footL: [0.66, ANKLE, -0.14, -0.1],
  toe: [0.5, 0],
  tool: [0.85, -0.05, 0, 0, 1.64, 0],
  drape: [0.3, 0],
})
/** 장대의 무게에 몸이 끌려 나가 끝이 처진다 */
const DROOP = pose(THRUST, {
  hips: [0.38, 0.82, 0, -0.4, 0.46, 0.04],
  handR: [0.84, 0.94, 0.06],
  tool: [0.78, -0.05, 0, 0, 1.72, 0],
})
/** 갈고리를 두 번에 나눠 끌어당긴다 */
const PULL = pose(THRUST, {
  hips: [0.06, 0.98, 0, 0.1, 0.1, 0],
  chest: [0.1, 0.02, 0],
  head: [0.0, -0.2, 0],
  handR: [0.3, 1.16, 0.2],
  handL: [0.62, 1.16, -0.08],
  footR: [-0.4, ANKLE, 0.18, 0.45],
  footL: [0.4, ANKLE, -0.13, -0.1],
  toe: [0, 0],
  tool: [0.4, 0, 0, 0, 1.54, 0],
})
const STAGGER = pose(STAND, {
  hips: [-0.24, 1.0, 0, 0.26, -0.36, 0.16],
  spine: [0, -0.12, 0],
  chest: [0.24, -0.26, 0.18],
  head: [0.2, -0.36, 0.3],
  handR: [0.06, 1.52, 0.56],
  handL: [0.26, 1.42, -0.46],
  footR: [-0.44, ANKLE, 0.16, 0.4],
  tool: [0, 0, 0, 0.5, -0.2, 0],
})
const POKE = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.2, pose: FEEL, ease: 'soft' },
  { at: 0.58, pose: LOAD, ease: 'soft' },
  { at: 0.9, pose: LOAD_DEEP, ease: 'even' },
  { at: 1, pose: THRUST, ease: 'in' },
  { at: 1.5, pose: THRUST, ease: 'even' },
  { at: 2.2, pose: DROOP, ease: 'out' },
  { at: 2.52, pose: PULL, ease: 'soft' },
  { at: 2.62, pose: PULL, ease: 'even' },
  { at: 3, pose: STAND, ease: 'soft' },
])
const GAIT: Gait = { stance: 0.62, lift: 0.2, drag: 1, mid: 0.02 }
const WADE = {
  ...{ bob: 0.05, shift: 0.035, tilt: 0.05, twist: 0.1, counter: 0.1, nod: 0.06 },
  ...{ swingR: 0.04, swingL: 0.03 },
}

export const gaffer: Visual = {
  height: 2.3,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.5,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(POKE, attack.tick, attack.stages, 1, out)
      return
    }
    if (reel(act, STAGGER, STAND, out)) return
    out.set(STAND)
    const { clock } = act
    if (!isMoving(act)) {
      // 갓을 기울여 두리번거리고, 이따금 장대 끝으로 앞을 더듬는다
      const feel = Math.max(breath(clock, 6.1), 0) ** 5
      out[POSE_AT.hips + 5] += 0.03 * breath(clock, 4.1)
      out[POSE_AT.hips + 2] += 0.02 * breath(clock, 4.1)
      out[POSE_AT.chest + 1] += 0.03 * breath(clock, 2.7)
      out[POSE_AT.handR + 1] += 0.015 * breath(clock, 2.7)
      out[POSE_AT.handL + 1] += 0.015 * breath(clock, 2.7)
      out[POSE_AT.tool + 4] += 0.05 * breath(clock, 3.3) + 0.3 * feel
      out[POSE_AT.chest + 1] += 0.08 * feel
      out[POSE_AT.head] += 0.4 * breath(clock, 5.3) ** 3
      out[POSE_AT.head + 2] += 0.1 * breath(clock, 5.3) ** 3
      return
    }
    // 물속을 걷듯 무릎을 높이 들고 가만히 내린다. 장대 끝은 한 박자 늦게 낭창거린다
    const turn = TAU * act.phase
    stride(out, act, WADE)
    out[POSE_AT.hips + 4] += 0.06
    out[POSE_AT.tool + 4] += 0.07 * Math.sin(2 * turn - 0.9)
    out[POSE_AT.drape] += 0.1 * Math.sin(2 * turn)
    out[POSE_AT.drape + 1] += 0.1 * Math.sin(turn - 0.8)
    tread(out, act, GAIT, 0.6, 0.12)
  },
}
