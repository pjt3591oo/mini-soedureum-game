// 숯막과 더미 마을의 여덟 사람. 옷과 쓴 것과 지닌 것은 3D의 몸(src/render/build/townFolkMesh.ts)과 같다.
// 숯막은 검은 천과 두건에 아래에서 비치는 잉걸빛, 더미는 덧댄 쇠판과 녹에 흐린 구릿빛이다.
import { circ, dark, fold, lit, rivets, scratch, soft, solid, stitch, wash } from '../itemBrush.ts'
import { carve, cord, form, halo, type Icons, move, scene, smoke, sparks } from '../paint.ts'
import {
  behind,
  braid,
  cape,
  dyed,
  hair,
  head,
  keys,
  maul,
  neck,
  plates,
  rusty,
  shoulders,
  tinted,
} from '../portraitBrush.ts'

/** 불탄 나무줄기. 뒤에 흐리게 선다 */
const trunks = (path: string) => behind(cord(path, 15, 'coal', 1), 0.55)
/** 쌓아 놓은 솥의 둥근 등 */
const pots = (...at: readonly (readonly [number, number, number])[]) =>
  behind(
    at
      .map(([x, y, r]) =>
        solid(
          `M${x - r} ${y}Q${x - r} ${y - r * 1.1} ${x} ${y - r * 1.1}Q${x + r} ${y - r * 1.1} ${x + r} ${y}L${x + r * 0.8} ${y + r}H${x - r * 0.8}Z`,
          'rust',
          2,
        ),
      )
      .join(''),
    0.5,
  )
/** 그을린 천. cloth보다 검다 */
const sooty = (body: string) => tinted(body, 'brightness(.62) sepia(.25)')

export const icons: Icons = {
  // 솔매. 재를 막는 넓은 머릿수건을 쓴 마른 노파, 어깨 너머로 솟은 고무래
  'npc.kilnElder': () =>
    scene(
      '#1c1512',
      '#6b4a34',
      trunks('M22 -8L30 250M78 -8L70 120M236 -8L228 260') +
        smoke('M-10 90Q50 40 110 80T260 50V150H-10Z', '#8b8178', 0.35) +
        halo([226, 236], 130, 'ember', 0.75) +
        // 고무래. 머리가 화면 위에 걸린다
        cord('M222 262L206 34', 10, 'wood', 1) +
        form('M168 26L240 14L243 32L171 44Z', 'darkIron', 1) +
        cord('M176 44L178 60M192 41L194 57M208 39L210 55M224 36L226 52', 7, 'darkIron') +
        // 등으로 드리운 머릿수건
        solid(
          'M70 92Q56 150 34 214Q80 240 128 236Q176 240 222 214Q200 150 186 92Z',
          'ashCloth',
          2,
          fold('M74 120Q66 170 52 218M182 120Q190 170 204 218', 9) +
            wash('M84 110H172V240H84Z', '#0a0605', 0.75, 9),
        ) +
        neck('tanFlesh', 17) +
        sooty(solid(shoulders(92, 198), 'cloth', 2)) +
        sooty(cape(84, 236, 'cloth')) +
        form(circ(128, 190, 9), 'brass', 1) +
        head({
          skin: 'tanFlesh',
          temple: 38,
          cheek: 39,
          jaw: 22,
          tip: 9,
          jawAt: 144,
          chin: 168,
          from: 'right',
          glow: '#ff9a4a',
          power: 0.5,
          eye: 8,
          open: 2.4,
          brow: '#d9d3c4',
          thick: 4,
          frown: 1,
          arch: 5,
          nose: [126, 11, 5],
          mouth: [14, -3, 2.4],
          lip: '#6b3a2e',
          blush: 0.1,
          age: 3,
          gaunt: 0.75,
          ears: 0,
          look: -0.4,
        }) +
        // 가르마를 탄 흰 머리와 두 갈래
        hair(
          'M86 92Q86 58 128 54Q170 58 170 92Q160 70 128 66Q96 70 86 92Z',
          'whiteHair',
          'M100 66Q92 74 90 84M156 66Q164 74 166 84',
        ) +
        tinted(
          braid([84, 116], [78, 214], 15, 'whiteHair', 'madder') +
            braid([172, 116], [178, 214], 15, 'whiteHair', 'madder'),
          'brightness(.76)',
        ) +
        solid(
          'M62 128Q58 24 128 20Q198 24 194 128Q184 116 178 92Q172 56 128 56Q84 56 78 92Q72 116 62 128Z',
          'ashCloth',
          2,
          fold('M92 30Q76 58 72 104M128 24Q124 38 126 52M164 30Q180 58 184 104', 7, 0.5) +
            soft('M190 60Q196 90 190 120', 6, '#ff9a4a', 0.5, 4),
        ) +
        sooty(solid('M76 74Q128 44 180 74L181 88Q128 58 75 88Z', 'cloth', 1)),
      [200, 210],
    ),

  // 굴참. 검은 두건에 싸인 넓은 얼굴, 이를 드러낸 웃음, 뺨의 그을음
  'npc.kilnSmith': () =>
    scene(
      '#2c0d05',
      '#d8621c',
      trunks('M20 -8L26 120M52 -8L46 90') +
        halo([26, 214], 140, 'ember', 1) +
        sparks([48, 160], 104, 20, 'ember', 9) +
        maul('wood', 'iron') +
        solid(
          'M76 96Q50 160 40 196Q84 226 128 224Q172 226 216 196Q206 160 180 96Z',
          'coal',
          2,
          fold('M70 140Q62 170 58 200M186 140Q194 170 198 200', 8),
        ) +
        neck('tanFlesh', 32) +
        sooty(
          solid(
            shoulders(124, 194),
            'cloth',
            2,
            fold('M44 214Q36 240 38 290M212 214Q220 240 218 290', 10),
          ),
        ) +
        solid(
          'M70 206Q128 226 186 206L194 290H62Z',
          'darkLeather',
          2,
          fold('M92 226Q88 250 90 290M166 226Q170 250 168 290', 7),
        ) +
        cord('M76 210L62 188M180 210L194 188', 12, 'darkLeather', 1) +
        rivets('iron', 6, [78, 212], [178, 212]) +
        head({
          skin: 'tanFlesh',
          temple: 46,
          cheek: 51,
          jaw: 42,
          tip: 22,
          jawAt: 142,
          chin: 164,
          from: 'left',
          glow: '#ff9240',
          power: 0.6,
          eye: 8.5,
          open: 2.8,
          brow: '#120c0a',
          thick: 10,
          frown: 1,
          arch: 9,
          nose: [120, 19, 1],
          mouth: [20, 7, 5],
          teeth: true,
          blush: 0.55,
          age: 1,
          ears: 0,
          marks:
            wash('M140 104L166 110L158 126L144 120Z', '#080504', 0.6, 4) +
            wash('M96 58L122 54L116 68Z', '#080504', 0.5, 4),
        }) +
        // 귀밑에서 턱을 두른 짧은 수염. 입 둘레는 비었다
        hair(
          'M76 104Q80 130 92 136Q104 128 118 131Q128 135 138 131Q152 128 164 136Q176 130 180 104Q184 146 162 166Q146 178 128 178Q110 178 94 166Q72 146 76 104ZM104 140Q106 158 128 158Q150 158 152 140Q128 134 104 140Z',
          'darkHair',
          'M86 134Q90 152 104 166M170 134Q166 152 152 166M118 162V174M138 162V174',
        ) +
        sooty(
          solid(
            'M56 146Q42 22 128 18Q214 22 200 146Q190 134 184 100Q178 56 128 54Q78 56 72 100Q66 134 56 146Z',
            'cloth',
            2,
            fold('M88 30Q66 60 62 116M128 22V50M168 30Q190 60 194 116', 8, 0.6),
          ),
        ) +
        soft('M52 128Q46 70 76 36', 5, '#ff8a34', 0.6, 3),
      [30, 200],
    ),

  // 머루. 코까지 올린 붉은 가리개와 검은 머릿수건 사이로 눈만 보인다
  'npc.kilnGrocer': () =>
    scene(
      '#141a10',
      '#56633a',
      trunks('M214 -8L222 250M246 -8L240 250M14 -8L20 250') +
        smoke('M-10 20Q60 60 130 30T270 60V120H-10Z', '#a7a78c', 0.3) +
        braid([172, 118], [196, 222], 20, 'darkHair', 'linen') +
        neck('flesh', 19) +
        solid(
          shoulders(96, 196),
          'moss',
          2,
          fold('M60 210Q50 240 52 290M196 210Q206 240 204 290', 9),
        ) +
        // 멜빵에 꽂은 약초
        cord('M54 200L190 288', 14, 'leather', 1) +
        [
          [70, 206, -34],
          [100, 226, -22],
          [132, 246, -30],
        ]
          .map(([x, y, turn]) =>
            move(
              cord(
                'M128 146V108M128 134L112 112M128 134L144 112M128 122L118 98M128 122L138 98',
                6,
                'moss',
              ) +
                form(
                  `${circ(112, 108, 6)}${circ(144, 108, 6)}${circ(128, 98, 7)}`,
                  x === 100 ? 'dusk' : 'moss',
                  0,
                ) +
                cord('M120 146H136', 6, 'linen'),
              { x: x - 128, y: y - 128, turn, scale: 0.95 },
            ),
          )
          .join('') +
        head({
          skin: 'flesh',
          temple: 40,
          cheek: 39,
          jaw: 25,
          tip: 11,
          chin: 158,
          from: 'left',
          glow: '#dfe6b4',
          power: 0.25,
          eye: 11,
          open: 4.6,
          iris: '#5d6b24',
          gaze: -0.9,
          brow: '#1c1210',
          thick: 5,
          frown: 3,
          arch: 8,
          look: 0.8,
          ears: 0,
        }) +
        hair(
          'M86 90Q84 64 112 54H150Q174 66 170 96Q166 78 150 66Q126 80 98 78Q90 82 86 90Z',
          'darkHair',
          'M106 60Q98 70 92 78M150 60Q162 72 166 84',
        ) +
        braid([84, 112], [66, 226], 21, 'darkHair', 'linen') +
        // 입 가리개
        tinted(
          solid(
            'M80 108Q110 104 136 98Q158 104 174 108Q178 138 162 160Q146 182 128 184Q104 180 92 160Q78 138 80 108Z',
            'madder',
            2,
            fold('M88 122Q128 134 168 120M94 142Q128 156 162 140M104 162Q128 172 150 160', 6, 0.5) +
              dark('M136 104Q144 122 138 132', 6, 0.35, 3),
          ),
          'brightness(.74) saturate(.85)',
        ) +
        sooty(
          solid(
            'M76 88Q70 24 128 22Q186 24 180 88Q162 62 128 62Q94 62 76 88Z',
            'cloth',
            2,
            fold('M96 34Q86 52 82 74M130 26Q132 42 130 58M162 36Q172 54 174 74', 6, 0.5),
          ) + solid('M78 86Q64 90 62 104Q58 118 64 128Q74 118 84 100Z', 'cloth', 1),
        ),
      [90, 70],
    ),

  // 가막. 뒤로 처진 뾰족 두건, 크게 뜬 눈, 등에 진 숯섬
  'npc.kilnKeeper': () =>
    scene(
      '#17181c',
      '#59606a',
      smoke('M-10 150Q60 90 130 130T270 100V230H-10Z', '#7f868e', 0.4) +
        // 숯섬
        solid(
          'M20 78Q14 180 40 260H216Q242 180 236 78Z',
          'linen',
          2,
          fold('M44 96Q38 170 56 250M212 96Q218 170 200 250', 9) +
            wash('M20 60H236V260H20Z', '#1a120a', 0.5, 6),
        ) +
        cord('M22 118Q128 100 234 118', 8, 'hide') +
        [
          [44, 66, -20],
          [78, 48, 12],
          [118, 40, -8],
          [160, 44, 16],
          [204, 60, -14],
          [226, 82, 30],
        ]
          .map(([x, y, turn]) =>
            move(form('M92 114L150 108L168 122L160 144L104 148L88 132Z', 'coal', 1), {
              x: x - 128,
              y: y - 128,
              turn,
              scale: 0.72,
            }),
          )
          .join('') +
        neck('paleFlesh', 17) +
        solid(shoulders(88, 200), 'darkLeather', 2) +
        sooty(cape(78, 238, 'cloth')) +
        form(circ(128, 192, 8), 'brass', 1) +
        move(
          head({
            skin: 'paleFlesh',
            temple: 40,
            cheek: 38,
            jaw: 25,
            tip: 12,
            jawAt: 138,
            chin: 156,
            from: 'left',
            glow: '#dfe8f2',
            power: 0.3,
            eye: 9.5,
            open: 5.8,
            iris: '#4a3a22',
            gaze: 0.9,
            brow: '#221813',
            thick: 5,
            frown: -4,
            arch: 7,
            nose: [119, 10, 0],
            mouth: [10, -2, 4],
            blush: 0.2,
            ears: 0,
            look: 0.3,
          }) +
            // 이마로 흘러내린 머리
            hair(
              'M86 92Q86 58 124 52Q166 56 170 90Q160 76 148 70Q150 82 142 90Q136 76 126 70Q120 84 108 88Q110 78 106 72Q94 80 86 92Z',
              'darkHair',
              'M124 58Q112 66 104 78M140 60Q146 70 146 82',
            ) +
            tinted(
              solid(
                'M64 134Q56 34 124 24Q160 10 200 34Q232 56 234 104Q216 76 190 74Q196 108 190 134Q180 122 176 94Q170 58 128 56Q86 58 80 94Q76 122 64 134Z',
                'leather',
                2,
                fold('M100 34Q78 58 72 108M150 26Q184 40 206 68M160 40Q180 60 186 100', 7, 0.55),
              ),
              'brightness(.72) saturate(.55)',
            ),
          { turn: -4, y: 8 },
        ),
      [60, 60],
    ),

  // 두멍. 솥뚜껑을 모자로 썼다. 한 눈을 가늘게 뜨고 재 본다
  'npc.heapElder': () =>
    scene(
      '#1e1610',
      '#7d6040',
      pots([22, 150, 44], [238, 176, 46], [214, 96, 34]) +
        halo([60, 40], 110, 'straw', 0.3) +
        // 검수 막대의 치수 고리
        cord('M42 262L48 76', 9, 'iron', 1) +
        form(circ(48, 82, 10), 'brass', 1) +
        cord(circ(49, 44, 27), 8, 'iron', 1) +
        neck('tanFlesh', 22) +
        solid(shoulders(98, 194), 'leather', 2) +
        plates('rust', 'brass', rusty([60, 194, 14])) +
        move(plates('rust', 'brass'), { flip: true }) +
        solid('M92 206H164L170 280H86Z', 'iron', 1, rusty([104, 240, 20], [156, 262, 18])) +
        rivets('brass', 4.5, [100, 214], [156, 214]) +
        head({
          skin: 'tanFlesh',
          temple: 41,
          cheek: 42,
          jaw: 29,
          tip: 14,
          from: 'left',
          glow: '#ffe2a8',
          power: 0.35,
          eye: 9,
          open: [1, 4.6],
          iris: '#3a3020',
          brow: '#a9a59b',
          thick: 8,
          frown: 3,
          arch: 10,
          nose: [124, 15, 3],
          blush: 0.35,
          age: 3,
          look: 0.5,
        }) +
        hair(
          'M80 84Q70 104 78 134Q90 126 88 92ZM176 84Q186 104 180 134Q168 126 170 92Z',
          'ashHair',
          'M80 96V122M176 96V122',
          0,
        ) +
        // 두 갈래로 갈라진 잿빛 수염
        hair(
          'M80 120Q94 136 112 131Q131 126 152 131Q168 134 178 120Q184 158 172 188Q160 214 146 226Q144 206 133 190Q120 208 108 226Q92 210 84 184Q76 156 80 120Z',
          'ashHair',
          'M96 142Q92 176 108 212M116 150Q112 178 114 204M146 150Q150 178 150 204M164 142Q168 172 154 206',
          2,
        ) +
        soft('M116 147Q131 144 146 147', 4, '#2a0d08', 0.9, 0.9) +
        hair(
          'M131 130Q112 126 98 142Q116 150 131 139Q146 150 164 142Q150 126 131 130Z',
          'ashHair',
          'M108 138H122M140 138H154',
        ) +
        wash('M78 72H180V94Q128 82 78 94Z', '#070403', 0.65, 5) +
        // 솥뚜껑
        solid(
          'M26 78Q34 66 66 60Q88 28 128 26Q168 28 190 60Q222 66 230 78Q226 92 182 88Q128 78 74 88Q30 92 26 78Z',
          'rust',
          2,
          lit('M80 52Q100 34 126 32', 6, 0.5, 3) +
            rusty([178, 60, 18], [60, 76, 14]) +
            scratch('M96 48l18 -8M150 42l14 8'),
        ) +
        carve('M70 62Q128 48 186 62', 3.5) +
        form('M116 28L112 12Q128 2 144 12L140 28Z', 'brass', 1),
      [70, 70],
    ),

  // 거멀. 이마로 민 쇠 가리개와 붉은 수염, 한쪽에만 얹은 큰 어깨판, 뺨의 꿰맨 흉터
  'npc.heapSmith': () =>
    scene(
      '#2b120a',
      '#a5532a',
      pots([20, 100, 40], [30, 190, 46]) +
        halo([232, 150], 120, 'ember', 0.8) +
        sparks([214, 120], 74, 14, 'ember', 6) +
        maul('wood', 'rust', true) +
        neck('flesh', 34) +
        solid(shoulders(122, 192), 'flesh', 2, dark('M54 206Q38 240 42 290', 12, 0.45, 6)) +
        solid(
          'M76 196Q128 226 180 196L190 290H66Z',
          'leather',
          2,
          fold('M96 224Q90 252 94 290M162 224Q168 252 164 290', 8),
        ) +
        stitch('M84 208Q128 230 172 208') +
        solid('M104 236L156 230L160 290H108Z', 'iron', 1, rusty([148, 252, 16])) +
        rivets('brass', 4.5, [114, 246], [148, 242]) +
        solid('M8 250L172 186L176 202L6 272Z', 'darkLeather', 0) +
        move(plates('iron', 'brass', rusty([52, 196, 16], [82, 188, 10])), {
          flip: true,
          scale: 1.24,
          x: -2,
          y: 0,
        }) +
        head({
          skin: 'flesh',
          temple: 45,
          cheek: 47,
          jaw: 40,
          tip: 20,
          jawAt: 142,
          chin: 166,
          from: 'right',
          glow: '#ff9a50',
          power: 0.55,
          eye: 8,
          open: 3.2,
          iris: '#3f5560',
          brow: '#5c2412',
          thick: 9,
          frown: 6,
          arch: 5,
          nose: [122, 16, -5],
          blush: 0.45,
          age: 1,
          ears: 1.15,
          marks:
            soft('M88 104L108 130', 3.4, '#5a1710', 0.9, 0.7) +
            `<path d="M90 111l6 -5M96 119l6 -5M102 127l6 -5" stroke="#a9b0b8" stroke-width="2.4" stroke-linecap="round" fill="none"/>`,
        }) +
        dyed(
          // 부챗살로 벌어진 붉은 수염
          hair(
            'M80 112Q90 130 106 131Q118 126 128 131Q138 126 150 131Q166 130 176 112Q188 150 174 176L160 172L156 194L142 182L128 202L114 182L100 194L96 172L82 176Q68 150 80 112Z',
            'darkHair',
            'M90 134Q86 154 90 168M106 146Q104 166 108 182M128 156V192M150 146Q152 166 148 182M166 134Q170 154 166 168',
            2,
          ) +
            soft('M112 144Q128 140 144 144', 4.6, '#2a0805', 0.95, 0.9) +
            hair(
              'M128 129Q108 124 92 140Q100 150 114 146Q124 144 128 138Q132 144 142 146Q156 150 164 140Q148 124 128 129Z',
              'darkHair',
              'M104 138H120M136 138H152',
            ),
          'red',
        ) +
        solid(
          'M82 84Q78 34 128 30Q178 34 174 84Q158 66 128 66Q98 66 82 84Z',
          'darkLeather',
          2,
          stitch('M128 32V62', '#a9825a', 2.4),
        ) +
        // 밀어 올린 가리개
        solid(
          'M80 60Q76 14 100 4H156Q180 14 176 60Q128 40 80 60Z',
          'iron',
          2,
          rusty([100, 20, 16], [164, 44, 14]) + lit('M88 46Q88 18 104 10', 4, 0.6, 2),
        ) +
        form('M94 26Q128 16 162 26V36Q128 26 94 36Z', 'coal', 0) +
        rivets('brass', 5, [84, 58], [172, 58]),
      [210, 150],
    ),

  // 들깨. 앞으로 묶은 겨자색 머릿수건, 둥근 볼의 웃는 아낙, 등의 기름통
  'npc.heapGrocer': () =>
    scene(
      '#2a1c0a',
      '#a87f35',
      halo([210, 60], 110, 'straw', 0.5) +
        // 기름통
        solid(
          'M150 40Q206 28 250 44Q266 120 248 214H152Q136 120 150 40Z',
          'wood',
          2,
          dark('M178 40Q170 120 180 210M214 40Q222 120 214 210', 4, 0.6, 1.4),
        ) +
        cord('M146 76Q204 66 256 78M146 176Q204 188 254 178', 10, 'darkIron') +
        form('M190 36V16H212V36Z', 'brass', 1) +
        dyed(
          braid([80, 124], [58, 216], 19, 'darkHair', 'linen') +
            braid([176, 124], [198, 216], 19, 'darkHair', 'linen'),
          'red',
        ) +
        neck('flesh', 24) +
        solid(
          shoulders(104, 194),
          'ochre',
          2,
          fold('M52 212Q42 240 44 290M204 212Q214 240 212 290', 9),
        ) +
        cape(86, 232, 'redLeather') +
        solid('M84 246H172V290H84Z', 'iron', 1, rusty([100, 262, 16])) +
        rivets('brass', 4.5, [94, 256], [162, 256]) +
        head({
          skin: 'flesh',
          temple: 44,
          cheek: 52,
          jaw: 41,
          tip: 20,
          jawAt: 138,
          chin: 158,
          from: 'left',
          glow: '#ffe0a0',
          power: 0.35,
          eye: 9.5,
          open: 3.4,
          iris: '#4a3214',
          brow: '#6e3a20',
          thick: 4.5,
          frown: -3,
          arch: 9,
          nose: [118, 13, -1],
          mouth: [19, 8, 6],
          lip: '#b04a36',
          teeth: true,
          blush: 0.8,
          age: 1,
          look: -0.3,
          ears: 0.9,
          marks: soft('M102 158Q128 168 154 158', 4, '#4a1c10', 0.35, 2),
        }) +
        dyed(
          hair(
            'M80 96Q80 62 126 56Q176 60 176 96Q168 76 148 70Q128 64 108 70Q88 76 80 96Z',
            'darkHair',
            'M104 64Q92 72 86 84M150 64Q164 72 170 84',
          ),
          'red',
        ) +
        solid(
          'M76 82Q70 24 128 20Q186 24 180 82Q160 56 128 56Q96 56 76 82Z',
          'ochre',
          2,
          fold('M94 34Q86 52 82 72M162 34Q170 52 174 72', 6, 0.5),
        ) +
        // 앞의 매듭
        solid(
          'M126 42Q104 18 88 26Q84 42 98 50Q112 54 126 48Z',
          'ochre',
          1,
          fold('M94 32Q108 38 122 45', 4),
        ) +
        solid(
          'M130 42Q150 14 168 22Q172 40 158 48Q144 54 130 48Z',
          'ochre',
          1,
          fold('M162 28Q148 36 134 45', 4),
        ) +
        form(circ(128, 46, 9), 'ochre', 1),
      [90, 70],
    ),

  // 너럭. 화면을 채운 어깨, 모난 턱과 작은 눈, 쇠판을 이은 머리쓰개
  'npc.heapKeeper': () =>
    scene(
      '#151719',
      '#59564e',
      // 엎어진 쇳물 바가지의 안쪽
      behind(
        solid(
          'M-10 260V90Q20 -6 128 -8Q236 -6 266 90V260H226V104Q206 34 128 32Q50 34 30 104V260Z',
          'rust',
          2,
          dark('M20 100Q50 20 128 16Q206 20 236 100', 8, 0.5, 4),
        ),
        0.6,
      ) +
        halo([224, 40], 90, 'frost', 0.25) +
        neck('tanFlesh', 40) +
        tinted(solid(shoulders(134, 176), 'blueLeather', 2), 'saturate(.45) brightness(.8)') +
        move(plates('iron', 'brass', rusty([44, 200, 14])), { scale: 1.3, x: 2, y: -8 }) +
        move(plates('rust', 'brass', rusty([60, 194, 16])), {
          flip: true,
          scale: 1.3,
          x: -2,
          y: -8,
        }) +
        solid(
          'M82 190Q128 206 174 190L180 280H76Z',
          'iron',
          2,
          rusty([98, 220, 20], [160, 250, 22]) + lit('M90 200Q128 212 166 200', 4, 0.4),
        ) +
        rivets('brass', 5, [92, 206], [164, 206]) +
        keys(128, 216, 0.72) +
        move(
          head({
            skin: 'tanFlesh',
            temple: 42,
            cheek: 49,
            jaw: 46,
            tip: 30,
            jawAt: 148,
            chin: 168,
            from: 'right',
            glow: '#cfe0ee',
            power: 0.3,
            eye: 6.5,
            open: 2.8,
            brow: '#17100d',
            thick: 11,
            frown: 2,
            arch: 3,
            nose: [124, 20, 0],
            blush: 0.15,
            age: 1,
            gaunt: 0.2,
            ears: 1.25,
          }) +
            // 네모지게 자른 긴 수염
            dyed(
              hair(
                'M76 116Q88 136 104 134Q116 129 128 134Q140 129 152 134Q168 136 180 116Q186 154 176 182L168 208H88L80 182Q70 154 76 116Z',
                'darkHair',
                'M92 144Q90 176 96 202M112 150V204M128 152V204M144 150V204M164 144Q166 176 160 202',
                2,
              ),
              'black',
            ) +
            form('M102 192H154V202H102Z', 'brass', 0) +
            soft('M110 149Q128 147 146 149', 5, '#7a4030', 0.9, 1) +
            dyed(
              hair(
                'M128 131Q106 128 92 146Q110 152 128 142Q146 152 164 146Q150 128 128 131Z',
                'darkHair',
                'M104 142H122M134 142H152',
              ),
              'black',
            ) +
            solid(
              'M80 84Q76 34 128 30Q180 34 176 84Q128 68 80 84Z',
              'iron',
              2,
              dark('M104 34Q98 54 100 74M154 34Q160 54 158 74', 3, 0.7, 1) +
                rusty([94, 56, 13], [166, 66, 13]),
            ) +
            cord('M128 26V70', 9, 'brass', 0) +
            rivets('brass', 3.8, [94, 70], [110, 66], [146, 66], [162, 70]),
          { scale: 0.9, y: -6 },
        ),
      [200, 60],
    ),
}
