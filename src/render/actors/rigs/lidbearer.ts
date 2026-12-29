// 뚜껑지기: 도가니 뚜껑을 앞세우고 짧게 걷는다(04의 10.1절, 12.3절)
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
  track,
} from '../motion.ts'
import { type Frame3, mixPose, POSE_AT, type Pose, pose } from '../skeleton.ts'
import { joints } from './region.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.13,
  thigh: 0.39,
  shin: 0.38,
  spineAt: 0.08,
  chestAt: 0.14,
  neck: [0.03, 0.42],
  shoulder: [0, 0.32, 0.33],
  upperArm: 0.32,
  lowerArm: 0.3,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
const ELBOW = turned(Math.PI)
/** 머리와 어깨만 벌마다 바뀐다. 뚜껑은 예고를 읽는 것이라 늘 같다 */
const partsOf = (head: ShapeId, back: ShapeId): RigPart[] => [
  part('lidbearerHips', 'hips', 'lower'),
  part('lidbearerTorso', 'chest', 'upper', true),
  part(head, 'head', 'upper', true),
  part(back, 'chest', 'upper', true),
  ...(['R', 'L'] as const).flatMap((side) => [
    part('ironUpper', `upperArm${side}`, 'upper', true, { scale: [1, 0.32, 1] }),
    part('plateForearm', `lowerArm${side}`, 'upper', true, {
      basis: ELBOW,
      scale: [1.05, 0.76, 1.05],
    }),
  ]),
  ...joints({
    leg: [
      [1.12, 0.39],
      [1.15, 0.38],
    ],
    foot: 1.05,
    kind: 'iron',
  }),
  part('crucibleLid', 'tool'),
]

/** 땅에서 0.3 m 띄운 원판 뒤에 몸을 감췄다 */
const STAND = pose(null, {
  hips: [-0.14, 0.8, 0, 0, 0.08, 0],
  spine: [0, 0.08, 0],
  chest: [0, 0.1, 0],
  head: [0, -0.08, 0],
  handR: [0.21, 0.98, 0.17],
  elbowR: [-0.5, -0.6, 0.8],
  handL: [0.21, 0.92, -0.17],
  elbowL: [-0.5, -0.6, -0.8],
  footR: [-0.2, ANKLE, 0.21, 0.45],
  footL: [0.05, ANKLE, -0.2, -0.2],
  tool: [0.45, 0.9, 0, 0, -0.1, 0],
})
/** 준비: 몸을 뒤로 젖히고 원판을 왼쪽 위로 열어 어깨 높이까지 들었다 */
const OPEN = pose(STAND, {
  hips: [-0.2, 0.78, 0.02, -0.2, -0.06, 0],
  spine: [-0.12, -0.05, 0],
  chest: [-0.2, -0.05, 0],
  head: [0.5, 0.05, 0],
  handR: [0.2, 1.24, -0.2],
  elbowR: [0.3, -0.8, 0.8],
  handL: [0.0, 1.22, -0.46],
  footR: [-0.38, ANKLE, 0.22, 0.6],
  footL: [0.16, ANKLE, -0.22, -0.2],
  tool: [0.26, 1.24, -0.58, -0.85, -0.3, 0],
})
/** 원판을 머리 위로 세워 든 끝. 몸이 다 드러난다 */
const OPEN_HIGH = pose(OPEN, {
  hips: [-0.22, 0.82, 0.02, -0.12, -0.16, 0],
  chest: [-0.12, -0.14, 0],
  handR: [0.18, 1.62, 0.02],
  handL: [0.1, 1.6, -0.34],
  tool: [0.3, 1.68, -0.24, -0.4, -0.62, 0],
})
const SLAM = pose(STAND, {
  hips: [0.04, 0.66, 0, 0, 0.45, 0],
  spine: [0, 0.2, 0],
  chest: [0, 0.2, 0],
  head: [0, -0.3, 0],
  handR: [0.68, 0.64, 0.17],
  handL: [0.68, 0.64, -0.17],
  footR: [-0.34, ANKLE, 0.22, 0.4],
  footL: [0.3, ANKLE, -0.2, 0],
  tool: [0.86, 0.36, 0, 0, 1.15, 0],
})
const SLAM_SINK = pose(SLAM, {
  hips: [0.06, 0.6, 0, 0, 0.54, 0],
  handR: [0.72, 0.46, 0.17],
  handL: [0.72, 0.46, -0.17],
  tool: [0.98, 0.16, 0, 0, 1.45, 0],
})
/** 밀치기의 준비: 원판을 가슴에 당겨 붙이고 어깨를 돌려 눌러 담았다 */
const SHOVE_LOAD = pose(STAND, {
  hips: [-0.3, 0.72, 0.02, 0.34, 0.02, 0],
  spine: [0.14, 0.04, 0],
  chest: [0.24, 0.02, 0],
  head: [-0.6, 0, 0],
  handR: [0.02, 1.0, 0.3],
  handL: [0.1, 0.96, -0.04],
  footR: [-0.5, ANKLE, 0.22, 0.6],
  footL: [0.1, ANKLE, -0.2, -0.1],
  tool: [0.2, 0.95, 0.2, 0.62, -0.18, 0],
})
const SHOVE_HIT = pose(STAND, {
  hips: [0.16, 0.7, 0, -0.14, 0.24, 0],
  spine: [-0.06, 0.12, 0],
  chest: [-0.1, 0.12, 0],
  head: [0.24, -0.3, 0],
  handR: [0.62, 1.04, 0.17],
  handL: [0.62, 0.98, -0.17],
  footR: [-0.34, ANKLE, 0.22, 0.4],
  footL: [0.42, ANKLE, -0.18, 0],
  tool: [0.86, 0.96, -0.02, -0.08, 0.08, 0],
})
const STAGGER = pose(STAND, {
  hips: [-0.3, 0.74, 0.03, 0.3, -0.24, 0.1],
  spine: [0.1, -0.14, 0.05],
  chest: [0.2, -0.16, 0.12],
  head: [-0.1, -0.3, 0.2],
  handR: [0.1, 0.9, 0.62],
  elbowR: [-0.6, 0.2, 0.8],
  handL: [-0.02, 1.1, -0.56],
  elbowL: [-0.4, 0.2, -0.9],
  footR: [-0.56, ANKLE, 0.22, 0.6],
  footL: [0.06, ANKLE + 0.05, -0.2, -0.2],
  tool: [0.22, 0.92, -0.62, -1.05, -0.35, 0.15],
})

/** 밀친 뒤 원판의 무게에 두어 치 더 딸려 간다 */
const SHOVE_OVER = pose(SHOVE_HIT, {
  hips: [0.2, 0.66, 0, -0.24, 0.34, -0.05],
  chest: [-0.16, 0.18, 0],
  handR: [0.66, 0.88, 0.17],
  handL: [0.64, 0.8, -0.2],
  tool: [0.92, 0.78, -0.03, -0.14, 0.2, -0.08],
})
/** 밀치기에 앞서 원판을 앞으로 한 번 내민다 */
const SHOVE_FEINT = pose(STAND, {
  hips: [-0.06, 0.77, 0, -0.08, 0.16, 0],
  handR: [0.3, 0.96, 0.17],
  handL: [0.3, 0.9, -0.17],
  tool: [0.53, 0.87, 0, -0.06, 0.02, 0],
})
/** 들기에 앞서 원판째 무릎을 굽힌다 */
const SLAM_DIP = pose(STAND, {
  hips: [-0.16, 0.68, 0, 0.06, 0.2, 0],
  chest: [0, 0.18, 0],
  handR: [0.24, 0.8, 0.17],
  handL: [0.24, 0.74, -0.17],
  tool: [0.46, 0.7, 0, 0.04, 0.02, 0],
})
/** 박힌 원판을 무릎으로 뽑아 올린다 */
const SLAM_PRY = pose(SLAM_SINK, {
  hips: [-0.12, 0.66, 0, 0.1, 0.36, 0.05],
  chest: [0.08, 0.16, 0.04],
  handR: [0.56, 0.62, 0.17],
  handL: [0.6, 0.54, -0.17],
  tool: [0.8, 0.44, 0, 0, 0.95, 0.1],
})
const SHOVE = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.18, pose: SHOVE_FEINT, ease: 'soft' },
    { at: 0.64, pose: SHOVE_LOAD, ease: 'soft' },
    { at: 0.88, pose: SHOVE_LOAD, ease: 'even' },
    { at: 1, pose: SHOVE_HIT, ease: 'in' },
    { at: 1.95, pose: SHOVE_OVER, ease: 'out' },
    { at: 2.3, pose: SHOVE_OVER, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const SLAM_TRACK = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.2, pose: SLAM_DIP, ease: 'soft' },
    { at: 0.68, pose: OPEN, ease: 'soft' },
    { at: 0.91, pose: OPEN_HIGH, ease: 'soft' },
    { at: 1, pose: SLAM, ease: 'in' },
    { at: 1.6, pose: SLAM_SINK, ease: 'out' },
    { at: 2.25, pose: SLAM_SINK, ease: 'even' },
    { at: 2.62, pose: SLAM_PRY, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)

const GAIT: Gait = { stance: 0.56, lift: 0.12, drag: 1, mid: -0.04 }

/** `stomp`는 디딜 때 내려앉는 깊이, `sway`는 좌우로 실리는 각이다 */
const lidbearerOf = (
  shapes: readonly [head: ShapeId, back: ShapeId],
  { stride, stomp, sway }: { stride: number; stomp: number; sway: number },
): Visual => ({
  height: 1.8,
  frame: FRAME,
  parts: partsOf(...shapes),
  cycle: () => stride,
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock } = act
    const attack = attackOf(act)
    if (attack) {
      const keys = attack.id === 'attack.lidShove' ? SHOVE : SLAM_TRACK
      sampleTrack(keys, attack.tick, attack.stages, 1.3, out)
      return
    }
    if (motion === 'stagger') {
      const t = ticks > 0 ? Math.min(tick / ticks, 1) : 0
      mixPose(STAGGER, STAND, 0.85 * smooth(Math.max(t * 1.5 - 0.5, 0)), out)
      // 긴 경직에서는 버티는 다리가 휘청인다
      out[POSE_AT.hips + 5] += 0.06 * Math.sin(tick * 0.28) * (1 - t)
      return
    }
    out.set(STAND)
    if (motion !== 'walk') {
      out[POSE_AT.chest + 1] += 0.03 * breath(clock, 3.4)
      out[POSE_AT.tool + 1] += 0.012 * breath(clock - 0.2, 3.4)
      out[POSE_AT.hips + 5] += 0.03 * breath(clock, 5.7)
      out[POSE_AT.hips + 2] += 0.02 * breath(clock, 5.7)
      // 가끔 원판을 기울이고 그 위로 목을 뽑아 살핀다
      const peek = smooth(clamp01(3 * breath(clock, 6.7) - 1.7))
      out[POSE_AT.hips + 1] += 0.035 * peek
      out[POSE_AT.chest + 1] -= 0.08 * peek
      out[POSE_AT.head] += 0.3 * peek * breath(clock, 1.7)
      out[POSE_AT.tool + 4] += 0.13 * peek
      out[POSE_AT.tool + 1] -= 0.05 * peek
      out[POSE_AT.handR + 1] -= 0.04 * peek
      out[POSE_AT.handL + 1] -= 0.04 * peek
      return
    }
    // 디딜 때 쿵 내려앉고, 원판은 한 박자 늦게 떨어진다
    const turn = TAU * act.phase
    const beat = 2 * act.phase
    const since = beat - Math.floor(beat)
    const drop = (1 - since) ** 2 * smooth(clamp01(since / 0.16))
    out[POSE_AT.hips + 1] += 0.01 - stomp * drop
    out[POSE_AT.hips + 5] += sway * Math.sin(turn)
    out[POSE_AT.hips + 2] += 0.35 * sway * Math.sin(turn)
    out[POSE_AT.hips + 3] -= 0.09 * Math.cos(turn)
    out[POSE_AT.chest] += 0.11 * Math.cos(turn - 0.6)
    out[POSE_AT.chest + 1] += 0.9 * stomp * drop
    out[POSE_AT.chest + 2] -= 0.7 * sway * Math.sin(turn - 0.6)
    out[POSE_AT.head + 1] += 0.05 * Math.cos(2 * turn - 1.5)
    const late = 0.026 * Math.cos(2 * turn - 1.7)
    out[POSE_AT.tool + 1] += late
    out[POSE_AT.handR + 1] += late
    out[POSE_AT.handL + 1] += late
    out[POSE_AT.tool + 5] += 0.8 * sway * Math.sin(turn - 0.9)
    out[POSE_AT.tool + 4] += 0.04 * Math.cos(2 * turn - 1.2)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
})

/** 세 벌. 첫째가 표준이다 */
export const lidbearers: readonly Visual[] = [
  lidbearerOf(['lidbearerHead', 'lidbearerSpur'], { stride: 0.96, stomp: 0.055, sway: 0.07 }),
  lidbearerOf(['lidbearerDome', 'lidbearerFrame'], { stride: 1.04, stomp: 0.07, sway: 0.045 }),
  lidbearerOf(['lidbearerCask', 'lidbearerCoil'], { stride: 0.88, stomp: 0.045, sway: 0.11 }),
]
export const lidbearer = lidbearers[0]
