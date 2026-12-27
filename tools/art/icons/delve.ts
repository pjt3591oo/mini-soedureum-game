// 깊은 거푸집(도전 굴)의 조건과 덤, 들판의 사건. 조건은 칸을 가득 채운 장면이고, 도움이 되는 것은 녹청과 금빛, 어려운 것은 붉은빛이다.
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
  thing,
} from '../paint.ts'
import { arc, blaze, chain, crack, floor, hammer, ripple } from './skills.ts'

const HARD = ['#2a0f0a', '#a83f1c'] as const
const DIM = ['#0c0d12', '#38404f'] as const
const COLD = ['#101b2a', '#4f7da0'] as const
const HELP = ['#0f2c28', '#4f9a86'] as const
const RICH = ['#241a0e', '#a07a34'] as const

/** 무릎 높이의 쇠부스러기 하나 */
const spark = (x: number, y: number, scale: number, flip = false) =>
  move(
    flame(blaze([140, 96], 90, 90, 3, 5), 'ember') +
      cord('M96 176L74 226M152 176L176 226', 22, 'darkIron', 1) +
      form('M60 122L104 92L166 104L186 156L148 200L88 204L48 170Z', 'iron', 2) +
      hole('M72 142L120 130L120 142L76 154Z') +
      burn('M72 142L120 130L120 142L76 154Z', 'ember'),
    { x: x - 128, y: y - 128, scale, flip },
  )
/** 굳은 적의 윗몸 */
const foe = (x: number, y: number, scale: number, plume = false) =>
  move(
    solid(
      'M60 256Q58 150 100 126H156Q198 150 196 256Z',
      'iron',
      2,
      dark('M186 170V250', 18, 0.6, 7),
    ) +
      form('M92 60Q128 26 164 60L158 132H98Z', 'darkIron', 2) +
      (plume ? form('M100 48L112 -6L128 36L146 -6L156 48Z', 'brass', 1) : '') +
      hole('M100 84H156V96H100Z') +
      burn('M100 84H156V96H100Z', 'ember'),
    { x: x - 128, y: y - 128, scale },
  )
const nugget = (
  x: number,
  y: number,
  turn: number,
  scale: number,
  id: 'gold' | 'iron' | 'copper',
) =>
  move(form('M88 100L132 84L172 108L160 156L116 168L84 140Z', id, 1), {
    ...{ x: x - 128, y: y - 128, turn, scale },
  })
const chest = (open: boolean) =>
  solid('M36 134H220V222H36Z', 'wood', 2, dark('M210 144V216', 16, 0.6, 6)) +
  (open
    ? halo([128, 120], 110, 'straw') +
      form('M44 58Q128 30 212 58L220 104H36Z', 'wood', 2) +
      form('M36 98H220V112H36Z', 'iron', 1) +
      burn('M46 134Q128 96 210 134Z', 'straw')
    : form('M36 134Q38 74 128 70Q218 74 220 134Z', 'wood', 2)) +
  form('M36 128H220V146H36Z', 'iron', 1) +
  form('M58 146H80V222H58ZM176 146H198V222H176Z', 'iron', 1) +
  form('M108 132H148V180H108Z', 'brass', 2) +
  hole(circ(128, 152, 7) + 'M125 152H131V168H125Z') +
  rivets('brass', 5, [69, 160], [69, 208], [187, 160], [187, 208])

export const icons: Icons = {
  // ── 어려운 것 ──
  // 부싯돌이가 늘 섞인다
  'hard.sparkers': () =>
    scene(
      ...HARD,
      halo([128, 110], 130, 'ember') +
        floor(214) +
        spark(70, 116, 0.46) +
        spark(196, 118, 0.46, true) +
        spark(132, 158, 0.72) +
        sparks([128, 100], 124, 34, 'ember', 4),
    ),
  // 바닥의 틈으로 쇳물이 흐른다
  'hard.meltLines': () =>
    scene(
      ...HARD,
      form('M-10 60H266V266H-10Z', 'stone', 2) +
        carve(
          'M-10 104H100M156 104H266M60 60V104M196 104V170M-10 170H80M176 170H266M40 170V250',
          6,
        ) +
        burn(
          'M96 40Q132 80 110 120Q92 160 134 190Q160 216 140 270H214Q216 204 178 176Q148 150 168 116Q186 80 152 40Z',
          'ember',
        ) +
        burn(
          'M116 44Q146 84 128 122Q112 160 150 186Q180 214 168 270H190Q192 210 164 184Q132 156 150 118Q166 82 138 44Z',
          'white',
        ) +
        sparks([140, 120], 110, 22, 'ember', 7) +
        smoke('M60 40Q130 0 200 40L180 70H80Z', '#c98a5a', 0.4),
      [140, 130],
    ),
  // 쓰러진 자리에 불씨가 남아 터진다
  'hard.lastEmbers': () =>
    scene(
      ...HARD,
      floor(196) +
        ripple([128, 196], 110, 7, 'ember') +
        ripple([128, 196], 76, 5, 'ember') +
        halo([128, 150], 120, 'ember') +
        form('M44 206L84 180L104 208L78 224ZM160 210L196 184L220 206L190 226Z', 'darkIron', 2) +
        flame(blaze([128, 206], 120, 160, 3, 8), 'ember') +
        burn(circ(128, 160, 34), 'white') +
        sparks([128, 150], 124, 40, 'ember', 3),
      [128, 150],
    ),
  // 등불 하나만큼만 보인다
  'hard.narrowLight': () =>
    scene(
      ...DIM,
      halo([128, 142], 96, 'straw') +
        cord('M128 -10V54', 6, 'darkIron') +
        form('M88 84Q88 52 128 50Q168 52 168 84Z', 'brass', 2) +
        solid('M84 86H172L164 190H92Z', 'glass', 1) +
        flame(blaze([128, 180], 46, 76, 2, 6), 'ember') +
        form('M84 84H94L100 192H90ZM162 84H172L166 192H156ZM124 84H132V192H124Z', 'darkIron', 1) +
        form('M80 188H176V210H80Z', 'brass', 2) +
        `<path d="M-4 -4H260V260H-4Z M128 34A104 104 0 1 0 128.1 34Z" fill="#020305" fill-rule="evenodd" opacity=".82" style="filter:blur(14px)"/>`,
      [128, 140],
    ),
  // 정예가 두 배
  'hard.moreElites': () =>
    scene(
      ...HARD,
      halo([128, 90], 130, 'red') +
        foe(74, 142, 0.76, true) +
        foe(184, 142, 0.76, true) +
        beam('M20 244Q128 210 236 244', 7, 'ember'),
      [128, 100],
    ),
  // 못물병이 비어 있다
  'hard.dryFlask': () =>
    scene(
      ...COLD,
      halo([128, 130], 110, 'frost', 0.4) +
        solid(
          'M106 60H150V96Q196 118 196 172Q194 226 128 230Q62 226 60 172Q60 118 106 96Z',
          'glass',
          1,
          lit('M80 146Q76 190 100 212', 9, 0.8),
        ) +
        form('M100 44H156V64H100Z', 'brass', 1) +
        form('M108 18H148V46H108Z', 'wood', 1) +
        burn('M98 214Q128 224 158 214Q128 230 98 214Z', 'frost') +
        beam('M34 34L222 226', 15, 'red') +
        cord('M34 34L222 226', 5, 'iron'),
    ),
  // 몸의 열기가 저절로 오른다
  'help.risingHeat': () =>
    scene(
      ...HARD,
      flame(blaze([128, 250], 230, 150, 5, 3), 'red') +
        form('M100 20H156V176A46 46 0 1 1 100 176Z', 'iron', 2) +
        hole('M116 36H140V186H116Z' + circ(128, 210, 27)) +
        burn(`M118 74H138V196H118Z${circ(128, 210, 24)}`, 'ember') +
        carve('M144 60H156M144 90H156M144 120H156M144 150H156', 5) +
        beam('M52 150V70L30 96M52 70L74 96M206 170V90L184 116M206 90L228 116', 10, 'ember'),
      [128, 190],
    ),
  // 적이 빠르지만 약하다
  'help.lightFoes': () =>
    scene(
      ...COLD,
      halo([170, 120], 120, 'spirit', 0.6) +
        beam('M-10 70H96M-10 110H70M-10 150H92M-10 190H60', 9, 'spirit') +
        solid('M70 160Q96 96 158 84Q220 78 248 108Q232 152 172 168Q112 184 70 160Z', 'iron', 2) +
        cord('M104 166L62 218M140 172L128 234M196 158L220 220M222 142L252 190', 16, 'darkIron', 1) +
        form('M140 88L158 40L180 84ZM182 82L206 44L218 86Z', 'steel', 1) +
        burn(
          crack([180, 100], 70, 60, 11, 3) +
            crack([184, 112], 160, 60, 9, 5) +
            crack([190, 116], 20, 44, 8, 8),
          'white',
        ),
      [170, 120],
    ),
  // 떼가 크다
  'hard.bigPacks': () =>
    scene(
      ...HARD,
      halo([128, 70], 130, 'ember', 0.7) +
        [
          [52, 84, 0.42],
          [104, 72, 0.42],
          [156, 72, 0.42],
          [208, 84, 0.42],
          [72, 128, 0.54],
          [188, 128, 0.54],
          [128, 162, 0.74],
        ]
          .map(([x, y, scale]) => foe(x, y, scale))
          .join(''),
      [128, 70],
    ),
  // ── 도움이 되는 것 ──
  // 처치마다 재사용이 준다
  'help.quickHands': () =>
    scene(
      ...HELP,
      halo([128, 128], 130, 'spirit') +
        form(`${circ(128, 128, 98)}${circ(128, 128, 80)}`, 'brass', 1) +
        burn(arc([128, 128], 60, -90, 190, 26), 'spirit') +
        form('M114 14L170 30L128 62Z', 'brass', 1) +
        cord('M128 128V76M128 128L166 148', 11, 'steel') +
        form(circ(128, 128, 13), 'brass', 1) +
        carve('M128 38V52M218 128H204M128 218V204M38 128H52', 6),
    ),
  // 처치마다 생명이 돌아온다
  'help.moreOrbs': () =>
    scene(
      ...HELP,
      halo([128, 130], 130, 'spirit') +
        solid(
          'M128 26Q204 118 204 160A76 72 0 0 1 52 160Q52 118 128 26Z',
          'water',
          2,
          lit('M80 150Q78 188 108 208', 10, 0.8),
        ) +
        form('M114 112H142V144H174V172H142V204H114V172H82V144H114Z', 'steel', 1) +
        sparks([128, 130], 118, 16, 'spirit', 5),
    ),
  // 방을 치울 때마다 못물병이 찬다
  'help.roomFlask': () =>
    scene(
      ...HELP,
      halo([128, 150], 130, 'frost') +
        solid(
          'M106 60H150V96Q196 118 196 172Q194 226 128 230Q62 226 60 172Q60 118 106 96Z',
          'glass',
          1,
          lit('M80 146Q76 190 100 212', 9, 0.8),
        ) +
        burn('M72 146Q100 132 128 146T184 146Q196 214 128 220Q60 214 72 146Z', 'frost') +
        form('M100 44H156V64H100Z', 'brass', 1) +
        form('M108 18H148V46H108Z', 'wood', 1) +
        burn('M208 96L236 126H218V170H198V126H180Z', 'spirit') +
        burn('M46 96L74 126H56V170H36V126H18Z', 'spirit') +
        sparks([128, 170], 60, 12, 'frost', 3),
      [128, 150],
    ),
  // 몰아치기의 불이 천천히 식는다
  'help.longSpree': () =>
    scene(
      ...RICH,
      halo([128, 130], 130, 'ember') +
        form(`${circ(128, 132, 104)}${circ(128, 132, 92)}`, 'brass', 0) +
        burn(arc([128, 132], 98, -84, 200, 14), 'straw') +
        flame(blaze([128, 206], 120, 150, 3, 6), 'ember') +
        beam('M84 214L104 84M112 218L124 60M140 218L146 62M166 214L168 86', 9, 'white') +
        beam('M66 176L192 112', 10, 'ember') +
        sparks([128, 120], 110, 18, 'ember', 8),
    ),
  // ── 끝의 상자에 더 얹히는 것 ──
  'bonus.gear': () =>
    scene(
      ...RICH,
      halo([128, 120], 130, 'straw') +
        move(hammer(false, 'steel'), { turn: 24, scale: 0.86, x: -10, y: -14 }) +
        solid(
          'M118 132H222V178Q218 222 170 240Q122 222 118 178Z',
          'iron',
          2,
          lit('M128 142H212', 6),
        ) +
        form('M160 132H180V236L170 240L160 236ZM118 168H222V184H118Z', 'brass', 0) +
        rivets('gold', 6, [134, 148], [206, 148], [138, 198], [202, 198]) +
        sparks([128, 110], 116, 16, 'straw', 2),
    ),
  // 쇳조각이 쏟아진다
  'bonus.scrap': () =>
    scene(
      ...RICH,
      halo([128, 130], 130, 'straw') +
        nugget(66, 196, 10, 0.72, 'iron') +
        nugget(196, 194, -24, 0.74, 'copper') +
        nugget(130, 204, 40, 0.8, 'gold') +
        nugget(96, 140, -14, 0.7, 'gold') +
        nugget(166, 138, 24, 0.68, 'iron') +
        nugget(132, 84, 4, 0.66, 'gold') +
        nugget(72, 58, 40, 0.34, 'copper') +
        nugget(200, 52, 20, 0.36, 'gold') +
        beam('M72 14V34M200 10V28M132 6V34', 5, 'straw') +
        sparks([128, 120], 120, 22, 'straw', 3),
    ),
  // 이름쇠가 잘 나온다
  'bonus.named': () =>
    scene(
      ...RICH,
      halo([128, 110], 140, 'ember') +
        burn('M118 -20H138L156 170H100Z', 'straw') +
        form('M70 130L128 84L186 130V188L128 232L70 188Z', 'gold', 2) +
        form('M90 140L128 110L166 140V178L128 208L90 178Z', 'darkIron', 1) +
        burn('M128 122L138 150L168 159L138 168L128 198L118 168L88 159L118 150Z', 'white') +
        sparks([128, 120], 120, 26, 'ember', 6),
    ),
  // 병과 돌과 기름
  'bonus.goods': () =>
    scene(
      ...RICH,
      halo([128, 130], 130, 'straw', 0.8) +
        solid(
          'M70 90H112V124Q142 142 140 184Q138 222 92 224Q46 222 44 184Q42 142 70 124Z',
          'resin',
          1,
        ) +
        form('M64 76H118V94H64ZM72 54H110V78H72Z', 'brass', 1) +
        solid('M150 150L190 128L232 154L226 206L180 226L146 200Z', 'slagGlass', 2) +
        solid('M128 40L166 30L190 60L170 108L138 104Z', 'salt', 1) +
        form('M86 210L128 192L166 210L150 240H100Z', 'coal', 2) +
        sparks([140, 110], 110, 14, 'straw', 4),
    ),
  // 벼린 만큼 오른다
  'bonus.xp': () =>
    scene(
      ...HELP,
      halo([128, 120], 130, 'straw') +
        burn('M128 16L212 106H166V146H90V106H44Z', 'straw') +
        form('M90 160H166V188H90Z', 'gold', 1) +
        form('M90 202H166V228H90Z', 'brass', 1) +
        sparks([128, 110], 118, 20, 'straw', 5),
    ),
  // ── 굴의 끝 ──
  'delve.mouth': () =>
    scene(
      ...HARD,
      floor(216) +
        form(
          'M20 236V96Q24 20 128 16Q232 20 236 96V236H190V110Q188 66 128 62Q68 66 66 110V236Z',
          'darkIron',
          2,
        ) +
        hole('M68 236V110Q70 66 128 64Q186 66 188 110V236Z') +
        halo([128, 196], 90, 'ember') +
        burn('M96 236L112 150H144L160 236Z', 'ember') +
        carve('M84 236V120Q88 82 128 80Q168 82 172 120V236', 5) +
        form('M108 0H148L140 52H116Z', 'brass', 2) +
        rivets('brass', 7, [42, 130], [42, 180], [214, 130], [214, 180], [70, 50], [186, 50]) +
        sparks([128, 180], 90, 18, 'ember', 9),
      [128, 190],
    ),
  'delve.chest': () => thing(move(chest(true), { scale: 0.94 })),
  'delve.haste': () =>
    thing(
      form('M66 14H190V38H66ZM66 218H190V242H66Z', 'brass', 2) +
        solid(
          'M78 38H178Q176 96 140 128Q176 160 178 218H78Q80 160 116 128Q80 96 78 38Z',
          'glass',
          1,
        ) +
        burn(
          'M94 74H162Q152 104 128 122Q104 104 94 74ZM90 210Q98 178 128 166Q158 178 166 210Z',
          'ember',
        ) +
        beam('M128 122V170', 4, 'ember'),
    ),
  // ── 들판의 사건 ──
  'event.siege': () =>
    scene(
      '#1f1a10',
      '#8d7240',
      halo([200, 60], 90, 'ember', 0.8) +
        floor(214) +
        form('M36 74Q100 36 176 74V130H36Z', 'linen', 2) +
        carve('M70 62V128M106 54V128M142 60V128', 4) +
        solid('M20 126H206V172H20Z', 'wood', 2, lit('M30 134H196', 5)) +
        cord('M206 158L250 190', 12, 'wood', 1) +
        [64, 164]
          .map(
            (x) =>
              form(`${circ(x, 188, 38)}${circ(x, 188, 26)}`, 'wood', 1) +
              cord(`M${x - 30} 188H${x + 30}M${x} 158V218`, 7, 'wood') +
              form(circ(x, 188, 9), 'iron', 1),
          )
          .join('') +
        flame(blaze([206, 84], 56, 76, 3, 2), 'ember') +
        form('M196 84L244 -4L254 8L216 96Z', 'darkIron', 1) +
        sparks([200, 60], 70, 16, 'ember', 5),
      [150, 90],
    ),
  'event.surge': () =>
    scene(
      ...HARD,
      floor(150) +
        halo([128, 180], 130, 'ember') +
        burn(
          'M-10 196L40 176L74 192L112 166L150 186L194 164L266 188V206L196 190L152 214L108 194L70 222L36 200L-10 216Z',
          'white',
        ) +
        foe(64, 122, 0.46) +
        foe(194, 118, 0.46) +
        foe(128, 128, 0.62) +
        form('M-10 216L36 200L70 222L108 194L152 214L196 190L266 206V266H-10Z', 'stone', 2) +
        chain([20, 40], [70, 70], 0, 8, 'iron') +
        sparks([128, 180], 120, 34, 'ember', 8),
      [128, 170],
    ),
}
