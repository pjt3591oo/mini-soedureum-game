// 무쇠 수레(02의 9.7절, 04의 12.3절). 바퀴 달린 쇠상자를 큰 몸이 뒤에서 민다. 상자는 손과 따로 움직이는 `tool`이고
// 두 바퀴는 굴대에서 나아간 만큼 돈다. 돌진의 앞에는 상자를 뒤로 당겨 앞판을 들고, 박히면 상자가 앞으로 꽂힌다.
import { ATTACKS } from '../../../data/enemies.ts'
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
import { BONE_INDEX, BONE_STRIDE, type Frame3, pose, writeTurn } from '../skeleton.ts'
import { joints } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const WHEEL_RADIUS = 0.52
/** 바퀴가 돈 각을 적는 칸 */
const SPIN = POSE_AT.chain

const local = new Float32Array(9)
/** 굴대는 상자와 함께 기울고, 바퀴만 그 안에서 돈다 */
function settle(p: Pose, bones: Float32Array): void {
  const from = BONE_INDEX.tool * BONE_STRIDE
  const to = BONE_INDEX.hang * BONE_STRIDE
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
  hipHalf: 0.2,
  thigh: 0.42,
  shin: 0.42,
  spineAt: 0.1,
  chestAt: 0.18,
  neck: [0.2, 0.5],
  shoulder: [0.02, 0.36, 0.46],
  upperArm: 0.44,
  lowerArm: 0.42,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle,
}
const PARTS: RigPart[] = [
  part('cartBox', 'tool', 'none', true),
  part('cartWheel', 'hang', 'none', false, { at: [0, 0, 0.74] }),
  part('cartWheel', 'hang', 'none', false, { at: [0, 0, -0.74] }),
  part('cartPusher', 'chest', 'none', true),
  ...joints({
    arm: [
      [1.35, 0.44],
      [1.4, 0.42],
    ],
    leg: [
      [1.45, 0.42],
      [1.5, 0.42],
    ],
    fist: 1.25,
    foot: 1.3,
    kind: 'iron',
  }),
]

const STAND = pose(null, {
  hips: [-1.0, 0.84, 0, 0, 0.42, 0],
  spine: [0, 0.16, 0],
  chest: [0, 0.16, 0],
  handR: [-0.2, 1.06, 0.42],
  elbowR: [-0.5, -0.2, 0.9],
  handL: [-0.2, 1.06, -0.42],
  elbowL: [-0.5, -0.2, -0.9],
  footR: [-1.16, ANKLE, 0.24, 0.2],
  footL: [-0.86, ANKLE, -0.24, -0.2],
  tool: [0.52, WHEEL_RADIUS, 0, 0, 0, 0],
})
/** 상자를 뒤로 끌어당겨 앞판을 치켜든다 */
const HAUL = pose(STAND, {
  hips: [-1.3, 0.72, 0, 0, 0.24, 0],
  spine: [0, 0.1, 0],
  chest: [0, 0.06, 0],
  handR: [-0.38, 0.84, 0.42],
  handL: [-0.38, 0.84, -0.42],
  footR: [-1.62, ANKLE, 0.28, 0.2],
  footL: [-0.92, ANKLE, -0.28, -0.2],
  tool: [0.34, WHEEL_RADIUS, 0, 0, -0.3, 0],
})
/** 온몸을 눕혀 민다 */
const RUSH = pose(STAND, {
  hips: [-1.12, 0.7, 0, 0, 0.92, 0],
  spine: [0, 0.18, 0],
  chest: [0, 0.1, 0],
  handR: [-0.12, 1.08, 0.42],
  handL: [-0.12, 1.08, -0.42],
  tool: [0.6, WHEEL_RADIUS, 0, 0, 0.05, 0],
})
/** 박혔다. 상자가 앞으로 꽂혀 뒤가 들리고 몸은 그 위로 엎어진다 */
const JAMMED = pose(STAND, {
  hips: [-0.9, 0.9, 0, 0.1, 0.96, 0.06],
  spine: [0, 0.24, 0],
  chest: [0.08, 0.3, 0.1],
  handR: [-0.02, 1.34, 0.6],
  handL: [0.1, 1.42, -0.5],
  footR: [-1.4, ANKLE + 0.06, 0.34, 0.4],
  footL: [-1.1, ANKLE, -0.36, -0.4],
  tool: [0.64, WHEEL_RADIUS + 0.06, 0, 0.06, 0.34, 0.05],
})
const { windupTicks, travel } = ATTACKS['attack.cartCharge']
/** 몸이 나아가기 시작하는 때(예고의 비율). 예고가 다 차기 전이다 */
const LEAVE = 1 - travel.leadTicks / windupTicks
const CHARGE = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.55, pose: HAUL, ease: 'soft' },
    { at: LEAVE - 0.04, pose: HAUL, ease: 'even' },
    { at: LEAVE + 0.08, pose: RUSH, ease: 'in' },
    { at: 2, pose: RUSH, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
/** 상자를 오른쪽으로 틀어 감았다가 앞을 쓸어 친다 */
const WIND = pose(STAND, {
  hips: [-1.1, 0.78, 0.1, 0.5, 0.4, 0.05],
  chest: [0.3, 0.1, 0],
  handR: [-0.36, 0.98, 0.66],
  handL: [-0.02, 1.02, -0.1],
  footR: [-1.4, ANKLE, 0.36, 0.5],
  tool: [0.3, WHEEL_RADIUS + 0.04, 0.46, 0.66, -0.1, 0.06],
})
const SWEPT = pose(STAND, {
  hips: [-0.98, 0.74, -0.06, -0.5, 0.56, -0.05],
  chest: [-0.3, 0.16, 0],
  handR: [-0.02, 1.02, 0.12],
  handL: [-0.32, 0.98, -0.62],
  footL: [-1.24, ANKLE, -0.36, -0.5],
  tool: [0.56, WHEEL_RADIUS + 0.04, -0.4, -0.66, 0.06, -0.06],
})
/** 틀기에 앞서 상자를 앞으로 한 번 민다 */
const NUDGE = pose(STAND, {
  hips: [-0.92, 0.8, 0, -0.08, 0.5, 0],
  handR: [-0.12, 1.04, 0.4],
  handL: [-0.12, 1.04, -0.42],
  tool: [0.6, WHEEL_RADIUS, -0.05, -0.08, 0.03, 0],
})
const SHOVE = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.2, pose: NUDGE, ease: 'soft' },
    { at: 0.62, pose: WIND, ease: 'soft' },
    { at: 0.88, pose: WIND, ease: 'even' },
    { at: 1.4, pose: SWEPT, ease: 'in' },
    { at: 2.2, pose: SWEPT, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const STAGGER = pose(STAND, {
  hips: [-1.14, 0.84, 0, 0.1, 0.16, 0.08],
  chest: [0.1, 0, 0.1],
  footR: [-1.4, ANKLE, 0.26, 0.3],
  tool: [0.46, WHEEL_RADIUS, 0, 0.04, -0.12, 0],
})
const GAIT: Gait = { stance: 0.6, lift: 0.14, drag: 1, mid: -0.02 }

/** 발은 골반의 아래에 있다. `step`은 몸의 가운데를 디딘다 */
function walk(out: Pose, act: Act, weight: number): void {
  const hip = out[POSE_AT.hips]
  const [right, left] = [out[POSE_AT.footR], out[POSE_AT.footL]]
  step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
  step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  out[POSE_AT.footR] = right + (out[POSE_AT.footR] + hip - right) * weight
  out[POSE_AT.footL] = left + (out[POSE_AT.footL] + hip - left) * weight
}

export const ironCart: Visual = {
  height: 1.8,
  frame: FRAME,
  parts: PARTS,
  cycle: (speed) => (speed > 4 ? 2 : 1.2),
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock } = act
    const attack = attackOf(act)
    const turn = TAU * act.phase
    // 벽에 박히면 sim이 자세를 `attack.cartCharge.crash`로 바꾼다
    if (motion === 'groggy' || motion === 'attack.cartCharge.crash') {
      const total = ticks > 0 ? ticks : 150
      const down = smooth(clamp01(tick / 6)) * (1 - smooth(clamp01((tick - total + 30) / 30)))
      mixPose(STAND, JAMMED, down, out)
      // 빠지지 않는 상자를 당기느라 흔든다
      const tug = down * Math.max(breath(tick / 60, 0.8), 0)
      out[POSE_AT.tool + 4] -= 0.07 * tug
      out[POSE_AT.hips] -= 0.06 * tug
      out[POSE_AT.chest + 1] -= 0.12 * tug
    } else if (attack) {
      const isCharge = attack.id === 'attack.cartCharge'
      sampleTrack(isCharge ? CHARGE : SHOVE, attack.tick, attack.stages, 1, out)
      const { windup, strike } = attack.stages
      if (isCharge && attack.tick < LEAVE * windup) {
        const held = clamp01((attack.tick / windup - 0.4) / 0.3)
        out[POSE_AT.tool + 4] += 0.03 * held * Math.sin(attack.tick * 1.1)
      } else if (isCharge && attack.tick < windup + strike) {
        walk(out, act, 0.9)
        out[POSE_AT.tool + 5] += 0.03 * Math.sin(attack.tick * 1.3)
        out[POSE_AT.tool + 1] += 0.02 * Math.abs(Math.sin(attack.tick * 0.9))
      }
    } else if (motion === 'stagger') {
      mixPose(STAGGER, STAND, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
    } else {
      out.set(STAND)
      if (motion === 'walk' || motion === 'run') {
        out[POSE_AT.hips + 1] += 0.03 * Math.cos(2 * turn) - 0.02
        out[POSE_AT.hips + 5] += 0.07 * Math.sin(turn)
        // 디딜 때마다 어깨로 밀어, 상자가 반 박자 늦게 앞으로 울컥한다
        out[POSE_AT.hips + 2] += 0.045 * Math.sin(turn)
        out[POSE_AT.hips + 3] -= 0.1 * Math.cos(turn)
        out[POSE_AT.hips + 4] += 0.06 * Math.cos(2 * turn - 0.4)
        out[POSE_AT.chest] += 0.14 * Math.cos(turn - 0.6)
        out[POSE_AT.chest + 2] -= 0.05 * Math.sin(turn - 0.7)
        out[POSE_AT.head + 1] += 0.07 * Math.cos(2 * turn - 1.5)
        const surge = 0.03 * Math.cos(2 * turn - 1.2)
        out[POSE_AT.tool] += surge
        out[POSE_AT.handR] += surge
        out[POSE_AT.handL] += surge
        out[POSE_AT.tool + 4] += 0.025 * Math.cos(2 * turn - 1.9)
        out[POSE_AT.tool + 5] += 0.03 * Math.sin(turn - 0.5)
        walk(out, act, 1)
      } else {
        out[POSE_AT.hips + 1] += 0.015 * breath(clock, 3.1)
        out[POSE_AT.chest + 1] += 0.04 * breath(clock, 3.1)
        out[POSE_AT.hips + 5] += 0.03 * breath(clock, 5.3)
        // 가만있지 못하고 상자를 앞뒤로 굴려 본다
        const rock = 0.05 * breath(clock, 1.6) * smooth(clamp01(2 * breath(clock, 7.7)))
        out[POSE_AT.tool] += rock
        out[POSE_AT.handR] += rock
        out[POSE_AT.handL] += rock
        out[POSE_AT.hips + 4] += 1.2 * rock
      }
    }
    out[SPIN] = (act.phase * act.cycle) / WHEEL_RADIUS
  },
}
