// 큰풀무(02의 10.3·10.5절, 04의 12.3절). 몸통은 터의 북쪽 끝에 박혀 서 있고 주둥이만 돈다. 하려는 일은 모두
// 주름이 보인다: 부풀면 찬바람, 꺼져 가는 만큼 남은 바람이 줄고, 다시 울컥 부풀면 돌풍, 높이 들리면 주름 찍기다.
// 주름이 다 접힌 동안에만 뒤의 몸통과 균열이 드러난다.

import type { SimView } from '../../../sim/view.ts'
import { FOLD } from '../../build/greatBellowsMesh.ts'
import { type Act, breath, clamp01, sampleTrack, smooth, type Track, track } from '../motion.ts'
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
import { attackOf, limbs, part, type RigPart, SWELL, turned, type Visual } from './visual.ts'

/** 주둥이의 굴대. 몸의 가운데에서 앞으로 잰다. 여기서 1 m 앞이 바람이 나오는 곳이다 */
export const NOZZLE = { x: 3.1, y: 0.82, reach: 1.05 }
/** 주둥이가 돌 수 있는 각(라디안) */
export const NOZZLE_TURN = 1.35

/** 손에 든 것이 없어 비는 `tool`의 칸. 주름이 펴진 정도(0 접힘, 1 가득)와 통째로 들린 높이(m)다 */
export const FILL = POSE_AT.tool + 1
const LIFT = POSE_AT.tool + 2

/** 주름 다섯. 앞에서 뒤로 넓고 높아진다. `x`는 다 폈을 때의 자리, `shut`은 접었을 때의 자리(m)다 */
const FOLDS = [
  { bone: 'tool', x: 1.24, shut: 1.02, half: 0.74, height: 1.12 },
  { bone: 'hang', x: 0.7, shut: 0.52, half: 1.02, height: 1.5 },
  { bone: 'thighR', x: 0.12, shut: 0.02, half: 1.32, height: 1.9 },
  { bone: 'shinR', x: -0.5, shut: -0.5, half: 1.62, height: 2.3 },
  { bone: 'spine', x: -1.16, shut: -1.02, half: 1.9, height: 2.7 },
] as const
const SILL = 0.68
/** 접힌 주름이 앞으로 누운 각 */
const SHUT = 1.12
const HIPS_X = -1.78

/** `fill`에서 그 주름이 펴진 정도. 뒤의 큰 주름부터 눕는다 */
const openOf = (fill: number, index: number) =>
  fill <= 1 ? smooth(clamp01(fill * 1.32 - 0.32 * (index / 4))) : fill
const leanOf = (open: number) => SHUT + (-0.05 - SHUT) * open

/** 남는 뼈를 주름과 주둥이의 자리로 옮긴다 */
function settle(p: Pose, bones: Float32Array): void {
  const fill = p[FILL]
  for (let i = 0; i < FOLDS.length; i++) {
    const { bone, x, shut } = FOLDS[i]
    const open = openOf(fill, i)
    const o = BONE_INDEX[bone] * BONE_STRIDE
    writeTurn(bones, 0, leanOf(open), 0, o)
    bones[o + 9] = shut + (x - shut) * Math.min(open, 1.1)
    bones[o + 10] = SILL + p[LIFT] * (0.35 + 0.65 * (i / 4))
    bones[o + 11] = 0
  }
  const head = BONE_INDEX.head * BONE_STRIDE
  writeTurn(bones, p[POSE_AT.head], p[POSE_AT.head + 1], p[POSE_AT.head + 2], head)
  bones[head + 9] = NOZZLE.x
  bones[head + 10] = NOZZLE.y
  bones[head + 11] = 0
  const root = BONE_INDEX.drape * BONE_STRIDE
  writeTurn(bones, 0, 0, 0, root)
  bones.fill(0, root + 9, root + 12)
}

const FRAME: Frame3 = {
  hipHalf: 0.3,
  thigh: 0.8,
  shin: 0.8,
  spineAt: 0.35,
  chestAt: 0.45,
  neck: [0, 0.9],
  shoulder: [0.02, 0.5, 1.36],
  upperArm: 1.2,
  lowerArm: 1.28,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle,
}
const arms = limbs(
  {
    upperArm: [2.3, 4.0, 2.3],
    lowerArm: [2.2, 4.45, 2.2],
    hand: [1, 1, 1],
    leg: [1, 1, 1],
  },
  { lowerArm: 'lowerArm', hand: 'hand' },
)
  .filter(({ shape }) => shape !== 'thigh' && shape !== 'shin')
  .map((each): RigPart => (each.shape === 'hand' ? { ...each, shape: 'bellowsFist' } : each))
/** 앞의 것일수록 끝까지 남는다. 셋 다 멍에의 위와 옆에 있어 주름이 부푼 동안에도 몇 장인지 보인다 */
const PLATES: RigPart[] = [
  part('bellowsPlate', 'chest', 'none', true, {
    at: [0.3, 0.66, 0],
    basis: turned(0, -0.95),
    scale: [1.2, 1.15, 1.55],
    plate: 0,
  }),
  part('bellowsPlate', 'chest', 'none', true, {
    at: [0.2, 0.74, 0.98],
    basis: turned(0.25, -1.05, 0.12),
    scale: [1.2, 1.12, 1.22],
    plate: 1,
  }),
  part('bellowsPlate', 'chest', 'none', true, {
    at: [0.2, 0.74, -0.98],
    basis: turned(-0.25, -1.05, -0.12),
    scale: [1.2, 1.12, 1.22],
    plate: 2,
  }),
]
const PARTS: RigPart[] = [
  part('bellowsBase', 'drape', 'lower'),
  part('bellowsDuct', 'drape', 'lower'),
  part('bellowsTorso', 'chest', 'none', true),
  part('bellowsNozzle', 'head', 'none', true),
  ...arms,
  ...FOLDS.map(({ bone, half, height }) =>
    part('bellowsFold', bone, 'lower', false, {
      scale: [0.86 + 0.16 * (half / FOLD.half), height / FOLD.height, half / FOLD.half],
      swells: true,
    }),
  ),
  ...PLATES,
]

/** 다 접힌 채 앞으로 숙여 숨을 고른다. 등과 균열이 드러난다 */
const LULL = pose(null, {
  hips: [HIPS_X, 0.85, 0, 0, 0.1, 0],
  spine: [0, 0.1, 0],
  chest: [0, 0.16, 0],
  head: [0, 0.1, 0],
  handR: [0.38, 1.6, 1.86],
  elbowR: [-0.5, 0.5, 0.9],
  handL: [0.38, 1.6, -1.86],
  elbowL: [-0.5, 0.5, -0.9],
  footR: [HIPS_X, -0.3, 0.3, 0],
  footL: [HIPS_X, -0.3, -0.3, 0],
})
LULL[FILL] = 0
/** 가득 들이쉬었다. 몸을 젖혀 주름을 끌어올리고 주둥이를 든다 */
const FULL = pose(LULL, {
  hips: [HIPS_X - 0.1, 0.98, 0, 0, -0.1, 0],
  spine: [0, -0.1, 0],
  chest: [0, -0.12, 0],
  head: [0, -0.14, 0],
  elbowR: [-0.9, 0.2, 0.8],
  elbowL: [-0.9, 0.2, -0.8],
})
FULL[FILL] = 1
FULL[SWELL] = 0.07
/** 다 불어 낸 끝. 온몸으로 내리누른다 */
const SPENT = pose(LULL, {
  hips: [HIPS_X + 0.1, 0.84, 0, 0, 0.18, 0],
  spine: [0, 0.14, 0],
  chest: [0, 0.14, 0],
  head: [0, 0, 0],
})
SPENT[FILL] = 0.05

// ── 주름 찍기: 주름을 통째로 뜯어 올렸다가 내려찍는다. 두 주먹이 머리 위에 있고 주둥이는 처진다 ──
const HAUL = pose(LULL, {
  hips: [HIPS_X, 1.3, 0, 0, -0.08, 0],
  spine: [0, -0.1, 0],
  chest: [0, -0.18, 0],
  head: [0, 0.22, 0],
  handR: [-1.0, 4.0, 1.05],
  elbowR: [-0.4, 0.1, 1],
  handL: [-1.0, 4.0, -1.05],
  elbowL: [-0.4, 0.1, -1],
})
HAUL[FILL] = 1.08
HAUL[LIFT] = 0.85
HAUL[SWELL] = -0.08
const SLAM = pose(LULL, {
  hips: [HIPS_X + 0.2, 0.7, 0, 0, 0.3, 0],
  spine: [0, 0.2, 0],
  chest: [0, 0.2, 0],
  head: [0, 0.16, 0],
  handR: [0.5, 1.1, 1.7],
  handL: [0.5, 1.1, -1.7],
})
SLAM[FILL] = 0
SLAM[SWELL] = 0.16
const PRESS = track(
  [
    { at: 0, pose: LULL, ease: 'even' },
    { at: 0.7, pose: HAUL, ease: 'soft' },
    { at: 0.9, pose: HAUL, ease: 'even' },
    { at: 1, pose: SLAM, ease: 'in' },
    { at: 2.2, pose: SLAM, ease: 'even' },
    { at: 3, pose: LULL, ease: 'soft' },
  ],
  true,
)

const STAGGER = pose(LULL, {
  hips: [HIPS_X - 0.12, 0.9, 0, 0.08, -0.1, 0.08],
  chest: [0.1, -0.16, 0.12],
  handR: [-0.2, 2.6, 2.1],
  handL: [0.1, 2.3, -2.1],
})
STAGGER[FILL] = 0.25
/** 그로기: 주름이 납작하게 꺼지고 멍에가 한쪽으로 기운다. 두 주먹은 바닥에 떨어졌다 */
const SLUMP = pose(LULL, {
  hips: [HIPS_X + 0.16, 0.62, 0, 0.05, 0.3, 0.14],
  spine: [0, 0.2, 0.06],
  chest: [0.06, 0.24, 0.1],
  head: [0.35, 0.3, 0],
  handR: [-0.1, 0.42, 2.4],
  elbowR: [-0.6, 0.4, 0.8],
  handL: [0.2, 0.42, -2.35],
  elbowL: [-0.6, 0.4, -0.8],
})
SLUMP[FILL] = -0.06
SLUMP[SWELL] = 0.05
/** 쓰러짐: 마지막 숨을 가득 들이켰다가 제 무게로 꺼진다 */
const GASP = pose(HAUL, {
  hips: [HIPS_X - 0.14, 1.12, 0, 0.1, -0.22, 0.08],
  chest: [0.1, -0.26, 0.1],
  handR: [-1.5, 3.7, 1.7],
  handL: [-0.6, 3.9, -1.3],
})
GASP[LIFT] = 0.3
const FALLEN = pose(SLUMP, {
  hips: [HIPS_X + 0.3, 0.4, 0, 0.1, 0.5, 0.24],
  chest: [0.1, 0.4, 0.16],
  handR: [0.7, 0.3, 2.3],
  handL: [0.9, 0.3, -2.1],
})
FALLEN[FILL] = -0.14
FALLEN[SWELL] = 0.14
const FALL_TICKS = 84
const DEATH: Track = track(
  [
    { at: 0, pose: LULL, ease: 'even' },
    { at: 0.8, pose: GASP, ease: 'out' },
    { at: 1.1, pose: GASP, ease: 'even' },
    { at: 2, pose: FALLEN, ease: 'in' },
    { at: 3, pose: FALLEN, ease: 'even' },
  ],
  true,
)
const DEATH_STAGES = { windup: 28, strike: 34, recover: 22 }

/** 두 주먹을 맨 뒤 주름의 어깨에 붙인다 */
function clasp(out: Pose): void {
  const last = FOLDS[4]
  const open = openOf(out[FILL], 4)
  const lean = leanOf(open)
  const up = 0.7 * last.height
  const x = last.shut + (last.x - last.shut) * Math.min(open, 1.1) + up * Math.sin(lean)
  const y = SILL + out[LIFT] + up * Math.cos(lean) + 0.26
  const z = last.half * (0.95 + 0.6 * out[SWELL])
  out[POSE_AT.handR] = x
  out[POSE_AT.handR + 1] = y
  out[POSE_AT.handR + 2] = z
  out[POSE_AT.handL] = x
  out[POSE_AT.handL + 1] = y
  out[POSE_AT.handL + 2] = -z
}

/** 부푼 정도에 몸을 맞춘다. `heave`는 떨림의 세기다 */
function inflate(fill: number, spent: Pose, clock: number, heave: number, out: Pose): void {
  mixPose(spent, FULL, clamp01(fill), out)
  out[FILL] = fill
  // 가득 찰수록 온몸이 떨린다
  const shake = heave * Math.sin(clock * 47)
  out[SWELL] += 0.012 * shake
  out[POSE_AT.chest + 1] += 0.012 * shake
  clasp(out)
}

const low = LULL.slice()

/** 찬바람을 부는 동안 남은 숨. 낮게 주저앉을수록 눈에 덜 띄어 뒤로 갈수록 조금 빨리 준다 */
export const windFill = (done: number) => 1 - 0.92 * clamp01(done) ** 1.25

export const greatBellows: Visual = {
  height: 3.4,
  frame: FRAME,
  parts: PARTS,
  fallTicks: FALL_TICKS,
  cycle: () => 1,
  /** 주름이 접힐수록 몸통의 균열이 드러나 단다. 담글 때를 알린다 */
  crack: (pose) => 0.85 * (1 - smooth(clamp01(pose[FILL] / 0.7))),
  pose(act: Act, out: Pose) {
    const { motion, tick, ticks, clock, rage } = act
    const aim = Math.min(Math.max(act.aim, -NOZZLE_TURN), NOZZLE_TURN)
    const attack = attackOf(act)
    if (motion === 'dead') sampleTrack(DEATH, tick, DEATH_STAGES, 1, out)
    else if (motion === 'groggy') {
      const total = ticks > 0 ? ticks : 300
      const down = smooth(clamp01(tick / 26))
      const up = smooth(clamp01((tick - total + 46) / 46))
      const weight = down * (1 - up)
      mixPose(LULL, SLUMP, weight, out)
      out[FILL] += 0.05 * weight * Math.max(breath(clock, 2.2), 0)
      out[POSE_AT.chest + 1] += 0.05 * weight * breath(clock, 2.2)
    } else if (motion === 'stagger') {
      mixPose(STAGGER, LULL, smooth(ticks > 0 ? clamp01(tick / ticks) : 0), out)
    } else if (attack?.id === 'attack.bellowsPress') {
      // 찍은 뒤에는 다음 예고까지 같은 동작이 이어진다. 그동안 천천히 몸을 세운다
      attack.stages.recover = 48
      sampleTrack(PRESS, attack.tick, attack.stages, 0.5, out)
      // 다 들어 올린 채 버티는 동안 떤다
      const held = out[LIFT] / HAUL[LIFT]
      out[POSE_AT.handR + 1] += 0.03 * held * Math.sin(attack.tick * 0.8)
      out[POSE_AT.handL + 1] += 0.03 * held * Math.sin(attack.tick * 0.8 + 1)
    } else if (attack && attack.tick < attack.stages.windup + attack.stages.strike) {
      const { windup, strike } = attack.stages
      const late = attack.tick - windup
      const done = clamp01(late / strike)
      const drawn = smooth(clamp01(attack.tick / (windup * 0.86)))
      let fill = late < 0 ? drawn : windFill(done)
      // 돌풍 앞에서 한 번 더 울컥 들이켠다
      fill += (1.06 - fill) * act.gust
      const heave = late < 0 ? clamp01((fill - 0.6) / 0.4) : 0.6 * fill + act.gust
      mixPose(LULL, SPENT, late < 0 ? 0 : done, low)
      inflate(fill, low, clock, heave, out)
    } else {
      // 멎었다. 다 내리누른 몸이 풀리며 숨을 고른다
      const rested = attack
        ? smooth(clamp01((attack.tick - attack.stages.windup - attack.stages.strike) / 30))
        : 1
      const pant = 2.6 - 0.7 * rage
      mixPose(SPENT, LULL, rested, low)
      const fill = windFill(1) * (1 - rested) + (0.05 + 0.05 * breath(clock, pant)) * rested
      inflate(fill, low, clock, 0, out)
      out[POSE_AT.chest + 1] += rested * (0.07 * breath(clock + 0.3, pant) - 0.1 * rage)
      out[POSE_AT.hips + 1] += rested * (0.03 * breath(clock + 0.2, pant) + 0.06 * rage)
    }
    out[POSE_AT.head] += aim * (motion === 'dead' || motion === 'groggy' ? 0.7 : 1)
  },
}

/** 주둥이가 화면에서 뷰를 따라가는 시간 상수(초), 돌풍을 다 들이켜는 때(예고의 비율), 내뿜고 주름이 떨어지는 틱 */
const AIM_SECONDS = 0.06
const GULP = 0.8
const GUST_DROP_TICKS = 9

/** 동작만으로는 알 수 없는 것을 뷰에서 읽어 `act`에 적는다: 주둥이가 겨눈 쪽과 바람 도중의 돌풍 */
export function createBellowsCue() {
  let nozzle: number | null = null
  let drawn = 0
  /** 돌풍의 예고가 사라졌다. 여기서부터 주름이 떨어진다 */
  let from = 0
  let last = 0
  return {
    cue({ boss, hazards }: Pick<SimView, 'boss' | 'hazards'>) {
      nozzle = boss?.bellows ? boss.bellows.nozzle.facing : null
      const gust = hazards.find(({ alive, attack }) => alive && attack === 'attack.gust')
      drawn = gust ? gust.elapsed / Math.max(gust.total, 1) : 0
    },
    steer(act: Act, facing: number, now: number, fresh: boolean) {
      const ticks = Math.max(now - last, 0)
      last = now
      const off = nozzle === null ? 0 : nozzle - facing
      const goal = Math.atan2(Math.sin(off), Math.cos(off))
      act.aim = fresh
        ? goal
        : act.aim + (goal - act.aim) * (1 - Math.exp(-ticks / 60 / AIM_SECONDS))
      if (drawn > 0) from = smooth(clamp01(drawn / GULP))
      else from = Math.max(from - ticks / GUST_DROP_TICKS, 0)
      act.gust = fresh ? 0 : from
    },
  }
}
