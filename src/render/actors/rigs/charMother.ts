// 숯어미(02의 10.5절, 04의 12.3절). 다리가 없다. 두 다리의 뼈가 뒤로 끌리는 자락 두 폭을 이끌고,
// 하려는 일을 자락이 먼저 보인다: 감으면 쓸기, 부풀면 재바람, 가라앉으면 그로기다.

import { CHAR_MOTHER } from '../../../data/bosses.ts'
import {
  type Act,
  breath,
  clamp01,
  sampleTrack,
  smooth,
  TAU,
  type Track,
  track,
} from '../motion.ts'
import { type Frame3, mixPose, POSE_AT, type Pose, pose } from '../skeleton.ts'
import { attackOf, limbs, part, type RigPart, SWELL, turned, type Visual } from './visual.ts'

const FRAME: Frame3 = {
  hipHalf: 0.16,
  // 자락의 윗폭과 끝폭
  thigh: 1.26,
  shin: 1.34,
  spineAt: 0.14,
  chestAt: 0.38,
  neck: [0.06, 0.55],
  shoulder: [0, 0.44, 0.36],
  upperArm: 0.62,
  lowerArm: 0.6,
  grip: 0,
  hangAt: 0,
  toolFree: true,
}
const arms = limbs(
  {
    upperArm: [1.25, 2.05, 1.25],
    lowerArm: [1.2, 2.1, 1.2],
    hand: [1.45, 1.35, 1.45],
    leg: [1, 1, 1],
  },
  { lowerArm: 'lowerArm', hand: 'charHand' },
)
  .filter(({ shape }) => shape !== 'thigh' && shape !== 'shin')
  .map((each): RigPart => (each.shape === 'hand' ? { ...each, shape: 'charHand' } : each))
/** 앞의 것일수록 끝까지 남는다. 가슴판이 깨지면 갇힌 숯불이 드러난다 */
const PLATES: RigPart[] = [
  part('charPlate', 'chest', 'none', true, {
    at: [0.36, 0.18, -0.09],
    scale: [1.2, 1.1, 1.15],
    basis: turned(-0.12, -0.12, 0.3),
    plate: 0,
  }),
  part('charPlate', 'chest', 'none', true, {
    at: [-0.37, 0.28, 0.14],
    scale: [1.2, 1.15, 1.2],
    basis: turned(2.7, -0.3),
    plate: 1,
  }),
  part('charPlate', 'hips', 'none', false, {
    at: [0.52, -0.5, 0.42],
    basis: turned(0.72, -0.42),
    scale: [1.2, 1.25, 1.25],
    plate: 2,
  }),
]
const PARTS: RigPart[] = [
  part('charSkirt', 'hips', 'none', false, { swells: true }),
  part('charWaist', 'spine', 'none', true),
  part('charTorso', 'chest', 'none', true),
  part('charHead', 'head', 'none', true),
  ...arms,
  part('charTrain', 'thighR'),
  part('charTrain', 'thighL'),
  part('charTail', 'shinR'),
  part('charTail', 'shinL'),
  ...PLATES,
]

/** 굽은 등에 긴 팔을 늘어뜨렸다. 두 자락이 뒤로 끌려 위에서 삼각형으로 보인다 */
const STAND = pose(null, {
  hips: [0, 1.42, 0, 0, 0.04, 0],
  spine: [0, 0.08, 0],
  chest: [0, 0.36, 0],
  head: [0, 0.0, 0],
  handR: [0.62, 1.2, 0.66],
  elbowR: [-0.7, 0, 0.8],
  handL: [0.62, 1.2, -0.66],
  elbowL: [-0.7, 0, -0.8],
  footR: [-1.95, 0.14, 0.52, 0.2],
  footL: [-1.95, 0.14, -0.52, -0.2],
})
/** 2막의 선 자세. 더 웅크리고 두 손을 치켜들고 자락을 넓게 벌렸다 */
const RAGE = pose(STAND, {
  hips: [0.04, 1.36, 0, 0, 0.12, 0],
  chest: [0, 0.34, 0],
  head: [0, -0.24, 0],
  handR: [0.72, 1.62, 0.78],
  handL: [0.72, 1.62, -0.78],
  footR: [-1.75, 0.16, 0.86, 0.3],
  footL: [-1.75, 0.16, -0.86, -0.3],
})

// ── 자락 쓸기: 몸을 감았다가 한 바퀴 돌며 자락으로 앞을 후린다. 돌림은 `SPIN`이 따로 준다 ──
const COIL = pose(STAND, {
  hips: [-0.1, 1.22, 0, 0, 0.12, 0],
  spine: [0.28, 0.12, 0],
  chest: [0.4, 0.26, 0],
  head: [-0.9, -0.1, 0],
  handR: [-0.1, 1.5, 0.72],
  handL: [0.62, 1.55, -0.1],
  footR: [-1.45, 0.14, 0.24, 0.1],
  footL: [-1.45, 0.14, -0.24, -0.1],
})
const FLING = pose(STAND, {
  hips: [0, 1.4, 0, 0, -0.04, 0],
  chest: [-0.2, 0.1, 0],
  head: [-0.3, -0.05, 0],
  handR: [0.1, 1.8, 1.25],
  elbowR: [-0.5, -0.4, 0.4],
  handL: [0.1, 1.8, -1.25],
  elbowL: [-0.5, -0.4, -0.4],
  footR: [-2.38, 0.62, 0.62, 0.5],
  footL: [-2.38, 0.62, -0.62, -0.5],
})
const SWEEP = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.5, pose: COIL, ease: 'soft' },
    { at: 0.74, pose: COIL, ease: 'even' },
    { at: 0.92, pose: FLING, ease: 'soft' },
    { at: 2, pose: FLING, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
/** 둘째 쓸기는 등 뒤를 친다. 첫 판정에서 이만큼 뒤가 둘째 판정이고, 타격 구간이 그만큼 길어진다 */
const AGAIN = CHAR_MOTHER.secondSweep.after
/** 몸이 돈 각. `late`는 판정에서 잰 틱이다. 판정 틱에 자락이 앞의 한가운데를 지난다 */
function spinOf(late: number, windup: number, encore: boolean): number {
  const time = 1 + late / windup
  if (time < 0.74) return 0.75 * smooth(clamp01(time / 0.55))
  if (time < 1) return 0.75 - (0.75 + Math.PI) * ((time - 0.74) / 0.26) ** 2
  // 판정을 지나 부채꼴의 끝까지 돌고, 남은 바퀴를 천천히 채워 다시 앞을 본다
  const past = -Math.PI - 1.45 * (1 - (1 - clamp01(late / 14)) ** 2)
  if (!encore) {
    const rest = smooth(clamp01((late - 10) / 34))
    return past + (-TAU - past) * rest
  }
  // 옆에서 한 번 힘을 모으고 같은 쪽으로 마저 돌아, 둘째 판정에 등 뒤의 한가운데를 지난다
  const on = clamp01((late - AGAIN + 12) / 12)
  if (on < 1)
    return past + 0.35 * smooth(clamp01((late - 12) / 12)) * (1 - on) - (past + TAU) * on * on
  const over = late - AGAIN
  return -TAU - 1.3 * smooth(clamp01(over / 10)) * (1 - smooth(clamp01((over - 12) / 34)))
}

// ── 숯덩이: 가슴의 숯불에서 퍼내 머리 위로 쳐든 뒤 던진다. 숯이 떨어지는 때가 판정이다 ──
const SCOOP = pose(STAND, {
  hips: [0.02, 1.32, 0, 0, 0.14, 0],
  spine: [0, 0.2, 0],
  chest: [0, 0.4, 0],
  head: [0, 0.34, 0],
  handR: [0.74, 1.86, 0.13],
  elbowR: [-0.2, -0.5, 1],
  handL: [0.74, 1.86, -0.13],
  elbowL: [-0.2, -0.5, -1],
})
const HOIST = pose(STAND, {
  hips: [-0.12, 1.5, 0, 0, -0.14, 0],
  spine: [0, -0.1, 0],
  chest: [0, -0.16, 0],
  head: [0, -0.2, 0],
  handR: [-0.2, 3.12, 0.44],
  elbowR: [0.4, 0, 1],
  handL: [-0.2, 3.12, -0.44],
  elbowL: [0.4, 0, -1],
  footR: [-1.7, 0.14, 0.7, 0.2],
  footL: [-1.7, 0.14, -0.7, -0.2],
})
const THROW = pose(STAND, {
  hips: [0.14, 1.32, 0, 0, 0.26, 0],
  spine: [0, 0.22, 0],
  chest: [0, 0.3, 0],
  head: [0, -0.4, 0],
  handR: [1.5, 1.72, 0.62],
  elbowR: [-0.2, 0.2, 1],
  handL: [1.5, 1.72, -0.62],
  elbowL: [-0.2, 0.2, -1],
  footR: [-1.9, 0.34, 0.6, 0.2],
  footL: [-1.9, 0.34, -0.6, -0.2],
})
/** 예고 가운데 손을 떠나는 때. vfx/charMother.ts가 이때부터 숯을 날린다 */
export const COAL_RELEASE = 0.58
const TOSS = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.24, pose: SCOOP, ease: 'soft' },
    { at: 0.46, pose: HOIST, ease: 'soft' },
    { at: 0.5, pose: HOIST, ease: 'even' },
    { at: COAL_RELEASE + 0.03, pose: THROW, ease: 'in' },
    { at: 1.2, pose: THROW, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)

// ── 재바람: 자락을 부풀리며 숨을 들이쉬고, 판정에서 몸을 접으며 내뿜는다 ──
const SWOLLEN = pose(STAND, {
  hips: [-0.06, 1.6, 0, 0, -0.1, 0],
  spine: [0, -0.12, 0],
  chest: [0, -0.24, 0],
  head: [0, -0.4, 0],
  handR: [-0.2, 1.86, 1.28],
  elbowR: [-0.6, -0.5, 0.2],
  handL: [-0.2, 1.86, -1.28],
  elbowL: [-0.6, -0.5, -0.2],
  footR: [-1.5, 1.0, 1.36, 1.25],
  footL: [-1.5, 1.0, -1.36, -1.25],
})
SWOLLEN[SWELL] = 0.3
const EXHALE = pose(STAND, {
  hips: [0.12, 1.24, 0, 0, 0.3, 0],
  spine: [0, 0.26, 0],
  chest: [0, 0.34, 0],
  head: [0, -0.5, 0],
  handR: [0.9, 1.3, 1.05],
  handL: [0.9, 1.3, -1.05],
  footR: [-1.95, 0.12, 0.95, 0.3],
  footL: [-1.95, 0.12, -0.95, -0.3],
})
EXHALE[SWELL] = -0.06
const WIND = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.72, pose: SWOLLEN, ease: 'soft' },
    { at: 0.88, pose: SWOLLEN, ease: 'even' },
    { at: 1, pose: EXHALE, ease: 'in' },
    { at: 2.2, pose: EXHALE, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)

const STAGGER = pose(STAND, {
  hips: [-0.16, 1.38, 0, 0.12, -0.12, 0.06],
  spine: [0.1, -0.1, 0.06],
  chest: [0.16, -0.14, 0.1],
  head: [0.2, -0.3, 0.2],
  handR: [0.1, 1.7, 0.95],
  handL: [0.5, 1.9, -0.8],
})
/** 그로기: 자락이 바닥에 퍼지고 두 손으로 겨우 버틴다. 키가 절반으로 준다 */
const SLUMP = pose(STAND, {
  hips: [0.1, 0.86, 0, 0, 0.3, 0.08],
  spine: [0.05, 0.3, 0.04],
  chest: [0.1, 0.36, 0.05],
  head: [0.1, 0.5, 0.16],
  handR: [1.28, 0.36, 0.56],
  elbowR: [-0.4, 0.5, 1],
  handL: [1.12, 0.36, -0.6],
  elbowL: [-0.4, 0.5, -1],
  footR: [-1.75, 0.07, 1.05, 0.3],
  footL: [-1.75, 0.07, -1.05, -0.3],
})
SLUMP[SWELL] = 0.14
/** 쓰러짐: 한 번 꼿꼿이 솟았다가 제 자락 위로 무너진다 */
const REEL = pose(HOIST, {
  hips: [-0.16, 1.5, 0, 0.1, -0.2, 0.06],
  chest: [0.1, -0.3, 0.1],
  head: [0.1, -0.5, 0.2],
  handR: [-0.1, 2.5, 1.0],
  handL: [0.3, 2.8, -0.7],
})
const FALLEN = pose(SLUMP, {
  hips: [0.2, 0.42, 0, 0.1, 0.62, 0.16],
  spine: [0.05, 0.4, 0.1],
  chest: [0.1, 0.36, 0.1],
  head: [0.2, 0.3, 0.3],
  handR: [1.7, 0.12, 0.7],
  handL: [1.4, 0.12, -0.85],
  footR: [-1.6, 0.05, 1.25, 0.4],
  footL: [-1.7, 0.05, -1.1, -0.4],
})
FALLEN[SWELL] = 0.2
const FALL_TICKS = 78
const DEATH: Track = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.8, pose: REEL, ease: 'out' },
    { at: 1.1, pose: REEL, ease: 'even' },
    { at: 2, pose: FALLEN, ease: 'in' },
    { at: 3, pose: FALLEN, ease: 'even' },
  ],
  true,
)
const DEATH_STAGES = { windup: 22, strike: 34, recover: 22 }

/** 골반의 수직축 둘레로 온몸을 돌린다. 발과 손은 몸의 좌표라 함께 돌려야 한다 */
function spin(out: Pose, angle: number, lag: number): void {
  out[POSE_AT.hips + 3] += angle
  for (const at of [POSE_AT.handR, POSE_AT.handL, POSE_AT.elbowR, POSE_AT.elbowL]) {
    turn(out, at, angle)
  }
  for (const at of [POSE_AT.footR, POSE_AT.footL]) {
    turn(out, at, lag)
    out[at + 3] += lag
  }
  // 한 바퀴 돈 각을 다음 동작이 되감지 않게 줄여 둔다
  out[POSE_AT.hips + 3] -= TAU * Math.round(out[POSE_AT.hips + 3] / TAU)
}
function turn(out: Pose, at: number, angle: number): void {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const [x, z] = [out[at], out[at + 2]]
  out[at] = x * c - z * s
  out[at + 2] = x * s + z * c
}

export const charMother: Visual = {
  height: 3.2,
  frame: FRAME,
  parts: PARTS,
  fallTicks: FALL_TICKS,
  cycle: () => 2.6,
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock, rage } = act
    const attack = attackOf(act)
    if (attack) {
      const { id, stages } = attack
      if (id === 'attack.ashWind') {
        sampleTrack(WIND, attack.tick, stages, 0.8, out)
        // 가득 부풀수록 떤다
        const full = out[SWELL] / 0.3
        if (full > 0) out[SWELL] += 0.03 * full * Math.sin(attack.tick * 0.9)
        return
      }
      if (id === 'attack.coalToss') {
        sampleTrack(TOSS, attack.tick, stages, 0.8, out)
        return
      }
      const { windup } = stages
      // 타격 구간의 길이는 뷰가 준다. 회수에서는 두 번 친 몫을 더한다
      const late = attack.tick - windup + (act.encore && motion.endsWith('.recover') ? AGAIN : 0)
      if (!act.encore || late < 0) sampleTrack(SWEEP, attack.tick, stages, 0.8, out)
      // 2막에는 자락을 거두지 않고 등 뒤까지 마저 후린 뒤에야 선다
      else mixPose(FLING, STAND, smooth(clamp01((late - AGAIN - 12) / 34)), out)
      // 팔과 몸통이 먼저 돌고 자락이 뒤따라 판정 틱에 앞의 한가운데를 지난다
      spin(out, spinOf(late + 1.5, windup, act.encore), spinOf(late, windup, act.encore))
      return
    }
    if (motion === 'dead') {
      sampleTrack(DEATH, tick, DEATH_STAGES, 1, out)
      return
    }
    if (motion === 'groggy') {
      const total = ticks > 0 ? ticks : 300
      const down = smooth(clamp01(tick / 22))
      const up = smooth(clamp01((tick - total + 44) / 44))
      mixPose(STAND, SLUMP, down * (1 - up), out)
      const heave = down * (1 - up)
      out[POSE_AT.chest + 1] += 0.06 * heave * breath(tick / 60, 1.7)
      out[POSE_AT.hips + 1] += 0.025 * heave * breath(tick / 60 - 0.2, 1.7)
      return
    }
    if (motion === 'stagger') {
      mixPose(STAGGER, STAND, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
      return
    }
    mixPose(STAND, RAGE, smooth(rage), out)
    out[POSE_AT.chest + 1] += 0.045 * breath(clock, 3.6)
    out[POSE_AT.head + 2] += 0.07 * breath(clock, 6.1)
    out[POSE_AT.handR + 1] += 0.05 * breath(clock - 0.4, 3.6)
    out[POSE_AT.handL + 1] += 0.05 * breath(clock - 0.9, 3.6)
    out[SWELL] += 0.025 * breath(clock - 0.3, 3.6)
    if (motion !== 'walk') return
    // 미끄러지듯 떠돈다. 몸이 좌우로 느리게 흔들리고 자락이 두 박자 늦게 물결친다
    const wave = TAU * act.phase
    const pull = Math.min(act.speed, 4) * 0.09
    out[POSE_AT.hips + 1] += 0.035 * Math.cos(2 * wave)
    out[POSE_AT.hips + 4] += 0.06
    out[POSE_AT.hips + 5] += 0.05 * Math.sin(wave)
    out[POSE_AT.chest + 2] -= 0.05 * Math.sin(wave - 0.7)
    out[POSE_AT.handR] += 0.16 * Math.sin(wave)
    out[POSE_AT.handL] -= 0.16 * Math.sin(wave)
    for (const at of [POSE_AT.footR, POSE_AT.footL]) {
      const sway = Math.sin(wave - 1.4 + (at === POSE_AT.footR ? 0 : 0.8))
      out[at] -= pull * act.dirX
      out[at + 1] += 0.06 + 0.06 * sway
      out[at + 2] += 0.16 * sway - pull * act.dirZ
    }
  },
}
