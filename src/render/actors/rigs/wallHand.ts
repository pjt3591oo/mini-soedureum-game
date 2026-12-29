// 벽손(02의 9.9절, 04의 10.8절). 바닥과 벽에서 솟은 사람 키의 쇳손이다. 걷지 않는다. 팔다리의 뼈를 손가락으로 쓴다:
// 두 팔과 두 다리가 손가락 넷, 앞치마와 목덜미의 뼈가 엄지다. 하려는 일은 손가락이 말한다. 쫙 펴 젖히면 내리치고,
// 앞으로 뻗어 하나씩 오므리면 끌어당긴다.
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
import {
  attach,
  BONE_INDEX,
  BONE_STRIDE,
  type Bone,
  type Frame3,
  pose,
  writeTurn,
} from '../skeleton.ts'
import { HEAT, heatOf, LIMBLESS, reel } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

/** 자세의 `tool` 칸: 오므린 정도(라디안), 벌린 정도, 엄지를 접은 정도, 손가락이 차례로 꿈틀거리는 위상과 크기 */
const [CURL, SPREAD, THUMB, WAVE, STIR] = [0, 1, 2, 3, 4].map((k) => POSE_AT.tool + k)
/** 팔이 더 늘어난 길이(m). `tool`의 끝 칸은 각이라 한 바퀴로 감기니 쓰지 않는다 */
const REACH = POSE_AT.chain + 2
const FINGERS: readonly (readonly [lower: Bone, upper: Bone, z: number, long: number])[] = [
  ['upperArmR', 'lowerArmR', 0.31, 0.33],
  ['thighR', 'shinR', 0.105, 0.43],
  ['thighL', 'shinL', -0.105, 0.46],
  ['upperArmL', 'lowerArmL', -0.31, 0.39],
]
const CLAW = 0.42
const chest = BONE_INDEX.chest

function settle(p: Pose, bones: Float32Array): void {
  // 끌어당길 때는 팔이 땅에서 뽑혀 나와 늘어난다. 손은 그 끝으로 옮긴다
  const [arm, palm] = [BONE_INDEX.hips * BONE_STRIDE, chest * BONE_STRIDE]
  for (let k = 0; k < 3; k++) bones[palm + 9 + k] += p[REACH] * bones[arm + 3 + k]
  FINGERS.forEach(([lower, upper, z, long], i) => {
    // 새끼손가락부터 차례로 땅을 두드리듯 굽고, 저마다 다른 빠르기로 천천히 오므렸다 편다
    const tap = Math.max(Math.sin(p[WAVE] - 0.5 * i), 0) ** 5
    const slow = Math.sin((1 + (i % 2)) * p[WAVE] + 2.1 * i)
    const curl = p[CURL] + p[STIR] * (2 * tap + 0.5 * slow)
    const low = BONE_INDEX[lower]
    // 바깥 손가락일수록 옆으로 벌어진다
    attach(
      bones,
      chest,
      low,
      -0.02,
      0.6,
      z,
      0,
      0.75 * curl,
      3.2 * p[SPREAD] * z + 0.12 * p[STIR] * slow,
    )
    attach(
      bones,
      low,
      BONE_INDEX[upper],
      0,
      long,
      0,
      0,
      1.05 * curl + 0.12 + 0.5 * p[STIR] * tap,
      0,
    )
  })
  attach(bones, BONE_INDEX.lowerArmL, BONE_INDEX.handL, 0, CLAW, 0, 0, 0, 0)
  attach(bones, BONE_INDEX.lowerArmR, BONE_INDEX.handR, 0, CLAW, 0, 0, 0, 0)
  // 엄지는 옆에서 나와 앞으로 접힌다
  const thumb = BONE_INDEX.drape
  attach(
    bones,
    chest,
    thumb,
    0.04,
    0.14,
    -0.34,
    -0.5,
    0.35 + 0.5 * p[THUMB],
    -1.05 + 0.5 * p[THUMB],
  )
  attach(bones, thumb, BONE_INDEX.tail, 0, 0.36, 0, 0, 0.3 + 0.8 * p[THUMB], 0.25)
  // 솟은 자리는 손이 기울어도 땅에 남는다
  const root = BONE_INDEX.hang * BONE_STRIDE
  writeTurn(bones, 0, 0, 0, root)
  bones[root + 9] = 0
  // 손이 다 묻히면 들린 돌판도 도로 내려앉는다
  bones[root + 10] = Math.min(p[POSE_AT.hips + 1] + 1.6, 0)
  bones[root + 11] = 0
}
const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.46,
  shin: 0.1,
  spineAt: 0.45,
  chestAt: 0.5,
  neck: [0, 0],
  shoulder: [0, 0, 0.1],
  upperArm: 0.33,
  lowerArm: CLAW,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle,
}
const PARTS: RigPart[] = [
  part('handArm', 'hips', 'none', true, { stretch: REACH }),
  part('handPalm', 'chest', 'none', true),
  part('handRoot', 'hang', 'none'),
  ...FINGERS.flatMap(([lower, upper, , long]) => [
    part('handFinger', lower, 'none', true, { scale: [1, long, 1] }),
    part('handClaw', upper, 'none', true, { scale: [1, CLAW, 1] }),
  ]),
  part('handFinger', 'drape', 'none', true, { scale: [1.15, 0.36, 1.15] }),
  part('handClaw', 'tail', 'none', true, { scale: [1.15, 0.34, 1.15] }),
]
/** 반쯤 오므리고 기다린다 */
const WAIT = pose(null, {
  ...LIMBLESS,
  hips: [0, 0, 0, 0, 0.06, 0],
  chest: [0, 0.22, 0],
  tool: [0.62, 0.05, 0.6, 0, 0, 0],
})
/** 땅 밑. 손끝도 보이지 않는다 */
const SUNK = pose(WAIT, {
  hips: [0, -2.5, 0, 0, 0, 0],
  chest: [0, 0, 0],
  tool: [0.1, 0, 0.9, 0, 0, 0],
})
const OPEN = pose(WAIT, {
  hips: [-0.06, 0.02, 0, 0, -0.26, 0],
  chest: [0, -0.36, 0],
  tool: [-0.12, 0.34, -0.4, 0, 0, 0],
})
/** 젖히기 앞에 주먹을 꽉 쥔다 */
const CLENCH = pose(WAIT, {
  hips: [0.02, 0, 0, 0, 0.18, 0],
  chest: [0, 0.34, 0],
  tool: [1.3, 0, 1.2, 0, 0, 0],
})
/** 손바닥으로 앞의 땅을 덮쳤다 */
const SLAM = pose(WAIT, {
  hips: [0.1, 0.02, 0, 0, 1.12, 0],
  spine: [0, 0.16, 0],
  chest: [0, 0.3, 0],
  tool: [0.1, 0.26, 0, 0, 0, 0],
  chain: [0, 0, 0.5, 0, 0],
})
/** 친 뒤 손가락이 땅을 움켜 긁는다 */
const RAKE = pose(SLAM, {
  hips: [0.06, 0.02, 0, 0.06, 1.04, 0.05],
  tool: [0.55, 0.1, 0.6, 0, 0.1, 0],
})
/** 앞으로 낮게 숙여 손가락을 편다 */
const AIM = pose(WAIT, {
  hips: [0, 0.1, 0, 0, 0.7, 0],
  chest: [0, 0.34, 0],
  tool: [0.0, 0.3, -0.3, 0, 0.12, 0],
})
/** 띠의 끝까지 뻗었다 */
const REACHED = pose(WAIT, {
  hips: [0, 0.5, 0, 0, 1.55, 0],
  spine: [0, 0, 0],
  chest: [0, 0.06, 0],
  tool: [0.1, 0.2, -0.2, 0, 0, 0],
  chain: [0, 0, 4.8, 0, 0],
})
const GRASP = pose(WAIT, {
  hips: [0, 0.2, 0, 0, 0.5, 0],
  chest: [0, 0.5, 0],
  tool: [1.45, 0, 1.3, 0, 0, 0],
})
const STAGGER = pose(WAIT, {
  hips: [0, 0, 0, 0.1, -0.24, 0.2],
  chest: [0.2, -0.3, 0.25],
  tool: [0.1, 0.2, -0.2, 0, 0.3, 0],
})
const PRESS = track(
  [
    { at: 0, pose: WAIT, ease: 'even' },
    { at: 0.2, pose: CLENCH, ease: 'soft' },
    { at: 0.6, pose: OPEN, ease: 'soft' },
    { at: 0.9, pose: OPEN, ease: 'even' },
    { at: 1, pose: SLAM, ease: 'in' },
    { at: 2.1, pose: SLAM, ease: 'even' },
    { at: 2.5, pose: RAKE, ease: 'soft' },
    { at: 3, pose: WAIT, ease: 'soft' },
  ],
  true,
)
const HAUL = track(
  [
    { at: 0, pose: WAIT, ease: 'even' },
    { at: 0.18, pose: CLENCH, ease: 'soft' },
    { at: 0.55, pose: AIM, ease: 'soft' },
    { at: 0.93, pose: AIM, ease: 'even' },
    { at: 1.1, pose: REACHED, ease: 'in' },
    { at: 1.4, pose: REACHED, ease: 'even' },
    { at: 2, pose: GRASP, ease: 'soft' },
    { at: 3, pose: WAIT, ease: 'soft' },
  ],
  true,
)

export const wallHand: Visual = {
  height: 2.3,
  frame: FRAME,
  parts: PARTS,
  cycle: () => 1,
  crack: heatOf,
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      const keys = attack.id === 'attack.handGrab' ? HAUL : PRESS
      sampleTrack(keys, attack.tick, attack.stages, 0.6, out)
      out[WAVE] = 0.35 * attack.tick
      out[HEAT] = 0.8
      return
    }
    if (reel(act, STAGGER, WAIT, out)) {
      out[HEAT] = 0.8
      return
    }
    if (act.motion === 'sunk') {
      out.set(SUNK)
      return
    }
    if (act.motion === 'rise') {
      // 손가락을 모아 뚫고 나와 활짝 폈다가 반쯤 오므린다
      const t = clamp01(act.tick / Math.max(act.ticks, 1))
      if (t < 0.6) mixPose(SUNK, OPEN, smooth(t / 0.6), out)
      else mixPose(OPEN, WAIT, smooth((t - 0.6) / 0.4), out)
      out[HEAT] = 1 - 0.4 * t
      return
    }
    out.set(WAIT)
    // 손가락이 차례로 까딱인다. 죽은 쇠가 아니라는 표다
    out[WAVE] = (TAU * act.clock) / 2.6
    out[STIR] = 0.3
    // 엄지는 두드림이 끝난 뒤에 따로 비벼 댄다
    out[THUMB] += 0.34 * Math.max(Math.sin(out[WAVE] - 2.6), 0) ** 2
    out[CURL] += 0.1 * breath(act.clock, 5.9)
    out[POSE_AT.hips + 3] = 0.12 * breath(act.clock, 7.9)
    out[POSE_AT.hips + 4] += 0.05 * breath(act.clock, 4.3)
    out[POSE_AT.chest] = 0.24 * breath(act.clock, 4.7)
    out[POSE_AT.chest + 1] += 0.1 * breath(act.clock, 3.9)
    out[POSE_AT.chest + 2] = 0.08 * breath(act.clock, 3.3)
    out[HEAT] = 0.55 + 0.1 * breath(act.clock, 2.6)
  },
}
