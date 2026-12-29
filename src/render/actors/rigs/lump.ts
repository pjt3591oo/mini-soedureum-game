// 덩이쇠(02의 9.5절, 04의 12.3절). 목 없는 네모난 쇳덩이다. 디딜 때마다 온몸이 내려앉고, 하는 일마다 앞에 오래 끈다.
// 외피판 셋은 남은 수를 멀리서 셀 수 있게 앞 한 장, 뒤 두 장으로 나눠 붙였다.
import {
  type Act,
  ANKLE,
  breath,
  clamp01,
  type Gait,
  sampleTrack,
  smooth,
  step,
  TAU,
  track,
} from '../motion.ts'
import { type Frame3, mixPose, POSE_AT, type Pose, pose } from '../skeleton.ts'
import { joints } from './region.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.29,
  thigh: 0.36,
  shin: 0.33,
  spineAt: 0.1,
  chestAt: 0.12,
  neck: [0.46, 1.03],
  shoulder: [0, 0.76, 0.7],
  upperArm: 0.62,
  lowerArm: 0.56,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
/** 앞의 것일수록 끝까지 남는다 */
const PLATES: RigPart[] = (
  [
    [0.57, 0.48, 0, 0],
    [-0.55, 0.52, 0.45, 2.62],
    [-0.55, 0.52, -0.45, -2.62],
  ] as const
).map(([x, y, z, yaw], plate) =>
  part('lumpPlate', 'chest', 'none', true, {
    at: [x, y, z],
    basis: turned(yaw, plate === 0 ? 0.02 : -0.03, plate === 0 ? 0.05 : 0),
    scale: [1.1, 1.12, 1.13],
    plate,
  }),
)
const PARTS: RigPart[] = [
  part('lumpHips', 'hips', 'lower'),
  part('lumpChest', 'chest', 'none', true),
  part('lumpHead', 'head', 'none', true, { scale: [1.3, 1.35, 1.25] }),
  ...joints({
    arm: [
      [1.75, 0.62],
      [1.85, 0.56],
    ],
    leg: [
      [1.75, 0.36],
      [1.9, 0.33],
    ],
    foot: 1.55,
    kind: 'lump',
  }),
  part('lumpMaul', 'handR', 'none', true),
  part('lumpMaul', 'handL', 'none', true),
  ...PLATES,
]

const STAND = pose(null, {
  hips: [0, 0.76, 0, 0, 0.02, 0],
  spine: [0, 0.03, 0],
  chest: [0, 0.05, 0],
  head: [0, -0.04, 0],
  handR: [0.16, 0.66, 0.94],
  elbowR: [-0.7, 0, 0.8],
  handL: [0.16, 0.66, -0.94],
  elbowL: [-0.7, 0, -0.8],
  footR: [-0.02, ANKLE, 0.33, 0.25],
  footL: [0.04, ANKLE, -0.33, -0.25],
})
// ── 땅 치기: 두 주먹을 머리 위로 모아 들었다가 온몸으로 내리찍는다 ──
const HOIST = pose(STAND, {
  hips: [-0.12, 0.76, 0, 0, -0.08, 0],
  spine: [0, -0.06, 0],
  chest: [0, -0.1, 0],
  head: [0, 0.08, 0],
  handR: [0.12, 2.62, 0.4],
  elbowR: [0.2, 0, 1],
  handL: [0.12, 2.62, -0.4],
  elbowL: [0.2, 0, -1],
  footR: [-0.16, ANKLE, 0.38, 0.3],
  footL: [0.14, ANKLE, -0.38, -0.2],
})
const HOIST_DEEP = pose(HOIST, {
  hips: [-0.2, 0.74, 0, 0, -0.14, 0],
  chest: [0, -0.16, 0],
  handR: [-0.16, 2.6, 0.4],
  handL: [-0.16, 2.6, -0.4],
})
const SMASH = pose(STAND, {
  hips: [0.16, 0.6, 0, 0, 0.34, 0],
  spine: [0, 0.18, 0],
  chest: [0, 0.2, 0],
  head: [0, -0.34, 0],
  handR: [1.62, 0.52, 0.34],
  elbowR: [-0.4, 0.4, 1],
  handL: [1.62, 0.52, -0.34],
  elbowL: [-0.4, 0.4, -1],
  footR: [-0.24, ANKLE, 0.38, 0.3],
  footL: [0.2, ANKLE, -0.38, -0.2],
})
const SUNK = pose(SMASH, {
  hips: [0.2, 0.5, 0, 0, 0.42, 0],
  handR: [1.6, 0.46, 0.38],
  handL: [1.6, 0.46, -0.38],
})
/** 들기에 앞서 두 주먹을 땅에 끌며 주저앉는다 */
const SQUAT = pose(STAND, {
  hips: [0.02, 0.64, 0, 0, 0.24, 0],
  chest: [0, 0.16, 0],
  head: [0, 0.1, 0],
  handR: [0.5, 0.52, 0.72],
  handL: [0.5, 0.52, -0.72],
})
/** 박힌 주먹에 체중을 실어 몸부터 일으킨다 */
const HEAVE = pose(SUNK, {
  hips: [0.0, 0.62, 0, 0.1, 0.3, 0.07],
  chest: [0.1, 0.14, 0.05],
  handR: [1.1, 0.56, 0.6],
  handL: [1.36, 0.46, -0.46],
})
const SLAM = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.2, pose: SQUAT, ease: 'soft' },
    { at: 0.62, pose: HOIST, ease: 'soft' },
    { at: 0.88, pose: HOIST_DEEP, ease: 'soft' },
    { at: 1, pose: SMASH, ease: 'in' },
    { at: 1.8, pose: SUNK, ease: 'out' },
    { at: 2.25, pose: SUNK, ease: 'even' },
    { at: 2.62, pose: HEAVE, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
// ── 휘두르기: 몸통을 감았다가 통째로 돌려 오른 주먹으로 앞을 쓴다 ──
const WOUND = pose(STAND, {
  hips: [-0.08, 0.7, 0, 0.55, 0.04, 0.03],
  spine: [0.2, 0.04, 0],
  chest: [0.35, 0.04, 0.03],
  head: [-0.6, 0, 0],
  handR: [-0.98, 1.36, 0.72],
  elbowR: [0.2, 0.1, 1],
  handL: [0.86, 1.1, 0.0],
  elbowL: [0, -0.2, -1],
  footR: [-0.24, ANKLE, 0.38, 0.6],
  footL: [0.22, ANKLE, -0.36, 0],
})
const ACROSS = pose(STAND, {
  hips: [0.18, 0.64, 0, -0.1, 0.18, 0],
  spine: [-0.06, 0.08, 0],
  chest: [-0.12, 0.08, 0],
  head: [0.2, -0.1, 0],
  handR: [1.6, 0.9, 0.34],
  elbowR: [-0.2, 0.3, 1],
  handL: [-0.4, 1.0, -0.98],
  footR: [0.24, ANKLE, 0.36, 0.1],
  footL: [-0.2, ANKLE, -0.38, -0.3],
})
const SPENT = pose(ACROSS, {
  hips: [0.08, 0.64, 0, -0.7, 0.14, -0.05],
  spine: [-0.2, 0.08, 0],
  chest: [-0.35, 0.08, -0.04],
  head: [0.7, -0.1, 0],
  handR: [1.0, 0.86, -1.2],
  handL: [-0.86, 0.96, -0.4],
})
/** 감기 전에 반대로 한 번 흔들린다 */
const ROCK = pose(STAND, {
  hips: [0.02, 0.72, 0, -0.16, 0.06, -0.07],
  chest: [-0.14, 0.06, -0.05],
  handR: [0.44, 0.6, 0.82],
  handL: [-0.1, 0.7, -0.94],
})
const SWEEP = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.2, pose: ROCK, ease: 'soft' },
    { at: 0.64, pose: WOUND, ease: 'soft' },
    { at: 0.88, pose: WOUND, ease: 'even' },
    { at: 1, pose: ACROSS, ease: 'in' },
    { at: 1.9, pose: SPENT, ease: 'out' },
    { at: 2.4, pose: SPENT, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const STAGGER = pose(STAND, {
  hips: [-0.12, 0.74, 0, 0.08, -0.08, 0.05],
  chest: [0.12, -0.1, 0.05],
  head: [0.1, -0.1, 0.1],
  handR: [0.0, 0.86, 1.14],
  handL: [0.3, 0.9, -1.1],
  footR: [-0.24, ANKLE, 0.36, 0.3],
})
/** 판이 다 깨져 주저앉았다. 한쪽으로 기울고 두 주먹을 땅에 늘어뜨린다 */
const SLUMP = pose(STAND, {
  hips: [-0.06, 0.44, 0, 0.06, 0.26, 0.1],
  spine: [0, 0.16, 0.05],
  chest: [0.04, 0.2, 0.06],
  head: [0.1, 0.3, 0.12],
  handR: [0.86, 0.46, 0.98],
  elbowR: [-0.4, 0.4, 1],
  handL: [0.72, 0.46, -1.02],
  elbowL: [-0.4, 0.4, -1],
  footR: [0.3, ANKLE, 0.48, 0.6],
  footL: [0.34, ANKLE, -0.46, -0.6],
})
/** 이보다 긴 경직은 움찔이 아니라 주저앉기다 */
const SLUMP_FROM = 60
const GAIT: Gait = { stance: 0.64, lift: 0.16, drag: 1, mid: 0.02 }

export const lump: Visual = {
  height: 2.4,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.35,
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock } = act
    const attack = attackOf(act)
    if (attack) {
      const keys = attack.id === 'attack.lumpSweep' ? SWEEP : SLAM
      sampleTrack(keys, attack.tick, attack.stages, 1.5, out)
      // 가득 든 주먹이 무게에 떤다
      const held = clamp01((attack.tick / attack.stages.windup - 0.6) / 0.2)
      if (attack.tick < 0.88 * attack.stages.windup) {
        out[POSE_AT.handR + 1] += 0.02 * held * Math.sin(attack.tick * 0.8)
        out[POSE_AT.handL + 1] += 0.02 * held * Math.sin(attack.tick * 0.8 + 1.2)
      }
      return
    }
    if (motion === 'groggy' || (motion === 'stagger' && ticks > SLUMP_FROM)) {
      const total = ticks > 0 ? ticks : 240
      const down = smooth(clamp01(tick / 16)) * (1 - smooth(clamp01((tick - total + 40) / 40)))
      mixPose(STAND, SLUMP, down, out)
      out[POSE_AT.chest + 1] += 0.04 * down * breath(tick / 60, 1.9)
      return
    }
    if (motion === 'stagger') {
      mixPose(STAGGER, STAND, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
      return
    }
    out.set(STAND)
    if (motion !== 'walk') {
      out[POSE_AT.hips + 1] += 0.012 * breath(clock, 3.9)
      out[POSE_AT.chest + 1] += 0.025 * breath(clock, 3.9)
      out[POSE_AT.chest + 2] += 0.02 * breath(clock, 7.1)
      out[POSE_AT.handR + 1] += 0.02 * breath(clock - 0.5, 3.9)
      out[POSE_AT.handL + 1] += 0.02 * breath(clock - 0.9, 3.9)
      out[POSE_AT.hips + 2] += 0.03 * breath(clock, 7.1)
      // 이따금 한쪽 어깨를 들썩여 무게를 추스른다
      const shrug = smooth(clamp01(4 * breath(clock, 9.3) - 3))
      out[POSE_AT.chest + 2] += 0.1 * shrug
      out[POSE_AT.handR + 1] += 0.14 * shrug
      out[POSE_AT.head + 2] -= 0.16 * shrug
      return
    }
    // 발이 닿는 순간 가장 낮고, 천천히 다시 일어선다
    const beat = 2 * act.phase
    const since = beat - Math.floor(beat)
    const drop = (1 - since) ** 3 * smooth(clamp01(since / 0.12))
    const turn = TAU * act.phase
    const lean = Math.sin(turn + 0.5)
    out[POSE_AT.hips + 1] += 0.02 - 0.1 * drop
    out[POSE_AT.hips + 5] += 0.1 * lean
    out[POSE_AT.hips + 3] -= 0.14 * Math.cos(turn)
    out[POSE_AT.hips + 2] += 0.05 * lean
    // 가슴은 골반과 엇갈려 늦게 돌고, 머리는 디딜 때마다 어깨에 파묻힌다
    out[POSE_AT.chest] += 0.18 * Math.cos(turn - 0.6)
    out[POSE_AT.chest + 1] += 0.09 * drop
    out[POSE_AT.chest + 2] -= 0.06 * Math.sin(turn - 0.4)
    out[POSE_AT.head + 1] += 0.16 * drop
    out[POSE_AT.head + 2] += 0.05 * Math.sin(turn - 1.1)
    out[POSE_AT.handR] -= 0.2 * Math.cos(turn - 0.3)
    out[POSE_AT.handL] += 0.2 * Math.cos(turn - 0.3)
    out[POSE_AT.handR + 1] -= 0.07 * drop
    out[POSE_AT.handL + 1] -= 0.07 * drop
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
