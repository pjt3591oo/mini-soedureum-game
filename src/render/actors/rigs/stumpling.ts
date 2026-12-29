// 그루터기(02의 9.8절, 04의 10.7절). 가만히 서면 타다 만 그루터기이고 두 팔은 땅에 누운 뿌리다. 깨면 갈라진 틈이 달아오르고
// 뿌리 여섯이 저마다 다른 때 땅을 짚으며 온다. 오른쪽 뿌리를 머리 위로 세웠다가 띠의 끝까지 늘여 내리친다.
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
import { BONE_INDEX, BONE_STRIDE, type Bone, type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, LIMBLESS, reel } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

/** 오른 아래팔이 늘어난 배율에서 1을 뺀 것 */
const REACH = POSE_AT.chain + 2
const [UPPER, LOWER] = [0.56, 0.78]
/** 내리친 뿌리의 끝이 닿을 거리(m). 주먹의 가닥 0.4 m를 뺀다 */
const LANE = ATTACKS['attack.rootSlam'].shape.length
const FAR = (LANE - 0.4 - 0.1 - UPPER) / LOWER - 1

/** 자세의 `tool` 칸: 걸음의 두 성분. `toe` 칸: 가는 쪽. 서 있으면 모두 0이다 */
const [STRIDE_A, STRIDE_B] = [POSE_AT.tool, POSE_AT.tool + 1]
const [DIR_X, DIR_Z] = [POSE_AT.toe, POSE_AT.toe + 1]
/** 뿌리 여섯. 팔다리가 쓰지 않는 뼈를 빌린다. 몸 둘레의 각, 길이(m), 굵기, 걸음의 때 */
const ROOTS: readonly (readonly [
  bone: Bone,
  angle: number,
  long: number,
  thick: number,
  shift: number,
])[] = [
  ['thighR', 0.5, 0.74, 1.05, 0],
  ['shinR', 1.5, 0.66, 0.9, 0.55],
  ['footR', 2.55, 0.78, 1.1, 0.2],
  ['thighL', -0.45, 0.68, 0.95, 0.42],
  ['shinL', -1.6, 0.76, 1.1, 0.85],
  ['footL', -2.65, 0.66, 0.9, 0.68],
]
/** 걸음 한 바퀴의 거리와, 뿌리가 땅을 짚고 있는 몫 */
const [CYCLE, HOLD] = [0.72, 0.62]

/** 뿌리 하나를 껍질에서 땅의 짚은 자리로 뻗는다 */
function plantRoot(p: Pose, bones: Float32Array, index: number): void {
  const [bone, angle, long, , shift] = ROOTS[index]
  const o = BONE_INDEX[bone] * BONE_STRIDE
  const trunk = BONE_INDEX.chest * BONE_STRIDE
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  // 떠난 자리는 몸과 함께 기운다
  for (let k = 0; k < 3; k++) {
    bones[o + 9 + k] =
      bones[trunk + 9 + k] +
      0.3 * c * bones[trunk + k] +
      0.27 * bones[trunk + 3 + k] +
      0.3 * s * bones[trunk + 6 + k]
  }
  const amount = Math.min(Math.hypot(p[STRIDE_A], p[STRIDE_B]), 1)
  let along = 0
  let up = 0
  if (amount > 0) {
    const turn = Math.atan2(p[STRIDE_B], p[STRIDE_A]) / TAU + shift
    const u = turn - Math.floor(turn)
    const reach = CYCLE * HOLD
    if (u < HOLD) along = reach * (0.5 - u / HOLD)
    else {
      const t = (u - HOLD) / (1 - HOLD)
      along = reach * (smooth(t) - 0.5)
      up = 0.24 * Math.sin(Math.PI * t)
    }
  }
  // 짚은 자리는 몸이 흔들려도 땅에 남는다
  const far = 0.3 + 0.76 * long
  const dx = bones[o + 9] - (far * c + amount * along * p[DIR_X])
  const dy = bones[o + 10] - amount * up
  const dz = bones[o + 11] - (far * s + amount * along * p[DIR_Z])
  const size = Math.hypot(dx, dy, dz) || 1
  const [ux, uy, uz] = [dx / size, dy / size, dz / size]
  // 굽은 등(+x)은 바깥 위를 본다
  const lean = c * ux + uy + s * uz
  const [x, y, z] = [c - lean * ux, 1 - lean * uy, s - lean * uz]
  const side = Math.hypot(x, y, z) || 1
  bones[o] = x / side
  bones[o + 1] = y / side
  bones[o + 2] = z / side
  bones[o + 3] = ux
  bones[o + 4] = uy
  bones[o + 5] = uz
  bones[o + 6] = bones[o + 1] * uz - bones[o + 2] * uy
  bones[o + 7] = bones[o + 2] * ux - bones[o] * uz
  bones[o + 8] = bones[o] * uy - bones[o + 1] * ux
}

const FRAME: Frame3 = {
  hipHalf: 0.1,
  // 넓적다리의 뼈도 뿌리로 쓴다. 이웃한 두 뿌리가 떠나는 자리의 사이다
  thigh: 0.6 * Math.sin((ROOTS[3][1] - ROOTS[4][1]) / 2),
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
    for (let i = 0; i < ROOTS.length; i++) plantRoot(p, bones, i)
  },
}
const wide = (thick: number, long: number) => ({ scale: [thick, long, thick] as const })
const PARTS: RigPart[] = [
  part('stumpTrunk', 'chest', 'none', true),
  ...ROOTS.map(([bone, , long, thick]) =>
    part('stumpRoot', bone, 'none', false, wide(thick, long)),
  ),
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
/** 세우기 앞의 작은 반대 동작. 오른 뿌리가 땅으로 가라앉으며 몸이 그쪽으로 눕는다 */
const SINK = pose(STAND, {
  hips: [0.05, 0.05, 0, -0.12, 0.2, 0.1],
  handR: [0.68, 0.2, 0.7],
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
    { at: 0.14, pose: SINK, ease: 'soft' },
    { at: 0.64, pose: LIFT, ease: 'soft' },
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
  cycle: () => CYCLE,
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
    // 이따금 온몸을 비틀어 껍질을 턴다
    const shiver = Math.max(breath(clock, 7.3) - 0.9, 0) * 10
    out[POSE_AT.hips + 3] += 0.07 * shiver * Math.sin(26 * clock)
    if (!isMoving(act)) return
    // 뿌리로 뒤뚱거리며 온다. 무거운 몸이 짚은 쪽으로 넘어갔다가 끌려 돌아오고, 팔은 늦게 끌린다
    const turn = TAU * act.phase
    out[STRIDE_A] = Math.cos(turn)
    out[STRIDE_B] = Math.sin(turn)
    out[DIR_X] = act.dirX
    out[DIR_Z] = act.dirZ
    out[POSE_AT.hips + 1] += 0.035 * Math.cos(2 * turn + 0.6)
    out[POSE_AT.hips + 2] += 0.045 * Math.sin(turn)
    out[POSE_AT.hips + 3] += 0.13 * Math.cos(turn)
    out[POSE_AT.hips + 4] += 0.07 * Math.sin(2 * turn)
    out[POSE_AT.hips + 5] += 0.13 * Math.sin(turn)
    out[POSE_AT.handR] += 0.2 * Math.cos(turn - 0.9)
    out[POSE_AT.handR + 1] += 0.12 * Math.sin(turn - 0.9)
    out[POSE_AT.handL] -= 0.2 * Math.cos(turn - 0.9)
    out[POSE_AT.handL + 1] -= 0.1 * Math.sin(turn - 0.9)
  },
}
