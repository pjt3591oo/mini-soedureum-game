// 비틀쇠: 40° 굽은 등과 짝짝이 두 팔의 주물(04의 10.1절, 12.3절). 떼로 나오므로 모습이 세 벌이고 벌마다 걸음의 결이 다르다.
// 첫째는 몽둥이 팔의 무게로 다리를 끌고, 둘째는 앞으로 쏟아지다 겨우 받치며, 셋째는 멍에를 저울처럼 흔든다.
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
  type Track,
  track,
} from '../motion.ts'
import { type Frame3, mixPose, POSE_AT, type Pose, pose } from '../skeleton.ts'
import { joints } from './region.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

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
/** 팔꿈치의 뼈는 뒤를 본다 */
const ELBOW = turned(Math.PI)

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

// ── 휘두르기: 앞으로 한 번 처졌다가, 마른 오른팔을 머리 뒤로 끌어 모아 가로로 후린다 ──
const SWIPE_DIP = pose(STAND, {
  hips: [-0.02, 0.73, 0, -0.1, 0.26, -0.12],
  chest: [-0.04, 0.38, -0.12],
  head: [0.2, -0.1, 0.12],
  handR: [0.5, 0.5, 0.14],
})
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
/** 끝까지 감아 붙든다 */
const SWIPE_DEEP = pose(SWIPE_LOAD, {
  hips: [-0.22, 0.72, 0.03, 0.44, -0.02, 0.07],
  chest: [0.52, 0, 0.12],
  head: [-0.76, -0.1, 0.08],
  handR: [-0.52, 1.56, 0.56],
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
  hips: [0.1, 0.66, -0.04, -0.58, 0.3, -0.18],
  chest: [-0.58, 0.3, -0.18],
  head: [0.7, -0.24, -0.1],
  handR: [0.5, 0.56, -0.62],
  handL: [-0.4, 0.76, -0.56],
})
/** 팔의 무게에 딸려 주저앉듯 처졌다 */
const SWIPE_SAG = pose(SWIPE_FOLLOW, {
  hips: [0.08, 0.6, -0.05, -0.46, 0.4, -0.2],
  chest: [-0.4, 0.42, -0.16],
  head: [0.4, 0.1, -0.16],
  handR: [0.56, 0.3, -0.4],
  handL: [-0.2, 0.42, -0.6],
})

// ── 내려치기: 땅을 짚듯 웅크렸다가 두 팔을 머리 뒤로 끌어올린다 ──
const SLAM_DIP = pose(STAND, {
  hips: [-0.04, 0.68, 0, 0, 0.3, -0.04],
  chest: [0.02, 0.42, -0.04],
  head: [0, 0, 0.1],
  handR: [0.44, 0.36, 0.3],
  handL: [0.36, 0.3, -0.42],
})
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
  hips: [-0.24, 0.74, 0, 0, -0.2, 0],
  chest: [0, -0.12, 0],
  head: [0, 0.16, 0],
  handR: [-0.24, 1.82, 0.34],
  handL: [-0.24, 1.74, -0.36],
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
  hips: [0.04, 0.55, 0, 0, 0.52, 0],
  head: [0, 0.1, 0.06],
  handR: [0.88, 0.12, 0.24],
  handL: [0.88, 0.12, -0.24],
})
/** 박힌 팔을 뽑느라 엉덩이부터 물러난다 */
const SLAM_TUG = pose(SLAM_SINK, {
  hips: [-0.12, 0.66, 0, 0.12, 0.36, 0.08],
  chest: [0.12, 0.34, 0.06],
  handR: [0.62, 0.34, 0.28],
  handL: [0.78, 0.16, -0.26],
})
/** 맞은 순간. 상체가 뒤로 꺾이고 한 팔이 튀어 올랐다 */
const STAGGER = pose(STAND, {
  hips: [-0.24, 0.72, 0.02, 0.3, -0.18, 0.14],
  spine: [0.16, -0.18, 0.08],
  chest: [0.34, -0.24, 0.2],
  // 머리가 뒤로 젖혀져 혹 위로 솟는다
  head: [0.3, -0.5, 0.34],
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
    { at: 0.18, pose: SWIPE_DIP, ease: 'soft' },
    { at: 0.62, pose: SWIPE_LOAD, ease: 'soft' },
    { at: 0.88, pose: SWIPE_DEEP, ease: 'out' },
    { at: 1, pose: SWIPE_HIT, ease: 'in' },
    { at: 1.9, pose: SWIPE_FOLLOW, ease: 'out' },
    { at: 2.36, pose: SWIPE_SAG, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const SLAM_TRACK: Track = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.2, pose: SLAM_DIP, ease: 'soft' },
    { at: 0.68, pose: RAISE, ease: 'soft' },
    { at: 0.92, pose: RAISE_DEEP, ease: 'out' },
    { at: 1, pose: SLAM, ease: 'in' },
    { at: 1.6, pose: SLAM_SINK, ease: 'out' },
    { at: 2.2, pose: SLAM_SINK, ease: 'even' },
    { at: 2.6, pose: SLAM_TUG, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)

/** 벌마다의 버릇. 걸음은 모두 같은 자세 위에 얹는다 */
interface Habit {
  stride: number
  gait: Gait
  /** 왼다리를 끄는 몫. 1이면 끌지 않는다 */
  drag: number
  /** 디딘 쪽으로 기우는 각과, 가운데로 옮겨 실리는 거리 */
  sway: number
  shift: number
  bob: number
  /** 한 걸음마다 앞으로 쏟아지는 각 */
  pitch: number
  /** 가슴이 골반과 엇갈려 도는 각 */
  twist: number
  /** 더듬는 팔이 앞으로 나가는 몫 */
  reach: number
  /** 머리가 처져 흔들리는 각 */
  loll: number
  /** 서 있을 때의 버릇이 돌아오는 초 */
  tic: number
}
const STEP: Gait = { stance: 0.52, lift: 0.17, drag: 0.22, mid: -0.02 }

function shamblerOf(shapes: readonly [head: ShapeId, back: ShapeId, arm: ShapeId], habit: Habit) {
  const { gait, sway, shift, bob, pitch, twist, reach, loll } = habit
  const dragged: Gait = { ...gait, lift: gait.lift * habit.drag }
  const [head, back, arm] = shapes
  const parts: RigPart[] = [
    part('shamblerHips', 'hips', 'lower'),
    part('shamblerChest', 'chest', 'upper', true),
    part(head, 'head', 'upper', true),
    part(back, 'chest', 'upper', true),
    part('ragUpper', 'upperArmR', 'upper', true, { scale: [0.86, 0.4, 0.86] }),
    part('strapForearm', 'lowerArmR', 'upper', true, { basis: ELBOW, scale: [1.05, 0.98, 1.05] }),
    part('ragUpper', 'upperArmL', 'upper', true, { scale: [1.05, 0.4, 1.05] }),
    part(arm, 'lowerArmL', 'upper', true, { basis: ELBOW }),
    ...joints({
      leg: [
        [1.02, 0.37],
        [1.05, 0.36],
      ],
      foot: 1,
    }),
    part('shamblerHump', 'chest', 'upper', true, { at: [-0.12, 0.38, 0.03] }),
    part('shamblerDrape', 'hips', 'lower'),
  ]
  const visual: Visual = {
    height: 1.7,
    frame: FRAME,
    parts,
    cycle: () => habit.stride,
    pose(act: Act, out: Pose) {
      const { motion, tick, ticks, clock } = act
      const attack = attackOf(act)
      if (attack) {
        const keys = attack.id === 'attack.shamblerSwipe' ? SWIPE : SLAM_TRACK
        sampleTrack(keys, attack.tick, attack.stages, 1.2, out)
        return
      }
      if (motion === 'stagger') {
        mixPose(STAGGER, STAND, 0.85 * smooth(ticks > 0 ? Math.min(tick / ticks, 1) : 0), out)
        return
      }
      const turn = TAU * act.phase
      if (motion !== 'walk') {
        mixPose(STAND, REACH, 0.3 + 0.16 * breath(clock, 4.3), out)
        // 무게를 한쪽 다리에서 다른 쪽으로 옮긴다
        const weight = breath(clock, 3.7)
        out[POSE_AT.hips + 2] += shift * weight
        out[POSE_AT.hips + 5] += 0.6 * sway * weight
        out[POSE_AT.chest + 1] += 0.035 * breath(clock, 2.6)
        out[POSE_AT.chest + 2] -= 0.4 * sway * breath(clock - 0.3, 3.7)
        out[POSE_AT.head + 2] += 0.09 * breath(clock, 5.9)
        // 가끔 고개가 툭 떨어졌다가 털듯이 되돌아온다
        const drop = smooth(clamp01(5 * breath(clock, habit.tic) - 4))
        out[POSE_AT.head + 1] += 0.34 * drop
        out[POSE_AT.head] += 0.16 * drop * Math.sin(clock * 17)
        out[POSE_AT.handL + 1] -= 0.04 * drop
        return
      }
      const swing = Math.cos(turn)
      mixPose(STAND, REACH, reach * (0.5 - 0.5 * swing), out)
      // 디딘 쪽으로 실린다. 상체는 한 박자 늦게 출렁이고 머리는 더 늦다
      out[POSE_AT.hips + 2] += shift * Math.sin(turn)
      out[POSE_AT.hips + 5] += sway * Math.sin(turn)
      out[POSE_AT.hips + 1] += bob * Math.cos(2 * turn) - 0.03
      out[POSE_AT.hips + 4] += pitch * Math.cos(2 * turn - 0.5)
      out[POSE_AT.hips + 3] = -twist * swing
      out[POSE_AT.chest] += 1.5 * twist * Math.cos(turn - 0.6)
      out[POSE_AT.chest + 2] -= 0.75 * sway * Math.sin(turn - 0.7)
      out[POSE_AT.chest + 1] += 0.05 * Math.cos(2 * turn - 0.9)
      out[POSE_AT.head + 2] += loll * Math.sin(turn - 1.3)
      out[POSE_AT.head + 1] += 0.7 * loll * Math.cos(2 * turn - 1.6)
      out[POSE_AT.handL] += 0.16 * Math.cos(turn - 0.5)
      out[POSE_AT.handL + 2] += 0.5 * shift * Math.sin(turn - 0.9)
      step(out, POSE_AT.footR, act, 0, gait, ANKLE)
      step(out, POSE_AT.footL, act, 0.5, dragged, ANKLE)
    },
  }
  return visual
}

/** 세 벌. 첫째가 표준이다 */
export const shamblers: readonly Visual[] = [
  // 몽둥이 팔 쪽 다리를 끈다
  shamblerOf(['shamblerHead', 'shamblerHorn', 'shamblerClub'], {
    ...{ stride: 1.1, gait: STEP, drag: 0.22, sway: 0.12, shift: 0.035, bob: 0.028 },
    ...{ pitch: 0.03, twist: 0.13, reach: 1, loll: 0.09, tic: 5.3 },
  }),
  // 한 걸음마다 앞으로 쏟아지다 받친다. 보폭이 길고 머리가 깊이 까딱인다
  shamblerOf(['shamblerPail', 'shamblerRack', 'shamblerShard'], {
    ...{ stride: 1.28, gait: { ...STEP, stance: 0.48, mid: 0.03 }, drag: 0.8, sway: 0.06 },
    ...{ shift: 0.02, bob: 0.045, pitch: 0.1, twist: 0.2, reach: 0.6, loll: 0.15, tic: 3.7 },
  }),
  // 짧은 걸음으로 좌우로 크게 기운다. 멍에가 저울처럼 오르내린다
  shamblerOf(['shamblerPinned', 'shamblerYoke', 'shamblerShackle'], {
    ...{ stride: 0.94, gait: { ...STEP, stance: 0.58, lift: 0.12 }, drag: 0.6, sway: 0.19 },
    ...{ shift: 0.06, bob: 0.02, pitch: 0.02, twist: 0.08, reach: 0.35, loll: 0.06, tic: 7.1 },
  }),
]
export const shambler = shamblers[0]
