// 스킬이 몸 밖에 놓는 물건: 탕도 갈고리의 사슬, 되울림 말뚝, 적에게 박힌 금 감의 쇠못(02의 11절).
import { POSE_AT, POSE_SIZE, type Pose } from '../skeleton.ts'
import { smith } from './smith.ts'
import { part, type RigPart, turned, type Visual } from './visual.ts'

const visual = (parts: readonly RigPart[]): Visual => ({ ...smith, parts })

// ── 갈고리의 사슬 ──
const LINK = 0.5
const FIRST = 0.8
const MOST = 29
/** 뻗는 틱, 다 뻗고 버티는 틱, 거두는 틱. 끌려오는 12틱과 함께 거둔다 */
const CHAIN = { out: 3, hold: 1, back: 13 }
/** 갈래마다의 굵기. 긴 사슬은 가늘고, 당겨 치기는 사슬이 굵고 갈고리가 크다 */
const THICK = [1.5, 1.15, 2]
const HOOKS = [1.5, 1.35, 2.5]
const linksOf = (thick: number): readonly RigPart[] =>
  Array.from({ length: MOST }, (_, i) =>
    part('eliteLink', 'hips', 'none', false, {
      ...{ at: [FIRST + i * LINK, 0, 0], basis: turned(0, 0, i % 2 ? Math.PI / 2 : 0) },
      scale: [1.9, thick, thick],
    }),
  )
/** 늘어뜨린 갈고리를 앞으로 눕힌다. −y가 +x가 된다 */
const FORWARD = new Float32Array([0, 1, 0, -1, 0, 0, 0, 0, 1])
const hookAt = (x: number, size: number): RigPart =>
  part('eliteHook', 'hips', 'none', false, {
    ...{ at: [x, 0, 0], basis: FORWARD, scale: [size, 0.8 * size, size] },
  })
const chains = THICK.map((thick, branch) => {
  const links = linksOf(thick)
  return Array.from({ length: MOST + 1 }, (_, count) =>
    visual([...links.slice(0, count), hookAt(FIRST + (count - 0.5) * LINK, HOOKS[branch])]),
  )
})

/** 던진 뒤 `age`틱에 보일 사슬. 다 거뒀으면 null이다. `length`는 갈고리 끝까지의 거리(m)다 */
export function thrownChain(length: number, age: number, branch: 0 | 1 | 2 = 0): Visual | null {
  const { out, hold, back } = CHAIN
  if (age < 0 || age >= out + hold + back) return null
  const share = age < out ? age / out : age < out + hold ? 1 : 1 - (age - out - hold) / back
  const reach = 1.5 + (length - 1.5) * share
  return chains[branch][Math.min(Math.max(Math.round((reach - FIRST - 0.6) / LINK), 0), MOST)]
}
export const CHAIN_HEIGHT = 1
/** 자세 없이 놓는 물건의 뼈대 */
export const PROP_POSE: Pose = new Float32Array(POSE_SIZE)
/** 사슬은 손 높이에 뜬다 */
export const THROWN_POSE: Pose = new Float32Array(POSE_SIZE)
THROWN_POSE[POSE_AT.hips + 1] = CHAIN_HEIGHT

// ── 말뚝 ──
/** 둘레에 박은 작은 말뚝 셋. 촘촘한 울림이 쓴다 */
const PEGS = 3
/** 깊이 박기는 굵고 낮게 박혔고, 촘촘한 울림은 둘레에 작은 말뚝 셋을 거느린다. 갈래의 번호(`branchIn`)로 고른다 */
export const stakeVisuals: readonly Visual[] = [
  visual([part('echoStake', 'hips')]),
  visual([part('echoStake', 'hips', 'none', false, { at: [0, -0.2, 0], scale: [1.7, 1.05, 1.7] })]),
  visual([
    part('echoStake', 'hips'),
    ...Array.from({ length: PEGS }, (_, i) => {
      const turn = (i / PEGS) * 2 * Math.PI
      return part('echoStake', 'hips', 'none', false, {
        at: [0.6 * Math.cos(turn), 0, 0.6 * Math.sin(turn)],
        scale: [0.75, 0.5, 0.75],
      })
    }),
  ]),
  // 맺은 말뚝은 줄을 거는 만큼 가늘고 높다
  visual([
    part('echoStake', 'hips', 'none', false, { at: [0, 0.15, 0], scale: [0.85, 1.35, 0.85] }),
  ]),
]
/** 박히는 틱. 위에서 내려와 박힌다 */
export const STAKE_SINK = 5

// ── 금 감 ──
/** 28 m에서 겹의 수가 세어지는 크기 */
const NAIL_SIZE = 1.6
/** 겹마다 박힌 못의 자리. 가슴의 앞과 두 어깨 앞이다 */
const NAILS: readonly RigPart[] = [
  { at: [0.2, 0.2, 0.02] as const, yaw: 0 },
  { at: [0.14, 0.32, -0.17] as const, yaw: -0.6 },
  { at: [0.14, 0.1, 0.18] as const, yaw: 0.6 },
].map(({ at, yaw }) =>
  part('crackNail', 'chest', 'none', false, {
    at,
    basis: turned(yaw, 0.25),
    scale: [NAIL_SIZE, NAIL_SIZE, NAIL_SIZE],
  }),
)
/** 가슴이 두꺼워 못이 묻히는 몸의, 못 자리마다의 앞면(m). 가슴 파트의 형상으로 찾는다 */
const FRONTS: Readonly<Record<string, readonly number[]>> = {
  lumpChest: [0.64, 0.65, 0.62],
  keeperChest: [0.41, 0.32, 0.43],
  bellowsTorso: [0.62, 0.54, 0.62],
  tongueTorso: [0.48, 0.33, 0.4],
}
const nailed = new WeakMap<Visual, Visual[]>()
/** 그 몸의 뼈대에 못만 놓는다. 큰 몸에는 크게 박는다 */
export function nailsOf(base: Visual, stacks: number): Visual {
  const count = Math.min(Math.max(stacks, 1), NAILS.length)
  const big = Math.max(base.height / 1.8, 1)
  const front =
    FRONTS[(base.skin?.base ?? base).parts.find(({ bone }) => bone === 'chest')?.shape ?? '']
  const known = nailed.get(base) ?? []
  nailed.set(base, known)
  known[count] ??= {
    ...base,
    skin: undefined,
    parts: NAILS.slice(0, count).map((each, i) => {
      const [x, y, z] = (each.at ?? [0, 0, 0]).map((v) => v * big)
      const scale = NAIL_SIZE * Math.min(big, 1.5)
      return {
        ...each,
        at: [front?.[i] ?? x, y, z] as const,
        scale: [scale, scale, scale] as const,
      }
    }),
  }
  return known[count]
}
/** 한 화면에서 금 감이 보이는 적의 수 */
const MOST_NAILED = 24

/** 플레이어 하나가 쓰는 칸 */
export const PROP_ROOM: Readonly<Record<string, number>> = {
  ...{ eliteLink: MOST, eliteHook: 1, echoStake: 1 + PEGS, crackNail: NAILS.length * MOST_NAILED },
}
