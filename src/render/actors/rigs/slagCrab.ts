// 찌끼게(02의 9.8절, 04의 10.7절). 옆으로 넓은 껍데기에 마디진 다리 여섯과 짝이 다른 집게 둘이다. 옆으로 걷는다.
// 다리는 셋씩 두 무리가 번갈아 땅을 딛는다. 자세의 두 발 칸에 무리마다 옮겨 간 양을 적고, 뼈대를 놓은 뒤 다리마다 푼다.
import {
  type Act,
  breath,
  type Gait,
  POSE_AT,
  type Pose,
  sampleTrack,
  TAU,
  track,
} from '../motion.ts'
import { BONE_INDEX, BONE_STRIDE, type Bone, type Frame3, pose, solveLimb } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, joints, reel } from './region.ts'
import { stepBy } from './regionGait.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const [THIGH, SHANK] = [0.38, 0.52]
/** 다리마다의 두 뼈, 껍데기에 붙은 자리, 선 자리(m), 어느 무리인가. 오른쪽 가운데와 왼쪽 앞뒤가 함께 딛는다 */
const LEGS: readonly {
  upper: Bone
  lower: Bone
  hip: readonly [number, number, number]
  foot: readonly [number, number]
  group: 'footR' | 'footL'
}[] = [
  {
    ...{ upper: 'thighR', lower: 'shinR', group: 'footL' },
    ...{ hip: [0.24, -0.03, 0.46], foot: [0.52, 0.9] },
  },
  {
    ...{ upper: 'thighL', lower: 'shinL', group: 'footR' },
    ...{ hip: [0.24, -0.03, -0.46], foot: [0.52, -0.9] },
  },
  {
    ...{ upper: 'spine', lower: 'head', group: 'footR' },
    ...{ hip: [0.0, -0.03, 0.54], foot: [-0.02, 1.1] },
  },
  {
    ...{ upper: 'tool', lower: 'hang', group: 'footL' },
    ...{ hip: [0.0, -0.03, -0.54], foot: [-0.02, -1.1] },
  },
  {
    ...{ upper: 'drape', lower: 'tail', group: 'footL' },
    ...{ hip: [-0.22, -0.03, 0.44], foot: [-0.58, 0.88] },
  },
  {
    ...{ upper: 'footR', lower: 'footL', group: 'footR' },
    ...{ hip: [-0.22, -0.03, -0.44], foot: [-0.58, -0.88] },
  },
]
const end = new Float32Array(3)
const root = new Float32Array(3)

const FRAME: Frame3 = {
  hipHalf: 0.2,
  thigh: THIGH,
  shin: SHANK,
  spineAt: 0,
  chestAt: 0.02,
  neck: [0.3, 0.1],
  shoulder: [0.26, 0.0, 0.44],
  upperArm: 0.26,
  lowerArm: 0.56,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle(p, bones) {
    const chest = BONE_INDEX.chest * BONE_STRIDE
    for (const { upper, lower, hip, foot, group } of LEGS) {
      for (let k = 0; k < 3; k++) {
        root[k] =
          bones[chest + 9 + k] +
          bones[chest + k] * hip[0] +
          bones[chest + 3 + k] * hip[1] +
          bones[chest + 6 + k] * hip[2]
      }
      const o = POSE_AT[group]
      const [x, z] = [foot[0] + p[o], foot[1] + p[o + 2]]
      // 무릎은 위로, 바깥으로 꺾인다
      solveLimb(
        ...([bones, BONE_INDEX[upper], BONE_INDEX[lower], root[0], root[1], root[2]] as const),
        ...([x, p[o + 1], z, 0.4 * foot[0], 1.6, 0.8 * foot[1], THIGH, SHANK, true, end] as const),
      )
    }
  },
}
const PARTS: RigPart[] = [
  part('crabShell', 'chest', 'none', true),
  ...LEGS.flatMap(({ upper, lower }) => [
    part('crabThigh', upper, 'none'),
    part('crabShank', lower, 'none'),
  ]),
  part('crabClaw', 'handR', 'none', true, { scale: [1.4, 1.28, 1.35] }),
  part('crabClaw', 'handL', 'none', true, { scale: [0.8, 0.8, 0.8] }),
  // 윗마디는 껍데기 밑에 묻혀 있어 그리지 않는다
  ...joints({
    kind: 'iron',
    arm: [
      [1, 0.26],
      [1.2, 0.56],
    ],
  }).filter(({ shape }) => shape === 'ironLower'),
]
/** 다리 무리는 옮겨 가지 않은 채 0이다 */
const STAND = pose(null, {
  hips: [0, 0.41, 0, 0, 0, 0],
  handR: [0.84, 0.44, 0.58],
  elbowR: [0.3, 0.8, 1],
  handL: [0.76, 0.36, -0.48],
  elbowL: [0.3, 0.8, -1],
})
/** 몸을 반대로 웅크려 집게를 당긴다 */
const TUCK = pose(STAND, {
  hips: [0.04, 0.34, -0.04, -0.2, 0.08, 0.08],
  handR: [0.78, 0.36, 0.3],
  handL: [0.72, 0.36, -0.56],
})
/** 큰 집게를 옆 뒤로 한껏 벌렸다 */
const OPEN = pose(STAND, {
  hips: [-0.12, 0.5, -0.08, 0.62, -0.16, -0.16],
  handR: [-0.06, 0.98, 1.16],
  elbowR: [-0.6, 0.8, 0.6],
  handL: [0.74, 0.62, -0.26],
  elbowL: [0.2, 0.9, -1],
})
/** 끝까지 조금씩 더 벌어진다 */
const WIDE = pose(OPEN, {
  hips: [-0.16, 0.54, -0.1, 0.74, -0.2, -0.2],
  handR: [-0.2, 1.08, 1.12],
  handL: [0.72, 0.7, -0.16],
})
const SWEEP = pose(STAND, {
  hips: [0.16, 0.32, 0.04, -0.14, 0.14, 0.1],
  handR: [1.04, 0.34, 0.26],
  elbowR: [0, 0.7, 1],
  handL: [0.34, 0.5, -0.86],
})
const PAST = pose(SWEEP, {
  hips: [0.12, 0.32, 0.08, -0.84, 0.1, 0.14],
  handR: [0.72, 0.28, -0.62],
  elbowR: [0.6, 0.7, 0.6],
  handL: [-0.3, 0.6, -0.84],
})
/** 무게에 끌려 한 뼘 더 돈 뒤 주저앉는다 */
const HEAVY = pose(PAST, {
  hips: [0.1, 0.27, 0.1, -0.94, 0.06, 0.02],
  handR: [0.6, 0.16, -0.72],
})
const STAGGER = pose(STAND, {
  hips: [-0.14, 0.46, 0, 0.24, -0.42, 0.3],
  handR: [0.3, 1.02, 0.86],
  handL: [0.3, 0.94, -0.8],
})
const CLAW = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.18, pose: TUCK, ease: 'soft' },
    { at: 0.56, pose: OPEN, ease: 'out' },
    { at: 0.9, pose: WIDE, ease: 'even' },
    { at: 1.1, pose: SWEEP, ease: 'in' },
    { at: 1.8, pose: PAST, ease: 'out' },
    { at: 2.2, pose: HEAVY, ease: 'out' },
    { at: 2.45, pose: HEAVY, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const GAIT: Gait = { stance: 0.56, lift: 0.15, drag: 1, mid: 0 }

export const slagCrab: Visual = {
  height: 0.85,
  frame: FRAME,
  parts: PARTS,
  cycle: (speed) => 0.6 + 0.12 * Math.min(speed, 3),
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const { clock } = act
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
    out[HEAT] = 0.66 + 0.1 * breath(clock, 1.9)
    // 집게를 번갈아 치켜든다. 작은 집게는 이따금 땅을 짚어 본다
    out[POSE_AT.handR + 1] += 0.06 * breath(clock, 1.7)
    out[POSE_AT.handL + 1] += 0.05 * breath(clock, 1.1)
    out[POSE_AT.hips + 1] += 0.012 * breath(clock, 2.3)
    if (!isMoving(act)) {
      const peck = Math.max(breath(clock, 4.3), 0) ** 6
      out[POSE_AT.handL] += 0.1 * peck
      out[POSE_AT.handL + 1] -= 0.2 * peck
      out[POSE_AT.hips + 5] -= 0.05 * peck
      return
    }
    // 껍데기는 나아가는 쪽을 들고, 다리가 바뀔 때마다 짧게 들썩인다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.025 * Math.cos(2 * turn - 0.4) + 0.01
    out[POSE_AT.hips + 3] += 0.05 * Math.sin(turn)
    out[POSE_AT.hips + 4] -= 0.06 * act.dirX
    out[POSE_AT.hips + 5] += 0.06 * Math.sin(turn + 0.5) - 0.09 * act.dirZ
    for (const [hand, late] of [
      [POSE_AT.handR, 0.7],
      [POSE_AT.handL, 1.9],
    ] as const) {
      out[hand + 1] += 0.04 * Math.cos(2 * turn - late) + 0.05
      out[hand + 2] += 0.05 * Math.sin(turn - late) - 0.04 * act.dirZ
    }
    stepBy(out, POSE_AT.footR, act, 0, GAIT)
    stepBy(out, POSE_AT.footL, act, 0.5, GAIT)
  },
}
