// 풀무잡이: 두 손으로 겨누는 긴 불대와 등의 손풀무(04의 10.2절, 12.2절). 약공격은 휘두르지 않고 내뿜는다.
// `tool`의 첫 칸은 풀무가 부푼 정도(`SWELL`)다. 뼈의 자리에는 쓰지 않는다.

import type { HeadId, SkillId } from '../../../shared/ids.ts'
import { HEMS } from '../../build/outfitMesh.ts'
import { type Act, ANKLE, type Track, track } from '../motion.ts'
import { BONE_INDEX, BONE_STRIDE, type Frame3, POSE_AT, type Pose, pose } from '../skeleton.ts'
import { type Kit, type Lights, poseOf, strikesFrom } from './fighter.ts'
import { part, type RigPart, turned, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.085,
  thigh: 0.4,
  shin: 0.41,
  spineAt: 0.08,
  chestAt: 0.14,
  neck: [0, 0.44],
  shoulder: [0, 0.3, 0.195],
  upperArm: 0.29,
  lowerArm: 0.27,
  grip: 0.075,
  hangAt: 0.72,
  toolFree: false,
  settle(p, bones) {
    // 불대는 손에서 떨어지지 않는다. 부푼 정도로 밀린 자리를 되돌린다
    bones[BONE_INDEX.tool * BONE_STRIDE + 9] -= p[POSE_AT.tool]
    bones[BONE_INDEX.hang * BONE_STRIDE + 9] -= p[POSE_AT.tool]
  },
  girdle: 0.07,
  grips: true,
}

type Size = readonly [number, number, number]
const nozzle = (scale: Size, z = 0, tilt = 0): RigPart =>
  part('stokerNozzle', 'tool', 'none', false, {
    ...{ at: [0, 1.12, z], scale, basis: turned(0, 0, tilt) },
  })
/** 넓은 불대는 납작한 부채 주둥이, 긴 불대는 가늘고 긴 주둥이, 쌍 불대는 갈라진 주둥이 둘이다 */
export const NOZZLES: Readonly<Record<HeadId, readonly RigPart[]>> = {
  'head.broad': [nozzle([0.72, 1, 2])],
  'head.pick': [nozzle([0.82, 1.55, 0.82])],
  'head.twin': [nozzle([0.7, 1, 0.7], 0.06, -0.42), nozzle([0.7, 1, 0.7], -0.06, 0.42)],
}

export const STOKER_BODY: readonly RigPart[] = [
  part('stokerHips', 'hips'),
  part('stokerChest', 'chest', 'none', true),
  part('stokerHead', 'head', 'none', true),
  part('sleeveUpper', 'upperArmR', 'upper', true, { scale: [0.96, 1, 0.94] }),
  part('stokerForearm', 'lowerArmR', 'upper', true, { scale: [0.96, 1, 0.96] }),
  part('gloveFist', 'handR', 'none', true, { scale: [0.96, 1, 1] }),
  part('ironUpperArm', 'upperArmL', 'none', true, { scale: [0.92, 1, 0.9] }),
  part('ironLowerArm', 'lowerArmL', 'none', true, { scale: [0.92, 1, 0.92] }),
  part('ironHand', 'handL', 'none', true, { scale: [0.94, 1, 1] }),
  ...(['R', 'L'] as const).flatMap((side) => [
    part('trouserThigh', `thigh${side}`, 'lower', false, { scale: [0.9, 1, 0.9] }),
    part('stokerShin', `shin${side}`, 'lower', false, { scale: [0.93, 1, 0.93] }),
    part('stokerBoot', `foot${side}`),
  ]),
  part('stokerCoat', 'drape', 'none', false, { drapes: true }),
  part('stokerBellows', 'chest', 'none', true, { at: [-0.13, 0.13, 0], swells: true }),
  part('stokerPot', 'hips', 'none', false, { at: [-0.14, -0.06, 0.24], basis: turned(0, 0, 0.1) }),
  part('stokerPipe', 'tool'),
  part('rattles', 'hang', 'none', false, { scale: [0.8, 0.8, 0.8] }),
]

/** 비스듬히 겨눈 불대. 주둥이가 왼쪽 앞 위로 나간다 */
const IDLE = pose(null, {
  hips: [-0.02, 0.87, 0, 0.36, 0, 0],
  spine: [0.1, 0.02, 0],
  chest: [0.22, -0.02, 0],
  head: [-0.56, 0.02, 0],
  handR: [0.02, 0.98, 0.3],
  elbowR: [-1, -0.4, 0.5],
  handL: [0.4, 1.12, 0.08],
  elbowL: [-0.2, -1, -0.5],
  footR: [-0.18, ANKLE, 0.18, 0.7],
  footL: [0.16, ANKLE, -0.13, 0],
  tool: [0, 0, 0, -0.42, 1.14, 0],
  drape: [0.04, 0],
})
/** 불대를 낮게 끼고 달린다 */
const RUN = pose(IDLE, {
  hips: [0, 0.81, 0, 0.12, 0.22, 0],
  spine: [0.06, 0.08, 0],
  chest: [0.2, 0.08, 0],
  head: [-0.36, -0.24, 0],
  handR: [-0.08, 0.93, 0.3],
  handL: [0.36, 0.98, 0.08],
  footR: [0, ANKLE, 0.09, 0],
  footL: [0, ANKLE, -0.09, 0],
  tool: [0, 0, 0, -0.36, 1.42, 0],
  drape: [0.42, 0],
})

// ── 약공격: 뒤로 당겨 풀무를 부풀렸다가 앞으로 내지르며 뿜는다. 뿜는 힘에 몸이 뒤로 밀린다 ──
const AIM_LOAD = pose(IDLE, {
  hips: [-0.12, 0.8, 0, 0.5, 0.02, 0],
  chest: [0.3, 0, 0],
  head: [-0.76, -0.06, 0],
  handR: [-0.2, 1.0, 0.3],
  tool: [0.24, 0, 0, -0.1, 1.46, 0],
  footR: [-0.3, ANKLE, 0.18, 0.7],
  footL: [0.2, ANKLE, -0.13, 0],
})
const JET = pose(IDLE, {
  hips: [0.16, 0.78, 0, 0.3, 0.16, 0],
  spine: [0.06, 0.08, 0],
  chest: [0.2, 0.06, 0],
  head: [-0.54, -0.2, 0],
  handR: [0.2, 1.02, 0.24],
  footR: [-0.4, ANKLE + 0.02, 0.18, 0.6],
  footL: [0.42, ANKLE, -0.13, 0],
  tool: [-0.2, 0, 0, -0.04, 1.54, 0],
  drape: [-0.5, 0],
})
const JET_KICK = pose(JET, {
  hips: [0.06, 0.8, 0, 0.34, 0, 0],
  head: [-0.56, -0.06, 0],
  handR: [0.08, 1.06, 0.26],
  tool: [-0.24, 0, 0, -0.04, 1.4, 0],
  drape: [-0.2, 0],
})
const JET_REST = pose(IDLE, {
  hips: [0.02, 0.84, 0, 0.36, 0.04, 0],
  handR: [0.04, 1.0, 0.28],
  footL: [0.28, ANKLE, -0.13, 0],
  footR: [-0.28, ANKLE, 0.18, 0.6],
  tool: [0, 0, 0, -0.16, 1.4, 0],
})
/** 2타는 불대를 왼 허리로 넘겨 반대쪽에서 뿜는다 */
const AIM_LOAD_2 = pose(AIM_LOAD, {
  hips: [-0.1, 0.8, 0, 0.1, 0.02, 0],
  chest: [0.1, 0, 0],
  head: [-0.2, -0.06, 0],
  handR: [-0.06, 1.08, 0.12],
  tool: [0.24, 0, 0, 0.12, 1.42, 0],
})
const JET_2 = pose(JET, {
  hips: [0.16, 0.76, 0, 0.12, 0.18, 0],
  chest: [0.08, 0.08, 0],
  head: [-0.22, -0.22, 0],
  handR: [0.28, 1.08, 0.12],
  tool: [-0.2, 0, 0, 0.02, 1.58, 0],
})
const JET_2_KICK = pose(JET_2, {
  hips: [0.06, 0.8, 0, 0.16, 0, 0],
  handR: [0.14, 1.1, 0.14],
  tool: [-0.24, 0, 0, 0.02, 1.44, 0],
})
// 3타: 부채로 쓸며 뿜는다
const FAN_LOAD = pose(AIM_LOAD, {
  hips: [-0.1, 0.76, 0, 0.8, 0.04, 0.03],
  chest: [0.36, 0.02, 0],
  head: [-1.0, -0.06, 0],
  handR: [-0.12, 1.0, 0.36],
  tool: [0.34, 0, 0, 0.8, 1.5, 0],
})
const FAN = pose(JET, {
  hips: [0.18, 0.72, 0, 0.16, 0.2, 0],
  handR: [0.28, 1.02, 0.2],
  tool: [-0.1, 0, 0, 0, 1.58, 0],
})
const FAN_END = pose(FAN, {
  hips: [0.14, 0.74, 0, -0.34, 0.12, -0.03],
  chest: [0.02, 0.04, 0],
  head: [0.3, -0.14, 0],
  handR: [0.32, 1.02, -0.02],
  tool: [-0.28, 0, 0, -0.75, 1.52, 0],
  drape: [-0.3, -0.3],
})
/** 긴 불대의 3타: 앞발을 크게 디디며 길게 내지른다 */
const LONG_JET = pose(JET, {
  hips: [0.34, 0.68, 0, 0.42, 0.3, 0],
  handR: [0.42, 0.98, 0.2],
  footR: [-0.5, ANKLE + 0.03, 0.18, 0.6],
  footL: [0.62, ANKLE, -0.13, 0],
  tool: [-0.28, 0, 0, 0, 1.56, 0],
})

const blow = (load: Pose, hit: Pose, end: Pose, rest: Pose, first = JET_REST): Track =>
  track([
    { at: 0, pose: first, ease: 'even' },
    { at: 1, pose: load, ease: 'out' },
    // 내지른 채로 뿜는다. 판정 틱에는 이미 다 뻗었다
    { at: 1.7, pose: hit, ease: 'in' },
    { at: 2, pose: hit, ease: 'even' },
    { at: 2.3, pose: end, ease: 'out' },
    { at: 3, pose: rest, ease: 'soft' },
  ])
const fan: Track = track([
  { at: 0, pose: JET_REST, ease: 'even' },
  { at: 1, pose: FAN_LOAD, ease: 'out' },
  { at: 2, pose: FAN, ease: 'even' },
  { at: 2.35, pose: FAN_END, ease: 'out' },
  { at: 3, pose: JET_REST, ease: 'soft' },
])
const jets = (light3: Track): Lights => ({
  light1: blow(AIM_LOAD, JET, JET_KICK, JET_REST),
  light2: blow(AIM_LOAD_2, JET_2, JET_2_KICK, JET_REST),
  light3,
})
const LIGHTS: Record<HeadId, Lights> = {
  'head.broad': jets(fan),
  'head.pick': jets(blow(AIM_LOAD, LONG_JET, JET_KICK, JET_REST)),
  'head.twin': jets(fan),
}

// ── 강공격: 낮게 버티고 풀무를 끝까지 부풀렸다가 한 번에 뿜는다 ──
const CHARGE = pose(AIM_LOAD, {
  hips: [-0.2, 0.66, 0, 0.6, 0.1, 0.03],
  chest: [0.36, 0.06, 0],
  head: [-0.9, -0.1, 0],
  handR: [-0.26, 0.92, 0.3],
  footR: [-0.46, ANKLE, 0.22, 0.8],
  footL: [0.3, ANKLE, -0.16, 0],
  tool: [0.5, 0, 0, -0.04, 1.5, 0],
})
const BLAST = pose(LONG_JET, {
  hips: [0.24, 0.66, 0, 0.36, 0.26, 0],
  handR: [0.34, 0.96, 0.22],
  tool: [-0.3, 0, 0, 0, 1.55, 0],
  drape: [-0.8, 0],
})
const BLAST_KICK = pose(BLAST, {
  hips: [-0.04, 0.72, 0, 0.42, -0.1, 0],
  chest: [0.2, -0.06, 0],
  head: [-0.6, 0.02, 0],
  handR: [0.02, 1.08, 0.26],
  footR: [-0.5, ANKLE, 0.2, 0.7],
  tool: [-0.34, 0, 0, 0, 1.24, 0],
})
const HEAVY = track([
  { at: 1, pose: CHARGE, ease: 'even' },
  { at: 1.7, pose: BLAST, ease: 'in' },
  { at: 2.1, pose: BLAST, ease: 'even' },
  { at: 2.5, pose: BLAST_KICK, ease: 'out' },
  { at: 3, pose: JET_REST, ease: 'soft' },
])

// ── 담금: 높이 세웠다가 단 주둥이를 내리꽂는다 ──
const RAISE = pose(IDLE, {
  hips: [0, 0.9, 0, 0.1, -0.1, 0],
  spine: [0.04, -0.08, 0],
  chest: [0.06, -0.12, 0],
  head: [-0.1, 0, 0],
  handR: [0.1, 1.42, 0.16],
  elbowR: [-0.4, -0.2, 1],
  footR: [-0.2, ANKLE, 0.24, 0.5],
  footL: [0.2, ANKLE, -0.2, -0.2],
  tool: [0.3, 0, 0, 0, 0.5, 0],
})
const PLUNGE = pose(IDLE, {
  hips: [0.08, 0.7, 0, 0.1, 0.4, 0],
  spine: [0, 0.2, 0],
  chest: [0.06, 0.16, 0],
  head: [-0.1, -0.24, 0],
  handR: [0.34, 1.18, 0.12],
  elbowR: [-0.6, 0.4, 1],
  footR: [-0.34, ANKLE, 0.28, 0.5],
  footL: [0.3, ANKLE, -0.24, -0.3],
  tool: [-0.24, 0, 0, 0, 2.3, 0],
  drape: [-0.3, 0],
})
const PLUNGE_LEAN = pose(PLUNGE, { hips: [0.02, 0.74, 0, 0.1, 0.28, 0], drape: [-0.1, 0] })
const QUENCH = track([
  { at: 0, pose: IDLE, ease: 'even' },
  { at: 0.85, pose: RAISE, ease: 'out' },
  { at: 1, pose: RAISE, ease: 'even' },
  { at: 2, pose: PLUNGE, ease: 'in' },
  { at: 2.42, pose: PLUNGE_LEAN, ease: 'soft' },
  { at: 2.8, pose: JET_REST, ease: 'soft' },
  { at: 3, pose: JET_REST, ease: 'even' },
])

// ── 고유 스킬 ──
/** 불덩이: 주둥이를 낮게 당겼다가 위로 퍼 올리듯 쏘아 보낸다 */
const LOB_LOAD = pose(AIM_LOAD, {
  hips: [-0.2, 0.7, 0, 0.7, 0.12, 0.04],
  handR: [-0.2, 0.94, 0.34],
  tool: [0.5, 0, 0, 0.2, 1.86, 0],
})
const LOB = pose(JET, {
  hips: [0.2, 0.82, 0, 0.16, -0.02, 0],
  chest: [0.14, -0.08, 0],
  handR: [0.26, 1.14, 0.2],
  tool: [-0.3, 0, 0, 0, 1.22, 0],
})
const LOB_END = pose(LOB, {
  hips: [0.06, 0.84, 0, 0.2, -0.12, 0],
  handR: [0.08, 1.2, 0.22],
  tool: [-0.3, 0, 0, 0, 0.86, 0],
})
/** 불담: 왼쪽에서 오른쪽으로 땅을 그으며 불을 심는다 */
const WALL_LOAD = pose(AIM_LOAD, {
  hips: [0, 0.76, 0, -0.5, 0.16, 0],
  chest: [-0.1, 0.1, 0],
  head: [0.5, -0.2, 0],
  handR: [0.2, 1.08, 0.0],
  tool: [0.4, 0, 0, -1.05, 1.78, 0],
})
const WALL = pose(JET, {
  hips: [0.16, 0.72, 0, 0.3, 0.24, 0],
  handR: [0.24, 1.08, 0.24],
  tool: [-0.1, 0, 0, 0.3, 1.84, 0],
})
const WALL_END = pose(WALL, {
  hips: [0.1, 0.74, 0, 0.86, 0.16, 0],
  chest: [0.36, 0.06, 0],
  head: [-0.9, -0.16, 0],
  handR: [0.06, 1.06, 0.4],
  tool: [-0.3, 0, 0, 1.05, 1.76, 0],
})
/** 불비: 주둥이를 하늘로 세워 뿜는다 */
const SKY = pose(RAISE, {
  hips: [-0.04, 0.84, 0, 0.1, -0.16, 0],
  chest: [0.06, -0.18, 0],
  head: [-0.1, -0.24, 0],
  handR: [0.18, 1.3, 0.16],
  footR: [-0.3, ANKLE, 0.26, 0.5],
  footL: [0.26, ANKLE, -0.22, -0.2],
  tool: [-0.3, 0, 0, 0, 0.22, 0],
})
const SKY_LOAD = pose(CHARGE, { handR: [0, 0.94, 0.24], tool: [0.55, 0, 0, 0, 0.7, 0] })

// ── 함께 쓰는 스킬 ──
/** 울림쇠와 못 박기: 불대를 넘겨 앞의 땅을 내려친다 */
const CHOP_LOAD = pose(RAISE, {
  hips: [-0.1, 0.88, 0, 0.1, -0.2, 0],
  handR: [-0.02, 1.5, 0.18],
  tool: [0.2, 0, 0, 0, -0.6, 0],
})
const CHOP = pose(PLUNGE, {
  hips: [0.22, 0.64, 0, 0.1, 0.42, 0],
  handR: [0.5, 0.8, 0.12],
  footL: [0.46, ANKLE, -0.2, -0.1],
  tool: [-0.24, 0, 0, 0, 1.86, 0],
})
/** 풀무 숨: 등의 풀무를 한껏 부풀렸다가 몸을 내밀며 바람을 민다 */
const GUST_LOAD = pose(CHARGE, {
  hips: [-0.24, 0.76, 0, 0.4, -0.16, 0],
  tool: [0.62, 0, 0, 0, 1.36, 0],
})
const GUST = pose(BLAST, { tool: [-0.4, 0, 0, 0, 1.57, 0] })
/** 왼손만 내지르는 동작. 불대는 오른 옆구리에 낀다 */
const THROW_LOAD = pose(AIM_LOAD, {
  handL: [-0.06, 1.12, -0.42],
  elbowL: [-1, 0, -0.5],
  tool: [0, 0, 0, 0.2, 1.3, 0],
})
const THROW = pose(JET, {
  hips: [0.2, 0.76, 0, -0.3, 0.2, 0],
  chest: [0.36, 0.06, 0],
  head: [-0.1, -0.22, 0],
  handR: [-0.2, 1.0, 0.36],
  handL: [0.72, 1.28, -0.12],
  elbowL: [-0.4, -0.6, -0.8],
  tool: [0, 0, 0, 0.4, 1.3, 0],
})
const HAUL = pose(THROW_LOAD, {
  hips: [-0.22, 0.68, 0.02, 0.42, -0.2, 0.03],
  handL: [0.12, 0.98, -0.34],
  footL: [0.34, ANKLE, -0.18, 0],
})
/** 모루 서기: 불대를 몸 앞에 가로로 세워 두 손으로 버틴다 */
const STANCE = pose(IDLE, {
  hips: [-0.06, 0.66, 0, 0, 0.16, 0],
  spine: [0, 0.1, 0],
  chest: [0, 0.1, 0],
  head: [0, -0.2, 0],
  handR: [0.4, 0.92, 0.22],
  footR: [-0.34, ANKLE, 0.3, 0.6],
  footL: [0.28, ANKLE, -0.28, -0.25],
  tool: [0.2, 0, 0, -1.3, 0.7, 0],
})
const PARRY = pose(STANCE, {
  hips: [0.16, 0.68, 0, -0.1, 0.24, 0],
  handR: [0.52, 1.0, 0.22],
  tool: [-0.2, 0, 0, -1.3, 0.9, 0],
  drape: [-0.5, 0],
})
const SPENT = pose(STANCE, { head: [0, 0.16, 0], tool: [-0.1, 0, 0, -0.8, 1.7, 0] })
const LEVEL = pose(RUN, {
  hips: [0.12, 0.7, 0, 0.2, 0.44, 0],
  head: [-0.3, -0.44, 0],
  handR: [0.1, 0.94, 0.26],
  tool: [-0.2, 0, 0, 0, 1.56, 0],
  drape: [0.8, 0],
})
const OPEN = pose(RAISE, {
  hips: [0, 0.84, 0, 0, -0.12, 0],
  chest: [0, -0.14, 0],
  head: [0, -0.22, 0],
  handR: [0.14, 1.3, 0.5],
  handL: [0.14, 1.34, -0.56],
  elbowL: [-0.4, -0.7, -0.6],
  tool: [-0.2, 0, 0, 0, 0.12, 0],
})
const TAP_RAISE = pose(STANCE, { handL: [0.32, 1.5, -0.2], tool: [0, 0, 0, -0.5, 1.2, 0] })
const TAP = pose(TAP_RAISE, { handL: [0.5, 1.12, 0.06], head: [0, 0.2, 0] })

const strike = strikesFrom(IDLE)
const SKILLS: Partial<Record<SkillId, Track>> = {
  'skill.fireball': strike(LOB_LOAD, LOB, LOB_END, IDLE),
  'skill.fireWall': strike(WALL_LOAD, WALL, WALL_END, IDLE),
  'skill.emberRain': strike(SKY_LOAD, SKY, SKY, IDLE),
  'skill.bellowsBreath': strike(GUST_LOAD, GUST, BLAST_KICK, JET_REST),
  'skill.sparkCast': strike(FAN_LOAD, FAN, FAN_END, JET_REST),
  'skill.anvilStance': track([
    { at: 0, pose: IDLE, ease: 'even' },
    { at: 1, pose: STANCE, ease: 'out' },
    { at: 2, pose: STANCE, ease: 'even' },
    { at: 2.35, pose: SPENT, ease: 'soft' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  'skill.runnerHook': strike(THROW_LOAD, THROW, HAUL, IDLE),
  'skill.echoStake': strike(RAISE, PLUNGE, PLUNGE_LEAN, JET_REST),
  'skill.hammerRush': track([
    { at: 0, pose: IDLE, ease: 'even' },
    { at: 1, pose: CHARGE, ease: 'out' },
    { at: 1.25, pose: LEVEL, ease: 'in' },
    { at: 2.1, pose: LEVEL, ease: 'even' },
    { at: 3, pose: JET_REST, ease: 'soft' },
  ]),
  'skill.pinNail': strike(CHOP_LOAD, CHOP, CHOP, JET_REST),
  'skill.slagThrow': strike(LOB_LOAD, LOB, LOB_END, IDLE),
  'skill.quenchSplash': strike(WALL_LOAD, WALL, WALL_END, IDLE),
  'skill.emberCloak': strike(STANCE, OPEN, OPEN, IDLE),
  'skill.addedTemper': strike(TAP_RAISE, TAP, TAP, IDLE),
}

// ── 몸 ──
const TUCK = pose(IDLE, {
  hips: [-0.12, 0.42, 0, 0.1, 0.35, 0],
  spine: [0, 0.55, 0],
  chest: [0, 0.4, 0],
  head: [0, 0.6, 0],
  handR: [0.3, 0.5, 0.24],
  elbowR: [-0.2, 0, 1],
  handL: [0.3, 0.46, -0.22],
  elbowL: [-0.2, 0, -1],
  footR: [0.16, 0.16, 0.12, 0],
  footL: [0.1, 0.14, -0.12, 0],
  tool: [0, 0, 0, -1.35, 1.5, 0],
  drape: [0.5, 0],
})
const DIVE = pose(TUCK, {
  hips: [0.02, 0.62, 0, 0.1, 0.6, 0],
  handR: [0.46, 0.62, 0.24],
  footR: [-0.42, 0.18, 0.12, 0],
  footL: [-0.24, 0.12, -0.12, 0],
})
const RISE = pose(RUN, {
  hips: [0, 0.66, 0, 0.1, 0.34, 0],
  footR: [-0.26, ANKLE, 0.12, 0.2],
  footL: [0.24, ANKLE, -0.12, 0],
})
const REACH = pose(IDLE, { handL: [0.02, 0.92, -0.28], tool: [0, 0, 0, 0.1, 0.5, 0] })
const DRINK = pose(IDLE, {
  chest: [0.1, -0.08, 0],
  head: [-0.2, -0.42, 0],
  handL: [0.2, 1.54, -0.04],
  elbowL: [0.5, -0.3, -1],
  tool: [0, 0, 0, 0.1, 0.5, 0],
})
const STAGGER = pose(IDLE, {
  hips: [-0.2, 0.78, 0, 0.2, -0.3, 0.06],
  spine: [0.05, -0.16, 0],
  chest: [0.1, -0.18, 0.08],
  head: [0, 0.34, 0.1],
  handR: [0.02, 1.0, 0.46],
  footR: [-0.46, ANKLE, 0.2, 0.4],
  footL: [0.14, ANKLE + 0.05, -0.18, -0.1],
  tool: [-0.2, 0, 0, -0.3, 0.8, 0],
  drape: [-0.45, 0],
})
const BRACE = pose(IDLE, {
  hips: [-0.14, 0.74, 0, 0.2, 0.18, 0],
  spine: [0, 0.14, 0],
  footR: [-0.4, ANKLE, 0.2, 0.5],
  footL: [0.18, ANKLE, -0.18, -0.1],
})
const KNEEL = pose(IDLE, {
  hips: [-0.12, 0.46, 0, 0.05, 0.1, 0],
  spine: [0, 0.16, 0],
  chest: [0, 0.22, 0],
  head: [0, 0.4, 0],
  handR: [0.34, 0.92, 0.16],
  elbowR: [-0.2, -0.4, 1],
  footR: [-0.48, 0.1, 0.16, 0.1],
  footL: [-0.46, 0.1, -0.16, -0.1],
  tool: [-0.2, 0, 0, 0.1, 0.12, 0],
  drape: [0.1, 0],
})
const FALLEN = pose(KNEEL, {
  hips: [0, 0.17, 0, 0.12, 1.42, 0.1],
  spine: [0.05, 0.06, 0.04],
  chest: [0.1, 0.04, 0.06],
  head: [0.5, -0.1, 0.2],
  handR: [0.72, 0.1, 0.5],
  elbowR: [0, 0.4, 1],
  handL: [0.5, 0.09, -0.46],
  elbowL: [0, 0.4, -1],
  footR: [-0.74, 0.08, 0.2, 0.5],
  footL: [-0.68, 0.08, -0.18, -0.6],
  tool: [-0.3, 0, 0, 0.6, 1.58, 0.4],
  drape: [1.42, 0],
})

/** 왼손이 불대를 놓는 스킬 */
const ONE_HANDED: ReadonlySet<string> = new Set([
  ...['skill.runnerHook', 'skill.emberCloak', 'skill.addedTemper'],
])
/** 두 손의 사이(m) */
const APART = 0.46
/** 왼손을 불대 위에 놓는다. 자세마다 손을 따로 맞추지 않아도 떨어지지 않는다 */
function hold({ motion, skill }: Act, out: Pose): void {
  if (motion === 'flask' || motion === 'dead' || motion === 'roll') return
  if (motion === 'skill' && skill && ONE_HANDED.has(skill)) return
  const [yaw, pitch] = [out[POSE_AT.tool + 3], out[POSE_AT.tool + 4]]
  const side = Math.sin(pitch)
  out[POSE_AT.handL] = out[POSE_AT.handR] + APART * side * Math.cos(yaw)
  out[POSE_AT.handL + 1] = out[POSE_AT.handR + 1] + APART * Math.cos(pitch)
  out[POSE_AT.handL + 2] = out[POSE_AT.handR + 2] + APART * side * Math.sin(yaw) - 0.03
}

const KIT: Kit = {
  hipHalf: FRAME.hipHalf,
  idle: IDLE,
  run: RUN,
  swing: [0, 0.05],
  lights: LIGHTS,
  charge: CHARGE,
  heavy: HEAVY,
  quench: QUENCH,
  skills: SKILLS,
  other: strike(CHOP_LOAD, CHOP, CHOP, JET_REST),
  roll: track([
    { at: 0, pose: DIVE, ease: 'even' },
    { at: 1, pose: TUCK, ease: 'out' },
    { at: 2, pose: TUCK, ease: 'even' },
    { at: 3, pose: RISE, ease: 'soft' },
  ]),
  flask: track([
    { at: 0, pose: IDLE, ease: 'even' },
    { at: 1, pose: REACH, ease: 'soft' },
    { at: 1.7, pose: DRINK, ease: 'out' },
    { at: 2.3, pose: DRINK, ease: 'even' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  stagger: track([
    { at: 0, pose: STAGGER, ease: 'even' },
    { at: 1.1, pose: STAGGER, ease: 'even' },
    { at: 2.1, pose: BRACE, ease: 'soft' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  death: track([
    { at: 0, pose: STAGGER, ease: 'even' },
    { at: 1, pose: KNEEL, ease: 'in' },
    { at: 2, pose: KNEEL, ease: 'even' },
    { at: 2.6, pose: FALLEN, ease: 'in' },
    { at: 3, pose: FALLEN, ease: 'even' },
  ]),
  parry: PARRY,
  finish: hold,
}

export const stoker: Visual = {
  height: 1.8,
  frame: FRAME,
  parts: [...STOKER_BODY, ...NOZZLES['head.pick']],
  skirt: { bone: 'drape', rows: HEMS.stoker },
  cycle: (speed) => 1 + 0.25 * Math.min(speed, 6),
  pose: poseOf(KIT),
}
