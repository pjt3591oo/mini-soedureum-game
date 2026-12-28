// 튐쇠: 네 다리로 낮게 기는 쇠. 두 손이 앞발이고 가슴이 앞몸통이다(04의 10.1절, 12.3절)
import {
  type Act,
  ANKLE,
  breath,
  type Gait,
  sampleTrack,
  smooth,
  step,
  TAU,
  track,
} from '../motion.ts'
import { type Frame3, mixPose, POSE_AT, type Pose, pose } from '../skeleton.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

/** 등뼈가 누워 있다. 뼈의 +y가 앞이고 +x가 배 쪽이다 */
const FRAME: Frame3 = {
  hipHalf: 0.27,
  thigh: 0.4,
  shin: 0.41,
  spineAt: 0.1,
  chestAt: 0.36,
  neck: [-0.02, 0.4],
  shoulder: [0.02, 0.16, 0.2],
  upperArm: 0.42,
  lowerArm: 0.44,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
const PARTS: RigPart[] = [
  part('lungerRear', 'hips', 'lower'),
  part('lungerFore', 'chest', 'upper', true),
  part('lungerHead', 'head', 'upper', true),
  ...(['R', 'L'] as const).flatMap((side) => [
    part('upperArm', `upperArm${side}`, 'upper', true, { scale: [1.1, 1.4, 1.1] }),
    part('lowerArm', `lowerArm${side}`, 'upper', true, { scale: [1.05, 1.6, 1.05] }),
    part('thigh', `thigh${side}`, 'lower', false, { scale: [1.15, 0.95, 1.15] }),
    part('shin', `shin${side}`, 'lower', false, { scale: [0.9, 0.976, 0.9] }),
  ]),
  // 등에 비스듬히 박힌 주물 판 셋. 뒤로 갈수록 높다
  part('lungerPlate', 'chest', 'upper', true, { at: [-0.13, 0.14, 0], scale: [0.72, 0.8, 0.78] }),
  part('lungerPlate', 'spine', 'upper', true, {
    at: [-0.15, 0.1, 0.03],
    scale: [0.95, 0.95, 0.95],
  }),
  part('lungerPlate', 'hips', 'upper', true, { at: [-0.13, -0.1, -0.02], scale: [1, 0.9, 0.8] }),
  part('lungerTail', 'drape', 'lower'),
]

/** 앞발 끝의 높이 */
const PAW = 0.05
const CRAWL = pose(null, {
  hips: [-0.42, 0.68, 0, 0, 1.4, 0],
  spine: [0, 0.03, 0],
  chest: [0, 0.06, 0],
  head: [0, -0.1, 0],
  handR: [0.5, PAW, 0.38],
  elbowR: [-0.5, 1, 0.7],
  handL: [0.5, PAW, -0.38],
  elbowL: [-0.5, 1, -0.7],
  footR: [-0.52, ANKLE, 0.5, 0.95],
  footL: [-0.52, ANKLE, -0.5, -0.95],
  drape: [0.1, 0],
})
/** 발톱: 앞몸을 세우고 오른 앞다리를 옆으로 치켜들었다 */
const CLAW_LOAD = pose(CRAWL, {
  hips: [-0.46, 0.6, 0, 0.22, 1.06, 0],
  chest: [0.2, -0.08, 0.1],
  head: [-0.24, 0.26, 0],
  handR: [0.12, 1.26, 0.72],
  elbowR: [-0.5, 0.4, 1],
  handL: [0.46, PAW, -0.34],
  drape: [-0.15, 0.2],
})
const CLAW_HIT = pose(CRAWL, {
  hips: [-0.3, 0.62, 0, -0.18, 1.36, -0.1],
  chest: [-0.24, 0.06, -0.12],
  head: [0.24, -0.05, 0],
  handR: [0.92, 0.42, 0.02],
  elbowR: [0, 0.8, 1],
  handL: [0.42, PAW, -0.42],
  drape: [0.3, -0.3],
})
const CLAW_FOLLOW = pose(CLAW_HIT, {
  handR: [0.66, 0.1, -0.3],
  hips: [-0.28, 0.6, -0.02, -0.3, 1.44, -0.14],
})
/** 돌진의 준비: 뒷다리를 접어 등을 세우고 머리를 땅에 댔다 */
const COIL = pose(CRAWL, {
  hips: [-0.6, 0.6, 0, 0, 1.72, 0],
  spine: [0, 0.08, 0],
  chest: [0, 0.06, 0],
  head: [0, 0.18, 0],
  handR: [0.3, PAW, 0.44],
  handL: [0.3, PAW, -0.44],
  footR: [-0.5, ANKLE, 0.46, 0.7],
  footL: [-0.5, ANKLE, -0.46, -0.7],
  drape: [-0.55, 0],
})
const COIL_DEEP = pose(COIL, {
  hips: [-0.72, 0.5, 0, 0, 1.68, 0],
  handR: [0.22, PAW, 0.46],
  handL: [0.22, PAW, -0.46],
  drape: [-0.8, 0],
})
/** 몸을 곧게 뻗어 날아간다. 앞이 뾰족한 화살촉이다 */
const LEAP = pose(CRAWL, {
  hips: [-0.34, 0.74, 0, 0, 1.52, 0],
  spine: [0, 0.02, 0],
  chest: [0, 0, 0],
  head: [0, -0.02, 0],
  handR: [0.98, 0.5, 0.22],
  elbowR: [0, 1, 0.6],
  handL: [0.98, 0.5, -0.22],
  elbowL: [0, 1, -0.6],
  footR: [-1.02, 0.44, 0.3, 0.5],
  footL: [-1.02, 0.44, -0.3, -0.5],
  drape: [0.12, 0],
})
/** 앞발로 버티며 미끄러져 선다 */
const SKID = pose(CRAWL, {
  hips: [-0.32, 0.74, 0, 0, 1.78, 0],
  chest: [0, 0.02, 0],
  head: [0, -0.3, 0],
  handR: [0.74, PAW, 0.46],
  handL: [0.74, PAW, -0.46],
  footR: [-0.34, ANKLE, 0.52, 0.9],
  footL: [-0.4, ANKLE, -0.5, -0.9],
  drape: [-0.4, 0],
})
/** 빗나가 앞발이 박혔다. 낮게 주저앉아 헐떡인다 */
const SPENT = pose(CRAWL, {
  hips: [-0.42, 0.46, 0.02, 0, 1.46, 0.08],
  chest: [0, 0.14, 0],
  head: [0, 0.16, 0.1],
  handR: [0.56, PAW, 0.48],
  handL: [0.52, PAW, -0.48],
  drape: [0.36, 0],
})
const STAGGER = pose(CRAWL, {
  hips: [-0.56, 0.6, 0.04, 0.3, 1.02, 0.2],
  chest: [0.24, -0.2, 0.18],
  head: [0.3, -0.35, 0.2],
  handR: [0.3, 0.5, 0.62],
  handL: [0.36, 0.16, -0.5],
  footR: [-0.66, ANKLE, 0.52, 0.9],
  drape: [-0.3, 0.3],
})

const CLAW = track(
  [
    { at: 0, pose: CRAWL, ease: 'even' },
    { at: 0.6, pose: CLAW_LOAD, ease: 'out' },
    { at: 0.82, pose: CLAW_LOAD, ease: 'even' },
    { at: 1, pose: CLAW_HIT, ease: 'in' },
    { at: 1.8, pose: CLAW_FOLLOW, ease: 'out' },
    { at: 3, pose: CRAWL, ease: 'soft' },
  ],
  true,
)
const DASH = track(
  [
    { at: 0, pose: CRAWL, ease: 'even' },
    { at: 0.55, pose: COIL, ease: 'soft' },
    // 예고가 끝나기 7틱 전(0.81)에 발이 떨어지고, 돌진 앞쪽 5틱(1.4)에 멈춘다
    { at: 0.79, pose: COIL_DEEP, ease: 'soft' },
    { at: 0.88, pose: LEAP, ease: 'in' },
    { at: 1.36, pose: LEAP, ease: 'even' },
    { at: 1.75, pose: SKID, ease: 'soft' },
    { at: 2.15, pose: SPENT, ease: 'soft' },
    { at: 2.72, pose: SPENT, ease: 'even' },
    { at: 3, pose: CRAWL, ease: 'soft' },
  ],
  true,
)

const GAIT: Gait = { stance: 0.4, lift: 0.16, drag: 1, mid: 0 }
const FORE: Gait = { ...GAIT, mid: 0.52 }
const HIND: Gait = { ...GAIT, mid: -0.44 }

export const lunger: Visual = {
  height: 1.3,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.35,
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks } = act
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(
        attack.id === 'attack.lungerDash' ? DASH : CLAW,
        attack.tick,
        attack.stages,
        0.7,
        out,
      )
      if (attack.tick > attack.stages.windup + attack.stages.strike) {
        out[POSE_AT.chest + 1] += 0.05 * breath(act.clock, 0.7)
      }
      return
    }
    if (motion === 'stagger') {
      mixPose(STAGGER, CRAWL, 0.85 * smooth(ticks > 0 ? Math.min(tick / ticks, 1) : 0), out)
      return
    }
    out.set(CRAWL)
    if (motion !== 'walk') {
      out[POSE_AT.chest + 1] += 0.03 * breath(act.clock, 1.7)
      out[POSE_AT.head] += 0.3 * breath(act.clock, 4.1) ** 3
      out[POSE_AT.drape + 1] += 0.16 * breath(act.clock, 2.9)
      out[POSE_AT.hips + 1] += 0.014 * breath(act.clock, 2.3)
      return
    }
    // 마주 보는 두 발이 함께 나간다. 등이 앞뒤로 물결치고 꼬리는 반대로 쓸린다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.03 * Math.cos(2 * turn) - 0.05
    out[POSE_AT.hips + 4] += 0.05 * Math.sin(2 * turn)
    out[POSE_AT.hips + 3] += 0.1 * Math.sin(turn)
    out[POSE_AT.chest] -= 0.2 * Math.sin(turn - 0.5)
    out[POSE_AT.chest + 1] -= 0.07 * Math.sin(2 * turn - 0.6)
    out[POSE_AT.head] += 0.14 * Math.sin(turn - 0.9)
    out[POSE_AT.drape + 1] += 0.24 * Math.sin(turn - 1.6)
    step(out, POSE_AT.handR, act, 0.5, FORE, PAW)
    step(out, POSE_AT.handL, act, 0, FORE, PAW)
    step(out, POSE_AT.footR, act, 0, HIND, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, HIND, ANKLE)
  },
}
