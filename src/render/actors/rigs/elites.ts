// 정예의 모습(04의 10.4절). 원형의 리그에 수식의 부품을 더해 1.3배로 그린다. 끄는 정예의 사슬은 몸의 동작과
// 따로 뻗는다(02의 9.5절).
import { ATTACKS } from '../../../data/enemies.ts'
import type { ShapeId } from '../../build/partMesh.ts'
import { POSE_AT, POSE_SIZE, type Pose } from '../skeleton.ts'
import { part, type RigPart, turned, type Visual } from './visual.ts'

/** 덩이쇠는 원형이 정예라 크기를 곱하지 않는다 */
export const ELITE_SIZE = 1.3

/** 원형마다의 등과 어깨(가슴의 뼈에서 m) */
const MOUNTS: Readonly<
  Record<
    string,
    {
      back: [number, number]
      top: number
      side: number
      /** 앞판이 놓이는 자리. 없으면 큰 몸의 것이다 */
      front?: [number, number]
    }
  >
> = {
  'enemy.shambler': { back: [-0.27, 0.36], top: 0.42, side: 0.3 },
  'enemy.lidbearer': { back: [-0.27, 0.4], top: 0.42, side: 0.33 },
  'enemy.lunger': { back: [-0.12, 0.44], top: 0.34, side: 0.24 },
  'enemy.needler': { back: [-0.22, 0.32], top: 0.36, side: 0.22 },
  'enemy.lump': { back: [-0.6, 1.0], top: 1.08, side: 0.6 },
  'enemy.sparker': { back: [-0.42, 0.2], top: 0.22, side: 0.16 },
  'enemy.kindler': { back: [-0.52, 0.3], top: 0.52, side: 0.22 },
  'enemy.ashUrn': { back: [-0.66, 0.5], top: 0.78, side: 0.5 },
  'enemy.ironCart': { back: [-0.34, 0.44], top: 0.56, side: 0.46 },
  'enemy.mudHopper': { back: [-0.36, 0.24], top: 0.3, side: 0.36, front: [0.5, 0.1] },
  'enemy.gaffer': { back: [-0.24, 0.26], top: 0.46, side: 0.22, front: [0.26, 0.24] },
  'enemy.charHound': { back: [-0.2, 0.1], top: 0.3, side: 0.16, front: [0.02, 0.5] },
  'enemy.logThrower': { back: [-0.72, 0.3], top: 0.66, side: 0.42, front: [0.38, 0.3] },
  'enemy.slagCrab': { back: [-0.42, 0.18], top: 0.24, side: 0.62, front: [0.44, 0.14] },
  'enemy.spewer': { back: [-0.5, 0.1], top: 0.34, side: 0.4, front: [0.66, 0] },
  'enemy.frostBell': { back: [-0.5, -0.5], top: 0.0, side: 0.34, front: [0.52, -0.5] },
  'enemy.galeKite': { back: [-0.4, 0.06], top: 0.04, side: 0.4, front: [0.4, 0.05] },
  'enemy.castGuard': { back: [-0.26, 0.3], top: 0.48, side: 0.42, front: [0.32, 0.2] },
  'enemy.sledger': { back: [-0.5, 0.5], top: 0.86, side: 0.62, front: [0.6, 0.36] },
  'enemy.mireLurker': { back: [-0.38, 0.0], top: 0.34, side: 0.56, front: [-0.06, 0.62] },
  'enemy.stumpling': { back: [-0.46, 0.56], top: 0.94, side: 0.34, front: [0.46, 0.5] },
  'enemy.oilLeech': { back: [-0.1, 0.24], top: 0.24, side: 0.16, front: [0.26, 0.06] },
  'enemy.icicleBack': { back: [-0.42, -0.3], top: 0.34, side: 0.36, front: [0.0, 0.5] },
  'enemy.craneHook': { back: [-0.4, 0.06], top: 0.34, side: 0.24, front: [0.42, 0.0] },
  'enemy.crucibleRat': { back: [-0.3, 0.08], top: 0.3, side: 0.16, front: [0.28, 0.06] },
  'enemy.lampBearer': { back: [-0.26, 0.3], top: 0.46, side: 0.24, front: [0.28, 0.2] },
  'enemy.wallHand': { back: [-0.24, 0.2], top: 0.56, side: 0.36, front: [0.24, 0.22] },
  'enemy.sootSweep': { back: [-0.26, 0.26], top: 0.44, side: 0.24, front: [0.26, 0.2] },
  'enemy.netCaster': { back: [-0.36, 0.24], top: 0.46, side: 0.26, front: [0.26, 0.16] },
  'enemy.branchHorn': { back: [-0.4, 0.1], top: 0.36, side: 0.24, front: [0.06, 0.56] },
  'enemy.slagRoller': { back: [-0.4, 0.04], top: 0.36, side: 0.34, front: [-0.34, 0.1] },
  'enemy.rimeStilt': { back: [-0.36, 0.12], top: 0.12, side: 0.2, front: [0.42, 0.0] },
  'enemy.moldMaw': { back: [-0.36, 0.2], top: 0.6, side: 0.34, front: [-0.3, 0.1] },
  'enemy.sootSheet': { back: [-0.2, -0.1], top: 0.04, side: 0.7, front: [0.16, -0.4] },
}

function partsOf(elite: string, id: string): RigPart[] {
  const { back, top, side, front = [0.69, 0.5] } = MOUNTS[id] ?? MOUNTS['enemy.shambler']
  if (elite === 'elite.echoing') {
    return [part('eliteBell', 'chest', 'none', true, { at: [back[0], back[1], 0] })]
  }
  if (elite === 'elite.chilling') {
    const wide = side / 0.3
    return [
      part('eliteIcicles', 'chest', 'none', true, { at: [-0.06, top, 0], scale: [1, 1, wide] }),
    ]
  }
  if (elite === 'elite.pulling') {
    return [part('eliteHook', 'chest', 'none', true, { at: [0.02, top - 0.1, -side - 0.14] })]
  }
  // 앞판 위에 겹친 넷째 판. 다른 판보다 0.12 m 튀어나온다
  return [
    part('lumpPlate', 'chest', 'none', true, {
      ...{
        at: [front[0], front[1], 0],
        basis: turned(0, 0.02, 0.05),
        scale: [1.1, 0.96, 0.96],
        plate: 3,
      },
    }),
  ]
}

/** 등에서 머리 위로 솟는다. 종을 멘 정예와 겹치지 않게 왼쪽으로 비켜 꽂는다 */
function wantedOf(id: string): RigPart {
  const { back, top, side } = MOUNTS[id] ?? MOUNTS['enemy.shambler']
  return part('bountyBoard', 'chest', 'none', true, {
    ...{ at: [back[0] * 0.8, top - 0.25, -0.6 * side] as const },
    basis: turned(0, -0.12, -0.1),
  })
}

const made = new Map<Visual, Map<string, Visual>>()
/** 수식이 없으면 원형 그대로다 */
export function eliteVisual(
  base: Visual,
  id: string,
  elite: string | null,
  /** 되울림에서 하나 더 가진 성질. 부품이 둘 다 붙는다 */
  second: string | null = null,
  /** 의뢰의 현상범이다. 제 수배 쪽지를 등에 꽂았다 */
  isWanted = false,
): Visual {
  if (!elite && !isWanted) return base
  const key = `${elite}|${second}|${isWanted}`
  const known = made.get(base) ?? new Map<string, Visual>()
  made.set(base, known)
  const more = second && second !== elite ? partsOf(second, id) : []
  const found = known.get(key) ?? {
    ...base,
    parts: [
      ...base.parts,
      ...(elite ? partsOf(elite, id) : []),
      ...more,
      ...(isWanted ? [wantedOf(id)] : []),
    ],
  }
  known.set(key, found)
  return found
}

// ── 뻗은 사슬 ──
const PULL = ATTACKS['attack.chainPull']
const LINK = 0.5
const MOST = Math.floor((PULL.shape.length - 0.6) / LINK)
/** 사슬이 다 뻗는 틱과 거두는 틱 */
const OUT_TICKS = 4
const BACK_TICKS = 14
const LINKS: RigPart[] = Array.from({ length: MOST }, (_, i) =>
  part('eliteLink', 'hips', 'none', false, {
    ...{ at: [0.6 + i * LINK, 0, 0], basis: turned(0, 0, i % 2 ? Math.PI / 2 : 0) },
    scale: [1.9, 1.6, 1.6],
  }),
)

const chainFor = (base: Visual): Visual[] =>
  Array.from({ length: MOST + 1 }, (_, count) => ({
    ...base,
    skin: undefined,
    parts: LINKS.slice(0, count),
  }))
let chains: Visual[] | null = null

/** 몸과 상관없이 허리 높이에 곧게 놓는 자세 */
export const CHAIN_POSE: Pose = new Float32Array(POSE_SIZE)
CHAIN_POSE[POSE_AT.hips + 1] = 0.9

/** 이 동작에서 보일 사슬. 뻗지 않았으면 null이다 */
export function chainOf(base: Visual, motion: string, tick: number): Visual | null {
  const isOut = motion === `${PULL.id}.strike`
  if (!isOut && motion !== `${PULL.id}.recover`) return null
  const share = isOut ? tick / OUT_TICKS : 1 - tick / BACK_TICKS
  const count = Math.round(MOST * Math.min(Math.max(share, 0), 1))
  chains ??= chainFor(base)
  return count > 0 ? chains[count] : null
}

/** 정예의 부품이 한 개체에 쓰이는 수. 원형의 표에는 없다 */
const USES: Partial<Record<ShapeId, number>> = {
  ...{ eliteBell: 1, eliteIcicles: 1, eliteHook: 1, eliteLink: MOST, bountyBoard: 1 },
}
/** 한 화면에 함께 있을 수 있는 정예의 수. 되울림 하나가 한 무리에 많아야 하나다 */
const MOST_ELITES = 8
export const eliteRoom = (shape: ShapeId): number => (USES[shape] ?? 0) * MOST_ELITES
