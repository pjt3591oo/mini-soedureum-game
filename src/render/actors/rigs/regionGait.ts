// 지역의 적이 함께 쓰는 걸음(04의 12.3절). 골반이 먼저 실리고 가슴, 머리의 차례로 한 박자씩 늦게 따라온다.
// 발은 정강이가 아니라 제 뼈에 달아 디딘 동안 땅에 붙어 있고, 뒤꿈치로 딛고 발끝으로 민다.
import {
  type Act,
  ANKLE,
  clamp01,
  footAt,
  type Gait,
  POSE_AT,
  type Pose,
  step,
  TAU,
} from '../motion.ts'
import type { LimbKind } from './region.ts'
import { part, type RigPart } from './visual.ts'

/** 땅을 따로 딛는 두 발. `joints`의 `foot` 대신 쓴다 */
export const soles = (kind: LimbKind, size: number): RigPart[] =>
  (['footR', 'footL'] as const).map((bone) =>
    part(`${kind}Foot`, bone, 'lower', false, { scale: [size, 0.86, size] }),
  )

/** 걸음에 실리는 몸. 길이는 m, 각은 라디안이다 */
export interface Stride {
  /** 골반이 오르내리는 폭과 옆으로 실리는 폭 */
  bob: number
  shift: number
  /** 딛는 다리로 기우는 각, 골반이 도는 각, 가슴이 엇갈려 도는 각 */
  tilt: number
  twist: number
  counter: number
  /** 머리가 까딱이는 각 */
  nod: number
  /** 오른손과 왼손이 앞뒤로 흔들리는 폭 */
  swingR: number
  swingL: number
}

/** 오른발이 앞을 디딘 때가 위상 0이다. 한 발로 선 때 가장 높다 */
export function stride(out: Pose, act: Act, s: Stride): void {
  const turn = TAU * act.phase
  // 뒤로 걸으면 엇갈림도 뒤집힌다
  const way = act.dirX
  const side = Math.sin(turn - 0.25)
  const rise = -s.bob * (0.5 + 0.5 * Math.cos(2 * turn - 0.6))
  const drift = s.shift * side
  out[POSE_AT.hips + 1] += rise
  out[POSE_AT.hips + 2] += drift
  out[POSE_AT.hips + 3] -= s.twist * way * Math.cos(turn)
  out[POSE_AT.hips + 5] += s.tilt * side
  out[POSE_AT.chest] += (s.twist + s.counter) * way * Math.cos(turn - 0.45)
  out[POSE_AT.chest + 1] += 0.4 * s.nod * Math.cos(2 * turn - 1.2)
  out[POSE_AT.chest + 2] -= 0.7 * s.tilt * Math.sin(turn - 0.75)
  out[POSE_AT.head] -= 0.8 * s.counter * way * Math.cos(turn - 0.9)
  out[POSE_AT.head + 1] += s.nod * Math.cos(2 * turn - 1.9)
  out[POSE_AT.head + 2] -= 0.5 * s.tilt * Math.sin(turn - 1.3)
  // 손의 자리는 몸이 아니라 땅에서 재므로 골반의 움직임을 함께 준다
  const [right, left] = [
    -s.swingR * way * Math.cos(turn - 0.35),
    s.swingL * way * Math.cos(turn - 0.35),
  ]
  out[POSE_AT.handR] += right
  out[POSE_AT.handL] += left
  out[POSE_AT.handR + 1] += rise + 0.25 * Math.abs(right)
  out[POSE_AT.handL + 1] += rise + 0.25 * Math.abs(left)
  out[POSE_AT.handR + 2] += drift
  out[POSE_AT.handL + 2] += drift
}

/** 두 발의 걸음. `roll`은 발끝으로 미는 각, `sole`은 발목에서 발끝까지(m)다. `lag`은 왼발의 어긋남이다 */
export function tread(out: Pose, act: Act, gait: Gait, roll: number, sole: number, lag = 0.5) {
  rolled(out, act, gait, roll, sole, 0, 0)
  rolled(out, act, gait, roll, sole, lag, 1)
}
function rolled(
  out: Pose,
  act: Act,
  gait: Gait,
  roll: number,
  sole: number,
  shift: number,
  side: 0 | 1,
): void {
  const at = side ? POSE_AT.footL : POSE_AT.footR
  step(out, at, act, shift, gait, ANKLE)
  const u = act.phase + shift - Math.floor(act.phase + shift)
  const t = u < gait.stance ? u / gait.stance : (u - gait.stance) / (1 - gait.stance)
  let toe: number
  if (u < gait.stance) toe = clamp01((t - 0.62) / 0.38) ** 2 - 0.45 * clamp01(1 - t / 0.16)
  else toe = 1 - 1.45 * clamp01(t * 1.25) ** 1.4
  toe *= roll * Math.max(act.dirX, 0)
  out[POSE_AT.toe + side] += toe
  // 발끝이 땅을 파지 않게 그만큼 발목을 든다
  out[at + 1] += sole * Math.sin(Math.max(toe, 0))
}

/** 다리 무리 하나가 제자리에서 옮겨 간 양. 여섯 다리와 네 다리가 나눠 쓴다 */
export function stepBy(out: Pose, at: number, act: Act, shift: number, gait: Gait): void {
  const { along, up } = footAt(act.phase + shift, act.cycle, gait)
  out[at] = along * act.dirX
  out[at + 1] = up
  out[at + 2] = along * act.dirZ
}
