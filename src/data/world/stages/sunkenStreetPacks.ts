// 윗동네의 무리(02의 9.9절). 가운데와 배역만 적고, 자리는 `horde()`의 나선에서 벽과 건물을 피해 옮긴다. 벽손은 화면
// 위쪽의 벽에 붙고 그을음꾼은 변의 처마 밑에 매달린다.
import type { EnemyId, Medium } from '../../../shared/ids.ts'
import type { Vec2 } from '../../../shared/types.ts'
import type { CastId } from '../casts.ts'
import type { Structure } from '../structures.ts'
import type { HandPackDef, HandPackMember, PackId } from '../worldDef.ts'
import { horde } from './horde.ts'
import { sunkenLand } from './sunkenStreetTerrain.ts'

interface Crowd {
  cast: CastId
  count: number
  spread?: number
  whole?: readonly EnemyId[]
  elite?: HandPackMember['elite']
  poi?: HandPackDef['poi']
  /** 벽손의 수 */
  hands?: number
}
type Row = readonly [id: PackId, x: number, z: number, crowd: Crowd]

const LAMP: readonly EnemyId[] = ['enemy.lampBearer']
const GUARD: readonly EnemyId[] = ['enemy.castGuard']
const SLEDGER: readonly EnemyId[] = ['enemy.sledger']

/** 저장이 청크 안의 순번으로 죽은 정예를 기억한다. 새 무리는 맨 뒤에 더한다 */
const ROWS: readonly Row[] = [
  // ── 둑길과 성문 안 ──
  ['pack.lamp1', 178, 789, { cast: 'emberRats', count: 14, spread: 9 }],
  ['pack.lamp2', 269, 641, { cast: 'emberRats', count: 20, spread: 11, whole: LAMP }],
  ['pack.lamp3', 325, 637, { cast: 'sootLanes', count: 15, spread: 9, whole: GUARD, hands: 1 }],
  // ── 기운 골목 ──
  ['pack.lamp4', 253, 599, { cast: 'sootLanes', count: 17, spread: 10, whole: LAMP, hands: 1 }],
  [
    'pack.lamp5',
    200,
    592,
    { cast: 'emberRats', count: 18, spread: 9, whole: GUARD, elite: 'elite.echoing' },
  ],
  [
    'pack.lamp6',
    173,
    547,
    {
      ...{ cast: 'streetRanks', count: 24, spread: 14, whole: SLEDGER },
      ...{ elite: 'elite.pulling', poi: 'poi.leanCamp', hands: 1 },
    },
  ],
  ['pack.lamp7', 218, 481, { cast: 'sootLanes', count: 18, spread: 10, whole: LAMP }],
  ['pack.lamp8', 289, 556, { cast: 'lampLine', count: 20, spread: 11, whole: LAMP, hands: 1 }],
  ['pack.lamp9', 262, 505, { cast: 'emberRats', count: 22, spread: 11, whole: GUARD, hands: 1 }],
  ['pack.lamp10', 285, 470, { cast: 'sootLanes', count: 15, spread: 9 }],
  ['pack.lamp11', 344, 561, { cast: 'emberRats', count: 20, spread: 11, hands: 1 }],
  [
    'pack.lamp12',
    362,
    519,
    { cast: 'lampLine', count: 18, spread: 10, whole: LAMP, elite: 'elite.chilling' },
  ],
  ['pack.lamp13', 351, 455, { cast: 'sootLanes', count: 14, spread: 9, hands: 1 }],
  // ── 장터와 조합 마당 ──
  [
    'pack.lamp14',
    346,
    403,
    { cast: 'streetRanks', count: 27, spread: 14, whole: SLEDGER, elite: 'elite.echoing' },
  ],
  ['pack.lamp15', 376, 391, { cast: 'emberRats', count: 26, spread: 13, whole: LAMP }],
  ['pack.lamp16', 318, 328, { cast: 'sootLanes', count: 18, spread: 10, hands: 1 }],
  ['pack.lamp17', 287, 298, { cast: 'emberRats', count: 18, spread: 9, whole: GUARD }],
  [
    'pack.lamp18',
    256,
    259,
    {
      ...{ cast: 'lampLine', count: 26, spread: 15, whole: ['enemy.lampBearer', 'enemy.sledger'] },
      ...{ elite: 'elite.pulling', poi: 'poi.guildCamp', hands: 1 },
    },
  ],
  ['pack.lamp19', 209, 327, { cast: 'sootLanes', count: 18, spread: 10, whole: LAMP, hands: 1 }],
  ['pack.lamp20', 240, 370, { cast: 'emberRats', count: 16, spread: 9 }],
  // ── 다리와 종루 언덕 ──
  ['pack.lamp21', 436, 382, { cast: 'streetRanks', count: 15, spread: 9, whole: GUARD }],
  [
    'pack.lamp22',
    488,
    370,
    { cast: 'streetRanks', count: 24, spread: 13, whole: SLEDGER, elite: 'elite.plated' },
  ],
  ['pack.lamp23', 528, 344, { cast: 'emberRats', count: 22, spread: 12, whole: LAMP }],
  ['pack.lamp24', 524, 272, { cast: 'sootLanes', count: 22, spread: 12, whole: LAMP, hands: 1 }],
  ['pack.lamp25', 562, 249, { cast: 'emberRats', count: 14, spread: 8 }],
  [
    'pack.lamp26',
    612,
    263,
    {
      ...{ cast: 'lampLine', count: 27, spread: 17, elite: 'elite.echoing' },
      whole: ['enemy.castGuard', 'enemy.lampBearer', 'enemy.lampBearer'],
    },
  ],
  ['pack.lamp27', 660, 228, { cast: 'sootLanes', count: 15, spread: 8, hands: 1 }],
  [
    'pack.lamp28',
    706,
    223,
    {
      ...{ cast: 'emberRats', count: 25, spread: 15, whole: SLEDGER },
      ...{ elite: 'elite.chilling', poi: 'poi.ropeCamp', hands: 1 },
    },
  ],
  ['pack.lamp29', 630, 332, { cast: 'streetRanks', count: 20, spread: 11, whole: GUARD }],
  // ── 마른 수로 ──
  ['pack.lamp30', 690, 361, { cast: 'lampLine', count: 22, spread: 13, whole: LAMP, hands: 1 }],
  ['pack.lamp31', 714, 428, { cast: 'emberRats', count: 24, spread: 12, whole: GUARD, hands: 1 }],
  [
    'pack.lamp32',
    701,
    487,
    { cast: 'streetRanks', count: 22, spread: 12, whole: SLEDGER, elite: 'elite.pulling' },
  ],
  ['pack.lamp33', 658, 537, { cast: 'sootLanes', count: 20, spread: 11, whole: LAMP, hands: 1 }],
  // ── 부둣길 ──
  ['pack.lamp34', 742, 370, { cast: 'emberRats', count: 16, spread: 9 }],
  ['pack.lamp35', 764, 407, { cast: 'sootLanes', count: 14, spread: 8, whole: GUARD, hands: 1 }],
  ['pack.lamp36', 763, 481, { cast: 'lampLine', count: 16, spread: 9, whole: LAMP }],
  [
    'pack.lamp37',
    818,
    502,
    {
      ...{
        cast: 'streetRanks',
        count: 25,
        spread: 15,
        whole: ['enemy.sledger', 'enemy.lampBearer'],
      },
      ...{ elite: 'elite.plated', poi: 'poi.quayCamp', hands: 1 },
    },
  ],
  ['pack.lamp38', 730, 547, { cast: 'emberRats', count: 20, spread: 11, whole: LAMP }],
  ['pack.lamp39', 664, 592, { cast: 'sootLanes', count: 18, spread: 11, whole: GUARD, hands: 1 }],
  // ── 앞마당과 작은 광장 ──
  ['pack.lamp40', 602, 584, { cast: 'streetRanks', count: 22, spread: 12, whole: LAMP }],
  ['pack.lamp41', 528, 549, { cast: 'emberRats', count: 18, spread: 9, hands: 1 }],
  [
    'pack.lamp42',
    497,
    507,
    {
      ...{ cast: 'lampLine', count: 27, spread: 15, elite: 'elite.chilling' },
      whole: ['enemy.lampBearer', 'enemy.sledger'],
    },
  ],
  [
    'pack.lamp43',
    493,
    641,
    { cast: 'streetRanks', count: 18, spread: 10, whole: GUARD, elite: 'elite.echoing' },
  ],
]

const MEDIUMS: readonly Medium[] = ['ash', 'oil', 'ash', 'water']
/** 벽과 건물에서 몸의 가운데까지(m) */
const ROOM = 1.7
const HAND_ROOM = 1.15
const APART = 1.1
const TURN = 2.399963
/** 화면 위쪽(북동) */
const [UX, UZ] = [Math.SQRT1_2, -Math.SQRT1_2]

/** 구조물의 네모까지의 거리(m) */
function awayFrom(each: Structure, x: number, z: number): number {
  const [dx, dz] = [x - each.x, z - each.z]
  if (dx * dx + dz * dz > 144) return 12
  const [c, s] = [Math.cos(each.facing), Math.sin(each.facing)]
  const along = Math.max(Math.abs(dx * c + dz * s) - each.width / 2, 0)
  const across = Math.max(Math.abs(dz * c - dx * s) - each.depth / 2, 0)
  return Math.hypot(along, across)
}
/** 가운데에서 걷는 땅으로만 곧게 이어지는가. 벽 너머의 다른 길로 넘어가지 않게 한다 */
const isSeen = (cx: number, cz: number, { x, z }: Vec2) =>
  [0.2, 0.4, 0.6, 0.8].every((t) => sunkenLand(cx + (x - cx) * t, cz + (z - cz) * t) > 0)

export function sunkenPacks(built: readonly Structure[]): HandPackDef[] {
  const isRoomy = ({ x, z }: Vec2, room: number) =>
    sunkenLand(x, z) >= room && built.every((each) => awayFrom(each, x, z) > room - 0.35)
  /** 화면 위쪽 벽의 바로 앞인가 */
  const isUnderWall = ({ x, z }: Vec2, away: number) => sunkenLand(x + UX * away, z + UZ * away) < 0

  return ROWS.map(([id, cx, cz, { hands = 0, spread = 6, ...crowd }]) => {
    const pack = horde(id, [cx, cz], { ...crowd, spread, mediums: MEDIUMS })
    const taken: Vec2[] = []
    const settle = (want: Vec2, fits: (at: Vec2) => boolean, apart: number): Vec2 | null => {
      for (let i = 0; i < 2400; i++) {
        const away = 0.45 * Math.sqrt(i)
        const at = {
          x: Math.round((want.x + away * Math.cos(i * TURN)) * 100) / 100,
          z: Math.round((want.z + away * Math.sin(i * TURN)) * 100) / 100,
        }
        if (!isSeen(cx, cz, at)) continue
        if (fits(at) && taken.every((each) => Math.hypot(each.x - at.x, each.z - at.z) > apart)) {
          taken.push(at)
          return at
        }
      }
      return null
    }
    // 설 자리가 없는 것은 뺀다. 불러오는 때에 던지면 게임이 열리지 않는다
    const wallHands = Array.from({ length: hands }, (_, i): HandPackMember[] => {
      const want = { x: cx + UX * spread, z: cz + UZ * spread }
      const at = settle(
        want,
        (each) => isRoomy(each, HAND_ROOM) && isUnderWall(each, HAND_ROOM + 0.9),
        4,
      )
      if (!at) return []
      return [
        {
          ...{ enemy: 'enemy.wallHand', medium: MEDIUMS[i % MEDIUMS.length] },
          ...{ dx: at.x - cx, dz: at.z - cz, facing: (3 * Math.PI) / 4 },
        },
      ]
    }).flat()
    const members = pack.members.flatMap((each): HandPackMember[] => {
      const isSweep = each.enemy === 'enemy.sootSweep'
      const at = settle(
        { x: cx + each.dx, z: cz + each.dz },
        (spot) => isRoomy(spot, ROOM) && (!isSweep || sunkenLand(spot.x, spot.z) < ROOM + 2),
        APART,
      )
      return at ? [{ ...each, dx: at.x - cx, dz: at.z - cz }] : []
    })
    // 정예가 첫째다
    return { ...pack, members: [...members, ...wallHands] }
  })
}
