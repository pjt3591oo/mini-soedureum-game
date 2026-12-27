// 안쪽 둘레길의 북쪽과 식은 능선에 손으로 놓은 무리(02의 4.4·9.6절). 쇠침꾼은 되도록 한 단 위에 세운다.
// 바람 구간에는 식힘 정예를 두지 않는다.
import { echoing, lids, lungers, needlers, packDefsOf, packRowsOf, shamblers } from './pondPacks.ts'
import type { HandPackDef, PackDef, PackRow } from './worldDef.ts'

/** 둘레길을 서쪽으로 돌아 큰풀무 터까지 걷는 차례다. 끝의 넷은 바깥 둘레길에 있어 주 진행에 들지 않는다 */
const PACKS: readonly HandPackDef[] = [
  // ── 안쪽 둘레길. 서쪽 반의 첫 두 무리는 숲의 것이다 ──
  {
    id: 'pack.northWestFirst',
    at: { x: 399, z: 461 },
    members: [
      ...shamblers(['ash', -2, 1], ['water', 1.5, -1.5], ['oil', 1.5, 1.5]),
      ...lungers(['oil', -1, -2]),
    ],
  },
  {
    id: 'pack.northWestSecond',
    at: { x: 448, z: 407 },
    members: [
      ...shamblers(['oil', -2, 1.5], ['ash', 2, 1.5]),
      ...lids(['oil', 0, 0]),
      echoing('enemy.lunger', 'water', -1, -2),
    ],
  },
  {
    id: 'pack.northEastFirst',
    at: { x: 623, z: 456 },
    members: [
      ...shamblers(['oil', -2, 1], ['ash', 1.5, -1.5], ['water', 1, 2]),
      ...lids(['oil', 0, 0]),
    ],
  },
  {
    id: 'pack.northEastSecond',
    at: { x: 569, z: 402 },
    members: [
      ...shamblers(['water', -2, 1.5], ['oil', 2, 1.5], ['ash', 1.5, -2]),
      ...lungers(['oil', -2, -1.5]),
      echoing('enemy.lidbearer', 'oil', 0, 0),
    ],
  },
  {
    id: 'pack.northLink',
    at: { x: 510, z: 354 },
    members: [
      ...shamblers(['water', -2, 1], ['oil', 2, 1.5], ['oil', 0.5, -2.5]),
      ...lungers(['water', -1.5, -2]),
    ],
  },
  // ── 계단밭 첫 단 ──
  {
    id: 'pack.stepField',
    at: { x: 474, z: 279 },
    members: [
      ...shamblers(['water', 2, 1.5], ['ash', -1, 3]),
      ...lids(['ash', 1.5, -2], ['oil', 0, 0]),
      ...lungers(['water', -2.5, -1], ['oil', -2, 1.5]),
    ],
  },
  // ── 버팀벽 야영지 ──
  {
    id: 'pack.buttressYard',
    at: { x: 399, z: 246 },
    poi: 'poi.buttressCamp',
    members: [
      ...shamblers(['water', 3, 2], ['oil', -1, 4]),
      ...lids(['ash', 4, -2], ['water', 1, 0]),
    ],
  },
  {
    id: 'pack.buttressChest',
    at: { x: 391, z: 239 },
    poi: 'poi.buttressCamp',
    members: [
      ...shamblers(['oil', -1, 2.5], ['ash', 2.5, 1.5]),
      ...lids(['oil', 1, -1]),
      echoing('enemy.lunger', 'water', -0.5, -0.5),
    ],
  },
  // ── 바람받이 종으로 가는 샛길 ──
  {
    id: 'pack.leewardPath',
    at: { x: 360, z: 172 },
    members: [
      ...shamblers(['water', 2, 1]),
      ...lungers(['oil', -2, 0.5], ['water', 0, -2.5], ['ash', 0.5, 2.5]),
    ],
  },
  {
    id: 'pack.terraceTop',
    at: { x: 408, z: 178 },
    members: [
      ...shamblers(['oil', -1.5, 2.5], ['ash', -2.5, 0]),
      ...lungers(['water', 1.5, 2]),
      ...needlers(['water', 1.5, -3], ['oil', -2, -3]),
    ],
  },
  // ── 계단밭 바람 구간. 모루 서기를 처음 써 볼 무리이기도 하다 ──
  {
    id: 'pack.windSteps',
    at: { x: 482, z: 128 },
    members: [
      ...shamblers(['water', -2.5, 1.5], ['oil', -2, -2]),
      ...lids(['ash', -0.5, 0]),
      ...lungers(['water', 1.5, 2.5], ['oil', 2, -1.5]),
      ...needlers(['water', 4, 0.5]),
    ],
  },
  // ── 갈비 야영지 ──
  {
    id: 'pack.ribYard',
    at: { x: 562, z: 109 },
    poi: 'poi.ribCamp',
    members: [
      ...shamblers(['water', -3, 2], ['ash', -4, -2]),
      ...lungers(['oil', 1.5, 5]),
      ...lids(['oil', -1.5, -0.5], ['water', -2, 5]),
      ...needlers(['oil', 4, 1.5], ['water', 0, -6]),
    ],
  },
  {
    id: 'pack.ribChest',
    at: { x: 573, z: 102 },
    poi: 'poi.ribCamp',
    members: [
      ...shamblers(['water', 1.5, 3.5]),
      ...needlers(['oil', -3, -1]),
      echoing('enemy.lump', 'water', 0.5, -0.5),
    ],
  },
  // ── 갈비 바람 구간에서 재받이 담금통까지 ──
  {
    id: 'pack.ribWind',
    at: { x: 602, z: 142 },
    members: [
      ...shamblers(['water', -2, 1.5]),
      ...lids(['ash', 0, -2.5], ['oil', -1, 0]),
      ...needlers(['ash', 3, 1.5], ['oil', 3.5, -1.5]),
      echoing('enemy.shambler', 'water', 0.5, 0.8),
    ],
  },
  {
    id: 'pack.beforeCinder',
    at: { x: 638, z: 171 },
    members: [
      ...shamblers(['ash', 1.5, 2]),
      ...needlers(['oil', -2, 1.5]),
      ...lungers(['water', 0, -1.5], ['oil', 2, -0.5]),
      ...lids(['water', -1.5, -1]),
    ],
  },
  {
    id: 'pack.bellowsRoad',
    at: { x: 690, z: 151 },
    members: [
      ...shamblers(['water', -2.5, 1], ['water', 1.5, 2]),
      ...lungers(['ash', -0.5, 2.5]),
      ...needlers(['oil', 2.5, -1.5], ['ash', 0.5, -3]),
      echoing('enemy.lidbearer', 'water', -0.5, 0),
    ],
  },
  // ── 바깥 둘레길의 능선 토막 ──
  {
    id: 'pack.outerStep',
    at: { x: 546, z: 276 },
    members: [
      ...shamblers(['water', -2, 1.5]),
      ...needlers(['oil', 0.5, 2.5]),
      ...lungers(['oil', 2, -1.5], ['water', -1, -2.5]),
    ],
  },
  {
    id: 'pack.outerRise',
    at: { x: 611, z: 254 },
    members: [
      ...shamblers(['oil', -2, 1.5], ['water', 0, -2]),
      ...lids(['ash', -1, 0]),
      ...needlers(['oil', 3, 0], ['water', 2.5, -2.5]),
    ],
  },
  {
    id: 'pack.outerShelf',
    at: { x: 667, z: 237 },
    members: [
      ...shamblers(['oil', 0.5, 2.5]),
      ...needlers(['water', -2, -1]),
      ...lids(['oil', 0, 0]),
      ...lungers(['ash', 2, 1]),
    ],
  },
  {
    id: 'pack.passWind',
    at: { x: 715, z: 239 },
    members: [
      ...shamblers(['water', -1.5, -2], ['ash', 0.5, 2.5]),
      ...lungers(['oil', -2, 1.5]),
      ...lids(['water', -0.5, 0]),
      echoing('enemy.needler', 'oil', 2.5, -0.5),
    ],
  },
]

/**
 * 버팀벽 야영지의 위 단에 선 쇠침꾼 둘. 아래의 무리와 32 m 떨어져 있어 함께 두면 북쪽에서 온 플레이어의 화면 안에서
 * 깨어난다. 나중에 나눴으므로 앞의 무리의 순번이 밀리지 않게 맨 뒤에 둔다
 */
const LEDGE: HandPackDef = {
  ...{ id: 'pack.buttressLedge', at: { x: 390, z: 214 }, poi: 'poi.buttressCamp', batch: 3 },
  members: needlers(['oil', 3, 0.5], ['water', -3.5, -0.5]),
}

/** 찌끼벌(차례 1) 뒤에 더했다 */
export const RIDGE_PACKS: readonly HandPackDef[] = [
  ...PACKS.map((each) => ({ ...each, batch: 2 })),
  LEDGE,
]

export const RIDGE_PACK_DEFS: readonly PackDef[] = packDefsOf(RIDGE_PACKS)
export const RIDGE_PACK_ROWS: readonly PackRow[] = packRowsOf(RIDGE_PACKS)
