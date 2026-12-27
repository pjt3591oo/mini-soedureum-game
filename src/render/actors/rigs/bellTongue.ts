// 종의 혀(02의 10.4·10.5절, 04의 12.3절). 추에 허리부터 굳은 몸이 사슬에 매달려 흔들린다. 하려는 일은 추가 먼저 말한다:
// 뒤로 끌려 올라가면 진자, 곧게 들리면 추 찍기, 옆으로 넘어져 사슬이 늘어지면 그로기, 위로 감겨 올라가면 물러나기다.
// 기울기는 매단 자리에서 멀어진 만큼이다. 어느 쪽을 보고 있어도 자루의 위 끝은 매단 자리를 향한다.

import type { TongueView } from '../../../sim/view.ts'
import { TONGUE } from '../../build/bellTongueMesh.ts'
import { type Act, breath, clamp01, sampleTrack, smooth, track } from '../motion.ts'
import {
  BONE_INDEX,
  BONE_STRIDE,
  type Frame3,
  mixPose,
  POSE_AT,
  type Pose,
  pose,
  writeTurn,
} from '../skeleton.ts'
import { attackOf, limbs, part, type RigPart, turned, type Visual } from './visual.ts'

/** 손에 든 것이 없어 비는 `tool`의 칸. 자루의 이음매마다 더 꺾인 pitch와 roll이다 */
const BEND = POSE_AT.tool + 1
/** 추의 가운데가 바닥에서 뜬 높이(m)와, 몸의 뿌리에서 추까지 뒤로 물러난 거리 */
const HANG_Y = 0.98
const BEHIND = -0.3
const RODS = ['thighR', 'shinR', 'tool'] as const
/** 추에 묻힌 자루의 밑동 */
const ROOT = 0.56

const local = new Float32Array(9)

/** 비는 뼈 셋을 자루의 세 마디로 놓는다 */
function settle(p: Pose, bones: Float32Array): void {
  const hips = BONE_INDEX.hips * BONE_STRIDE
  let from = hips
  for (let i = 0; i < RODS.length; i++) {
    const o = BONE_INDEX[RODS[i]] * BONE_STRIDE
    writeTurn(local, 0, p[BEND], p[BEND + 1])
    const [ax, ay] = i === 0 ? [BEHIND, ROOT] : [0, TONGUE.rod]
    for (let k = 0; k < 3; k++) {
      bones[o + 9 + k] = bones[from + 9 + k] + bones[from + k] * ax + bones[from + 3 + k] * ay
    }
    for (let axis = 0; axis < 9; axis += 3) {
      for (let k = 0; k < 3; k++) {
        bones[o + axis + k] =
          bones[from + k] * local[axis] +
          bones[from + 3 + k] * local[axis + 1] +
          bones[from + 6 + k] * local[axis + 2]
      }
    }
    from = o
  }
}

const FRAME: Frame3 = {
  hipHalf: 0.2,
  thigh: 0.4,
  shin: 0.4,
  spineAt: 0.56,
  chestAt: 0.56,
  neck: [0.1, 0.72],
  shoulder: [0.02, 0.48, 0.56],
  upperArm: 0.76,
  lowerArm: 0.8,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle,
}

const PARTS: RigPart[] = [
  // 맨 위의 마디가 먼저다. 사슬이 이 행렬에 이어진다(`tip`)
  part('tongueRod', 'tool', 'none', true),
  part('tongueRod', 'shinR', 'none', true),
  part('tongueRod', 'thighR', 'none', true),
  part('tongueBall', 'hips', 'lower', false, { at: [BEHIND, 0, 0] }),
  part('tongueWaist', 'hips', 'lower', false, { at: [-0.04, 0.42, 0], scale: [1.15, 0.8, 1.15] }),
  part('tongueWaist', 'spine', 'lower', true, { at: [0, 0.06, 0] }),
  part('tongueTorso', 'chest', 'none', true),
  part('tongueHead', 'head', 'none', true),
  ...limbs({
    upperArm: [1.6, 2.62, 1.6],
    lowerArm: [1.5, 2.9, 1.5],
    hand: [1.5, 1.7, 1.5],
    leg: [1, 1, 1],
  }).filter(({ shape }) => shape !== 'thigh' && shape !== 'shin'),
  // 앞의 것일수록 끝까지 남는다. 가슴 앞, 왼쪽 등, 오른쪽 등이라 어느 쪽에서도 두 장이 보인다
  part('tonguePlate', 'chest', 'none', true, {
    at: [0.44, 0.26, 0],
    basis: turned(0, -0.08),
    scale: [1.3, 1.12, 1.25],
    plate: 0,
  }),
  part('tonguePlate', 'chest', 'none', true, {
    at: [-0.16, 0.5, -0.56],
    basis: turned(-1.95, -0.5, 0.1),
    scale: [1.3, 1.15, 1.25],
    plate: 1,
  }),
  part('tonguePlate', 'chest', 'none', true, {
    at: [-0.16, 0.5, 0.56],
    basis: turned(1.95, -0.5, -0.1),
    scale: [1.3, 1.15, 1.25],
    plate: 2,
  }),
]

/** 매달려 있다. 윗몸이 앞으로 기울고 두 팔이 늘어진다 */
const HUNG = pose(null, {
  hips: [0, HANG_Y, 0, 0, 0, 0],
  spine: [0, 0.34, 0],
  chest: [0, 0.3, 0],
  head: [0, -0.1, 0],
  handR: [0.92, 1.16, 0.66],
  elbowR: [-0.5, 0, 1],
  handL: [0.8, 1.06, -0.72],
  elbowL: [-0.5, 0, -1],
  footR: [0, 0.2, 0.2, 0],
  footL: [0, 0.2, -0.2, 0],
})
/** 생명이 절반 아래다. 추에서 몸을 뜯어내려는 듯 앞으로 뻗는다 */
const STRAIN = pose(HUNG, {
  spine: [0, 0.5, 0],
  chest: [0, 0.26, 0],
  head: [0, -0.44, 0],
  handR: [1.62, 1.72, 0.98],
  handL: [1.5, 1.4, -1.0],
})
/** 진자의 예고. 몸을 웅크려 추를 끌어안고 뒤로 끌려 올라간다 */
const DRAWN = pose(HUNG, {
  hips: [0, HANG_Y + 0.5, 0, 0, 0, 0],
  spine: [0, 0.1, 0],
  chest: [0, -0.12, 0],
  head: [0, -0.3, 0],
  handR: [0.1, 2.9, 1.2],
  elbowR: [-1, 0, 0.6],
  handL: [0.1, 2.9, -1.2],
  elbowL: [-1, 0, -0.6],
})
/** 쓸고 지나간다. 추가 앞서고 두 팔이 갈고리처럼 벌어진다 */
const SWEEP = pose(HUNG, {
  hips: [0, HANG_Y - 0.08, 0, 0, 0, 0],
  spine: [0, 0.6, 0],
  chest: [0, 0.4, 0],
  head: [0, -0.62, 0],
  handR: [1.2, 1.1, 1.34],
  elbowR: [-0.5, 0.6, 1],
  handL: [1.2, 1.1, -1.34],
  elbowL: [-0.5, 0.6, -1],
})
/** 끝에서 멎었다. 추가 바닥에 걸리고 윗몸이 앞으로 늘어져 등이 드러난다. 때릴 틈이다 */
const SPENT = pose(HUNG, {
  hips: [0, 0.74, 0, 0, 0, 0],
  spine: [0, 0.58, 0],
  chest: [0, 0.5, 0],
  head: [0, 0.26, 0],
  handR: [1.42, 0.34, 0.7],
  handL: [1.26, 0.3, -0.76],
})

// ── 추 찍기: 사슬이 감기며 곧게 들렸다가 그 자리에 떨어진다 ──
const HOISTED = pose(HUNG, {
  hips: [0, 3.1, 0, 0, -0.06, 0],
  spine: [0, 0.16, 0],
  chest: [0, -0.1, 0],
  head: [0, 0.3, 0],
  handR: [0.5, 5.2, 0.9],
  elbowR: [-0.4, 0.2, 1],
  handL: [0.5, 5.2, -0.9],
  elbowL: [-0.4, 0.2, -1],
})
const POUND = pose(HUNG, {
  hips: [0, 0.6, 0, 0, 0.04, 0],
  spine: [0, 0.66, 0],
  chest: [0, 0.52, 0],
  head: [0, 0.1, 0],
  handR: [1.36, 0.3, 1.1],
  handL: [1.36, 0.3, -1.1],
})
POUND[BEND] = -0.09
const SLAM = track(
  [
    { at: 0, pose: HUNG, ease: 'even' },
    { at: 0.68, pose: HOISTED, ease: 'soft' },
    { at: 0.9, pose: HOISTED, ease: 'even' },
    { at: 1, pose: POUND, ease: 'in' },
    { at: 2.25, pose: POUND, ease: 'even' },
    { at: 3, pose: SPENT, ease: 'soft' },
  ],
  true,
)

const STAGGER = pose(HUNG, {
  hips: [-0.1, HANG_Y, 0, 0.1, -0.14, 0.1],
  chest: [0.12, -0.1, 0.1],
  handR: [0.3, 1.8, 1.2],
  handL: [0.5, 1.6, -1.2],
})
/** 그로기: 사슬이 늘어져 추가 바닥에 누웠다. 자루는 뒤로 처지고 윗몸은 옆으로 쏟아졌다 */
const SLUMP = pose(HUNG, {
  hips: [0, 0.64, 0, 0.1, 0.16, 0.42],
  spine: [0, 0.56, 0.18],
  chest: [0.1, 0.5, 0.12],
  head: [0.2, 0.4, 0.1],
  handR: [1.0, 0.22, 1.5],
  handL: [1.34, 0.26, 0.1],
})
SLUMP[BEND] = -0.34
SLUMP[BEND + 1] = 0.06
/** 쓰러짐: 사슬이 끊겨 떨어지고 추가 옆으로 구르며 자루가 바닥에 눕는다 */
const SNAPPED = pose(SLUMP, {
  hips: [0, 0.68, 0, 0.1, -0.5, 1.0],
  spine: [0, 0.4, 0.2],
  chest: [0.1, 0.3, 0.1],
  handR: [0.7, 0.16, 1.9],
  handL: [1.1, 0.3, 0.9],
})
SNAPPED[BEND] = -0.12
SNAPPED[BEND + 1] = 0.14
const DEATH = track(
  [
    { at: 0, pose: HUNG, ease: 'even' },
    { at: 0.9, pose: STAGGER, ease: 'out' },
    { at: 1.4, pose: SLUMP, ease: 'in' },
    { at: 2.2, pose: SNAPPED, ease: 'in' },
    { at: 3, pose: SNAPPED, ease: 'even' },
  ],
  true,
)
const DEATH_STAGES = { windup: 30, strike: 30, recover: 36 }
/** 1막의 끝. 같은 자세로 더 빨리 쓰러지고, 끌려갈 때까지 누워 있는다(frame/tongueFall.ts) */
const DROP_STAGES = { windup: 14, strike: 18, recover: 1 }
/** 끌려가는 동안 두 팔이 뒤에 남는다. 종 밑에 닿을 때쯤 다 선다 */
const HAULED = pose(DRAWN, {
  hips: [0, 0.74, 0, 0, 0, 0],
  handR: [0.9, 0.5, 0.9],
  handL: [0.9, 0.5, -0.9],
})

/** 어깨가 선 자세에서 놓인 자리. 추가 기운 만큼 두 손을 함께 옮긴다 */
const SHOULDER = { x: 0.5, y: 1.55 }
/** 추가 움직이는 쪽의 뒤로 팔이 끌리는 거리(m) */
const TRAIL = 0.75
/** 물러날 때 종 안으로 끌려 들어가는 거리(m)와, 그동안 몸이 종 쪽으로 눕는 기울기(1 m마다 m). 누워야 들린 입술 밑을 지난다 */
const REEL = { reach: 6, lean: 2.3, drop: 0.1 }

/** 매단 자리로 기운 만큼 온몸을 기울이고 팔을 어깨에 매단다. 팔은 무게로 늘 아래를 본다 */
function hangFrom(act: Act, share: number, base: number, out: Pose): void {
  const h = POSE_AT.hips
  // 먼저 눕고, 누운 채 끌려 들어간다
  const laid = REEL.lean * smooth(clamp01(act.hoist / 0.45))
  const pulled = REEL.reach * clamp01((act.hoist - 0.2) / 0.8) ** 1.5
  const pitch = Math.atan(act.leanX * share + act.inX * laid)
  const roll = Math.atan(act.leanZ * share + act.inZ * laid)
  out[h + 4] += pitch
  out[h + 5] += roll
  const [sp, cp, sr, cr] = [Math.sin(pitch), Math.cos(pitch), Math.sin(roll), Math.cos(roll)]
  const { x, y } = SHOULDER
  const dx = x * cp + y * sp * cr - x
  const dy = -x * sp + y * cp * cr - y
  const dz = y * sr
  const lift = out[h + 1] - base
  out[h] += act.inX * pulled
  out[h + 1] += REEL.drop * act.hoist
  out[h + 2] += act.inZ * pulled
  for (const at of [POSE_AT.handR, POSE_AT.handL]) {
    out[at] += dx - TRAIL * act.swayX + act.inX * pulled
    out[at + 1] = Math.max(out[at + 1] + dy + lift, 0.16)
    out[at + 2] += dz - TRAIL * act.swayZ + act.inZ * pulled
  }
}

const rest = HUNG.slice()
/** 1막 끝의 장면에서 몸에 주는 동작의 이름. sim에는 없다 */
export const TONGUE_DROP = 'tongueDrop'

export const bellTongue: Visual = {
  height: 4.2,
  frame: FRAME,
  parts: PARTS,
  core: 'tongueBall',
  tip: 'tongueRod',
  fallTicks: 96,
  cycle: () => 1,
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock, rage } = act
    // 숨이 아니라 사슬의 흔들림이다. 두 주기가 서로 달라 되풀이가 눈에 띄지 않는다
    mixPose(HUNG, STRAIN, 0.75 * rage, rest)
    rest[POSE_AT.hips + 4] += 0.035 * breath(clock, 5.3)
    rest[POSE_AT.hips + 5] += 0.045 * breath(clock, 3.9)
    rest[POSE_AT.chest + 1] += 0.04 * breath(clock, 3.1)
    rest[POSE_AT.handR] += 0.1 * breath(clock + 0.5, 5.3)
    rest[POSE_AT.handL] += 0.1 * breath(clock + 0.8, 5.3)
    rest[POSE_AT.head] += 0.12 * breath(clock, 6.7) + 0.02 * rage * Math.sin(clock * 31)

    const attack = attackOf(act)
    let share = 1
    /** 손의 자리를 적은 자세의 추 높이. 여기서 더 오르내린 만큼만 손을 옮긴다 */
    let base = 0
    if (motion === 'dead') {
      sampleTrack(DEATH, tick, DEATH_STAGES, 1, out)
      share = 1 - smooth(clamp01(tick / 30))
      base = out[POSE_AT.hips + 1]
    } else if (motion === 'groggy') {
      const total = ticks > 0 ? ticks : 300
      const down = smooth(clamp01(tick / 28))
      const up = smooth(clamp01((tick - total + 50) / 50))
      const weight = down * (1 - up)
      mixPose(rest, SLUMP, weight, out)
      out[POSE_AT.chest + 1] += 0.05 * weight * breath(clock, 2.4)
      share = 1 - 0.7 * weight
      base = out[POSE_AT.hips + 1]
    } else if (motion === 'stagger') {
      mixPose(STAGGER, rest, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
      base = out[POSE_AT.hips + 1]
    } else if (motion === TONGUE_DROP) {
      sampleTrack(DEATH, tick, DROP_STAGES, 1, out)
      if (act.hoist > 0) mixPose(out, HAULED, smooth(clamp01(act.hoist / 0.5)), out)
      share = 1 - smooth(clamp01(tick / 14))
      base = out[POSE_AT.hips + 1]
    } else if (motion === 'withdraw') {
      // 몸을 웅크린다. 종 안으로 끌려 들어가는 것은 `hoist`가 한다
      const t = clamp01(tick / Math.max(ticks, 1))
      mixPose(rest, DRAWN, smooth(clamp01(t * 3)), out)
      base = out[POSE_AT.hips + 1]
      share = 1 - smooth(t)
    } else if (attack?.id === 'attack.tongueSlam') {
      sampleTrack(SLAM, attack.tick, attack.stages, 0.4, out)
      base = out[POSE_AT.hips + 1]
      // 다 들린 채 버티는 동안 사슬이 떤다
      const held = clamp01((base - 2.4) / 0.7)
      out[POSE_AT.hips + 5] += 0.03 * held * Math.sin(attack.tick * 0.7)
      share = 1 - 0.8 * smooth(clamp01((base - HANG_Y) / 1.6))
    } else if (attack) {
      const { windup, strike, recover } = attack.stages
      const drawn = smooth(clamp01(attack.tick / (0.8 * windup)))
      const late = attack.tick - windup
      if (late < 0) {
        mixPose(rest, DRAWN, drawn, out)
        // 놓기 직전의 떨림
        out[POSE_AT.hips + 5] += 0.025 * drawn * Math.sin(attack.tick * 0.9)
        share = 1 + 0.35 * drawn
      } else if (late < strike) {
        mixPose(DRAWN, SWEEP, smooth(clamp01(late / (0.22 * strike))), out)
        share = 1.35 - 0.35 * smooth(clamp01(late / (0.3 * strike)))
      } else {
        const t = late - strike
        const down = smooth(clamp01(t / 22))
        const up = smooth(clamp01((t - recover + 40) / 40))
        mixPose(SWEEP, SPENT, down, out)
        if (up > 0) mixPose(out, rest, up, out)
        // 멎은 추가 몇 번 더 흔들리다 선다
        out[POSE_AT.hips + 4] += 0.16 * Math.exp(-t / 24) * Math.sin(t * 0.21) * down
      }
      base = out[POSE_AT.hips + 1]
    } else {
      out.set(rest)
      base = out[POSE_AT.hips + 1]
    }
    hangFrom(act, share, base, out)
  },
}

/** 매단 자리에서 1 m 멀어질 때 자루의 위 끝이 되기우는 양. 띠의 끝 30 m에서 32°다 */
export const LEAN_PER_METRE = 0.021
const LEAN_MAX = 0.66
/** 이만큼 빠르면(m/s) 팔이 다 끌린다 */
const FULL_SWAY = 26
const SWAY_SECONDS = 0.09

/** 종에서 나오고 들어가는 데 걸리는 시간(초) */
const REEL_SECONDS = { out: 0.75, in: 1.1 }
/** 종 안에 숨은 것으로 보는 거리. 아가리에서 나간 만큼이다(m) */
const AT_MOUTH = 1.5
/** 물러나는 추가 눕기 시작하는 거리(m) */
const REEL_FROM = 9

/**
 * 2막에 종 안에 숨어 있어야 하는가. 아가리에 멈춰 있을 때만이다.
 * 쓰러져 되살아난 뒤 싸움이 다시 열리기 전에는 보스의 뷰가 없어 `body`로 안다
 */
export const isTongueInside = (
  tongue: TongueView | undefined,
  body?: Readonly<{ hidden?: boolean }>,
): boolean =>
  tongue
    ? tongue.hidden && tongue.stage === 'still' && Math.abs(tongue.out) < AT_MOUTH
    : !!body?.hidden

interface TongueCueView {
  readonly boss: { readonly tongue?: TongueView } | null
  readonly enemies?: readonly Readonly<{ alive: boolean; id: string; hidden?: boolean }>[]
}

/**
 * 자리에서 읽은 기울기와 끌림, 종 안으로 물러난 정도를 `act`에 적는다. 매단 자리를 모르면 처음 본 자리로 삼는다.
 * `bell`은 종의 가운데다
 */
export function createTongueCue(bell: Readonly<{ x: number; z: number }> | null = null) {
  let anchor: { x: number; z: number } | null = null
  let last: { x: number; z: number; now: number } | null = null
  let tongue: TongueView | undefined
  let body: Readonly<{ hidden?: boolean }> | undefined
  let [velX, velZ] = [0, 0]
  let hoist = 0
  return {
    /** 뷰에서 매단 자리와 흔들림의 단계를 읽는다. `steer`보다 먼저 부른다 */
    cue({ boss, enemies = [] }: TongueCueView) {
      tongue = boss?.tongue
      body = enemies.find(({ alive, id }) => alive && id === 'boss.bellTongue')
      if (tongue) anchor = tongue.hang
    },
    steer(act: Act, x: number, z: number, facing: number, now: number, fresh: boolean) {
      anchor ??= { x, z }
      const seconds = last ? Math.max(now - last.now, 0) / 60 : 0
      if (fresh || !last) [velX, velZ] = [0, 0]
      else if (seconds > 0) {
        const follow = 1 - Math.exp(-seconds / SWAY_SECONDS)
        velX += ((x - last.x) / seconds - velX) * follow
        velZ += ((z - last.z) / seconds - velZ) * follow
      }
      last = { x, z, now }
      const [cos, sin] = [Math.cos(facing), Math.sin(facing)]
      const [toX, toZ] = [anchor.x - x, anchor.z - z]
      const away = Math.hypot(toX, toZ) || 1
      const lean = Math.min(away * LEAN_PER_METRE, LEAN_MAX) / away
      act.leanX = lean * (toX * cos + toZ * sin)
      act.leanZ = lean * (toZ * cos - toX * sin)
      const speed = Math.hypot(velX, velZ)
      const sway = Math.min(speed / FULL_SWAY, 1) / Math.max(speed, 1e-3)
      act.swayX = sway * (velX * cos + velZ * sin)
      act.swayZ = sway * (velZ * cos - velX * sin)

      const isInside = isTongueInside(tongue, body)
      if (tongue?.stage === 'withdraw') {
        // 먼 끝에서 돌아올 때는 끌려오다가 아가리에 가까워져서야 눕는다
        const near = 1 - clamp01((Math.abs(tongue.out) - AT_MOUTH) / REEL_FROM)
        hoist = Math.max(hoist, clamp01(tongue.stage01) * near)
      } else if (fresh) hoist = isInside ? 1 : 0
      else if (isInside) hoist = Math.min(hoist + seconds / REEL_SECONDS.in, 1)
      else hoist = Math.max(hoist - seconds / REEL_SECONDS.out, 0)
      act.hoist = hoist
      const [inX, inZ] = bell ? [bell.x - x, bell.z - z] : [0, -1]
      const far = Math.hypot(inX, inZ) || 1
      act.inX = (inX * cos + inZ * sin) / far
      act.inZ = (inZ * cos - inX * sin) / far
    },
  }
}
