// 종의 혀(02의 10.4·10.5절, 04의 12.3절). 추에 허리부터 굳은 몸이 사슬에 매달려 흔들린다. 하려는 일은 추가 먼저 말한다:
// 뒤로 끌려 올라가면 진자, 곧게 들리면 추 찍기, 옆으로 넘어져 사슬이 늘어지면 그로기, 위로 감겨 올라가면 물러나기다.
// 기울기는 매단 자리에서 멀어진 만큼이다. 어느 쪽을 보고 있어도 자루의 위 끝은 매단 자리를 향한다.

import type { TongueView } from '../../../sim/view.ts'
import { TONGUE } from '../../build/bellTongueMesh.ts'
import { type Act, breath, clamp01, sampleTrack, smooth, TAU, track } from '../motion.ts'
import {
  BONE_INDEX,
  BONE_STRIDE,
  type Frame3,
  mixPose,
  POSE_AT,
  type Pose,
  pose,
  writeTurn,
} from '../skeleton.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

/** 손에 든 것이 없어 비는 `tool`의 칸. 자루의 이음매마다 더 꺾인 pitch와 roll이다 */
const BEND = POSE_AT.tool + 1
/** 추의 가운데가 바닥에서 뜬 높이(m)와, 몸의 뿌리에서 추까지 뒤로 물러난 거리 */
const HANG_Y = 0.98
const BEHIND = -0.3
const RODS = ['thighR', 'shinR', 'tool'] as const
/** 추에 묻힌 자루의 밑동 */
const ROOT = 0.56

/** 매단 자리에서 종 조각의 아래 끝까지(m) */
const BELL_LONG = 0.82
const BELLS = [
  { bone: BONE_INDEX.hang, swing: POSE_AT.hang, side: 1 },
  { bone: BONE_INDEX.drape, swing: POSE_AT.drape, side: -1 },
] as const

const local = new Float32Array(9)

/** 비는 뼈 셋을 자루의 세 마디로 놓는다 */
function settle(p: Pose, bones: Float32Array): void {
  const hips = BONE_INDEX.hips * BONE_STRIDE
  let from = hips
  for (let i = 0; i < RODS.length; i++) {
    const o = BONE_INDEX[RODS[i]] * BONE_STRIDE
    writeTurn(local, 0, p[BEND], p[BEND + 1])
    const [ax, ay] = i === 0 ? [BEHIND, ROOT] : [0, TONGUE.rod]
    for (let k = 0; k < 3; k++) {
      bones[o + 9 + k] = bones[from + 9 + k] + bones[from + k] * ax + bones[from + 3 + k] * ay
    }
    for (let axis = 0; axis < 9; axis += 3) {
      for (let k = 0; k < 3; k++) {
        bones[o + axis + k] =
          bones[from + k] * local[axis] +
          bones[from + 3 + k] * local[axis + 1] +
          bones[from + 6 + k] * local[axis + 2]
      }
    }
    from = o
  }
  // 허리띠에 매달린 종 조각. 몸이 기울어도 늘 아래로 늘어진다
  const waist = BONE_INDEX.spine * BONE_STRIDE
  for (const { bone, swing, side } of BELLS) {
    const o = bone * BONE_STRIDE
    for (let k = 0; k < 3; k++) {
      bones[o + 9 + k] =
        bones[waist + 9 + k] + bones[waist + k] * 0.04 + bones[waist + 6 + k] * 0.52 * side
    }
    bones[o + 10] = Math.max(bones[o + 10], 0.2)
    // 추가 바닥에 누우면 종 조각도 옆으로 눕는다
    const lie = Math.acos(clamp01((bones[o + 10] - 0.18) / BELL_LONG))
    writeTurn(bones, 0, p[swing], p[swing + 1] - side * lie, o)
  }
}

const FRAME: Frame3 = {
  hipHalf: 0.2,
  thigh: 0.4,
  shin: 0.4,
  spineAt: 0.56,
  chestAt: 0.56,
  neck: [0.1, 0.74],
  shoulder: [0.02, 0.48, 0.56],
  upperArm: 0.86,
  lowerArm: 0.92,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle,
}

const ARMS = (['R', 'L'] as const).flatMap((side): RigPart[] => {
  // 왼팔이 더 굵게 굳었다
  const k = side === 'L' ? 1.22 : 1.06
  return [
    part('tongueUpperArm', `upperArm${side}`, 'none', true, { scale: [k, 1, k] }),
    part('tongueForearm', `lowerArm${side}`, 'none', true, { scale: [1.08 * k, 1, 1.08 * k] }),
    part('tongueHand', `hand${side}`, 'none', true, { scale: [1.15, 1.08, 1.15] }),
  ]
})
const PARTS: RigPart[] = [
  // 맨 위의 마디가 먼저다. 사슬이 이 행렬에 이어진다(`tip`)
  part('tongueRod', 'tool', 'none', true),
  part('tongueShaft', 'shinR', 'none', true),
  part('tongueShaft', 'thighR', 'none', true, { basis: turned(1.9) }),
  part('tongueBall', 'hips', 'lower', false, { at: [BEHIND, 0, 0] }),
  part('tongueMelt', 'hips', 'lower', false, { at: [-0.04, 0.42, 0] }),
  part('tongueWaist', 'spine', 'lower', true, { at: [0, 0.02, 0] }),
  part('tongueTorso', 'chest', 'none', true),
  part('tongueCollar', 'chest', 'none', true, { at: [0, 0.5, 0] }),
  part('tongueHead', 'head', 'none', true, { scale: [1.12, 1.12, 1.12] }),
  part('tongueBells', 'hang', 'none', true, { scale: [1.35, 1.3, 1.35] }),
  part('tongueBells', 'drape', 'none', true, { basis: turned(2.6), scale: [1.1, 1.15, 1.1] }),
  ...ARMS,
  // 앞의 것일수록 끝까지 남는다. 가슴 앞, 왼쪽 등, 오른쪽 등이라 어느 쪽에서도 두 장이 보인다
  part('tonguePlate', 'chest', 'none', true, {
    at: [0.44, 0.24, 0],
    basis: turned(0, -0.08, 0.07),
    scale: [1.2, 0.98, 1.02],
    plate: 0,
  }),
  part('tonguePlate', 'chest', 'none', true, {
    at: [-0.22, 0.4, -0.56],
    basis: turned(-1.95, -0.42, 0.1),
    scale: [1.2, 1.06, 1.08],
    plate: 1,
  }),
  part('tonguePlate', 'chest', 'none', true, {
    at: [-0.22, 0.4, 0.56],
    basis: turned(1.95, -0.42, -0.1),
    scale: [1.2, 1.06, 1.08],
    plate: 2,
  }),
]

/** 두 자세의 사이. 자세를 만들 때만 쓴다 */
function between(from: Pose, to: Pose, t: number): Pose {
  const out = from.slice()
  mixPose(from, to, t, out)
  return out
}

/** 매달려 있다. 윗몸이 앞으로 기울고 두 팔이 늘어진다 */
const HUNG = pose(null, {
  hips: [0, HANG_Y, 0, 0, 0, 0],
  spine: [0.04, 0.34, 0],
  chest: [0.08, 0.32, 0.04],
  head: [-0.06, 0.02, 0.05],
  handR: [0.98, 0.96, 0.7],
  elbowR: [-0.5, 0, 1],
  handL: [0.74, 0.88, -0.78],
  elbowL: [-0.5, 0, -1],
  footR: [0, 0.2, 0.2, 0],
  footL: [0, 0.2, -0.2, 0],
})
/** 생명이 절반 아래다. 추에서 몸을 뜯어내려는 듯 한 손을 뻗고 다른 손으로 추를 밀어낸다 */
const STRAIN = pose(HUNG, {
  spine: [-0.12, 0.56, 0.06],
  chest: [-0.2, 0.3, 0.1],
  head: [0.2, -0.5, 0],
  handR: [1.9, 1.86, 0.86],
  handL: [0.3, 1.06, -0.86],
  elbowL: [-0.6, 0.7, -0.8],
})
/** 버릇: 주먹으로 추를 두드리고 고개를 기울여 소리를 듣는다. 옛 주종 장인의 손이다 */
const KNOCK = pose(HUNG, {
  spine: [0.26, 0.24, 0.05],
  chest: [0.3, 0.16, 0.14],
  head: [0.34, 0.16, 0.5],
  handR: [0.12, 1.16, 0.94],
  elbowR: [0.3, 0.5, 1],
})
/** 진자의 예고 앞. 사슬이 풀려 처진다 */
const SAG = pose(HUNG, {
  hips: [0, HANG_Y - 0.2, 0, 0, 0.08, 0],
  spine: [0, 0.52, 0],
  chest: [0, 0.44, 0],
  head: [0, 0.3, 0],
  handR: [1.1, 0.5, 0.74],
  handL: [1.0, 0.46, -0.78],
})
/** 진자의 예고. 두 손으로 자루를 끌어안고 웅크려 뒤로 끌려 올라간다 */
const DRAWN = pose(HUNG, {
  hips: [0, HANG_Y + 0.5, 0, 0, 0.04, 0],
  spine: [0, 0.06, 0],
  chest: [0, -0.16, 0],
  head: [0, 0.4, 0],
  handR: [-0.12, 3.3, 0.24],
  elbowR: [0.5, 0, 1],
  handL: [-0.12, 2.96, -0.24],
  elbowL: [0.5, 0, -1],
})
/** 돌아오는 진자의 예고. 두 팔을 뒤로 벌려 젖힌다. 가는 진자와 외곽선이 갈린다 */
const REARED = pose(HUNG, {
  hips: [0, HANG_Y + 0.42, 0, 0, 0, 0],
  spine: [0, -0.04, 0],
  chest: [0, -0.3, 0],
  head: [0, -0.36, 0],
  handR: [-0.7, 2.7, 1.72],
  elbowR: [-0.6, -0.5, 0.6],
  handL: [-0.7, 2.7, -1.72],
  elbowL: [-0.6, -0.5, -0.6],
})
/** 쓸고 지나간다. 추가 앞서고 두 팔이 갈고리처럼 벌어진다 */
const SWEEP = pose(HUNG, {
  hips: [0, HANG_Y - 0.08, 0, 0, 0, 0],
  spine: [0, 0.6, 0],
  chest: [0, 0.4, 0],
  head: [0, -0.62, 0],
  handR: [1.3, 0.98, 1.5],
  elbowR: [-0.5, 0.6, 1],
  handL: [1.3, 0.98, -1.5],
  elbowL: [-0.5, 0.6, -1],
})
/** 2막의 쓸기. 한 팔을 앞으로 내뻗고 한 팔은 바닥을 긁는다 */
const RAKE = pose(SWEEP, {
  spine: [-0.16, 0.66, 0.1],
  chest: [-0.24, 0.36, 0.16],
  handR: [2.1, 1.3, 0.9],
  handL: [0.9, 0.5, -1.6],
})
/** 끝에서 멎었다. 추가 바닥에 걸리고 윗몸이 앞으로 늘어져 등이 드러난다. 때릴 틈이다 */
const SPENT = pose(HUNG, {
  hips: [0, 0.74, 0, 0, 0, 0],
  spine: [0.06, 0.62, 0.04],
  chest: [0.08, 0.54, 0.06],
  head: [0, 0.4, 0.1],
  handR: [1.46, 0.42, 0.76],
  handL: [1.24, 0.4, -0.86],
})

// ── 추 찍기: 두 손을 번갈아 뻗어 사슬을 감아 오른다. 세 번 덜컥 들렸다가 그 자리에 떨어진다 ──
const HOISTED = pose(HUNG, {
  hips: [0, 3.2, 0, 0, -0.06, 0],
  spine: [0, 0.08, 0],
  chest: [0, -0.18, 0],
  head: [0, 0.5, 0],
  handR: [-0.16, 5.6, 0.14],
  elbowR: [0.4, 0.2, 1],
  handL: [-0.16, 5.3, -0.14],
  elbowL: [0.4, 0.2, -1],
})
const FIRST = pose(HOISTED, {
  hips: [0, 1.6, 0, 0, 0.03, 0.08],
  chest: [0.2, -0.06, 0.12],
  handR: [-0.16, 4.1, 0.14],
  handL: [0.5, 2.5, -0.7],
})
const SECOND = pose(HOISTED, {
  hips: [0, 2.4, 0, 0, -0.02, -0.08],
  chest: [-0.2, -0.12, -0.12],
  handR: [0.44, 3.6, 0.6],
  handL: [-0.16, 4.8, -0.14],
})
const POUND = pose(HUNG, {
  hips: [0, 0.6, 0, 0, 0.04, 0],
  spine: [0, 0.7, 0],
  chest: [0, 0.6, 0],
  head: [0, 0.3, 0],
  handR: [1.36, 0.4, 1.2],
  handL: [1.36, 0.4, -1.2],
})
POUND[BEND] = -0.09
const REBOUND = pose(POUND, {
  hips: [0, 0.8, 0, 0, -0.04, 0.05],
  spine: [0, 0.46, 0],
  chest: [0, 0.3, 0],
  head: [0, -0.1, 0],
  handR: [1.2, 0.7, 1.2],
  handL: [1.24, 0.6, -1.2],
})
const SLAM = track(
  [
    { at: 0, pose: HUNG, ease: 'even' },
    { at: 0.13, pose: SAG, ease: 'soft' },
    { at: 0.28, pose: FIRST, ease: 'out' },
    { at: 0.37, pose: FIRST, ease: 'even' },
    { at: 0.5, pose: SECOND, ease: 'out' },
    { at: 0.58, pose: SECOND, ease: 'even' },
    { at: 0.74, pose: HOISTED, ease: 'out' },
    { at: 0.91, pose: HOISTED, ease: 'even' },
    { at: 1, pose: POUND, ease: 'in' },
    { at: 1.5, pose: POUND, ease: 'even' },
    { at: 2.1, pose: REBOUND, ease: 'out' },
    { at: 2.45, pose: POUND, ease: 'in' },
    { at: 3, pose: SPENT, ease: 'soft' },
  ],
  true,
)

const STAGGER = pose(HUNG, {
  hips: [-0.1, HANG_Y, 0, 0.1, -0.14, 0.1],
  spine: [0.1, 0.1, 0.1],
  chest: [0.16, -0.16, 0.14],
  head: [0.2, -0.5, 0.2],
  handR: [0.3, 1.9, 1.3],
  handL: [0.5, 1.6, -1.3],
})
/** 그로기: 사슬이 늘어져 추가 바닥에 누웠다. 자루는 뒤로 처지고 윗몸은 옆으로 쏟아졌다 */
const SLUMP = pose(HUNG, {
  hips: [0, 0.64, 0, 0.1, 0.16, 0.42],
  spine: [0, 0.56, 0.18],
  chest: [0.1, 0.5, 0.12],
  head: [0.2, 0.5, 0.2],
  handR: [1.0, 0.36, 1.5],
  handL: [1.34, 0.4, 0.1],
})
SLUMP[BEND] = -0.34
SLUMP[BEND + 1] = 0.06
/** 두 손으로 바닥을 밀어 일어나 본다 */
const PUSH = pose(SLUMP, {
  hips: [0, 0.7, 0, 0.06, 0.1, 0.26],
  spine: [0, 0.3, 0.08],
  chest: [0.05, 0.14, 0.04],
  head: [0.1, -0.2, 0],
  handR: [1.06, 0.34, 1.2],
  handL: [1.2, 0.34, -0.24],
})
PUSH[BEND] = -0.26
/** 쓰러짐: 사슬이 끊겨 떨어지고 추가 옆으로 구르며 자루가 바닥에 눕는다 */
const SNAPPED = pose(SLUMP, {
  hips: [0, 0.68, 0, 0.1, -0.5, 1.0],
  spine: [0, 0.4, 0.2],
  chest: [0.1, 0.3, 0.1],
  handR: [0.7, 0.3, 1.9],
  handL: [1.1, 0.3, 0.9],
})
SNAPPED[BEND] = -0.12
SNAPPED[BEND + 1] = 0.14
/** 구른 추가 되돌아왔다가 멎는다 */
const ROLLED = pose(SNAPPED, {
  hips: [0, 0.68, -0.1, 0.02, -0.44, 0.84],
  head: [0.3, 0.3, 0.3],
})
const DEATH = track(
  [
    { at: 0, pose: HUNG, ease: 'even' },
    { at: 0.5, pose: STAGGER, ease: 'out' },
    { at: 0.95, pose: between(STAGGER, STRAIN, 0.6), ease: 'soft' },
    { at: 1.4, pose: SLUMP, ease: 'in' },
    { at: 2, pose: SNAPPED, ease: 'in' },
    { at: 2.35, pose: ROLLED, ease: 'out' },
    { at: 2.7, pose: SNAPPED, ease: 'soft' },
    { at: 3, pose: SNAPPED, ease: 'even' },
  ],
  true,
)
const DEATH_STAGES = { windup: 30, strike: 30, recover: 36 }
/** 1막의 끝. 같은 자세로 더 빨리 쓰러지고, 끌려갈 때까지 누워 있는다(frame/tongueFall.ts) */
const DROP_STAGES = { windup: 14, strike: 18, recover: 1 }
/** 끌려가는 동안 두 팔이 뒤에 남는다. 종 밑에 닿을 때쯤 다 선다 */
const HAULED = pose(DRAWN, {
  hips: [0, 0.74, 0, 0, 0, 0],
  head: [0, -0.2, 0],
  handR: [0.9, 0.5, 0.9],
  handL: [0.9, 0.5, -0.9],
})

/** 어깨가 선 자세에서 놓인 자리. 추가 기운 만큼 두 손을 함께 옮긴다 */
const SHOULDER = { x: 0.5, y: 1.55 }
/** 추가 움직이는 쪽의 뒤로 팔이 끌리는 거리(m) */
const TRAIL = 0.75
/** 물러날 때 종 안으로 끌려 들어가는 거리(m)와, 그동안 몸이 종 쪽으로 눕는 기울기(1 m마다 m). 누워야 들린 입술 밑을 지난다 */
const REEL = { reach: 6, lean: 2.3, drop: 0.1 }

/** 매단 자리로 기운 만큼 온몸을 기울이고 팔을 어깨에 매단다. 팔은 무게로 늘 아래를 본다 */
function hangFrom(act: Act, share: number, base: number, out: Pose): void {
  const h = POSE_AT.hips
  // 먼저 눕고, 누운 채 끌려 들어간다
  const laid = REEL.lean * smooth(clamp01(act.hoist / 0.45))
  const pulled = REEL.reach * clamp01((act.hoist - 0.2) / 0.8) ** 1.5
  const pitch = Math.atan(act.leanX * share + act.inX * laid)
  const roll = Math.atan(act.leanZ * share + act.inZ * laid)
  out[h + 4] += pitch
  out[h + 5] += roll
  const [sp, cp, sr, cr] = [Math.sin(pitch), Math.cos(pitch), Math.sin(roll), Math.cos(roll)]
  const { x, y } = SHOULDER
  const dx = x * cp + y * sp * cr - x
  const dy = -x * sp + y * cp * cr - y
  const dz = y * sr
  const lift = out[h + 1] - base
  out[h] += act.inX * pulled
  out[h + 1] += REEL.drop * act.hoist
  out[h + 2] += act.inZ * pulled
  for (const at of [POSE_AT.handR, POSE_AT.handL]) {
    out[at] += dx - TRAIL * act.swayX + act.inX * pulled
    out[at + 1] = Math.max(out[at + 1] + dy + lift, 0.3)
    out[at + 2] += dz - TRAIL * act.swayZ + act.inZ * pulled
  }
}

const rest = HUNG.slice()
const low = HUNG.slice()
/** 쓸고 지나는 동안 윗몸이 추에 뒤처졌다가 앞지르는 정도 */
const drag = (s: number) => Math.sin(TAU * clamp01(s))
/** 떨리는 자루와 매달린 종 조각을 한꺼번에 울린다. `size`는 세기, `at`은 부딪힌 뒤의 틱이다 */
function toll(at: number, size: number, out: Pose): void {
  if (at <= 0) return
  const ring = size * Math.exp(-at / 13)
  out[POSE_AT.hips + 5] += 0.05 * ring * Math.sin(at * 1.9)
  out[POSE_AT.spine + 2] += 0.06 * ring * Math.sin(at * 1.9 - 0.8)
  out[POSE_AT.chest + 2] += 0.09 * ring * Math.sin(at * 1.9 - 1.6)
  out[POSE_AT.head + 2] += 0.16 * ring * Math.sin(at * 1.9 - 2.4)
  out[POSE_AT.handR] += 0.07 * ring * Math.sin(at * 2.1)
  out[POSE_AT.handL] -= 0.07 * ring * Math.sin(at * 2.1)
  out[BEND + 1] += 0.05 * ring * Math.sin(at * 1.7)
  const swing = size * Math.exp(-at / 26)
  out[POSE_AT.hang] += 0.7 * swing * Math.sin(at * 0.4)
  out[POSE_AT.drape] += 0.6 * swing * Math.sin(at * 0.4 - 0.5)
}
/** 1막 끝의 장면에서 몸에 주는 동작의 이름. sim에는 없다 */
export const TONGUE_DROP = 'tongueDrop'

export const bellTongue: Visual = {
  height: 4.2,
  frame: FRAME,
  parts: PARTS,
  core: 'tongueBall',
  tip: 'tongueRod',
  fallTicks: 96,
  cycle: () => 1,
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock, rage } = act
    // 숨이 아니라 사슬의 흔들림이다. 두 주기가 서로 달라 되풀이가 눈에 띄지 않는다.
    // 추가 먼저 가고 배, 가슴, 머리, 팔이 차례로 늦게 끌려온다
    mixPose(HUNG, STRAIN, 0.85 * rage, rest)
    const beat = clock - 12 * Math.floor(clock / 12) - 8.4
    const knock =
      (1 - rage) * smooth(clamp01(beat / 0.7)) * (1 - smooth(clamp01((beat - 2.6) / 0.9)))
    if (knock > 0) {
      mixPose(rest, KNOCK, knock, rest)
      // 두 번 두드리고, 멈춰 듣는다
      const tap = beat > 0.7 && beat < 1.6 ? Math.sin(((beat - 0.7) / 0.45) * Math.PI) ** 2 : 0
      rest[POSE_AT.handR + 2] += 0.2 * tap
    }
    const calm = 1 - 0.6 * knock
    rest[POSE_AT.hips + 4] += 0.055 * calm * breath(clock, 5.3)
    rest[POSE_AT.hips + 5] += 0.07 * calm * breath(clock, 3.9)
    rest[POSE_AT.spine + 1] -= 0.04 * calm * breath(clock - 0.35, 5.3)
    rest[POSE_AT.spine + 2] -= 0.05 * calm * breath(clock - 0.35, 3.9)
    rest[POSE_AT.chest + 1] += 0.06 * breath(clock, 3.1)
    rest[POSE_AT.chest + 2] -= 0.05 * calm * breath(clock - 0.7, 3.9)
    rest[POSE_AT.handR] += 0.14 * calm * breath(clock - 0.9, 5.3)
    rest[POSE_AT.handR + 2] += 0.1 * calm * breath(clock - 0.9, 3.9)
    rest[POSE_AT.handL] += 0.14 * calm * breath(clock - 1.1, 5.3)
    rest[POSE_AT.handL + 2] += 0.1 * calm * breath(clock - 1.1, 3.9)
    rest[POSE_AT.head] += 0.12 * breath(clock, 6.7) + 0.02 * rage * Math.sin(clock * 31)
    // 뜯어내려 용쓰다가 힘이 빠진다
    const heave = rage * Math.max(breath(clock, 2.7), 0)
    rest[POSE_AT.spine + 1] += 0.12 * heave
    rest[POSE_AT.handR] += 0.16 * heave
    rest[POSE_AT.chest + 2] += 0.025 * heave * Math.sin(clock * 37)

    const attack = attackOf(act)
    let share = 1
    /** 손의 자리를 적은 자세의 추 높이. 여기서 더 오르내린 만큼만 손을 옮긴다 */
    let base = 0
    if (motion === 'dead') {
      sampleTrack(DEATH, tick, DEATH_STAGES, 1, out)
      share = 1 - smooth(clamp01(tick / 30))
      base = out[POSE_AT.hips + 1]
      toll(tick - 58, 0.8, out)
    } else if (motion === 'groggy') {
      // 젖혀져 버티다가 무너지고, 가라앉은 뒤 한 번 밀고 일어서려다 도로 쏟아진다
      const total = ticks > 0 ? ticks : 300
      const reel = smooth(clamp01(tick / 9))
      const down = clamp01((tick - 11) / 18) ** 2
      const up = smooth(clamp01((tick - total + 50) / 50))
      const weight = down * (1 - up)
      mixPose(rest, STAGGER, reel * (1 - up), out)
      mixPose(out, SLUMP, weight, out)
      const tried = smooth(clamp01((tick - 122) / 36)) * (1 - clamp01((tick - 180) / 10) ** 2)
      if (tried > 0) mixPose(out, PUSH, 0.95 * tried * weight, out)
      out[POSE_AT.chest + 2] += 0.02 * tried * Math.sin(tick * 0.8)
      out[POSE_AT.chest + 1] += 0.06 * weight * breath(clock, 2.4)
      share = 1 - 0.7 * weight
      base = out[POSE_AT.hips + 1]
      toll(tick - 28, 0.9, out)
    } else if (motion === 'stagger') {
      mixPose(STAGGER, rest, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
      base = out[POSE_AT.hips + 1]
    } else if (motion === TONGUE_DROP) {
      sampleTrack(DEATH, tick, DROP_STAGES, 1, out)
      toll(tick - 31, 0.9, out)
      if (act.hoist > 0) mixPose(out, HAULED, smooth(clamp01(act.hoist / 0.5)), out)
      share = 1 - smooth(clamp01(tick / 14))
      base = out[POSE_AT.hips + 1]
    } else if (motion === 'withdraw') {
      // 몸을 웅크린다. 종 안으로 끌려 들어가는 것은 `hoist`가 한다
      const t = clamp01(tick / Math.max(ticks, 1))
      mixPose(rest, DRAWN, smooth(clamp01(t * 3)), out)
      base = out[POSE_AT.hips + 1]
      share = 1 - smooth(t)
    } else if (attack?.id === 'attack.tongueSlam') {
      sampleTrack(SLAM, attack.tick, attack.stages, 0.4, out)
      base = out[POSE_AT.hips + 1]
      // 다 들린 채 버티는 동안 사슬이 떤다
      const held = clamp01((base - 2.5) / 0.7)
      out[POSE_AT.hips + 5] += 0.035 * held * Math.sin(attack.tick * 0.7)
      out[POSE_AT.chest + 2] -= 0.03 * held * Math.sin(attack.tick * 0.7 - 0.8)
      share = 1 - 0.8 * smooth(clamp01((base - HANG_Y) / 1.6))
      toll(attack.tick - attack.stages.windup, 1.5, out)
    } else if (attack) {
      const { windup, strike, recover } = attack.stages
      const drawn = attack.id === 'attack.pendulumReturn' ? REARED : DRAWN
      const late = attack.tick - windup
      if (late < 0) {
        // 처졌다가 끌려 올라가고, 정점에서 웅크린 채 멎는다
        const way = attack.tick / windup
        const pull = smooth(clamp01((way - 0.16) / 0.6))
        mixPose(rest, SAG, smooth(clamp01(way / 0.18)), out)
        mixPose(out, drawn, pull, out)
        // 놓기 직전의 떨림
        out[POSE_AT.hips + 5] += 0.03 * pull * Math.sin(attack.tick * 0.9)
        out[POSE_AT.chest + 1] -= 0.1 * smooth(clamp01((way - 0.8) / 0.2))
        share = 1 + 0.35 * pull
      } else {
        // 추가 앞서 나가면 윗몸은 뒤에 남아 젖혀지고, 추가 멎으면 뒤늦게 앞으로 쏟아진다
        const s = clamp01(late / strike)
        mixPose(SWEEP, RAKE, rage, low)
        mixPose(drawn, low, smooth(clamp01(late / (0.36 * strike))), out)
        out[POSE_AT.spine + 1] -= 0.3 * drag(s)
        out[POSE_AT.chest + 1] -= 0.34 * drag(s - 0.05)
        out[POSE_AT.head + 1] -= 0.26 * drag(s - 0.1)
        out[BEND] += 0.05 * drag(s)
        share = 1.35 - 0.35 * smooth(clamp01(late / (0.3 * strike)))
        const t = late - strike
        if (t > 0) {
          const down = smooth(clamp01(t / 26))
          const up = smooth(clamp01((t - recover + 40) / 40))
          mixPose(out, SPENT, down, out)
          if (up > 0) mixPose(out, rest, up, out)
          // 멎은 추가 몇 번 더 흔들리다 선다. 윗몸은 한 박자 늦게 따라 쏠린다
          const fade = Math.exp(-t / 26) * (1 - up)
          const last = Math.max(t - 6, 0)
          out[POSE_AT.hips + 4] += 0.2 * fade * Math.sin(t * 0.21)
          out[POSE_AT.spine + 1] += 0.2 * fade * Math.sin(t * 0.21)
          out[POSE_AT.chest + 1] += 0.3 * fade * Math.sin(last * 0.21)
          out[POSE_AT.handR] += 0.35 * fade * Math.sin(last * 0.21)
          out[POSE_AT.handL] += 0.35 * fade * Math.sin(last * 0.21)
          out[POSE_AT.hang] -= 0.6 * fade * Math.sin(t * 0.3)
        }
      }
      base = out[POSE_AT.hips + 1]
    } else {
      out.set(rest)
      base = out[POSE_AT.hips + 1]
    }
    hangFrom(act, share, base, out)
    // 매달린 종 조각은 가는 쪽의 뒤로 끌린다
    out[POSE_AT.hang] += 0.9 * act.swayX + 0.1 * breath(clock, 2.3)
    out[POSE_AT.hang + 1] += 0.9 * act.swayZ + 0.12 * breath(clock, 2.9)
    out[POSE_AT.drape] += 0.8 * act.swayX + 0.1 * breath(clock + 0.6, 2.1)
    out[POSE_AT.drape + 1] += 0.8 * act.swayZ - 0.12 * breath(clock + 0.4, 2.7)
  },
}

/** 매단 자리에서 1 m 멀어질 때 자루의 위 끝이 되기우는 양. 띠의 끝 30 m에서 32°다 */
export const LEAN_PER_METRE = 0.021
const LEAN_MAX = 0.66
/** 이만큼 빠르면(m/s) 팔이 다 끌린다 */
const FULL_SWAY = 26
const SWAY_SECONDS = 0.09

/** 종에서 나오고 들어가는 데 걸리는 시간(초) */
const REEL_SECONDS = { out: 0.75, in: 1.1 }
/** 종 안에 숨은 것으로 보는 거리. 아가리에서 나간 만큼이다(m) */
const AT_MOUTH = 1.5
/** 물러나는 추가 눕기 시작하는 거리(m) */
const REEL_FROM = 9

/**
 * 2막에 종 안에 숨어 있어야 하는가. 아가리에 멈춰 있을 때만이다.
 * 쓰러져 되살아난 뒤 싸움이 다시 열리기 전에는 보스의 뷰가 없어 `body`로 안다
 */
export const isTongueInside = (
  tongue: TongueView | undefined,
  body?: Readonly<{ hidden?: boolean }>,
): boolean =>
  tongue
    ? tongue.hidden && tongue.stage === 'still' && Math.abs(tongue.out) < AT_MOUTH
    : !!body?.hidden

interface TongueCueView {
  readonly boss: { readonly tongue?: TongueView } | null
  readonly enemies?: readonly Readonly<{ alive: boolean; id: string; hidden?: boolean }>[]
}

/**
 * 자리에서 읽은 기울기와 끌림, 종 안으로 물러난 정도를 `act`에 적는다. 매단 자리를 모르면 처음 본 자리로 삼는다.
 * `bell`은 종의 가운데다
 */
export function createTongueCue(bell: Readonly<{ x: number; z: number }> | null = null) {
  let anchor: { x: number; z: number } | null = null
  let last: { x: number; z: number; now: number } | null = null
  let tongue: TongueView | undefined
  let body: Readonly<{ hidden?: boolean }> | undefined
  let [velX, velZ] = [0, 0]
  let hoist = 0
  return {
    /** 뷰에서 매단 자리와 흔들림의 단계를 읽는다. `steer`보다 먼저 부른다 */
    cue({ boss, enemies = [] }: TongueCueView) {
      tongue = boss?.tongue
      body = enemies.find(({ alive, id }) => alive && id === 'boss.bellTongue')
      if (tongue) anchor = tongue.hang
    },
    steer(act: Act, x: number, z: number, facing: number, now: number, fresh: boolean) {
      anchor ??= { x, z }
      const seconds = last ? Math.max(now - last.now, 0) / 60 : 0
      if (fresh || !last) [velX, velZ] = [0, 0]
      else if (seconds > 0) {
        const follow = 1 - Math.exp(-seconds / SWAY_SECONDS)
        velX += ((x - last.x) / seconds - velX) * follow
        velZ += ((z - last.z) / seconds - velZ) * follow
      }
      last = { x, z, now }
      const [cos, sin] = [Math.cos(facing), Math.sin(facing)]
      const [toX, toZ] = [anchor.x - x, anchor.z - z]
      const away = Math.hypot(toX, toZ) || 1
      const lean = Math.min(away * LEAN_PER_METRE, LEAN_MAX) / away
      act.leanX = lean * (toX * cos + toZ * sin)
      act.leanZ = lean * (toZ * cos - toX * sin)
      const speed = Math.hypot(velX, velZ)
      const sway = Math.min(speed / FULL_SWAY, 1) / Math.max(speed, 1e-3)
      act.swayX = sway * (velX * cos + velZ * sin)
      act.swayZ = sway * (velZ * cos - velX * sin)

      const isInside = isTongueInside(tongue, body)
      if (tongue?.stage === 'withdraw') {
        // 먼 끝에서 돌아올 때는 끌려오다가 아가리에 가까워져서야 눕는다
        const near = 1 - clamp01((Math.abs(tongue.out) - AT_MOUTH) / REEL_FROM)
        hoist = Math.max(hoist, clamp01(tongue.stage01) * near)
      } else if (fresh) hoist = isInside ? 1 : 0
      else if (isInside) hoist = Math.min(hoist + seconds / REEL_SECONDS.in, 1)
      else hoist = Math.max(hoist - seconds / REEL_SECONDS.out, 0)
      act.hoist = hoist
      const [inX, inZ] = bell ? [bell.x - x, bell.z - z] : [0, -1]
      const far = Math.hypot(inX, inZ) || 1
      act.inX = (inX * cos + inZ * sin) / far
      act.inZ = (inZ * cos - inX * sin) / far
    },
  }
}
