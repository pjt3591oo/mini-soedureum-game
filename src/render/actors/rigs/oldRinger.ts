// 옛 종지기(02의 10.8절, 04의 10.8절). 멍에에 짓눌린 거구가 종 셋을 졌다. 어깨 폭이 3.5 m라 위에서는 가로로 긴 막대와
// 검은 원 셋이다. 왼손은 메를 지팡이로 짚고 오른손은 멍에를 붙든다. 1막은 굽은 채 메에 기대어 걷고, 2막은 몸을 세워 메를 든다.
// 종 셋과 추 셋, 뒷자락은 모두 몸보다 늦게, 저마다 다른 때 흔들린다.
import {
  type Act,
  ANKLE,
  breath,
  clamp01,
  footAt,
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
import {
  BONE_INDEX,
  BONE_STRIDE,
  type Bone,
  type Frame3,
  pose,
  solveLimb,
  writeTurn,
} from '../skeleton.ts'
import { HEAT, heatOf } from './region.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

/** 뽑은 종: 사슬의 길이에서 1을 뺀 것(`settle`이 셈해 적는다), 나간 거리(m), 몸에서 잰 쪽(라디안), 종의 높이(m) */
const [LONG, OUT, WAY, HIGH] = [0, 2, 3, 4].map((k) => POSE_AT.chain + k)
/**
 * 이 몸에서 비는 칸을 빌린다: 등 뒤 큰 종의 pitch·roll, 오른손이 멍에를 붙든 정도 0~1, 자락의 길이에서 1을 뺀 것(`settle`이
 * 적는다), 추 셋이 함께 흔들리는 pitch·roll. 굴리지 않는 몸이라 굴림의 축도 비어 있다
 */
const [BIG, HOLD, HEM] = [POSE_AT.tool, POSE_AT.tool + 2, POSE_AT.tool + 5]
const CLAP = POSE_AT.tumble + 1

/** 멍에에서 종이 걸린 자리(가슴의 뼈에서)와 종의 크기, 종의 자세가 적힌 칸, 추의 뼈와 추가 흔들리는 몫 */
const HOOKS: readonly {
  bone: Bone
  at: readonly [number, number, number]
  size: number
  turn: number
  clapper: Bone
  swing: number
}[] = [
  {
    ...{ bone: 'drape', at: [-0.14, 0.7, 1.5], size: 0.92 },
    ...{ turn: POSE_AT.drape, clapper: 'spine', swing: 1 },
  },
  {
    ...{ bone: 'hang', at: [-0.14, 0.7, -1.5], size: 0.92 },
    ...{ turn: POSE_AT.hang, clapper: 'tool', swing: -0.8 },
  },
  {
    ...{ bone: 'tail', at: [-1.22, 1.78, 0], size: 1.35 },
    ...{ turn: BIG, clapper: 'handR', swing: 0.6 },
  },
]
/** 오른손이 붙드는 멍에의 자리(가슴의 뼈에서)와 쇠고랑 찬 팔의 길이 */
const GRIP = [0.02, 0.76, 1.2] as const
const [UPPER, LOWER] = [0.72, 0.86]
/** 골반에서 자락 끝까지(m) */
const HEM_LENGTH = 1.36

const place = (bone: Bone) => BONE_INDEX[bone] * BONE_STRIDE
const end = new Float32Array(3)
const grip = new Float32Array(3)

/** `o`의 뼈의 위축을 (x, y, z) 쪽으로 세운다. 앞축은 거기에 곧은 수평이다 */
function aim(bones: Float32Array, o: number, x: number, y: number, z: number): void {
  const long = Math.hypot(x, y, z) || 1
  const [ux, uy, uz] = [x / long, y / long, z / long]
  const flat = Math.hypot(ux, uz)
  const [hx, hz] = flat > 1e-4 ? [-uz / flat, ux / flat] : [1, 0]
  bones[o] = hx
  bones[o + 1] = 0
  bones[o + 2] = hz
  bones[o + 3] = ux
  bones[o + 4] = uy
  bones[o + 5] = uz
  bones[o + 6] = -hz * uy
  bones[o + 7] = hz * ux - hx * uz
  bones[o + 8] = hx * uy
}

/** 멍에를 쥔 오른팔을 멍에의 자리로 다시 푼다. 몸이 어떻게 기울어도 손이 나무에서 떨어지지 않는다 */
function holdYoke(p: Pose, bones: Float32Array): void {
  const [chest, hand, arm] = [place('chest'), place('handR'), place('upperArmR')]
  const share = clamp01(p[HOLD])
  for (let k = 0; k < 3; k++) {
    let at = bones[chest + 9 + k]
    for (let axis = 0; axis < 3; axis++) at += GRIP[axis] * bones[chest + axis * 3 + k]
    grip[k] = bones[hand + 9 + k] + (at - bones[hand + 9 + k]) * share
  }
  if (share < 0.001) return
  const e = POSE_AT.elbowR
  solveLimb(
    ...([bones, BONE_INDEX.upperArmR, BONE_INDEX.lowerArmR] as const),
    ...([bones[arm + 9], bones[arm + 10], bones[arm + 11]] as const),
    ...([grip[0], grip[1], grip[2], p[e], p[e + 1], p[e + 2]] as const),
    ...([UPPER, LOWER, false, end] as const),
  )
  grip.set(end)
}

/** 종은 멍에가 기울어도 제 무게로 처지고, 바닥에 닿으면 거기 선다. 추는 종 안에서 한 박자 더 늦다 */
function settle(p: Pose, bones: Float32Array): void {
  holdYoke(p, bones)
  const [chest, hips, hand] = [place('chest'), place('hips'), place('handL')]
  // 메는 왼손에 있다
  writeTurn(bones, p[POSE_AT.tool + 3], p[POSE_AT.tool + 4], 0, hand)

  const yaw = p[POSE_AT.hips + 3] + p[POSE_AT.chest]
  for (const { bone, at, size, turn, clapper, swing } of HOOKS) {
    const [o, c] = [place(bone), place(clapper)]
    const [pitch, roll] = [p[turn], p[turn + 1]]
    writeTurn(bones, yaw, pitch, roll, o)
    const lagP = Math.min(Math.max(swing * p[CLAP] - 0.5 * pitch, -0.32), 0.32)
    const lagR = Math.min(Math.max(swing * p[CLAP + 1] - 0.5 * roll, -0.32), 0.32)
    writeTurn(bones, yaw, pitch + lagP, roll + lagR, c)
    for (let k = 0; k < 3; k++) {
      bones[o + 9 + k] =
        bones[chest + 9 + k] +
        at[0] * bones[chest + k] +
        at[1] * bones[chest + 3 + k] +
        at[2] * bones[chest + 6 + k]
    }
    bones[o + 10] = Math.max(bones[o + 10], size * 0.98)
    for (let k = 9; k < 12; k++) bones[c + k] = bones[o + k]
  }

  // 자락은 골반에 걸려 제 무게로 처지되 몸이 엎어지면 따라 눕는다. 낮아지면 바닥에 눌린다
  const lean = p[POSE_AT.hips + 4]
  const follow = 0.3 + 0.7 * smooth(clamp01((Math.abs(lean) - 0.55) / 0.7))
  const drag = 0.3 * (p[POSE_AT.drape] + p[POSE_AT.hang])
  const sway = 0.18 * (p[POSE_AT.drape + 1] + p[POSE_AT.hang + 1])
  const tilt = Math.min(lean * follow + Math.min(Math.max(drag, -0.35), 0.4), 0.8)
  writeTurn(bones, p[POSE_AT.hips + 3], tilt, 0.4 * p[POSE_AT.hips + 5] + sway, hips)
  const room = bones[hips + 10] / Math.max(HEM_LENGTH * Math.cos(tilt), 0.3)
  p[HEM] = Math.min(Math.max(room, 0.42), 1.04) - 1

  // 사슬은 뽑아 든 종에서 오른손까지다. 뽑지 않았으면 접혀 없다
  const [bell, chain] = [place('drape'), place('spine')]
  const out = p[OUT]
  if (out < 0.05) {
    p[LONG] = -0.999
    return
  }
  const near = clamp01(out / 1.5)
  const [toX, toZ] = [Math.cos(p[WAY]) * out, Math.sin(p[WAY]) * out]
  const [x, y, z] = [bones[bell + 9], bones[bell + 10], bones[bell + 11]]
  const [bx, by, bz] = [x + (toX - x) * near, y + (p[HIGH] - y) * near, z + (toZ - z) * near]
  // 사슬의 위 끝은 고리에서 손으로 옮겨 간다
  const dx = x + (grip[0] - x) * near - bx
  const dy = y + (grip[1] - y) * near - by
  const dz = z + (grip[2] - z) * near - bz
  const long = Math.hypot(dx, dy, dz)
  p[LONG] = Math.max(long, 0.001) - 1
  const pull = near / Math.max(long, 0.05)
  const [upX, upY, upZ] = [bones[bell + 3], bones[bell + 4], bones[bell + 5]]
  if (long > 0.05) aim(bones, chain, dx, dy, dz)
  // 종의 아가리가 날아가는 쪽을 본다
  const rest = 1 - near
  aim(bones, bell, upX * rest + dx * pull, upY * rest + dy * pull, upZ * rest + dz * pull)
  bones[bell + 9] = bones[chain + 9] = bx
  bones[bell + 10] = bones[chain + 10] = by
  bones[bell + 11] = bones[chain + 11] = bz
}

const FRAME: Frame3 = {
  hipHalf: 0.27,
  thigh: 0.76,
  shin: 0.78,
  spineAt: 0.2,
  chestAt: 0.3,
  neck: [0.3, 0.62],
  shoulder: [0.0, 0.5, 0.7],
  upperArm: UPPER,
  lowerArm: LOWER,
  grip: 0,
  hangAt: 0,
  toolFree: false,
  settle,
}
/** 앞의 것일수록 끝까지 남는다. 가슴과 두 옆구리다 */
const PLATES: RigPart[] = [
  part('lumpPlate', 'chest', 'none', true, {
    ...{ at: [0.5, 0.1, 0.02] as const, basis: turned(0, -0.06, 0.05) },
    ...{ scale: [1.2, 1.15, 1.2], plate: 0 },
  }),
  part('lumpPlate', 'chest', 'none', true, {
    ...{ at: [0.04, -0.2, 0.62] as const, basis: turned(Math.PI / 2, -0.12, 0.06) },
    ...{ scale: [1.1, 1.15, 1], plate: 1 },
  }),
  part('lumpPlate', 'chest', 'none', true, {
    ...{ at: [0.04, -0.24, -0.62] as const, basis: turned(-Math.PI / 2, -0.12, -0.08) },
    ...{ scale: [1.1, 1.15, 1], plate: 2 },
  }),
]
const PARTS: RigPart[] = [
  part('ringerCoat', 'chest', 'none', true),
  part('ringerHem', 'hips', 'none', false, { stretch: HEM }),
  part('ringerHead', 'head', 'none', true),
  part('ringerYoke', 'chest', 'none', true),
  part('ringerMallet', 'handL', 'none', true),
  ...HOOKS.flatMap(({ bone, clapper, size }) => [
    part('ringerBell', bone, 'none', true, { scale: [size, size, size] }),
    part('ringerClapper', clapper, 'none', true, { scale: [size, size, size] }),
  ]),
  part('ringerChain', 'spine', 'none', true, { stretch: LONG }),
  ...(['R', 'L'] as const).flatMap((side) => [
    part('ringerUpper', `upperArm${side}`, 'none', true, { scale: [1.25, 1, 1.25] }),
    part('ringerLower', `lowerArm${side}`, 'none', true, { scale: [1.2, 1, 1.2] }),
    part('ringerThigh', `thigh${side}`, 'lower', false, { scale: [1.12, 1, 1.12] }),
    part('ringerShin', `shin${side}`, 'lower', false, { scale: [1.2, 1, 1.2] }),
    part('ringerBoot', `foot${side}`, 'none', false, { scale: [1.15, 1, 1.15] }),
  ]),
  ...PLATES,
]

/** 1막: 멍에에 눌려 굽었고 메를 지팡이처럼 짚는다 */
const STAND = pose(null, {
  hips: [-0.08, 1.42, 0, 0, 0.18, 0],
  spine: [0, 0.1, 0],
  chest: [0, 0.1, 0],
  head: [0, -0.06, 0],
  handR: [0.5, 2.5, 1.1],
  elbowR: [0.5, -1, 0.5],
  handL: [0.62, 1.38, -0.78],
  elbowL: [-0.5, 0.1, -0.9],
  footR: [-0.2, ANKLE, 0.38, 0.35],
  footL: [0.2, ANKLE, -0.36, -0.22],
  tool: [0.05, 0, 1, -0.15, 2.98, 0],
  // 뽑지 않은 종도 오른쪽 고리의 자리를 적어 둔다. 뽑힐 때 몸을 가로지르지 않는다
  chain: [0, 0, 0, 1.5, 1.8],
  drape: [0.02, 0.03],
  hang: [0.02, -0.03],
})
/** 2막: 멍에를 떠받쳐 몸을 세우고 메를 앞으로 들었다 */
const RAGE = pose(STAND, {
  hips: [-0.1, 1.47, 0, 0.1, 0.02, 0],
  spine: [0, 0.02, 0],
  chest: [0.08, -0.04, 0],
  head: [-0.14, 0.16, 0],
  handL: [0.72, 1.62, -0.92],
  elbowL: [-0.4, -0.7, -0.7],
  footR: [-0.38, ANKLE, 0.46, 0.55],
  footL: [0.32, ANKLE, -0.42, -0.15],
  tool: [0.04, 0, 1, -0.25, 0.62, 0],
})

// ── 박자 고리 ──
/** 무릎을 펴고 멍에를 머리 위로 떠받쳤다. 메도 함께 솟는다 */
const HEAVE = pose(STAND, {
  hips: [-0.2, 1.62, 0, 0, -0.14, 0],
  spine: [0, -0.06, 0],
  chest: [0, -0.12, 0],
  head: [0, 0.34, 0],
  handL: [0.28, 2.72, -0.98],
  elbowL: [0.6, -0.5, -0.8],
  tool: [-0.3, 0, 1, -0.3, -0.42, 0],
  drape: [-0.3, 0.16],
  hang: [-0.3, -0.16],
  tumble: [0, 0.2, 0],
})
/** 오른쪽 끝을 내리꽂았다. 종이 옆으로 솟고 왼손의 메가 반대로 들린다 */
const TOLL_R = pose(STAND, {
  hips: [0.1, 1.16, 0.2, 0.2, 0.24, 0.34],
  spine: [0, 0.12, 0.08],
  chest: [0.16, 0.12, 0.16],
  head: [-0.2, -0.16, -0.4],
  handL: [0.16, 2.3, -1.12],
  elbowL: [-0.3, -0.6, -0.8],
  footR: [0.34, ANKLE, 0.76, 0.5],
  footL: [-0.34, ANKLE, -0.46, -0.3],
  tool: [0.3, 0.42, 1, -0.7, -0.75, 0],
  drape: [0.2, -0.8],
  hang: [0.24, 0.6],
  tumble: [0, 0.1, 0.3],
})
/** 왼쪽 끝을 내리꽂으며 메로 바닥을 친다 */
const TOLL_L = pose(STAND, {
  hips: [0.12, 1.16, -0.2, -0.2, 0.28, -0.34],
  spine: [0, 0.12, -0.08],
  chest: [-0.16, 0.14, -0.16],
  head: [0.2, -0.16, 0.4],
  handL: [0.72, 1.02, -0.98],
  elbowL: [-0.6, 0.7, -0.8],
  footR: [-0.36, ANKLE, 0.46, 0.3],
  footL: [0.36, ANKLE, -0.76, -0.5],
  tool: [0.3, -0.42, 1, -0.1, 2.35, 0],
  drape: [0.24, -0.6],
  hang: [0.2, 0.8],
  tumble: [0, 0.1, -0.3],
})

// ── 종 휘두르기: 오른쪽 종을 사슬째 뽑아 온몸으로 돌린다 ──
/** 반대로 웅크리며 사슬을 움켜쥔다 */
const TUG = pose(STAND, {
  hips: [0.06, 1.3, -0.06, -0.3, 0.3, 0.06],
  chest: [-0.2, 0.14, 0.04],
  head: [0.3, 0, 0],
  handR: [0.62, 1.86, 0.98],
  elbowR: [-0.3, 0.5, 0.9],
  tool: [0.1, 0, 0, -0.15, 2.8, 0],
  drape: [-0.2, 0.3],
})
const WIND_R = pose(STAND, {
  hips: [-0.18, 1.32, 0.06, 0.62, 0.1, 0.12],
  spine: [0.16, 0.06, 0.04],
  chest: [0.5, 0, 0.06],
  head: [-1.0, 0.02, 0],
  handR: [-0.3, 1.66, 1.28],
  elbowR: [-0.2, 0.7, 0.9],
  handL: [0.72, 2.0, 0.1],
  elbowL: [0.2, 0.2, -1],
  footR: [-0.62, ANKLE, 0.52, 0.9],
  footL: [0.36, ANKLE, -0.36, 0.2],
  tool: [0.1, 0.2, 0, 0.5, -0.3, 0],
  chain: [0, 0, 2.8, 1.75, 1.7],
  hang: [0.3, 0.36],
})
/** 끝까지 감아 붙들었다. 종이 뒤에서 무겁게 끌린다 */
const WOUND = pose(WIND_R, {
  hips: [-0.24, 1.24, 0.1, 0.78, 0.1, 0.18],
  chest: [0.62, -0.04, 0.1],
  head: [-1.24, 0.04, 0],
  handR: [-0.52, 1.6, 1.22],
  chain: [0, 0, 3.0, 2.08, 1.55],
  hang: [0.36, 0.5],
})
const SWING_MID = pose(STAND, {
  hips: [0.18, 1.26, -0.02, -0.04, 0.3, 0.04],
  chest: [-0.04, 0.1, 0.06],
  head: [0.06, -0.16, 0],
  handR: [1.14, 1.56, 0.26],
  elbowR: [-0.1, 0.8, 0.8],
  handL: [0.1, 2.0, -1.3],
  elbowL: [-0.8, 0.2, -0.5],
  footR: [-0.2, ANKLE, 0.56, 0.4],
  footL: [0.36, ANKLE, -0.4, -0.2],
  tool: [0.3, -0.3, 0, -1.4, -0.8, 0],
  chain: [0, 0, 4.4, 0.1, 1.2],
  hang: [0.3, 0.8],
})
const SWUNG = pose(STAND, {
  hips: [0.18, 1.2, -0.12, -0.72, 0.3, -0.16],
  spine: [-0.14, 0.1, 0],
  chest: [-0.5, 0.12, -0.06],
  head: [0.86, -0.1, 0],
  handR: [0.56, 1.5, -0.86],
  elbowR: [0.4, 0.5, 0.9],
  handL: [-0.62, 1.9, -1.0],
  elbowL: [-0.4, 0.1, -1],
  footR: [0.5, ANKLE, 0.3, -0.2],
  footL: [-0.3, ANKLE, -0.46, -0.6],
  tool: [-0.2, -0.5, 0, -2.2, -0.9, 0],
  chain: [0, 0, 4.0, -1.5, 1.3],
  hang: [-0.3, -0.9],
})
/** 종의 무게에 한 걸음 더 끌려 비틀거린다 */
const CARRIED = pose(SWUNG, {
  hips: [0.1, 1.14, -0.3, -0.98, 0.34, -0.26],
  chest: [-0.5, 0.2, -0.16],
  head: [0.6, 0.1, -0.1],
  handR: [0.3, 1.3, -1.06],
  footR: [0.56, ANKLE, -0.02, -0.7],
  footL: [-0.34, ANKLE, -0.72, -0.9],
  chain: [0, 0, 3.0, -1.86, 0.86],
  hang: [0.3, 0.3],
})
/** 두 손에 힘을 주어 종을 도로 끌어 올린다 */
const HAUL = pose(STAND, {
  hips: [-0.2, 1.3, 0, 0.1, 0.02, 0.14],
  chest: [0.2, 0.02, 0.1],
  head: [-0.2, 0.1, 0],
  handR: [0.3, 1.9, 1.16],
  elbowR: [-0.5, 0.2, 0.9],
  tool: [0.1, 0.1, 0, -0.15, 2.8, 0],
  chain: [0, 0, 1.5, 1.2, 1.4],
})
const SWING = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.2, pose: TUG, ease: 'soft' },
  { at: 0.62, pose: WIND_R, ease: 'soft' },
  { at: 0.9, pose: WOUND, ease: 'out' },
  { at: 1.15, pose: SWING_MID, ease: 'in' },
  { at: 1.8, pose: SWUNG, ease: 'out' },
  { at: 2.18, pose: CARRIED, ease: 'out' },
  { at: 2.36, pose: CARRIED, ease: 'even' },
  { at: 2.74, pose: HAUL, ease: 'soft' },
  { at: 3, pose: STAND, ease: 'soft' },
])

// ── 종 내던지기 ──
const WIND_BACK = pose(STAND, {
  hips: [-0.34, 1.42, 0.04, 0.46, -0.14, 0.06],
  spine: [0.1, -0.06, 0],
  chest: [0.4, -0.16, 0.06],
  head: [-0.84, 0.22, 0],
  handR: [-0.6, 2.4, 0.86],
  elbowR: [0.1, 0.3, 1],
  handL: [1.0, 2.0, -0.4],
  elbowL: [0, -0.8, -0.8],
  footR: [-0.74, ANKLE, 0.46, 0.8],
  footL: [0.42, ANKLE, -0.36, 0],
  tool: [0.1, 0.1, 0, 0.1, 0.5, 0],
  chain: [0, 0, 2.5, 2.7, 2.9],
  hang: [-0.3, 0.2],
})
const COILED = pose(WIND_BACK, {
  hips: [-0.46, 1.36, 0.06, 0.6, -0.22, 0.1],
  chest: [0.5, -0.2, 0.08],
  head: [-1.06, 0.28, 0],
  handR: [-0.74, 2.46, 0.72],
  chain: [0, 0, 2.7, 2.9, 3.1],
  hang: [-0.4, 0.26],
})
const THROWN = pose(STAND, {
  hips: [0.44, 1.16, 0, -0.4, 0.46, -0.04],
  spine: [-0.1, 0.12, 0],
  chest: [-0.34, 0.2, 0],
  head: [0.6, -0.5, 0],
  handR: [1.6, 1.5, 0.16],
  elbowR: [0, 0.6, 1],
  handL: [-0.34, 1.8, -1.0],
  elbowL: [-0.6, 0.2, -0.9],
  footR: [-0.66, ANKLE, 0.44, 0.5],
  footL: [0.86, ANKLE, -0.34, -0.1],
  tool: [0.5, 0, 0, -2.4, -1.0, 0],
  chain: [0, 0, 10, 0, 0.62],
  hang: [0.6, 0],
})
/** 다 풀린 사슬이 몸을 앞으로 잡아챈다 */
const YANKED = pose(THROWN, {
  hips: [0.7, 1.02, 0.06, -0.24, 0.66, 0.06],
  chest: [-0.24, 0.26, 0.04],
  head: [0.4, -0.66, 0],
  handR: [2.0, 1.16, 0.14],
  handL: [0.3, 1.5, -1.3],
  footR: [0.9, ANKLE, 0.5, 0.2],
  footL: [0.1, ANKLE, -0.46, -0.3],
  tool: [0.4, 0.1, 0, -1.9, -0.7, 0],
  hang: [-0.4, 0.2],
})
/** 버티고 서서 사슬을 거둔다 */
const REELING = pose(STAND, {
  hips: [-0.32, 1.22, 0, 0.3, -0.1, 0.08],
  chest: [0.34, -0.04, 0.06],
  head: [-0.5, 0, 0],
  handR: [0.2, 1.7, 0.9],
  elbowR: [-0.7, 0.5, 0.8],
  handL: [0.9, 1.5, -0.6],
  footR: [-0.5, ANKLE, 0.5, 0.7],
  footL: [0.52, ANKLE, -0.36, -0.1],
  tool: [0.2, 0.1, 0, -0.1, 2.5, 0],
  chain: [0, 0, 4.2, 0.12, 0.62],
  hang: [0.3, 0],
})
const CAST = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.18, pose: TUG, ease: 'soft' },
  { at: 0.62, pose: WIND_BACK, ease: 'soft' },
  { at: 0.9, pose: COILED, ease: 'out' },
  { at: 1.25, pose: THROWN, ease: 'in' },
  { at: 1.5, pose: THROWN, ease: 'even' },
  { at: 1.95, pose: YANKED, ease: 'out' },
  { at: 2.12, pose: YANKED, ease: 'even' },
  { at: 2.55, pose: REELING, ease: 'soft' },
  { at: 2.82, pose: HAUL, ease: 'soft' },
  { at: 3, pose: STAND, ease: 'soft' },
])

// ── 무너진 자세 ──
/** 맞고 뒤로 꺾였다. 멍에가 등을 당긴다 */
const REEL = pose(HEAVE, {
  hips: [-0.4, 1.4, 0.04, 0.24, -0.26, 0.16],
  spine: [0.06, -0.12, 0.04],
  chest: [0.1, -0.24, 0.1],
  head: [0.26, 0.5, 0.14],
  handR: [0.4, 2.5, 0.9],
  handL: [0.24, 2.3, -1.2],
  footR: [-0.76, ANKLE, 0.46, 0.5],
  footL: [0.24, ANKLE, -0.44, -0.2],
  tool: [0.3, 0.2, 0.4, -0.8, 0.5, 0],
  drape: [0.4, 0.3],
  hang: [0.5, 0.34],
})
/** 제 소리에 흔들렸다. 오른손으로 두건을 움켜쥐고 메에 매달린다 */
const SHAKEN = pose(STAND, {
  hips: [-0.16, 1.24, 0.06, 0.1, 0.34, 0.1],
  spine: [0, 0.16, 0.04],
  chest: [0.1, 0.16, 0.06],
  head: [0.24, 0.3, 0.2],
  handR: [0.82, 1.96, 0.34],
  elbowR: [0.3, 0.6, 1],
  handL: [0.98, 1.32, -0.62],
  footR: [-0.46, ANKLE, 0.56, 0.6],
  footL: [0.36, ANKLE, -0.52, -0.3],
  tool: [0.1, 0, 0, -0.1, 2.9, 0],
})
/** 주저앉았다. 한 무릎을 꿇고 메에 기댔고, 종의 무게가 멍에를 끌어 내린다 */
const SLUMP = pose(STAND, {
  hips: [-0.14, 0.8, 0.02, 0.08, 0.36, 0.16],
  spine: [0, 0.14, 0.06],
  chest: [0, 0.2, 0.1],
  head: [0.2, 0.44, 0.16],
  handR: [0.86, 0.36, 0.76],
  elbowR: [-0.5, 0.7, 0.8],
  handL: [0.94, 1.28, -0.5],
  elbowL: [-0.4, 0.2, -0.9],
  footR: [-0.92, 0.16, 0.4, 0.3],
  footL: [0.3, ANKLE, -0.5, -0.3],
  toe: [0.9, 0],
  tool: [0.12, 0.08, 0, -0.1, 2.86, 0],
  drape: [0.1, 0.1],
  hang: [0.1, 0.1],
})
/** 주저앉는 순간 더 깊이 눌린다 */
const CRUSHED = pose(SLUMP, {
  hips: [-0.1, 0.68, 0.02, 0.08, 0.5, 0.2],
  chest: [0, 0.3, 0.12],
  head: [0.2, 0.62, 0.16],
  handL: [0.98, 1.22, -0.48],
  drape: [-0.2, 0.3],
  hang: [-0.24, 0.26],
})
/** 죽음의 버팀: 다시 한 번 멍에를 밀어 올린다 */
const BRACED = pose(STAND, {
  hips: [-0.12, 1.2, 0, 0.04, 0.26, 0.1],
  chest: [0, 0.06, 0.08],
  head: [0, 0.36, 0.1],
  handL: [0.78, 1.34, -0.66],
  footR: [-0.5, ANKLE, 0.52, 0.5],
  footL: [0.34, ANKLE, -0.46, -0.3],
  tool: [-0.1, 0, 0.9, -0.1, 2.94, 0],
  drape: [-0.2, -0.24],
  hang: [-0.16, 0.24],
})
/** 앞으로 엎어져 멍에에 깔렸다 */
const FALLEN = pose(SLUMP, {
  hips: [0.0, 0.46, 0, 0.1, 1.2, 0.1],
  spine: [0, 0.12, 0],
  chest: [0, 0.1, 0.05],
  head: [0.36, -0.1, 0.24],
  handR: [1.7, 0.16, 0.96],
  elbowR: [-0.2, 0.9, 0.6],
  handL: [1.5, 0.26, -1.04],
  elbowL: [-0.2, 0.9, -0.6],
  footR: [-1.12, 0.16, 0.42, 0.6],
  footL: [-1.02, 0.16, -0.44, -0.5],
  toe: [1.2, 1.2],
  tool: [0, 0, 0, -0.5, 1.58, 0],
  drape: [0, 0],
  hang: [0, 0],
})
const PRESSED = pose(FALLEN, {
  hips: [0.02, 0.4, 0, 0.1, 1.3, 0.06],
  head: [0.4, 0.06, 0.3],
})
const FALL_TICKS = 100
const DEATH = track([
  { at: 0, pose: STAND, ease: 'even' },
  { at: 0.45, pose: REEL, ease: 'out' },
  { at: 1.0, pose: BRACED, ease: 'soft' },
  { at: 1.3, pose: BRACED, ease: 'even' },
  { at: 1.62, pose: CRUSHED, ease: 'in' },
  { at: 1.95, pose: SLUMP, ease: 'soft' },
  { at: 2.05, pose: SLUMP, ease: 'even' },
  { at: 2.5, pose: PRESSED, ease: 'in' },
  { at: 2.72, pose: FALLEN, ease: 'soft' },
  { at: 3, pose: PRESSED, ease: 'soft' },
])
const DEATH_STAGES = { windup: 26, strike: 32, recover: 42 }
const GAIT: Gait = { stance: 0.62, lift: 0.17, drag: 1, mid: 0.02 }
const RAGE_GAIT: Gait = { ...GAIT, lift: 0.26 }
const CYCLE = 2.15
/** 메의 머리가 쥔 자리에서 떨어진 거리(m)와, 바닥에 짚었을 때 머리 가운데의 높이 */
const [CANE, CANE_FOOT] = [1.1, 0.26]
/** 멍에를 고쳐 메는 버릇의 주기(초) */
const HITCH = 7.4

/** `at`에서 1이고 `half`만큼 떨어지면 0인 둔덕 */
const bump = (t: number, at: number, half: number) => smooth(clamp01(1 - Math.abs(t - at) / half))

/** 한 번 울린 종 셋이 저마다의 빠르기로 흔들리다 잦아든다. `t`는 울린 뒤의 초다 */
function ring(out: Pose, t: number, power: number, way: number): void {
  if (t <= 0) return
  const fade = power * Math.exp(-1.7 * t)
  out[POSE_AT.drape] += 0.3 * fade * Math.sin(6.6 * t)
  out[POSE_AT.drape + 1] += 0.5 * way * fade * Math.sin(7.4 * t + 0.3)
  out[POSE_AT.hang] += 0.3 * fade * Math.sin(7.3 * t - 0.5)
  out[POSE_AT.hang + 1] += 0.5 * way * fade * Math.sin(6.5 * t - 0.4)
  out[BIG] += 0.24 * fade * Math.sin(5.1 * t - 0.6)
  out[BIG + 1] += 0.36 * way * fade * Math.sin(5.6 * t - 0.9)
  out[CLAP] += 0.5 * fade * Math.sin(9.3 * t)
  out[CLAP + 1] += 0.6 * way * fade * Math.sin(8.7 * t - 0.7)
}

/** 내리꽂은 몸이 더 눌렸다가 되튄다. `t`는 박에서 지난 초다 */
function sink(out: Pose, t: number): void {
  const press = Math.sin(Math.PI * clamp01(t / 0.22))
  out[POSE_AT.hips + 1] -= 0.09 * press
  out[POSE_AT.chest + 1] += 0.1 * press
  out[POSE_AT.head + 1] += 0.22 * press
}

/** 박마다 들어 올렸다 번갈아 내리꽂는다. 첫 박 앞에서는 서 있던 몸에서 시작한다 */
function toll(beat: number, share: number, out: Pose): void {
  const [last, next] = beat % 2 ? [TOLL_R, TOLL_L] : [TOLL_L, TOLL_R]
  const from = beat === 0 ? STAND : last
  // 눌린 채 잠깐 붙었다가, 온 무릎으로 들어 올리고, 꼭대기에서 버티다가, 놓는다
  if (share < 0.6) mixPose(from, HEAVE, smooth(clamp01((share - 0.12) / 0.48)), out)
  else if (share < 0.8) out.set(HEAVE)
  else mixPose(HEAVE, next, ((share - 0.8) / 0.2) ** 2.2, out)
  const held = smooth(clamp01((share - 0.5) / 0.3)) * (1 - clamp01((share - 0.8) / 0.2) ** 2)
  // 내리꽂을 쪽으로 미리 기울어 어느 쪽인지 보인다
  const way = beat % 2 ? 1 : -1
  out[POSE_AT.hips + 5] += 0.13 * way * held
  out[POSE_AT.hips + 1] += 0.03 * held
  if (beat === 0) {
    out[POSE_AT.hips + 1] -= 0.1 * bump(share, 0.14, 0.14)
    out[POSE_AT.chest + 1] += 0.1 * bump(share, 0.14, 0.14)
    return
  }
  sink(out, share * 0.58)
  ring(out, share * 0.58, 1 - clamp01((share - 0.8) / 0.2), way)
}

/** 메를 지팡이로 짚으며 걷는다. 짚은 머리는 땅에서 움직이지 않는다 */
function cane(act: Act, share: number, out: Pose): void {
  const { along, up } = footAt(act.phase + 0.04, act.cycle, GAIT)
  const reach = along * act.dirX
  const lean = Math.min(Math.max((0.1 + 0.52 * reach) / CANE, -0.6), 0.6)
  const hand = POSE_AT.handL
  const x = 0.62 + 0.48 * reach
  const y = CANE_FOOT + 1.3 * up + CANE * Math.sqrt(1 - lean * lean)
  out[hand] += (x - out[hand]) * share
  out[hand + 1] += (y - out[hand + 1]) * share
  out[hand + 2] += 0.5 * along * act.dirZ * share
  const tool = POSE_AT.tool
  out[tool + 3] *= 1 - share
  out[tool + 4] += (Math.PI - Math.asin(lean) - out[tool + 4]) * share
}

/** 디딤의 끝에서 뒤꿈치가 들리고, 딛기 앞에서 발끝이 들린다 */
function roll(out: Pose, foot: number, toe: number, phase: number, { stance }: Gait): void {
  const u = phase - Math.floor(phase)
  const push = u < stance ? smooth(clamp01((u / stance - 0.72) / 0.28)) : 0
  const t = clamp01((u - stance) / (1 - stance))
  const swing = u < stance ? 0 : 1 - smooth(clamp01(t / 0.5)) - 0.55 * bump(t, 0.85, 0.35)
  const pitch = 0.34 * (push + swing)
  const landing = u < stance ? -0.187 * 0.45 * (1 - clamp01(u / 0.07)) : 0
  out[toe] += pitch + landing
  out[foot + 1] += 0.3 * Math.abs(Math.sin(pitch + landing))
}

function walk(act: Act, rage: number, out: Pose): void {
  const turn = TAU * act.phase
  const back = act.dirX < 0 ? -1 : 1
  // 디딜 때마다 온몸이 꺼진다. 딛는 때는 바퀴의 0과 절반이다
  const drop = (0.5 + 0.5 * Math.cos(2 * (turn - 0.42))) ** 2
  const rise = 0.5 - 0.5 * Math.cos(2 * (turn - 0.42))
  out[POSE_AT.hips + 1] += -(0.1 + 0.03 * rage) * drop + 0.03 * rise
  out[POSE_AT.hips + 2] += 0.09 * Math.sin(turn - 0.3)
  out[POSE_AT.hips + 3] -= 0.13 * back * Math.cos(turn)
  out[POSE_AT.hips + 5] += 0.1 * Math.sin(turn - 0.35)
  out[POSE_AT.hips + 4] += 0.05
  const late = (0.5 + 0.5 * Math.cos(2 * (turn - 0.85))) ** 2
  out[POSE_AT.chest] += 0.2 * back * Math.cos(turn - 0.5)
  out[POSE_AT.chest + 1] += 0.09 * late
  out[POSE_AT.chest + 2] += 0.06 * Math.sin(turn - 0.9)
  const later = (0.5 + 0.5 * Math.cos(2 * (turn - 1.25))) ** 2
  out[POSE_AT.head] -= 0.08 * back * Math.cos(turn - 0.9)
  out[POSE_AT.head + 1] += 0.16 * later - 0.05
  out[POSE_AT.head + 2] -= 0.09 * Math.sin(turn - 1.3)
  // 종 셋과 추가 저마다 다른 때 따라온다
  const loud = 1 + 0.35 * rage
  out[POSE_AT.drape] += loud * 0.17 * Math.sin(2 * turn - 1.7) + 0.08
  out[POSE_AT.drape + 1] += loud * 0.24 * Math.sin(turn - 1.3)
  out[POSE_AT.hang] += loud * 0.19 * Math.sin(2 * turn - 2.6) + 0.08
  out[POSE_AT.hang + 1] += loud * 0.22 * Math.sin(turn - 1.9)
  out[BIG] += loud * 0.11 * Math.sin(2 * turn - 3.3) + 0.05
  out[BIG + 1] += loud * 0.17 * Math.sin(turn - 2.5)
  out[CLAP] += 0.3 * Math.sin(2 * turn - 3.9)
  out[CLAP + 1] += 0.26 * Math.sin(turn - 3)
  const gait = rage > 0.5 ? RAGE_GAIT : GAIT
  step(out, POSE_AT.footR, act, 0, gait, ANKLE)
  step(out, POSE_AT.footL, act, 0.5, gait, ANKLE)
  roll(out, POSE_AT.footR, POSE_AT.toe, act.phase, gait)
  roll(out, POSE_AT.footL, POSE_AT.toe + 1, act.phase + 0.5, gait)
  cane(act, 1 - rage, out)
  // 2막의 메는 걸음마다 앞뒤로 크게 흔들린다
  out[POSE_AT.handL] += 0.22 * rage * Math.cos(turn - 0.4)
  out[POSE_AT.handL + 1] += 0.08 * rage * Math.sin(2 * turn - 0.9)
  out[POSE_AT.tool + 4] += rage * (0.16 * Math.sin(turn - 1) + 0.1 * late)
}

function idle(clock: number, rage: number, out: Pose): void {
  const breathing = breath(clock, 4.1 - 1.3 * rage)
  out[POSE_AT.hips + 1] += 0.014 * breathing - 0.01
  out[POSE_AT.chest + 1] -= 0.035 * breathing
  out[POSE_AT.head + 1] += 0.03 * breath(clock - 0.4, 4.1 - 1.3 * rage)
  const shift = breath(clock, 9.7)
  out[POSE_AT.hips + 2] += 0.05 * shift
  out[POSE_AT.hips + 5] += 0.035 * shift
  out[POSE_AT.chest + 2] -= 0.02 * breath(clock - 0.5, 9.7)
  out[POSE_AT.drape] += 0.06 * breath(clock, 2.7)
  out[POSE_AT.drape + 1] += 0.05 * breath(clock, 3.7)
  out[POSE_AT.hang] += 0.06 * breath(clock, 3.1)
  out[POSE_AT.hang + 1] += 0.05 * breath(clock, 2.9)
  out[BIG + 1] += 0.05 * breath(clock, 4.3)
  // 이따금 무릎을 굽혔다 튕겨 멍에를 고쳐 멘다. 종은 그 뒤에 덜그럭거린다
  const t = clock - HITCH * Math.floor(clock / HITCH)
  if (t > 4) return
  const [low, high] = [bump(t, 0.5, 0.45), bump(t, 1.02, 0.3)]
  out[POSE_AT.hips + 1] += 0.07 * high - 0.1 * low
  out[POSE_AT.chest + 1] += 0.09 * low - 0.11 * high
  out[POSE_AT.chest + 2] += 0.06 * high
  out[POSE_AT.head + 1] += 0.14 * high
  ring(out, t - 1.05, 0.55, 1)
}

export const oldRinger: Visual = {
  height: 3.9,
  frame: FRAME,
  parts: PARTS,
  fallTicks: FALL_TICKS,
  cycle: () => CYCLE,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock } = act
    const attack = attackOf(act)
    const rage = smooth(act.rage)
    /** 2막에는 종의 금이 늘 달아 있다 */
    const ember = 0.35 + 0.35 * rage + 0.06 * breath(clock, 1.7)
    if (attack) {
      const { id, stages } = attack
      const whole = stages.windup + stages.strike + stages.recover
      out[HEAT] = 0
      if (id === 'attack.tollRing') {
        const since = attack.tick - stages.windup - stages.strike
        if (act.beats > 0 && since < 0 && act.beat < act.beats) toll(act.beat, act.beat01, out)
        else {
          // 마지막 박에 눌린 채 종을 다 울리고, 무릎을 짚듯 천천히 선다. 마지막 박 뒤에도 타격이 8틱 남는다
          const isLeft = act.lastBeat % 2 === 1
          const up = clamp01((since - 16) / Math.max(stages.recover - 16, 1))
          mixPose(isLeft ? TOLL_L : TOLL_R, STAND, smooth(up), out)
          const t = Math.max(since + 8, 0) / 60
          sink(out, t)
          ring(out, t, 1 - 0.8 * up, isLeft ? 1 : -1)
          out[POSE_AT.hips + 1] -= 0.08 * bump(up, 0.35, 0.35)
          out[POSE_AT.hips + 5] += 0.07 * (isLeft ? 1 : -1) * bump(up, 0.62, 0.3)
        }
        out[HEAT] = Math.max(ember, act.beats > 0 ? 0.6 + 0.4 * act.beat01 : 0.6)
      } else {
        const isCast = id === 'attack.bellCast'
        sampleTrack(isCast ? CAST : SWING, attack.tick, stages, 1.2, out)
        // 뒤에 남은 발은 뒤꿈치가 들린다
        const lunge = bump(attack.tick, stages.windup + 0.5 * stages.strike, 14)
        out[POSE_AT.toe] += 0.4 * lunge
        out[POSE_AT.footR + 1] += 0.12 * lunge
        out[BIG] += 0.3 * bump(attack.tick, stages.windup + stages.strike + 4, 16)
        out[BIG + 1] -= isCast ? 0 : 0.4 * bump(attack.tick, stages.windup + stages.strike, 18)
        const calm = whole - 16
        if (attack.tick > calm) ring(out, (attack.tick - calm) / 60, 0.7, 1)
        out[HEAT] = Math.max(ember, 0.75)
      }
      // 2막의 몸은 선 자세에서 떠나고 선 자세로 돌아온다
      const away = Math.min(attack.tick / (0.3 * stages.windup), (whole - attack.tick) / 14)
      mixPose(out, RAGE, rage * (1 - smooth(clamp01(away))) * 0.999, out)
      return
    }
    if (motion === 'dead') {
      sampleTrack(DEATH, tick, DEATH_STAGES, 1, out)
      // 버티는 동안 떨고, 무릎과 몸이 닿을 때마다 종이 운다
      const strain = bump(tick, 30, 12)
      out[POSE_AT.chest + 2] += 0.035 * strain * Math.sin(tick * 1.9)
      out[POSE_AT.hips + 1] += 0.012 * strain * Math.sin(tick * 2.3)
      ring(out, (tick - 44) / 60, 0.7 * (1 - clamp01((tick - 60) / 12)), 1)
      ring(out, (tick - 78) / 60, 0.35, -1)
      out[HEAT] = 0.7 * (1 - clamp01(tick / FALL_TICKS))
      return
    }
    if (motion === 'shaken') {
      // 되돌아온 제 종소리에 뒤로 튕겼다가 두건을 움켜쥐고 비틀거린다
      const left = clamp01(ticks > 0 ? (ticks - tick) / 28 : 1)
      const ease = smooth(left)
      const hit = 1 - smooth(clamp01((tick - 8) / 22))
      mixPose(SHAKEN, REEL, hit, out)
      mixPose(STAND, out, ease, out)
      const sway = Math.sin(tick * 0.105) * ease * (1 - hit)
      out[POSE_AT.hips + 2] += 0.16 * sway
      out[POSE_AT.hips] += 0.07 * Math.sin(tick * 0.071) * ease
      out[POSE_AT.hips + 5] += 0.17 * sway
      out[POSE_AT.chest + 2] += 0.11 * Math.sin(tick * 0.105 - 0.7) * ease
      out[POSE_AT.head + 2] += 0.26 * Math.sin(tick * 0.105 - 1.4) * ease
      out[POSE_AT.head + 1] += 0.08 * Math.sin(tick * 0.33) * ease
      // 비틀거릴 때마다 실리지 않은 발을 고쳐 딛는다
      const [right, stepL] = [Math.max(-sway, 0), Math.max(sway, 0)]
      out[POSE_AT.footR + 1] += 0.1 * right * right
      out[POSE_AT.footL + 1] += 0.1 * stepL * stepL
      const loud = ease * (0.4 + 0.6 * Math.exp(-tick / 90))
      for (const [at, speed, late] of SWAYS) out[at] += 0.5 * loud * Math.sin(tick * speed - late)
      mixPose(out, RAGE, rage * (1 - ease) * 0.999, out)
      out[HEAT] = 1
      return
    }
    if (motion === 'groggy') {
      // 버티다 무릎이 꺾이고, 눌렸다가 메에 기대어 숨을 고른다. 끝에 메를 짚고 일어선다
      const up = ticks > 0 ? clamp01((tick - ticks + 40) / 40) : 0
      if (tick < 16) mixPose(REEL, CRUSHED, clamp01((tick - 4) / 12) ** 2.2, out)
      else mixPose(CRUSHED, SLUMP, smooth(clamp01((tick - 16) / 22)), out)
      const pant = breath(clock, 1.7) * (1 - up)
      out[POSE_AT.chest + 1] += 0.05 * pant
      out[POSE_AT.hips + 1] -= 0.012 * pant
      out[POSE_AT.head + 1] += 0.06 * breath(clock - 0.3, 1.7) * (1 - up)
      out[POSE_AT.hips + 5] += 0.03 * breath(clock, 4.7) * (1 - up)
      ring(out, (tick - 14) / 60, 0.8, 1)
      const dip = bump(up, 0.18, 0.18)
      mixPose(out, rage > 0.5 ? RAGE : STAND, smooth(clamp01((up - 0.2) / 0.8)), out)
      out[POSE_AT.hips + 1] -= 0.07 * dip
      out[POSE_AT.head + 1] += 0.2 * dip
      out[HEAT] = 0.8
      return
    }
    if (motion === 'stagger') {
      const up = ticks > 0 ? smooth(clamp01(tick / ticks)) : 0
      mixPose(REEL, STAND, up, out)
      mixPose(out, RAGE, rage * up, out)
      ring(out, tick / 60, 0.8, 1)
      out[HEAT] = 0.8
      return
    }
    mixPose(STAND, RAGE, rage, out)
    if (motion === 'walk' || motion === 'run') walk(act, rage, out)
    else idle(clock, rage, out)
    out[HEAT] = ember
  },
}

/** 흔들린 동안 종 셋과 추가 제멋대로 흔들리는 칸, 빠르기, 늦음 */
const SWAYS: readonly (readonly [at: number, speed: number, late: number])[] = [
  [POSE_AT.drape, 0.13, 0.4],
  [POSE_AT.drape + 1, 0.105, 0.9],
  [POSE_AT.hang, 0.117, 1.8],
  [POSE_AT.hang + 1, 0.122, 1.5],
  [BIG, 0.09, 2.1],
  [BIG + 1, 0.098, 2.4],
  [CLAP, 0.21, 0.6],
  [CLAP + 1, 0.19, 1.9],
]
