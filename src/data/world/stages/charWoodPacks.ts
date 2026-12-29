// 넓힌 숯막 숲의 떼. 마을에서 멀어질수록 커진다. 배역은 casts.ts의 숲 묶음이다.
import type { EnemyId, Medium } from '../../../shared/ids.ts'
import type { CastId } from '../casts.ts'
import type { HandPackDef } from '../worldDef.ts'
import { horde } from './horde.ts'

const DRY: readonly Medium[] = ['ash', 'ash', 'water']
const DAMP: readonly Medium[] = ['ash', 'water']

const S: EnemyId = 'enemy.shambler'
const L: EnemyId = 'enemy.lidbearer'
const J: EnemyId = 'enemy.lunger'
const T: EnemyId = 'enemy.logThrower'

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
      ...{ cast, count, whole, spread, mediums: i % 3 === 2 ? DAMP : DRY },
      ...(isElite && { elite: 'elite.echoing' as const }),
    }),
  )

export const NEW_PACKS: readonly HandPackDef[] = [
  // ── 타 버린 비탈. 넓어서 길에서 벗어난 무리도 둔다 ──
  ...packs('slope', 6, [
    [751, 733, 'stumps', 14],
    [728, 698, 'hounds', 14, [S]],
    [776, 634, 'thicket', 15, [J]],
    [712, 672, 'wildfire', 15, [S]],
    [698, 646, 'logs', 15, [T], true],
  ]),
  // ── 숯 나르던 길에서 옛 둘레길까지 ──
  ...packs('haul', 5.5, [
    [640, 651, 'wildfire', 15, [S]],
    [582, 656, 'logs', 16, [L]],
    [548, 643, 'hounds', 17, [J, S]],
    [516, 630, 'kilns', 17, [T], true],
    [486, 636, 'stumps', 16, [S]],
    [454, 616, 'wildfire', 17, [L]],
  ]),
  // ── 버려진 가마터와 동쪽의 막다른 길 ──
  ...packs('cinder', 5.5, [
    [806, 603, 'hounds', 16, [S]],
    [826, 560, 'kilns', 17, [T]],
    [872, 500, 'logs', 18, [L, S], true],
    [914, 524, 'kilns', 16],
    [932, 560, 'stumps', 16, [J]],
    [833, 470, 'wildfire', 17, [S]],
    [816, 432, 'thicket', 17, [L]],
    [794, 404, 'kilns', 18, [T, S], true],
  ]),
  // ── 쓰러진 거목의 골짜기 ──
  ...packs('giant', 6, [
    [752, 374, 'stumps', 17, [S]],
    [716, 356, 'hounds', 18, [J]],
    [676, 344, 'thicket', 18, [L]],
    [612, 342, 'stumps', 19, [S, S], true],
    [580, 348, 'wildfire', 18, [J]],
    [546, 346, 'logs', 19, [T]],
    [512, 336, 'thicket', 18, [L]],
    [476, 314, 'stumps', 19, [S, J], true],
  ]),
  ...packs('pass', 5, [
    [450, 272, 'hounds', 18, [S]],
    [438, 246, 'thicket', 19, [L]],
    [414, 212, 'wildfire', 18, [J], true],
    [351, 209, 'stumps', 19, [L]],
    [288, 213, 'logs', 18, [S, T]],
  ]),
  // ── 뿌리가 들린 자리로 도는 북쪽 길 ──
  ...packs('root', 5, [
    [517, 292, 'thicket', 18, [S]],
    [535, 258, 'stumps', 18, [L]],
    [574, 222, 'hounds', 19, [J]],
    [668, 204, 'stumps', 19, [S]],
    [706, 218, 'thicket', 18, [L]],
    [744, 284, 'stumps', 19, [S, J], true],
    [734, 324, 'hounds', 18, [L]],
  ]),
  // ── 가운데의 검은 덤불 밭 ──
  ...packs('bramble', 5.5, [
    [544, 382, 'thicket', 19, [S]],
    [526, 414, 'hounds', 20, [L]],
    [504, 440, 'stumps', 19, [J]],
    [462, 462, 'thicket', 20, [S, S], true],
    [424, 484, 'wildfire', 18, [L]],
    [556, 484, 'stumps', 19, [S]],
    [582, 510, 'thicket', 19, [J, L], true],
    [600, 550, 'hounds', 18, [S]],
    [613, 602, 'wildfire', 17, [L]],
  ]),
  // ── 재 웅덩이에서 잿골까지 ──
  ...packs('pools', 5.5, [
    [716, 864, 'hounds', 15, [S]],
    [684, 856, 'stumps', 16],
    [632, 858, 'wildfire', 17, [L]],
    [606, 878, 'logs', 17, [S, T], true],
    [634, 814, 'thicket', 17, [J]],
    [642, 768, 'stumps', 16, [S]],
    [630, 716, 'kilns', 16, [T]],
    [568, 867, 'hounds', 18, [L]],
    [530, 852, 'wildfire', 18, [S]],
    [466, 812, 'thicket', 19, [J]],
    [432, 772, 'stumps', 19, [L]],
    [426, 726, 'logs', 20, [T, S], true],
    [441, 676, 'hounds', 18, [J]],
    [378, 747, 'wildfire', 19, [S]],
    [344, 760, 'kilns', 20, [T, L]],
    [308, 760, 'hounds', 19, [S], true],
  ]),
  // ── 옛 둘레길의 서쪽 토막. 주조당의 무리가 섰던 자리다 ──
  ...packs('woodRing', 5, [
    [426, 602, 'kilns', 18, [S]],
    [393, 544, 'hounds', 18, [L]],
    [346, 511, 'thicket', 18, [J]],
  ]),
  // ── 터에서 출구로 내려가는 길 ──
  ...packs('wayOut', 5, [
    [192, 744, 'stumps', 20, [L, S]],
    [213, 786, 'hounds', 21, [J], true],
    [250, 780, 'logs', 20, [T]],
  ]),
  // ── 야영지. 정예는 상자 앞에 선다 ──
  horde('pack.slopeCamp', [744, 667], {
    ...{ cast: 'logs', count: 18, mediums: DRY, spread: 7, poi: 'poi.slopeCamp' },
    ...{ whole: [J, S, T], elite: 'elite.echoing' },
  }),
  horde('pack.emptyKilnCamp', [840, 518], {
    ...{ cast: 'kilns', count: 20, mediums: DRY, spread: 7, poi: 'poi.emptyKilnCamp' },
    ...{ whole: [L, S, T], elite: 'elite.echoing' },
  }),
  horde('pack.rootCamp', [622, 197], {
    ...{ cast: 'stumps', count: 22, mediums: DAMP, spread: 7, poi: 'poi.rootCamp' },
    ...{ whole: [J, S, L], elite: 'elite.echoing' },
  }),
  horde('pack.poolCamp', [500, 840], {
    ...{ cast: 'kilns', count: 21, mediums: DAMP, spread: 7, poi: 'poi.poolCamp' },
    ...{ whole: [L, T, S], elite: 'elite.echoing' },
  }),
]
