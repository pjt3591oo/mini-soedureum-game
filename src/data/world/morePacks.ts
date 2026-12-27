// 길 사이와 들판을 채우는 무리(02의 9.6절). 가르치는 차례나 정예가 없고, 지역의 보통 구성만 되풀이한다.
// 자리는 서 있을 수 있고 다른 무리에서 30 m(뒤에 더한 것은 24 m), 제단과 도편수 터에서 42 m, 굴에서 62 m, 물목 마을에서 60 m 넘게
// 떨어진 곳만 골랐다. 반경 60 m에 든 적이 깨어난 적의 상한(`POOL_SIZES.enemies`)을 넘지 않는다.
import type { EliteId } from '../../shared/ids.ts'
import { lids, lungers, needlers, of, packDefsOf, packRowsOf, shamblers } from './pondPacks.ts'
import type { HandPackDef, PackDef, PackRow } from './worldDef.ts'

const FIRST: readonly HandPackDef[] = [
  // ── region.pondVillage ──
  {
    id: 'pack.more1',
    at: { x: 546, z: 774 },
    members: [
      ...shamblers(
        ['water', -1.2, 1.8],
        ['ash', -0.4, -2.5],
        ['ash', 2.2, 1.7],
        ['water', -3, 0.2],
      ),
    ],
  },
  {
    id: 'pack.more2',
    at: { x: 612, z: 807 },
    members: [
      ...shamblers(
        ['water', 0.2, -2.1],
        ['water', 1.4, 1.9],
        ['water', -2.6, -0.5],
        ['water', 2.4, -1.5],
        ['water', -2.5, 1.7],
      ),
    ],
  },
  {
    id: 'pack.more3',
    at: { x: 390, z: 816 },
    members: [
      ...shamblers(
        ['water', 1.4, 1.6],
        ['ash', -1.7, -1.8],
        ['water', 0.7, -2.7],
        ['water', -0.6, 2.9],
      ),
    ],
  },
  {
    id: 'pack.more4',
    at: { x: 588, z: 825 },
    members: [
      ...shamblers(
        ['water', 1.5, 1.4],
        ['water', -2.4, 0],
        ['water', 2, -1.8],
        ['ash', -0.3, 2.8],
        ['water', -1.8, -2.4],
      ),
    ],
  },
  {
    id: 'pack.more5',
    at: { x: 606, z: 864 },
    members: [
      ...shamblers(
        ['ash', -1.7, 1.2],
        ['ash', 0.5, -2.4],
        ['water', 1.3, 2.3],
        ['ash', -2.7, -0.9],
      ),
      ...lids(['ash', 2.7, -1.3]),
    ],
  },
  {
    id: 'pack.more6',
    at: { x: 570, z: 885 },
    members: [
      ...shamblers(['ash', 2.1, 0], ['ash', -1.8, 1.7], ['water', 0.2, -2.8], ['water', 1.9, 2.4]),
    ],
  },
  {
    id: 'pack.more7',
    at: { x: 510, z: 888 },
    members: [
      ...shamblers(
        ['ash', -1.1, 1.7],
        ['water', -0.4, -2.4],
        ['ash', 2.1, 1.6],
        ['ash', -2.8, 0.2],
      ),
      ...lids(['ash', 2.1, -2.2]),
    ],
  },
  // ── region.charWood ──
  {
    id: 'pack.more8',
    at: { x: 165, z: 282 },
    members: [
      ...shamblers(['ash', -0.2, -2], ['water', 1.7, 1.5], ['ash', -1.9, -1.6], ['ash', 1.9, -1.8]),
      ...lids(['ash', -0.2, 2.8], ['water', -2.9, -0.6]),
      ...of('enemy.sootMoths', ['ash', -1, -2.9]),
    ],
  },
  {
    id: 'pack.more9',
    at: { x: 156, z: 318 },
    members: [
      ...shamblers(
        ['ash', -1.4, 1.5],
        ['ash', 0, -2.3],
        ['water', 1.7, 1.9],
        ['water', -2.7, -0.3],
      ),
      ...lungers(['ash', 2.3, -1.7], ['ash', -2.3, -2]),
    ],
  },
  {
    id: 'pack.more10',
    at: { x: 192, z: 336 },
    members: [
      ...shamblers(
        ['water', 1.2, -1.6],
        ['ash', 0.3, 2.3],
        ['ash', -1.9, -1.7],
        ['ash', 2.7, -0.1],
      ),
      ...lungers(['ash', -2.1, 2], ['ash', 0.2, -3]),
    ],
  },
  {
    id: 'pack.more11',
    at: { x: 102, z: 447 },
    members: [
      ...shamblers(['ash', 1.7, 1.1], ['water', -0.8, -2.2], ['ash', 1.5, -2.1]),
      ...lids(['ash', 0.3, 2.7]),
      ...lungers(['ash', 2.8, -0.9], ['ash', 0.5, -3]),
    ],
  },
  {
    id: 'pack.more12',
    at: { x: 246, z: 447 },
    members: [
      ...shamblers(
        ['water', 2, -0.4],
        ['ash', -1.4, 1.9],
        ['ash', -0.3, -2.5],
        ['ash', 2.1, 1.8],
        ['water', -2.9, 0.1],
      ),
      ...of('enemy.sootMoths', ['ash', 2.2, -2.1]),
    ],
  },
  {
    id: 'pack.more13',
    at: { x: 123, z: 477 },
    members: [
      ...shamblers(['ash', 0.3, -2], ['ash', 1.3, 1.9], ['ash', -2.5, -0.6]),
      ...lids(['ash', 2.4, -1.3]),
      ...lungers(['ash', -0.9, 2.8], ['water', -1.3, -2.8]),
    ],
  },
  {
    id: 'pack.more14',
    at: { x: 279, z: 498 },
    members: [
      ...shamblers(['water', -0.3, -2], ['ash', 1.8, 1.5], ['ash', -2.6, 0.1], ['ash', 1.9, -1.9]),
      ...lungers(['water', -0.1, 2.9], ['ash', -2, -2.3]),
    ],
  },
  {
    id: 'pack.more15',
    at: { x: 303, z: 516 },
    members: [
      ...shamblers(['ash', -1.9, 0.7], ['ash', 1.1, -2.1], ['ash', 0.6, 2.5]),
      ...lids(['ash', -2.3, -1.5]),
      ...lungers(['ash', 2.9, -0.5], ['water', -3, 0.6]),
    ],
  },
  {
    id: 'pack.more16',
    at: { x: 102, z: 540 },
    members: [
      ...shamblers(
        ['water', 2, -0.2],
        ['ash', -1.6, 1.7],
        ['ash', 0, -2.6],
        ['water', 1.9, 2],
        ['water', -2.9, -0.3],
      ),
      ...of('enemy.sootMoths', ['ash', 2.4, -1.8]),
    ],
  },
  {
    id: 'pack.more17',
    at: { x: 174, z: 660 },
    members: [
      ...lungers(['ash', 1, -1.8], ['water', 0.6, 2.3], ['ash', -2.2, -1.4], ['ash', 2.8, -0.5]),
      ...shamblers(['ash', -1.8, 2.4]),
    ],
  },
  {
    id: 'pack.more18',
    at: { x: 255, z: 693 },
    members: [
      ...shamblers(
        ['ash', 1.6, -1.2],
        ['ash', -0.5, 2.2],
        ['ash', -1.3, -2.2],
        ['water', 2.5, 0.8],
      ),
      ...lids(['ash', -2.5, 1.2], ['ash', 1.1, -2.7]),
      ...of('enemy.sootMoths', ['ash', 1.1, 2.9]),
    ],
  },
  {
    id: 'pack.more19',
    at: { x: 270, z: 720 },
    members: [
      ...lungers(['ash', 1, 1.8], ['water', -2.3, -0.8], ['ash', 2.4, -1.1], ['ash', -1.2, 2.6]),
      ...shamblers(['ash', -1, -2.9]),
    ],
  },
  // ── region.slagFlat ──
  {
    id: 'pack.more20',
    at: { x: 825, z: 351 },
    members: [
      ...shamblers(['oil', 1.8, 1], ['oil', -2.3, 0.6], ['oil', 1.4, -2.1], ['ash', 0.4, 2.7]),
      ...lids(['ash', -2.3, -1.8], ['oil', 3, -0.2]),
    ],
  },
  {
    id: 'pack.more21',
    at: { x: 888, z: 390 },
    members: [
      ...shamblers(
        ['oil', 2, 0.4],
        ['oil', -2, 1.2],
        ['ash', 0.7, -2.5],
        ['oil', 1.2, 2.4],
        ['oil', -2.7, -1],
        ['ash', 2.8, -1.1],
      ),
    ],
  },
  {
    id: 'pack.more22',
    at: { x: 897, z: 450 },
    members: [
      ...shamblers(['oil', 1, 1.8], ['oil', -2.2, -0.7], ['oil', 2.3, -1.1], ['oil', -1, 2.5]),
      ...needlers(['oil', -1, -2.7], ['oil', 2.7, 1.4]),
    ],
  },
  {
    id: 'pack.more23',
    at: { x: 720, z: 486 },
    members: [
      ...shamblers(
        ['oil', -1.2, 1.6],
        ['oil', 1.4, -1.9],
        ['oil', 1.9, 1.7],
        ['oil', -2.7, 0],
        ['oil', 2.9, -0.1],
        ['oil', -2.2, 2.1],
      ),
    ],
  },
  {
    id: 'pack.more24',
    at: { x: 708, z: 519 },
    members: [
      ...shamblers(['oil', 0.5, 2], ['oil', -2, -1.3], ['ash', 2.5, -0.4], ['oil', -1.7, 2.2]),
      ...needlers(['oil', -0.2, -2.9], ['oil', 2.2, 2.1]),
    ],
  },
  {
    id: 'pack.more25',
    at: { x: 732, z: 537 },
    members: [
      ...lids(['ash', 1.6, 1.4], ['ash', -2.4, 0.1], ['ash', 1.9, -1.8]),
      ...needlers(['oil', -0.2, 2.8], ['ash', -1.9, -2.4]),
    ],
  },
  {
    id: 'pack.more26',
    at: { x: 810, z: 561 },
    members: [
      ...shamblers(['oil', 1.9, 0.5], ['oil', -2, 1.1], ['ash', 0.8, -2.4]),
      ...lids(['oil', 1.1, 2.4], ['oil', -2.6, -1.1]),
      ...needlers(['ash', 2.8, -1], ['oil', -1.4, 2.7]),
    ],
  },
  {
    id: 'pack.more27',
    at: { x: 786, z: 618 },
    members: [
      ...lids(['oil', 1.6, -1.4], ['oil', -0.3, 2.4], ['oil', -1.6, -2.1]),
      ...needlers(['oil', 2.8, 0.6], ['ash', -2.6, 1.6]),
    ],
  },
  {
    id: 'pack.more28',
    at: { x: 768, z: 654 },
    members: [
      ...shamblers(['oil', 1.9, 0.6], ['oil', -2.1, 1], ['ash', 0.9, -2.3]),
      ...lids(['oil', 0.9, 2.5], ['oil', 2.4, -1.5]),
      ...needlers(['ash', -0.8, 2.8], ['ash', 1.8, 1.7]),
    ],
  },
  {
    id: 'pack.more29',
    at: { x: 849, z: 654 },
    members: [
      ...shamblers(['oil', -1.3, -1.6], ['oil', 2.3, 0.3], ['ash', -2.1, 1.5], ['oil', 0.6, -2.7]),
      ...lids(['oil', 1.4, 2.5], ['oil', -2.9, -0.9]),
    ],
  },
  {
    id: 'pack.more30',
    at: { x: 762, z: 684 },
    members: [
      ...shamblers(['oil', 2, -0.4], ['ash', -1.4, 1.9], ['ash', -0.3, -2.6], ['oil', 2, 1.8]),
      ...lids(['ash', -2.9, 0], ['oil', 2.2, -2.1]),
    ],
  },
  {
    id: 'pack.more31',
    at: { x: 882, z: 732 },
    members: [
      ...shamblers(['ash', 2, 0.2], ['ash', -1.8, 1.5], ['oil', 0.4, -2.5], ['oil', 1.5, 2.3]),
      ...needlers(['oil', -2.8, -0.7], ['oil', 2.7, -1.4]),
    ],
  },
  // ── region.coldRidge ──
  {
    id: 'pack.more32',
    at: { x: 555, z: 78 },
    members: [
      ...shamblers(['oil', 1.4, -1.5], ['water', 0, 2.3], ['water', 2.5, -0.5], ['oil', 1.9, 1.9]),
      ...needlers(['oil', -2.3, 1.8], ['water', -1.5, 2.6]),
    ],
  },
  {
    id: 'pack.more33',
    at: { x: 522, z: 96 },
    members: [
      ...shamblers(
        ['oil', 1.2, 1.6],
        ['water', -2.3, -0.5],
        ['water', 2.2, -1.3],
        ['oil', -0.8, 2.6],
        ['oil', -1.3, -2.6],
      ),
      ...lungers(['water', 2.8, 1.1]),
    ],
  },
  {
    id: 'pack.more34',
    at: { x: 513, z: 126 },
    members: [
      ...shamblers(
        ['oil', 1.8, 1],
        ['ash', -2.3, 0.5],
        ['oil', 1.5, -2.1],
        ['water', 0.4, 2.7],
        ['oil', -2.2, -1.9],
      ),
      ...lungers(['ash', 3, -0.1]),
    ],
  },
  {
    id: 'pack.more35',
    at: { x: 708, z: 126 },
    members: [
      ...lungers(['water', 1.9, 0.8], ['ash', -2.2, 0.8], ['oil', 1.2, -2.3]),
      ...shamblers(['water', 0.7, 2.7], ['water', -2.4, -1.6], ['ash', 3, -0.5]),
    ],
  },
  {
    id: 'pack.more36',
    at: { x: 570, z: 138 },
    members: [
      ...shamblers(
        ['water', 1.7, -1.1],
        ['oil', -0.7, 2.3],
        ['oil', -1.1, -2.3],
        ['ash', 2.6, 1],
        ['oil', -2.7, 1.1],
      ),
      ...lungers(['water', 1.3, -2.7]),
    ],
  },
  {
    id: 'pack.more37',
    at: { x: 330, z: 162 },
    members: [
      ...shamblers(['water', -0.2, 2], ['ash', -1.4, -1.9], ['ash', 2.5, 0.4]),
      ...lids(['oil', -2.3, 1.5]),
      ...lungers(['ash', 0.7, -2.8], ['oil', 1.4, 2.7]),
    ],
  },
  {
    id: 'pack.more38',
    at: { x: 669, z: 174 },
    members: [
      ...shamblers(['water', 1.9, -0.6], ['oil', -1.2, 2], ['water', -0.5, -2.5]),
      ...lids(['oil', 2.2, 1.6]),
      ...lungers(['water', -2.9, 0.4], ['water', 2, -2.3]),
    ],
  },
  {
    id: 'pack.more39',
    at: { x: 654, z: 201 },
    members: [
      ...shamblers(
        ['water', -1.6, -1.2],
        ['water', 2.3, -0.2],
        ['oil', -1.7, 1.9],
        ['water', 0, -2.7],
      ),
      ...needlers(['water', 2, 2.1], ['water', -3, -0.2]),
    ],
  },
  {
    id: 'pack.more40',
    at: { x: 318, z: 213 },
    members: [
      ...shamblers(['water', 0.2, 2], ['water', -1.7, -1.6], ['oil', 2.6, 0], ['water', -2, 1.9]),
      ...needlers(['oil', 0.2, -2.9], ['water', 1.9, 2.4]),
    ],
  },
  {
    id: 'pack.more41',
    at: { x: 429, z: 222 },
    members: [
      ...lungers(['oil', -0.2, -2], ['water', 1.8, 1.6], ['water', -2.6, 0]),
      ...shamblers(['water', 0.6, 2.7], ['oil', -2, 2.1], ['ash', -1.9, -2.4]),
    ],
  },
  {
    id: 'pack.more42',
    at: { x: 636, z: 237 },
    members: [
      ...shamblers(['water', -1.8, -0.9], ['water', 2.3, -0.7], ['oil', -1.3, 2.2]),
      ...lids(['water', -0.5, -2.7], ['ash', 2.3, 1.7]),
      ...needlers(['water', -3, 0.3]),
    ],
  },
  {
    id: 'pack.more43',
    at: { x: 429, z: 252 },
    members: [
      ...shamblers(['ash', 0, 2], ['ash', -1.6, -1.7], ['water', 2.6, 0.2], ['oil', -2.2, 1.7]),
      ...needlers(['water', 0.5, -2.9], ['water', 1.6, 2.5]),
    ],
  },
  {
    id: 'pack.more44',
    at: { x: 459, z: 252 },
    members: [
      ...shamblers(['oil', -1.3, 1.6], ['ash', 2.1, 1], ['water', 0.3, 2.6]),
      ...lids(['water', -2.7, 0], ['oil', 2.9, 0]),
      ...needlers(['oil', -2.5, -1.8]),
    ],
  },
  {
    id: 'pack.more45',
    at: { x: 576, z: 270 },
    members: [
      ...shamblers(['water', 1.6, 1.2], ['oil', -2.3, 0.2], ['ash', 1.7, -1.9]),
      ...lids(['water', 0, 2.7], ['ash', -2, -2.1]),
      ...needlers(['water', 3, 0.3]),
    ],
  },
  {
    id: 'pack.more46',
    at: { x: 516, z: 276 },
    members: [
      ...lungers(['oil', -2, -0.5], ['oil', 2.1, -1.1], ['ash', -0.9, 2.4]),
      ...shamblers(['oil', -1.1, -2.5], ['oil', 2.6, 1.2], ['oil', -2.9, 0.9]),
    ],
  },
  {
    id: 'pack.more47',
    at: { x: 624, z: 282 },
    members: [
      ...shamblers(['ash', -1.6, -1.3], ['water', 2.3, -0.2], ['ash', -1.8, 1.9]),
      ...lids(['water', 0, -2.7]),
      ...lungers(['oil', 1.9, 2.2], ['ash', -3, -0.3]),
    ],
  },
  // ── region.greatFoundry ──
  {
    id: 'pack.more48',
    at: { x: 510, z: 324 },
    members: [
      ...lids(['ash', 1, -1.8], ['oil', 0.5, 2.3], ['water', -2.1, -1.5]),
      ...shamblers(['ash', 2.7, -0.4], ['ash', -1.9, 2.2], ['water', -0.1, -3]),
    ],
  },
  {
    id: 'pack.more49',
    at: { x: 513, z: 384 },
    members: [
      ...shamblers(['ash', -1.9, 0.6], ['ash', 1.1, -2], ['water', 0.6, 2.4], ['oil', -2.2, -1.5]),
      ...lids(['ash', 2.8, -0.4], ['oil', -1.9, 2.3]),
      ...lungers(['oil', -0.2, -3]),
    ],
  },
  {
    id: 'pack.more50',
    at: { x: 543, z: 387 },
    members: [
      ...shamblers(['water', 1.8, 0.8], ['oil', -2.2, 0.7], ['ash', 1.2, -2.2], ['ash', 0.6, 2.6]),
      ...lids(['water', -2.3, -1.6], ['oil', 2.9, -0.4]),
      ...lungers(['ash', -1.9, 2.4]),
    ],
  },
  {
    id: 'pack.more51',
    at: { x: 477, z: 399 },
    members: [
      ...shamblers(['oil', -2, 0.5], ['water', 1.3, -1.9], ['ash', 0.4, 2.5], ['ash', -2.1, -1.7]),
      ...needlers(['oil', 2.9, -0.2], ['ash', -2.1, 2.2]),
    ],
  },
  {
    id: 'pack.more52',
    at: { x: 534, z: 558 },
    members: [
      ...shamblers(['ash', 0.1, 2], ['oil', -1.6, -1.6], ['oil', 2.5, 0.1]),
      ...lungers(['ash', -2, 1.7], ['water', 0.3, -2.8]),
      ...needlers(['ash', 1.7, 2.4], ['oil', -3, -0.6]),
    ],
  },
  {
    id: 'pack.more53',
    at: { x: 561, z: 618 },
    members: [
      ...shamblers(
        ['ash', 1.1, 1.7],
        ['ash', -2.2, -0.6],
        ['oil', 2.2, -1.1],
        ['ash', -0.9, 2.5],
        ['oil', -1.1, -2.6],
      ),
      ...lungers(['water', 2.6, 1.3], ['water', -2.9, 0.9]),
    ],
  },
  {
    id: 'pack.more54',
    at: { x: 456, z: 627 },
    members: [
      ...shamblers(['water', 0.8, 1.9], ['oil', -2.1, -1], ['oil', 2.4, -0.8], ['oil', -1.4, 2.4]),
      ...needlers(['water', -0.7, -2.8], ['water', 2.5, 1.7]),
    ],
  },
]

/** 더 늦게 더한 무리. 위의 무리와 섞지 않아야 저장 번호가 밀리지 않는다 */
const SECOND: readonly HandPackDef[] = [
  // ── region.pondVillage ──
  {
    id: 'pack.more55',
    at: { x: 507, z: 708 },
    members: [
      ...shamblers(['ash', 0.2, 2.1], ['water', -0.3, -2.4], ['ash', 2.7, 0], ['water', 1.4, -2.5]),
      ...lids(['ash', 2.4, 1.8]),
    ],
  },
  {
    id: 'pack.more56',
    at: { x: 540, z: 747 },
    members: [
      ...shamblers(
        ['ash', 1.9, -0.7],
        ['water', -1.1, 2.2],
        ['water', 2.6, 0.7],
        ['water', 0.9, 2.7],
        ['water', -3, 0.6],
      ),
    ],
  },
  {
    id: 'pack.more57',
    at: { x: 582, z: 777 },
    members: [
      ...shamblers(
        ['ash', -1.4, -1.5],
        ['ash', 2.4, 0.2],
        ['water', -2.1, 1.7],
        ['water', 0.5, -2.8],
        ['ash', 1.7, 2.5],
      ),
    ],
  },
  {
    id: 'pack.more58',
    at: { x: 636, z: 816 },
    members: [
      ...shamblers(
        ['water', -1.3, 1.7],
        ['water', -0.3, -2.5],
        ['water', 2.1, 1.8],
        ['water', -3, 0.1],
      ),
    ],
  },
  {
    id: 'pack.more59',
    at: { x: 645, z: 849 },
    members: [
      ...shamblers(
        ['water', 1.8, 1],
        ['water', -2.4, 0.5],
        ['ash', 2.6, -0.7],
        ['ash', 0.4, 2.8],
        ['water', -2.3, -1.9],
      ),
    ],
  },
  {
    id: 'pack.more60',
    at: { x: 441, z: 861 },
    members: [
      ...shamblers(['water', -2, 0.9], ['water', 2.3, -1.1], ['ash', 0.9, 2.6], ['water', 3, 0.5]),
    ],
  },
  {
    id: 'pack.more61',
    at: { x: 684, z: 870 },
    members: [
      ...shamblers(
        ['water', -2, 0.5],
        ['water', 1.4, -2],
        ['water', 0.4, 2.6],
        ['water', -2.2, -1.8],
      ),
      ...lids(['ash', 3, -0.2]),
    ],
  },
  {
    id: 'pack.more62',
    at: { x: 549, z: 906 },
    members: [
      ...shamblers(
        ['water', -1.4, 1.6],
        ['water', 0, -2.5],
        ['water', 1.9, 2],
        ['water', -3, -0.2],
      ),
    ],
  },
  // ── region.charWood ──
  {
    id: 'pack.more63',
    at: { x: 129, z: 312 },
    members: [
      ...shamblers(['ash', 1.4, -1.4], ['water', -0.1, 2.3], ['water', -1.7, -2]),
      ...lids(['water', 2.7, 0.3]),
      ...lungers(['ash', -2.4, 1.7], ['ash', 2.4, -1.9]),
    ],
  },
  {
    id: 'pack.more64',
    at: { x: 222, z: 390 },
    members: [
      ...shamblers(
        ['ash', 0.4, -2],
        ['ash', 1.2, 2],
        ['water', -2.5, -0.8],
        ['water', 2.7, 0.7],
        ['water', -1.1, 2.7],
      ),
      ...of('enemy.sootMoths', ['ash', -1.1, -2.8]),
    ],
  },
  {
    id: 'pack.more65',
    at: { x: 249, z: 414 },
    members: [
      ...shamblers(['water', 2, 0], ['water', 1.3, 2], ['ash', -2.5, -0.6], ['ash', -0.1, 2.7]),
      ...lungers(['ash', -1.9, -2.2], ['ash', -1.8, 2.4]),
    ],
  },
  {
    id: 'pack.more66',
    at: { x: 210, z: 450 },
    members: [
      ...shamblers(
        ['water', -1, 1.8],
        ['ash', -1.9, -1.4],
        ['water', 2.6, -0.3],
        ['water', -0.9, -2.6],
      ),
      ...lungers(['ash', 1.8, -2.3], ['water', 1.6, 1.8]),
    ],
  },
  {
    id: 'pack.more67',
    at: { x: 204, z: 651 },
    members: [
      ...lungers(
        ['ash', -1.9, 0.8],
        ['water', 1, -2.2],
        ['water', 0.8, 2.5],
        ['water', -2.5, -1.4],
      ),
      ...shamblers(['water', -0.9, 2.9]),
    ],
  },
  {
    id: 'pack.more68',
    at: { x: 165, z: 684 },
    members: [
      ...shamblers(['ash', -2, 0.2], ['water', 1.6, -1.7], ['ash', 0, 2.5], ['water', -1.8, -2]),
      ...lids(['ash', 2.8, 0.3], ['ash', -2.3, 1.8]),
      ...of('enemy.sootMoths', ['ash', 0.5, -3]),
    ],
  },
  // ── region.slagFlat ──
  {
    id: 'pack.more69',
    at: { x: 786, z: 282 },
    members: [
      ...shamblers(['oil', -0.2, -2], ['oil', 1.7, 1.6], ['oil', -2, -1.7], ['oil', 2, -1.8]),
      ...lids(['oil', -0.3, 2.9], ['oil', 3, -0.4]),
    ],
  },
  {
    id: 'pack.more70',
    at: { x: 837, z: 285 },
    members: [
      ...shamblers(
        ['oil', -0.4, 2],
        ['oil', -1.2, -2],
        ['oil', 2.5, 0.8],
        ['oil', -2.5, 1.2],
        ['oil', 1.1, -2.7],
        ['oil', 1.1, 2.8],
      ),
    ],
  },
  {
    id: 'pack.more71',
    at: { x: 831, z: 378 },
    members: [
      ...lids(['ash', 0.9, 1.9], ['oil', -2.3, -0.9], ['ash', 2.5, -1]),
      ...needlers(['ash', -1.2, 2.6], ['ash', -0.9, -2.9]),
    ],
  },
  {
    id: 'pack.more72',
    at: { x: 915, z: 384 },
    members: [
      ...shamblers(['oil', 1.8, 1], ['oil', -2.3, 0.5], ['ash', 1.1, 2.3], ['oil', -1.5, 2.3]),
      ...needlers(['oil', -2.2, -1.9], ['oil', -2.9, -0.9]),
    ],
  },
  {
    id: 'pack.more73',
    at: { x: 876, z: 558 },
    members: [
      ...shamblers(['ash', -0.6, -2], ['oil', 2, 1.2], ['oil', -2.5, 0.5], ['oil', 1.6, -2.2]),
      ...lids(['oil', 0.3, 2.9], ['oil', -2.3, -2]),
    ],
  },
  {
    id: 'pack.more74',
    at: { x: 783, z: 567 },
    members: [
      ...shamblers(['oil', -0.4, -2], ['oil', 1.9, 1.4], ['ash', -2.5, 0.3]),
      ...lids(['oil', 1.7, -2], ['oil', 0.1, 2.8]),
      ...needlers(['oil', -2, -2.1], ['oil', 3, 0.2]),
    ],
  },
  // ── region.coldRidge ──
  {
    id: 'pack.more75',
    at: { x: 540, z: 123 },
    members: [
      ...lungers(['oil', 1.3, -1.6], ['ash', 0.1, 2.3], ['ash', -1.8, -1.8]),
      ...shamblers(['water', 2.7, 0.1], ['ash', -2.2, 1.9], ['oil', 0.4, -3]),
    ],
  },
  {
    id: 'pack.more76',
    at: { x: 606, z: 174 },
    members: [
      ...shamblers(
        ['water', -0.5, -2],
        ['oil', 0.7, 2.2],
        ['water', -2.5, 0.5],
        ['oil', 1.6, -2.2],
      ),
      ...needlers(['water', -1.6, 2.4], ['oil', -2.3, -2]),
    ],
  },
  {
    id: 'pack.more77',
    at: { x: 741, z: 249 },
    members: [
      ...lungers(['oil', -0.9, 1.8], ['ash', -0.7, -2.2], ['water', 2.2, 1.3]),
      ...shamblers(['water', -2.7, 0.6], ['oil', 1.7, -2.4], ['ash', 0.4, 3]),
    ],
  },
  {
    id: 'pack.more78',
    at: { x: 690, z: 252 },
    members: [
      ...shamblers(['ash', 1.6, 1.2], ['water', -2.3, 0.2], ['water', 1.7, -1.9]),
      ...lids(['ash', 0, 2.7]),
      ...lungers(['water', -2, -2.1], ['water', 3, 0.3]),
    ],
  },
  {
    id: 'pack.more79',
    at: { x: 492, z: 261 },
    members: [
      ...shamblers(
        ['water', -1.7, -1.1],
        ['water', 2.3, -0.4],
        ['ash', -1.6, 2],
        ['oil', -0.3, -2.7],
      ),
      ...needlers(['ash', 2.1, 1.9], ['oil', -3, 0]),
    ],
  },
  {
    id: 'pack.more80',
    at: { x: 402, z: 273 },
    members: [
      ...shamblers(
        ['water', -1.2, -1.7],
        ['water', 2.3, 0.5],
        ['water', -2.2, 1.3],
        ['ash', 0.8, -2.6],
        ['water', 1.3, 2.6],
      ),
      ...lungers(['water', -2.8, -1.1]),
    ],
  },
  {
    id: 'pack.more81',
    at: { x: 486, z: 306 },
    members: [
      ...shamblers(['ash', 2, 0.2], ['ash', -1.9, 1.4], ['oil', 0.5, -2.5]),
      ...lids(['ash', 1.5, 2.3], ['water', -2.8, -0.8]),
      ...needlers(['water', 2.7, -1.4]),
    ],
  },
  // ── region.greatFoundry ──
  {
    id: 'pack.more82',
    at: { x: 543, z: 342 },
    members: [
      ...shamblers(['oil', 0.8, 1.8], ['water', -2.1, -1], ['oil', 2.4, -0.8]),
      ...lungers(['water', -1.3, 2.3], ['oil', 2.7, 0.8]),
      ...needlers(['ash', -2.7, 1.2], ['ash', 1.8, 2.4]),
    ],
  },
  {
    id: 'pack.more83',
    at: { x: 606, z: 417 },
    members: [
      ...shamblers(['oil', 1.8, 1], ['ash', 0.2, 2.3], ['oil', -1.9, -1.7], ['water', 2.7, 0]),
      ...needlers(['oil', -2.1, 1.9], ['ash', -1.3, 2.7]),
    ],
  },
  {
    id: 'pack.more84',
    at: { x: 411, z: 423 },
    members: [
      ...shamblers(['ash', 2, -0.2], ['ash', -1.5, 1.7], ['oil', 1.6, -1.9], ['ash', 1.8, 1.9]),
      ...lids(['ash', -0.7, 2.7], ['water', 0.4, 2.9]),
      ...lungers(['ash', -3, 0]),
    ],
  },
  {
    id: 'pack.more85',
    at: { x: 582, z: 435 },
    members: [
      ...shamblers(
        ['oil', -1.7, 1.1],
        ['water', 0.6, -2.3],
        ['ash', 1.2, 2.3],
        ['water', -2.6, -1],
      ),
      ...needlers(['ash', 2.7, -1.1], ['ash', -1.7, -2.5]),
    ],
  },
  {
    id: 'pack.more86',
    at: { x: 435, z: 441 },
    members: [
      ...shamblers(['water', 1, -1.7], ['oil', 0.5, 2.2], ['ash', -2, -1.4]),
      ...lungers(['ash', 2.6, -0.3], ['ash', -1.8, 2.1]),
      ...needlers(['ash', -0.1, -2.9], ['oil', -2.9, 0.8]),
    ],
  },
  {
    id: 'pack.more87',
    at: { x: 684, z: 483 },
    members: [
      ...shamblers(
        ['oil', -1.9, -0.6],
        ['oil', 2.1, -1],
        ['oil', -0.9, 2.3],
        ['ash', -1, -2.5],
        ['ash', 2.5, 1.2],
      ),
      ...lungers(['ash', -2.8, 0.8], ['water', 1.5, 2.7]),
    ],
  },
  {
    id: 'pack.more88',
    at: { x: 639, z: 495 },
    members: [
      ...shamblers(
        ['ash', 1.2, -1.6],
        ['ash', 0.2, 2.3],
        ['water', -1.8, -1.7],
        ['ash', 2.7, 0],
        ['ash', -2.1, 1.9],
      ),
      ...lungers(['ash', 0.3, -2.9], ['ash', 1.9, 2.4]),
    ],
  },
  {
    id: 'pack.more89',
    at: { x: 621, z: 585 },
    members: [
      ...lids(['water', -1.4, 1.5], ['oil', 0.1, -2.3], ['oil', 1.7, 1.9]),
      ...shamblers(['oil', -2.7, -0.3], ['water', 2.3, -1.7], ['water', -0.6, 3]),
    ],
  },
  {
    id: 'pack.more90',
    at: { x: 492, z: 603 },
    members: [
      ...lids(['ash', 0.6, 1.9], ['water', -2.1, -1.1], ['ash', 2.5, -0.6]),
      ...shamblers(['water', -2.6, 0.7], ['ash', -0.4, -2.9], ['ash', 2.4, 1.9]),
    ],
  },
  {
    id: 'pack.more91',
    at: { x: 528, z: 603 },
    members: [
      ...shamblers(['water', -1.3, -1.5], ['ash', 2.3, 0.2], ['ash', -2, 1.5], ['ash', 0.5, -2.6]),
      ...lids(['water', 1.5, 2.4], ['water', -2.8, -0.8]),
      ...lungers(['water', 2.7, -1.4]),
    ],
  },
]

/**
 * 무리 셋에 하나꼴로 정예를 세운다. 저장이 순번으로 죽은 적을 기억하므로 더하지 않고 있는 자리의 구성원을 바꾼다.
 * 저장은 무리마다 정예 하나만 기억한다. 식힘과 끄는 정예는 대주조당에만 둔다
 */
const ELITES: Readonly<Record<string, readonly [member: number, mod: EliteId]>> = {
  'pack.more2': [0, 'elite.echoing'],
  'pack.more5': [4, 'elite.echoing'],
  'pack.more8': [0, 'elite.echoing'],
  'pack.more11': [5, 'elite.echoing'],
  'pack.more14': [0, 'elite.echoing'],
  'pack.more17': [4, 'elite.echoing'],
  'pack.more20': [0, 'elite.echoing'],
  'pack.more23': [5, 'elite.echoing'],
  'pack.more26': [0, 'elite.echoing'],
  'pack.more29': [5, 'elite.echoing'],
  'pack.more32': [0, 'elite.echoing'],
  'pack.more35': [5, 'elite.echoing'],
  'pack.more38': [0, 'elite.echoing'],
  'pack.more41': [5, 'elite.echoing'],
  'pack.more44': [0, 'elite.echoing'],
  'pack.more47': [5, 'elite.echoing'],
  'pack.more50': [0, 'elite.echoing'],
  'pack.more53': [6, 'elite.pulling'],
  'pack.more56': [0, 'elite.echoing'],
  'pack.more59': [4, 'elite.echoing'],
  'pack.more62': [0, 'elite.echoing'],
  'pack.more65': [5, 'elite.echoing'],
  'pack.more68': [0, 'elite.echoing'],
  'pack.more71': [4, 'elite.echoing'],
  'pack.more74': [0, 'elite.echoing'],
  'pack.more77': [5, 'elite.echoing'],
  'pack.more80': [0, 'elite.echoing'],
  'pack.more83': [5, 'elite.chilling'],
  'pack.more86': [0, 'elite.echoing'],
  'pack.more89': [5, 'elite.pulling'],
}

/** 선택 자리(110) 뒤다. 먼저 만든 무리의 순번과 저장 번호가 밀리지 않는다 */
const BATCH = 120

const placed = (packs: readonly HandPackDef[], batch: number): HandPackDef[] =>
  packs.map((each) => {
    const [at, elite] = ELITES[each.id] ?? []
    const members = each.members.map((member, i) =>
      elite && i === at ? { ...member, elite } : member,
    )
    return { ...each, batch, members }
  })

export const MORE_PACKS: readonly HandPackDef[] = [
  ...placed(FIRST, BATCH),
  ...placed(SECOND, BATCH + 10),
]
export const MORE_PACK_DEFS: readonly PackDef[] = packDefsOf(MORE_PACKS)
export const MORE_PACK_ROWS: readonly PackRow[] = packRowsOf(MORE_PACKS)
