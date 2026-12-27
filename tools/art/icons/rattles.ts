// 방울 열둘. 계열은 윤곽으로 갈린다. 달굼은 아래가 벌어졌고, 담금은 추가 나왔고, 뜨임은 둘이 겹쳤다.
import { circ, dark, fold, rivets, soft, solid, stitch, wash } from '../itemBrush.ts'
import {
  beam,
  burn,
  carve,
  cord,
  form,
  halo,
  type Icons,
  move,
  type SkinId,
  sparks,
  thing,
} from '../paint.ts'

const loop = (x = 128, y = 28, r = 22) => form(circ(x, y, r) + circ(x, y, r * 0.5), 'iron', 1)

const FLARED = 'M100 46Q128 36 156 46Q172 64 174 108Q180 154 232 196H24Q76 154 82 108Q84 64 100 46Z'
/** 달굼: 치마가 넓게 벌어졌다 */
const flared = (skin: SkinId, rim: SkinId, inner = '') =>
  loop() +
  solid(
    FLARED,
    skin,
    2,
    dark('M172 80Q176 150 222 192', 22, 0.5, 8) +
      soft('M100 62Q94 120 62 172', 10, '#fff6e0', 0.5, 4) +
      inner,
  ) +
  form('M94 44Q128 32 162 44L166 60Q128 48 90 60Z', rim, 0) +
  form('M18 188Q128 214 238 188L242 208Q128 236 14 208Z', rim, 1)

const TALL = 'M94 42Q128 30 162 42Q188 58 192 96L196 170H60L64 96Q68 58 94 42Z'
/** 담금: 몸이 곧고 추가 길게 나왔다 */
const tall = (skin: SkinId, rim: SkinId, inner = '') =>
  loop(128, 26, 20) +
  solid(
    TALL,
    skin,
    2,
    dark('M186 70L190 166', 22, 0.5, 8) +
      soft('M92 58Q78 90 78 160', 10, '#f4fbff', 0.55, 4) +
      inner,
  ) +
  form('M52 158Q128 176 204 158L206 180Q128 198 50 180Z', rim, 1)
const clapper = (skin: SkinId, y = 214) =>
  cord(`M128 176V${y}`, 8, 'iron') + form(circ(128, y, 21), skin, 2)

const SMALL = 'M104 50Q128 40 152 50Q176 64 180 112Q184 146 206 172H50Q72 146 76 112Q80 64 104 50Z'
/** 뜨임: 작은 종 둘이 겹친다 */
const small = (skin: SkinId, rim: SkinId, inner = '') =>
  loop(128, 36, 18) +
  solid(
    SMALL,
    skin,
    2,
    dark('M178 84Q184 146 200 170', 20, 0.5, 7) +
      soft('M104 64Q92 110 74 158', 9, '#fff', 0.5, 4) +
      inner,
  ) +
  form('M44 164Q128 184 212 164L215 184Q128 206 41 184Z', rim, 1)

export const icons: Icons = {
  // 셋째 박자만 크게 박았다
  'rattle.downbeat': () =>
    thing(
      flared('copper', 'brass') +
        carve('M88 92Q128 104 168 92', 4) +
        rivets('iron', 9, [84, 156], [116, 162]) +
        halo([158, 150], 44, 'ember', 1) +
        form('M136 126L180 122L186 172L140 178Z', 'darkIron', 1) +
        burn('M146 134L172 132L176 162L148 168Z', 'white') +
        form(circ(128, 232, 18, 14), 'iron', 1),
    ),
  // 살창 안에서 불씨가 산다
  'rattle.emberIron': () =>
    thing(
      flared('darkIron', 'darkIron') +
        halo([128, 136], 84, 'ember', 1) +
        burn('M128 70Q156 100 158 134Q156 172 128 176Q100 172 98 134Q100 100 128 70Z', 'ember') +
        burn('M128 104Q144 126 142 146Q136 164 128 166Q120 164 114 146Q112 126 128 104Z', 'white') +
        cord(
          'M128 64V182M100 92Q92 140 78 180M156 92Q164 140 178 180M90 122Q128 134 166 122',
          7,
          'darkIron',
          1,
        ) +
        sparks([128, 90], 70, 9, 'ember', 4),
    ),
  // 울림이 고리가 되어 되돌아 나간다
  'rattle.counterRing': () =>
    thing(
      soft(`${circ(128, 150, 116, 44)}`, 11, '#7fe0c0', 0.5, 6) +
        move(flared('brass', 'copper'), { scale: 0.82, y: -12 }) +
        carve('M92 90Q128 100 164 90', 4) +
        cord('M20 146Q30 190 128 194Q226 190 236 146', 13, 'steel', 1) +
        beam('M14 164Q36 214 128 218Q220 214 242 164', 4, 'spirit') +
        beam('M44 210Q76 238 128 240Q180 238 212 210', 3, 'spirit') +
        form('M8 150L20 122L38 146ZM248 150L236 122L218 146Z', 'steel', 0),
    ),
  // 처음 친 자리에서 금빛 금이 번졌다
  'rattle.firstCry': () =>
    thing(
      clapper('gold') +
        tall('steel', 'gold') +
        halo([128, 104], 70, 'white', 0.6) +
        burn('M118 96L132 82L144 100L132 118Z', 'white') +
        beam(
          'M130 84L122 62L134 46M142 102L166 92L180 104M132 116L140 138L128 156M120 98L96 106L82 92',
          4,
          'ember',
        ) +
        beam('M38 176L18 190M44 202L28 226M218 176L238 190M212 202L228 226', 5, 'white'),
    ),
  'rattle.twiceQuench': () =>
    thing(
      clapper('steel') +
        tall(
          'blueSteel',
          'steel',
          wash('M50 30H210V98Q180 88 156 98T108 98T50 98Z', '#ff5a14', 0.75, 5),
        ) +
        beam('M64 98Q82 86 100 98T136 98T172 98T192 96', 4, 'white') +
        beam('M62 134Q80 122 98 134T134 134T170 134T194 132', 4, 'frost'),
    ),
  // 추 대신 사슬과 갈고리
  'rattle.farChain': () => {
    const link = (x: number, y: number, turn: number, n: number) =>
      move(form(circ(128, 128, 17, 25) + circ(128, 128, 7, 14), n % 2 ? 'steel' : 'iron', 1), {
        x: x - 128,
        y: y - 128,
        turn,
      })
    return thing(
      [
        [104, 176, -20],
        [124, 204, -62],
        [160, 214, 86],
        [194, 200, 52],
        [212, 166, 12],
      ]
        .map(([x, y, turn], n) => link(x, y, turn, n))
        .join('') +
        halo([204, 74], 48, 'frost', 0.7) +
        cord('M214 142L220 92Q222 42 184 42Q152 48 160 82', 19, 'blueSteel', 1) +
        form('M144 72L178 74L160 112Z', 'steel', 0) +
        form('M202 122H228V142H202Z', 'brass', 0) +
        move(
          tall('iron', 'brass', soft('M80 116H176', 8, '#0a0a0c', 0.7, 1)) +
            rivets('brass', 7, [96, 134], [128, 136], [160, 134]),
          { x: -46, y: -16, scale: 0.86, turn: 12 },
        ),
    )
  },
  // 불 위에 얼룩이 옮아간 두 종
  'rattle.spreadingTemper': () =>
    thing(
      move(
        small(
          'steel',
          'steel',
          wash('M150 40H220V190H150Z', '#8a54c8', 0.6, 14) +
            wash('M110 40H150V190H110Z', '#e0a43a', 0.5, 12),
        ),
        { x: 34, y: -18, scale: 0.78, turn: 12 },
      ) +
        move(
          small(
            'copper',
            'brass',
            wash('M60 40H110V190H40Z', '#ffb648', 0.4, 12) +
              wash('M130 40H220V190H130Z', '#5a3a9a', 0.65, 14),
          ),
          { x: -30, y: 28, scale: 0.86, turn: -8 },
        ) +
        halo([150, 118], 56, 'ember', 0.8) +
        beam('M126 146Q140 118 168 108T200 84', 4, 'ember') +
        sparks([160, 110], 54, 8, 'ember', 3),
    ),
  // 하나는 거꾸로 서서 물을 쏟는다
  'rattle.reverseQuench': () =>
    thing(
      move(
        move(small('darkIron', 'copper', wash('M60 150H200V190H60Z', '#ff5a14', 0.6, 7)), {
          x: -36,
          y: 44,
          scale: 0.82,
          turn: -5,
        }) +
          halo([104, 122], 64, 'frost', 0.7) +
          // 기운 통에서 쏟아져 어깨에 부서지는 물
          solid(
            'M120 40Q86 62 84 112Q50 114 38 148Q52 144 58 164Q72 146 84 166Q96 146 108 168Q120 148 134 160Q142 146 154 148Q146 118 124 112Q124 86 150 88Z',
            'water',
            2,
            soft('M114 62Q98 84 100 116M70 128Q92 118 114 124', 6, '#fff', 0.8, 2),
          ) +
          move(small('blueSteel', 'steel'), { x: 58, y: -56, scale: 0.8, turn: 62 }) +
          [
            [34, 116],
            [176, 160],
            [160, 186],
            [24, 176],
          ]
            .map(([x, y]) =>
              form(
                `M${x} ${y - 14}Q${x + 11} ${y + 4} ${x} ${y + 14}Q${x - 11} ${y + 4} ${x} ${y - 14}Z`,
                'water',
                0,
              ),
            )
            .join(''),
        { scale: 0.92, x: -6, y: 4 },
      ),
    ),
  // 겹친 종 아래 이 나간 뜨임돌
  'rattle.oldTemperStone': () =>
    thing(
      move(small('rust', 'darkIron'), { x: 32, y: -30, scale: 0.66, turn: 10 }) +
        move(small('iron', 'copper'), { x: -22, y: -26, scale: 0.72, turn: -5 }) +
        cord('M60 130V166M160 128V166', 7, 'leather') +
        solid(
          'M22 166L172 154L186 168L198 156L236 168L230 222L206 240L46 242L18 220Z',
          'stone',
          2,
          soft('M36 178L170 166', 8, '#fff', 0.35, 4) + dark('M24 218L206 236L230 220', 14, 0.5, 5),
        ) +
        carve('M62 188V218M98 186V218M134 184V218', 8) +
        beam('M62 188V218M98 186V218', 3, 'ember') +
        stitch('M170 200L210 196', '#caa26a'),
    ),
  // 끈으로 조인 주머니에서 재바람이 샌다
  'rattle.ashWindPouch': () =>
    thing(
      soft(
        'M150 96Q196 62 236 78M168 132Q214 110 246 132M168 166Q206 164 234 190',
        13,
        '#c9c2b8',
        0.75,
        4,
      ) +
        soft('M158 98Q196 72 226 82M176 134Q212 118 236 132', 4, '#fff', 0.7, 1) +
        solid(
          'M68 82Q46 28 76 40Q96 14 114 38Q138 12 148 42Q178 34 152 82Z',
          'hide',
          1,
          fold('M94 40Q98 60 100 80', 7) + fold('M128 40Q124 60 122 80', 7),
        ) +
        solid(
          'M72 84H148Q196 126 188 184Q176 236 110 236Q42 236 30 184Q24 126 72 84Z',
          'leather',
          2,
          fold('M86 96Q62 140 64 196', 11) +
            fold('M134 96Q158 140 154 196', 11) +
            dark('M44 206Q110 250 178 204', 20, 0.5, 8),
        ) +
        cord('M66 84Q110 98 154 84', 14, 'redLeather', 1) +
        cord('M136 92Q160 116 150 142', 7, 'redLeather') +
        rivets('brass', 10, [150, 148]) +
        solid(circ(106, 164, 30), 'darkIron', 1) +
        carve(circ(106, 164, 20), 3) +
        burn('M106 146Q120 162 114 178H98Q92 162 106 146Z', 'ember') +
        sparks([200, 110], 40, 8, 'ember', 6),
    ),
  // 솥 전에 박힌 귀와 고리. 뒤로 끓는 쇳물이 넘친다
  'rattle.boilingLug': () =>
    thing(
      halo([128, 60], 110, 'ember', 0.7) +
        burn(
          'M30 74Q34 44 62 50Q74 22 102 38Q128 14 152 38Q182 22 196 50Q224 46 226 74Z',
          'ember',
        ) +
        burn(`${circ(94, 34, 9)}${circ(166, 26, 7)}${circ(132, 18, 6)}`, 'white') +
        solid(
          'M14 66H242L230 128Q210 156 128 158Q46 156 26 128Z',
          'darkIron',
          2,
          wash('M20 60H240V84H20Z', '#ff6a1e', 0.5, 7),
        ) +
        form('M8 60H248L244 82H12Z', 'iron', 1) +
        burn(
          'M52 80Q60 84 66 80V112Q59 122 52 112ZM196 80Q204 84 210 80V98Q203 108 196 98Z',
          'ember',
        ) +
        form('M92 72H164L158 126H98Z', 'brass', 1) +
        rivets('iron', 6, [104, 86], [152, 86]) +
        form(circ(128, 172, 66, 68) + circ(128, 172, 38, 41), 'copper', 2) +
        form('M108 96H148V132Q128 144 108 132Z', 'brass', 1) +
        carve('M74 190Q88 224 118 232', 4),
    ),
  // 접힌 가죽 주름과 단 주둥이
  'rattle.bellowsLung': () => {
    const half = [0, 1, 2, 3]
      .map((n) =>
        solid(
          `M62 ${52 + n * 32}H194L222 ${68 + n * 32}L194 ${86 + n * 32}H62L34 ${68 + n * 32}Z`,
          n % 2 ? 'redLeather' : 'leather',
          1,
          dark(`M40 ${84 + n * 32}H216`, 9, 0.6, 3),
        ),
      )
      .join('')
    return thing(
      move(
        half +
          solid('M42 30H214L224 54H32Z', 'wood', 1) +
          form('M42 30H214L217 38H39Z', 'brass', 0) +
          loop(128, 20, 18) +
          solid('M32 176H224L212 200H44Z', 'wood', 1) +
          rivets('brass', 6, [60, 43], [98, 43], [158, 43], [196, 43], [64, 188], [192, 188]) +
          form('M100 196H156L146 232H110Z', 'brass', 1) +
          halo([128, 236], 44, 'ember', 1) +
          burn('M112 226H144L140 246H116Z', 'ember') +
          soft('M20 104Q4 116 18 130M236 104Q252 116 238 130', 5, '#d8f2ff', 0.8, 2),
        { turn: -12, scale: 0.94 },
      ),
    )
  },
}
