// 지역마다 넷째로 사는 다섯 종과 가라앉은 거리의 그을음보(02의 9.8·9.9절, 04의 10.7절). 기록 탭의 적 도감과 의뢰가 쓴다.
import { circ, dark, fold, hole, lit, rivets, solid } from '../itemBrush.ts'
import { burn, carve, cord, form, halo, type Icons, scene, smoke, sparks } from '../paint.ts'
import { chain, crack, floor, ripple } from './skills.ts'

const MIRE = ['#0d1614', '#5b6b4a'] as const
const FIRE = ['#2a120a', '#b0521e'] as const
const SLUDGE = ['#17110a', '#7d6238'] as const
const NIGHT = ['#101b2a', '#4f6d92'] as const
const SOOT = ['#15171c', '#59606c'] as const
const ASH = ['#17130f', '#6d6153'] as const

const slit = (path: string) => hole(path) + burn(path, 'ember')
const fixed = (value: number) => value.toFixed(1)

/** 손에서 펼쳐지는 그물. 마름모 코가 바깥으로 갈수록 커지고 처진 테에 추가 달린다 */
function net(x: number, y: number, from: number, to: number, long: number): string {
  const shares = [0.2, 0.36, 0.52, 0.7, 0.88, 1.04]
  const wide = 8
  const at = (ring: number, i: number) => {
    const turn = ((from + ((to - from) * (i + (ring % 2) / 2)) / wide) * Math.PI) / 180
    const far = long * shares[ring] * (1 + 0.07 * Math.sin(i * 1.9 + ring))
    // 먼 코일수록 제 무게로 처진다
    return [x + far * Math.cos(turn), y + far * Math.sin(turn) + 16 * shares[ring] ** 2] as const
  }
  const point = (ring: number, i: number) => at(ring, i).map(fixed).join(' ')
  const last = shares.length - 1
  let mesh = ''
  for (let i = 0; i < wide; i++) mesh += `M${x} ${y}L${point(0, i)}`
  for (let ring = 0; ring < last; ring++) {
    for (let i = 0; i < wide; i++) {
      const next = ring % 2 ? i + 1 : i - 1
      mesh += `M${point(ring, i)}L${point(ring + 1, i)}`
      if (next >= 0 && next < wide) mesh += `M${point(ring, i)}L${point(ring + 1, next)}`
    }
  }
  const rim = Array.from({ length: wide }, (_, i) => at(last, i))
  const edge = `M${rim.map((each) => each.map(fixed).join(' ')).join('L')}`
  return cord(mesh, 3.4, 'linen') + cord(edge, 7, 'wood') + rivets('darkIron', 9, ...rim)
}

/** 굵기가 줄어드는 가지. 마디마다 곁가지가 하나씩 난다 */
const antler = (flip: 1 | -1) => {
  const p = (x: number, y: number) => `${128 + flip * x} ${y}`
  const main = `M${p(22, 142)}Q${p(58, 122)} ${p(74, 86)}Q${p(86, 52)} ${p(116, 34)}`
  const tines =
    `M${p(46, 126)}Q${p(74, 132)} ${p(98, 118)}M${p(70, 98)}Q${p(94, 98)} ${p(118, 82)}` +
    `M${p(64, 106)}Q${p(48, 78)} ${p(52, 50)}M${p(80, 72)}Q${p(74, 42)} ${p(84, 16)}`
  const twigs =
    `M${p(96, 118)}L${p(112, 128)}M${p(52, 66)}L${p(36, 48)}M${p(82, 34)}L${p(66, 16)}` +
    `M${p(100, 95)}L${p(116, 104)}M${p(98, 45)}L${p(104, 20)}`
  return cord(main, 17, 'coal', 2) + cord(tines, 10, 'coal', 1) + cord(twigs, 5.5, 'coal', 0)
}

export const icons: Icons = {
  // 등이 굽은 두건이 추 달린 젖은 그물을 크게 펼쳐 던진다
  'enemy.netCaster': () =>
    scene(
      ...MIRE,
      halo([170, 84], 110, 'verdigris', 0.35) +
        form('M-14 214H270V270H-14Z', 'water', 1) +
        ripple([84, 226], 88, 6, 'frost') +
        net(124, 108, -112, 40, 128) +
        cord('M96 118L62 172M46 150L30 208', 20, 'darkLeather', 1) +
        solid(
          'M20 236Q12 170 28 124Q46 80 88 82Q122 92 118 138Q120 190 130 238L112 226L100 242L84 226L66 244L52 228L36 242Z',
          'oilcloth',
          2,
          fold('M52 112Q38 170 46 232', 9) +
            fold('M84 128Q78 180 88 230', 8) +
            lit('M36 118Q54 88 84 88', 7, 0.35),
        ) +
        cord('M30 146Q70 170 116 146', 9, 'wood', 0) +
        rivets('rust', 11, [44, 160], [72, 168], [100, 162]) +
        solid(
          'M58 98Q56 48 96 38Q136 44 136 92Q128 112 104 114Q74 116 58 98Z',
          'darkLeather',
          2,
          lit('M68 80Q72 52 96 46', 6, 0.4),
        ) +
        hole('M88 100Q84 68 110 60Q134 66 132 92Q118 108 88 100Z') +
        slit('M98 82L112 86L110 92L97 88ZM128 80L119 86L121 92L129 87Z') +
        cord('M70 128Q100 140 120 112', 19, 'oilcloth', 1) +
        form(circ(121, 111, 12), 'darkLeather', 1),
      [126, 108],
    ),
  // 낮춘 머리에 몸보다 넓은 숯 가지 뿔. 등의 틈이 벌겋다
  'enemy.branchHorn': () =>
    scene(
      ...FIRE,
      halo([128, 128], 140, 'ember', 0.75) +
        floor(222) +
        cord('M84 176L66 232M172 176L190 232', 26, 'coal', 1) +
        cord('M106 186L98 240M150 186L158 240', 22, 'wood', 1) +
        solid(
          'M56 158Q58 92 128 78Q198 92 200 158Q196 204 128 210Q60 204 56 158Z',
          'coal',
          2,
          dark('M66 184Q128 224 190 184', 20, 0.7, 8) + lit('M76 122Q100 92 134 90', 7, 0.35),
        ) +
        form(
          'M82 104L70 66L98 92L104 52L124 86L140 46L152 88L178 60L176 104Q128 84 82 104Z',
          'wood',
          1,
        ) +
        burn(crack([70, 176], -70, 52, 8, 4) + crack([188, 180], -112, 56, 8, 7), 'ember') +
        antler(1) +
        antler(-1) +
        solid(
          'M98 134Q128 118 158 134L156 176Q150 214 128 224Q106 214 100 176Z',
          'wood',
          2,
          dark('M128 140V216', 9, 0.55, 4) + lit('M106 146Q104 176 112 200', 5, 0.4),
        ) +
        form('M98 136Q128 112 158 136L148 152Q128 140 108 152Z', 'coal', 1) +
        slit('M106 160L122 168L120 176L107 169ZM150 160L134 168L136 176L149 169Z') +
        hole('M116 204L124 208L122 214L115 210ZM140 204L132 208L134 214L141 210Z') +
        sparks([128, 120], 116, 16, 'ember', 6),
      [128, 124],
    ),
  // 저보다 훨씬 큰 찌끼 덩이를 뒤에서 민다. 덩이의 틈으로 덜 식은 쇳물이 보인다
  'enemy.slagRoller': () => {
    const leg = (path: string) => cord(path, 11, 'darkIron', 1)
    return scene(
      ...SLUDGE,
      halo([158, 118], 130, 'ember', 0.85) +
        floor(214, 'coal') +
        leg('M58 170L22 158L6 198M52 186L24 192L14 230') +
        solid(
          'M146 24L186 22L206 40L234 58L240 92L254 116L240 152L228 184L194 200L164 216L128 204L98 188L88 156L70 124L82 90L88 58L118 44Z',
          'coal',
          2,
          dark('M94 176Q150 232 236 160', 34, 0.7, 12) + lit('M92 98Q110 50 156 40', 13, 0.4, 6),
        ) +
        form('M104 62L136 34L160 52L150 82L118 90Z', 'rust', 2) +
        form('M186 40L222 62L224 96L196 92L180 66Z', 'darkIron', 2) +
        form('M94 118L124 112L138 140L116 166L90 150Z', 'stone', 2) +
        form('M168 154L206 142L218 168L184 196L160 182Z', 'rust', 2) +
        burn(
          crack([164, 100], -168, 78, 9, 3) +
            crack([164, 100], -62, 64, 8, 9) +
            crack([150, 142], 96, 62, 10, 5) +
            crack([164, 100], 118, 74, 10, 2) +
            crack([158, 122], 8, 84, 9, 8),
          'ember',
        ) +
        solid(
          'M8 172Q16 136 54 134Q88 138 92 170Q90 204 52 210Q14 208 8 172Z',
          'darkIron',
          2,
          lit('M20 160Q30 142 54 142', 6, 0.5),
        ) +
        carve('M50 136Q42 172 50 208M26 146Q22 172 30 200', 4) +
        solid('M70 154Q92 144 104 162Q108 184 90 194Q70 194 66 174Z', 'iron', 1) +
        slit('M82 166L98 170L97 177L82 174Z') +
        leg('M70 146L92 118L116 124M78 196L96 220L122 208') +
        form('M110 114L130 122L114 134ZM116 198L136 202L122 216Z', 'steel', 1) +
        sparks([168, 200], 74, 12, 'ember', 3),
      [156, 116],
    )
  },
  // 가늘고 긴 언 다리 여섯. 작은 몸이 높이 떴고 앞의 둘을 쳐들었다
  'enemy.rimeStilt': () => {
    const leg = (path: string, wide = 10) => cord(path, wide, 'blueSteel', 1)
    return scene(
      ...NIGHT,
      halo([128, 92], 130, 'frost', 0.8) +
        floor(224, 'salt') +
        leg('M154 96L204 58L232 226M146 104L186 88L196 230', 8) +
        leg('M104 98L62 78L34 230M112 104L84 100L76 232', 8) +
        form('M196 62L204 34L214 64ZM180 92L186 68L194 92ZM54 82L60 52L72 80Z', 'salt', 1) +
        leg('M118 106Q94 60 58 34L22 122', 13) +
        leg('M138 106Q158 54 194 22L176 138', 13) +
        form('M48 40L52 8L70 34ZM184 28L196 -4L208 26Z', 'glass', 1) +
        form('M30 108L8 174L36 126ZM186 118L170 190L168 122Z', 'salt', 2) +
        solid(
          'M84 104Q92 70 130 68Q168 72 174 106Q168 144 130 150Q90 144 84 104Z',
          'darkIron',
          2,
          dark('M96 132Q130 156 166 128', 14, 0.6, 6) + lit('M98 92Q112 76 134 76', 6, 0.5),
        ) +
        form(
          'M90 92L82 56L104 78L112 40L126 72L144 36L148 76L174 54L168 94Q128 74 90 92Z',
          'salt',
          2,
        ) +
        form(
          'M98 138L102 176L112 144ZM120 146L128 192L138 146ZM148 142L158 172L162 134Z',
          'glass',
          1,
        ) +
        slit('M104 108L122 114L120 121L104 116ZM156 108L138 114L140 121L156 116Z') +
        burn('M8 188L20 196L16 208L4 200ZM160 202L174 206L170 218L158 214Z', 'frost') +
        ripple([18, 212], 28, 6, 'frost') +
        ripple([170, 218], 34, 6, 'frost'),
      [128, 100],
    )
  },
  // 경첩에서 벌어진 거푸집 두 쪽. 새어 굳은 쇳니가 서고 속에 쇳물이 고였다
  'enemy.moldMaw': () => {
    const half = (flip: 1 | -1) => {
      const p = (x: number, y: number) => `${128 + flip * x} ${y}`
      const shell = `M${p(8, 212)}Q${p(34, 232)} ${p(74, 212)}Q${p(116, 176)} ${p(120, 112)}Q${p(118, 50)} ${p(82, 24)}L${p(56, 34)}Q${p(74, 92)} ${p(48, 146)}Q${p(34, 178)} ${p(8, 212)}Z`
      const lip = `M${p(6, 206)}Q${p(40, 180)} ${p(56, 142)}Q${p(80, 88)} ${p(60, 30)}`
      const teeth = [
        [62, 46, 18, 48],
        [72, 78, 22, 84],
        [68, 112, 18, 112],
        [56, 142, 10, 136],
        [40, 170, 4, 160],
      ]
        .map(([x, y, tipX, tipY]) => `M${p(x, y - 13)}L${p(tipX, tipY)}L${p(x - 4, y + 13)}Z`)
        .join('')
      return (
        solid(
          shell,
          flip > 0 ? 'darkIron' : 'iron',
          2,
          dark(`M${p(104, 170)}Q${p(74, 214)} ${p(20, 216)}`, 18, 0.6, 7) +
            lit(`M${p(110, 86)}Q${p(106, 50)} ${p(82, 34)}`, 6, 0.45),
        ) +
        cord(
          `M${p(114, 78)}L${p(80, 86)}M${p(116, 128)}L${p(72, 128)}M${p(98, 176)}L${p(56, 162)}`,
          10,
          'rust',
          1,
        ) +
        cord(lip, 12, 'steel', 1) +
        form(teeth, 'slagGlass', 1) +
        rivets('brass', 6, [128 + flip * 100, 104], [128 + flip * 98, 152])
      )
    }
    return scene(
      ...SOOT,
      halo([128, 118], 130, 'ember', 0.9) +
        floor(222) +
        hole('M60 28Q128 60 196 28Q214 90 184 146L128 214L72 146Q42 90 60 28Z', '#1a0805') +
        burn('M94 150Q128 128 162 150Q158 190 128 206Q98 190 94 150Z', 'ember') +
        half(-1).replaceAll('slagGlass', 'bone') +
        half(1).replaceAll('slagGlass', 'bone') +
        form(circ(128, 214, 26, 20), 'iron', 2) +
        form(circ(128, 214, 11, 9), 'brass', 1) +
        cord('M58 214L38 242M198 214L218 242', 18, 'darkIron', 1) +
        chain([22, 100], [10, 176], 3, 13, 'rust') +
        sparks([128, 120], 84, 14, 'ember', 8),
      [128, 116],
    )
  },
  // 막대에 걸린 채 떠다니는 그을은 천. 얼굴은 없고, 찢긴 양 끝이 앞으로 감겨 와 품는다
  'enemy.sootSheet': () =>
    scene(
      ...ASH,
      halo([128, 120], 128, 'ash', 0.5) +
        smoke('M-10 210Q50 176 110 206T270 196V270H-10Z', '#0f0d0c', 0.9) +
        cord('M128 -10V30M108 30L128 12L148 30', 6, 'rust', 0) +
        solid(
          'M50 40Q128 20 206 40L214 150L198 236L180 200L166 246L146 206L128 250L108 204L92 244L76 198L58 236L42 150Z',
          'coal',
          2,
          fold('M88 48Q78 124 92 214', 12, 0.7) +
            fold('M130 44Q118 124 130 222', 13, 0.75) +
            fold('M172 48Q184 124 168 212', 12, 0.7),
        ) +
        burn(crack([128, 104], 84, 74, 9, 6) + crack([126, 132], 130, 34, 6, 2), 'ember') +
        // 앞으로 감기는 왼쪽 자락과 오른쪽 자락
        solid(
          'M50 38Q14 72 12 126Q16 180 60 194L86 220L92 196L120 206L108 178L124 160Q78 160 70 122Q68 78 96 40Z',
          'cloth',
          2,
          fold('M56 58Q30 118 74 180', 12, 0.75) +
            fold('M78 50Q50 120 100 170', 9, 0.6) +
            lit('M36 82Q22 120 34 152', 6, 0.4),
        ) +
        solid(
          'M206 38Q244 66 246 118Q240 162 202 176L184 206L174 182L150 190L156 166L144 148Q184 142 190 110Q190 72 162 38Z',
          'ashCloth',
          2,
          dark('M240 104Q232 158 190 172', 16, 0.6, 7) +
            fold('M204 56Q226 110 184 164', 12, 0.75) +
            lit('M178 50Q200 84 194 116', 5, 0.4),
        ) +
        hole('M36 136L50 128L56 146L44 156ZM214 118L226 112L228 130L218 136Z') +
        cord('M22 44Q128 18 234 44', 13, 'wood', 1) +
        cord('M56 28L52 58M92 22L90 52M166 22L168 52M202 28L206 58', 7, 'rust', 0) +
        rivets('darkIron', 9, [22, 44], [234, 44]) +
        smoke('M0 240Q70 218 130 240T262 230V270H0Z', '#060505', 0.95) +
        sparks([128, 150], 104, 12, 'ember', 5),
      [128, 110],
    ),
}
