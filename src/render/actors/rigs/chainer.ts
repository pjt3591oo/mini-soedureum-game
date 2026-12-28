// 사슬꾼: 어깨 넓은 몸과, 손에서 뻗는 사슬과 추(04의 10.2절, 12.2절). 사슬은 관절이 아니라 따로 놓는 한 벌이다.
// 자세의 `chain` 칸이 추의 자리를 정하고, `swungChain`이 손과 추 사이에 고리를 늘어놓는다.

import { JOBS } from '../../../data/jobs.ts'
import type { HeadId, SkillId } from '../../../shared/ids.ts'
import { HEMS } from '../../build/outfitMesh.ts'
import { type Act, ANKLE, clamp01, type Key, smooth, TAU, type Track, track } from '../motion.ts'
import {
  BONE_INDEX,
  BONE_STRIDE,
  BONES,
  type Frame3,
  POSE_AT,
  POSE_SIZE,
  type Pose,
  pose,
} from '../skeleton.ts'
import { castOf, type Kit, type Lights, poseOf, strikesFrom } from './fighter.ts'
import { part, type RigPart, turned, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.13,
  thigh: 0.4,
  shin: 0.41,
  spineAt: 0.08,
  chestAt: 0.14,
  neck: [0.03, 0.4],
  shoulder: [0, 0.285, 0.3],
  upperArm: 0.3,
  lowerArm: 0.28,
  grip: 0.08,
  hangAt: 0.1,
  toolFree: false,
  girdle: 0.07,
  grips: true,
}

export const CHAINER_BODY: readonly RigPart[] = [
  part('chainerHips', 'hips'),
  part('chainerChest', 'chest', 'none', true),
  part('chainerWrap', 'chest', 'none', true),
  part('chainerHead', 'head', 'none', true),
  part('chainerPauldron', 'chest', 'none', true, {
    at: [0, 0.325, 0.31],
    basis: turned(0, 0, -0.1),
  }),
  part('chainerPauldron', 'chest', 'none', true, {
    ...{ at: [0, 0.325, -0.31], basis: turned(Math.PI, 0, -0.1) },
  }),
  part('sleeveUpper', 'upperArmR', 'upper', true, { scale: [1.32, 1.03, 1.28] }),
  part('chainerForearm', 'lowerArmR', 'upper', true, { scale: [1.26, 1.03, 1.26] }),
  part('chainerCoil', 'lowerArmR', 'none', true),
  part('gloveFist', 'handR', 'none', true, { scale: [1.16, 1.06, 1.1] }),
  part('ironUpperArm', 'upperArmL', 'none', true, { scale: [1.28, 1.03, 1.26] }),
  part('ironLowerArm', 'lowerArmL', 'none', true, { scale: [1.24, 1.03, 1.24] }),
  part('ironHand', 'handL', 'none', true, { scale: [1.18, 1.06, 1.12] }),
  ...(['R', 'L'] as const).flatMap((side) => [
    part('trouserThigh', `thigh${side}`, 'lower', false, { scale: [1.24, 1, 1.24] }),
    part('chainerShin', `shin${side}`, 'lower', false, { scale: [1.2, 1, 1.2] }),
    part('chainerBoot', `foot${side}`),
  ]),
  part('chainerApron', 'drape', 'none', false, { drapes: true }),
  part('chainerGrip', 'tool'),
]

type Swung = readonly [yaw: number, reach: number, high: number, bow: number, sag: number]
const hang = (...values: Swung): Swung => values

/** 추를 오른발 앞 땅에 늘어뜨리고 버티고 섰다 */
const IDLE = pose(null, {
  hips: [-0.02, 0.82, 0, 0.16, 0.04, 0],
  spine: [0, 0.06, 0],
  chest: [0.04, 0.06, 0],
  head: [-0.18, -0.1, 0],
  handR: [0.16, 0.96, 0.52],
  elbowR: [-0.8, -0.2, 0.9],
  handL: [0.26, 0.9, -0.42],
  elbowL: [-0.6, -0.2, -1],
  footR: [-0.14, ANKLE, 0.27, 0.6],
  footL: [0.14, ANKLE, -0.25, -0.25],
  tool: [0, 0, 0, 0.6, 1.9, 0],
  drape: [0.02, 0],
  chain: hang(0.95, 1.05, 0.16, 0.12, 0.34),
})
/** 추를 등 뒤로 끌며 달린다 */
const RUN = pose(IDLE, {
  hips: [0, 0.77, 0, 0.06, 0.24, 0],
  spine: [0, 0.08, 0],
  chest: [0.06, 0.08, 0],
  head: [-0.1, -0.28, 0],
  handR: [-0.1, 0.92, 0.52],
  handL: [0.12, 0.92, -0.46],
  footR: [0, ANKLE, 0.15, 0],
  footL: [0, ANKLE, -0.15, 0],
  tool: [0, 0, 0, 2.6, 1.9, 0],
  drape: [0.3, 0],
  chain: hang(2.72, 1.75, 0.18, 0.08, 0.22),
})

// ── 휩쓸기: 온몸을 감았다가 풀며 추를 던져 돌린다 ──
const LOAD_R = pose(IDLE, {
  hips: [-0.14, 0.74, 0.04, 0.7, 0.04, 0.05],
  spine: [0.24, 0.04, 0],
  chest: [0.44, 0.02, 0],
  head: [-1.1, 0, 0],
  handR: [-0.3, 1.22, 0.62],
  elbowR: [-0.7, 0, 0.8],
  handL: [0.42, 1.06, -0.2],
  footR: [-0.42, ANKLE, 0.28, 0.9],
  footL: [0.3, ANKLE, -0.22, 0],
  tool: [0, 0, 0, 2.4, 1.5, 0],
})
const HIT_R = pose(IDLE, {
  hips: [0.26, 0.7, 0.03, -0.46, 0.22, 0.04],
  spine: [-0.18, 0.14, 0],
  chest: [-0.3, 0.12, 0.05],
  head: [0.84, -0.32, 0],
  handR: [0.6, 1.08, 0.34],
  elbowR: [-0.3, -0.5, 1],
  handL: [-0.36, 1.0, -0.62],
  elbowL: [-0.6, 0.4, -0.6],
  footR: [0.46, ANKLE, 0.24, 0.12],
  footL: [-0.48, ANKLE + 0.03, -0.24, -0.55],
  tool: [0, 0, 0, 0, 1.5, 0],
  drape: [-0.6, 0.1],
})
const END_R = pose(HIT_R, {
  hips: [0.24, 0.7, -0.03, -0.95, 0.18, -0.07],
  chest: [-0.48, 0.1, -0.05],
  head: [1.2, -0.22, 0],
  handR: [0.44, 1.1, -0.3],
  elbowR: [0.1, -0.7, 0.9],
  tool: [0, 0, 0, -1.7, 1.5, 0],
  drape: [-0.4, -0.3],
})
const REST_L = pose(END_R, {
  hips: [0.06, 0.78, 0, -0.4, 0.08, 0],
  chest: [-0.24, 0.08, 0],
  head: [0.6, -0.14, 0],
  handR: [0.4, 0.98, -0.04],
  handL: [-0.14, 0.94, -0.58],
  footR: [0.26, ANKLE, 0.24, 0.12],
  footL: [-0.3, ANKLE, -0.25, -0.5],
  tool: [0, 0, 0, -1.2, 1.9, 0],
  drape: [0, 0],
})
const LOAD_L = pose(REST_L, {
  hips: [-0.1, 0.75, -0.04, -0.85, 0.02, -0.06],
  chest: [-0.52, 0.02, 0],
  head: [1.3, 0, 0],
  handR: [0.16, 1.24, -0.36],
  elbowR: [0.6, -0.4, 0.6],
  handL: [-0.3, 1.1, -0.5],
  tool: [0, 0, 0, -2.4, 1.5, 0],
})
const HIT_L = pose(HIT_R, {
  hips: [0.26, 0.7, -0.03, 0.4, 0.22, -0.04],
  spine: [0.14, 0.14, 0],
  chest: [0.24, 0.12, -0.05],
  head: [-0.7, -0.32, 0],
  handR: [0.6, 1.08, 0.3],
  footL: [0.46, ANKLE, -0.24, -0.1],
  footR: [-0.46, ANKLE + 0.03, 0.26, 0.6],
  tool: [0, 0, 0, 0, 1.5, 0],
})
const END_L = pose(HIT_L, {
  hips: [0.22, 0.7, 0.03, 0.95, 0.16, 0.08],
  chest: [0.46, 0.08, 0.05],
  head: [-1.2, -0.2, 0],
  handR: [0.1, 1.12, 0.74],
  tool: [0, 0, 0, 1.7, 1.5, 0],
  drape: [-0.3, 0.3],
})
const REST_R = pose(IDLE, {
  hips: [0.04, 0.78, 0, 0.36, 0.08, 0],
  chest: [0.2, 0.06, 0],
  head: [-0.5, -0.12, 0],
  footL: [0.26, ANKLE, -0.24, -0.1],
  footR: [-0.28, ANKLE, 0.26, 0.6],
})
/** 머리 위로 넘겨 곧게 내리찍는다 */
const LOAD_UP = pose(IDLE, {
  hips: [-0.14, 0.82, 0, 0.16, -0.16, 0],
  chest: [0.08, -0.2, 0],
  head: [-0.2, 0.06, 0],
  handR: [-0.08, 1.66, 0.3],
  elbowR: [0.1, 0.1, 1],
  handL: [0, 1.58, -0.18],
  elbowL: [0.1, 0.1, -1],
  footR: [-0.4, ANKLE + 0.02, 0.26, 0.5],
  footL: [0.2, ANKLE, -0.25, -0.1],
  tool: [0, 0, 0, 0, -1.2, 0],
})
const SLAM = pose(HIT_R, {
  hips: [0.3, 0.62, 0, -0.06, 0.42, 0],
  spine: [0, 0.2, 0],
  chest: [-0.04, 0.2, 0],
  head: [0.1, -0.5, 0],
  handR: [0.72, 0.92, 0.18],
  handL: [0.6, 0.9, -0.12],
  elbowL: [-0.4, -0.3, -1],
  footR: [-0.46, ANKLE + 0.03, 0.26, 0.5],
  footL: [0.54, ANKLE, -0.25, -0.05],
  tool: [0, 0, 0, 0, 1.7, 0],
})

const cycleOf = (reach: number, wide: number, light3: Track): Lights => {
  const R = reach - 0.35
  // 큰 추일수록 뒤에서 멀리 돌아 나온다
  const back = 1.5 + 0.35 * wide
  return {
    light1: track([
      { at: 0, pose: REST_R, ease: 'even' },
      { at: 1, pose: at(LOAD_R, hang(back, 0.62 * R, 1.2, 0.2, 0.1)), ease: 'out' },
      { at: 1.4, pose: at(LOAD_R, hang(back - 0.6, 0.88 * R, 1.1, 0.34, 0)), ease: 'even' },
      { at: 2, pose: at(HIT_R, hang(-0.1, R, 0.85, 0.24, 0)), ease: 'even' },
      { at: 2.35, pose: at(END_R, hang(-back, 0.92 * R, 0.95, 0.3, 0.05)), ease: 'out' },
      { at: 3, pose: at(REST_L, hang(-back - 0.35, 1.5, 0.2, 0.1, 0.3)), ease: 'soft' },
    ]),
    light2: track([
      { at: 0, pose: at(REST_L, hang(-back - 0.35, 1.5, 0.2, 0.1, 0.3)), ease: 'even' },
      { at: 1, pose: at(LOAD_L, hang(-back, 0.62 * R, 1.2, -0.2, 0.1)), ease: 'out' },
      { at: 1.4, pose: at(LOAD_L, hang(0.6 - back, 0.88 * R, 1.1, -0.34, 0)), ease: 'even' },
      { at: 2, pose: at(HIT_L, hang(0.1, R, 0.85, -0.24, 0)), ease: 'even' },
      { at: 2.35, pose: at(END_L, hang(back, 0.92 * R, 0.95, -0.3, 0.05)), ease: 'out' },
      { at: 3, pose: at(REST_R, hang(back + 0.2, 1.4, 0.2, -0.05, 0.3)), ease: 'soft' },
    ]),
    light3,
  }
}
const at = (base: Pose, chain: Swung): Pose => pose(base, { chain })
/** 한 바퀴. 몸의 회전은 actors.ts의 `whirlOf`가 하고, 추는 몸보다 조금 뒤처져 따라온다 */
const spin = (reach: number): Track => {
  const R = reach - 0.35
  return track([
    { at: 0, pose: REST_R, ease: 'even' },
    { at: 1, pose: at(LOAD_R, hang(1.7, 0.7 * R, 1.15, 0.25, 0.08)), ease: 'out' },
    { at: 1.4, pose: at(HIT_R, hang(1.0, 0.95 * R, 1.05, 0.34, 0)), ease: 'even' },
    { at: 2, pose: at(HIT_R, hang(-0.1, R, 0.9, 0.24, 0)), ease: 'even' },
    { at: 2.4, pose: at(END_R, hang(-1.7, 0.85 * R, 0.95, 0.3, 0.06)), ease: 'out' },
    { at: 3, pose: at(IDLE, hang(-2.4, 1.4, 0.2, 0.1, 0.3)), ease: 'soft' },
  ])
}
/** 추가 등 뒤에서 머리 위를 넘어 앞에 박힌다. 거리가 음수면 등 뒤다 */
const overhead = (reach: number, rest = IDLE): Track =>
  track([
    { at: 0, pose: REST_R, ease: 'even' },
    { at: 1, pose: at(LOAD_UP, hang(0, -1.7, 1.5, 0, -0.3)), ease: 'out' },
    { at: 1.5, pose: at(LOAD_UP, hang(0, 0.35 * reach, 3.1, 0, -0.5)), ease: 'even' },
    { at: 2, pose: at(SLAM, hang(0, reach - 0.35, 0.3, 0, -0.35)), ease: 'even' },
    { at: 2.4, pose: at(SLAM, hang(0, reach - 0.4, 0.16, 0, 0.3)), ease: 'out' },
    { at: 3, pose: at(rest, hang(0.5, 1.4, 0.16, 0.1, 0.3)), ease: 'soft' },
  ])
const { heads, heavy } = JOBS['job.chain']
const farOf = (head: HeadId, step: 0 | 2) => {
  const shape = heads[head].light[step]
  return shape.kind === 'sector' ? shape.radius : shape.length
}
const LIGHTS: Record<HeadId, Lights> = {
  'head.broad': cycleOf(farOf('head.broad', 0), 1, spin(farOf('head.broad', 2))),
  'head.pick': cycleOf(farOf('head.pick', 0), 0, overhead(farOf('head.pick', 2))),
  'head.twin': cycleOf(farOf('head.twin', 0), 0.6, spin(farOf('head.twin', 2))),
}

// ── 강공격: 머리 위로 돌리다가 둘레를 통째로 휩쓴다 ──
const CHARGE = pose(IDLE, {
  hips: [-0.04, 0.74, 0, 0.16, 0.02, 0],
  chest: [0.04, -0.08, 0],
  head: [-0.16, 0.02, 0],
  handR: [0.08, 1.78, 0.26],
  elbowR: [0.1, -0.2, 1],
  handL: [0.36, 1.06, -0.4],
  footR: [-0.34, ANKLE, 0.32, 0.6],
  footL: [0.3, ANKLE, -0.3, -0.2],
  tool: [0, 0, 0, 0.4, 0.5, 0],
  chain: hang(1.7, 1.7, 1.95, 0.2, 0),
})
const wide = (heavy.shape.kind === 'circle' ? heavy.shape.radius : 5) - 0.35
const HEAVY = track([
  { at: 1, pose: CHARGE, ease: 'even' },
  { at: 1.4, pose: at(HIT_R, hang(1.2, 0.85 * wide, 1.3, 0.34, 0)), ease: 'even' },
  { at: 2, pose: at(HIT_R, hang(-0.1, wide, 0.8, 0.24, 0)), ease: 'even' },
  { at: 2.45, pose: at(END_R, hang(-2.4, 0.9 * wide, 0.7, 0.3, 0.05)), ease: 'out' },
  { at: 3, pose: at(IDLE, hang(-3.8, 1.5, 0.2, 0.1, 0.3)), ease: 'soft' },
])

// ── 담금: 추를 치켜들었다가 발 앞에 내리꽂는다 ──
const RAISE = pose(LOAD_UP, {
  hips: [0, 0.86, 0, 0, -0.1, 0],
  handR: [0.12, 1.72, 0.2],
  handL: [0.14, 1.6, -0.16],
  chain: hang(0, 0.3, 2.5, 0, 0),
})
const PLUNGE = pose(SLAM, {
  hips: [0.04, 0.62, 0, 0, 0.42, 0],
  handR: [0.58, 0.96, 0.14],
  handL: [0.56, 0.84, -0.14],
  footR: [-0.24, ANKLE, 0.34, 0.6],
  footL: [0.24, ANKLE, -0.32, -0.4],
  chain: hang(0, 1.05, 0.52, 0, 0),
})
const QUENCH = track([
  { at: 0, pose: IDLE, ease: 'even' },
  { at: 0.85, pose: RAISE, ease: 'out' },
  { at: 1, pose: RAISE, ease: 'even' },
  { at: 2, pose: PLUNGE, ease: 'in' },
  { at: 2.45, pose: PLUNGE, ease: 'even' },
  { at: 3, pose: IDLE, ease: 'soft' },
])

// ── 고유 스킬 ──
const WHIRL_FAR = 4.5
/** 사슬 돌리기: 오른손을 머리 위에서 돌린다. 사슬의 각은 `finish`가 정한다 */
const WHIRL = pose(CHARGE, {
  hips: [0, 0.76, 0, 0, 0.02, 0],
  handR: [0.06, 1.8, 0.2],
  handL: [0.1, 1.1, -0.62],
  elbowL: [-0.5, -0.5, -0.9],
  chain: hang(0, WHIRL_FAR, 1.1, 0.3, 0),
})
/** 추 끌기: 곧게 던지고, 온몸을 젖혀 두 손으로 감아 당긴다 */
const CAST = pose(SLAM, {
  hips: [0.3, 0.7, 0, -0.3, 0.26, 0],
  handR: [0.74, 1.16, 0.2],
  handL: [-0.2, 1.0, -0.6],
  chain: hang(0, 9.4, 0.9, 0, 0),
})
const HAUL = pose(LOAD_R, {
  hips: [-0.34, 0.62, 0, 0.5, -0.34, 0],
  chest: [0.2, -0.1, 0],
  head: [-0.6, 0.1, 0],
  handR: [-0.1, 1.04, 0.36],
  handL: [0.26, 1.02, -0.16],
  footL: [0.4, ANKLE, -0.25, 0],
  chain: hang(0, 2.5, 0.8, 0, 0),
})
/** 쇠그물: 두 손으로 머리 위에 크게 던져 덮고, 땅에 눌러 조인다 */
const NET = pose(SLAM, {
  hips: [0.16, 0.8, 0, 0, 0.02, 0],
  head: [0, -0.2, 0],
  handR: [0.56, 1.5, 0.34],
  handL: [0.56, 1.5, -0.34],
  chain: hang(0, 4.4, 1.7, 0, -0.9),
})
const PRESS = pose(SLAM, { hips: [0.2, 0.5, 0, 0, 0.5, 0], chain: hang(0, 4.2, 0.16, 0, -0.1) })

// ── 함께 쓰는 스킬 ──
const PUSH_LOAD = pose(LOAD_R, {
  handL: [-0.08, 1.08, -0.5],
  elbowL: [-1, 0, -0.5],
  chain: hang(1.8, 1.2, 0.18, 0.1, 0.3),
})
const PUSH = pose(HIT_L, {
  hips: [0.22, 0.72, 0, -0.3, 0.22, 0],
  chest: [0.34, 0.1, 0],
  head: [-0.1, -0.26, 0],
  handL: [0.78, 1.18, -0.2],
  elbowL: [-0.4, -0.6, -0.8],
  handR: [-0.2, 0.98, 0.64],
  tool: [0, 0, 0, 2.2, 1.8, 0],
  chain: hang(1.9, 1.3, 0.18, 0.1, 0.3),
})
const PULL = pose(PUSH_LOAD, { hips: [-0.26, 0.64, 0, 0.42, -0.2, 0], handL: [0.12, 0.98, -0.42] })
/** 두 손으로 사슬을 가로로 팽팽히 당겨 버틴다. 추는 왼손 쪽에 있다 */
const STANCE = pose(IDLE, {
  hips: [-0.06, 0.64, 0, 0, 0.16, 0],
  spine: [0, 0.1, 0],
  chest: [0, 0.1, 0],
  head: [0, -0.22, 0],
  handR: [0.46, 1.1, 0.42],
  handL: [0.46, 1.1, -0.42],
  elbowR: [-0.4, -0.5, 1],
  elbowL: [-0.4, -0.5, -1],
  footR: [-0.34, ANKLE, 0.38, 0.6],
  footL: [0.28, ANKLE, -0.36, -0.25],
  tool: [0, 0, 0, -1.5, 1.5, 0],
  chain: hang(-0.78, 0.76, 1.08, 0, 0),
})
const PARRY = pose(STANCE, {
  hips: [0.18, 0.66, 0, 0, 0.26, 0],
  handR: [0.68, 1.12, 0.38],
  handL: [0.68, 1.12, -0.38],
  chain: hang(-0.55, 0.92, 1.1, 0, 0),
  drape: [-0.5, 0],
})
const RAM = pose(RUN, {
  hips: [0.14, 0.66, 0, -0.3, 0.5, 0],
  head: [0.2, -0.5, 0],
  handR: [0.56, 0.98, 0.26],
  handL: [0.5, 1.0, -0.2],
  tool: [0, 0, 0, 0, 1.5, 0],
  chain: hang(0, 1.0, 0.95, 0, 0),
  drape: [0.6, 0],
})
const OPEN = pose(CHARGE, {
  hips: [0, 0.8, 0, 0, -0.12, 0],
  head: [0, -0.26, 0],
  handR: [0.16, 1.4, 0.72],
  handL: [0.16, 1.38, -0.72],
  tool: [0, 0, 0, 1.2, 1.2, 0],
  chain: hang(1.2, 1.35, 0.7, 0, 0.1),
})
const TAP_RAISE = pose(STANCE, {
  handR: [0.44, 1.2, 0.2],
  handL: [0.3, 1.5, -0.24],
  chain: hang(0, 0.62, 0.72, 0, 0),
})
const TAP = pose(TAP_RAISE, { handL: [0.52, 0.94, -0.06], head: [0, 0.2, 0] })

const strike = strikesFrom(IDLE)
const low = (r: number) => at(HIT_R, hang(-0.1, r, 0.5, 0.24, 0))
const cast = (keys: readonly Key[]): Track => track([{ at: 0, pose: IDLE, ease: 'even' }, ...keys])
const SKILLS: Partial<Record<SkillId, Track>> = {
  'skill.chainWhirl': cast([
    { at: 1, pose: WHIRL, ease: 'out' },
    { at: 2.6, pose: WHIRL, ease: 'even' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  'skill.weightPull': cast([
    { at: 1, pose: at(LOAD_UP, hang(0, -1.6, 1.3, 0, 0)), ease: 'out' },
    { at: 1.35, pose: at(LOAD_UP, hang(0, 1.6, 2.4, 0, 0)), ease: 'even' },
    { at: 2, pose: CAST, ease: 'out' },
    { at: 2.5, pose: HAUL, ease: 'soft' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  'skill.ironBind': cast([
    { at: 1, pose: at(LOAD_UP, hang(0, -1.8, 1.4, 0, 0)), ease: 'out' },
    { at: 1.7, pose: NET, ease: 'even' },
    { at: 2, pose: PRESS, ease: 'in' },
    { at: 2.6, pose: PRESS, ease: 'even' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  'skill.bellowsBreath': strike(PUSH_LOAD, PUSH, PUSH, IDLE),
  'skill.sparkCast': strike(
    at(LOAD_R, hang(2, 1.9, 0.3, 0.2, 0.1)),
    low(2.6),
    at(END_R, hang(-1.6, 2.2, 1.4, 0.3, 0)),
    at(IDLE, hang(-2.4, 1.4, 0.2, 0.1, 0.3)),
  ),
  'skill.anvilStance': cast([
    { at: 1, pose: STANCE, ease: 'out' },
    { at: 2, pose: STANCE, ease: 'even' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  'skill.runnerHook': strike(PUSH_LOAD, PUSH, PULL, IDLE),
  'skill.echoStake': strike(RAISE, PLUNGE, PLUNGE, IDLE),
  'skill.hammerRush': cast([
    { at: 1, pose: at(LOAD_R, hang(1.8, 1.0, 0.7, 0.1, 0.1)), ease: 'out' },
    { at: 1.25, pose: RAM, ease: 'in' },
    { at: 2.1, pose: RAM, ease: 'even' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  'skill.pinNail': overhead(3.4),
  'skill.slagThrow': strike(
    at(LOAD_R, hang(2, 1.7, 0.3, 0.2, 0.1)),
    at(HIT_R, hang(-0.1, 2.6, 1.9, 0.2, 0)),
    at(END_R, hang(-1.6, 1.8, 2.0, 0.3, 0)),
    at(IDLE, hang(-2.4, 1.4, 0.2, 0.1, 0.3)),
  ),
  'skill.quenchSplash': strike(
    at(LOAD_R, hang(2.6, 2.6, 0.6, 0.3, 0)),
    low(4.6),
    at(END_R, hang(-3, 3.8, 0.6, 0.3, 0)),
    at(IDLE, hang(-3.8, 1.4, 0.2, 0.1, 0.3)),
  ),
  'skill.emberCloak': strike(STANCE, OPEN, OPEN, IDLE),
  'skill.addedTemper': strike(TAP_RAISE, TAP, TAP, IDLE),
}

// ── 몸 ──
const TUCK = pose(IDLE, {
  hips: [-0.12, 0.44, 0, 0.1, 0.35, 0],
  spine: [0, 0.5, 0],
  chest: [0, 0.4, 0],
  head: [0, 0.6, 0],
  handR: [0.34, 0.52, 0.32],
  elbowR: [-0.2, 0, 1],
  handL: [0.34, 0.48, -0.3],
  elbowL: [-0.2, 0, -1],
  footR: [0.16, 0.16, 0.16, 0],
  footL: [0.1, 0.14, -0.16, 0],
  drape: [0.5, 0],
  chain: hang(2.8, 1.0, 0.35, 0.1, 0.1),
})
const DIVE = pose(TUCK, {
  hips: [0.02, 0.62, 0, 0.1, 0.6, 0],
  handR: [0.5, 0.62, 0.3],
  handL: [0.52, 0.58, -0.28],
  footR: [-0.42, 0.18, 0.16, 0],
  footL: [-0.24, 0.12, -0.16, 0],
})
const RISE = pose(RUN, {
  hips: [0, 0.66, 0, 0.06, 0.34, 0],
  footR: [-0.26, ANKLE, 0.16, 0.2],
  footL: [0.24, ANKLE, -0.16, 0],
})
const REACH = pose(IDLE, { handL: [0.04, 0.88, -0.38] })
const DRINK = pose(IDLE, {
  chest: [-0.04, -0.08, 0],
  head: [-0.05, -0.42, 0],
  handL: [0.26, 1.48, -0.1],
  elbowL: [0.5, -0.3, -1],
})
const STAGGER = pose(IDLE, {
  hips: [-0.2, 0.74, 0, 0.2, -0.28, 0.06],
  spine: [0.05, -0.14, 0],
  chest: [0.1, -0.16, 0.08],
  head: [0, 0.34, 0.1],
  handR: [0.02, 1.0, 0.7],
  handL: [0.34, 1.2, -0.58],
  footR: [-0.46, ANKLE, 0.27, 0.4],
  footL: [0.14, ANKLE + 0.05, -0.25, -0.1],
  drape: [-0.4, 0],
})
const BRACE = pose(IDLE, {
  hips: [-0.14, 0.7, 0, 0.1, 0.18, 0],
  spine: [0, 0.16, 0],
  footR: [-0.4, ANKLE, 0.27, 0.5],
  footL: [0.18, ANKLE, -0.25, -0.1],
})
const KNEEL = pose(IDLE, {
  hips: [-0.12, 0.48, 0, 0.05, 0.1, 0],
  spine: [0, 0.16, 0],
  chest: [0, 0.22, 0],
  head: [0, 0.4, 0],
  handR: [0.4, 0.54, 0.4],
  handL: [0.36, 0.52, -0.38],
  footR: [-0.48, 0.1, 0.2, 0.1],
  footL: [-0.46, 0.1, -0.2, -0.1],
  drape: [0.1, 0],
})
const FALLEN = pose(KNEEL, {
  hips: [0, 0.2, 0, 0.12, 1.42, 0.1],
  spine: [0.05, 0.06, 0.04],
  chest: [0.1, 0.04, 0.06],
  head: [0.5, -0.1, 0.2],
  handR: [0.72, 0.12, 0.56],
  elbowR: [0, 0.4, 1],
  handL: [0.5, 0.1, -0.56],
  elbowL: [0, 0.4, -1],
  footR: [-0.74, 0.08, 0.24, 0.5],
  footL: [-0.68, 0.08, -0.22, -0.6],
  drape: [1.42, 0],
  chain: hang(0.6, 1.6, 0.14, 0.2, 0.1),
})

/** 한 바퀴를 도는 틱. 판정(12틱)보다 조금 길어 같은 자리에 멈춰 보이지 않는다 */
const WHIRL_TURN = 15
const CHARGE_TURN = 26
/** 돌고 있는 사슬의 각을 시계로 정한다. 동작이 이어지는 동안 한쪽으로만 돈다 */
function turnChain(act: Act, out: Pose): void {
  const c = POSE_AT.chain
  if (act.motion === 'charge') {
    const ready = smooth(clamp01(act.tick / Math.max(act.ticks * 0.6, 1)))
    out[c] -= (TAU * act.tick * ready) / CHARGE_TURN
    const spinning = out[c]
    out[POSE_AT.handR] += 0.09 * ready * Math.cos(spinning)
    out[POSE_AT.handR + 2] += 0.09 * ready * Math.sin(spinning)
    return
  }
  if (castOf(act) !== 'skill.chainWhirl') return
  const isCasting = act.motion === 'skill'
  // 걸으며 돌리는 동안에는 다리만 걸음을 따른다
  if (!isCasting) {
    for (const [from, count] of UPPER) {
      for (let k = from; k < from + count; k++) out[k] = WHIRL[k]
    }
  }
  const weight = isCasting && act.channel === null ? clamp01((act.ticks - act.tick) / 10) : 1
  if (weight <= 0) return
  const yaw = (-TAU * act.clock * 60) / WHIRL_TURN
  out[c] = yaw
  out[POSE_AT.handR] += 0.13 * Math.cos(yaw)
  out[POSE_AT.handR + 2] += 0.13 * Math.sin(yaw)
  out[POSE_AT.chest] += 0.18 * Math.sin(yaw)
  out[POSE_AT.hips + 5] += 0.06 * Math.sin(yaw)
}
const UPPER = [
  [POSE_AT.spine, 3],
  [POSE_AT.chest, 3],
  [POSE_AT.head, 3],
  [POSE_AT.handR, 3],
  [POSE_AT.handL, 3],
  [POSE_AT.elbowR, 3],
  [POSE_AT.elbowL, 3],
  [POSE_AT.tool, 6],
  [POSE_AT.chain, 5],
] as const

const KIT: Kit = {
  hipHalf: FRAME.hipHalf,
  idle: IDLE,
  run: RUN,
  swing: [0.24, 0.04],
  lights: LIGHTS,
  charge: CHARGE,
  heavy: HEAVY,
  quench: QUENCH,
  skills: SKILLS,
  other: overhead(1.6),
  roll: track([
    { at: 0, pose: DIVE, ease: 'even' },
    { at: 1, pose: TUCK, ease: 'out' },
    { at: 2, pose: TUCK, ease: 'even' },
    { at: 3, pose: RISE, ease: 'soft' },
  ]),
  flask: track([
    { at: 0, pose: IDLE, ease: 'even' },
    { at: 1, pose: REACH, ease: 'soft' },
    { at: 1.7, pose: DRINK, ease: 'out' },
    { at: 2.3, pose: DRINK, ease: 'even' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  stagger: track([
    { at: 0, pose: STAGGER, ease: 'even' },
    { at: 1.1, pose: STAGGER, ease: 'even' },
    { at: 2.1, pose: BRACE, ease: 'soft' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  death: track([
    { at: 0, pose: STAGGER, ease: 'even' },
    { at: 1, pose: KNEEL, ease: 'in' },
    { at: 2, pose: KNEEL, ease: 'even' },
    { at: 2.6, pose: FALLEN, ease: 'in' },
    { at: 3, pose: FALLEN, ease: 'even' },
  ]),
  parry: PARRY,
  finish: turnChain,
}

export const chainer: Visual = {
  height: 1.8,
  frame: FRAME,
  parts: CHAINER_BODY,
  skirt: { bone: 'drape', rows: HEMS.chainer },
  cycle: (speed) => 1 + 0.25 * Math.min(speed, 6),
  pose: poseOf(KIT),
}

// ── 손에서 추까지의 사슬 ──
/** 마디 하나의 길이(m)와 가장 많은 마디. 마디마다 고리가 둘이고, 마디 하나가 뼈 하나를 쓴다 */
const SPAN = 0.5
const MOST = BONE_INDEX.tail
/** 추가 땅에 묻히지 않는 높이(m) */
const FLOOR = 0.13
/** 지금 놓을 사슬. 뼈대의 뼈 열여덟 칸에 마디와 추의 축을 그대로 쓴다 */
const strand = { bones: new Float32Array(BONES.length * BONE_STRIDE) }
const CHAIN_FRAME: Frame3 = {
  ...FRAME,
  settle: (_, bones) => bones.set(strand.bones),
}

const edge = turned(0, 0, Math.PI / 2)
/** 마디의 +x가 추 쪽이다. 고리는 하나 걸러 직각으로 선다 */
const spanParts = (i: number): RigPart[] => [
  part('chainerLink', BONES[i], 'none', false, { at: [0.25 * SPAN, 0, 0] }),
  part('chainerLink', BONES[i], 'none', false, { at: [0.75 * SPAN, 0, 0], basis: edge }),
]
const weight = (scale: readonly [number, number, number], z = 0, yaw = 0): RigPart =>
  part('chainerWeight', BONES[MOST], 'none', false, {
    ...{ at: [0, 0, z], scale, basis: turned(yaw) },
  })
/** 넓적추는 납작하고 넓고, 뾰족추는 길게 뽑은 부리가 있고, 쌍추는 갈라진 두 사슬 끝의 작은 추 둘이다 */
export const WEIGHTS: Readonly<Record<HeadId, readonly RigPart[]>> = {
  'head.broad': [weight([1.05, 0.95, 1.7])],
  'head.pick': [
    weight([0.95, 0.85, 0.85]),
    part('chainerSpike', BONES[MOST], 'none', false, { at: [0.42, 0, 0], scale: [1.1, 1, 1] }),
  ],
  'head.twin': [weight([0.8, 0.8, 0.8], 0.08, 0.5), weight([0.8, 0.8, 0.8], -0.08, -0.5)],
}
const strands = Object.fromEntries(
  Object.entries(WEIGHTS).map(([head, ends]) => [
    head,
    Array.from({ length: MOST + 1 }, (_, count): Visual => {
      const spans = Array.from({ length: count }, (_, i) => spanParts(i)).flat()
      return { ...chainer, skirt: undefined, frame: CHAIN_FRAME, parts: [...spans, ...ends] }
    }),
  ]),
) as unknown as Record<HeadId, Visual[]>

/** 구르는 몸의 자세에서 구름만 뺀 것. 손은 이미 구른 자리라, 사슬까지 굴리면 두 번 돈다 */
export const chainPose: Pose = new Float32Array(POSE_SIZE)
const from = new Float32Array(3)
const to = new Float32Array(3)
const bend = new Float32Array(3)
const last = new Float32Array(3)
const next = new Float32Array(3)

/** 축 셋과 자리를 쓴다. +x가 (dx, dy, dz)이고 `stretch`만큼 늘어난다 */
function writeSpan(o: number, dx: number, dy: number, dz: number, at: Float32Array, stretch = 1) {
  const { bones } = strand
  const long = Math.hypot(dx, dy, dz) || 1
  const [x, y, z] = [dx / long, dy / long, dz / long]
  // 옆축은 땅과 나란하다. 곧게 선 마디는 z를 쓴다
  const flat = Math.hypot(x, z)
  const [sx, sz] = flat > 0.05 ? [-z / flat, x / flat] : [0, 1]
  bones.set([x * stretch, y * stretch, z * stretch], o)
  bones.set([-y * sz, x * sz - z * sx, y * sx], o + 3)
  bones.set([sx, 0, sz], o + 6)
  bones.set(at, o + 9)
}

/** 자세와 놓인 뼈대에서 사슬을 만든다. `chainPose`와 함께 놓는다. `body`는 바로 앞에 놓은 사슬꾼의 뼈(몸의 좌표)다 */
export function swungChain(p: Pose, body: Float32Array, head: HeadId): Visual {
  const tool = BONE_INDEX.tool * BONE_STRIDE
  const c = POSE_AT.chain
  const [yaw, reach, high, bow, sag] = [p[c], p[c + 1], p[c + 2], p[c + 3], p[c + 4]]
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)]
  for (let k = 0; k < 3; k++) from[k] = body[tool + 9 + k] + 0.14 * body[tool + 3 + k]
  to[0] = reach * cos
  to[1] = Math.max(high, FLOOR)
  to[2] = reach * sin
  const straight = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2])
  // 가운데는 도는 쪽으로 앞서고(추가 뒤처진다) 무게만큼 처진다
  bend[0] = (from[0] + to[0]) / 2 + 0.5 * bow * straight * sin
  bend[1] = (from[1] + to[1]) / 2 - 2 * sag
  bend[2] = (from[2] + to[2]) / 2 - 0.5 * bow * straight * cos
  const count = Math.min(Math.max(Math.round((straight + sag) / SPAN), 2), MOST)
  chainPose.set(p)
  chainPose[POSE_AT.tumble] = 0
  last.set(from)
  for (let i = 0; i < count; i++) {
    const t = (i + 1) / count
    const u = 1 - t
    for (let k = 0; k < 3; k++) next[k] = u * u * from[k] + 2 * u * t * bend[k] + t * t * to[k]
    next[1] = Math.max(next[1], 0.06)
    const [dx, dy, dz] = [next[0] - last[0], next[1] - last[1], next[2] - last[2]]
    writeSpan(i * BONE_STRIDE, dx, dy, dz, last, Math.hypot(dx, dy, dz) / SPAN)
    last.set(next)
  }
  // 추는 사슬의 끝이 향하는 쪽으로 눕는다. 땅에 닿으면 바닥과 나란하다
  const dy = to[1] <= FLOOR + 0.1 ? 0 : to[1] - bend[1]
  writeSpan(MOST * BONE_STRIDE, to[0] - bend[0], dy, to[2] - bend[2], to)
  return strands[head][count]
}
/** 사슬 끝의 뼈에서 추가 차지하는 길이(m). 궤적의 폭이다 */
export const WEIGHT_SPAN = { bone: MOST, low: -0.55, high: 0.5 } as const
/** 사슬 한 벌이 쓰는 고리와 추 */
export const FULL_CHAINS: readonly Visual[] = Object.values(strands).map((each) => each[MOST])
