// 가라앉은 거리의 적 넷과 옛 종지기(02의 거리 절). 사람이 살던 거리라 연장과 등과 종을 든 쇠붙이다.
import { circ, dark, hole, lit, rivets, solid } from '../itemBrush.ts'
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
  smoke,
  sparks,
} from '../paint.ts'
import { arc, blaze, chain, crack, floor, ripple } from './skills.ts'

const SOOT = ['#15171c', '#59606c'] as const
const FIRE = ['#2a120a', '#b0521e'] as const
const LAMP = ['#231708', '#a9752a'] as const
const ASH = ['#141212', '#6a625a'] as const

const slit = (path: string) => hole(path) + burn(path, 'ember')
const rat = (x: number, y: number, scale: number, flip = false) =>
  move(
    cord('M196 150Q246 140 238 96', 9, 'rust', 1) +
      cord('M94 176L84 212M126 182L122 214M178 176L190 212', 13, 'darkIron', 1) +
      solid(
        'M12 168Q34 132 82 126Q104 78 160 84Q212 92 210 150Q204 186 150 190H80Q40 190 12 168Z',
        'iron',
        2,
        dark('M90 186Q180 190 206 140', 14, 0.6, 6) + lit('M108 104Q150 84 186 108', 6),
      ) +
      form('M62 132Q54 92 84 94Q100 110 86 134Z', 'copper', 1) +
      form(`${circ(154, 104, 38, 14)}${circ(154, 104, 28, 9)}`, 'brass', 1) +
      burn(circ(154, 103, 27, 8), 'ember') +
      flame(blaze([154, 104], 46, 44, 3, 5), 'ember') +
      slit('M36 152L58 146L58 154L40 160Z'),
    { x: x - 128, y: y - 140, scale, flip },
  )
const bell = (x: number, y: number, scale: number, hot = false) =>
  move(
    form('M112 40H144V60H112Z', 'iron', 1) +
      solid(
        'M106 56H150Q176 72 180 128Q184 172 210 196H46Q72 172 76 128Q80 72 106 56Z',
        hot ? 'copper' : 'brass',
        2,
        dark('M170 90Q176 160 194 192', 18, 0.6, 7) + lit('M98 72Q88 130 74 176', 7, 0.6),
      ) +
      carve('M66 170H190M84 118H172', 5) +
      form(circ(128, 208, 17), 'darkIron', 1) +
      (hot ? burn(crack([140, 92], 95, 90, 12, 4), 'ember') : ''),
    { x: x - 128, y: y - 128, scale },
  )

export const icons: Icons = {
  // 등에 작은 도가니를 진 쥐떼. 지나온 자리가 탄다
  'enemy.crucibleRat': () =>
    scene(
      ...FIRE,
      floor(206) +
        halo([170, 210], 100, 'ember') +
        burn(blaze([206, 226], 90, 30, 5, 3), 'ember') +
        rat(196, 92, 0.42) +
        rat(72, 88, 0.36) +
        rat(118, 158, 0.92),
      [120, 120],
    ),
  // 굽은 사람 꼴이 긴 장대에 등을 걸었다. 등이 곁의 것을 지킨다
  'enemy.lampBearer': () =>
    scene(
      ...LAMP,
      halo([190, 92], 130, 'straw') +
        floor(222) +
        cord('M96 180L82 238M124 184L136 238', 20, 'darkIron', 1) +
        solid(
          'M58 104Q66 62 106 64Q144 72 144 120L150 200H56Q44 150 58 104Z',
          'ashCloth',
          2,
          dark('M136 100V196', 16, 0.6, 7) + dark('M84 120V198', 8, 0.5),
        ) +
        solid('M76 58Q84 22 116 30Q142 42 136 78Q110 92 82 82Z', 'darkIron', 2) +
        slit('M104 56L134 54L132 62L106 65Z') +
        cord('M150 228L152 54Q156 26 190 34', 10, 'wood', 1) +
        cord('M100 116L150 134', 18, 'iron', 1) +
        cord('M190 34V52', 5, 'iron') +
        form('M160 66L190 44L220 66Z', 'brass', 2) +
        form('M166 68H214L208 132H172Z', 'glass', 1) +
        burn(blaze([190, 126], 28, 46, 3, 2), 'white') +
        cord('M176 68L180 132M204 68L200 132', 5, 'brass') +
        form('M162 130H218V144H162Z', 'brass', 1) +
        beam(arc([190, 100], 62, 300, 420, 3), 2, 'straw'),
      [184, 96],
    ),
  // 갈라진 벽에서 뻗어 나온 커다란 쇠손
  'enemy.wallHand': () =>
    scene(
      ...SOOT,
      form('M150 -10H270V270H176L158 210L182 160L148 110L172 50Z', 'stone', 2) +
        carve('M196 -6V52H266M196 52L206 108H266M206 170H266M214 108V170M200 170V262', 5) +
        hole('M156 40L206 74L212 176L170 210L182 160L150 112Z') +
        solid('M214 84V172L132 178L118 100Z', 'darkIron', 2, dark('M210 160H130', 14, 0.6, 6)) +
        solid(
          'M138 92Q112 72 84 84Q62 98 62 130Q64 166 96 178Q128 184 142 170Z',
          'iron',
          2,
          lit('M82 98Q104 82 130 96', 6),
        ) +
        cord(
          'M84 92L44 74L22 98M70 112L24 114L6 142M68 138L26 150L16 180M82 164L50 186L52 214',
          19,
          'iron',
          1,
        ) +
        cord('M118 90L104 52L78 42', 19, 'iron', 1) +
        rivets('brass', 6, [84, 96], [72, 114], [72, 138], [86, 160]) +
        burn(crack([100, 130], 0, 78, 11, 3), 'ember') +
        form('M160 96H178V172H160Z', 'brass', 1),
      [90, 126],
    ),
  // 솔과 밧줄을 지고 거꾸로 내려온다. 그을음 구름이 앞선다
  'enemy.sootSweep': () =>
    scene(
      ...ASH,
      cord('M128 -10V70', 7, 'rust') +
        cord('M112 70L96 34L118 8M144 70L162 36L140 8', 16, 'darkIron', 1) +
        solid(
          'M94 66H162Q174 116 152 152H104Q82 116 94 66Z',
          'coal',
          2,
          lit('M102 74Q94 110 108 144', 5),
        ) +
        cord('M98 84L50 118L34 164M158 84L206 112L228 158', 15, 'iron', 1) +
        solid('M96 148H160Q170 184 128 200Q86 184 96 148Z', 'darkIron', 2) +
        slit('M106 164L124 170L122 177L108 172ZM150 164L132 170L134 177L148 172Z') +
        cord('M182 44L74 122', 9, 'wood', 1) +
        form('M180 20L220 26L214 66L190 70L170 44Z', 'darkHair', 2) +
        smoke('M-10 210Q40 170 90 200T190 190T270 206V270H-10Z', '#2a2725', 0.95) +
        smoke('M20 236Q80 206 140 226T256 220V270H20Z', '#0c0b0b', 0.9) +
        sparks([128, 196], 90, 12, 'ember', 5),
      [128, 110],
    ),
  // 종 셋을 매단 멍에를 진 큰 사람. 바닥에 박자의 고리가 번진다
  'boss.oldRinger': () =>
    scene(
      ...FIRE,
      halo([128, 120], 140, 'ember', 0.8) +
        floor(216) +
        ripple([128, 222], 112, 8, 'straw') +
        cord('M104 184L92 240M152 184L166 240', 26, 'darkIron', 1) +
        solid(
          'M78 100Q84 68 128 64Q172 68 178 100L172 206H84Z',
          'ashCloth',
          2,
          dark('M166 100V200', 18, 0.6, 7) + dark('M108 120V204M140 124V204', 7, 0.5),
        ) +
        form('M88 84H168L160 118H96Z', 'iron', 2) +
        solid('M98 30Q128 6 158 30L162 72Q128 90 94 72Z', 'darkIron', 2) +
        slit('M106 50L124 54V61L108 58ZM150 50L132 54V61L148 58Z') +
        form('M10 76L128 62L246 76V92L128 82L10 92Z', 'wood', 2) +
        chain([34, 88], [34, 118], 2, 6) +
        chain([222, 88], [222, 118], 2, 6) +
        bell(36, 158, 0.46) +
        bell(220, 158, 0.46) +
        bell(128, 166, 0.52, true),
      [128, 110],
    ),
}
