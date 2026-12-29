// 굴림바퀴(02의 10.7절, 04의 12.3절). 썩은 물레바퀴의 굴대에 몸이 꿰여 두 팔로 바퀴를 끌고 다닌다. 골반은 바퀴의 축이고
// 기울기만 한다. 바퀴는 그 안에서 돌고, 몸은 가슴의 뼈에 달려 따로 돈다: 두 손이 살을 움켜쥐면 몸까지 함께 구르고,
// 제자리에서 땅을 파며 떨면 둘레를 갈고, 옆으로 누우면 넘어진 것이다.
// 작은 바퀴(enemy.wheelet)는 같은 뼈대에 이 빠진 짐수레 바퀴를 끼우고 끊긴 사슬을 끈다.
import { ATTACKS } from '../../../data/enemies.ts'
import { WHEEL } from '../../build/delveBossMesh.ts'
import type { ShapeId } from '../../build/partMesh.ts'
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
import { BONE_INDEX, BONE_STRIDE, type Frame3, pose, writeTurn } from '../skeleton.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

/** 바퀴가 돈 각과, 통의 틈이 달아오른 정도 */
const SPIN = POSE_AT.chain
const HEAT = POSE_AT.chain + 1

const local = new Float32Array(9)
/** 바퀴는 골반의 축에서 돈다. 앞으로 구르는 쪽이 양수다 */
function settle(p: Pose, bones: Float32Array): void {
  const from = BONE_INDEX.hips * BONE_STRIDE
  const to = BONE_INDEX.tool * BONE_STRIDE
  writeTurn(local, 0, p[SPIN], 0)
  for (let axis = 0; axis < 3; axis++) {
    for (let k = 0; k < 3; k++) {
      bones[to + axis * 3 + k] =
        bones[from + k] * local[axis * 3] +
        bones[from + 3 + k] * local[axis * 3 + 1] +
        bones[from + 6 + k] * local[axis * 3 + 2]
    }
  }
  for (let k = 9; k < 12; k++) bones[to + k] = bones[from + k]
}

const FRAME: Frame3 = {
  hipHalf: 0.3,
  thigh: 0.6,
  shin: 0.6,
  spineAt: 0,
  chestAt: 0,
  neck: [0.62, -0.04],
  shoulder: [0, 0, WHEEL.half + 0.4],
  upperArm: 0.98,
  lowerArm: 0.96,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle,
}
/** 테의 여덟 조각. 조각마다 밖으로, 옆으로 조금씩 어긋나고 비틀려 바퀴가 휘었다 */
const RIMS: readonly [
  shape: ShapeId,
  out: number,
  side: number,
  turn: number,
  yaw: number,
  roll: number,
][] = [
  ['millRim', 0, 0.03, 0, 0.03, 0.02],
  ['millRimSplit', 0.02, -0.02, 0.03, -0.06, 0.05],
  ['millRim', -0.05, -0.05, -0.02, -0.04, -0.06],
  ['millRimClad', 0, -0.01, 0.02, 0.02, 0],
  ['millRim', 0.02, 0.06, 0, 0.07, 0.05],
  ['millRimSplit', -0.07, 0.05, -0.05, 0.05, -0.08],
  ['millRim', 0, -0.03, 0.02, -0.05, 0.03],
  ['millRimClad', -0.03, -0.04, 0, -0.03, -0.04],
]
const TURNING: RigPart[] = [
  ...RIMS.map(([shape, out, side, turn, yaw, roll], i) => {
    const angle = (i * TAU) / RIMS.length + turn
    return part(shape, 'tool', 'none', true, {
      at: [out * Math.cos(angle), -out * Math.sin(angle), side],
      basis: turned(yaw, angle, roll),
    })
  }),
  part('millSpokes', 'tool', 'none', true),
  part('millHub', 'tool', 'none', true),
]
/** 테에 덧댄 외피판 셋. 도는 동안에도 불룩한 마디로 셀 수 있다 */
const PLATES: RigPart[] = [0, 1, 2].map((plate) => {
  const angle = (plate * TAU) / 3 + TAU / 16
  const out = WHEEL.felloe + 0.2
  return part('millPlate', 'tool', 'none', true, {
    at: [out * Math.cos(angle), -out * Math.sin(angle), 0],
    basis: turned(0, angle),
    scale: [1, 0.86, 0.92],
    plate,
  })
})
const PARTS: RigPart[] = [
  ...TURNING,
  part('millBody', 'chest', 'none', true),
  part('millHead', 'head', 'none', true, { scale: [1.35, 1.35, 1] }),
  part('millDrag', 'drape', 'none', true),
  ...(['R', 'L'] as const).flatMap((side) => [
    part('millUpper', `upperArm${side}`, 'upper', true),
    part('millLower', `lowerArm${side}`, 'upper', true),
    part('millHand', `hand${side}`, 'none', true),
  ]),
  ...PLATES,
]

const R = WHEEL.outer
/** 바퀴가 기운 만큼 내려온 축의 높이. 테가 늘 땅에 닿는다 */
function perch(out: Pose): number {
  const flat = Math.abs(Math.cos(out[POSE_AT.hips + 4]) * Math.sin(out[POSE_AT.hips + 5]))
  return R * Math.sqrt(1 - flat * flat) + WHEEL.half * flat
}
/** 왼손으로 땅을 짚고 오른손으로 제 바퀴를 붙들어 세웠다 */
const STAND = pose(null, {
  hips: [0, R, 0, 0, 0, -0.05],
  chest: [0, 0.3, 0],
  head: [0, 0.1, 0],
  handR: [0.76, 0.42, 1.3],
  elbowR: [-0.7, 0.5, 0.9],
  handL: [0.62, 0.42, -1.42],
  elbowL: [-0.7, 0.5, -0.9],
  footR: [0, 0.9, 0.3, 0],
  footL: [0, 0.9, -0.3, 0],
})
/** 2막. 바퀴가 한쪽으로 더 눕고 몸이 앞으로 비어져 나온다 */
const RAGED = pose(STAND, {
  hips: [0, R, 0, 0.1, 0, -0.17],
  chest: [0, 0.55, 0],
  head: [0.1, -0.3, 0],
  handR: [0.8, 0.42, 1.16],
  handL: [0.72, 0.42, -1.62],
})
/** 몸을 뒤로 물리고 두 팔로 바닥을 밀어 붙든다 */
const BRACE = pose(STAND, {
  hips: [-0.34, R, 0, 0, 0, 0.06],
  chest: [0, 0.62, 0],
  head: [0, -0.3, 0],
  handR: [0.72, 0.4, 1.34],
  handL: [0.72, 0.4, -1.34],
  elbowR: [-0.4, 0.7, 1],
  elbowL: [-0.4, 0.7, -1],
})
/** 몸을 말아 넣었다. 두 손은 `clasp`가 살로 옮긴다 */
const ROLL = pose(STAND, {
  hips: [0, R, 0, 0, 0, 0.05],
  head: [0.3, 0.9, 0],
  elbowR: [-0.3, 0.2, 1],
  elbowL: [-0.3, 0.2, -1],
})
// ── 갈기 ──
/** 앞으로 웅크려 두 주먹을 박고, 바퀴로 땅을 판다 */
const DIG = pose(STAND, {
  hips: [-0.06, R - 0.1, 0, 0, 0, 0.0],
  chest: [0, 0.8, 0],
  head: [0, -0.5, 0],
  handR: [0.72, 0.36, 1.56],
  elbowR: [-0.5, 0.9, 0.8],
  handL: [0.72, 0.36, -1.56],
  elbowL: [-0.5, 0.9, -0.8],
})
/** 두 팔을 벌려 돌며 둘레를 쓴다 */
const WHIRL = pose(STAND, {
  hips: [0, R, 0, 0, 0, 0.26],
  chest: [0, 0.1, 0],
  head: [0.4, 0.3, 0],
  handR: [0.3, 0.86, 2.5],
  elbowR: [-0.6, 0.4, 0.4],
  handL: [0.3, 1.3, -2.5],
  elbowL: [-0.6, 0.4, -0.4],
})
/** 돌던 힘에 끌려 비틀거린다 */
const DIZZY = pose(STAND, {
  hips: [0.06, R, 0.04, 0, 0, -0.24],
  chest: [0, 0.5, 0],
  head: [-0.3, 0.3, 0.2],
  handR: [0.3, 1.2, 1.7],
  handL: [0.5, 0.42, -1.72],
})
const GRINDING = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.18, pose: BRACE, ease: 'soft' },
    { at: 0.46, pose: DIG, ease: 'soft' },
    { at: 0.86, pose: DIG, ease: 'even' },
    { at: 1.1, pose: WHIRL, ease: 'in' },
    { at: 2.2, pose: WHIRL, ease: 'even' },
    { at: 2.55, pose: DIZZY, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
/** 옆으로 넘어졌다. 오른팔은 깔리고 왼팔은 허공을 젓는다 */
const FALLEN = pose(STAND, {
  hips: [0, 0.98, 0.3, 0, 0, 1.27],
  chest: [0, 0.2, 0],
  head: [-0.2, 0.7, -0.3],
  handR: [0.9, 0.36, 1.66],
  elbowR: [-0.6, 0.2, 0.6],
  handL: [0.6, 3.0, -0.8],
  elbowL: [-0.4, 0.8, -0.6],
})
/** 힘이 빠져 왼팔까지 테 위로 떨어졌다 */
const LIMP = pose(FALLEN, {
  head: [-0.4, 1.0, -0.4],
  handR: [0.7, 0.3, 1.9],
  handL: [1.24, 1.5, -0.5],
  elbowL: [0.2, 1, -0.6],
})
const STAGGER = pose(STAND, {
  hips: [-0.16, R, 0, 0.12, 0, 0.3],
  chest: [0, -0.3, 0],
  head: [0.4, -0.5, 0.2],
  handR: [0.5, 0.42, 1.6],
  handL: [0.1, 2.5, -1.7],
})
const FALL_TICKS = 104

/** 두 손목을 `angle`에 있는 바퀴살 곁으로 옮긴다. 왼손은 맞은편을 쥔다. 바퀴가 돌면 팔도 함께 돈다 */
function clasp(out: Pose, right: number, left: number, angle: number): void {
  const [yaw, roll] = [out[POSE_AT.hips + 3], out[POSE_AT.hips + 5]]
  const [cy, sy, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(roll), Math.sin(roll)]
  for (let side = 1; side >= -1; side -= 2) {
    const weight = side > 0 ? right : left
    if (weight <= 0) continue
    const turn = (side > 0 ? 0.5 : 0.5 + Math.PI) - angle
    for (let k = 0; k < 2; k++) {
      // 손목은 살 곁에, 팔꿈치는 바퀴가 도는 뒤쪽 바깥에 둔다
      const lag = k * 1.4
      const [x, y] = [0.92 * Math.cos(turn + lag), 0.92 * Math.sin(turn + lag)]
      const z = (k ? 1.1 : 0.82) * side
      const at = k
        ? side > 0
          ? POSE_AT.elbowR
          : POSE_AT.elbowL
        : side > 0
          ? POSE_AT.handR
          : POSE_AT.handL
      const wide = y * sr + z * cr
      const base = k ? 0 : 1
      out[at] += (base * out[POSE_AT.hips] + x * cy - wide * sy - out[at]) * weight
      out[at + 1] += (base * out[POSE_AT.hips + 1] + y * cr - z * sr - out[at + 1]) * weight
      out[at + 2] += (base * out[POSE_AT.hips + 2] + x * sy + wide * cy - out[at + 2]) * weight
    }
  }
}
/** 몸이 `yaw`만큼 도는 데 두 손과 팔꿈치를 데려간다 */
function whirl(out: Pose, yaw: number): void {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)]
  for (const at of ARMS) {
    const [x, z] = [out[at], out[at + 2]]
    out[at] = x * c - z * s
    out[at + 2] = x * s + z * c
  }
  out[POSE_AT.hips + 3] += yaw
}
const ARMS = [POSE_AT.handR, POSE_AT.handL, POSE_AT.elbowR, POSE_AT.elbowL]
/** 한 바퀴 안의 각으로 고친다. 다음 동작으로 이어질 때 되감지 않는다 */
const wrapped = (angle: number) => angle - TAU * Math.round(angle / TAU)

/**
 * 옆으로 누운 정도 `down`으로 몸을 눕힌다. `ring`은 동전처럼 떠는 폭이고 `around`는 닿은 자리가 도는 각이다.
 * 어떻게 기울든 테가 땅에 닿아 있다
 */
function topple(rest: Pose, down: number, ring: number, around: number, out: Pose): void {
  mixPose(STAND, rest, down, out)
  out[POSE_AT.hips + 4] += ring * Math.sin(around)
  out[POSE_AT.hips + 5] -= ring * (0.6 + 0.4 * Math.cos(around))
  out[POSE_AT.hips + 1] = perch(out)
  // 매달린 사슬은 땅에 끌려 뒤로 눕는다
  out[POSE_AT.drape] = 1.3 * down
}
/** 누운 채 허공을 젓는 왼팔과 들썩이는 몸 */
function flail(out: Pose, down: number, clock: number): void {
  out[POSE_AT.handL] += 0.44 * down * breath(clock, 1.3)
  out[POSE_AT.handL + 1] += 0.26 * down * breath(clock + 0.3, 0.9)
  out[POSE_AT.handR] += 0.16 * down * Math.max(breath(clock, 1.9), 0)
  out[POSE_AT.head + 1] += 0.2 * down * breath(clock, 1.1)
  out[POSE_AT.hips + 5] -= 0.04 * down * Math.max(breath(clock, 1.3), 0)
}

/** 걸음 한 바퀴에 팔을 뻗는 수와, 한 번 짚어 끌고 가는 거리(m) */
const HAULS = 7
const PLANTED = 0.6
const HAUL = (PLANTED * TAU * R) / HAULS
/** 팔로 땅을 짚어 바퀴를 끈다. 짚은 손은 땅에서 미끄러지지 않는다. 끌려온 만큼 바퀴가 더 돈 각을 돌려준다 */
function haul(out: Pose, act: Act): number {
  const beat = act.phase * HAULS
  // 2막에는 두 팔이 거의 함께 나가 온몸을 내던진다
  const shift = 0.5 - 0.34 * smooth(act.rage)
  for (let i = 0; i < 2; i++) {
    const at = i ? POSE_AT.handL : POSE_AT.handR
    const u = beat + i * shift
    const t = u - Math.floor(u)
    if (t < PLANTED) out[at] = 0.92 - (t / PLANTED) * HAUL
    else {
      const swing = (t - PLANTED) / (1 - PLANTED)
      out[at] = 0.92 - HAUL + smooth(swing) * HAUL
      out[at + 1] += 0.62 * Math.sin(Math.PI * swing)
      out[at + 2] += (i ? -0.24 : 0.24) * Math.sin(Math.PI * swing)
    }
  }
  const sway = (late: number) => Math.sin(TAU * (beat - late))
  // 손을 박고 당길 때마다 바퀴가 울컥 딸려 온다
  const tug = 0.09 * Math.sin(TAU * (2 * beat - 0.2)) * (1 - act.rage) + 0.14 * sway(0.1) * act.rage
  out[POSE_AT.hips] += tug
  out[POSE_AT.hips + 3] += 0.09 * sway(0.1)
  out[POSE_AT.hips + 5] += 0.13 * sway(0.02)
  out[POSE_AT.chest] -= 0.12 * sway(0.12)
  out[POSE_AT.chest + 1] += 0.2 * Math.sin(TAU * (2 * beat - 0.05)) + 0.12
  out[POSE_AT.head + 1] += 0.18 * Math.sin(TAU * (2 * beat - 0.3))
  out[POSE_AT.head] += 0.12 * sway(0.3)
  out[POSE_AT.drape] += 0.16 + 0.14 * Math.sin(TAU * (2 * beat - 0.35))
  out[POSE_AT.drape + 1] += 0.14 * sway(0.35)
  return tug / R
}

export const millWheel: Visual = {
  height: 2 * R,
  frame: FRAME,
  parts: PARTS,
  fallTicks: FALL_TICKS,
  core: 'millHub',
  cycle: () => TAU * R,
  crack: (pose) => pose[HEAT],
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock, rage } = act
    const rolled = TAU * act.phase
    const attack = attackOf(act)
    let extra = 0
    let heat = 0.36 + 0.3 * smooth(rage) + 0.06 * breath(clock, 1.6)
    if (motion === 'dead') {
      // 버티다 팔이 꺾이고, 넘어진 테가 동전처럼 떨다 가라앉는다
      const strain = clamp01(tick / 10) * (1 - clamp01((tick - 20) / 8))
      const fall = clamp01((tick - 16) / 32)
      const after = Math.max(tick - 46, 0)
      const ring = 0.34 * Math.exp(-after / 17) * smooth(clamp01((tick - 34) / 12))
      topple(FALLEN, fall ** 2.2, ring, 0.26 * after + 0.004 * after * after, out)
      const limp = smooth(clamp01((tick - 56) / 22))
      if (limp > 0) {
        for (let i = POSE_AT.head; i < POSE_AT.footR; i++) out[i] += (LIMP[i] - out[i]) * limp
      }
      out[POSE_AT.hips + 5] += 0.1 * strain * Math.sin(tick * 0.9)
      out[POSE_AT.chest + 1] += strain * (0.4 + 0.06 * Math.sin(tick * 1.9))
      extra = 9 * (1 - (1 - clamp01(tick / FALL_TICKS)) ** 2)
      heat = 1
    } else if (motion === 'attack.wheelRoll.bounce') {
      // 벽에 눌렸다가 튀어 나온다. 다음 구르기까지 꼭 한 바퀴를 헛돈다
      const t = ticks > 0 ? clamp01(tick / ticks) : 1
      const squash = Math.sin(Math.PI * Math.min(1.6 * t, 1)) * (1 - t)
      out.set(ROLL)
      out[POSE_AT.hips] -= 0.34 * squash
      out[POSE_AT.hips + 1] += 0.4 * Math.sin(Math.PI * t) * (1 - 0.5 * t)
      out[POSE_AT.hips + 5] += 0.24 * Math.sin(TAU * t) * (1 - t)
      out[POSE_AT.hips + 3] += 0.14 * Math.sin(1.5 * TAU * t) * (1 - t)
      extra = TAU * smooth(t)
      out[POSE_AT.chest + 1] = wrapped(rolled + extra)
      clasp(out, 1, 1, rolled + extra)
      heat = 1
    } else if (attack?.id === 'attack.wheelRoll') {
      const { windup, strike, recover } = attack.stages
      if (motion.endsWith('.windup')) {
        const t = clamp01(attack.tick / windup)
        mixPose(STAND, BRACE, smooth(clamp01(t / 0.3)), out)
        const tuck = smooth(clamp01((t - 0.66) / 0.24))
        if (tuck > 0) mixPose(out, ROLL, tuck, out)
        // 제자리에서 헛돌며 빨라진다. 꼭 네 바퀴라 구르기로 이어진다
        extra = 4 * TAU * t ** 2.2
        const strain = Math.sin(Math.PI * clamp01(t / 0.95))
        out[POSE_AT.hips + 1] += 0.05 * t * Math.abs(Math.sin(attack.tick * 0.9))
        out[POSE_AT.hips + 5] += 0.12 * strain * Math.sin(attack.tick * 0.42 * (1 + 0.5 * t))
        out[POSE_AT.chest + 1] += 0.07 * strain * Math.sin(attack.tick * 1.7)
        // 살을 쥔 몸이 바퀴에 끌려 돌기 시작해, 다 차면 바퀴와 하나로 돈다
        const caught = clamp01((t - 0.66) / 0.34)
        const goal = rolled - TAU * Math.floor(rolled / TAU) + TAU
        const spun = out[POSE_AT.chest + 1] * (1 - tuck) + goal * caught ** 1.8
        out[POSE_AT.chest + 1] = wrapped(spun)
        const near = (from: number) => smooth(clamp01((t - from) / 0.16))
        clasp(out, near(0.62), near(0.72), rolled + extra)
        heat = 0.5 + 0.5 * t
      } else if (motion.endsWith('.recover')) {
        const since = attack.tick - windup - strike
        const up = smooth(clamp01((since - recover + 50) / 50))
        const lie = clamp01(since / 26)
        const after = Math.max(since - 22, 0)
        const ring = 0.3 * Math.exp(-after / 13) * smooth(clamp01((since - 14) / 10)) * (1 - up)
        topple(FALLEN, lie ** 1.7 * (1 - up), ring, 0.3 * after + 0.005 * after * after, out)
        const down = smooth(clamp01((since - 20) / 20)) * (1 - up)
        flail(out, down, clock)
        // 말렸던 몸이 풀리고 살을 놓친다
        const loose = clamp01(since / 18)
        const left = rolled - TAU * Math.floor(rolled / TAU)
        out[POSE_AT.chest + 1] += wrapped(left + (TAU - left) * smooth(loose))
        clasp(out, 1 - smooth(loose), 1 - smooth(clamp01(since / 12)), rolled)
        // 누운 채 헛돌다 멎는다
        extra = 7 * TAU * (1 - (1 - clamp01(since / recover)) ** 2.4)
        heat = Math.max(heat, 0.95 * down)
      } else {
        // 구를수록 한쪽으로 눕는다. 이 빠진 테라 한 바퀴에 두 번 덜컥인다
        out.set(ROLL)
        const far = clamp01(attack.tick / Math.max(strike, 1))
        out[POSE_AT.hips + 5] = 0.05 + 0.09 * smooth(far) + 0.05 * Math.sin(rolled * 0.5)
        out[POSE_AT.hips + 1] = perch(out) + 0.045 * Math.abs(Math.sin(rolled)) - 0.03
        out[POSE_AT.chest + 1] = wrapped(rolled)
        clasp(out, 1, 1, rolled)
        out[POSE_AT.drape] = 0.9 + 0.2 * Math.sin(rolled * 3)
        heat = 1
      }
    } else if (attack) {
      const { windup, strike, recover } = attack.stages
      sampleTrack(GRINDING, attack.tick, attack.stages, 1, out)
      const t = clamp01(attack.tick / (windup + strike + recover))
      // 판정 무렵 가장 빠르고, 다 돌면 제자리다
      extra = 8 * TAU * smooth(t)
      const dug = clamp01((attack.tick - 0.3 * windup) / (0.6 * windup))
      const grind = dug * (1 - clamp01((attack.tick - windup) / (0.5 * recover)))
      out[POSE_AT.hips] += 0.035 * grind * Math.sin(attack.tick * 2.1)
      out[POSE_AT.hips + 1] += 0.05 * grind * Math.abs(Math.sin(attack.tick * 1.3))
      out[POSE_AT.hips + 5] += 0.07 * grind * Math.sin(attack.tick * 0.7)
      out[POSE_AT.chest + 1] += 0.08 * grind * Math.sin(attack.tick * 1.9)
      out[POSE_AT.head + 1] += 0.16 * grind * Math.sin(attack.tick * 1.6 + 1)
      const round = clamp01((attack.tick - windup + 7) / (strike + 0.55 * recover))
      whirl(out, wrapped(TAU * (1 - (1 - round) ** 1.9)))
      heat = 0.5 + 0.5 * Math.sin(Math.PI * t)
    } else if (motion === 'groggy') {
      const total = ticks > 0 ? ticks : 300
      const up = smooth(clamp01((tick - total + 54) / 54))
      const lie = clamp01((tick - 8) / 26)
      const after = Math.max(tick - 32, 0)
      const ring = 0.28 * Math.exp(-after / 14) * smooth(clamp01((tick - 20) / 12)) * (1 - up)
      topple(FALLEN, lie ** 1.8 * (1 - up), ring, 0.28 * after + 0.005 * after * after, out)
      out[POSE_AT.hips + 5] -= 0.12 * Math.sin(Math.PI * clamp01(tick / 14))
      const down = smooth(clamp01((tick - 30) / 20)) * (1 - up)
      flail(out, down, clock)
      extra = 3 * TAU * (1 - (1 - clamp01(tick / total)) ** 2)
      heat = Math.max(heat, 0.95 * down)
    } else if (motion === 'stagger') {
      const t = ticks > 0 ? clamp01(tick / ticks) : 0
      mixPose(STAGGER, STAND, smooth(t), out)
      out[POSE_AT.hips + 5] -= 0.12 * Math.sin(TAU * t) * (1 - t)
      extra = -0.3 * (1 - smooth(t))
    } else {
      mixPose(STAND, RAGED, smooth(rage), out)
      if (motion === 'walk' || motion === 'run') {
        extra = haul(out, act)
        // 이 빠진 테가 땅에 닿을 때마다 내려앉는다
        out[POSE_AT.hips + 5] += 0.05 * Math.sin(rolled - 0.8)
        out[POSE_AT.hips + 1] = perch(out) - 0.05 * Math.max(Math.cos(2 * rolled), 0) ** 4
      } else {
        // 바퀴가 앞뒤로 쏠리는 것을 오른손이 살을 쥐어 붙든다. 이따금 놓칠 뻔하고 덥석 당긴다
        const slip = Math.max(breath(clock, 6.7) - 0.8, 0) / 0.2
        extra = 0.07 * breath(clock, 4.1) + 0.2 * slip
        out[POSE_AT.hips] += R * extra
        out[POSE_AT.hips + 5] += 0.045 * breath(clock, 3.3) - 0.06 * slip
        out[POSE_AT.hips + 1] = perch(out)
        out[POSE_AT.chest + 1] += 0.07 * breath(clock, 2.7) - 0.24 * slip
        out[POSE_AT.chest] += 0.05 * breath(clock, 3.3)
        out[POSE_AT.head + 1] += 0.1 * breath(clock - 0.3, 2.7) + 0.2 * slip
        out[POSE_AT.head] += 0.2 * breath(clock, 5.1)
        out[POSE_AT.drape] -= 0.16 * breath(clock - 0.3, 4.1)
        clasp(out, 1 - smooth(rage), 0, extra)
      }
    }
    out[SPIN] = rolled + extra
    out[HEAT] = heat
  },
}

// ── 작은 바퀴 ──
const DASH_LEAD = ATTACKS['attack.wheeletDash'].travel.leadTicks
const SMALL = 0.38
const LOW = R * SMALL
/** 바퀴와 굴대에 끌리는 사슬. 사슬은 돌지 않고 앞치마의 뼈처럼 늘 아래로 처진다 */
const SMALL_PARTS: RigPart[] = [
  part('wheeletRim', 'tool', 'none', true),
  part('wheeletHub', 'tool', 'none', true),
  part('wheeletDrag', 'drape', 'none', true),
]
const SMALL_STAND = pose(null, {
  hips: [0, LOW, 0, 0, 0, 0],
  handR: [0, 1, 1],
  elbowR: [-1, 0, 1],
  handL: [0, 1, -1],
  elbowL: [-1, 0, -1],
  footR: [0, 0.2, 0.3, 0],
  footL: [0, 0.2, -0.3, 0],
})
export const wheelet: Visual = {
  height: 2 * LOW,
  frame: FRAME,
  parts: SMALL_PARTS,
  cycle: () => TAU * LOW,
  crack: (pose) => pose[HEAT],
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock } = act
    const attack = attackOf(act)
    out.set(SMALL_STAND)
    let extra = 0
    let heat = 0.6
    let down = 0
    let hop = 0
    if (attack) {
      const { windup, strike } = attack.stages
      const late = attack.tick - windup - strike
      if (attack.tick < windup) {
        // 뒤로 물러나 헛돌며 떨다가, 다 차기 조금 전에 굴러 나간다
        const t = clamp01(attack.tick / (windup - DASH_LEAD))
        extra = 3 * TAU * t * t
        out[POSE_AT.hips] += 0.07 * Math.sin(Math.PI * clamp01(4 * t)) - 0.2 * smooth(t)
        out[POSE_AT.hips + 5] += 0.07 * t * Math.sin(attack.tick * 1.4)
        out[POSE_AT.drape] = -0.5 * t + 0.14 * t * Math.sin(attack.tick * 1.9)
        hop = 0.03 * t * Math.abs(Math.sin(attack.tick * 0.9))
        heat = 0.6 + 0.4 * t
      } else if (late < 0) {
        // 사슬이 뒤로 곧게 날린다
        out[POSE_AT.drape] = 1.0 + 0.16 * Math.sin(attack.tick * 1.3)
        hop = 0.05 * Math.abs(Math.sin(attack.tick * 0.5))
        heat = 1
      } else if (attack.stages.recover > 60) {
        // 빗나가 멈춘 동안에는 넘어져 있다
        down =
          smooth(clamp01(late / 14)) *
          (1 - smooth(clamp01((late - attack.stages.recover + 20) / 20)))
        // 다 눕기 전에 동전처럼 떤다
        const ring = Math.exp(-late / 16)
        out[POSE_AT.hips + 5] -= 0.3 * ring * down * Math.abs(Math.sin(late * 0.42))
        out[POSE_AT.hips + 3] += 0.4 * ring * Math.sin(late * 0.3)
      }
    } else if (motion === 'stagger' || motion === 'groggy') {
      down = 0.5 * (1 - smooth(ticks > 0 ? clamp01(tick / ticks) : 0))
      out[POSE_AT.drape + 1] = 0.6 * down
    } else if (motion === 'idle') {
      // 선 채로 넘어질 듯 기울다가 앞뒤로 조금 굴러 바로 선다
      extra = 0.22 * breath(clock, 2.3)
      out[POSE_AT.hips] += LOW * extra
      out[POSE_AT.hips + 3] += 0.12 * breath(clock, 3.1)
      out[POSE_AT.hips + 5] += 0.15 * breath(clock, 1.7)
      out[POSE_AT.drape] = -0.2 * breath(clock + 0.3, 2.3)
      out[POSE_AT.drape + 1] = -0.12 * breath(clock - 0.2, 1.7)
    } else {
      // 이 빠진 자리가 땅에 닿을 때마다 덜컥 내려앉았다 튀고, 그때마다 반대로 기운다
      const turn = TAU * act.phase
      const jolt = Math.max(Math.cos(turn), 0) ** 6
      hop = 0.06 * Math.max(Math.sin(turn), 0) - 0.03 * jolt
      out[POSE_AT.hips + 3] += 0.09 * Math.sin(turn - 0.6)
      out[POSE_AT.hips + 5] += 0.15 * Math.sin(turn) + 0.05 * breath(clock, 0.8)
      out[POSE_AT.drape] = 0.4 + 0.24 * Math.sin(2 * turn - 0.8)
      out[POSE_AT.drape + 1] = -0.2 * Math.sin(turn - 0.9)
    }
    const roll = out[POSE_AT.hips + 5] + 1.35 * down
    out[POSE_AT.hips + 5] = roll
    out[POSE_AT.hips + 1] =
      hop + Math.cos(roll) * LOW + Math.sin(Math.abs(roll)) * WHEEL.half * SMALL
    out[SPIN] = TAU * act.phase + extra
    out[HEAT] = heat
  },
}
