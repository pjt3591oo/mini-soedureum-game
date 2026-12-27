// 선택 자리에 손으로 놓은 무리: 고개 둘의 길 위(02의 9.6절 간격)와 거푸집 굴의 칸마다의 파도(02의 8.3절).
import type { EliteId, EnemyId, PoiId } from '../../shared/ids.ts'
import { PITS, type PitName } from './outerTerrain.ts'
import {
  lids,
  lungers,
  needlers,
  of,
  packDefsOf,
  packRowsOf,
  type Row,
  shamblers,
} from './pondPacks.ts'
import type { HandPackDef, HandPackMember, PackDef, PackRow } from './worldDef.ts'

const elite = (mod: EliteId, enemy: EnemyId, ...[medium, dx, dz]: Row): HandPackMember => ({
  ...{ enemy, medium, dx, dz, elite: mod },
})

const PASSES: readonly HandPackDef[] = [
  {
    // 고개를 오르기 전
    id: 'pack.passWood',
    at: { x: 201, z: 270 },
    members: [
      ...shamblers(['ash', -1.5, 2], ['ash', 1.5, 1.5]),
      ...lungers(['water', 0.5, -2]),
      ...lids(['ash', -1, -0.5]),
    ],
  },
  {
    id: 'pack.passSaddle',
    at: { x: 288, z: 213 },
    members: [
      ...shamblers(['water', -2, 1.5], ['oil', 1.5, 2]),
      ...lids(['water', -1, -0.5]),
      ...lungers(['oil', 1.5, -1.5]),
    ],
  },
  {
    id: 'pack.passStep',
    at: { x: 351, z: 209 },
    members: [
      ...shamblers(['ash', -2, 1]),
      ...lids(['water', 0, 0]),
      ...needlers(['oil', 2.5, -1], ['water', 1.5, 2]),
    ],
  },
  {
    // 능선에서 벌로 내려서는 비탈
    id: 'pack.passSlag',
    at: { x: 806, z: 298 },
    members: [
      ...shamblers(['oil', -1.5, 2], ['ash', 1, 2.5]),
      ...lids(['oil', 0, -0.5]),
      ...needlers(['ash', 1.5, -2.5]),
    ],
  },
]

/** 칸의 가운데에서 본 자리. 차례가 곧 저장에 적히는 순번이라 바꾸지 않는다 */
const ROOMS: Readonly<Record<PitName, readonly (readonly HandPackMember[])[]>> = {
  nearPit: [
    shamblers(['water', -2.5, 1], ['oil', 0, 2.5], ['ash', 2, 0], ['oil', -0.5, -2]),
    [
      ...shamblers(['ash', -2.5, 1.5], ['water', 2.5, 1], ['oil', 0, 3], ['ash', 1, -2.5]),
      ...lids(['oil', -1, 0], ['ash', 1, 0.5]),
    ],
    [
      ...shamblers(['oil', -2.5, 1.5], ['ash', 0.5, 3], ['water', -2.5, -1.5]),
      elite('elite.pulling', 'enemy.lidbearer', 'oil', 0, 0),
    ],
  ],
  charPit: [
    [
      ...shamblers(['ash', -2, 1], ['water', 1.5, 2], ['ash', 1, -2]),
      ...of('enemy.sootMoths', ['ash', -1, -2.5]),
    ],
    lungers(['ash', -2.5, 1], ['water', 1, 2.5], ['ash', 2.5, -0.5], ['ash', -0.5, -2.5]),
    [
      ...shamblers(['ash', -2.5, 2], ['water', 0.5, 3], ['ash', 2.5, 1.5], ['ash', 2, -2]),
      ...shamblers(['water', -3, -0.3]),
      ...lids(['ash', -1, 0.3], ['water', 1, 0]),
      ...of('enemy.sootMoths', ['ash', 0, -3]),
    ],
    [
      ...shamblers(['ash', -2.5, 1.5], ['water', 0.5, 3], ['ash', -2.5, -1.5]),
      elite('elite.echoing', 'enemy.lunger', 'ash', 0, 0),
    ],
  ],
  slagPit: [
    shamblers(['oil', -2.5, 1], ['ash', 0, 2.5], ['oil', 2, 0], ['ash', -0.5, -2]),
    [...lids(['oil', -2, 0.5], ['ash', 0, 1.5], ['oil', 2, 0.5]), ...needlers(['ash', 0, -3])],
    [
      ...shamblers(['oil', -3, 1], ['ash', -1, 2.5], ['oil', 1.5, 2.5], ['ash', 3, 0.5]),
      ...shamblers(['oil', 0, 0]),
      ...needlers(['oil', -1.5, -3], ['ash', 1.5, -3]),
    ],
    [
      ...shamblers(['oil', -2.5, 2], ['ash', 0.5, 3.3], ['oil', -3, -1]),
      ...of('enemy.lump', ['oil', 0, 0]),
    ],
  ],
  ridgePit: [
    lungers(['water', -2, 1], ['oil', 1, 2], ['ash', 1.5, -1.5]),
    [
      ...shamblers(['water', -2.5, 1], ['oil', 0, 2.5], ['oil', 2.5, 0.5], ['water', 0, -0.5]),
      ...needlers(['ash', 0, -3]),
    ],
    lids(['water', -2, 1.5], ['oil', 0, 2], ['ash', 2, 1], ['water', 0.5, -1]),
    [
      ...shamblers(['water', -3, 1], ['oil', -1, 3], ['ash', 2, 2.5], ['oil', 3, 0]),
      ...lungers(['water', -1, 0], ['oil', 1, 0.5]),
      ...needlers(['water', -1.5, -3], ['oil', 0.6, -1.9]),
    ],
    [
      ...shamblers(['water', -2.5, 2], ['oil', 0.5, 3.3], ['ash', -3, -1]),
      elite('elite.plated', 'enemy.lump', 'oil', 0, 0),
    ],
  ],
}

const PIT_PACKS: readonly HandPackDef[] = (Object.keys(ROOMS) as PitName[]).flatMap((name) =>
  ROOMS[name].map(
    (members, i): HandPackDef => ({
      id: `pack.${name}${i + 1}`,
      at: PITS[name].rooms[i],
      poi: `poi.${name}` as PoiId,
      members,
    }),
  ),
)

/** 안뜰(100) 뒤다. 먼저 만든 무리의 순번과 저장 번호가 밀리지 않는다 */
const BATCH = 110

export const PASS_PACKS: readonly HandPackDef[] = PASSES.map((each) => ({ ...each, batch: BATCH }))
export const OUTER_PACKS: readonly HandPackDef[] = [
  ...PASS_PACKS,
  ...PIT_PACKS.map((each) => ({ ...each, batch: BATCH })),
]

export const OUTER_PACK_DEFS: readonly PackDef[] = packDefsOf(OUTER_PACKS)
/** 굴의 무리는 길 위에 나오지 않는다 */
export const OUTER_PACK_ROWS: readonly PackRow[] = packRowsOf(PASS_PACKS)
