// 직업 고르기의 자세: 어둠 속에서 쉬는 자세, 불빛 앞에 나선 자세, 한 번씩 보이는 직업의 동작.
// 동작은 게임의 것(actors/rigs)을 그대로 돌리고, 사슬꾼의 추만 이 장면에 맞게 몸 가까이 돌린다.
import type { JobId } from '../../shared/jobs.ts'
import {
  type Act,
  ANKLE,
  alignChain,
  alignTool,
  breath,
  clamp01,
  createAct,
  mixPose,
  POSE_AT,
  POSE_SIZE,
  type Pose,
  smooth,
  TAU,
} from '../actors/motion.ts'
import { WALK_GAIT, walkLegs } from '../actors/rigs/fighter.ts'
import { bodyOf, type Visual } from '../actors/rigs.ts'
import type { PoseField } from '../actors/skeleton.ts'

export const STAGE_HEAD = 'head.broad'

type Change = Partial<Record<PoseField, readonly number[]>>
const REST: Readonly<Record<JobId, Change>> = {
  // 메머리를 바닥에 세우고 자루 끝에 두 손을 포갰다
  'job.quencher': {
    hips: [-0.02, 0.86, 0, 0, 0.03, 0],
    spine: [0, 0.05, 0],
    chest: [0, 0.07, 0],
    head: [0, 0.16, 0],
    handR: [0.36, 1.05, 0.05],
    elbowR: [-0.5, -0.3, 1],
    handL: [0.35, 1.14, -0.05],
    elbowL: [-0.5, -0.3, -1],
    footR: [0, ANKLE, 0.2, 0.4],
    footL: [0.02, ANKLE, -0.2, -0.4],
    toe: [0, 0],
    tool: [0, 0, 0, 0, Math.PI - 0.06, 0],
  },
  // 불대를 지팡이처럼 세워 쥐었다
  'job.bellows': {
    hips: [-0.02, 0.88, 0, 0, 0.02, 0.02],
    chest: [0.05, 0.05, 0],
    head: [-0.1, 0.12, 0],
    handR: [0.26, 0.86, 0.26],
    elbowR: [-0.8, -0.3, 0.8],
    handL: [0.27, 1.24, 0.16],
    elbowL: [-0.3, -0.8, -0.7],
    tool: [0, 0, 0, 0, 0.05, 0],
  },
  'job.chain': { head: [-0.1, 0.14, 0], chest: [0.02, 0.09, 0] },
  // 두 날을 가슴 앞에 엇걸었다
  'job.edge': {
    hips: [-0.02, 0.82, 0, 0.1, 0.06, 0],
    spine: [0, 0.08, 0],
    chest: [0, 0.08, 0],
    head: [-0.1, 0.1, 0],
    handR: [0.3, 1.02, -0.1],
    elbowR: [-0.4, -0.6, 1],
    handL: [0.34, 1.1, 0.1],
    elbowL: [-0.4, -0.6, -1],
    footR: [-0.14, ANKLE, 0.17, 0.5],
    footL: [0.14, ANKLE, -0.15, -0.2],
    toe: [0, 0],
    tool: [0.1, 0.75, 0.66, 0.1, 0.75, -0.66],
    drape: [0.08, 0],
  },
}
/** 앞에 나선 자세. 게임에서 서 있는 자세에서 적은 것만 바꾼다 */
const READY: Readonly<Record<JobId, Change>> = {
  'job.quencher': { head: [-0.12, -0.02, 0] },
  'job.bellows': { tool: [0, 0, 0, -0.5, 0.95, 0] },
  'job.chain': {
    handR: [0.24, 1.3, 0.5],
    head: [-0.14, -0.04, 0],
    tool: [0, 0, 0, 0.4, 1.9, 0],
    chain: [0.75, 0.62, 0.46, 0, 0],
  },
  'job.edge': { head: [-0.36, -0.14, 0] },
}

/** 한 번 보이는 동작. 틱은 게임의 60분의 1초다 */
interface Beat {
  motion: string
  ticks: number
  hit: number
  strike: number
}
const beat = (motion: string, ticks: number, hit: number, strike: number): Beat => ({
  ...{ motion, ticks, hit, strike },
})
const SHOWN: Readonly<Record<JobId, readonly Beat[]>> = {
  'job.quencher': [beat('light1', 44, 20, 8), beat('light3', 74, 32, 9)],
  'job.bellows': [beat('light3', 96, 46, 24)],
  'job.chain': [beat('whirl', 190, 128, 10)],
  'job.edge': [beat('light1', 26, 12, 5), beat('light2', 26, 12, 5), beat('light3', 52, 20, 8)],
}
const LONG = Object.fromEntries(
  Object.entries(SHOWN).map(([job, beats]) => [job, beats.reduce((sum, b) => sum + b.ticks, 0)]),
) as Record<JobId, number>
/** 게임보다 조금 느리게 보인다 */
const PACE = 60 * 0.82
/** 나선 뒤 첫 동작까지, 그리고 다음 동작까지의 초 */
const FIRST = 0.7
const EVERY = 6.5
/** 동작에 들고 날 때 섞는 초 */
const BLEND = 0.22

const field = (pose: Pose, change: Change) => {
  for (const [name, values] of Object.entries(change) as [PoseField, readonly number[]][])
    pose.set(values, POSE_AT[name])
}

export interface Stance {
  readonly visual: Visual
  readonly pose: Pose
  /** 지금 때리는 정도 0~1. 불티와 불길이 읽는다 */
  readonly strike: number
  /** 판정이 막 지난 프레임이다 */
  readonly landed: boolean
  /**
   * `out01`은 앞으로 나선 정도, (`dirX`, `dirZ`)는 걷는 쪽(몸의 좌표), `speed`는 m/s다.
   */
  update(seconds: number, out01: number, dirX: number, dirZ: number, speed: number): void
  /** 고른 순간. 동작을 처음부터 다시 센다 */
  reset(): void
}

export function createStance(job: JobId, seed: number, calm: boolean): Stance {
  const visual = bodyOf(job, STAGE_HEAD)
  const act: Act = createAct()
  act.head = STAGE_HEAD
  act.cycle = 1.05
  const pose: Pose = new Float32Array(POSE_SIZE)
  const from: Pose = new Float32Array(POSE_SIZE)
  const show: Pose = new Float32Array(POSE_SIZE)
  let clock = seed * 7.3
  let waited = 0
  let strike = 0
  let landed = false

  const sway = (out: Pose) => {
    const inhale = breath(clock, 3.6)
    out[POSE_AT.chest + 1] -= 0.02 * inhale
    out[POSE_AT.head + 1] += 0.015 * breath(clock - 0.3, 3.6)
    out[POSE_AT.hips + 2] += 0.01 * breath(clock, 6.1)
    out[POSE_AT.drape] += 0.05 * breath(clock, 4.3)
    out[POSE_AT.drape + 1] += 0.04 * breath(clock, 5.7)
    out[POSE_AT.chain] += 0.07 * breath(clock, 2.9)
  }
  /** 직업의 동작에서 `ticks`틱째의 자세 */
  const perform = (ticks: number, out: Pose): number => {
    let left = ticks
    for (const one of SHOWN[job]) {
      if (left >= one.ticks && one !== SHOWN[job][SHOWN[job].length - 1]) {
        left -= one.ticks
        continue
      }
      const start = one.hit - one.strike
      strike = clamp01((left - start + 3) / 5) * clamp01((one.hit + 9 - left) / 9)
      if (one.motion === 'whirl') {
        whirl(clamp01(left / one.ticks), out)
        return one.hit
      }
      act.motion = one.motion
      act.tick = Math.min(left, one.ticks)
      act.ticks = one.ticks
      act.hit = one.hit
      act.strike = one.strike
      act.speed = 0
      visual.pose(act, out)
      return one.hit
    }
    return 0
  }
  /** 추를 머리 위로 두 바퀴 돌려 앞의 바닥에 내려친다 */
  const whirl = (t: number, out: Pose) => {
    out.set(from)
    const rise = smooth(clamp01(t / 0.16))
    const fall = smooth(clamp01((t - 0.6) / 0.08))
    const back = smooth(clamp01((t - 0.78) / 0.22))
    const high = rise * (1 - back)
    const turn = smooth(clamp01((t - 0.04) / 0.6)) * 2.75 * TAU
    const mix = (at: number, up: number, down: number) => {
      const goal = up + (down - up) * fall
      out[at] += (goal - out[at]) * high
    }
    mix(POSE_AT.handR, 0.12, 0.5)
    mix(POSE_AT.handR + 1, 1.86, 0.98)
    mix(POSE_AT.handR + 2, 0.34, 0.2)
    mix(POSE_AT.hips + 1, 0.86, 0.68)
    mix(POSE_AT.hips + 4, -0.06, 0.34)
    mix(POSE_AT.spine + 1, -0.04, 0.2)
    mix(POSE_AT.head + 1, -0.16, -0.34)
    mix(POSE_AT.tool + 4, 0.5, 1.7)
    out[POSE_AT.chain] = from[POSE_AT.chain] * (1 - high) + high * (1 - fall) * 0.1 + turn
    // 끝나면 같은 쪽을 본다. 바퀴 수가 정수가 아니라 앞(0)에 내려앉는다
    if (t > 0.6) {
      const settled = 3 * TAU - 0.05
      const last = 2.75 * TAU
      const now = last + (settled - last) * fall
      out[POSE_AT.chain] = now + (3 * TAU + from[POSE_AT.chain] - now) * back
    }
    mix(POSE_AT.chain + 1, 0.95, 1.25)
    mix(POSE_AT.chain + 2, 2.02, 0.14)
    mix(POSE_AT.chain + 3, 0.3, 0)
    mix(POSE_AT.chain + 4, 0, 0.05)
  }

  return {
    visual,
    pose,
    get strike() {
      return strike
    },
    get landed() {
      return landed
    },
    reset() {
      waited = 0
    },
    update(seconds, out01, dirX, dirZ, speed) {
      clock += seconds
      act.motion = 'idle'
      act.clock = clock
      act.parry = 0
      act.speed = 0
      strike = 0
      landed = false
      visual.pose(act, pose)
      from.set(pose)
      field(from, REST[job])
      sway(from)
      field(pose, READY[job])
      sway(pose)
      if (job === 'job.bellows') holdPipe(pose)
      alignTool(from, pose, visual.frame.toolFree)
      alignChain(from, pose)
      mixPose(from, pose, smooth(clamp01(out01)), pose)

      if (out01 > 0.6 && !calm) {
        const was = waited
        waited += seconds
        const lap = waited < FIRST ? -1 : (waited - FIRST) % EVERY
        const long = LONG[job] / PACE
        if (lap >= 0 && lap < long) {
          from.set(pose)
          const hit = perform(lap * PACE, show)
          const before = (was - FIRST) % EVERY
          landed = hit > 0 && passes(job, before * PACE, lap * PACE)
          const t = smooth(clamp01(lap / BLEND)) * smooth(clamp01((long - lap) / BLEND))
          alignTool(from, show, visual.frame.toolFree)
          if (job !== 'job.chain') alignChain(from, show)
          mixPose(from, show, job === 'job.chain' ? 1 : t, pose)
        }
      }
      act.speed = speed
      act.dirX = dirX
      act.dirZ = dirZ
      act.phase += (speed * seconds) / act.cycle
      walkLegs(pose, act, WALK_GAIT)
    },
  }
}

/** 두 때 사이에 판정 틱이 있는가 */
function passes(job: JobId, before: number, now: number): boolean {
  let start = 0
  for (const { ticks, hit } of SHOWN[job]) {
    if (before < start + hit && now >= start + hit) return true
    start += ticks
  }
  return false
}

/** 왼손을 불대 위에 놓는다. rigs/stoker.ts의 `hold`와 같은 식이다 */
function holdPipe(out: Pose): void {
  const APART = 0.46
  const [yaw, pitch] = [out[POSE_AT.tool + 3], out[POSE_AT.tool + 4]]
  const side = Math.sin(pitch)
  out[POSE_AT.handL] = out[POSE_AT.handR] + APART * side * Math.cos(yaw)
  out[POSE_AT.handL + 1] = out[POSE_AT.handR + 1] + APART * Math.cos(pitch)
  out[POSE_AT.handL + 2] = out[POSE_AT.handR + 2] + APART * side * Math.sin(yaw) - 0.03
}
