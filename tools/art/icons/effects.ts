// 상태, 뜨임, 계기의 그림. 20~28 px로 보이므로 형태는 하나고 바탕은 단순하다.
import {
  burn,
  carve,
  cord,
  flame,
  form,
  halo,
  type Icons,
  move,
  scene,
  sparks,
  thing,
} from '../paint.ts'
import { arc, blaze, chain, crack, disc, drop, QUENCH, rivet, STEEL } from './skills.ts'

/** 불티가 눈동자인 눈. 패시브도 쓴다 */
export const lashes = () =>
  halo([128, 128], 140, 'ember') +
  form(
    'M4 132C40 74 84 46 130 46C178 46 220 76 252 128C216 184 176 210 128 210C80 210 38 184 4 132Z',
    'copper',
    2,
  ) +
  `<path d="M26 132C58 92 92 74 130 74C168 74 202 96 230 129C200 166 168 184 128 184C88 184 54 166 26 132Z" fill="#0a0605"/>` +
  halo([128, 128], 78, 'ember') +
  burn(disc([128, 128], 48) + disc([128, 128], 34), 'ember') +
  burn('M128 74L138 118L184 128L138 138L128 184L118 138L72 128L118 118Z', 'white') +
  sparks([128, 128], 116, 12, 'ember', 8)

const cracked = () =>
  scene(
    '#1f1c1a',
    '#7a6a58',
    form('M22 22H112L128 82L100 122L126 170L104 236H22Z', 'iron', 2) +
      form('M146 18H234V234H134L158 172L130 122L160 80Z', 'iron', 2) +
      burn('M124 6L138 80L112 122L138 172L114 250H124L150 172L124 122L152 80L138 6Z', 'ember') +
      carve(
        crack([104, 122], 190, 74, 9, 3) +
          crack([156, 170], 20, 70, 9, 6) +
          crack([154, 80], -20, 66, 8, 9),
        3,
      ) +
      rivet([44, 46], 9) +
      rivet([212, 46], 9) +
      rivet([44, 212], 9) +
      rivet([212, 212], 9),
  )
const slow = () =>
  scene(
    '#232a36',
    '#8494aa',
    halo([150, 150], 130, 'white', 0.45) +
      form('M8 10H100V84H8ZM30 30H78V64H30Z', 'steel', 1) +
      chain([78, 66], [122, 104], 3, 17, 'steel') +
      form(disc([156, 158], 88), 'iron', 2) +
      form('M92 98L122 76L142 96L112 122Z', 'brass', 1) +
      form(arc([156, 158], 70, -30, 130, 16), 'darkIron', 0) +
      `<path d="M96 166C94 146 102 130 114 122" stroke="#fff" stroke-width="10" stroke-linecap="round" fill="none" opacity=".75"/>`,
    [150, 140],
  )
const burning = (seed: number) =>
  scene(
    '#4a1206',
    '#d8621c',
    flame(blaze([128, 236], 210, 240, 4, seed), 'red') +
      flame(blaze([128, 234], 164, 196, 3, seed + 2), 'ember') +
      burn(
        'M92 226C68 180 112 156 116 92C158 124 150 158 164 170C172 162 172 152 170 142C198 176 186 212 162 228Z',
        'white',
      ),
    [128, 170],
  )

export const icons: Icons = {
  // ── 해로운 것 ──
  'ailment.burn': () => burning(5),
  'ailment.chill': () =>
    scene(
      '#0e2f4c',
      '#4f9ccb',
      halo([128, 128], 120, 'frost', 0.7) +
        [0, 60, 120, 180, 240, 300]
          .map((turn) =>
            move(
              form(
                'M128 126L112 84L118 26L128 8L138 26L144 84ZM116 78L88 54L92 40L122 60ZM140 78L168 54L164 40L134 60Z',
                'glass',
                1,
              ),
              { turn },
            ),
          )
          .join('') +
        burn('M128 104L149 116V140L128 152L107 140V116Z', 'frost'),
    ),
  'ailment.slow': slow,
  'ailment.cracked': cracked,
  // 흘러내리는 검은 기름
  'ailment.soaked': () =>
    scene(
      '#4a3414',
      '#d8a544',
      halo([128, 190], 120, 'straw', 0.9) +
        form(
          'M-14 -14H270V66C252 70 246 88 244 112C240 132 216 132 212 112C210 92 200 86 190 92C178 100 180 140 176 180C172 210 134 210 130 180C128 140 126 108 112 104C98 104 98 124 94 142C88 160 62 160 58 140C54 108 42 82 -14 78Z',
          'coal',
          2,
        ) +
        `<path d="M8 34C50 60 96 44 134 40C176 36 214 52 248 30C214 62 176 52 136 56C96 60 50 72 8 34Z" fill="#ffd98a" opacity=".85"/><path d="M146 104C140 134 142 164 150 184C154 160 152 130 146 104ZM70 96C66 116 68 130 74 140C78 124 76 108 70 96Z" fill="#fff0c4" opacity=".9"/>` +
        form(drop([84, 220], 22), 'glass', 2, 'style="fill:#7a5320"'),
      [128, 200],
    ),
  // ── 이로운 것 ──
  // 겹쳐 선 빛나는 방패
  'boon.barrier': () =>
    scene(
      '#152536',
      '#5f8fb8',
      halo([128, 128], 140, 'frost') +
        form(
          'M128 18L222 48V126C222 186 178 224 128 244C78 224 34 186 34 126V48Z',
          'blueSteel',
          2,
        ) +
        burn(
          'M128 18L222 48V126C222 186 178 224 128 244C78 224 34 186 34 126V48ZM128 38L52 62V126C52 174 88 206 128 224C168 206 204 174 204 126V62Z'.replace(
            /^/,
            '',
          ),
          'frost',
        ) +
        form('M128 72L176 88V128C176 160 154 182 128 194C102 182 80 160 80 128V88Z', 'steel', 1),
    ),
  'boon.emberCloak': () =>
    scene(
      '#3a0f08',
      '#b04818',
      halo([128, 128], 130, 'ember') +
        [0, 90, 180, 270]
          .map((turn) =>
            move(
              flame(
                'M128 10C180 12 220 50 226 102C206 72 176 62 150 66C160 48 150 24 128 10Z',
                'ember',
              ) +
                burn(
                  'M136 20C176 26 206 52 216 84C190 60 168 54 146 58C152 44 148 30 136 20Z',
                  'white',
                ),
              { turn },
            ),
          )
          .join('') +
        form('M128 78L172 128L128 178L84 128Z', 'coal', 1) +
        burn('M128 98L154 128L128 158L102 128Z', 'white'),
    ),
  // 고약 단지
  'boon.salve': () =>
    scene(
      '#16342b',
      '#5fa585',
      halo([128, 90], 120, 'spirit', 0.8) +
        form('M44 112H212C222 160 210 206 186 236H70C46 206 34 160 44 112Z', 'stone', 2) +
        form(
          'M56 104C58 66 92 72 98 44C124 62 148 38 160 56C172 76 202 72 200 104Z',
          'salt',
          2,
          'style="fill:#a8e6c4"',
        ) +
        form('M34 98H222L226 112L218 126H38L30 112Z', 'copper', 1) +
        burn('M116 146H140V166H160V188H140V208H116V188H96V166H116Z', 'spirit'),
      [128, 90],
    ),
  // 기름 먹은 비늘
  'boon.scaleOil': () =>
    scene(
      '#1a2a30',
      '#5a8088',
      [
        [30, 60],
        [128, 60],
        [226, 60],
        [79, 118],
        [177, 118],
        [30, 176],
        [128, 176],
        [226, 176],
        [79, 234],
        [177, 234],
      ]
        .reverse()
        .map(([x, y]) =>
          form(
            `M${x - 54} ${y - 62}H${x + 54}C${x + 56} ${y - 10} ${x + 34} ${y + 20} ${x} ${y + 40}C${x - 34} ${y + 20} ${x - 56} ${y - 10} ${x - 54} ${y - 62}Z`,
            'blueSteel',
            1,
          ),
        )
        .join('') +
        form(
          'M-14 -14H270V34C240 40 226 60 220 92C214 112 192 110 188 92C184 66 172 62 160 78C150 100 154 140 148 172C142 196 114 196 110 172C106 132 106 84 88 72C72 70 74 98 68 112C60 128 42 124 38 108C34 74 20 44 -14 40Z',
          'glass',
          2,
          'style="fill:#e8a02c"',
        ),
    ),
  // 물 듣는 젖은 헝겊
  'boon.coldCloth': () =>
    scene(
      '#0e3444',
      '#4a9cb4',
      halo([128, 200], 90, 'frost', 0.7) +
        form('M10 42C60 14 196 14 246 42L238 74C190 54 66 54 18 74Z', 'wood', 1) +
        form(
          'M36 22C78 12 178 12 222 24C214 66 226 104 214 150C202 178 186 150 170 172C156 196 140 176 126 158C112 186 92 196 78 172C64 156 50 172 40 146C48 104 30 66 36 22Z',
          'linen',
          2,
          'style="fill:#a4d6de"',
        ) +
        form(
          'M70 20C62 70 84 112 78 168C100 190 106 160 108 140C114 96 96 60 104 18ZM166 18C176 66 152 112 168 168C184 154 190 160 196 150C204 104 186 62 196 20Z',
          'linen',
          1,
          'style="fill:#7fbccb"',
        ) +
        form(`${drop([80, 222], 17)}${drop([130, 224], 20)}${drop([182, 220], 16)}`, 'water', 1),
      [128, 110],
    ),
  // 숫돌에 가는 날
  'boon.whetstone': () =>
    scene(
      '#24262c',
      '#7d8088',
      form('M14 176L188 176L242 140V196L190 240H14Z', 'stone', 2) +
        form('M14 172L68 138H242L190 180H14Z', 'stone', 0) +
        form('M22 146L186 16L236 26L216 84L70 162Z', 'steel', 1) +
        burn('M22 148L70 164L216 86L212 98L74 174L20 156Z', 'straw') +
        sparks([60, 146], 66, 12, 'ember', 3),
      [90, 140],
    ),
  // 등잔
  'boon.lampOil': () =>
    scene(
      '#33230c',
      '#c08a32',
      halo([128, 136], 150, 'straw') +
        cord('M84 62C84 6 172 6 172 62', 11, 'iron') +
        form('M70 60H186L200 84H56Z', 'brass', 1) +
        burn('M72 84H184L190 200H66Z', 'straw') +
        burn(
          'M128 100C158 134 162 156 152 178C142 194 114 194 104 178C94 156 116 138 128 100Z',
          'white',
        ) +
        form('M62 84H78V202H62ZM178 84H194V202H178Z', 'iron', 0) +
        form('M50 200H206L216 236H40Z', 'brass', 1),
      [128, 140],
    ),
  // 바이스에 물린 막대
  'boon.steadyHands': () =>
    scene(
      ...STEEL,
      halo([128, 110], 110, 'white', 0.5) +
        form('M108 0H148V256H108Z', 'copper', 1) +
        form('M8 66H92L108 84V160L92 178H8Z', 'iron', 2) +
        form('M248 66H164L148 84V160L164 178H248Z', 'iron', 2) +
        carve('M30 92H78M30 122H78M30 152H78M226 92H178M226 122H178M226 152H178', 6) +
        form('M8 196H248V230H8Z', 'steel', 1),
    ),
  // 여덟 금 뒤의 크고 뜨거운 하나
  'boon.ninthStroke': () =>
    scene(
      '#241a18',
      '#7c4a34',
      [0, 1, 2, 3]
        .map((i) => {
          const x = 24 + i * 36
          return form(
            `M${x} 40L${x + 20} 34L${x + 18} 116L${x + 4} 122ZM${x + 2} 142L${x + 22} 136L${x + 20} 218L${x + 6} 224Z`,
            'steel',
            0,
          )
        })
        .join('') +
        halo([204, 128], 100, 'ember') +
        burn('M182 14L232 6L222 236L196 250Z', 'ember') +
        burn('M196 34L218 28L212 214L202 222Z', 'white'),
      [204, 128],
    ),
  'boon.sparkEye': () => scene('#2a0f0a', '#8f3d18', lashes()),
  // ── 적의 상태 ──
  'mark.cracked': cracked,
  'status.slow': slow,
  'status.burning': () => burning(12),
  'status.wet': () =>
    scene(
      ...QUENCH,
      halo([110, 150], 120, 'frost', 0.8) +
        form(drop([104, 160], 66), 'water', 2) +
        form(drop([204, 196], 32), 'water', 1) +
        `<path d="M62 160C62 184 76 202 96 208" stroke="#fff" stroke-width="12" stroke-linecap="round" fill="none" opacity=".85"/>`,
    ),
  // 넘어진 종
  'status.groggy': () =>
    scene(
      '#1e2028',
      '#6a6478',
      form('M-14 214L270 200V270H-14Z', 'stone', 0) +
        move(
          form(
            'M106 40H150C178 56 176 120 206 170L214 190H42L50 170C80 120 78 56 106 40Z',
            'copper',
            2,
          ) +
            form('M34 184H222V208H34Z', 'brass', 1) +
            form(disc([128, 26], 18) + disc([128, 26], 8), 'iron', 0),
          { turn: 68, x: 4, y: 14, scale: 0.92 },
        ) +
        burn(arc([170, 60], 40, 160, 330, 10) + arc([170, 60], 62, 180, 310, 8), 'violet'),
    ),
  // 울려 떨리는 머리 위의 종
  'status.stun': () =>
    scene(
      '#2c2510',
      '#a08a3a',
      halo([128, 128], 130, 'straw', 0.9) +
        burn(
          arc([128, 128], 92, 140, 220, 15) +
            arc([128, 128], 92, -40, 40, 15) +
            arc([128, 128], 118, 148, 212, 11) +
            arc([128, 128], 118, -32, 32, 11),
          'straw',
        ) +
        form(disc([128, 210], 20), 'iron', 1) +
        form(
          'M112 38H144C166 52 162 110 184 160L192 178H64L72 160C94 110 90 52 112 38Z',
          'brass',
          2,
        ) +
        form('M56 172H200V194H56Z', 'copper', 1),
    ),
  // ── 뜨임 셋. 빛깔과 꼴이 함께 다르다 ──
  // 굳셈: 포개 두른 푸른 쇠판
  'temper.hard': () =>
    scene(
      '#0f2740',
      '#4a86bc',
      halo([128, 128], 130, 'frost', 0.6) +
        [168, 108, 48]
          .map((y) =>
            form(
              `M18 ${y}L128 ${y - 34}L238 ${y}V${y + 38}L128 ${y + 72}L18 ${y + 38}Z`,
              'blueSteel',
              2,
            ),
          )
          .join('') +
        burn('M18 48L128 14L238 48L128 26Z', 'frost'),
    ),
  // 질김: 꼬아 감은 보랏빛 쇠
  'temper.tough': () =>
    scene(
      '#241539',
      '#7a55b0',
      halo([128, 128], 130, 'violet', 0.8) +
        move(
          [-1, 0, 1, 2, 3, 4, 5]
            .map((i) =>
              form(
                `M72 ${i * 44 + 22}C100 ${i * 44 - 14} 160 ${i * 44 + 14} 186 ${i * 44 - 26}V${i * 44 + 12}C160 ${i * 44 + 52} 100 ${i * 44 + 24} 72 ${i * 44 + 60}Z`,
                'steel',
                1,
                'style="fill:#a77fe0"',
              ),
            )
            .join(''),
          { turn: 38 },
        ),
    ),
  // 날섬: 짚빛으로 선 날
  'temper.keen': () =>
    scene(
      '#3a2808',
      '#b98c2e',
      halo([150, 110], 130, 'straw', 0.8) +
        form('M20 250L44 156L236 8L212 122L110 214Z', 'steel', 2) +
        burn('M236 8L212 122L110 214L20 250L96 198L190 112Z', 'white') +
        carve('M64 172L196 66', 6),
    ),
  // ── 계기 ──
  'hud.heat': () =>
    thing(
      halo([128, 150], 124, 'ember', 0.8) +
        flame(
          'M134 6C146 56 214 84 214 160C214 214 178 246 128 246C78 246 42 214 42 164C42 124 72 108 84 66C102 84 108 100 110 118C132 90 140 50 134 6Z',
          'ember',
        ) +
        burn('M126 232C92 214 88 180 126 128C164 176 162 214 126 232Z', 'white'),
    ),
  // 쇠테를 두른 심장
  'hud.life': () =>
    thing(
      form(
        'M128 238C70 196 20 152 22 92C24 44 88 22 128 66C168 22 232 44 234 92C236 152 186 196 128 238Z',
        'iron',
        2,
      ) +
        burn(
          'M128 208C84 174 48 140 50 98C54 66 98 58 128 100C158 58 202 66 206 98C208 140 172 174 128 208Z',
          'blood',
        ) +
        burn(arc([90, 104], 26, 170, 280, 9), 'bone') +
        form('M120 58H136V92L128 104L120 92Z', 'brass', 0) +
        rivet([128, 222], 7),
    ),
  // 못물병. 칸이 3:4라 좌우 32는 비운다
  'hud.flask': () => thing(flask(true)),
  'hud.flaskEmpty': () => thing(flask(false)),
  // 낮게 굴러 나가는 몸
  'hud.roll': () =>
    thing(
      burn(arc([128, 128], 104, 40, 200, 12), 'frost') +
        form(
          'M36 156C22 92 62 30 128 28C170 27 202 48 218 80L244 66L238 142L172 106L194 94C182 72 158 58 130 58C82 60 54 104 66 150C54 146 44 150 36 156Z',
          'blueSteel',
          2,
        ) +
        form('M92 92L144 84L150 136C168 148 194 150 206 166L204 190H96L90 176Z', 'leather', 2) +
        form('M90 186H208L206 204H88Z', 'darkLeather', 0) +
        form('M88 86L148 78L150 100L90 108Z', 'brass', 0) +
        carve('M112 130L146 124M110 148L148 142', 4),
    ),
}

function flask(full: boolean) {
  const glass =
    'M104 72H152V98C190 112 206 140 206 172C206 220 176 246 128 246C80 246 50 220 50 172C50 140 66 112 104 98Z'
  return (
    (full ? halo([128, 172], 110, 'frost', 0.6) : '') +
    form(glass, 'glass', 2, full ? '' : 'style="fill:#3a444c"') +
    (full
      ? form(
          'M62 156C86 142 106 168 128 158C152 146 172 166 194 154C202 206 176 234 128 234C80 234 54 206 62 156Z',
          'water',
          2,
        ) + burn(disc([106, 196], 9) + disc([144, 184], 7) + disc([138, 212], 6), 'frost')
      : carve(crack([92, 140], 60, 70, 6, 4), 3)) +
    form('M92 54H164V80H92Z', full ? 'brass' : 'iron', 1) +
    form('M106 14H150L154 54H102Z', full ? 'wood' : 'darkIron', 1) +
    `<path d="M74 152C66 180 72 206 88 220" stroke="#fff" stroke-opacity="${full ? 0.85 : 0.28}" stroke-width="9" stroke-linecap="round" fill="none"/>`
  )
}
