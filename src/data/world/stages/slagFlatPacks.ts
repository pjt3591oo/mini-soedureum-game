// 찌끼벌의 새 땅에 놓은 떼. 마을에서 멀어질수록 수가 는다. 마른 더미에는 집게와 굴림꾼, 수렁과 관의 곁에는 기름 묻은 것들이 산다.
import type { PoiId } from '../../../shared/ids.ts'
import type { CastId } from '../casts.ts'
import type { HandPackDef, HandPackMember, PackId } from '../worldDef.ts'
import { horde } from './horde.ts'

type Cast = Extract<CastId, 'leeches' | 'oilMouths' | 'crabs' | 'slagSparks' | 'slagShots'>
type Whole = HandPackMember['enemy']
interface More {
  spread?: number
  whole?: readonly Whole[]
  elite?: HandPackMember['elite']
  poi?: PoiId
}
type Row = readonly [x: number, z: number, cast: Cast, count: number, more?: More]

const MEDIUMS = ['oil', 'oil', 'ash'] as const
const [S, L, N, P, R, D] = [
  ...(['enemy.shambler', 'enemy.lidbearer', 'enemy.needler'] as const),
  ...(['enemy.spewer', 'enemy.slagRoller', 'enemy.lump'] as const),
]
const ECHO = 'elite.echoing'

const ROWS: Readonly<Record<string, readonly Row[]>> = {
  // ── 마을에서 바가지 들판까지. 수가 적고 순한 것부터 만난다 ──
  heapRoad: [
    [250, 740, 'crabs', 14],
    [266, 698, 'crabs', 16, { spread: 5.5 }],
    [257, 654, 'slagSparks', 18, { spread: 7 }],
    [252, 607, 'crabs', 18, { spread: 5 }],
    [237, 566, 'slagShots', 20, { spread: 8, whole: [L], elite: ECHO }],
    [262, 520, 'leeches', 18, { spread: 5.5 }],
    [300, 496, 'oilMouths', 18, { spread: 5.5 }],
    [334, 502, 'leeches', 20, { spread: 5.5 }],
  ],
  ladleField: [
    [372, 524, 'crabs', 22, { spread: 6 }],
    [402, 540, 'slagShots', 24, { spread: 7, whole: [R, L] }],
    [398, 578, 'crabs', 24, { spread: 6, whole: [L, S], elite: ECHO }],
    [366, 562, 'slagSparks', 22, { spread: 6 }],
    [424, 590, 'slagShots', 22, { spread: 6 }],
    [440, 558, 'crabs', 22, { spread: 6 }],
  ],
  // ── 굳은 쇳물 강 ──
  river: [
    [448, 454, 'crabs', 22, { spread: 7 }],
    [471, 504, 'slagShots', 24, { spread: 7 }],
    [477, 544, 'crabs', 22, { spread: 7, whole: [S, L] }],
    [470, 616, 'slagShots', 24, { spread: 8, whole: [D], elite: ECHO }],
    [470, 656, 'crabs', 22, { spread: 7 }],
    [476, 696, 'slagSparks', 24, { spread: 7 }],
    [497, 740, 'crabs', 22, { spread: 6 }],
  ],
  // ── 관 다리와 고갯길 ──
  pass: [
    [522, 549, 'leeches', 16, { spread: 4 }],
    [557, 545, 'oilMouths', 20, { spread: 6 }],
    [566, 504, 'slagShots', 24, { spread: 7, whole: [N, L], elite: ECHO }],
    [596, 486, 'crabs', 22, { spread: 6 }],
    [630, 506, 'slagSparks', 24, { spread: 6 }],
    [672, 516, 'slagShots', 24, { spread: 8 }],
  ],
  // ── 산마루와 북쪽 능선 밑 ──
  peak: [
    [556, 458, 'crabs', 22, { spread: 6 }],
    [566, 426, 'slagShots', 22, { spread: 6 }],
    [577, 403, 'slagShots', 25, { spread: 8, whole: [D, N, N], elite: ECHO, poi: 'poi.peakCamp' }],
    [606, 376, 'crabs', 22, { spread: 6 }],
    [626, 344, 'slagSparks', 22, { spread: 6 }],
    [643, 306, 'slagShots', 24, { spread: 7, whole: [L] }],
    [672, 280, 'crabs', 22, { spread: 6 }],
    [698, 260, 'slagShots', 24, { spread: 7, whole: [N, L], elite: ECHO }],
    [736, 244, 'slagSparks', 20, { spread: 5.5 }],
    [470, 400, 'crabs', 20, { spread: 5.5 }],
    [498, 382, 'slagSparks', 24, { spread: 7 }],
    [540, 384, 'slagShots', 20, { spread: 5.5 }],
  ],
  // ── 서북의 하역장 ──
  wharf: [
    [208, 544, 'leeches', 20, { spread: 6 }],
    [180, 526, 'oilMouths', 22, { spread: 7 }],
    [162, 494, 'leeches', 20, { spread: 6 }],
    [140, 460, 'crabs', 25, { spread: 9, whole: [L, S, S], elite: ECHO, poi: 'poi.wharfCamp' }],
    [146, 420, 'slagShots', 20, { spread: 6 }],
    [154, 390, 'crabs', 22, { spread: 6 }],
    [186, 366, 'leeches', 20, { spread: 5.5 }],
    [224, 350, 'oilMouths', 22, { spread: 6 }],
    [262, 350, 'leeches', 20, { spread: 5.5 }],
    [300, 354, 'slagSparks', 24, { spread: 7, whole: [P], elite: ECHO }],
    [334, 380, 'crabs', 20, { spread: 5.5 }],
    [364, 404, 'slagShots', 22, { spread: 6 }],
    [402, 434, 'crabs', 20, { spread: 5.5 }],
    [320, 402, 'leeches', 16, { spread: 5 }],
    [326, 452, 'oilMouths', 16, { spread: 5 }],
  ],
  // ── 남쪽의 관 밭 ──
  pipeField: [
    [296, 760, 'leeches', 14, { spread: 3.6 }],
    [338, 782, 'oilMouths', 24, { spread: 8 }],
    [370, 762, 'leeches', 20, { spread: 5.5 }],
    [400, 742, 'crabs', 22, { spread: 6 }],
    [438, 716, 'slagShots', 20, { spread: 5.5 }],
    [348, 816, 'leeches', 20, { spread: 5.5 }],
    [358, 848, 'oilMouths', 22, { spread: 6 }],
    [388, 862, 'leeches', 20, { spread: 5.5 }],
    [420, 874, 'oilMouths', 24, { spread: 7, whole: [P, P], elite: ECHO }],
    [456, 864, 'leeches', 20, { spread: 5.5 }],
    [488, 854, 'crabs', 22, { spread: 6 }],
    [518, 826, 'leeches', 20, { spread: 5.5 }],
    [552, 826, 'oilMouths', 22, { spread: 5.5 }],
    [584, 826, 'leeches', 20, { spread: 5.5 }],
    [614, 840, 'oilMouths', 24, { spread: 6, whole: [L] }],
    [648, 850, 'leeches', 20, { spread: 5.5 }],
    [
      690,
      862,
      'oilMouths',
      26,
      { spread: 8.5, whole: [P, N, N], elite: ECHO, poi: 'poi.sumpCamp' },
    ],
    [722, 826, 'leeches', 20, { spread: 5.5 }],
    [744, 800, 'crabs', 22, { spread: 6 }],
    [749.4, 750, 'leeches', 12, { spread: 2.8 }],
    [608, 872, 'slagSparks', 20, { spread: 5.5 }],
    [601, 904, 'leeches', 18, { spread: 4.6 }],
    [
      556,
      935,
      'slagShots',
      25,
      { spread: 7, whole: [R, L, L], elite: ECHO, poi: 'poi.pipeEndCamp' },
    ],
  ],
}

export const SLAG_STAGE_PACKS: readonly HandPackDef[] = Object.entries(ROWS).flatMap(
  ([name, rows]) =>
    rows.map(([x, z, cast, count, more], i) =>
      horde(`pack.${name}${i + 1}` as PackId, [x, z], { cast, count, mediums: MEDIUMS, ...more }),
    ),
)
