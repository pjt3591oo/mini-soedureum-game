// 솥지기(02의 10.2절, 04의 12.3절). 허리를 깊이 굽혀 등에 솥을 졌다. 무엇을 하려는지는 솥의 기울기가 먼저 말한다:
// 솥이 앞으로 넘어오면 쏟기, 테가 앞을 겨누면 들이받기, 옆으로 가라앉으면 그로기다.
import { CAULDRON_KEEPER, KEEPER_ATTACKS } from '../../../data/bosses.ts'
import {
  type Act,
  ANKLE,
  breath,
  clamp01,
  type Gait,
  sampleTrack,
  smooth,
  step,
  TAU,
  track,
} from '../motion.ts'
import { type Frame3, mixPose, POSE_AT, type Pose, pose } from '../skeleton.ts'
import { attackOf, limbs, part, type RigPart, turned, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.3,
  thigh: 0.62,
  shin: 0.55,
  spineAt: 0.15,
  chestAt: 0.3,
  neck: [0.1, 0.88],
  shoulder: [0.02, 0.45, 0.62],
  upperArm: 0.68,
  lowerArm: 0.66,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
/** 선 자세에서 가슴까지 굽은 각의 합. 솥은 이만큼 되돌려 붙여 곧게 앉힌다 */
const STOOP = { hips: 0.34, spine: 0.24, chest: 0.34 }
const BENT = STOOP.hips + STOOP.spine + STOOP.chest
const HIP_Y = 1.16
/** 선 자세에서 솥의 바닥이 놓일 자리(몸의 좌표) */
const POT_FOOT = [-0.6, 1.42] as const

/** 몸의 좌표를 선 자세의 가슴 좌표로 옮긴다 */
function onChest(x: number, y: number): [number, number, number] {
  const lower = STOOP.hips
  const upper = STOOP.hips + STOOP.spine
  const dx = x - (FRAME.spineAt * Math.sin(lower) + FRAME.chestAt * Math.sin(upper))
  const dy = y - (HIP_Y + FRAME.spineAt * Math.cos(lower) + FRAME.chestAt * Math.cos(upper))
  const [c, s] = [Math.cos(BENT), Math.sin(BENT)]
  return [dx * c - dy * s, dx * s + dy * c, 0]
}
/** 솥의 배에 붙은 판. `turn`은 솥을 위에서 본 각이다 */
function onPot(turn: number, high: number, plate: number): RigPart {
  const away = 1.13
  const [x, y] = onChest(POT_FOOT[0] + away * Math.cos(turn), POT_FOOT[1] + high)
  // 솥은 선 자세에서 곧으므로 판의 겉은 몸의 좌표에서 (cos turn, 0, sin turn)이다
  const [c, s] = [Math.cos(BENT), Math.sin(BENT)]
  const basis = turned(turn, 0)
  for (let axis = 0; axis < 9; axis += 3) {
    const [ax, ay] = [basis[axis], basis[axis + 1]]
    basis[axis] = ax * c - ay * s
    basis[axis + 1] = ax * s + ay * c
  }
  return part('keeperPlate', 'chest', 'none', true, {
    at: [x, y, away * Math.sin(turn)],
    basis,
    scale: [1.25, 1.2, 1.6],
    plate,
  })
}
/** 앞의 것일수록 끝까지 남는다. 하나는 왼어깨를 덮고, 둘은 솥의 뒤를 감쌌다 */
const PLATES: RigPart[] = [
  part('keeperPlate', 'chest', 'none', true, {
    at: [0.12, 0.66, -0.52],
    basis: turned(-0.5, -1.0, 0.2),
    scale: [1.2, 1.1, 1.15],
    plate: 0,
  }),
  onPot(2.5, 0.68, 1),
  onPot(-2.5, 0.68, 2),
]
const PARTS: RigPart[] = [
  part('keeperHips', 'hips', 'lower'),
  part('jointCover', 'spine', 'lower', true, { at: [0, 0.12, 0], scale: [1.9, 1.7, 2.1] }),
  part('keeperChest', 'chest', 'none', true),
  part('keeperHead', 'head', 'none', true, { scale: [1.2, 1.15, 1.2] }),
  ...limbs({
    upperArm: [2.5, 2.2, 2.5],
    lowerArm: [2.6, 2.35, 2.6],
    hand: [2.2, 1.8, 2.2],
    leg: [2.3, 1.47, 2.2],
  }).map(
    (each): RigPart =>
      each.bone === 'handR' ? { ...each, shape: 'keeperLadle', scale: [1, 1, 1] } : each,
  ),
  part('keeperPot', 'chest', 'none', true, {
    at: onChest(...POT_FOOT),
    basis: turned(0, -BENT),
  }),
  ...PLATES,
]

const STAND = pose(null, {
  hips: [0, HIP_Y, 0, 0, STOOP.hips, 0],
  spine: [0, STOOP.spine, 0],
  chest: [0, STOOP.chest, 0],
  head: [0, -0.72, 0],
  // 국자는 앞에 늘어뜨리고, 왼손은 솥의 배를 받친다
  handR: [1.16, 0.92, 0.86],
  elbowR: [-0.5, 0.2, 1],
  handL: [0.42, 1.36, -1.12],
  elbowL: [0.4, -0.5, -1],
  footR: [-0.16, ANKLE, 0.42, 0.3],
  footL: [0.14, ANKLE, -0.42, -0.25],
})
/** 2막. 더 낮게 웅크리고 국자를 치켜든다. 솥이 앞으로 기울어 안이 보인다 */
const RAGE = pose(STAND, {
  hips: [-0.08, 1.06, 0, 0, 0.46, 0],
  spine: [0, 0.3, 0],
  head: [0, -0.92, 0],
  handR: [1.3, 1.44, 1.14],
  elbowR: [-0.4, -0.5, 1],
  footR: [-0.3, ANKLE, 0.54, 0.4],
  footL: [0.2, ANKLE, -0.54, -0.3],
})
// ── 국자 치기: 국자를 솥 위로 넘겨 들었다가 앞을 내리친다 ──
const DIP = pose(STAND, {
  hips: [-0.14, 1.14, 0, 0.2, 0.18, 0],
  spine: [0.06, 0.12, 0],
  chest: [0.12, 0.2, 0.06],
  head: [-0.3, -0.36, 0],
  handR: [0.0, 2.96, 0.74],
  elbowR: [0.5, 0.2, 1],
  handL: [0.62, 1.5, -1.0],
  footR: [-0.34, ANKLE, 0.46, 0.5],
  footL: [0.3, ANKLE, -0.42, -0.1],
})
const DIP_DEEP = pose(DIP, {
  hips: [-0.22, 1.12, 0, 0.26, 0.1, 0],
  handR: [-0.2, 2.94, 0.72],
})
const CRASH = pose(STAND, {
  hips: [0.24, 0.94, 0, -0.08, 0.5, 0],
  spine: [-0.04, 0.3, 0],
  chest: [-0.08, 0.3, -0.04],
  head: [0.1, -0.86, 0],
  handR: [2.12, 0.6, 0.3],
  elbowR: [-0.3, 0.6, 0.8],
  handL: [0.1, 1.5, -1.24],
  footR: [-0.34, ANKLE, 0.46, 0.4],
  footL: [0.46, ANKLE, -0.42, -0.1],
})
const CRASH_SINK = pose(CRASH, {
  hips: [0.26, 0.86, 0, -0.1, 0.54, 0],
  handR: [2.1, 0.46, 0.3],
})
const LADLE = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.6, pose: DIP, ease: 'soft' },
    { at: 0.86, pose: DIP_DEEP, ease: 'soft' },
    { at: 1, pose: CRASH, ease: 'in' },
    { at: 2, pose: CRASH_SINK, ease: 'out' },
    { at: 2.4, pose: CRASH_SINK, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
// ── 기름 쏟기: 깊이 절해 솥을 머리 위로 넘긴다 ──
const LIFT = pose(STAND, {
  hips: [-0.2, 1.08, 0, 0, 0.16, 0],
  spine: [0, 0.14, 0],
  chest: [0, 0.24, 0],
  head: [0, -0.4, 0],
  handR: [0.74, 1.5, 1.14],
  handL: [0.5, 1.5, -1.16],
  footR: [-0.34, ANKLE, 0.54, 0.4],
  footL: [0.3, ANKLE, -0.54, -0.3],
})
const TIP = pose(STAND, {
  hips: [-0.42, 1.06, 0, 0, 0.7, 0],
  spine: [0, 0.48, 0],
  chest: [0, 0.68, 0],
  head: [0, -1.1, 0],
  handR: [0.78, 0.86, 1.06],
  elbowR: [-0.6, 0.4, 1],
  handL: [0.72, 0.8, -0.96],
  elbowL: [-0.6, 0.4, -1],
  footR: [-0.4, ANKLE, 0.58, 0.4],
  footL: [0.36, ANKLE, -0.58, -0.3],
})
/** 예고 가운데 기름이 솥을 떠나는 때. vfx/cauldronKeeper.ts가 이때부터 덩이를 날린다 */
export const OIL_RELEASE = 0.56
const POUR = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.24, pose: LIFT, ease: 'soft' },
    { at: 0.32, pose: LIFT, ease: 'even' },
    { at: OIL_RELEASE + 0.06, pose: TIP, ease: 'in' },
    { at: 2.1, pose: TIP, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
// ── 솥 들이받기: 솥의 테를 앞으로 겨누고 뒷발을 긁다가 내닫는다 ──
const BRACE = pose(STAND, {
  hips: [-0.34, 0.92, 0, 0, 0.62, 0],
  spine: [0, 0.42, 0],
  chest: [0, 0.5, 0],
  head: [0, -1.12, 0],
  handR: [0.76, 0.98, 1.2],
  elbowR: [-0.8, 0.5, 0.8],
  handL: [0.8, 0.86, -1.1],
  elbowL: [-0.8, 0.5, -0.8],
  footR: [-0.76, ANKLE, 0.46, 0.2],
  footL: [0.34, ANKLE, -0.46, -0.1],
})
const BRACE_DEEP = pose(BRACE, { hips: [-0.5, 0.86, 0, 0, 0.66, 0] })
const RAM = pose(BRACE, {
  hips: [0.1, 0.94, 0, 0, 0.7, 0],
  handR: [0.2, 1.1, 1.32],
  handL: [0.2, 1.1, -1.32],
  footR: [-0.5, ANKLE, 0.44, 0.1],
  footL: [0.4, ANKLE, -0.44, -0.1],
})
/** 예고가 다 차기 전에 몸이 먼저 나간다. 그 틱과, 예고 가운데의 자리 */
const LEAP_TICK = KEEPER_ATTACKS['attack.potCharge'].windupTicks - CAULDRON_KEEPER.charge.leadTicks
const LEAP = LEAP_TICK / KEEPER_ATTACKS['attack.potCharge'].windupTicks
const CHARGE = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.42, pose: BRACE, ease: 'soft' },
    { at: LEAP - 0.02, pose: BRACE_DEEP, ease: 'soft' },
    { at: LEAP + 0.07, pose: RAM, ease: 'in' },
    { at: 2.1, pose: RAM, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
/** 이보다 긴 회수나 경직은 벽에 부딪혀 멎은 것이다 */
const CHARGE_RECOVER = KEEPER_ATTACKS['attack.potCharge'].recoverTicks
const STAGGER = pose(STAND, {
  hips: [-0.18, 1.12, 0, 0.1, 0.2, 0.06],
  chest: [0.12, 0.2, 0.08],
  head: [0.2, -0.6, 0.2],
  handR: [0.8, 1.4, 1.16],
  handL: [0.7, 1.6, -1.0],
  footR: [-0.36, ANKLE, 0.46, 0.4],
})
/** 벽에 부딪혀 멎었다. 솥이 앞으로 쏠리고 두 손이 풀린다 */
const DAZED = pose(BRACE, {
  hips: [-0.1, 0.84, 0, 0.08, 0.5, 0.12],
  chest: [0.05, 0.42, 0.06],
  head: [0.2, -0.5, 0.24],
  handR: [0.9, 0.86, 1.02],
  handL: [0.84, 0.6, -0.94],
})
/** 그로기: 두 무릎이 꺾이고 솥이 옆으로 가라앉아 키가 준다 */
const SLUMP = pose(STAND, {
  hips: [-0.16, 0.6, 0, 0.08, 0.52, 0.16],
  spine: [0, 0.3, 0.06],
  chest: [0.06, 0.34, 0.08],
  head: [0.1, -0.1, 0.24],
  handR: [1.1, 0.78, 0.86],
  elbowR: [-0.4, 0.6, 1],
  handL: [0.98, 0.3, -0.84],
  elbowL: [-0.4, 0.6, -1],
  footR: [-0.5, ANKLE, 0.66, 0.6],
  footL: [-0.4, ANKLE, -0.66, -0.6],
})
/** 쓰러짐: 솥의 무게에 끌려 뒤로 젖혔다가, 앞으로 엎어지며 솥이 넘어간다 */
const REEL = pose(STAND, {
  hips: [-0.3, 1.12, 0, 0.14, 0.02, 0.08],
  spine: [0.05, 0.02, 0.05],
  chest: [0.12, 0.12, 0.08],
  head: [0.1, -0.5, 0.2],
  handR: [0.7, 2.1, 1.1],
  elbowR: [-0.4, -0.5, 1],
  handL: [0.9, 1.8, -0.9],
  footR: [-0.46, ANKLE, 0.5, 0.4],
  footL: [0.24, ANKLE, -0.5, -0.3],
})
const FALLEN = pose(SLUMP, {
  hips: [-0.34, 0.42, 0, 0.12, 0.84, 0.2],
  spine: [0.05, 0.46, 0.1],
  chest: [0.1, 0.5, 0.14],
  head: [0.2, -0.5, 0.3],
  handR: [1.24, 0.5, 1.02],
  handL: [1.14, 0.2, -0.96],
  footR: [-1.1, ANKLE, 0.5, 0.4],
  footL: [-1.0, ANKLE, -0.6, -0.5],
})
const FALL_TICKS = 84
const DEATH = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.85, pose: REEL, ease: 'out' },
    { at: 1.1, pose: REEL, ease: 'even' },
    { at: 1.6, pose: SLUMP, ease: 'in' },
    { at: 2, pose: FALLEN, ease: 'in' },
    { at: 3, pose: FALLEN, ease: 'even' },
  ],
  true,
)
const DEATH_STAGES = { windup: 24, strike: 38, recover: 22 }
const GAIT: Gait = { stance: 0.62, lift: 0.2, drag: 1, mid: 0 }

function daze(tick: number, ticks: number, out: Pose): void {
  mixPose(RAM, DAZED, smooth(clamp01(tick / 8)), out)
  mixPose(out, STAND, smooth(clamp01((tick - ticks + 34) / 34)), out)
}

export const cauldronKeeper: Visual = {
  height: 3,
  frame: FRAME,
  parts: PARTS,
  fallTicks: FALL_TICKS,
  core: 'keeperPot',
  cycle: (speed) => (speed > 5 ? 3.2 : 1.9),
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock, rage } = act
    const attack = attackOf(act)
    if (attack) {
      const { id, stages } = attack
      if (id === 'attack.oilPour') {
        sampleTrack(POUR, attack.tick, stages, 1.2, out)
        // 마지막 방울까지 솥을 턴다
        const late = attack.tick - stages.windup
        const shake = clamp01((late + 8) / 8) * clamp01((stages.strike + 10 - late) / 10)
        out[POSE_AT.chest + 1] += 0.05 * shake * Math.sin(late * 0.7)
        return
      }
      if (id === 'attack.potCharge') {
        // 벽에 부딪히면 회수가 길어진다. 그때는 멍하니 멎었다가 일어선다
        if (motion.endsWith('.recover') && ticks > CHARGE_RECOVER + 12) {
          daze(tick, ticks, out)
          return
        }
        sampleTrack(CHARGE, attack.tick, stages, 1.2, out)
        const { windup, strike } = stages
        if (attack.tick < LEAP_TICK) {
          // 뒷발로 바닥을 두 번 긁는다
          const paw = clamp01((attack.tick / windup - 0.42) / 0.4)
          const u = 2 * paw - Math.floor(2 * paw)
          if (paw > 0 && paw < 1) {
            out[POSE_AT.footR] += 0.34 * Math.sin(Math.PI * u) ** 2
            out[POSE_AT.footR + 1] += 0.14 * Math.max(Math.sin(TAU * u), 0)
          }
        } else if (attack.tick < windup + strike) {
          step(out, POSE_AT.footR, act, 0, GAIT, ANKLE, 0.85)
          step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE, 0.85)
        }
        return
      }
      sampleTrack(LADLE, attack.tick, stages, 1.2, out)
      return
    }
    if (motion === 'dead') {
      sampleTrack(DEATH, tick, DEATH_STAGES, 1, out)
      return
    }
    if (motion === 'groggy') {
      const total = ticks > 0 ? ticks : 300
      const down = smooth(clamp01(tick / 22)) * (1 - smooth(clamp01((tick - total + 48) / 48)))
      mixPose(STAND, SLUMP, down, out)
      out[POSE_AT.chest + 1] += 0.05 * down * breath(tick / 60, 1.8)
      out[POSE_AT.hips + 5] += 0.03 * down * breath(tick / 60 - 0.3, 2.9)
      return
    }
    if (motion === 'stagger' && ticks > CHARGE_RECOVER + 12) {
      daze(tick, ticks, out)
      return
    }
    if (motion === 'stagger') {
      mixPose(STAGGER, STAND, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
      return
    }
    mixPose(STAND, RAGE, smooth(rage), out)
    out[POSE_AT.hips + 1] += 0.02 * breath(clock, 3.4)
    out[POSE_AT.chest + 1] += 0.03 * breath(clock, 3.4)
    out[POSE_AT.chest + 2] += 0.02 * breath(clock, 5.7)
    out[POSE_AT.head] += 0.12 * breath(clock, 6.7)
    out[POSE_AT.handR + 1] += 0.04 * breath(clock - 0.5, 3.4)
    if (motion !== 'walk') return
    // 솥이 좌우로 크게 기울고, 디딘 발 쪽으로 온몸이 실린다
    const turn = TAU * act.phase
    const beat = 2 * act.phase
    const since = beat - Math.floor(beat)
    out[POSE_AT.hips + 1] -= 0.07 * (1 - since) ** 2 * smooth(clamp01(since / 0.12))
    out[POSE_AT.hips + 2] += 0.07 * Math.sin(turn + 0.4)
    out[POSE_AT.hips + 5] += 0.07 * Math.sin(turn + 0.4)
    out[POSE_AT.hips + 3] -= 0.1 * Math.cos(turn)
    out[POSE_AT.chest + 2] += 0.05 * Math.sin(turn - 0.5)
    out[POSE_AT.handR] -= 0.18 * Math.cos(turn - 0.4)
    step(out, POSE_AT.footR, act, 0, GAIT, ANKLE)
    step(out, POSE_AT.footL, act, 0.5, GAIT, ANKLE)
  },
}
