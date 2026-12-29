// 숯개(02의 9.8절, 04의 10.7절). 좁고 긴 네발이다. 검은 몸의 등줄기를 따라 불씨가 비쳐 위에서는 불빛 한 줄로 읽힌다.
// 달릴 때 등이 접혔다 펴진다.
// 등뼈가 누워 있다. 뼈의 +y가 앞이고 +x가 배 쪽이다.
import {
  type Act,
  ANKLE,
  breath,
  type Gait,
  POSE_AT,
  type Pose,
  sampleTrack,
  step,
  TAU,
  track,
} from '../motion.ts'
import { attach, BONE_INDEX, type Frame3, pose } from '../skeleton.ts'
import { HEAT, heatOf, isMoving, joints, reel } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.12,
  thigh: 0.36,
  shin: 0.4,
  spineAt: 0.12,
  chestAt: 0.24,
  neck: [-0.08, 0.46],
  shoulder: [0.1, 0.26, 0.13],
  upperArm: 0.32,
  lowerArm: 0.4,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  // 도구의 pitch 칸이 턱이 벌어진 각이다
  settle(p, bones) {
    attach(bones, BONE_INDEX.head, BONE_INDEX.tool, 0.085, 0.13, 0, 0, p[POSE_AT.tool + 4], 0)
  },
}
const PARTS: RigPart[] = [
  part('houndRear', 'hips', 'none', true),
  part('houndFore', 'chest', 'none', true),
  part('houndHead', 'head', 'none', true),
  part('houndJaw', 'tool', 'none', true),
  part('houndTail', 'drape', 'none'),
  ...joints({
    kind: 'beast',
    arm: [
      [1.05, 0.32],
      [0.7, 0.4],
    ],
    leg: [
      [1.3, 0.36],
      [0.72, 0.4],
    ],
  }),
]
const PAW = 0.03
/** 이보다 빠르면 달린다(m/s) */
const GALLOP = 2.6
const PROWL = pose(null, {
  hips: [-0.42, 0.64, 0, 0, 1.6, 0],
  spine: [0, -0.1, 0],
  chest: [0, 0.02, 0],
  head: [0, 0.22, 0],
  handR: [0.34, PAW, 0.16],
  elbowR: [-1, 0.2, 0.1],
  handL: [0.34, PAW, -0.16],
  elbowL: [-1, 0.2, -0.1],
  footR: [-0.56, ANKLE - 0.04, 0.17, 0.1],
  footL: [-0.56, ANKLE - 0.04, -0.17, -0.1],
  tool: [0, 0, 0, 0, 0.12, 0],
  drape: [0.1, 0],
})
/** 앞몸을 낮추고 엉덩이를 들었다. 등이 휘어 불씨 줄이 활이 된다 */
const CROUCH = pose(PROWL, {
  hips: [-0.52, 0.64, 0, 0, 1.84, 0],
  spine: [0, 0.1, 0],
  chest: [0, -0.24, 0],
  head: [0, -0.24, 0],
  handR: [0.3, PAW, 0.25],
  handL: [0.36, PAW, -0.25],
  footR: [-0.46, ANKLE, 0.22, 0.2],
  footL: [-0.56, ANKLE, -0.22, -0.2],
  tool: [0, 0, 0, 0, 0.3, 0],
  drape: [-0.5, 0],
})
const CROUCH_DEEP = pose(CROUCH, {
  hips: [-0.6, 0.6, 0, 0, 1.92, 0],
  chest: [0, -0.3, 0],
  head: [0, -0.36, 0],
  tool: [0, 0, 0, 0, 0.44, 0],
  drape: [-0.7, 0],
})
/** 온몸을 한 줄로 폈다. 턱이 벌어졌다 */
const LUNGE = pose(PROWL, {
  hips: [-0.3, 0.74, 0, 0, 1.42, 0],
  spine: [0, 0.02, 0],
  chest: [0, 0.06, 0],
  head: [0, -0.16, 0],
  handR: [0.88, 0.44, 0.14],
  handL: [0.84, 0.36, -0.14],
  footR: [-1.0, 0.4, 0.16, 0.1],
  footL: [-1.0, 0.32, -0.16, -0.1],
  tool: [0, 0, 0, 0, 0.72, 0],
  drape: [0.34, 0],
})
/** 물어 비튼다 */
const BITE = pose(PROWL, {
  hips: [-0.28, 0.6, 0, 0.1, 1.7, 0.1],
  spine: [0, 0.1, 0],
  chest: [0.1, 0.06, 0.1],
  head: [0.4, 0.36, 0.5],
  handR: [0.66, PAW, 0.24],
  handL: [0.58, PAW, -0.24],
  footR: [-0.36, ANKLE, 0.2, 0.1],
  footL: [-0.48, ANKLE, -0.2, -0.1],
  tool: [0, 0, 0, 0, 0.02, 0],
  drape: [-0.3, 0.4],
})
/** 반대로 한 번 더 턴다 */
const SHAKE = pose(BITE, {
  hips: [-0.3, 0.6, 0, -0.08, 1.68, -0.08],
  chest: [-0.12, 0.04, -0.1],
  head: [-0.4, 0.26, -0.45],
  drape: [-0.2, -0.4],
})
const STAGGER = pose(PROWL, {
  hips: [-0.56, 0.6, 0.06, 0.44, 1.3, 0.36],
  spine: [0, 0.2, 0],
  head: [0.4, -0.5, 0.4],
  handR: [0.22, 0.32, 0.34],
  footL: [-0.66, ANKLE, -0.3, -0.2],
  tool: [0, 0, 0, 0, 0.6, 0],
})
const SNAP = track(
  [
    { at: 0, pose: PROWL, ease: 'even' },
    { at: 0.46, pose: CROUCH, ease: 'soft' },
    { at: 0.84, pose: CROUCH_DEEP, ease: 'even' },
    { at: 0.95, pose: LUNGE, ease: 'out' },
    { at: 1.3, pose: LUNGE, ease: 'even' },
    { at: 1.7, pose: BITE, ease: 'in' },
    { at: 2.1, pose: SHAKE, ease: 'soft' },
    { at: 2.45, pose: BITE, ease: 'soft' },
    { at: 3, pose: PROWL, ease: 'soft' },
  ],
  true,
)
/** 달리기. 뒷다리가 앞다리 앞까지 들어왔다가 밀어낸다 */
const FORE: Gait = { stance: 0.3, lift: 0.24, drag: 1, mid: 0.3 }
const HIND: Gait = { stance: 0.3, lift: 0.2, drag: 1, mid: -0.42 }
/** 느린 걸음은 대각선의 두 발이 함께 나간다 */
const FORE_SLOW: Gait = { stance: 0.6, lift: 0.12, drag: 1, mid: 0.34 }
const HIND_SLOW: Gait = { stance: 0.6, lift: 0.1, drag: 1, mid: -0.54 }

export const charHound: Visual = {
  height: 0.95,
  frame: FRAME,
  parts: PARTS,
  cycle: (speed) => (speed > GALLOP ? 1.9 : 1),
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(SNAP, attack.tick, attack.stages, 0.5, out)
      const { windup } = attack.stages
      out[HEAT] = 0.7 + 0.3 * Math.min(attack.tick / windup, 1)
      if (attack.tick < 0.83 * windup) out[POSE_AT.hips + 5] += 0.03 * Math.sin(attack.tick * 1.7)
      return
    }
    if (reel(act, STAGGER, PROWL, out)) {
      out[HEAT] = 0.7
      return
    }
    out.set(PROWL)
    out[HEAT] = 0.74 + 0.08 * breath(act.clock, 1.3)
    const { clock } = act
    const turn = TAU * act.phase
    if (!isMoving(act)) {
      // 옆구리가 빠르게 들썩이고, 이따금 코를 땅에 대고 턱을 딱인다
      const sniff = Math.max(breath(clock, 5.3), 0) ** 4
      out[POSE_AT.spine + 1] += 0.03 * breath(clock, 0.8)
      out[POSE_AT.chest + 1] += 0.03 * breath(clock, 0.8) + 0.1 * sniff
      out[POSE_AT.head + 1] += 0.4 * sniff
      out[POSE_AT.head] += 0.45 * breath(clock, 3.7) ** 3
      out[POSE_AT.tool + 4] += 0.08 * breath(clock, 0.8) + 0.12 * sniff * breath(clock, 0.31)
      out[POSE_AT.drape + 1] += 0.3 * breath(clock, 1.1)
      return
    }
    if (act.speed <= GALLOP) {
      // 어깨를 번갈아 떨구며 살금살금 걷는다
      out[POSE_AT.hips + 1] += 0.015 * Math.cos(2 * turn)
      out[POSE_AT.hips + 5] += 0.05 * Math.sin(turn)
      out[POSE_AT.hips + 3] += 0.05 * Math.cos(turn)
      out[POSE_AT.chest + 2] -= 0.1 * Math.sin(turn - 0.4)
      out[POSE_AT.head + 1] += 0.06 * Math.cos(2 * turn - 0.8) - 0.1
      out[POSE_AT.drape + 1] += 0.25 * Math.sin(turn - 1)
      step(out, POSE_AT.handR, act, 0, FORE_SLOW, PAW)
      step(out, POSE_AT.handL, act, 0.5, FORE_SLOW, PAW)
      step(out, POSE_AT.footR, act, 0.5, HIND_SLOW, ANKLE - 0.04)
      step(out, POSE_AT.footL, act, 0, HIND_SLOW, ANKLE - 0.04)
      return
    }
    // 질주. 앞발이 딛는 동안 등이 둥글게 접히며 뒷다리가 딸려 들어오고, 뒷발이 미는 동안 온몸이 길게 펴진다
    const fold = Math.sin(turn - 0.35)
    out[POSE_AT.hips] += 0.05 * fold
    out[POSE_AT.hips + 1] += 0.06 * Math.cos(2 * turn - 0.4) + 0.02
    out[POSE_AT.hips + 4] -= 0.34 * fold + 0.02
    out[POSE_AT.spine + 1] += 0.34 * fold + 0.05
    out[POSE_AT.chest + 1] += 0.3 * Math.sin(turn - 0.6) + 0.02
    out[POSE_AT.head + 1] -= 0.26 * Math.sin(turn - 0.9) + 0.16
    out[POSE_AT.hips + 5] += 0.05 * Math.sin(turn + 1)
    out[POSE_AT.tool + 4] += 0.16 + 0.1 * Math.sin(turn - 1.2)
    out[POSE_AT.drape] += 0.34 * Math.sin(turn - 1.6) + 0.1
    step(out, POSE_AT.handR, act, 0, FORE, PAW)
    step(out, POSE_AT.handL, act, 0.12, FORE, PAW)
    step(out, POSE_AT.footR, act, 0.46, HIND, ANKLE - 0.04)
    step(out, POSE_AT.footL, act, 0.56, HIND, ANKLE - 0.04)
  },
}
