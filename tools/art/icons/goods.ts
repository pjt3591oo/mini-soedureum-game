// 쓰는 물건 여덟, 재료 다섯, 쇳조각과 자물쇠와 쐐기와 종.
import {
  circ,
  dark,
  fold,
  hole,
  lit,
  rivets,
  scratch,
  soft,
  solid,
  stitch,
  wash,
} from '../itemBrush.ts'
import {
  beam,
  burn,
  carve,
  cord,
  form,
  halo,
  type Icons,
  move,
  type SkinId,
  sparks,
  thing,
} from '../paint.ts'

/** 모난 결정 하나. 밝은 면과 어두운 면이 능선에서 만난다 */
const shard = (
  skin: SkinId,
  [x, y]: readonly [number, number],
  wide: number,
  tall: number,
  turn: number,
) =>
  move(
    solid(
      `M128 ${128 - tall}L${128 + wide} ${128 - tall * 0.55}L${128 + wide * 0.85} ${128 + tall * 0.7}L128 ${128 + tall}L${128 - wide * 0.9} ${128 + tall * 0.6}L${128 - wide} ${128 - tall * 0.5}Z`,
      skin,
      1,
      wash(
        `M128 ${128 - tall}L${128 + wide} ${128 - tall * 0.55}L${128 + wide * 0.85} ${128 + tall * 0.7}L128 ${128 + tall}L${128 + wide * 0.15} ${128 - tall * 0.3}Z`,
        '#04121c',
        0.45,
        1,
      ) +
        lit(
          `M128 ${128 - tall}L${128 + wide * 0.15} ${128 - tall * 0.3}L128 ${128 + tall}M${128 - wide} ${128 - tall * 0.5}L${128 + wide * 0.15} ${128 - tall * 0.3}L${128 + wide} ${128 - tall * 0.55}`,
          2.6,
          0.8,
          0.5,
        ),
    ),
    { x: x - 128, y: y - 128, turn },
  )

export const icons: Icons = {
  // 삼베로 덮은 단지에서 떠낸 풀빛 고약
  'good.salve': () =>
    thing(
      solid(
        'M44 108Q30 178 72 226Q128 246 184 226Q226 178 212 108Z',
        'copper',
        2,
        dark('M52 190Q128 250 206 190', 26, 0.5, 9) +
          soft('M60 136Q128 160 196 136', 7, '#3a160a', 0.7, 1),
      ) +
        carve('M70 160L84 176L98 164L112 180L128 168L144 180L158 164L172 176L186 160', 4) +
        form(circ(128, 104, 92, 34), 'hide', 1) +
        hole(circ(128, 104, 76, 24), '#1c2412') +
        solid(
          'M56 108Q62 84 90 88Q104 62 132 74Q158 58 172 84Q198 86 200 108Q168 130 128 128Q86 130 56 108Z',
          'slime',
          2,
          soft('M86 96Q104 78 128 86T170 92', 6, '#f2ffd0', 0.8, 2),
        ) +
        cord('M150 92L214 24', 15, 'wood', 1) +
        form('M206 14L228 24L222 44L202 40Z', 'wood', 0) +
        cord('M48 132Q128 160 208 132', 7, 'linen') +
        cord('M60 138L42 176M60 138L74 178', 6, 'linen'),
    ),
  // 쇠 집게 받침에 얹은 달아오른 덩이
  'good.emberLump': () => {
    /** 윗면이 달아오른 숯덩이 하나 */
    const lump = (path: string, hot: string) =>
      solid(path, 'coal', 2, wash(hot, '#ff5a12', 0.95, 5) + wash(hot, '#ffd27a', 0.75, 12)) +
      scratch(hot, 0.25)
    return thing(
      halo([128, 120], 116, 'ember', 0.8) +
        burn('M56 184L70 96L128 50L190 92L204 184L128 206Z', 'ember') +
        lump(
          'M32 176L40 128L74 108L112 124L116 172L84 200L48 198Z',
          'M48 134L74 118L104 130L86 150L56 152Z',
        ) +
        lump(
          'M144 176L148 124L188 104L222 128L226 174L198 202L160 200Z',
          'M156 130L188 114L212 132L190 152L162 150Z',
        ) +
        lump(
          'M68 104L82 56L128 28L172 48L190 88L166 122L122 132L88 126Z',
          'M88 66L128 40L164 58L160 88L124 100L92 90Z',
        ) +
        lump(
          'M96 194L92 156L122 134L160 146L166 186L136 210Z',
          'M102 160L124 144L150 154L136 172L110 174Z',
        ) +
        beam(
          'M96 76L116 86L112 108M150 62L140 82L156 100M60 150L70 170M196 140L186 164M124 156L132 178',
          3,
          'white',
        ) +
        form('M26 184Q128 236 230 184L222 212Q128 258 34 212Z', 'darkIron', 1) +
        rivets('iron', 6, [60, 212], [128, 229], [196, 212]) +
        cord('M34 190L18 154M222 190L238 154', 11, 'darkIron') +
        sparks([128, 84], 96, 12, 'ember', 5),
    )
  },
  // 비늘 무늬를 부은 납작한 기름병
  'good.scaleOil': () => {
    const flask =
      'M104 74H152Q158 96 190 116Q220 140 214 184Q206 232 128 234Q50 232 42 184Q36 140 66 116Q98 96 104 74Z'
    let scales = ''
    for (let row = 0; row < 5; row++)
      for (let n = 0; n < 7; n++) {
        const x = 22 + n * 36 + (row % 2) * 18
        const y = 126 + row * 22
        scales += `M${x - 18} ${y}Q${x - 16} ${y + 24} ${x} ${y + 26}Q${x + 16} ${y + 24} ${x + 18} ${y}`
      }
    return thing(
      move(
        solid(
          flask,
          'brass',
          2,
          wash('M30 110H226V240H30Z', '#7a3a08', 0.5, 4) +
            `<path d="${scales}" fill="#ffb648" fill-opacity=".22" stroke="#2a1204" stroke-width="4.5"/><path d="${scales}" transform="translate(0 -3)" fill="none" stroke="#ffe2a0" stroke-opacity=".6" stroke-width="2"/>` +
            dark('M52 206Q128 246 206 204', 22, 0.55, 8) +
            soft('M62 150Q60 124 86 112', 9, '#fff', 0.7, 3),
        ) +
          form('M96 62H160V82H96Z', 'darkIron', 0) +
          form('M106 22L150 20L154 62H102Z', 'wood', 1) +
          carve('M112 34H146M110 48H148', 2.5) +
          cord('M98 74Q60 84 46 60', 6, 'leather') +
          form('M30 34L62 40L56 74L24 66Z', 'iron', 0) +
          carve('M36 52Q44 60 52 54', 3) +
          soft('M150 234Q156 216 154 200', 7, '#ffd27a', 0.7, 2),
        { turn: 10, y: 2, scale: 0.98 },
      ),
    )
  },
  // 못물에 적셔 접은 헝겊
  'good.coldCloth': () =>
    thing(
      halo([128, 130], 110, 'frost', 0.4) +
        solid(
          'M26 122L122 66L232 104L228 168L136 222L30 178Z',
          'coldCloth',
          2,
          dark('M34 176L136 220L228 166', 16, 0.45, 6),
        ) +
        [0, 1]
          .map((n) => fold(`M34 ${142 + n * 18}L136 ${184 + n * 18}L228 ${128 + n * 20}`, 8, 0.75))
          .join('') +
        solid(
          'M26 122L122 66L232 104L136 164Z',
          'coldCloth',
          1,
          soft('M56 122L124 82M90 134L170 92M124 146L204 104', 5, '#fff', 0.35, 3),
        ) +
        solid(
          'M122 66L60 30L36 74L26 122L70 138Q104 120 122 66Z',
          'coldCloth',
          1,
          fold('M60 40Q58 90 44 122', 9) + fold('M92 54Q90 92 66 130', 8),
        ) +
        stitch('M136 152L216 106', '#2f6a9a') +
        [
          [74, 206, 1],
          [150, 226, 1.1],
          [204, 190, 0.8],
        ]
          .map(([x, y, k]) =>
            form(
              `M${x} ${y - 16 * k}Q${x + 13 * k} ${y + 4 * k} ${x + 10 * k} ${y + 12 * k}Q${x} ${y + 24 * k} ${x - 10 * k} ${y + 12 * k}Q${x - 13 * k} ${y + 4 * k} ${x} ${y - 16 * k}Z`,
              'water',
              1,
            ),
          )
          .join(''),
    ),
  // 찌끼 돌에 문지르는 칼날과 튀는 불티
  'good.whetstone': () =>
    thing(
      solid(
        'M24 176L168 118L236 146L232 184L92 242L26 212Z',
        'stone',
        2,
        dark('M28 210L92 240L230 184', 16, 0.5, 6),
      ) +
        solid(
          'M24 176L168 118L236 146L94 206Z',
          'stone',
          0,
          soft('M70 176L190 132', 13, '#e8f4f2', 0.45, 5) +
            scratch('M60 180L150 144M84 188L186 146M110 190L200 154', 0.4),
        ) +
        hole(`${circ(52, 204, 5, 4)}${circ(140, 214, 6, 4)}${circ(190, 190, 4, 3)}`, '#1b1a18') +
        solid(
          'M36 158L142 34L196 16L190 56L84 176Z',
          'steel',
          1,
          dark('M60 172L176 50', 12, 0.55, 5) + lit('M42 156L146 38', 4, 0.9, 1),
        ) +
        carve('M80 142L158 56', 4) +
        halo([64, 168], 46, 'ember', 0.9) +
        beam('M38 160L84 176', 4, 'white') +
        sparks([62, 166], 60, 14, 'ember', 8),
    ),
  // 흰 재가 수북한 체와 떨어지는 가루
  'good.washAsh': () =>
    thing(
      cord('M200 124L246 92', 16, 'wood', 1) +
        solid(
          'M22 110Q28 170 70 190Q116 206 162 190Q204 170 210 110Z',
          'wood',
          2,
          dark('M40 160Q116 220 194 160', 18, 0.5, 7),
        ) +
        carve('M44 146Q116 176 190 146', 4) +
        form('M30 138Q116 170 204 138L200 152Q116 184 36 152Z', 'brass', 0) +
        form(circ(116, 108, 96, 34), 'wood', 1) +
        solid(
          'M34 108Q58 86 82 74Q108 30 134 66Q170 76 198 108Q160 134 116 134Q70 134 34 108Z',
          'salt',
          2,
          soft('M82 90Q108 52 128 74', 9, '#fff', 0.7, 4) +
            dark('M60 120Q116 140 180 118', 10, 0.35, 5),
        ) +
        soft('M88 196V226M116 202V240M146 196V222', 11, '#e6eef4', 0.75, 3) +
        beam('M76 214V218M102 226V230M130 216V220M160 212V216M116 242V244', 4, 'ash') +
        halo([124, 70], 60, 'frost', 0.35),
    ),
  // 부리가 긴 기름 등잔
  'good.lampOil': () =>
    thing(
      halo([104, 70], 78, 'ember', 1) +
        form('M116 150H140L146 206H110Z', 'brass', 1) +
        form('M112 172H144V184H112Z', 'copper', 0) +
        solid('M70 210Q128 194 186 210L200 240H56Z', 'darkIron', 2) +
        rivets('brass', 5, [92, 224], [128, 222], [164, 224]) +
        cord('M206 118Q250 106 240 142Q230 166 196 152', 11, 'brass', 1) +
        solid(
          'M26 106Q36 172 128 172Q220 172 230 106Z',
          'brass',
          2,
          dark('M40 140Q128 196 216 140', 18, 0.5, 7) +
            soft('M48 122Q58 146 90 156', 7, '#fff', 0.6, 3),
        ) +
        form(circ(128, 106, 102, 24), 'copper', 1) +
        hole(circ(128, 106, 86, 16), '#2a1204') +
        form(circ(130, 109, 78, 11), 'resin', 0) +
        carve('M66 146L80 156L94 148L110 160L128 150L146 160L162 148L176 156L190 146', 3.5) +
        cord('M128 110Q112 106 104 88', 11, 'linen', 0) +
        burn('M106 8Q138 42 132 70Q126 94 104 96Q80 92 78 68Q78 46 94 36Q102 24 106 8Z', 'ember') +
        burn('M106 46Q118 64 114 82Q106 92 98 82Q92 68 106 46Z', 'white'),
    ),
  // 작은 종을 단 붉은 끈 한 타래
  'good.returnCord': () => {
    const coil = (y: number) =>
      cord(
        `M40 ${y}Q44 ${y - 44} 112 ${y - 44}Q180 ${y - 44} 184 ${y}Q180 ${y + 38} 112 ${y + 38}Q44 ${y + 38} 40 ${y}Z`,
        17,
        'redLeather',
        1,
      )
    const twist = (y: number) =>
      `<path d="M40 ${y}Q44 ${y + 38} 112 ${y + 38}Q180 ${y + 38} 184 ${y}" fill="none" stroke="#1c0503" stroke-opacity=".7" stroke-width="17" stroke-dasharray="3 10"/>`
    return thing(
      halo([190, 176], 70, 'spirit', 0.8) +
        [156, 138, 120, 102, 84].map((y) => coil(y) + twist(y)).join('') +
        cord('M166 60Q214 40 220 84Q222 110 196 128', 14, 'redLeather', 1) +
        cord('M96 40L104 190', 15, 'hide', 1) +
        form('M82 98H120V118H82Z', 'brass', 0) +
        solid(
          'M196 124Q218 128 220 158Q222 186 240 204H150Q170 186 172 158Q174 128 196 124Z',
          'brass',
          2,
          dark('M158 200H236', 12, 0.5, 4),
        ) +
        carve('M172 178H220', 4) +
        form('M146 200H244V214H146Z', 'copper', 0) +
        rivets('iron', 9, [195, 222]) +
        form(circ(196, 120, 12) + circ(196, 120, 5), 'iron', 0),
    )
  },

  // ── 재료 ──
  'material.ironScale': () => {
    /** 뿌리는 좁고 끝은 둥근 비늘. 등이 서 있다 */
    const flake = (x: number, y: number, turn: number, k: number, skin: SkinId) =>
      move(
        solid(
          'M112 26H146L196 74Q214 130 178 184L126 226L80 188Q42 134 62 76Z',
          skin,
          2,
          wash('M128 26H210V230H128Z', '#05070a', 0.42, 3) +
            lit('M128 40V216', 4, 0.6, 1.5) +
            soft('M84 170Q62 126 80 84', 9, '#fff', 0.4, 4),
        ) +
          carve(
            'M78 160Q104 200 128 208Q156 198 182 158M72 128Q100 172 128 178Q158 170 190 124',
            3,
          ) +
          hole(circ(128, 52, 8)),
        { x: x - 128, y: y - 128, turn, scale: k },
      )
    return thing(
      flake(176, 76, 16, 0.6, 'darkIron') +
        flake(88, 84, -10, 0.66, 'iron') +
        flake(186, 158, -12, 0.62, 'blueSteel') +
        flake(104, 160, 12, 0.74, 'steel') +
        form('M176 214L204 206L222 222L206 240L182 238Z', 'rust', 1),
    )
  },
  // 숯 토막에서 배어 나와 맺힌 진
  'material.charResin': () =>
    thing(
      move(
        solid(
          'M30 74L196 54Q222 60 224 92Q222 122 200 126L34 140Q18 108 30 74Z',
          'coal',
          2,
          soft('M44 84L190 66M46 112L190 98', 3, '#8a7a70', 0.6, 1),
        ) +
          form(circ(204, 90, 19, 35), 'wood', 0) +
          carve(`${circ(204, 90, 10, 20)}M204 84V96`, 3) +
          carve('M70 74L76 132M116 70L112 130M150 66L158 126', 4),
        { turn: -8, y: -22 },
      ) +
        halo([112, 170], 80, 'ember', 0.55) +
        solid(
          'M64 82Q92 100 112 84Q142 98 162 76Q176 92 166 118Q172 150 156 154Q144 148 144 128Q136 122 134 146Q150 176 142 206Q128 238 102 228Q78 212 86 178Q96 156 92 130Q80 124 78 144Q70 154 62 140Q66 114 58 100Z',
          'resin',
          2,
          soft('M100 178Q92 200 104 214', 8, '#fff3c0', 0.8, 2) +
            soft('M76 100Q100 112 150 96', 6, '#ffe08a', 0.7, 2),
        ) +
        solid('M190 176Q208 198 200 216Q188 228 176 214Q172 196 190 176Z', 'resin', 1),
    ),
  'material.slagGlass': () =>
    thing(
      halo([128, 140], 110, 'spirit', 0.4) +
        shard('slagGlass', [84, 128], 34, 88, -18) +
        shard('slagGlass', [176, 118], 32, 94, 20) +
        shard('slagGlass', [128, 134], 42, 104, 3) +
        shard('slagGlass', [52, 194], 24, 42, -52) +
        shard('slagGlass', [204, 196], 24, 44, 48) +
        solid(
          'M40 214Q58 190 88 204Q112 190 140 206Q172 192 192 208Q222 208 220 230Q170 246 122 242Q64 246 36 232Z',
          'coal',
          2,
          wash('M40 232H220V250H40Z', '#ff6a1e', 0.4, 6),
        ) +
        burn(`${circ(94, 224, 6, 4)}${circ(156, 228, 7, 4)}`, 'ember'),
    ),
  'material.ridgeSalt': () => {
    const cube = (x: number, y: number, r: number, turn = 0) =>
      move(
        form(
          `M128 ${128 - r}L${128 + r} ${128 - r * 0.5}V${128 + r * 0.55}L128 ${128 + r * 1.08}L${128 - r} ${128 + r * 0.55}V${128 - r * 0.5}Z`,
          'salt',
          1,
        ) +
          `<path d="M128 ${128 - r}L${128 + r} ${128 - r * 0.5}L128 128L${128 - r} ${128 - r * 0.5}Z" fill="#eaf6ff" fill-opacity=".55"/><path d="M128 128L${128 + r} ${128 - r * 0.5}V${128 + r * 0.55}L128 ${128 + r * 1.08}Z" fill="#23405e" fill-opacity=".55"/><path d="M128 128V${128 + r}M128 128L${128 + r} ${128 - r * 0.5}M128 128L${128 - r} ${128 - r * 0.5}" stroke="#fff" stroke-width="2.4" fill="none"/>`,
        { x: x - 128, y: y - 128, turn },
      )
    return thing(
      halo([128, 120], 112, 'frost', 0.45) +
        solid('M14 206L56 170L128 186L204 168L244 204L226 238L128 246L30 238Z', 'stone', 2) +
        cube(74, 112, 42, -14) +
        cube(184, 116, 40, 16) +
        cube(130, 72, 46, 6) +
        cube(46, 176, 28, 10) +
        cube(210, 178, 28, -12) +
        cube(126, 164, 60, -4) +
        cube(90, 222, 18, 18) +
        burn('M150 26L155 40L168 44L155 49L150 62L145 49L132 44L145 40Z', 'frost'),
    )
  },
  // 여덟 모로 벼린 쇳덩이. 속이 아직 식지 않았다
  'material.foremanCore': () =>
    thing(
      halo([128, 128], 124, 'ember', 0.8) +
        solid('M128 14L208 48L242 128L208 208L128 242L48 208L14 128L48 48Z', 'darkIron', 2) +
        form(
          'M128 34L194 62L222 128L194 194L128 222L62 194L34 128L62 62ZM128 62L82 82L62 128L82 174L128 194L174 174L194 128L174 82Z',
          'gold',
          1,
        ) +
        solid('M128 62L174 82L194 128L174 174L128 194L82 174L62 128L82 82Z', 'coal', 1) +
        carve(
          'M128 20V34M202 54L194 62M236 128H222M202 202L194 194M128 236V222M54 202L62 194M20 128H34M54 54L62 62',
          4,
        ) +
        burn('M128 74L166 128L128 184L90 128Z', 'ember') +
        burn('M128 96L150 128L128 162L106 128Z', 'white') +
        beam('M128 74V184M90 128H166', 2.5, 'ember') +
        sparks([128, 128], 112, 12, 'ember', 2),
    ),

  // ── 표시 ──
  scrap: () =>
    thing(
      solid(
        'M20 146L54 60L122 30L146 88L96 168Z',
        'iron',
        2,
        scratch('M50 90L104 64M62 120L112 98') + dark('M30 150L96 164L142 92', 14, 0.5, 5),
      ) +
        form(circ(92, 88, 15) + circ(92, 88, 7), 'copper', 0) +
        solid(
          'M116 178L156 78L226 104L236 156L190 214Z',
          'rust',
          2,
          dark('M124 180L190 210L232 156', 14, 0.5, 5),
        ) +
        carve('M160 108L206 126M150 134L200 156', 4) +
        solid('M34 206L70 172L124 196L112 232L56 238Z', 'steel', 1) +
        rivets('brass', 7, [84, 208]),
    ),
  lock: () =>
    thing(
      cord('M74 124V84Q76 26 128 26Q180 26 182 84V124', 28, 'steel', 1) +
        solid(
          'M36 108H220L228 126V212L208 234H48L28 212V126Z',
          'brass',
          2,
          dark('M34 216Q128 244 222 214', 20, 0.5, 7),
        ) +
        form('M36 108H220L226 122V134H30V122Z', 'darkIron', 0) +
        rivets('darkIron', 8, [52, 156], [204, 156], [52, 210], [204, 210]) +
        hole('M128 146A19 19 0 0 1 139 180L146 214H110L117 180A19 19 0 0 1 128 146Z') +
        lit('M114 214H142', 4, 0.6, 1),
    ),
  wedge: () =>
    thing(
      solid('M12 146L92 134L110 236H20Z', 'stone', 2) +
        solid('M244 146L164 134L146 236H236Z', 'stone', 2) +
        halo([128, 168], 70, 'ember', 0.8) +
        beam('M94 140L108 226M162 140L148 226', 4, 'ember') +
        solid(
          'M80 46H176L156 214L128 240L100 214Z',
          'steel',
          2,
          dark('M168 60L148 220', 16, 0.5, 6) + soft('M98 60L112 206', 7, '#fff', 0.55, 3),
        ) +
        solid('M62 24Q128 8 194 24L190 58Q128 72 66 58Z', 'brass', 2) +
        scratch('M92 28l14 10M140 26l20 8', 0.6) +
        carve('M128 88V176M112 104L128 120L144 104', 5),
    ),
  bell: () =>
    thing(
      form('M128 6A26 24 0 1 1 127.900 6ZM128 18A13 12 0 1 0 128.100 18Z', 'iron', 1) +
        form(circ(128, 214, 24, 22), 'darkIron', 2) +
        solid(
          'M100 44Q128 34 156 44Q184 58 188 112Q192 160 226 200H30Q64 160 68 112Q72 58 100 44Z',
          'brass',
          2,
          dark('M184 90Q190 160 220 196', 24, 0.5, 9) +
            soft('M92 66Q82 120 60 176', 11, '#fffbe6', 0.6, 5),
        ) +
        carve('M74 86Q128 98 182 86M66 146Q128 162 192 146M60 158Q128 174 198 158', 4) +
        carve('M128 100L142 122L128 142L114 122Z', 4) +
        form('M22 192Q128 214 234 192L238 214Q128 238 18 214Z', 'copper', 1) +
        rivets('brass', 5, [54, 208], [92, 215], [164, 215], [202, 208]),
    ),
}
