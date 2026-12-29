// 굴림바퀴(02의 10.6절, 04의 12.3절). 물레바퀴가 굴대의 두 팔을 짚고 일어섰다. 몸(골반)은 기울기만 하고 바퀴는
// 그 안에서 돈다: 제자리에서 돌기 시작하면 구르고, 두 팔을 벌리며 돌면 둘레를 갈고, 옆으로 누우면 넘어진 것이다.
// 작은 바퀴(enemy.wheelet)는 같은 뼈대에 이 빠진 짐수레 바퀴를 끼우고 끊긴 사슬을 끈다.
import { ATTACKS } from '../../../data/enemies.ts'
import { WHEEL } from '../../build/delveBossMesh.ts'
import {
  type Act,
  breath,
  clamp01,
  mixPose,
  POSE_AT,
  type Pose,
  sampleTrack,
  smooth,
  TAU,
  track,
} from '../motion.ts'
import { BONE_INDEX, BONE_STRIDE, type Frame3, pose, writeTurn } from '../skeleton.ts'
import { attackOf, part, type RigPart, turned, type Visual } from './visual.ts'

/** 바퀴가 돈 각과, 통의 틈이 달아오른 정도 */
const SPIN = POSE_AT.chain
const HEAT = POSE_AT.chain + 1

const local = new Float32Array(9)
/** 바퀴는 골반의 축에서 돈다. 앞으로 구르는 쪽이 양수다 */
function settle(p: Pose, bones: Float32Array): void {
  const from = BONE_INDEX.hips * BONE_STRIDE
  const to = BONE_INDEX.tool * BONE_STRIDE
  writeTurn(local, 0, p[SPIN], 0)
  for (let axis = 0; axis < 3; axis++) {
    for (let k = 0; k < 3; k++) {
      bones[to + axis * 3 + k] =
        bones[from + k] * local[axis * 3] +
        bones[from + 3 + k] * local[axis * 3 + 1] +
        bones[from + 6 + k] * local[axis * 3 + 2]
    }
  }
  for (let k = 9; k < 12; k++) bones[to + k] = bones[from + k]
}

const FRAME: Frame3 = {
  hipHalf: 0.3,
  thigh: 0.6,
  shin: 0.6,
  spineAt: 0,
  chestAt: 0,
  neck: [0, 0],
  shoulder: [0, 0, WHEEL.half + 0.4],
  upperArm: 0.98,
  lowerArm: 0.96,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle,
}
const TURNING: RigPart[] = [
  ...Array.from({ length: 8 }, (_, i) =>
    part('millRim', 'tool', 'none', true, {
      basis: turned(0, (i * TAU) / 8),
    }),
  ),
  ...Array.from({ length: 4 }, (_, i) =>
    part('millSpoke', 'tool', 'none', true, {
      basis: turned(0, ((i + 0.5) * TAU) / 8),
    }),
  ),
  part('millHub', 'tool', 'none', true),
]
/** 테에 덧댄 외피판 셋. 도는 동안에도 불룩한 마디로 셀 수 있다 */
const PLATES: RigPart[] = [0, 1, 2].map((plate) => {
  const angle = (plate * TAU) / 3 + TAU / 16
  return part('lumpPlate', 'tool', 'none', true, {
    at: [(WHEEL.felloe + 0.2) * Math.cos(angle), -(WHEEL.felloe + 0.2) * Math.sin(angle), 0],
    basis: turned(0, angle),
    scale: [1.7, 1.15, 1.75],
    plate,
  })
})
const PARTS: RigPart[] = [
  ...TURNING,
  ...(['R', 'L'] as const).flatMap((side) => [
    part('upperArm', `upperArm${side}`, 'upper', true, { scale: [2.5, 3.2, 2.5] }),
    part('lowerArm', `lowerArm${side}`, 'upper', true, { scale: [2.6, 3.4, 2.6] }),
    part('lumpMaul', `hand${side}`, 'none', true, { scale: [1.05, 0.95, 1.05] }),
  ]),
  ...PLATES,
]

const R = WHEEL.outer
/** 두 주먹으로 바닥을 짚고 섰다 */
const STAND = pose(null, {
  hips: [0, R, 0, 0, 0, 0.05],
  handR: [0.42, 0.42, 1.5],
  elbowR: [-0.6, 0.3, 1],
  handL: [0.5, 0.42, -1.42],
  elbowL: [-0.6, 0.3, -1],
  footR: [0, 0.9, 0.3, 0],
  footL: [0, 0.9, -0.3, 0],
})
/** 몸을 뒤로 물리고 두 팔로 바닥을 밀어 붙든다 */
const BRACE = pose(STAND, {
  hips: [-0.3, R, 0, 0, 0, 0],
  handR: [0.72, 0.4, 1.32],
  handL: [0.72, 0.4, -1.32],
  elbowR: [-0.4, 0.6, 1],
  elbowL: [-0.4, 0.6, -1],
})
/** 구르는 동안 두 팔은 굴대에 붙어 뒤로 날린다 */
const ROLL = pose(STAND, {
  hips: [0, R, 0, 0, 0, 0],
  handR: [-1.1, R + 0.7, 1.36],
  elbowR: [-0.3, 0.2, 1],
  handL: [-1.1, R + 0.7, -1.36],
  elbowL: [-0.3, 0.2, -1],
})
/** 갈기. 두 팔을 벌려 균형을 잡는다 */
const GRIND = pose(STAND, {
  hips: [0, R + 0.06, 0, 0, 0, 0],
  handR: [0.2, R + 0.6, 2.5],
  elbowR: [0, -0.4, 1],
  handL: [0.2, R + 0.6, -2.5],
  elbowL: [0, -0.4, -1],
})
const GRIND_LOW = pose(GRIND, {
  hips: [0, R - 0.04, 0, 0, 0, 0],
  handR: [0.1, R - 0.5, 2.6],
  handL: [0.1, R - 0.5, -2.6],
})
/** 옆으로 넘어졌다. 한 팔은 깔리고 한 팔은 허공을 젓는다 */
const FALLEN = pose(STAND, {
  hips: [0, 0.98, 0.3, 0, 0, 1.3],
  handR: [0.7, 0.4, 1.5],
  elbowR: [-0.6, 0.2, 0.6],
  handL: [0.5, 2.7, -0.7],
  elbowL: [-0.4, 0.8, -0.6],
})
const GRINDING = track(
  [
    { at: 0, pose: STAND, ease: 'even' },
    { at: 0.5, pose: GRIND, ease: 'soft' },
    { at: 0.92, pose: GRIND, ease: 'even' },
    { at: 1.1, pose: GRIND_LOW, ease: 'in' },
    { at: 2.2, pose: GRIND_LOW, ease: 'even' },
    { at: 3, pose: STAND, ease: 'soft' },
  ],
  true,
)
const STAGGER = pose(STAND, {
  hips: [-0.1, R, 0, 0.06, 0, 0.24],
  handL: [0.2, 2.3, -1.5],
})
const FALL_TICKS = 84

/** 옆으로 누운 정도 `down`으로 몸을 눕힌다. 다 눕기 전에 한 번 튄다 */
function topple(down: number, clock: number, out: Pose): void {
  mixPose(STAND, FALLEN, down, out)
  // 눕는 동안에도 테가 땅에 닿아 있다
  const roll = out[POSE_AT.hips + 5]
  out[POSE_AT.hips + 1] = Math.max(Math.cos(roll) * R + Math.sin(Math.abs(roll)) * WHEEL.half, 0.75)
  out[POSE_AT.handL] += 0.4 * down * breath(clock, 1.3)
  out[POSE_AT.handL + 1] += 0.24 * down * breath(clock + 0.3, 0.9)
}

export const millWheel: Visual = {
  height: 2 * R,
  frame: FRAME,
  parts: PARTS,
  fallTicks: FALL_TICKS,
  core: 'millHub',
  cycle: () => TAU * R,
  crack: (pose) => pose[HEAT],
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock, rage } = act
    const rolled = TAU * act.phase
    const attack = attackOf(act)
    let extra = 0
    let heat = 0.36 + 0.3 * smooth(rage) + 0.06 * breath(clock, 1.6)
    if (motion === 'dead') {
      const t = clamp01(tick / 46)
      topple(t * t * (1 + 0.16 * Math.sin(Math.PI * t)), clock, out)
      extra = 9 * (1 - (1 - clamp01(tick / FALL_TICKS)) ** 2)
      heat = 1
    } else if (motion === 'attack.wheelRoll.bounce') {
      // 벽에 눌렸다가 튀어 나온다. 다음 구르기까지 꼭 한 바퀴를 헛돈다
      const t = ticks > 0 ? clamp01(tick / ticks) : 1
      const squash = Math.sin(Math.PI * Math.min(1.6 * t, 1)) * (1 - t)
      out.set(ROLL)
      out[POSE_AT.hips] -= 0.3 * squash
      out[POSE_AT.hips + 1] += 0.34 * Math.sin(Math.PI * t) * (1 - 0.5 * t)
      out[POSE_AT.hips + 5] += 0.16 * Math.sin(TAU * t) * (1 - t)
      extra = TAU * smooth(t)
      heat = 1
    } else if (attack?.id === 'attack.wheelRoll') {
      const { windup, strike, recover } = attack.stages
      if (motion.endsWith('.windup')) {
        const t = clamp01(attack.tick / windup)
        mixPose(STAND, BRACE, smooth(clamp01(t / 0.35)), out)
        if (t > 0.86) mixPose(out, ROLL, smooth((t - 0.86) / 0.14), out)
        // 제자리에서 헛돌며 빨라진다. 꼭 네 바퀴라 구르기로 이어진다
        extra = 4 * TAU * t ** 2.2
        out[POSE_AT.hips + 1] += 0.03 * t * Math.abs(Math.sin(attack.tick * 0.9))
        out[POSE_AT.hips + 5] += 0.03 * t * Math.sin(attack.tick * 1.3)
        heat = 0.5 + 0.5 * t
      } else if (motion.endsWith('.recover')) {
        const since = attack.tick - windup - strike
        const down =
          smooth(clamp01(since / 20)) * (1 - smooth(clamp01((since - recover + 44) / 44)))
        topple(down, clock, out)
        // 누운 채 헛돌다 멎는다
        extra = 7 * TAU * (1 - (1 - clamp01(since / recover)) ** 2.4)
        heat = Math.max(heat, 0.95 * down)
      } else {
        out.set(ROLL)
        out[POSE_AT.hips + 5] += 0.05 * Math.sin(rolled * 0.5)
        out[POSE_AT.hips + 1] += 0.04 * Math.abs(Math.sin(rolled * 2))
        heat = 1
      }
    } else if (attack) {
      sampleTrack(GRINDING, attack.tick, attack.stages, 1, out)
      const total = attack.stages.windup + attack.stages.strike + attack.stages.recover
      const t = clamp01(attack.tick / total)
      // 판정 무렵 가장 빠르고, 다 돌면 제자리다
      extra = 8 * TAU * smooth(t)
      heat = 0.5 + 0.5 * Math.sin(Math.PI * t)
    } else if (motion === 'groggy') {
      const total = ticks > 0 ? ticks : 300
      const down = smooth(clamp01(tick / 22)) * (1 - smooth(clamp01((tick - total + 50) / 50)))
      topple(down, clock, out)
      extra = 3 * TAU * (1 - (1 - clamp01(tick / total)) ** 2)
      heat = Math.max(heat, 0.95 * down)
    } else if (motion === 'stagger') {
      mixPose(STAGGER, STAND, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
    } else {
      out.set(STAND)
      out[POSE_AT.hips + 5] += 0.04 * breath(clock, 3.3)
      if (motion === 'walk' || motion === 'run') {
        // 한 팔씩 번갈아 짚으며 끌고 간다
        for (const [at, shift] of [
          [POSE_AT.handR, 0],
          [POSE_AT.handL, 0.5],
        ] as const) {
          const u = act.phase * 7 + shift
          const t = u - Math.floor(u)
          out[at] += t < 0.6 ? 0.5 - (t / 0.6) * 1.1 : -0.6 + smooth((t - 0.6) / 0.4) * 1.1
          out[at + 1] += t < 0.6 ? 0 : 0.34 * Math.sin((Math.PI * (t - 0.6)) / 0.4)
        }
        out[POSE_AT.hips + 5] += 0.07 * Math.sin(TAU * act.phase * 7)
      } else extra = 0.1 * breath(clock, 4.1)
    }
    out[SPIN] = rolled + extra
    out[HEAT] = heat
  },
}

// ── 작은 바퀴 ──
const DASH_LEAD = ATTACKS['attack.wheeletDash'].travel.leadTicks
const SMALL = 0.38
const LOW = R * SMALL
/** 바퀴와 굴대에 끌리는 사슬. 사슬은 돌지 않고 앞치마의 뼈처럼 늘 아래로 처진다 */
const SMALL_PARTS: RigPart[] = [
  part('wheeletRim', 'tool', 'none', true),
  part('wheeletHub', 'tool', 'none', true),
  part('wheeletDrag', 'drape', 'none', true),
]
const SMALL_STAND = pose(null, {
  hips: [0, LOW, 0, 0, 0, 0],
  handR: [0, 1, 1],
  elbowR: [-1, 0, 1],
  handL: [0, 1, -1],
  elbowL: [-1, 0, -1],
  footR: [0, 0.2, 0.3, 0],
  footL: [0, 0.2, -0.3, 0],
})
export const wheelet: Visual = {
  height: 2 * LOW,
  frame: FRAME,
  parts: SMALL_PARTS,
  cycle: () => TAU * LOW,
  crack: (pose) => pose[HEAT],
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock } = act
    const attack = attackOf(act)
    out.set(SMALL_STAND)
    let extra = 0
    let heat = 0.6
    let down = 0
    let hop = 0
    if (attack) {
      const { windup, strike } = attack.stages
      const late = attack.tick - windup - strike
      if (attack.tick < windup) {
        // 뒤로 물러나 헛돌며 떨다가, 다 차기 조금 전에 굴러 나간다
        const t = clamp01(attack.tick / (windup - DASH_LEAD))
        extra = 3 * TAU * t * t
        out[POSE_AT.hips] += 0.07 * Math.sin(Math.PI * clamp01(4 * t)) - 0.2 * smooth(t)
        out[POSE_AT.hips + 5] += 0.07 * t * Math.sin(attack.tick * 1.4)
        out[POSE_AT.drape] = -0.5 * t + 0.14 * t * Math.sin(attack.tick * 1.9)
        hop = 0.03 * t * Math.abs(Math.sin(attack.tick * 0.9))
        heat = 0.6 + 0.4 * t
      } else if (late < 0) {
        // 사슬이 뒤로 곧게 날린다
        out[POSE_AT.drape] = 1.0 + 0.16 * Math.sin(attack.tick * 1.3)
        hop = 0.05 * Math.abs(Math.sin(attack.tick * 0.5))
        heat = 1
      } else if (attack.stages.recover > 60) {
        // 빗나가 멈춘 동안에는 넘어져 있다
        down =
          smooth(clamp01(late / 14)) *
          (1 - smooth(clamp01((late - attack.stages.recover + 20) / 20)))
        // 다 눕기 전에 동전처럼 떤다
        const ring = Math.exp(-late / 16)
        out[POSE_AT.hips + 5] -= 0.3 * ring * down * Math.abs(Math.sin(late * 0.42))
        out[POSE_AT.hips + 3] += 0.4 * ring * Math.sin(late * 0.3)
      }
    } else if (motion === 'stagger' || motion === 'groggy') {
      down = 0.5 * (1 - smooth(ticks > 0 ? clamp01(tick / ticks) : 0))
      out[POSE_AT.drape + 1] = 0.6 * down
    } else if (motion === 'idle') {
      // 선 채로 넘어질 듯 기울다가 앞뒤로 조금 굴러 바로 선다
      extra = 0.22 * breath(clock, 2.3)
      out[POSE_AT.hips] += LOW * extra
      out[POSE_AT.hips + 3] += 0.12 * breath(clock, 3.1)
      out[POSE_AT.hips + 5] += 0.15 * breath(clock, 1.7)
      out[POSE_AT.drape] = -0.2 * breath(clock + 0.3, 2.3)
      out[POSE_AT.drape + 1] = -0.12 * breath(clock - 0.2, 1.7)
    } else {
      // 이 빠진 자리가 땅에 닿을 때마다 덜컥 내려앉았다 튀고, 그때마다 반대로 기운다
      const turn = TAU * act.phase
      const jolt = Math.max(Math.cos(turn), 0) ** 6
      hop = 0.06 * Math.max(Math.sin(turn), 0) - 0.03 * jolt
      out[POSE_AT.hips + 3] += 0.09 * Math.sin(turn - 0.6)
      out[POSE_AT.hips + 5] += 0.15 * Math.sin(turn) + 0.05 * breath(clock, 0.8)
      out[POSE_AT.drape] = 0.4 + 0.24 * Math.sin(2 * turn - 0.8)
      out[POSE_AT.drape + 1] = -0.2 * Math.sin(turn - 0.9)
    }
    const roll = out[POSE_AT.hips + 5] + 1.35 * down
    out[POSE_AT.hips + 5] = roll
    out[POSE_AT.hips + 1] =
      hop + Math.cos(roll) * LOW + Math.sin(Math.abs(roll)) * WHEEL.half * SMALL
    out[SPIN] = TAU * act.phase + extra
    out[HEAT] = heat
  },
}
