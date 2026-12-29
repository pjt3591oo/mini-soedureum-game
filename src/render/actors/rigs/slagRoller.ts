// 찌끼굴림이(02의 9.8절, 04의 10.7절). 쇠딱정벌레가 물구나무로 서서 뒷다리로 제 몸보다 큰 찌끼 공을 민다. 공은 걸은 만큼 돈다.
// 차 보낸 뒤에는 공이 없고, 거두는 동안 작은 덩이부터 다시 뭉친다. 뼈의 +y가 꽁무니(위), −y가 머리, −x가 등이다.
import {
  type Act,
  breath,
  clamp01,
  type Gait,
  POSE_AT,
  type Pose,
  sampleTrack,
  smooth,
  TAU,
  track,
} from '../motion.ts'
import { BONE_INDEX, BONE_STRIDE, type Frame3, pose, solveLimb, writeTurn } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, reel } from './region.ts'
import { tread } from './rimeStilt.ts'
import { attackOf, part, type RigPart, SWELL, turned, type Visual } from './visual.ts'

/** 공의 반경(m)과, 몸에서 공의 가운데까지 */
export const BALL = { radius: 0.55, ahead: 0.62 }
/** 공이 밀려난 거리와 돈 각을 적는 칸 */
const PUSH = POSE_AT.tool + 1
const SPIN = POSE_AT.tool + 5
/** 가운데 두 다리의 발끝. 사슬의 칸이 비어 있다 */
const MID = [POSE_AT.chain + 2, POSE_AT.hang] as const
const [UPPER, LOWER] = [0.32, 0.4]
const end = new Float32Array(3)

const FRAME: Frame3 = {
  hipHalf: 0.17,
  thigh: UPPER,
  shin: LOWER,
  // 골반이 꽁무니에 있고 가슴은 거기서 내려온다
  spineAt: 0,
  chestAt: -0.28,
  neck: [0, -0.42],
  shoulder: [0.08, -0.26, 0.2],
  upperArm: UPPER,
  lowerArm: LOWER,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle(p, bones) {
    const { chest, tool, hang, tail, footR, footL } = BONE_INDEX
    const [c, t] = [chest * BONE_STRIDE, tool * BONE_STRIDE]
    const radius = BALL.radius * (1 + p[SWELL])
    writeTurn(bones, 0, p[SPIN], 0, t)
    bones[t + 9] = BALL.ahead - 0.7 * (BALL.radius - radius) + p[PUSH]
    bones[t + 10] = radius
    bones[t + 11] = 0
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1
      const root = (k: number) =>
        bones[c + 9 + k] +
        0.1 * bones[c + k] +
        0.02 * bones[c + 3 + k] +
        0.24 * side * bones[c + 6 + k]
      solveLimb(
        ...([bones, i ? footR : hang, i ? footL : tail] as const),
        ...([root(0), root(1), root(2)] as const),
        ...([p[MID[i]], GROUND + Math.max(p[MIDLIFT + i], 0), side * p[MID[i] + 1]] as const),
        ...([0.2, 0.9, side] as const),
        ...([UPPER, LOWER, true, end] as const),
      )
    }
  },
}
/** 가운데 발이 들린 높이 */
const MIDLIFT = POSE_AT.toe
const GROUND = 0.01
const ELBOW = turned(Math.PI)
const leg = (upper: RigPart['bone'], lower: RigPart['bone'], wide: number, isArm = false) => {
  const rest = isArm ? { basis: ELBOW } : {}
  return [
    part('rollerThigh', upper, 'none', true, { scale: [wide, UPPER, wide], ...rest }),
    part('rollerShin', lower, 'none', true, { scale: [wide, LOWER, wide], ...rest }),
  ]
}
const PARTS: RigPart[] = [
  part('rollerShell', 'chest', 'none', true),
  part('rollerHead', 'head', 'none', true),
  part('slagBall', 'tool', 'none', true, { swells: true, stretch: SWELL }),
  ...leg('upperArmR', 'lowerArmR', 0.95, true),
  ...leg('upperArmL', 'lowerArmL', 0.95, true),
  ...leg('hang', 'tail', 0.8),
  ...leg('footR', 'footL', 0.8),
  ...leg('thighR', 'shinR', 1.05),
  ...leg('thighL', 'shinL', 1.05),
]
/** 공의 겉에서 `angle`(뒤쪽 수평에서 위로 잰 각)의 자리 */
const onBall = (angle: number, push = 0): [number, number] => [
  BALL.ahead + push - BALL.radius * Math.cos(angle),
  BALL.radius + BALL.radius * Math.sin(angle),
]
const [HOLD, LOW] = [onBall(1.0), onBall(0.6)]
const STAND = pose(null, {
  hips: [-0.08, 0.86, 0, 0, 0.82, 0],
  head: [0, -0.5, 0],
  handR: [-0.72, GROUND, 0.34],
  elbowR: [-0.4, 1, 0.8],
  handL: [-0.64, GROUND, -0.36],
  elbowL: [-0.4, 1, -0.8],
  footR: [HOLD[0], HOLD[1], 0.2, 2.6],
  footL: [HOLD[0], HOLD[1], -0.2, -2.6],
  // 가운데 두 발의 (x, 옆 폭)
  chain: [0, 0, -0.3, 0.5, 0],
  hang: [-0.22, 0.5],
})
/** 뒤로 물러나 온몸을 공에 붙이고 버텼다 */
const BRACE = pose(STAND, {
  hips: [-0.2, 0.71, 0, 0, 0.98, 0],
  head: [0, -0.7, 0],
  handR: [-0.86, GROUND, 0.42],
  handL: [-0.8, GROUND, -0.44],
  footR: [LOW[0], LOW[1], 0.18, 2.6],
  footL: [LOW[0], LOW[1], -0.18, -2.6],
  chain: [0, 0, -0.44, 0.56, 0],
  hang: [-0.38, 0.56],
})
/** 두 뒷다리를 끝까지 뻗어 찼다 */
const KICK = pose(STAND, {
  hips: [0.1, 0.78, 0, 0, 1.12, 0],
  head: [0, -0.9, 0],
  handR: [-0.5, GROUND, 0.4],
  handL: [-0.42, GROUND, -0.42],
  footR: [0.72, 0.92, 0.16, 2.6],
  footL: [0.7, 0.84, -0.16, -2.6],
  chain: [0, 0, -0.1, 0.52, 0],
  hang: [-0.04, 0.52],
})
/** 공을 잃고 배로 주저앉았다 */
const FLOP = pose(STAND, {
  hips: [0.24, 0.4, 0, 0.1, 1.42, 0.12],
  head: [0, -0.2, 0],
  handR: [-0.4, GROUND, 0.5],
  handL: [-0.3, GROUND, -0.52],
  footR: [0.42, GROUND, 0.46, 0.9],
  footL: [0.5, GROUND, -0.44, -0.9],
  chain: [0, 0, 0.02, 0.58, 0],
  hang: [0.06, 0.6],
})
/** 다시 물구나무로 서서 덩이를 굴려 뭉친다 */
const KNEAD = pose(STAND, {
  hips: [-0.06, 0.7, 0, 0, 1.0, 0],
  footR: [0.3, 0.52, 0.16, 2.6],
  footL: [0.3, 0.52, -0.16, -2.6],
})
const STAGGER = pose(STAND, {
  hips: [-0.3, 0.94, 0.06, 0.4, 0.4, 0.4],
  head: [0.4, 0.3, 0.3],
  handR: [-0.8, 0.34, 0.5],
  footR: [0.1, 1.16, 0.36, 2.4],
})
const SHOVE = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.36, pose: BRACE, ease: 'soft' },
    { at: 0.9, pose: BRACE, ease: 'even' },
    { at: 1, pose: KICK, ease: 'in' },
    { at: 1.5, pose: KICK, ease: 'even' },
    { at: 2.1, pose: FLOP, ease: 'in' },
    { at: 2.32, pose: FLOP, ease: 'even' },
    { at: 2.6, pose: KNEAD, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const GAIT: Gait = { stance: 0.6, lift: 0.12, drag: 1, mid: 0 }
const CYCLE = 0.7

export const slagRoller: Visual = {
  height: 1.15,
  frame: FRAME,
  parts: PARTS,
  cycle: () => CYCLE,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const { clock } = act
    // 걸은 거리를 반경으로 나눈 만큼 돈다
    const rolled = (act.phase * act.cycle) / BALL.radius
    const spin = rolled - TAU * Math.floor(rolled / TAU)
    const attack = attackOf(act)
    if (attack) {
      const { tick, stages } = attack
      const { windup, strike, recover } = stages
      sampleTrack(SHOVE, tick, stages, 0.6, out)
      out[SPIN] = spin
      out[HEAT] = 0.6 + 0.4 * clamp01(tick / windup)
      if (tick < windup) {
        // 버티고 두 번 밀어 본다. 공이 조금 나갔다 돌아온다
        const share = clamp01((tick / windup - 0.3) / 0.56)
        const rock = 0.13 * Math.max(Math.sin(TAU * 2 * share), -0.3) * (0.6 + 0.4 * share)
        out[PUSH] = rock
        out[SPIN] += rock / BALL.radius
        for (let i = 0; i < 2; i++) out[(i ? POSE_AT.footL : POSE_AT.footR) + 0] += rock
        out[POSE_AT.hips] += 0.7 * rock
        return
      }
      const grown = clamp01((tick - windup - strike - 0.42 * recover) / (0.56 * recover))
      const size = grown > 0 ? 0.24 + 0.76 * smooth(grown) : 0.001
      out[SWELL] = size - 1
      out[SPIN] = spin + 5 * grown
      return
    }
    if (reel(act, STAGGER, STAND, out)) {
      out[SPIN] = spin
      out[HEAT] = 0.7
      return
    }
    out.set(STAND)
    out[SPIN] = spin
    out[HEAT] = 0.5 + 0.12 * breath(clock, 2.7)
    if (!isMoving(act)) {
      out[POSE_AT.hips + 4] += 0.03 * breath(clock, 2.1)
      out[POSE_AT.head] += 0.22 * breath(clock, 3.3)
      // 뒷발 하나로 공을 토닥인다
      const pat = Math.max(breath(clock, 4.3), 0) ** 6 * Math.abs(Math.sin(clock * 11))
      out[POSE_AT.footR + 1] += 0.14 * pat
      out[POSE_AT.footR] -= 0.05 * pat
      return
    }
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.03 * Math.sin(2 * turn)
    out[POSE_AT.hips + 3] += 0.07 * Math.sin(turn)
    out[POSE_AT.hips + 5] += 0.06 * Math.sin(turn - 0.5)
    out[POSE_AT.head] -= 0.14 * Math.sin(turn - 0.9)
    // 뒷발은 번갈아 공의 겉을 앞으로 밀어 넘긴다
    for (let i = 0; i < 2; i++) {
      const at = i ? POSE_AT.footL : POSE_AT.footR
      const angle = 1.0 + 0.3 * Math.sin(turn + Math.PI * i)
      const lift = 0.05 * Math.max(-Math.cos(turn + Math.PI * i), 0)
      out[at] = BALL.ahead - (BALL.radius + lift) * Math.cos(angle)
      out[at + 1] = BALL.radius + (BALL.radius + lift) * Math.sin(angle)
    }
    tread(out, POSE_AT.handR, act, 0, GAIT, GROUND)
    tread(out, POSE_AT.handL, act, 0.5, GAIT, GROUND)
    midStep(out, act, 0, 0.5)
    midStep(out, act, 1, 0)
  },
}

const foot = new Float32Array(3)
/** 가운데 발은 (x, 옆 폭)과 들린 높이를 따로 적는다 */
function midStep(out: Pose, act: Act, i: 0 | 1, shift: number): void {
  foot.fill(0)
  tread(foot, 0, act, shift, GAIT, 0)
  out[MID[i]] += foot[0]
  out[MID[i] + 1] += (i ? -1 : 1) * foot[2]
  out[MIDLIFT + i] = foot[1]
}
