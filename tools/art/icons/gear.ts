// 메머리를 뺀 부위 일곱과 등급 넷. 함수 하나가 등급을 받는다.
import {
  circ,
  dark,
  fold,
  type Grade,
  graded,
  hole,
  lit,
  rivets,
  scratch,
  solid,
  stitch,
  twice,
  wash,
} from '../itemBrush.ts'
import { beam, burn, carve, cord, form, halo, type Icons, move, thing } from '../paint.ts'

const APRON =
  'M90 50Q128 64 166 50L174 90Q180 108 208 116Q206 168 216 216L190 226L180 219L154 236L128 231L104 238L84 226L64 230L40 214Q50 166 48 116Q76 108 82 90Z'
function apron({ at, main, trim, strap, cloth }: Grade) {
  const waist = 'M46 116Q128 144 210 116L212 138Q128 168 44 138Z'
  return thing(
    move(
      cord('M94 58Q84 14 128 14Q172 14 162 58', 9, strap) +
        cord('M50 128Q26 124 14 150', 8, strap) +
        cord('M206 128Q230 122 244 144', 8, strap) +
        solid(
          APRON,
          cloth,
          1,
          fold('M86 150Q78 194 88 234', 10) +
            fold('M172 150Q182 190 172 230', 10) +
            fold('M128 206Q124 220 130 236', 9) +
            dark('M44 150Q128 178 212 150', 16, 0.55, 5) +
            lit('M96 62Q128 74 160 62', 5, 0.4),
        ) +
        stitch('M96 60L89 94Q84 112 58 122M160 60L167 94Q172 112 198 122') +
        stitch('M54 206Q60 214 84 214Q106 226 128 220Q152 224 178 208Q196 212 206 206') +
        (at === 0 ? stitch('M68 172L84 188M84 170L70 190', '#b9b1a4') : '') +
        (at === 1
          ? hole(`${circ(66, 180, 5)}${circ(192, 186, 4)}${circ(182, 170, 3)}`) +
            burnt(66, 180) +
            burnt(192, 186)
          : '') +
        // 가슴의 쇠
        (at === 1
          ? solid('M104 68Q128 76 152 68L156 100Q128 112 100 100Z', trim, 1) +
            rivets('iron', 4.5, [109, 76], [147, 76], [107, 97], [149, 97])
          : '') +
        (at >= 2
          ? solid(
              'M92 58Q128 74 164 58L172 96Q150 122 128 126Q106 122 84 96Z',
              main,
              1,
              dark('M86 100Q128 134 170 100', 14, 0.5, 5),
            ) + form('M92 58Q128 74 164 58L166 68Q128 84 90 68Z', trim, 0)
          : '') +
        (at === 2
          ? carve('M128 82L142 98L128 114L114 98Z', 4) + rivets('brass', 4.5, [100, 92], [156, 92])
          : '') +
        // 주머니
        solid(
          'M92 164Q128 174 164 164V204Q128 218 92 204Z',
          cloth,
          1,
          dark('M92 204Q128 216 164 204', 12, 0.5, 4),
        ) +
        form(
          'M88 158Q128 170 168 158V176Q128 192 88 176Z',
          at === 0 ? cloth : at === 1 ? strap : trim,
          0,
        ) +
        rivets(at === 0 ? 'darkIron' : trim, 5, [128, 178]) +
        // 허리띠
        form(waist, strap, 1) +
        (at >= 2
          ? twice(
              () =>
                solid('M50 164L88 172L84 206Q62 206 42 194Z', main, 0) +
                solid('M46 128L92 140L90 182Q66 184 40 168Z', main, 1) +
                carve('M50 158Q68 170 88 170', 3) +
                rivets(trim, 4, [58, 142], [82, 148]),
            )
          : '') +
        solid('M108 122H148V160H108ZM118 132V150H138V132Z', at === 0 ? 'iron' : trim, 0) +
        (at === 3
          ? beam('M128 82L146 98L128 118L110 98Z', 4.5, 'frost') +
            burn('M128 91L135 99L128 107L121 99Z', 'white') +
            beam('M52 156Q50 168 48 174M204 156Q206 168 208 174', 4, 'frost') +
            beam('M100 190Q114 182 128 192T156 190', 3.5, 'frost')
          : ''),
      { turn: -5, scale: 0.98, y: 1 },
    ),
  )
}
/** 불똥이 태운 둘레 */
const burnt = (x: number, y: number) =>
  `<path d="${circ(x, y, 7)}" fill="none" stroke="#e07a2c" stroke-opacity=".55" stroke-width="2"/>`

const HAND =
  'M82 232L90 160Q76 138 56 126Q40 114 50 101Q61 91 78 103L93 114L90 56Q90 40 103 40Q115 40 117 54L119 40Q121 24 134 26Q148 27 147 42L148 52Q151 39 163 42Q174 45 173 60L172 74Q177 63 187 68Q196 73 193 88L184 146Q178 162 181 178L192 232Q136 248 82 232Z'
function gloves({ at, main, trim, strap, cloth }: Grade) {
  const ember = 'M190 32L210 24L224 36L220 56L200 60L188 48Z'
  return thing(
    // 집게가 뒤를 가로지른다
    cord('M34 226L150 104Q176 82 184 58L198 34', 11, at === 0 ? 'iron' : main, 0) +
      cord('M66 242L168 118Q196 92 214 78L222 54', 11, at === 0 ? 'iron' : main, 0) +
      form(ember, at === 0 ? 'coal' : 'coal', 1) +
      halo([206, 42], at === 0 ? 22 : 40, 'ember', 0.8) +
      beam('M196 36L206 44L201 53M206 44L217 40', 3, 'ember') +
      move(
        solid(
          HAND,
          cloth,
          1,
          dark('M118 56L120 112M147 50L147 112M173 72L169 114', 7, 0.8, 2) +
            dark('M186 90Q176 150 184 230', 18, 0.45, 7) +
            fold('M96 158Q112 172 104 188', 8, 0.5) +
            lit('M100 52L103 108M130 36L131 106M158 52L157 106', 5, 0.4, 2) +
            dark('M60 118Q84 128 96 156', 9, 0.4, 4),
        ) +
          stitch('M94 124Q136 138 178 122') +
          (at === 0 ? stitch('M112 140L130 152M130 138L114 154', '#b9b1a4') : '') +
          // 손등의 쇠
          (at === 1
            ? solid('M104 116Q138 126 170 114L166 148Q136 158 108 150Z', trim, 1) +
              rivets('iron', 4.5, [114, 126], [160, 125], [116, 143], [156, 142])
            : '') +
          (at >= 2
            ? solid('M100 112Q138 124 176 110L172 146Q160 164 138 168Q116 166 104 150Z', main, 1) +
              [103, 133, 160]
                .map((x, n) =>
                  solid(
                    `M${x - 11} ${[82, 74, 84][n]}Q${x} ${[76, 68, 78][n]} ${x + 11} ${[82, 74, 84][n]}V${[104, 98, 104][n]}Q${x} ${[110, 104, 110][n]} ${x - 11} ${[104, 98, 104][n]}Z`,
                    trim,
                    0,
                  ),
                )
                .join('')
            : '') +
          (at === 2 ? carve('M116 126Q138 138 162 125M118 142Q138 154 158 141', 4) : '') +
          (at === 3
            ? beam('M112 134Q124 124 138 136T166 132', 4.5, 'frost') +
              burn('M138 142L146 150L138 160L130 150Z', 'frost')
            : '') +
          // 목
          solid(
            'M82 176Q136 190 188 174L206 240Q140 260 68 240Z',
            at < 2 ? strap : main,
            1,
            dark('M66 236Q140 256 208 236', 16, 0.5, 5),
          ) +
          form('M80 172Q136 186 190 170L193 186Q136 202 77 188Z', at === 0 ? 'darkIron' : trim, 0) +
          (at === 0
            ? stitch('M76 228Q138 244 198 228', '#b9b1a4')
            : form('M72 226Q138 244 202 226L206 241Q140 259 68 241Z', trim, 0)) +
          (at === 1 ? carve('M100 200L98 222M120 204V226M150 204V226M172 200L176 222', 3) : '') +
          (at === 2 ? carve('M96 212L112 204L128 218L144 204L160 218L178 204', 4) : '') +
          (at === 3 ? beam('M96 212Q112 200 124 212T152 212T180 206', 4.5, 'frost') : ''),
        { turn: -8, x: -14, y: 0, scale: 0.94 },
      ),
  )
}

const HOOD =
  'M134 14Q176 22 188 80Q194 116 188 146Q214 168 230 216L204 230L188 224L164 242L130 236L98 244L72 226L50 232L26 214Q42 170 68 146Q60 116 68 80Q82 26 134 14Z'
function hood({ at, main, trim, strap, cloth }: Grade) {
  const mouth = 'M128 58Q164 62 166 108Q166 142 128 176Q90 142 90 108Q92 62 128 58Z'
  return thing(
    move(
      solid(
        HOOD,
        cloth,
        2,
        fold('M70 150Q58 190 60 232', 11) +
          fold('M184 150Q200 190 194 230', 11) +
          fold('M104 178Q98 212 102 244', 10) +
          fold('M156 178Q162 210 160 240', 10) +
          dark('M186 84Q196 130 178 160', 20, 0.45, 7) +
          fold('M134 20Q108 34 96 60', 7, 0.4) +
          lit('M84 72Q96 38 126 24', 8, 0.35, 4),
      ) +
        hole(mouth) +
        wash('M100 96Q104 72 128 70Q112 90 108 132Z', '#5b6a80', 0.3, 7) +
        cord(
          'M128 60Q164 64 165 108Q165 141 128 174Q91 141 91 108Q92 64 128 60Z',
          at === 0 ? 9 : 11,
          at < 2 ? strap : cloth,
          1,
        ) +
        stitch(
          'M128 48Q176 52 178 110Q176 146 146 172M128 48Q80 52 78 110Q80 146 110 172',
          at === 0 ? '#aaa296' : '#e3c08c',
          2.6,
        ) +
        (at === 0 ? stitch('M66 190L82 206M82 188L68 208', '#b9b1a4') : '') +
        // 이마의 쇠
        (at === 1
          ? solid('M92 50Q128 34 164 50L168 74Q128 58 88 74Z', trim, 1) +
            rivets('iron', 4.5, [102, 56], [128, 50], [154, 56])
          : '') +
        (at >= 2
          ? solid(
              'M80 66Q92 40 122 36L128 18L134 36Q164 40 176 66L172 88Q150 66 136 66L128 92L120 66Q106 66 84 88Z',
              main,
              1,
            ) + twice(() => solid('M84 88Q78 124 98 152L108 146Q92 120 98 82Z', main, 0))
          : '') +
        (at === 2
          ? carve('M96 62Q128 44 160 62M128 50V74', 3.5) +
            rivets('brass', 5, [92, 70], [164, 70], [96, 128], [160, 128])
          : '') +
        // 어깨와 여밈
        (at >= 2
          ? form(
              'M34 208Q80 190 128 200Q176 190 222 208L224 220Q176 204 128 214Q80 204 30 220Z',
              trim,
              0,
            )
          : '') +
        solid(
          at === 0 ? circ(128, 184, 12) : 'M128 164L150 184L128 206L106 184Z',
          at === 0 ? 'darkIron' : trim,
          1,
        ) +
        (at === 0
          ? carve('M121 184H135', 4)
          : at === 1
            ? carve('M118 184H138', 5)
            : at === 2
              ? halo([128, 185], 24, 'ember', 0.8) + burn(circ(128, 185, 7), 'ember')
              : '') +
        (at === 3
          ? beam('M92 66Q110 52 128 60T164 66', 4.5, 'frost') +
            burn('M128 172L138 184L128 198L118 184Z', 'white') +
            beam('M46 212Q88 196 128 208T210 212', 3.5, 'frost')
          : ''),
      { turn: 4, scale: 0.96 },
    ),
  )
}

const BOOT =
  'M86 22Q116 34 152 20L148 104Q150 126 178 142Q222 158 228 200H72Q70 174 82 148Q92 116 86 22Z'
function boot({ at, main, trim, strap, cloth }: Grade, near: boolean) {
  const sole = 'M66 196H232Q236 216 226 226H134L128 216H112L110 230H74Q62 220 66 196Z'
  return (
    solid(
      BOOT,
      cloth,
      2,
      fold('M96 116Q120 128 146 112', 9, 0.6) +
        fold('M90 134Q120 146 152 126', 9, 0.6) +
        dark('M146 26Q144 100 152 128Q176 150 222 186', 16, 0.45, 7) +
        lit('M98 34Q102 80 96 124', 7, 0.35, 3),
    ) +
    form(sole, at < 2 ? 'darkLeather' : main, 1) +
    (at === 0 ? carve('M74 206H224', 3) : form('M66 196H232L233 206H65Z', trim, 0)) +
    // 발목 끈
    cord('M92 98L148 92', 12, strap, 0) +
    cord('M84 152Q120 158 160 132', 12, strap, 0) +
    solid('M106 84H132V108H106ZM113 91V101H125V91Z', at === 0 ? 'iron' : trim, 0) +
    stitch('M92 34Q118 44 146 33', at === 0 ? '#aaa296' : '#e3c08c') +
    (at === 0 && near ? stitch('M176 158L190 172M190 156L178 174', '#b9b1a4') : '') +
    // 코쇠
    (at > 0
      ? solid('M184 146Q222 160 229 198H176Q172 168 184 146Z', at === 1 ? trim : main, 1) +
        rivets(at === 1 ? 'iron' : trim, 4.5, [188, 164], [186, 186])
      : '') +
    (at >= 2
      ? solid('M100 24Q122 32 146 22L143 76Q132 90 122 92Q110 90 102 78Z', main, 1) +
        form('M82 18Q118 32 156 14L155 28Q118 46 83 31Z', trim, 0) +
        solid('M70 160Q90 156 100 170L98 196H70Z', main, 1)
      : '') +
    (at === 2
      ? carve('M122 44V80M110 54L122 66L134 54', 4) + carve('M200 168Q214 176 218 190', 3)
      : '') +
    (at === 3
      ? beam('M122 42V82M110 52L122 64L134 52', 4, 'frost') +
        beam('M196 170Q206 164 212 178T222 192', 4, 'frost') +
        beam('M76 213H104M138 213H222', 3.5, 'frost') +
        solid('M72 160L40 146L66 180Z', trim, 0)
      : '')
  )
}
const boots = (grade: Grade) =>
  thing(
    `<g style="filter:brightness(.62)">${move(boot(grade, false), { x: -26, y: -18, scale: 0.88, turn: -3 })}</g>` +
      move(boot(grade, true), { x: 4, y: 14, scale: 0.94, turn: 2 }),
  )

function belt({ at, main, trim, strap, cloth }: Grade) {
  const front = 'M14 78Q128 156 242 78L240 124Q128 200 16 124Z'
  return thing(
    move(
      form('M16 80Q128 16 240 80L226 96Q128 44 30 96Z', at === 3 ? 'darkLeather' : strap, 0) +
        // 왼쪽 주머니, 오른쪽 집게와 메
        solid(
          'M30 126Q62 140 96 150L100 222Q64 240 26 218Z',
          cloth,
          2,
          dark('M28 214Q64 234 100 218', 14, 0.5, 5),
        ) +
        form('M24 118Q62 134 102 146L102 180Q62 196 24 168Z', at === 0 ? cloth : strap, 1) +
        rivets(at === 0 ? 'iron' : trim, 6, [62, 176]) +
        cord('M172 150L170 200L184 240M192 144L180 200L164 238', 8, at === 0 ? 'iron' : main) +
        cord('M216 128L222 234', 11, 'wood') +
        form('M196 134H240L246 164H196Z', main, 1) +
        solid(
          front,
          strap,
          1,
          dark('M16 122Q128 196 240 122', 16, 0.55, 5) + lit('M22 88Q128 162 234 88', 5, 0.4),
        ) +
        stitch(
          'M20 90Q128 166 236 90M20 114Q128 188 236 114',
          at === 0 ? '#aaa296' : '#e3c08c',
          2.6,
        ) +
        (at === 1 ? rivets(trim, 7, [48, 116], [74, 128], [184, 128], [210, 116]) : '') +
        (at >= 2
          ? [0, 1]
              .map((n) =>
                solid(
                  n ? 'M164 118L212 96L214 138L168 158Z' : 'M92 118L44 96L42 138L88 158Z',
                  main,
                  0,
                ),
              )
              .join('')
          : '') +
        (at === 2
          ? carve('M56 116L76 138M76 126L56 128M200 116L180 138M180 126L200 128', 3.5) +
            form('M40 92L48 95L46 142L38 138ZM216 92L208 95L210 142L218 138Z', trim, 0)
          : '') +
        // 죔쇠
        (at < 2
          ? solid('M92 108H164V176H92ZM106 122V162H150V122Z', at === 0 ? 'iron' : trim, 1) +
            cord('M98 142H146', 8, at === 0 ? 'iron' : 'iron')
          : solid('M128 92L170 112V164L128 194L86 164V112Z', trim, 2) +
            solid('M128 110L154 122V156L128 174L102 156V122Z', main, 1)) +
        (at === 2
          ? carve('M128 122V162M114 134L128 146L142 134', 4) +
            rivets('gold', 4.5, [128, 101], [128, 184])
          : '') +
        (at === 3
          ? beam('M128 112L150 124V154L128 170L106 154V124Z', 4, 'frost') +
            burn('M128 126L140 142L128 158L116 142Z', 'white') +
            beam('M52 118Q60 112 66 124T82 134M204 118Q196 112 190 124T174 134', 4, 'frost')
          : ''),
      { scale: 1, y: -2, turn: -5 },
    ),
  )
}

const BELL =
  'M118 184Q120 174 128 174Q136 174 138 184Q140 200 156 208H100Q116 200 118 184ZM122 216H134'
function seal({ at, main, trim, wood }: Grade) {
  const skirt = 'M98 118H158L170 150Q206 166 208 190Q206 226 128 226Q50 226 48 190Q50 166 86 150Z'
  const knob = 'M128 8Q164 10 166 42Q164 62 146 76L144 112H112L110 76Q92 62 90 42Q92 10 128 8Z'
  const mark = at === 3
  return thing(
    move(
      solid(
        knob,
        at === 3 ? 'steel' : wood,
        2,
        dark('M150 60Q140 90 146 112', 12, 0.5, 4) + scratch('M112 24Q104 36 106 50', 0.4),
      ) +
        (at === 0 ? carve('M112 88H144', 4) : form('M106 78H150L154 92H102Z', trim, 1)) +
        solid(skirt, main, 2, dark('M60 172Q128 196 200 172', 12, 0.45, 6)) +
        form('M94 108H162L168 128H88Z', trim, 1) +
        (at === 1 ? rivets('iron', 5, [104, 118], [128, 119], [152, 118]) : '') +
        (at >= 2
          ? carve(
              'M86 158Q92 148 100 144M170 158Q164 148 156 144M128 138V158M114 142L128 152L142 142',
              3.5,
            )
          : '') +
        // 찍는 면
        form(circ(128, 196, 84, 38), trim, 1) +
        solid(
          circ(128, 196, 70, 29),
          at === 3 ? 'darkIron' : main,
          0,
          dark('M60 184Q128 158 196 184', 14, 0.6, 5),
        ) +
        (mark ? '' : carve(BELL, 5)) +
        (at === 2 ? halo([128, 200], 60, 'ember', 0.6) + beam(BELL, 4.5, 'ember') : '') +
        (mark ? halo([128, 198], 80, 'frost', 0.7) + beam(BELL, 5, 'frost') : '') +
        (at >= 2
          ? rivets(at === 2 ? 'gold' : 'blueSteel', 5, [54, 196], [202, 196], [128, 229])
          : '') +
        (at === 3
          ? burn('M128 24L142 42L128 62L114 42Z', 'frost')
          : at === 2
            ? form(circ(128, 38, 13), 'brass', 0)
            : ''),
      { turn: 26, x: 4, y: 0, scale: 0.94 },
    ),
  )
}

function nameTag({ at, main, trim, strap, wood }: Grade) {
  const plank = 'M74 78L104 58H152L182 78L186 220L160 238L128 231L98 240L70 222Z'
  const letters =
    'M98 112L128 124L160 110M128 124V206M96 150Q112 138 128 152T162 146M102 206L128 186L156 208M100 178V166'
  return thing(
    move(
      cord('M128 76Q70 44 92 18Q128 0 164 18Q186 44 128 76', 8, strap) +
        rivets(at === 0 ? 'bone' : trim, 11, [128, 14]) +
        rivets(at === 0 ? 'wood' : main, 8, [103, 17], [153, 17]) +
        (at >= 2 ? form('M62 70L102 46H154L194 70L198 226L162 250H96L58 226Z', trim, 1) : '') +
        solid(
          plank,
          at === 3 ? main : wood,
          1,
          (at === 3 ? '' : dark('M92 80Q86 140 94 230M166 76Q174 150 162 230', 5, 0.5, 2)) +
            dark('M184 80V224L128 236', 12, 0.5, 5) +
            lit('M78 84V218', 4, 0.4),
        ) +
        (at === 0 ? hole('M70 150L84 157L71 166Z') + scratch('M112 90l10 12M140 216l10-8') : '') +
        (at === 1
          ? form(
              'M72 77L104 57H152L184 77V100H72ZM70 200H186V221L160 239L128 232L98 241L70 223Z',
              trim,
              0,
            ) + rivets('iron', 4.5, [86, 86], [170, 86], [84, 214], [172, 214])
          : '') +
        solid(circ(128, 76, 12), at === 0 ? 'darkIron' : trim, 0) +
        hole(circ(128, 76, 6)) +
        (at === 2
          ? carve('M66 100V126M190 100V126M64 180V206M192 180V206', 3) +
            rivets('gold', 5, [70, 80], [186, 80], [68, 220], [188, 220])
          : '') +
        (at === 3
          ? halo([129, 160], 70, 'frost', 0.6) +
            beam(letters, 6, 'frost') +
            burn('M66 62L42 48L56 84ZM190 62L214 48L200 84Z', 'frost')
          : at === 2
            ? halo([129, 160], 50, 'ember', 0.4) + carve(letters, 8) + beam(letters, 3, 'ember')
            : carve(letters, 8)),
      { turn: 13, x: 0, y: 4, scale: 0.92 },
    ),
  )
}

export const icons: Icons = {
  ...graded('slot.apron', apron),
  ...graded('slot.tongGloves', gloves),
  ...graded('slot.hood', hood),
  ...graded('slot.boots', boots),
  ...graded('slot.belt', belt),
  ...graded('slot.seal', seal),
  ...graded('slot.nameTag', nameTag),
}
