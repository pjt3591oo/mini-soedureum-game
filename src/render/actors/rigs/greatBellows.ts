// 큰풀무(02의 10.3·10.5절, 04의 12.3절). 몸통은 터의 북쪽 끝에 박혀 서 있고 주둥이만 돈다. 풀무 뒤의 거인은 차꼬와 사슬로
// 틀에 묶여 있어, 풀무의 숨이 곧 그 몸의 숨이다. 하려는 일은 모두 주름이 보인다: 부풀면 찬바람, 꺼져 가는 만큼 남은 바람이 줄고,
// 다시 울컥 부풀면 돌풍, 높이 들리면 주름 찍기다. 주름이 다 접힌 동안에만 뒤의 몸통과 균열이 드러난다.

import type { SimView } from '../../../sim/view.ts'
import { FOLD, LEASH } from '../../build/greatBellowsMesh.ts'
import {
  type Act,
  breath,
  clamp01,
  sampleTrack,
  smooth,
  TAU,
  type Track,
  track,
} from '../motion.ts'
import {
  attach,
  BONE_INDEX,
  BONE_STRIDE,
  type Frame3,
  mixPose,
  POSE_AT,
  type Pose,
  pose,
  writeTurn,
} from '../skeleton.ts'
import { attackOf, part, type RigPart, SWELL, turned, type Visual } from './visual.ts'

/** 주둥이의 굴대. 몸의 가운데에서 앞으로 잰다. 여기서 1 m 앞이 바람이 나오는 곳이다 */
export const NOZZLE = { x: 3.1, y: 0.82, reach: 1.05 }
/** 주둥이가 돌 수 있는 각(라디안) */
export const NOZZLE_TURN = 1.35

/** 손에 든 것이 없어 비는 `tool`의 칸. 주름이 펴진 정도(0 접힘, 1 가득)와 통째로 들린 높이(m)다 */
export const FILL = POSE_AT.tool + 1
const LIFT = POSE_AT.tool + 2
/**
 * 다리가 없어 비는 발의 칸. 주둥이의 yaw와 pitch, 뒤로 밀린 거리(m), 주름을 타고 가는 물결(cos, sin), 두 사슬이 늘어난 정도다.
 * `head`의 칸은 거인의 머리가 쓴다
 */
const AIM = POSE_AT.footR
const RECOIL = AIM + 2
const WAVE = POSE_AT.footL
const LEASHES = POSE_AT.footL + 2

/** 주름 다섯. 앞에서 뒤로 넓고 높아진다. `x`는 다 폈을 때의 자리, `shut`은 접었을 때의 자리(m), `tilt`는 옆으로 기운 각이다 */
const FOLDS = [
  { bone: 'tool', x: 1.24, shut: 1.02, half: 0.74, height: 1.12, tilt: 0.05, isTorn: false },
  { bone: 'hang', x: 0.7, shut: 0.52, half: 1.02, height: 1.5, tilt: -0.03, isTorn: true },
  { bone: 'thighR', x: 0.12, shut: 0.02, half: 1.32, height: 1.9, tilt: 0.035, isTorn: false },
  { bone: 'shinR', x: -0.5, shut: -0.5, half: 1.62, height: 2.3, tilt: -0.045, isTorn: true },
  { bone: 'spine', x: -1.16, shut: -1.02, half: 1.9, height: 2.7, tilt: 0.02, isTorn: false },
] as const
const SILL = 0.68
/** 접힌 주름이 앞으로 누운 각 */
const SHUT = 1.12
const HIPS_X = -1.78
/** 가슴에서 잰 거인의 목 */
const NECK = [0.06, 0.86] as const

/** `fill`에서 그 주름이 펴진 정도. 뒤의 큰 주름부터 눕는다 */
const openOf = (fill: number, index: number) =>
  fill <= 1 ? smooth(clamp01(fill * 1.32 - 0.32 * (index / 4))) : fill
const leanOf = (open: number) => SHUT + (-0.05 - SHUT) * open

const SIDES = [
  { sign: 1, arm: BONE_INDEX.lowerArmR, chain: BONE_INDEX.footR, stretch: LEASHES },
  { sign: -1, arm: BONE_INDEX.lowerArmL, chain: BONE_INDEX.footL, stretch: LEASHES + 1 },
] as const
/** 아래팔에서 잰, 차꼬의 귀 */
const LUG = [-1.06, 0.4] as const

/** 차꼬에서 틀의 고리까지 사슬을 놓고, 늘어난 정도를 자세에 적는다. 파트를 그릴 때 이 칸을 읽는다 */
function chainUp(p: Pose, bones: Float32Array): void {
  for (const { sign, arm, chain, stretch } of SIDES) {
    const [a, o] = [arm * BONE_STRIDE, chain * BONE_STRIDE]
    for (let k = 0; k < 3; k++) {
      bones[o + 9 + k] = bones[a + 9 + k] + bones[a + 3 + k] * LUG[0] + bones[a + 6 + k] * LUG[1]
    }
    const dx = bones[o + 9] - LEASH.x
    const dy = bones[o + 10] - LEASH.y
    const dz = bones[o + 11] - LEASH.z * sign
    const flat = Math.hypot(dx, dz)
    const long = Math.hypot(flat, dy) || 1e-3
    // 위축이 고리에서 차꼬를 본다
    writeTurn(bones, Math.atan2(dz, dx), Math.atan2(flat, dy), 0, o)
    p[stretch] = long / LEASH.length - 1
  }
}

/** 남는 뼈를 주름과 주둥이, 거인의 머리, 사슬의 자리로 옮긴다 */
function settle(p: Pose, bones: Float32Array): void {
  const fill = p[FILL]
  attach(
    bones,
    BONE_INDEX.chest,
    BONE_INDEX.tail,
    NECK[0],
    NECK[1],
    0,
    p[POSE_AT.head],
    p[POSE_AT.head + 1],
    p[POSE_AT.head + 2],
  )
  for (let i = 0; i < FOLDS.length; i++) {
    const { bone, x, shut, tilt } = FOLDS[i]
    const open = openOf(fill, i)
    const o = BONE_INDEX[bone] * BONE_STRIDE
    const wave = p[WAVE] * Math.cos(1.1 * i) + p[WAVE + 1] * Math.sin(1.1 * i)
    // 접히면 어긋나 쌓이고, 들리면 뒤로 당겨진다
    writeTurn(bones, 0, leanOf(open) + wave - 0.16 * p[LIFT] * (i / 4), tilt * (1.5 - open), o)
    bones[o + 9] = shut + (x - shut) * Math.min(open, 1.1)
    bones[o + 10] = SILL + p[LIFT] * (0.35 + 0.65 * (i / 4))
    bones[o + 11] = 0
  }
  const head = BONE_INDEX.head * BONE_STRIDE
  writeTurn(bones, p[AIM], p[AIM + 1], 0, head)
  bones[head + 9] = NOZZLE.x - p[RECOIL]
  bones[head + 10] = NOZZLE.y
  bones[head + 11] = 0
  const root = BONE_INDEX.drape * BONE_STRIDE
  writeTurn(bones, 0, 0, 0, root)
  bones.fill(0, root + 9, root + 12)
  chainUp(p, bones)
}

const FRAME: Frame3 = {
  hipHalf: 0.3,
  thigh: 0.8,
  shin: 0.8,
  spineAt: 0.35,
  chestAt: 0.45,
  neck: [0, 0.9],
  shoulder: [0.02, 0.5, 1.3],
  upperArm: 1.2,
  lowerArm: 1.28,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle,
}
const ARMS = (['R', 'L'] as const).flatMap((side, i): RigPart[] => [
  part('bellowsUpperArm', `upperArm${side}`, 'none', true),
  part('bellowsForearm', `lowerArm${side}`, 'none', true),
  part('bellowsFist', `hand${side}`, 'none', true, { scale: [1.12, 1.05, 1.12] }),
  part('bellowsLeash', `foot${side}`, 'none', true, { stretch: LEASHES + i }),
])
/** 앞의 것일수록 끝까지 남는다. 셋 다 가슴과 어깨의 위에 있어 주름이 부푼 동안에도 몇 장인지 보인다 */
const PLATES: RigPart[] = [
  part('bellowsPlate', 'chest', 'none', true, {
    at: [0.66, 0.36, 0.04],
    basis: turned(0, -0.42, 0.05),
    scale: [1.2, 1.1, 1.55],
    plate: 0,
  }),
  part('bellowsPlate', 'chest', 'none', true, {
    at: [0.24, 0.8, 0.86],
    basis: turned(0.25, -0.95, 0.12),
    scale: [1.2, 1.12, 1.22],
    plate: 1,
  }),
  part('bellowsPlate', 'chest', 'none', true, {
    at: [0.24, 0.8, -0.86],
    basis: turned(-0.25, -0.95, -0.12),
    scale: [1.2, 1.12, 1.22],
    plate: 2,
  }),
]
const PARTS: RigPart[] = [
  part('bellowsBase', 'drape', 'lower'),
  part('bellowsDuct', 'drape', 'lower'),
  part('bellowsTorso', 'chest', 'none', true, { swells: true }),
  part('bellowsHead', 'tail', 'none', true, { scale: [1.22, 1.18, 1.22] }),
  part('bellowsNozzle', 'head', 'none', true),
  ...ARMS,
  ...FOLDS.map(({ bone, half, height, isTorn }) =>
    part(isTorn ? 'bellowsFoldTorn' : 'bellowsFold', bone, 'lower', false, {
      scale: [0.86 + 0.16 * (half / FOLD.half), height / FOLD.height, half / FOLD.half],
      swells: true,
    }),
  ),
  ...PLATES,
]

/** 다 접힌 채 앞으로 숙여 숨을 고른다. 등과 균열이 드러난다 */
const LULL = pose(null, {
  hips: [HIPS_X, 0.85, 0, 0, 0.1, 0],
  spine: [0, 0.12, 0],
  chest: [0, 0.18, 0.03],
  head: [0, 0.3, 0.06],
  handR: [0.38, 1.6, 1.86],
  elbowR: [-0.5, 0.5, 0.9],
  handL: [0.38, 1.6, -1.86],
  elbowL: [-0.5, 0.5, -0.9],
  footR: [0, 0.1, 0, 0],
  footL: [0, 0, 0, 0],
})
LULL[FILL] = 0
/** 가득 들이쉬었다. 온몸을 일으켜 주름을 끌어올리고 주둥이를 든다 */
const FULL = pose(LULL, {
  hips: [HIPS_X - 0.16, 1.16, 0, 0, -0.12, 0],
  spine: [0, -0.12, 0],
  chest: [0, -0.18, 0],
  head: [0, -0.3, 0],
  elbowR: [-0.9, 0.2, 0.8],
  elbowL: [-0.9, 0.2, -0.8],
  footR: [0, -0.16, 0, 0],
})
FULL[FILL] = 1
FULL[SWELL] = 0.08
/** 다 불어 낸 끝. 온몸으로 내리누른다 */
const SPENT = pose(LULL, {
  hips: [HIPS_X + 0.14, 0.78, 0, 0, 0.22, 0],
  spine: [0, 0.18, 0],
  chest: [0, 0.2, 0],
  head: [0, 0.42, 0],
  footR: [0, 0, 0, 0],
})
SPENT[FILL] = 0.05
SPENT[SWELL] = -0.03

// ── 주름 찍기: 웅크려 주름을 움켜쥐고, 두 번에 나누어 통째로 뜯어 올렸다가 온몸으로 내려찍는다. 주둥이는 처진다 ──
const GRAB = pose(LULL, {
  hips: [HIPS_X + 0.16, 0.66, 0, 0, 0.26, 0],
  spine: [0, 0.2, 0],
  chest: [0, 0.2, 0],
  head: [0, 0.4, 0],
  handR: [0.3, 1.35, 1.9],
  handL: [0.3, 1.35, -1.9],
})
GRAB[SWELL] = 0.04
const TUG = pose(LULL, {
  hips: [HIPS_X - 0.04, 1.06, 0, 0, 0.04, 0.05],
  spine: [0, 0, 0.04],
  chest: [0.08, 0, 0.08],
  head: [0, 0.1, 0],
  handR: [-0.5, 3.0, 1.6],
  handL: [-0.4, 2.7, -1.66],
  footR: [0, 0.16, 0, 0],
})
TUG[FILL] = 0.6
TUG[LIFT] = 0.34
const HAUL = pose(LULL, {
  hips: [HIPS_X - 0.1, 1.34, 0, 0, -0.14, 0],
  spine: [0, -0.14, 0],
  chest: [0, -0.24, 0],
  head: [0, -0.34, 0],
  handR: [-1.0, 4.05, 1.05],
  elbowR: [-0.4, 0.1, 1],
  handL: [-1.0, 4.05, -1.05],
  elbowL: [-0.4, 0.1, -1],
  footR: [0, 0.24, 0, 0],
})
HAUL[FILL] = 1.08
HAUL[LIFT] = 0.85
HAUL[SWELL] = -0.07
const SLAM = pose(LULL, {
  hips: [HIPS_X + 0.34, 0.62, 0, 0, 0.36, 0],
  spine: [0, 0.26, 0],
  chest: [0, 0.26, 0],
  head: [0, 0.5, 0],
  handR: [0.6, 0.98, 1.7],
  handL: [0.6, 0.98, -1.7],
  footR: [0, -0.2, 0.1, 0],
})
SLAM[FILL] = -0.08
SLAM[SWELL] = 0.16
/** 찍힌 주름이 되튀고 몸이 들썩인다 */
const BOUNCE = pose(SLAM, {
  hips: [HIPS_X + 0.24, 0.76, 0, 0, 0.26, 0.05],
  head: [0.1, 0.2, 0],
  handR: [0.5, 1.4, 1.74],
  handL: [0.56, 1.26, -1.74],
  footR: [0, 0.12, 0, 0],
})
BOUNCE[FILL] = 0.14
BOUNCE[SWELL] = 0.02
const PRESS = track(
  [
    { at: 0, pose: LULL, ease: 'even' },
    { at: 0.16, pose: GRAB, ease: 'soft' },
    { at: 0.42, pose: TUG, ease: 'out' },
    { at: 0.52, pose: TUG, ease: 'even' },
    { at: 0.78, pose: HAUL, ease: 'soft' },
    { at: 0.93, pose: HAUL, ease: 'even' },
    { at: 1, pose: SLAM, ease: 'in' },
    { at: 2, pose: SLAM, ease: 'even' },
    { at: 2.16, pose: BOUNCE, ease: 'out' },
    { at: 2.36, pose: SLAM, ease: 'soft' },
    { at: 3, pose: LULL, ease: 'soft' },
  ],
  true,
)

const STAGGER = pose(LULL, {
  hips: [HIPS_X - 0.16, 0.96, 0, 0.12, -0.14, 0.1],
  spine: [0.05, -0.08, 0.05],
  chest: [0.14, -0.2, 0.16],
  head: [0.3, -0.4, 0.2],
  handR: [-0.3, 2.9, 2.0],
  handL: [0.1, 2.3, -2.1],
})
STAGGER[FILL] = 0.3
/** 그로기: 주름이 납작하게 꺼지고 어깨가 한쪽으로 무너진다. 두 주먹은 바닥에 떨어졌다 */
const SLUMP = pose(LULL, {
  hips: [HIPS_X + 0.16, 0.6, 0, 0.05, 0.3, 0.16],
  spine: [0, 0.22, 0.08],
  chest: [0.06, 0.26, 0.12],
  head: [0.25, 0.62, 0.2],
  handR: [-0.1, 0.42, 2.4],
  elbowR: [-0.6, 0.4, 0.8],
  handL: [0.2, 0.42, -2.35],
  elbowL: [-0.6, 0.4, -0.8],
  footR: [0.35, 0.3, 0, 0],
})
SLUMP[FILL] = -0.06
SLUMP[SWELL] = 0.05
/** 엎어진 채 오른팔로 틀을 짚고 몸을 일으켜 본다 */
const PROP = pose(SLUMP, {
  hips: [HIPS_X + 0.08, 0.74, 0, 0.1, 0.2, 0.04],
  chest: [0.12, 0.14, 0.02],
  head: [0.1, 0.2, 0.1],
  handR: [-0.2, 1.02, 1.72],
})
PROP[SWELL] = -0.02
/** 쓰러짐: 사슬을 뜯으며 마지막 숨을 가득 들이켰다가 제 무게로 꺼진다 */
const GASP = pose(HAUL, {
  hips: [HIPS_X - 0.14, 1.2, 0, 0.1, -0.24, 0.08],
  chest: [0.1, -0.3, 0.1],
  head: [0.2, -0.6, 0.1],
  handR: [-1.5, 3.7, 1.7],
  handL: [-0.6, 3.9, -1.3],
})
GASP[LIFT] = 0.3
const FALLEN = pose(SLUMP, {
  hips: [HIPS_X + 0.34, 0.46, 0, 0.1, 0.46, 0.22],
  chest: [0.1, 0.36, 0.16],
  handR: [0.6, 0.36, 2.25],
  handL: [0.8, 0.36, -2.05],
})
FALLEN[FILL] = -0.1
FALLEN[SWELL] = 0.16
/** 남은 숨이 새며 더 가라앉는다 */
const SUNK = pose(FALLEN, {
  hips: [HIPS_X + 0.4, 0.34, 0, 0.12, 0.52, 0.27],
  head: [0.35, 0.8, 0.28],
  footR: [0.45, 0.36, 0, 0],
})
SUNK[FILL] = -0.16
SUNK[SWELL] = 0.1
const FALL_TICKS = 84
const DEATH: Track = track(
  [
    { at: 0, pose: LULL, ease: 'even' },
    { at: 0.3, pose: STAGGER, ease: 'out' },
    { at: 0.85, pose: GASP, ease: 'soft' },
    { at: 1.15, pose: GASP, ease: 'even' },
    { at: 1.8, pose: FALLEN, ease: 'in' },
    { at: 2.1, pose: FALLEN, ease: 'even' },
    { at: 3, pose: SUNK, ease: 'soft' },
  ],
  true,
)
const DEATH_STAGES = { windup: 28, strike: 34, recover: 22 }

/** 두 주먹을 맨 뒤 주름의 어깨에 붙인다. 2막에는 오른손이 마루를 움켜쥐고 왼손은 처졌다 */
function clasp(rage: number, out: Pose): void {
  const last = FOLDS[4]
  const open = openOf(out[FILL], 4)
  const lean = leanOf(open)
  for (const side of [1, -1]) {
    const share = 0.7 + side * 0.12 * rage
    const up = share * last.height
    const at = side > 0 ? POSE_AT.handR : POSE_AT.handL
    out[at] = last.shut + (last.x - last.shut) * Math.min(open, 1.1) + up * Math.sin(lean)
    out[at + 1] = SILL + out[LIFT] + up * Math.cos(lean) + 0.26
    out[at + 2] = side * last.half * (0.95 + 0.6 * out[SWELL] - side * 0.13 * rage)
  }
}

/** 부푼 정도에 몸을 맞춘다. `heave`는 떨림의 세기다 */
function inflate(
  fill: number,
  spent: Pose,
  clock: number,
  heave: number,
  rage: number,
  out: Pose,
): void {
  mixPose(spent, FULL, clamp01(fill), out)
  out[FILL] = fill
  // 가득 찰수록 온몸이 떨린다
  const shake = heave * Math.sin(clock * 47)
  out[SWELL] += 0.012 * shake
  out[POSE_AT.chest + 1] += 0.016 * shake
  out[POSE_AT.chest + 2] += 0.012 * heave * Math.sin(clock * 39)
  out[POSE_AT.head + 1] += 0.03 * heave * Math.sin(clock * 43)
  // 2막에는 오른쪽 어깨로만 버틴다
  out[POSE_AT.hips + 5] += 0.15 * rage
  out[POSE_AT.chest] -= 0.12 * rage
  out[POSE_AT.head + 2] -= 0.12 * rage
  clasp(rage, out)
}

const low = LULL.slice()

/** 찬바람을 부는 동안 남은 숨. 낮게 주저앉을수록 눈에 덜 띄어 뒤로 갈수록 조금 빨리 준다 */
export const windFill = (done: number) => 1 - 0.92 * clamp01(done) ** 1.25
/** 두 번에 나누어 들이켠다. 한 번 삼키고 멈칫한 뒤 끝까지 찬다 */
const gulp = (t: number) =>
  0.58 * smooth(clamp01((t - 0.1) / 0.32)) + 0.42 * smooth(clamp01((t - 0.5) / 0.32))
/** 쉴 때의 숨 0~1. 빠르게 들이쉬고 길게 내쉰다 */
function lung(clock: number, period: number): number {
  const t = clock / period - Math.floor(clock / period)
  return t < 0.36 ? smooth(t / 0.36) : 1 - smooth(clamp01((t - 0.36) / 0.56))
}
/** 이따금 사슬을 뜯어 본다 0~1. 홱 당겼다가 버티고 놓는다 */
function strain(clock: number, period: number): number {
  const t = clock - period * Math.floor(clock / period) - (period - 1.9)
  return t <= 0 ? 0 : smooth(clamp01(t / 0.22)) * (1 - smooth(clamp01((t - 0.9) / 0.9)))
}

export const greatBellows: Visual = {
  height: 3.4,
  frame: FRAME,
  parts: PARTS,
  fallTicks: FALL_TICKS,
  cycle: () => 1,
  /** 주름이 접힐수록 몸통의 균열이 드러나 단다. 담글 때를 알린다 */
  crack: (pose) => 0.85 * (1 - smooth(clamp01(pose[FILL] / 0.7))),
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock, rage } = act
    const aim = Math.min(Math.max(act.aim, -NOZZLE_TURN), NOZZLE_TURN)
    const attack = attackOf(act)
    if (motion === 'dead') {
      sampleTrack(DEATH, tick, DEATH_STAGES, 1, out)
      // 마지막 숨을 문 채 떤다
      const held = smooth(clamp01((tick - 12) / 10)) * (1 - smooth(clamp01((tick - 34) / 8)))
      out[POSE_AT.chest + 2] += 0.05 * held * Math.sin(tick * 0.9)
      out[POSE_AT.handR + 2] += 0.06 * held * Math.sin(tick * 1.1)
    } else if (motion === 'groggy') {
      // 젖혀져 버티다가 무너지고, 가라앉은 뒤 한 번 일어서려다 도로 엎어진다
      const total = ticks > 0 ? ticks : 300
      const reel = smooth(clamp01(tick / 9))
      const down = clamp01((tick - 13) / 17) ** 2
      const up = smooth(clamp01((tick - total + 46) / 46))
      mixPose(LULL, STAGGER, reel, low)
      mixPose(low, SLUMP, down, out)
      const fall = Math.max(tick - 30, 0)
      out[POSE_AT.hips + 1] += down * 0.09 * Math.exp(-fall / 9) * Math.sin(fall * 0.34)
      const tried = smooth(clamp01((tick - 118) / 34)) * (1 - clamp01((tick - 176) / 9) ** 2)
      if (tried > 0) mixPose(out, PROP, 0.9 * tried, out)
      out[POSE_AT.chest + 2] += 0.02 * tried * Math.sin(tick * 0.8)
      if (up > 0) mixPose(out, LULL, up, out)
      const weight = down * (1 - up)
      const wheeze = lung(clock, 2.2)
      out[FILL] += 0.06 * weight * wheeze
      out[SWELL] += 0.03 * weight * wheeze
      out[POSE_AT.chest + 1] -= 0.09 * weight * wheeze
    } else if (motion === 'stagger') {
      mixPose(STAGGER, LULL, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
    } else if (attack?.id === 'attack.bellowsPress') {
      // 찍은 뒤에는 다음 예고까지 같은 동작이 이어진다. 그동안 천천히 몸을 세운다
      attack.stages.recover = 48
      sampleTrack(PRESS, attack.tick, attack.stages, 0.5, out)
      // 다 들어 올린 채 버티는 동안 떤다
      const held = clamp01(out[LIFT] / HAUL[LIFT])
      out[POSE_AT.handR + 1] += 0.05 * held * Math.sin(attack.tick * 0.8)
      out[POSE_AT.handL + 1] += 0.05 * held * Math.sin(attack.tick * 0.8 + 1)
      out[POSE_AT.hips + 5] += 0.025 * held * Math.sin(attack.tick * 0.62)
      // 찍힌 자리에서 온몸이 울린다
      const after = attack.tick - attack.stages.windup
      if (after > 0) {
        const ring = Math.exp(-after / 9) * Math.sin(after * 1.7)
        out[POSE_AT.chest + 1] += 0.07 * ring
        out[WAVE] += 0.12 * ring
      }
    } else if (attack && attack.tick < attack.stages.windup + attack.stages.strike) {
      const { windup, strike } = attack.stages
      const late = attack.tick - windup
      const done = clamp01(late / strike)
      const way = attack.tick / windup
      let fill = late < 0 ? gulp(way) : windFill(done)
      // 돌풍 앞에서 한 번 더 울컥 들이켠다
      fill += (1.06 - fill) * act.gust
      const heave = late < 0 ? clamp01((fill - 0.6) / 0.4) : 0.5 + 0.5 * fill + act.gust
      // 들이켜기 앞에서 남은 숨을 마저 짜낸다
      const squeeze =
        late < 0 ? smooth(clamp01(way / 0.1)) * (1 - smooth(clamp01(way / 0.4))) : done
      mixPose(LULL, SPENT, squeeze, low)
      inflate(fill, low, clock, heave, rage, out)
      if (late >= 0) {
        // 터져 나온 바람에 주둥이가 뒤로 튀고, 부는 내내 온몸으로 밀어 누르며 떤다. 물결이 주름을 타고 앞으로 간다
        const kick = Math.exp(-late / 8) * Math.min(late / 2, 1)
        const pump = Math.sin((TAU * late) / 54)
        const calm = 1 - act.gust
        out[RECOIL] += 0.17 * kick + 0.025 * (1 + Math.sin(late * 1.9)) + 0.1 * act.gust
        out[AIM + 1] += 0.02 * Math.sin(late * 1.3) - 0.2 * kick - 0.12 * act.gust
        out[POSE_AT.hips] += calm * (0.05 * pump + 0.16 * kick)
        out[POSE_AT.chest + 1] += calm * (0.07 * pump + 0.22 * kick) - 0.12 * act.gust
        out[POSE_AT.head + 1] += calm * 0.1 * Math.sin((TAU * late) / 54 - 0.9)
        out[POSE_AT.chest] += 0.05 * Math.sin((TAU * late) / 108)
        const size = 0.035 + 0.05 * fill
        out[WAVE] = size * Math.cos(late * 0.23)
        out[WAVE + 1] = size * Math.sin(late * 0.23)
      }
    } else {
      // 멎었다. 다 내리누른 몸이 풀리며 숨을 고른다
      const rested = attack
        ? smooth(clamp01((attack.tick - attack.stages.windup - attack.stages.strike) / 30))
        : 1
      const pant = 3.6 - 1.5 * rage
      const air = lung(clock, pant)
      const pull = attack ? 0 : rested * strain(clock, 11 - 3 * rage)
      mixPose(SPENT, LULL, rested, low)
      const fill = windFill(1) * (1 - rested) + (0.02 + 0.15 * air) * rested
      inflate(fill, low, clock, 0.8 * pull, rage, out)
      // 어깨가 먼저 들리고 가슴, 머리가 한 박자씩 늦게 온다
      const [chest, head] = [lung(clock - 0.14, pant), lung(clock - 0.32, pant)]
      out[SWELL] += rested * 0.055 * air
      out[POSE_AT.hips + 1] += rested * (0.12 * air + 0.05 * rage)
      out[POSE_AT.chest + 1] -= rested * (0.23 * chest + 0.06 * rage)
      out[POSE_AT.head + 1] -= rested * (0.22 * head - 0.08)
      out[POSE_AT.hips + 5] += rested * 0.025 * breath(clock, 6.1)
      out[AIM + 1] -= rested * 0.09 * head
      // 사슬을 뜯는 두 팔. 오른쪽이 더 높이 든다
      out[POSE_AT.handR] -= 0.5 * pull
      out[POSE_AT.handR + 1] += 0.7 * pull
      out[POSE_AT.handL] -= 0.3 * pull
      out[POSE_AT.handL + 1] += 0.4 * pull
      out[POSE_AT.chest + 1] -= 0.2 * pull
      out[POSE_AT.head] += 0.35 * pull
    }
    out[AIM] += aim * (motion === 'dead' || motion === 'groggy' ? 0.7 : 1)
  },
}

/** 주둥이가 화면에서 뷰를 따라가는 시간 상수(초), 돌풍을 다 들이켜는 때(예고의 비율), 내뿜고 주름이 떨어지는 틱 */
const AIM_SECONDS = 0.06
const GULP = 0.8
const GUST_DROP_TICKS = 9

/** 동작만으로는 알 수 없는 것을 뷰에서 읽어 `act`에 적는다: 주둥이가 겨눈 쪽과 바람 도중의 돌풍 */
export function createBellowsCue() {
  let nozzle: number | null = null
  let drawn = 0
  /** 돌풍의 예고가 사라졌다. 여기서부터 주름이 떨어진다 */
  let from = 0
  let last = 0
  return {
    cue({ boss, hazards }: Pick<SimView, 'boss' | 'hazards'>) {
      nozzle = boss?.bellows ? boss.bellows.nozzle.facing : null
      const gust = hazards.find(({ alive, attack }) => alive && attack === 'attack.gust')
      drawn = gust ? gust.elapsed / Math.max(gust.total, 1) : 0
    },
    steer(act: Act, facing: number, now: number, fresh: boolean) {
      const ticks = Math.max(now - last, 0)
      last = now
      const off = nozzle === null ? 0 : nozzle - facing
      const goal = Math.atan2(Math.sin(off), Math.cos(off))
      act.aim = fresh
        ? goal
        : act.aim + (goal - act.aim) * (1 - Math.exp(-ticks / 60 / AIM_SECONDS))
      if (drawn > 0) from = smooth(clamp01(drawn / GULP))
      else from = Math.max(from - ticks / GUST_DROP_TICKS, 0)
      act.gust = fresh ? 0 : from
    },
  }
}
