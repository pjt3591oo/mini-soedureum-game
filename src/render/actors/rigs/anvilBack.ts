// 모루등(02의 10.5절, 04의 12.3절). 네 발의 큰 몸이 갈라진 모루를 졌다. 하려는 일은 모루가 먼저 말한다: 이마 앞에
// 기울면 막고 있고, 등 뒤로 넘어가며 웅크리면 뛰고, 옆으로 돌아가면 휩쓴다. 뛰어내린 뒤에는 모루가 땅에 박혀
// 빈 등이 드러난다. 모루는 손과 따로 움직이는 `tool`이다.
import { ANVIL_ATTACKS, ANVIL_BACK } from '../../../data/anvilBack.ts'
import {
  type Act,
  ANKLE,
  breath,
  clamp01,
  type Gait,
  mixPose,
  POSE_AT,
  type Pose,
  sampleTrack,
  smooth,
  step,
  TAU,
  track,
} from '../motion.ts'
import { type Frame3, pose } from '../skeleton.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

/** 등뼈가 누워 있다. 뼈의 +y가 앞이고 +x가 배 쪽이다 */
const FRAME: Frame3 = {
  hipHalf: 0.5,
  thigh: 0.66,
  shin: 0.62,
  spineAt: 0.35,
  chestAt: 0.65,
  neck: [0.06, 0.86],
  shoulder: [0.06, 0.4, 0.66],
  upperArm: 0.62,
  lowerArm: 0.62,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
/** 모루의 금이 달아오른 정도를 적는 칸 */
const HEAT = POSE_AT.chain + 1

/** 앞의 것일수록 끝까지 남는다. 엉덩이와 두 옆구리라 모루에 가리지 않는다 */
const PLATES: RigPart[] = [
  part('lumpPlate', 'hips', 'none', true, {
    at: [-0.5, 0.0, 0],
    basis: turned(Math.PI, 0, 0),
    scale: [1.3, 1.25, 1.6],
    plate: 0,
  }),
  part('lumpPlate', 'chest', 'none', true, {
    at: [-0.12, -0.36, 0.72],
    basis: turned(Math.PI / 2 + 0.3, 0, 0),
    scale: [1.3, 1.3, 1.4],
    plate: 1,
  }),
  part('lumpPlate', 'chest', 'none', true, {
    at: [-0.12, -0.36, -0.72],
    basis: turned(-Math.PI / 2 - 0.3, 0, 0),
    scale: [1.3, 1.3, 1.4],
    plate: 2,
  }),
]
const PARTS: RigPart[] = [
  part('anvilRear', 'hips', 'lower'),
  part('anvilFore', 'chest', 'none', true),
  part('anvilHead', 'head', 'none', true),
  part('anvilBlock', 'tool', 'none', true),
  ...(['R', 'L'] as const).flatMap((side) => [
    part('upperArm', `upperArm${side}`, 'upper', true, { scale: [2.9, 2.05, 2.9] }),
    part('lowerArm', `lowerArm${side}`, 'upper', true, { scale: [2.9, 2.2, 2.9] }),
    part('lumpMaul', `hand${side}`, 'none', true, { scale: [1.15, 0.95, 1.2] }),
    part('thigh', `thigh${side}`, 'lower', false, { scale: [2.7, 1.57, 2.7] }),
    part('shin', `shin${side}`, 'lower', false, { scale: [2.3, 1.42, 2.4] }),
  ]),
  ...PLATES,
]

/** 앞발 손목의 높이. 주먹이 그 아래를 디딘다 */
const PAW = 0.42
/** 모루를 이마 앞으로 기울여 막고 선다 */
const GUARD = pose(null, {
  hips: [-1.1, 1.24, 0, 0, 1.44, 0],
  spine: [0, 0.03, 0],
  chest: [0, 0.03, 0],
  head: [0, 0.16, 0],
  handR: [0.5, PAW, 0.86],
  elbowR: [-0.6, 0.5, 0.8],
  handL: [0.5, PAW, -0.86],
  elbowL: [-0.6, 0.5, -0.8],
  footR: [-1.24, ANKLE, 0.66, 0.4],
  footL: [-1.2, ANKLE, -0.66, -0.4],
  tool: [0.62, 2.12, 0, 0, 0.62, 0],
})
/** 모루를 등 뒤로 넘기고 네 다리를 접었다 */
const CROUCH = pose(GUARD, {
  hips: [-1.24, 0.92, 0, 0, 1.3, 0],
  chest: [0, -0.04, 0],
  head: [0, -0.3, 0],
  handR: [0.42, PAW, 0.98],
  handL: [0.42, PAW, -0.98],
  footR: [-1.1, ANKLE, 0.74, 0.6],
  footL: [-1.06, ANKLE, -0.74, -0.6],
  tool: [-0.5, 1.98, 0, 0, -0.34, 0],
})
/** 떠 있다. 몸이 뒤로 서고 모루가 머리 위로 넘어온다 */
const ALOFT = pose(GUARD, {
  hips: [-0.6, 1.3, 0, 0, 0.7, 0],
  chest: [0, 0.1, 0],
  head: [0, 0.3, 0],
  handR: [0.98, 2.1, 0.8],
  elbowR: [0.2, -0.2, 1],
  handL: [0.98, 2.1, -0.8],
  elbowL: [0.2, -0.2, -1],
  footR: [-0.94, 0.42, 0.6, 0.3],
  footL: [-0.84, 0.36, -0.6, -0.3],
  tool: [0.5, 2.96, 0, 0, 0.3, 0],
})
/** 내리찍는 순간. 모루가 앞에 꽂힌다 */
const DIVE = pose(GUARD, {
  hips: [-1.0, 1.36, 0, 0, 1.72, 0],
  chest: [0, 0.08, 0],
  head: [0, 0.1, 0],
  handR: [0.72, 0.62, 0.92],
  handL: [0.72, 0.62, -0.92],
  footR: [-1.3, 0.3, 0.66, 0.4],
  footL: [-1.26, 0.3, -0.66, -0.4],
  tool: [1.36, 0.62, 0, 0, 1.22, 0],
})
/** 박힌 모루를 앞에 두고 빈 등을 드러냈다 */
const STUCK = pose(GUARD, {
  hips: [-1.24, 1.12, 0, 0, 1.5, 0],
  chest: [0, 0.08, 0],
  head: [0, 0.34, 0],
  handR: [0.5, 0.66, 0.66],
  elbowR: [-0.4, 0.6, 1],
  handL: [0.5, 0.66, -0.66],
  elbowL: [-0.4, 0.6, -1],
  footR: [-1.5, ANKLE, 0.72, 0.4],
  footL: [-1.36, ANKLE, -0.72, -0.4],
  tool: [1.4, 0.5, 0, 0.1, 1.28, 0.05],
})
const LEAP_WINDUP = ANVIL_ATTACKS['attack.anvilLeap'].windupTicks
/** 뜨는 때(예고의 비율) */
const RISE = ANVIL_BACK.leap.riseTicks / LEAP_WINDUP
const LEAP = track(
  [
    { at: 0, pose: GUARD, ease: 'even' },
    { at: 0.85 * RISE, pose: CROUCH, ease: 'soft' },
    { at: RISE, pose: CROUCH, ease: 'even' },
    { at: RISE + 0.18, pose: ALOFT, ease: 'out' },
    { at: 0.88, pose: ALOFT, ease: 'even' },
    { at: 1, pose: DIVE, ease: 'in' },
    { at: 2, pose: STUCK, ease: 'out' },
    { at: 2.78, pose: STUCK, ease: 'even' },
    { at: 3, pose: GUARD, ease: 'soft' },
  ],
  true,
)
// ── 모루 휩쓸기 ──
const COCKED = pose(GUARD, {
  hips: [-1.16, 1.14, 0, 0.34, 1.38, 0.08],
  chest: [0.3, 0, 0.1],
  head: [-0.3, 0, 0],
  handR: [0.2, PAW, 1.12],
  handL: [0.7, PAW, -0.7],
  tool: [0.1, 1.72, 1.24, 1.5, 0.2, 0.24],
})
const SWEPT = pose(GUARD, {
  hips: [-0.96, 1.08, 0, -0.34, 1.52, -0.08],
  chest: [-0.32, 0.04, -0.1],
  head: [0.3, 0.1, 0],
  handR: [0.8, PAW, 0.62],
  handL: [0.24, PAW, -1.1],
  tool: [1.0, 1.0, -0.96, -0.86, 0.42, -0.2],
})
const SWEEP_MID = pose(GUARD, {
  hips: [-0.98, 1.1, 0, 0, 1.5, 0],
  tool: [1.62, 1.02, 0.2, 0.24, 0.4, 0],
})
const SWING = track(
  [
    { at: 0, pose: GUARD, ease: 'even' },
    { at: 0.62, pose: COCKED, ease: 'soft' },
    { at: 0.9, pose: COCKED, ease: 'even' },
    { at: 1, pose: SWEEP_MID, ease: 'in' },
    { at: 1.8, pose: SWEPT, ease: 'out' },
    { at: 2.4, pose: SWEPT, ease: 'even' },
    { at: 3, pose: GUARD, ease: 'soft' },
  ],
  true,
)
// ── 발 구르기: 앞몸을 세웠다가 두 앞발로 찍는다 ──
const REAR = pose(GUARD, {
  hips: [-0.96, 1.2, 0, 0, 0.66, 0],
  chest: [0, -0.1, 0],
  head: [0, 0.5, 0],
  handR: [0.56, 2.2, 0.92],
  elbowR: [0.1, -0.3, 1],
  handL: [0.56, 2.2, -0.92],
  elbowL: [0.1, -0.3, -1],
  footR: [-1.1, ANKLE, 0.74, 0.5],
  footL: [-0.94, ANKLE, -0.74, -0.5],
  tool: [-0.72, 2.7, 0, 0, -0.5, 0],
})
const STAMP = pose(GUARD, {
  hips: [-1.06, 1.12, 0, 0, 1.62, 0],
  head: [0, 0.2, 0],
  handR: [0.6, PAW - 0.06, 1.06],
  handL: [0.6, PAW - 0.06, -1.06],
  tool: [0.4, 1.96, 0, 0, 0.5, 0],
})
const STOMP = track(
  [
    { at: 0, pose: GUARD, ease: 'even' },
    { at: 0.62, pose: REAR, ease: 'soft' },
    { at: 0.88, pose: REAR, ease: 'even' },
    { at: 1, pose: STAMP, ease: 'in' },
    { at: 2.2, pose: STAMP, ease: 'even' },
    { at: 3, pose: GUARD, ease: 'soft' },
  ],
  true,
)
const STAGGER = pose(GUARD, {
  hips: [-1.24, 1.24, 0, 0.1, 1.3, 0.08],
  chest: [0.1, -0.1, 0.08],
  head: [0.2, -0.3, 0.1],
  tool: [0.3, 2.2, 0.1, 0.1, 0.3, 0.1],
})
/** 그로기: 배를 깔고 주저앉았다. 모루는 옆으로 미끄러져 내렸다 */
const SLUMP = pose(GUARD, {
  hips: [-1.06, 0.66, 0, 0.06, 1.56, 0.12],
  chest: [0.08, 0.04, 0.08],
  head: [0.3, 0.3, 0.1],
  handR: [0.72, 0.36, 1.3],
  elbowR: [-0.6, 0.6, 0.6],
  handL: [0.84, 0.36, -1.14],
  elbowL: [-0.6, 0.6, -0.6],
  footR: [-1.6, ANKLE, 0.96, 0.9],
  footL: [-1.5, ANKLE, -0.96, -0.9],
  tool: [0.96, 0.62, 0.92, 0.5, 0.3, 0.7],
})
const REEL = pose(REAR, {
  hips: [-1.1, 1.2, 0, 0.2, 0.5, 0.14],
  handR: [0.4, 2.3, 1.1],
  handL: [0.5, 1.9, -1.1],
  tool: [-0.9, 2.66, -0.1, 0.2, -0.7, 0.2],
})
const FALLEN = pose(SLUMP, {
  hips: [-0.9, 0.52, 0, 0.1, 1.62, 0.34],
  head: [0.4, 0.4, 0.3],
  tool: [0.3, 0.72, 1.3, 0.9, 0.2, 1.1],
})
const FALL_TICKS = 88
const DEATH = track(
  [
    { at: 0, pose: GUARD, ease: 'even' },
    { at: 0.85, pose: REEL, ease: 'out' },
    { at: 1.1, pose: REEL, ease: 'even' },
    { at: 2, pose: FALLEN, ease: 'in' },
    { at: 3, pose: FALLEN, ease: 'even' },
  ],
  true,
)
const DEATH_STAGES = { windup: 26, strike: 34, recover: 28 }
const GAIT: Gait = { stance: 0.66, lift: 0.2, drag: 1, mid: 0 }

/** 네 발이 대각선으로 짝지어 걷는다. 자세의 발자리에 걸음을 더한다 */
function walk(out: Pose, act: Act): void {
  for (const [at, shift, ground] of [
    [POSE_AT.handR, 0, PAW],
    [POSE_AT.handL, 0.5, PAW],
    [POSE_AT.footR, 0.54, ANKLE],
    [POSE_AT.footL, 0.04, ANKLE],
  ] as const) {
    const rest = out[at]
    step(out, at, act, shift, GAIT, ground)
    out[at] += rest
  }
}

export const anvilBack: Visual = {
  height: 2.7,
  frame: FRAME,
  parts: PARTS,
  fallTicks: FALL_TICKS,
  core: 'anvilBlock',
  cycle: () => 1.5,
  crack: (pose) => pose[HEAT],
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock, rage } = act
    const attack = attackOf(act)
    /** 2막에는 금이 늘 달아 있다 */
    const ember = 0.62 * smooth(rage) + 0.08 * rage * breath(clock, 1.4)
    if (attack) {
      const { id, stages } = attack
      const keys = id === 'attack.anvilSwing' ? SWING : id === 'attack.anvilStomp' ? STOMP : LEAP
      sampleTrack(keys, attack.tick, stages, 1.2, out)
      out[HEAT] = ember
      if (keys !== LEAP) return
      const stuck = attack.tick - stages.windup - stages.strike
      if (stuck < 0) return
      // 박힌 모루를 뽑느라 온몸으로 당긴다. 갈수록 세다
      const open = 1 - smooth(clamp01((stuck - 0.78 * stages.recover) / 20))
      const tug = open * clamp01(stuck / 40) * Math.max(breath(stuck / 60, 0.95), 0) ** 2
      out[POSE_AT.hips] -= 0.16 * tug
      out[POSE_AT.hips + 4] -= 0.1 * tug
      out[POSE_AT.tool + 4] -= 0.08 * tug
      out[HEAT] = Math.max(ember, 0.9 * open)
      return
    }
    if (motion === 'dead') {
      sampleTrack(DEATH, tick, DEATH_STAGES, 1, out)
      out[HEAT] = 1
      return
    }
    if (motion === 'groggy') {
      const total = ticks > 0 ? ticks : 300
      const down = smooth(clamp01(tick / 24)) * (1 - smooth(clamp01((tick - total + 50) / 50)))
      mixPose(GUARD, SLUMP, down, out)
      out[POSE_AT.chest + 1] += 0.03 * down * breath(tick / 60, 1.8)
      out[HEAT] = Math.max(ember, 0.85 * down)
      return
    }
    if (motion === 'stagger') {
      mixPose(STAGGER, GUARD, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
      out[HEAT] = ember
      return
    }
    out.set(GUARD)
    out[HEAT] = ember
    const heave = breath(clock, 3.2 - rage)
    out[POSE_AT.hips + 1] += 0.025 * heave
    out[POSE_AT.tool + 1] += 0.04 * breath(clock - 0.2, 3.2 - rage)
    out[POSE_AT.head] += 0.1 * breath(clock, 5.3)
    if (motion !== 'walk' && motion !== 'run') return
    const turn = TAU * act.phase
    const beat = 2 * act.phase
    const since = beat - Math.floor(beat)
    const drop = (1 - since) ** 2 * smooth(clamp01(since / 0.12))
    out[POSE_AT.hips + 1] -= 0.06 * drop
    out[POSE_AT.tool + 1] -= 0.1 * drop
    out[POSE_AT.tool + 5] += 0.07 * Math.sin(turn)
    out[POSE_AT.hips + 3] -= 0.07 * Math.cos(turn)
    out[POSE_AT.chest] += 0.1 * Math.cos(turn)
    walk(out, act)
  },
}
