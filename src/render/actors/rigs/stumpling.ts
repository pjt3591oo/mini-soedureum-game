// 그루터기(02의 9.8절, 04의 10.7절). 가만히 서면 타다 만 그루터기이고 두 팔은 땅에 누운 뿌리다. 깨면 갈라진 틈이 달아오르고
// 뿌리로 땅을 짚으며 온다. 오른쪽 뿌리를 머리 위로 세웠다가 띠의 끝까지 늘여 내리친다.
import { ATTACKS } from '../../../data/enemies.ts'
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
import { BONE_INDEX, BONE_STRIDE, type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, LIMBLESS, reel, spin } from './region.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

/** 오른 아래팔이 늘어난 배율에서 1을 뺀 것 */
const REACH = POSE_AT.chain + 2
const [UPPER, LOWER] = [0.56, 0.78]
/** 내리친 뿌리의 끝이 닿을 거리(m). 주먹의 가닥 0.4 m를 뺀다 */
const LANE = ATTACKS['attack.rootSlam'].shape.length
const FAR = (LANE - 0.4 - 0.1 - UPPER) / LOWER - 1

const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.1,
  shin: 0.1,
  spineAt: 0,
  chestAt: 0,
  neck: [0, 0.9],
  shoulder: [0.04, 0.6, 0.36],
  upperArm: UPPER,
  lowerArm: LOWER,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle(p, bones) {
    // 늘어난 아래팔의 끝으로 주먹을 옮긴다
    const [arm, fist] = [BONE_INDEX.lowerArmR * BONE_STRIDE, BONE_INDEX.handR * BONE_STRIDE]
    for (let k = 0; k < 3; k++) bones[fist + 9 + k] -= p[REACH] * LOWER * bones[arm + 3 + k]
    // 뿌리 두 묶음은 몸이 기울어도 땅을 짚는다. 앞뒤로 번갈아 젓는다
    const swing = p[POSE_AT.drape]
    spin(bones, 'drape', 'tail', 1, -swing)
    spin(bones, 'drape', 'hang', 1, swing)
    for (const bone of ['tail', 'hang'] as const) bones[BONE_INDEX[bone] * BONE_STRIDE + 10] = 0
  },
}
const wide = (thick: number, long: number) => ({ scale: [thick, long, thick] as const })
const PARTS: RigPart[] = [
  part('stumpTrunk', 'chest', 'none', true),
  part('stumpRoots', 'hang', 'none'),
  part('stumpRoots', 'tail', 'none', false, { basis: turned(Math.PI) }),
  part('rootLimb', 'upperArmR', 'none', true, wide(1.15, UPPER)),
  part('rootLimb', 'lowerArmR', 'none', true, { ...wide(1, LOWER), stretch: REACH }),
  part('rootFist', 'handR', 'none', true),
  part('rootLimb', 'upperArmL', 'none', true, wide(1.15, UPPER)),
  part('rootLimb', 'lowerArmL', 'none', true, wide(1, LOWER)),
  part('rootFist', 'handL', 'none', true, { scale: [0.85, 0.85, 0.85] }),
]
const STAND = pose(null, {
  ...LIMBLESS,
  hips: [0, 0.1, 0, 0, 0.08, 0],
  handR: [0.56, 0.42, 0.72],
  elbowR: [-0.5, 0.5, 0.9],
  handL: [0.5, 0.4, -0.74],
  elbowL: [-0.5, 0.5, -0.9],
})
/** 자는 나무. 팔이 땅에 누운 뿌리가 되고 틈은 식었다 */
export const ASLEEP = pose(STAND, {
  hips: [0, 0, 0, 0, 0, 0],
  handR: [0.44, 0.02, 0.98],
  elbowR: [-0.2, 0.1, 1],
  handL: [-0.5, 0.02, -0.96],
  elbowL: [0.2, 0.1, -1],
})
/** 오른 뿌리를 머리 뒤로 세웠다 */
const LIFT = pose(STAND, {
  hips: [-0.12, 0.1, 0, 0.2, -0.24, 0],
  handR: [-0.34, 1.96, 0.36],
  elbowR: [-0.5, 0, 1],
  handL: [0.5, 0.3, -0.8],
  chain: [0, 0, 0.35, 0, 0],
})
/** 띠의 끝까지 뻗어 땅을 쳤다 */
const LASH = pose(STAND, {
  hips: [0.1, 0.06, 0, 0, 0.42, 0],
  handR: [1.7, 0.1, 0.06],
  elbowR: [0, 1, 0.1],
  handL: [-0.1, 0.5, -0.9],
  chain: [0, 0, FAR, 0, 0],
})
const DRAG = pose(LASH, {
  hips: [0.04, 0.08, 0, 0.1, 0.3, 0],
  handR: [1.2, 0.2, 0.3],
  chain: [0, 0, 0.5 * FAR, 0, 0],
})
const STAGGER = pose(STAND, {
  hips: [-0.14, 0.12, 0, 0.2, -0.34, 0.2],
  handR: [0.1, 1.2, 0.9],
  handL: [0.2, 1.0, -0.9],
})
const SLAM = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.6, pose: LIFT, ease: 'soft' },
    { at: 0.9, pose: LIFT, ease: 'even' },
    { at: 1, pose: LASH, ease: 'in' },
    { at: 2.2, pose: LASH, ease: 'even' },
    { at: 2.6, pose: DRAG, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)

export const stumpling: Visual = {
  height: 1.35,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 0.9,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const { motion, clock } = act
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(SLAM, attack.tick, attack.stages, 0.8, out)
      out[HEAT] = 0.6 + 0.4 * clamp01(attack.tick / attack.stages.windup)
      return
    }
    if (reel(act, STAGGER, STAND, out)) {
      out[HEAT] = 0.7
      return
    }
    if (motion === 'sunk') {
      out.set(ASLEEP)
      return
    }
    if (motion === 'rise') {
      // 떨며 틈이 벌겋게 갈라지고 뿌리가 땅에서 뽑힌다
      const t = clamp01(act.tick / Math.max(act.ticks, 1))
      mixPose(ASLEEP, STAND, smooth(t), out)
      out[POSE_AT.hips + 5] += 0.07 * (1 - t) * Math.sin(act.tick * 1.5)
      out[HEAT] = smooth(clamp01(1.6 * t))
      return
    }
    out.set(STAND)
    out[HEAT] = 0.6 + 0.08 * breath(clock, 2.1)
    out[POSE_AT.hips + 5] += 0.03 * breath(clock, 3.3)
    out[POSE_AT.handR + 1] += 0.06 * breath(clock, 2.7)
    out[POSE_AT.handL + 1] += 0.06 * breath(clock, 3.1)
    if (!isMoving(act)) return
    // 뿌리로 뒤뚱거리며 온다
    const turn = TAU * act.phase
    out[POSE_AT.drape] = 0.34 * Math.sin(turn)
    out[POSE_AT.hips + 5] += 0.12 * Math.sin(turn)
    out[POSE_AT.hips + 3] += 0.1 * Math.cos(turn)
    out[POSE_AT.hips + 1] += 0.05 * Math.abs(Math.cos(turn))
    out[POSE_AT.handR] += 0.12 * Math.cos(turn)
    out[POSE_AT.handL] -= 0.12 * Math.cos(turn)
  },
}
