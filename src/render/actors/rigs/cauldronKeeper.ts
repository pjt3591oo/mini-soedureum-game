// 솥지기(02의 10.2절, 04의 12.3절). 허리를 깊이 굽혀 등에 솥을 졌다. 무엇을 하려는지는 솥의 기울기가 먼저 말한다:
// 솥이 앞으로 넘어오면 쏟기, 테가 앞을 겨누면 들이받기, 옆으로 가라앉으면 그로기다.
// 솥은 가슴이 아니라 제 뼈에 실려 몸보다 한 박자 늦게 기운다. 매단 갈고리와 앞치마는 그보다 더 늦다.
import { CAULDRON_KEEPER, KEEPER_ATTACKS } from '../../../data/bosses.ts'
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
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

/** 선 자세에서 가슴까지 굽은 각의 합. 솥은 이만큼 되돌려 붙여 곧게 앉힌다 */
const STOOP = { hips: 0.34, spine: 0.24, chest: 0.34 }
const BENT = STOOP.hips + STOOP.spine + STOOP.chest
const HIP_Y = 1.16
/** 선 자세에서 솥의 바닥이 놓일 자리(몸의 좌표) */
const POT_FOOT = [-0.6, 1.42] as const
/** 솥이 몸과 따로 기운 각의 칸. 손에 든 것이 없어 남는 칸을 쓴다 */
const POT = { yaw: POSE_AT.tool + 3, pitch: POSE_AT.tool + 4, roll: POSE_AT.tool + 5 }
/** 갈고리를 매단 자리(솥의 좌표) */
const HOOKS = [
  { bone: BONE_INDEX.hang, at: [-0.42, 1.38, 1.16] },
  { bone: BONE_INDEX.tail, at: [-0.86, 1.38, -0.9] },
] as const

/** 솥을 가슴에 싣고, 그 테에 갈고리를 매단다. 갈고리는 솥이 기울어도 아래로 처진다 */
function settle(p: Pose, bones: Float32Array): void {
  const pot = BONE_INDEX.tool
  const [yaw, pitch, roll] = [p[POT.yaw], p[POT.pitch] - BENT, p[POT.roll]]
  attach(bones, BONE_INDEX.chest, pot, POT_AT[0], POT_AT[1], 0, yaw, pitch, roll)
  const o = pot * BONE_STRIDE
  const turn = p[POSE_AT.hips + 3]
  for (const { bone, at } of HOOKS) {
    const to = bone * BONE_STRIDE
    writeTurn(bones, turn, 0.7 * p[POSE_AT.hang], 0.7 * p[POSE_AT.hang + 1], to)
    for (let k = 0; k < 3; k++) {
      bones[to + 9 + k] =
        bones[o + 9 + k] +
        bones[o + k] * at[0] +
        bones[o + 3 + k] * at[1] +
        bones[o + 6 + k] * at[2]
    }
  }
}

const FRAME: Frame3 = {
  hipHalf: 0.3,
  thigh: 0.62,
  shin: 0.55,
  spineAt: 0.15,
  chestAt: 0.3,
  neck: [0.1, 0.88],
  shoulder: [0.02, 0.45, 0.68],
  upperArm: 0.68,
  lowerArm: 0.66,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle,
}

/** 몸의 좌표를 선 자세의 가슴 좌표로 옮긴다 */
function onChest(x: number, y: number): [number, number, number] {
  const lower = STOOP.hips
  const upper = STOOP.hips + STOOP.spine
  const dx = x - (FRAME.spineAt * Math.sin(lower) + FRAME.chestAt * Math.sin(upper))
  const dy = y - (HIP_Y + FRAME.spineAt * Math.cos(lower) + FRAME.chestAt * Math.cos(upper))
  const [c, s] = [Math.cos(BENT), Math.sin(BENT)]
  return [dx * c - dy * s, dx * s + dy * c, 0]
}
const POT_AT = onChest(...POT_FOOT)
/** 솥의 배에 붙은 판. `turn`은 솥을 위에서 본 각이다 */
const onPot = (turn: number, high: number, plate: number): RigPart =>
  part('keeperPlate', 'tool', 'none', true, {
    at: [1.17 * Math.cos(turn), high, 1.17 * Math.sin(turn)],
    basis: turned(turn, 0),
    scale: [1.25, 1.2, 1.6],
    plate,
  })
/** 앞의 것일수록 끝까지 남는다. 하나는 왼어깨를 덮고, 둘은 솥의 뒤를 감쌌다 */
const PLATES: RigPart[] = [
  part('keeperPlate', 'chest', 'none', true, {
    at: [0.12, 0.66, -0.58],
    basis: turned(-0.5, -1.0, 0.2),
    scale: [1.2, 1.1, 1.15],
    plate: 0,
  }),
  onPot(2.5, 0.68, 1),
  onPot(-2.5, 0.68, 2),
]
const LIMBS: RigPart[] = (['R', 'L'] as const).flatMap((side) => [
  part('keeperUpperArm', `upperArm${side}`, 'none', true),
  part('keeperForearm', `lowerArm${side}`, 'none', true),
  part(side === 'R' ? 'keeperLadle' : 'keeperHand', `hand${side}`, 'none', true),
  part('keeperThigh', `thigh${side}`),
  part('keeperShin', `shin${side}`),
  part('keeperBoot', `foot${side}`),
])
const PARTS: RigPart[] = [
  part('keeperHips', 'hips'),
  part('keeperBelly', 'spine', 'none', true),
  part('keeperChest', 'chest', 'none', true),
  part('keeperHead', 'head', 'none', true, { scale: [1.2, 1.15, 1.2] }),
  part('keeperApron', 'drape'),
  ...LIMBS,
  part('keeperPot', 'tool', 'none', true),
  part('keeperTackle', 'hang', 'none', true),
  part('keeperTackle', 'tail', 'none', true, { scale: [0.85, 0.8, 0.85], basis: turned(2.4) }),
  ...PLATES,
]

const STAND = pose(null, {
  hips: [0, HIP_Y, 0, 0, STOOP.hips, 0],
  spine: [0, STOOP.spine, 0],
  chest: [0, STOOP.chest, 0],
  head: [0, -0.72, 0],
  // 국자는 앞에 늘어뜨리고, 왼손은 솥의 배를 받친다
  handR: [1.12, 0.92, 0.92],
  elbowR: [-0.5, 0.2, 1],
  handL: [0.46, 1.3, -1.2],
  elbowL: [0.9, 0.1, -0.7],
  footR: [-0.16, ANKLE, 0.46, 0.3],
  footL: [0.16, ANKLE, -0.46, -0.25],
})
/** 2막. 더 낮게 웅크리고 국자를 치켜든다. 솥이 앞으로 기울어 안이 보인다 */
const RAGE = pose(STAND, {
  hips: [-0.1, 1.02, 0, 0, 0.48, 0.03],
  spine: [0, 0.32, 0],
  chest: [0, 0.36, 0.03],
  head: [0, -1.0, 0],
  handR: [1.2, 1.7, 1.24],
  elbowR: [-0.4, -0.5, 1],
  handL: [0.86, 1.0, -1.16],
  elbowL: [0.0, 0.6, -1],
  footR: [-0.34, ANKLE, 0.6, 0.45],
  footL: [0.24, ANKLE, -0.6, -0.35],
  tool: [0, 0, 0, 0, 0.1, 0],
})
/** 버릇: 흘러내리는 솥을 추켜 멘다. 무릎을 굽혀 받치고(HUNCH) 튕겨 올린다(HITCH) */
const HUNCH = pose(STAND, {
  hips: [-0.06, 1.0, -0.04, 0, 0.46, -0.05],
  chest: [0, 0.4, -0.05],
  head: [0.1, -0.7, -0.1],
  handR: [0.84, 1.06, 1.14],
  handL: [0.5, 1.16, -1.18],
  tool: [0, 0, 0, 0, -0.1, -0.1],
  elbowL: [0.9, 0.2, -0.7],
})
const HITCH = pose(STAND, {
  hips: [0.02, 1.24, 0.03, 0, 0.24, 0.03],
  spine: [0, 0.16, 0],
  chest: [0, 0.26, 0.04],
  head: [-0.1, -0.8, 0.06],
  handR: [0.98, 1.16, 1.06],
  handL: [0.5, 1.5, -1.2],
  tool: [0, 0, 0, 0, 0.09, 0.06],
  elbowL: [0.9, -0.1, -0.6],
})
// ── 국자 치기: 앞을 훑어 퍼 올린 국자를 솥 위로 넘겨 들었다가, 솥의 무게까지 실어 내리친다 ──
const DIP_LOW = pose(STAND, {
  hips: [0.1, 1.04, 0, -0.16, 0.46, -0.04],
  spine: [-0.06, 0.3, 0],
  chest: [-0.12, 0.38, -0.05],
  head: [0.1, -0.9, 0],
  handR: [1.24, 0.72, 0.5],
  handL: [0.3, 1.36, -1.24],
  footR: [-0.2, ANKLE, 0.46, 0.4],
  footL: [0.24, ANKLE, -0.46, -0.1],
})
const DIP = pose(STAND, {
  hips: [-0.16, 1.14, 0.06, 0.24, 0.16, 0.06],
  spine: [0.08, 0.1, 0.03],
  chest: [0.16, 0.18, 0.09],
  head: [-0.36, -0.34, -0.06],
  handR: [0.0, 2.94, 0.8],
  elbowR: [0.5, 0.2, 1],
  handL: [0.72, 1.56, -1.02],
  footR: [-0.38, ANKLE, 0.5, 0.5],
  footL: [0.34, ANKLE, -0.46, -0.1],
  tool: [0, 0, 0, 0, -0.1, 0.05],
})
const DIP_DEEP = pose(DIP, {
  hips: [-0.28, 1.08, 0.08, 0.34, 0.06, 0.08],
  chest: [0.22, 0.14, 0.11],
  handR: [-0.28, 2.88, 0.8],
  tool: [0, 0, 0, 0, -0.16, 0.07],
})
const CRASH = pose(STAND, {
  hips: [0.26, 0.92, 0, -0.1, 0.52, -0.04],
  spine: [-0.06, 0.32, 0],
  chest: [-0.12, 0.32, -0.06],
  head: [0.1, -0.9, 0],
  handR: [2.12, 0.6, 0.3],
  elbowR: [-0.3, 0.6, 0.8],
  handL: [0.0, 1.5, -1.36],
  footR: [-0.38, ANKLE, 0.5, 0.4],
  footL: [0.5, ANKLE, -0.46, -0.1],
})
/** 몸은 박혔는데 솥이 뒤늦게 앞으로 쏠려 더 눌러앉힌다 */
const CRASH_SINK = pose(CRASH, {
  hips: [0.3, 0.8, 0, -0.14, 0.58, -0.07],
  chest: [-0.14, 0.38, -0.08],
  head: [0.1, -0.7, 0.08],
  handR: [2.1, 0.44, 0.3],
  handL: [0.72, 0.94, -1.1],
  tool: [0, 0, 0, 0, 0.2, -0.06],
})
/** 박힌 국자를 뽑느라 뒤로 쏠린다 */
const WRENCH = pose(STAND, {
  hips: [-0.14, 1.06, 0.04, 0.12, 0.24, 0.07],
  spine: [0.04, 0.16, 0],
  chest: [0.12, 0.26, 0.07],
  head: [-0.1, -0.5, -0.06],
  handR: [1.3, 1.3, 0.76],
  handL: [0.56, 1.5, -1.12],
  footR: [-0.4, ANKLE, 0.5, 0.4],
  footL: [0.36, ANKLE, -0.46, -0.1],
  tool: [0, 0, 0, 0, -0.12, 0.08],
})
const LADLE = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.2, pose: DIP_LOW, ease: 'soft' },
    { at: 0.6, pose: DIP, ease: 'soft' },
    { at: 0.86, pose: DIP_DEEP, ease: 'soft' },
    { at: 1, pose: CRASH, ease: 'in' },
    { at: 2, pose: CRASH_SINK, ease: 'out' },
    { at: 2.36, pose: CRASH_SINK, ease: 'even' },
    { at: 2.66, pose: WRENCH, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
// ── 기름 쏟기: 무릎으로 받쳐 솥을 추켜올렸다가, 깊이 절해 머리 위로 넘긴다 ──
const SQUAT = pose(HUNCH, {
  hips: [-0.16, 0.9, 0, 0, 0.44, 0],
  chest: [0, 0.4, 0],
  handR: [0.66, 1.2, 1.2],
  handL: [0.6, 1.2, -1.2],
  elbowL: [0.2, 1, -0.4],
  footR: [-0.36, ANKLE, 0.58, 0.4],
  footL: [0.3, ANKLE, -0.58, -0.3],
  tool: [0, 0, 0, 0, -0.06, 0],
})
const LIFT = pose(STAND, {
  hips: [-0.2, 1.2, 0, 0, 0.1, 0],
  spine: [0, 0.08, 0],
  chest: [0, 0.18, 0],
  head: [0, -0.34, 0],
  handR: [0.66, 1.74, 1.14],
  handL: [0.5, 1.74, -1.16],
  elbowL: [-0.8, 0.5, 0],
  footR: [-0.36, ANKLE, 0.58, 0.4],
  footL: [0.3, ANKLE, -0.58, -0.3],
  tool: [0, 0, 0, 0, -0.08, 0],
})
const TIP = pose(STAND, {
  hips: [-0.46, 1.04, 0, 0, 0.72, 0],
  spine: [0, 0.48, 0],
  chest: [0, 0.68, 0],
  head: [0, -1.1, 0],
  handR: [0.74, 0.9, 1.12],
  elbowR: [-0.6, 0.4, 1],
  handL: [0.7, 0.84, -1.04],
  elbowL: [-0.6, 0.4, -1],
  footR: [-0.42, ANKLE, 0.62, 0.4],
  footL: [0.38, ANKLE, -0.62, -0.3],
  tool: [0, 0, 0, 0, 0.16, 0],
})
/** 빈 솥이 도로 넘어와 뒤로 비틀거린다 */
const RECOIL = pose(STAND, {
  hips: [-0.24, 1.1, 0.05, 0.08, 0.2, 0.08],
  spine: [0, 0.14, 0],
  chest: [0, 0.22, 0.06],
  head: [0.1, -0.5, 0.1],
  handR: [0.9, 1.4, 1.2],
  handL: [0.72, 1.5, -1.16],
  footR: [-0.5, ANKLE, 0.56, 0.4],
  footL: [0.24, ANKLE, -0.56, -0.3],
  tool: [0, 0, 0, 0, -0.12, 0.08],
})
/** 예고 가운데 기름이 솥을 떠나는 때. vfx/cauldronKeeper.ts가 이때부터 덩이를 날린다 */
export const OIL_RELEASE = 0.56
const POUR = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.16, pose: SQUAT, ease: 'soft' },
    { at: 0.32, pose: LIFT, ease: 'soft' },
    { at: 0.38, pose: LIFT, ease: 'even' },
    { at: OIL_RELEASE + 0.06, pose: TIP, ease: 'in' },
    { at: 2.1, pose: TIP, ease: 'even' },
    { at: 2.6, pose: RECOIL, ease: 'soft' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
// ── 솥 들이받기: 솥의 테를 앞으로 겨누고 뒷발을 긁다가 내닫는다 ──
const BRACE = pose(STAND, {
  hips: [-0.34, 0.92, 0, 0, 0.62, 0],
  spine: [0, 0.42, 0],
  chest: [0, 0.5, 0],
  head: [0, -1.12, 0],
  handR: [0.7, 1.0, 1.26],
  elbowR: [-0.8, 0.5, 0.8],
  handL: [0.76, 0.9, -1.16],
  elbowL: [-0.8, 0.5, -0.8],
  footR: [-0.76, ANKLE, 0.5, 0.2],
  footL: [0.34, ANKLE, -0.5, -0.1],
  tool: [0, 0, 0, 0, 0.08, 0],
})
const BRACE_DEEP = pose(BRACE, {
  hips: [-0.54, 0.82, 0, 0, 0.68, 0],
  chest: [0, 0.54, 0],
  tool: [0, 0, 0, 0, 0.04, 0],
})
const RAM = pose(BRACE, {
  hips: [0.1, 0.94, 0, 0, 0.72, 0],
  handR: [0.14, 1.14, 1.38],
  handL: [0.14, 1.14, -1.38],
  footR: [-0.5, ANKLE, 0.48, 0.1],
  footL: [0.4, ANKLE, -0.48, -0.1],
  tool: [0, 0, 0, 0, 0.16, 0],
})
/** 발을 박고 버티지만 솥이 앞으로 끌고 간다 */
const SKID = pose(STAND, {
  hips: [-0.2, 0.88, 0, 0.1, 0.36, 0.05],
  spine: [0, 0.3, 0],
  chest: [0.06, 0.42, 0.04],
  head: [0, -0.7, 0.1],
  handR: [1.06, 0.98, 1.14],
  handL: [0.96, 1.0, -1.08],
  footR: [-0.1, ANKLE, 0.56, 0.4],
  footL: [0.52, ANKLE, -0.54, -0.2],
  tool: [0, 0, 0, 0, 0.24, 0.05],
})
/** 예고가 다 차기 전에 몸이 먼저 나간다. 그 틱과, 예고 가운데의 자리 */
const LEAP_TICK = KEEPER_ATTACKS['attack.potCharge'].windupTicks - CAULDRON_KEEPER.charge.leadTicks
const LEAP = LEAP_TICK / KEEPER_ATTACKS['attack.potCharge'].windupTicks
const CHARGE = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.12, pose: HITCH, ease: 'soft' },
    { at: 0.42, pose: BRACE, ease: 'soft' },
    { at: LEAP - 0.02, pose: BRACE_DEEP, ease: 'soft' },
    { at: LEAP + 0.07, pose: RAM, ease: 'in' },
    { at: 2.02, pose: RAM, ease: 'even' },
    { at: 2.3, pose: SKID, ease: 'out' },
    { at: 2.5, pose: SKID, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
/** 이보다 긴 회수나 경직은 벽에 부딪혀 멎은 것이다 */
const CHARGE_RECOVER = KEEPER_ATTACKS['attack.potCharge'].recoverTicks
const STAGGER = pose(STAND, {
  hips: [-0.26, 1.06, 0.06, 0.16, 0.08, 0.1],
  spine: [0.04, 0.1, 0.04],
  chest: [0.2, 0.12, 0.12],
  head: [0.3, -0.42, 0.26],
  handR: [0.7, 1.6, 1.3],
  handL: [0.74, 1.84, -1.06],
  footR: [-0.44, ANKLE, 0.52, 0.4],
  tool: [0, 0, 0, 0, -0.18, 0.14],
  hang: [-0.6, 0.3],
  drape: [0.3, 0.1],
})
/** 벽에 부딪혀 멎었다. 솥이 앞으로 쏠리고 두 손이 풀린다 */
const DAZED = pose(BRACE, {
  hips: [-0.12, 0.8, 0, 0.1, 0.48, 0.14],
  chest: [0.05, 0.42, 0.08],
  head: [0.24, -0.4, 0.3],
  handR: [0.96, 0.82, 1.06],
  handL: [0.84, 0.6, -0.98],
  tool: [0, 0, 0, 0, 0.16, 0.12],
})
/** 한쪽 무릎이 먼저 꺾인다 */
const BUCKLE = pose(STAND, {
  hips: [-0.1, 0.92, 0.12, 0.1, 0.42, 0.2],
  spine: [0, 0.26, 0.05],
  chest: [0.08, 0.34, 0.08],
  head: [0.2, -0.6, 0.1],
  handR: [1.24, 0.94, 0.98],
  handL: [0.6, 1.7, -1.16],
  elbowL: [0.7, -0.4, -0.5],
  footR: [-0.3, ANKLE, 0.6, 0.5],
  footL: [-0.1, ANKLE, -0.6, -0.4],
  tool: [0, 0, 0, 0, 0.02, 0.2],
})
/** 그로기: 두 무릎이 꺾이고 솥이 옆으로 가라앉아 키가 준다 */
const SLUMP = pose(STAND, {
  hips: [-0.16, 0.6, 0, 0.08, 0.52, 0.16],
  spine: [0, 0.3, 0.06],
  chest: [0.06, 0.34, 0.08],
  head: [0.1, -0.1, 0.24],
  handR: [1.1, 0.82, 0.92],
  elbowR: [-0.4, 0.6, 1],
  handL: [0.98, 0.42, -0.88],
  elbowL: [-0.4, 0.6, -1],
  footR: [-0.5, ANKLE, 0.66, 0.6],
  footL: [-0.4, ANKLE, -0.66, -0.6],
  tool: [0, 0, 0, 0, 0.06, 0.1],
})
/** 쓰러짐: 솥의 무게에 끌려 뒤로 젖혔다가, 국자를 짚고 버티고, 앞으로 엎어지며 솥이 넘어간다 */
const REEL = pose(STAND, {
  hips: [-0.36, 1.1, 0, 0.18, -0.06, 0.1],
  spine: [0.05, -0.04, 0.05],
  chest: [0.16, 0.04, 0.1],
  head: [0.1, -0.4, 0.26],
  handR: [0.6, 2.2, 1.2],
  elbowR: [-0.4, -0.5, 1],
  handL: [0.9, 1.9, -1.0],
  footR: [-0.5, ANKLE, 0.54, 0.4],
  footL: [0.24, ANKLE, -0.54, -0.3],
  tool: [0, 0, 0, 0, -0.2, 0.12],
})
const PROP = pose(SLUMP, {
  hips: [-0.2, 0.72, 0.04, -0.1, 0.4, 0.12],
  chest: [-0.1, 0.36, 0.06],
  head: [0, -0.7, 0.1],
  handR: [1.12, 0.84, 0.66],
  handL: [0.5, 1.2, -1.2],
  tool: [0, 0, 0, 0, -0.04, 0.12],
})
const FALLEN = pose(SLUMP, {
  hips: [-0.34, 0.42, 0, 0.12, 0.84, 0.2],
  spine: [0.05, 0.46, 0.1],
  chest: [0.1, 0.5, 0.14],
  head: [0.2, -0.5, 0.3],
  handR: [1.24, 0.56, 1.06],
  handL: [1.14, 0.3, -1.0],
  footR: [-1.1, ANKLE, 0.5, 0.4],
  footL: [-1.0, ANKLE, -0.6, -0.5],
  tool: [0, 0, 0, 0, 0.3, 0.16],
})
const FALL_TICKS = 84
const DEATH = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.8, pose: REEL, ease: 'out' },
    { at: 1.02, pose: REEL, ease: 'even' },
    { at: 1.32, pose: PROP, ease: 'in' },
    { at: 1.68, pose: PROP, ease: 'even' },
    { at: 2.15, pose: FALLEN, ease: 'in' },
    { at: 3, pose: FALLEN, ease: 'even' },
  ],
  true,
)
const DEATH_STAGES = { windup: 24, strike: 38, recover: 22 }
const GAIT: Gait = { stance: 0.64, lift: 0.19, drag: 1, mid: 0 }

function daze(tick: number, ticks: number, out: Pose): void {
  mixPose(RAM, DAZED, smooth(clamp01(tick / 8)), out)
  // 부딪힌 솥이 종처럼 한동안 흔들린다
  const ring = Math.exp(-tick / 22) * Math.sin(tick * 0.34)
  out[POT.pitch] += 0.16 * ring
  out[POT.roll] += 0.1 * Math.exp(-tick / 26) * Math.sin(tick * 0.25 + 1)
  out[POSE_AT.head + 2] += 0.12 * breath(tick / 60, 1.3)
  mixPose(out, STAND, smooth(clamp01((tick - ticks + 34) / 34)), out)
}
/** 디딘 뒤 `t` 틱이 지났을 때의 울림. 처음이 크고 곧 잦아든다 */
const jolt = (t: number, span: number) =>
  t <= 0 ? 0 : Math.exp(-t / span) * Math.sin(Math.min(t * 0.55, 60))

/** 솥이 좌우로 크게 기울고, 디딘 발로 온몸이 꺼진다. 솥, 앞치마, 갈고리가 차례로 늦다 */
function trudge(act: Act, out: Pose): void {
  const turn = TAU * act.phase
  const beat = 2 * act.phase
  const since = beat - Math.floor(beat)
  const [hips, chest, head] = [POSE_AT.hips, POSE_AT.chest, POSE_AT.head]
  const wild = 1 + 0.35 * act.rage
  // 디딜 때 무릎이 꺼졌다가 힘겹게 밀어 올린다
  const sink = (1 - since) ** 2 * smooth(clamp01(since / 0.14))
  out[hips] -= 0.05 * Math.cos(2 * turn + 0.6)
  out[hips + 1] += (0.035 - 0.15 * sink) * wild
  out[hips + 2] += 0.12 * Math.sin(turn - 0.2)
  out[hips + 3] -= 0.15 * Math.cos(turn)
  out[hips + 4] += 0.05 + 0.07 * sink
  out[hips + 5] += 0.1 * Math.sin(turn - 0.2) * wild
  out[POSE_AT.spine] += 0.08 * Math.cos(turn - 0.4)
  out[chest] += 0.14 * Math.cos(turn - 0.7)
  out[chest + 1] += 0.06 * Math.cos(2 * turn - 1.3)
  out[chest + 2] -= 0.07 * Math.sin(turn - 0.7)
  out[head] -= 0.08 * Math.cos(turn - 1.2)
  out[head + 1] += 0.1 * Math.cos(2 * turn - 2.2)
  out[head + 2] -= 0.09 * Math.sin(turn - 1.2)
  // 솥은 한 박자 늦게 반대로 넘어갔다가 끌려온다
  out[POT.yaw] += 0.06 * Math.cos(turn - 1.3)
  out[POT.pitch] += 0.06 * Math.cos(2 * turn - 2.4) * wild
  out[POT.roll] += 0.13 * Math.sin(turn - 1.5) * wild
  out[POSE_AT.handR] -= 0.24 * Math.cos(turn - 0.5)
  out[POSE_AT.handR + 1] += 0.08 * Math.cos(2 * turn - 1.6)
  out[POSE_AT.handR + 2] += 0.06 * Math.sin(turn - 0.6)
  out[POSE_AT.handL] += 0.08 * Math.cos(turn - 0.5)
  out[POSE_AT.handL + 1] -= 0.09 * Math.sin(turn - 1.2)
  out[POSE_AT.drape] += 0.1 + 0.16 * Math.cos(2 * turn - 1.9)
  out[POSE_AT.drape + 1] += 0.1 * Math.sin(turn - 1.4)
  out[POSE_AT.hang] += 0.34 * Math.cos(2 * turn - 3.0)
  out[POSE_AT.hang + 1] += 0.4 * Math.sin(turn - 2.0)
  for (const [at, toe, shift] of [
    [POSE_AT.footR, POSE_AT.toe, 0],
    [POSE_AT.footL, POSE_AT.toe + 1, 0.5],
  ] as const) {
    step(out, at, act, shift, GAIT, ANKLE)
    // 든 발은 발끝이 처지고, 발뒤꿈치로 디딘다
    const u = act.phase + shift - Math.floor(act.phase + shift)
    const air = clamp01((u - GAIT.stance) / (1 - GAIT.stance))
    out[toe] += 0.42 * Math.sin(Math.PI * Math.min(air * 1.6, 1)) - 0.2 * clamp01((air - 0.7) / 0.3)
  }
}

export const cauldronKeeper: Visual = {
  height: 3,
  frame: FRAME,
  parts: PARTS,
  fallTicks: FALL_TICKS,
  core: 'keeperPot',
  cycle: (speed) => (speed > 5 ? 3.2 : 1.9),
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock, rage } = act
    const attack = attackOf(act)
    if (attack) {
      const { id, stages } = attack
      const { windup, strike } = stages
      const late = attack.tick - windup
      if (id === 'attack.oilPour') {
        sampleTrack(POUR, attack.tick, stages, 1.2, out)
        // 마지막 방울까지 솥을 턴다
        const shake = clamp01((late + 8) / 8) * clamp01((strike + 10 - late) / 10)
        out[POSE_AT.chest + 1] += 0.05 * shake * Math.sin(late * 0.7)
        out[POT.pitch] += 0.08 * shake * Math.sin(late * 0.7 - 1.1)
        out[POT.roll] += 0.05 * shake * Math.sin(late * 0.43)
        return
      }
      if (id === 'attack.potCharge') {
        // 벽에 부딪히면 회수가 길어진다. 그때는 멍하니 멎었다가 일어선다
        if (motion.endsWith('.recover') && ticks > CHARGE_RECOVER + 12) {
          daze(tick, ticks, out)
          return
        }
        sampleTrack(CHARGE, attack.tick, stages, 1.2, out)
        if (attack.tick < LEAP_TICK) {
          // 뒷발로 바닥을 두 번 긁는다. 긁을 때마다 솥이 흔들린다
          const paw = clamp01((attack.tick / windup - 0.42) / 0.4)
          const u = 2 * paw - Math.floor(2 * paw)
          if (paw > 0 && paw < 1) {
            out[POSE_AT.footR] += 0.34 * Math.sin(Math.PI * u) ** 2
            out[POSE_AT.footR + 1] += 0.14 * Math.max(Math.sin(TAU * u), 0)
            out[POSE_AT.toe] += 0.4 * Math.sin(Math.PI * u) ** 2
            out[POSE_AT.hips + 5] -= 0.05 * Math.sin(Math.PI * u) ** 2
            out[POT.roll] += 0.07 * Math.sin(TAU * u - 1)
          }
        } else if (attack.tick < windup + strike) {
          step(out, POSE_AT.footR, act, 0, GAIT, ANKLE, 0.85)
          step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE, 0.85)
          const pound = TAU * act.phase
          out[POSE_AT.hips + 1] += 0.05 * Math.cos(2 * pound)
          out[POSE_AT.hips + 5] += 0.06 * Math.sin(pound)
          out[POT.roll] += 0.08 * Math.sin(pound - 1.2)
        }
        return
      }
      sampleTrack(LADLE, attack.tick, stages, 1.2, out)
      // 바닥을 친 충격이 솥까지 올라온다
      out[POT.pitch] += 0.12 * jolt(late - 1, 9)
      out[POSE_AT.hang] += 0.5 * jolt(late - 2, 14)
      return
    }
    if (motion === 'dead') {
      sampleTrack(DEATH, tick, DEATH_STAGES, 1, out)
      const strain = clamp01((tick - 36) / 4) * clamp01((52 - tick) / 5)
      out[POSE_AT.chest + 1] += 0.03 * strain * Math.sin(tick * 1.2)
      out[POT.roll] += 0.03 * strain * Math.sin(tick * 0.9) + 0.09 * jolt(tick - 64, 8)
      return
    }
    if (motion === 'groggy') {
      const total = ticks > 0 ? ticks : 300
      const up = smooth(clamp01((tick - total + 48) / 48))
      mixPose(STAND, BUCKLE, smooth(clamp01(tick / 12)), out)
      const sag = clamp01((tick - 11) / 16) ** 2
      mixPose(out, SLUMP, sag, out)
      const down = sag * (1 - up)
      out[POSE_AT.hips + 1] += 0.05 * down * jolt(tick - 27, 8)
      out[POT.roll] += down * (0.12 * jolt(tick - 28, 16) + 0.02 * breath(tick / 60 - 0.6, 2.9))
      out[POSE_AT.hang + 1] += 0.4 * down * jolt(tick - 28, 24)
      out[POSE_AT.chest + 1] += 0.05 * down * breath(tick / 60, 1.8)
      out[POSE_AT.hips + 5] += 0.03 * down * breath(tick / 60 - 0.3, 2.9)
      mixPose(out, STAND, up, out)
      return
    }
    if (motion === 'stagger' && ticks > CHARGE_RECOVER + 12) {
      daze(tick, ticks, out)
      return
    }
    if (motion === 'stagger') {
      mixPose(STAGGER, STAND, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
      out[POT.roll] -= 0.08 * jolt(tick - 3, 10)
      return
    }
    mixPose(STAND, RAGE, smooth(rage), out)
    if (motion === 'idle') {
      // 여덟 초에 한 번 솥을 추켜 멘다
      const at = clock / 8.3
      const u = (at - Math.floor(at)) * 8.3 - 6.4
      const calm = 1 - 0.7 * rage
      mixPose(out, HUNCH, calm * smooth(clamp01(u / 0.6)) * (1 - clamp01((u - 0.75) / 0.16)), out)
      const heft = smooth(clamp01((u - 0.75) / 0.16)) * (1 - smooth(clamp01((u - 1.0) / 0.7)))
      mixPose(out, HITCH, calm * heft, out)
      out[POT.roll] += 0.07 * calm * jolt((u - 0.95) * 60, 14)
      out[POSE_AT.hang] += 0.4 * calm * jolt((u - 0.95) * 60, 26)
    }
    const pace = 3.4
    out[POSE_AT.hips + 1] += 0.025 * breath(clock, pace)
    out[POSE_AT.chest + 1] += 0.035 * breath(clock - 0.2, pace)
    out[POSE_AT.hips + 5] += 0.025 * breath(clock, 5.7)
    out[POSE_AT.chest + 2] += 0.02 * breath(clock - 0.4, 5.7)
    out[POSE_AT.head] += 0.12 * breath(clock, 6.7)
    out[POSE_AT.handR + 1] += 0.05 * breath(clock - 0.5, pace)
    out[POT.pitch] += 0.02 * breath(clock - 0.8, pace)
    out[POT.roll] += 0.03 * breath(clock - 1.1, 5.7)
    out[POSE_AT.hang + 1] += 0.12 * breath(clock - 1.6, 5.7)
    // 2막에는 치켜든 국자가 분을 못 이겨 떤다
    out[POSE_AT.handR + 1] += 0.05 * rage * breath(clock, 0.9)
    if (motion === 'walk') trudge(act, out)
  },
}
