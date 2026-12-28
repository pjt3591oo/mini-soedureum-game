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
  TAU,
  type Track,
  track,
} from '../motion.ts'
import { mixPose, POSE_AT, POSE_SIZE, type Pose } from '../skeleton.ts'

export type Lights = Record<'light1' | 'light2' | 'light3', Track>

export interface Kit {
  /** 골반의 가운데에서 다리까지(m) */
  hipHalf: number
  /** 두 손으로 쥐는 긴 자루다 */
  twoHands?: boolean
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

/** 발목에서 앞꿈치까지(m). 뒤꿈치가 들리면 발목이 이만큼의 호로 오른다 */
const BALL = 0.15
const LEGS = [
  { at: POSE_AT.footR, toe: POSE_AT.toe, shift: 0, sign: 1 },
  { at: POSE_AT.footL, toe: POSE_AT.toe + 1, shift: 0.5, sign: -1 },
] as const
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** 발의 숙임. 뒤꿈치로 딛고, 발바닥으로 구르고, 발끝으로 밀고, 다시 발끝을 든다 */
function toeOf(u: number, stance: number): number {
  if (u < stance) {
    const t = u / stance
    return t < 0.2 ? -0.26 * (1 - t / 0.2) : 0.78 * smooth(clamp01((t - 0.5) / 0.5))
  }
  const t = (u - stance) / (1 - stance)
  return t < 0.25
    ? 0.78 + 0.3 * smooth(t / 0.25)
    : mix(1.08, -0.26, smooth(clamp01((t - 0.25) / 0.65)))
}

/** 두 발을 걸음으로 바꾼다. 디딘 동안은 땅에서 움직이지 않는다. `weight`가 1보다 작으면 자세의 발과 섞는다 */
export function stride(out: Pose, act: Act, gait: Gait, weight = 1, width = 0): void {
  if (weight <= 0) return
  const { stance, lift, mid } = gait
  const [cos, sin] = [Math.cos(act.lead), Math.sin(act.lead)]
  for (const { at, toe, shift, sign } of LEGS) {
    const phase = act.phase + shift
    const u = phase - Math.floor(phase)
    const reach = act.cycle * stance
    const roll = toeOf(u, stance) * (act.isBack ? 0.35 : 1)
    let along = mid + reach * (0.5 - u / stance)
    let up = BALL * Math.sin(Math.max(roll, 0))
    if (u >= stance) {
      const t = (u - stance) / (1 - stance)
      along = mid + reach * (smooth(t) - 0.5)
      // 뒤로 차올린 발이 앞으로 나오며 낮아진다
      up = up * Math.max(1 - 2 * t, 0) + lift * Math.sin(Math.PI * t ** 0.75)
    }
    const wide = width || Math.abs(out[at + 2])
    const x = along * act.dirX - (width ? sign * wide * sin : 0)
    const z = along * act.dirZ + (width ? sign * wide * cos : sign * wide)
    out[at] = mix(out[at], x, weight)
    out[at + 1] = mix(out[at + 1], ANKLE + up, weight)
    out[at + 2] = mix(out[at + 2], z, weight)
    out[at + 3] = mix(out[at + 3], act.lead + 0.1 * sign, weight)
    out[toe] = mix(out[toe], roll, weight)
  }
}

const walkShare = (act: Act) => clamp01((act.speed - 0.4) / 1.2)
/** 때리거나 마시며 걷는 다리. 빠를수록 자세의 발보다 걸음이 이긴다 */
export function walkLegs(out: Pose, act: Act, gait: Gait): void {
  const weight = walkShare(act)
  if (weight === 0) return
  stride(out, act, gait, weight)
  const turn = act.phase * TAU
  const twist = 0.35 * act.lead * weight
  out[POSE_AT.hips + 3] += twist - 0.07 * weight * Math.cos(turn)
  out[POSE_AT.spine] -= twist
  out[POSE_AT.hips + 1] += 0.016 * weight * Math.cos(2 * (turn - 0.25 * TAU))
}

/** 걸음이 아닌 자세의 발. 뒤로 다 뻗은 다리는 뒤꿈치가 들리고, 뜬 발은 발끝이 처진다 */
function settleFeet(kit: Kit, act: Act, out: Pose): void {
  const free = act.motion === 'run' ? 0 : 1 - walkShare(act)
  if (free === 0 || out[POSE_AT.tumble] !== 0) return
  const h = POSE_AT.hips
  const [cos, sin] = [Math.cos(out[h + 3]), Math.sin(out[h + 3])]
  for (const { at, toe, sign } of LEGS) {
    const high = out[at + 1] - ANKLE
    // 골반의 옆축은 yaw만큼 돈다
    const hipX = out[h] - sign * kit.hipHalf * sin
    const hipZ = out[h + 2] + sign * kit.hipHalf * cos
    const far = Math.hypot(out[at] - hipX, out[at + 1] - out[h + 1], out[at + 2] - hipZ)
    // 뒤에 남은 발은 발끝으로 밀고, 앞에 뻗은 발은 바닥에 붙는다
    const behind = clamp01((hipX - out[at]) / 0.25)
    const stretch = 0.85 * behind * smooth(clamp01((far - 0.7) / 0.15))
    const hung = 0.75 * smooth(clamp01((high - 0.05) / 0.3))
    const roll = Math.max(stretch, hung) * free
    if (roll <= out[toe]) continue
    out[at + 1] += Math.max(BALL * Math.sin(roll) - Math.max(high, 0), 0)
    out[toe] = roll
  }
}

/** 두 손으로 쥐는 무기. 자루 곁에 온 왼손을 자루 위에 붙인다 */
function gripShaft(out: Pose): void {
  const [r, l, t] = [POSE_AT.handR, POSE_AT.handL, POSE_AT.tool]
  const [yaw, pitch] = [out[t + 3], out[t + 4]]
  const [ax, ay, az] = [
    Math.cos(yaw) * Math.sin(pitch),
    Math.cos(pitch),
    Math.sin(yaw) * Math.sin(pitch),
  ]
  const [dx, dy, dz] = [out[l] - out[r], out[l + 1] - out[r + 1], out[l + 2] - out[r + 2]]
  const along = dx * ax + dy * ay + dz * az
  const away = Math.hypot(dx - along * ax, dy - along * ay, dz - along * az)
  const weight = smooth(clamp01((0.3 - away) / 0.14)) * clamp01((0.6 - Math.abs(along)) / 0.15)
  if (weight === 0) return
  // 두 주먹이 겹치지 않게 벌린다
  const apart = Math.max(Math.abs(along), 0.15) * (along < 0 ? -1 : 1)
  out[l] += (out[r] + apart * ax - out[l]) * weight
  out[l + 1] += (out[r + 1] + apart * ay - out[l + 1]) * weight
  out[l + 2] += (out[r + 2] + apart * az - out[l + 2]) * weight
}

function run(kit: Kit, act: Act, out: Pose): void {
  // 느리면 걷고 빠르면 달린다
  const pace = smooth(clamp01((act.speed - 1.6) / 2.4))
  mixPose(kit.idle, kit.run, 0.35 + 0.65 * pace, out)
  if (!kit.toolFree) for (let i = 3; i < 6; i++) out[POSE_AT.tool + i] = kit.run[POSE_AT.tool + i]
  const turn = act.phase * TAU
  const [h, c, s] = [POSE_AT.hips, POSE_AT.chest, POSE_AT.spine]
  // 달리면 디딤의 가운데(위상 0.15)에서 가장 낮고, 걸으면 그때 가장 높다
  const bounce = Math.cos(2 * (turn - 0.15 * TAU))
  out[h + 1] += mix(0.018, -0.042, pace) * bounce
  // 디딘 다리 위로 무게가 옮겨 가고, 든 다리 쪽 골반이 처진다
  const load = Math.cos(turn - 0.15 * TAU)
  out[h + 2] += 0.024 * load
  out[h + 3] -= 0.17 * Math.cos(turn)
  out[h + 5] -= 0.055 * load
  // 어깨는 골반과 엇갈려, 한 박자 늦게 돈다
  const late = turn - 0.5
  out[s + 2] += 0.03 * load
  out[c] += mix(0.24, 0.36, pace) * Math.cos(late)
  out[c + 1] += 0.045 * Math.cos(2 * late)
  out[c + 2] += 0.045 * Math.cos(late - 0.4)
  out[POSE_AT.head] -= 0.17 * Math.cos(late - 0.3)
  out[POSE_AT.head + 1] -= 0.035 * Math.cos(2 * late - 0.3)
  // 팔꿈치를 굽혀 앞으로 올려 안으로, 뒤로 내려 밖으로 젓는다
  const fore = Math.cos(late)
  const [left, right] = kit.swing
  out[POSE_AT.handL] += left * fore
  out[POSE_AT.handL + 1] += left * (0.16 * fore + 0.24 * fore * fore)
  out[POSE_AT.handL + 2] += 0.34 * left * Math.max(fore, 0)
  out[POSE_AT.handR] -= right * fore
  out[POSE_AT.handR + 1] += 0.02 * Math.cos(2 * turn - 1.5)
  // 가는 쪽으로 골반을 돌리고 가슴은 겨눈 쪽에 남긴다
  out[h + 3] += 0.72 * act.lead
  out[s] -= 0.34 * act.lead
  out[c] -= 0.34 * act.lead
  if (act.isBack) {
    out[h + 4] -= 0.2 * pace
    out[POSE_AT.head + 1] += 0.14 * pace
  }
  // 어깨에 얹은 메는 몸보다 늦게 튄다
  if (!kit.toolFree) out[POSE_AT.tool + 4] -= 0.09 * Math.cos(2 * turn - 1.6)
  gait.stance = mix(0.58, RUN_GAIT.stance, pace)
  gait.lift = mix(0.09, 0.27, pace)
  gait.mid = RUN_GAIT.mid
  stride(out, act, gait, 1, mix(0.12, 0.085, pace) + 0.3 * (kit.hipHalf - 0.1))
}
const gait: Gait = { ...RUN_GAIT }

/** 띄엄띄엄 고르게 흩어진 0~1. 둘러보는 때와 쪽을 정한다 */
const scatter = (n: number) => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5453
  return v - Math.floor(v)
}

function idle(kit: Kit, act: Act, out: Pose): void {
  out.set(kit.idle)
  const { clock } = act
  const [h, c, s, n] = [POSE_AT.hips, POSE_AT.chest, POSE_AT.spine, POSE_AT.head]
  // 숨. 들이쉴 때 가슴이 펴지고 어깨와 손이 오른다
  const inhale = breath(clock, 3.4)
  out[c + 1] -= 0.034 * inhale
  out[s + 1] += 0.012 * inhale
  out[POSE_AT.handR + 1] += 0.016 * breath(clock - 0.12, 3.4)
  out[POSE_AT.handL + 1] += 0.013 * breath(clock - 0.18, 3.4)
  out[n + 1] += 0.024 * breath(clock - 0.25, 3.4)
  // 무게를 한 다리에서 다른 다리로 옮기고 한동안 머문다
  const weight = Math.tanh(2.4 * breath(clock, 12.7))
  const late = Math.tanh(2.4 * breath(clock - 0.35, 12.7))
  out[h + 2] += 0.036 * weight
  out[h + 1] -= 0.01 * (1 - weight * weight)
  out[h + 3] += 0.05 * late
  out[h + 5] -= 0.045 * weight
  out[s + 2] += 0.035 * weight
  out[c + 2] += 0.028 * late
  out[c] -= 0.04 * late
  out[n + 2] -= 0.02 * late
  out[POSE_AT.handL + 2] += 0.02 * late
  // 이따금 옆을 본다. 고개가 먼저 가고 가슴이 조금 따라간다
  const beat = Math.floor(clock / 4.7)
  const t = clock / 4.7 - beat
  if (scatter(beat) > 0.55) {
    const side = scatter(beat + 0.5) > 0.5 ? 1 : -1
    const look = side * smooth(clamp01((t - 0.1) / 0.14)) * (1 - smooth(clamp01((t - 0.62) / 0.2)))
    out[n] += 0.42 * look
    out[n + 1] += 0.05 * Math.abs(look)
    out[c] += 0.07 * look
  }
  turnInPlace(act, out)
}

/** 발은 딛은 채 상체가 먼저 돌고, 한 발씩 고쳐 딛는다 */
function turnInPlace({ plant, shuffle }: Act, out: Pose): void {
  if (plant === 0 && shuffle === 0) return
  const [cos, sin] = [Math.cos(plant), Math.sin(plant)]
  for (const { at, toe, shift } of LEGS) {
    const [x, z] = [out[at], out[at + 2]]
    out[at] = x * cos - z * sin
    out[at + 2] = x * sin + z * cos
    out[at + 3] += plant
    if (shuffle === 0) continue
    const lifted = Math.sin(Math.PI * clamp01((shuffle - shift * 0.8) / 0.6))
    out[at + 1] += 0.055 * lifted
    out[toe] += 0.3 * lifted
  }
  out[POSE_AT.hips + 3] += 0.6 * plant
  out[POSE_AT.spine] -= 0.35 * plant
  out[POSE_AT.chest] -= 0.25 * plant
  out[POSE_AT.hips + 1] -= 0.02 * Math.sin(Math.PI * clamp01(shuffle))
}

const parried: Pose = new Float32Array(POSE_SIZE)
/** 받아친 반동. 처음 셋째까지는 다 내밀려 있다가 돌아온다. 뛰는 다리는 걸음이 이긴다 */
function recoil(kit: Kit, act: Act, out: Pose): void {
  if (act.parry <= 0) return
  parried.set(out)
  alignTool(parried, kit.parry, kit.toolFree ?? false)
  mixPose(parried, kit.parry, smooth(clamp01(act.parry * 1.5)), out)
  walkLegs(out, act, WALK_GAIT)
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
        sampleTrack(kit.lights[act.head][motion], tick, swingStages(act), 1.3, out, true)
        walkLegs(out, act, WALK_GAIT)
        return
      case 'charge': {
        // 다 모은 뒤에는 팔이 떨린다
        mixPose(kit.idle, kit.charge, smooth(clamp01(tick / Math.max(ticks * 0.6, 1))), out)
        const full = clamp01((tick - ticks) / 6 + 1) * clamp01(tick - ticks + 1)
        out[POSE_AT.handR + 1] += 0.008 * full * Math.sin(tick * 2.1)
        out[POSE_AT.handL] += 0.006 * full * Math.sin(tick * 2.7)
        walkLegs(out, act, WALK_GAIT)
        return
      }
      case 'heavy': {
        const { recover } = swingStages(act)
        const hit = act.hit > 0 ? act.hit : 6
        stages.windup = 0.001
        stages.strike = hit
        stages.recover = act.hit > 0 ? recover : Math.max(ticks - hit, 1)
        sampleTrack(kit.heavy, tick, stages, 1.3, out, true)
        return
      }
      case 'quench':
        sampleTrack(kit.quench, tick, QUENCH_STAGES, 1, out, true)
        return
      case 'skill': {
        const { windup } = swingStages(act)
        sampleTrack((act.skill && kit.skills[act.skill]) || kit.other, tick, stages, 1, out, true)
        const flight = clamp01((tick - 0.6 * windup) / Math.max(act.hit - 0.6 * windup, 1))
        if (act.skill === 'skill.leapSlam') liftBody(out, LEAP * 4 * flight * (1 - flight))
        if (act.skill === 'skill.edgeDash') liftBody(out, DASH * Math.sin(Math.PI * flight))
        // 달리는 동안에는 발이 땅을 딛는다
        if (act.skill === 'skill.hammerRush' && tick > windup && tick <= act.hit) {
          stride(out, act, RUN_GAIT)
        }
        // 버티는 동안 두 팔이 잘게 떤다
        if (act.skill === 'skill.anvilStance' && tick > windup && tick < act.hit) {
          out[POSE_AT.handL + 1] += 0.007 * Math.sin(tick * 2.3)
          out[POSE_AT.handR + 1] += 0.007 * Math.sin(tick * 1.9)
          if (!kit.toolFree) out[POSE_AT.tool + 4] += 0.012 * Math.sin(tick * 1.9)
        }
        if (act.speed > 0.4 && act.skill === 'skill.chainWhirl') walkLegs(out, act, WALK_GAIT)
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
        sampleTrack(kit.flask, tick, stages, 1, out, true)
        walkLegs(out, act, act.speed > 3.5 ? RUN_GAIT : WALK_GAIT)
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
    settleFeet(kit, act, out)
    if (kit.twoHands) gripShaft(out)
    kit.finish?.(act, out)
  }
}
