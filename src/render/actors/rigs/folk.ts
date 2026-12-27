// 물목 마을 사람들: 파트와 일감 동작(04의 10.6절). 걷거나 싸우지 않아 애니메이터를 거치지 않는다.
import type { NpcId } from '../../../shared/ids.ts'
import type { ShapeId } from '../../build/partMesh.ts'
import { FOLK_PAINTS as C } from '../../materials/palette.ts'
import type { Rgb } from '../../post/toneMap.ts'
import { ANKLE, breath, smooth } from '../motion.ts'
import { type Frame3, POSE_AT, type Pose, pose } from '../skeleton.ts'
import { part, type RigPart, type Visual } from './visual.ts'

/** 룩 검사와 셰이더가 사람을 가르는 번호. character.frag의 `folk`와 맞춘다 */
export const FOLK_ENTITY = 160

export interface Folk {
  /** 뼈대와 파트. 크기는 1.8 m짜리로 만들고 `size`로 줄인다 */
  visual: Visual
  size: number
  /** 몸 반경(m). 발밑 그늘에 쓴다 */
  radius: number
  /** 일할 때 서는 쪽(라디안). 없으면 자리의 방향이다 */
  workFacing?: number
  /** `clock`은 초, `attend`는 플레이어를 보는 정도 0~1이다 */
  move(clock: number, attend: number, out: Pose): void
}

const frame = (shoulder: number): Frame3 => ({
  hipHalf: 0.1,
  thigh: 0.4,
  shin: 0.41,
  spineAt: 0.08,
  chestAt: 0.14,
  neck: [0, 0.4],
  shoulder: [-0.005, 0.3, shoulder],
  upperArm: 0.29,
  lowerArm: 0.27,
  grip: 0.075,
  hangAt: 0.4,
  toolFree: false,
})

interface Clothes {
  sleeve: Rgb
  /** 팔뚝. 걷어붙였으면 살빛이다 */
  cuff: Rgb
  legs: Rgb
  thick?: number
}
/** 공용 팔다리에 옷과 살의 색을 입힌다 */
function dressedLimbs({ sleeve, cuff, legs, thick = 1 }: Clothes): RigPart[] {
  return (['R', 'L'] as const).flatMap((side) => {
    const wear = (shape: ShapeId, bone: RigPart['bone'], color: Rgb, scale: RigPart['scale']) =>
      part(shape, bone, 'none', true, { color, rough: color === C.skin ? 0.82 : 0.9, scale })
    return [
      wear('upperArm', `upperArm${side}`, sleeve, [thick, 1, thick]),
      wear('lowerArm', `lowerArm${side}`, cuff, [0.95 * thick, 1, 0.95 * thick]),
      wear('hand', `hand${side}`, C.skin, [0.9 * thick, 0.9, 0.9 * thick]),
      wear('thigh', `thigh${side}`, legs, [0.92, 0.95, 0.92]),
      wear('shin', `shin${side}`, legs, [0.88, 0.976, 0.88]),
    ]
  })
}

const visual = (shoulder: number, parts: RigPart[], height: number): Visual => ({
  height,
  frame: frame(shoulder),
  parts,
  cycle: () => 1,
  pose: () => {},
})

const STAND = pose(null, {
  hips: [0, 0.855, 0, 0, 0.02, 0],
  spine: [0, 0.03, 0],
  chest: [0, 0.02, 0],
  head: [0, 0.06, 0],
  handR: [0.12, 0.84, 0.3],
  elbowR: [-0.7, -0.5, 0.6],
  handL: [0.12, 0.84, -0.3],
  elbowL: [-0.7, -0.5, -0.6],
  footR: [-0.04, ANKLE, 0.13, 0.35],
  footL: [0.05, ANKLE, -0.13, -0.3],
})
const { chest: CHEST, head: HEAD, hips: HIPS, handR: HAND_R, handL: HAND_L, tool: TOOL } = POSE_AT

const put = (out: Pose, at: number, ...values: number[]) => out.set(values, at)
/** 누구나 쉬는 숨과 무게를 옮기는 흔들림. `phase`로 서로 어긋난다 */
function breathe(out: Pose, clock: number, phase: number): void {
  const at = clock + phase
  const inhale = breath(at, 3.4)
  out[HIPS + 1] += 0.004 * inhale
  out[HIPS + 2] += 0.014 * breath(at, 7.3)
  out[CHEST + 1] -= 0.018 * inhale
  out[HAND_R + 1] += 0.01 * breath(at - 0.2, 3.4)
  out[HAND_L + 1] += 0.01 * breath(at - 0.2, 3.4)
  out[HEAD + 2] += 0.03 * breath(at, 9.1)
}
/** 한 바퀴 안에서 `from`부터 `to`까지 갔다가 멎어 있는 정도 0~1 */
const ramp = (t: number, from: number, to: number) =>
  smooth(Math.min(Math.max((t - from) / (to - from), 0), 1))
/** `from`에 일어나 `to`에 가라앉는 몸짓 */
const gesture = (t: number, from: number, to: number, ease: number) =>
  ramp(t, from, from + ease) * (1 - ramp(t, to - ease, to))

// ── 대장장이 ─────────────────────────────────────────────────

const STRIKE_SECONDS = 1.5
const smithMove: Folk['move'] = (clock, attend, out) => {
  out.set(STAND)
  breathe(out, clock, 0)
  // 세 번 치고 한 번 쇠를 뒤집어 본다
  const beat = Math.floor(clock / STRIKE_SECONDS) % 4
  const t = (clock / STRIKE_SECONDS) % 1
  const works = 1 - attend
  const lift = (beat === 3 ? 0 : ramp(t, 0.1, 0.55) * (1 - ramp(t, 0.6, 0.7))) * works
  const look = beat === 3 ? gesture(t, 0, 1, 0.25) * works : 0
  const hit = beat === 3 ? 0 : Math.exp(-(((t - 0.72) / 0.05) ** 2)) * works
  // 말을 걸면 망치를 어깨께에 든 채 선다
  put(
    out,
    HAND_R,
    0.42 - 0.24 * lift - 0.16 * attend,
    1.0 + 0.55 * lift - 0.03 * hit - 0.06 * attend,
    0.2 + 0.1 * lift + 0.16 * attend,
  )
  put(out, HAND_L, 0.42 - 0.3 * attend, 0.98 + 0.16 * look - 0.1 * attend, -0.16 - 0.16 * attend)
  put(out, TOOL, ...[0, 0, 0], 0.1, 1.5 - 1.75 * lift + 0.08 * hit - 1.3 * attend, 0)
  out[HIPS + 1] -= 0.03 * works
  out[POSE_AT.spine + 1] += 0.16 * works - 0.12 * lift + 0.05 * hit
  out[CHEST] += 0.25 * lift
  out[CHEST + 1] += 0.08 * works
  out[HEAD + 1] += 0.2 * works - 0.1 * lift
}

// ── 잡화상 ──────────────────────────────────────────────────

const grocerMove: Folk['move'] = (clock, attend, out) => {
  out.set(STAND)
  breathe(out, clock, 1.3)
  // 바구니의 물건을 집어 들어 살피고 다시 넣는다
  const t = (clock / 6.5) % 1
  const pick = gesture(t, 0.15, 0.8, 0.16) * (1 - attend)
  const turn = Math.sin(clock * 2.4) * pick
  put(out, HAND_L, 0.2, 1.06, -0.3)
  out.set([-0.5, -0.8, -0.4], POSE_AT.elbowL)
  put(out, HAND_R, 0.24 + 0.1 * pick, 0.92 + 0.36 * pick, 0.06 - 0.02 * pick + 0.02 * turn)
  out[HEAD] += -0.35 * (1 - attend) * (1 - pick)
  out[HEAD + 1] += (0.3 - 0.12 * pick) * (1 - attend)
  out[HEAD + 2] += 0.08 * turn
  out[CHEST] += -0.12 * (1 - attend) + 0.06 * turn
}

// ── 보따리장수 ────────────────────────────────────────────────

const peddlerMove: Folk['move'] = (clock, attend, out) => {
  out.set(STAND)
  breathe(out, clock, 2.1)
  // 짐이 무거워 앞으로 숙였다가 이따금 추켜 멘다
  const t = (clock / 5.2) % 1
  const hitch = gesture(t, 0.6, 0.86, 0.09) * (1 - 0.7 * attend)
  out[POSE_AT.spine + 1] += 0.24 - 0.1 * hitch
  out[CHEST + 1] += 0.14
  out[HIPS + 1] += -0.03 + 0.035 * hitch
  out[HIPS] -= 0.05
  out[HEAD + 1] -= 0.24
  out[HEAD] += 0.45 * breath(clock, 8.4) * (1 - attend)
  put(out, HAND_R, 0.24, 1.19 + 0.05 * hitch, 0.14)
  put(out, HAND_L, 0.24, 1.19 + 0.05 * hitch, -0.14)
  out.set([-0.2, -1, 0.5], POSE_AT.elbowR)
  out.set([-0.2, -1, -0.5], POSE_AT.elbowL)
  // 말을 걸면 한 손을 펴 보인다
  put(out, HAND_R, 0.24 + 0.16 * attend, 1.19 + 0.05 * hitch - 0.09 * attend, 0.14 + 0.24 * attend)
}

// ── 보관지기 ─────────────────────────────────────────────────

const keeperMove: Folk['move'] = (clock, attend, out) => {
  out.set(STAND)
  breathe(out, clock, 3.7)
  // 열쇠 꾸러미를 들어 하나씩 넘겨 본다
  const t = (clock / 7) % 1
  const raise = gesture(t, 0.1, 0.85, 0.14) * (1 - attend)
  const flick = raise * Math.sin(clock * 5.2)
  put(out, HAND_L, 0.2 + 0.1 * raise, 1.0 + 0.24 * raise, -0.27 + 0.1 * raise)
  put(out, HAND_R, 0.13 + 0.19 * raise, 0.86 + 0.24 * raise + 0.018 * flick, 0.29 - 0.22 * raise)
  out[HEAD] -= 0.2 * raise
  out[HEAD + 1] += 0.26 * raise
  out[HEAD + 2] += 0.05 * flick
}

// ── 촌장 ───────────────────────────────────────────────────

const elderMove: Folk['move'] = (clock, attend, out) => {
  out.set(STAND)
  breathe(out, clock, 5.2)
  // 두 손으로 지팡이를 짚고 불을 바라보며 고개를 끄덕인다
  const nod = gesture((clock / 6) % 1, 0.3, 0.6, 0.1)
  out[HIPS] -= 0.1
  out[HIPS + 1] -= 0.04
  out[HIPS + 4] += 0.12
  out[POSE_AT.spine + 1] += 0.32
  out[CHEST + 1] += 0.3
  out[HEAD + 1] += -0.5 + 0.16 * nod * Math.sin(clock * 4) + 0.12 * (1 - attend)
  out[HEAD] -= 0.5 * (1 - attend)
  put(out, HAND_R, 0.4, 0.98, 0.1)
  put(out, HAND_L, 0.36, 0.92, -0.02)
  put(out, TOOL, 0, 0, 0, 0, -0.04 + 0.015 * breath(clock, 5.1), 0)
}

// ── 못지기 ──────────────────────────────────────────────────

const guideMove: Folk['move'] = (clock, attend, out) => {
  out.set(STAND)
  breathe(out, clock, 0.6)
  // 장대를 짚고 선 채 이따금 손을 이마에 대고 못을 살핀다
  const watch = gesture((clock / 9) % 1, 0.35, 0.75, 0.08) * (1 - attend)
  put(out, HAND_R, 0.2, 1.05, 0.34)
  // 등은 몸의 오른쪽 위에 걸린다. 앞에 두면 위에서 볼 때 얼굴을 가린다
  put(out, TOOL, 0, 0, 0, 1.35, 0.06 + 0.02 * breath(clock, 4.3), 0)
  put(out, HAND_L, 0.14 + 0.08 * watch, 0.84 + 0.74 * watch, -0.3 + 0.2 * watch)
  out[HEAD] += (0.5 * breath(clock, 9) - 0.1) * (1 - attend)
  // 말을 걸면 길을 가리킨다
  const point = attend * gesture((clock / 5) % 1, 0.2, 0.8, 0.14)
  out[HAND_L] += 0.26 * point
  out[HAND_L + 1] += 0.36 * point
}

const body = (who: 'Smith' | 'Grocer' | 'Peddler' | 'Keeper' | 'Elder' | 'Guide'): RigPart[] => [
  part(`folk${who}Coat`, 'hips'),
  part(`folk${who}Torso`, 'chest', 'none', true),
  part(`folk${who}Head`, 'head', 'none', true),
]

export const FOLK: Record<NpcId, Folk> = {
  'npc.smith': {
    visual: visual(
      0.33,
      [
        ...body('Smith'),
        ...dressedLimbs({ sleeve: C.skin, cuff: C.skin, legs: C.soot, thick: 1.28 }),
        part('folkHammer', 'tool'),
      ],
      1.85,
    ),
    size: 1.03,
    radius: 0.42,
    workFacing: (202 * Math.PI) / 180,
    move: smithMove,
  },
  'npc.grocer': {
    visual: visual(
      0.215,
      [
        ...body('Grocer'),
        ...dressedLimbs({ sleeve: C.ochre, cuff: C.skin, legs: C.soot, thick: 0.86 }),
        part('folkBasket', 'handL'),
      ],
      1.65,
    ),
    size: 0.92,
    radius: 0.4,
    move: grocerMove,
  },
  'npc.peddler': {
    visual: visual(
      0.23,
      [
        ...body('Peddler'),
        ...dressedLimbs({ sleeve: C.rust, cuff: C.straw, legs: C.umber }),
        part('folkPack', 'chest', 'none', true),
      ],
      1.68,
    ),
    size: 0.94,
    radius: 0.46,
    move: peddlerMove,
  },
  'npc.keeper': {
    visual: visual(
      0.24,
      [
        ...body('Keeper'),
        ...dressedLimbs({ sleeve: C.indigo, cuff: C.indigo, legs: C.soot }),
        part('folkKeys', 'handL'),
      ],
      1.85,
    ),
    size: 1.02,
    radius: 0.38,
    move: keeperMove,
  },
  'npc.elder': {
    visual: visual(
      0.21,
      [
        ...body('Elder'),
        ...dressedLimbs({ sleeve: C.umber, cuff: C.umber, legs: C.soot, thick: 0.92 }),
        part('folkStaff', 'tool'),
      ],
      1.6,
    ),
    size: 0.93,
    radius: 0.4,
    move: elderMove,
  },
  'npc.guide': {
    visual: visual(
      0.225,
      [
        ...body('Guide'),
        ...dressedLimbs({ sleeve: C.ochre, cuff: C.ochre, legs: C.slate }),
        part('folkLampPole', 'tool'),
      ],
      1.75,
    ),
    size: 0.98,
    radius: 0.4,
    move: guideMove,
  },
}

/** 여섯이 함께 서도 모자라지 않을 칸 */
export const folkRoom = (shape: ShapeId): number =>
  Object.values(FOLK).reduce(
    (sum, { visual: { parts } }) => sum + parts.filter((each) => each.shape === shape).length,
    0,
  )
