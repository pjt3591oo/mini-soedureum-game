// 리그가 함께 쓰는 모양: 파트 목록과 자세를 내는 함수
import { BOSS_ATTACKS } from '../../../data/bosses.ts'
import { ATTACKS } from '../../../data/enemies.ts'
import type { ShapeId } from '../../build/partMesh.ts'
import type { Rgb } from '../../post/toneMap.ts'
import type { Act, Stages } from '../motion.ts'
import { type Bone, type Frame3, POSE_AT, type Pose, writeTurn } from '../skeleton.ts'
import type { SkinFit } from '../skins/fit.ts'
import type { SkirtSpec } from '../skirt.ts'

export interface RigPart {
  shape: ShapeId
  bone: Bone
  /** 뼈 안에서 옮기고 늘인다 */
  at?: readonly [number, number, number]
  scale?: readonly [number, number, number]
  /** 뼈 안에서 돌린 세 축(9칸). `turned`로 만든다 */
  basis?: Float32Array
  /** 몇 번째 외피판인가. 남은 판의 수보다 크거나 같으면 그리지 않는다 */
  plate?: number
  /** 자세의 `SWELL` 칸만큼 옆으로 부푼다 */
  swells?: boolean
  /** 자세의 이 칸만큼 제 길이(위축)로 늘어난다. 뼈의 축은 늘이지 않는다 */
  stretch?: number
  /** 인스턴스가 주는 색. `none`이면 파트의 색 그대로다 */
  tint: 'none' | 'upper' | 'lower'
  /** 인스턴스가 주는 색과 거칠기를 이 파트만 따로 정한다. 끼운 장비의 등급이다 */
  color?: Rgb
  rough?: number
  /** 다리 위로 걸쳐지는 옷자락(skirt.ts). 몸의 `skirt`를 따라 휜다 */
  drapes?: boolean
  /** 룩 검사가 상체로 세는 파트 */
  isUpper: boolean
}

export interface Visual {
  /** 곧게 섰을 때의 키(m) */
  readonly height: number
  readonly frame: Frame3
  readonly parts: readonly RigPart[]
  /** 다리를 덮는 자락의 모양 */
  readonly skirt?: SkirtSpec
  /** 입힌 모형. 있으면 `parts`에는 손에 든 것만 남는다 */
  readonly skin?: SkinFit
  /** 한 틀에서 찍은 몸. 개체마다 다른 자세와 두리번거림이 없다 */
  readonly drilled?: boolean
  /** 걸음 한 바퀴에 나아가는 거리(m) */
  cycle(speed: number): number
  /** 동작과 진행을 자세로 바꿔 `out`에 쓴다. 객체를 만들지 않는다 */
  pose(act: Act, out: Pose): void
  /** 죽은 뒤 `dead` 동작으로 쓰러지는 틱. 없으면 죽는 순간에 부서진다 */
  readonly fallTicks?: number
  /** 보스의 이 파트의 월드 행렬을 `BossSpots.core`에 적는다. 솥 안의 기름처럼 몸에 붙는 연출이 읽는다 */
  readonly core?: ShapeId
  /** 목록에서 처음 나오는 이 파트의 월드 행렬을 `BossSpots.tip`에 적는다. 추를 매단 사슬이 여기서 이어진다 */
  readonly tip?: ShapeId
  /** 자세에 따라 균열이 열린 정도 0~1. 다친 정도보다 크면 이것을 쓴다 */
  crack?(pose: Pose): number
}

/** 손에 든 것이 없는 리그가 부푼 정도를 적는 칸. 0이면 제 크기다 */
export const SWELL = POSE_AT.tool

/** 파트를 뼈 안에서 yaw·pitch·roll만큼 돌린다 */
export function turned(yaw: number, pitch = 0, roll = 0): Float32Array {
  const out = new Float32Array(9)
  writeTurn(out, yaw, pitch, roll)
  return out
}

export const part = (
  shape: ShapeId,
  bone: Bone,
  tint: RigPart['tint'] = 'none',
  isUpper = false,
  rest: Omit<Partial<RigPart>, 'shape' | 'bone' | 'tint' | 'isUpper'> = {},
): RigPart => ({ shape, bone, tint, isUpper, ...rest })

type Scale = readonly [number, number, number]

/** 공용 팔다리. 크기는 리그마다 다르다 */
export function limbs(
  sizes: { upperArm: Scale; lowerArm: Scale; hand: Scale; leg: Scale },
  /** 왼팔만 다른 형상으로 바꾼다 */
  left: { lowerArm: ShapeId; hand: ShapeId } = { lowerArm: 'lowerArm', hand: 'hand' },
): RigPart[] {
  return (['R', 'L'] as const).flatMap((side) => [
    part('upperArm', `upperArm${side}`, 'upper', true, { scale: sizes.upperArm }),
    part(side === 'L' ? left.lowerArm : 'lowerArm', `lowerArm${side}`, 'upper', true, {
      scale: sizes.lowerArm,
    }),
    part(side === 'L' ? left.hand : 'hand', `hand${side}`, 'upper', true, { scale: sizes.hand }),
    part('thigh', `thigh${side}`, 'lower', false, { scale: sizes.leg }),
    part('shin', `shin${side}`, 'lower', false, { scale: sizes.leg }),
  ])
}

/** 적의 공격 이름(`공격 ID.단계`)과 진행 */
export interface Attack {
  id: string
  stages: Stages
  /** 준비의 첫 틱부터 센 틱 */
  tick: number
}

const shown: Attack = { id: '', stages: { windup: 1, strike: 1, recover: 1 }, tick: 0 }
/** 표에 없는 공격(시험 장면)의 배분 */
const COMMON: Stages = { windup: 40, strike: 5, recover: 40 }
const STAGES = new Map(
  [...Object.values(ATTACKS), ...Object.values(BOSS_ATTACKS)].map(
    ({ id, windupTicks, strikeTicks, recoverTicks }) => [
      id as string,
      { windup: windupTicks, strike: strikeTicks, recover: recoverTicks },
    ],
  ),
)

/** 공격이 아니면 null. 돌려주는 객체는 다음에 부를 때 고쳐 쓴다 */
export function attackOf({ motion, tick, ticks }: Act): Attack | null {
  const dot = motion.lastIndexOf('.')
  const stage = motion.slice(dot + 1)
  if (dot < 0 || !(stage === 'windup' || stage === 'strike' || stage === 'recover')) return null
  shown.id = motion.slice(0, dot)
  // 끄는 정예는 몸이 서 있고 사슬만 뻗는다(rigs/elites.ts)
  if (shown.id === 'attack.chainPull') return null
  const { windup, strike, recover } = STAGES.get(shown.id) ?? COMMON
  Object.assign(shown.stages, { windup, strike, recover })
  // 뷰의 길이가 표와 다르면(빗나간 돌진의 멈춤) 뷰를 따른다
  if (ticks > 0) shown.stages[stage] = ticks
  shown.tick = tick + (stage === 'windup' ? 0 : stage === 'strike' ? windup : windup + strike)
  return shown
}
