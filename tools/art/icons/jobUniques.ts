// 직업의 이름쇠 20과 함께 쓰는 이름쇠 4. uniques.ts와 같은 방식으로, 효과가 한눈에 읽히게 하나씩 따로 그렸다.
import {
  circ,
  dark,
  fold,
  hole,
  lit,
  rivets,
  scratch,
  soft,
  solid,
  stitch,
  twice,
  wash,
} from '../itemBrush.ts'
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
  type SkinId,
  smoke,
  sparks,
  thing,
} from '../paint.ts'
import { haft } from './heads.ts'
import { blade, lance, weight } from './jobWeapons.ts'
import { arc, chain, crack } from './skills.ts'

/** 옆에서 본 신 한 짝. 코는 오른쪽이다 */
const boot = (cloth: SkinId, sole: SkinId, trim: SkinId, inner = '') =>
  solid(
    'M84 24Q116 38 154 20L150 100Q154 126 184 140Q226 156 232 196H70Q70 172 82 146Q92 116 84 24Z',
    cloth,
    2,
    fold('M96 116Q122 130 150 112', 9, 0.6) +
      fold('M88 138Q122 150 158 128', 9, 0.6) +
      dark('M148 26Q146 100 156 128Q184 150 226 184', 15, 0.45, 7) +
      lit('M98 36Q102 80 96 122', 6, 0.35, 3) +
      inner,
  ) +
  form('M66 192H236Q240 214 230 226H76Q62 216 66 192Z', sole, 1) +
  form('M80 18Q116 34 158 13L157 32Q116 50 82 36Z', trim, 0)

/** 주먹 쥔 장갑. 손목은 아래다 */
const fist = (cloth: SkinId, plate: SkinId, trim: SkinId) =>
  solid(
    'M66 158Q128 176 190 158L206 236Q128 262 50 236Z',
    plate,
    1,
    dark('M54 232Q128 256 202 232', 16, 0.5, 5) + lit('M78 172L68 226', 6, 0.4),
  ) +
  form('M62 150Q128 170 194 150L197 170Q128 190 59 170Z', trim, 0) +
  form('M50 222Q128 248 206 222L210 242Q128 268 46 242Z', trim, 0) +
  solid('M64 74Q128 58 192 74L194 152Q128 172 62 152Z', cloth, 2) +
  [78, 112, 146, 180]
    .map((x, n) => {
      const y = [44, 34, 34, 44][n]
      return solid(
        `M${x - 18} ${y + 14}Q${x} ${y - 10} ${x + 18} ${y + 14}V${y + 56}Q${x} ${y + 72} ${x - 18} ${y + 56}Z`,
        cloth,
        1,
        dark(`M${x + 14} ${y + 10}V${y + 60}`, 7, 0.45, 3),
      )
    })
    .join('')

/** 도장의 몸통. 손잡이는 부르는 쪽이 얹는다 */
const stamp = (skin: SkinId, trim: SkinId, face: SkinId = 'darkIron') =>
  solid(
    'M96 116H160L176 146Q214 162 216 190Q210 230 128 230Q46 230 40 190Q42 162 80 146Z',
    skin,
    2,
    dark('M56 174Q128 200 200 174', 13, 0.5, 6),
  ) +
  form('M90 106H166L172 126H84Z', trim, 1) +
  form(circ(128, 196, 88, 39), trim, 1) +
  solid(circ(128, 196, 72, 29), face, 0, dark('M58 184Q128 156 198 184', 14, 0.6, 5))

/** 두른 띠. 가운데가 처진다 */
const strapFront = 'M12 82Q128 154 244 82L242 126Q128 200 14 126Z'
const girdle = (skin: SkinId, thread = '#e3c08c') =>
  form('M14 84Q128 20 242 84L228 100Q128 48 28 100Z', 'darkLeather', 0) +
  solid(
    strapFront,
    skin,
    1,
    dark('M14 124Q128 196 242 124', 16, 0.55, 5) + lit('M20 92Q128 162 236 92', 5, 0.4),
  ) +
  stitch('M18 94Q128 166 238 94M18 116Q128 188 238 116', thread, 2.6)

const APRON =
  'M88 50Q128 66 168 50L176 90Q182 110 212 118Q208 168 220 218L190 230L160 222L128 238L96 222L66 230L36 218Q48 168 44 118Q74 110 80 90Z'
const apron = (cloth: SkinId, strap: SkinId, inner = '') =>
  cord('M92 58Q80 12 128 12Q176 12 164 58', 10, strap) +
  solid(
    APRON,
    cloth,
    1,
    fold('M86 146Q76 194 82 226', 11, 0.7) +
      fold('M172 146Q184 190 174 226', 11, 0.7) +
      lit('M94 62Q128 76 162 62', 5, 0.4) +
      inner,
  )

const HOOD =
  'M128 14Q186 20 194 84Q198 122 188 148Q214 168 228 220L200 234L164 240L128 234L92 240L56 234L28 220Q42 168 68 148Q58 122 62 84Q70 20 128 14Z'
const MOUTH = 'M128 62Q166 66 168 110Q166 146 128 180Q90 146 88 110Q90 66 128 62Z'
const hood = (cloth: SkinId, edge: SkinId, inside = '#050507') =>
  solid(
    HOOD,
    cloth,
    2,
    fold('M72 154Q58 192 58 232', 11) +
      fold('M184 154Q198 192 198 232', 11) +
      fold('M104 184Q98 214 102 240', 9) +
      fold('M152 184Q158 214 154 240', 9) +
      dark('M190 86Q198 130 182 160', 18, 0.45, 7) +
      lit('M78 74Q92 36 122 26', 8, 0.35, 4),
  ) +
  hole(MOUTH, inside) +
  cord(MOUTH, 11, edge, 1)

const drawn: Icons = {
  // ── 담금장이 ──
  // 낯에 구덩이가 파인 메와 둘레에 떨어진 세 자국
  'unique.craterHead': () =>
    thing(
      halo([128, 206], 116, 'ember', 0.55) +
        burn(
          crack([128, 212], 12, 116, 12, 3) +
            crack([128, 212], 168, 116, 12, 7) +
            crack([128, 212], 90, 40, 10, 5),
          'ember',
        ) +
        [
          [44, 196, 34],
          [212, 196, 34],
          [128, 230, 36],
        ]
          .map(
            ([x, y, r]) =>
              form(circ(x, y, r, r * 0.42), 'stone', 1) +
              hole(circ(x, y, r * 0.66, r * 0.25), '#150804') +
              burn(circ(x, y + 2, r * 0.42, r * 0.14), 'ember'),
          )
          .join('') +
        move(
          haft(
            { wood: 'wood', strap: 'redLeather', trim: 'copper' },
            { top: 104, end: 236, width: 21 },
          ) +
            solid(
              'M62 42L92 30H164L194 42V108L164 120H92L62 108Z',
              'stone',
              2,
              dark('M62 104L92 116H164L194 104', 20, 0.55, 7) + lit('M70 48L94 38H160', 6, 0.5),
            ) +
            form('M66 28L40 22Q28 50 28 75Q28 100 40 128L66 122Z', 'iron', 2) +
            form('M190 28L216 22Q228 50 228 75Q228 100 216 128L190 122Z', 'iron', 2) +
            form('M108 24H148V126H108Z', 'copper', 1) +
            rivets('brass', 6, [128, 42], [128, 108]) +
            hole(circ(37, 75, 10, 28), '#140805') +
            burn(circ(37, 75, 5, 18), 'ember') +
            carve('M76 62l14 10l-8 12M178 66l-12 10l10 12', 3.5),
          { turn: 208, x: 0, y: -22, scale: 0.84 },
        ) +
        sparks([128, 190], 100, 12, 'ember', 4),
    ),
  // 양 볼의 구리 주둥이에서 김이 새어 고리로 남는다
  'unique.lingeringSteam': () =>
    thing(
      smoke(circ(30, 92, 34, 26) + circ(226, 92, 34, 26), '#dff6ff', 0.75) +
        smoke(circ(24, 52, 24, 22) + circ(232, 52, 24, 22), '#ffffff', 0.7) +
        move(
          hood('blueLeather', 'copper', '#0a1a24') +
            halo([128, 138], 44, 'frost', 0.8) +
            smoke('M100 150Q112 100 128 116Q144 96 156 150L128 176Z', '#d8f6ff', 0.75) +
            solid('M84 62Q128 34 172 62L176 84Q128 58 80 84Z', 'copper', 1) +
            rivets('brass', 5, [94, 68], [128, 56], [162, 68]) +
            twice(
              () =>
                form('M74 104L46 88L34 92V124L48 126L76 128Z', 'copper', 1) +
                form('M40 84H28V132H40Z', 'brass', 0),
            ),
          { y: -8, scale: 0.92 },
        ) +
        beam(circ(128, 218, 108, 20), 6, 'frost') +
        smoke('M18 222Q60 196 128 214T240 218Q200 246 128 244T18 222Z', '#e9fbff', 0.75) +
        beam('M22 222Q60 238 128 238T234 222', 4, 'frost'),
    ),
  // 물이 방울져 떨어지는 장갑과 이어진 세 물방울
  'unique.chainQuench': () => {
    const bead = (x: number, y: number, s: number) =>
      halo([x, y], 30 * s, 'frost', 0.9) +
      form(
        `M${x} ${y - 24 * s}Q${x + 20 * s} ${y} ${x + 15 * s} ${y + 12 * s}Q${x} ${y + 26 * s} ${x - 15 * s} ${y + 12 * s}Q${x - 20 * s} ${y} ${x} ${y - 24 * s}Z`,
        'water',
        1,
      )
    return thing(
      move(
        fist('blueLeather', 'steel', 'brass') +
          solid('M76 96Q128 84 180 96L176 140Q128 154 80 140Z', 'steel', 1) +
          beam('M92 126Q104 108 116 120T140 120T164 112', 5, 'frost') +
          carve('M84 200Q106 186 128 200T172 200', 4),
        { x: -32, y: 20, scale: 0.82, turn: -10 },
      ) +
        chain([150, 60], [196, 34], 2, 8, 'steel') +
        chain([206, 62], [214, 122], 3, 8, 'steel') +
        chain([210, 150], [196, 200], 3, 8, 'steel') +
        bead(204, 38, 1.2) +
        bead(220, 136, 1) +
        bead(190, 216, 0.85) +
        sparks([204, 110], 60, 8, 'frost', 3),
    )
  },
  // 가슴의 화덕 문이 꺼지지 않는다
  'unique.endlessForge': () =>
    thing(
      halo([128, 150], 120, 'ember', 0.6) +
        apron('redLeather', 'darkLeather', wash('M40 240Q128 140 216 240Z', '#ff7a1e', 0.35, 14)) +
        form('M44 116Q128 144 212 116L214 138Q128 168 42 138Z', 'darkLeather', 1) +
        solid('M94 62Q128 76 162 62L168 104Q128 122 88 104Z', 'copper', 1) +
        rivets('brass', 5, [102, 76], [154, 76], [100, 98], [156, 98]) +
        solid('M74 224V164Q78 122 128 120Q178 122 182 164V224Z', 'iron', 2) +
        hole('M92 212V168Q96 140 128 138Q160 140 164 168V212Z', '#1a0602') +
        halo([128, 184], 60, 'ember') +
        flame(
          'M94 212Q88 180 108 164Q110 182 120 180Q112 154 134 138Q134 164 148 170Q150 160 146 152Q172 180 162 212Z',
          'ember',
        ) +
        flame(
          'M110 212Q108 190 122 184Q124 170 132 162Q134 184 146 190Q150 202 146 212Z',
          'white',
        ) +
        cord('M96 208H160M110 208V176M128 208V168M146 208V176', 5, 'darkIron') +
        rivets('brass', 6, [84, 214], [172, 214], [90, 156], [166, 156]) +
        sparks([128, 116], 84, 12, 'ember', 7),
    ),
  // 손잡이가 모루인 도장. 찍은 앞으로 충격이 뻗는다
  'unique.anvilSeal': () =>
    thing(
      move(
        stamp('iron', 'brass') +
          solid('M110 70H146L152 112H104Z', 'iron', 1) +
          solid(
            'M34 26H202L222 20V52L176 60Q160 66 158 82H98Q96 66 80 62Q46 58 34 26Z',
            'steel',
            2,
            dark('M46 50Q90 64 98 80H158Q164 62 214 50', 14, 0.55, 5) + lit('M46 32H200', 6, 0.8),
          ) +
          hole('M176 24H188V32H176Z') +
          beam('M128 178V214M96 188L128 178L160 188M104 208H152', 5, 'ember') +
          rivets('gold', 5, [50, 196], [206, 196]),
        { turn: -14, x: -6, y: -6, scale: 0.88 },
      ) +
        burn(arc([98, 190], 104, -22, 34, 13), 'ember') +
        burn(arc([98, 190], 130, -16, 28, 9), 'ember') +
        burn(arc([98, 190], 82, -20, 34, 6), 'white'),
    ),

  // ── 풀무잡이 ──
  // 주둥이가 셋으로 갈라진 불대
  'unique.threeMouths': () =>
    thing(
      move(
        lance('pick', { main: 'steel', trim: 'copper', strap: 'redLeather', wood: 'wood' }, null) +
          [-1, 1]
            .map(
              (side) =>
                cord(`M128 122Q${128 + side * 10} 92 ${128 + side * 58} 64`, 17, 'steel', 1) +
                move(
                  form('M112 66L104 28H152L144 66Z', 'copper', 1) +
                    form('M112 62H144V72H112Z', 'brass', 0),
                  { x: side * 13, y: -21, turn: side * 46 },
                ),
            )
            .join('') +
          form('M100 110H156L148 140H108Z', 'copper', 2) +
          rivets('brass', 6, [128, 124]) +
          halo([128, 0], 60, 'ember') +
          flame('M108 6Q112 -30 128 -44Q144 -30 148 6Z', 'ember') +
          burn('M114 6Q120 -14 128 -24Q136 -14 142 6Z', 'white') +
          [-1, 1]
            .map((side) =>
              move(
                halo([128, 24], 48, 'ember') +
                  flame('M110 30Q112 0 128 -14Q144 0 146 30Z', 'ember') +
                  burn('M117 30Q121 12 128 4Q135 12 139 30Z', 'white'),
                { x: side * 13, y: -21, turn: side * 46 },
              ),
            )
            .join(''),
        { turn: 32, x: -18, y: 22, scale: 0.8 },
      ),
    ),
  // 네 조각으로 갈라지는 숯을 문 주머니
  'unique.splitCoal': () =>
    thing(
      move(girdle('darkLeather'), { y: 44, scale: 0.98 }) +
        halo([128, 78], 94, 'ember', 0.9) +
        solid(
          'M74 122Q128 108 182 122Q206 176 184 224Q128 250 72 224Q50 176 74 122Z',
          'redLeather',
          2,
          dark('M70 218Q128 246 186 218', 18, 0.55, 6) +
            fold('M96 134Q86 170 92 214', 9, 0.6) +
            fold('M162 134Q172 170 162 214', 9, 0.6),
        ) +
        hole('M78 120Q128 98 178 120Q128 146 78 120Z', '#1c0702') +
        cord('M78 122Q128 98 178 122Q128 146 78 122Z', 9, 'hide', 1) +
        solid('M108 166H148V206H108ZM118 176V196H138V176Z', 'brass', 0) +
        // 갈라진 덩이 넷
        [
          [96, 74, -24],
          [160, 74, 24],
          [104, 32, -50],
          [152, 32, 50],
        ]
          .map(([x, y, turn], n) =>
            move(
              solid(
                'M102 112L126 100L152 110L158 138L138 156L108 150Z',
                'coal',
                2,
                wash('M100 156H160V130H100Z', '#ff6a1a', 0.55, 7),
              ) + beam('M112 116L128 130L122 150M128 130L150 126', 3.5, 'ember'),
              { x: x - 128, y: y - 128, turn, scale: n < 2 ? 0.86 : 0.66 },
            ),
          )
          .join('') +
        burn('M128 16L133 48L148 56L133 64L128 100L123 64L108 56L123 48Z', 'white') +
        sparks([128, 60], 92, 14, 'ember', 12),
    ),
  // 앞세운 불담을 밀고 가는 신
  'unique.walkingWall': () =>
    thing(
      move(
        boot('hide', 'darkIron', 'copper') +
          cord('M94 72L154 62M88 122L160 110', 11, 'darkLeather') +
          rivets('copper', 7, [126, 67], [128, 116]) +
          solid('M188 142Q228 158 234 194H180Q176 162 188 142Z', 'copper', 1) +
          beam('M78 210H224', 4, 'ember'),
        { x: -42, y: 14, scale: 0.8 },
      ) +
        halo([206, 130], 100, 'ember', 0.8) +
        flame(
          'M168 234Q158 190 174 150Q180 172 190 164Q180 100 210 36Q212 92 226 108Q234 96 232 80Q258 150 246 234Z',
          'ember',
        ) +
        flame(
          'M184 234Q180 190 194 172Q196 130 212 104Q214 150 228 160Q240 196 234 234Z',
          'white',
        ) +
        beam('M10 86H44M4 118H34M16 150H40', 5, 'ember') +
        sparks([200, 90], 70, 12, 'ember', 6),
    ),
  // 챙을 타고 불비가 따라 내린다
  'unique.rainFollower': () => {
    const falls = [
      [30, 60, 1],
      [66, 20, 0.8],
      [196, 18, 0.9],
      [232, 70, 1],
      [18, 140, 0.8],
      [240, 150, 0.8],
    ] as const
    return thing(
      halo([128, 60], 120, 'ember', 0.5) +
        move(
          hood('oilcloth', 'darkLeather') +
            // 넓은 챙
            solid(
              'M128 34Q206 40 236 92Q184 78 128 82Q72 78 20 92Q50 40 128 34Z',
              'oilcloth',
              2,
              dark('M28 90Q80 74 128 78T228 90', 12, 0.55, 5) + lit('M60 58Q92 42 126 42', 6, 0.5),
            ) +
            stitch('M36 82Q82 68 128 72T220 82') +
            cord('M128 34V16', 9, 'brass') +
            form(circ(128, 14, 11), 'brass', 1) +
            halo([128, 130], 40, 'ember', 0.8) +
            burn(circ(114, 122, 6, 4) + circ(142, 122, 6, 4), 'ember') +
            rivets('brass', 7, [128, 188]),
          { y: 12, scale: 0.86 },
        ) +
        falls
          .map(
            ([x, y, s]) =>
              flame(
                `M${x + 20 * s} ${y - 40 * s}Q${x + 14 * s} ${y} ${x + 6 * s} ${y + 12 * s}Q${x - 8 * s} ${y + 18 * s} ${x - 8 * s} ${y + 2 * s}Q${x} ${y - 20 * s} ${x + 20 * s} ${y - 40 * s}Z`,
                'ember',
              ) + burn(circ(x, y + 5 * s, 7 * s), 'white'),
          )
          .join(''),
    )
  },
  // 갈비처럼 주름진 풀무가 손잡이인 도장. 속에서 숨이 단다
  'unique.deepLung': () =>
    thing(
      halo([128, 80], 96, 'ember', 0.7) +
        move(
          stamp('copper', 'brass') +
            cord('M128 112V20', 14, 'iron', 1) +
            twice(
              () =>
                solid(
                  'M122 30Q92 8 66 34Q42 66 52 106Q70 122 96 110Q120 98 122 66Z',
                  'redLeather',
                  2,
                  dark('M58 100Q88 116 118 90', 13, 0.5, 5),
                ) +
                carve('M118 44Q92 34 66 48M120 62Q90 54 58 70M118 80Q92 76 56 92', 4) +
                beam('M108 52Q94 48 82 54M108 70Q92 66 78 74M104 88Q90 86 78 94', 3.5, 'ember'),
            ) +
            form('M112 8H144V30H112Z', 'brass', 1) +
            beam(
              'M90 200Q90 180 110 184Q126 188 126 204M166 200Q166 180 146 184Q130 188 130 204M128 176V212',
              5,
              'ember',
            ),
          { turn: 10, y: 0, scale: 0.92 },
        ) +
        smoke('M118 18Q104 -2 126 -14Q152 -6 142 18Z', '#ffcf9a', 0.8),
    ),

  // ── 사슬꾼 ──
  // 한 사슬의 양 끝에 달린 두 추
  'unique.twinWeights': () => {
    const skins = { main: 'iron', trim: 'brass' } as const
    return thing(
      burn(arc([128, 128], 116, 196, 262, 9), 'straw') +
        burn(arc([128, 128], 116, 16, 82, 9), 'straw') +
        chain([82, 90], [174, 166], 6, 11, 'steel') +
        move(
          cord('M128 100V156', 22, 'redLeather', 1) +
            carve('M117 114L139 106M117 130L139 122M117 146L139 138', 3) +
            form('M112 92H144V104H112ZM112 152H144V164H112Z', 'brass', 0),
          { turn: -50 },
        ) +
        move(weight('broad', skins, 2, 'ember'), { x: -66, y: -58, turn: 130, scale: 0.58 }) +
        move(weight('broad', skins, 2, 'ember'), { x: 66, y: 58, turn: -50, scale: 0.58 }),
    )
  },
  // 쇠사슬을 엮은 띠. 늘어진 끝이 돌고 있다
  'unique.roamingChain': () =>
    thing(
      burn(arc([128, 116], 118, 150, 250, 8), 'straw') +
        burn(arc([128, 116], 118, -70, 30, 8), 'straw') +
        move(
          girdle('leather') +
            chain([20, 100], [84, 132], 4, 13, 'steel') +
            chain([236, 100], [172, 132], 4, 13, 'steel') +
            solid('M128 88L176 116V168L128 200L80 168V116Z', 'brass', 2) +
            solid(circ(128, 144, 32), 'iron', 1) +
            carve(arc([128, 144], 20, 20, 300, 5), 3) +
            burn('M146 128L154 146L136 142Z', 'straw'),
          { y: -34, scale: 0.94 },
        ) +
        chain([96, 158], [74, 214], 3, 11, 'steel') +
        chain([160, 158], [196, 206], 3, 11, 'steel') +
        move(weight('twin', { main: 'iron', trim: 'brass' }, 0, null), {
          ...{ x: -60, y: 96, turn: 20, scale: 0.42 },
        }) +
        move(weight('twin', { main: 'iron', trim: 'brass' }, 0, null), {
          ...{ x: 78, y: 88, turn: -36, scale: 0.42 },
        }),
    ),
  // 끌어온 힘이 쥔 주먹에 모인다
  'unique.gatheredForce': () =>
    thing(
      halo([128, 92], 122, 'straw', 0.8) +
        [
          [10, 40, 62, 74],
          [6, 120, 54, 112],
          [246, 40, 194, 74],
          [250, 120, 202, 112],
          [128, -4, 128, 36],
        ]
          .map(([x, y, tx, ty]) => beam(`M${x} ${y}L${tx} ${ty}`, 6, 'straw'))
          .join('') +
        move(
          fist('leather', 'iron', 'copper') +
            [78, 112, 146, 180]
              .map((x, n) =>
                solid(
                  `M${x - 16} ${[54, 46, 46, 54][n]}H${x + 16}V${[82, 74, 74, 82][n]}L${x} ${[92, 84, 84, 92][n]}L${x - 16} ${[82, 74, 74, 82][n]}Z`,
                  'iron',
                  1,
                ),
              )
              .join('') +
            solid('M84 108H172L164 146L128 156L92 146Z', 'iron', 1) +
            burn('M128 112L144 130L128 148L112 130Z', 'straw') +
            chain([64, 206], [192, 206], 6, 10, 'steel'),
          { y: 8, scale: 0.88 },
        ),
    ),
  // 매듭마다 못을 박은 그물이 앞을 덮는다
  'unique.nailedNet': () => {
    const knots: (readonly [number, number])[] = []
    for (let row = 0; row < 4; row++)
      for (let n = 0; n < 5 - (row % 2); n++)
        knots.push([60 + n * 34 + (row % 2) * 17, 142 + row * 26])
    const net = knots.map(([x, y]) => `M${x - 17} ${y - 26}L${x} ${y}L${x + 17} ${y - 26}`).join('')
    return thing(
      apron('quilt', 'darkLeather') +
        cord(net, 5, 'steel') +
        knots
          .map(
            ([x, y]) =>
              form(`M${x - 5} ${y}L${x + 1} ${y + 21}L${x + 6} ${y}Z`, 'steel', 0) +
              form(circ(x, y, 8), 'brass', 1),
          )
          .join('') +
        solid('M90 58Q128 74 166 58L172 98Q128 118 84 98Z', 'iron', 1) +
        rivets('brass', 5, [102, 74], [154, 74], [98, 94], [158, 94], [128, 82]) +
        form('M44 112Q128 140 212 112L214 132Q128 162 42 132Z', 'leather', 1) +
        stitch('M50 122Q128 148 206 122'),
    )
  },
  // 통쇠를 댄 신. 디딘 땅이 고리로 울린다
  'unique.ironStep': () =>
    thing(
      beam(circ(128, 218, 118, 24), 5, 'straw') +
        beam(circ(128, 218, 84, 15), 5, 'straw') +
        burn(crack([128, 222], 8, 110, 9, 3) + crack([128, 222], 172, 110, 9, 8), 'ember') +
        move(
          boot('iron', 'darkIron', 'brass', dark('M80 170H230', 9, 0.6, 3)) +
            carve('M96 60Q122 72 152 58M92 92Q122 106 152 90', 4) +
            solid('M178 136Q230 152 238 194H168Q164 158 178 136Z', 'steel', 1) +
            rivets(
              'brass',
              6,
              [186, 164],
              [184, 184],
              [108, 78],
              [140, 74],
              [92, 172],
              [120, 176],
            ) +
            form('M58 204H244L252 238H50Z', 'iron', 2) +
            carve('M92 212V232M128 212V232M164 212V232M200 212V232', 4),
          { x: -6, y: -22, scale: 0.9 },
        ) +
        form('M12 214L28 186L42 216ZM214 216L236 182L246 218Z', 'stone', 1),
    ),

  // ── 날벼림이 ──
  // 거울처럼 닦은 날과 뒤따르는 그림자 날
  'unique.mirrorEdge': () => {
    const parts = { main: 'steel', trim: 'blueSteel', strap: 'blueLeather', wood: 'wood' } as const
    return thing(
      `<g opacity=".62" style="filter:hue-rotate(40deg) brightness(1.15)">${move(blade('broad', { ...parts, main: 'blueSteel' }, 0, 'frost'), { turn: 52, x: 40, y: 0, scale: 0.84 })}</g>` +
        beam('M196 62L228 40M206 88L244 76', 4, 'violet') +
        halo([100, 90], 90, 'violet', 0.6) +
        move(
          blade('broad', parts, 0, null) +
            soft('M112 132L150 60', 12, '#ffffff', 0.85, 2) +
            soft('M134 142L156 100', 6, '#ffffff', 0.7, 1.5) +
            beam('M94 60L162 20', 3.5, 'violet'),
          { turn: 12, x: -18, y: 2, scale: 0.98 },
        ) +
        burn('M146 4L151 24L170 30L151 36L146 58L141 36L122 30L141 24Z', 'white'),
    )
  },
  // 얇은 장갑의 손끝에서 실금이 번진다
  'unique.thinCrack': () => {
    const hand =
      'M88 238L92 168Q74 144 52 130Q38 118 48 104Q60 94 78 108L94 120L88 52Q88 36 102 36Q115 36 117 50L121 28Q123 12 137 14Q150 16 149 30L150 50Q154 34 167 37Q180 40 178 56L176 84Q182 70 193 76Q203 82 200 98L188 150Q182 166 184 182L190 238Q138 252 88 238Z'
    return thing(
      halo([128, 80], 104, 'violet', 0.6) +
        move(
          solid(
            hand,
            'indigo',
            1,
            dark('M119 52L122 112M150 48L149 112M177 78L172 116', 7, 0.8, 2) +
              dark('M194 100Q182 150 188 230', 16, 0.45, 7) +
              lit('M100 50L104 108M134 26L134 104M164 48L162 106', 5, 0.45, 2),
          ) +
            form('M84 180Q138 196 190 178L192 196Q138 214 84 198Z', 'steel', 0) +
            form('M86 224Q138 240 190 224L192 240Q138 256 84 240Z', 'steel', 0) +
            stitch('M98 150Q138 164 178 148', '#c9b8ea') +
            solid('M108 118Q140 128 172 114L168 142Q140 154 112 144Z', 'steel', 0) +
            beam(
              'M140 132L132 112L144 92L134 70L142 48L136 20M144 92L160 76L166 46M132 112L112 96L104 64M140 132L156 150L150 172',
              4,
              'violet',
            ),
          { turn: -8, x: -8, y: 4, scale: 0.94 },
        ) +
        beam('M176 24L196 12L204 30L230 18M214 62L236 58L244 76', 4, 'violet') +
        burn('M194 100L222 92L212 112L238 124L206 128Z', 'violet'),
    )
  },
  // 날집에서 나간 날이 갈라져 되튄다
  'unique.splitReturn': () => {
    const knife = (x: number, y: number, turn: number, scale: number) =>
      move(
        solid('M118 92L128 28L138 92Z', 'steel', 1, lit('M126 44L122 88', 3, 0.8)) +
          form('M112 90H144V100H112Z', 'brass', 0) +
          cord('M128 100V132', 11, 'blueLeather', 1),
        { x: x - 128, y: y - 80, turn, scale },
      )
    return thing(
      move(girdle('indigo', '#c9b8ea'), { y: 34 }) +
        [72, 108, 148, 184]
          .map((x, n) =>
            move(
              cord('M128 60V100', 12, 'blueLeather', 1) +
                form(circ(128, 56, 9), 'brass', 0) +
                form('M108 98H148L144 112H112Z', 'brass', 0) +
                solid('M110 110H146L138 188L128 200L118 188Z', 'darkLeather', 1) +
                stitch('M118 120L123 184M138 120L133 184', '#c9b8ea', 2),
              { x: x - 128, y: [38, 54, 54, 38][n] - 4, turn: [10, 4, -4, -10][n], scale: 0.78 },
            ),
          )
          .join('') +
        beam('M36 92Q70 28 128 22', 4, 'violet') +
        beam('M128 22Q104 58 74 74M128 22Q160 58 200 72', 5, 'violet') +
        halo([128, 22], 44, 'white', 0.8) +
        burn('M128 0L133 17L152 22L133 27L128 46L123 27L104 22L123 17Z', 'white') +
        knife(64, 70, -130, 0.8) +
        knife(208, 70, 130, 0.8),
    )
  },
  // 열두 금을 다 새긴 벼림쇠
  'unique.lastForge': () =>
    thing(
      halo([128, 110], 108, 'violet', 0.6) +
        move(
          solid(
            'M84 26L128 4L172 26V176L128 200L84 176Z',
            'blueSteel',
            2,
            dark('M168 30V174L128 194', 16, 0.5, 6) + lit('M92 34V168', 6, 0.7),
          ) +
            carve('M128 12V192', 3) +
            Array.from({ length: 12 }, (_, i) => {
              const y = 44 + Math.floor(i / 2) * 24
              const out = i % 2 === 0 ? 'M96' : 'M136'
              const end = i % 2 === 0 ? 120 : 160
              return i === 11
                ? beam(`${out} ${y + 6}L${end} ${y}`, 7, 'white')
                : beam(`${out} ${i % 2 ? y + 6 : y}L${end} ${i % 2 ? y : y + 6}`, 4, 'violet')
            }).join('') +
            form('M70 168L128 200L186 168V206L128 240L70 206Z', 'steel', 2) +
            form('M66 160L128 194L190 160L190 176L128 210L66 176Z', 'gold', 0) +
            burn('M128 212L142 220L128 230L114 220Z', 'violet'),
          { turn: 18, x: 0, y: 6, scale: 0.92 },
        ) +
        sparks([150, 60], 90, 12, 'violet', 5),
    ),
  // 밤빛 밑창. 디딘 자리에 초승달이 남는다
  'unique.nightSoles': () =>
    thing(
      halo([150, 90], 118, 'violet', 0.6) +
        burn(arc([150, 104], 104, -62, 62, 22), 'violet') +
        burn(arc([146, 104], 106, -44, 44, 8), 'white') +
        move(
          boot('indigo', 'coal', 'steel') +
            cord('M96 56L154 78M154 52L96 82M92 104L156 116M152 94L92 122', 8, 'darkLeather') +
            form('M66 188H236L238 200H64Z', 'steel', 0) +
            beam('M72 214H230', 6, 'violet'),
          { x: -26, y: 2, scale: 0.88 },
        ) +
        burn(
          [
            [28, 60, 7],
            [52, 28, 5],
            [20, 118, 5],
            [60, 100, 4],
          ]
            .map(
              ([x, y, r]) =>
                `M${x} ${y - r * 2}L${x + r * 0.5} ${y - r * 0.5}L${x + r * 2} ${y}L${x + r * 0.5} ${y + r * 0.5}L${x} ${y + r * 2}L${x - r * 0.5} ${y + r * 0.5}L${x - r * 2} ${y}L${x - r * 0.5} ${y - r * 0.5}Z`,
            )
            .join(''),
          'white',
        ) +
        soft('M20 236H200', 8, '#8d6cc4', 0.6, 5),
    ),

  // ── 함께 쓰는 것 ──
  // 종을 통째로 뒤집어쓴 두건
  'unique.bellHood': () =>
    thing(
      beam(
        arcs(128, 120, [106, 122], -36, 36) + arcs(128, 120, [106, 122], 144, 216),
        5,
        'spirit',
      ) +
        move(
          solid(
            'M66 176Q40 196 34 238Q128 256 222 238Q216 196 190 176Z',
            'linen',
            1,
            fold('M84 190Q72 214 74 244', 10) + fold('M172 190Q184 214 182 244', 10),
          ) +
            form(`${circ(128, 14, 16)}${circ(128, 14, 7)}`, 'brass', 1) +
            solid(
              'M108 28H148Q184 42 188 96Q190 150 218 186Q128 214 38 186Q66 150 68 96Q72 42 108 28Z',
              'brass',
              2,
              dark('M50 180Q128 204 206 180', 16, 0.5, 6) +
                dark('M180 60Q184 140 208 180', 16, 0.45, 7) +
                lit('M88 54Q80 110 64 160', 8, 0.6, 3),
            ) +
            form('M44 170Q128 198 212 170L222 188Q128 220 34 188Z', 'copper', 1) +
            carve('M76 72Q128 86 180 72M72 92Q128 106 184 92', 4) +
            hole('M92 112Q128 100 164 112Q168 142 128 172Q88 142 92 112Z') +
            cord('M92 112Q128 100 164 112Q168 142 128 172Q88 142 92 112Z', 7, 'copper', 1) +
            halo([128, 130], 32, 'spirit', 0.9) +
            burn(`${circ(112, 128, 7, 4)}${circ(144, 128, 7, 4)}`, 'spirit'),
          { scale: 0.84, y: 4 },
        ),
    ),
  // 쇳조각을 문 큰 주머니
  'unique.scrapEater': () => {
    const scrap = (x: number, y: number, turn: number, skin: SkinId, scale = 0.5) =>
      move(
        solid('M88 100L132 84L172 108L160 156L116 168L84 140Z', skin, 1) +
          rivets('darkIron', 7, [112, 112]) +
          scratch('M124 116l28 10'),
        { x: x - 128, y: y - 128, turn, scale },
      )
    return thing(
      apron('darkLeather', 'leather') +
        scrap(110, 84, 10, 'rust', 0.44) +
        scrap(148, 82, 70, 'iron', 0.42) +
        scrap(66, 196, -20, 'iron', 0.42) +
        scrap(194, 194, 40, 'copper', 0.42) +
        form('M44 108Q128 134 212 108L214 126Q128 154 42 126Z', 'leather', 1) +
        scrap(98, 140, -24, 'copper', 0.6) +
        scrap(158, 136, 30, 'steel', 0.6) +
        scrap(128, 128, 5, 'iron', 0.62) +
        solid(
          'M72 158Q128 178 184 158L190 206Q176 236 128 240Q80 236 66 206Z',
          'hide',
          2,
          dark('M70 204Q128 238 186 204', 16, 0.5, 6),
        ) +
        // 쇠 이빨
        form(
          'M68 150Q128 170 188 150L186 164L174 184L162 168L150 188L138 172L128 192L118 172L106 188L94 168L82 184L70 164Z',
          'steel',
          1,
        ) +
        halo([128, 212], 34, 'red', 0.8) +
        burn('M128 226Q106 210 114 200Q122 194 128 204Q134 194 142 200Q150 210 128 226Z', 'red'),
    )
  },
  // 닳아 반만 남은 이름. 남은 획이 빛난다
  'unique.oldName': () =>
    thing(
      halo([128, 140], 116, 'straw', 0.6) +
        move(
          cord('M128 74Q66 40 92 16Q128 -2 164 16Q190 40 128 74', 8, 'darkLeather') +
            rivets('gold', 10, [128, 10]) +
            solid(
              'M58 74L96 48H160L198 74L202 150L190 164L200 180L196 226L158 248L132 236L96 250L62 228L56 170L66 152L54 132Z',
              'gold',
              2,
              dark('M196 80V222L130 242', 14, 0.45, 6) + wash(circ(84, 206, 30), '#2f4a36', 0.6, 9),
            ) +
            solid('M76 86L104 68H152L180 86L182 214L154 230L128 222L100 232L78 214Z', 'wood', 1) +
            hole('M178 178L152 190L166 214L182 208Z', '#140b05') +
            solid(circ(128, 70, 12), 'brass', 0) +
            hole(circ(128, 70, 6)) +
            carve('M98 104L128 116M96 150Q112 138 128 152', 8) +
            carve('M128 116V204M104 208L128 188M152 104L160 122', 8) +
            beam('M128 116L160 100M128 116V188M128 152Q144 158 162 144', 6, 'straw'),
          { turn: -9, y: 4, scale: 0.94 },
        ) +
        sparks([128, 130], 110, 12, 'straw', 8),
    ),
  // 네 겹의 고리. 넷째만 운다
  'unique.fourthRing': () =>
    thing(
      halo([128, 128], 128, 'spirit', 0.7) +
        beam(circ(128, 128, 112), 7, 'spirit') +
        beam(circ(128, 128, 112), 2.5, 'white') +
        form(circ(128, 128, 94) + circ(128, 128, 78), 'iron', 1) +
        form(circ(128, 128, 74) + circ(128, 128, 58), 'copper', 1) +
        form(circ(128, 128, 54) + circ(128, 128, 38), 'brass', 1) +
        solid(circ(128, 128, 34), 'darkIron', 2) +
        beam(
          'M112 144Q116 138 116 122Q118 106 128 106Q138 106 140 122Q140 138 144 144ZM122 150H134',
          4,
          'spirit',
        ) +
        [0, 90, 180, 270]
          .map((turn) =>
            move(
              form('M118 26H138L134 62H122Z', turn === 0 ? 'gold' : 'darkIron', 1) +
                (turn === 0
                  ? burn('M128 4L138 18L128 32L118 18Z', 'white')
                  : form('M128 8L136 18L128 28L120 18Z', 'steel', 0)),
              { turn: turn + 45 },
            ),
          )
          .join(''),
    ),
}

/** 빛이 그림의 끝에서 네모나게 잘리지 않게 조금 줄인다 */
const WIDE: Readonly<Record<string, number>> = {
  'unique.bellHood': 0.9,
  'unique.deepLung': 0.9,
  'unique.fourthRing': 0.88,
  'unique.gatheredForce': 0.84,
  'unique.ironStep': 0.94,
  'unique.lingeringSteam': 0.84,
  'unique.mirrorEdge': 0.92,
  'unique.nightSoles': 0.84,
  'unique.rainFollower': 0.88,
  'unique.roamingChain': 0.88,
  'unique.thinCrack': 0.94,
  'unique.twinWeights': 0.92,
  'unique.walkingWall': 0.86,
}
export const icons: Icons = Object.fromEntries(
  Object.entries(drawn).map(([id, draw]) => [
    id,
    () => (WIDE[id] ? move(draw(), { scale: WIDE[id] }) : draw()),
  ]),
)

/** 종이 울려 퍼지는 줄 */
function arcs(x: number, y: number, radii: readonly number[], from: number, to: number): string {
  const at = (r: number, deg: number) => {
    const a = (deg * Math.PI) / 180
    return `${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r).toFixed(1)}`
  }
  return radii.map((r) => `M${at(r, from)}A${r} ${r} 0 0 1 ${at(r, to)}`).join('')
}
