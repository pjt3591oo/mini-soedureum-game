// 기중쇠(02의 9.8절, 04의 10.7절). 끊긴 사슬에 매달린 듯 허공에 뜬 무거운 갈고리다. 팔다리가 없다. 움직이면 갈고리가 늦게 끌리고,
// 떨어지기 전에 높이 감아 올려 멈췄다가 땅에 박힌다. 뜬 높이(`aloft`)는 규칙이 준다. 여기서는 그 위에 얹는 몸짓만 한다.
import {
  type Act,
  breath,
  mixPose,
  POSE_AT,
  type Pose,
  sampleTrack,
  smooth,
  track,
} from '../motion.ts'
import { attach, BONE_INDEX, type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, LIMBLESS, reel } from './region.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.1,
  shin: 0.1,
  spineAt: 0,
  chestAt: 0,
  neck: [0, 0.32],
  shoulder: [0, 0, 0.1],
  upperArm: 0.1,
  lowerArm: 0.1,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle(p, bones) {
    // 갈고리는 뭉치 밑에서, 끊긴 사슬의 위 토막은 아래 토막 끝에서 따로 흔들린다
    const { chest, head, tail, drape } = BONE_INDEX
    attach(bones, chest, drape, 0, -0.3, 0, 0, p[POSE_AT.drape], p[POSE_AT.drape + 1])
    attach(bones, head, tail, 0, 0.88, 0, 0, p[POSE_AT.hang], p[POSE_AT.hang + 1])
  },
}
const PARTS: RigPart[] = [
  part('craneBlock', 'chest', 'none', true),
  part('craneBill', 'drape', 'none', true),
  part('craneLinks', 'head', 'none', true),
  part('craneLinks', 'tail', 'none', true, { scale: [0.86, 0.8, 0.86] }),
  // 뒤로 늘어진 짧은 토막
  part('craneLinks', 'chest', 'none', true, {
    ...{ at: [-0.34, 0.06, 0], basis: turned(0, 0, 2.7), scale: [0.8, 0.75, 0.8] },
  }),
]
const FLOAT = pose(null, {
  ...LIMBLESS,
  hips: [0, 1.78, 0, 0, 0, 0],
  hang: [-0.9, 0.2],
})
const HOIST = pose(FLOAT, {
  hips: [0, 2.3, 0, 0, -0.1, 0],
  head: [0, 0, 0],
  hang: [-0.2, 0],
})
/** 땅에 박혔다. 굽이가 반쯤 묻힌다 */
const SUNKEN = pose(FLOAT, {
  hips: [0, 1.08, 0, 0, 0.22, 0.08],
  head: [0, 0.4, 0.2],
  hang: [1.1, 0.3],
})
const TUG = pose(SUNKEN, { hips: [0, 1.16, 0, 0, -0.16, -0.1], hang: [0.6, -0.2] })
const STAGGER = pose(FLOAT, {
  hips: [-0.2, 1.66, 0, 0.6, -0.5, 0.36],
  head: [0, 0.5, 0.3],
  drape: [0.6, -0.3],
  hang: [0.8, 0.5],
})
const DROP = track(
  [
    { at: 0, pose: FLOAT, ease: 'even' },
    { at: 0.5, pose: HOIST, ease: 'soft' },
    { at: 0.86, pose: HOIST, ease: 'even' },
    { at: 1, pose: SUNKEN, ease: 'in' },
    { at: 2.1, pose: SUNKEN, ease: 'even' },
    { at: 2.4, pose: TUG, ease: 'soft' },
    { at: 3, pose: FLOAT, ease: 'soft' },
  ],
  true,
)

export const craneHook: Visual = {
  height: 2.2,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.6,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const { clock } = act
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(DROP, attack.tick, attack.stages, 0.3, out)
      const { windup } = attack.stages
      const after = attack.tick - windup
      out[HEAT] = after < 0 ? 0.45 + 0.4 * smooth(attack.tick / windup) : 0.8
      // 박힌 뒤 사슬만 한참 출렁인다
      if (after > 0) {
        const ring = Math.exp(-after / 16)
        out[POSE_AT.hang] += 0.7 * ring * Math.sin(0.55 * after)
        out[POSE_AT.head + 2] += 0.3 * ring * Math.sin(0.4 * after)
      } else out[POSE_AT.hips + 3] += 0.05 * Math.sin(0.9 * attack.tick)
      return
    }
    if (reel(act, STAGGER, FLOAT, out)) {
      out[HEAT] = 0.7
      return
    }
    mixPose(FLOAT, HOIST, act.aloft, out)
    out[HEAT] = 0.4 + 0.06 * breath(clock, 2.4)
    // 몸은 무거워 느리게 돌고 갈고리는 추처럼 흔들린다
    out[POSE_AT.hips + 1] += 0.06 * breath(clock, 3.1)
    out[POSE_AT.hips + 3] = 0.22 * breath(clock, 6.7)
    out[POSE_AT.drape] = 0.1 * breath(clock, 2.3)
    out[POSE_AT.drape + 1] = 0.08 * breath(clock, 2.9)
    out[POSE_AT.head + 1] = 0.1 * breath(clock, 2.7)
    out[POSE_AT.hang + 1] += 0.2 * breath(clock, 1.9)
    if (!isMoving(act)) return
    out[POSE_AT.hips + 4] += 0.14 * act.dirX
    out[POSE_AT.hips + 5] += 0.14 * act.dirZ
    out[POSE_AT.drape] += 0.3 * act.dirX
    out[POSE_AT.drape + 1] += 0.26 * act.dirZ
    out[POSE_AT.hang] -= 0.3 * act.dirX
  },
}
