// 서리방울(02의 9.8절, 04의 10.7절). 금 간 종이 허공에 떠서 온다. 팔다리가 없고 사슬 셋이 끌린다.
// 울리기 전에 점점 크게 흔들리고, 울리는 순간 높이 떴다 뚝 떨어져 멈춘다.
import { type Act, breath, clamp01, POSE_AT, type Pose, smooth, TAU } from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { isMoving, LIMBLESS, reel, spin } from './region.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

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
  settle: (p, bones) => spin(bones, 'drape', 'tail', 1, p[POSE_AT.hang]),
}
const PARTS: RigPart[] = [
  part('frostBell', 'chest', 'none', true),
  part('frostChain', 'tail', 'none', false, { at: [0, -0.66, 0], scale: [1.4, 1.1, 1.4] }),
  part('frostChain', 'tail', 'none', false, {
    ...{ at: [-0.16, -0.66, 0.24], basis: turned(0.6), scale: [1, 0.76, 1] },
  }),
  part('frostChain', 'tail', 'none', false, {
    ...{ at: [-0.14, -0.66, -0.24], basis: turned(-0.4), scale: [1, 0.88, 1] },
  }),
]
const FLOAT = pose(null, { ...LIMBLESS, hips: [0, 1.86, 0, 0, 0.06, 0] })
const STAGGER = pose(FLOAT, { hips: [-0.2, 1.8, 0, 0.6, -0.5, 0.4], drape: [0.5, -0.4] })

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
      out[POSE_AT.drape] = -0.7 * swing
      out[POSE_AT.hips + 1] +=
        after < 0 ? 0.42 * smooth(t) : 0.42 - 0.7 * smooth(clamp01(after / 5))
      if (after > 5) out[POSE_AT.hips + 1] += 0.28 * smooth(clamp01((after - 5) / 40))
      return
    }
    if (!isMoving(act)) {
      out[POSE_AT.hips + 4] += 0.05 * breath(clock, 3.1)
      out[POSE_AT.drape] = 0.08 * breath(clock, 2.3)
      return
    }
    // 앞으로 기울어 흐르고 사슬은 뒤로 끌린다
    out[POSE_AT.hips + 4] += 0.2 * act.dirX + 0.06 * breath(clock, 1.9)
    out[POSE_AT.hips + 5] += 0.2 * act.dirZ + 0.08 * breath(clock, 2.3)
    out[POSE_AT.drape] = 0.4 * act.dirX + 0.1 * breath(clock, 1.7)
    out[POSE_AT.drape + 1] = 0.3 * act.dirZ + 0.1 * breath(clock, 2.1)
  },
}
