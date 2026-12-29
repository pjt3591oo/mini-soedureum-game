// 모형을 리그의 뼈대에 맞춘다. 자세와 판정은 리그의 것 그대로이고, 몸통의 마디만 모형의 비례를 따른다.
import type { Rgb } from '../../post/toneMap.ts'
import type { Visual } from '../rigs/visual.ts'
import { BONE_INDEX, BONE_STRIDE, type Frame3, POSE_AT } from '../skeleton.ts'
import { SKIN_BONES, type SkinHeader, type SkinId } from './skinList.ts'

export type SkinBone = (typeof SKIN_BONES)[number]
const AT = Object.fromEntries(SKIN_BONES.map((bone, i) => [bone, i])) as Record<SkinBone, number>
const BONE_OF = SKIN_BONES.map((bone) => BONE_INDEX[bone] * BONE_STRIDE)

/** 뼈 하나가 뼈대 그림에서 쓰는 칸: 행 셋과 덧칠 하나 */
export const ROW_TEXELS = 4
export const ROW_FLOATS = SKIN_BONES.length * ROW_TEXELS * 4

/** 덧칠: 색과 덮는 몫 0~1. 몫이 클수록 쇠로 읽힌다 */
export type Coat = readonly [r: number, g: number, b: number, share: number]

export interface SkinFit {
  readonly id: SkinId
  /** 모형의 관절(`SkinHeader.joints`) */
  readonly joints: SkinHeader['joints']
  /** 뼈마다의 (옆 배율, 길이 배율) */
  readonly scales: readonly (readonly [number, number])[]
  /** 온몸에 곱하는 색 */
  readonly tint: Rgb
  readonly coats: readonly (Coat | null)[]
  /** 몸의 뼈까지 다른 데 쓰는 리그다. 모형은 `settle`을 거치지 않은 뼈대를 따른다 */
  readonly plain: Frame3 | null
  /** 입히기 전의 몸 */
  readonly base: Visual
}

export interface FitOptions {
  /** 키의 배율과 옆으로 넓히는 배율 */
  size?: number
  girth?: number
  tint?: Rgb
  coats?: Partial<Record<SkinBone, Coat>>
  settles?: boolean
  /** 앞으로 숙인 등에 곱하는 몫. 위에서 보는 카메라에서는 깊이 숙이면 머리가 가려진다. 손과 발은 제자리다 */
  stoop?: number
  /** 머리의 배율. 투구와 가슴의 색이 같은 몸은 위에서 머리가 묻히므로 키우고 조금 들어 올린다 */
  head?: number
}

const clamp = (x: number, low: number, high: number) => Math.min(Math.max(x, low), high)
/** 팔은 이만큼까지만 늘이거나 줄인다. 다리는 발이 땅에 닿아야 해서 리그의 길이를 다 따른다 */
const ARM = [0.82, 1.28] as const
/** 다리의 배율이 이 안에 들게 온몸의 크기를 고른다 */
const LEG = [0.74, 1.22] as const
/** 리그의 발목이 땅에서 뜬 높이(m)의 어림. 다리 길이를 따라간다 */
const ANKLE_SHARE = 0.09 / 0.81

const PITCHES = [POSE_AT.hips + 4, POSE_AT.spine + 1, POSE_AT.chest + 1]
const straighten =
  (pose: Visual['pose'], share: number): Visual['pose'] =>
  (act, out) => {
    pose(act, out)
    for (const at of PITCHES) if (out[at] > 0) out[at] *= share
  }

export function fitSkin(
  base: Visual,
  parts: Visual['parts'],
  id: SkinId,
  { joints, height }: SkinHeader,
  {
    size: sized = 1,
    girth = 1,
    tint = [1, 1, 1],
    coats = {},
    settles = false,
    stoop = 1,
    head = 1,
  }: FitOptions,
): Visual {
  const place = (bone: SkinBone) => joints[AT[bone]]
  const apart = (a: SkinBone, b: SkinBone) =>
    Math.hypot(...[0, 1, 2].map((k) => place(a)[k] - place(b)[k]))
  const { frame } = base
  const legs = {
    thigh: apart('thighR', 'shinR'),
    shin: apart('shinR', 'footR'),
  }
  const leg = legs.thigh + legs.shin
  const wanted = frame.thigh + frame.shin
  const size = sized * clamp(base.height / height, wanted / (LEG[1] * leg), wanted / (LEG[0] * leg))
  const arms = {
    upper: apart('upperArmR', 'lowerArmR') * size,
    lower: apart('lowerArmR', 'handR') * size,
  }
  const arm = clamp((frame.upperArm + frame.lowerArm) / (arms.upper + arms.lower), ...ARM)
  const scales = SKIN_BONES.map((bone): readonly [number, number] => {
    const wide = size * girth
    if (bone.startsWith('upperArm') || bone.startsWith('lowerArm')) return [wide, size * arm]
    if (bone.startsWith('thigh')) return [wide, frame.thigh / legs.thigh]
    if (bone.startsWith('shin')) return [wide, frame.shin / legs.shin]
    if (bone.startsWith('foot')) {
      return [wide, clamp((ANKLE_SHARE * wanted) / place('footR')[1], 0.7 * size, 1.5 * size)]
    }
    if (bone === 'head') return [size * Math.sqrt(girth) * head, size * head]
    return [wide, size]
  })
  const gap = (a: SkinBone, b: SkinBone, k: number) =>
    (place(b)[k] - place(a)[k]) * size * (k === 1 ? 1 : girth)
  const own: Frame3 = {
    ...frame,
    hipHalf: gap('hips', 'thighR', 2),
    spineAt: gap('hips', 'spine', 1),
    chestAt: gap('spine', 'chest', 1),
    neck: [gap('chest', 'head', 0), gap('chest', 'head', 1) * head],
    shoulder: [
      gap('chest', 'upperArmR', 0),
      gap('chest', 'upperArmR', 1),
      gap('chest', 'upperArmR', 2),
    ],
    upperArm: arms.upper * arm,
    lowerArm: arms.lower * arm,
  }
  const { settle: _, ...bare } = own
  const skin: SkinFit = {
    ...{ id, joints, scales, tint, base },
    coats: SKIN_BONES.map((bone) => coats[bone] ?? null),
    plain: settles ? bare : null,
  }
  return {
    ...base,
    ...(stoop < 1 && { pose: straighten(base.pose, stoop) }),
    ...{ frame: own, parts, skirt: undefined, skin },
  }
}

/** 뼈마다의 월드 행렬(행 셋)과 덧칠을 `out`의 `from`부터 쓴다 */
export function writeSkin(
  { joints, scales, coats }: SkinFit,
  bones: Float32Array,
  x: number,
  y: number,
  z: number,
  facing: number,
  size: number,
  out: Float32Array,
  from: number,
): void {
  const cos = Math.cos(facing)
  const sin = Math.sin(facing)
  for (let i = 0; i < SKIN_BONES.length; i++) {
    const b = BONE_OF[i]
    const joint = joints[i]
    const [wide, long] = scales[i]
    const o = from + i * ROW_TEXELS * 4
    for (let row = 0; row < 3; row++) {
      // 몸의 좌표를 도는 각만큼 돌린 행
      const at = (k: number) =>
        row === 1
          ? bones[b + k + 1]
          : row === 0
            ? bones[b + k] * cos - bones[b + k + 2] * sin
            : bones[b + k] * sin + bones[b + k + 2] * cos
      const ax = at(0) * wide * size
      const ay = at(3) * long * size
      const az = at(6) * wide * size
      const mx = ax * joint[3] + ay * joint[6] + az * joint[9]
      const my = ax * joint[4] + ay * joint[7] + az * joint[10]
      const mz = ax * joint[5] + ay * joint[8] + az * joint[11]
      const q = o + row * 4
      out[q] = mx
      out[q + 1] = my
      out[q + 2] = mz
      const foot = row === 0 ? x : row === 1 ? y : z
      out[q + 3] = foot + at(9) * size - (mx * joint[0] + my * joint[1] + mz * joint[2])
    }
    const coat = coats[i]
    for (let k = 0; k < 4; k++) out[o + 12 + k] = coat ? coat[k] : 0
  }
}
