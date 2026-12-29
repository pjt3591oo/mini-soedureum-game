// 쇠침꾼(02의 9.4절, 04의 12.3절). 곧은 몸으로 미끄러지듯 걷고, 겨눈 채 굳은 듯 멈췄다가 침을 잇달아 쏜다.
// 가늘고 곧은 것이 이 적의 표시라, 겨눈 동안 침 다발과 몸이 직각을 이룬다.
import { ATTACKS } from '../../../data/enemies.ts'
import type { ShapeId } from '../../build/partMesh.ts'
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
  hipHalf: 0.085,
  thigh: 0.38,
  shin: 0.35,
  spineAt: 0.07,
  chestAt: 0.19,
  neck: [0.02, 0.36],
  shoulder: [0, 0.27, 0.19],
  upperArm: 0.32,
  lowerArm: 0.3,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
const ELBOW = turned(Math.PI)
/** 벌마다 머리와 등의 가시가 바뀐다. 침 다발은 예고를 읽는 것이라 늘 같다 */
const partsOf = (head: ShapeId, spine: ShapeId): RigPart[] => [
  part('needlerHips', 'hips', 'lower'),
  part('needlerChest', 'chest', 'upper', true),
  part(head, 'head', 'upper', true),
  part('ragUpper', 'upperArmR', 'upper', true, { scale: [0.66, 0.32, 0.66] }),
  part('ragLower', 'lowerArmR', 'upper', true, { basis: ELBOW, scale: [0.75, 0.3, 0.75] }),
  part('needlerSheaf', 'handR', 'upper', true, { scale: [1, 1, 1] }),
  part('ragUpper', 'upperArmL', 'upper', true, { scale: [0.62, 0.32, 0.62] }),
  part('strapForearm', 'lowerArmL', 'upper', true, { basis: ELBOW, scale: [0.72, 0.82, 0.72] }),
  ...joints({
    leg: [
      [0.72, 0.38],
      [0.76, 0.35],
    ],
    foot: 0.82,
  }),
  part(spine, 'chest', 'upper', true, {
    at: [-0.1, 0.1, 0],
    basis: turned(0, -0.14),
    scale: [1, 0.86, 1],
  }),
  part('needlerCollar', 'chest', 'none', true, { at: [0.01, 0.38, 0] }),
]

/** 꼿꼿이 섰다. 침 다발은 허리 높이에서 앞을 가리키고 왼팔은 마른 채 늘어졌다 */
const STAND = pose(null, {
  hips: [0, 0.8, 0, 0, 0, 0],
  spine: [0, 0.02, 0],
  chest: [0.1, 0, 0],
  head: [-0.1, 0.06, 0],
  handR: [0.32, 0.98, 0.24],
  elbowR: [-1, -0.2, 0.35],
  handL: [0.06, 0.74, -0.27],
  elbowL: [-1, 0, -0.3],
  footR: [-0.05, ANKLE, 0.09, 0.18],
  footL: [0.05, ANKLE, -0.09, -0.12],
})
// ── 연발: 침 다발을 어깨 높이로 들어 굳은 듯 겨눈다 ──
const AIM = pose(STAND, {
  hips: [-0.04, 0.78, 0, 0.62, -0.02, 0],
  spine: [0, -0.02, 0],
  chest: [0.12, -0.02, 0],
  head: [-0.74, 0.08, 0],
  handR: [0.52, 1.34, 0.12],
  elbowR: [-0.4, 0.35, 1],
  // 왼팔은 등 뒤로 늘어뜨린다. 앞으로 받치면 활을 당기는 꼴이 된다
  handL: [-0.16, 0.76, -0.3],
  elbowL: [-1, 0, -0.4],
  footR: [-0.22, ANKLE, 0.12, 0.75],
  footL: [0.24, ANKLE, -0.08, 0.0],
})
/** 겨누기 전에 고개부터 숙이고 침 다발을 낮춰 뒤로 뺀다 */
const DRAW = pose(STAND, {
  hips: [0.02, 0.76, 0, 0.24, 0.1, 0],
  chest: [0.2, 0.06, 0],
  head: [-0.4, 0.2, 0],
  handR: [0.1, 0.86, 0.34],
})
/** 침 하나가 나간 반동. 어깨까지 밀렸다 */
const KICK = pose(AIM, {
  hips: [-0.09, 0.78, 0, 0.7, -0.09, 0],
  chest: [0.16, -0.08, 0],
  handR: [0.3, 1.4, 0.18],
  handL: [-0.24, 0.8, -0.32],
})
const AIMING = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.18, pose: DRAW, ease: 'soft' },
    { at: 0.5, pose: AIM, ease: 'soft' },
    { at: 2, pose: AIM, ease: 'even' },
    { at: 2.3, pose: AIM, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const { count: SHOTS, gapTicks: GAP } = ATTACKS['attack.needleVolley'].projectile

/** 판정에서 `late`틱 뒤의 반동 0~1. 쏘는 틱에 가장 크고 다음 침 앞에 겨눔으로 돌아온다 */
export function kickAt(late: number): number {
  if (late < 0) return 0
  const shot = Math.min(Math.floor(late / GAP), SHOTS - 1)
  const age = late - shot * GAP
  return smooth(clamp01((age + 0.6) / 1.6)) * (1 - smooth(clamp01((age - 1.5) / 8)))
}

// ── 뿌리치기: 침 다발을 뒤로 뺐다가 몸을 돌리며 가로로 쓸어 낸다 ──
const SHOVE_LOAD = pose(STAND, {
  hips: [-0.08, 0.76, 0, 0.7, -0.04, 0],
  chest: [0.5, -0.04, 0],
  head: [-1.1, 0.06, 0],
  handR: [-0.26, 1.22, 0.5],
  elbowR: [-0.5, 0.3, 0.8],
  handL: [0.34, 1.12, -0.12],
  footR: [-0.26, ANKLE, 0.12, 0.6],
  footL: [0.16, ANKLE, -0.1, 0],
})
const SHOVE_HIT = pose(STAND, {
  hips: [0.1, 0.72, 0, -0.1, 0.14, 0],
  chest: [-0.1, 0.1, 0],
  head: [0.1, -0.14, 0],
  handR: [0.86, 1.0, 0.2],
  elbowR: [-0.4, 0.4, 1],
  handL: [-0.24, 1.0, -0.36],
  footR: [0.3, ANKLE, 0.1, 0.1],
  footL: [-0.22, ANKLE, -0.1, -0.3],
})
const SHOVE_FOLLOW = pose(SHOVE_HIT, {
  hips: [0.1, 0.72, 0, -0.62, 0.14, 0],
  chest: [-0.5, 0.1, 0],
  head: [0.9, -0.12, 0],
  handR: [0.66, 0.96, -0.72],
  handL: [-0.32, 0.98, -0.28],
})
const SHOVE = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.58, pose: SHOVE_LOAD, ease: 'soft' },
    { at: 0.76, pose: SHOVE_LOAD, ease: 'even' },
    { at: 1, pose: SHOVE_HIT, ease: 'in' },
    { at: 1.9, pose: SHOVE_FOLLOW, ease: 'out' },
    { at: 2.3, pose: SHOVE_FOLLOW, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
/** 맞으면 곧은 몸이 활처럼 뒤로 휜다 */
const STAGGER = pose(STAND, {
  hips: [-0.14, 0.76, 0, 0.2, -0.16, 0.05],
  spine: [0.05, -0.2, 0.05],
  chest: [0.3, -0.24, 0.1],
  head: [0.1, -0.3, 0.16],
  handR: [0.1, 1.22, 0.46],
  elbowR: [-0.7, -0.3, 0.6],
  handL: [-0.34, 1.12, -0.5],
  footR: [-0.34, ANKLE, 0.12, 0.4],
  footL: [0.12, ANKLE + 0.03, -0.1, -0.1],
})
// 발을 거의 들지 않는다
const GAIT: Gait = { stance: 0.56, lift: 0.07, drag: 1, mid: 0 }

/** −1, 0, 1에 머물다 빠르게 옮겨 간다 */
const snap = (v: number): number => smooth(clamp01((v - 0.3) * 6)) - smooth(clamp01((-v - 0.3) * 6))

/** `glide`는 걸음의 길이, `twitch`는 고개를 꺾는 각이다 */
const needlerOf = (
  shapes: readonly [head: ShapeId, spine: ShapeId],
  { glide, twitch }: { glide: number; twitch: number },
): Visual => ({
  height: 2,
  frame: FRAME,
  parts: partsOf(...shapes),
  cycle: (speed) => glide * (0.75 + 0.16 * Math.min(speed, 3)),
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock } = act
    const attack = attackOf(act)
    if (attack) {
      if (attack.id === 'attack.needlerShove') {
        sampleTrack(SHOVE, attack.tick, attack.stages, 0.8, out)
        return
      }
      sampleTrack(AIMING, attack.tick, attack.stages, 0.8, out)
      const kick = kickAt(attack.tick - attack.stages.windup)
      if (kick > 0) mixPose(out, KICK, kick, out)
      return
    }
    if (motion === 'stagger') {
      mixPose(STAGGER, STAND, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
      return
    }
    out.set(STAND)
    // 몸은 꼼짝하지 않고 침 끝만 느리게 겨눌 곳을 찾는다
    out[POSE_AT.handR + 1] += 0.035 * breath(clock, 4.7)
    out[POSE_AT.handR + 2] += 0.04 * breath(clock, 6.3)
    out[POSE_AT.chest + 1] += 0.012 * breath(clock, 3.1)
    // 고개는 부드럽게 돌지 않고 벌레처럼 딱딱 꺾인다
    out[POSE_AT.head] += twitch * snap(breath(clock, 5.3))
    out[POSE_AT.head + 2] += 0.7 * twitch * snap(breath(clock, 3.7))
    if (motion !== 'walk') {
      // 마른 왼손의 손끝이 떨린다
      out[POSE_AT.handL + 1] += 0.01 * Math.sin(clock * 13) * Math.max(breath(clock, 2.9), 0)
      return
    }
    // 윗몸은 못 박힌 듯 곧고 다리만 잰걸음을 친다. 골반이 돈 만큼 가슴이 되돌아 침 끝이 흔들리지 않는다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.01 * Math.cos(2 * turn) - 0.025
    out[POSE_AT.hips + 2] += 0.014 * Math.sin(turn)
    out[POSE_AT.hips + 3] -= 0.16 * Math.cos(turn)
    out[POSE_AT.hips + 4] += 0.07 * act.dirX
    out[POSE_AT.chest] += 0.16 * Math.cos(turn - 0.15)
    out[POSE_AT.chest + 2] += 0.025 * Math.sin(turn - 0.6)
    out[POSE_AT.handL] += 0.07 * Math.cos(turn - 0.4)
    out[POSE_AT.handL + 2] -= 0.03 * act.dirX
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
})

/** 세 벌. 첫째가 표준이다 */
export const needlers: readonly Visual[] = [
  needlerOf(['needlerHead', 'needlerSpine'], { glide: 1, twitch: 0.16 }),
  needlerOf(['needlerCleft', 'needlerFork'], { glide: 1.12, twitch: 0.1 }),
  needlerOf(['needlerPins', 'needlerCrook'], { glide: 0.92, twitch: 0.28 }),
]
export const needler = needlers[0]
