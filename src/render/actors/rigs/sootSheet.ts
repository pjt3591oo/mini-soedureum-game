// 그을음보(02의 9.9절, 04의 10.8절). 부러진 빨랫줄 막대에 접혀 걸린 그을은 홑청이 발 없이 떠다닌다. 얼굴은 없다.
// 앞뒤로 두 폭씩 네 폭이고 폭마다 세 단이다. 윗단부터 차례로 늦게 따라와 물결친다. 높이 펼쳤다가 네 폭으로 둘레를 덮는다.
import {
  type Act,
  breath,
  clamp01,
  POSE_AT,
  type Pose,
  sampleTrack,
  smooth,
  TAU,
  track,
} from '../motion.ts'
import { attach, BONE_INDEX, type Bone, type Frame3, pose } from '../skeleton.ts'
import { isMoving, reel } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

/** 한 단의 길이(m). build/wildFoesMesh.ts의 `PANEL`과 같다 */
export const LONG = 0.56
/**
 * 천의 자세를 적는 칸: 세 단이 막대에서 벌어진 각(0이면 똑바로 처짐), 네 폭이 대각선으로 펴진 정도, 물결의 위상.
 * 물결의 크기와 앞뒤로 쓸린 각은 사슬의 칸에 둔다
 */
export const SPREAD = POSE_AT.tool
const FLARE = POSE_AT.tool + 3
const RIPPLE = POSE_AT.tool + 5
const WAVE = POSE_AT.chain + 2
const BLOWN = POSE_AT.chain + 3
/** 네 폭의 세 단. 팔다리 뼈의 길이가 모두 한 단과 같다 */
const PANELS: readonly (readonly [face: 1 | -1, side: 1 | -1, rows: readonly Bone[]])[] = [
  [1, 1, ['upperArmR', 'lowerArmR', 'handR']],
  [1, -1, ['upperArmL', 'lowerArmL', 'handL']],
  [-1, 1, ['thighR', 'shinR', 'footR']],
  [-1, -1, ['thighL', 'shinL', 'footL']],
]
/** 아래 단일수록 끌림과 물결을 크게 받는다 */
const LOOSE = [0.35, 0.75, 1.2] as const

const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: LONG,
  shin: LONG,
  spineAt: 0,
  chestAt: 0,
  neck: [0, 0.1],
  shoulder: [0, 0, 0.1],
  upperArm: LONG,
  lowerArm: LONG,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle(p, bones) {
    // 막대가 기울어도 천은 아래로 처진다. 펴졌을 때는 막대를 따른다
    const upright = 0.8 * (p[POSE_AT.hips + 4] + p[POSE_AT.chest + 1]) * (1 - p[FLARE])
    for (let i = 0; i < PANELS.length; i++) {
      const [face, side, rows] = PANELS[i]
      const turn = side * (Math.PI / 4) * p[FLARE]
      const yaw = face > 0 ? turn : Math.PI - turn
      let before = 0
      for (let row = 0; row < 3; row++) {
        const lag = p[RIPPLE] - 1.15 * row + 0.9 * side + (face > 0 ? 0 : 0.5)
        const swing = LOOSE[row] * (p[BLOWN] + 0.8 * p[POSE_AT.hang] + p[WAVE] * Math.sin(lag))
        const angle = p[SPREAD + row] + face * (swing + upright)
        const [from, to] = [row === 0 ? 'chest' : rows[row - 1], rows[row]] as const
        attach(
          ...([bones, BONE_INDEX[from as Bone], BONE_INDEX[to]] as const),
          row === 0 ? 0.045 * face : 0,
          row === 0 ? 0.04 : -LONG,
          row === 0 ? 0.41 * side : 0,
          row === 0 ? yaw : 0,
          before - angle,
          row === 0 ? 0 : 0.5 * p[POSE_AT.hang + 1] * face,
        )
        before = angle
      }
    }
  },
}
const PARTS: RigPart[] = [
  part('sheetPole', 'chest', 'none', true),
  ...PANELS.flatMap(([, , [top, mid, hem]]) => [
    part('sheetTop', top, 'none', true),
    part('sheetMid', mid, 'none', true),
    part('sheetHem', hem, 'none', true),
  ]),
]
/** 남는 뼈가 축을 잃지 않게 한다. 네 폭은 `settle`이 다시 놓는다 */
const LIMP = {
  ...{ handR: [0, 1, 0.2], elbowR: [1, 0, 0], footR: [0, 1, 0.2, 0] },
  ...{ handL: [0, 1, -0.2], elbowL: [1, 0, 0], footL: [0, 1, -0.2, 0] },
} as const
const HUNG = pose(null, {
  ...LIMP,
  hips: [0, 2.12, 0, 0, 0, 0.1],
  tool: [0.08, 0.03, 0.05, 0, 0, 0],
  chain: [0, 0, 0.1, 0, 0],
})
/** 한 번 움츠려 내려앉는다 */
const SLACK = pose(HUNG, {
  hips: [0, 1.8, 0, -0.5, 0, -0.06],
  tool: [0.3, 0.1, -0.5, 0.15, 0, 0],
})
/** 머리 위로 네 폭을 활짝 폈다 */
const SPAN = pose(HUNG, {
  hips: [0, 2.5, 0, 0.7, 0, 0],
  tool: [1.62, 1.75, 1.5, 1, 0, 0],
  chain: [0, 0, 0.16, 0, 0],
})
/** 막대째 떨어져 둘레를 덮었다 */
const DRAPED = pose(HUNG, {
  hips: [0, 1.02, 0, 0.95, 0, 0],
  tool: [1.02, 1.1, 1.24, 1, 0, 0],
  chain: [0, 0, 0.012, 0, 0],
})
/** 끝단이 안으로 말려 조인다 */
const CLENCH = pose(HUNG, {
  hips: [0, 1.46, 0, 1.25, 0, -0.06],
  tool: [1.05, 0.35, -0.75, 0.8, 0, 0],
  chain: [0, 0, 0.05, 0, 0],
})
const STAGGER = pose(HUNG, {
  hips: [-0.3, 1.95, 0.1, 0.5, 0, 0.55],
  tool: [0.5, 0.6, 0.2, 0.3, 0, 0],
  chain: [0, 0, 0.3, 0.6, 0],
})
const WRAP = track(
  [
    { at: 0, pose: HUNG, ease: 'even' },
    { at: 0.18, pose: SLACK, ease: 'soft' },
    { at: 0.56, pose: SPAN, ease: 'out' },
    { at: 0.86, pose: SPAN, ease: 'even' },
    { at: 1, pose: DRAPED, ease: 'in' },
    { at: 1.9, pose: DRAPED, ease: 'even' },
    { at: 2.15, pose: CLENCH, ease: 'soft' },
    { at: 2.45, pose: CLENCH, ease: 'even' },
    { at: 3, pose: HUNG, ease: 'soft' },
  ],
  true,
)

export const sootSheet: Visual = {
  height: 2.2,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1.8,
  pose(act: Act, out: Pose) {
    const { clock } = act
    const attack = attackOf(act)
    const phase = 2.1 * clock - TAU * Math.floor((2.1 * clock) / TAU)
    if (attack) {
      const { tick, stages } = attack
      sampleTrack(WRAP, tick, stages, 0.3, out)
      out[RIPPLE] = phase
      // 펼친 채 갈수록 크게 떤다
      const held = clamp01((tick / stages.windup - 0.5) / 0.5)
      if (tick < stages.windup) out[POSE_AT.hips + 1] += 0.05 * smooth(held) * Math.sin(tick * 0.8)
      return
    }
    if (reel(act, STAGGER, HUNG, out)) {
      out[RIPPLE] = phase
      return
    }
    out.set(HUNG)
    out[RIPPLE] = phase
    out[POSE_AT.hips + 1] += 0.08 * breath(clock, 3.3)
    out[POSE_AT.hips + 5] += 0.07 * breath(clock, 4.7)
    if (!isMoving(act)) {
      // 막대가 느리게 돌고 천이 뒤늦게 감긴다
      out[POSE_AT.hips + 3] = 0.3 * breath(clock, 7.1)
      out[BLOWN] = 0.09 * breath(clock, 5.3)
      return
    }
    // 막대가 먼저 끌고 가고 아랫단이 뒤로 끌린다
    const fast = clamp01(act.speed / 3.5)
    out[POSE_AT.hips + 4] += 0.16 * act.dirX
    out[POSE_AT.hips + 5] += 0.16 * act.dirZ + 0.05 * breath(clock, 1.9)
    out[POSE_AT.hips + 3] += 0.14 * breath(clock, 2.9)
    out[BLOWN] = -(0.32 + 0.42 * fast) * act.dirX
    out[WAVE] = 0.15 + 0.1 * fast
  },
}
