// 옛 종지기(02의 10.8절, 04의 10.8절). 사람의 갑절이나 되는 굽은 몸이 멍에에 종 셋을 매달았다. 어깨 폭이 3.5 m라 위에서는
// 가로로 긴 막대와 검은 원 셋이다. 박자마다 멍에를 한쪽으로 내리꽂아 온몸으로 종을 울린다. 오른쪽 종은 사슬에 매어 던진다.
import {
  type Act,
  ANKLE,
  breath,
  clamp01,
  type Gait,
  mixPose,
  POSE_AT,
  type Pose,
  sampleTrack,
  smooth,
  step,
  TAU,
  track,
} from '../motion.ts'
import { BONE_INDEX, BONE_STRIDE, type Bone, type Frame3, pose, writeTurn } from '../skeleton.ts'
import { HEAT, heatOf, joints } from './region.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

/** 던진 종: 사슬의 길이에서 1을 뺀 것(`settle`이 셈해 적는다), 매단 자리에서 나간 거리(m), 몸에서 잰 쪽(라디안), 종의 높이(m) */
const [LONG, OUT, WAY, HIGH] = [0, 2, 3, 4].map((k) => POSE_AT.chain + k)
/** 멍에에서 종이 걸린 자리(가슴의 뼈에서)와 종의 크기 */
const HOOKS: readonly (readonly [bone: Bone, x: number, y: number, z: number, size: number])[] = [
  ['drape', -0.14, 0.74, 1.5, 0.92],
  ['hang', -0.14, 0.74, -1.5, 0.92],
  ['tail', -0.62, 1.83, 0, 1.35],
]

/** 종은 멍에가 기울어도 곧게 처지고, 바닥에 닿으면 거기 선다 */
function settle(p: Pose, bones: Float32Array): void {
  const chest = BONE_INDEX.chest * BONE_STRIDE
  const yaw = p[POSE_AT.hips + 3] + p[POSE_AT.chest]
  HOOKS.forEach(([bone, x, y, z, size], i) => {
    const o = BONE_INDEX[bone] * BONE_STRIDE
    const from = i === 0 ? POSE_AT.drape : POSE_AT.hang
    // 등 뒤의 큰 종은 두 종의 흔들림을 반만 따른다
    const half = 0.4 * (p[POSE_AT.drape] + p[POSE_AT.hang])
    writeTurn(bones, yaw, i < 2 ? p[from] : half, i < 2 ? p[from + 1] : 0.5 * p[from + 1], o)
    for (let k = 0; k < 3; k++) {
      bones[o + 9 + k] =
        bones[chest + 9 + k] +
        x * bones[chest + k] +
        y * bones[chest + 3 + k] +
        z * bones[chest + 6 + k]
    }
    bones[o + 10] = Math.max(bones[o + 10], size * 0.98)
  })
  // 사슬은 매단 자리에서 던진 종까지다. 던지지 않았으면 접혀 없다
  const [bell, chain] = [BONE_INDEX.drape * BONE_STRIDE, BONE_INDEX.spine * BONE_STRIDE]
  const out = p[OUT]
  writeTurn(bones, 0, 0, 0, chain)
  for (let k = 0; k < 3; k++) bones[chain + 9 + k] = bones[bell + 9 + k]
  if (out < 0.05) {
    p[LONG] = -0.999
    return
  }
  const [c, s] = [Math.cos(p[WAY]), Math.sin(p[WAY])]
  // 손이 닿는 앞에서 뻗는다. 가까우면 매단 자리에서 이어진다
  const near = clamp01(out / 1.5)
  const to = [c * out, p[HIGH], s * out]
  const at = [0, 1, 2].map((k) => bones[bell + 9 + k] + (to[k] - bones[bell + 9 + k]) * near)
  const d = [0, 1, 2].map((k) => bones[chain + 9 + k] - at[k])
  const long = Math.hypot(d[0], d[1], d[2]) || 1
  const flat = Math.hypot(d[0], d[2]) || 1
  // 위축은 종에서 매단 자리로, 앞축은 거기에 곧은 수평이다
  const [ux, uy, uz] = [d[0] / long, d[1] / long, d[2] / long]
  const [hx, hz] = [-d[2] / flat, d[0] / flat]
  const axes = [hx, 0, hz, ux, uy, uz, -hz * uy, hz * ux - hx * uz, hx * uy]
  p[LONG] = long - 1
  // 종의 아가리가 날아가는 쪽을 본다
  for (let k = 0; k < 9; k++) {
    bones[chain + k] = axes[k]
    bones[bell + k] = axes[k]
  }
  for (let k = 0; k < 3; k++) bones[bell + 9 + k] = at[k]
}

const FRAME: Frame3 = {
  hipHalf: 0.26,
  thigh: 0.76,
  shin: 0.78,
  spineAt: 0.2,
  chestAt: 0.3,
  neck: [0.22, 0.86],
  shoulder: [0.02, 0.56, 0.58],
  upperArm: 0.72,
  lowerArm: 0.74,
  grip: 0.04,
  hangAt: 0,
  toolFree: false,
  settle,
}
/** 앞의 것일수록 끝까지 남는다. 가슴과 두 옆구리다 */
const PLATES: RigPart[] = [
  part('lumpPlate', 'chest', 'none', true, {
    ...{ at: [0.42, 0.16, 0] as const, basis: turned(0, 0.02, 0), scale: [1.2, 1.15, 1.2] },
    plate: 0,
  }),
  part('lumpPlate', 'chest', 'none', true, {
    ...{ at: [-0.02, -0.3, 0.56] as const, basis: turned(Math.PI / 2, 0, 0) },
    ...{ scale: [1.1, 1.15, 1], plate: 1 },
  }),
  part('lumpPlate', 'chest', 'none', true, {
    ...{ at: [-0.02, -0.3, -0.56] as const, basis: turned(-Math.PI / 2, 0, 0) },
    ...{ scale: [1.1, 1.15, 1], plate: 2 },
  }),
]
const PARTS: RigPart[] = [
  part('ringerCoat', 'chest', 'none', true),
  part('ringerHead', 'head', 'none', true),
  part('ringerYoke', 'chest', 'none', true),
  part('ringerMallet', 'tool', 'none', true),
  ...HOOKS.map(([bone, , , , size]) =>
    part('ringerBell', bone, 'none', true, { scale: [size, size, size] }),
  ),
  part('ringerChain', 'spine', 'none', true, { stretch: LONG }),
  ...joints({
    kind: 'iron',
    arm: [
      [2, 0.72],
      [1.9, 0.74],
    ],
    leg: [
      [2.2, 0.76],
      [2.1, 0.78],
    ],
    fist: 1.4,
    foot: 1.9,
  }),
  ...PLATES,
]

const STAND = pose(null, {
  hips: [-0.05, 1.5, 0, 0, 0.2, 0],
  spine: [0, 0.08, 0],
  chest: [0, 0.1, 0],
  head: [0, -0.1, 0],
  handR: [0.74, 1.5, 0.66],
  elbowR: [-0.5, -0.1, 0.9],
  handL: [0.3, 2.34, -1.16],
  elbowL: [-0.4, -0.9, -0.3],
  footR: [-0.16, ANKLE, 0.34, 0.4],
  footL: [0.2, ANKLE, -0.32, -0.2],
  // 메를 지팡이처럼 짚는다
  tool: [0, 0, 0, 0, 2.86, 0],
})
/** 몸을 세우며 멍에를 들어 올렸다 */
const HEAVE = pose(STAND, {
  hips: [-0.14, 1.66, 0, 0, -0.06, 0],
  chest: [0, -0.12, 0],
  head: [0, 0.12, 0],
  handR: [0.3, 2.86, 0.84],
  elbowR: [0, -0.3, 1],
  handL: [0.3, 2.66, -1.1],
  tool: [0, 0, 0, 0, -0.5, 0],
  drape: [-0.25, 0.2],
  hang: [-0.25, -0.2],
})
/** 오른쪽으로 내리꽂았다. 종이 옆으로 솟는다 */
const TOLL_R = pose(STAND, {
  hips: [0.06, 1.24, 0.16, 0.16, 0.3, 0.3],
  chest: [0.1, 0.12, 0.14],
  head: [-0.1, -0.2, -0.3],
  handR: [0.62, 0.92, 1.16],
  elbowR: [-0.4, 0.5, 0.8],
  handL: [0.16, 2.5, -0.98],
  footR: [0.24, ANKLE, 0.66, 0.5],
  footL: [-0.2, ANKLE, -0.42, -0.3],
  tool: [0, 0, 0, 0.5, 1.7, 0],
  drape: [0.2, 0.75],
  hang: [0.2, 0.65],
})
const TOLL_L = pose(STAND, {
  hips: [0.06, 1.24, -0.16, -0.16, 0.3, -0.3],
  chest: [-0.1, 0.12, -0.14],
  head: [0.1, -0.2, 0.3],
  handR: [0.74, 1.96, 0.72],
  handL: [0.4, 1.4, -1.3],
  elbowL: [-0.4, 0.3, -0.9],
  footR: [-0.2, ANKLE, 0.42, 0.3],
  footL: [0.24, ANKLE, -0.66, -0.5],
  tool: [0, 0, 0, -0.2, 0.9, 0],
  drape: [0.2, -0.65],
  hang: [0.2, -0.75],
})
// ── 종 휘두르기: 오른쪽 종을 사슬째 뽑아 앞을 쓴다 ──
const WIND_R = pose(STAND, {
  hips: [-0.12, 1.4, 0, 0.6, 0.12, 0.08],
  chest: [0.5, 0, 0],
  head: [-0.9, 0, 0],
  handR: [-0.3, 1.8, 1.2],
  handL: [0.5, 1.7, 0.3],
  elbowL: [-0.2, 0.4, -0.9],
  footR: [-0.5, ANKLE, 0.5, 0.9],
  tool: [0, 0, 0, 0.8, -1.2, 0],
  chain: [0, 0, 2.6, 1.75, 2.0],
  hang: [0.4, 0.4],
})
const SWING_MID = pose(STAND, {
  hips: [0.1, 1.34, 0, 0, 0.3, 0],
  handR: [0.9, 1.5, 0.1],
  handL: [0.7, 1.5, -0.5],
  tool: [0, 0, 0, -0.4, -1.4, 0],
  chain: [0, 0, 4.3, 0.1, 1.35],
  hang: [0, 0.9],
})
const SWUNG = pose(STAND, {
  hips: [0.1, 1.3, 0, -0.55, 0.3, -0.08],
  chest: [-0.45, 0.1, 0],
  head: [0.7, -0.1, 0],
  handR: [0.6, 1.5, -0.7],
  elbowR: [0.3, 0.4, 0.9],
  handL: [-0.2, 1.7, -1.0],
  footR: [0.4, ANKLE, 0.36, 0],
  footL: [-0.3, ANKLE, -0.4, -0.5],
  tool: [0, 0, 0, -1.4, -1.2, 0],
  chain: [0, 0, 3.8, -1.45, 1.6],
  hang: [-0.3, 0.9],
})
const SWING = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.6, pose: WIND_R, ease: 'soft' },
  { at: 0.86, pose: WIND_R, ease: 'even' },
  { at: 1.15, pose: SWING_MID, ease: 'in' },
  { at: 1.9, pose: SWUNG, ease: 'out' },
  { at: 2.3, pose: SWUNG, ease: 'even' },
  { at: 3, pose: STAND, ease: 'soft' },
])
// ── 종 내던지기 ──
const WIND_BACK = pose(STAND, {
  hips: [-0.3, 1.46, 0, 0.44, -0.16, 0],
  chest: [0.34, -0.14, 0],
  head: [-0.6, 0.1, 0],
  handR: [-0.56, 2.5, 0.6],
  elbowR: [0.1, 0.2, 1],
  handL: [0.9, 2.0, -0.5],
  footR: [-0.66, ANKLE, 0.44, 0.7],
  footL: [0.36, ANKLE, -0.32, -0.1],
  tool: [0, 0, 0, 0.3, -1.6, 0],
  chain: [0, 0, 2.4, 2.8, 3.1],
})
const THROWN = pose(STAND, {
  hips: [0.36, 1.26, 0, -0.34, 0.5, 0],
  chest: [-0.3, 0.2, 0],
  head: [0.4, -0.4, 0],
  handR: [1.3, 1.6, 0.2],
  elbowR: [0, 0.5, 1],
  handL: [-0.2, 1.7, -1.0],
  footR: [-0.6, ANKLE, 0.44, 0.5],
  footL: [0.7, ANKLE, -0.32, -0.1],
  tool: [0, 0, 0, -0.2, -1.7, 0],
  chain: [0, 0, 10, 0.0, 0.62],
  hang: [0.6, 0],
})
const DRAGGED = pose(THROWN, { chain: [0, 0, 5, 0.05, 0.6], hips: [0.1, 1.36, 0, -0.1, 0.3, 0] })
const CAST = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.6, pose: WIND_BACK, ease: 'soft' },
  { at: 0.87, pose: WIND_BACK, ease: 'even' },
  { at: 1.25, pose: THROWN, ease: 'in' },
  { at: 2.2, pose: THROWN, ease: 'even' },
  { at: 2.65, pose: DRAGGED, ease: 'soft' },
  { at: 3, pose: STAND, ease: 'soft' },
])
/** 주저앉았다. 종의 무게가 멍에를 끌어 내린다 */
const SLUMP = pose(STAND, {
  hips: [-0.1, 0.72, 0, 0.06, 0.5, 0.16],
  chest: [0, 0.24, 0.1],
  head: [0.2, 0.4, 0.1],
  handR: [0.9, 0.5, 0.7],
  handL: [0.84, 0.3, -0.7],
  elbowL: [-0.5, 0.4, -0.8],
  footR: [-0.7, ANKLE, 0.5, 0.5],
  footL: [-0.5, ANKLE, -0.5, -0.4],
  tool: [0, 0, 0, 0.7, 1.7, 0],
})
const REEL = pose(HEAVE, {
  hips: [-0.34, 1.5, 0, 0.2, -0.26, 0.12],
  chest: [0.1, -0.3, 0.1],
  head: [0.2, 0.4, 0.1],
  handL: [0.1, 2.9, -0.7],
  footR: [-0.6, ANKLE, 0.44, 0.5],
})
/** 앞으로 엎어져 멍에에 깔렸다 */
const FALLEN = pose(SLUMP, {
  hips: [0.0, 0.44, 0, 0.1, 1.3, 0.1],
  spine: [0, 0.1, 0],
  chest: [0, 0.08, 0.06],
  head: [0.3, -0.1, 0.2],
  handR: [1.5, 0.12, 0.9],
  handL: [1.3, 0.12, -1.0],
  footR: [-1.1, ANKLE, 0.44, 0.7],
  footL: [-1.0, ANKLE, -0.44, -0.6],
  tool: [0, 0, 0, 0.6, 1.62, 0],
})
const FALL_TICKS = 100
const DEATH = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.8, pose: REEL, ease: 'out' },
  { at: 1.5, pose: SLUMP, ease: 'in' },
  { at: 1.75, pose: SLUMP, ease: 'even' },
  { at: 2.3, pose: FALLEN, ease: 'in' },
  { at: 3, pose: FALLEN, ease: 'even' },
])
const DEATH_STAGES = { windup: 26, strike: 32, recover: 42 }
const GAIT: Gait = { stance: 0.66, lift: 0.18, drag: 1, mid: 0 }

/** 박마다 들어 올렸다 번갈아 내리꽂는다. 첫 박 앞에서는 서 있던 몸에서 시작한다 */
function toll(beat: number, share: number, out: Pose): void {
  const [last, next] = beat % 2 ? [TOLL_R, TOLL_L] : [TOLL_L, TOLL_R]
  const from = beat === 0 ? STAND : last
  if (share < 0.5) mixPose(from, HEAVE, smooth(share / 0.5), out)
  else if (share < 0.8) out.set(HEAVE)
  else mixPose(HEAVE, next, ((share - 0.8) / 0.2) ** 2, out)
}

export const oldRinger: Visual = {
  height: 3.9,
  frame: FRAME,
  parts: PARTS,
  fallTicks: FALL_TICKS,
  cycle: () => 1.9,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock, rage } = act
    const attack = attackOf(act)
    /** 2막에는 종의 금이 늘 달아 있다 */
    const ember = 0.35 + 0.35 * smooth(rage) + 0.06 * breath(clock, 1.7)
    if (attack) {
      const { id, stages } = attack
      out[HEAT] = 0
      if (id === 'attack.tollRing') {
        const after = attack.tick - stages.windup - stages.strike
        if (act.beats > 0 && after < 0) toll(act.beat, act.beat01, out)
        else {
          // 마지막 박의 자세에서 되돌아온다
          const last = act.lastBeat % 2 ? TOLL_L : TOLL_R
          mixPose(
            last,
            STAND,
            smooth(clamp01((after - 12) / Math.max(stages.recover - 12, 1))),
            out,
          )
        }
        out[HEAT] = Math.max(ember, act.beats > 0 ? 0.6 + 0.4 * act.beat01 : 0.6)
        return
      }
      sampleTrack(id === 'attack.bellCast' ? CAST : SWING, attack.tick, stages, 1.2, out)
      out[HEAT] = Math.max(ember, 0.75)
      return
    }
    if (motion === 'dead') {
      sampleTrack(DEATH, tick, DEATH_STAGES, 1, out)
      out[HEAT] = 0.7 * (1 - clamp01(tick / FALL_TICKS))
      return
    }
    if (motion === 'shaken') {
      // 되돌아온 제 종소리에 귀를 막고 비틀거린다
      const ease = smooth(clamp01(ticks > 0 ? (ticks - tick) / 24 : 1))
      mixPose(STAND, REEL, ease, out)
      const sway = Math.sin(tick * 0.16) * ease
      out[POSE_AT.hips + 5] += 0.16 * sway
      out[POSE_AT.chest + 2] += 0.1 * sway
      out[POSE_AT.head + 2] += 0.3 * Math.sin(tick * 0.31) * ease
      out[POSE_AT.drape + 1] += 0.5 * Math.sin(tick * 0.16 - 0.8) * ease
      out[POSE_AT.hang + 1] += 0.5 * Math.sin(tick * 0.16 - 0.8) * ease
      out[HEAT] = 1
      return
    }
    if (motion === 'groggy' || motion === 'stagger') {
      const [down, back] = motion === 'groggy' ? [SLUMP, 30] : [REEL, 14]
      const up = ticks > 0 ? clamp01((tick - ticks + back) / back) : 0
      mixPose(down, STAND, smooth(up), out)
      out[POSE_AT.chest + 1] += 0.04 * breath(clock, 1.6)
      out[HEAT] = 0.8
      return
    }
    out.set(STAND)
    out[HEAT] = ember
    if (motion !== 'walk' && motion !== 'run') {
      out[POSE_AT.chest + 1] += 0.03 * breath(clock, 3.9)
      out[POSE_AT.hips + 5] += 0.02 * breath(clock, 5.3)
      out[POSE_AT.drape] += 0.08 * breath(clock, 2.7)
      out[POSE_AT.hang] += 0.08 * breath(clock, 3.1)
      return
    }
    // 디딜 때마다 멍에가 기울고 종은 한 박자 늦게 따라온다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.06 * Math.cos(2 * turn) - 0.06
    out[POSE_AT.hips + 5] += 0.09 * Math.sin(turn)
    out[POSE_AT.chest + 2] += 0.05 * Math.sin(turn - 0.5)
    out[POSE_AT.handR] += 0.24 * Math.sin(turn)
    out[POSE_AT.drape] += 0.2 * Math.sin(2 * turn - 1)
    out[POSE_AT.drape + 1] += 0.26 * Math.sin(turn - 1)
    out[POSE_AT.hang] += 0.2 * Math.sin(2 * turn - 1)
    out[POSE_AT.hang + 1] += 0.26 * Math.sin(turn - 1)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
