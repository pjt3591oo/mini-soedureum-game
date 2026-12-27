// 대주조당 안뜰에 손으로 놓은 무리(02의 4.5·9.6절). 구역이 없어 죽은 무리는 모두 다시 나온다. 셋에 하나는 나방 떼가 붙는다.

import type { EliteId, EnemyId } from '../../shared/ids.ts'
import { MORE_PACK_ROWS } from './morePacks.ts'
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

/** 나방 떼 하나가 구성원 하나다. 늘 재다(02의 9.4절) */
const moths = (dx: number, dz: number): HandPackMember[] => of('enemy.sootMoths', ['ash', dx, dz])
const elite = (mod: EliteId, enemy: EnemyId, ...[medium, dx, dz]: Row): HandPackMember => ({
  enemy,
  medium,
  dx,
  dz,
  elite: mod,
})

/** 쐐기문에서 서쪽 야영지, 북쪽을 돌아 동쪽, 담금통까지 걷는 차례다. 끝의 둘은 터의 양옆이라 돌아가도 된다 */
const PACKS: readonly HandPackDef[] = [
  // ── 쐐기문에서 야영지까지 ──
  {
    // 문을 지나 처음 만나는 무리. 터의 어귀에서 40 m가 넘어, 다시 일어나도 깨우지 않는다
    id: 'pack.yardGate',
    at: { x: 506, z: 578 },
    members: shamblers(['oil', -2, 1], ['ash', 1.5, -1.5], ['oil', 2, 1.5], ['ash', -1, -2]),
  },
  {
    id: 'pack.yardHunt',
    at: { x: 468, z: 586 },
    members: [
      ...shamblers(['ash', 2, 0.5]),
      ...lungers(['oil', -2, 0.5], ['water', 0, -2.5], ['ash', -0.5, 2.5]),
    ],
  },
  // ── 거푸집 야영지: 뚜껑지기 줄 뒤에 쇠침꾼, 상자 앞에 겹껍질 덩이쇠 ──
  {
    id: 'pack.frameYard',
    at: { x: 452, z: 561 },
    poi: 'poi.frameCamp',
    members: [
      ...shamblers(['oil', 3, 2], ['ash', 0.5, 3.5], ['water', 3.5, -1]),
      ...lids(['ash', 1.5, 1], ['oil', 2, -2.5], ['water', -0.5, 1.5]),
      ...needlers(['ash', -2.5, -0.5], ['oil', -1.5, -3]),
    ],
  },
  {
    id: 'pack.frameChest',
    at: { x: 459, z: 547 },
    poi: 'poi.frameCamp',
    members: [
      elite('elite.plated', 'enemy.lump', 'oil', 0.5, 0.5),
      ...shamblers(['ash', -2.5, 1.5]),
      ...lids(['ash', 3, 1]),
      ...needlers(['water', -1, -2.5]),
    ],
  },
  // ── 서쪽에서 북쪽까지 ──
  {
    id: 'pack.yardWestWall',
    at: { x: 430, z: 528 },
    members: [
      ...shamblers(['oil', 2, 1.5], ['ash', 2.5, -1], ['oil', 0, 3]),
      ...lids(['ash', 0.5, 0]),
      ...lungers(['oil', -1.5, 1.5], ['water', -1, -2]),
      ...needlers(['ash', -3, -0.5]),
      ...moths(1, -3.5),
    ],
  },
  {
    id: 'pack.yardWestStair',
    at: { x: 429, z: 491 },
    members: [
      ...shamblers(['oil', 2, 1.5], ['ash', 1, 3], ['water', 2.5, -1]),
      ...needlers(['oil', -1.5, -2], ['ash', -2, 1]),
    ],
  },
  {
    id: 'pack.yardWestFrames',
    at: { x: 454, z: 467 },
    members: [
      ...shamblers(['ash', 1.5, 3], ['oil', -2.5, 2]),
      ...lids(['oil', 2, 0.5], ['ash', -0.5, 1]),
      ...needlers(['ash', -3, -1.5], ['oil', -1, -3], ['water', 1.5, -2.5], ['oil', 3.5, -2]),
      ...moths(0, 4.5),
    ],
  },
  {
    id: 'pack.yardNorthWest',
    at: { x: 477, z: 431 },
    members: [
      elite('elite.pulling', 'enemy.shambler', 'ash', 0, 0),
      ...shamblers(['oil', 2, 2]),
      ...lids(['ash', -2, 1.5], ['oil', -0.5, 2.5]),
      ...lungers(['oil', -3, -1], ['water', 3, 0]),
      ...needlers(['ash', -1, -2], ['oil', 1.5, -2]),
    ],
  },
  // ── 북쪽에서 동쪽까지 ──
  {
    // 첫 큰 무리의 뒤에는 터로 곧장 내려가는 빈자리가 있다
    id: 'pack.yardNorthEast',
    at: { x: 547, z: 431 },
    members: [
      ...shamblers(['oil', -3, 2], ['ash', -1.5, 3], ['water', 0.5, 3.5]),
      ...shamblers(['ash', 2.5, 3], ['oil', 3.5, 1.5], ['water', -4, 0]),
      ...lids(['oil', -1, 1], ['ash', 1.5, 1], ['oil', 0.5, -1]),
      ...needlers(['ash', -2.5, -1.5], ['oil', 0, -3], ['ash', 2.5, -1.5], ['water', 4.5, -1]),
    ],
  },
  {
    id: 'pack.yardEastFrames',
    at: { x: 573, z: 466 },
    members: [
      elite('elite.chilling', 'enemy.lidbearer', 'ash', -0.5, 0.5),
      ...shamblers(['water', -2.5, 2], ['ash', 1, 3]),
      ...lids(['oil', 2, 1]),
      ...lungers(['oil', -3, -1]),
      ...needlers(['ash', -0.5, -2.5], ['oil', 2, -2], ['water', 3.5, 0]),
    ],
  },
  {
    id: 'pack.yardEastWall',
    at: { x: 597, z: 495 },
    members: [
      ...shamblers(['water', -2.5, 1.5], ['ash', -1, 3], ['ash', -3, -1]),
      ...lids(['oil', -0.5, 0.5]),
      ...lungers(['oil', 1.5, 2], ['ash', 1, -2], ['water', -1, -3]),
      ...needlers(['oil', 3, 0]),
      ...moths(-3.5, 3.5),
    ],
  },
  {
    // 담금통을 지키는 셋째 정예
    id: 'pack.beforeBellVat',
    at: { x: 594, z: 534 },
    members: [
      elite('elite.echoing', 'enemy.lunger', 'oil', 0, 0.5),
      ...shamblers(['ash', -2, 2]),
      ...lids(['oil', -2.5, -0.5]),
      ...lungers(['ash', -0.5, 3], ['water', 2, 2]),
      ...needlers(['oil', -1, -2.5], ['ash', 1.5, -2], ['water', 3, -0.5]),
    ],
  },
  // ── 담금통에서 어귀까지 ──
  {
    id: 'pack.yardSouthEast',
    at: { x: 551, z: 583 },
    members: [
      ...shamblers(['water', -2, 1.5], ['ash', 1, 2.5]),
      ...lids(['ash', -0.5, -0.5]),
      ...needlers(['oil', 2, -1.5], ['ash', 3, 1]),
    ],
  },
  // ── 터의 서쪽과 동쪽. 큰 무리 둘이라 끓음에서 담글 자리다. 종의 혀와 싸우는 동안 끼어들지 않게 터의 가장자리에서
  // 구성원까지 가장 먼 감지 거리(18 m)만큼 뗀다 ──
  {
    id: 'pack.yardWestMarch',
    at: { x: 452, z: 511 },
    members: [
      ...shamblers(['oil', 3.5, 0], ['ash', 3, 2.5], ['oil', 1, 4]),
      ...shamblers(['ash', 3, -2.5], ['oil', 0.5, -3.5], ['water', -1.5, 3]),
      ...lids(['ash', 1.5, 1], ['oil', 1.5, -1], ['ash', -0.5, 0]),
      ...lungers(['oil', -3, 1.5], ['ash', -3, -1.5], ['oil', -1.5, -3], ['water', -4.5, 0]),
      ...moths(3.5, 4.5),
    ],
  },
  {
    id: 'pack.yardEastMarch',
    at: { x: 572, z: 511 },
    members: [
      ...shamblers(['oil', -3.5, 0], ['ash', -3, 2.5], ['oil', -1, 4]),
      ...shamblers(['ash', -3, -2.5], ['oil', -0.5, -3.5], ['water', 1.5, 3]),
      ...lids(['oil', -1.5, 1], ['ash', -1.5, -1], ['oil', 0.5, 0]),
      ...lungers(['ash', 3, 1.5], ['oil', 3, -1.5], ['ash', 1.5, -3], ['water', 4.5, 0]),
      ...moths(-3.5, 4.5),
    ],
  },
]

/** 앞서 만든 어느 무리보다 뒤에 놓는 차례. 먼저 만든 무리의 순번과 저장 번호가 밀리지 않는다 */
const LAST_BATCH = 100
/** 큰 무리(01의 8.1절) */
const LARGE_LEAST = 12

export const COURTYARD_PACKS: readonly HandPackDef[] = PACKS.map((each) => ({
  ...each,
  batch: LAST_BATCH,
}))

/** 손으로 놓은 무리를 빼면 쓰이는 02의 9.6절 구성. 나머지 넷은 `valleyLayout.ts`에 있다 */
const DRAWN: readonly PackDef[] = [
  {
    ...{ id: 'pack.lidRow', size: 'medium' },
    members: [
      { enemy: 'enemy.shambler', min: 3, max: 3 },
      { enemy: 'enemy.lidbearer', min: 3, max: 3 },
      { enemy: 'enemy.needler', min: 2, max: 2 },
    ],
  },
  {
    ...{ id: 'pack.drive', size: 'medium' },
    members: [
      { enemy: 'enemy.shambler', min: 5, max: 5 },
      { enemy: 'enemy.lidbearer', min: 1, max: 1 },
      { enemy: 'enemy.lunger', min: 3, max: 3 },
    ],
  },
  {
    ...{ id: 'pack.largeLunger', size: 'large' },
    members: [
      { enemy: 'enemy.shambler', min: 7, max: 7 },
      { enemy: 'enemy.lidbearer', min: 3, max: 3 },
      { enemy: 'enemy.lunger', min: 2, max: 4 },
    ],
  },
  {
    ...{ id: 'pack.largeNeedler', size: 'large' },
    members: [
      { enemy: 'enemy.shambler', min: 7, max: 7 },
      { enemy: 'enemy.lidbearer', min: 3, max: 3 },
      { enemy: 'enemy.needler', min: 2, max: 4 },
    ],
  },
]

export const COURTYARD_PACK_DEFS: readonly PackDef[] = [
  ...DRAWN,
  ...packDefsOf(COURTYARD_PACKS).map((each, i): PackDef => {
    const count = COURTYARD_PACKS[i].members.filter((m) => m.enemy !== 'enemy.sootMoths').length
    return count >= LARGE_LEAST ? { ...each, size: 'large' } : each
  }),
]
/** 소 30, 중 50, 대 20(02의 9.6절). 뒤의 줄은 손으로 놓은 무리의 이름이다 */
export const COURTYARD_PACK_ROWS: readonly PackRow[] = [
  { pack: 'pack.scattered', weight: 8 },
  { pack: 'pack.oneLid', weight: 4 },
  { pack: 'pack.hunt', weight: 6 },
  { pack: 'pack.needles', weight: 12 },
  { pack: 'pack.mixed', weight: 20 },
  { pack: 'pack.lidRow', weight: 18 },
  { pack: 'pack.drive', weight: 12 },
  { pack: 'pack.largeLunger', weight: 10 },
  { pack: 'pack.largeNeedler', weight: 10 },
  ...packRowsOf(COURTYARD_PACKS),
  ...MORE_PACK_ROWS,
]
