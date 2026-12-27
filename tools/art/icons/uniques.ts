// 이름쇠 13. 등급의 그림을 고쳐 쓰지 않고, 효과와 글귀에 맞춰 하나씩 따로 그렸다.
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
import { beam, burn, carve, cord, form, halo, type Icons, move, sparks, thing } from '../paint.ts'
import { haft } from './heads.ts'

/** 종 모양의 메머리. 왼쪽을 보고 벌어졌다 */
const bellHead = (skin: 'copper' | 'brass') =>
  solid(
    'M46 26Q52 68 46 110L62 108Q84 94 112 92H168Q186 88 188 68Q186 48 168 44H112Q84 42 62 28Z',
    skin,
    2,
    dark('M56 106Q90 88 180 86', 14, 0.5, 5),
  ) +
  carve('M70 38Q78 68 70 100M150 46V90', 3.5) +
  form('M108 36H144V100H108Z', 'darkIron', 1) +
  rivets(skin, 5, [126, 50], [126, 86])

export const icons: Icons = {
  // 여덟 매의 자국과 하얗게 단 아홉째
  'unique.ninthStroke': () =>
    thing(
      move(
        haft(
          { wood: 'darkLeather', strap: 'redLeather', trim: 'gold' },
          { top: 104, end: 242, width: 20 },
        ) +
          solid(
            'M44 38L78 28H186L214 42V108L186 124H78L44 112Z',
            'darkIron',
            2,
            dark('M44 108L78 120H186L214 104', 20, 0.5, 7) + lit('M52 46L82 36H182', 6, 0.5),
          ) +
          form('M70 24H88V128H70ZM150 24H168V128H150Z', 'gold', 0) +
          form('M46 34L28 28Q18 52 19 75Q18 98 28 122L46 116Z', 'gold', 1) +
          // 여덟
          [0, 1, 2, 3, 4, 5, 6, 7]
            .map((n) => {
              const x = 100 + (n % 4) * 13
              const y = n < 4 ? 48 : 84
              return `<path d="M${x} ${y}V${y + 20}" stroke="#08080a" stroke-width="6" stroke-linecap="round"/><path d="M${x} ${y}V${y + 20}" stroke="#ff9a3c" stroke-width="2.4" stroke-linecap="round"/>`
            })
            .join('') +
          // 아홉째
          halo([210, 75], 60, 'ember', 0.7) +
          burn('M188 26L222 14Q236 44 235 75Q236 106 222 138L188 124Z', 'white') +
          beam('M198 44L210 60L200 76L212 92L202 108', 3, 'ember'),
        { turn: 38, x: -20, y: 12, scale: 0.88 },
      ),
    ),
  // 바늘처럼 긴 부리와 금 간 끝
  'unique.needleTip': () =>
    thing(
      move(
        haft(
          { wood: 'wood', strap: 'cloth', trim: 'steel' },
          { x: 158, top: 72, end: 244, width: 18 },
        ) +
          solid(
            'M170 40Q104 26 58 62Q26 90 2 146Q46 98 84 86Q124 74 170 84Z',
            'steel',
            1,
            dark('M20 126Q58 88 100 82Q140 74 172 84', 12, 0.6, 5) +
              lit('M22 108Q60 52 160 44', 5, 0.9, 2),
          ) +
          beam('M150 60Q96 52 60 78Q38 96 24 116', 3, 'spirit') +
          form('M164 38L206 30L222 48V76L206 94L164 86Z', 'darkIron', 1) +
          form('M210 34L240 62L210 90Z', 'steel', 0) +
          form('M144 26L172 26L180 62L172 100H144L136 62Z', 'blueSteel', 1) +
          burn('M158 44L167 62L158 82L149 62Z', 'spirit') +
          halo([14, 130], 32, 'spirit', 0.9) +
          burn('M0 150Q10 118 26 98L32 104Q18 126 0 150Z', 'spirit'),
        { turn: 30, x: 8, y: 6, scale: 0.9 },
      ),
    ),
  // 종 둘을 머리로 단 메 한 쌍. 왼손 것이 조금 크다
  'unique.twinEcho': () =>
    thing(
      move(
        move(
          haft(
            { wood: 'wood', strap: 'leather', trim: 'copper' },
            { top: 86, end: 236, width: 15 },
          ) + bellHead('copper'),
          { turn: 34, flip: true, x: 24, y: 16, scale: 0.8 },
        ) +
          move(
            haft(
              { wood: 'wood', strap: 'redLeather', trim: 'brass' },
              { top: 86, end: 236, width: 15 },
            ) + bellHead('brass'),
            { turn: -34, x: -24, y: 16, scale: 0.8 },
          ) +
          cord('M92 214Q128 250 164 214', 6, 'iron') +
          rivets('brass', 9, [128, 232]) +
          halo([128, 74], 54, 'spirit', 0.9) +
          burn('M128 28L135 62L160 74L135 86L128 122L121 86L96 74L121 62Z', 'spirit') +
          [-1, 1]
            .map((side) =>
              move(
                `${beam(circ(128, 128, 9, 32), 3.5, 'spirit')}${beam(circ(116, 128, 6, 20), 2.5, 'spirit')}`,
                { x: side * 102, y: -28, turn: side * 34 + (side > 0 ? 180 : 0) },
              ),
            )
            .join(''),
        { scale: 0.88 },
      ),
    ),
  // 그을음에 찌든 앞치마. 해진 자락에 불씨가 산다
  'unique.sootApron': () => {
    const body =
      'M88 48Q128 62 168 48L176 90Q182 110 212 116Q206 160 222 208L204 222L196 204L184 236L166 214L152 242L132 220L116 244L98 216L78 236L68 206L52 226L34 206Q50 160 46 116Q74 110 80 90Z'
    return thing(
      cord('M92 56Q80 12 128 12Q176 12 164 56', 10, 'darkLeather') +
        halo([128, 178], 76, 'ember', 0.7) +
        solid(
          body,
          'coal',
          1,
          wash('M20 226Q80 176 128 196T240 206V256H20Z', '#ff5a14', 0.55, 12) +
            fold('M88 140Q78 190 84 226', 12, 0.8) +
            fold('M170 140Q184 180 172 226', 12, 0.8) +
            lit('M94 60Q128 74 162 60', 6, 0.35),
        ) +
        beam(
          'M34 206L52 226L68 206L78 236L98 216L116 244L132 220L152 242L166 214L184 236L196 204L204 222L222 208',
          3.5,
          'ember',
        ) +
        stitch('M94 62L87 96Q80 114 60 122M162 62L169 96Q176 114 196 122', '#8b7a66') +
        form('M44 112Q128 142 214 112L216 136Q128 168 42 136Z', 'darkLeather', 1) +
        solid('M94 62Q128 76 162 62L168 98Q150 116 128 122Q106 116 88 98Z', 'darkIron', 1) +
        carve('M108 82L126 92L118 104M126 92L148 80', 4) +
        beam('M96 170L112 184L104 200M112 184L128 178M170 164L158 180L166 192', 3, 'ember') +
        solid('M106 120H150V160H106ZM117 131V149H139V131Z', 'rust', 0) +
        sparks([128, 196], 96, 14, 'ember', 3),
    )
  },
  // 단 쇠막대를 두 손이 흔들림 없이 쥔다
  'unique.steadyHands': () => {
    const hand = () =>
      // 손목이 벌어진 목, 손등, 막대를 감아쥔 손가락 넷
      solid(
        'M28 158Q74 172 120 158L128 226Q74 248 18 226Z',
        'darkIron',
        1,
        dark('M20 224Q74 244 126 224', 14, 0.5, 5),
      ) +
      form('M24 152Q74 168 124 152L125 170Q74 186 22 170Z', 'brass', 0) +
      form('M18 214Q74 236 128 214L130 230Q74 252 16 230Z', 'brass', 0) +
      carve('M44 188L58 206L74 188L90 206L104 188', 4) +
      solid('M34 92Q74 80 114 92L118 154Q74 168 30 154Z', 'hide', 2) +
      solid('M46 108Q74 98 102 108L98 140Q74 152 50 140Z', 'iron', 1) +
      rivets('brass', 5, [74, 124]) +
      [35, 61, 87, 113]
        .map((x, n) => {
          const y = [58, 50, 50, 58][n]
          return (
            solid(
              `M${x - 13} ${y + 10}Q${x} ${y - 8} ${x + 13} ${y + 10}V${y + 46}Q${x} ${y + 60} ${x - 13} ${y + 46}Z`,
              'hide',
              1,
            ) +
            form(
              `M${x - 11} ${y + 12}Q${x} ${y + 2} ${x + 11} ${y + 12}V${y + 26}Q${x} ${y + 32} ${x - 11} ${y + 26}Z`,
              'brass',
              0,
            )
          )
        })
        .join('')
    return thing(
      move(
        halo([128, 78], 64, 'ember', 0.9) +
          cord('M12 80H244', 25, 'iron', 1) +
          burn('M104 66H152V94H104Z', 'white') +
          burn('M8 67H24V93H8ZM232 67H248V93H232Z', 'ember') +
          move(hand(), { x: -10, scale: 0.94 }) +
          move(
            move(hand(), { x: -10, scale: 0.94 }).replaceAll('"in', '"on').replaceAll('#in', '#on'),
            { flip: true },
          ),
        { turn: -7, scale: 0.92, y: 4 },
      ),
    )
  },
  // 귀를 황동 덮개로 막고 띠로 조인 두건
  'unique.deafHood': () => {
    const cup = () =>
      form(circ(48, 124, 40, 46), 'darkLeather', 2) +
      form(circ(46, 124, 31, 36), 'brass', 2) +
      carve(`${circ(46, 124, 20, 24)}M46 108V140M34 124H58`, 4) +
      rivets('gold', 4, [46, 94], [46, 154])
    return thing(
      solid(
        'M128 18Q196 22 202 104Q204 144 192 170Q210 190 214 226Q172 246 128 244Q84 246 42 226Q46 190 64 170Q52 144 54 104Q60 22 128 18Z',
        'linen',
        2,
        fold('M96 190Q86 214 90 242', 11) +
          fold('M166 190Q174 214 168 242', 11) +
          dark('M196 110Q200 150 184 176', 18, 0.5, 6),
      ) +
        stitch('M128 22Q124 40 128 60', '#6b4a2c', 4) +
        hole('M128 72Q168 78 168 116Q164 158 128 184Q92 158 88 116Q88 78 128 72Z') +
        cord(
          'M128 72Q168 78 168 116Q164 158 128 184Q92 158 88 116Q88 78 128 72Z',
          12,
          'leather',
          1,
        ) +
        cord('M46 92Q60 34 128 34Q196 34 210 92', 15, 'leather', 1) +
        stitch('M54 84Q70 36 128 36Q186 36 202 84') +
        cord('M56 162Q84 212 128 212Q172 212 200 162', 12, 'leather', 1) +
        solid('M108 196H148V228H108ZM118 205V219H138V205Z', 'brass', 0) +
        twice(cup),
    )
  },
  // 숯가지 관 아래로 불씨 구멍이 난 검은 너울
  'unique.motherVeil': () => {
    const veil =
      'M128 44Q190 48 200 112Q204 150 226 210L208 226L194 212L176 240L156 222L128 246L100 222L80 240L62 212L48 226L30 210Q52 150 56 112Q66 48 128 44Z'
    const face = 'M128 82Q170 88 172 132Q170 178 128 206Q86 178 84 132Q86 88 128 82Z'
    return thing(
      halo([128, 92], 108, 'ember', 0.6) +
        cord(
          'M76 74L48 40L50 16M60 54L34 48M98 58L88 18M158 58L170 16L182 10M180 74L210 42L206 18M198 54L224 52M128 56L128 16',
          11,
          'coal',
          1,
        ) +
        solid(
          veil,
          'coal',
          2,
          fold('M72 120Q66 180 54 220', 11, 0.8) +
            fold('M184 120Q190 180 202 220', 11, 0.8) +
            soft('M72 100Q86 62 124 56', 9, '#c89a86', 0.4, 4),
        ) +
        hole(face, '#120503') +
        halo([128, 150], 62, 'ember', 0.9) +
        // 얼굴 앞에 드리운 얇은 천
        soft(
          'M98 96Q92 150 104 190M113 88Q108 150 116 200M128 86V204M143 88Q148 150 140 200M158 96Q164 150 152 190',
          7,
          '#1a0f0d',
          0.95,
          1.2,
        ) +
        cord(
          'M128 82Q170 88 172 132Q170 178 128 206Q86 178 84 132Q86 88 128 82Z',
          9,
          'redLeather',
          1,
        ) +
        beam(
          'M30 210L48 226L62 212L80 240L100 222L128 246L156 222L176 240L194 212L208 226L226 210',
          3,
          'ember',
        ) +
        solid('M60 88Q128 34 196 88L190 106Q128 60 66 106Z', 'coal', 1) +
        beam('M74 88Q128 52 182 88', 3, 'ember') +
        burn('M128 46L140 64L128 84L116 64Z', 'ember') +
        burn(
          `${circ(50, 18, 5)}${circ(88, 20, 5)}${circ(182, 14, 5)}${circ(206, 20, 5)}${circ(36, 48, 4)}${circ(222, 52, 4)}${circ(128, 18, 5)}${circ(68, 172, 5, 7)}${circ(196, 184, 5, 7)}`,
          'ember',
        ),
    )
  },
  // 재에 묻힌 신과 뒤에 남은 발자국
  'unique.ashSoles': () =>
    thing(
      soft(
        'M40 196Q28 168 52 150M30 214Q10 196 24 176M214 200Q236 182 226 160',
        13,
        '#a49c92',
        0.75,
        5,
      ) +
        move(
          solid(
            'M96 40Q124 52 156 36L152 110Q160 136 190 150Q226 164 230 196H76Q72 168 86 142Q98 110 96 40Z',
            'ashCloth',
            2,
            fold('M100 128Q126 142 154 124', 9, 0.6) + dark('M152 50Q148 108 160 134', 14, 0.4, 6),
          ) +
            cord('M94 62L156 88M156 60L98 92M96 118L160 118M88 142L170 134', 9, 'darkLeather', 0) +
            form('M70 192H234Q240 214 228 224H78Q64 214 70 192Z', 'darkLeather', 1) +
            stitch('M80 202H226', '#d6cfc4') +
            solid('M186 146Q224 160 231 194H178Q174 166 186 146Z', 'bone', 1) +
            solid('M88 28Q126 46 164 24L162 46Q126 62 90 48Z', 'hide', 1),
          { x: 4, y: -22, scale: 0.98 },
        ) +
        // 발밑에 이는 재와 그 속의 불씨
        solid(
          'M22 236Q10 214 34 206Q42 186 66 196Q86 182 104 200Q126 186 146 202Q172 186 190 204Q216 192 224 212Q246 220 236 238Q184 248 128 246Q70 248 22 236Z',
          'ashCloth',
          2,
          wash('M20 228H240V256H20Z', '#ff6a1e', 0.35, 8) +
            soft(
              'M48 214Q66 204 84 216M110 212Q130 202 150 214M176 214Q196 206 212 220',
              6,
              '#fff6ea',
              0.5,
              3,
            ),
        ) +
        burn(
          `${circ(70, 226, 4, 3)}${circ(122, 230, 5, 3)}${circ(170, 224, 4, 3)}${circ(204, 230, 4, 3)}`,
          'ember',
        ) +
        sparks([60, 176], 44, 6, 'ember', 9),
    ),
  // 밑창이 풀무다. 뒤꿈치 주둥이로 바람을 뿜는다
  'unique.bellowsSoles': () =>
    thing(
      soft(
        'M66 200Q30 190 6 200M64 214Q36 214 12 226M66 188Q42 172 20 172',
        7,
        '#d8f2ff',
        0.85,
        2,
      ) +
        move(
          solid(
            'M92 22Q124 36 160 18L156 92Q164 116 192 128Q230 142 234 164H78Q76 138 88 114Q98 84 92 22Z',
            'redLeather',
            2,
            fold('M98 104Q128 116 156 100', 9, 0.6) + dark('M156 24Q152 90 166 116', 14, 0.45, 6),
          ) +
            form('M86 14Q124 32 166 10L165 32Q124 50 88 36Z', 'brass', 0) +
            cord('M96 74L156 66M88 122L166 112', 11, 'leather') +
            rivets('brass', 7, [128, 70], [130, 117]) +
            solid('M188 126Q230 142 236 166H180Q176 142 188 126Z', 'brass', 1) +
            carve('M196 140Q212 146 220 158', 3) +
            // 주름
            ['M72 160H240L250 178H64Z', 'M64 178H250L240 196H74Z', 'M72 194H242L250 212H62Z']
              .map((d, n) => solid(d, n === 1 ? 'darkLeather' : 'leather', 1))
              .join('') +
            form('M60 208H254L248 232H68Z', 'darkIron', 1) +
            form('M66 154H242L244 166H64Z', 'brass', 0) +
            rivets('brass', 4.5, [84, 220], [120, 220], [156, 220], [192, 220], [228, 220]) +
            form('M70 176L44 182L36 176V212L44 206L70 210Z', 'brass', 1),
          { x: 0, y: 4, scale: 0.98 },
        ),
    ),
  // 둥근 띠에 주머니 일곱. 하나는 비어 입을 벌렸다
  'unique.sevenPouches': () => {
    const pouch = (x: number, y: number, turn: number, empty = false) =>
      move(
        solid(
          'M92 96H164L176 150Q172 178 128 180Q84 178 80 150Z',
          empty ? 'darkLeather' : 'leather',
          2,
          dark('M84 160Q128 186 172 160', 14, 0.5, 5),
        ) +
          (empty
            ? hole('M94 98Q128 84 162 98Q128 122 94 98Z') +
              cord('M94 98Q128 84 162 98Q128 122 94 98Z', 6, 'hide')
            : solid('M84 88Q128 76 172 88L168 126Q128 146 88 126Z', 'hide', 1) +
              rivets('brass', 10, [128, 128])),
        { x: x - 128, y: y - 132, turn, scale: 0.62 },
      )
    return thing(
      move(
        cord(
          'M40 92Q34 26 128 26Q222 26 216 92Q212 206 128 212Q44 206 40 92Z',
          22,
          'darkLeather',
          1,
        ) +
          stitch('M40 92Q34 26 128 26Q222 26 216 92Q212 206 128 212Q44 206 40 92Z') +
          pouch(76, 44, -18) +
          pouch(180, 44, 18) +
          pouch(38, 104, 12) +
          pouch(218, 104, -12) +
          pouch(66, 170, 6) +
          pouch(190, 170, -6) +
          pouch(128, 204, 0, true) +
          solid('M106 8H150V50H106ZM117 18V40H139V18Z', 'brass', 1) +
          cord('M112 29H142', 7, 'steel'),
        { scale: 0.92, y: 2 },
      ),
    )
  },
  // 큰 고리에 못물 국자를 질러 찬 죔쇠
  'unique.ladleBuckle': () =>
    thing(
      form(
        'M16 106Q44 116 70 114V162Q44 166 16 158L6 132ZM240 106Q212 116 186 114V162Q212 166 240 158L250 132Z',
        'darkLeather',
        1,
      ) +
        stitch(
          'M20 116Q40 124 66 123M20 148Q40 154 66 152M236 116Q216 124 190 123M236 148Q216 154 190 152',
        ) +
        form(circ(128, 134, 84) + circ(128, 134, 55), 'rust', 2) +
        form(circ(128, 134, 76) + circ(128, 134, 62), 'brass', 1) +
        rivets('iron', 8, [128, 64], [58, 134], [198, 134], [128, 204]) +
        move(
          cord('M128 10V160', 15, 'iron', 1) +
            cord('M128 14Q128 -6 146 0Q160 8 148 22', 10, 'iron') +
            form('M116 118H140V150H116Z', 'brass', 0) +
            solid(
              'M78 156H178Q184 218 128 224Q72 218 78 156Z',
              'iron',
              2,
              dark('M84 200Q128 236 172 200', 18, 0.6, 6),
            ) +
            form(circ(128, 158, 52, 17), 'darkIron', 0) +
            form(circ(128, 159, 43, 11), 'water', 0) +
            halo([128, 160], 40, 'frost', 0.8),
          { turn: 34, x: 2, y: 4, scale: 0.96 },
        ) +
        wash(circ(104, 88, 14), '#120a04', 0.5, 5),
    ),
  // 쪼개지기 직전의 인장. 금 사이로 열이 샌다
  'unique.brokenSeal': () =>
    thing(
      move(
        solid(
          'M128 6Q168 8 170 44Q168 66 148 78L146 112H110L108 78Q88 66 86 44Q88 8 128 6Z',
          'stone',
          2,
        ) +
          form('M100 78H156L162 96H94Z', 'gold', 1) +
          solid(
            'M96 98H160L176 142Q214 160 216 188Q210 226 128 228Q46 226 40 188Q42 160 80 142Z',
            'stone',
            2,
            dark('M60 172Q128 198 200 170', 14, 0.5, 6),
          ) +
          form(circ(128, 194, 90, 40), 'gold', 1) +
          solid(circ(128, 194, 74, 30), 'coal', 0) +
          carve('M128 170V218M88 194H168M98 178L158 210M158 178L98 210', 4) +
          // 떨어져 나간 조각과 금
          halo([150, 130], 80, 'ember', 0.9) +
          hole('M176 142L222 160L230 216L186 224L172 200L186 184L168 166Z', '#15181d') +
          burn(
            'M116 4L130 30L120 50L138 74L124 98L146 122L132 148L160 170L148 194L172 236L138 198L148 172L118 150L130 124L110 100L124 76L106 52L116 30Z',
            'ember',
          ) +
          move(
            solid('M180 146L218 160L226 210L190 218L178 200L192 184L174 168Z', 'stone', 1) +
              form('M190 218L226 210L222 196L186 204Z', 'gold', 0),
            { x: 20, y: 8, turn: 8 },
          ),
        { turn: 20, x: -4, y: 4, scale: 0.9 },
      ) + sparks([178, 150], 60, 9, 'ember', 6),
    ),
  // 아무것도 새기지 않은 흰 패와 그 옆의 새김칼
  'unique.blankTag': () =>
    thing(
      halo([116, 134], 108, 'spirit', 0.6) +
        move(
          cord('M128 66Q82 50 86 20Q96 0 120 10M128 66Q176 46 168 14L184 4', 8, 'redLeather') +
            solid(
              'M80 70L104 50H152L176 70L182 222L156 242L128 236L100 244L74 224Z',
              'bone',
              1,
              soft(
                'M96 80Q92 150 98 230M116 70Q122 150 116 236M152 76Q160 150 152 230',
                3,
                '#8a6e44',
                0.55,
                1,
              ) + dark('M180 80V224L128 240', 12, 0.4, 5),
            ) +
            form(circ(128, 74, 13), 'gold', 0) +
            hole(circ(128, 74, 6)) +
            `<path d="M98 106H158V214H98Z" fill="none" stroke="#7d6238" stroke-opacity=".7" stroke-width="3" stroke-dasharray="10 8"/>` +
            soft('M112 124L144 116M110 160L146 150', 8, '#fff', 0.5, 4),
          { turn: -10, x: -22, y: 2, scale: 0.96 },
        ) +
        move(
          form('M118 20H138V60L132 92H124L118 60Z', 'steel', 0) +
            form('M112 88H144V104H112Z', 'brass', 0) +
            cord('M128 112V214', 21, 'wood', 1) +
            scratch('M124 116V206', 0.4) +
            form('M116 206H140V228L128 236L116 228Z', 'brass', 0),
          { turn: 202, x: 76, y: 14, scale: 0.82 },
        ),
    ),
}
