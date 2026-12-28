// 기름거머리(02의 9.8절, 04의 10.7절). 무릎 아래로 낮은 검은 몸이다. 마디 여섯이 물결치며 긴다. 물기 전에 앞을 들어 아가리를
// 벌리고, 몸을 늘여 달려든다. 뼈 여섯을 앞에서 뒤로 이은 마디로 쓴다.
import {
  type Act,
  breath,
  clamp01,
  mixPose,
  POSE_AT,
  type Pose,
  sampleTrack,
  TAU,
  track,
} from '../motion.ts'
import { BONE_INDEX, BONE_STRIDE, type Bone, type Frame3, pose, writeTurn } from '../skeleton.ts'
import { isMoving, LIMBLESS, reel } from './region.ts'
import { attackOf, part, type RigPart, type Visual } from './visual.ts'

/** 자세의 `tool` 칸: 물결의 두 성분(m). `chain`의 뒤 칸: 늘어난 몫, 앞을 든 높이(m) */
const [WAVE_A, WAVE_B] = [POSE_AT.tool, POSE_AT.tool + 1]
const [LONG, REAR] = [POSE_AT.chain + 2, POSE_AT.chain + 3]
const CHAIN: readonly Bone[] = ['head', 'chest', 'spine', 'hang', 'drape', 'tail']
const SIZES = [0.92, 1.12, 1.2, 1.08, 0.86, 0.6]
const GAP = 0.23
/** 물결의 마디마다의 위상. 몸 길이에 한 물결 남짓이다 */
const LAG = 1.25
const LOW = 0.2

function settle(p: Pose, bones: Float32Array): void {
  const root = POSE_AT.hips
  const [x0, lift, z0, yaw, , roll] = [0, 1, 2, 3, 4, 5].map((k) => p[root + k])
  const at = (i: number): readonly [x: number, y: number, z: number] => {
    const [c, s] = [Math.cos(LAG * i), Math.sin(LAG * i)]
    const wave = p[WAVE_A] * c + p[WAVE_B] * s
    const up = Math.max(1 - i / 2.6, 0) ** 1.6 * p[REAR]
    const along = (2 - i) * GAP * (1 + p[LONG])
    // 옆으로도 조금 휜다. 네 박자 늦은 같은 물결이다
    const side = 0.5 * (p[WAVE_B] * c - p[WAVE_A] * s)
    return [along, LOW * (0.55 + 0.45 * SIZES[i]) + lift + Math.max(wave, -0.05) + up, side]
  }
  const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)]
  CHAIN.forEach((bone, i) => {
    const [ahead, here, behind] = [at(Math.max(i - 1, 0)), at(i), at(Math.min(i + 1, 5))]
    const [dx, dy, dz] = [0, 1, 2].map((k) => ahead[k] - behind[k])
    const o = BONE_INDEX[bone] * BONE_STRIDE
    writeTurn(bones, yaw + Math.atan2(dz, dx), -Math.atan2(dy, Math.hypot(dx, dz)), roll, o)
    bones[o + 9] = x0 + here[0] * cy - here[2] * sy
    bones[o + 10] = here[1]
    bones[o + 11] = z0 + here[0] * sy + here[2] * cy
  })
}
const FRAME: Frame3 = {
  hipHalf: 0.1,
  thigh: 0.1,
  shin: 0.1,
  spineAt: 0,
  chestAt: 0,
  neck: [0, 0],
  shoulder: [0, 0, 0.1],
  upperArm: 0.1,
  lowerArm: 0.1,
  grip: 0,
  hangAt: 0,
  toolFree: true,
  settle,
}
const PARTS: RigPart[] = CHAIN.map((bone, i) =>
  part(i === 0 ? 'leechMaw' : 'leechRing', bone, 'none', true, {
    scale: [i === 5 ? 1 : 1.05, SIZES[i], SIZES[i]],
  }),
)
const CRAWL = pose(null, { ...LIMBLESS })
const REARED = pose(CRAWL, {
  hips: [-0.18, 0, 0, 0, 0, 0],
  chain: [0, 0, -0.24, 0.5, 0],
})
const SNAP = pose(CRAWL, {
  hips: [0.34, 0.02, 0, 0, 0, 0],
  chain: [0, 0, 0.32, 0.12, 0],
})
const LATCH = pose(CRAWL, {
  hips: [0.2, 0, 0, 0.2, 0, 0.2],
  chain: [0, 0, -0.1, 0.02, 0],
})
const STAGGER = pose(CRAWL, {
  hips: [-0.12, 0.08, 0, 0.5, 0, 0.7],
  tool: [0.1, 0.1, 0, 0, 0, 0],
  chain: [0, 0, -0.2, 0.2, 0],
})
const BITE = track(
  [
    { at: 0, pose: CRAWL, ease: 'even' },
    { at: 0.6, pose: REARED, ease: 'soft' },
    { at: 0.85, pose: REARED, ease: 'even' },
    { at: 1.1, pose: SNAP, ease: 'in' },
    { at: 1.7, pose: SNAP, ease: 'even' },
    { at: 2.2, pose: LATCH, ease: 'soft' },
    { at: 3, pose: CRAWL, ease: 'soft' },
  ],
  true,
)

export const oilLeech: Visual = {
  height: 0.5,
  frame: FRAME,
  parts: PARTS,
  cycle: (speed) => (speed > 2.6 ? 0.9 : 0.6),
  pose(act: Act, out: Pose) {
    const attack = attackOf(act)
    if (attack) {
      sampleTrack(BITE, attack.tick, attack.stages, 0.4, out)
      return
    }
    if (reel(act, STAGGER, CRAWL, out)) return
    out.set(CRAWL)
    const moving = isMoving(act)
    // 달릴 때는 간 거리로, 서 있을 때는 시계로 물결친다
    const turn = moving ? TAU * act.phase : (TAU * act.clock) / 2.9
    const tall = moving ? 0.11 : 0.025
    out[WAVE_A] = tall * Math.sin(turn)
    out[WAVE_B] = -tall * Math.cos(turn)
    if (moving) {
      out[LONG] = 0.08 * Math.sin(turn)
      return
    }
    // 가끔 앞을 들어 냄새를 맡는다
    mixPose(out, REARED, 0.5 * clamp01(3 * breath(act.clock, 5.1) - 1.8), out)
  },
}
