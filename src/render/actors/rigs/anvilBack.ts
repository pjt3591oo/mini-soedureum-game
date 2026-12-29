// 모루등(02의 10.6절, 04의 12.3절). 네 발의 큰 몸에 갈라진 모루가 눌어붙었다. 하려는 일은 모루가 먼저 말한다: 이마 앞에
// 기울면 막고 있고, 두 손이 쥐어 등 뒤로 넘기면 뛰고, 옆으로 돌려 안으면 휩쓴다. 뛰어내린 뒤에는 모루가 땅에 박혀
// 빈 등이 드러난다. 모루는 손과 따로 움직이는 `tool`이고, 두 사슬이 앞몸과 모루 사이에서 팽팽해진다.
import { ANVIL_ATTACKS, ANVIL_BACK } from '../../../data/anvilBack.ts'
import {
  type Act,
  ANKLE,
  breath,
  clamp01,
  type Gait,
  mixPose,
  POSE_AT,
  type Pose,
  sampleTrack,
  smooth,
  step,
  TAU,
  track,
} from '../motion.ts'
import { BONE_INDEX, BONE_STRIDE, type Frame3, pose } from '../skeleton.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

/** 모루의 금이 달아오른 정도를 적는 칸 */
const HEAT = POSE_AT.chain + 1
/** 오른 사슬과 왼 사슬이 1 m보다 늘어난 만큼. `settle`이 쓴다 */
const TETHER_R = POSE_AT.chain + 2
const TETHER_L = POSE_AT.chain + 3
/** 두 손이 모루의 뒤축을 쥔 정도 0~1 */
const CLUTCH = POSE_AT.chain + 4
const TOOL = POSE_AT.tool

const CHEST_AT = BONE_INDEX.chest * BONE_STRIDE
const TOOL_AT = BONE_INDEX.tool * BONE_STRIDE
/** 사슬이 앞몸에 걸린 자리(가슴의 좌표)와 모루에 감긴 자리(모루의 좌표). z는 오른쪽 것이다 */
const HOOK = [-0.3, 0.3, 0.6] as const
const WAIST = [-0.36, -0.1, 0.32] as const
const from = new Float32Array(3)
const to = new Float32Array(3)
function spot(bones: Float32Array, o: number, x: number, y: number, z: number, out: Float32Array) {
  for (let k = 0; k < 3; k++) {
    out[k] = bones[o + 9 + k] + bones[o + k] * x + bones[o + 3 + k] * y + bones[o + 6 + k] * z
  }
}
/** 두 사슬을 앞몸에서 모루까지 뻗고, 끊어진 사슬을 뒤축에 매단다 */
function settle(p: Pose, bones: Float32Array): void {
  for (let side = 1; side >= -1; side -= 2) {
    const o = (side > 0 ? BONE_INDEX.tail : BONE_INDEX.drape) * BONE_STRIDE
    spot(bones, CHEST_AT, HOOK[0], HOOK[1], HOOK[2] * side, from)
    spot(bones, TOOL_AT, WAIST[0], WAIST[1], WAIST[2] * side, to)
    const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
    const long = Math.hypot(dx, dy, dz) || 1e-6
    const [ux, uy, uz] = [dx / long, dy / long, dz / long]
    // 사슬의 축과 덜 나란한 축에서 옆을 고른다
    const along = Math.abs(uz) > 0.9
    const [ax, az] = along ? [1, 0] : [0, 1]
    const [cx, cy, cz] = [uy * az, uz * ax - ux * az, -uy * ax]
    const wide = Math.hypot(cx, cy, cz)
    bones[o] = cx / wide
    bones[o + 1] = cy / wide
    bones[o + 2] = cz / wide
    bones[o + 3] = ux
    bones[o + 4] = uy
    bones[o + 5] = uz
    bones[o + 6] = bones[o + 1] * uz - bones[o + 2] * uy
    bones[o + 7] = bones[o + 2] * ux - bones[o] * uz
    bones[o + 8] = bones[o] * uy - bones[o + 1] * ux
    for (let k = 0; k < 3; k++) bones[o + 9 + k] = from[k]
    p[side > 0 ? TETHER_R : TETHER_L] = long - 1
  }
  spot(bones, TOOL_AT, -1.08, 0.2, 0.06, from)
  const o = BONE_INDEX.hang * BONE_STRIDE
  for (let k = 0; k < 3; k++) bones[o + 9 + k] = from[k]
}

/** 등뼈가 누워 있다. 뼈의 +y가 앞이고 +x가 배 쪽이다 */
const FRAME: Frame3 = {
  hipHalf: 0.5,
  thigh: 0.66,
  shin: 0.62,
  spineAt: 0.35,
  chestAt: 0.65,
  neck: [0.06, 0.86],
  shoulder: [0.06, 0.4, 0.66],
  upperArm: 0.62,
  lowerArm: 0.62,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle,
}

/** 앞의 것일수록 끝까지 남는다. 엉덩이와 두 옆구리라 모루에 가리지 않는다 */
const PLATES: RigPart[] = [
  part('anvilPlate', 'hips', 'none', true, {
    at: [-0.46, -0.16, 0.02],
    basis: turned(Math.PI, 0.32, 0),
    scale: [1, 0.92, 1.12],
    plate: 0,
  }),
  part('anvilPlate', 'chest', 'none', true, {
    at: [-0.16, -0.42, 0.68],
    basis: turned(Math.PI / 2 + 0.35, 0, 0.1),
    plate: 1,
  }),
  part('anvilPlate', 'chest', 'none', true, {
    at: [-0.16, -0.42, -0.68],
    basis: turned(-Math.PI / 2 - 0.35, 0, -0.1),
    plate: 2,
  }),
]
const PARTS: RigPart[] = [
  part('anvilRear', 'hips', 'lower'),
  part('anvilFore', 'chest', 'none', true),
  part('anvilHead', 'head', 'none', true),
  part('anvilBlock', 'tool', 'none', true),
  part('anvilTail', 'hang', 'none', true),
  part('anvilTether', 'tail', 'none', true, { stretch: TETHER_R }),
  part('anvilTether', 'drape', 'none', true, { stretch: TETHER_L }),
  ...(['R', 'L'] as const).flatMap((side) => [
    part('anvilUpper', `upperArm${side}`, 'upper', true),
    part('anvilLower', `lowerArm${side}`, 'upper', true),
    part('anvilFist', `hand${side}`, 'none', true),
    part('anvilThigh', `thigh${side}`, 'lower'),
    part('anvilShin', `shin${side}`, 'lower'),
    part('anvilFoot', `foot${side}`, 'lower'),
  ]),
  ...PLATES,
]

/** 앞발 손목의 높이. 주먹이 그 아래를 디딘다 */
const PAW = 0.42
/** 모루를 이마 앞으로 기울여 막고 선다 */
const GUARD = pose(null, {
  hips: [-1.06, 1.16, 0, 0, 1.4, 0],
  spine: [0, 0.04, 0],
  chest: [0, 0.06, 0],
  head: [0, 0.2, 0],
  handR: [0.52, PAW, 0.9],
  elbowR: [-0.6, 0.4, 0.9],
  handL: [0.42, PAW, -0.94],
  elbowL: [-0.6, 0.4, -0.9],
  footR: [-1.16, ANKLE, 0.68, 0.35],
  footL: [-1.3, ANKLE, -0.66, -0.35],
  tool: [0.16, 2.14, 0, 0.05, 0.27, 0.05],
})
/** 2막. 앞몸을 더 낮추고 모루의 뒤를 치켜들어 당장 덤빌 듯하다 */
const RAGED = pose(GUARD, {
  hips: [-1.02, 1.22, 0, 0, 1.62, 0],
  head: [0, -0.1, 0],
  handR: [0.62, PAW, 1.02],
  handL: [0.46, PAW, -1.06],
  footR: [-1.12, ANKLE, 0.78, 0.5],
  footL: [-1.34, ANKLE, -0.76, -0.5],
  tool: [0.3, 2.06, 0.04, -0.08, 0.5, -0.1],
})
// ── 뛰어 내리찍기 ──
/** 뜨기 전의 반대 동작. 모루를 앞으로 툭 떨군다 */
const NOD = pose(GUARD, {
  hips: [-1.0, 1.2, 0, 0, 1.52, 0],
  tool: [0.36, 2.06, 0, 0, 0.52, 0],
})
/** 두 손이 모루를 쥐어 등 뒤로 넘기고 네 다리를 접었다 */
const CROUCH = pose(GUARD, {
  hips: [-1.12, 0.74, 0, 0, 1.12, 0],
  chest: [0, -0.1, 0],
  head: [0, -0.24, 0],
  handR: [0.2, PAW, 1.04],
  handL: [0.2, PAW, -1.04],
  footR: [-1.02, ANKLE, 0.82, 0.7],
  footL: [-1.02, ANKLE, -0.8, -0.7],
  tool: [-0.62, 1.84, 0, 0, -0.56, 0],
  hang: [0.3, 0],
  chain: [0, 0, 0, 0, 0.0],
})
/** 떠 있다. 몸이 뒤로 활처럼 휘고 모루가 머리 뒤에 섰다 */
const ALOFT = pose(GUARD, {
  hips: [-0.62, 1.3, 0, 0, 0.62, 0],
  spine: [0, -0.1, 0],
  chest: [0, -0.16, 0],
  head: [0, 0.5, 0],
  elbowR: [-0.3, 0.2, 1],
  elbowL: [-0.3, 0.2, -1],
  handR: [-0.3, 2.6, 0.7],
  handL: [-0.3, 2.6, -0.7],
  footR: [-0.9, 0.34, 0.6, 0.3],
  footL: [-1.1, 0.46, -0.6, -0.3],
  tool: [-0.7, 2.98, 0, 0, -0.95, 0],
  hang: [0.8, 0],
  chain: [0, 0, 0, 0, 1],
})
/** 모루가 머리 위를 넘는다 */
const OVER = pose(ALOFT, {
  hips: [-0.8, 1.42, 0, 0, 1.05, 0],
  spine: [0, 0.1, 0],
  chest: [0, 0.16, 0],
  head: [0, 0.1, 0],
  handR: [0.5, 2.6, 0.6],
  handL: [0.5, 2.6, -0.6],
  footR: [-1.3, 0.6, 0.6, 0.3],
  footL: [-1.5, 0.7, -0.6, -0.3],
  tool: [0.86, 2.92, 0, 0, 0.24, 0],
  hang: [-0.6, 0],
})
/** 내리박는 순간 */
const DIVE = pose(GUARD, {
  hips: [-1.02, 1.42, 0, 0, 1.76, 0],
  spine: [0, 0.08, 0],
  chest: [0, 0.12, 0],
  head: [0, 0.14, 0],
  handR: [1.0, 1.1, 0.6],
  handL: [1.0, 1.1, -0.6],
  footR: [-1.5, 0.34, 0.7, 0.4],
  footL: [-1.6, 0.42, -0.7, -0.4],
  tool: [1.4, 0.62, 0, 0, 1.22, 0],
  chain: [0, 0, 0, 0, 1],
})
/** 박힌 모루를 앞에 두고 빈 등을 드러낸 채 엎드렸다 */
const STUCK = pose(GUARD, {
  hips: [-1.22, 0.98, 0, 0, 1.6, 0.05],
  chest: [0, 0.1, 0],
  head: [0.12, 0.5, 0.06],
  handR: [0.42, PAW, 0.98],
  handL: [0.3, PAW, -1.02],
  footR: [-1.5, ANKLE, 0.78, 0.5],
  footL: [-1.4, ANKLE, -0.8, -0.5],
  tool: [1.42, 0.5, 0, 0.1, 1.28, 0.06],
})
/** 두 손으로 뒤축을 쥐고 뒤로 버틴다 */
const WRENCH = pose(STUCK, {
  hips: [-1.44, 0.92, 0, 0, 1.22, 0],
  chest: [0, -0.06, 0],
  head: [0, 0.24, 0],
  handR: [0.9, 1.1, 0.6],
  elbowR: [-0.5, -0.2, 1],
  handL: [0.9, 1.1, -0.6],
  elbowL: [-0.5, -0.2, -1],
  footR: [-1.16, ANKLE, 0.8, 0.5],
  footL: [-1.02, ANKLE, -0.82, -0.5],
  chain: [0, 0, 0, 0, 1],
})
/** 뽑힌 모루의 무게에 뒤로 휘청한다 */
const HEAVED = pose(GUARD, {
  hips: [-1.24, 1.16, 0, 0, 0.98, 0.05],
  head: [0, 0.4, 0],
  handR: [0.1, 2.1, 0.7],
  handL: [0.1, 2.1, -0.7],
  tool: [0.3, 2.5, 0, 0, -0.3, 0],
  chain: [0, 0, 0, 0, 0.8],
})
const LEAP_WINDUP = ANVIL_ATTACKS['attack.anvilLeap'].windupTicks
/** 뜨는 때(예고의 비율) */
const RISE = ANVIL_BACK.leap.riseTicks / LEAP_WINDUP
const LEAP = track(
  [
    { at: 0, pose: GUARD, ease: 'even' },
    { at: 0.3 * RISE, pose: NOD, ease: 'soft' },
    { at: 0.86 * RISE, pose: CROUCH, ease: 'soft' },
    { at: RISE, pose: CROUCH, ease: 'even' },
    { at: RISE + 0.13, pose: ALOFT, ease: 'out' },
    { at: 0.8, pose: ALOFT, ease: 'even' },
    { at: 0.92, pose: OVER, ease: 'in' },
    { at: 1, pose: DIVE, ease: 'even' },
    { at: 2, pose: STUCK, ease: 'out' },
    { at: 2.3, pose: STUCK, ease: 'even' },
    { at: 2.42, pose: WRENCH, ease: 'soft' },
    { at: 2.8, pose: WRENCH, ease: 'even' },
    { at: 2.88, pose: HEAVED, ease: 'out' },
    { at: 3, pose: GUARD, ease: 'soft' },
  ],
  true,
)
// ── 모루 휩쓸기: 뒷다리로 서서 모루를 안고 돌린다 ──
const HEFT = pose(GUARD, {
  hips: [-1.1, 1.14, 0, -0.16, 1.2, 0],
  chest: [-0.16, 0, 0],
  tool: [0.3, 2.14, -0.24, -0.3, 0.14, -0.1],
  chain: [0, 0, 0, 0, 0.6],
})
const COCKED = pose(GUARD, {
  hips: [-0.92, 1.12, 0, 0.4, 0.74, 0.14],
  spine: [0.14, 0, 0],
  chest: [0.4, 0.04, 0.1],
  head: [-0.7, 0.5, 0],
  handR: [0.0, 1.4, 1.2],
  elbowR: [-0.8, -0.2, 0.6],
  handL: [0.5, 1.5, 0.3],
  elbowL: [0.6, -0.4, -0.5],
  footR: [-1.2, ANKLE, 0.72, 0.8],
  footL: [-0.62, ANKLE, -0.7, 0.1],
  tool: [-0.36, 1.5, 1.6, 2.2, -0.12, 0.2],
  hang: [0.3, 0.3],
  chain: [0, 0, 0, 0, 1],
})
const SWEEP_MID = pose(COCKED, {
  hips: [-0.72, 1.12, 0, 0, 0.98, 0],
  spine: [0, 0, 0],
  chest: [0, 0.1, 0],
  head: [0, 0.3, 0],
  elbowL: [-0.2, -0.3, -1],
  elbowR: [-0.2, -0.3, 1],
  footL: [-0.5, ANKLE, -0.7, 0],
  tool: [1.72, 1.18, 0.12, 0.16, 0.12, 0],
  hang: [-0.5, 0.9],
})
const SWEPT = pose(COCKED, {
  hips: [-0.84, 0.98, -0.06, -0.46, 1.14, -0.16],
  spine: [-0.16, 0, 0],
  chest: [-0.42, 0.1, -0.12],
  head: [0.6, 0.1, 0],
  handR: [0.7, 1.0, -0.4],
  elbowR: [0.6, -0.2, 0.6],
  handL: [0.0, 1.0, -1.1],
  elbowL: [-0.8, 0.2, -0.6],
  footR: [-1.1, ANKLE, 0.76, 0.1],
  footL: [-0.6, ANKLE, -0.78, -0.6],
  tool: [0.12, 0.72, -1.76, -1.72, 0.1, -0.14],
  hang: [0.3, -0.8],
})
/** 모루가 땅을 긁고 몸이 그 무게에 끌려 주저앉는다 */
const DRAGGED = pose(SWEPT, {
  hips: [-0.96, 0.86, -0.1, -0.36, 1.26, -0.2],
  tool: [-0.02, 0.5, -1.66, -1.9, 0.04, 0],
  hang: [0, 0],
})
const SWING = track(
  [
    { at: 0, pose: GUARD, ease: 'even' },
    { at: 0.2, pose: HEFT, ease: 'soft' },
    { at: 0.68, pose: COCKED, ease: 'soft' },
    { at: 0.88, pose: COCKED, ease: 'even' },
    { at: 1, pose: SWEEP_MID, ease: 'in' },
    { at: 1.7, pose: SWEPT, ease: 'out' },
    { at: 2.1, pose: DRAGGED, ease: 'out' },
    { at: 2.42, pose: DRAGGED, ease: 'even' },
    { at: 2.7, pose: HEAVED, ease: 'soft' },
    { at: 3, pose: GUARD, ease: 'soft' },
  ],
  true,
)
// ── 발 구르기: 앞몸을 세웠다가 두 주먹으로 찍는다 ──
const REAR = pose(GUARD, {
  hips: [-0.84, 1.16, 0, 0, 0.5, 0],
  spine: [0, -0.06, 0],
  chest: [0, -0.16, 0],
  head: [0, 0.7, 0],
  handR: [0.4, 2.62, 0.96],
  elbowR: [-0.2, -0.3, 1],
  handL: [0.52, 2.5, -0.98],
  elbowL: [-0.2, -0.3, -1],
  footR: [-0.92, ANKLE, 0.78, 0.6],
  footL: [-0.8, ANKLE, -0.78, -0.6],
  tool: [-0.86, 2.28, 0, 0, -0.86, 0],
  hang: [0.1, 0],
})
const STAMP = pose(GUARD, {
  hips: [-0.98, 0.96, 0, 0, 1.68, 0],
  chest: [0, 0.08, 0],
  head: [0, 0.4, 0],
  handR: [0.66, PAW - 0.08, 1.08],
  handL: [0.66, PAW - 0.08, -1.08],
  footR: [-1.3, ANKLE, 0.8, 0.5],
  footL: [-1.24, ANKLE, -0.8, -0.5],
  tool: [0.46, 1.74, 0, 0, 0.72, 0],
  hang: [-0.5, 0],
})
const STOMP = track(
  [
    { at: 0, pose: GUARD, ease: 'even' },
    { at: 0.16, pose: NOD, ease: 'soft' },
    { at: 0.62, pose: REAR, ease: 'soft' },
    { at: 0.88, pose: REAR, ease: 'even' },
    { at: 1, pose: STAMP, ease: 'in' },
    { at: 2.3, pose: STAMP, ease: 'even' },
    { at: 3, pose: GUARD, ease: 'soft' },
  ],
  true,
)
const STAGGER = pose(GUARD, {
  hips: [-1.26, 1.1, 0, 0.16, 1.14, 0.12],
  chest: [0.16, -0.16, 0.1],
  head: [0.3, -0.4, 0.14],
  tool: [0.0, 2.14, 0.16, 0.24, 0.06, 0.24],
})
/** 버티던 다리가 꺾이기 직전. 모루가 한쪽으로 쏠린다 */
const BUCKLE = pose(GUARD, {
  hips: [-1.14, 1.22, 0.06, 0.1, 1.24, 0.16],
  chest: [0.1, -0.12, 0.12],
  head: [-0.2, -0.3, 0.1],
  handR: [0.56, PAW, 1.2],
  handL: [0.3, PAW + 0.1, -0.86],
  tool: [0.2, 2.18, 0.26, 0.2, 0.2, 0.36],
})
/** 그로기: 배를 깔고 주저앉았다. 모루는 옆으로 미끄러져 내렸다 */
const SLUMP = pose(GUARD, {
  hips: [-1.06, 0.62, 0, 0.06, 1.56, 0.12],
  chest: [0.08, 0.04, 0.08],
  head: [0.3, 0.36, 0.1],
  handR: [0.72, 0.36, 1.36],
  elbowR: [-0.6, 0.6, 0.6],
  handL: [0.84, 0.36, -1.18],
  elbowL: [-0.6, 0.6, -0.6],
  footR: [-1.6, ANKLE, 0.98, 0.9],
  footL: [-1.5, ANKLE, -0.98, -0.9],
  tool: [0.86, 0.8, 1.1, 0.5, 0.24, 0.6],
})
const COLLAPSE = track(
  [
    { at: 0, pose: GUARD, ease: 'even' },
    { at: 0.5, pose: STAGGER, ease: 'out' },
    { at: 1, pose: BUCKLE, ease: 'soft' },
    { at: 2, pose: SLUMP, ease: 'in' },
    { at: 3, pose: SLUMP, ease: 'even' },
  ],
  true,
)
const REEL = pose(REAR, {
  hips: [-0.98, 1.14, 0, 0.24, 0.42, 0.16],
  chest: [0.1, -0.24, 0.1],
  head: [0.3, 0.3, 0.2],
  handR: [0.3, 2.4, 1.2],
  handL: [0.5, 1.7, -1.2],
  tool: [-0.96, 2.22, -0.1, 0.24, -1.0, 0.24],
})
/** 앞으로 무너졌다. 모루가 아직 등 위에 떠 있다 */
const KNEEL = pose(SLUMP, {
  hips: [-0.98, 0.8, 0, 0.16, 1.74, 0.1],
  head: [0.2, 0.2, 0.2],
  tool: [0.3, 1.98, 0.14, 0.2, 0.7, 0.2],
})
/** 모루가 제 등을 눌러 땅에 파묻었다 */
const CRUSHED = pose(SLUMP, {
  hips: [-0.94, 0.58, 0, 0.12, 1.62, 0.24],
  chest: [0.08, 0.1, 0.12],
  head: [0.4, 0.5, 0.3],
  tool: [0.16, 1.36, 0.4, 0.5, 0.36, 0.46],
})
const FALL_TICKS = 100
const DEATH = track(
  [
    { at: 0, pose: GUARD, ease: 'even' },
    { at: 0.7, pose: REEL, ease: 'out' },
    { at: 1, pose: REEL, ease: 'even' },
    { at: 1.6, pose: KNEEL, ease: 'in' },
    { at: 2, pose: CRUSHED, ease: 'in' },
    { at: 3, pose: CRUSHED, ease: 'even' },
  ],
  true,
)
const DEATH_STAGES = { windup: 34, strike: 36, recover: 30 }
const GAIT: Gait = { stance: 0.62, lift: 0.26, drag: 1, mid: 0 }
const CYCLE = 1.8

/** 네 발이 대각선으로 짝지어 걷는다. 2막에는 두 주먹이 거의 함께 떨어진다. 자세의 발자리에 걸음을 더한다 */
function tread(out: Pose, act: Act, at: number, shift: number, ground: number): void {
  const rest = out[at]
  step(out, at, act, shift, GAIT, ground)
  out[at] += rest
}
/** 주먹이 떨어진 뒤의 꺼짐 0~1. 순식간에 꺼졌다가 느리게 돌아온다 */
const sink = (phase: number) => {
  const u = phase - Math.floor(phase)
  return smooth(clamp01(u / 0.1)) * (1 - smooth(clamp01((u - 0.1) / 0.5)))
}
function walk(out: Pose, act: Act): void {
  const { phase, rage } = act
  const left = 0.5 - 0.22 * smooth(rage)
  tread(out, act, POSE_AT.handR, 0, PAW)
  tread(out, act, POSE_AT.handL, 1 - left, PAW)
  tread(out, act, POSE_AT.footR, 0.56, ANKLE)
  tread(out, act, POSE_AT.footL, 0.06, ANKLE)
  // 떨어진 주먹 쪽으로 몸이 실리고, 가슴과 머리와 모루가 차례로 늦게 온다
  const sway = (late: number) => Math.cos(TAU * (phase - late))
  const dip = (late: number) => sink(phase - late) + sink(phase + left - late)
  out[POSE_AT.hips + 1] -= 0.1 * dip(0) - 0.03
  out[POSE_AT.hips + 2] += 0.09 * sway(0.12)
  out[POSE_AT.hips + 3] -= 0.1 * sway(0.02)
  out[POSE_AT.hips + 4] += 0.06 * dip(0.02)
  out[POSE_AT.hips + 5] += 0.09 * sway(0.14)
  out[POSE_AT.chest] += 0.16 * sway(0.08)
  out[POSE_AT.chest + 2] += 0.07 * sway(0.2)
  out[POSE_AT.head] -= 0.14 * sway(0.24)
  out[POSE_AT.head + 1] += 0.18 * dip(0.12) - 0.06
  out[TOOL + 1] -= 0.15 * dip(0.09) - 0.05
  out[TOOL + 2] += 0.17 * sway(0.24)
  out[TOOL + 3] -= 0.08 * sway(0.16)
  out[TOOL + 4] += 0.09 * dip(0.16) - 0.04
  out[TOOL + 5] += 0.2 * sway(0.28)
  out[POSE_AT.hang] += 0.3 * sway(0.3) * Math.sin(TAU * phase)
  out[POSE_AT.hang + 1] += 0.4 * sway(0.4)
}

/** 쥔 만큼 두 손목을 모루의 뒤축 곁으로 옮긴다 */
function clutch(out: Pose): void {
  const weight = out[CLUTCH]
  if (weight <= 0) return
  const [yaw, pitch, roll] = [out[TOOL + 3], out[TOOL + 4], out[TOOL + 5]]
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)]
  const [cr, sr] = [Math.cos(roll), Math.sin(roll)]
  for (let side = 1; side >= -1; side -= 2) {
    const at = side > 0 ? POSE_AT.handR : POSE_AT.handL
    const [x, z] = [-0.78, 0.52 * side]
    out[at] += (out[TOOL] + x * cy * cp + z * (-cy * sp * sr - sy * cr) - out[at]) * weight
    out[at + 1] += (out[TOOL + 1] - x * sp - z * cp * sr - out[at + 1]) * weight
    out[at + 2] +=
      (out[TOOL + 2] + x * sy * cp + z * (-sy * sp * sr + cy * cr) - out[at + 2]) * weight
  }
}

/** 온몸이 종처럼 떤다. 모루가 가장 크게, 몸이 그다음이다 */
function tremble(out: Pose, amount: number, tick: number): void {
  if (amount < 0.004) return
  out[POSE_AT.hips + 1] -= 0.09 * amount
  out[POSE_AT.hips + 5] += 0.05 * amount * Math.sin(tick * 1.9)
  out[POSE_AT.chest + 2] += 0.09 * amount * Math.sin(tick * 2.3 + 1)
  out[POSE_AT.head] += 0.16 * amount * Math.sin(tick * 2.7)
  out[POSE_AT.head + 1] += 0.2 * amount
  out[TOOL + 3] += 0.07 * amount * Math.sin(tick * 2.9)
  out[TOOL + 5] += 0.1 * amount * Math.sin(tick * 2.5)
  out[POSE_AT.hang] += 0.5 * amount * Math.sin(tick * 1.1)
}

function leapOn(out: Pose, tick: number, recover: number, act: Act): void {
  // 닿을 때 한 번, 고리가 터질 때마다 한 번씩 울린다
  let shake = 1.3 * Math.exp(-tick / 8)
  for (const { ticks } of ANVIL_BACK.rings) {
    if (tick >= ticks) shake += Math.exp(-(tick - ticks) / 9)
  }
  tremble(out, shake, act.tick)
  // 박힌 모루를 세 번 당긴다. 갈수록 세다
  const pull = (tick - 0.42 * recover) / (0.38 * recover)
  if (pull <= 0 || pull >= 1) return
  const tug = (0.5 + 0.6 * pull) * Math.max(Math.sin(3 * TAU * pull - 0.6), 0) ** 2
  out[POSE_AT.hips] -= 0.18 * tug
  out[POSE_AT.hips + 1] -= 0.08 * tug
  out[POSE_AT.hips + 4] -= 0.16 * tug
  out[POSE_AT.head + 1] -= 0.4 * tug
  out[TOOL + 3] += 0.1 * tug * Math.sin(act.tick * 0.8)
  out[TOOL + 4] -= 0.12 * tug
}

export const anvilBack: Visual = {
  height: 2.7,
  frame: FRAME,
  parts: PARTS,
  fallTicks: FALL_TICKS,
  core: 'anvilBlock',
  cycle: () => CYCLE,
  crack: (pose) => pose[HEAT],
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock, rage } = act
    const attack = attackOf(act)
    /** 2막에는 금이 늘 달아 있다 */
    const ember = 0.62 * smooth(rage) + 0.08 * rage * breath(clock, 1.4)
    if (attack) {
      const { id, stages } = attack
      const keys = id === 'attack.anvilSwing' ? SWING : id === 'attack.anvilStomp' ? STOMP : LEAP
      sampleTrack(keys, attack.tick, stages, 1.2, out)
      out[HEAT] = ember
      const since = attack.tick - stages.windup
      if (keys === STOMP) {
        if (since >= 0) {
          tremble(out, 0.8 * Math.exp(-since / 7), attack.tick)
          // 등의 모루가 한 박자 늦게 튀었다 내려앉는다
          out[TOOL + 1] += 0.2 * Math.sin(Math.PI * clamp01((since - 3) / 16))
        }
      } else if (keys === LEAP && since >= 0) {
        leapOn(out, since, stages.recover, act)
        const open = 1 - smooth(clamp01((since - stages.strike - 0.8 * stages.recover) / 20))
        out[HEAT] = Math.max(ember, 0.9 * open)
      }
      clutch(out)
      return
    }
    if (motion === 'dead') {
      sampleTrack(DEATH, tick, DEATH_STAGES, 1, out)
      // 버티는 동안 떨고, 모루가 등을 찍은 뒤 한 번 튄다
      const strain = clamp01(tick / 24) * (1 - clamp01((tick - 32) / 6))
      out[POSE_AT.chest + 2] += 0.05 * strain * Math.sin(tick * 1.7)
      const after = tick - 70
      if (after > 0) {
        out[TOOL + 1] += 0.16 * Math.abs(Math.sin(after * 0.34)) * Math.exp(-after / 7)
        out[TOOL + 5] += 0.1 * (1 - Math.exp(-after / 10))
      }
      out[HEAT] = 1
      clutch(out)
      return
    }
    if (motion === 'groggy') {
      const total = ticks > 0 ? ticks : 300
      sampleTrack(COLLAPSE, tick, { windup: 22, strike: 12, recover: total }, 1.4, out)
      const up = smooth(clamp01((tick - total + 54) / 54))
      if (up > 0) mixPose(out, GUARD, up, out)
      const down = smooth(clamp01((tick - 20) / 12)) * (1 - up)
      const heave = breath(tick / 60, 1.9)
      out[POSE_AT.hips + 1] += 0.035 * down * heave
      out[POSE_AT.chest + 1] += 0.05 * down * breath(tick / 60 - 0.2, 1.9)
      out[POSE_AT.head + 1] += 0.09 * down * breath(tick / 60 - 0.4, 1.9)
      out[POSE_AT.handR] += 0.12 * down * Math.max(breath(tick / 60, 3.1), 0)
      if (tick > 34) tremble(out, 0.7 * down * Math.exp(-(tick - 34) / 8), tick)
      out[HEAT] = Math.max(ember, 0.85 * down)
      return
    }
    if (motion === 'stagger') {
      mixPose(STAGGER, GUARD, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
      out[HEAT] = ember
      return
    }
    mixPose(GUARD, RAGED, smooth(rage), out)
    out[HEAT] = ember
    if (motion === 'walk' || motion === 'run') {
      walk(out, act)
      return
    }
    // 모루가 무거워 숨마다 가라앉고, 이따금 온몸을 추슬러 모루를 고쳐 진다
    const long = 3.4 - 1.2 * rage
    out[POSE_AT.hips + 1] += 0.035 * breath(clock, long)
    out[POSE_AT.chest + 1] += 0.03 * breath(clock - 0.25, long)
    out[TOOL + 1] += 0.05 * breath(clock - 0.4, long)
    out[TOOL + 5] += 0.05 * breath(clock, 5.7)
    out[POSE_AT.hips + 2] += 0.05 * breath(clock, 5.7)
    out[POSE_AT.head] += 0.16 * breath(clock, 4.3)
    out[POSE_AT.hang + 1] += 0.12 * breath(clock, 2.1)
    const shrug = Math.max(breath(clock, 7.3) - 0.86, 0) / 0.14
    out[POSE_AT.hips + 1] -= 0.09 * shrug
    out[TOOL + 1] += 0.1 * shrug
    out[TOOL + 4] -= 0.14 * shrug
    out[POSE_AT.head + 1] += 0.2 * shrug
  },
}
