// 능력치 다섯. 한눈에 갈리도록 형태와 바탕색을 모두 달리한다.
import { burn, carve, flame, form, halo, type Icons, move, scene, smoke, sparks } from '../paint.ts'
import {
  anvil,
  arc,
  blaze,
  crack,
  disc,
  FORGE,
  hammer,
  QUENCH,
  rays,
  rivet,
  STEEL,
} from './skills.ts'

export const icons: Icons = {
  // 모루를 내리찍는 큰 메
  'attribute.might': () =>
    scene(
      '#2a1410',
      '#93482a',
      halo([116, 172], 130, 'ember') +
        burn(arc([30, 190], 176, 272, 345, 22), 'ember') +
        move(anvil('darkIron'), { y: 92, x: 0, scale: 1.05 }) +
        move(hammer(), { turn: -62, x: 4, y: -8, scale: 1.12 }) +
        burn(rays([98, 172], 10, 76, 12, 7, 3), 'white') +
        sparks([100, 164], 108, 18, 'ember', 3),
      [110, 160],
    ),
  // 리벳을 박은 두꺼운 가슴판
  'attribute.grit': () =>
    scene(
      ...STEEL,
      halo([128, 110], 140, 'white', 0.45) +
        form(
          'M128 12C156 32 194 38 228 34C234 116 214 196 128 248C42 196 22 116 28 34C62 38 100 32 128 12Z',
          'brass',
          2,
        ) +
        form(
          'M128 40C158 58 180 62 204 60C206 120 186 180 128 218C70 180 50 120 52 60C76 62 98 58 128 40Z',
          'iron',
          2,
        ) +
        form(
          'M44 84C76 96 180 96 212 84L208 118C176 130 80 130 48 118ZM58 142C90 156 166 156 198 142L182 176C160 186 96 186 74 176Z',
          'steel',
          1,
        ) +
        [
          [66, 106],
          [190, 106],
          [128, 112],
          [80, 163],
          [176, 163],
          [128, 168],
          [128, 27],
          [42, 48],
          [214, 48],
          [128, 234],
        ]
          .map(([x, y]) => rivet([x, y], 7, 'iron'))
          .join('') +
        carve(`${crack([176, 62], 100, 22, 5, 3)}M92 130L104 142M150 134L166 128`, 3),
    ),
  // 달군 못을 집은 집게
  'attribute.deft': () =>
    scene(
      '#1e2422',
      '#7a8462',
      halo([140, 64], 120, 'ember', 0.9) +
        form(
          'M8 262L98 142C70 116 66 62 104 22L126 34C104 66 108 100 128 118L150 144L52 278Z',
          'steel',
          2,
        ) +
        form(
          'M248 262L158 142C186 116 190 62 152 22L130 34C152 66 148 100 128 118L106 144L204 278Z',
          'iron',
          2,
        ) +
        form('M20 216L70 250L44 284L-4 250ZM236 216L186 250L212 284L260 250Z', 'leather', 1) +
        rivet([128, 138], 19) +
        halo([128, 58], 60, 'ember') +
        burn('M94 22H162V44H144V92L128 112L112 92V44H94Z', 'white') +
        sparks([128, 54], 96, 16, 'ember', 4),
      [128, 80],
    ),
  // 손바닥만 한 숯에 살아 있는 불씨
  'attribute.ember': () =>
    scene(
      ...FORGE,
      halo([128, 134], 150, 'ember') +
        flame(blaze([128, 176], 170, 160, 4, 7), 'ember') +
        flame(blaze([128, 170], 104, 110, 3, 9), 'white') +
        form('M46 176L72 132L118 118L172 126L210 164L206 210L158 240H92L52 218Z', 'coal', 2) +
        burn(
          'M84 164L112 144L108 172L140 162L132 190L102 186L82 204L92 180ZM154 146L186 170L164 178ZM150 194L186 186L170 214L146 220Z',
          'ember',
        ) +
        halo([126, 178], 54, 'white', 0.6) +
        sparks([128, 90], 100, 14, 'ember', 5),
      [128, 150],
    ),
  // 물통에 담근 쇠와 솟는 김
  'attribute.quenching': () =>
    scene(
      ...QUENCH,
      halo([128, 120], 140, 'frost', 0.8) +
        smoke(
          'M56 140C20 104 76 84 50 40C84 50 92 24 88 -10H176C164 26 200 40 212 34C186 84 236 104 200 140Z',
          '#dff4f6',
          0.7,
        ) +
        move(form('M108 -40H148V150H108Z', 'steel', 1) + burn('M110 60H146V150H110Z', 'ember'), {
          turn: 16,
          x: 12,
        }) +
        form('M36 136H220L204 246H52Z', 'wood', 2) +
        carve('M72 150L82 242M108 150L112 242M148 150L144 242M184 150L174 242', 4) +
        form('M30 158H226L222 178H34ZM42 212H214L211 230H45Z', 'iron', 0) +
        form(disc([128, 136], 100, 21), 'water', 1) +
        burn(arc([122, 134], 44, 0, 359, 7, 0.24), 'white') +
        rivet([64, 168], 5) +
        rivet([192, 168], 5),
      [128, 110],
    ),
}
