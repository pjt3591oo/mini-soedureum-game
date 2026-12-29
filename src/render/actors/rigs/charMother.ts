// 숯어미(02의 10.5절, 04의 12.3절). 다리가 없다. 두 다리의 뼈가 뒤로 끌리는 자락 두 폭을 이끌고,
// 하려는 일을 자락이 먼저 보인다: 감으면 쓸기, 부풀면 재바람, 가라앉으면 그로기다.
// 몸을 두른 단은 셋이다. 허리의 숯 껍질은 골반에 붙고, 가운데 단과 바닥의 단은 저마다 다른 뼈라 차례로 늦게 온다.

import { CHAR_MOTHER } from '../../../data/bosses.ts'
import {
  type Act,
  breath,
  clamp01,
  sampleTrack,
  smooth,
  TAU,
  type Track,
  track,
} from '../motion.ts'
import {
  attach,
  BONE_INDEX,
  BONE_STRIDE,
  type Frame3,
  mixPose,
  POSE_AT,
  type Pose,
  pose,
  writeTurn,
} from '../skeleton.ts'
import { attackOf, part, type RigPart, SWELL, turned, type Visual } from './visual.ts'

/** 바닥의 단과 가운데 단이 골반보다 덜 돈 각. 손에 든 것이 없어 남는 칸을 쓴다 */
const HEM_YAW = POSE_AT.tool + 3
const VEIL_YAW = POSE_AT.tool + 4
/** 바닥의 단이 끌리지 않고 서는 골반의 높이. 이보다 주저앉으면 단이 접혀 겹친다 */
const HEM_STANDS = 1.34
const SIDES = [
  { foot: BONE_INDEX.footR, shin: BONE_INDEX.shinR, toe: POSE_AT.toe },
  { foot: BONE_INDEX.footL, shin: BONE_INDEX.shinL, toe: POSE_AT.toe + 1 },
] as const

const SHEETS = [BONE_INDEX.thighR, BONE_INDEX.shinR, BONE_INDEX.thighL, BONE_INDEX.shinL] as const
/** 뼈의 길이 방향은 두고, 겉(−x)이 위와 끌리는 쪽 사이를 보게 돌린다 */
function faceUp(bones: Float32Array, o: number): void {
  const [ux, uy, uz] = [bones[o + 3], bones[o + 4], bones[o + 5]]
  const flat = Math.hypot(ux, uz) || 1
  // 겉이 볼 쪽의 반대
  const [wx, wy, wz] = [(0.6 * ux) / flat, -1, (0.6 * uz) / flat]
  const along = wx * ux + wy * uy + wz * uz
  let [x, y, z] = [wx - along * ux, wy - along * uy, wz - along * uz]
  const size = Math.hypot(x, y, z) || 1
  x /= size
  y /= size
  z /= size
  bones[o] = x
  bones[o + 1] = y
  bones[o + 2] = z
  bones[o + 6] = y * uz - z * uy
  bones[o + 7] = z * ux - x * uz
  bones[o + 8] = x * uy - y * ux
}

/** 남는 뼈를 자락에 쓴다: 앞치마는 가운데 단, 매달린 것은 바닥의 단, 매듭은 어깨의 켜, 발은 자락의 끝이다 */
function settle(p: Pose, bones: Float32Array): void {
  const hips = POSE_AT.hips
  const [x, y, z] = [p[hips], p[hips + 1], p[hips + 2]]
  const [yaw, pitch, roll] = [p[hips + 3], p[hips + 4], p[hips + 5]]
  // 스프링은 앞치마를 두고 맞춘 것이라 무거운 자락에는 덜어 쓴다
  const [veilPitch, veilRoll] = [0.5 * p[POSE_AT.drape], 0.5 * p[POSE_AT.drape + 1]]
  const [hemPitch, hemRoll] = [0.35 * p[POSE_AT.hang], 0.35 * p[POSE_AT.hang + 1]]
  const low = Math.max(HEM_STANDS - y, 0)
  const veil = BONE_INDEX.drape * BONE_STRIDE
  writeTurn(bones, yaw + p[VEIL_YAW], 0.55 * pitch + veilPitch, 0.6 * roll + veilRoll, veil)
  const hem = BONE_INDEX.hang * BONE_STRIDE
  writeTurn(bones, yaw + p[HEM_YAW], 0.2 * pitch + hemPitch, 0.25 * roll + hemRoll, hem)
  for (let k = 0; k < 3; k++) {
    bones[veil + 9 + k] = k === 0 ? x : k === 1 ? y + 0.75 * low : z
    bones[hem + 9 + k] = k === 0 ? x : k === 1 ? y + low : z
  }
  // 어깨의 켜는 가슴이 숙은 만큼 되돌아 아래로 처진다
  const lean = p[POSE_AT.spine + 1] + p[POSE_AT.chest + 1] + pitch
  const [back, side] = [0.35 * p[POSE_AT.drape], 0.4 * p[POSE_AT.drape + 1]]
  attach(bones, BONE_INDEX.chest, BONE_INDEX.tail, -0.05, 0.46, 0, 0, back - 0.5 * lean, side)
  // 자락의 겉이 늘 위와 바깥을 본다. 다리로 풀면 누운 폭이 옆으로 뒤집힌다
  for (const bone of SHEETS) faceUp(bones, bone * BONE_STRIDE)
  // 자락의 끝은 아래 폭이 뻗은 쪽으로 눕는다
  for (const { foot, shin, toe } of SIDES) {
    const [o, from] = [foot * BONE_STRIDE, shin * BONE_STRIDE]
    writeTurn(bones, Math.atan2(bones[from + 5], bones[from + 3]), p[toe], 0, o)
  }
}

const FRAME: Frame3 = {
  hipHalf: 0.16,
  // 자락의 윗폭과 끝폭
  thigh: 1.26,
  shin: 1.34,
  spineAt: 0.14,
  chestAt: 0.38,
  neck: [0.06, 0.55],
  shoulder: [0, 0.44, 0.38],
  upperArm: 0.62,
  lowerArm: 0.6,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle,
}
/** 앞의 것일수록 끝까지 남는다. 가슴판이 깨지면 갇힌 숯불이 드러난다 */
const PLATES: RigPart[] = [
  part('charPlate', 'chest', 'none', true, {
    at: [0.36, 0.18, -0.09],
    scale: [1.2, 1.1, 1.15],
    basis: turned(-0.12, -0.12, 0.3),
    plate: 0,
  }),
  part('charPlate', 'chest', 'none', true, {
    at: [-0.37, 0.28, 0.14],
    scale: [1.2, 1.15, 1.2],
    basis: turned(2.7, -0.3),
    plate: 1,
  }),
  part('charPlate', 'hips', 'none', false, {
    at: [0.52, -0.5, 0.42],
    basis: turned(0.72, -0.42),
    scale: [1.2, 1.25, 1.25],
    plate: 2,
  }),
]
const ARMS: RigPart[] = (['R', 'L'] as const).flatMap((side) => {
  // 왼팔이 더 굵다
  const k = side === 'L' ? 1.18 : 1
  return [
    part('charUpperArm', `upperArm${side}`, 'none', true, { scale: [k, 1, k] }),
    part('charForearm', `lowerArm${side}`, 'none', true, { scale: [k, 1, k] }),
    part('charHand', `hand${side}`, 'none', true, { scale: [1.1 * k, 1.1, 1.1 * k] }),
  ]
})
const PARTS: RigPart[] = [
  part('charSkirt', 'hips'),
  part('charVeil', 'drape', 'none', false, { swells: true }),
  part('charHem', 'hang', 'none', false, { swells: true }),
  part('charWaist', 'spine', 'none', true),
  part('charTorso', 'chest', 'none', true),
  part('charMantle', 'tail', 'none', true),
  part('charCrown', 'chest', 'none', true),
  part('charHead', 'head', 'none', true),
  ...ARMS,
  part('charTrain', 'thighR'),
  part('charTrain', 'thighL'),
  part('charTail', 'shinR'),
  part('charTail', 'shinL'),
  part('charShred', 'footR'),
  part('charShred', 'footL'),
  ...PLATES,
]

/** 굽은 등에 긴 팔을 늘어뜨렸다. 두 자락이 뒤로 끌려 위에서 삼각형으로 보인다 */
const STAND = pose(null, {
  hips: [0, 1.42, 0, 0, 0.06, 0],
  spine: [0, 0.1, 0],
  chest: [0, 0.36, 0.03],
  head: [0, -0.04, -0.06],
  handR: [0.6, 1.14, 0.62],
  elbowR: [-0.7, 0, 0.8],
  handL: [0.52, 1.24, -0.72],
  elbowL: [-0.6, 0.1, -0.9],
  footR: [-1.95, 0.14, 0.52, 0.2],
  footL: [-1.95, 0.14, -0.52, -0.2],
})
/** 2막의 선 자세. 등을 곧추 말아 웅크리고 두 갈퀴손을 치켜들고 자락을 넓게 벌렸다 */
const RAGE = pose(STAND, {
  hips: [-0.06, 1.3, 0, 0, 0.2, 0],
  spine: [0, 0.2, 0],
  chest: [0, 0.38, -0.05],
  head: [0, -0.46, 0.08],
  handR: [0.86, 1.86, 0.84],
  elbowR: [-0.7, -0.6, 0.9],
  handL: [0.7, 1.6, -1.02],
  elbowL: [-0.7, -0.5, -0.9],
  footR: [-1.75, 0.16, 0.94, 0.3],
  footL: [-1.75, 0.16, -0.94, -0.3],
  hang: [0.1, 0],
})
RAGE[SWELL] = 0.08
/** 버릇: 이따금 품에 없는 것을 안고 내려다본다 */
const CRADLE = pose(STAND, {
  hips: [-0.04, 1.36, 0, 0.1, 0.08, 0.05],
  spine: [0.04, 0.2, 0.04],
  chest: [0.1, 0.42, 0.06],
  head: [0.34, 0.36, 0.24],
  handR: [0.52, 1.6, -0.16],
  elbowR: [-0.1, -0.5, 1],
  handL: [0.6, 1.78, 0.1],
  elbowL: [-0.1, -0.5, -1],
})

// ── 자락 쓸기: 몸을 감았다가 한 바퀴 돌며 자락으로 앞을 후린다. 돌림은 `SPIN`이 따로 준다 ──
const LEAN_IN = pose(STAND, {
  hips: [0.08, 1.46, 0, 0, 0.12, -0.05],
  chest: [-0.2, 0.2, 0],
  head: [0.2, -0.2, 0],
  handR: [0.8, 1.5, 0.95],
  handL: [0.3, 1.5, -1.05],
})
const COIL = pose(STAND, {
  hips: [-0.14, 1.12, 0, 0, 0.16, 0.08],
  spine: [0.36, 0.16, 0.04],
  chest: [0.52, 0.3, 0.06],
  head: [-1.0, -0.2, -0.1],
  handR: [-0.32, 1.52, 0.66],
  elbowR: [-0.4, 0.5, 1],
  handL: [0.66, 1.6, 0.14],
  elbowL: [0.3, 0.7, -0.6],
  footR: [-1.42, 0.14, 0.22, 0.1],
  footL: [-1.42, 0.14, -0.22, -0.1],
})
COIL[SWELL] = -0.06
const FLING = pose(STAND, {
  hips: [0, 1.44, 0, 0, -0.08, 0.14],
  spine: [-0.1, 0, 0.06],
  chest: [-0.3, 0.06, 0.1],
  head: [-0.36, -0.1, 0],
  handR: [0.06, 1.62, 1.3],
  elbowR: [-0.5, -0.4, 0.4],
  handL: [0.1, 2.02, -1.26],
  elbowL: [-0.5, -0.4, -0.4],
  footR: [-2.4, 0.62, 0.6, 0.5],
  footL: [-2.4, 0.62, -0.6, -0.5],
  toe: [0.1, 0.1],
})
FLING[SWELL] = 0.2
/** 돈 무게에 끌려 한쪽으로 쏠렸다가 선다 */
const WOBBLE = pose(STAND, {
  hips: [0.04, 1.3, 0.1, 0, 0.16, 0.16],
  spine: [0.1, 0.18, 0.06],
  chest: [0.2, 0.34, 0.08],
  head: [-0.2, 0.2, 0.1],
  handR: [0.7, 0.86, 0.8],
  handL: [0.3, 1.5, -1.0],
  footR: [-2.0, 0.2, 0.7, 0.2],
  footL: [-2.0, 0.2, -0.6, -0.2],
})
WOBBLE[SWELL] = 0.05
const SWEEP = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.14, pose: LEAN_IN, ease: 'soft' },
    { at: 0.5, pose: COIL, ease: 'soft' },
    { at: 0.74, pose: COIL, ease: 'even' },
    { at: 0.92, pose: FLING, ease: 'soft' },
    { at: 2, pose: FLING, ease: 'even' },
    { at: 2.5, pose: WOBBLE, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
/** 둘째 쓸기는 등 뒤를 친다. 첫 판정에서 이만큼 뒤가 둘째 판정이고, 타격 구간이 그만큼 길어진다 */
const AGAIN = CHAR_MOTHER.secondSweep.after
/** 몸이 돈 각. `late`는 판정에서 잰 틱이다. 판정 틱에 자락이 앞의 한가운데를 지난다 */
function spinOf(late: number, windup: number, encore: boolean): number {
  const time = 1 + late / windup
  if (time < 0.74) return 0.75 * smooth(clamp01(time / 0.55))
  if (time < 1) return 0.75 - (0.75 + Math.PI) * ((time - 0.74) / 0.26) ** 2
  // 판정을 지나 부채꼴의 끝까지 돌고, 남은 바퀴를 천천히 채워 다시 앞을 본다
  const past = -Math.PI - 1.45 * (1 - (1 - clamp01(late / 14)) ** 2)
  if (!encore) {
    const rest = smooth(clamp01((late - 10) / 34))
    return past + (-TAU - past) * rest
  }
  // 옆에서 한 번 힘을 모으고 같은 쪽으로 마저 돌아, 둘째 판정에 등 뒤의 한가운데를 지난다
  const on = clamp01((late - AGAIN + 12) / 12)
  if (on < 1)
    return past + 0.35 * smooth(clamp01((late - 12) / 12)) * (1 - on) - (past + TAU) * on * on
  const over = late - AGAIN
  return -TAU - 1.3 * smooth(clamp01(over / 10)) * (1 - smooth(clamp01((over - 12) / 34)))
}

// ── 숯덩이: 가슴의 숯불에서 퍼내 머리 위로 쳐든 뒤 던진다. 숯이 떨어지는 때가 판정이다 ──
const SCOOP = pose(STAND, {
  hips: [-0.06, 1.24, 0, 0.06, 0.16, 0],
  spine: [0, 0.3, 0],
  chest: [0.06, 0.5, 0],
  head: [0.1, 0.42, 0.06],
  handR: [0.72, 1.76, 0.1],
  elbowR: [-0.2, -0.5, 1],
  handL: [0.74, 1.84, -0.12],
  elbowL: [-0.2, -0.5, -1],
  footR: [-1.7, 0.14, 0.44, 0.2],
  footL: [-1.7, 0.14, -0.44, -0.2],
})
const HOIST = pose(STAND, {
  hips: [-0.2, 1.52, 0, 0, -0.2, 0],
  spine: [0, -0.16, 0],
  chest: [0, -0.24, 0],
  head: [0, -0.28, 0],
  handR: [-0.3, 3.1, 0.4],
  elbowR: [0.4, 0, 1],
  handL: [-0.3, 3.1, -0.4],
  elbowL: [0.4, 0, -1],
  footR: [-1.66, 0.14, 0.76, 0.2],
  footL: [-1.66, 0.14, -0.76, -0.2],
  hang: [-0.3, 0],
})
const THROW = pose(STAND, {
  hips: [0.18, 1.32, 0, 0, 0.3, 0],
  spine: [0, 0.24, 0],
  chest: [0, 0.32, 0],
  head: [0, -0.5, 0],
  handR: [1.5, 1.8, 0.56],
  elbowR: [-0.2, 0.2, 1],
  handL: [1.5, 1.8, -0.56],
  elbowL: [-0.2, 0.2, -1],
  footR: [-1.9, 0.4, 0.6, 0.2],
  footL: [-1.9, 0.4, -0.6, -0.2],
  hang: [0.3, 0],
})
/** 던진 팔이 제 무게로 바닥까지 떨어져 몸을 끌고 간다 */
const SPENT = pose(STAND, {
  hips: [0.24, 1.14, 0, -0.08, 0.36, 0.04],
  spine: [0, 0.32, 0],
  chest: [-0.06, 0.42, 0.04],
  head: [0.1, -0.1, 0.06],
  handR: [1.24, 0.72, 0.5],
  handL: [1.12, 0.86, -0.62],
  footR: [-1.86, 0.16, 0.6, 0.2],
  footL: [-1.86, 0.16, -0.6, -0.2],
})
/** 예고 가운데 손을 떠나는 때. vfx/charMother.ts가 이때부터 숯을 날린다 */
export const COAL_RELEASE = 0.58
const TOSS = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.22, pose: SCOOP, ease: 'soft' },
    { at: 0.28, pose: SCOOP, ease: 'even' },
    { at: 0.47, pose: HOIST, ease: 'soft' },
    { at: 0.51, pose: HOIST, ease: 'even' },
    { at: COAL_RELEASE + 0.03, pose: THROW, ease: 'in' },
    { at: 0.86, pose: SPENT, ease: 'out' },
    { at: 2.1, pose: SPENT, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)

// ── 재바람: 두 팔로 둘레의 바람을 퍼 안으며 자락을 부풀리고, 판정에서 몸을 접으며 내뿜는다 ──
const REACH = pose(STAND, {
  hips: [0.08, 1.32, 0, 0, 0.2, 0],
  spine: [0, 0.2, 0],
  chest: [0, 0.3, 0],
  head: [0, -0.2, 0],
  handR: [1.0, 1.1, 1.0],
  handL: [1.0, 1.1, -1.0],
  footR: [-1.8, 0.2, 0.7, 0.3],
  footL: [-1.8, 0.2, -0.7, -0.3],
})
const SWOLLEN = pose(STAND, {
  hips: [-0.1, 1.6, 0, 0, -0.14, 0],
  spine: [0, -0.16, 0],
  chest: [0, -0.3, 0],
  head: [0, -0.42, 0],
  handR: [-0.24, 2.1, 1.22],
  elbowR: [-0.6, -0.5, 0.2],
  handL: [-0.24, 2.1, -1.22],
  elbowL: [-0.6, -0.5, -0.2],
  footR: [-1.5, 1.0, 1.36, 1.25],
  footL: [-1.5, 1.0, -1.36, -1.25],
  toe: [-0.5, -0.5],
  drape: [-0.12, 0],
})
SWOLLEN[SWELL] = 0.3
const EXHALE = pose(STAND, {
  hips: [0.16, 1.16, 0, 0, 0.36, 0],
  spine: [0, 0.32, 0],
  chest: [0, 0.4, 0],
  head: [0, -0.66, 0],
  handR: [1.3, 1.36, 0.9],
  handL: [1.3, 1.36, -0.9],
  footR: [-1.95, 0.12, 0.95, 0.3],
  footL: [-1.95, 0.12, -0.95, -0.3],
  hang: [0.35, 0],
  drape: [0.3, 0],
})
EXHALE[SWELL] = -0.06
const EMPTY = pose(EXHALE, {
  hips: [0.14, 1.1, 0, 0, 0.36, 0.04],
  head: [0.1, 0.2, 0.08],
  handR: [0.92, 0.8, 0.76],
  handL: [0.86, 0.72, -0.8],
  hang: [0, 0],
  drape: [0, 0],
})
EMPTY[SWELL] = 0
const WIND = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.24, pose: REACH, ease: 'soft' },
    { at: 0.72, pose: SWOLLEN, ease: 'soft' },
    { at: 0.9, pose: SWOLLEN, ease: 'even' },
    { at: 1, pose: EXHALE, ease: 'in' },
    { at: 1.9, pose: EXHALE, ease: 'even' },
    { at: 2.35, pose: EMPTY, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)

const STAGGER = pose(STAND, {
  hips: [-0.24, 1.32, 0, 0.18, -0.2, 0.1],
  spine: [0.14, -0.18, 0.1],
  chest: [0.24, -0.2, 0.14],
  head: [0.3, -0.36, 0.28],
  handR: [0.06, 1.9, 1.05],
  handL: [0.56, 2.05, -0.86],
  hang: [-0.4, 0.2],
  drape: [-0.3, 0.2],
})
/** 버틴다: 앞으로 쏠린 몸을 두 팔을 벌려 가눈다 */
const TOTTER = pose(STAND, {
  hips: [-0.16, 1.4, 0.06, 0.16, -0.1, -0.12],
  spine: [0.1, -0.06, -0.06],
  chest: [0.16, 0.0, -0.1],
  head: [0.2, -0.1, -0.3],
  handR: [0.5, 1.9, 1.02],
  handL: [0.3, 1.3, -1.14],
})
/** 그로기: 자락이 바닥에 퍼지고 두 손으로 겨우 버틴다. 키가 절반으로 준다 */
const SLUMP = pose(STAND, {
  hips: [0.1, 0.84, 0, 0, 0.3, 0.1],
  spine: [0.05, 0.32, 0.05],
  chest: [0.1, 0.38, 0.06],
  head: [0.14, 0.5, 0.2],
  handR: [1.28, 0.38, 0.56],
  elbowR: [-0.4, 0.5, 1],
  handL: [1.12, 0.38, -0.66],
  elbowL: [-0.4, 0.5, -1],
  footR: [-1.75, 0.07, 1.05, 0.3],
  footL: [-1.75, 0.07, -1.05, -0.3],
})
SLUMP[SWELL] = 0.14
/** 쓰러짐: 한 번 꼿꼿이 솟아 하늘을 긁고, 두 손으로 버티다가 제 자락 위로 무너진다 */
const REEL = pose(HOIST, {
  hips: [-0.2, 1.54, 0, 0.14, -0.26, 0.08],
  spine: [0.05, -0.2, 0.05],
  chest: [0.12, -0.34, 0.12],
  head: [0.1, -0.56, 0.24],
  handR: [-0.1, 2.5, 1.0],
  handL: [0.36, 2.94, -0.6],
})
const FALLEN = pose(SLUMP, {
  hips: [0.2, 0.42, 0, 0.12, 0.62, 0.2],
  spine: [0.05, 0.42, 0.12],
  chest: [0.1, 0.4, 0.12],
  head: [0.24, 0.36, 0.36],
  handR: [1.7, 0.12, 0.7],
  handL: [1.4, 0.12, -0.85],
  footR: [-1.6, 0.05, 1.25, 0.4],
  footL: [-1.7, 0.05, -1.1, -0.4],
})
FALLEN[SWELL] = 0.22
const FALL_TICKS = 78
const DEATH: Track = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.75, pose: REEL, ease: 'out' },
    { at: 1.05, pose: REEL, ease: 'even' },
    { at: 1.42, pose: SLUMP, ease: 'in' },
    { at: 1.74, pose: SLUMP, ease: 'even' },
    { at: 2.25, pose: FALLEN, ease: 'in' },
    { at: 3, pose: FALLEN, ease: 'even' },
  ],
  true,
)
const DEATH_STAGES = { windup: 22, strike: 34, recover: 22 }

/** 골반의 수직축 둘레로 온몸을 돌린다. 발과 손은 몸의 좌표라 함께 돌려야 한다 */
function spin(out: Pose, angle: number, lag: number, veil: number, hem: number): void {
  out[POSE_AT.hips + 3] += angle
  out[VEIL_YAW] += bound(veil - angle, 0.7)
  out[HEM_YAW] += bound(hem - angle, 1.1)
  for (const at of [POSE_AT.handR, POSE_AT.handL, POSE_AT.elbowR, POSE_AT.elbowL]) {
    turn(out, at, angle)
  }
  for (const at of [POSE_AT.footR, POSE_AT.footL]) {
    turn(out, at, lag)
    out[at + 3] += lag
  }
  // 한 바퀴 돈 각을 다음 동작이 되감지 않게 줄여 둔다
  out[POSE_AT.hips + 3] -= TAU * Math.round(out[POSE_AT.hips + 3] / TAU)
}
const bound = (value: number, limit: number) => Math.min(Math.max(value, -limit), limit)
function turn(out: Pose, at: number, angle: number): void {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const [x, z] = [out[at], out[at + 2]]
  out[at] = x * c - z * s
  out[at + 2] = x * s + z * c
}

/** 미끄러지듯 끌되 한 번에 한쪽씩 몸을 당긴다. 골반, 가슴, 머리, 세 단의 자락, 끝의 차례로 늦다 */
function glide(act: Act, out: Pose): void {
  const wave = TAU * act.phase
  const { rage } = act
  const force = clamp01(act.speed / 1.6)
  const wild = 1 + 0.5 * rage
  const [hips, chest, head] = [POSE_AT.hips, POSE_AT.chest, POSE_AT.head]
  // 당길 때 솟았다가 끌려온 무게에 꺼진다
  const heave = Math.cos(2 * wave - 0.5)
  out[hips] += 0.05 * force * Math.sin(2 * wave) * wild
  out[hips + 1] += force * (0.075 * heave - 0.04) * wild
  out[hips + 2] += 0.13 * force * Math.sin(wave)
  out[hips + 3] += 0.16 * force * Math.cos(wave) * wild
  out[hips + 4] += force * (0.09 - 0.035 * heave)
  out[hips + 5] += 0.1 * force * Math.sin(wave)
  out[POSE_AT.spine] -= 0.1 * force * Math.cos(wave - 0.35)
  out[chest] -= 0.18 * force * Math.cos(wave - 0.7) * wild
  out[chest + 1] += 0.05 * force * Math.cos(2 * wave - 1.6)
  out[chest + 2] -= 0.13 * force * Math.sin(wave - 0.7)
  out[head] += 0.12 * force * Math.cos(wave - 1.3)
  out[head + 1] += 0.07 * force * Math.cos(2 * wave - 2.5)
  out[head + 2] += 0.1 * force * Math.sin(wave - 1.4)
  for (const side of [1, -1]) {
    // 앞을 긁어 제 몸을 끌어당기는 손
    const at = side > 0 ? POSE_AT.handR : POSE_AT.handL
    const reach = -side * Math.cos(wave - 0.9)
    out[at] += force * (0.27 * reach + 0.06) * wild
    out[at + 1] += force * (0.1 * Math.max(reach, 0) + 0.07 * Math.sin(2 * wave - 1))
    out[at + 2] += 0.07 * force * Math.sin(wave - 0.9)
  }
  out[VEIL_YAW] -= 0.2 * force * Math.cos(wave - 1.0)
  out[HEM_YAW] -= 0.32 * force * Math.cos(wave - 1.7)
  out[POSE_AT.drape] += force * (0.12 + 0.13 * Math.cos(2 * wave - 1.6))
  out[POSE_AT.drape + 1] -= 0.2 * force * Math.sin(wave - 1.0)
  out[POSE_AT.hang] += force * (0.2 + 0.2 * Math.cos(2 * wave - 2.6))
  out[POSE_AT.hang + 1] -= 0.34 * force * Math.sin(wave - 1.8)
  out[SWELL] += 0.045 * force * Math.sin(2 * wave - 2.4)
  const pull = Math.min(act.speed, 4) * 0.09
  for (const at of [POSE_AT.footR, POSE_AT.footL]) {
    const late = at === POSE_AT.footR ? 0 : 0.8
    const sway = Math.sin(wave - 1.7 + late)
    const ripple = Math.sin(2 * wave - 2.2 + late)
    out[at] -= pull * act.dirX - 0.08 * ripple * force
    out[at + 1] += force * (0.1 + 0.1 * ripple)
    out[at + 2] += 0.24 * sway * force * wild - pull * act.dirZ
    out[at === POSE_AT.footR ? POSE_AT.toe : POSE_AT.toe + 1] -=
      0.22 * force * Math.sin(2 * wave - 3.2 + late)
  }
}

export const charMother: Visual = {
  height: 3.2,
  frame: FRAME,
  parts: PARTS,
  fallTicks: FALL_TICKS,
  cycle: () => 2.6,
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock, rage } = act
    const attack = attackOf(act)
    if (attack) {
      const { id, stages } = attack
      const { windup } = stages
      if (id === 'attack.ashWind') {
        sampleTrack(WIND, attack.tick, stages, 0.8, out)
        // 두 손이 크게 원을 그리며 바람을 퍼 안는다
        const done = attack.tick / windup
        const stir = smooth(clamp01(done / 0.2)) * (1 - smooth(clamp01((done - 0.62) / 0.14)))
        const round = 0.24 * attack.tick
        for (const [at, late] of [
          [POSE_AT.handR, 0],
          [POSE_AT.handL, 0.9],
        ] as const) {
          out[at] += 0.24 * stir * Math.cos(round - late)
          out[at + 1] += 0.26 * stir * Math.sin(round - late)
        }
        out[POSE_AT.chest + 2] += 0.07 * stir * Math.sin(round)
        // 가득 부풀수록 떤다
        const full = out[SWELL] / 0.3
        if (full > 0) out[SWELL] += 0.03 * full * Math.sin(attack.tick * 0.9)
        return
      }
      if (id === 'attack.coalToss') {
        sampleTrack(TOSS, attack.tick, stages, 0.8, out)
        // 가슴 속을 뒤적인다
        const done = attack.tick / windup
        const dig = clamp01((done - 0.12) / 0.08) * clamp01((0.32 - done) / 0.06)
        out[POSE_AT.handR + 1] += 0.07 * dig * Math.sin(attack.tick * 0.9)
        out[POSE_AT.handL + 1] -= 0.07 * dig * Math.sin(attack.tick * 0.9)
        return
      }
      // 타격 구간의 길이는 뷰가 준다. 회수에서는 두 번 친 몫을 더한다
      const late = attack.tick - windup + (act.encore && motion.endsWith('.recover') ? AGAIN : 0)
      if (!act.encore || late < 0) sampleTrack(SWEEP, attack.tick, stages, 0.8, out)
      // 2막에는 자락을 거두지 않고 등 뒤까지 마저 후린 뒤에야 선다
      else mixPose(FLING, STAND, smooth(clamp01((late - AGAIN - 12) / 34)), out)
      // 팔과 몸통이 먼저 돌고 자락이 뒤따라 판정 틱에 앞의 한가운데를 지난다. 두른 단은 그보다 늦다
      const turnAt = (from: number) => spinOf(late + from, windup, act.encore)
      spin(out, turnAt(1.5), turnAt(0), turnAt(-0.5), turnAt(-2.5))
      return
    }
    if (motion === 'dead') {
      sampleTrack(DEATH, tick, DEATH_STAGES, 1, out)
      // 버티는 두 팔이 떤다
      const strain = clamp01((tick - 34) / 5) * clamp01((50 - tick) / 5)
      out[POSE_AT.chest + 1] += 0.04 * strain * Math.sin(tick * 1.3)
      return
    }
    if (motion === 'groggy') {
      const total = ticks > 0 ? ticks : 300
      const sag = clamp01((tick - 9) / 20) ** 2
      mixPose(STAND, TOTTER, smooth(clamp01(tick / 10)), out)
      mixPose(out, SLUMP, sag, out)
      // 주저앉은 무게가 한 번 되튄다
      const since = Math.max(tick - 29, 0)
      out[POSE_AT.hips + 1] += 0.07 * Math.exp(-since / 9) * Math.sin(since * 0.36)
      out[SWELL] += 0.1 * Math.exp(-since / 12) * Math.sin(since * 0.3)
      // 두 손을 짚고 골반부터 밀어 올린다
      const up = smooth(clamp01((tick - total + 52) / 52))
      const heave = sag * (1 - up)
      out[POSE_AT.chest + 1] += 0.07 * heave * breath(tick / 60, 1.7)
      out[POSE_AT.hips + 1] += 0.025 * heave * breath(tick / 60 - 0.2, 1.7)
      out[POSE_AT.head + 2] += 0.1 * heave * breath(tick / 60, 3.1)
      mixPose(out, STAND, up, out)
      return
    }
    if (motion === 'stagger') {
      const t = ticks > 0 ? clamp01(tick / ticks) : 0
      mixPose(STAGGER, STAND, smooth(t), out)
      return
    }
    // 아홉 숨에 한 번 품을 내려다본다. 걸을 때와 2막에는 하지 않는다
    const lull = motion === 'idle' ? (1 - rage) * clamp01(2.2 * breath(clock, 13) - 1.2) : 0
    mixPose(STAND, CRADLE, smooth(lull), out)
    if (rage > 0) mixPose(out, RAGE, smooth(rage), out)
    const pace = 3.6 - 1.4 * smooth(rage)
    const breathing = rage > 0.5 ? breath(clock, pace) : breath(clock, 3.6)
    out[POSE_AT.hips + 1] += 0.022 * breathing
    out[POSE_AT.chest + 1] += 0.05 * breathing
    out[POSE_AT.hips + 5] += 0.03 * breath(clock, 5.3) + 0.05 * lull * breath(clock, 2.4)
    out[POSE_AT.chest + 2] -= 0.03 * breath(clock - 0.5, 5.3)
    out[POSE_AT.head + 2] += 0.08 * breath(clock, 6.1)
    out[POSE_AT.handR + 1] += 0.06 * breath(clock - 0.4, 3.6)
    out[POSE_AT.handL + 1] += 0.06 * breath(clock - 0.9, 3.6)
    // 바람 없이도 자락이 천천히 물결친다
    out[POSE_AT.drape + 1] += 0.1 * breath(clock - 0.7, 5.3)
    out[POSE_AT.hang + 1] += 0.16 * breath(clock - 1.4, 5.3)
    out[SWELL] += 0.03 * breath(clock - 0.5, 3.6)
    out[POSE_AT.toe] -= 0.08 + 0.08 * breath(clock - 1.2, 3.6)
    out[POSE_AT.toe + 1] -= 0.08 + 0.08 * breath(clock - 1.9, 3.6)
    if (motion === 'walk') glide(act, out)
  },
}
