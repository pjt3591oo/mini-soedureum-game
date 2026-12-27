// 문양 열. 레벨마다 짝이 하나씩이고, 짝끼리는 구도와 밝기가 서로 반대다.
import { burn, carve, flame, form, halo, type Icons, move, scene, smoke, sparks } from '../paint.ts'
import {
  arc,
  blaze,
  crack,
  disc,
  FORGE,
  floor,
  hammer,
  QUENCH,
  rays,
  rivet,
  streak,
  TEMPER,
} from './skills.ts'

const LINKS = [
  [128, 84, 'straw', 'brass'],
  [84, 162, 'frost', 'blueSteel'],
  [172, 162, 'violet', 'steel'],
] as const
/** 뜨임 하나를 새긴 쇠고리 */
const link = ([x, y, heat, skin]: (typeof LINKS)[number]) =>
  halo([x, y], 78, heat, 0.5) +
  form(disc([x, y], 60) + disc([x, y], 37), skin, 1) +
  burn(disc([x, y], 52) + disc([x, y], 45), heat).replace('<path ', '<path fill-rule="evenodd" ')
/** 고르게 자리 잡은 기포 */
const BUBBLES = Array.from({ length: 7 }, (_, i) => {
  const turn = (i * Math.PI) / 3
  return i === 6
    ? ([128, 128, 25] as const)
    : ([
        Math.round(128 + 54 * Math.cos(turn)),
        Math.round(128 + 54 * Math.sin(turn)),
        17 + (i % 2) * 3,
      ] as const)
})

export const icons: Icons = {
  // 잿더미에 묻혀 식지 않는 쇳덩이. 고요하다
  'engraving.afterglow': () =>
    scene(
      '#170f10',
      '#5a2a1a',
      halo([128, 136], 130, 'red') +
        smoke(
          'M108 70C80 50 130 36 104 6C96 -4 120 -20 128 -30H150C130 0 160 6 142 36C132 54 150 60 146 74Z',
          '#a39894',
          0.45,
        ) +
        form('M46 134L70 84L122 60L178 74L212 124L204 176L160 206H88L50 180Z', 'coal', 2) +
        burn(
          'M70 130L96 92L132 78L122 104L100 122L96 142ZM144 80L172 92L192 124L164 128L142 112ZM110 128L132 116L156 134L188 140L180 168L150 164L128 176L104 156Z',
          'ember',
        ) +
        burn('M118 134L132 126L150 142L146 154L128 160L114 148Z', 'white') +
        halo([130, 142], 60, 'ember', 0.6) +
        form(
          'M-14 196C10 162 34 186 60 172C84 184 100 198 128 190C160 200 172 178 200 176C226 184 246 168 270 190V270H-14Z',
          'cloth',
          2,
        ) +
        form(
          'M36 206L58 196L70 212L52 222ZM98 214L112 206L124 216L110 226ZM182 200L198 190L214 202L196 214Z',
          'coal',
          0,
        ) +
        sparks([128, 140], 84, 7, 'ember', 3),
      [128, 140],
    ),
  // 화덕 아가리를 가득 채워 치솟는 불
  'engraving.strongFire': () =>
    scene(
      ...FORGE,
      halo([128, 130], 160, 'ember') +
        flame(blaze([128, 256], 250, 250, 5, 2), 'ember') +
        flame(blaze([128, 252], 176, 190, 4, 11), 'white') +
        burn(
          'M100 236C84 190 118 170 116 122C150 148 142 172 156 188C164 178 164 166 162 154C190 186 182 222 160 240Z',
          'white',
        ) +
        form('M-14 270V-14H28C14 60 14 140 34 206L46 270Z', 'stone', 2) +
        form('M270 270V-14H228C242 60 242 140 222 206L210 270Z', 'stone', 2) +
        carve('M-6 54H22M-6 118H20M-6 184H28M262 54H234M262 118H236M262 184H228', 4) +
        form('M20 236H236L246 262H10Z', 'darkIron', 1) +
        rivet([48, 250], 5) +
        rivet([208, 250], 5) +
        sparks([128, 76], 110, 24, 'ember', 6),
      [128, 170],
    ),
  // 물속 깊이 곧장 꽂힌 달군 날
  'engraving.deepQuench': () =>
    scene(
      '#041a2a',
      '#1f6480',
      `<defs><linearGradient id="dip" gradientUnits="userSpaceOnUse" x1="128" y1="60" x2="128" y2="224"><stop offset="0" stop-color="#aebccb"/><stop offset=".28" stop-color="#6b4a56"/><stop offset=".5" stop-color="#e0481c"/><stop offset=".8" stop-color="#ffb045"/><stop offset="1" stop-color="#fff4cf"/></linearGradient></defs>` +
        halo([128, 190], 140, 'frost') +
        burn(
          streak([60, 60], [76, 232], 12) +
            streak([196, 60], [180, 232], 12) +
            streak([28, 84], [46, 200], 7) +
            streak([228, 84], [210, 200], 7),
          'frost',
        ) +
        halo([128, 190], 80, 'ember', 0.8) +
        form('M90 -20H166L172 150L128 232L84 150Z', 'steel', 1, 'style="fill:url(#dip)"') +
        carve('M128 -10V196', 5) +
        form(
          'M-14 44C30 30 60 54 92 42V72C60 84 30 58 -14 72ZM164 42C196 54 226 30 270 44V72C226 58 196 84 164 72Z',
          'water',
          1,
        ) +
        halo([128, 232], 60, 'white') +
        burn(rays([128, 232], 10, 70, 11, 6, 3), 'white') +
        [
          [56, 124, 10],
          [204, 136, 11],
          [72, 168, 7],
          [190, 100, 7],
          [34, 168, 7],
          [226, 176, 6],
        ]
          .map(([x, y, r]) => form(disc([x, y], r), 'glass', 0))
          .join(''),
      [128, 200],
    ),
  // 수면을 타고 멀리 퍼지는 테
  'engraving.wideQuench': () =>
    scene(
      ...QUENCH,
      halo([128, 140], 150, 'frost', 0.8) +
        `<path d="M-10 104H266V266H-10Z" fill="#0a3a4e" opacity=".65"/>` +
        form(disc([128, 158], 138, 70) + disc([128, 154], 112, 52), 'water', 2) +
        burn(arc([128, 150], 122, 185, 355, 7, 0.5), 'white') +
        form(disc([128, 156], 88, 42) + disc([128, 153], 68, 29), 'water', 1) +
        halo([128, 152], 74, 'ember') +
        burn(disc([128, 154], 38, 15), 'white') +
        smoke(
          'M96 140C70 110 116 90 96 50C120 66 136 40 128 0C164 30 146 70 166 84C184 104 166 126 160 140Z',
          '#e2f6f8',
          0.65,
        ) +
        burn(
          streak([84, 118], [10, 40], 9) +
            streak([172, 118], [246, 40], 9) +
            streak([106, 108], [62, 18], 7) +
            streak([150, 108], [194, 18], 7),
          'frost',
        ) +
        sparks([128, 110], 120, 16, 'frost', 5),
      [128, 150],
    ),
  // 한 자루에 길게 번진 뜨임색
  'engraving.longTemper': () =>
    scene(
      ...TEMPER,
      halo([128, 128], 140, 'violet', 0.7) +
        burn(streak([-20, 190], [180, -10], 8) + streak([70, 276], [276, 76], 8), 'violet') +
        `<defs><linearGradient id="long" gradientUnits="userSpaceOnUse" x1="50" y1="206" x2="230" y2="26"><stop offset="0" stop-color="#6f8796"/><stop offset=".2" stop-color="#5aa6dc"/><stop offset=".45" stop-color="#7c56c8"/><stop offset=".62" stop-color="#c0568e"/><stop offset=".8" stop-color="#f0c458"/><stop offset="1" stop-color="#fff6d8"/></linearGradient></defs>` +
        form(
          'M46 172C100 124 150 70 246 8C186 104 132 156 86 212Z',
          'steel',
          2,
          'style="fill:url(#long)"',
        ) +
        carve('M76 182C120 138 160 96 210 48', 5) +
        form('M-20 244L34 188L70 222L14 280Z', 'darkLeather', 1) +
        carve('M4 222L38 256M20 206L54 240', 5) +
        form('M26 168L44 152L106 214L90 232Z', 'brass', 1) +
        halo([226, 26], 70, 'white', 0.8) +
        sparks([170, 90], 100, 14, 'straw', 5),
      [128, 128],
    ),
  // 서로 다른 뜨임 셋이 겹친 테
  'engraving.layeredTemper': () =>
    scene(
      ...TEMPER,
      halo([128, 128], 130, 'violet', 0.8) +
        LINKS.map(link).join('') +
        `<defs><clipPath id="over"><path d="M150 84H204V134H150Z"/></clipPath></defs><g clip-path="url(#over)">${link(LINKS[0])}</g>` +
        halo([128, 136], 44, 'white', 0.9) +
        burn('M128 114L141 136L128 158L115 136Z', 'white') +
        sparks([128, 128], 118, 14, 'violet', 2),
    ),
  // 오래 끓어 김이 높이 솟는 솥. 옆에서 본다
  'engraving.longBoil': () =>
    scene(
      '#26140f',
      '#8a5030',
      halo([128, 120], 140, 'ember', 0.8) +
        smoke(
          'M70 130C30 90 90 70 62 20C56 0 70 -20 80 -30H180C160 0 206 30 184 62C176 90 214 100 186 130Z',
          '#e6d6c6',
          0.75,
        ) +
        flame(blaze([128, 266], 230, 90, 7, 4), 'ember') +
        burn(
          'M54 130C60 96 82 108 88 88C100 104 112 74 128 70C140 86 152 78 162 98C178 88 196 104 202 130Z',
          'ember',
        ) +
        burn(
          'M76 130C84 112 98 118 106 102C120 108 128 92 138 96C146 110 164 104 180 130Z',
          'white',
        ) +
        form('M42 132H214C226 180 204 224 178 236H78C52 224 30 180 42 132Z', 'darkIron', 2) +
        form('M28 122H228L234 134L226 148H30L22 134Z', 'copper', 1) +
        form(
          'M24 150C2 154 2 190 32 188L36 176C20 178 18 164 38 162ZM232 150C254 154 254 190 224 188L220 176C236 178 238 164 218 162Z',
          'iron',
          0,
        ) +
        carve('M60 172C64 196 78 214 92 222', 4) +
        rivet([58, 135], 4) +
        rivet([198, 135], 4) +
        sparks([128, 80], 100, 18, 'ember', 8),
      [128, 110],
    ),
  // 넘치지 않고 고르게 끓는 솥. 위에서 본다
  'engraving.evenBoil': () =>
    scene(
      '#1b1715',
      '#5b4a3e',
      form(
        'M4 98C-10 112 -10 144 4 158L30 156V100ZM252 98C266 112 266 144 252 158L226 156V100Z',
        'copper',
        1,
      ) +
        form(disc([128, 128], 116), 'darkIron', 2) +
        form(disc([128, 128], 112) + disc([128, 128], 92), 'iron', 1) +
        halo([128, 128], 130, 'ember', 0.6) +
        burn(disc([128, 128], 88), 'ember') +
        `<g fill="none" stroke="#fff3cf" stroke-linecap="round">${BUBBLES.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffcf6e" fill-opacity=".75" stroke-width="4"/><path d="M${x - r * 0.5} ${y - r * 0.1}A${r * 0.55} ${r * 0.55} 0 0 1 ${x + r * 0.1} ${y - r * 0.5}" stroke="#fff" stroke-width="4"/><path d="M${x + r * 0.6} ${y + r * 0.2}A${r * 0.6} ${r * 0.6} 0 0 1 ${x} ${y + r * 0.62}" stroke="#c2440e" stroke-width="3"/>`).join('')}</g>` +
        burn(arc([128, 128], 80, 0, 359, 4), 'white'),
      [128, 128],
    ),
  // 외피를 뚫고 나가는 새하얀 메
  'engraving.whiteMastery': () =>
    scene(
      '#33291f',
      '#d9bb90',
      halo([110, 156], 190, 'white') +
        burn(rays([100, 164], 50, 210, 20, 13, 4), 'white') +
        form('M-14 214L36 190L70 206L104 192L150 212L196 196L270 216V270H-14Z', 'darkIron', 1) +
        form(
          'M14 120L42 104L54 134L28 148ZM10 50L30 38L40 62L20 72ZM204 176L236 166L240 196L212 200ZM150 214L172 206L176 230L156 236Z',
          'iron',
          0,
        ) +
        move(hammer(false, 'steel'), { turn: -52, x: 6, y: -14, scale: 1.06 }) +
        halo([84, 176], 104, 'white') +
        halo([84, 176], 60, 'white') +
        burn(rays([84, 186], 16, 88, 14, 8, 9), 'white') +
        sparks([90, 180], 116, 18, 'white', 7),
      [100, 160],
    ),
  // 집게에 물린 붉은 쇠. 적은 열로도 벼린다
  'engraving.redMastery': () =>
    scene(
      '#1a0809',
      '#7a2016',
      halo([100, 150], 140, 'red') +
        floor(212, 'iron') +
        move(
          form('M80 58L172 64L180 128L174 196L84 192L74 124Z', 'coal', 2) +
            burn('M88 70L164 74L170 128L166 186L92 182L84 126Z', 'red') +
            burn('M98 120L156 126L160 178L100 176Z', 'ember') +
            carve(crack([92, 92], 14, 60, 5, 4) + crack([164, 132], 165, 40, 5, 6), 3),
          { turn: 48, x: -38, y: 26, scale: 1.08 },
        ) +
        form(
          'M270 -14L172 88L146 88L118 110L104 98L132 66L160 66L246 -14ZM270 44L188 126L186 150L160 178L148 164L162 142L166 112L270 10Z',
          'iron',
          1,
        ) +
        rivet([178, 98], 11) +
        burn(crack([30, 218], -8, 100, 9, 3), 'red') +
        sparks([92, 160], 104, 12, 'red', 4),
      [100, 160],
    ),
}
