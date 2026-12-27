// 벌 여섯의 문장과 부위 스물넷(02의 12.7절). 부위는 담금강의 그림에 문장을 얹고 둘레를 벌의 빛으로 물들인다.
import { SET_IDS, SETS } from '../../../src/data/sets.ts'
import type { SetId } from '../../../src/shared/growthIds.ts'
import { circ, rivets } from '../itemBrush.ts'
import {
  beam,
  burn,
  carve,
  flame,
  form,
  type HeatId,
  halo,
  type Icons,
  move,
  thing,
} from '../paint.ts'
import { icons as GEAR } from './gear.ts'
import { icons as HEADS } from './heads.ts'
import { icons as WEAPONS } from './jobWeapons.ts'
import { anvil, arc, blaze, chain, crack, drop, rays, streak } from './skills.ts'

/** 문장의 바탕. 두툼한 쇠 메달이다 */
const medal = (body: string, id: HeatId) =>
  halo([128, 128], 124, id, 0.55) +
  form(circ(128, 128, 112), 'brass', 2) +
  form(circ(128, 128, 92), 'darkIron', 1) +
  carve(circ(128, 128, 101), 3) +
  rivets('gold', 6, [128, 26], [128, 230], [26, 128], [230, 128]) +
  body

const EMBLEMS: Readonly<Record<SetId, () => string>> = {
  // 벌건 쇠를 두 번 적신 물방울 둘
  'set.twiceQuenched': () =>
    medal(
      burn('M62 164L190 164L198 188L58 188Z', 'ember') +
        form(drop([98, 128], 25), 'water', 1) +
        form(drop([158, 128], 25), 'water', 1) +
        beam('M88 204C104 196 112 212 128 204C144 196 152 212 168 204', 5, 'frost'),
      'frost',
    ),
  // 재를 헤치고 살아 있는 불씨
  'set.liveEmber': () =>
    medal(
      flame(blaze([128, 186], 116, 122, 5, 4), 'ember') +
        burn(blaze([128, 188], 66, 66, 3, 6), 'white') +
        form('M62 182C84 166 104 186 128 178C152 186 172 166 194 182L176 208H80Z', 'coal', 1),
      'ember',
    ),
  // 둥글게 감은 사슬과 가운데의 추
  'set.longChain': () =>
    medal(
      [0, 60, 120, 180, 240, 300]
        .map((turn) => {
          const at = (angle: number) =>
            [
              128 + Math.cos((angle * Math.PI) / 180) * 62,
              128 + Math.sin((angle * Math.PI) / 180) * 62,
            ] as const
          return chain(at(turn), at(turn + 60), 2, 11, 'steel')
        })
        .join('') + form('M106 102H150L166 128L150 154H106L90 128Z', 'iron', 2),
      'frost',
    ),
  // 지나간 자리에 남은 날 셋
  'set.pastEdge': () =>
    medal(
      burn(
        streak([58, 168], [150, 62], 12) +
          streak([82, 192], [180, 82], 14) +
          streak([112, 204], [200, 108], 12),
        'white',
      ) +
        move(form('M52 128L90 108H178L214 128L178 148H90Z', 'steel', 1) + carve('M96 128H196', 4), {
          turn: -48,
          x: -4,
          y: 4,
          scale: 0.8,
        }),
      'spirit',
    ),
  // 울리는 종과 겹친 고리
  'set.hundredRings': () =>
    medal(
      burn(
        arc([128, 120], 76, 150, 210, 9) +
          arc([128, 120], 76, -30, 30, 9) +
          arc([128, 120], 58, 150, 210, 8) +
          arc([128, 120], 58, -30, 30, 8),
        'straw',
      ) +
        form(
          'M116 62A12 12 0 1 1 140 62L140 70C162 78 164 104 168 136L184 162H72L88 136C92 104 94 78 116 70Z',
          'brass',
          2,
        ) +
        form(circ(128, 176, 14), 'iron', 1),
      'straw',
    ),
  // 금이 가도 선 모루
  'set.standingAnvil': () =>
    medal(
      burn(rays([128, 86], 14, 56, 9, 6, 4), 'white') +
        move(anvil('steel'), { scale: 0.66, y: 14 }) +
        burn(crack([128, 118], 80, 46, 7, 3), 'ember'),
      'ash',
    ),
}
const GLOW: Readonly<Record<SetId, HeatId>> = {
  ...{ 'set.twiceQuenched': 'frost', 'set.liveEmber': 'ember', 'set.longChain': 'frost' },
  ...{ 'set.pastEdge': 'spirit', 'set.hundredRings': 'straw', 'set.standingAnvil': 'ash' },
} as const

const piece = (set: SetId, base: string) => () => {
  const draw = GEAR[base] ?? HEADS[base] ?? WEAPONS[base]
  if (!draw) throw new Error(`${base}의 그림이 없다`)
  return (
    halo([128, 128], 128, GLOW[set], 0.85) +
    draw() +
    thing(move(EMBLEMS[set](), { x: -72, y: 72, scale: 0.42 }))
  )
}
/** 벌의 무기는 그 직업의 것이다. 담금장이는 메다 */
const headOf = (set: SetId, head: string) => {
  const { job } = SETS[set]
  return !job || job === 'job.quencher' ? head : `${job}.${head}`
}

export const icons: Icons = Object.fromEntries(
  SET_IDS.flatMap((set) => [
    [set, () => thing(EMBLEMS[set]())],
    ...SETS[set].slots.flatMap((slot) =>
      slot === 'slot.head'
        ? ['head.broad', 'head.pick', 'head.twin'].map((head) => [
            `${set}.${head}`,
            piece(set, `${headOf(set, head)}.quenchSteel`),
          ])
        : [[`${set}.${slot}`, piece(set, `${slot}.quenchSteel`)]],
    ),
  ]),
)
