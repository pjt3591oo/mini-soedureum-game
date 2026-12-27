// 되울림의 표식과 벼린 단의 네 갈래. 스킬처럼 칸을 가득 채운다.
import { circ, dark, lit, rivets, solid } from '../itemBrush.ts'
import {
  beam,
  burn,
  carve,
  cord,
  flame,
  form,
  halo,
  type Icons,
  move,
  scene,
  sparks,
  thing,
} from '../paint.ts'
import { arc, chain, crack } from './skills.ts'

const bell = () =>
  form(`${circ(128, 44, 17)}${circ(128, 44, 8)}`, 'brass', 1) +
  solid(
    'M110 56H146Q178 68 182 116Q184 160 210 188Q128 212 46 188Q72 160 74 116Q78 68 110 56Z',
    'brass',
    2,
    dark('M56 184Q128 206 200 184', 15, 0.5, 6) + lit('M92 78Q84 122 70 162', 8, 0.6, 3),
  ) +
  carve('M80 104Q128 116 176 104M64 166Q128 186 192 166', 4) +
  form(circ(128, 206, 15), 'darkIron', 1)

export const icons: Icons = {
  // 한 번 더 우는 종. 고리가 겹겹이 번진다
  'echo.bell': () =>
    thing(
      move(
        halo([128, 128], 128, 'ember', 0.8) +
          beam(circ(128, 128, 120), 5, 'ember') +
          beam(circ(128, 128, 104), 3, 'ember') +
          move(bell(), { scale: 0.8 }) +
          burn(crack([128, 150], -100, 58, 10, 4), 'ember'),
        { scale: 0.94 },
      ),
    ),
  // 숫돌에 막 갈아 낸 날
  'mastery.edge': () =>
    scene(
      '#2a1410',
      '#a8512a',
      halo([150, 150], 120, 'ember') +
        form(circ(150, 216, 96, 58), 'stone', 2) +
        move(
          solid(
            'M96 236V74L128 8L160 74V236Z',
            'steel',
            1,
            dark('M152 70V230', 18, 0.5, 6) + lit('M104 78V226', 7, 0.8),
          ) +
            carve('M128 44V226', 4) +
            burn('M96 74L128 8L160 74L150 78L128 34L106 78Z', 'white'),
          { turn: 38, x: -4, y: -14, scale: 0.94 },
        ) +
        sparks([150, 176], 110, 26, 'ember', 5),
      [150, 160],
    ),
  // 겹쳐 댄 쇠판과 가죽
  'mastery.hide': () =>
    scene(
      '#161d2a',
      '#5f7690',
      halo([128, 128], 130, 'frost', 0.4) +
        solid(
          'M128 14L222 44V132Q214 206 128 246Q42 206 34 132V44Z',
          'leather',
          2,
          dark('M44 134Q54 200 128 236T212 134', 18, 0.5, 7),
        ) +
        solid(
          'M128 38L200 62V130Q192 188 128 220Q64 188 56 130V62Z',
          'iron',
          2,
          lit('M66 70L128 50L190 70', 7, 0.6),
        ) +
        form('M116 46H140V214L128 220L116 214ZM60 112H196V136H60Z', 'brass', 0) +
        rivets('gold', 8, [128, 124], [78, 80], [178, 80], [84, 160], [172, 160]),
    ),
  // 바람을 가르는 추
  'mastery.haste': () =>
    scene(
      '#142220',
      '#56907c',
      halo([170, 110], 120, 'spirit', 0.8) +
        beam('M6 70Q80 50 130 84M0 122H112M10 178Q78 196 124 158', 8, 'spirit') +
        beam('M30 96H104M34 150H100', 4, 'white') +
        solid(
          'M116 60L196 82L238 128L196 174L116 196L142 128Z',
          'steel',
          2,
          dark('M130 184L196 164L226 130', 14, 0.5, 6) + lit('M128 70L194 90L224 124', 6, 0.7),
        ) +
        carve('M150 128H216', 5) +
        burn(arc([150, 128], 96, -34, 34, 10), 'white'),
      [170, 120],
    ),
  // 자석처럼 쇳조각을 끌어모으는 고리
  'mastery.gather': () =>
    scene(
      '#241a0e',
      '#a07a34',
      halo([128, 170], 120, 'straw') +
        form(
          'M50 26H100V112Q102 142 128 142Q154 142 156 112V26H206V116Q200 192 128 194Q56 192 50 116Z',
          'redLeather',
          2,
        ) +
        form('M46 20H104V58H46ZM152 20H210V58H152Z', 'steel', 1) +
        chain([128, 246], [128, 194], 2, 11, 'iron') +
        beam('M74 74Q128 104 182 74', 4, 'straw') +
        move(form('M88 100L132 84L172 108L160 156L116 168L84 140Z', 'gold', 1), {
          ...{ x: -2, y: -84, turn: 14, scale: 0.44 },
        }) +
        move(form('M88 100L132 84L172 108L160 156L116 168L84 140Z', 'iron', 1), {
          ...{ x: -92, y: 70, turn: 50, scale: 0.36 },
        }) +
        move(form('M88 100L132 84L172 108L160 156L116 168L84 140Z', 'copper', 1), {
          ...{ x: 94, y: 66, turn: -30, scale: 0.36 },
        }) +
        flame('M116 70Q128 40 140 70Z', 'ember', 0.8) +
        cord('M30 220L48 204M226 220L208 204', 4, 'brass') +
        sparks([128, 96], 100, 14, 'straw', 9),
      [128, 150],
    ),
}
