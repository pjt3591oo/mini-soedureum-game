// 바람연(02의 9.8절, 04의 10.7절). 납작한 세모 날개가 가슴 높이에 떠서 돈다. 위에서는 흰 세모 하나다.
// 덮치기 전에 높이 솟아 코를 숙이고, 스치는 동안 낮게 깔려 날개를 뒤로 접는다.
import { type Act, breath, POSE_AT, type Pose, sampleTrack, track } from '../motion.ts'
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
  // hang의 앞 칸이 두 날개를 치켜든 각이다
  settle(p, bones) {
    spin(bones, 'chest', 'hang', 0, -p[POSE_AT.hang])
    spin(bones, 'chest', 'tail', 0, p[POSE_AT.hang])
  },
}
const PARTS: RigPart[] = [
  part('kiteSpine', 'chest', 'none', true),
  part('kiteWing', 'hang', 'none', true),
  part('kiteWing', 'tail', 'none', true, { basis: turned(0, 0, Math.PI) }),
  part('kiteTail', 'drape', 'none', false, { at: [-0.5, 0, 0] }),
]
const GLIDE = pose(null, {
  ...LIMBLESS,
  hips: [0, 1.35, 0, 0, 0.06, 0],
  drape: [-0.24, 0],
  hang: [0.2, 0],
})
const CLIMB = pose(GLIDE, { hips: [-0.5, 2.2, 0, 0, -0.5, 0], drape: [-0.9, 0], hang: [0.55, 0] })
const AIM = pose(GLIDE, { hips: [-0.6, 2.3, 0, 0, 0.5, 0], drape: [0.3, 0], hang: [0.4, 0] })
const SWOOP = pose(GLIDE, { hips: [0, 0.8, 0, 0, 0.04, 0.35], drape: [0.02, 0], hang: [-0.06, 0] })
const PULL = pose(GLIDE, { hips: [0, 1.1, 0, 0, -0.5, -0.3], drape: [-0.4, 0], hang: [0.4, 0] })
const STAGGER = pose(GLIDE, {
  hips: [-0.3, 1.2, 0, 0.8, -0.4, 0.9],
  drape: [-0.8, 0.5],
  hang: [0.7, 0],
})
const DIVE = track(
  [
    { at: 0, pose: GLIDE, ease: 'even' },
    { at: 0.45, pose: CLIMB, ease: 'out' },
    { at: 0.7, pose: AIM, ease: 'soft' },
    { at: 0.84, pose: AIM, ease: 'even' },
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
    out[POSE_AT.hips + 1] += 0.1 * breath(clock, 1.9)
    out[POSE_AT.hang] += 0.14 * breath(clock, 0.8)
    out[POSE_AT.drape + 1] = 0.25 * breath(clock, 1.3)
    if (!isMoving(act)) {
      out[POSE_AT.hips + 5] += 0.12 * breath(clock, 2.6)
      return
    }
    // 나아가는 쪽으로 날개를 기울인다
    out[POSE_AT.hips + 4] += 0.14 * act.dirX
    out[POSE_AT.hips + 5] += 0.5 * act.dirZ
    out[POSE_AT.drape] += 0.1
  },
}
