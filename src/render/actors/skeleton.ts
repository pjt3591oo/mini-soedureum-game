// 자세 하나를 뼈대의 행렬로 바꾼다(05의 11.4절). 개체의 지역 좌표는 +x가 앞, +y가 위, +z가 오른쪽이다.
// 몸통은 각도로, 팔다리는 손과 발의 자리를 정해 2본 IK로 푼다.

export const BONES = [
  'hips',
  'spine',
  'chest',
  'head',
  'upperArmR',
  'lowerArmR',
  'handR',
  'upperArmL',
  'lowerArmL',
  'handL',
  'thighR',
  'shinR',
  'thighL',
  'shinL',
  /** 손에 든 것: 종메, 원판 */
  'tool',
  /** 종메에 매달려 늘 아래로 처지는 것 */
  'hang',
  /** 앞치마. 골반을 따라가되 골반의 기울기는 받지 않는다 */
  'drape',
  /** 목 뒤의 매듭. 앞치마와 같은 각으로 날린다 */
  'tail',
  /** 발. 발목이 원점이고 발끝이 +x다. 정강이와 따로 땅을 딛는다. 뼈대를 다시 쓰는 리그는 읽지 않는다 */
  'footR',
  'footL',
] as const
export type Bone = (typeof BONES)[number]
export const BONE_INDEX = Object.fromEntries(BONES.map((bone, i) => [bone, i])) as Record<
  Bone,
  number
>
/** 뼈 하나가 차지하는 칸. x축, y축, z축, 자리의 차례다 */
export const BONE_STRIDE = 12

/** 자세의 칸. 각은 모두 라디안이고 yaw는 오른쪽, pitch는 앞, roll은 오른쪽으로 기울 때 양수다 */
const FIELDS = {
  /** 골반의 자리(발바닥이 0)와 yaw, pitch, roll */
  hips: 6,
  spine: 3,
  chest: 3,
  head: 3,
  /** 손목의 자리 */
  handR: 3,
  handL: 3,
  /** 팔꿈치가 향하는 쪽 */
  elbowR: 3,
  elbowL: 3,
  /** 발목의 자리와 발끝의 yaw */
  footR: 4,
  footL: 4,
  /** 발의 숙임(오른발, 왼발). 0이면 땅과 나란하고 양수면 발끝이 내려간다 */
  toe: 2,
  /** 종메는 (빈칸 셋, yaw, 위에서 잰 pitch, 자루를 축으로 한 돌림), 원판은 (가운데 자리, yaw, pitch, roll) */
  tool: 6,
  /** 앞치마가 들린 pitch와 roll */
  drape: 2,
  /** 매달린 것이 흔들린 pitch와 roll */
  hang: 2,
  /** 온몸을 굴린다: 앞으로 구른 각, 축의 높이(m), 축이 옆으로 기운 각. 구르기와 쓰러짐이 쓴다 */
  tumble: 3,
  /** 사슬꾼의 추: 몸에서 잰 yaw, 거리(m), 높이(m), 사슬이 옆으로 휜 정도, 아래로 처진 정도(m) */
  chain: 5,
} as const
export type PoseField = keyof typeof FIELDS

const offsets = {} as Record<PoseField, number>
let size = 0
for (const field of Object.keys(FIELDS) as PoseField[]) {
  offsets[field] = size
  size += FIELDS[field]
}
export const POSE_AT: Readonly<Record<PoseField, number>> = offsets
export const POSE_SIZE = size
export type Pose = Float32Array

/** `base`에서 적은 것만 바꾼 자세 */
export function pose(
  base: Pose | null,
  change: Partial<Record<PoseField, readonly number[]>>,
): Pose {
  const out = base ? base.slice() : new Float32Array(POSE_SIZE)
  for (const [field, values] of Object.entries(change) as [PoseField, readonly number[]][]) {
    if (values.length !== FIELDS[field]) throw new Error(`${field}의 값은 ${FIELDS[field]}개다`)
    out.set(values, offsets[field])
  }
  return out
}

export function mixPose(from: Pose, to: Pose, t: number, out: Pose): void {
  for (let i = 0; i < POSE_SIZE; i++) out[i] = from[i] + (to[i] - from[i]) * t
}

export interface Frame3 {
  readonly hipHalf: number
  readonly thigh: number
  readonly shin: number
  readonly spineAt: number
  readonly chestAt: number
  /** 가슴에서 잰 목 (x, y)과 어깨 (x, y, 반폭) */
  readonly neck: readonly [number, number]
  readonly shoulder: readonly [number, number, number]
  readonly upperArm: number
  readonly lowerArm: number
  /** 종메를 쥔 자리. 손목에서 손끝 쪽으로 잰다 */
  readonly grip: number
  /** 자루에서 방울이 매달린 높이 */
  readonly hangAt: number
  /** 원판처럼 손과 따로 자리를 정하는가 */
  readonly toolFree: boolean
  /** 어깨가 손을 따라 나가는 정도(m). 뻗은 팔에 어깻죽지가 따라온다 */
  readonly girdle?: number
  /** 쥔 손의 엄지가 자루를 따라 돈다 */
  readonly grips?: boolean
  /** 다리나 도구가 없는 리그가 남는 뼈를 제 자리에 다시 놓는다. 축은 직교해야 한다 */
  readonly settle?: (pose: Pose, bones: Float32Array) => void
}

type Mat = Float32Array
const scratch = new Float32Array(BONE_STRIDE)

/** 부모의 축에 yaw·pitch·roll을 곱하고, 부모에서 (x, y, z) 옮긴다 */
export function attach(
  bones: Mat,
  parent: number,
  out: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  roll: number,
): void {
  const p = parent * BONE_STRIDE
  const o = out * BONE_STRIDE
  writeTurn(scratch, yaw, pitch, roll)
  for (let axis = 0; axis < 3; axis++) {
    const a = scratch[axis * 3]
    const b = scratch[axis * 3 + 1]
    const c = scratch[axis * 3 + 2]
    for (let k = 0; k < 3; k++) {
      bones[o + axis * 3 + k] = bones[p + k] * a + bones[p + 3 + k] * b + bones[p + 6 + k] * c
    }
  }
  for (let k = 0; k < 3; k++) {
    bones[o + 9 + k] =
      bones[p + 9 + k] + bones[p + k] * x + bones[p + 3 + k] * y + bones[p + 6 + k] * z
  }
}

/** yaw × pitch × roll의 세 축 */
export function writeTurn(out: Mat, yaw: number, pitch: number, roll: number, at = 0): void {
  const cy = Math.cos(yaw)
  const sy = Math.sin(yaw)
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)
  const cr = Math.cos(roll)
  const sr = Math.sin(roll)
  out[at] = cy * cp
  out[at + 1] = -sp
  out[at + 2] = sy * cp
  out[at + 3] = cy * sp * cr - sy * sr
  out[at + 4] = cp * cr
  out[at + 5] = sy * sp * cr + cy * sr
  out[at + 6] = -cy * sp * sr - sy * cr
  out[at + 7] = -cp * sr
  out[at + 8] = -sy * sp * sr + cy * cr
}

/** 앞을 보는 쪽 (fx, fy, fz)에 맞춰 a에서 b로 뻗은 뼈의 축을 쓴다. +y는 a 쪽이다 */
function writeLimb(
  bones: Mat,
  o: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  fx: number,
  fy: number,
  fz: number,
): void {
  const length = Math.hypot(ax - bx, ay - by, az - bz) || 1
  const ux = (ax - bx) / length
  const uy = (ay - by) / length
  const uz = (az - bz) / length
  const along = fx * ux + fy * uy + fz * uz
  let x = fx - ux * along
  let y = fy - uy * along
  let z = fz - uz * along
  const side = Math.hypot(x, y, z) || 1
  x /= side
  y /= side
  z /= side
  bones[o] = x
  bones[o + 1] = y
  bones[o + 2] = z
  bones[o + 3] = ux
  bones[o + 4] = uy
  bones[o + 5] = uz
  bones[o + 6] = y * uz - z * uy
  bones[o + 7] = z * ux - x * uz
  bones[o + 8] = x * uy - y * ux
  bones[o + 9] = ax
  bones[o + 10] = ay
  bones[o + 11] = az
}

/**
 * 뿌리 (ax, ay, az)에서 목표까지 두 뼈를 놓는다. 닿지 않으면 곧게 편다. (hx, hy, hz)는 가운데 관절이 굽는 쪽이다.
 * `knee`면 뼈의 앞(+x)이 굽는 쪽을, 아니면 그 반대를 본다. 끝점은 `end`에 쓴다.
 */
export function solveLimb(
  bones: Mat,
  upper: number,
  lower: number,
  ax: number,
  ay: number,
  az: number,
  tx: number,
  ty: number,
  tz: number,
  hx: number,
  hy: number,
  hz: number,
  l1: number,
  l2: number,
  knee: boolean,
  end: Float32Array,
): void {
  const far = Math.hypot(tx - ax, ty - ay, tz - az) || 1e-6
  const reach = Math.min(Math.max(far, Math.abs(l1 - l2) + 0.01), (l1 + l2) * 0.999)
  const nx = (tx - ax) / far
  const ny = (ty - ay) / far
  const nz = (tz - az) / far
  const along = hx * nx + hy * ny + hz * nz
  let px = hx - nx * along
  let py = hy - ny * along
  let pz = hz - nz * along
  const side = Math.hypot(px, py, pz) || 1
  px /= side
  py /= side
  pz /= side
  const a = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach)
  const h = Math.sqrt(Math.max(l1 * l1 - a * a, 0))
  const mx = ax + nx * a + px * h
  const my = ay + ny * a + py * h
  const mz = az + nz * a + pz * h
  end[0] = ax + nx * reach
  end[1] = ay + ny * reach
  end[2] = az + nz * reach
  const s = knee ? 1 : -1
  writeLimb(bones, upper * BONE_STRIDE, ax, ay, az, mx, my, mz, px * s, py * s, pz * s)
  writeLimb(bones, lower * BONE_STRIDE, mx, my, mz, end[0], end[1], end[2], px * s, py * s, pz * s)
}

const end = new Float32Array(3)
const shoulderAt = new Float32Array(3)
const hipAt = new Float32Array(3)
const B = BONE_INDEX
const P = POSE_AT

export function solveSkeleton(frame: Frame3, p: Pose, bones: Mat): void {
  const h = P.hips
  const hips = B.hips * BONE_STRIDE
  writeTurn(bones, p[h + 3], p[h + 4], p[h + 5], hips)
  bones[hips + 9] = p[h]
  bones[hips + 10] = p[h + 1]
  bones[hips + 11] = p[h + 2]
  attach(bones, B.hips, B.spine, 0, frame.spineAt, 0, p[P.spine], p[P.spine + 1], p[P.spine + 2])
  attach(bones, B.spine, B.chest, 0, frame.chestAt, 0, p[P.chest], p[P.chest + 1], p[P.chest + 2])
  attach(
    bones,
    B.chest,
    B.head,
    frame.neck[0],
    frame.neck[1],
    0,
    p[P.head],
    p[P.head + 1],
    p[P.head + 2],
  )

  const chest = B.chest * BONE_STRIDE
  for (const side of SIDES) {
    const { shoulder } = frame
    // 프레임마다 개체 수만큼 도므로 임시 배열과 함수를 만들지 않는다
    for (let k = 0; k < 3; k++) {
      shoulderAt[k] =
        bones[chest + 9 + k] +
        bones[chest + k] * shoulder[0] +
        bones[chest + 3 + k] * shoulder[1] +
        bones[chest + 6 + k] * shoulder[2] * side.sign
      hipAt[k] = bones[hips + 9 + k] + bones[hips + 6 + k] * frame.hipHalf * side.sign
    }
    const girdle = frame.girdle ?? 0
    if (girdle > 0) {
      // 팔이 거의 다 펴질 때만 나간다
      const [dx, dy, dz] = [
        p[side.handAt] - shoulderAt[0],
        p[side.handAt + 1] - shoulderAt[1],
        p[side.handAt + 2] - shoulderAt[2],
      ]
      const far = Math.hypot(dx, dy, dz) || 1
      const share = Math.min(Math.max(far / (frame.upperArm + frame.lowerArm) - 0.55, 0) / 0.45, 1)
      const move = (girdle * share * share * (3 - 2 * share)) / far
      shoulderAt[0] += dx * move
      shoulderAt[1] += dy * move
      shoulderAt[2] += dz * move
    }
    solveLimb(
      bones,
      side.upperArm,
      side.lowerArm,
      shoulderAt[0],
      shoulderAt[1],
      shoulderAt[2],
      p[side.handAt],
      p[side.handAt + 1],
      p[side.handAt + 2],
      p[side.elbowAt],
      p[side.elbowAt + 1],
      p[side.elbowAt + 2],
      frame.upperArm,
      frame.lowerArm,
      false,
      end,
    )
    // 손은 아래팔을 곧게 잇는다
    const from = side.lowerArm * BONE_STRIDE
    const to = side.hand * BONE_STRIDE
    for (let k = 0; k < 9; k++) bones[to + k] = bones[from + k]
    for (let k = 0; k < 3; k++) bones[to + 9 + k] = end[k]

    const yaw = p[side.footAt + 3]
    solveLimb(
      bones,
      side.thigh,
      side.shin,
      hipAt[0],
      hipAt[1],
      hipAt[2],
      p[side.footAt],
      p[side.footAt + 1],
      p[side.footAt + 2],
      Math.cos(yaw),
      0.05,
      Math.sin(yaw),
      frame.thigh,
      frame.shin,
      true,
      end,
    )
    const foot = side.foot * BONE_STRIDE
    writeTurn(bones, yaw, p[side.toeAt], 0, foot)
    for (let k = 0; k < 3; k++) bones[foot + 9 + k] = end[k]
  }

  const tool = B.tool * BONE_STRIDE
  const t = P.tool
  if (frame.toolFree) {
    writeTurn(bones, p[t + 3], p[t + 4], p[t + 5], tool)
    for (let k = 0; k < 3; k++) bones[tool + 9 + k] = p[t + k]
  } else {
    writeTurn(bones, p[t + 3], p[t + 4], 0, tool)
    // 자루를 축으로 돌린다
    const c = Math.cos(p[t + 5])
    const s = Math.sin(p[t + 5])
    for (let k = 0; k < 3; k++) {
      const x = bones[tool + k]
      const z = bones[tool + 6 + k]
      bones[tool + k] = x * c + z * s
      bones[tool + 6 + k] = z * c - x * s
    }
    const hand = B.handR * BONE_STRIDE
    for (let k = 0; k < 3; k++) {
      bones[tool + 9 + k] = bones[hand + 9 + k] - bones[hand + 3 + k] * frame.grip + p[t + k]
    }
  }

  if (frame.grips) for (const side of SIDES) twistHand(bones, side.hand * BONE_STRIDE, tool)

  const hang = B.hang * BONE_STRIDE
  writeTurn(bones, p[t + 3], p[P.hang], p[P.hang + 1], hang)
  for (let k = 0; k < 3; k++) {
    bones[hang + 9 + k] = bones[tool + 9 + k] + bones[tool + 3 + k] * frame.hangAt
  }
  const drape = B.drape * BONE_STRIDE
  writeTurn(bones, p[h + 3], p[P.drape], p[P.drape + 1], drape)
  for (let k = 0; k < 3; k++) bones[drape + 9 + k] = bones[hips + 9 + k]
  const tail = B.tail * BONE_STRIDE
  for (let k = 0; k < 9; k++) bones[tail + k] = bones[drape + k]
  for (let k = 0; k < 3; k++) {
    bones[tail + 9 + k] =
      bones[chest + 9 + k] - 0.13 * bones[chest + k] + 0.36 * bones[chest + 3 + k]
  }
  frame.settle?.(p, bones)
  if (p[P.tumble] !== 0) tumble(bones, p[P.tumble], p[P.tumble + 1], p[P.tumble + 2], p[P.hips])
}

/** 자루 곁의 손을 아래팔을 축으로 돌려 엄지(+x)가 자루의 위(+y)를 보게 한다 */
function twistHand(bones: Mat, hand: number, tool: number): void {
  let along = 0
  for (let k = 0; k < 3; k++) {
    along += (bones[hand + 9 + k] - bones[tool + 9 + k]) * bones[tool + 3 + k]
  }
  let away = 0
  let lean = 0
  for (let k = 0; k < 3; k++) {
    away += (bones[hand + 9 + k] - bones[tool + 9 + k] - along * bones[tool + 3 + k]) ** 2
    lean += bones[tool + 3 + k] * bones[hand + 3 + k]
  }
  // 자루에서 멀거나 자루와 나란한 팔은 돌리지 않는다
  const near = 1 - Math.min(Math.max(Math.sqrt(away) - 0.12, 0) / 0.1, 1)
  const weight = near * Math.min((1 - lean * lean) * 3, 1)
  if (weight <= 0) return
  let length = 0
  for (let k = 0; k < 3; k++) {
    const want = bones[tool + 3 + k] - lean * bones[hand + 3 + k]
    const x = bones[hand + k] + (want - bones[hand + k]) * weight
    scratch[k] = x
    length += x * x
  }
  length = Math.sqrt(length)
  if (length < 0.05) return
  for (let k = 0; k < 3; k++) bones[hand + k] = scratch[k] / length
  const [xx, xy, xz, yx, yy, yz] = bones.subarray(hand, hand + 6)
  bones[hand + 6] = xy * yz - xz * yy
  bones[hand + 7] = xz * yx - xx * yz
  bones[hand + 8] = xx * yy - xy * yx
}

/** 다 놓은 뼈대를 발 위 `pivot`에서 통째로 앞으로 굴린다. `lean`만큼 기운 축이라 한쪽 어깨부터 닿는다 */
function tumble(bones: Mat, angle: number, pivot: number, lean: number, x: number): void {
  // 옆으로 뻗은 축 (0, 0, -1)을 앞뒤축으로 기울였다. 로드리게스 식의 행렬이다
  const ay = Math.sin(lean)
  const az = -Math.cos(lean)
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const k = 1 - c
  const m00 = c
  const m01 = -az * s
  const m02 = ay * s
  const m10 = az * s
  const m11 = c + ay * ay * k
  const m12 = ay * az * k
  const m20 = -ay * s
  const m21 = az * ay * k
  const m22 = c + az * az * k
  for (let o = 0; o < bones.length; o += 3) {
    const isPlace = o % BONE_STRIDE === 9
    const bx = bones[o] - (isPlace ? x : 0)
    const by = bones[o + 1] - (isPlace ? pivot : 0)
    const bz = bones[o + 2]
    bones[o] = m00 * bx + m01 * by + m02 * bz + (isPlace ? x : 0)
    bones[o + 1] = m10 * bx + m11 * by + m12 * bz + (isPlace ? pivot : 0)
    bones[o + 2] = m20 * bx + m21 * by + m22 * bz
  }
}

const SIDES = [
  {
    sign: 1,
    handAt: P.handR,
    elbowAt: P.elbowR,
    footAt: P.footR,
    upperArm: B.upperArmR,
    lowerArm: B.lowerArmR,
    hand: B.handR,
    thigh: B.thighR,
    shin: B.shinR,
    foot: B.footR,
    toeAt: P.toe,
  },
  {
    sign: -1,
    handAt: P.handL,
    elbowAt: P.elbowL,
    footAt: P.footL,
    upperArm: B.upperArmL,
    lowerArm: B.lowerArmL,
    hand: B.handL,
    thigh: B.thighL,
    shin: B.shinL,
    foot: B.footL,
    toeAt: P.toe + 1,
  },
] as const
