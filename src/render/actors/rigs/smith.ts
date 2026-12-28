// 담금장이: 파트와 모든 동작(04의 10.2절, 12.1절, 12.2절)

import type { HeadId, SkillId } from '../../../shared/ids.ts'
import { HEMS } from '../../build/outfitMesh.ts'
import { ANKLE, track } from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { type Kit, type Lights, poseOf, strikesFrom } from './fighter.ts'
import { part, type RigPart, turned, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.4,
  shin: 0.41,
  spineAt: 0.08,
  chestAt: 0.14,
  neck: [0.0, 0.42],
  shoulder: [-0.005, 0.3, 0.225],
  upperArm: 0.29,
  lowerArm: 0.27,
  grip: 0.075,
  hangAt: 0.4,
  toolFree: false,
  girdle: 0.07,
  grips: true,
}

type Size = readonly [number, number, number]
/** 자루의 `y`에 메머리를 놓는다. 형상의 가운데는 0.84 m다 */
const headAt = (y: number, scale: Size): RigPart =>
  part('pickHead', 'tool', 'none', false, { at: [0, y - 0.84 * scale[1], 0], scale })
/**
 * 계열마다의 종메(04의 10.2절). 넓적메는 0.62 m의 네모난 얼굴, 뾰족메는 좁은 몸에 긴 부리,
 * 쌍메는 자루의 양 끝에 달린 작은 머리 둘이다.
 */
const HAMMERS: Record<HeadId, RigPart[]> = {
  'head.broad': [part('hammerHandle', 'tool'), headAt(0.86, [0.74, 1.44, 1.46])],
  'head.pick': [part('hammerHandle', 'tool'), headAt(0.84, [1.08, 0.9, 0.86])],
  'head.twin': [
    part('hammerHandle', 'tool', 'none', false, { scale: [0.92, 1.12, 0.92] }),
    headAt(0.74, [0.66, 0.66, 0.68]),
    headAt(-0.36, [0.62, 0.62, 0.64]),
  ],
}

const PARTS: RigPart[] = [
  part('smithHips', 'hips'),
  part('smithSpine', 'spine', 'none', true),
  part('smithChest', 'chest', 'none', true),
  part('smithHead', 'head', 'none', true),
  part('sleeveUpper', 'upperArmR', 'upper', true, { scale: [1.08, 1, 1.06] }),
  // 오른손에는 팔꿈치까지 오는 집게장갑을 꼈다
  part('smithGlove', 'lowerArmR', 'upper', true),
  part('gloveFist', 'handR', 'none', true, { scale: [1.04, 1, 1.02] }),
  part('ironUpperArm', 'upperArmL', 'none', true, { scale: [1.08, 1, 1.06] }),
  part('ironLowerArm', 'lowerArmL', 'none', true, { scale: [1.06, 1, 1.06] }),
  part('ironHand', 'handL', 'none', true, { scale: [1.06, 1, 1.04] }),
  ...(['R', 'L'] as const).flatMap((side) => [
    part('trouserThigh', `thigh${side}`, 'lower', false, { scale: [1.02, 1, 1.02] }),
    part('smithShin', `shin${side}`, 'lower', false, { scale: [1.04, 1, 1.04] }),
    part('smithBoot', `foot${side}`),
  ]),
  ...HAMMERS['head.pick'],
  part('smithApron', 'drape', 'none', false, { drapes: true }),
  part('rattles', 'hang'),
]

/** 곧게 서서 종메를 오른어깨에 걸쳤다. 머리가 등 뒤로 넘어간다 */
const IDLE = pose(null, {
  hips: [-0.02, 0.872, 0.03, 0.2, 0.02, 0.03],
  spine: [0, 0.05, -0.02],
  chest: [-0.05, 0.03, 0.05],
  head: [-0.12, 0.04, 0],
  handR: [0.26, 1.16, 0.36],
  elbowR: [-0.1, -1, 0.7],
  handL: [0.12, 0.84, -0.42],
  elbowL: [-1, -0.2, -0.6],
  footR: [-0.11, ANKLE, 0.19, 0.55],
  footL: [0.12, ANKLE, -0.16, -0.15],
  tool: [0, 0, 0, -0.62, -0.92, 0],
  drape: [0.02, 0],
})
/** 몸을 앞으로 실었다. 종메는 어깨에 얹은 채 등 뒤로 눕는다 */
const RUN = pose(IDLE, {
  hips: [0, 0.79, 0, 0, 0.24, 0],
  spine: [0, 0.1, 0],
  chest: [0.12, 0.1, 0],
  head: [-0.1, -0.26, 0],
  handR: [0.2, 1.0, 0.36],
  handL: [0.08, 0.98, -0.42],
  footR: [0, ANKLE, 0.1, 0],
  footL: [0, ANKLE, -0.1, 0],
  tool: [0, 0, 0, -0.5, -1.15, 0],
  drape: [0.3, 0],
})

// ── 1타: 오른쪽 뒤에서 왼쪽으로 쓸어 친다 ──
const LOAD_R = pose(IDLE, {
  hips: [-0.12, 0.8, 0.04, 0.5, 0.02, 0.05],
  spine: [0.25, 0.04, 0],
  chest: [0.35, 0.04, 0],
  head: [-0.9, 0.02, 0],
  handR: [-0.22, 1.3, 0.55],
  elbowR: [-0.6, -0.6, 0.6],
  handL: [0.36, 1.12, -0.12],
  elbowL: [0, -1, -0.6],
  footR: [-0.36, ANKLE, 0.2, 0.7],
  footL: [0.3, ANKLE, -0.14, 0],
  tool: [0, 0, 0, 2.35, 0.95, -0.8],
})
/** 끝까지 뒤로 뺀 자리. 무거운 머리가 손보다 더 처져 있다 */
const LOAD_R_DEEP = pose(LOAD_R, {
  hips: [-0.15, 0.785, 0.05, 0.62, 0, 0.06],
  chest: [0.45, 0.02, 0],
  handR: [-0.26, 1.27, 0.52],
  tool: [0, 0, 0, 2.55, 1.12, -0.8],
})
/**
 * 타격: 앞발에 몸을 싣고 오른쪽에서 앞으로 쓸어 쳤다. 메머리의 앞면이 몸에서 1.3 m, 높이 1.0 m에 온다.
 * 굳은 왼팔은 뒤로 뻗어 무게를 맞춘다.
 */
const HIT_1 = pose(IDLE, {
  hips: [0.24, 0.755, 0.04, -0.5, 0.2, 0.04],
  spine: [-0.18, 0.16, 0],
  chest: [-0.3, 0.14, 0.06],
  head: [0.85, -0.34, 0],
  handR: [0.52, 1.02, 0.4],
  elbowR: [-0.5, -0.6, 0.9],
  handL: [-0.42, 0.98, -0.5],
  elbowL: [-0.4, 0.7, -0.5],
  footR: [0.44, ANKLE, 0.16, 0.12],
  footL: [-0.46, ANKLE + 0.03, -0.18, -0.55],
  // 팔이 다 뻗어 자루가 앞으로 곧게 나가고, 메머리가 그 끝에 직각으로 놓여 T자로 읽힌다
  tool: [0, 0, 0, -0.2, 1.5, -Math.PI / 2],
  drape: [-0.62, 0.12],
})
/** 지나간 망치가 왼쪽으로 몸을 끌고 간다 */
const FOLLOW_1 = pose(HIT_1, {
  hips: [0.26, 0.75, -0.02, -0.72, 0.18, -0.06],
  spine: [-0.24, 0.14, -0.04],
  chest: [-0.42, 0.12, -0.04],
  head: [1.1, -0.26, 0],
  handR: [0.44, 0.98, -0.16],
  elbowR: [0.1, -0.7, 0.9],
  handL: [-0.36, 1.02, -0.52],
  tool: [0, 0, 0, -1.9, 1.5, -Math.PI / 2],
  drape: [-0.4, -0.3],
})
/** 왼쪽에 늘어뜨린 채 숨을 고른다. 여기서 2타로 이어진다 */
const REST_L = pose(FOLLOW_1, {
  hips: [0.08, 0.8, 0, -0.42, 0.08, -0.02],
  spine: [-0.12, 0.1, 0],
  chest: [-0.24, 0.1, 0],
  head: [0.62, -0.14, 0],
  handR: [0.3, 0.92, -0.08],
  handL: [-0.14, 0.92, -0.5],
  footL: [-0.3, ANKLE, -0.18, -0.5],
  footR: [0.28, ANKLE, 0.17, 0.12],
  tool: [0, 0, 0, -2.05, 1.86, -Math.PI / 2],
  drape: [0.02, 0],
})

// ── 2타: 왼쪽 뒤에서 오른쪽으로 되받아 친다 ──
const LOAD_L = pose(REST_L, {
  hips: [-0.1, 0.79, -0.03, -0.68, 0.0, -0.05],
  spine: [-0.26, 0.04, 0],
  chest: [-0.46, 0.02, 0],
  head: [1.1, 0, 0],
  handR: [0.06, 1.14, -0.3],
  elbowR: [0.5, -0.6, 0.6],
  handL: [-0.2, 1.1, -0.44],
  elbowL: [-0.8, -0.4, -0.6],
  footL: [-0.36, ANKLE, -0.2, -0.7],
  footR: [0.24, ANKLE, 0.16, 0],
  tool: [0, 0, 0, -2.75, 1.12, Math.PI / 2],
})
const HIT_2 = pose(HIT_1, {
  hips: [0.24, 0.755, -0.03, 0.34, 0.2, -0.04],
  spine: [0.12, 0.16, 0],
  chest: [0.16, 0.14, -0.05],
  head: [-0.52, -0.34, 0],
  handR: [0.54, 1.04, 0.2],
  elbowR: [-0.3, -0.8, 0.7],
  handL: [-0.4, 1.02, -0.42],
  footL: [0.44, ANKLE, -0.17, -0.1],
  footR: [-0.44, ANKLE + 0.03, 0.18, 0.6],
  tool: [0, 0, 0, 0.12, 1.5, Math.PI / 2],
  drape: [-0.62, -0.12],
})
const FOLLOW_2 = pose(HIT_2, {
  hips: [0.24, 0.755, 0.02, 0.72, 0.16, 0.07],
  spine: [0.24, 0.12, 0.04],
  chest: [0.42, 0.1, 0.05],
  head: [-1.1, -0.24, 0],
  handR: [0.2, 1.06, 0.66],
  elbowR: [-0.7, -0.6, 0.4],
  handL: [0.3, 1.0, -0.36],
  elbowL: [-0.2, -0.8, -0.8],
  tool: [0, 0, 0, 1.8, 1.42, Math.PI / 2],
  drape: [-0.4, 0.3],
})
const REST_R = pose(FOLLOW_2, {
  hips: [0.06, 0.8, 0.02, 0.4, 0.06, 0.04],
  spine: [0.12, 0.08, 0],
  chest: [0.24, 0.08, 0],
  head: [-0.62, -0.12, 0],
  handR: [0.12, 0.94, 0.56],
  handL: [0.2, 0.96, -0.36],
  footL: [0.28, ANKLE, -0.17, -0.1],
  footR: [-0.3, ANKLE, 0.18, 0.6],
  tool: [0, 0, 0, 1.98, 1.84, Math.PI / 2],
  drape: [0.02, 0],
})

// ── 3타: 두 손으로 머리 위에서 아래로 ──
const LOAD_UP = pose(IDLE, {
  hips: [-0.1, 0.86, 0, 0.12, -0.12, 0],
  spine: [0.06, -0.12, 0],
  chest: [0.06, -0.16, 0],
  head: [-0.16, 0.12, 0],
  handR: [0.02, 1.68, 0.14],
  elbowR: [0.5, 0.1, 1],
  handL: [0.06, 1.6, 0.0],
  elbowL: [0.5, 0.1, -1],
  footL: [0.18, ANKLE, -0.18, -0.1],
  footR: [-0.34, ANKLE + 0.02, 0.18, 0.5],
  tool: [0, 0, 0, 0, -1.25, 0],
  drape: [0.12, 0],
})
const LOAD_UP_DEEP = pose(LOAD_UP, {
  hips: [-0.13, 0.85, 0, 0.14, -0.2, 0],
  chest: [0.06, -0.24, 0],
  handR: [-0.05, 1.66, 0.14],
  handL: [0, 1.58, 0.0],
  tool: [0, 0, 0, 0, -1.75, 0],
})
const HIT_3 = pose(IDLE, {
  hips: [0.26, 0.7, 0, -0.08, 0.34, 0],
  spine: [-0.04, 0.22, 0],
  chest: [-0.06, 0.22, 0],
  head: [0.1, -0.5, 0],
  handR: [0.66, 0.96, 0.1],
  elbowR: [-0.4, -0.3, 1],
  handL: [0.56, 1.02, -0.04],
  elbowL: [-0.4, -0.3, -1],
  footR: [-0.46, ANKLE + 0.03, 0.18, 0.45],
  footL: [0.5, ANKLE, -0.18, -0.05],
  tool: [0, 0, 0, 0, 1.72, 0],
  drape: [-0.6, 0],
})
/** 땅에 박히고 몸이 그 위로 접힌다 */
const FOLLOW_3 = pose(HIT_3, {
  hips: [0.24, 0.6, 0, -0.06, 0.52, 0],
  chest: [-0.06, 0.3, 0],
  handR: [0.68, 0.72, 0.1],
  handL: [0.58, 0.82, -0.04],
  tool: [0, 0, 0, 0, 2.22, 0],
  drape: [-0.25, 0],
})
const REST_LOW = pose(FOLLOW_3, {
  hips: [0.06, 0.74, 0, 0.05, 0.24, 0],
  spine: [0, 0.14, 0],
  chest: [0, 0.14, 0],
  head: [0, -0.3, 0],
  handR: [0.44, 0.84, 0.22],
  handL: [0.16, 0.92, -0.4],
  elbowL: [-1, -0.2, -0.6],
  footR: [-0.3, ANKLE, 0.18, 0.5],
  footL: [0.34, ANKLE, -0.18, -0.05],
  tool: [0, 0, 0, 0.15, 2.1, 0],
  drape: [0, 0],
})

// ── 강공격: 등 뒤 바닥까지 끌어내렸다가 온몸으로 넘긴다 ──
const CHARGE = pose(IDLE, {
  hips: [-0.22, 0.7, 0.03, 0.42, -0.16, 0.06],
  spine: [0.14, -0.08, 0],
  chest: [0.24, -0.1, 0],
  head: [-0.7, 0.24, 0],
  handR: [-0.38, 1.16, 0.4],
  elbowR: [-0.4, 0.2, 1],
  handL: [-0.12, 1.34, 0.1],
  elbowL: [0.7, 0.2, -0.8],
  footR: [-0.5, ANKLE, 0.2, 0.8],
  footL: [0.24, ANKLE, -0.16, -0.05],
  // 머리가 등 뒤로 떨어져 바닥을 스친다
  tool: [0, 0, 0, -0.42, -2.0, 0],
  drape: [0.2, 0],
})
const HEAVY_HIT = pose(HIT_3, {
  hips: [0.42, 0.62, 0, -0.1, 0.46, 0],
  spine: [-0.04, 0.26, 0],
  chest: [-0.06, 0.26, 0],
  handR: [0.92, 0.82, 0.1],
  handL: [0.82, 0.9, -0.04],
  footR: [-0.4, ANKLE + 0.05, 0.18, 0.4],
  footL: [0.72, ANKLE, -0.18, -0.05],
  tool: [0, 0, 0, 0, 2.02, 0],
})
const HEAVY_SINK = pose(HEAVY_HIT, {
  hips: [0.4, 0.54, 0, -0.06, 0.62, 0],
  handR: [0.92, 0.7, 0.1],
  handL: [0.82, 0.8, -0.04],
  tool: [0, 0, 0, 0, 2.2, 0],
  drape: [-0.2, 0],
})
/** 박힌 메를 두 손으로 비틀어 뽑는다 */
const HEAVY_WRENCH = pose(HEAVY_SINK, {
  hips: [0.14, 0.68, 0.02, 0.12, 0.2, 0.05],
  chest: [0.04, 0.12, 0],
  head: [0, -0.3, 0],
  handR: [0.62, 0.92, 0.16],
  handL: [0.5, 1.0, 0.0],
  footL: [0.5, ANKLE, -0.18, -0.05],
  tool: [0, 0, 0, 0.05, 2.16, 0],
})

// ── 담금: 높이 들어 두 손으로 내리꽂는다 ──
const QUENCH_RAISE = pose(LOAD_UP, {
  hips: [0, 0.88, 0, 0, -0.1, 0],
  handR: [0.16, 1.78, 0.12],
  handL: [0.18, 1.68, -0.06],
  footR: [0.2, ANKLE + 0.03, 0.28, 0.45],
  footL: [-0.32, ANKLE, -0.22, -0.5],
  tool: [0, 0, 0, 0, -0.95, 0],
})
/** 두 다리를 벌려 버티고 위에서 내리꽂았다 */
const PLUNGE = pose(IDLE, {
  hips: [0.02, 0.68, 0, 0, 0.42, 0],
  spine: [0, 0.22, 0],
  chest: [-0.1, 0.2, 0],
  head: [0.1, -0.3, 0],
  handR: [0.6, 0.98, 0.1],
  elbowR: [-0.4, -0.3, 1],
  handL: [0.68, 0.86, -0.06],
  elbowL: [-0.4, -0.3, -1],
  footR: [0.24, ANKLE, 0.3, 0.45],
  footL: [-0.36, ANKLE, -0.24, -0.5],
  tool: [0, 0, 0, 0, 2.05, 0],
  drape: [-0.3, 0],
})
const PLUNGE_LEAN = pose(PLUNGE, {
  hips: [-0.04, 0.7, 0, 0, 0.3, 0],
  head: [0.2, -0.1, 0],
  drape: [-0.1, 0],
})

// ── 스킬 ──
/** 울림쇠: 발 앞의 땅을 곧게 내려찍는다 */
const RING_HIT = pose(HIT_3, {
  hips: [0.08, 0.62, 0, 0, 0.42, 0],
  handR: [0.52, 0.78, 0.1],
  handL: [0.46, 0.88, -0.05],
  footR: [-0.2, ANKLE, 0.28, 0.5],
  footL: [0.24, ANKLE, -0.28, -0.35],
  tool: [0, 0, 0, 0, 2.3, 0],
})
/** 풀무 숨: 굳은 왼손바닥을 앞으로 내질러 바람을 민다 */
const BREATH_LOAD = pose(LOAD_R, {
  hips: [-0.2, 0.76, 0.02, 0.6, -0.08, 0.04],
  handL: [-0.08, 1.08, -0.42],
  elbowL: [-1, 0, -0.5],
  chest: [0.5, -0.08, 0],
})
const BREATH_HIT = pose(IDLE, {
  hips: [0.22, 0.74, 0, -0.32, 0.22, 0],
  spine: [0.1, 0.12, 0],
  chest: [0.36, 0.1, 0],
  head: [-0.1, -0.24, 0],
  handL: [0.72, 1.16, -0.16],
  elbowL: [-0.4, -0.6, -0.8],
  handR: [-0.24, 0.98, 0.56],
  elbowR: [-0.8, -0.2, 0.5],
  footL: [0.48, ANKLE, -0.17, -0.05],
  footR: [-0.42, ANKLE + 0.02, 0.2, 0.6],
  tool: [0, 0, 0, 2.7, 1.25, 0],
  drape: [-0.7, 0],
})

/** 불똥 뿌리기: 메를 뒤로 끌어 바닥에 대었다가, 앞으로 퍼 올리듯 쓸어 불똥을 흩뿌린다 */
const CAST_LOAD = pose(LOAD_R_DEEP, {
  hips: [-0.16, 0.66, 0.06, 0.7, 0.16, 0.08],
  spine: [0.28, 0.14, 0],
  chest: [0.44, 0.1, 0],
  head: [-1.05, -0.18, 0],
  handR: [-0.3, 0.86, 0.5],
  elbowR: [-0.6, 0.2, 1],
  footR: [-0.48, ANKLE, 0.24, 0.9],
  footL: [0.3, ANKLE, -0.2, 0.1],
  tool: [0, 0, 0, 2.6, 1.95, -1.1],
})
const CAST_HIT = pose(HIT_1, {
  hips: [0.26, 0.72, 0.03, -0.3, 0.14, 0.02],
  spine: [-0.1, 0.06, 0],
  chest: [-0.16, 0.02, 0.04],
  head: [0.5, -0.2, 0],
  handR: [0.62, 1.12, 0.3],
  tool: [0, 0, 0, -0.1, 1.32, -Math.PI / 2],
  drape: [-0.7, 0.1],
})
const CAST_END = pose(CAST_HIT, {
  hips: [0.24, 0.78, -0.02, -0.62, 0.06, -0.05],
  spine: [-0.2, -0.02, 0],
  chest: [-0.36, -0.06, -0.04],
  head: [0.92, -0.06, 0],
  handR: [0.36, 1.36, -0.12],
  elbowR: [0.2, -0.6, 0.9],
  tool: [0, 0, 0, -1.35, 0.85, -Math.PI / 2],
  drape: [-0.4, -0.2],
})
/** 모루 서기: 낮게 벌려 딛고 메를 몸 앞에 세워 두 손으로 버틴다. 메머리가 모루처럼 가슴 앞에 놓인다 */
const STANCE = pose(IDLE, {
  hips: [-0.06, 0.64, 0, 0, 0.16, 0],
  spine: [0, 0.12, 0],
  chest: [0, 0.1, 0],
  head: [0, -0.2, 0],
  handR: [0.44, 0.8, 0.16],
  elbowR: [-0.5, -0.4, 1],
  handL: [0.5, 1.12, -0.12],
  elbowL: [-0.4, -0.2, -1],
  footR: [-0.34, ANKLE, 0.32, 0.6],
  footL: [0.28, ANKLE, -0.3, -0.25],
  tool: [0, 0, 0, 0, 0.16, 0],
  drape: [0.12, 0],
})
/** 받아친 순간. 맞받은 메가 앞으로 밀려 나간다 */
const PARRY = pose(STANCE, {
  hips: [0.16, 0.66, 0, -0.1, 0.24, 0],
  chest: [-0.1, 0.14, 0],
  handR: [0.66, 0.92, 0.14],
  handL: [0.66, 1.16, -0.12],
  footL: [0.44, ANKLE, -0.26, -0.2],
  tool: [0, 0, 0, 0, 0.7, 0],
  drape: [-0.5, 0],
})
/** 아무것도 받지 못했다. 버티던 힘이 빠져 메가 앞으로 처진다 */
const SPENT = pose(STANCE, {
  hips: [0.02, 0.7, 0, 0.06, 0.26, 0.03],
  chest: [0, 0.18, 0],
  head: [0, 0.16, 0],
  handR: [0.4, 0.78, 0.2],
  handL: [0.42, 0.9, -0.16],
  tool: [0, 0, 0, 0.2, 1.7, 0],
  drape: [0.2, 0],
})

// ── 몸 ──
/** 몸을 말았다. 온몸의 회전은 tumble이 한다 */
const TUCK = pose(IDLE, {
  hips: [-0.12, 0.42, 0, 0.1, 0.35, 0],
  spine: [0, 0.55, 0],
  chest: [0, 0.5, 0],
  head: [0, 0.6, 0],
  handR: [0.32, 0.5, 0.26],
  elbowR: [-0.2, 0, 1],
  handL: [0.32, 0.46, -0.24],
  elbowL: [-0.2, 0, -1],
  footR: [0.16, 0.16, 0.13, 0],
  footL: [0.1, 0.14, -0.13, 0],
  // 종메는 몸에 붙여 함께 구른다
  tool: [0, 0, 0, -1.3, 1.45, 0],
  drape: [0.5, 0],
})
const DIVE = pose(TUCK, {
  hips: [0.02, 0.62, 0, 0.1, 0.6, 0],
  handR: [0.5, 0.6, 0.24],
  handL: [0.52, 0.56, -0.22],
  footR: [-0.42, 0.18, 0.12, 0],
  footL: [-0.24, 0.12, -0.12, 0],
})
const RISE = pose(RUN, {
  hips: [0.0, 0.66, 0, 0.06, 0.34, 0],
  handL: [0.3, 0.7, -0.36],
  footR: [-0.26, ANKLE, 0.12, 0.2],
  footL: [0.24, ANKLE, -0.12, 0],
})
const DRINK = pose(IDLE, {
  hips: [-0.05, 0.845, 0.02, 0.12, -0.06, 0.02],
  chest: [-0.04, -0.08, 0],
  head: [-0.05, -0.42, 0],
  handL: [0.2, 1.52, -0.06],
  elbowL: [0.5, -0.3, -1],
})
const REACH_FLASK = pose(IDLE, {
  handL: [0.02, 0.9, -0.3],
  chest: [0.05, 0.08, -0.04],
  head: [0.1, 0.12, 0],
})
const STAGGER = pose(IDLE, {
  hips: [-0.2, 0.76, 0, 0.2, -0.3, 0.06],
  spine: [0.05, -0.16, 0],
  chest: [0.1, -0.18, 0.08],
  head: [0, 0.34, 0.1],
  handR: [0.02, 1.02, 0.6],
  elbowR: [-0.8, 0.2, 0.6],
  handL: [0.34, 1.24, -0.5],
  footR: [-0.46, ANKLE, 0.2, 0.4],
  footL: [0.14, ANKLE + 0.05, -0.18, -0.1],
  tool: [0, 0, 0, -0.9, -1.5, 0],
  drape: [-0.45, 0],
})
/** 웅크려 충격을 삼킨다. 여기서 몸을 세운다 */
const BRACE = pose(IDLE, {
  hips: [-0.14, 0.72, 0, 0.1, 0.18, 0],
  spine: [0, 0.16, 0],
  chest: [0, 0.14, 0],
  head: [0, -0.1, 0],
  handL: [0.3, 0.86, -0.3],
  footR: [-0.4, ANKLE, 0.2, 0.5],
  footL: [0.18, ANKLE, -0.18, -0.1],
  drape: [0.15, 0],
})
/** 무릎을 꿇고 종메에 기댄다 */
const KNEEL = pose(IDLE, {
  hips: [-0.12, 0.46, 0, 0.05, 0.1, 0],
  spine: [0, 0.16, 0],
  chest: [0, 0.22, 0],
  head: [0, 0.4, 0],
  handR: [0.42, 0.86, 0.2],
  elbowR: [-0.2, -0.4, 1],
  handL: [0.2, 0.52, -0.3],
  footR: [-0.48, 0.1, 0.16, 0.1],
  footL: [-0.46, 0.1, -0.16, -0.1],
  tool: [0, 0, 0, 0.1, 2.35, 0],
  drape: [0.1, 0],
})
/** 앞으로 엎어졌다. 종메는 손에서 떨어져 옆에 눕는다 */
const FALLEN = pose(KNEEL, {
  hips: [0.0, 0.17, 0, 0.12, 1.42, 0.1],
  spine: [0.05, 0.06, 0.04],
  chest: [0.1, 0.04, 0.06],
  head: [0.5, -0.1, 0.2],
  handR: [0.72, 0.1, 0.5],
  elbowR: [0, 0.4, 1],
  handL: [0.5, 0.09, -0.46],
  elbowL: [0, 0.4, -1],
  footR: [-0.74, 0.08, 0.2, 0.5],
  footL: [-0.68, 0.08, -0.18, -0.6],
  tool: [0, 0, 0, 0.6, 1.63, 0.4],
  drape: [1.42, 0],
})

// ── 뾰족메: 어깨 위에서 비스듬히 내리찍는다. 호가 좁고 곧다 ──
const CHOP_LOAD_R = pose(LOAD_R, {
  hips: [-0.14, 0.82, 0.03, 0.42, -0.06, 0.05],
  spine: [0.2, -0.06, 0],
  chest: [0.3, -0.08, 0],
  head: [-0.75, 0.08, 0],
  handR: [-0.12, 1.54, 0.42],
  elbowR: [-0.4, 0, 1],
  handL: [0.42, 1.2, -0.16],
  tool: [0, 0, 0, -0.35, -1.0, 0],
})
const CHOP_LOAD_R_DEEP = pose(CHOP_LOAD_R, {
  hips: [-0.17, 0.81, 0.04, 0.5, -0.1, 0.06],
  handR: [-0.17, 1.52, 0.42],
  tool: [0, 0, 0, -0.3, -1.2, 0],
})
const CHOP_1 = pose(HIT_1, {
  hips: [0.28, 0.74, 0.02, -0.42, 0.26, 0.02],
  chest: [-0.24, 0.2, 0.04],
  head: [0.7, -0.42, 0],
  handR: [0.6, 1.08, 0.26],
  elbowR: [-0.4, -0.5, 1],
  tool: [0, 0, 0, -0.1, 1.48, -0.35],
})
const CHOP_1_END = pose(CHOP_1, {
  hips: [0.28, 0.7, -0.02, -0.6, 0.32, -0.04],
  chest: [-0.36, 0.22, -0.04],
  handR: [0.56, 0.8, -0.06],
  tool: [0, 0, 0, -0.5, 2.05, -0.5],
  drape: [-0.4, -0.2],
})
const CHOP_LOAD_L = pose(LOAD_L, {
  hips: [-0.1, 0.82, -0.03, -0.55, -0.06, -0.05],
  spine: [-0.22, -0.04, 0],
  chest: [-0.34, -0.08, 0],
  head: [0.9, 0.06, 0],
  handR: [0.1, 1.5, -0.14],
  elbowR: [0.7, -0.1, 0.8],
  tool: [0, 0, 0, 0.3, -1.15, 0],
})
const CHOP_2 = pose(HIT_2, {
  hips: [0.28, 0.74, -0.02, 0.28, 0.26, -0.03],
  chest: [0.14, 0.2, -0.04],
  head: [-0.42, -0.42, 0],
  handR: [0.6, 1.08, 0.16],
  tool: [0, 0, 0, 0.08, 1.48, 0.35],
})
const CHOP_2_END = pose(CHOP_2, {
  hips: [0.28, 0.7, 0.02, 0.5, 0.3, 0.05],
  chest: [0.32, 0.2, 0.04],
  handR: [0.46, 0.82, 0.42],
  elbowR: [-0.6, -0.4, 0.8],
  tool: [0, 0, 0, 0.6, 2.05, 0.5],
  drape: [-0.4, 0.2],
})

// ── 넓적메: 온몸을 감았다가 낮게 휩쓴다. 메가 지나간 뒤에도 몸이 끌려간다 ──
const SWEEP_LOAD_R = pose(LOAD_R_DEEP, {
  hips: [-0.2, 0.74, 0.06, 0.85, 0.06, 0.08],
  spine: [0.32, 0.08, 0],
  chest: [0.52, 0.06, 0],
  head: [-1.25, -0.04, 0],
  handR: [-0.34, 1.12, 0.5],
  footR: [-0.46, ANKLE, 0.24, 0.9],
  tool: [0, 0, 0, 2.75, 1.4, -1.1],
})
const SWEEP_1 = pose(HIT_1, {
  hips: [0.28, 0.68, 0.05, -0.6, 0.28, 0.06],
  chest: [-0.34, 0.18, 0.08],
  handR: [0.56, 0.96, 0.4],
  footR: [0.52, ANKLE, 0.18, 0.12],
  footL: [-0.54, ANKLE + 0.04, -0.2, -0.6],
  tool: [0, 0, 0, -0.15, 1.56, -Math.PI / 2],
})
const SWEEP_1_END = pose(FOLLOW_1, {
  hips: [0.26, 0.68, -0.04, -1.05, 0.2, -0.1],
  chest: [-0.5, 0.14, -0.06],
  head: [1.4, -0.2, 0],
  handR: [0.3, 1.02, -0.3],
  tool: [0, 0, 0, -2.45, 1.44, -Math.PI / 2],
})
const SWEEP_LOAD_L = pose(LOAD_L, {
  hips: [-0.14, 0.74, -0.05, -1.0, 0.04, -0.07],
  chest: [-0.56, 0.05, 0],
  head: [1.45, -0.02, 0],
  tool: [0, 0, 0, -2.95, 1.38, Math.PI / 2],
})
const SWEEP_2 = pose(HIT_2, {
  hips: [0.28, 0.68, -0.04, 0.42, 0.28, -0.06],
  handR: [0.56, 0.98, 0.22],
  footL: [0.52, ANKLE, -0.18, -0.1],
  footR: [-0.52, ANKLE + 0.04, 0.2, 0.65],
  tool: [0, 0, 0, 0.1, 1.56, Math.PI / 2],
})
const SWEEP_2_END = pose(FOLLOW_2, {
  hips: [0.26, 0.68, 0.04, 1.0, 0.18, 0.1],
  chest: [0.5, 0.12, 0.06],
  head: [-1.4, -0.18, 0],
  tool: [0, 0, 0, 2.3, 1.42, Math.PI / 2],
})
/** 3타는 200도다. 두 손으로 쥐고 등 뒤에서 등 뒤까지 돈다 */
const WHIRL_LOAD = pose(SWEEP_LOAD_R, {
  hips: [-0.22, 0.68, 0.06, 1.15, 0.1, 0.1],
  chest: [0.6, 0.1, 0],
  handL: [-0.12, 1.08, 0.3],
  elbowL: [0.6, -0.4, -0.6],
  tool: [0, 0, 0, 3.1, 1.5, -1.3],
})
const WHIRL_HIT = pose(SWEEP_1, {
  hips: [0.34, 0.62, 0.02, -0.5, 0.32, 0.04],
  handR: [0.66, 0.98, 0.24],
  handL: [0.54, 1.0, 0.1],
  elbowL: [0, -0.6, -0.8],
})
const WHIRL_END = pose(SWEEP_1_END, {
  hips: [0.28, 0.64, -0.06, -1.35, 0.22, -0.12],
  chest: [-0.6, 0.16, -0.06],
  handR: [0.1, 1.06, -0.42],
  handL: [-0.06, 1.0, -0.5],
  tool: [0, 0, 0, -2.95, 1.42, -Math.PI / 2],
  drape: [-0.4, -0.5],
})

// ── 쌍메: 자루의 가운데를 쥐고 한쪽으로 계속 돌린다. 위쪽 머리, 아래쪽 머리, 한 바퀴의 차례다 ──
const SPIN_LOAD_1 = pose(LOAD_R, {
  hips: [-0.06, 0.8, 0.02, 0.36, 0.06, 0.03],
  chest: [0.28, 0.06, 0],
  head: [-0.6, -0.02, 0],
  handR: [0.04, 1.28, 0.46],
  handL: [0.3, 1.16, -0.3],
  footR: [-0.24, ANKLE, 0.18, 0.5],
  footL: [0.22, ANKLE, -0.15, 0],
  tool: [0, 0, 0, 1.85, 1.1, -1.2],
})
const SPIN_1 = pose(HIT_1, {
  hips: [0.18, 0.77, 0.02, -0.34, 0.16, 0.02],
  chest: [-0.2, 0.12, 0.03],
  head: [0.56, -0.28, 0],
  handR: [0.6, 1.1, 0.26],
  handL: [0.24, 1.14, -0.34],
  elbowL: [-0.6, -0.8, -0.4],
  footR: [0.32, ANKLE, 0.16, 0.12],
  footL: [-0.3, ANKLE + 0.02, -0.17, -0.4],
  tool: [0, 0, 0, -0.05, 1.4, -Math.PI / 2],
})
const SPIN_1_END = pose(SPIN_1, {
  hips: [0.18, 0.78, 0, -0.44, 0.14, -0.02],
  handR: [0.5, 1.12, 0.02],
  tool: [0, 0, 0, -1.3, 1.5, -Math.PI / 2],
  drape: [-0.3, -0.2],
})
const SPIN_LOAD_2 = pose(SPIN_1_END, {
  hips: [0.02, 0.8, 0, -0.3, 0.04, 0],
  handR: [0.3, 1.2, 0.02],
  footR: [0.12, ANKLE, 0.16, 0.12],
  tool: [0, 0, 0, -1.7, 1.6, -Math.PI / 2],
})
/** 자루의 아래쪽 머리가 앞으로 돌아 나온다 */
const SPIN_2 = pose(SPIN_1, {
  hips: [0.24, 0.76, -0.02, 0.3, 0.16, -0.02],
  spine: [0.12, 0.14, 0],
  chest: [0.2, 0.12, -0.03],
  head: [-0.5, -0.28, 0],
  handR: [0.8, 1.06, 0.12],
  footL: [0.34, ANKLE, -0.17, -0.1],
  footR: [-0.3, ANKLE + 0.02, 0.18, 0.5],
  tool: [0, 0, 0, -3.1, 1.66, -Math.PI / 2],
})
const SPIN_2_END = pose(SPIN_2, {
  hips: [0.22, 0.77, 0, 0.1, 0.14, 0],
  handR: [0.66, 1.14, 0.2],
  tool: [0, 0, 0, -4.2, 1.5, -Math.PI / 2],
})
const SPIN_LOAD_3 = pose(SPIN_LOAD_1, {
  hips: [-0.06, 0.74, 0.02, 0.7, 0.08, 0.05],
  chest: [0.4, 0.08, 0],
  head: [-1, -0.04, 0],
  handR: [0.02, 1.22, 0.5],
  tool: [0, 0, 0, -4.3, 1.4, -Math.PI / 2],
})
const SPIN_3 = pose(SPIN_1, {
  hips: [0.3, 0.7, 0.02, -0.6, 0.24, 0.03],
  chest: [-0.3, 0.16, 0.05],
  head: [0.85, -0.34, 0],
  handR: [0.66, 1.0, 0.24],
  footR: [0.44, ANKLE, 0.18, 0.12],
  footL: [-0.4, ANKLE + 0.03, -0.18, -0.5],
  tool: [0, 0, 0, -6.35, 1.5, -Math.PI / 2],
})
const SPIN_3_END = pose(SPIN_3, {
  hips: [0.28, 0.7, -0.02, -0.95, 0.2, -0.05],
  chest: [-0.45, 0.14, -0.04],
  handR: [0.4, 1.0, -0.24],
  tool: [0, 0, 0, -8.4, 1.5, -Math.PI / 2],
  drape: [-0.35, -0.35],
})

const LIGHTS: Record<HeadId, Lights> = {
  'head.pick': {
    light1: track([
      { at: 0, pose: REST_R, ease: 'even' },
      { at: 0.72, pose: CHOP_LOAD_R, ease: 'out' },
      { at: 1, pose: CHOP_LOAD_R_DEEP, ease: 'soft' },
      { at: 2, pose: CHOP_1, ease: 'in' },
      { at: 2.26, pose: CHOP_1_END, ease: 'out' },
      { at: 3, pose: REST_L, ease: 'soft' },
    ]),
    light2: track([
      { at: 0, pose: REST_L, ease: 'even' },
      { at: 1, pose: CHOP_LOAD_L, ease: 'out' },
      { at: 2, pose: CHOP_2, ease: 'in' },
      { at: 2.26, pose: CHOP_2_END, ease: 'out' },
      { at: 3, pose: REST_R, ease: 'soft' },
    ]),
    light3: track([
      { at: 0, pose: REST_R, ease: 'even' },
      { at: 0.75, pose: LOAD_UP, ease: 'out' },
      { at: 1, pose: LOAD_UP_DEEP, ease: 'soft' },
      { at: 2, pose: HIT_3, ease: 'in' },
      { at: 2.18, pose: FOLLOW_3, ease: 'out' },
      { at: 2.45, pose: FOLLOW_3, ease: 'even' },
      { at: 3, pose: REST_LOW, ease: 'soft' },
    ]),
  },
  'head.broad': {
    light1: track([
      { at: 0, pose: REST_R, ease: 'even' },
      { at: 0.7, pose: LOAD_R, ease: 'out' },
      { at: 1, pose: SWEEP_LOAD_R, ease: 'soft' },
      { at: 2, pose: SWEEP_1, ease: 'in' },
      { at: 2.4, pose: SWEEP_1_END, ease: 'out' },
      { at: 3, pose: REST_L, ease: 'soft' },
    ]),
    light2: track([
      { at: 0, pose: REST_L, ease: 'even' },
      { at: 0.7, pose: LOAD_L, ease: 'out' },
      { at: 1, pose: SWEEP_LOAD_L, ease: 'soft' },
      { at: 2, pose: SWEEP_2, ease: 'in' },
      { at: 2.4, pose: SWEEP_2_END, ease: 'out' },
      { at: 3, pose: REST_R, ease: 'soft' },
    ]),
    light3: track([
      { at: 0, pose: REST_R, ease: 'even' },
      { at: 0.7, pose: SWEEP_LOAD_R, ease: 'out' },
      { at: 1, pose: WHIRL_LOAD, ease: 'soft' },
      { at: 2, pose: WHIRL_HIT, ease: 'in' },
      { at: 2.45, pose: WHIRL_END, ease: 'out' },
      { at: 3, pose: REST_L, ease: 'soft' },
    ]),
  },
  'head.twin': {
    light1: track([
      { at: 0, pose: REST_R, ease: 'even' },
      { at: 1, pose: SPIN_LOAD_1, ease: 'out' },
      { at: 2, pose: SPIN_1, ease: 'in' },
      { at: 2.5, pose: SPIN_1_END, ease: 'out' },
      { at: 3, pose: SPIN_LOAD_2, ease: 'even' },
    ]),
    light2: track([
      { at: 0, pose: SPIN_LOAD_2, ease: 'even' },
      { at: 1, pose: SPIN_LOAD_2, ease: 'even' },
      { at: 2, pose: SPIN_2, ease: 'in' },
      { at: 2.5, pose: SPIN_2_END, ease: 'out' },
      { at: 3, pose: SPIN_LOAD_3, ease: 'even' },
    ]),
    light3: track([
      { at: 0, pose: SPIN_LOAD_3, ease: 'even' },
      { at: 1, pose: SPIN_LOAD_3, ease: 'even' },
      { at: 2, pose: SPIN_3, ease: 'in' },
      { at: 2.5, pose: SPIN_3_END, ease: 'out' },
      { at: 3, pose: REST_L, ease: 'soft' },
    ]),
  },
}
const HEAVY_SWING = track([
  { at: 1, pose: CHARGE, ease: 'even' },
  { at: 2, pose: HEAVY_HIT, ease: 'in' },
  { at: 2.12, pose: HEAVY_SINK, ease: 'out' },
  { at: 2.45, pose: HEAVY_SINK, ease: 'even' },
  { at: 2.8, pose: HEAVY_WRENCH, ease: 'soft' },
  { at: 3, pose: REST_LOW, ease: 'soft' },
])
const QUENCH_TRACK = track([
  { at: 0, pose: IDLE, ease: 'even' },
  { at: 0.85, pose: QUENCH_RAISE, ease: 'out' },
  { at: 1, pose: QUENCH_RAISE, ease: 'even' },
  { at: 2, pose: PLUNGE, ease: 'in' },
  // 꽂은 채 버티다가 28틱째부터 뽑는다
  { at: 2.42, pose: PLUNGE_LEAN, ease: 'soft' },
  { at: 2.8, pose: REST_LOW, ease: 'soft' },
  { at: 3, pose: REST_LOW, ease: 'even' },
])
const RING = track([
  { at: 0, pose: IDLE, ease: 'even' },
  { at: 1, pose: LOAD_UP_DEEP, ease: 'out' },
  { at: 2, pose: RING_HIT, ease: 'in' },
  { at: 2.4, pose: RING_HIT, ease: 'even' },
  { at: 3, pose: REST_LOW, ease: 'soft' },
])
const BREATH = track([
  { at: 0, pose: IDLE, ease: 'even' },
  { at: 1, pose: BREATH_LOAD, ease: 'out' },
  { at: 2, pose: BREATH_HIT, ease: 'in' },
  { at: 2.4, pose: BREATH_HIT, ease: 'even' },
  { at: 3, pose: REST_R, ease: 'soft' },
])
const CAST = track([
  { at: 0, pose: IDLE, ease: 'even' },
  { at: 1, pose: CAST_LOAD, ease: 'out' },
  { at: 2, pose: CAST_HIT, ease: 'in' },
  { at: 2.4, pose: CAST_END, ease: 'out' },
  { at: 3, pose: IDLE, ease: 'soft' },
])
const STAND = track([
  { at: 0, pose: IDLE, ease: 'even' },
  { at: 1, pose: STANCE, ease: 'out' },
  { at: 2, pose: STANCE, ease: 'even' },
  { at: 2.35, pose: SPENT, ease: 'soft' },
  { at: 2.6, pose: SPENT, ease: 'even' },
  { at: 3, pose: IDLE, ease: 'soft' },
])
// ── 점수로 익히는 스킬과 고개 제단의 둘 ──
/** 탕도 갈고리: 굳은 왼팔로 사슬을 던지고, 몸을 뒤로 젖혀 당긴다 */
const HOOK_THROW = pose(BREATH_HIT, { handL: [0.76, 1.3, -0.1], chest: [0.42, 0.04, 0] })
const HOOK_PULL = pose(BREATH_LOAD, {
  hips: [-0.22, 0.68, 0.02, 0.42, -0.22, 0.03],
  handL: [0.12, 0.96, -0.36],
  footL: [0.34, ANKLE, -0.18, 0],
})
/** 메몰이: 메머리를 앞세우고 어깨로 밀며 달린다 */
const RUSH_CROUCH = pose(LOAD_R, {
  hips: [-0.16, 0.66, 0.04, 0.5, 0.3, 0.05],
  handR: [-0.06, 0.92, 0.5],
  tool: [0, 0, 0, 2.2, 1.5, -0.6],
})
const RUSH_RAM = pose(RUN, {
  hips: [0.12, 0.68, 0, -0.1, 0.5, 0],
  chest: [-0.1, 0.16, 0],
  head: [0.1, -0.5, 0],
  handR: [0.62, 0.92, 0.18],
  handL: [0.5, 0.96, -0.14],
  tool: [0, 0, 0, -0.1, 1.5, 0],
  drape: [0.6, 0],
})
/** 쇳물 던지기: 바닥에서 퍼 올려 머리 위로 뿌린다 */
const SLAG_FLING = pose(CAST_HIT, {
  hips: [0.2, 0.8, 0.02, -0.2, -0.04, 0.02],
  head: [0.3, -0.24, 0],
  handR: [0.5, 1.5, 0.24],
  tool: [0, 0, 0, -0.1, 0.72, -0.5],
})
/** 불씨 두르기: 메를 세워 들고 두 팔을 벌린다 */
const CLOAK_OPEN = pose(IDLE, {
  hips: [0, 0.82, 0, 0, -0.12, 0],
  chest: [0, -0.14, 0],
  head: [0, -0.24, 0],
  handR: [0.16, 1.42, 0.58],
  handL: [0.16, 1.36, -0.6],
  elbowL: [-0.4, -0.7, -0.6],
  footR: [-0.06, ANKLE, 0.26, 0.5],
  footL: [0.08, ANKLE, -0.26, -0.4],
  tool: [0, 0, 0, 0.1, 0.1, 0],
})
/** 덧뜨임: 메머리를 가슴 앞에 뉘고 왼손으로 두드린다 */
const TAP_RAISE = pose(STANCE, { handL: [0.34, 1.52, -0.22], head: [0, 0.2, 0] })
const TAP = pose(STANCE, { handL: [0.46, 1.16, -0.02], head: [0, 0.3, 0] })
const strikeTrack = strikesFrom(IDLE)
/** 달리는 열 틱 내내 앞세운 자세다 */
const RUSH = track([
  { at: 0, pose: IDLE, ease: 'even' },
  { at: 1, pose: RUSH_CROUCH, ease: 'out' },
  { at: 1.25, pose: RUSH_RAM, ease: 'in' },
  { at: 2.1, pose: RUSH_RAM, ease: 'even' },
  { at: 3, pose: REST_LOW, ease: 'soft' },
])
// ── 담금장이의 고유 스킬 ──
/** 뛰어 내리치기: 웅크렸다가 떠올라 메를 등 뒤로 넘기고, 떨어지며 온몸으로 내려찍는다 */
const LEAP_CROUCH = pose(CHARGE, {
  hips: [-0.14, 0.52, 0.02, 0.3, 0.3, 0.04],
  chest: [0.16, 0.16, 0],
  head: [-0.4, -0.24, 0],
})
const LEAP_AIR = pose(LOAD_UP_DEEP, {
  hips: [0.02, 0.92, 0, 0.1, -0.22, 0],
  footR: [-0.42, 0.5, 0.16, 0.4],
  footL: [0.2, 0.46, -0.16, -0.05],
  drape: [-0.7, 0],
})
const LEAP_SLAM = track([
  { at: 0, pose: IDLE, ease: 'even' },
  { at: 0.6, pose: LEAP_CROUCH, ease: 'out' },
  { at: 1.1, pose: LEAP_AIR, ease: 'out' },
  { at: 1.7, pose: LEAP_AIR, ease: 'even' },
  { at: 2, pose: HEAVY_HIT, ease: 'in' },
  { at: 2.2, pose: HEAVY_SINK, ease: 'out' },
  { at: 2.6, pose: HEAVY_SINK, ease: 'even' },
  { at: 3, pose: REST_LOW, ease: 'soft' },
])
/** 온 불 벼림: 메를 두 손으로 높이 세워 들고 가슴을 편다 */
const FORGE_RAISE = pose(QUENCH_RAISE, {
  hips: [0, 0.87, 0, 0, -0.16, 0],
  chest: [0, -0.2, 0],
  head: [0, -0.34, 0],
  tool: [0, 0, 0, 0, 0.05, 0],
})
const SKILL_TRACKS: Partial<Record<SkillId, typeof RING>> = {
  'skill.leapSlam': LEAP_SLAM,
  'skill.steamBurst': strikeTrack(QUENCH_RAISE, RING_HIT, CLOAK_OPEN, IDLE),
  'skill.fullForge': strikeTrack(STANCE, FORGE_RAISE, FORGE_RAISE, IDLE),
  'skill.runnerHook': strikeTrack(BREATH_LOAD, HOOK_THROW, HOOK_PULL, IDLE),
  'skill.echoStake': strikeTrack(QUENCH_RAISE, PLUNGE, PLUNGE_LEAN, REST_LOW),
  'skill.hammerRush': RUSH,
  'skill.pinNail': strikeTrack(LOAD_UP_DEEP, HEAVY_HIT, HEAVY_SINK, REST_LOW),
  'skill.slagThrow': strikeTrack(CAST_LOAD, SLAG_FLING, CAST_END, IDLE),
  'skill.quenchSplash': strikeTrack(SWEEP_LOAD_R, SWEEP_1, SWEEP_1_END, REST_L),
  'skill.emberCloak': strikeTrack(STANCE, CLOAK_OPEN, CLOAK_OPEN, IDLE),
  'skill.addedTemper': strikeTrack(TAP_RAISE, TAP, TAP, IDLE),
  'skill.bellowsBreath': BREATH,
  'skill.sparkCast': CAST,
  'skill.anvilStance': STAND,
}
const ROLL_TRACK = track([
  { at: 0, pose: DIVE, ease: 'even' },
  { at: 1, pose: TUCK, ease: 'out' },
  { at: 2, pose: TUCK, ease: 'even' },
  { at: 3, pose: RISE, ease: 'soft' },
])
const FLASK_TRACK = track([
  { at: 0, pose: IDLE, ease: 'even' },
  { at: 1, pose: REACH_FLASK, ease: 'soft' },
  { at: 1.7, pose: DRINK, ease: 'out' },
  { at: 2.3, pose: DRINK, ease: 'even' },
  { at: 3, pose: IDLE, ease: 'soft' },
])
const STAGGER_TRACK = track([
  { at: 0, pose: STAGGER, ease: 'even' },
  { at: 1.1, pose: STAGGER, ease: 'even' },
  { at: 2.1, pose: BRACE, ease: 'soft' },
  { at: 3, pose: IDLE, ease: 'soft' },
])
const DEATH = track([
  { at: 0, pose: STAGGER, ease: 'even' },
  { at: 1, pose: KNEEL, ease: 'in' },
  { at: 2, pose: KNEEL, ease: 'even' },
  { at: 2.6, pose: FALLEN, ease: 'in' },
  { at: 3, pose: FALLEN, ease: 'even' },
])

const KIT: Kit = {
  hipHalf: FRAME.hipHalf,
  twoHands: true,
  idle: IDLE,
  run: RUN,
  swing: [0.3, 0.05],
  lights: LIGHTS,
  charge: CHARGE,
  heavy: HEAVY_SWING,
  quench: QUENCH_TRACK,
  skills: SKILL_TRACKS,
  other: RING,
  roll: ROLL_TRACK,
  flask: FLASK_TRACK,
  stagger: STAGGER_TRACK,
  death: DEATH,
  parry: PARRY,
}

export const smith: Visual = {
  height: 1.8,
  frame: FRAME,
  parts: PARTS,
  skirt: { bone: 'drape', rows: HEMS.smith },
  cycle: (speed) => 1 + 0.25 * Math.min(speed, 6),
  pose: poseOf(KIT),
}

/** 메머리마다의 담금장이. 몸과 동작은 같고 손에 든 것만 다르다 */
const BODY = PARTS.filter(({ shape }) => shape !== 'pickHead' && shape !== 'hammerHandle')
export const WEDGE = part('heldWedge', 'chest', 'none', false, {
  at: [-0.33, 0.1, -0.05],
  basis: turned(0, 0.1, 0.42),
})
const holding = (head: HeadId, ...carried: RigPart[]): Visual => ({
  ...{ ...smith, parts: [...BODY, ...HAMMERS[head], ...carried] },
})
/** 쐐기를 멘 담금장이. 쐐기문에 끼울 때까지 등에 멘다 */
export const smithCarrying: Readonly<Record<HeadId, Visual>> = {
  'head.broad': holding('head.broad', WEDGE),
  'head.pick': holding('head.pick', WEDGE),
  'head.twin': holding('head.twin', WEDGE),
}
export const smithWith: Readonly<Record<HeadId, Visual>> = {
  'head.broad': holding('head.broad'),
  'head.pick': holding('head.pick'),
  'head.twin': holding('head.twin'),
}

/** 굳은 왼팔이 부서져 내린 담금장이(엔딩). 쇠 속의 제 팔이 드러난다 */
export const FREED_ARM: Readonly<Record<string, RigPart>> = {
  ironUpperArm: part('sleeveUpper', 'upperArmL', 'upper', true),
  ironLowerArm: part('plainForearm', 'lowerArmL', 'upper', true),
  ironHand: part('plainFist', 'handL', 'upper', true),
}
const freed = (head: HeadId): Visual => ({
  ...{ ...smith, parts: smithWith[head].parts.map((each) => FREED_ARM[each.shape] ?? each) },
})
export const smithFreed: Readonly<Record<HeadId, Visual>> = {
  'head.broad': freed('head.broad'),
  'head.pick': freed('head.pick'),
  'head.twin': freed('head.twin'),
}

/** 때리는 머리가 자루에서 차지하는 높이(m). 궤적의 폭이다. 쌍메의 2타는 아래쪽 머리로 친다 */
export function strikingHead(head: HeadId, motion: string): readonly [low: number, high: number] {
  if (head === 'head.broad') return [0.52, 1.14]
  if (head === 'head.pick') return [0.69, 0.99]
  return motion === 'light2' ? [-0.2, -0.5] : [0.6, 0.9]
}
