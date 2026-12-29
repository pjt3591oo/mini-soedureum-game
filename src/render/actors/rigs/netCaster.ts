// 그물꾼(02의 9.8절, 04의 10.7절). 젖은 두건을 쓴 굽은 어부가 왼어깨에 그물을 메고 오른손에 투망을 늘어뜨렸다. 위에서는 한쪽으로
// 쏠린 등과 뒤로 끌리는 자락이다. 두 손으로 그물을 감아 온몸을 비틀었다가 던진다. 던진 동안 등의 그물이 짧고, 거두며 다시 는다.
import { NET_FLIGHT_TICKS } from '../../../data/regionFoes.ts'
import {
  type Act,
  ANKLE,
  breath,
  clamp01,
  type Gait,
  POSE_AT,
  type Pose,
  sampleTrack,
  smooth,
  step,
  TAU,
  track,
} from '../motion.ts'
import { BONE_INDEX, BONE_STRIDE, type Frame3, pose, writeTurn } from '../skeleton.ts'
import { isMoving, joints, reel } from './region.ts'
import { attackOf, part, type RigPart, SWELL, type Visual } from './visual.ts'

/** 손의 그물이 늘어난 길이, 두 손으로 쥔 정도, 등의 그물이 줄어든 길이를 적는 칸 */
export const NET = { long: POSE_AT.tool + 1, both: POSE_AT.tool + 2, back: POSE_AT.chain } as const
/** 그물의 꼭대기가 가운데보다 높은 만큼(m). build/wildFoesMesh.ts의 `netSpread` */
const APEX = 0.3

const FRAME: Frame3 = {
  hipHalf: 0.12,
  thigh: 0.48,
  shin: 0.48,
  spineAt: 0.08,
  chestAt: 0.14,
  neck: [0.07, 0.5],
  shoulder: [0, 0.38, 0.23],
  upperArm: 0.4,
  lowerArm: 0.42,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle(p, bones) {
    const { chest, handR, handL, tool, tail } = BONE_INDEX
    const [c, r, l, t, n] = [chest, handR, handL, tool, tail].map((bone) => bone * BONE_STRIDE)
    // 투망은 쥔 손 밑으로 처진다. 두 손이면 그 가운데다
    const share = 0.5 * p[NET.both]
    writeTurn(bones, p[POSE_AT.tool + 3], p[POSE_AT.hang], p[POSE_AT.hang + 1], t)
    const drop = APEX * (1 + p[NET.long])
    for (let k = 0; k < 3; k++) {
      const grip = bones[r + 9 + k] + (bones[l + 9 + k] - bones[r + 9 + k]) * share
      bones[t + 9 + k] = grip - drop * bones[t + 3 + k]
    }
    // 등의 그물은 왼어깨 뒤에 걸려 제 무게로 처진다
    const turn = p[POSE_AT.hips + 3] + p[POSE_AT.spine] + p[POSE_AT.chest]
    writeTurn(bones, turn, 0.14 + 0.6 * p[POSE_AT.drape], 0.1 + 0.6 * p[POSE_AT.drape + 1], n)
    for (let k = 0; k < 3; k++) {
      bones[n + 9 + k] =
        bones[c + 9 + k] - 0.2 * bones[c + k] + 0.42 * bones[c + 3 + k] - 0.13 * bones[c + 6 + k]
    }
  },
}
const PARTS: RigPart[] = [
  part('casterBody', 'chest', 'none', true),
  part('casterHood', 'head', 'none', true),
  part('netRoll', 'chest', 'none', true),
  part('netTrail', 'tail', 'none', true, { stretch: NET.back }),
  part('netSpread', 'tool', 'none', true, { swells: true, stretch: NET.long }),
  ...joints({
    kind: 'rag',
    fist: 1.05,
    arm: [
      [1, 0.4],
      [0.92, 0.42],
    ],
    leg: [
      [1.05, 0.48],
      [0.95, 0.48],
    ],
    foot: 1,
  }),
]
const STAND = pose(null, {
  hips: [-0.04, 0.95, 0, 0.12, 0.24, -0.06],
  spine: [0, 0.14, 0],
  chest: [0.1, 0.22, -0.1],
  head: [-0.16, -0.42, 0.12],
  handR: [0.26, 0.86, 0.4],
  elbowR: [-0.6, -0.1, 0.8],
  handL: [0.36, 1.2, -0.16],
  elbowL: [-0.2, -0.7, -0.8],
  footR: [-0.12, ANKLE, 0.19, 0.4],
  footL: [0.14, ANKLE, -0.17, -0.25],
  tool: [-0.82, 0.2, 0, 0, 0, 0],
})
/** 두 손으로 그물을 끌어 모은다 */
const GATHER = pose(STAND, {
  hips: [0.0, 0.9, 0, -0.3, 0.3, 0],
  chest: [-0.4, 0.24, 0],
  handR: [0.5, 1.06, 0.06],
  handL: [0.5, 1.24, -0.2],
  elbowL: [-0.3, 0.2, -0.9],
  tool: [-0.7, 0.5, 1, 0, 0, 0],
  chain: [-0.12, 0, 0, 0, 0],
})
/** 오른쪽 뒤로 끝까지 비틀었다. 그물이 몸 뒤에 매달린다 */
const TWIST = pose(STAND, {
  hips: [-0.14, 0.82, 0.04, 0.9, 0.16, 0.1],
  spine: [0.35, 0.08, 0],
  chest: [0.6, 0.14, 0.1],
  head: [-1.35, -0.2, 0],
  handR: [-0.56, 1.02, 0.44],
  elbowR: [-0.4, 0.4, 0.8],
  handL: [-0.3, 1.0, 0.5],
  elbowL: [0.7, 0.1, 0.5],
  footR: [-0.36, ANKLE, 0.3, 1.1],
  footL: [0.34, ANKLE, -0.2, 0.2],
  tool: [-0.6, 0.35, 1, 0, 0, 0],
  hang: [0.5, -0.2],
  chain: [-0.35, 0, 0, 0, 0],
})
const HURL = pose(STAND, {
  hips: [0.24, 0.92, -0.03, -0.35, 0.3, -0.08],
  spine: [-0.2, 0.1, 0],
  chest: [-0.4, 0.1, 0],
  head: [0.7, -0.4, 0],
  handR: [0.86, 1.52, 0.1],
  elbowR: [0, -0.5, 0.9],
  handL: [0.72, 1.46, -0.42],
  elbowL: [0, -0.5, -0.9],
  footR: [-0.34, ANKLE + 0.05, 0.22, 0.4],
  footL: [0.44, ANKLE, -0.2, -0.1],
  toe: [0.5, 0],
  tool: [-0.35, 0.0, 1, 0, 0, 0],
  hang: [-1, 0],
  chain: [-0.55, 0, 0, 0, 0],
})
/** 던진 팔이 몸을 끌고 지나갔다 */
const FOLLOW = pose(HURL, {
  hips: [0.32, 0.8, -0.05, -0.85, 0.46, -0.12],
  chest: [-0.6, 0.3, -0.1],
  head: [1.1, -0.5, 0],
  handR: [0.66, 0.84, -0.5],
  elbowR: [0.4, 0.2, 0.9],
  handL: [0.0, 0.92, -0.72],
  elbowL: [-0.8, 0.4, -0.3],
})
/** 어깨의 그물을 한 움큼 끌어내린다 */
const HAUL = pose(STAND, {
  hips: [-0.1, 0.9, 0, -0.2, 0.1, -0.14],
  chest: [-0.35, 0.05, -0.16],
  head: [-0.3, -0.2, 0.2],
  handR: [0.2, 1.62, -0.22],
  elbowR: [0.5, 0.1, 0.8],
  handL: [0.16, 1.42, -0.42],
  chain: [-0.3, 0, 0, 0, 0],
})
const STAGGER = pose(STAND, {
  hips: [-0.2, 0.92, 0, 0.35, -0.24, -0.2],
  chest: [0.35, -0.3, -0.2],
  head: [0.3, 0.3, 0.3],
  handR: [0.2, 1.36, 0.66],
  handL: [0.3, 1.5, -0.46],
  footR: [-0.42, ANKLE, 0.22, 0.4],
  hang: [-0.6, 0.4],
})
/** 54틱 예고 가운데 그물이 손을 떠나는 때 */
const RELEASE = (54 - NET_FLIGHT_TICKS) / 54
const CAST = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.14, pose: GATHER, ease: 'soft' },
    { at: 0.32, pose: TWIST, ease: 'soft' },
    { at: RELEASE - 0.09, pose: TWIST, ease: 'even' },
    { at: RELEASE, pose: HURL, ease: 'in' },
    { at: 0.68, pose: FOLLOW, ease: 'out' },
    { at: 1.5, pose: FOLLOW, ease: 'even' },
    { at: 2.35, pose: HAUL, ease: 'soft' },
    { at: 2.55, pose: HAUL, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const GAIT: Gait = { stance: 0.62, lift: 0.12, drag: 1, mid: -0.02 }
/** 끄는 왼발 */
const DRAGGED: Gait = { ...GAIT, lift: 0.05 }

export const netCaster: Visual = {
  height: 2,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.25,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      const { windup, strike, recover } = attack.stages
      sampleTrack(CAST, attack.tick, attack.stages, 1, out)
      if (attack.tick < windup - NET_FLIGHT_TICKS) return
      const back = clamp01((attack.tick - windup - strike - 0.45 * recover) / (0.55 * recover))
      out[SWELL] = -0.999 + 0.18 * smooth(back)
      out[NET.long] = -0.999 + 1.2 * smooth(back)
      out[NET.back] = -0.55 * (1 - smooth(back))
      return
    }
    if (reel(act, STAGGER, STAND, out)) return
    out.set(STAND)
    const { clock } = act
    if (!isMoving(act)) {
      out[POSE_AT.hips + 5] += 0.03 * breath(clock, 4.3)
      out[POSE_AT.chest + 1] += 0.035 * breath(clock, 2.6)
      // 이따금 처지는 그물을 어깨로 추어올린다
      const heave = Math.max(breath(clock, 5.9), 0) ** 12
      out[POSE_AT.chest + 2] += 0.2 * heave
      out[POSE_AT.hips + 1] += 0.04 * heave
      out[POSE_AT.handL + 1] += 0.14 * heave
      out[POSE_AT.drape] -= 0.3 * heave
      out[POSE_AT.hang] += 0.06 * breath(clock, 3.1)
      return
    }
    // 왼발을 끌며 그물의 무게 쪽으로 기운다. 가슴과 머리는 한 박자씩 늦다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] += 0.035 * Math.cos(2 * turn) - 0.03
    out[POSE_AT.hips + 2] += 0.035 * Math.sin(turn)
    out[POSE_AT.hips + 3] += 0.12 * Math.cos(turn)
    out[POSE_AT.hips + 5] += 0.07 * Math.sin(turn)
    out[POSE_AT.chest] -= 0.2 * Math.cos(turn - 0.5)
    out[POSE_AT.chest + 2] -= 0.08 * Math.sin(turn - 0.6)
    out[POSE_AT.head] += 0.1 * Math.cos(turn - 1)
    out[POSE_AT.head + 1] += 0.06 * Math.cos(2 * turn - 0.9)
    out[POSE_AT.handR] -= 0.17 * Math.cos(turn)
    out[POSE_AT.handL] += 0.06 * Math.cos(turn)
    out[POSE_AT.hang] += 0.22 * Math.cos(turn - 0.8)
    out[POSE_AT.drape] += 0.2 + 0.12 * Math.cos(2 * turn - 1)
    out[POSE_AT.drape + 1] += 0.16 * Math.sin(turn - 0.9)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, DRAGGED, ANKLE)
  },
}
