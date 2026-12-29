// 등불과 문앞 마을의 여덟 사람. 옷과 쓴 것과 지닌 것은 3D의 몸(src/render/build/townFolkMesh.ts)과 같다.
// 등불은 짙은 쪽빛 밤에 등 하나가 얼굴을 비추고, 문앞은 갑옷과 핏빛 천이다.
import { circ, dark, fold, lit, rivets, scratch, soft, solid, stitch, wash } from '../itemBrush.ts'
import { cord, form, halo, type Icons, move, scene, smoke } from '../paint.ts'
import {
  behind,
  cape,
  fist,
  hair,
  head,
  keys,
  lantern,
  mail,
  maul,
  neck,
  plates,
  shoulders,
  tinted,
} from '../portraitBrush.ts'

/** 밤빛으로 가라앉힌 쪽빛 천 */
const night = (body: string) => tinted(body, 'brightness(.7) saturate(1.1)')
/** 바랜 붉은 천 */
const faded = (body: string) => tinted(body, 'brightness(.66) saturate(.8)')
/** 묻힌 거리의 지붕과 창 */
const street = (windows: string) =>
  `${behind(
    solid(
      'M-10 260V120L24 84L58 120V150H78V96L110 64L142 96V160H166V108L200 70L236 108V130H270V260Z',
      'indigo',
      0,
    ),
    0.32,
  )}<path d="${windows}" fill="#d99a4a" opacity=".6"/>`
/** 문앞에 세운 창대 */
const spears = (...at: readonly number[]) =>
  behind(
    at
      .map(
        (x) =>
          cord(`M${x} 262V40`, 6, 'wood') +
          form(`M${x} 4L${x + 9} 34L${x} 46L${x - 9} 34Z`, 'steel', 0),
      )
      .join(''),
    0.5,
  )

export const icons: Icons = {
  // 심지. 챙이 선 보닛과 구불한 흰 머리의 노부인. 장대 끝의 등이 오른뺨을 비춘다
  'npc.lampElder': () =>
    scene(
      '#0c1222',
      '#3d4566',
      street('M12 140h10v14h-10zM100 110h9v13h-9zM194 118h10v14h-10z') +
        cord('M214 262L210 26Q208 12 224 14', 8, 'darkIron', 1) +
        lantern(222, 62, 1.15) +
        neck('paleFlesh', 16) +
        night(solid(shoulders(88, 200), 'indigo', 2)) +
        faded(cape(82, 240, 'madder', stitch('M52 236Q128 262 204 236', '#d8b08a', 2.6))) +
        solid('M108 176L128 200L148 176L142 168H114Z', 'paleLinen', 0) +
        form(circ(128, 206, 10), 'brass', 1) +
        form(circ(128, 206, 4), 'resin', 0) +
        // 귀밑의 구불한 머리
        hair(
          'M88 92Q66 104 72 126Q62 140 74 156Q70 172 86 178Q100 170 94 154Q102 138 92 124Q98 108 88 92Z',
          'whiteHair',
          'M80 108Q88 118 80 130M80 142Q90 152 82 166',
        ) +
        hair(
          'M168 92Q190 104 184 126Q194 140 182 156Q186 172 170 178Q156 170 162 154Q154 138 164 124Q158 108 168 92Z',
          'whiteHair',
          'M176 108Q168 118 176 130M176 142Q166 152 174 166',
        ) +
        head({
          skin: 'paleFlesh',
          temple: 40,
          cheek: 42,
          jaw: 31,
          tip: 14,
          jawAt: 142,
          chin: 159,
          from: 'right',
          glow: '#ffb45e',
          power: 0.6,
          eye: 9.5,
          open: 3.4,
          iris: '#5d6c84',
          brow: '#cfc9bd',
          thick: 3.4,
          frown: -3,
          arch: 9,
          nose: [120, 10, 1],
          mouth: [12, 3, 4],
          lip: '#8f4238',
          blush: 0.35,
          age: 3,
          look: 0.5,
          ears: 0,
        }) +
        hair(
          'M86 94Q84 58 128 54Q172 58 170 94Q158 72 128 64Q98 72 86 94Z',
          'whiteHair',
          'M112 62Q98 70 92 82M144 62Q158 70 164 82',
        ) +
        night(
          solid(
            'M88 60Q86 14 128 10Q170 14 168 60Q128 44 88 60Z',
            'indigo',
            2,
            fold('M106 18Q100 34 100 48M150 18Q156 34 156 48', 5),
          ) +
            // 앞으로 선 챙
            solid(
              'M62 92Q58 52 96 44Q128 34 160 44Q198 52 194 92Q180 66 128 62Q76 66 62 92Z',
              'indigo',
              2,
              lit('M74 72Q96 50 128 47', 4, 0.4, 2),
            ),
        ) +
        faded(
          solid('M88 54Q128 38 168 54L169 62Q128 46 87 62Z', 'madder', 0) +
            solid('M168 50Q186 32 196 42Q196 56 176 60Q194 68 188 80Q174 78 166 62Z', 'madder', 1),
        ) +
        cord('M76 88Q82 150 118 166M180 88Q174 150 138 166', 4, 'madder'),
      [214, 70],
    ),

  // 바리. 눈을 감고 놋그릇 소리를 듣는다. 놋쇠 테 둥근 모자와 단추 달린 조끼
  'npc.lampSmith': () =>
    scene(
      '#0f1424',
      '#4a4660',
      street('M30 132h10v14h-10zM206 116h10v14h-10z') +
        halo([40, 90], 110, 'straw', 0.55) +
        maul('wood', 'iron') +
        neck('tanFlesh', 27) +
        tinted(
          solid(
            shoulders(110, 194),
            'linen',
            2,
            fold('M48 214Q36 244 40 290M208 214Q220 244 216 290', 10),
          ),
          'brightness(.72) saturate(.6)',
        ) +
        faded(
          solid(
            'M80 190L108 180L128 216L148 180L176 190L186 294H70Z',
            'madder',
            2,
            fold('M100 204Q94 250 98 290M156 204Q162 250 158 290', 7),
          ),
        ) +
        rivets('brass', 5.5, [128, 228], [128, 250]) +
        move(
          head({
            skin: 'tanFlesh',
            temple: 44,
            cheek: 45,
            jaw: 33,
            tip: 17,
            jawAt: 140,
            chin: 160,
            from: 'left',
            glow: '#ffd88a',
            power: 0.55,
            eye: 10,
            shut: 'rest',
            brow: '#1a1210',
            thick: 7,
            frown: -2,
            arch: 9,
            nose: [122, 14, 3],
            mouth: [13, 2, 5],
            blush: 0.25,
            age: 1,
            stubble: 0.25,
            ears: 1.35,
          }) +
            // 다듬은 턱수염. 뺨은 비었다
            hair(
              'M106 152Q128 146 150 152Q154 176 128 190Q102 176 106 152Z',
              'darkHair',
              'M118 156Q118 172 124 184M138 156Q138 172 132 184',
            ) +
            hair(
              'M128 130Q112 125 98 134Q92 140 84 134Q90 150 110 145Q122 142 128 137Q134 142 146 145Q166 150 172 134Q164 140 158 134Q144 125 128 130Z',
              'darkHair',
              'M104 139H120M136 139H152',
              0,
            ) +
            hair(
              'M82 88Q78 104 84 120L92 96ZM174 88Q178 104 172 120L164 96Z',
              'darkHair',
              'M84 94V110M172 94V110',
              0,
            ) +
            night(
              solid(
                'M80 78Q74 22 128 18Q182 22 176 78Q128 60 80 78Z',
                'indigo',
                2,
                fold('M104 24Q96 44 96 62M152 24Q160 44 160 62', 6),
              ),
            ) +
            solid(
              'M79 70Q128 50 177 70L178 86Q128 66 78 86Z',
              'brass',
              1,
              dark('M80 82Q128 62 176 82', 2.4, 0.6, 1),
            ),
          { turn: -11, x: 6, y: 2 },
        ) +
        // 귀에 댄 놋그릇
        solid(
          'M8 118Q12 92 40 84Q70 82 74 106Q76 132 56 148Q30 158 14 142Z',
          'brass',
          2,
          soft('M20 118Q28 98 48 94', 5, '#fff', 0.55, 2) + dark('M62 98Q74 118 56 142', 6, 0.5, 3),
        ) +
        cord('M66 90Q80 114 58 144', 5, 'gold') +
        soft('M4 76Q14 62 30 58M-4 62Q8 44 28 40', 3, '#ffe2a0', 0.7, 0.9) +
        fist(38, 166, 'tanFlesh', 0.92) +
        tinted(
          solid('M18 184H60L66 262H12Z', 'linen', 2, fold('M32 196V250M48 196V250', 6)),
          'brightness(.72) saturate(.6)',
        ),
      [50, 90],
    ),

  // 초롱. 옆으로 넘어간 챙모자와 주근깨, 놀란 눈의 아이. 등 뒤 시렁에 등이 줄지어 있다
  'npc.lampGrocer': () =>
    scene(
      '#10152a',
      '#5a4a3c',
      cord('M14 262V8M242 262V8M-4 16H260M-4 128H260', 8, 'wood', 1) +
        lantern(34, 62, 1.1) +
        lantern(222, 62, 1.1) +
        lantern(30, 172, 1.05) +
        lantern(226, 172, 1.05) +
        neck('flesh', 15) +
        tinted(
          solid(
            shoulders(80, 202),
            'ochre',
            2,
            fold('M72 218Q64 246 66 290M184 218Q192 246 190 290', 8),
          ),
          'brightness(.8) saturate(.75)',
        ) +
        cord('M92 200L86 290M164 200L170 290', 11, 'leather') +
        night(
          solid(
            'M92 172Q128 160 164 172Q176 190 162 204Q128 218 94 204Q80 190 92 172Z',
            'indigo',
            2,
            fold('M94 186Q128 204 162 186', 6),
          ),
        ) +
        move(
          head({
            skin: 'flesh',
            temple: 44,
            cheek: 45,
            jaw: 34,
            tip: 13,
            jawAt: 134,
            chin: 152,
            from: 'below',
            glow: '#ffb45e',
            power: 0.45,
            eye: 11,
            open: 6.6,
            iris: '#6a4a1c',
            gaze: -0.5,
            brow: '#3c2418',
            thick: 4,
            frown: -5,
            arch: 8,
            nose: [116, 9, -2],
            mouth: [8, -1, 5],
            lip: '#a4503e',
            blush: 0.5,
            ears: 1.3,
            marks: `<path d="M96 113h.1M103 117h.1M110 113h.1M100 121h.1M146 113h.1M153 117h.1M160 113h.1M156 121h.1M126 108h.1M131 111h.1" stroke="#7a3a1c" stroke-width="3.2" stroke-linecap="round" opacity=".75"/>`,
          }) +
            hair(
              'M82 100Q80 62 124 56Q172 58 174 100Q168 84 158 76L154 92L144 74L132 88L122 74L108 92L102 76Q88 84 82 100Z',
              'darkHair',
              'M112 62Q100 72 96 84M148 64Q160 74 164 86',
            ) +
            tinted(
              solid(
                'M80 68Q62 20 118 12Q178 2 210 32Q222 56 190 72Q128 52 80 68Z',
                'ochre',
                2,
                fold('M112 18Q98 36 98 54M150 12Q160 30 156 54M186 20Q194 40 184 60', 7),
              ) +
                solid(
                  'M72 82Q96 52 142 58Q170 62 178 78Q128 68 84 92Q72 94 72 82Z',
                  'ochre',
                  1,
                  dark('M80 88Q124 66 174 78', 5, 0.5, 2),
                ),
              'brightness(.82) saturate(.8)',
            ),
          { scale: 0.94, y: 8, turn: 3 },
        ),
      [128, 200],
    ),

  // 문갑. 높은 모자와 턱까지 선 깃 사이의 길고 마른 얼굴. 손에 든 등이 아래에서 비춘다
  'npc.lampKeeper': () => {
    const chest = [0, 1, 2, 3]
      .flatMap((row) =>
        [0, 1].map((side) => {
          const [x, y] = [side ? 196 : -6, 62 + row * 46]
          return (
            solid(`M${x} ${y}H${x + 66}V${y + 40}H${x}Z`, 'wood', 0) +
            form(`M${x + 22} ${y + 16}H${x + 44}V${y + 24}H${x + 22}Z`, 'brass', 0)
          )
        }),
      )
      .join('')
    return scene(
      '#0c1020',
      '#38405c',
      behind(chest, 0.55) +
        halo([128, 230], 130, 'ember', 0.6) +
        neck('paleFlesh', 17) +
        night(
          solid(
            shoulders(92, 200),
            'indigo',
            2,
            fold('M64 216Q54 246 56 290M192 216Q202 246 200 290', 9),
          ),
        ) +
        solid('M112 180L128 214L144 180L138 172H118Z', 'paleLinen', 0) +
        move(
          head({
            skin: 'paleFlesh',
            temple: 36,
            cheek: 36,
            jaw: 23,
            tip: 11,
            jawAt: 150,
            chin: 174,
            from: 'below',
            glow: '#ff9d4a',
            power: 0.6,
            eye: 8.5,
            open: 2.8,
            iris: '#7a8794',
            brow: '#8f8c86',
            thick: 5,
            frown: 0,
            arch: 11,
            nose: [130, 10, 4],
            mouth: [12, -1, 2.6],
            lip: '#7c4038',
            blush: 0.05,
            age: 2,
            gaunt: 0.9,
            ears: 1,
          }) +
            // 귀밑으로 기른 잿빛 구레나룻
            hair(
              'M90 78Q80 104 86 140Q92 152 100 146Q94 120 98 88ZM166 78Q176 104 170 140Q164 152 156 146Q162 120 158 88Z',
              'ashHair',
              'M90 96V136M166 96V136',
              0,
            ) +
            night(
              solid(
                'M92 74Q88 10 84 -30H172Q168 10 164 74Q128 60 92 74Z',
                'indigo',
                2,
                fold('M106 -24Q108 20 108 60M150 -24Q148 20 148 60', 7),
              ) +
                solid(
                  'M56 74Q92 54 128 54Q164 54 200 74Q204 88 184 86Q128 66 72 86Q52 88 56 74Z',
                  'indigo',
                  1,
                  lit('M66 74Q98 60 128 59', 3, 0.4, 1.4),
                ),
            ) +
            faded(solid('M90 46Q128 34 166 46L165 66Q128 52 91 66Z', 'madder', 1)),
          { y: 16, scale: 0.86 },
        ) +
        // 선 깃
        night(
          solid(
            'M80 134Q66 160 72 206L118 222Q92 186 90 144Z',
            'indigo',
            2,
            lit('M80 142Q72 170 80 200', 3, 0.5, 1.2),
          ) + solid('M176 134Q190 160 184 206L138 222Q164 186 166 144Z', 'indigo', 2),
        ) +
        rivets('brass', 4.5, [98, 232], [158, 232]) +
        lantern(60, 206, 1.15) +
        fist(60, 158, 'paleFlesh', 0.62),
      [128, 220],
    )
  },

  // 빗장. 붉은 볏의 챙투구, 눈썹을 가른 흉터, 짧게 깎은 잿빛 수염의 수비대장
  'npc.gateElder': () =>
    scene(
      '#220c0c',
      '#7a3a30',
      spears(14, 44, 212, 242) +
        cord('M226 262L220 70', 10, 'wood', 1) +
        solid('M220 -2L232 46L224 74H214L208 46Z', 'steel', 1, dark('M221 6V68', 3, 0.5, 1)) +
        form('M226 58Q246 50 250 66Q240 66 228 74Z', 'steel', 0) +
        solid('M214 78H230L236 118L222 108L212 118Z', 'madder', 1) +
        faded(
          solid(
            'M20 296Q14 200 66 182H190Q242 200 236 296Z',
            'madder',
            2,
            fold('M40 210Q26 250 30 290M216 210Q230 250 226 290', 10),
          ),
        ) +
        neck('tanFlesh', 29) +
        solid(
          'M66 196Q128 178 190 196L186 296H70Z',
          'steel',
          2,
          lit('M84 206Q80 240 86 280', 7, 0.45, 3) +
            dark('M128 200V290', 5, 0.6, 1.6) +
            scratch('M96 230l22 14M150 248l16 -10'),
        ) +
        plates('steel', 'brass') +
        move(plates('steel', 'brass'), { flip: true }) +
        move(
          head({
            skin: 'tanFlesh',
            temple: 44,
            cheek: 46,
            jaw: 37,
            tip: 18,
            jawAt: 142,
            chin: 162,
            from: 'left',
            glow: '#f0dcc8',
            power: 0.35,
            eye: 9,
            open: 3.6,
            iris: '#53646c',
            brow: '#8b8780',
            thick: 8,
            frown: 6,
            arch: 5,
            nose: [122, 14, 3],
            blush: 0.2,
            age: 2,
            marks:
              soft('M158 74L146 122', 3.6, '#5f1c14', 0.95, 0.7) +
              soft('M160 74L148 122', 1.6, '#f0c0a8', 0.7, 0.5),
          }) +
            hair(
              'M82 110Q88 130 106 132Q118 127 128 131Q138 127 150 132Q168 130 174 110Q180 146 162 166L128 184L94 166Q76 146 82 110Z',
              'ashHair',
              'M94 138Q96 154 108 168M112 148Q112 164 120 176M144 148Q144 164 136 176M162 138Q160 154 148 168',
            ) +
            soft('M110 144Q128 141 146 144', 4.6, '#22090a', 0.95, 0.8) +
            hair(
              'M128 129Q110 125 96 141Q112 146 128 138Q144 146 160 141Q146 125 128 129Z',
              'ashHair',
              'M106 137H120M136 137H150',
              0,
            ) +
            wash('M80 74H176V92Q128 82 80 92Z', '#050304', 0.65, 4) +
            // 볏이 선 챙투구
            solid(
              'M118 34Q96 4 74 14Q86 -12 128 -14Q170 -12 182 14Q160 4 138 34Z',
              'madder',
              2,
              fold('M104 -4Q114 12 122 30M128 -12V30M152 -4Q142 12 134 30', 5),
            ) +
            solid(
              'M82 66Q82 24 128 20Q174 24 174 66Z',
              'steel',
              2,
              lit('M92 56Q94 34 116 28', 6, 0.55, 2.4) + dark('M128 22V62', 4, 0.5, 1.4),
            ) +
            solid(
              'M50 82Q68 62 128 58Q188 62 206 82Q198 92 176 84Q128 74 80 84Q58 92 50 82Z',
              'steel',
              1,
              lit('M64 78Q98 64 128 63', 3, 0.5, 1.2),
            ) +
            rivets('brass', 3.4, [92, 66], [116, 61], [140, 61], [164, 66]),
          { scale: 0.9, y: 14 },
        ),
      [70, 70],
    ),

  // 굽쇠. 사슬 두건을 젖히고 가죽 모자를 썼다. 말상의 긴 턱, 수염 자국, 부러졌던 코
  'npc.gateSmith': () =>
    scene(
      '#1d1210',
      '#8a4c30',
      spears(20, 52) +
        halo([236, 210], 120, 'ember', 0.8) +
        maul('darkLeather', 'steel') +
        neck('paleFlesh', 27) +
        mail(shoulders(120, 194), [0, 170, 256, 296]) +
        solid(
          'M82 210H174L182 296H74Z',
          'leather',
          2,
          fold('M100 224Q96 254 100 290M156 224Q160 254 156 290', 7),
        ) +
        cord('M84 214L70 190M172 214L186 190', 11, 'leather') +
        rivets('brass', 5, [86, 218], [170, 218]) +
        move(plates('steel', 'iron'), { x: -10, y: 6, scale: 0.94 }) +
        move(plates('steel', 'iron'), { flip: true, x: 10, y: 6, scale: 0.94 }) +
        // 목에 젖혀 둔 사슬 두건
        mail(
          'M90 166Q72 172 74 194Q90 222 128 222Q166 222 182 194Q184 172 166 166Q154 188 128 189Q102 188 90 166Z',
          [60, 150, 196, 230],
        ) +
        head({
          skin: 'paleFlesh',
          temple: 39,
          cheek: 39,
          jaw: 33,
          tip: 20,
          jawAt: 152,
          chin: 178,
          from: 'right',
          glow: '#ff9d58',
          power: 0.5,
          eye: 8,
          open: [3.8, 2.2],
          iris: '#4b4a34',
          brow: '#241812',
          thick: 7,
          frown: 2,
          arch: 4,
          nose: [130, 13, 8],
          mouth: [18, 1, 4],
          blush: 0.15,
          age: 1,
          gaunt: 0.45,
          stubble: 0.6,
          ears: 1.2,
          look: 0.3,
        }) +
        hair(
          'M88 80Q84 96 88 114L96 92ZM168 80Q172 96 168 114L160 92Z',
          'darkHair',
          'M90 88V104M166 88V104',
          0,
        ) +
        solid(
          'M84 84Q78 32 128 28Q178 32 172 84Q128 66 84 84Z',
          'leather',
          2,
          dark('M128 30V68', 3, 0.7, 1) +
            dark('M104 34Q96 54 98 74M152 34Q160 54 158 74', 2.6, 0.5, 1),
        ) +
        stitch('M88 78Q128 60 168 78', '#c49a68'),
      [210, 180],
    ),

  // 군불. 귀덮개 단 쇠 모자, 두 겹 턱의 넉넉한 얼굴, 김 오르는 냄비와 국자
  'npc.gateGrocer': () =>
    scene(
      '#241a10',
      '#97744a',
      // 등에 멘 이불말이와 큰 냄비
      behind(
        solid(
          'M14 82Q14 58 40 58H216Q242 58 242 82Q242 106 216 106H40Q14 106 14 82Z',
          'linen',
          2,
          fold('M60 60Q54 82 60 104M196 60Q202 82 196 104', 5),
        ) + solid(circ(128, 190, 116, 92), 'iron', 2, dark(circ(128, 190, 98, 76), 5, 0.6, 2)),
        0.6,
      ) +
        neck('flesh', 30) +
        tinted(
          solid(
            shoulders(112, 194),
            'ochre',
            2,
            dark(
              'M20 226Q128 246 236 226M18 250Q128 270 238 250M40 206Q128 226 216 206',
              5,
              0.65,
              1.6,
            ) + lit('M20 232Q128 252 236 232M18 256Q128 276 238 256', 3, 0.35, 1.2),
          ),
          'brightness(.86) saturate(.7)',
        ) +
        tinted(
          solid(
            'M78 170Q128 156 178 170Q192 190 174 208Q128 224 82 208Q64 190 78 170Z',
            'madder',
            2,
            fold('M80 188Q128 208 176 188', 7),
          ),
          'brightness(.78) saturate(.85)',
        ) +
        head({
          skin: 'flesh',
          temple: 46,
          cheek: 55,
          jaw: 50,
          tip: 30,
          jawAt: 144,
          chin: 168,
          from: 'left',
          glow: '#ffe4b4',
          power: 0.4,
          eye: 7.5,
          open: 3,
          iris: '#3a2a16',
          gaze: 0.5,
          brow: '#3a2418',
          thick: 7,
          frown: -3,
          arch: 7,
          nose: [120, 18, -2],
          mouth: [15, 5, 7],
          lip: '#a34a38',
          blush: 0.75,
          age: 1,
          ears: 0,
          look: 0.4,
          stubble: 0.12,
          marks:
            soft('M100 158Q130 172 160 157', 5, '#4a1c10', 0.6, 2) +
            soft('M104 153Q130 164 156 152', 4, '#ffe4c4', 0.35, 2),
        }) +
        // 귀덮개와 모자
        solid(
          'M70 82L92 84Q90 116 84 140Q72 146 66 134Q62 104 70 82Z',
          'leather',
          1,
          stitch('M76 90Q72 112 76 132', '#caa06c', 2.2),
        ) +
        solid(
          'M186 82L164 84Q166 116 172 140Q184 146 190 134Q194 104 186 82Z',
          'leather',
          1,
          stitch('M180 90Q184 112 180 132', '#caa06c', 2.2),
        ) +
        solid(
          'M68 88Q64 30 128 24Q192 30 188 88Q128 66 68 88Z',
          'steel',
          2,
          lit('M82 70Q84 42 112 34', 7, 0.5, 3) + dark('M128 26V72', 3.4, 0.55, 1.2),
        ) +
        rivets('iron', 3.6, [82, 78], [104, 71], [152, 71], [174, 78]) +
        // 국자
        cord('M214 262L206 158', 8, 'wood', 1) +
        cord('M206 158L204 130', 6, 'steel') +
        solid(
          'M174 104H236Q236 138 205 140Q174 138 174 104Z',
          'steel',
          2,
          soft('M184 112Q186 128 198 133', 4, '#fff', 0.5, 2),
        ) +
        form(circ(205, 104, 31, 7), 'hide', 0) +
        fist(212, 206, 'flesh', 0.84) +
        smoke(
          'M186 100Q176 66 200 46Q188 20 214 -8Q206 26 222 44Q236 70 224 100Z',
          '#e8ddca',
          0.45,
        ),
      [80, 60],
    ),

  // 뒤주. 콧등을 가린 뾰족투구 아래 꺼진 눈, 허리까지 흰 수염, 등의 붉은 방패
  'npc.gateKeeper': () =>
    scene(
      '#170d10',
      '#5b3a3c',
      spears(240, 212) +
        // 방패. 왼쪽 어깨 뒤로 솟는다
        move(
          solid('M46 30H130V230H46Z', 'steel', 1) +
            faded(
              solid('M56 40H120V220H56Z', 'madder', 1, fold('M72 44V216M104 44V216', 5, 0.35)),
            ) +
            form(circ(88, 120, 15), 'steel', 1),
          { turn: -8, x: -26, y: 14 },
        ) +
        mail(shoulders(96, 198), [20, 176, 236, 296]) +
        faded(
          solid(
            'M84 200Q128 220 172 200L176 296H80Z',
            'madder',
            2,
            fold('M96 214V290M160 214V290', 6),
          ),
        ) +
        move(plates('steel', 'brass'), { x: 8, y: 6, scale: 0.92 }) +
        move(plates('steel', 'brass'), { flip: true, x: -8, y: 6, scale: 0.92 }) +
        move(
          mail('M76 78Q62 130 72 184Q128 206 184 184Q194 130 180 78Z', [56, 76, 200, 206]) +
            head({
              skin: 'paleFlesh',
              temple: 38,
              cheek: 38,
              jaw: 25,
              tip: 12,
              jawAt: 142,
              chin: 160,
              from: 'right',
              glow: '#e8d2c0',
              power: 0.3,
              eye: 8,
              open: 2.4,
              iris: '#8fa0aa',
              brow: '#e6e0d2',
              thick: 9,
              frown: -2,
              arch: 6,
              nose: [124, 12, 2],
              blush: 0.15,
              age: 3,
              gaunt: 0.6,
              ears: 0,
            }) +
            hair(
              'M90 118Q104 132 116 130Q128 126 140 130Q152 132 166 118Q174 150 168 186Q160 232 140 262Q128 270 116 262Q96 232 88 186Q82 150 90 118Z',
              'whiteHair',
              'M100 140Q98 196 118 250M116 150Q114 204 126 258M140 150Q142 204 132 258M156 140Q158 196 140 250',
              2,
            ) +
            soft('M116 146Q128 143 140 146', 4, '#2a0d08', 0.9, 0.9) +
            hair(
              'M128 130Q112 126 100 140Q94 152 92 166Q108 156 118 148Q126 142 128 138Q130 142 138 148Q148 156 164 166Q162 152 156 140Q144 126 128 130Z',
              'whiteHair',
              'M106 144Q100 152 98 158M150 144Q156 152 158 158',
            ) +
            // 뾰족투구와 콧등 가리개
            solid(
              'M80 80Q80 36 112 8L128 -34L144 8Q176 36 176 80Q128 62 80 80Z',
              'steel',
              2,
              lit('M92 66Q94 38 118 10', 6, 0.5, 2.4) +
                dark('M128 -20V60', 3, 0.5, 1.2) +
                scratch('M146 34l12 12M104 46l8 10'),
            ) +
            solid('M119 66H137L135 122L128 128L121 122Z', 'steel', 1) +
            solid('M78 72Q128 52 178 72L179 86Q128 66 77 86Z', 'brass', 1) +
            rivets('gold', 3, [92, 75], [128, 66], [164, 75]),
          { y: 16, scale: 0.88 },
        ) +
        keys(204, 226, 0.7),
      [190, 60],
    ),
}
