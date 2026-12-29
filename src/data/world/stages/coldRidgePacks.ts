// 넓힌 식은 능선의 떼. 배역은 casts.ts의 능선 묶음이다. 바람 구간에는 바람을 타는 것이, 담과 벼랑 밑에는 서리종과
// 성에다리가 선다. 바람 구간에는 식힘 정예를 두지 않는다.
import type { EnemyId, Medium } from '../../../shared/ids.ts'
import type { CastId } from '../casts.ts'
import type { HandPackDef } from '../worldDef.ts'
import { horde } from './horde.ts'

const COLD: readonly Medium[] = ['water', 'oil', 'water', 'ash']
const OILY: readonly Medium[] = ['oil', 'water', 'ash']

const S: EnemyId = 'enemy.shambler'
const L: EnemyId = 'enemy.lidbearer'
const J: EnemyId = 'enemy.lunger'
const N: EnemyId = 'enemy.needler'

type Row = readonly [
  x: number,
  z: number,
  cast: CastId,
  count: number,
  whole?: readonly EnemyId[],
  isElite?: true,
]
const packs = (name: string, spread: number, rows: readonly Row[]): HandPackDef[] =>
  rows.map(([x, z, cast, count, whole = [], isElite], i) =>
    horde(`pack.${name}${i + 1}`, [x, z], {
      ...{ cast, count, whole, spread, mediums: i % 2 === 1 ? OILY : COLD },
      ...(isElite && { elite: 'elite.echoing' as const }),
    }),
  )

export const NEW_PACKS: readonly HandPackDef[] = [
  // ── 마을을 나서 언 계단밭까지. 넓어서 길에서 벗어난 무리도 둔다 ──
  ...packs('lee', 6.5, [
    [546, 885, 'bells', 13],
    [576, 876, 'stillAir', 15, [S]],
    [604, 864, 'gusts', 17, [L]],
    [636, 866, 'bells', 16, [S]],
    [668, 864, 'icicles', 17, [J, S]],
    [696, 868, 'stillAir', 18, [L], true],
    [694, 822, 'ridgeSparks', 17, [S]],
    [736, 826, 'bells', 19, [L, S]],
    [766, 838, 'icicles', 17, [N]],
    [728, 874, 'gusts', 16, [S]],
    [768, 888, 'stillAir', 17, [J]],
    [742, 786, 'gusts', 20, [L, J], true],
    [704, 784, 'bells', 18, [S, S]],
    [778, 782, 'ridgeSparks', 19, [L]],
    [698, 746, 'icicles', 19, [J, J]],
    [736, 744, 'stillAir', 17, [S]],
  ]),
  // ── 서쪽으로 도는 돌비탈 길 ──
  ...packs('scree', 6, [
    [404, 899, 'bells', 13],
    [350, 882, 'stillAir', 14, [S]],
    [324, 863, 'bells', 17, [L]],
    [298, 838, 'icicles', 15, [S]],
    [266, 820, 'stillAir', 18, [J, S], true],
    [270, 758, 'ridgeSparks', 17, [L]],
    [296, 722, 'bells', 16, [S]],
    [326, 700, 'gusts', 18, [J, S], true],
    [358, 670, 'icicles', 16, [S]],
    [396, 692, 'stillAir', 16, [L]],
    [434, 688, 'bells', 16, [S]],
  ]),
  // ── 바람 부는 고개와 다릿목 ──
  ...packs('gale', 6.5, [
    [668, 716, 'gusts', 17, [S]],
    [636, 698, 'icicles', 18, [L, S]],
    [602, 676, 'gusts', 19, [J], true],
    [566, 658, 'gusts', 21, [S, J]],
    [532, 650, 'icicles', 18, [N]],
    [500, 641, 'gusts', 18, [L]],
    [464, 636, 'bells', 19, [L, S], true],
    [592, 594, 'stillAir', 16, [S]],
    [602, 548, 'bells', 17, [J]],
  ]),
  // ── 고드름 골짜기 ──
  ...packs('icicle', 6, [
    [330, 572, 'icicles', 18, [S]],
    [338, 546, 'icicles', 20, [J, S], true],
    [352, 518, 'stillAir', 17, [L]],
    [322, 486, 'icicles', 21, [S, S]],
    [334, 456, 'bells', 17, [J]],
    [394, 421, 'ridgeSparks', 18, [L]],
    [430, 415, 'bells', 20, [S, J], true],
    [472, 403, 'gusts', 18, [S]],
    [288, 492, 'icicles', 17, [S]],
    [254, 487, 'stillAir', 16, [L]],
  ]),
  // ── 서쪽 고개로 오르는 뒷길 ──
  ...packs('backWay', 5.5, [
    [204, 424, 'bells', 16, [S]],
    [190, 372, 'gusts', 19, [J, S]],
    [196, 334, 'icicles', 16, [L], true],
    [190, 300, 'stillAir', 16, [S]],
  ]),
  // ── 버려진 풀무 탑으로 가는 등성이와 동쪽 고개 ──
  ...packs('tower', 6, [
    [798, 742, 'icicles', 17, [S]],
    [826, 708, 'bells', 18, [L]],
    [836, 680, 'gusts', 17, [J]],
    [828, 630, 'gusts', 20, [N, S], true],
    [806, 588, 'ridgeSparks', 18, [L]],
    [784, 512, 'stillAir', 18, [S]],
    [820, 448, 'bells', 19, [J, S], true],
    [820, 396, 'gusts', 17, [L]],
    [816, 350, 'stillAir', 17, [S]],
    [704, 532, 'bells', 17, [S]],
    [664, 522, 'ridgeSparks', 19, [J, L], true],
  ]),
  // ── 가운데 마당과 옛 능선의 어귀 ──
  ...packs('court', 6.5, [
    [596, 508, 'gusts', 21, [L, S]],
    [567, 456, 'icicles', 17, [J]],
    [548, 430, 'stillAir', 19, [S, L], true],
    [516, 384, 'bells', 18, [S]],
  ]),
  // ── 두 고갯마루 ──
  ...packs('saddle', 7, [
    [226, 234, 'stillAir', 20, [L, J], true],
    [784, 240, 'bells', 20, [S, L], true],
  ]),
  // ── 야영지. 정예는 상자 앞에 선다 ──
  horde('pack.terraceCamp', [817, 837], {
    ...{ cast: 'bells', count: 21, mediums: COLD, spread: 7.5, poi: 'poi.terraceCamp' },
    ...{ whole: [L, S, S], elite: 'elite.echoing' },
  }),
  horde('pack.bridgeCamp', [347, 608], {
    ...{ cast: 'icicles', count: 23, mediums: OILY, spread: 7.5, poi: 'poi.bridgeCamp' },
    ...{ whole: ['enemy.lump', S, J], elite: 'elite.echoing' },
  }),
  horde('pack.icicleCamp', [222, 468], {
    ...{ cast: 'stillAir', count: 23, mediums: COLD, spread: 7.5, poi: 'poi.icicleCamp' },
    ...{ whole: [J, L, S], elite: 'elite.echoing' },
  }),
  horde('pack.towerCamp', [746, 546], {
    ...{ cast: 'ridgeSparks', count: 25, mediums: OILY, spread: 8, poi: 'poi.towerCamp' },
    ...{ whole: ['enemy.lump', N, L], elite: 'elite.echoing' },
  }),
]
