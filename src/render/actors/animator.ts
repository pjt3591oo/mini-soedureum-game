// 개체 하나의 움직임을 이어 준다(05의 11.4절): 거리로 도는 걸음, 동작 사이의 짧은 이음, 늦게 따라오는 스프링.
// 뷰에는 지금의 동작만 있으므로 지난 자세와 속도를 여기서 기억한다.
import type { SkillId } from '../../shared/ids.ts'
import type { MotionView } from '../../sim/view.ts'
import {
  type Act,
  alignChain,
  alignTool,
  clamp01,
  createAct,
  mixPose,
  POSE_AT,
  type Pose,
  smooth,
  TAU,
} from './motion.ts'
import { createPose, type Visual } from './rigs.ts'

/** 이보다 멀리 뛴 프레임은 걸음으로 세지 않는다(m) */
const LEAP = 1.5
/** 한 프레임에 스프링을 나누어 푸는 고정 간격(초)과 상한 */
const STEP = 1 / 60
const MAX_STEPS = 8
/** 속도를 재는 시간 상수(초). 틱 사이의 들쭉날쭉한 거리를 고른다 */
const SPEED_SECONDS = 0.05

/** 받아친 메가 내밀렸다 돌아오는 시간(초) */
const PARRY_SECONDS = 0.42

/** 스프링이 느끼는 가속의 상한(m/s²). 구르다 멈출 때 앞치마가 판자처럼 서지 않게 한다 */
const MAX_GAIN = 38

/** 발을 딛은 채 상체만 돌리는 각의 한계(라디안)와, 발을 고쳐 딛는 시간(초) */
const PLANT = 0.62
const SHUFFLE_SECONDS = 0.26
/** 돌기를 멈추고 이만큼 지나면 작은 어긋남도 고쳐 딛는다(초) */
const SETTLE_SECONDS = 0.5

/** 적의 예고 끝에서 몸이 떨리기 시작하는 진행과, 도는 빠르기를 재는 시간(초) */
const TENSE_FROM = 0.55
const SPIN_SECONDS = 0.12

const bound = (value: number, limit: number) => Math.min(Math.max(value, -limit), limit)

/** 동작에 들어설 때 앞 자세와 섞는 틱. 맞거나 때리는 것은 짧고, 멈춰 서는 것은 길다 */
function blendTicks(from: string, to: string): number {
  if (to === 'stagger' || to === 'groggy') return 2
  if (to === 'dead') return 5
  if (to === 'sunk') return SINK_TICKS
  if (to === 'roll') return 4.5
  if (to.startsWith('light') || to === 'heavy' || to === 'quench' || to === 'skill') return 3.5
  if (from === 'roll') return 5
  // 휘두른 뒤에는 무거운 메를 천천히 어깨에 올린다
  if (from.startsWith('light') || from === 'heavy') return to === 'idle' ? 16 : 11
  if (to.endsWith('.windup')) return 7
  return 8
}

/** 벽손이 땅으로 도로 드는 틱 */
export const SINK_TICKS = 32

/** 같은 공격의 다음 단계는 자세가 이미 이어져 있다 */
const isNextStage = (from: string, to: string) => {
  const dot = to.lastIndexOf('.')
  return dot > 0 && from.startsWith(to.slice(0, dot + 1)) && !to.endsWith('.windup')
}

/** 스프링 열셋: 앞치마 pitch·roll, 매달린 것 pitch·roll, 가슴 pitch·roll, 망치 pitch, 머리 pitch, 몸의 기울기 pitch·roll, 무릎, 적의 골반이 밀린 앞뒤·옆 */
const SPRINGS = 13
const APRON = 0
const HANG = 2
const CHEST = 4
const TOOL = 6
const HEAD = 7
const LEAN = 8
const DIP = 10
const KICK = 11
const STIFF = [130, 130, 90, 90, 260, 260, 190, 200, 95, 95, 210, 150, 150] as const
const DAMP = [8, 8, 5, 5, 15, 15, 7.5, 13, 13, 13, 17, 13, 13] as const

export interface Animator {
  /** 화면의 자세. `update`가 고쳐 쓴다 */
  readonly pose: Pose
  readonly act: Act
  /**
   * `tick`은 뷰의 보간한 동작 틱, `now`는 이 개체의 시계(틱)다. 화면 밖에 있었거나 처음이면 `fresh`를 준다.
   */
  update(
    visual: Visual,
    view: MotionView,
    tick: number,
    now: number,
    x: number,
    z: number,
    facing: number,
    fresh: boolean,
  ): void
  /** 휘두름이 시작됐다. 판정까지의 틱과 타격 구간을 알려 준다 */
  swing(hit: number, strike: number): void
  cast(skill: SkillId): void
  /** 모루 서기로 받아쳤다. 동작이 이미 끝났으므로 서거나 뛰는 몸에 반동을 싣는다 */
  parry(): void
  /** 이 휘두름이 맞았다. 히트스톱이 풀릴 때까지 메를 맞은 자리에 붙든다 */
  land(): void
  /** 맞았다. (dirX, dirZ)는 월드의 때린 방향이고 몸이 그쪽으로 꺾인다 */
  flinch(dirX: number, dirZ: number, facing: number, strength: number): void
}

export function createAnimator(seed: number): Animator {
  const act = createAct()
  const pose = createPose()
  const before = createPose()
  /** 스프링을 더하기 전의 자세. 이음은 여기서 이어진다 */
  const plain = createPose()
  const offset = new Float64Array(SPRINGS)
  const speed = new Float64Array(SPRINGS)
  const last = new Float64Array(SPRINGS)
  let motion = ''
  let motionTick = 0
  let blendAt = 0
  let blendFor = 0
  let lastX = 0
  let lastZ = 0
  let lastNow = 0
  let velX = 0
  let velZ = 0
  let rest = 0
  /** 멈춘 틱에 자세가 뒤로 돌아가지 않게 붙드는 틱 */
  let held = 0
  let landed = false
  /** 지난 `update` 뒤에 휘두름이나 적중을 들었다. 같은 프레임에 동작이 바뀌어도 잊지 않는다 */
  let told = false
  let struck = false
  let deadAt = 0
  /** 어깨에 얹은 메가 몸의 가감속에 흔들리는 정도 0~1. 휘두르는 동안에는 0이다 */
  let loose = 1
  let lastFacing = 0
  let still = 0
  let shuffleFrom = 0
  /** 적이 도는 빠르기(라디안/초) */
  let spin = 0

  const springs = (seconds: number, accX: number, accZ: number) => {
    rest = Math.min(rest + seconds, MAX_STEPS * STEP)
    while (rest >= STEP) {
      rest -= STEP
      for (let i = 0; i < SPRINGS; i++) {
        last[i] = offset[i]
        // 몸이 앞으로 빨라지면 매달린 것은 뒤로 처진다
        const push =
          i === APRON
            ? 1.1 * accX
            : i === APRON + 1
              ? 0.8 * accZ
              : i === HANG
                ? 1.5 * accX
                : i === HANG + 1
                  ? 1.5 * accZ
                  : i === TOOL
                    ? -0.75 * accX
                    : i === LEAN
                      ? 0.62 * accX
                      : i === LEAN + 1
                        ? 0.5 * accZ
                        : i === DIP
                          ? 0.42 * Math.hypot(accX, accZ)
                          : 0
        speed[i] += (push - STIFF[i] * offset[i] - DAMP[i] * speed[i]) * STEP
        offset[i] += speed[i] * STEP
      }
    }
  }
  /** 골반이 가는 쪽으로 돌고, 제자리에서는 발이 남았다가 따라온다 */
  const steerFeet = (seconds: number, facing: number, standing: boolean) => {
    const turned = facing - lastFacing
    const swing = turned - TAU * Math.round(turned / TAU)
    lastFacing = facing
    let want = 0
    if (act.speed > 0.6) {
      const way = Math.atan2(act.dirZ, act.dirX)
      act.isBack = Math.abs(way) > (act.isBack ? 1.5 : 2)
      want = bound(act.isBack ? way - Math.sign(way) * Math.PI : way, 1.2)
    }
    act.lead += (want - act.lead) * (1 - Math.exp(-13 * seconds))
    if (!standing || act.speed > 0.6) {
      act.plant *= Math.exp(-16 * seconds)
      act.shuffle = 0
      still = 0
      return
    }
    act.plant = bound(act.plant - swing, 1.1)
    if (act.shuffle > 0) {
      shuffleFrom = bound(shuffleFrom - swing, 1.1)
      act.shuffle += seconds / SHUFFLE_SECONDS
      act.plant = shuffleFrom * (1 - smooth(clamp01(act.shuffle)))
      if (act.shuffle >= 1) act.shuffle = 0
      return
    }
    still = Math.abs(swing) > 0.004 ? 0 : still + seconds
    if (Math.abs(act.plant) < (still > SETTLE_SECONDS ? 0.12 : PLANT)) return
    shuffleFrom = act.plant
    act.shuffle = 0.001
  }
  /**
   * 적의 몸에 겹치는 것(04의 12.3절): 가감속에 실리는 기울기, 도는 쪽으로 눕는 몸과 먼저 돌아가는 머리, 맞아서 밀린 골반,
   * 예고 끝의 떨림, 개체마다 조금씩 다른 자세. 발의 자리는 건드리지 않는다.
   */
  const enliven = (visual: Visual, view: MotionView) => {
    const light = bound(1.7 / visual.height, 1.25)
    const isCalm = view.motion === 'idle' || view.motion === 'walk'
    const sway = visual.drilled ? 0 : isCalm ? 1 : 0.35
    pose[POSE_AT.hips] += light * sprung(KICK, 0.2)
    pose[POSE_AT.hips + 2] += light * sprung(KICK + 1, 0.2)
    pose[POSE_AT.hips + 1] -= light * bound(offset[DIP], 0.06)
    pose[POSE_AT.hips + 4] += light * sprung(LEAN, 0.2)
    pose[POSE_AT.hips + 5] +=
      light * (sprung(LEAN + 1, 0.16) + bound(0.035 * spin * act.speed, 0.16))
    pose[POSE_AT.head] += bound(0.13 * spin, 0.45)
    const habit = Math.sin(seed * 12.9)
    pose[POSE_AT.chest + 2] += 0.05 * sway * habit
    pose[POSE_AT.head + 2] += 0.09 * sway * Math.sin(seed * 7.7)
    pose[POSE_AT.hips + 3] += 0.06 * sway * Math.sin(seed * 4.1)
    if (view.motion === 'idle' && !visual.drilled) {
      // 이따금 옆을 본다
      pose[POSE_AT.head] += 0.55 * Math.sin(act.clock * 0.83 + habit) ** 5
    }
    if (view.motion.endsWith('.windup') && view.motionTicks > 0) {
      const tense = clamp01((view.motionTick / view.motionTicks - TENSE_FROM) / (1 - TENSE_FROM))
      const shake = 0.02 * light * tense * tense
      pose[POSE_AT.chest + 1] += shake * Math.sin(act.clock * 71)
      pose[POSE_AT.chest + 2] += shake * Math.sin(act.clock * 83)
    }
  }
  const sprung = (i: number, limit: number) => {
    const value = last[i] + (offset[i] - last[i]) * (rest / STEP)
    return bound(value, limit)
  }

  return {
    pose,
    act,
    update(visual, view, tick, now, x, z, facing, fresh) {
      if (fresh) {
        motion = view.motion
        blendFor = 0
        lastX = x
        lastZ = z
        lastNow = now
        velX = 0
        velZ = 0
        rest = 0
        offset.fill(0)
        speed.fill(0)
        last.fill(0)
        landed = struck
        held = 0
        if (!told) {
          act.hit = 0
          act.strike = 0
        }
        // 처음 보는 개체의 걸음은 동작 틱에서 시작한다. 무리가 발을 맞추지 않는다
        act.phase = view.motionTick / 44
        act.speed = 0
        act.dirX = 1
        act.dirZ = 0
        act.lead = 0
        act.plant = 0
        act.shuffle = 0
        lastFacing = facing
        spin = 0
      }
      const seconds = Math.max(now - lastNow, 0) / 60
      if (!view.frozen) act.parry = Math.max(act.parry - seconds / PARRY_SECONDS, 0)
      lastNow = now
      const restarted = view.motionTick < motionTick && view.motionTicks > 0
      motionTick = view.motionTick
      if (view.motion !== motion || restarted) {
        if (!isNextStage(motion, view.motion)) {
          before.set(plain)
          blendAt = now
          blendFor = blendTicks(motion, view.motion)
          // 앞 자세의 한 바퀴를 되감지 않는다
          const turn = POSE_AT.tumble
          before[turn] -= TAU * Math.round(before[turn] / TAU)
        }
        held = 0
        motion = view.motion
        landed = struck
        deadAt = now
        if (visual.frame.girdle === undefined) {
          // 내지르는 순간 매달린 것과 가슴이 한 박자 뒤에 따라 나간다
          if (motion.endsWith('.strike')) {
            speed[HANG] -= 4
            speed[APRON] -= 3
            speed[CHEST] += 1.6
          } else if (motion.endsWith('.recover')) speed[DIP] += 0.9
        }
      }
      told = false
      struck = false

      // ── 움직인 거리 ──
      const dx = x - lastX
      const dz = z - lastZ
      lastX = x
      lastZ = z
      const moved = Math.hypot(dx, dz)
      let accX = 0
      let accZ = 0
      if (seconds > 0 && moved < LEAP) {
        const follow = 1 - Math.exp(-seconds / SPEED_SECONDS)
        const wasX = velX
        const wasZ = velZ
        velX += (dx / seconds - velX) * follow
        velZ += (dz / seconds - velZ) * follow
        const cos = Math.cos(facing)
        const sin = Math.sin(facing)
        const gainX = (velX - wasX) / seconds
        const gainZ = (velZ - wasZ) / seconds
        accX = bound(gainX * cos + gainZ * sin, MAX_GAIN)
        accZ = bound(gainZ * cos - gainX * sin, MAX_GAIN)
        act.speed = Math.hypot(velX, velZ)
        if (moved > 1e-5) {
          act.dirX = (dx * cos + dz * sin) / moved
          act.dirZ = (dz * cos - dx * sin) / moved
        }
      }
      const isFighter = visual.frame.girdle !== undefined
      if (isFighter && !view.frozen) {
        steerFeet(seconds, facing, view.motion === 'idle' || view.motion === 'charge')
      }
      if (!isFighter && !view.frozen && seconds > 0) {
        const swing = facing - lastFacing
        lastFacing = facing
        const rate = bound((swing - TAU * Math.round(swing / TAU)) / seconds, 8)
        spin += (rate - spin) * (1 - Math.exp(-seconds / SPIN_SECONDS))
      }
      act.cycle = visual.cycle(act.speed)
      if (moved < LEAP) act.phase += moved / act.cycle

      // ── 동작 ──
      act.motion = view.motion
      act.ticks = view.motionTicks
      act.clock = now / 60 + seed * 7.31
      // 맞힌 휘두름은 판정 틱에 붙들렸다가 한 틱 늦게 이어진다
      let at = landed && act.hit > 0 ? Math.max(tick - 1, Math.min(tick, act.hit)) : tick
      if (view.frozen) at = Math.max(at, held)
      held = at
      act.tick = view.motion === 'dead' ? now - deadAt : at
      visual.pose(act, pose)

      if (blendFor > 0) {
        const t = (now - blendAt) / blendFor
        if (t >= 1) blendFor = 0
        else {
          alignTool(before, pose, visual.frame.toolFree)
          alignChain(before, pose)
          mixPose(before, pose, smooth(clamp01(t)), pose)
        }
      }

      // ── 늦게 따라오는 것 ──
      if (!view.frozen) springs(seconds, accX, accZ)
      const isCarried = view.motion === 'idle' || view.motion === 'run'
      loose += ((isCarried ? 1 : 0) - loose) * (1 - Math.exp(-12 * seconds))
      plain.set(pose)
      pose[POSE_AT.drape] += sprung(APRON, 0.7)
      pose[POSE_AT.drape + 1] += sprung(APRON + 1, 0.5)
      pose[POSE_AT.hang] += sprung(HANG, 0.9)
      pose[POSE_AT.hang + 1] += sprung(HANG + 1, 0.9)
      pose[POSE_AT.chest + 1] += sprung(CHEST, 0.6)
      pose[POSE_AT.chest + 2] += sprung(CHEST + 1, 0.6)
      pose[POSE_AT.head + 1] += sprung(HEAD, 0.6)
      if (isFighter && pose[POSE_AT.tumble] === 0) {
        // 달려 나갈 때 앞으로, 멈출 때 뒤로 실리고 무릎이 충격을 먹는다
        const [pitch, roll] = [sprung(LEAN, 0.26), sprung(LEAN + 1, 0.2)]
        pose[POSE_AT.hips + 4] += loose * pitch
        pose[POSE_AT.hips + 5] += loose * roll
        pose[POSE_AT.head + 1] -= 0.7 * loose * pitch
        pose[POSE_AT.hips + 1] -= loose * bound(offset[DIP], 0.055)
      }
      if (!isFighter && view.motion !== 'dead') enliven(visual, view)
      if (!visual.frame.toolFree) pose[POSE_AT.tool + 4] += loose * sprung(TOOL, 0.35)
    },
    swing(hit, strike) {
      act.hit = hit
      act.strike = strike
      told = true
      landed = false
      struck = false
    },
    parry() {
      act.parry = 1
      speed[CHEST] -= 5
    },
    cast(skill) {
      act.skill = skill
    },
    land() {
      landed = true
      struck = true
    },
    flinch(dirX, dirZ, facing, strength) {
      const cos = Math.cos(facing)
      const sin = Math.sin(facing)
      const along = dirX * cos + dirZ * sin
      const across = dirZ * cos - dirX * sin
      speed[CHEST] += 7 * strength * along
      speed[CHEST + 1] += 7 * strength * across
      speed[HEAD] -= 5 * strength * along
      speed[KICK] += 2.4 * strength * along
      speed[KICK + 1] += 2.4 * strength * across
    },
  }
}
