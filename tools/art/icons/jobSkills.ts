// 직업마다의 고유 스킬 열둘. skills.ts와 같은 규칙으로, 칸을 가득 채운 한 순간을 그린다.
import { fold, solid } from '../itemBrush.ts'
import {
  beam,
  burn,
  carve,
  flame,
  form,
  type HeatId,
  halo,
  type Icons,
  move,
  scene,
  smoke,
  sparks,
} from '../paint.ts'
import { blade, lance, PLAIN, weight } from './jobWeapons.ts'
import {
  arc,
  blaze,
  chain,
  crack,
  disc,
  drop,
  FORGE,
  floor,
  hammer,
  QUENCH,
  rays,
  ripple,
  streak,
} from './skills.ts'

/** 사슬꾼의 이끼 낀 녹색과 날벼림이의 남색 */
const CHAIN = ['#182416', '#738c55'] as const
const EDGE = ['#141a33', '#6276b4'] as const
const FINE = { main: 'steel', trim: 'brass', strap: 'redLeather', wood: 'wood' } as const

/** 날아가는 불덩이. 머리는 `at`에 있고 꼬리가 `turn` 쪽에서 온다 */
const ball = ([x, y]: readonly [number, number], r: number, turn: number) =>
  move(
    halo([128, 128], r * 2.6, 'ember', 0.9) +
      flame(
        `M128 ${128 - r}C${128 + r * 1.3} ${128 - r} ${128 + r * 1.3} ${128 + r} 128 ${128 + r}C${128 - r} ${128 + r * 1.1} ${128 - r * 1.6} ${128 + r * 0.5} ${128 - r * 4} ${128 + r * 0.5}C${128 - r * 2.6} ${128 + r * 0.1} ${128 - r * 3.4} ${128 - r * 0.2} ${128 - r * 4.4} ${128 - r * 0.6}C${128 - r * 2} ${128 - r * 0.5} ${128 - r} ${128 - r * 1.1} 128 ${128 - r}Z`,
        'ember',
      ) +
      burn(disc([128, 128], r * 0.86), 'ember') +
      burn(disc([128 + r * 0.16, 128 - r * 0.1], r * 0.55), 'white') +
      carve(crack([128, 128], 200, r * 1.1, 4, 3) + crack([128, 128], 320, r * 0.8, 4, 6), 1.6),
    { x: x - 128, y: y - 128, turn },
  )
/** 빗겨 떨어지는 불씨 */
const falling = (x: number, y: number, size: number) =>
  flame(streak([x + size * 2.4, y - size * 5], [x, y], size * 1.5), 'ember', 0.9) +
  burn(streak([x + size * 1.3, y - size * 2.8], [x, y], size * 0.8), 'white')
/** 엮은 쇠사슬의 그물 */
const knot = (x: number, y: number) => form(disc([x, y], 9), 'brass', 1)
const slash = (
  from: readonly [number, number],
  to: readonly [number, number],
  wide: number,
  id: HeatId,
) => {
  const [mx, my] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
  const long = Math.hypot(to[0] - from[0], to[1] - from[1])
  const [nx, ny] = [(-(to[1] - from[1]) / long) * wide, ((to[0] - from[0]) / long) * wide]
  return burn(
    `M${from[0]} ${from[1]}Q${mx + nx} ${my + ny} ${to[0]} ${to[1]}Q${mx - nx * 0.3} ${my - ny * 0.3} ${from[0]} ${from[1]}Z`,
    id,
  )
}

export const icons: Icons = {
  // 높이 뛰어 거꾸로 내리꽂는 메와 갈라지는 바닥
  'skill.leapSlam': () =>
    scene(
      '#2a1410',
      '#b2622c',
      halo([128, 196], 130, 'ember') +
        burn(arc([26, 196], 176, -88, -14, 20), 'ember') +
        burn(arc([26, 196], 152, -80, -22, 8), 'white') +
        floor(186) +
        burn(
          crack([128, 212], 14, 130, 16, 3) +
            crack([128, 212], 166, 130, 16, 7) +
            crack([128, 212], 58, 60, 12, 5) +
            crack([128, 212], 122, 60, 12, 9),
          'ember',
        ) +
        form('M20 196L44 160L58 198ZM198 198L216 152L238 200ZM70 190L82 168L92 192Z', 'stone', 1) +
        move(hammer(true), { turn: 200, x: 4, y: -26, scale: 0.94 }) +
        burn(rays([124, 204], 14, 80, 12, 6, 4), 'white') +
        sparks([128, 180], 116, 22, 'ember', 5),
      [128, 180],
    ),
  // 메 둘레로 터져 나오는 흰 김
  'skill.steamBurst': () =>
    scene(
      ...QUENCH,
      halo([128, 140], 150, 'frost', 0.9) +
        burn(rays([128, 150], 40, 150, 14, 13, 3), 'frost') +
        [
          [30, 150, 50],
          [226, 146, 52],
          [66, 74, 46],
          [190, 68, 48],
          [128, 36, 44],
        ]
          .map(
            ([x, y, r]) =>
              smoke(disc([x, y], r), '#cfeef8', 0.75) +
              smoke(disc([x - r * 0.2, y - r * 0.25], r * 0.6), '#ffffff', 0.9),
          )
          .join('') +
        smoke('M0 190Q60 150 128 180T256 180V256H0Z', '#e8fbff', 0.7) +
        ripple([128, 214], 112, 13, 'frost') +
        move(hammer(true, 'blueSteel'), { turn: 180, y: -8, scale: 0.72 }) +
        burn(drop([128, 128], 0.1) + rays([128, 188], 8, 54, 9, 5, 5), 'white') +
        sparks([128, 140], 120, 16, 'frost', 4),
      [128, 150],
    ),
  // 온통 희게 달아 불길에 싸인 메
  'skill.fullForge': () =>
    scene(
      ...FORGE,
      halo([128, 110], 170, 'ember') +
        flame(blaze([128, 250], 250, 250, 7, 4), 'ember') +
        flame(blaze([128, 246], 170, 190, 5, 9), 'white', 0.75) +
        move(
          hammer(true, 'copper') +
            halo([128, 76], 100, 'white', 0.7) +
            beam('M82 52V100M174 52V100M104 46L152 106M152 46L104 106', 6, 'white') +
            burn(
              'M44 40L60 34V118L44 112C39 92 39 60 44 40ZM212 40L196 34V118L212 112C217 92 217 60 212 40Z',
              'white',
            ),
          { turn: 14, y: 8, scale: 0.98 },
        ) +
        burn(arc([128, 96], 112, 200, 340, 9), 'white') +
        sparks([128, 100], 128, 34, 'ember', 11),
      [128, 100],
    ),
  // 불대가 뱉은 불덩이
  'skill.fireball': () =>
    scene(
      ...FORGE,
      halo([170, 84], 150, 'ember') +
        move(lance('pick', PLAIN, 'ember'), { turn: 48, x: -96, y: 88, scale: 0.86 }) +
        ball([172, 82], 50, -42) +
        burn(arc([172, 82], 78, -100, 16, 9), 'white') +
        sparks([176, 80], 96, 26, 'ember', 5),
      [180, 80],
    ),
  // 길게 솟은 불의 담
  'skill.fireWall': () =>
    scene(
      '#2c0d08',
      '#a83a16',
      halo([128, 150], 170, 'ember') +
        floor(196, 'coal') +
        flame(blaze([128, 206], 300, 210, 8, 5), 'red') +
        flame(blaze([128, 210], 270, 170, 7, 11), 'ember') +
        flame(blaze([128, 214], 240, 110, 8, 2), 'white', 0.9) +
        form(
          'M-10 206L26 196L70 204L118 196L166 205L214 197L268 206V222L210 216L160 224L110 216L60 224L-10 220Z',
          'coal',
          1,
        ) +
        beam('M0 211L40 206L88 211L136 206L186 211L256 207', 5, 'ember') +
        sparks([128, 90], 124, 28, 'ember', 8),
      [128, 170],
    ),
  // 어둠에서 빗발치는 불씨
  'skill.emberRain': () =>
    scene(
      '#210c14',
      '#7c2b22',
      smoke('M-10 -10H270V40Q200 74 128 44T-10 56Z', '#3a2a2c', 0.9) +
        halo([120, 214], 130, 'ember') +
        floor(204, 'coal') +
        ripple([72, 222], 50, 11, 'ember') +
        ripple([188, 230], 58, 12, 'ember') +
        falling(150, 96, 15) +
        falling(226, 134, 12) +
        falling(26, 118, 13) +
        falling(104, 156, 12) +
        falling(188, 226, 24) +
        falling(70, 214, 20) +
        burn(rays([188, 226], 10, 58, 10, 6, 3) + rays([70, 214], 8, 46, 9, 5, 8), 'white') +
        sparks([130, 190], 116, 24, 'ember', 6),
      [128, 200],
    ),
  // 둥글게 도는 추
  'skill.chainWhirl': () =>
    scene(
      ...CHAIN,
      halo([128, 128], 130, 'straw', 0.6) +
        burn(arc([128, 128], 104, 40, 330, 30), 'ember') +
        burn(arc([128, 128], 112, 80, 326, 11), 'white') +
        burn(arc([128, 128], 68, 100, 320, 8), 'straw') +
        chain([118, 138], [196, 72], 5, 12, 'steel') +
        move(weight('broad', PLAIN, 2, 'ember'), { x: 74, y: -74, turn: 226, scale: 0.6 }) +
        solid(
          'M92 128Q100 100 128 98Q158 100 164 128Q162 160 128 162Q94 160 92 128Z',
          'quilt',
          2,
          fold('M110 108Q104 130 112 152M146 108Q152 130 144 152', 6),
        ) +
        form(disc([128, 128], 18, 20), 'leather', 2) +
        sparks([128, 128], 124, 22, 'ember', 9),
    ),
  // 땅을 긁으며 끌어당기는 추와 사슬
  'skill.weightPull': () =>
    scene(
      ...CHAIN,
      halo([176, 92], 120, 'straw', 0.6) +
        burn(
          streak([250, 6], [150, 74], 14) +
            streak([262, 74], [176, 118], 11) +
            streak([190, -8], [112, 52], 11),
          'straw',
        ) +
        chain([-14, 262], [120, 132], 7, 17, 'steel') +
        // 끌려오는 쪽을 가리키는 살
        burn('M62 116L52 204L140 194L120 176L74 182L80 136Z', 'straw') +
        burn('M106 72L96 160L184 150L164 132L118 138L124 92Z', 'ember') +
        move(weight('pick', PLAIN, 0, 'ember'), { x: 42, y: -34, turn: 224, scale: 0.94 }) +
        sparks([170, 90], 100, 20, 'ember', 4),
      [170, 90],
    ),
  // 바닥에 펼쳐져 조여 드는 쇠그물
  'skill.ironBind': () =>
    scene(
      ...CHAIN,
      halo([128, 128], 140, 'spirit', 0.8) +
        burn(arc([128, 128], 112, 0, 359, 9), 'spirit') +
        form(
          'M128 62C152 62 166 82 164 106L176 176L150 206H106L80 176L92 106C90 82 104 62 128 62Z',
          'coal',
          2,
        ) +
        burn('M106 98L122 104L108 112ZM150 98L134 104L148 112Z', 'red') +
        chain([14, 52], [204, 242], 11, 11, 'iron') +
        chain([242, 52], [52, 242], 11, 11, 'iron') +
        chain([128, 4], [252, 128], 7, 10, 'steel') +
        chain([128, 4], [4, 128], 7, 10, 'steel') +
        chain([4, 128], [128, 252], 7, 10, 'steel') +
        chain([252, 128], [128, 252], 7, 10, 'steel') +
        [knot(128, 166), knot(66, 66), knot(190, 66), knot(66, 190), knot(190, 190)].join('') +
        sparks([128, 128], 116, 12, 'spirit', 5),
    ),
  // 한 줄로 베고 지나간 자국
  'skill.edgeDash': () =>
    scene(
      ...EDGE,
      halo([176, 86], 120, 'frost', 0.9) +
        slash([-20, 236], [214, 48], 44, 'frost') +
        slash([-10, 256], [230, 78], 16, 'white') +
        slash([-20, 176], [140, 50], 12, 'frost') +
        slash([60, 268], [236, 132], 12, 'frost') +
        move(blade('broad', FINE, 0, 'ember'), { turn: 51, x: 40, y: -36, scale: 1 }) +
        burn(rays([214, 58], 8, 54, 9, 5, 6), 'white') +
        sparks([150, 110], 120, 18, 'frost', 7),
      [170, 90],
    ),
  // 둘레로 흩어지는 날
  'skill.bladeFan': () =>
    scene(
      ...EDGE,
      halo([128, 128], 130, 'frost', 0.9) +
        burn(arc([128, 128], 58, 0, 359, 7), 'frost') +
        Array.from({ length: 8 }, (_, i) =>
          move(
            burn(streak([128, 104], [128, 60], 15), 'frost') +
              form('M114 72L128 4L142 72L134 86H122Z', 'steel', 1) +
              carve('M128 26V74', 2.6) +
              form('M116 76H140L134 90H122Z', 'brass', 0),
            { turn: i * 45 + 14 },
          ),
        ).join('') +
        burn(disc([128, 128], 17) + rays([128, 128], 12, 48, 8, 6, 2), 'white') +
        sparks([128, 128], 124, 16, 'frost', 3),
    ),
  // 겹겹이 엇갈린 베기
  'skill.edgeFlurry': () =>
    scene(
      '#1a1230',
      '#7b5cae',
      halo([128, 128], 140, 'violet', 0.9) +
        slash([8, 60], [246, 150], 22, 'violet') +
        slash([244, 34], [16, 206], 26, 'frost') +
        slash([84, -8], [150, 262], 20, 'violet') +
        slash([190, 250], [60, 10], 16, 'frost') +
        slash([-6, 140], [262, 96], 18, 'white') +
        slash([28, 244], [236, 14], 24, 'white') +
        slash([22, 20], [238, 236], 22, 'white') +
        move(blade('pick', FINE, 0, 'ember'), { turn: -46, x: -26, y: 26, scale: 0.78 }) +
        move(blade('pick', FINE, 0, 'ember'), { turn: 46, x: 26, y: 26, scale: 0.78 }) +
        burn(rays([128, 122], 10, 66, 12, 6, 4), 'white') +
        sparks([128, 128], 124, 26, 'violet', 12),
    ),
}
