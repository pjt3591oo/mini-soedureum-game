// 비틀쇠: 한쪽 다리를 끌고 좌우로 기울며 걷는다(04의 10.1절, 12.3절)
import {
  type Act,
  ANKLE,
  breath,
  type Gait,
  sampleTrack,
  smooth,
  step,
  TAU,
  type Track,
  track,
} from '../motion.ts'
import { type Frame3, mixPose, POSE_AT, type Pose, pose } from '../skeleton.ts'
import { attackOf, limbs, part, type RigPart, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.12,
  thigh: 0.37,
  shin: 0.36,
  spineAt: 0.07,
  chestAt: 0.14,
  neck: [0.2, 0.25],
  shoulder: [0.02, 0.27, 0.32],
  upperArm: 0.4,
  lowerArm: 0.38,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
const PARTS: RigPart[] = [
  part('shamblerHips', 'hips', 'lower'),
  part('jointCover', 'spine', 'lower', true),
  part('shamblerChest', 'chest', 'upper', true),
  part('shamblerHead', 'head', 'upper', true),
  // 오른팔은 마르고 길며, 왼팔은 쇳물이 손까지 덮어 몽둥이가 됐다
  ...limbs(
    {
      upperArm: [1.15, 1.33, 1.15],
      lowerArm: [1.1, 1.36, 1.1],
      hand: [1.15, 1.35, 1.1],
      leg: [1.02, 0.87, 1.05],
    },
    { lowerArm: 'slagForearm', hand: 'slagFist' },
  ),
  part('shamblerHump', 'chest', 'upper', true, { at: [-0.12, 0.38, 0.03] }),
  part('shamblerDrape', 'hips', 'lower'),
]

/** 40° 숙인 등. 마른 오른팔은 앞을 더듬고 무거운 왼팔은 무릎 아래로 끌린다. 두 팔이 같으면 유인원으로 보인다 */
const STAND = pose(null, {
  // 부푼 왼쪽으로 기울었다
  hips: [-0.1, 0.77, 0, 0, 0.16, -0.08],
  spine: [0.06, 0.24, -0.08],
  chest: [0.12, 0.3, -0.1],
  head: [0.1, -0.2, 0.22],
  handR: [0.36, 0.7, 0.3],
  elbowR: [-1, -0.1, 0.5],
  handL: [0.2, 0.4, -0.56],
  elbowL: [-0.8, 0.2, -0.7],
  footR: [0.04, ANKLE, 0.17, 0.25],
  footL: [0.0, ANKLE, -0.19, -0.3],
})
const REACH = pose(STAND, {
  handR: [0.8, 0.95, 0.24],
  handL: [0.02, 0.4, -0.5],
})

// ── 휘두르기: 마른 오른팔을 머리 뒤로 뺐다가 가로로 후린다 ──
const SWIPE_LOAD = pose(STAND, {
  hips: [-0.16, 0.76, 0.02, 0.34, 0.02, 0.04],
  spine: [0.2, 0.06, 0.04],
  chest: [0.42, 0.04, 0.1],
  head: [-0.6, -0.1, 0.1],
  handR: [-0.42, 1.6, 0.62],
  elbowR: [-0.6, 0.2, 0.9],
  handL: [0.42, 0.72, -0.5],
  footR: [-0.32, ANKLE, 0.2, 0.5],
  footL: [0.2, ANKLE, -0.2, -0.2],
})
const SWIPE_HIT = pose(STAND, {
  hips: [0.06, 0.7, 0, -0.3, 0.26, -0.06],
  spine: [-0.18, 0.26, -0.04],
  chest: [-0.36, 0.24, -0.08],
  head: [0.6, -0.4, 0],
  handR: [0.96, 0.88, 0.1],
  elbowR: [-0.2, 0.3, 1],
  handL: [-0.26, 0.6, -0.62],
  footR: [0.34, ANKLE, 0.18, 0.1],
  footL: [-0.28, ANKLE, -0.2, -0.4],
})
const SWIPE_FOLLOW = pose(SWIPE_HIT, {
  hips: [0.08, 0.68, -0.03, -0.52, 0.28, -0.14],
  chest: [-0.52, 0.28, -0.14],
  handR: [0.56, 0.6, -0.56],
  handL: [-0.34, 0.7, -0.6],
})

// ── 내려치기: 두 팔을 머리 뒤로 끌어올렸다 ──
const RAISE = pose(STAND, {
  hips: [-0.16, 0.76, 0, 0, -0.04, 0],
  spine: [0, 0.02, 0],
  chest: [0, 0.02, 0],
  head: [0, 0.05, 0],
  handR: [0.02, 1.86, 0.36],
  elbowR: [0.6, 0, 0.8],
  handL: [0.02, 1.8, -0.36],
  elbowL: [0.6, 0, -0.8],
  footR: [-0.24, ANKLE, 0.2, 0.3],
  footL: [0.2, ANKLE, -0.2, -0.2],
})
/** 끝까지 젖혔다. 여기서 멈칫하는 것이 피할 때를 알린다 */
const RAISE_DEEP = pose(RAISE, {
  hips: [-0.22, 0.75, 0, 0, -0.16, 0],
  chest: [0, -0.08, 0],
  handR: [-0.2, 1.84, 0.34],
  handL: [-0.2, 1.76, -0.36],
})
const SLAM = pose(STAND, {
  hips: [0.0, 0.66, 0, 0, 0.42, 0],
  spine: [0, 0.32, 0],
  chest: [0, 0.32, 0],
  head: [0, -0.4, 0],
  handR: [0.86, 0.24, 0.2],
  handL: [0.86, 0.24, -0.2],
  footR: [-0.3, ANKLE, 0.2, 0.3],
  footL: [0.24, ANKLE, -0.2, -0.1],
})
const SLAM_SINK = pose(SLAM, {
  hips: [0.02, 0.58, 0, 0, 0.5, 0],
  handR: [0.88, 0.12, 0.24],
  handL: [0.88, 0.12, -0.24],
})
/** 맞은 순간. 상체가 뒤로 꺾이고 한 팔이 튀어 올랐다 */
const STAGGER = pose(STAND, {
  hips: [-0.2, 0.74, 0.02, 0.25, -0.14, 0.12],
  spine: [0.16, -0.14, 0.08],
  chest: [0.3, -0.2, 0.2],
  // 머리가 뒤로 젖혀져 혹 위로 솟는다
  head: [0.3, -0.45, 0.3],
  handR: [-0.34, 0.98, 0.72],
  elbowR: [-0.6, 0.8, 0.3],
  handL: [0.48, 1.22, -0.5],
  elbowL: [-0.2, -0.6, -1],
  footR: [-0.46, ANKLE, 0.22, 0.4],
  footL: [0.12, ANKLE + 0.05, -0.2, -0.1],
})

const SWIPE = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.55, pose: SWIPE_LOAD, ease: 'soft' },
    { at: 0.82, pose: SWIPE_LOAD, ease: 'even' },
    { at: 1, pose: SWIPE_HIT, ease: 'in' },
    { at: 1.9, pose: SWIPE_FOLLOW, ease: 'out' },
    { at: 2.3, pose: SWIPE_FOLLOW, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const SLAM_TRACK: Track = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.68, pose: RAISE, ease: 'soft' },
    { at: 0.9, pose: RAISE_DEEP, ease: 'soft' },
    { at: 1, pose: SLAM, ease: 'in' },
    { at: 1.6, pose: SLAM_SINK, ease: 'out' },
    { at: 2.4, pose: SLAM_SINK, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)

const GAIT: Gait = { stance: 0.52, lift: 0.17, drag: 0.22, mid: -0.02 }
const DRAGGED: Gait = { ...GAIT, lift: GAIT.lift * GAIT.drag }

export const shambler: Visual = {
  height: 1.7,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.1,
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks } = act
    const attack = attackOf(act)
    if (attack) {
      const keys = attack.id === 'attack.shamblerSwipe' ? SWIPE : SLAM_TRACK
      sampleTrack(keys, attack.tick, attack.stages, 1.2, out)
      return
    }
    if (motion === 'stagger') {
      mixPose(STAGGER, STAND, 0.8 * smooth(ticks > 0 ? Math.min(tick / ticks, 1) : 0), out)
      return
    }
    const turn = TAU * act.phase
    if (motion !== 'walk') {
      mixPose(STAND, REACH, 0.3 + 0.16 * breath(act.clock, 4.3), out)
      out[POSE_AT.hips + 5] += 0.045 * breath(act.clock, 3.7)
      out[POSE_AT.chest + 1] += 0.035 * breath(act.clock, 2.6)
      out[POSE_AT.head + 2] += 0.09 * breath(act.clock, 5.9)
      return
    }
    const swing = Math.cos(turn)
    mixPose(STAND, REACH, 0.5 - 0.5 * swing, out)
    // 디딘 쪽으로 5° 기운다. 상체는 한 박자 늦게 출렁이고 머리는 더 늦다
    out[POSE_AT.hips + 5] += 0.09 * Math.sin(turn)
    out[POSE_AT.hips + 1] += 0.025 * Math.cos(2 * turn) - 0.02
    out[POSE_AT.hips + 3] = -0.12 * swing
    out[POSE_AT.chest + 2] += 0.07 * Math.sin(turn - 0.7)
    out[POSE_AT.chest + 1] += 0.05 * Math.cos(2 * turn - 0.9)
    out[POSE_AT.head + 2] += 0.08 * Math.sin(turn - 1.3)
    out[POSE_AT.handL] += 0.13 * Math.cos(turn - 0.5)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    // 왼다리를 끈다
    step(out, POSE_AT.footL, act, 0.5, DRAGGED, ANKLE)
  },
}
