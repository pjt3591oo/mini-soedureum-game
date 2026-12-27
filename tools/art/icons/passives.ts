// 몸에 밴 것 여섯. 스킬보다 고요하게, 연장과 손의 가까운 모습이다.
import { burn, carve, cord, form, halo, type Icons, move, scene, sparks } from '../paint.ts'
import { lashes } from './effects.ts'
import { arc, crack, disc, QUENCH, rays, rivet, SOUND, STEEL, streak } from './skills.ts'

export const icons: Icons = {
  // 가죽을 감은 굳은 주먹
  'passive.callus': () =>
    scene(
      ...STEEL,
      halo([110, 100], 130, 'white', 0.5) +
        form('M150 170L262 212V270H120L96 214Z', 'darkLeather', 2) +
        form(
          'M36 96C38 62 62 48 88 52C112 34 144 36 162 52C190 50 212 72 210 104C214 142 196 178 164 190H88C56 184 36 150 36 96Z',
          'leather',
          2,
        ) +
        form(
          'M44 92C40 64 62 54 78 62L84 116L56 128C46 118 44 104 44 92ZM84 60C96 44 114 46 122 56L126 118L90 120ZM126 56C140 42 158 48 164 60L166 118L130 120ZM168 62C186 58 202 76 200 96L198 122L170 122Z',
          'leather',
          1,
        ) +
        form(
          'M64 134C100 120 150 126 184 136C196 150 188 172 170 176C136 164 100 162 72 168C56 162 54 144 64 134Z',
          'leather',
          1,
        ) +
        form(
          'M50 78L74 68L78 92L56 100ZM90 64L116 60L118 86L92 90ZM132 62L156 62L158 88L132 88ZM172 72L192 80L192 102L174 100Z',
          'iron',
          0,
        ) +
        carve('M84 148L96 156M108 144L122 154M136 146L150 158', 4) +
        form('M108 190L214 172L226 196L122 222Z', 'brass', 0) +
        rivet([140, 202], 5, 'iron') +
        rivet([194, 192], 5, 'iron'),
      [90, 90],
    ),
  // 고르게 드나드는 숨. 풀무의 주름과 두 줄기 바람
  'passive.evenBreath': () =>
    scene(
      ...SOUND,
      halo([128, 128], 130, 'spirit', 0.7) +
        burn(arc([128, 128], 108, 195, 345, 16) + arc([128, 128], 108, 15, 165, 16), 'spirit') +
        burn('M238 118L244 88L214 98ZM18 138L12 168L42 158Z', 'spirit') +
        form(
          'M74 70L182 70L166 92L186 110L166 128L186 146L166 164L182 186L74 186L90 164L70 146L90 128L70 110L90 92Z',
          'leather',
          2,
        ) +
        carve('M92 92H164M72 110H184M92 128H164M72 146H184M92 164H164', 5) +
        form('M58 50H198L206 62L196 78H60L50 62Z', 'wood', 1) +
        form('M58 178H198L206 192L196 206H60L50 192Z', 'wood', 1) +
        form('M112 34H144V52H112ZM116 204H140L136 236H120Z', 'brass', 0) +
        rivet([72, 64], 5) +
        rivet([184, 64], 5) +
        rivet([72, 192], 5) +
        rivet([184, 192], 5),
    ),
  // 쇠의 결에서 약한 자리를 짚는 정
  'passive.keenEye': () =>
    scene(
      '#1b232b',
      '#5f7888',
      form('M-14 70L60 50L128 62L200 46L270 64V270H-14Z', 'iron', 2) +
        carve(
          'M-10 104C50 88 80 112 128 100C180 88 210 106 266 92M-10 144C40 130 70 150 104 146M156 142C200 128 226 146 266 134M-10 190C50 176 90 196 128 186C180 172 220 192 266 178M-10 230C60 216 100 236 150 226C200 214 230 232 266 222',
          4,
        ) +
        halo([124, 160], 96, 'ember') +
        burn(
          crack([126, 158], 160, 116, 15, 4) +
            crack([126, 158], 28, 124, 15, 7) +
            crack([126, 158], 96, 90, 12, 3),
          'ember',
        ) +
        move(
          form('M108 -30H148V120L128 164L108 120Z', 'steel', 1) +
            form('M100 -30H156V34H100Z', 'brass', 1) +
            carve('M128 44V120', 4),
          { turn: 32, x: 20, y: -16 },
        ) +
        burn(rays([112, 154], 8, 50, 9, 5, 3), 'white'),
      [124, 150],
    ),
  // 불티를 놓치지 않는 눈
  'passive.sparkEye': () => scene('#2a0f0a', '#8f3d18', lashes(), [128, 128]),
  // 멀리 뻗어 끌어오는 쇠스랑
  'passive.longArm': () =>
    scene(
      ...STEEL,
      halo([190, 70], 110, 'spirit', 0.9) +
        burn(arc([196, 70], 74, 90, 290, 9) + arc([196, 70], 100, 105, 250, 7), 'spirit') +
        cord('M-10 266L142 114', 22, 'wood', 1) +
        form('M20 216L42 238L58 222L36 200ZM56 180L78 202L94 186L72 164Z', 'darkLeather', 0) +
        move(
          form(
            'M112 170V74L128 6L144 74V92C164 90 182 70 180 34C214 70 200 128 144 132V170Z',
            'steel',
            1,
          ) +
            form('M104 158H152V196H104Z', 'brass', 1) +
            carve('M128 34V146M104 176H152', 4),
          { turn: 45, x: 26, y: -22, scale: 1.02 },
        ) +
        halo([230, 104], 46, 'ember') +
        burn('M230 82L246 104L230 126L214 104Z', 'white') +
        sparks([200, 70], 70, 9, 'spirit', 4),
      [190, 70],
    ),
  // 손질해 반짝이는 병
  'passive.bottleCraft': () =>
    scene(
      ...QUENCH,
      halo([128, 150], 130, 'frost', 0.9) +
        form(
          'M104 62H152V92C192 106 208 134 206 168C204 212 178 236 128 236C78 236 52 212 50 168C48 134 64 106 104 92Z',
          'glass',
          2,
        ) +
        form(
          'M62 160C84 148 104 172 128 162C152 150 172 170 194 158C198 202 174 226 128 226C82 226 58 202 62 160Z',
          'water',
          1,
        ) +
        form('M96 52H160L164 66L158 82H98L92 66Z', 'brass', 1) +
        form('M108 22H148L152 52H104Z', 'wood', 1) +
        cord('M70 122C100 138 160 138 188 120', 9, 'darkLeather') +
        form('M140 132L176 126L178 152L158 166L140 156Z', 'copper', 0) +
        carve('M150 142L166 140M152 152L168 148', 3) +
        `<path d="M76 142C70 170 76 196 92 210" stroke="#fff" stroke-opacity=".8" stroke-width="8" stroke-linecap="round" fill="none"/>` +
        burn(
          streak([214, 44], [214, 18], 5) +
            streak([214, 44], [214, 72], 5) +
            streak([214, 44], [190, 44], 5) +
            streak([214, 44], [238, 44], 5) +
            disc([214, 44], 6),
          'white',
        ),
      [128, 150],
    ),
}
