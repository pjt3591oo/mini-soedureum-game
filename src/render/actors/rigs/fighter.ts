// 네 직업이 함께 쓰는 동작의 틀(04의 12.2절). 직업마다의 자세 한 벌(`Kit`)을 받아 `Visual.pose`를 만든다.
import type { HeadId, SkillId } from '../../../shared/ids.ts'
import {
  type Act,
  ANKLE,
  alignTool,
  breath,
  clamp01,
  type Gait,
  sampleTrack,
  smooth,
  step,
  TAU,
  type Track,
  track,
  walkOver,
} from '../motion.ts'
import { mixPose, POSE_AT, POSE_SIZE, type Pose } from '../skeleton.ts'

export type Lights = Record<'light1' | 'light2' | 'light3', Track>

export interface Kit {
  idle: Pose
  run: Pose
  /** 달릴 때 왼팔과 오른팔이 앞뒤로 젓는 폭(m) */
  swing: readonly [left: number, right: number]
  lights: Readonly<Record<HeadId, Lights>>
  /** 다 모은 자세 */
  charge: Pose
  heavy: Track
  quench: Track
  skills: Readonly<Partial<Record<SkillId, Track>>>
  /** 표에 없는 스킬 */
  other: Track
  roll: Track
  flask: Track
  stagger: Track
  death: Track
  /** 모루 서기로 받아친 순간 */
  parry: Pose
  toolFree?: boolean
  /** 자세를 다 만든 뒤에 고친다. 두 손으로 쥔 무기나 돌고 있는 사슬이 쓴다 */
  finish?(act: Act, out: Pose): void
}

/** 준비, 타격, 끝, 쉼을 잇는 동작을 만드는 함수. `idle`에서 시작한다 */
export const strikesFrom =
  (idle: Pose, isFree = false) =>
  (load: Pose, hit: Pose, end: Pose, rest: Pose): Track =>
    track(
      [
        { at: 0, pose: idle, ease: 'even' },
        { at: 1, pose: load, ease: 'out' },
        { at: 2, pose: hit, ease: 'in' },
        { at: 2.4, pose: end, ease: 'out' },
        { at: 3, pose: rest, ease: 'soft' },
      ],
      isFree,
    )

const QUENCH_STAGES = { windup: 11, strike: 5, recover: 29 }
const ROLL_STAGES = { windup: 4, strike: 8, recover: 5 }
const DEATH_STAGES = { windup: 20, strike: 16, recover: 40 }
export const RUN_GAIT: Gait = { stance: 0.3, lift: 0.3, drag: 1, mid: 0.02 }
/** 때리거나 마시며 걷는 걸음. 디딤이 길고 낮다 */
export const WALK_GAIT: Gait = { stance: 0.5, lift: 0.12, drag: 1, mid: 0 }
/** 뛰어 내리치기에서 몸이 뜨는 높이(m)와, 지나가는 스킬에서 몸이 나는 높이 */
const LEAP = 1.7
const DASH = 0.22

const stages = { windup: 1, strike: 1, recover: 1 }
/** 휘두름의 세 구간. 판정 틱이 타격의 끝이다 */
export function swingStages(act: Act): typeof stages {
  const hit = act.hit > 0 ? act.hit : Math.max(Math.round(act.ticks / 2), 2)
  stages.strike = Math.min(act.strike > 0 ? act.strike : Math.round((hit * 5) / 12), hit - 1)
  stages.windup = hit - stages.strike
  stages.recover = Math.max(act.ticks - hit, 1)
  return stages
}

const HEIGHTS = [
  POSE_AT.hips + 1,
  POSE_AT.handR + 1,
  POSE_AT.handL + 1,
  POSE_AT.footR + 1,
  POSE_AT.footL + 1,
]
/** 온몸을 통째로 띄운다 */
export function liftBody(out: Pose, height: number): void {
  for (const at of HEIGHTS) out[at] += height
}

function run(kit: Kit, act: Act, out: Pose): void {
  out.set(kit.run)
  const turn = act.phase * TAU
  // 디딤의 가운데(위상 0.15)에서 가장 낮고, 두 발이 뜬 때 가장 높다
  out[POSE_AT.hips + 1] -= 0.035 * Math.cos(2 * (turn - 0.15 * TAU))
  out[POSE_AT.hips + 3] -= 0.16 * Math.cos(turn)
  out[POSE_AT.hips + 5] += 0.05 * Math.sin(turn)
  // 어깨는 골반과 엇갈려, 한 박자 늦게 돈다
  const late = turn - 0.5
  out[POSE_AT.chest] += 0.34 * Math.cos(late)
  out[POSE_AT.chest + 1] += 0.04 * Math.cos(2 * late)
  out[POSE_AT.head] -= 0.16 * Math.cos(late - 0.3)
  out[POSE_AT.handL] += kit.swing[0] * Math.cos(late)
  out[POSE_AT.handL + 1] += 0.33 * kit.swing[0] * Math.abs(Math.cos(late))
  out[POSE_AT.handR] -= kit.swing[1] * Math.cos(late)
  // 어깨에 얹은 메는 몸보다 늦게 튄다
  if (!kit.toolFree) out[POSE_AT.tool + 4] -= 0.09 * Math.cos(2 * turn - 1.6)
  step(out, POSE_AT.footR, act, 0, RUN_GAIT, ANKLE)
  step(out, POSE_AT.footL, act, 0.5, RUN_GAIT, ANKLE)
}

function idle(kit: Kit, act: Act, out: Pose): void {
  out.set(kit.idle)
  // 숨(3.1초)과 무게를 옮기는 흔들림(5.3초)
  const inhale = breath(act.clock, 3.1)
  const sway = breath(act.clock, 5.3)
  out[POSE_AT.chest + 1] -= 0.028 * inhale
  out[POSE_AT.handR + 1] += 0.014 * breath(act.clock - 0.12, 3.1)
  out[POSE_AT.handL + 1] += 0.01 * inhale
  out[POSE_AT.head + 1] += 0.02 * breath(act.clock - 0.25, 3.1)
  out[POSE_AT.hips + 2] += 0.018 * sway
  out[POSE_AT.hips + 5] += 0.02 * sway
  out[POSE_AT.chest + 2] -= 0.02 * breath(act.clock - 0.2, 5.3)
  out[POSE_AT.head] += 0.09 * breath(act.clock, 7.7)
}

const parried: Pose = new Float32Array(POSE_SIZE)
/** 받아친 반동. 처음 셋째까지는 다 내밀려 있다가 돌아온다. 뛰는 다리는 걸음이 이긴다 */
function recoil(kit: Kit, act: Act, out: Pose): void {
  if (act.parry <= 0) return
  parried.set(out)
  alignTool(parried, kit.parry, kit.toolFree ?? false)
  mixPose(parried, kit.parry, smooth(clamp01(act.parry * 1.5)), out)
  walkOver(out, act, WALK_GAIT)
}

/** 몸이 지금 하고 있는 고유 스킬. 걸으며 이어 가는 것은 `channel`로 온다 */
export const castOf = (act: Act): string | null =>
  act.channel ?? (act.motion === 'skill' ? act.skill : null)

export function poseOf(kit: Kit): (act: Act, out: Pose) => void {
  const move = (act: Act, out: Pose): void => {
    const { motion, tick, ticks } = act
    switch (motion) {
      case 'run':
        run(kit, act, out)
        recoil(kit, act, out)
        return
      case 'light1':
      case 'light2':
      case 'light3':
        sampleTrack(kit.lights[act.head][motion], tick, swingStages(act), 1, out)
        walkOver(out, act, WALK_GAIT)
        return
      case 'charge': {
        // 다 모은 뒤에는 팔이 떨린다
        mixPose(kit.idle, kit.charge, smooth(clamp01(tick / Math.max(ticks * 0.6, 1))), out)
        const full = clamp01((tick - ticks) / 6 + 1) * clamp01(tick - ticks + 1)
        out[POSE_AT.handR + 1] += 0.008 * full * Math.sin(tick * 2.1)
        out[POSE_AT.handL] += 0.006 * full * Math.sin(tick * 2.7)
        walkOver(out, act, WALK_GAIT)
        return
      }
      case 'heavy': {
        const { recover } = swingStages(act)
        const hit = act.hit > 0 ? act.hit : 6
        stages.windup = 0.001
        stages.strike = hit
        stages.recover = act.hit > 0 ? recover : Math.max(ticks - hit, 1)
        sampleTrack(kit.heavy, tick, stages, 1, out)
        return
      }
      case 'quench':
        sampleTrack(kit.quench, tick, QUENCH_STAGES, 1, out)
        return
      case 'skill': {
        const { windup } = swingStages(act)
        sampleTrack((act.skill && kit.skills[act.skill]) || kit.other, tick, stages, 1, out)
        const flight = clamp01((tick - 0.6 * windup) / Math.max(act.hit - 0.6 * windup, 1))
        if (act.skill === 'skill.leapSlam') liftBody(out, LEAP * 4 * flight * (1 - flight))
        if (act.skill === 'skill.edgeDash') liftBody(out, DASH * Math.sin(Math.PI * flight))
        // 달리는 동안에는 발이 땅을 딛는다
        if (act.skill === 'skill.hammerRush' && tick > windup && tick <= act.hit) {
          step(out, POSE_AT.footR, act, 0, RUN_GAIT, ANKLE)
          step(out, POSE_AT.footL, act, 0.5, RUN_GAIT, ANKLE)
        }
        // 버티는 동안 두 팔이 잘게 떤다
        if (act.skill === 'skill.anvilStance' && tick > windup && tick < act.hit) {
          out[POSE_AT.handL + 1] += 0.007 * Math.sin(tick * 2.3)
          out[POSE_AT.handR + 1] += 0.007 * Math.sin(tick * 1.9)
          if (!kit.toolFree) out[POSE_AT.tool + 4] += 0.012 * Math.sin(tick * 1.9)
        }
        if (act.speed > 0.4 && act.skill === 'skill.chainWhirl') walkOver(out, act, WALK_GAIT)
        return
      }
      case 'roll': {
        sampleTrack(kit.roll, tick, ROLL_STAGES, 0, out)
        // 오른어깨부터 닿아 한 바퀴 돈다. 옮겨 가는 15틱 안에 끝난다
        const t = clamp01((tick - 0.5) / 14)
        const turn = 0.25 * t + 0.75 * smooth(t)
        out[POSE_AT.tumble] = turn >= 1 ? 0 : TAU * turn
        out[POSE_AT.tumble + 1] = 0.44
        out[POSE_AT.tumble + 2] = 0.42 * Math.sin(Math.PI * t)
        return
      }
      case 'flask':
        stages.windup = 6
        stages.strike = 8
        stages.recover = Math.max(ticks - 14, 1)
        sampleTrack(kit.flask, tick, stages, 1, out)
        walkOver(out, act, act.speed > 3.5 ? RUN_GAIT : WALK_GAIT)
        return
      case 'stagger':
        stages.windup = ticks / 3
        stages.strike = ticks / 3
        stages.recover = Math.max(ticks / 3, 1)
        sampleTrack(kit.stagger, tick, stages, 1, out)
        return
      case 'dead':
        sampleTrack(kit.death, tick, DEATH_STAGES, 1.4, out)
        return
      default:
        idle(kit, act, out)
        recoil(kit, act, out)
    }
  }
  return (act, out) => {
    move(act, out)
    kit.finish?.(act, out)
  }
}
