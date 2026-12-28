// 지역마다 하나씩 사는 다섯 종(02의 9.8절, 04의 10.7절). 기록 탭의 적 도감과 의뢰가 쓴다. 저마다 사는 땅의 색 앞에 선다.
import { circ, dark, hole, lit, rivets, solid } from '../itemBrush.ts'
import { burn, carve, cord, flame, form, halo, type Icons, scene, smoke, sparks } from '../paint.ts'
import { blaze, chain, crack, floor, ripple } from './skills.ts'

const MIRE = ['#0d1614', '#5b6b4a'] as const
const FIRE = ['#2a120a', '#b0521e'] as const
const SLUDGE = ['#17110a', '#7d6238'] as const
const NIGHT = ['#101b2a', '#4f6d92'] as const
const SOOT = ['#15171c', '#59606c'] as const

const slit = (path: string) => hole(path) + burn(path, 'ember')
const reeds = (path: string, wide = 6) => cord(path, wide, 'moss', 1)

export const icons: Icons = {
  // 물 위로 넓은 등만 나온 채 긴 팔 하나를 크게 휘두른다
  'enemy.mireLurker': () =>
    scene(
      ...MIRE,
      reeds('M22 168Q18 96 34 40M46 160Q52 100 40 66M236 172Q240 118 226 74') +
        cord('M186 128Q232 92 214 46Q196 16 150 24', 27, 'rust', 2) +
        form('M166 6L122 2L92 14L116 22L86 36L118 38L104 56L142 46L168 42Z', 'rust', 2) +
        solid(
          'M18 176Q28 116 92 98Q150 82 204 112Q240 136 240 184Q180 206 120 204Q52 202 18 176Z',
          'rust',
          2,
          dark('M34 182Q128 214 230 176', 20, 0.65, 8) + lit('M52 130Q100 102 150 104', 7, 0.35),
        ) +
        solid(
          'M40 140Q76 92 134 92Q196 92 222 132Q198 126 188 146Q168 126 152 150Q132 122 112 148Q94 128 78 152Q62 130 40 140Z',
          'moss',
          2,
        ) +
        reeds('M92 104Q86 72 96 48M116 98Q118 70 134 58M150 100Q152 78 166 72') +
        form('M52 164Q88 142 132 160L138 188Q92 206 50 190Z', 'darkIron', 2) +
        slit('M64 170L88 172L87 179L66 178ZM126 170L104 173L105 180L125 178Z') +
        cord('M36 158Q2 170 8 212', 25, 'rust', 1) +
        form('M-14 196H278V270H-14Z', 'water', 1) +
        ripple([96, 208], 104, 7, 'frost') +
        ripple([150, 226], 122, 5, 'frost'),
      [112, 120],
    ),
  // 나이테가 보이는 그루터기의 틈이 벌겋다. 뿌리 하나를 높이 쳐들었다
  'enemy.stumpling': () =>
    scene(
      ...FIRE,
      halo([124, 150], 130, 'ember', 0.8) +
        floor(214) +
        cord('M178 122Q232 108 222 58Q214 22 178 12', 24, 'wood', 2) +
        cord('M184 14L150 2M180 12L152 30M186 18L170 44', 10, 'wood', 1) +
        cord('M72 128Q26 126 24 176L10 216M26 178L40 220', 20, 'wood', 1) +
        form(
          'M70 184L14 230L64 222L54 250L104 226L132 254L154 224L206 248L194 220L246 228L186 184Z',
          'wood',
          2,
        ) +
        solid(
          'M62 84Q74 150 54 206Q128 236 202 206Q182 150 192 84Z',
          'coal',
          2,
          dark('M182 96Q172 160 190 206', 18, 0.6, 7) + lit('M78 104Q86 150 74 196', 6, 0.35),
        ) +
        form('M62 86L56 40L84 66L98 26L118 64L146 44L150 68L184 48L192 88Z', 'coal', 2) +
        form(circ(127, 86, 64, 24), 'wood', 1) +
        carve(circ(127, 86, 46, 16) + circ(127, 86, 28, 9), 4) +
        burn(circ(127, 87, 15, 5), 'ember') +
        burn(
          'M118 104L132 106L128 136L146 160L136 214L122 214L128 166L110 140Z M126 152L98 128L94 134L122 164Z M140 172L168 146L172 152L142 184Z',
          'ember',
        ) +
        slit('M84 122L106 130L104 138L86 130ZM170 122L148 130L150 138L168 130Z') +
        sparks([128, 70], 84, 14, 'ember', 4),
      [124, 116],
    ),
  // 번들거리는 마디가 휘어 들고 쇳니 두른 빨판을 벌린다. 뒤로 떼가 기어온다
  'enemy.oilLeech': () => {
    const ring = (x: number, y: number, rx: number, ry: number) =>
      solid(
        circ(x, y, rx, ry),
        'coal',
        2,
        lit(
          `M${x - rx * 0.55} ${y - ry * 0.35}Q${x - rx * 0.1} ${y - ry * 0.8} ${x + rx * 0.45} ${y - ry * 0.5}`,
          7,
          0.75,
        ),
      )
    const teeth = Array.from({ length: 10 }, (_, i) => {
      const at = (turn: number, r: number) =>
        `${(94 + r * Math.cos(turn)).toFixed(1)} ${(88 + 0.92 * r * Math.sin(turn)).toFixed(1)}`
      const turn = (i / 10) * 2 * Math.PI
      return `M${at(turn - 0.24, 44)}L${at(turn + 0.24, 44)}L${at(turn, 20)}Z`
    }).join('')
    return scene(
      ...SLUDGE,
      ring(214, 78, 26, 17) +
        ring(190, 72, 22, 16) +
        floor(196) +
        form('M18 222Q60 196 138 204T250 214Q236 250 128 250Q28 250 18 222Z', 'darkLeather', 0) +
        ring(232, 200, 20, 18) +
        ring(206, 204, 30, 27) +
        ring(172, 200, 38, 35) +
        ring(134, 182, 45, 42) +
        ring(108, 144, 50, 46) +
        ring(94, 98, 56, 52) +
        form(circ(94, 88, 50, 46), 'leather', 1) +
        hole(circ(94, 88, 42, 38), '#0a0504') +
        burn(circ(94, 90, 13, 11), 'ember') +
        form(teeth, 'bone', 1) +
        cord('M60 124Q56 148 60 166M118 128Q122 144 118 158', 7, 'coal', 0),
      [100, 104],
    )
  },
  // 웅크린 등에서 고드름이 부챗살로 선다. 셋이 먼저 날아간다
  'enemy.icicleBack': () =>
    scene(
      ...NIGHT,
      halo([146, 96], 130, 'frost', 0.8) +
        floor(218, 'salt') +
        form(
          'M96 134L52 52L122 116ZM118 122L96 12L146 112ZM142 116L150 -6L172 112ZM164 118L204 14L194 126ZM186 128L246 54L212 144Z',
          'salt',
          2,
        ) +
        form('M108 126L74 40L128 116ZM154 116L176 6L184 118ZM178 124L230 34L204 136Z', 'glass', 1) +
        cord('M100 178L88 226M198 180L210 226M150 192L150 230', 26, 'darkIron', 1) +
        solid(
          'M56 158Q70 110 140 104Q214 102 236 160Q234 200 180 206H102Q62 200 56 158Z',
          'blueSteel',
          2,
          dark('M76 196Q160 216 228 172', 18, 0.6, 7) + lit('M88 132Q130 112 176 118', 7, 0.5),
        ) +
        solid('M12 176Q22 134 66 132Q100 140 98 178Q80 206 42 204Q14 200 12 176Z', 'darkIron', 2) +
        slit('M30 164L54 160L54 168L33 172ZM80 160L64 162L65 170L80 168Z') +
        form('M30 198L36 224L46 200ZM56 202L62 230L72 200Z', 'salt', 1) +
        burn(
          'M4 92L38 100L46 108L34 108ZM10 44L42 62L48 72L36 70ZM52 10L74 34L76 46L66 38Z',
          'frost',
        ),
      [136, 116],
    ),
  // 끊긴 사슬에 매달린 큰 갈고리가 떨어진다. 도르래에 놋쇠 띠를 둘렀다
  'enemy.craneHook': () =>
    scene(
      ...SOOT,
      halo([120, 214], 110, 'ember', 0.6) +
        floor(224) +
        ripple([120, 232], 96, 7, 'ember') +
        chain([150, 64], [172, -16], 4, 22, 'darkIron') +
        chain([190, 84], [226, 138], 3, 15, 'rust') +
        solid(
          'M136 118L140 142Q98 138 72 158Q38 186 60 214Q88 240 130 222Q164 204 164 172L190 166Q196 224 146 246Q88 266 42 234Q2 196 36 148Q62 118 108 114Z',
          'iron',
          2,
          dark('M50 224Q112 262 178 212', 12, 0.6, 5) + lit('M42 166Q60 132 104 126', 7),
        ) +
        form('M156 184L176 122L202 172Z', 'steel', 2) +
        burn(crack([46, 176], 72, 74, 9, 5), 'ember') +
        solid(
          'M92 46L150 34L194 58L200 98L160 124L104 118L82 88Z',
          'darkIron',
          2,
          lit('M98 54L148 42L186 62', 6),
        ) +
        form('M84 78L198 74L200 94L88 98Z', 'brass', 1) +
        form(`${circ(142, 84, 24)}${circ(142, 84, 9)}`, 'iron', 2) +
        rivets('brass', 6, [104, 62], [180, 64], [108, 110], [170, 110]) +
        flame(blaze([60, 228], 26, 24, 3, 6), 'ember') +
        smoke('M-10 240Q40 222 90 240T200 236T270 244V270H-10Z', '#15171a', 0.8),
      [130, 104],
    ),
}
