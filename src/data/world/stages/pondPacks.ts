// 넓힌 못골의 떼. 옛 못골을 지나온 뒤라 뒤로 갈수록 커진다. 배역은 casts.ts의 못골 묶음이다.
import type { EnemyId, Medium } from '../../../shared/ids.ts'
import type { CastId } from '../casts.ts'
import type { HandPackDef } from '../worldDef.ts'
import { horde } from './horde.ts'

const WET: readonly Medium[] = ['water', 'water', 'ash']
const DUSTY: readonly Medium[] = ['ash', 'water']

const S: EnemyId = 'enemy.shambler'
const L: EnemyId = 'enemy.lidbearer'
const J: EnemyId = 'enemy.lunger'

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
      ...{ cast, count, whole, spread, mediums: i % 3 === 2 ? DUSTY : WET },
      ...(isElite && { elite: 'elite.echoing' as const }),
    }),
  )

export const NEW_PACKS: readonly HandPackDef[] = [
  // ── 논: 넓어서 길에서 벗어난 무리도 둔다 ──
  ...packs('paddy', 6, [
    [512, 684, 'hoppers', 11],
    [546, 641, 'shoals', 13, [S]],
    [540, 618, 'hoppers', 14, [S, S]],
    [498, 626, 'reeds', 14],
    [574, 604, 'gaffers', 15, [L]],
    [610, 604, 'shoals', 14, [S], true],
    [560, 578, 'hoppers', 15, [S, J]],
    [468, 616, 'shoals', 15, [L]],
  ]),
  // ── 갈대밭과 빨래터로 가는 샛길 ──
  ...packs('marsh', 6, [
    [430, 603, 'reeds', 14, [S]],
    [396, 588, 'shoals', 16],
    [356, 572, 'reeds', 16, [S, S]],
    [324, 562, 'shoals', 17, [L], true],
    [286, 596, 'reeds', 16, [J]],
    [252, 628, 'shoals', 17],
    [227, 680, 'gaffers', 15, [S, L]],
    [222, 712, 'hoppers', 16, [S]],
    [300, 520, 'reeds', 16],
    [308, 466, 'shoals', 17, [S], true],
    [344, 433, 'gaffers', 16, [L]],
    [384, 422, 'hoppers', 17, [J, J]],
    [414, 414, 'reeds', 18, [S]],
    [456, 428, 'shoals', 18, [L]],
    [496, 418, 'gaffers', 18, [S, S], true],
  ]),
  // ── 물막이 둑. 곧은 둑길에는 두지 않고 섬마다 모여 있다 ──
  ...packs('weir', 6, [
    [774, 572, 'gaffers', 17, [S, L]],
    [812, 547, 'hoppers', 16, [J]],
    [842, 512, 'shoals', 17, [S]],
    [848, 440, 'gaffers', 16, [L]],
    [804, 394, 'hoppers', 19, [S, J], true],
    [798, 622, 'shoals', 16, [S]],
    [812, 668, 'gaffers', 16, [L, S], true],
  ]),
  // ── 물레방아 골: 끝으로 갈수록 크다 ──
  ...packs('race', 6, [
    [596, 541, 'gaffers', 16, [S]],
    [606, 494, 'shoals', 18, [S, L]],
    [600, 464, 'hoppers', 18, [J], true],
    [576, 434, 'reeds', 19, [S, S]],
    [582, 377, 'gaffers', 20, [L]],
    [606, 358, 'hoppers', 21, [S, J]],
    [638, 336, 'shoals', 22, [L, S], true],
  ]),
  // 터의 목을 지키는 마지막 떼. 터의 담 밖이다
  ...packs('mouth', 5.5, [[670, 294, 'gaffers', 23, [L, S, S]]]),
  // ── 야영지. 정예는 상자 앞에 선다 ──
  horde('pack.washCamp', [226, 749], {
    ...{ cast: 'gaffers', count: 20, mediums: WET, spread: 7, poi: 'poi.washCamp' },
    ...{ whole: [L, S, S], elite: 'elite.echoing' },
  }),
  horde('pack.raceCamp', [556, 407], {
    ...{ cast: 'hoppers', count: 22, mediums: WET, spread: 7.5, poi: 'poi.raceCamp' },
    ...{ whole: [S, L, J], elite: 'elite.echoing' },
  }),
  horde('pack.weirCamp', [854, 488], {
    ...{ cast: 'gaffers', count: 21, mediums: DUSTY, spread: 7, poi: 'poi.weirCamp' },
    ...{ whole: [J, L, S], elite: 'elite.echoing' },
  }),
]
