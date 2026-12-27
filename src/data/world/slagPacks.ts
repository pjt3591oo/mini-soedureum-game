// 안쪽 둘레길의 동쪽과 찌끼벌에 손으로 놓은 무리(02의 4.3·9.6절). 세 지역은 어느 순서로든 돌므로 어려움은 레벨이
// 아니라 구성으로 오른다. 덩이쇠는 반경이 0.8 m라 여유가 두 칸 넘는 자리에만 둔다.

import { echoing, lids, lungers, needlers, packDefsOf, packRowsOf, shamblers } from './pondPacks.ts'
import { FIRST_NEEDLE_HILL } from './slagTerrain.ts'
import type { HandPackDef, PackDef, PackRow } from './worldDef.ts'

/** 쐐기문 종에서 솥지기 터까지 걷는 차례다. 샛길의 둘은 바가지 야영지 뒤에 적었다 */
const PACKS: readonly HandPackDef[] = [
  // ── 안쪽 둘레길 ──
  {
    id: 'pack.eastRingFirst',
    at: { x: 589, z: 607 },
    members: [
      ...shamblers(['oil', -2, 1], ['ash', 1.5, -1.5], ['oil', 1.5, 1.5]),
      ...lids(['oil', 0, 0]),
    ],
  },
  {
    id: 'pack.eastRingSecond',
    at: { x: 629, z: 547 },
    members: [
      ...shamblers(['oil', -2, 1.5], ['ash', 1, -2], ['oil', 2, 1.5]),
      ...lungers(['oil', -1.5, -1.5]),
    ],
  },
  {
    // 첫 쇠침꾼. 낮은 언덕 위에 하나만 서서 길을 내려다본다
    id: 'pack.firstNeedler',
    at: { x: 678, z: 510 },
    members: [
      ...needlers(['oil', FIRST_NEEDLE_HILL.x - 678, FIRST_NEEDLE_HILL.z - 510]),
      ...shamblers(['oil', -2, 4], ['ash', 1.5, 3], ['oil', 0, 6]),
    ],
  },
  // ── 굴뚝 종에서 바가지 야영지까지 ──
  {
    id: 'pack.slagAfterBell',
    at: { x: 758, z: 555 },
    members: [
      ...shamblers(['oil', -2.5, -1], ['ash', -1.5, 2], ['oil', 1, 3]),
      ...lids(['oil', 0.5, -2.5], ['oil', -0.5, 0]),
      ...needlers(['ash', 4, 1.5]),
    ],
  },
  {
    // 뚜껑지기 줄 뒤의 쇠침꾼
    id: 'pack.ladleYard',
    at: { x: 799, z: 589 },
    poi: 'poi.ladleCamp',
    members: [
      ...shamblers(['oil', 1, 5], ['ash', -4, 3], ['oil', 4, 3]),
      ...lids(['oil', -2.5, -2.5], ['ash', 0, -3], ['oil', 2.5, -2.5]),
      ...needlers(['oil', -2, 3], ['ash', 2, 2]),
    ],
  },
  {
    id: 'pack.ladleChest',
    at: { x: 815, z: 593 },
    poi: 'poi.ladleCamp',
    members: [
      ...shamblers(['oil', -1.5, 2], ['ash', 2, 3]),
      ...needlers(['oil', 1.5, 0.5]),
      echoing('enemy.lidbearer', 'oil', -0.5, -0.5),
    ],
  },
  // ── 수렁 종으로 가는 샛길 ──
  {
    id: 'pack.mirePath',
    at: { x: 828, z: 632 },
    members: [
      ...shamblers(['oil', -2, 1], ['ash', 1.5, -2]),
      ...lids(['ash', 2, 1.5], ['oil', 0, 0]),
    ],
  },
  {
    id: 'pack.mirePathEnd',
    at: { x: 864, z: 680 },
    members: [
      ...shamblers(['oil', -2, 0.5], ['ash', 0.5, -2.5]),
      ...lungers(['ash', 1, -0.5]),
      ...needlers(['oil', 2, 3], ['ash', -0.5, 3.5]),
    ],
  },
  // ── 찌끼 모루 제단까지 ──
  {
    id: 'pack.slagMid',
    at: { x: 847, z: 562 },
    members: [
      ...shamblers(['ash', 1.5, 2.5], ['oil', 0, 3]),
      ...lids(['ash', -2.5, 1], ['oil', -1, -1]),
      ...lungers(['ash', 3, -0.5], ['oil', 2, 1]),
      echoing('enemy.shambler', 'oil', 0.5, 0.5),
    ],
  },
  {
    id: 'pack.beforeSlagAltar',
    at: { x: 892, z: 531 },
    members: [
      ...shamblers(['oil', -2, 1], ['ash', 0.5, 3], ['oil', 2, 1.5]),
      ...lids(['oil', -1.5, -1.5], ['ash', 1, -1]),
    ],
  },
  {
    // 불똥 뿌리기를 처음 써 볼 무리
    id: 'pack.afterSlagAltar',
    at: { x: 915, z: 474 },
    members: [
      ...shamblers(['oil', -2, 2], ['ash', 1, 2.5], ['oil', 2, 0]),
      ...lids(['oil', 0, 1]),
      ...needlers(['oil', -2.5, -1], ['ash', 1, -3]),
      ...lungers(['oil', -1, -2.5]),
    ],
  },
  {
    id: 'pack.beforeRain',
    at: { x: 897, z: 420 },
    members: [
      ...shamblers(['oil', 1.5, 2.5], ['ash', -1.5, 2], ['oil', 0, 0]),
      ...needlers(['oil', -2.5, -2.5], ['oil', 2, -2]),
    ],
  },
  // ── 굳셈을 두르고 만나는 첫 덩이쇠 ──
  {
    id: 'pack.lumpRoad',
    at: { x: 859, z: 381 },
    members: [
      ...shamblers(['oil', 3, 1.5], ['ash', 2, -2.5]),
      ...lids(['oil', 2.5, 3.5]),
      echoing('enemy.lump', 'oil', -1, 0),
    ],
  },
  {
    id: 'pack.pipeYard',
    at: { x: 798, z: 337 },
    poi: 'poi.pipeCamp',
    members: [
      ...shamblers(['oil', 3.5, 0], ['ash', 2, 3], ['oil', -2, 3.5]),
      ...lungers(['ash', 4, -3]),
      ...lids(['oil', 1, -1.5], ['ash', -1.5, 0]),
      ...needlers(['oil', -4, 2]),
    ],
  },
  {
    id: 'pack.pipeChest',
    at: { x: 791, z: 330 },
    poi: 'poi.pipeCamp',
    members: [
      ...shamblers(['ash', 2.5, -2.5], ['oil', -2.5, 2]),
      echoing('enemy.lump', 'oil', -0.5, -1),
    ],
  },
  // ── 솥지기 터로 내려가는 길 ──
  {
    id: 'pack.beforeKeeper',
    at: { x: 834, z: 311 },
    members: [
      ...shamblers(['oil', -2, 2], ['ash', 1.5, 2.5]),
      ...lids(['oil', -2.5, -1], ['oil', 0, 0]),
      ...needlers(['oil', 2, -2.5]),
      ...lungers(['ash', 2.5, 0]),
    ],
  },
  {
    id: 'pack.keeperRoad',
    at: { x: 861, z: 272 },
    members: [
      ...shamblers(['oil', -2, 2], ['ash', 1, 2.5], ['oil', -2.5, 0]),
      ...lids(['oil', -0.5, -1]),
      echoing('enemy.needler', 'oil', 2, -1.5),
    ],
  },
]

/** 못골과 숲(차례 0) 뒤에 더했다. 앞의 순번과 저장 번호를 밀지 않는다 */
export const SLAG_PACKS: readonly HandPackDef[] = PACKS.map((each) => ({ ...each, batch: 1 }))

export const SLAG_PACK_DEFS: readonly PackDef[] = packDefsOf(SLAG_PACKS)
export const SLAG_PACK_ROWS: readonly PackRow[] = packRowsOf(SLAG_PACKS)
