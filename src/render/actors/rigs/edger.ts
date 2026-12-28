// 날벼림이: 두 손에 거꾸로 쥔 끌날과 뒤로 날리는 띠(04의 10.2절, 12.2절). 낮게 웅크리고 빠르게 엇벤다.
// `tool`의 여섯 칸은 두 날이 향하는 쪽이다. 앞의 셋이 왼손(`hang` 뼈), 뒤의 셋이 오른손(`tool` 뼈)이다.

import type { HeadId, SkillId } from '../../../shared/ids.ts'
import { HEMS } from '../../build/outfitMesh.ts'
import { type Act, ANKLE, type Key, mixPose, type Track, track } from '../motion.ts'
import { BONE_INDEX, BONE_STRIDE, type Frame3, POSE_AT, type Pose, pose } from '../skeleton.ts'
import { castOf, type Kit, type Lights, poseOf, strikesFrom } from './fighter.ts'
import { part, type RigPart, turned, type Visual } from './visual.ts'

const GRIP = 0.07
/** 손에 쥔 날의 축을 쓴다. +y가 날 끝이고, 넓은 면(±x)이 되도록 위를 본다 */
function writeBlade(bones: Float32Array, from: number, to: number, p: Pose, at: number): void {
  const [o, hand] = [to * BONE_STRIDE, from * BONE_STRIDE]
  const long = Math.hypot(p[at], p[at + 1], p[at + 2]) || 1
  const [yx, yy, yz] =
    long > 1e-3 && (p[at] || p[at + 1] || p[at + 2])
      ? [p[at] / long, p[at + 1] / long, p[at + 2] / long]
      : [1, 0, 0]
  // x축은 위쪽을 날에 직각으로 눕힌 것이다. 곧게 선 날은 뒤쪽을 쓴다
  const isUpright = Math.abs(yy) > 0.97
  const [ux, uy] = isUpright ? [-1, 0] : [0, 1]
  const along = ux * yx + uy * yy
  let [xx, xy, xz] = [ux - along * yx, uy - along * yy, -along * yz]
  const size = Math.hypot(xx, xy, xz) || 1
  xx /= size
  xy /= size
  xz /= size
  bones.set([xx, xy, xz, yx, yy, yz], o)
  bones[o + 6] = xy * yz - xz * yy
  bones[o + 7] = xz * yx - xx * yz
  bones[o + 8] = xx * yy - xy * yx
  for (let k = 0; k < 3; k++) {
    bones[o + 9 + k] = bones[hand + 9 + k] - GRIP * bones[hand + 3 + k]
  }
}

const FRAME: Frame3 = {
  hipHalf: 0.08,
  thigh: 0.4,
  shin: 0.41,
  spineAt: 0.08,
  chestAt: 0.13,
  neck: [0.01, 0.4],
  shoulder: [0, 0.285, 0.178],
  upperArm: 0.27,
  lowerArm: 0.26,
  grip: GRIP,
  hangAt: 0,
  toolFree: true,
  settle(p, bones) {
    writeBlade(bones, BONE_INDEX.handR, BONE_INDEX.tool, p, POSE_AT.tool + 3)
    writeBlade(bones, BONE_INDEX.handL, BONE_INDEX.hang, p, POSE_AT.tool)
  },
  girdle: 0.07,
  grips: true,
}

type Size = readonly [number, number, number]
const HANDS = ['tool', 'hang'] as const
const blades = (scale: Size, isDouble = false): RigPart[] =>
  HANDS.flatMap((bone) => [
    part('edgerHandle', bone),
    part('edgerBlade', bone, 'none', false, { at: [0, 0.12, 0], scale }),
    ...(isDouble
      ? [
          part('edgerBlade', bone, 'none', false, {
            ...{ at: [0, -0.12, 0] as const, scale, basis: turned(0, Math.PI) },
          }),
        ]
      : []),
  ])
/** 넓은 끌날은 폭이 넓고, 뾰족 끌날은 송곳처럼 길고, 쌍 끌날은 손마다 위아래 두 날이다 */
export const BLADES: Readonly<Record<HeadId, readonly RigPart[]>> = {
  'head.broad': blades([1.5, 1.02, 2]),
  'head.pick': blades([1.4, 1.42, 0.95]),
  'head.twin': blades([1.3, 0.8, 1.15], true),
}

export const EDGER_BODY: readonly RigPart[] = [
  part('edgerHips', 'hips'),
  part('edgerFlaps', 'hips', 'none', false, { drapes: true }),
  part('edgerChest', 'chest', 'none', true),
  part('edgerHead', 'head', 'none', true),
  part('sleeveUpper', 'upperArmR', 'upper', true, { scale: [0.92, 0.94, 0.88] }),
  part('edgerForearm', 'lowerArmR', 'upper', true, { scale: [0.93, 0.965, 0.93] }),
  part('gloveFist', 'handR', 'none', true, { scale: [0.9, 0.93, 0.8] }),
  part('ironUpperArm', 'upperArmL', 'none', true, { scale: [0.9, 0.94, 0.86] }),
  part('ironLowerArm', 'lowerArmL', 'none', true, { scale: [0.9, 0.965, 0.9] }),
  part('ironHand', 'handL', 'none', true, { scale: [0.9, 0.93, 0.8] }),
  ...(['R', 'L'] as const).flatMap((side) => [
    part('trouserThigh', `thigh${side}`, 'lower', false, { scale: [0.9, 1, 0.9] }),
    part('edgerShin', `shin${side}`, 'lower', false, { scale: [0.92, 1, 0.92] }),
    part('edgerBoot', `foot${side}`),
  ]),
  part('edgerSash', 'tail', 'none', true),
  part('edgerSash', 'drape', 'none', false, { at: [-0.13, 0.05, -0.05], scale: [0.9, 0.66, 0.9] }),
]

/** 좌우를 뒤집은 자세. 오른손의 벰이 왼손의 벰이 된다 */
const AT = POSE_AT
function mirror(from: Pose): Pose {
  const out = from.slice()
  for (const at of [AT.hips + 2, AT.hips + 3, AT.hips + 5, AT.drape + 1, AT.hang + 1]) out[at] *= -1
  for (const at of [AT.spine, AT.chest, AT.head]) {
    out[at] *= -1
    out[at + 2] *= -1
  }
  const swap = (right: number, left: number, count: number) => {
    for (let k = 0; k < count; k++) {
      const flips = k === 2 || k === 3 ? -1 : 1
      out[right + k] = flips * from[left + k]
      out[left + k] = flips * from[right + k]
    }
  }
  swap(AT.handR, AT.handL, 3)
  swap(AT.elbowR, AT.elbowL, 3)
  swap(AT.footR, AT.footL, 4)
  swap(AT.tool + 3, AT.tool, 3)
  return out
}

/** 낮게 웅크려 두 날을 몸 옆으로 비껴 들었다 */
const IDLE = pose(null, {
  hips: [-0.03, 0.77, 0, 0.36, 0.1, 0],
  spine: [0, 0.1, 0],
  chest: [0.06, 0.09, 0],
  head: [-0.38, -0.22, 0],
  handR: [0.14, 0.88, 0.34],
  elbowR: [-1, -0.45, 0.4],
  handL: [0.34, 0.98, -0.2],
  elbowL: [-0.7, -0.7, -0.6],
  footR: [-0.25, ANKLE, 0.17, 0.7],
  footL: [0.2, ANKLE, -0.14, -0.05],
  // 오른날은 낮게 늘어뜨리고 왼날은 가슴 앞을 막는다
  tool: [0.78, -0.55, 0.2, 0.72, 0.5, 0.36],
  drape: [0.16, 0],
})
/** 몸을 앞으로 싣고, 날을 뒤로 눕힌 두 팔을 엇갈려 젓는다 */
const RUN = pose(IDLE, {
  hips: [0, 0.755, 0, 0, 0.3, 0],
  spine: [0, 0.12, 0],
  chest: [0, 0.1, 0],
  head: [0, -0.42, 0],
  handR: [0.04, 0.92, 0.33],
  elbowR: [-1, -0.1, 0.45],
  handL: [0.04, 0.92, -0.33],
  elbowL: [-1, -0.1, -0.45],
  footR: [0, ANKLE, 0.08, 0],
  footL: [0, ANKLE, -0.08, 0],
  tool: [-0.86, -0.2, 0.3, -0.86, -0.2, -0.3],
  drape: [1.0, 0],
})

// ── 엇베기: 오른손, 왼손의 차례 ──
const CUT_LOAD = pose(IDLE, {
  hips: [-0.08, 0.68, 0.02, 0.7, 0.14, 0.04],
  spine: [0.16, 0.08, 0],
  chest: [0.4, 0.06, 0],
  head: [-1.1, -0.24, 0],
  handR: [-0.2, 1.12, 0.48],
  elbowR: [-0.8, 0.2, 0.6],
  handL: [0.36, 0.98, -0.12],
  tool: [0.3, -0.2, -0.9, -0.55, 0.2, 0.8],
})
const CUT = pose(IDLE, {
  hips: [0.3, 0.64, 0, -0.42, 0.34, 0.03],
  spine: [-0.14, 0.14, 0],
  chest: [-0.3, 0.12, 0.04],
  head: [0.74, -0.46, 0],
  handR: [0.68, 0.98, 0.12],
  elbowR: [-0.2, -0.2, 1],
  handL: [0.02, 0.98, -0.44],
  elbowL: [-0.8, 0.2, -0.6],
  footR: [0.54, ANKLE, 0.15, 0.1],
  footL: [-0.46, ANKLE + 0.04, -0.15, -0.5],
  tool: [-0.7, 0.1, -0.7, 0.86, -0.02, 0.5],
  drape: [0.8, -0.2],
})
const CUT_END = pose(CUT, {
  hips: [0.3, 0.64, -0.02, -0.72, 0.3, -0.03],
  chest: [-0.46, 0.1, 0],
  head: [1.1, -0.4, 0],
  handR: [0.42, 0.98, -0.32],
  elbowR: [0.3, -0.4, 1],
  tool: [-0.8, 0.1, -0.6, 0.5, 0, -0.86],
  drape: [0.7, -0.6],
})
const CUT_REST = pose(IDLE, {
  hips: [0.1, 0.68, 0, -0.3, 0.22, 0],
  chest: [-0.2, 0.12, 0],
  head: [0.46, -0.4, 0],
  handR: [0.4, 0.94, 0.02],
  handL: [0, 0.94, -0.4],
  footR: [0.3, ANKLE, 0.15, 0.1],
  footL: [-0.34, ANKLE, -0.15, -0.5],
  tool: [-0.6, -0.1, -0.8, 0.6, -0.1, 0.4],
})
/** 두 날을 벌리고 한 바퀴 돈다. 몸의 회전은 actors.ts의 `whirlOf`가 한다 */
const SPIN_LOAD = pose(CUT_LOAD, {
  hips: [-0.06, 0.62, 0, 0.8, 0.2, 0.04],
  handL: [0.2, 1.02, 0.12],
  tool: [0.2, 0, 0.9, -0.5, 0.2, 0.85],
})
const SPIN = pose(CUT, {
  hips: [0.1, 0.6, 0, -0.1, 0.18, 0],
  chest: [0, 0.1, 0],
  head: [0.1, -0.3, 0],
  handR: [0.3, 1.0, 0.56],
  handL: [0.02, 1.02, -0.56],
  elbowL: [-0.6, -0.3, -1],
  footR: [0.24, ANKLE, 0.24, 0.4],
  footL: [-0.3, ANKLE, -0.22, -0.4],
  tool: [-0.35, 0, -0.93, 0.5, 0, 0.86],
  drape: [1.1, 0],
})
const SPIN_END = pose(SPIN, {
  hips: [0.1, 0.6, 0, -0.5, 0.2, -0.04],
  tool: [-0.5, 0, -0.86, 0.35, 0, 0.93],
  drape: [0.9, -0.5],
})
/** 뾰족 끌날의 3타: 두 날을 모아 앞으로 꿰뚫는다 */
const STAB_LOAD = pose(IDLE, {
  hips: [-0.18, 0.6, 0, 0.1, 0.24, 0],
  head: [-0.16, -0.4, 0],
  handR: [-0.1, 1.06, 0.36],
  handL: [-0.1, 1.06, -0.36],
  elbowR: [-1, 0, 0.5],
  elbowL: [-1, 0, -0.5],
  footL: [0.3, ANKLE, -0.15, 0],
  footR: [-0.46, ANKLE, 0.18, 0.7],
  tool: [0.8, 0.1, -0.5, 0.8, 0.1, 0.5],
})
const STAB = pose(STAB_LOAD, {
  hips: [0.44, 0.54, 0, 0, 0.6, 0],
  head: [0, -0.7, 0],
  handR: [0.96, 0.86, 0.12],
  handL: [0.96, 0.86, -0.12],
  footL: [0.72, ANKLE, -0.15, 0],
  footR: [-0.5, ANKLE + 0.06, 0.16, 0.5],
  tool: [0.99, -0.05, -0.08, 0.99, -0.05, 0.08],
  drape: [1.2, 0],
})
const STAB_END = pose(STAB, {
  hips: [0.36, 0.56, 0, 0, 0.5, 0],
  handR: [0.72, 0.86, 0.44],
  handL: [0.72, 0.86, -0.44],
  tool: [0.5, 0, -0.86, 0.5, 0, 0.86],
  drape: [0.8, 0],
})

const REST_2 = mirror(CUT_REST)
const cuts = (keys: readonly Key[]): Track => track(keys, true)
const swing = (load: Pose, hit: Pose, end: Pose, from: Pose, to: Pose) =>
  cuts([
    { at: 0, pose: from, ease: 'even' },
    { at: 1, pose: load, ease: 'out' },
    { at: 2, pose: hit, ease: 'in' },
    { at: 2.3, pose: end, ease: 'out' },
    { at: 3, pose: to, ease: 'soft' },
  ])
const lights = (light3: Track): Lights => ({
  light1: swing(CUT_LOAD, CUT, CUT_END, IDLE, CUT_REST),
  light2: swing(mirror(CUT_LOAD), mirror(CUT), mirror(CUT_END), CUT_REST, REST_2),
  light3,
})
const LIGHTS: Record<HeadId, Lights> = {
  'head.broad': lights(swing(SPIN_LOAD, SPIN, SPIN_END, REST_2, IDLE)),
  'head.pick': lights(swing(STAB_LOAD, STAB, STAB_END, REST_2, IDLE)),
  'head.twin': lights(swing(SPIN_LOAD, SPIN, SPIN_END, REST_2, IDLE)),
}

// ── 강공격: 땅에 붙듯 웅크렸다가 두 날을 엇걸어 내지른다 ──
const CHARGE = pose(IDLE, {
  hips: [-0.24, 0.5, 0, 0.3, 0.44, 0],
  chest: [0.06, 0.2, 0],
  head: [-0.3, -0.66, 0],
  handR: [-0.26, 0.78, 0.4],
  handL: [-0.26, 0.78, -0.36],
  elbowR: [-0.8, 0.5, 0.5],
  elbowL: [-0.8, 0.5, -0.5],
  footR: [-0.56, ANKLE, 0.2, 0.6],
  footL: [0.2, ANKLE, -0.18, 0],
  tool: [-0.8, 0.2, -0.5, -0.8, 0.2, 0.5],
  drape: [0.6, 0],
})
const CROSS = pose(STAB, {
  hips: [0.5, 0.52, 0, 0, 0.62, 0],
  handR: [0.92, 0.92, -0.14],
  handL: [0.92, 0.84, 0.14],
  tool: [0.8, 0, 0.6, 0.8, 0, -0.6],
})
const CROSS_END = pose(CROSS, {
  hips: [0.46, 0.5, 0, 0, 0.5, 0],
  handR: [0.5, 0.92, 0.5],
  handL: [0.5, 0.92, -0.5],
  elbowL: [-0.3, -0.2, -1],
  tool: [0.1, 0.1, -1, 0.1, 0.1, 1],
})
const HEAVY = cuts([
  { at: 1, pose: CHARGE, ease: 'even' },
  { at: 2, pose: CROSS, ease: 'in' },
  { at: 2.25, pose: CROSS_END, ease: 'out' },
  { at: 2.5, pose: CROSS_END, ease: 'even' },
  { at: 3, pose: IDLE, ease: 'soft' },
])

// ── 담금: 뛰어올라 두 날을 내리꽂는다 ──
const HOP = pose(IDLE, {
  hips: [0.02, 1.02, 0, 0, -0.08, 0],
  spine: [0, -0.06, 0],
  chest: [0, -0.1, 0],
  head: [0, -0.1, 0],
  handR: [0.14, 1.68, 0.16],
  handL: [0.14, 1.68, -0.16],
  elbowR: [-0.2, 0, 1],
  elbowL: [-0.2, 0, -1],
  footR: [-0.24, 0.36, 0.14, 0.3],
  footL: [0.14, 0.42, -0.14, 0],
  tool: [0.4, 0.8, -0.3, 0.4, 0.8, 0.3],
  drape: [-0.4, 0],
})
const PLUNGE = pose(IDLE, {
  hips: [0.06, 0.54, 0, 0, 0.5, 0],
  spine: [0, 0.22, 0],
  chest: [0, 0.18, 0],
  head: [0, -0.4, 0],
  handR: [0.56, 0.72, 0.13],
  handL: [0.56, 0.72, -0.13],
  elbowR: [-0.4, 0.3, 1],
  elbowL: [-0.4, 0.3, -1],
  footR: [-0.3, ANKLE, 0.26, 0.6],
  footL: [0.24, ANKLE, -0.24, -0.4],
  tool: [0.5, -0.86, 0, 0.5, -0.86, 0],
  drape: [-0.3, 0],
})
const QUENCH = cuts([
  { at: 0, pose: IDLE, ease: 'even' },
  { at: 0.85, pose: HOP, ease: 'out' },
  { at: 1, pose: HOP, ease: 'even' },
  { at: 2, pose: PLUNGE, ease: 'in' },
  { at: 2.42, pose: PLUNGE, ease: 'even' },
  { at: 3, pose: IDLE, ease: 'soft' },
])

// ── 고유 스킬 ──
/** 베어 지나기: 몸을 화살처럼 눕혀 날고, 지나간 자리에서 미끄러지며 멎는다 */
const DART = pose(RUN, {
  hips: [0.1, 0.6, 0, 0, 0.94, 0],
  head: [0, -0.9, 0],
  handR: [0.36, 0.84, 0.54],
  handL: [0.36, 0.84, -0.54],
  elbowR: [-0.5, 0.2, 1],
  elbowL: [-0.5, 0.2, -1],
  footR: [-0.66, 0.36, 0.1, 0],
  footL: [-0.5, 0.26, -0.1, 0],
  tool: [0.1, 0, -1, 0.1, 0, 1],
  drape: [1.5, 0],
})
const SKID = pose(CROSS_END, {
  hips: [-0.06, 0.48, 0, 0.5, 0.1, 0.06],
  head: [-0.5, -0.2, 0],
  handR: [-0.36, 0.96, 0.46],
  handL: [0.2, 0.8, -0.5],
  footR: [-0.4, ANKLE, 0.24, 0.8],
  footL: [0.5, ANKLE, -0.16, 0.2],
  tool: [0.3, 0, -0.95, -0.8, 0.3, 0.5],
  drape: [-0.6, 0],
})
const DASH = cuts([
  { at: 0, pose: IDLE, ease: 'even' },
  { at: 1, pose: CHARGE, ease: 'out' },
  // 몸은 3틱 남짓 앞서 움직인다. 지나는 8틱 내내 누워 있게 늦춰 푼다
  { at: 1.3, pose: DART, ease: 'out' },
  { at: 2.3, pose: DART, ease: 'even' },
  { at: 2.6, pose: SKID, ease: 'out' },
  { at: 2.75, pose: SKID, ease: 'even' },
  { at: 3, pose: IDLE, ease: 'soft' },
])
/** 끌날 뿌리기: 두 팔을 엇걸어 감았다가 활짝 펼친다 */
const WIND = pose(IDLE, {
  hips: [-0.04, 0.56, 0, 0.5, 0.36, 0],
  chest: [0.2, 0.24, 0],
  handR: [0.3, 1.06, -0.2],
  handL: [0.3, 0.98, 0.22],
  elbowR: [0.4, -0.3, 1],
  elbowL: [0.4, -0.3, -1],
  tool: [-0.3, 0.2, 0.9, -0.3, 0.2, -0.9],
})
const FLING = pose(SPIN, {
  hips: [0, 0.72, 0, -0.2, -0.08, 0],
  chest: [-0.1, -0.12, 0],
  head: [0.2, -0.1, 0],
  handR: [0.16, 1.24, 0.62],
  handL: [0.16, 1.24, -0.62],
  tool: [0.1, 0.2, -1, 0.1, 0.2, 1],
})

// ── 함께 쓰는 스킬 ──
const THROW_LOAD = pose(CUT_LOAD, {
  handL: [-0.1, 1.04, -0.4],
  elbowL: [-1, 0, -0.5],
  tool: [0, 0, -1, -0.5, 0.2, 0.8],
})
const THROW = pose(CUT, {
  hips: [0.24, 0.64, 0, 0.3, 0.26, 0],
  chest: [0.36, 0.1, 0],
  head: [-0.6, -0.36, 0],
  handR: [-0.24, 0.96, 0.44],
  handL: [0.76, 1.16, -0.1],
  elbowL: [-0.4, -0.6, -0.8],
  tool: [0.2, 0, -1, -0.8, 0.1, 0.5],
})
const HAUL = pose(THROW_LOAD, { hips: [-0.24, 0.58, 0, 0.5, -0.1, 0], handL: [0.1, 0.9, -0.34] })
/** 두 날을 가슴 앞에 엇걸어 버틴다 */
const STANCE = pose(IDLE, {
  hips: [-0.04, 0.58, 0, 0, 0.16, 0],
  chest: [0, 0.08, 0],
  head: [0, -0.26, 0],
  handR: [0.4, 1.06, 0.1],
  handL: [0.4, 1.0, -0.12],
  elbowR: [-0.2, -0.6, 1],
  elbowL: [-0.2, -0.6, -1],
  footR: [-0.34, ANKLE, 0.28, 0.6],
  footL: [0.26, ANKLE, -0.28, -0.3],
  tool: [0.1, 0.6, 0.8, 0.1, 0.6, -0.8],
})
const PARRY = pose(STANCE, {
  hips: [0.18, 0.6, 0, 0, 0.24, 0],
  handR: [0.46, 1.06, 0.5],
  handL: [0.46, 1.06, -0.5],
  tool: [0.4, 0.3, -0.86, 0.4, 0.3, 0.86],
  drape: [0.7, 0],
})
const OPEN = pose(FLING, {
  hips: [0, 0.76, 0, 0, -0.12, 0],
  head: [0, -0.26, 0],
  footR: [-0.1, ANKLE, 0.24, 0.5],
  footL: [0.1, ANKLE, -0.24, -0.4],
  tool: [0, 0.8, -0.6, 0, 0.8, 0.6],
  drape: [0.5, 0],
})
const TAP_RAISE = pose(STANCE, { handR: [0.3, 1.4, 0.2], tool: [0.6, 0, 0.8, 0.7, 0.6, 0] })
const TAP = pose(STANCE, { handR: [0.4, 1.14, 0], tool: [0.6, 0, 0.8, 0.8, -0.2, -0.5] })
const SCOOP = pose(CUT, { handR: [0.6, 1.3, 0.14], tool: [-0.7, 0.1, -0.7, 0.6, 0.7, 0.3] })

const strike = strikesFrom(IDLE, true)
const SKILLS: Partial<Record<SkillId, Track>> = {
  'skill.edgeDash': DASH,
  'skill.bladeFan': strike(WIND, FLING, FLING, IDLE),
  'skill.edgeFlurry': strike(CHARGE, CROSS, CROSS_END, IDLE),
  'skill.bellowsBreath': strike(THROW_LOAD, THROW, THROW, IDLE),
  'skill.sparkCast': strike(CUT_LOAD, CUT, CUT_END, IDLE),
  'skill.anvilStance': cuts([
    { at: 0, pose: IDLE, ease: 'even' },
    { at: 1, pose: STANCE, ease: 'out' },
    { at: 2, pose: STANCE, ease: 'even' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  'skill.runnerHook': strike(THROW_LOAD, THROW, HAUL, IDLE),
  'skill.echoStake': strike(HOP, PLUNGE, PLUNGE, IDLE),
  'skill.hammerRush': cuts([
    { at: 0, pose: IDLE, ease: 'even' },
    { at: 1, pose: CHARGE, ease: 'out' },
    { at: 1.25, pose: CROSS, ease: 'in' },
    { at: 2.1, pose: CROSS, ease: 'even' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  'skill.pinNail': strike(HOP, PLUNGE, PLUNGE, IDLE),
  'skill.slagThrow': strike(CUT_LOAD, SCOOP, CUT_END, IDLE),
  'skill.quenchSplash': strike(SPIN_LOAD, SPIN, SPIN_END, IDLE),
  'skill.emberCloak': strike(STANCE, OPEN, OPEN, IDLE),
  'skill.addedTemper': strike(TAP_RAISE, TAP, TAP, IDLE),
}

// ── 몸 ──
const TUCK = pose(IDLE, {
  hips: [-0.1, 0.4, 0, 0.1, 0.35, 0],
  spine: [0, 0.55, 0],
  chest: [0, 0.4, 0],
  head: [0, 0.6, 0],
  handR: [0.28, 0.46, 0.22],
  elbowR: [-0.2, 0, 1],
  handL: [0.28, 0.44, -0.2],
  elbowL: [-0.2, 0, -1],
  footR: [0.16, 0.16, 0.12, 0],
  footL: [0.1, 0.14, -0.12, 0],
  tool: [-0.6, 0.4, -0.7, -0.6, 0.4, 0.7],
  drape: [0.6, 0],
})
const DIVE = pose(TUCK, {
  hips: [0.02, 0.6, 0, 0.1, 0.6, 0],
  handR: [0.46, 0.6, 0.22],
  handL: [0.48, 0.56, -0.2],
  footR: [-0.42, 0.18, 0.12, 0],
  footL: [-0.24, 0.12, -0.12, 0],
})
const RISE = pose(RUN, {
  hips: [0, 0.6, 0, 0.06, 0.4, 0],
  footR: [-0.26, ANKLE, 0.12, 0.2],
  footL: [0.24, ANKLE, -0.12, 0],
})
const REACH = pose(IDLE, { handL: [0.02, 0.8, -0.26] })
const DRINK = pose(IDLE, {
  hips: [-0.04, 0.76, 0, 0.2, -0.04, 0],
  spine: [0, 0, 0],
  chest: [0, -0.06, 0],
  head: [-0.1, -0.4, 0],
  handL: [0.18, 1.38, -0.05],
  elbowL: [0.5, -0.3, -1],
  tool: [0.1, -0.1, -1, -0.5, -0.25, 0.8],
})
const STAGGER = pose(IDLE, {
  hips: [-0.2, 0.7, 0, 0.2, -0.3, 0.06],
  spine: [0.05, -0.12, 0],
  chest: [0.1, -0.14, 0.08],
  head: [0, 0.34, 0.1],
  handR: [0, 1.0, 0.56],
  handL: [0.3, 1.14, -0.46],
  footR: [-0.46, ANKLE, 0.2, 0.4],
  footL: [0.14, ANKLE + 0.05, -0.18, -0.1],
  tool: [0.2, 0.5, -0.8, -0.4, 0.4, 0.8],
  drape: [-0.5, 0],
})
const KNEEL = pose(IDLE, {
  hips: [-0.12, 0.44, 0, 0.05, 0.14, 0],
  spine: [0, 0.16, 0],
  chest: [0, 0.22, 0],
  head: [0, 0.4, 0],
  handR: [0.36, 0.5, 0.2],
  handL: [0.36, 0.5, -0.2],
  footR: [-0.48, 0.1, 0.16, 0.1],
  footL: [-0.46, 0.1, -0.16, -0.1],
  tool: [0.3, -0.9, -0.1, 0.3, -0.9, 0.1],
  drape: [0.1, 0],
})
const FALLEN = pose(KNEEL, {
  hips: [0, 0.15, 0, 0.12, 1.42, 0.1],
  spine: [0.05, 0.06, 0.04],
  chest: [0.1, 0.04, 0.06],
  head: [0.5, -0.1, 0.2],
  handR: [0.66, 0.1, 0.46],
  elbowR: [0, 0.4, 1],
  handL: [0.5, 0.09, -0.44],
  elbowL: [0, 0.4, -1],
  footR: [-0.74, 0.08, 0.2, 0.5],
  footL: [-0.68, 0.08, -0.18, -0.6],
  tool: [0.7, 0, -0.7, 0.9, 0, 0.4],
  drape: [1.5, 0.2],
})

/** 열두 번 벼림의 벤 자세들. 네 틱마다 다음 것으로 바뀐다 */
const FLURRY: readonly Pose[] = [CUT, mirror(CUT), STAB, SPIN, mirror(CUT_END), CROSS_END, CUT_END]
const FLURRY_TICKS = 4
const fast: Pose = IDLE.slice()
function flurry(act: Act, out: Pose): void {
  if (castOf(act) !== 'skill.edgeFlurry') return
  const time = act.motion === 'skill' ? act.tick : act.clock * 60
  // 준비와 회수는 표의 동작이다
  if (act.motion === 'skill' && act.channel === null && (tick0(act) || time > act.hit)) return
  const beat = Math.max(time, 0) / FLURRY_TICKS
  const at = Math.floor(beat)
  const t = beat - at
  const [from, to] = [FLURRY[at % FLURRY.length], FLURRY[(at + 1) % FLURRY.length]]
  // 벤 자리에 붙었다가 다음 벰으로 튄다
  mixPose(from, to, t < 0.4 ? 0 : ((t - 0.4) / 0.6) ** 0.6, fast)
  out.set(fast)
}
const tick0 = (act: Act) => act.tick < act.hit - act.strike

const KIT: Kit = {
  hipHalf: FRAME.hipHalf,
  idle: IDLE,
  run: RUN,
  swing: [0.24, 0.24],
  lights: LIGHTS,
  charge: CHARGE,
  heavy: HEAVY,
  quench: QUENCH,
  skills: SKILLS,
  other: strike(HOP, PLUNGE, PLUNGE, IDLE),
  roll: cuts([
    { at: 0, pose: DIVE, ease: 'even' },
    { at: 1, pose: TUCK, ease: 'out' },
    { at: 2, pose: TUCK, ease: 'even' },
    { at: 3, pose: RISE, ease: 'soft' },
  ]),
  flask: cuts([
    { at: 0, pose: IDLE, ease: 'even' },
    { at: 1, pose: REACH, ease: 'soft' },
    { at: 1.7, pose: DRINK, ease: 'out' },
    { at: 2.3, pose: DRINK, ease: 'even' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  stagger: cuts([
    { at: 0, pose: STAGGER, ease: 'even' },
    { at: 1.1, pose: STAGGER, ease: 'even' },
    { at: 2.1, pose: CHARGE, ease: 'soft' },
    { at: 3, pose: IDLE, ease: 'soft' },
  ]),
  death: cuts([
    { at: 0, pose: STAGGER, ease: 'even' },
    { at: 1, pose: KNEEL, ease: 'in' },
    { at: 2, pose: KNEEL, ease: 'even' },
    { at: 2.6, pose: FALLEN, ease: 'in' },
    { at: 3, pose: FALLEN, ease: 'even' },
  ]),
  parry: PARRY,
  toolFree: true,
  finish: flurry,
}

export const edger: Visual = {
  height: 1.8,
  frame: FRAME,
  parts: [...EDGER_BODY, ...BLADES['head.pick']],
  skirt: { bone: 'hips', rows: HEMS.edger },
  // 잰걸음이다
  cycle: (speed) => 1 + 0.2 * Math.min(speed, 6),
  pose: poseOf(KIT),
}
