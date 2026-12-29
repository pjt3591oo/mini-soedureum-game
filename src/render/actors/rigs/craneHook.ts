// 기중쇠(02의 9.8절, 04의 10.7절). 끊긴 사슬에 매달린 듯 허공에 뜬 무거운 갈고리다. 팔다리가 없다. 몸이 추처럼 흔들리면 갈고리는
// 그보다 늦게 흔들린다. 오르내린 만큼 도르래 바퀴가 돈다. 떨어지기 전에 높이 감아 올려 멈췄다가 땅에 박힌다. 뜬 높이(`aloft`)는 규칙이 준다. 여기서는 그 위에 얹는 몸짓만 한다.
import {
  type Act,
  breath,
  mixPose,
  POSE_AT,
  type Pose,
  sampleTrack,
  smooth,
  TAU,
  track,
} from '../motion.ts'
import { attach, BONE_INDEX, type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, LIMBLESS, reel } from './region.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

/** 1 m 오르내릴 때 바퀴가 도는 각. 바퀴의 반지름이 0.4 m다 */
const WINDING = 2.5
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
    const { chest, head, tail, drape, tool } = BONE_INDEX
    attach(bones, chest, tool, 0, 0, 0, 0, WINDING * p[POSE_AT.hips + 1], 0)
    attach(bones, chest, drape, 0, -0.3, 0, 0, p[POSE_AT.drape], p[POSE_AT.drape + 1])
    attach(bones, head, tail, 0, 0.88, 0, 0, p[POSE_AT.hang], p[POSE_AT.hang + 1])
  },
}
const PARTS: RigPart[] = [
  part('craneBlock', 'chest', 'none', true),
  part('craneWheel', 'tool', 'none', true),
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
  drape: [0.34, 0],
  hang: [-0.2, 0],
})
/** 감아 올리기 앞에 한 번 처진다 */
const SAG = pose(FLOAT, {
  hips: [0.04, 1.62, 0, 0, 0.12, 0],
  drape: [-0.2, 0],
  hang: [-1.1, 0.1],
})
/** 땅에 박혔다. 굽이가 반쯤 묻힌다 */
const SUNKEN = pose(FLOAT, {
  hips: [0, 1.06, 0, 0, 0.22, 0.08],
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
    { at: 0.16, pose: SAG, ease: 'soft' },
    { at: 0.58, pose: HOIST, ease: 'soft' },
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
        out[POSE_AT.hips + 5] += 0.12 * ring * Math.sin(0.62 * after)
      } else out[POSE_AT.hips + 3] += 0.05 * Math.sin(0.9 * attack.tick)
      return
    }
    if (reel(act, STAGGER, FLOAT, out)) {
      out[HEAT] = 0.7
      return
    }
    mixPose(FLOAT, HOIST, act.aloft, out)
    out[HEAT] = 0.4 + 0.06 * breath(clock, 2.4)
    // 매단 자리가 높아 몸이 원을 그리며 흔들리고, 갈고리는 그 밑에서 사분의 일 바퀴 늦게 흔들린다
    const swing = (TAU * clock) / 2.9
    const [a, b] = [Math.sin(swing), Math.sin(0.86 * swing + 1.1)]
    out[POSE_AT.hips] += 0.1 * a
    out[POSE_AT.hips + 1] += 0.05 * breath(clock, 3.7) + 0.02 * (a * a + b * b)
    out[POSE_AT.hips + 2] += 0.08 * b
    out[POSE_AT.hips + 3] = 0.3 * breath(clock, 7.3)
    out[POSE_AT.hips + 4] = -0.09 * a
    out[POSE_AT.hips + 5] = 0.07 * b
    out[POSE_AT.drape] = -0.2 * Math.sin(swing - 1.2)
    out[POSE_AT.drape + 1] = 0.16 * Math.sin(0.86 * swing - 0.1)
    out[POSE_AT.head + 1] = 0.12 * Math.sin(swing - 0.6)
    out[POSE_AT.hang] += 0.16 * Math.sin(swing - 1.5)
    out[POSE_AT.hang + 1] += 0.2 * Math.sin(0.86 * swing - 0.8)
    if (!isMoving(act)) return
    // 끌려갈 때는 간 만큼 앞뒤로 크게 흔든다. 앞으로 넘어간 뒤에 갈고리가 채찍처럼 따라온다
    const turn = TAU * act.phase
    const [lead, late] = [Math.sin(turn), Math.sin(turn - 1.3)]
    out[POSE_AT.hips + 1] += 0.05 * Math.cos(2 * turn)
    out[POSE_AT.hips + 4] += (0.12 + 0.12 * lead) * act.dirX
    out[POSE_AT.hips + 5] += (0.12 + 0.12 * lead) * act.dirZ
    out[POSE_AT.drape] += (0.24 - 0.34 * late) * act.dirX
    out[POSE_AT.drape + 1] += (0.2 - 0.3 * late) * act.dirZ
    out[POSE_AT.hang] -= (0.3 + 0.24 * late) * act.dirX
  },
}
