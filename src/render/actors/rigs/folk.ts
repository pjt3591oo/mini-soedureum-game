// 마을 사람들의 몸(04의 10.6절). 물목의 여섯은 여기, 다른 다섯 마을은 townFolk.ts, 뼈대와 동작은 folkKit.ts에 있다.
import { NPCS } from '../../../data/village.ts'
import type { NpcId } from '../../../shared/ids.ts'
import { STAGE_IDS } from '../../../shared/stages.ts'
import type { ShapeId } from '../../build/partMesh.ts'
import { FOLK_PAINTS as C } from '../../materials/palette.ts'
import {
  dressedLimbs,
  elderMove,
  type Folk,
  grocerMove,
  guideMove,
  keeperMove,
  peddlerMove,
  smithMove,
  visual,
} from './folkKit.ts'
import { TOWN_FOLK } from './townFolk.ts'
import { part, type RigPart } from './visual.ts'

export type { Folk } from './folkKit.ts'

/** 룩 검사와 셰이더가 사람을 가르는 번호. character.frag의 `folk`와 맞춘다 */
export const FOLK_ENTITY = 160

const body = (who: 'Smith' | 'Grocer' | 'Peddler' | 'Keeper' | 'Elder' | 'Guide'): RigPart[] => [
  part(`folk${who}Coat`, 'hips'),
  part(`folk${who}Torso`, 'chest', 'none', true),
  part(`folk${who}Head`, 'head', 'none', true),
]

/** 스물여섯 사람의 몸과 일감 */
export const FOLK: Record<NpcId, Folk> = {
  ...TOWN_FOLK,
  'npc.smith': {
    visual: visual(
      0.33,
      [
        ...body('Smith'),
        ...dressedLimbs({ sleeve: C.skin, cuff: C.skin, legs: C.soot, thick: 1.28 }),
        part('folkHammer', 'tool'),
      ],
      1.85,
    ),
    size: 1.03,
    radius: 0.42,
    workFacing: (202 * Math.PI) / 180,
    move: smithMove,
  },
  'npc.grocer': {
    visual: visual(
      0.215,
      [
        ...body('Grocer'),
        ...dressedLimbs({ sleeve: C.ochre, cuff: C.skin, legs: C.soot, thick: 0.86 }),
        part('folkBasket', 'handL'),
      ],
      1.65,
    ),
    size: 0.92,
    radius: 0.4,
    move: grocerMove,
  },
  'npc.peddler': {
    visual: visual(
      0.23,
      [
        ...body('Peddler'),
        ...dressedLimbs({ sleeve: C.rust, cuff: C.straw, legs: C.umber }),
        part('folkPack', 'chest', 'none', true),
      ],
      1.68,
    ),
    size: 0.94,
    radius: 0.46,
    move: peddlerMove,
  },
  'npc.keeper': {
    visual: visual(
      0.24,
      [
        ...body('Keeper'),
        ...dressedLimbs({ sleeve: C.indigo, cuff: C.indigo, legs: C.soot }),
        part('folkKeys', 'handL'),
      ],
      1.85,
    ),
    size: 1.02,
    radius: 0.38,
    move: keeperMove,
  },
  'npc.elder': {
    visual: visual(
      0.21,
      [
        ...body('Elder'),
        ...dressedLimbs({ sleeve: C.umber, cuff: C.umber, legs: C.soot, thick: 0.92 }),
        part('folkStaff', 'tool'),
      ],
      1.6,
    ),
    size: 0.93,
    radius: 0.4,
    move: elderMove,
  },
  'npc.guide': {
    visual: visual(
      0.225,
      [
        ...body('Guide'),
        ...dressedLimbs({ sleeve: C.ochre, cuff: C.ochre, legs: C.slate }),
        part('folkLampPole', 'tool'),
      ],
      1.75,
    ),
    size: 0.98,
    radius: 0.4,
    move: guideMove,
  },
}

const STAGE_FOLK = STAGE_IDS.map((stage) =>
  NPCS.filter((each) => each.stage === null || each.stage === stage).map(({ id }) => FOLK[id]),
)
/** 한 마을의 사람이 함께 서도 모자라지 않을 칸. 두 마을의 사람이 함께 서는 일은 없다 */
export const folkRoom = (shape: ShapeId): number =>
  Math.max(
    ...STAGE_FOLK.map((all) =>
      all.reduce(
        (sum, { visual: { parts } }) => sum + parts.filter((each) => each.shape === shape).length,
        0,
      ),
    ),
  )
