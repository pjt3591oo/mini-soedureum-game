// 자세를 이어 동작을 만드는 도구(04의 12.1절): 단계마다의 열쇠 자세, 골반부터 차례로 늦게 따라오는 몸, 미끄러지지 않는 발.
import type { HeadId, SkillId } from '../../shared/ids.ts'
import type { JobSkillId } from '../../shared/jobs.ts'
import { mixPose, POSE_AT, POSE_SIZE, type Pose, type PoseField } from './skeleton.ts'

/** 한 개체가 지금 하는 일. 프레임마다 고쳐 쓰는 한 벌이다 */
export interface Act {
  /** 뷰의 동작 이름과 틱. 틱은 보간한 값이다 */
  motion: string
  tick: number
  ticks: number
  /** 판정하는 틱. 0이면 `ticks`의 절반으로 본다 */
  hit: number
  /** 판정 앞에서 휘두르는 틱 */
  strike: number
  skill: SkillId | null
  /** 몸이 이어서 하고 있는 고유 스킬(사슬 돌리기, 열두 번 벼림). 동작이 걷기여도 온다 */
  channel: JobSkillId | null
  /** 끼운 메머리. 계열마다 휘두름이 다르다 */
  head: HeadId
  /** 걸음의 위상(바퀴). 움직인 거리로 오른다 */
  phase: number
  /** 한 바퀴에 나아가는 거리(m) */
  cycle: number
  /** 움직이는 빠르기(m/s)와 그 쪽의 단위 벡터(몸의 좌표) */
  speed: number
  dirX: number
  dirZ: number
  /** 서 있을 때의 시계(초). 개체마다 어긋나 있다 */
  clock: number
  /** 보스가 2막에 든 정도 0~1. 천천히 오른다 */
  rage: number
  /** 이번 쓸기는 등 뒤로 한 번 더 이어진다 */
  encore: boolean
  /** 박힌 몸이 보는 쪽에서 잰, 주둥이가 겨눈 쪽(라디안) */
  aim: number
  /** 돌풍을 들이켠 정도 0~1. 바람을 부는 도중에도 온다 */
  gust: number
  /** 규칙이 준 뜬 높이(`aloft01`). 진흙뜀이가 뛰는 정도다 */
  aloft: number
  /** 옛 종지기의 박자: 이번 박자의 박 수(울리지 않으면 0), 이미 울린 박, 다음 박까지 0~1, 마지막에 울린 박의 번호 */
  beats: number
  beat: number
  beat01: number
  lastBeat: number
  /** 모루 서기로 받아친 반동 0~1. 받아친 순간 1이고 곧 준다 */
  parry: number
  /** 매달린 몸의 위 끝이 매단 자리로 기운 양(1 m마다 m)과, 움직이는 쪽으로 끌리는 정도 0~1. 몸의 좌표다 */
  leanX: number
  leanZ: number
  swayX: number
  swayZ: number
  /** 종 안으로 끌려 들어간 정도 0~1과, 종의 가운데가 있는 쪽(몸의 좌표, 길이 1) */
  hoist: number
  inX: number
  inZ: number
  /** 골반과 발끝이 가는 쪽으로 돌아간 각(라디안). 뒷걸음이면 뒤를 등진 채 돈다 */
  lead: number
  /** 뒤로 가고 있다 */
  isBack: boolean
  /** 제자리에서 돌 때 발이 아직 남아 있는 각과, 고쳐 딛는 걸음의 진행 0~1(0이면 딛고 있다) */
  plant: number
  shuffle: number
}

export const createAct = (motion = 'idle', tick = 0, ticks = 0): Act => ({
  motion,
  tick,
  ticks,
  hit: 0,
  strike: 0,
  skill: null,
  channel: null,
  head: 'head.pick',
  phase: 0,
  cycle: 1,
  speed: 0,
  dirX: 1,
  dirZ: 0,
  clock: 0,
  rage: 0,
  encore: false,
  aim: 0,
  gust: 0,
  aloft: 0,
  beats: 0,
  beat: 0,
  beat01: 0,
  lastBeat: 0,
  parry: 0,
  leanX: 0,
  leanZ: 0,
  swayX: 0,
  swayZ: 0,
  hoist: 0,
  inX: 0,
  inZ: 0,
  lead: 0,
  isBack: false,
  plant: 0,
  shuffle: 0,
})

export const TAU = 2 * Math.PI
/** 발바닥에서 발목까지 */
export const ANKLE = 0.09
export const clamp01 = (t: number) => Math.min(Math.max(t, 0), 1)
export const smooth = (t: number) => t * t * (3 - 2 * t)

/** in: 끝에서 가장 빠르다(내려치기). out: 처음에 가장 빠르다(멈춤). soft: 양끝이 느리다 */
const EASE = {
  in: (t: number) => t ** 2.4,
  out: (t: number) => 1 - (1 - t) ** 2.2,
  soft: smooth,
  even: (t: number) => t,
} as const

export interface Key {
  /** 단계의 시각. 0~1 준비, 1~2 타격, 2~3 회수다 */
  at: number
  pose: Pose
  /** 앞의 자세에서 여기까지 가는 결 */
  ease: keyof typeof EASE
}

/**
 * 몸의 차례. 골반이 먼저 돌고 가슴, 머리, 팔, 망치가 뒤따른다. 한 단마다 1틱 남짓(20 ms)씩, 끝에서 끝까지 60 ms다.
 * 손에 든 것이 판정 틱에 제자리에 오도록 망치를 0으로 두고 나머지를 앞세운다.
 */
const ORDER: readonly (readonly [fields: readonly PoseField[], lead: number])[] = [
  [['hips', 'footR', 'footL', 'toe', 'tumble'], 3.4],
  [['spine'], 2.6],
  [['chest'], 1.8],
  [['head'], 1.2],
  [['handR', 'handL', 'elbowR', 'elbowL'], 0.5],
  [['tool', 'chain'], 0],
  [['drape', 'hang'], -2.5],
]
const LENGTH: Record<PoseField, number> = {
  hips: 6,
  spine: 3,
  chest: 3,
  head: 3,
  handR: 3,
  handL: 3,
  elbowR: 3,
  elbowL: 3,
  footR: 4,
  footL: 4,
  toe: 2,
  tool: 6,
  drape: 2,
  hang: 2,
  tumble: 3,
  chain: 5,
}
const GROUPS = ORDER.map(([fields, lead]) => ({
  lead,
  spans: fields.map((field) => [POSE_AT[field], POSE_AT[field] + LENGTH[field]] as const),
}))
const FEET = [POSE_AT.footR, POSE_AT.footL]

/** 같은 쪽을 가리키는 각 가운데 `to`에 가장 가까운 것 */
const nearTurn = (angle: number, to: number) => angle + TAU * Math.round((to - angle) / TAU)

/**
 * 종메의 각을 `target`에서 가장 짧게 이어지는 꼴로 고쳐 쓴다. (yaw, pitch, 돌림)과 (yaw+π, −pitch, 돌림+π)는 같은 방향이라,
 * 그대로 섞으면 어깨에서 등 뒤로 가는 데 한 바퀴를 돈다.
 */
export function alignTool(from: Pose, target: Pose, isFree: boolean): void {
  const o = POSE_AT.tool + 3
  const [yaw, pitch, spin] = [from[o], from[o + 1], from[o + 2]]
  const [toYaw, toPitch, toSpin] = [target[o], target[o + 1], target[o + 2]]
  const plain = nearTurn(yaw, toYaw)
  const flipped = nearTurn(yaw + Math.PI, toYaw)
  const reach = (y: number, p: number) =>
    Math.abs(y - toYaw) * Math.max(Math.abs(Math.sin(p)), Math.abs(Math.sin(toPitch))) +
    Math.abs(p - toPitch)
  if (!isFree && reach(flipped, -pitch) < reach(plain, pitch)) {
    from[o] = flipped
    from[o + 1] = -pitch
    from[o + 2] = nearTurn(spin + Math.PI, toSpin)
    return
  }
  from[o] = plain
  from[o + 2] = nearTurn(spin, toSpin)
}

/** 추가 도는 쪽을 되감지 않게 `target`에서 가장 가까운 바퀴로 고쳐 쓴다 */
export function alignChain(from: Pose, target: Pose): void {
  from[POSE_AT.chain] = nearTurn(from[POSE_AT.chain], target[POSE_AT.chain])
}

export interface Track {
  /** 구간마다 다듬은 첫 자세와 끝 자세 */
  readonly legs: readonly { from: number; to: number; start: Pose; end: Pose; ease: Key['ease'] }[]
}

export function track(keys: readonly Key[], isFree = false): Track {
  return {
    legs: keys.slice(1).map((key, i) => {
      const start = keys[i].pose.slice()
      alignTool(start, key.pose, isFree)
      return { from: keys[i].at, to: key.at, start, end: key.pose, ease: key.ease }
    }),
  }
}

/** 세 단계의 길이(틱) */
export interface Stages {
  windup: number
  strike: number
  recover: number
}

function stageTime(tick: number, { windup, strike, recover }: Stages): number {
  if (tick <= 0) return 0
  if (tick < windup) return tick / windup
  if (tick < windup + strike) return 1 + (tick - windup) / strike
  return Math.min(2 + (tick - windup - strike) / Math.max(recover, 1), 3)
}

/** `tick`의 자세를 쓴다. `delay`는 몸이 늦게 따라오는 정도로, 무거운 몸일수록 크다 */
export function sampleTrack(
  { legs }: Track,
  tick: number,
  stages: Stages,
  delay: number,
  out: Pose,
  /** 손이 몸통을 감싸는 호로 간다. 네 직업이 쓴다 */
  arcs = false,
): void {
  for (const { lead, spans } of GROUPS) {
    const time = stageTime(tick + lead * delay, stages)
    let at = 0
    while (at + 1 < legs.length && time >= legs[at].to) at += 1
    const { from, to, start, end, ease } = legs[at]
    const t = clamp01((time - from) / (to - from))
    const k = EASE[ease](t)
    for (const [first, last] of spans) {
      for (let i = first; i < last; i++) out[i] = start[i] + (end[i] - start[i]) * k
      if (arcs && (first === POSE_AT.handR || first === POSE_AT.handL)) {
        sweepHand(first, start, end, k, out)
      }
    }
    if (lead !== GROUPS[0].lead) continue
    // 옮겨 딛는 발은 들었다 놓는다
    for (const foot of FEET) {
      const away = Math.hypot(end[foot] - start[foot], end[foot + 2] - start[foot + 2])
      out[foot + 1] += Math.min(0.35 * away, 0.13) * Math.sin(Math.PI * k)
    }
  }
}

/** 손을 몸통 둘레의 호로 옮긴다. 곧게 가면 팔이 가슴을 뚫고 접혔다 펴진다 */
function sweepHand(at: number, start: Pose, end: Pose, k: number, out: Pose): void {
  const [cx0, cx1] = [start[POSE_AT.hips], end[POSE_AT.hips]]
  const [x0, z0, x1, z1] = [start[at] - cx0, start[at + 2], end[at] - cx1, end[at + 2]]
  const [r0, r1] = [Math.hypot(x0, z0), Math.hypot(x1, z1)]
  const from = Math.atan2(z0, x0)
  const turn = nearTurn(Math.atan2(z1, x1), from) - from
  // 몸 곁의 짧은 움직임과, 어느 쪽으로 돌지 모르는 반 바퀴는 곧게 간다
  const near = clamp01((Math.min(r0, r1) - 0.12) / 0.15)
  const weight = near * clamp01((2.7 - Math.abs(turn)) / 0.5)
  if (weight === 0) return
  const angle = from + turn * k
  const r = r0 + (r1 - r0) * k
  const x = cx0 + (cx1 - cx0) * k + r * Math.cos(angle)
  out[at] += (x - out[at]) * weight
  out[at + 2] += (r * Math.sin(angle) - out[at + 2]) * weight
}

export interface Gait {
  /** 바닥을 디디고 있는 비율 */
  stance: number
  /** 발을 드는 높이(m) */
  lift: number
  /** 왼발이 들리는 비율. 끄는 다리는 작다 */
  drag: number
  /** 디딤의 가운데가 골반보다 앞선 거리(m) */
  mid: number
}

/** 발 하나의 자리. 디딘 동안은 몸이 나아간 만큼 똑바로 뒤로 가므로 땅에서 움직이지 않는다 */
export function footAt(phase: number, cycle: number, { stance, lift, mid }: Gait) {
  const u = phase - Math.floor(phase)
  const reach = cycle * stance
  if (u < stance) {
    const t = u / stance
    // 디딤의 끝에서 뒤꿈치가 먼저 들린다
    return { along: mid + reach * (0.5 - t), up: 0.09 * lift * clamp01((t - 0.75) / 0.25) }
  }
  const t = (u - stance) / (1 - stance)
  return {
    along: mid + reach * (smooth(t) - 0.5),
    up: lift * Math.max(Math.sin(Math.PI * t), 0.09 * (1 - t)),
  }
}

/** `at`의 발(또는 앞발)을 걸음으로 바꾼다. `weight`가 1보다 작으면 자세의 발과 섞는다 */
export function step(
  out: Pose,
  at: number,
  act: Act,
  shift: number,
  gait: Gait,
  ground: number,
  weight = 1,
): void {
  const { along, up } = footAt(act.phase + shift, act.cycle, gait)
  const x = along * act.dirX
  const y = ground + up
  out[at] += (x - out[at]) * weight
  out[at + 1] += (y - out[at + 1]) * weight
  // 옆걸음에서 두 발이 엇갈리지 않게 옆 폭은 자세의 것에 더한다
  out[at + 2] += along * act.dirZ * weight
}

/** 때리거나 마시며 걷는 다리. 빠를수록 자세의 발보다 걸음이 이긴다 */
export function walkOver(out: Pose, act: Act, gait: Gait): void {
  const weight = clamp01((act.speed - 0.4) / 1.2)
  if (weight === 0) return
  step(out, POSE_AT.footR, act, 0, gait, ANKLE, weight)
  step(out, POSE_AT.footL, act, 0.5, { ...gait, lift: gait.lift * gait.drag }, ANKLE, weight)
}

/** 서 있는 몸의 두 움직임. 주기가 서로 달라 되풀이가 눈에 띄지 않는다 */
export const breath = (clock: number, seconds: number) => Math.sin((TAU * clock) / seconds)

export { mixPose, POSE_AT, POSE_SIZE, type Pose }
