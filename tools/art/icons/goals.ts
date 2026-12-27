// 공적의 메달, 벼림빛, 기록판과 바닥 없는 거푸집의 덕(01·02의 목표 절). 메달은 벌의 문장과 같은 놋쇠 판이다.
import { circ, dark, hole, lit, rivets, solid } from '../itemBrush.ts'
import {
  beam,
  burn,
  carve,
  cord,
  flame,
  form,
  type HeatId,
  halo,
  type Icon,
  type Icons,
  move,
  scene,
  smoke,
  sparks,
  thing,
} from '../paint.ts'
import {
  anvil,
  arc,
  blaze,
  chain,
  crack,
  drop,
  floor,
  hammer,
  rays,
  ripple,
  streak,
} from './skills.ts'

const FIRE = ['#3a1207', '#c4521a'] as const
const COLD = ['#08283a', '#2f86a0'] as const
const STEEL = ['#1c242e', '#6d8094'] as const
const RICH = ['#241a0e', '#a07a34'] as const
const TEAL = ['#0f2c28', '#4f9a86'] as const

/** 여덟 모 놋쇠 메달. 가운데에 공적의 묶음을 새긴다 */
const OCT = 'M82 14H174L242 82V174L174 242H82L14 174V82Z'
const INNER = 'M92 40H164L216 92V164L164 216H92L40 164V92Z'
const medal = (body: string, id: HeatId = 'straw') =>
  thing(
    halo([128, 128], 126, id, 0.4) +
      form(OCT, 'brass', 2) +
      form(INNER, 'coal', 1) +
      carve('M87 27H169L229 87V169L169 229H87L27 169V87Z', 3) +
      rivets('gold', 6, [52, 52], [204, 52], [52, 204], [204, 204]) +
      body,
  )
const small = (body: string, scale = 0.6, y = 0) => move(body, { scale, y })

/** 벼림빛. 달군 날이 지나간 자리에 그 빛이 남는다 */
const swing =
  (id: HeatId, deep: string, bright: string): Icon =>
  () =>
    scene(
      deep,
      bright,
      burn(arc([100, 170], 128, 212, 388, 58), id) +
        burn(arc([100, 170], 100, 224, 376, 20), id) +
        sparks([150, 90], 110, 14, id, 5) +
        move(
          cord('M128 150V236', 15, 'darkLeather', 1) +
            form('M100 140H156V154H100Z', 'brass', 1) +
            burn('M112 140L108 44L128 8L148 44L144 140Z', id) +
            form('M120 140L119 52L128 30L137 52L136 140Z', 'steel', 0),
          { x: 34, y: 28, turn: 58, scale: 0.94 },
        ),
      [130, 110],
    )

const body = (x: number, y: number, scale: number) =>
  move(
    solid('M60 256Q58 150 100 126H156Q198 150 196 256Z', 'iron', 2) +
      form('M92 60Q128 26 164 60L158 132H98Z', 'darkIron', 2) +
      hole('M100 84H156V96H100Z') +
      burn('M100 85H156V95H100Z', 'ember'),
    { x: x - 128, y: y - 128, scale },
  )
const chip = (x: number, y: number, turn: number, scale = 0.4) =>
  move(form('M128 60L160 128L128 196L96 128Z', 'steel', 1), {
    ...{ x: x - 128, y: y - 128, turn, scale },
  })
const boot = (x: number, y: number, scale: number) =>
  move(
    solid(
      'M92 36H158L154 138Q196 150 216 178V206H84L90 138Z',
      'leather',
      2,
      dark('M150 60V140', 9),
    ) +
      form('M80 198H222V218H80Z', 'darkIron', 1) +
      carve('M92 66H154M92 96H152', 5),
    { x: x - 128, y: y - 128, scale },
  )

export const icons: Icons = {
  // ── 공적의 묶음 ──
  'goal.fight': () =>
    medal(
      small(move(hammer(), { turn: 42 }), 0.66) +
        small(
          move(
            form('M118 10L128 -8L138 10V170H118Z', 'steel', 1) +
              form('M96 168H160V182H96Z', 'brass', 1) +
              cord('M128 184V232', 14, 'darkLeather'),
            { turn: -42 },
          ),
          0.66,
        ),
    ),
  'goal.job': () =>
    medal(small(anvil('steel'), 0.62, 8) + burn(rays([128, 82], 10, 40, 7, 5, 2), 'ember')),
  'goal.gear': () =>
    medal(
      solid('M80 76L128 62L176 76V130Q168 176 128 198Q88 176 80 130Z', 'steel', 2) +
        carve('M128 72V188M86 122H170', 4) +
        form(circ(128, 122, 16), 'gold', 1),
    ),
  'goal.delve': () =>
    medal(
      form('M72 190V126Q78 70 128 68Q178 70 184 126V190Z', 'stone', 2) +
        hole('M94 190V130Q100 92 128 90Q156 92 162 130V190Z') +
        halo([128, 168], 56, 'ember') +
        burn(blaze([128, 186], 46, 60, 3, 4), 'ember'),
      'ember',
    ),
  'goal.event': () =>
    medal(
      flame(blaze([128, 192], 104, 122, 4, 3), 'ember') +
        form('M120 62L136 62L142 150H114Z', 'brass', 1) +
        form(circ(128, 174, 13), 'brass', 1),
      'ember',
    ),
  'goal.echo': () =>
    medal(
      burn(arc([128, 128], 74, 150, 210, 8) + arc([128, 128], 74, -30, 30, 8), 'spirit') +
        form(
          'M112 72A16 16 0 1 1 144 72Q162 90 164 140L178 172H78L92 140Q94 90 112 72Z',
          'brass',
          2,
        ) +
        form(circ(128, 184, 12), 'iron', 1),
      'spirit',
    ),
  'goal.land': () =>
    medal(
      form('M46 186L92 96L118 132L150 70L210 186Z', 'stone', 2) +
        form('M150 70L172 114L156 124L144 108L132 104Z', 'salt', 0) +
        beam('M64 190Q104 168 126 188T196 178', 6, 'straw'),
    ),
  'goal.quest': () =>
    medal(
      solid('M80 66H176V192L152 184L128 196L104 184L80 192Z', 'linen', 1) +
        carve('M98 96H158M98 118H158M98 140H136', 5) +
        form(circ(156, 160, 18), 'madder', 1),
    ),
  'goal.street': () =>
    medal(
      form('M118 200V92H138V200ZM98 196H158V210H98Z', 'darkIron', 1) +
        form('M96 92L128 56L160 92Z', 'brass', 1) +
        burn(circ(128, 116, 18, 22), 'straw') +
        cord('M106 92V140H150V92', 6, 'iron'),
    ),
  // 아직 가려진 공적. 닫힌 덮개
  'goal.hidden': () =>
    thing(
      form(OCT, 'darkIron', 2) +
        form(INNER, 'coal', 1) +
        form('M96 116V92A32 32 0 0 1 160 92V116H144V94A16 16 0 0 0 112 94V116Z', 'iron', 1) +
        form('M80 114H176V192H80Z', 'iron', 2) +
        hole(`${circ(128, 146, 9)}M124 148H132V172H124Z`),
    ),
  // 칭호. 가슴에 다는 쇠 띠
  'goal.title': () =>
    thing(
      form('M20 92L64 70V182L20 204L40 148ZM236 92L192 70V182L236 204L216 148Z', 'madder', 1) +
        solid('M48 74H208V178H48Z', 'brass', 2, lit('M56 82H200', 6)) +
        carve('M62 88H194V164H62Z', 4) +
        form(
          'M128 96L138 118L162 120L144 136L150 160L128 148L106 160L112 136L94 120L118 118Z',
          'gold',
          1,
        ),
    ),
  // 기록판. 새긴 돌판과 모래시계
  'goal.record': () =>
    thing(
      solid('M34 40L128 22L222 40V226H34Z', 'stone', 2, dark('M212 60V216', 14, 0.5)) +
        carve('M58 82H142M58 114H126M58 146H142M58 178H118', 7) +
        form('M152 92H208V104H152ZM152 188H208V200H152Z', 'brass', 1) +
        form(
          'M158 104H202Q200 132 184 146Q200 160 202 188H158Q160 160 176 146Q160 132 158 104Z',
          'glass',
          1,
        ) +
        burn('M166 186Q170 168 180 164Q190 168 194 186Z', 'straw'),
    ),
  // ── 벼림빛 ──
  'glow.none': swing('ember', '#2a120a', '#8f3f18'),
  'glow.verdigris': swing('verdigris', '#0b2420', '#3f7d70'),
  'glow.moonSilver': swing('moonSilver', '#171c28', '#66738e'),
  'glow.ink': swing('ink', '#0e0a14', '#463a5c'),
  'glow.strawfire': swing('strawfire', '#231a08', '#8d7430'),
  'glow.moss': swing('moss', '#141c0c', '#566b34'),
  'glow.frost': swing('paleFrost', '#0b1c2a', '#3f7896'),
  'glow.bone': swing('bone', '#1e1a14', '#857a64'),
  'glow.duskIron': swing('dusk', '#231019', '#7d4458'),

  // ── 바닥 없는 거푸집 ──
  'endless.gate': () =>
    scene(
      ...FIRE,
      form('M-10 -10H266V266H-10Z', 'stone', 2) +
        [112, 90, 69, 49, 30]
          .map((r, i) =>
            i % 2
              ? form(`${circ(128, 128, r)}${circ(128, 128, r - 12)}`, 'darkIron', 1)
              : hole(circ(128, 128, r), i === 0 ? '#1a0c07' : '#0b0504'),
          )
          .join('') +
        halo([128, 128], 74, 'ember') +
        burn(circ(128, 128, 17), 'white') +
        cord('M128 6V40M250 128H216M128 250V216M6 128H40', 18, 'brass', 1) +
        sparks([128, 128], 84, 18, 'ember', 4),
      [128, 128],
    ),
  'blessing.groundSplit': () =>
    scene(
      ...FIRE,
      floor(120) +
        burn(
          crack([64, 130], 24, 210, 46, 3) +
            crack([120, 160], 70, 100, 22, 5) +
            crack([128, 156], -8, 130, 20, 8),
          'ember',
        ) +
        move(hammer(true), { x: -52, y: -56, turn: -34, scale: 0.7 }) +
        sparks([90, 126], 90, 16, 'ember', 3),
      [90, 130],
    ),
  'blessing.corpseBlast': () =>
    scene(
      ...FIRE,
      halo([128, 134], 130, 'ember') +
        burn(rays([128, 138], 40, 126, 13, 12, 5), 'ember') +
        body(128, 156, 0.62) +
        burn(
          crack([128, 150], -60, 70, 14, 3) +
            crack([124, 156], 60, 80, 14, 6) +
            crack([122, 152], 170, 60, 12, 9),
          'white',
        ),
      [128, 136],
    ),
  'blessing.leapingSpark': () =>
    scene(
      ...STEEL,
      beam('M28 196Q52 72 104 150Q132 44 170 130Q192 66 228 86', 9, 'ember') +
        burn(circ(104, 152, 14) + circ(170, 132, 16) + circ(228, 86, 20), 'white') +
        sparks([228, 86], 60, 14, 'ember', 2) +
        sparks([170, 132], 48, 10, 'ember', 7),
      [170, 120],
    ),
  'blessing.hotStep': () =>
    scene(
      ...FIRE,
      floor(190) +
        ripple([84, 200], 70, 8, 'ember') +
        burn(blaze([84, 206], 100, 96, 4, 6), 'ember') +
        boot(162, 118, 0.72) +
        beam('M50 88H96M36 118H88M54 148H94', 5, 'straw'),
      [90, 170],
    ),
  'blessing.wideQuench': () =>
    scene(
      ...COLD,
      ripple([128, 160], 120, 12, 'frost') +
        ripple([128, 160], 84, 10, 'frost') +
        ripple([128, 160], 48, 8, 'white') +
        form(drop([128, 118], 34), 'water', 1) +
        sparks([128, 130], 116, 18, 'frost', 4),
      [128, 140],
    ),
  'blessing.skillEcho': () =>
    scene(
      ...TEAL,
      burn(
        [44, 74, 104]
          .map((r) => arc([128, 128], r, 120, 240, 10) + arc([128, 128], r, -60, 60, 10))
          .join(''),
        'spirit',
      ) +
        form(
          'M108 84A20 20 0 1 1 148 84Q156 104 158 144L172 170H84L98 144Q100 104 108 84Z',
          'brass',
          2,
        ) +
        form(circ(128, 182, 13), 'darkIron', 1),
      [128, 128],
    ),
  'blessing.orbitShards': () =>
    scene(
      ...STEEL,
      burn(
        arc([128, 134], 96, 190, 350, 10, 0.5) + arc([128, 134], 96, 10, 170, 14, 0.5),
        'frost',
      ) +
        body(128, 146, 0.46) +
        chip(34, 128, 20) +
        chip(222, 140, -30) +
        chip(100, 184, 70, 0.46) +
        chip(168, 88, -70, 0.34),
      [128, 130],
    ),
  'blessing.thornPlate': () =>
    scene(
      ...STEEL,
      form(rays([128, 132], 60, 126, 12, 13, 2), 'steel', 1) +
        solid('M74 70L128 52L182 70V136Q172 186 128 212Q84 186 74 136Z', 'iron', 2) +
        carve('M128 62V202M80 124H176', 4) +
        burn(circ(128, 124, 16), 'ember'),
      [128, 130],
    ),
  'blessing.dodgeStorm': () =>
    scene(
      ...STEEL,
      smoke('M-10 40Q60 0 130 34T270 30V84Q200 104 130 84T-10 92Z', '#4a5361', 0.95) +
        burn(
          streak([90, 60], [62, 146], 12) +
            streak([146, 56], [124, 178], 14) +
            streak([204, 60], [186, 140], 12) +
            streak([232, 80], [222, 200], 9),
          'ember',
        ) +
        ripple([124, 214], 82, 7, 'ember') +
        sparks([124, 192], 80, 18, 'ember', 8),
      [128, 150],
    ),
  'blessing.ironRain': () =>
    scene(
      ...STEEL,
      floor(216) +
        [
          [48, 96, 0.44],
          [108, 60, 0.52],
          [170, 104, 0.5],
          [222, 52, 0.4],
          [80, 168, 0.4],
          [204, 176, 0.42],
        ]
          .map(([x, y, s]) =>
            move(
              beam('M128 -40V40', 5, 'ember') +
                form('M128 236L104 100L116 40H140L152 100Z', 'steel', 1),
              { x: x - 128, y: y - 128, scale: s, turn: 12 },
            ),
          )
          .join(''),
      [128, 90],
    ),
  'blessing.finalBlow': () =>
    scene(
      ...FIRE,
      body(150, 176, 0.62) +
        burn(rays([146, 118], 16, 90, 10, 9, 3), 'white') +
        move(hammer(true), { x: -34, y: -40, turn: 60, scale: 0.84 }),
      [146, 110],
    ),
  'blessing.coldBreath': () =>
    scene(
      ...COLD,
      burn(
        arc([30, 128], 90, -38, 38, 18) +
          arc([30, 128], 140, -34, 34, 22) +
          arc([30, 128], 190, -30, 30, 26),
        'frost',
      ) +
        form('M10 96L62 110V146L10 160Z', 'blueSteel', 1) +
        ['M206 78V178M163 103L249 153M163 153L249 103'].map((d) => beam(d, 7, 'white')).join('') +
        sparks([190, 128], 80, 14, 'frost', 2),
      [120, 128],
    ),
  'blessing.splitEdge': () =>
    scene(
      ...STEEL,
      burn(streak([30, 220], [176, 66], 20), 'white') +
        burn(streak([110, 150], [236, 150], 14) + streak([110, 140], [120, 20], 14), 'violet') +
        move(form('M52 128L90 104H190L236 128L190 152H90Z', 'steel', 1) + carve('M96 128H212', 4), {
          turn: -46,
          x: -22,
          y: 22,
          scale: 0.86,
        }),
      [140, 110],
    ),
  'blessing.boilingFlask': () =>
    scene(
      ...COLD,
      ripple([128, 208], 112, 10, 'ember') +
        smoke('M30 90Q70 20 128 60T236 80Q230 140 128 120T30 90Z', '#cfe6ee', 0.5) +
        form(
          'M108 44H148V80Q194 100 190 152Q184 200 128 202Q72 200 66 152Q62 100 108 80Z',
          'glass',
          1,
        ) +
        form('M72 140Q128 156 184 140Q184 194 128 196Q72 194 72 140Z', 'water', 1) +
        burn(
          circ(104, 164, 8) + circ(140, 176, 10) + circ(150, 154, 6) + circ(120, 150, 6),
          'white',
        ) +
        form('M102 32H154V52H102Z', 'wood', 1),
      [128, 150],
    ),
  'blessing.lastCoal': () =>
    scene(
      '#0b0a0c',
      '#45322a',
      floor(196) +
        halo([128, 158], 100, 'ember') +
        solid('M66 176Q74 124 118 112Q170 104 192 160Q196 204 130 212Q72 208 66 176Z', 'coal', 2) +
        burn(
          crack([96, 150], 20, 90, 15, 4) +
            crack([132, 154], 80, 46, 12, 7) +
            crack([128, 150], -50, 44, 11, 2),
          'ember',
        ) +
        flame(blaze([132, 118], 46, 76, 3, 5), 'ember'),
      [128, 150],
    ),
  'blessing.heavyHand': () =>
    scene(
      ...RICH,
      move(hammer(), { turn: 26, scale: 0.94, x: 8 }) +
        beam('M40 214V120M18 148L40 118L62 148', 11, 'straw'),
      [128, 110],
    ),
  'blessing.thickHide': () =>
    scene(
      ...RICH,
      solid(
        'M56 64Q92 76 128 48Q164 76 200 64Q206 158 128 222Q50 158 56 64Z',
        'leather',
        2,
        dark('M186 80Q186 156 132 206', 14, 0.5),
      ) +
        solid('M84 92Q108 98 128 82Q148 98 172 92Q172 148 128 184Q84 148 84 92Z', 'iron', 2) +
        rivets('brass', 7, [72, 82], [184, 82], [128, 204]),
      [128, 120],
    ),
  'blessing.warmBlood': () =>
    scene(
      ...RICH,
      halo([128, 150], 112, 'ember') +
        form(drop([128, 150], 62), 'madder', 2) +
        burn(blaze([128, 200], 60, 76, 3, 3), 'ember') +
        lit('M92 120Q80 150 92 178', 7, 0.8),
      [128, 140],
    ),
  'blessing.quickHands': () =>
    scene(
      ...RICH,
      solid(
        'M92 214L84 132Q78 84 98 82L108 122L104 62Q108 46 122 60L128 116L132 52Q144 40 152 58L150 118L166 72Q180 66 182 84L172 144L192 122Q210 120 204 138L170 214Z',
        'leather',
        2,
      ) +
        form('M88 196H176V222H88Z', 'brass', 1) +
        beam('M22 96H62M14 128H58M24 160H64', 6, 'straw'),
      [128, 130],
    ),
  'blessing.lightFeet': () =>
    scene(
      ...RICH,
      boot(142, 124, 0.86) +
        form('M96 88Q40 72 18 34Q34 84 26 92Q40 104 34 114Q60 128 98 122Z', 'salt', 1) +
        beam('M20 172H72M10 200H66', 6, 'straw'),
      [140, 130],
    ),
  'blessing.sharpEye': () =>
    scene(
      ...RICH,
      form(`${circ(128, 128, 84)}${circ(128, 128, 66)}`, 'brass', 1) +
        form(
          'M122 20H134V76H122ZM122 180H134V236H122ZM20 122H76V134H20ZM180 122H236V134H180Z',
          'steel',
          1,
        ) +
        burn(rays([128, 128], 8, 44, 8, 7, 1), 'white') +
        chain([128, 236], [128, 262], 1, 6),
      [128, 128],
    ),
}
