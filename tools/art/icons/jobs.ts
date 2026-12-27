// 직업 넷의 초상과 문장. 초상은 허리까지의 반신이고, 넷 다 깊은 두건과 황동 보안대를 쓴다. 얼굴은 그리지 않는다.
// 옷과 무기의 생김은 3D의 몸(04의 10절)과 같다. 두건의 높이, 어깨의 폭, 무기의 방향이 저마다 달라 윤곽만으로 갈린다.
import {
  circ,
  dark,
  fold,
  lit,
  rivets,
  scratch,
  soft,
  solid,
  stitch,
  wash,
  within,
} from '../itemBrush.ts'
import {
  burn,
  carve,
  cord,
  flame,
  form,
  halo,
  type Icons,
  move,
  type SkinId,
  scene,
  smoke,
  sparks,
  thing,
} from '../paint.ts'
import { blade, lance, weight } from './jobWeapons.ts'
import { arc, blaze, chain, drop, hammer, ripple, streak } from './skills.ts'

/**
 * 두건 속. 깊은 그늘, 코와 입을 덮은 천, 가로로 트인 보안대. 가운데는 (128, 104)이다.
 * `glow`는 보안대의 검은 유리에 비친 빛이고 `rim`은 두건의 가장자리다
 */
const visage = (glow: string, rim: SkinId, mask: SkinId = 'cloth') => {
  const mouth = 'M128 50Q172 54 171 106Q168 146 128 164Q88 146 85 106Q84 54 128 50Z'
  return (
    `<path d="${mouth}" fill="#060507"/>` +
    within(
      mouth,
      solid(
        'M84 118Q128 130 172 118V150Q152 172 128 172Q104 172 84 150Z',
        mask,
        1,
        fold('M94 132Q128 146 162 132M102 148Q128 160 154 148', 6, 0.6),
      ) +
        // 끈과 쇠 보안대. 눈 대신 가로로 트인 검은 유리 하나다
        form('M78 88H178V104H78Z', 'darkLeather', 0) +
        solid(
          'M88 82Q128 72 168 82L170 112Q150 120 138 117L128 108L118 117Q106 120 86 112Z',
          'darkIron',
          1,
          lit('M92 85Q128 76 164 85', 3, 0.6, 1.2),
        ) +
        form('M94 89Q128 82 162 89V105Q128 98 94 105Z', 'brass', 0) +
        `<path d="M99 92Q128 86 157 92V101Q128 95 99 101Z" fill="#050608"/>` +
        soft('M104 98Q128 92 152 98', 3.4, glow, 0.95, 1.4) +
        soft('M103 93Q112 90 122 90', 2, '#ffffff', 0.8, 0.7) +
        rivets('gold', 2.4, [91, 97], [165, 97]) +
        wash('M80 44H176V88Q128 70 80 88Z', '#000', 0.7, 7) +
        wash('M142 60H180V170H150Z', '#000', 0.5, 9),
    ) +
    cord(mouth, 7, rim, 0)
  )
}

/** 쇠로 굳은 왼팔. 보는 쪽에서는 오른쪽이다 */
const ironArm = (path: string, seams: string) =>
  solid(path, 'darkIron', 2, lit(seams, 3, 0.4, 1.6)) + carve(seams, 3)
/** 세워 쥔 주먹. 자루는 위아래로 지난다 */
const fist = (x: number, y: number, skin: SkinId, turn = 0, scale = 1) =>
  move(
    solid('M108 106Q128 98 146 108L150 148Q130 158 110 150Q102 128 108 106Z', skin, 1) +
      [0, 1, 2, 3]
        .map((i) => {
          const at = 104 + i * 12
          return solid(
            `M108 ${at}Q128 ${at - 5} 148 ${at}Q155 ${at + 6} 148 ${at + 11}Q128 ${at + 14} 108 ${at + 11}Q101 ${at + 6} 108 ${at}Z`,
            skin,
            0,
            dark(`M106 ${at + 11}H150`, 3, 0.55, 1),
          )
        })
        .join('') +
      solid('M104 108Q112 96 126 102Q132 112 124 120Q110 124 104 108Z', skin, 0),
    { x: x - 128, y: y - 128, turn, scale },
  )
/** 몸을 조금 줄여 무기와 배경이 보이게 한다 */
const figure = (body: string) => move(body, { scale: 0.86, y: 20 })

// ── 담금장이: 오른어깨에 걸친 종메 ──
const quencher = () =>
  scene(
    '#0b2230',
    '#3d7f92',
    smoke('M-10 210Q60 150 128 190T270 150V270H-10Z', '#9fd0d8', 0.35) +
      halo([50, 48], 118, 'ember', 0.95) +
      sparks([34, 70], 80, 16, 'ember', 4) +
      figure(
        // 몸: 아마색 자락과 가죽 앞치마
        solid(
          'M22 290Q28 206 78 184H180Q228 204 236 290Z',
          'paleLinen',
          2,
          fold('M60 210Q50 244 54 290M196 208Q208 240 204 290', 10),
        ) +
          ironArm(
            'M190 190Q226 196 238 230L250 290H200L190 240Z',
            'M198 214Q216 208 234 222M200 238Q218 232 242 246M202 264Q222 258 248 270',
          ) +
          solid(
            'M84 196H172Q184 236 182 290H74Q74 236 84 196Z',
            'leather',
            2,
            fold('M104 220Q98 250 102 290M154 220Q160 250 156 290', 8, 0.5) +
              wash('M136 196H190V290H146Z', '#0a0402', 0.28, 10),
          ) +
          stitch('M90 204H166') +
          cord('M88 198L82 176M168 198L174 176', 10, 'darkLeather', 1) +
          rivets('brass', 5, [90, 204], [166, 204]) +
          // 어깨를 덮은 두건 자락
          solid(
            'M36 216Q50 172 88 158H168Q208 172 220 216Q176 230 128 214Q82 230 36 216Z',
            'paleLinen',
            2,
            fold('M78 176Q62 196 60 218M128 176V210M178 176Q194 196 196 218', 8) +
              dark('M44 218Q86 228 128 212Q176 228 214 216', 10, 0.45, 4),
          ) +
          solid(
            'M128 24Q184 26 188 92Q192 138 172 166Q150 182 128 182Q106 182 84 166Q64 138 68 92Q72 26 128 24Z',
            'paleLinen',
            1,
            fold(
              'M104 34Q84 58 80 96M152 34Q172 58 176 96M96 160Q82 146 80 128M160 160Q174 146 176 128',
              7,
              0.5,
            ),
          ) +
          visage('#ff9a3c', 'paleLinen') +
          // 앞치마에 단 방울 셋
          [108, 128, 148]
            .map(
              (x, i) =>
                cord(`M${x} 226V236`, 3, 'iron') +
                solid(
                  `M${x - 8} ${250 + (i % 2) * 3}Q${x - 8} 236 ${x} 235Q${x + 8} 236 ${x + 8} ${250 + (i % 2) * 3}Z`,
                  'brass',
                  1,
                ),
            )
            .join(''),
      ) +
      // 오른어깨에 걸친 종메
      cord('M54 62L112 262', 13, 'wood', 1) +
      scratch('M66 110L88 186', 0.4) +
      cord('M92 194L112 262', 17, 'darkLeather', 1) +
      move(
        solid(
          'M62 92L82 78H174L194 92V152L174 166H82L62 152Z',
          'iron',
          2,
          dark('M66 156H190', 18, 0.55, 6) + lit('M80 88H172', 6, 0.6),
        ) +
          form('M98 72H158L162 80V164L158 172H98L94 164V80Z', 'brass', 1) +
          carve('M128 88L142 122L128 156L114 122Z', 4) +
          rivets('gold', 4, [104, 84], [152, 84], [104, 160], [152, 160]) +
          burn('M60 88L74 80V164L60 156Q54 122 60 88Z', 'ember') +
          form('M194 88L182 80V164L194 156Q200 122 194 88Z', 'steel', 0),
        { x: -74, y: -66, turn: -22, scale: 0.72 },
      ) +
      fist(100, 222, 'hide', -16),
    [60, 60],
  )

// ── 풀무잡이: 뾰족한 두건, 등의 손풀무, 비스듬히 겨눈 불대 ──
const bellows = () =>
  scene(
    '#3a1008',
    '#c4481c',
    halo([222, 50], 150, 'ember', 1) +
      flame(
        'M206 78C200 40 220 24 214 -10C236 6 236 -4 246 -20H290V110C262 96 240 104 206 78Z',
        'ember',
        0.95,
      ) +
      flame(
        'M212 72C214 48 230 40 230 14C244 26 250 20 266 6V92C246 84 232 88 212 72Z',
        'white',
        0.8,
      ) +
      figure(
        // 등에 진 손풀무: 널 두 장과 가죽 주름 넷
        solid(
          'M20 64Q26 44 48 42L92 60V226L48 240Q26 236 20 216Z',
          'leather',
          2,
          fold('M34 52V230M50 48V234M66 54V230M80 58V226', 7, 0.7),
        ) +
          solid(
            'M6 56Q14 34 34 36L40 44V234L34 244Q14 244 6 222Z',
            'wood',
            1,
            scratch('M18 70V210M27 60V220', 0.35),
          ) +
          form('M2 82H44V94H2ZM2 186H44V198H2Z', 'brass', 0) +
          rivets('gold', 4, [12, 88], [34, 88], [12, 192], [34, 192]) +
          // 긴 외투
          solid(
            'M52 290Q48 210 92 186H166Q210 206 210 290Z',
            'brick',
            2,
            fold('M84 206Q74 244 80 290M176 206Q188 244 182 290', 10),
          ) +
          solid('M108 190H150L160 290H98Z', 'darkLeather', 1, fold('M128 200V290', 7)) +
          solid(
            'M92 186L118 178L112 290H70Q72 226 92 186ZM166 186L140 178L148 290H192Q188 226 166 186Z',
            'brick',
            1,
            fold('M100 200Q92 240 92 290M158 200Q168 240 170 290', 7),
          ) +
          form('M60 250H206V266H60Z', 'darkLeather', 0) +
          form('M116 244H142V272H116ZM122 250V266H136V250Z', 'brass', 1) +
          ironArm(
            'M176 196Q206 202 214 226L196 262Q174 250 168 226Z',
            'M178 212Q194 210 208 224M176 230Q190 232 202 244',
          ) +
          // 불씨통
          halo([54, 240], 52, 'ember', 0.8) +
          form('M30 222H80L74 268H36Z', 'darkIron', 1) +
          burn('M38 230H72L70 240H40Z', 'white') +
          carve('M44 248V262M55 248V262M66 248V262', 5) +
          solid(
            'M66 212Q80 172 104 164H152Q180 174 194 212Q160 222 128 208Q98 222 66 212Z',
            'brick',
            2,
            fold('M96 178Q84 196 84 214M128 178V206M162 178Q174 196 176 214', 7),
          ) +
          // 높고 뾰족한 두건
          solid(
            'M116 -12Q134 -2 146 26Q180 46 182 98Q184 138 166 164Q148 180 128 180Q108 180 90 164Q72 138 74 98Q76 48 106 28Q116 8 116 -12Z',
            'brick',
            1,
            fold(
              'M120 0Q120 30 104 48Q86 64 84 98M138 26Q168 48 172 96M100 162Q86 146 84 128M156 162Q170 146 172 128',
              7,
              0.55,
            ),
          ) +
          visage('#ffb13c', 'brick', 'darkLeather'),
      ) +
      // 두 손으로 겨눈 불대
      cord('M46 268Q24 236 60 214Q90 200 96 226', 12, 'darkLeather', 1) +
      move(
        lance(
          'broad',
          { main: 'iron', trim: 'brass', strap: 'leather', wood: 'wood' },
          'ember',
          276,
        ),
        { turn: 46, x: 18, y: 48, scale: 1.04 },
      ) +
      fist(100, 222, 'hide', 46) +
      fist(154, 170, 'darkIron', 46) +
      sparks([212, 60], 100, 26, 'ember', 6),
    [214, 60],
  )

// ── 사슬꾼: 어깨 사이에 묻힌 두건, 큰 어깨받이, 비스듬한 사슬과 추 ──
const pauldron = (flip: boolean) =>
  move(
    solid(
      'M-8 226Q-8 150 52 136Q92 132 106 162Q104 200 84 222Q38 246 -8 226Z',
      'iron',
      2,
      dark('M0 224Q44 240 84 218', 16, 0.55, 6) + lit('M8 170Q34 140 74 142', 7, 0.55),
    ) +
      solid(
        'M-4 176Q10 142 56 138Q90 136 102 160Q50 156 -4 200Z',
        'steel',
        1,
        dark('M0 194Q50 158 100 162', 7, 0.5, 3),
      ) +
      form('M-8 216Q40 236 90 210L86 224Q40 250 -8 232Z', 'brass', 0) +
      rivets('brass', 5.5, [14, 206], [44, 212], [74, 202], [30, 166], [66, 154]),
    { flip },
  )
const chainer = () =>
  scene(
    '#1d2a1e',
    '#728a62',
    halo([60, 210], 110, 'ember', 0.55) +
      // 뒤에서 도는 사슬
      soft('M-10 60Q60 0 140 14T268 86', 22, '#e8ffd8', 0.25, 6) +
      chain([-14, 74], [62, 22], 5, 10, 'darkIron') +
      chain([62, 22], [176, 14], 7, 10, 'darkIron') +
      chain([176, 14], [268, 66], 6, 10, 'darkIron') +
      figure(
        solid(
          'M2 290Q4 206 60 178H196Q252 206 254 290Z',
          'quilt',
          2,
          fold('M74 210Q66 250 70 290M182 210Q190 250 186 290', 10),
        ) +
          stitch('M94 200L164 270M162 200L92 270M128 200L186 258M128 200L70 258', '#c6d2ae', 2.4) +
          solid('M86 236H170L178 290H78Z', 'leather', 1, fold('M112 244V290M146 244V290', 6)) +
          pauldron(false) +
          pauldron(true) +
          // 낮은 두건
          solid(
            'M128 50Q178 52 182 110Q186 152 166 180Q148 194 128 194Q108 194 90 180Q70 152 74 110Q78 52 128 50Z',
            'quilt',
            1,
            fold('M106 58Q86 80 82 116M150 58Q170 80 174 116', 7, 0.5),
          ) +
          move(visage('#d7ff9a', 'quilt', 'leather'), { y: 18 }) +
          // 어깨에서 허리로 감은 굵은 사슬 두 줄
          chain([204, 172], [96, 288], 7, 13, 'iron') +
          chain([232, 190], [128, 300], 7, 13, 'iron'),
      ) +
      // 앞으로 늘어뜨린 추
      chain([30, 134], [52, 172], 3, 11, 'steel') +
      move(weight('broad', { main: 'iron', trim: 'brass' }, 2, 'ember'), {
        x: -66,
        y: 82,
        turn: 10,
        scale: 0.68,
      }) +
      fist(28, 126, 'hide', -28, 1.06) +
      sparks([70, 236], 70, 12, 'ember', 8),
    [110, 70],
  )

// ── 날벼림이: 낮게 웅크린 몸, 뒤로 날리는 띠, 거꾸로 쥔 끌날 ──
const FINE = { main: 'steel', trim: 'brass', strap: 'redLeather', wood: 'wood' } as const
const edger = () =>
  scene(
    '#10182c',
    '#5670a4',
    soft(
      'M-10 40Q90 70 270 20M-10 96Q80 116 270 84M-10 168Q60 176 270 158',
      7,
      '#bcd4ff',
      0.28,
      3,
    ) +
      halo([128, 190], 120, 'frost', 0.4) +
      figure(
        // 뒤로 날리는 띠 두 가닥
        solid(
          'M150 150Q196 128 214 92Q232 66 268 60V82Q240 88 230 112Q212 152 160 172Z',
          'ochre',
          1,
          fold('M166 158Q208 134 224 100Q238 78 266 72', 6),
        ) +
          solid(
            'M158 170Q206 160 226 136Q246 118 270 120V140Q248 140 236 156Q212 182 164 188Z',
            'ochre',
            1,
            fold('M170 178Q212 170 232 146Q248 130 268 130', 6),
          ) +
          solid(
            'M58 290Q48 222 88 190H164Q206 214 200 290Z',
            'indigo',
            2,
            fold('M92 214Q80 250 88 290M160 212Q174 248 168 290M128 206V290', 8),
          ) +
          // 가슴을 가로지른 띠와 허리의 감개
          cord('M84 200L172 272M172 200L84 272', 13, 'darkLeather', 1) +
          form(circ(128, 236, 13), 'steel', 1) +
          carve('M120 236H136', 4) +
          move(
            solid(
              'M128 30Q180 32 180 94Q184 138 166 164Q148 178 128 178Q108 178 90 164Q72 138 76 94Q76 32 128 30Z',
              'indigo',
              1,
              fold('M104 38Q86 58 84 92M152 38Q170 58 172 92', 6, 0.5),
            ) + visage('#9fd4ff', 'indigo', 'ochre'),
            { x: -8, y: 24, turn: -7 },
          ) +
          solid(
            'M74 206Q92 180 112 182Q128 194 148 180Q170 182 180 204Q152 222 126 214Q98 222 74 206Z',
            'ochre',
            1,
            fold('M86 202Q128 218 170 200', 6),
          ) +
          // 팔뚝을 감고 앞으로 엇갈린 두 손
          solid(
            'M34 236Q44 200 74 196L104 236L72 268Q42 262 34 236Z',
            'indigo',
            2,
            dark('M44 246Q66 262 90 246', 10, 0.5, 4),
          ) +
          ironArm(
            'M222 236Q212 200 184 196L152 236L186 268Q214 262 222 236Z',
            'M206 216L176 240M214 238L188 256',
          ) +
          cord('M56 252L88 224M66 262L98 236', 7, 'ochre', 0),
      ) +
      move(blade('broad', FINE, 0, 'ember'), { turn: -62, x: -46, y: 52, scale: 0.78 }) +
      move(blade('broad', FINE, 0, 'ember'), { turn: 62, x: 46, y: 52, scale: 0.78 }) +
      fist(110, 222, 'hide', -62) +
      fist(146, 222, 'darkIron', 62) +
      sparks([30, 130], 70, 10, 'ember', 3) +
      sparks([226, 130], 70, 10, 'ember', 7),
    [128, 90],
  )

// ── 문장. 황동 테의 둥근 쇠판에 새긴 연장 ──
const seal = (ground: SkinId, body: string) =>
  thing(
    form(`${circ(128, 128, 116)}${circ(128, 128, 92)}`, 'brass', 1) +
      solid(circ(128, 128, 96), ground, 1, wash(circ(128, 150, 90), '#000', 0.35, 14)) +
      carve(circ(128, 128, 104), 3) +
      rivets('gold', 6, [128, 24], [232, 128], [128, 232], [24, 128]) +
      body,
  )

export const icons: Icons = {
  'portrait.job.quencher': quencher,
  'portrait.job.bellows': bellows,
  'portrait.job.chain': chainer,
  'portrait.job.edge': edger,
  // 물에 담근 메
  'emblem.job.quencher': () =>
    seal(
      'blueLeather',
      move(hammer(true), { turn: 0, y: -10, scale: 0.7 }) +
        solid(
          'M44 172Q64 154 84 170T126 170T168 170T212 170Q196 214 128 220Q60 214 44 172Z',
          'water',
          1,
        ) +
        ripple([128, 172], 52, 7, 'frost'),
    ),
  // 풀무와 불
  'emblem.job.bellows': () =>
    seal(
      'redLeather',
      flame(blaze([128, 120], 100, 88, 4, 5), 'ember') +
        flame(blaze([128, 118], 56, 56, 3, 2), 'white', 0.9) +
        solid(
          'M70 158Q70 128 118 118H138Q186 128 186 158Q184 196 128 204Q72 196 70 158Z',
          'leather',
          2,
          fold('M82 148Q128 168 174 148M80 168Q128 188 176 168', 7, 0.7),
        ) +
        form(
          'M66 146Q80 116 118 108H138Q176 116 190 146L180 154Q164 128 138 124H118Q92 128 76 154Z',
          'wood',
          1,
        ) +
        form('M114 84H142L138 122H118Z', 'brass', 1),
    ),
  // 둥글게 두른 사슬과 추
  'emblem.job.chain': () =>
    seal(
      'quilt',
      [0, 1, 2, 3, 4, 5]
        .map((i) => {
          const at = (k: number): [number, number] => [
            128 + 68 * Math.cos((k * Math.PI) / 3 - 1.2),
            128 + 68 * Math.sin((k * Math.PI) / 3 - 1.2),
          ]
          return i === 5 ? '' : chain(at(i), at(i + 1), 2, 9, 'steel')
        })
        .join('') +
        move(weight('broad', { main: 'steel', trim: 'brass' }, 0, 'ember'), { y: 2, scale: 0.52 }),
    ),
  // 엇갈린 두 끌날
  'emblem.job.edge': () => {
    return seal(
      'indigo',
      burn(arc([128, 128], 74, 200, 340, 9), 'frost') +
        move(blade('broad', FINE, 0, null), { turn: -38, x: -8, y: 4, scale: 0.72 }) +
        move(blade('broad', FINE, 0, null), { turn: 38, x: 8, y: 4, scale: 0.72 }) +
        burn(streak([84, 206], [172, 206], 5) + drop([128, 60], 6), 'ember'),
    )
  },
}
