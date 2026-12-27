// 안쪽 둘레길과 숯막 숲에 손으로 놓은 무리(02의 4.2·9.6절). 숯가마 야영지부터 둘에 하나꼴로 나방 떼가 붙는다.
import { echoing, lids, lungers, of, packDefsOf, packRowsOf, shamblers } from './pondPacks.ts'
import type { HandPackDef, HandPackMember, PackDef, PackRow } from './worldDef.ts'

/** 나방 떼 하나가 구성원 하나다. 마릿수는 03이 정한다. 늘 재다(02의 9.4절) */
const moths = (dx: number, dz: number): HandPackMember[] => of('enemy.sootMoths', ['ash', dx, dz])

/**
 * 쐐기문 종에서 숯어미 터까지 걷는 차례다. 탕도와 샛길 위가 12무리이고 나머지 둘은 바깥 둘레길에 있다.
 * 길에 붙여 놓아 길을 따라가면 지나치지 않는다
 */
export const FOREST_PACKS: readonly HandPackDef[] = [
  // ── 안쪽 둘레길과 서쪽 탕도의 첫머리. 아직 나방이 없다 ──
  {
    id: 'pack.ringFirst',
    at: { x: 432, z: 606 },
    members: shamblers(['ash', -2, 1], ['water', 1.5, -1], ['water', 0.5, 2.5], ['ash', -1, -2]),
  },
  {
    id: 'pack.ringSecond',
    at: { x: 391, z: 540 },
    members: [
      ...shamblers(['ash', -2, 1.5], ['water', 1.5, 2], ['ash', 2, -1.5]),
      ...lids(['ash', 0, 0]),
    ],
  },
  {
    // 튐쇠 둘이 처음 함께 온다. 길이 곧아 멀리서 보인다
    id: 'pack.woodEdge',
    at: { x: 344, z: 511 },
    members: [
      ...shamblers(['ash', 2, 1.5], ['ash', 1.5, -2], ['water', 2.5, 0]),
      ...lungers(['ash', -2, -1.5], ['water', -2, 2]),
    ],
  },
  {
    id: 'pack.woodAfterBell',
    at: { x: 262, z: 473 },
    members: [
      ...shamblers(['ash', 2, 1.5], ['ash', 1.5, -2], ['water', -1, 2.5]),
      ...lids(['water', 0, 0]),
      ...lungers(['ash', -2.5, -1]),
    ],
  },
  // ── 숯가마 야영지. 첫 나방 떼, 정예는 상자 앞에 선다 ──
  {
    id: 'pack.kilnYard',
    at: { x: 222, z: 427 },
    poi: 'poi.kilnCamp',
    members: [
      ...shamblers(['ash', 3, 2], ['ash', 2.5, -2.5], ['water', 0, 3.5], ['ash', -1.5, -3]),
      ...lids(['ash', 0.5, 0]),
      ...lungers(['water', -3, 1.5], ['ash', 4, -0.5]),
      ...moths(-1, 1.5),
    ],
  },
  {
    id: 'pack.kilnChest',
    at: { x: 212, z: 418 },
    poi: 'poi.kilnCamp',
    members: [
      ...shamblers(['ash', 2, 2], ['water', 2.5, -1.5]),
      ...lungers(['ash', -1, 3]),
      echoing('enemy.lidbearer', 'ash', -0.5, -0.5),
    ],
  },
  // ── 바깥 둘레길. 주 진행에는 없다 ──
  {
    id: 'pack.outerRing',
    at: { x: 200, z: 366 },
    members: [
      ...shamblers(['ash', 1.5, 2]),
      ...lungers(['ash', -2, 0.5], ['water', 0.5, -2.5], ['ash', 2, -1]),
      ...moths(0, 0),
    ],
  },
  {
    id: 'pack.outerRingEnd',
    at: { x: 187, z: 306 },
    members: [
      ...shamblers(['ash', 2, 1.5], ['water', -2, 1.5], ['ash', 0.5, 2.5]),
      echoing('enemy.shambler', 'ash', 0, -1),
      ...moths(1, -2.5),
    ],
  },
  // ── 숯가마에서 담금통을 지나 모루 제단까지 ──
  {
    id: 'pack.woodNorth',
    at: { x: 180, z: 429 },
    members: [
      ...shamblers(['ash', 2.5, 1], ['water', 1, -2.5], ['ash', 0.5, 2.5], ['ash', -2, -2]),
      ...lids(['ash', 1, 0]),
      ...lungers(['ash', -2, 1.5], ['water', -3.5, -0.5]),
    ],
  },
  {
    id: 'pack.beforeVat',
    at: { x: 144, z: 455 },
    members: [
      ...shamblers(['ash', 2, 1], ['ash', 1, -2], ['water', -1, 2]),
      ...lids(['water', 0, 0]),
      ...moths(-2, -1),
    ],
  },
  {
    id: 'pack.afterVat',
    at: { x: 103, z: 510 },
    members: [
      ...shamblers(['ash', 1.5, -2], ['water', 2, 1.5]),
      ...lungers(['ash', -2, -1.5], ['water', -1.5, 2]),
      echoing('enemy.lunger', 'ash', 0, 0),
    ],
  },
  {
    id: 'pack.beforeAltar',
    at: { x: 126, z: 558 },
    members: [
      ...shamblers(['ash', -2, -1], ['water', 1.5, -2], ['water', 2, 1.5], ['ash', -1, 2]),
      ...lids(['ash', 0, 0]),
      ...moths(2.5, 0),
    ],
  },
  // ── 풀무 숨을 처음 써 볼 무리 ──
  {
    id: 'pack.afterAltar',
    at: { x: 162, z: 622 },
    members: [
      ...shamblers(['ash', -1.5, 1.5], ['water', 0, -2]),
      ...lids(['ash', -0.5, 0]),
      ...lungers(['ash', 2, 1], ['water', 1.5, -1.5], ['ash', 0.5, 3]),
    ],
  },
  // ── 장작 야영지의 골목 ──
  {
    id: 'pack.logAlley',
    at: { x: 192, z: 684 },
    poi: 'poi.logCamp',
    members: [
      ...shamblers(['ash', 2.5, 1], ['water', 3, -1.5], ['ash', 0, -2]),
      ...lungers(['ash', -2.5, 1], ['ash', -3, -1.5], ['water', 0.5, 2]),
      ...moths(1, 0),
    ],
  },
  {
    id: 'pack.logChest',
    at: { x: 203, z: 680 },
    poi: 'poi.logCamp',
    members: [
      ...shamblers(['ash', -1, -2.5], ['ash', -1.5, 1.5]),
      ...lids(['water', -2, -0.5]),
      echoing('enemy.lunger', 'ash', 0.5, -0.5),
    ],
  },
  {
    id: 'pack.ashPath',
    at: { x: 233, z: 671 },
    members: [
      ...shamblers(['ash', -2, 1], ['water', 1.5, -1.5], ['ash', 2, 2]),
      ...lungers(['ash', 0, 0]),
      ...moths(-1, -2),
    ],
  },
  // ── 숯어미 터로 내려가는 길 ──
  {
    id: 'pack.woodSouth',
    at: { x: 165, z: 711 },
    members: [
      ...shamblers(['ash', 1.5, -2], ['water', 2, 1], ['water', -1.5, 2]),
      ...lids(['ash', 0, -0.5]),
      echoing('enemy.shambler', 'ash', -0.5, 0.8),
    ],
  },
  {
    id: 'pack.beforeYard',
    at: { x: 148, z: 743 },
    members: [
      ...shamblers(['ash', 1.5, 1.5], ['ash', -1.5, 1], ['water', 0, -2]),
      ...lungers(['ash', -2, -2], ['water', 2.5, -1]),
      ...moths(0, 2.5),
    ],
  },
]

export const FOREST_PACK_DEFS: readonly PackDef[] = packDefsOf(FOREST_PACKS)
export const FOREST_PACK_ROWS: readonly PackRow[] = packRowsOf(FOREST_PACKS)
