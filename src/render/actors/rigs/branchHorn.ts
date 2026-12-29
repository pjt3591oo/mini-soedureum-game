// 가지뿔이(02의 9.8절, 04의 10.7절). 숯이 된 가지가 엮인 다리 긴 네발짐승이다. 몸보다 넓은 가지뿔이 위에서 먼저 보인다.
// 등뼈가 누워 있어 뼈의 +y가 앞이고 +x가 배 쪽이다. 뿔은 목 끝의 뼈(`tool`)에서 따로 숙인다.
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
import { attach, BONE_INDEX, type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, reel } from './region.ts'
import { tread } from './rimeStilt.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

/** 머리를 든 정도: 목 끝에서 잰 yaw, pitch, roll */
const CROWN = POSE_AT.tool + 3
const FRAME: Frame3 = {
  hipHalf: 0.15,
  thigh: 0.64,
  shin: 0.72,
  spineAt: 0.3,
  chestAt: 0.32,
  neck: [-0.12, 0.42],
  shoulder: [0.12, 0.3, 0.17],
  upperArm: 0.6,
  lowerArm: 0.7,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle(p, bones) {
    const { head, tool } = BONE_INDEX
    attach(bones, head, tool, 0.0, 0.66, 0, p[CROWN], p[CROWN + 1], p[CROWN + 2])
  },
}
const ELBOW = turned(Math.PI)
const PARTS: RigPart[] = [
  part('hornCrown', 'tool', 'none', true),
  part('hornNeck', 'head', 'none', true),
  part('hornFore', 'chest', 'none', true),
  part('hornRear', 'hips', 'none', true),
  part('hornTail', 'drape', 'none'),
  ...(['R', 'L'] as const).flatMap((side) => [
    part('hornThigh', `upperArm${side}`, 'none', true, { scale: [1, 0.6, 1], basis: ELBOW }),
    part('hornShank', `lowerArm${side}`, 'none', false, { scale: [1, 0.7, 1] }),
    part('hornThigh', `thigh${side}`, 'none', true, { scale: [1.2, 0.64, 1.2] }),
    part('hornShank', `shin${side}`, 'none', false, { scale: [1.05, 0.72, 1.05] }),
  ]),
]
const GROUND = 0.01
const STAND = pose(null, {
  hips: [-0.62, 1.27, 0, 0, 1.46, 0],
  spine: [0, 0.05, 0],
  chest: [0, -0.06, 0],
  head: [0, -0.72, 0],
  handR: [0.34, GROUND, 0.2],
  elbowR: [-1, 0.1, 0.1],
  handL: [0.44, GROUND, -0.2],
  elbowL: [-1, 0.1, -0.1],
  footR: [-0.72, GROUND, 0.21, 0.1],
  footL: [-0.6, GROUND, -0.21, -0.1],
  tool: [0, 0, 0, 0, 1.25, 0],
})
/** 뿔을 땅에 대고 뒷몸에 무게를 실었다 */
const LOWER = pose(STAND, {
  hips: [-0.84, 1.16, 0, 0, 1.68, 0],
  chest: [0, 0.06, 0],
  head: [0, 0.18, 0],
  handR: [0.3, GROUND, 0.26],
  handL: [0.4, GROUND, -0.28],
  footR: [-0.86, GROUND, 0.26, 0.2],
  footL: [-0.74, GROUND, -0.26, -0.2],
  tool: [0, 0, 0, 0, 0.95, 0],
  drape: [-0.4, 0],
})
/** 앞으로 내뻗은 도약. 네 발은 질주가 덮어쓴다 */
const BOLT = pose(LOWER, {
  hips: [-0.5, 1.2, 0, 0, 1.6, 0],
  head: [0, 0.1, 0],
  handR: [0.66, 0.3, 0.18],
  handL: [0.52, 0.2, -0.18],
  footR: [-1.0, 0.3, 0.2, 0.1],
  footL: [-1.1, 0.2, -0.2, -0.1],
  drape: [0.9, 0],
})
/** 앞다리로 버티며 미끄러진다. 엉덩이가 들려 고꾸라질 듯하다 */
const SKID = pose(LOWER, {
  hips: [-0.5, 1.4, 0.05, 0.12, 2.0, 0.12],
  chest: [0, -0.1, 0.05],
  head: [0.1, 0.1, 0.1],
  handR: [1.0, GROUND, 0.32],
  handL: [0.86, GROUND, -0.36],
  footR: [-0.56, 0.36, 0.26, 0.3],
  footL: [-0.7, 0.2, -0.24, -0.2],
  drape: [1.1, 0.3],
})
/** 엉덩이가 도로 떨어지고 박힌 뿔을 뽑으려 버틴다 */
const STUCK = pose(LOWER, {
  hips: [-0.66, 1.14, -0.03, -0.1, 1.86, -0.1],
  head: [-0.12, 0.2, -0.12],
  handR: [0.74, GROUND, 0.34],
  handL: [0.6, GROUND, -0.36],
  footR: [-0.76, GROUND, 0.3, 0.3],
  footL: [-0.86, GROUND, -0.28, -0.3],
})
const STAGGER = pose(STAND, {
  hips: [-0.76, 1.2, 0.05, 0.3, 1.2, 0.24],
  head: [0.5, -0.5, 0.3],
  handR: [0.14, 0.3, 0.32],
  footL: [-0.86, GROUND, -0.34, -0.3],
  tool: [0, 0, 0, 0.3, 1.5, 0.4],
})
const CHARGE = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.42, pose: LOWER, ease: 'soft' },
    { at: 0.8, pose: LOWER, ease: 'even' },
    { at: 0.9, pose: BOLT, ease: 'out' },
    { at: 1.8, pose: BOLT, ease: 'even' },
    { at: 2.12, pose: SKID, ease: 'out' },
    { at: 2.26, pose: SKID, ease: 'even' },
    { at: 2.45, pose: STUCK, ease: 'in' },
    { at: 2.76, pose: STUCK, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const WALK: Gait = { stance: 0.64, lift: 0.24, drag: 1, mid: 0 }
const RUN: Gait = { stance: 0.3, lift: 0.4, drag: 1, mid: 0 }
/** 네 박자: 왼뒤, 왼앞, 오른뒤, 오른앞 */
const BEATS = [
  [POSE_AT.footL, 0],
  [POSE_AT.handL, 0.25],
  [POSE_AT.footR, 0.5],
  [POSE_AT.handR, 0.75],
] as const
/** 질주에서는 뒤의 둘과 앞의 둘이 짝지어 나간다 */
const BOUNDS = [
  [POSE_AT.footL, 0],
  [POSE_AT.footR, 0.1],
  [POSE_AT.handL, 0.5],
  [POSE_AT.handR, 0.6],
] as const
/** 질주 한 바퀴의 발 폭(m). 몸은 그보다 멀리 날아간다 */
const BOUND = 2.6
const FULL = 9

export const branchHorn: Visual = {
  height: 1.9,
  frame: FRAME,
  parts: PARTS,
  cycle: (speed) => (speed > FULL ? 5 : 1.9),
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const { clock } = act
    const attack = attackOf(act)
    if (attack) {
      const { tick, stages } = attack
      const { windup, strike, recover } = stages
      sampleTrack(CHARGE, tick, stages, 0.8, out)
      out[HEAT] = 0.7 + 0.3 * smooth(clamp01(tick / windup))
      const share = tick / windup
      if (share > 0.16 && share < 0.74) {
        // 오른앞발로 땅을 세 번 긁는다. 들어 내밀고 끌어당긴다
        const u = ((share - 0.16) / 0.58) * 3
        const beat = u - Math.floor(u)
        const lifted = beat < 0.4
        const t = lifted ? beat / 0.4 : (beat - 0.4) / 0.6
        out[POSE_AT.handR] += lifted ? 0.36 * smooth(t) - 0.04 : 0.32 - 0.42 * t * t
        out[POSE_AT.handR + 1] += lifted ? 0.26 * Math.sin(Math.PI * t) : 0
        out[POSE_AT.hips + 5] += 0.05 * Math.sin(TAU * beat)
        out[POSE_AT.head] += 0.08 * Math.sin(TAU * beat - 0.8)
      }
      if (share >= 0.86 && tick < windup + strike) {
        const turn = TAU * act.phase
        const stride = act.cycle
        out[POSE_AT.hips + 1] += 0.1 * Math.sin(turn)
        out[POSE_AT.hips + 4] += 0.14 * Math.sin(turn + 0.5)
        out[POSE_AT.chest + 1] -= 0.16 * Math.sin(turn)
        act.cycle = BOUND
        for (let i = 0; i < 4; i++) tread(out, BOUNDS[i][0], act, BOUNDS[i][1], RUN, GROUND)
        act.cycle = stride
      }
      const after = (tick - windup - strike) / recover
      // 박힌 뿔을 좌우로 비튼다
      if (after > 0.45 && after < 0.76) {
        out[POSE_AT.head] += 0.16 * Math.sin(tick * 0.5)
        out[POSE_AT.hips + 5] += 0.05 * Math.sin(tick * 0.5 - 0.9)
      }
      return
    }
    if (reel(act, STAGGER, STAND, out)) {
      out[HEAT] = 0.7
      return
    }
    out.set(STAND)
    out[HEAT] = 0.66 + 0.1 * breath(clock, 2.3)
    if (!isMoving(act)) {
      out[POSE_AT.chest + 1] += 0.02 * breath(clock, 1.9)
      out[POSE_AT.hips + 5] += 0.02 * breath(clock, 4.7)
      out[POSE_AT.drape + 1] += 0.12 * breath(clock, 1.7)
      // 이따금 무거운 뿔을 턴다
      const toss = Math.max(breath(clock, 6.1), 0) ** 14
      out[POSE_AT.head + 1] -= 0.2 * toss
      out[CROWN + 2] += 0.34 * toss * Math.sin(clock * 17)
      return
    }
    // 네 발이 따로 딛고 고개가 앞발마다 한 번씩 끄덕인다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.025 * Math.cos(2 * turn)
    out[POSE_AT.hips + 2] += 0.03 * Math.sin(turn)
    out[POSE_AT.hips + 3] += 0.05 * Math.sin(turn)
    out[POSE_AT.hips + 5] += 0.05 * Math.sin(turn)
    out[POSE_AT.chest] -= 0.07 * Math.sin(turn - 0.6)
    out[POSE_AT.chest + 1] += 0.035 * Math.cos(2 * turn - 0.6)
    out[POSE_AT.head + 1] += 0.13 * Math.cos(2 * turn - 1.2)
    out[CROWN + 1] -= 0.09 * Math.cos(2 * turn - 1.9)
    out[CROWN + 2] += 0.05 * Math.sin(turn - 1.2)
    out[POSE_AT.drape + 1] += 0.2 * Math.sin(turn - 1)
    for (let i = 0; i < 4; i++) tread(out, BEATS[i][0], act, BEATS[i][1], WALK, GROUND)
  },
}
