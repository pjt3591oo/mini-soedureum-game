// 바람연(02의 9.8절, 04의 10.7절). 해진 세모 돛이 가슴 높이에 떠서 돈다. 날개는 가운데에서 한 번 더 꺾여 끝이 늦게 따라온다.
// 덮치기 전에 높이 솟아 코를 숙이고, 스치는 동안 낮게 깔려 날개를 뒤로 접는다.
import { type Act, breath, POSE_AT, type Pose, sampleTrack, track } from '../motion.ts'
import { attach, BONE_INDEX, BONE_STRIDE, type Frame3, pose } from '../skeleton.ts'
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
  // hang의 앞 칸이 두 날개를 치켜든 각, tool의 두 칸이 바깥 날개가 더 꺾인 각과 꼬리 둘째 마디가 휜 각이다
  settle(p, bones) {
    const { chest, hang, tail, footR, footL, drape, tool } = BONE_INDEX
    const [raise, fold, curl] = [p[POSE_AT.hang], p[POSE_AT.tool + 4], p[POSE_AT.tool + 5]]
    const lift = Math.min(Math.max(raise, -0.7), 1.1)
    spin(bones, 'chest', 'hang', 0, -lift)
    spin(bones, 'chest', 'tail', 0, lift)
    attach(bones, hang, footR, 0.06, 0.02, 0.5, 0, 0, -fold)
    attach(bones, tail, footL, 0.06, 0.02, -0.5, 0, 0, fold)
    // 꼬리는 등살의 끝에 매였다
    for (let k = 0; k < 3; k++) {
      const [to, from] = [drape * BONE_STRIDE + 9 + k, chest * BONE_STRIDE]
      bones[to] = bones[from + 9 + k] - 0.54 * bones[from + k]
    }
    attach(bones, drape, tool, -0.64, 0, 0, 0.7 * curl, curl, 0)
  },
}
const PARTS: RigPart[] = [
  part('kiteSpine', 'chest', 'none', true),
  part('kiteWing', 'hang', 'none', true),
  part('kiteWingL', 'tail', 'none', true),
  part('kiteTip', 'footR', 'none', true),
  part('kiteTip', 'footL', 'none', true, { basis: turned(0, 0, Math.PI) }),
  part('kiteTail', 'drape', 'none'),
  part('kiteTail', 'tool', 'none', false, { scale: [1, 0.9, 0.8] }),
]
const GLIDE = pose(null, {
  ...LIMBLESS,
  hips: [0, 1.35, 0, 0, 0.06, 0],
  drape: [-0.24, 0],
  hang: [0.24, 0],
  tool: [0, 0, 0, 0, -0.16, -0.12],
})
/** 솟기 전에 날개를 내리눌러 푹 꺼진다 */
const PRESS = pose(GLIDE, {
  hips: [0.06, 1.12, 0, 0, 0.16, 0],
  hang: [-0.5, 0],
  tool: [0, 0, 0, 0, 0.5, 0.2],
})
const CLIMB = pose(GLIDE, {
  hips: [-0.5, 2.2, 0, 0, -0.62, 0],
  drape: [-0.9, 0],
  hang: [0.7, 0],
  tool: [0, 0, 0, 0, -0.5, -0.4],
})
const AIM = pose(GLIDE, {
  hips: [-0.6, 2.3, 0, 0, 0.5, 0],
  drape: [0.3, 0],
  hang: [0.5, 0],
  tool: [0, 0, 0, 0, 0.2, 0.3],
})
/** 코를 더 숙이고 날개를 접어 든다 */
const AIM_DEEP = pose(AIM, {
  hips: [-0.66, 2.34, 0, 0, 0.66, 0],
  hang: [0.74, 0],
  tool: [0, 0, 0, 0, 0.36, 0.4],
})
const SWOOP = pose(GLIDE, {
  hips: [0, 0.8, 0, 0, 0.04, 0.35],
  drape: [0.02, 0],
  hang: [-0.1, 0],
  tool: [0, 0, 0, 0, -0.2, 0],
})
const PULL = pose(GLIDE, {
  hips: [0, 1.14, 0, 0, -0.56, -0.36],
  drape: [-0.4, 0],
  hang: [-0.3, 0],
  tool: [0, 0, 0, 0, 0.5, -0.5],
})
const STAGGER = pose(GLIDE, {
  hips: [-0.34, 1.16, 0, 0.9, -0.5, 1.1],
  drape: [-0.8, 0.5],
  hang: [0.8, 0],
  tool: [0, 0, 0, 0, -0.7, 0.6],
})
const DIVE = track(
  [
    { at: 0, pose: GLIDE, ease: 'even' },
    { at: 0.12, pose: PRESS, ease: 'out' },
    { at: 0.46, pose: CLIMB, ease: 'out' },
    { at: 0.68, pose: AIM, ease: 'soft' },
    { at: 0.86, pose: AIM_DEEP, ease: 'even' },
    { at: 1.02, pose: SWOOP, ease: 'in' },
    { at: 1.85, pose: SWOOP, ease: 'even' },
    { at: 2.3, pose: PULL, ease: 'out' },
    { at: 3, pose: GLIDE, ease: 'soft' },
  ],
  true,
)

export const galeKite: Visual = {
  height: 1.6,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 2.4,
  pose(act: Act, out: Pose) {
    const { clock } = act
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(DIVE, attack.tick, attack.stages, 0.6, out)
      out[POSE_AT.hang] += 0.05 * Math.sin(attack.tick * 1.1)
      return
    }
    if (reel(act, STAGGER, GLIDE, out)) return
    out.set(GLIDE)
    // 두어 번 퍼덕이고 길게 미끄러진다. 끝은 반 박자, 꼬리는 한 박자 늦다
    const gust = 0.35 + 0.65 * Math.max(breath(clock, 3.1), 0)
    out[POSE_AT.hips + 1] += 0.08 * breath(clock, 1.9) - 0.05 * gust * breath(clock, 0.72)
    out[POSE_AT.hang] += 0.36 * gust * breath(clock, 0.72)
    out[POSE_AT.tool + 4] += 0.42 * gust * breath(clock - 0.17, 0.72)
    out[POSE_AT.drape] += 0.14 * breath(clock - 0.2, 0.93)
    out[POSE_AT.drape + 1] = 0.25 * breath(clock, 1.3)
    out[POSE_AT.tool + 5] += 0.4 * breath(clock - 0.45, 0.93)
    if (!isMoving(act)) {
      out[POSE_AT.hips + 5] += 0.16 * breath(clock, 2.6)
      out[POSE_AT.hips + 4] += 0.06 * breath(clock, 3.4)
      return
    }
    // 나아가는 쪽으로 날개를 기울인다
    out[POSE_AT.hips + 4] += 0.14 * act.dirX
    out[POSE_AT.hips + 5] += 0.5 * act.dirZ + 0.1 * breath(clock, 2.6)
    out[POSE_AT.drape] += 0.1
  },
}
