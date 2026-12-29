// 바람막이 마을의 네 사람. 부푼 털과 찬 하늘빛이다. 옷과 쓴 것과 지닌 것은 3D의 몸(src/render/build/townFolkMesh.ts)과 같다.
import { circ, dark, fold, lit, rivets, soft, solid, stitch, wash } from '../itemBrush.ts'
import { cord, halo, type Icons, move, scene } from '../paint.ts'
import {
  behind,
  braid,
  dyed,
  fur,
  hair,
  head,
  keys,
  maul,
  neck,
  ring,
  shoulders,
  tinted,
} from '../portraitBrush.ts'

/** 옆으로 부는 바람 */
const gale = (power: number) =>
  soft(
    'M-10 40Q70 26 140 44T270 34M-10 92Q50 80 96 92M180 120Q220 108 270 118M-10 176Q40 166 80 176M190 206Q230 196 270 204',
    3,
    '#d4e2ec',
    power,
    1.6,
  )
/** 떨어지는 싸락눈 */
const sleet = (seed: number) => {
  let path = ''
  for (let i = 0; i < 34; i++) {
    const [x, y] = [(i * 73 + seed * 31) % 256, (i * 47 + seed * 59) % 240]
    path += `M${x} ${y}l5 3`
  }
  return `<path d="${path}" stroke="#e6eef4" stroke-width="2.4" stroke-linecap="round" opacity=".5"/>`
}
const dun = (body: string) => tinted(body, 'brightness(.72) saturate(.7)')

export const icons: Icons = {
  // 높새. 귀를 덮은 높은 털모자, 바람에 옆으로 쏠린 잿빛 수염, 천이 날리는 장대
  'npc.leeElder': () =>
    scene(
      '#131d27',
      '#5d7a8c',
      gale(0.5) +
        cord('M212 262L204 12', 9, 'wood', 1) +
        solid(
          'M205 24Q222 12 236 26Q248 36 266 24V56Q246 66 232 56Q220 48 206 58Z',
          'madder',
          1,
          fold('M220 20Q216 36 220 50M242 34Q238 48 242 60', 5),
        ) +
        neck('tanFlesh', 19) +
        solid(
          shoulders(108, 196),
          'indigo',
          2,
          fold(
            'M50 214Q36 244 38 290M92 226Q84 256 88 290M164 226Q172 256 168 290M206 214Q220 244 218 290',
            9,
          ),
        ) +
        fur(ring(128, 206, 76, 25), 'linen', 11, 3) +
        move(
          head({
            skin: 'tanFlesh',
            temple: 40,
            cheek: 42,
            jaw: 25,
            tip: 12,
            chin: 160,
            from: 'left',
            glow: '#cfe6f6',
            power: 0.45,
            eye: 9,
            open: 2.2,
            iris: '#4d7288',
            brow: '#b9b6ad',
            thick: 8,
            frown: 4,
            arch: 6,
            nose: [124, 12, 6],
            blush: 0.5,
            age: 3,
            gaunt: 0.5,
            look: 0.9,
            ears: 0,
          }) +
            // 바람은 왼쪽에서 분다
            hair(
              'M88 122Q102 136 118 131Q134 126 152 131Q166 132 172 122Q180 140 196 150Q216 160 232 154Q222 174 202 176Q212 184 222 184Q196 200 166 190Q168 198 176 202Q146 206 124 188Q100 170 88 122Z',
              'ashHair',
              'M104 142Q118 172 150 188M124 146Q140 172 180 184M146 144Q162 166 204 172M164 138Q180 156 214 162',
              2,
            ) +
            soft('M120 147Q134 144 148 146', 4, '#2a0d08', 0.9, 0.9) +
            hair(
              'M135 130Q116 126 100 138Q116 148 134 139Q150 146 176 142Q160 126 135 130Z',
              'ashHair',
              'M110 137H126M146 137H164',
            ) +
            dun(
              fur(
                [
                  [84, 74],
                  [84, 88],
                  [84, 128],
                  [74, 146],
                  [62, 138],
                  [62, 92],
                  [66, 74],
                ],
                'hide',
                6,
                4,
              ) +
                fur(
                  [
                    [178, 74],
                    [194, 74],
                    [199, 92],
                    [199, 132],
                    [190, 146],
                    [180, 130],
                    [178, 90],
                  ],
                  'hide',
                  6,
                  5,
                ) +
                fur(
                  [
                    [70, 70],
                    [66, 34],
                    [74, 2],
                    [100, -10],
                    [156, -10],
                    [182, 2],
                    [190, 34],
                    [186, 70],
                    [128, 60],
                  ],
                  'hide',
                  8,
                  2,
                ),
            ) +
            tinted(
              solid('M66 62Q128 42 190 62L189 80Q128 60 67 80Z', 'indigo', 1),
              'brightness(.95)',
            ),
          { scale: 0.92, y: 16 },
        ),
      [60, 80],
    ),

  // 벼리. 털 띠를 이마에 두른 밀짚빛 머리의 여자 대장장이. 내리깐 눈과 곧은 코
  'npc.leeSmith': () =>
    scene(
      '#1a222a',
      '#7f94a0',
      gale(0.3) +
        halo([232, 150], 110, 'ember', 0.8) +
        maul('wood', 'steel', true) +
        neck('paleFlesh', 27) +
        solid(
          shoulders(114, 194),
          'paleFlesh',
          2,
          dark('M52 210Q34 244 38 290M204 210Q222 244 218 290', 12, 0.4, 6),
        ) +
        dun(
          fur(
            [
              [60, 206],
              [96, 188],
              [160, 188],
              [196, 206],
              [206, 262],
              [200, 300],
              [56, 300],
              [50, 262],
            ],
            'hide',
            8,
            7,
          ),
        ) +
        solid(
          'M86 212H170L176 294H80Z',
          'darkLeather',
          2,
          fold('M104 224Q100 254 104 290M152 224Q156 254 152 290', 7),
        ) +
        stitch('M92 220H164', '#a9825a') +
        fur(ring(128, 194, 66, 19), 'ashCloth', 10, 9) +
        dyed(
          braid([82, 116], [70, 232], 24, 'darkHair', 'redLeather') +
            braid([174, 116], [186, 232], 24, 'darkHair', 'redLeather'),
          'straw',
        ) +
        head({
          skin: 'paleFlesh',
          temple: 42,
          cheek: 44,
          jaw: 34,
          tip: 15,
          jawAt: 141,
          chin: 160,
          from: 'right',
          glow: '#ffb27a',
          power: 0.4,
          eye: 10.5,
          open: 2.6,
          iris: '#5a86a0',
          brow: '#8a6a3c',
          thick: 5.5,
          frown: 1,
          arch: 6,
          nose: [121, 11, 0],
          mouth: [14, 0, 6],
          lip: '#a8523f',
          blush: 0.5,
          look: -0.5,
          ears: 0.8,
          marks: wash('M146 122L160 118L156 132Z', '#141010', 0.55, 3),
        }) +
        dyed(
          hair(
            'M84 100Q74 34 128 28Q182 34 172 100Q168 78 150 62Q134 72 120 62Q92 74 84 100Z',
            'darkHair',
            'M106 36Q94 54 90 78M116 34Q104 50 100 72M128 30V60M140 34Q152 50 156 68M150 36Q162 54 166 78',
            1,
            dark(
              'M126 30Q104 34 90 60M126 30Q112 40 106 62M130 30Q152 34 166 60M130 30Q144 40 150 62',
              3,
              0.75,
              0.9,
            ),
          ),
          'straw',
        ) +
        fur(
          [
            [78, 74],
            [100, 60],
            [128, 55],
            [156, 60],
            [178, 74],
            [178, 88],
            [156, 74],
            [128, 69],
            [100, 74],
            [78, 88],
          ],
          'linen',
          5,
          12,
        ),
      [60, 90],
    ),

  // 싸락. 흰 털을 두른 두건 속의 동그란 얼굴, 웃느라 감은 눈, 부푼 목도리
  'npc.leeGrocer': () =>
    scene(
      '#1b2631',
      '#8399a8',
      // 등에 진 소금 자루
      behind(
        solid(
          'M30 122Q18 60 60 44Q100 36 112 70L108 200H20Z',
          'linen',
          2,
          fold('M60 52Q50 90 54 150M90 56Q84 90 88 140', 7),
        ) +
          solid(
            'M150 70Q170 34 210 48Q246 66 234 130L240 200H150Z',
            'linen',
            2,
            fold('M190 54Q184 90 190 150M216 64Q216 96 220 140', 7),
          ) +
          cord('M42 52Q66 62 92 46M176 52Q200 64 222 56', 7, 'hide'),
        0.8,
      ) +
        sleet(2) +
        tinted(
          solid(
            shoulders(118, 186),
            'linen',
            2,
            fold('M44 208Q28 240 32 290M212 208Q228 240 224 290', 11),
          ),
          'brightness(.62) saturate(.7)',
        ) +
        move(
          tinted(
            solid(
              'M46 156Q34 24 128 14Q222 24 210 156Q170 190 128 190Q86 190 46 156Z',
              'linen',
              2,
              fold('M84 28Q56 60 54 130M172 28Q200 60 202 130', 8),
            ),
            'brightness(.66) saturate(.75)',
          ) +
            `<path d="${circ(128, 108, 62, 66)}" fill="#0b0908"/>` +
            head({
              skin: 'flesh',
              temple: 46,
              cheek: 54,
              jaw: 44,
              tip: 22,
              jawAt: 134,
              chin: 152,
              from: 'left',
              glow: '#e6f2fb',
              power: 0.35,
              eye: 11,
              shut: 'smile',
              brow: '#33231b',
              thick: 5,
              frown: -4,
              arch: 8,
              nose: [115, 10, -2],
              mouth: [15, 6, 5],
              lip: '#a8483a',
              blush: 0.95,
              ears: 0,
            }) +
            hair(
              'M84 84Q90 52 128 50Q166 52 172 84Q158 68 140 66L134 78L126 66L114 80L110 68Q94 72 84 84Z',
              'darkHair',
              'M110 56Q100 62 94 74M146 56Q156 62 162 74',
              0,
            ) +
            // 얼굴을 두른 털. 안쪽까지 털이라 고리로 짠다
            fur(ring(74, 96, 15, 50), 'whiteHair', 9, 21) +
            fur(ring(182, 96, 15, 50), 'whiteHair', 9, 22) +
            fur(
              [
                [70, 66],
                [82, 36],
                [108, 20],
                [148, 20],
                [174, 36],
                [186, 66],
                [166, 62],
                [148, 48],
                [108, 48],
                [90, 62],
              ],
              'whiteHair',
              9,
              23,
            ),
          { y: 4 },
        ) +
        tinted(
          solid(
            'M60 172Q92 160 128 164Q166 160 196 172Q210 194 190 212Q160 226 128 224Q94 226 66 212Q46 194 60 172Z',
            'madder',
            2,
            fold('M64 188Q128 212 194 188M72 206Q128 226 184 206', 7),
          ) + solid('M88 208L124 216L118 290H82Z', 'madder', 1, fold('M102 220L100 286', 6)),
          'brightness(.82) saturate(.9)',
        ),
      [128, 40],
    ),

  // 돌담. 납작한 털모자와 큰 털 어깨걸이, 넓적한 얼굴에 짧고 붉은 수염. 뒤로 돌담이 선다
  'npc.leeKeeper': () => {
    const stones: readonly (readonly [number, number, number, number])[] = [
      [-10, 6, 70, 44],
      [64, -6, 62, 50],
      [130, 2, 76, 44],
      [210, -4, 60, 52],
      [-20, 54, 52, 46],
      [36, 52, 74, 44],
      [150, 50, 58, 48],
      [212, 52, 60, 46],
      [-10, 104, 66, 46],
      [196, 102, 70, 50],
      [-20, 154, 60, 48],
      [214, 156, 60, 50],
    ]
    return scene(
      '#14191d',
      '#5f6e74',
      behind(
        stones
          .map(([x, y, w, h]) =>
            solid(
              `M${x + 8} ${y}L${x + w - 10} ${y + 3}L${x + w} ${y + h * 0.4}L${x + w - 5} ${y + h}L${x + 6} ${y + h - 3}L${x} ${y + h * 0.5}Z`,
              'stone',
              1,
            ),
          )
          .join(''),
        0.55,
      ) +
        halo([20, 30], 100, 'frost', 0.35) +
        neck('tanFlesh', 36) +
        solid(shoulders(130, 190), 'leather', 2) +
        tinted(
          fur(
            [
              [96, 170],
              [60, 180],
              [26, 204],
              [8, 250],
              [20, 262],
              [70, 268],
              [128, 270],
              [186, 268],
              [236, 262],
              [248, 250],
              [230, 204],
              [196, 180],
              [160, 170],
              [128, 186],
            ],
            'leather',
            11,
            31,
          ) +
            // 털의 결을 한 겹 더 얹는다
            dark(
              'M44 212L38 230M66 200L60 220M88 196L84 218M58 236L54 252M84 236L82 254M112 208L110 228M112 240L112 256M144 208L146 228M144 240V256M172 196L176 218M194 200L200 220M212 212L220 230M172 236L174 254M198 236L204 252',
              4,
              0.5,
              1.4,
            ) +
            lit(
              'M54 206L49 222M76 200L72 216M100 204L97 222M130 214V232M158 204L161 222M184 200L189 216M206 208L212 224',
              3,
              0.4,
              1,
            ),
          'brightness(.78) saturate(.7)',
        ) +
        rivets('brass', 7, [106, 188], [150, 188]) +
        cord('M106 188Q128 200 150 188', 5, 'brass') +
        keys(128, 226, 0.66) +
        head({
          skin: 'tanFlesh',
          temple: 49,
          cheek: 54,
          jaw: 45,
          tip: 26,
          jawAt: 136,
          chin: 154,
          from: 'left',
          glow: '#d5e6f2',
          power: 0.35,
          eye: 7.5,
          open: 3.6,
          iris: '#2f3b30',
          brow: '#6a3018',
          thick: 8,
          frown: -1,
          arch: 5,
          nose: [120, 21, 0],
          blush: 0.5,
          age: 2,
          ears: 1.1,
        }) +
        dyed(
          hair(
            'M74 100Q82 126 104 131Q116 126 128 130Q140 126 152 131Q174 126 182 100Q190 136 168 158Q150 172 128 172Q106 172 88 158Q66 136 74 100Z',
            'darkHair',
            'M84 124Q88 146 102 160M108 142Q108 158 114 168M148 142Q148 158 142 168M172 124Q168 146 154 160',
          ) +
            soft('M112 142Q128 144 144 142', 4.6, '#120403', 0.95, 0.9) +
            hair(
              'M128 128Q108 123 92 140Q110 146 128 137Q146 146 164 140Q148 123 128 128Z',
              'darkHair',
              'M104 136H120M136 136H152',
              0,
            ),
          'red',
        ) +
        tinted(
          fur(
            [
              [72, 80],
              [66, 58],
              [76, 40],
              [104, 32],
              [152, 32],
              [180, 40],
              [190, 58],
              [184, 80],
              [156, 70],
              [128, 67],
              [100, 70],
            ],
            'linen',
            7,
            33,
          ),
          'brightness(.7) saturate(.7)',
        ),
      [40, 40],
    )
  },
}
