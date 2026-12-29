// 서리방울(02의 9.8절, 04의 10.7절). 금 간 종이 허공에 떠서 온다. 팔다리가 없고 사슬 셋이 끌린다.
// 울리기 전에 점점 크게 흔들리고, 울리는 순간 높이 떴다 뚝 떨어져 멈춘다.
import { type Act, breath, clamp01, POSE_AT, type Pose, smooth, TAU } from '../motion.ts'
import { BONE_INDEX, BONE_STRIDE, type Frame3, pose } from '../skeleton.ts'
import { isMoving, LIMBLESS, reel, spin } from './region.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

/** 사슬이 매인 자리(종의 앞뒤와 옆, m) */
const RINGS = [
  ['tail', 0, 0],
  ['footR', -0.16, 0.24],
  ['footL', -0.14, -0.24],
] as const
const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.1,
  shin: 0.1,
  spineAt: 0,
  chestAt: 0,
  neck: [0, 0],
  shoulder: [0, 0, 0.1],
  upperArm: 0.1,
  lowerArm: 0.1,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  // 사슬 셋은 종 안쪽의 제 고리에 매여 저마다 다른 박자로 끌린다. 가운데 것은 종의 추라 가장 늦다
  settle(p, bones) {
    spin(bones, 'drape', 'tail', 1, p[POSE_AT.hang])
    spin(bones, 'tail', 'footR', 0, p[POSE_AT.tool + 4])
    spin(bones, 'tail', 'footL', 0, p[POSE_AT.tool + 5])
    const chest = BONE_INDEX.chest * BONE_STRIDE
    for (const [bone, x, z] of RINGS) {
      const o = BONE_INDEX[bone] * BONE_STRIDE + 9
      for (let k = 0; k < 3; k++) {
        bones[o + k] =
          bones[chest + 9 + k] +
          bones[chest + k] * x -
          bones[chest + 3 + k] * 0.66 +
          bones[chest + 6 + k] * z
      }
    }
  },
}
const PARTS: RigPart[] = [
  part('frostBell', 'chest', 'none', true),
  part('frostChain', 'tail', 'none', false, { scale: [1.4, 1.1, 1.4] }),
  part('frostChain', 'footR', 'none', false, {
    ...{ basis: turned(0.6), scale: [1, 0.76, 1] },
  }),
  part('frostChain', 'footL', 'none', false, {
    ...{ basis: turned(-0.4), scale: [1, 0.88, 1] },
  }),
]
const FLOAT = pose(null, { ...LIMBLESS, hips: [0, 1.86, 0, 0, 0.06, 0] })
const STAGGER = pose(FLOAT, {
  hips: [-0.26, 1.76, 0, 0.7, -0.62, 0.5],
  drape: [0.6, -0.5],
  tool: [0, 0, 0, 0, 0.3, -0.3],
})

export const frostBell: Visual = {
  height: 1.95,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.6,
  pose(act: Act, out: Pose) {
    const { clock } = act
    const attack = attackOf(act)
    if (reel(act, STAGGER, FLOAT, out)) return
    out.set(FLOAT)
    out[POSE_AT.hips + 1] += 0.08 * breath(clock, 2.7)
    out[POSE_AT.hips + 3] = 0.3 * breath(clock, 7.3)
    out[POSE_AT.hang] = 0.4 * breath(clock, 5.1)
    out[POSE_AT.tool + 4] = 0.14 * breath(clock, 1.7)
    out[POSE_AT.tool + 5] = 0.14 * breath(clock, 2.2)
    if (attack) {
      const { windup, strike, recover } = attack.stages
      const t = clamp01(attack.tick / windup)
      const after = attack.tick - windup
      // 흔들림이 자라다가 울리는 순간 가장 크게 넘어간다
      const swing =
        after < 0
          ? 0.62 * t * Math.sin(TAU * 2.25 * t * t)
          : 0.62 * Math.cos((TAU * after) / 26) * Math.exp(-after / (0.5 * (strike + recover)))
      out[POSE_AT.hips + 4] = swing
      out[POSE_AT.hips + 5] += 0.25 * swing * Math.sin(0.21 * attack.tick)
      // 추는 종보다 늦게 넘어와 반대쪽 벽을 친다
      out[POSE_AT.drape] = -0.9 * swing
      out[POSE_AT.tool + 4] += 0.5 * swing
      out[POSE_AT.tool + 5] -= 0.4 * swing
      out[POSE_AT.hips + 1] +=
        after < 0 ? 0.42 * smooth(t) : 0.42 - 0.7 * smooth(clamp01(after / 5))
      if (after > 5) out[POSE_AT.hips + 1] += 0.28 * smooth(clamp01((after - 5) / 40))
      return
    }
    if (!isMoving(act)) {
      // 바람 없이도 천천히 둥글게 흔들리고, 이따금 저 혼자 움찔한다
      const shiver = Math.max(breath(clock, 5.9), 0) ** 16
      out[POSE_AT.hips + 4] += 0.07 * breath(clock, 3.1)
      out[POSE_AT.hips + 5] += 0.06 * breath(clock, 3.9) + 0.05 * shiver * Math.sin(clock * 38)
      out[POSE_AT.drape] = 0.12 * breath(clock + 0.5, 3.1)
      out[POSE_AT.drape + 1] = 0.1 * breath(clock + 0.5, 3.9)
      return
    }
    // 앞으로 기울어 흐르며 추처럼 좌우로 크게 흔들린다. 사슬은 뒤로 끌린다
    const turn = TAU * act.phase
    out[POSE_AT.hips + 1] -= 0.06 * Math.abs(Math.sin(turn))
    out[POSE_AT.hips + 4] += 0.2 * act.dirX + 0.06 * Math.cos(2 * turn)
    out[POSE_AT.hips + 5] += 0.2 * act.dirZ + 0.17 * Math.sin(turn)
    out[POSE_AT.hips + 3] += 0.14 * Math.sin(turn - 0.6)
    out[POSE_AT.drape] = 0.4 * act.dirX + 0.12 * Math.cos(2 * turn - 1)
    out[POSE_AT.drape + 1] = 0.3 * act.dirZ + 0.26 * Math.sin(turn - 1.3)
  },
}
