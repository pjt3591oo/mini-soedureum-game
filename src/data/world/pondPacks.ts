// 못골에 손으로 놓은 무리(02의 4.1절 동선표). 무엇을 어떤 차례로 만나는지가 가르침이라 자리와 구성을 뽑지 않는다.
import type { EnemyId, Medium } from '../../shared/ids.ts'
import type { HandPackDef, HandPackMember, PackDef, PackRow } from './worldDef.ts'

export type Row = readonly [medium: Medium, dx: number, dz: number]
export const of = (enemy: EnemyId, ...rows: readonly Row[]): HandPackMember[] =>
  rows.map(([medium, dx, dz]) => ({ enemy, medium, dx, dz }))
export const shamblers = (...rows: readonly Row[]) => of('enemy.shambler', ...rows)
export const lids = (...rows: readonly Row[]) => of('enemy.lidbearer', ...rows)
export const lungers = (...rows: readonly Row[]) => of('enemy.lunger', ...rows)
export const needlers = (...rows: readonly Row[]) => of('enemy.needler', ...rows)
/** 되울림 정예. 나머지 수식 셋은 아직 놓지 않는다(02의 4절) */
export const echoing = (enemy: EnemyId, ...[medium, dx, dz]: Row): HandPackMember => ({
  ...{ enemy, medium, dx, dz, elite: 'elite.echoing' },
})

const SOUTH = Math.PI / 2

/**
 * 시작 지점에서 걷는 차례다. 샛길을 뺀 길 위가 9무리 36체로 03의 P1과 같다. 잔교 종에 들르지 않아도
 * 쐐기문에서 레벨 3이어야 해서 샛길의 두 무리는 여기에 세지 않는다
 */
export const POND_PACKS: readonly HandPackDef[] = [
  // ── 시작 못: 비틀쇠만. 앞 무리는 물뿐이다 ──
  {
    id: 'pack.pondFirst',
    at: { x: 351, z: 922 },
    members: shamblers(['water', -1.5, 1], ['water', 1.5, -0.5]),
  },
  {
    id: 'pack.pondSecond',
    at: { x: 372, z: 944 },
    members: shamblers(['water', -2, 0], ['water', 1.5, -1.5], ['ash', 1.5, 2]),
  },
  {
    id: 'pack.pondGate',
    at: { x: 397, z: 925 },
    members: [
      // 첫 담금의 대상
      ...shamblers(['water', -2.5, 1.5]).map((each) => ({ ...each, healthRatio: 0.5 })),
      ...shamblers(['water', -1, -2], ['ash', 1.5, 2], ['water', 2, -0.5]),
    ],
  },
  // ── 물목 종에서 등잔집까지. 종에서 담금통으로 곧장 가로질러도 만나게 길의 남쪽으로 붙인다 ──
  {
    id: 'pack.pondMixed',
    at: { x: 444, z: 889 },
    members: [
      ...shamblers(['water', -2, 0.5], ['ash', 1, -2], ['ash', 1.5, 2], ['water', -1, 3]),
      ...shamblers(['water', 3, 0]),
    ],
  },
  {
    // 첫 뚜껑지기. 서쪽에서 오는 길에 옆구리가 보이게 남쪽을 보고 혼자 선다
    id: 'pack.pondLoneLid',
    at: { x: 481, z: 896 },
    members: [{ enemy: 'enemy.lidbearer', medium: 'water', dx: 0, dz: 0, facing: SOUTH }],
  },
  {
    id: 'pack.pondAfterVat',
    at: { x: 540, z: 881 },
    members: [
      ...shamblers(['water', -2, 1.5], ['ash', -1, -2.5], ['water', 2, 2], ['water', 0, 3.5]),
      ...lids(['ash', 1.5, -0.5]),
    ],
  },
  {
    // 야영지 앞. 북쪽 둔덕에 붙어 걸어도 만난다. 바로 뒤가 가장 센 무리라 뚜껑지기는 하나만 둔다
    id: 'pack.pondBeforeMill',
    at: { x: 577, z: 853 },
    members: [
      ...shamblers(['water', -2, 1.5], ['ash', 0.5, 2.5], ['water', 2.5, 0.5], ['ash', 1.5, -2]),
      ...lids(['water', -1, -1]),
    ],
  },
  // ── 수차 야영지. 정예는 상자 앞에 선다 ──
  {
    id: 'pack.pondMill',
    at: { x: 621, z: 837 },
    poi: 'poi.millCamp',
    members: [
      ...shamblers(['water', -3, 1.5], ['water', -1.5, -3], ['ash', 0.5, 3], ['ash', 3, 2.5]),
      ...shamblers(['water', -4, -1]),
      ...lids(['water', -1, 0]),
      ...lungers(['ash', 2.5, -1.5]),
      { enemy: 'enemy.shambler', medium: 'water', dx: 7.5, dz: -3.5, elite: 'elite.echoing' },
    ],
  },
  // ── 잔교 종으로 가는 샛길 ──
  {
    id: 'pack.pondPathNear',
    at: { x: 657, z: 875 },
    members: [
      ...shamblers(['water', -2, 1], ['ash', 1, -2], ['water', 2, 1.5]),
      ...lungers(['water', 0, 3]),
    ],
  },
  {
    id: 'pack.pondPathFar',
    at: { x: 704, z: 886 },
    members: [
      ...shamblers(['ash', -1.5, 2], ['water', -1, -2], ['water', 2, 2]),
      ...lids(['water', -2.5, 0]),
    ],
  },
  // ── 제단 앞, 그리고 새 스킬을 처음 써 볼 무리 ──
  {
    id: 'pack.pondBeforeAltar',
    at: { x: 566, z: 797 },
    members: [
      ...shamblers(['water', 2, 1.5], ['ash', 2, -2], ['water', -2, 2]),
      ...lids(['ash', 0, 0]),
      ...lungers(['water', -2, -2]),
    ],
  },
  {
    // 몰려 서 있어 넓게 치는 스킬이 듣는다
    id: 'pack.pondLast',
    at: { x: 514, z: 731 },
    members: [
      ...shamblers(['water', -2, 0], ['ash', 0, -2], ['water', 1.5, 1.5], ['water', -1, 2]),
      ...shamblers(['ash', -2.5, -2]),
      { enemy: 'enemy.lunger', medium: 'ash', dx: 2.5, dz: -1 },
    ],
  },
]

/** 무리의 크기를 가르는 수(01의 8.1절). 손으로 놓은 큰 무리는 없다 */
const MEDIUM_LEAST = 6

/** 검증기와 뷰가 이름으로 찾도록 표에 올린다. 비중이 0이라 뽑히지는 않는다 */
export const packDefsOf = (packs: readonly HandPackDef[]): PackDef[] =>
  packs.map(({ id, members }) => {
    const counts = new Map<EnemyId, number>()
    for (const { enemy, elite } of members) {
      if (!elite) counts.set(enemy, (counts.get(enemy) ?? 0) + 1)
    }
    return {
      id,
      size: members.length < MEDIUM_LEAST ? 'small' : 'medium',
      members: [...counts].map(([enemy, count]) => ({ enemy, min: count, max: count })),
    }
  })
export const packRowsOf = (packs: readonly HandPackDef[]): PackRow[] =>
  packs.map(({ id }) => ({ pack: id, weight: 0 }))
export const POND_PACK_DEFS: readonly PackDef[] = packDefsOf(POND_PACKS)
export const POND_PACK_ROWS: readonly PackRow[] = packRowsOf(POND_PACKS)
