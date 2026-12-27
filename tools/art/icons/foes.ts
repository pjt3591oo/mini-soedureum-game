// 적과 도편수의 그림. 기록 탭의 적 도감과 보스의 계기, 사건의 알림이 쓴다. 몸의 핵심 형태는 04의 10.2절을 따른다.
// 산 것의 얼굴이 아니라 부어 만든 쇠다. 갈라진 금과 틈에서만 빛이 샌다.
import { circ, dark, hole, lit, rivets, solid } from '../itemBrush.ts'
import {
  beam,
  burn,
  carve,
  cord,
  flame,
  form,
  halo,
  type Icons,
  move,
  scene,
  smoke,
  sparks,
} from '../paint.ts'
import { anvil, blaze, chain, crack, floor, ripple } from './skills.ts'

const SOOT = ['#15171c', '#59606c'] as const
const FIRE = ['#2a120a', '#b0521e'] as const
const ASH = ['#1d1b1a', '#7d756b'] as const
const NIGHT = ['#101b2a', '#4f6d92'] as const

/** 쇠 얼굴의 가는 틈. 눈이 아니라 갈라진 금이다 */
const slit = (path: string) => hole(path) + burn(path, 'ember')
/** 몸통의 식지 않은 금 */
const seams = (x: number, y: number, long: number, seed: number) =>
  burn(
    crack([x, y], 70, long, 9, seed) +
      crack([x + 4, y + 8], 150, long * 0.7, 7, seed + 3) +
      crack([x + 6, y + 14], 20, long * 0.7, 7, seed + 5),
    'ember',
  )
const wheel = (x: number, y: number, r: number) =>
  form(`${circ(x, y, r)}${circ(x, y, r * 0.68)}`, 'wood', 1) +
  cord(
    [0, 60, 120]
      .map((turn) => {
        const [dx, dy] = [
          Math.cos((turn * Math.PI) / 180) * r * 0.76,
          Math.sin((turn * Math.PI) / 180) * r * 0.76,
        ]
        return `M${x - dx} ${y - dy}L${x + dx} ${y + dy}`
      })
      .join(''),
    r * 0.16,
    'wood',
  ) +
  form(`${circ(x, y, r * 1.06)}${circ(x, y, r * 0.92)}`, 'iron', 0) +
  form(circ(x, y, r * 0.22), 'brass', 1)

export const icons: Icons = {
  // 앞으로 숙인 등과 늘어진 한쪽 팔
  'enemy.shambler': () =>
    scene(
      ...SOOT,
      floor(214) +
        cord('M96 190L84 238M140 190L156 238', 26, 'darkIron', 1) +
        solid(
          'M66 122Q74 58 132 44Q186 46 188 96Q186 150 160 200H86Q66 168 66 122Z',
          'iron',
          2,
          dark('M160 60Q184 120 156 196', 18, 0.6, 7),
        ) +
        form('M150 96Q196 90 204 126Q210 170 198 216Q180 236 160 214Q168 160 148 132Z', 'rust', 2) +
        cord('M80 118Q48 150 56 206', 22, 'iron', 1) +
        solid('M170 66Q210 60 218 92Q214 122 180 116Q160 92 170 66Z', 'darkIron', 2) +
        slit('M174 88L208 84L206 92L176 97Z') +
        seams(112, 104, 62, 3),
      [128, 110],
    ),
  // 몸을 가린 둥근 뚜껑
  'enemy.lidbearer': () =>
    scene(
      ...SOOT,
      floor(218) +
        form('M136 44Q176 20 204 52V96H140Z', 'darkIron', 2) +
        slit('M154 62L198 60L196 69L156 72Z') +
        cord('M184 100L206 164L190 232M150 190L146 236', 26, 'darkIron', 1) +
        solid(
          circ(112, 142, 92),
          'iron',
          2,
          dark('M190 170A92 92 0 0 1 90 232', 20, 0.6, 8) +
            lit('M34 116A84 84 0 0 1 96 60', 8, 0.6),
        ) +
        form(`${circ(112, 142, 92)}${circ(112, 142, 78)}`, 'brass', 0) +
        carve(circ(112, 142, 54), 5) +
        form(circ(112, 142, 22), 'brass', 2) +
        rivets('steel', 6, [112, 72], [182, 142], [112, 212], [42, 142]) +
        burn(crack([132, 158], 40, 60, 9, 4), 'ember'),
      [112, 130],
    ),
  // 네발로 엎드린 화살촉
  'enemy.lunger': () =>
    scene(
      ...NIGHT,
      floor(212) +
        cord('M170 150L198 216M206 128L236 202M96 162L82 220M70 156L40 206', 20, 'darkIron', 1) +
        solid(
          'M22 152Q60 92 136 84Q206 74 238 98Q226 146 170 166Q92 186 22 152Z',
          'iron',
          2,
          dark('M60 160Q150 180 224 118', 16, 0.6, 6),
        ) +
        form('M120 88L142 38L164 82ZM164 80L190 40L204 82ZM82 100L98 60L122 90Z', 'steel', 1) +
        solid(
          'M8 160L70 104Q104 118 100 154Q64 186 8 160Z',
          'darkIron',
          2,
          lit('M20 154L70 112', 6),
        ) +
        slit('M46 142L80 128L82 136L50 150Z') +
        seams(150, 106, 46, 6),
      [110, 120],
    ),
  // 등의 가시와 팔의 침 다발
  'enemy.needler': () =>
    scene(
      ...NIGHT,
      floor(220) +
        cord('M118 176L108 236M142 176L154 236', 18, 'darkIron', 1) +
        form('M138 100L158 4L166 104Z', 'steel', 1) +
        solid('M96 86H158Q170 140 150 188H106Q88 140 96 86Z', 'iron', 2) +
        form('M102 38Q128 18 152 40V84H102Z', 'darkIron', 2) +
        slit('M104 56L140 53L139 61L106 65Z') +
        cord('M102 104L62 128', 18, 'iron', 1) +
        form('M74 114L4 108L70 126L0 134L72 138L8 160L82 146Z', 'steel', 0) +
        cord('M154 106L180 146L166 176', 16, 'iron', 1) +
        burn('M0 134L36 130L34 137Z M4 108L36 112L34 117Z', 'ember') +
        seams(122, 104, 46, 8),
      [110, 110],
    ),
  // 흩어진 세모 날개
  'enemy.sootMoths': () => {
    const moth = (x: number, y: number, turn: number, scale: number) =>
      move(
        form('M126 128L56 78L40 146L112 164Z', 'ashCloth', 1) +
          form('M130 128L200 78L216 146L144 164Z', 'ashCloth', 1) +
          carve('M118 136L64 104M138 136L192 104', 5) +
          form('M116 104H140L136 186L128 200L120 186Z', 'coal', 2),
        { x: x - 128, y: y - 128, turn, scale },
      )
    return scene(
      ...ASH,
      smoke('M20 180Q80 120 130 160T240 100L230 220H30Z', '#3a3632', 0.8) +
        moth(188, 66, 24, 0.42) +
        moth(56, 74, -22, 0.36) +
        moth(204, 184, 40, 0.34) +
        moth(62, 194, -36, 0.44) +
        moth(130, 134, 6, 0.74),
      [128, 128],
    )
  },
  // 판 석 장을 두른 네모난 덩어리
  'enemy.lump': () =>
    scene(
      ...SOOT,
      floor(218) +
        cord('M92 196V236M166 196V236', 38, 'darkIron', 2) +
        cord('M54 96Q18 134 34 202M202 96Q238 134 222 202', 36, 'iron', 2) +
        solid('M50 60L78 38H178L206 60V196L184 212H72L50 196Z', 'darkIron', 2) +
        burn('M62 108H194V118H62ZM62 156H194V166H62Z', 'ember') +
        solid('M44 58L70 48H186L212 58V106H44Z', 'iron', 2, lit('M56 62H198', 6)) +
        solid('M48 118H208V156H48Z', 'iron', 2) +
        solid('M52 166H204V204H52Z', 'iron', 2) +
        form('M104 28H152L160 60H96Z', 'darkIron', 2) +
        slit('M108 44H148V51H108Z') +
        rivets('brass', 7, [64, 80], [192, 80], [64, 138], [192, 138], [68, 186], [188, 186]),
      [128, 110],
    ),
  // 무릎 높이의 쇠부스러기와 등의 불씨 주머니
  'enemy.sparker': () =>
    scene(
      ...FIRE,
      halo([146, 96], 120, 'ember') +
        floor(214) +
        cord('M92 180L70 226M150 184L170 228', 20, 'darkIron', 1) +
        solid(
          'M88 78Q116 26 176 38Q226 58 214 112Q196 154 142 148Q92 138 88 78Z',
          'leather',
          2,
          dark('M206 80Q196 138 130 144', 16, 0.6, 6),
        ) +
        flame(blaze([158, 64], 84, 74, 3, 5), 'ember') +
        burn('M116 88L132 74L142 92L160 78L170 98L188 88L180 116L150 126L124 114Z', 'ember') +
        cord('M92 100Q142 164 208 116', 8, 'darkLeather') +
        solid(
          'M54 128L96 104L156 120L172 164L140 200L86 204L48 172Z',
          'iron',
          2,
          lit('M62 132L98 112L146 124', 6),
        ) +
        form('M36 132L64 116L78 142L54 164L30 154Z', 'darkIron', 2) +
        slit('M38 142L66 134L66 142L42 150Z') +
        cord('M72 172L36 194L22 178M140 172L176 196', 14, 'darkIron', 1) +
        sparks([150, 60], 90, 26, 'ember', 4),
      [146, 100],
    ),
  // 긴 부지깽이와 등에 진 불통
  'enemy.kindler': () =>
    scene(
      ...FIRE,
      halo([172, 104], 104, 'ember', 0.9) +
        floor(222) +
        cord('M114 170L104 238M138 170L152 238', 16, 'darkIron', 1) +
        solid('M146 62H206V158H146Z', 'darkIron', 2) +
        burn('M156 82H196V94H156ZM156 106H196V118H156ZM156 130H196V142H156Z', 'ember') +
        flame(blaze([176, 66], 54, 62, 3, 9), 'ember') +
        solid('M94 88H150Q158 140 142 184H104Q86 140 94 88Z', 'iron', 2) +
        form('M96 40Q122 14 146 42L148 86H98Z', 'darkIron', 2) +
        slit('M98 60L134 56L133 64L100 69Z') +
        cord('M56 244L70 22', 10, 'darkIron', 1) +
        form('M64 26L48 6L76 2L90 24L78 34Z', 'iron', 1) +
        burn('M62 34L80 34L78 62L62 62Z', 'white') +
        cord('M100 102L64 128M146 104L118 142L66 160', 14, 'iron', 1) +
        beam('M10 200Q40 176 76 196M180 200Q214 178 248 200', 6, 'red'),
      [160, 100],
    ),
  // 배가 부른 항아리. 금 사이로 작은 것들이 비친다
  'enemy.ashUrn': () =>
    scene(
      ...ASH,
      floor(220) +
        cord('M90 200L80 238M164 200L178 238', 26, 'darkIron', 1) +
        cord('M52 120Q18 150 34 194M204 120Q238 150 222 194', 20, 'iron', 1) +
        smoke('M84 44Q96 4 134 20T190 6L170 50Z', '#b7ada0', 0.8) +
        solid(
          'M92 60H164Q214 82 220 138Q216 196 168 218H88Q40 196 36 138Q42 82 92 60Z',
          'stone',
          2,
          dark('M206 110Q214 180 158 214', 22, 0.6, 8) + lit('M58 104Q48 132 56 166', 8),
        ) +
        form('M82 42H174L166 70H90Z', 'rust', 2) +
        hole('M96 50H160L156 58H100Z') +
        carve('M50 104Q128 124 206 104M46 172Q128 194 210 172', 5) +
        burn('M112 118L140 110L150 132L172 142L152 160L142 188L122 168L98 160L112 142Z', 'ember') +
        hole('M118 128L134 122L142 138L130 148L116 142ZM134 154L150 146L146 170L136 170Z') +
        sparks([128, 140], 70, 10, 'ember', 6),
      [128, 120],
    ),
  // 바퀴 달린 쇠상자를 미는 큰 몸
  'enemy.ironCart': () =>
    scene(
      ...SOOT,
      halo([54, 150], 90, 'ember', 0.6) +
        floor(216) +
        cord('M194 176L182 236M222 172L240 232', 24, 'darkIron', 2) +
        solid('M160 66Q210 38 240 82V178H172Z', 'iron', 2, dark('M226 70V176', 18, 0.6, 6)) +
        form('M160 40Q184 18 208 40V76H160Z', 'darkIron', 2) +
        slit('M160 54L196 50L195 59L162 63Z') +
        cord('M194 104L148 122', 24, 'darkIron', 2) +
        solid('M18 82L148 70L160 184H36Z', 'darkIron', 2, lit('M26 90L142 80', 7)) +
        form('M4 78L26 74L50 190L30 196Z', 'steel', 2) +
        carve('M66 84L78 178M108 80L116 178', 6) +
        rivets('brass', 7, [52, 100], [92, 96], [134, 94], [64, 166], [100, 164], [144, 164]) +
        wheel(74, 200, 34) +
        wheel(142, 200, 30) +
        beam('M0 232Q30 216 50 230', 7, 'ember') +
        sparks([44, 226], 60, 18, 'ember', 3),
      [110, 120],
    ),
  // 자루를 지고 뒤를 돌아보며 달아난다
  'enemy.scrapThief': () =>
    scene(
      '#1f1a10',
      '#8d7240',
      halo([168, 96], 110, 'straw', 0.6) +
        floor(214) +
        cord('M96 170L56 196L40 230M124 172L150 206L182 216', 18, 'darkIron', 1) +
        solid(
          'M120 86Q124 28 178 24Q236 30 240 90Q240 146 190 156Q134 154 120 86Z',
          'hide',
          2,
          dark('M232 80Q228 146 176 152', 18, 0.6, 7) + lit('M138 72Q148 44 178 38', 7),
        ) +
        form('M116 78L134 58L150 82L138 100Z', 'darkLeather', 1) +
        form('M168 20L190 0L204 26L186 38ZM204 32L232 20L228 50Z', 'gold', 1) +
        form('M150 28L160 4L176 24Z', 'copper', 1) +
        solid('M74 104L122 90L142 128L122 180L84 178L66 142Z', 'iron', 2) +
        form('M42 82Q64 58 96 76L98 110L62 118L40 104Z', 'darkIron', 2) +
        slit('M44 92L78 86L78 94L48 101Z') +
        cord('M112 112L142 92M80 130L42 148L30 134', 14, 'iron', 1) +
        [
          [206, 178, 20],
          [232, 206, -30],
          [184, 196, 60],
        ]
          .map(([x, y, turn]) =>
            move(form('M88 100L132 84L172 108L160 156L116 168L84 140Z', 'gold', 1), {
              ...{ x: x - 128, y: y - 128, turn, scale: 0.22 },
            }),
          )
          .join('') +
        beam('M196 150Q222 160 238 184', 3, 'straw'),
      [160, 100],
    ),
  // 낮고 넓적한 두꺼비 꼴. 굽힌 뒷다리와 등에 엉긴 진흙
  'enemy.mudHopper': () =>
    scene(
      '#121a12',
      '#6b7a4a',
      floor(210, 'moss') +
        cord('M58 150Q12 128 24 188L10 214M198 150Q244 128 232 188L246 214', 30, 'rust', 2) +
        solid(
          'M24 160Q30 88 92 78Q128 66 164 78Q226 88 232 160Q222 212 128 216Q34 212 24 160Z',
          'rust',
          2,
          dark('M40 186Q128 226 218 184', 20, 0.6, 8) + lit('M52 116Q78 88 116 86', 8, 0.4),
        ) +
        solid(
          'M44 112Q70 66 128 66Q190 66 212 112Q190 104 178 122Q160 106 146 126Q124 104 106 126Q88 104 74 122Q60 104 44 112Z',
          'moss',
          2,
        ) +
        form(`${circ(74, 84, 24)}`, 'darkIron', 2) +
        form(`${circ(182, 84, 24)}`, 'darkIron', 2) +
        slit('M58 82L90 88L89 96L59 90ZM198 82L166 88L167 96L197 90Z') +
        burn('M50 158Q128 192 206 158Q128 178 50 158Z', 'ember') +
        cord('M80 196L64 224M176 196L192 224', 22, 'darkIron', 1) +
        form('M44 222L62 206L84 226ZM172 226L194 206L212 222Z', 'darkIron', 1),
      [128, 100],
    ),
  // 마른 몸보다 긴 갈고리 장대가 칸을 가로지른다
  'enemy.gaffer': () =>
    scene(
      '#0f1a1c',
      '#56797a',
      floor(226) +
        cord('M116 156L96 236M136 156L158 236', 13, 'darkIron', 1) +
        solid('M106 82H146L138 164H112Z', 'iron', 2, dark('M142 90L134 160', 10, 0.6, 5)) +
        form('M88 60Q126 14 164 60L152 72H100Z', 'rust', 2) +
        form('M108 60H146L140 90H114Z', 'darkIron', 2) +
        slit('M112 68L142 68L140 76H114Z') +
        cord('M8 232L214 34', 11, 'wood', 1) +
        cord('M204 42L226 20Q252 24 244 52Q234 76 208 66', 13, 'steel', 1) +
        form('M216 78L196 58L222 56Z', 'steel', 1) +
        cord('M110 92L84 128L72 168M144 92L164 112L150 98', 12, 'iron', 1) +
        cord('M58 184L88 154', 15, 'darkLeather') +
        cord('M106 128Q92 160 104 190M144 122Q158 150 148 184', 6, 'moss') +
        seams(124, 104, 40, 5),
      [150, 90],
    ),
  // 길고 낮은 네발. 갈라진 숯의 등줄기에 불빛이 흐른다
  'enemy.charHound': () =>
    scene(
      ...FIRE,
      halo([140, 96], 120, 'ember', 0.8) +
        floor(214) +
        cord('M206 134L236 172L216 224M178 142L190 184L172 226', 17, 'darkIron', 1) +
        cord('M104 146L74 188L88 226M84 140L46 172L36 216', 17, 'coal', 2) +
        cord('M222 112Q252 96 250 62', 11, 'coal', 1) +
        solid(
          'M60 118Q92 78 150 88Q206 84 234 110Q236 146 200 154Q160 136 118 160Q74 166 60 118Z',
          'coal',
          2,
          dark('M84 152Q130 156 214 142', 12, 0.6, 5),
        ) +
        burn(
          'M72 100L96 78L108 90L128 70L142 86L164 70L176 88L198 78L208 96L230 104L204 108L176 100L142 100L106 104Z',
          'ember',
        ) +
        solid(
          'M4 130L40 92L62 74L70 96L96 108L92 138L58 152L12 148Z',
          'coal',
          2,
          lit('M20 124L50 98', 5),
        ) +
        burn('M8 142L52 134L56 140L14 148Z', 'ember') +
        slit('M38 112L64 104L63 112L42 119Z') +
        burn(crack([120, 112], 60, 40, 8, 4) + crack([176, 112], 70, 36, 7, 9), 'ember') +
        sparks([150, 70], 80, 20, 'ember', 6),
      [130, 100],
    ),
  // 떡 벌어진 몸과 등의 장작더미. 불붙은 장작을 쳐든다
  'enemy.logThrower': () => {
    const log = (x: number, y: number, r: number) =>
      form(circ(x, y, r), 'wood', 2) + carve(circ(x, y, r * 0.55), 3)
    return scene(
      '#1a120c',
      '#8a5a30',
      halo([52, 52], 96, 'ember') +
        floor(222) +
        log(140, 52, 25) +
        log(190, 58, 25) +
        log(232, 88, 24) +
        log(166, 92, 25) +
        log(214, 134, 25) +
        cord('M106 184L96 236M166 184L180 236', 32, 'darkIron', 2) +
        solid(
          'M70 112Q132 80 194 112Q212 156 186 200H86Q58 156 70 112Z',
          'iron',
          2,
          dark('M190 124Q200 160 178 194', 16, 0.6, 6),
        ) +
        cord('M96 104L150 196M176 104L112 196', 9, 'darkLeather') +
        form('M104 72Q132 54 158 74L160 114H104Z', 'coal', 2) +
        slit('M110 88L148 86L147 95L112 98Z') +
        cord('M84 126L42 118L48 82', 25, 'iron', 2) +
        cord('M186 128L214 170L200 200', 25, 'iron', 2) +
        cord('M14 82L88 52', 25, 'wood', 1) +
        flame(blaze([44, 60], 64, 58, 3, 7), 'ember') +
        sparks([48, 44], 60, 16, 'ember', 5),
      [110, 90],
    )
  },
  // 옆으로 넓은 껍데기와 벌린 두 집게
  'enemy.slagCrab': () =>
    scene(
      '#1c140e',
      '#7c6a52',
      halo([128, 210], 110, 'ember', 0.7) +
        floor(222) +
        cord(
          'M60 164L22 178L10 220M80 178L48 198L42 232M196 164L234 178L246 220M176 178L208 198L214 232',
          14,
          'darkIron',
          1,
        ) +
        cord('M62 136L28 112M194 136L228 112', 22, 'stone', 1) +
        solid(
          'M34 124Q-8 108 2 58Q12 28 44 24L36 62L66 44Q78 84 56 112Z',
          'stone',
          2,
          lit('M12 76Q16 46 34 34', 5),
        ) +
        solid('M222 124Q264 108 254 58Q244 28 212 24L220 62L190 44Q178 84 200 112Z', 'stone', 2) +
        solid(
          'M26 156Q38 96 96 88L128 74L162 88Q218 96 230 156Q206 196 128 200Q50 196 26 156Z',
          'stone',
          2,
          dark('M44 172Q128 212 214 172', 18, 0.6, 7) + lit('M56 122Q80 100 116 96', 7),
        ) +
        form('M80 92L92 58L108 88ZM122 80L136 44L148 82ZM160 92L178 62L184 100Z', 'slagGlass', 1) +
        burn(
          crack([128, 104], 110, 70, 12, 3) +
            crack([130, 112], 30, 74, 11, 7) +
            crack([124, 112], 160, 70, 10, 11),
          'ember',
        ) +
        slit('M88 172L118 178L117 186L90 181ZM168 172L138 178L139 186L166 181Z'),
      [128, 120],
    ),
  // 부푼 배와 긴 목. 관 주둥이로 쇳물을 뿜는다
  'enemy.spewer': () =>
    scene(
      ...FIRE,
      halo([44, 130], 120, 'straw', 0.9) +
        floor(222) +
        cord('M146 202L132 238M200 202L214 238', 24, 'darkIron', 2) +
        cord('M168 112Q176 44 128 46Q100 48 92 66', 32, 'copper', 2) +
        carve('M150 100Q166 104 184 98M150 80L178 72M138 64L152 44M118 66L112 44', 5) +
        solid(
          `${circ(172, 158, 66, 58)}`,
          'copper',
          2,
          dark('M226 170Q212 210 150 210', 20, 0.6, 8) + lit('M118 140Q132 112 160 108', 8),
        ) +
        burn('M140 142H206V152H140ZM134 164H212V174H134ZM144 186H202V195H144Z', 'ember') +
        form('M108 44L128 76L94 100L70 72Z', 'darkIron', 2) +
        form('M66 66L98 102L84 112L54 78Z', 'brass', 2) +
        slit('M100 60L118 72L114 79L97 67Z') +
        burn('M62 84L82 108Q58 142 60 214Q30 238 4 220Q2 140 62 84Z', 'straw') +
        sparks([34, 190], 70, 24, 'ember', 4),
      [110, 120],
    ),
  // 공중에 뜬 금 간 종과 늘어진 사슬
  'enemy.frostBell': () =>
    scene(
      ...NIGHT,
      halo([128, 120], 130, 'frost', 0.9) +
        form(`${circ(128, 32, 20)}${circ(128, 32, 10)}`, 'iron', 1) +
        chain([84, 168], [52, 246], 4, 15, 'iron') +
        chain([172, 168], [206, 240], 4, 15, 'iron') +
        form(circ(128, 188, 20), 'darkIron', 2) +
        chain([128, 206], [130, 252], 2, 14, 'iron') +
        solid(
          'M88 62Q128 32 168 62Q180 134 210 168L198 184H58L46 168Q76 134 88 62Z',
          'blueSteel',
          2,
          dark('M170 80Q180 140 196 172', 16, 0.6, 7) + lit('M94 74Q88 128 72 158', 8),
        ) +
        carve('M82 104Q128 118 174 104M58 158Q128 174 198 158', 5) +
        burn(crack([146, 62], 100, 104, 13, 6), 'frost') +
        burn('M96 128L120 134L119 142L98 137ZM160 128L138 134L139 142L158 137Z', 'frost') +
        form(
          'M56 184L64 214L72 184ZM86 184L92 204L98 184ZM160 184L166 208L174 184ZM184 184L190 220L198 184Z',
          'salt',
          1,
        ) +
        ripple([128, 186], 100, 5, 'frost') +
        ripple([128, 186], 126, 4, 'frost'),
      [128, 110],
    ),
  // 비스듬히 스치는 납작한 세모 날개와 땅의 그림자
  'enemy.galeKite': () =>
    scene(
      ...NIGHT,
      `<g style="filter:blur(6px)" opacity=".75"><path d="M40 236L150 204L226 232L132 246Z" fill="#030508"/></g>` +
        beam('M150 40Q206 24 250 34M170 150Q214 142 252 150M196 92H254', 6, 'frost') +
        cord('M150 112Q190 150 184 190T222 226', 6, 'darkLeather') +
        form('M172 158L196 146L192 170ZM184 194L208 186L202 208Z', 'coldCloth', 0) +
        solid(
          'M8 178L108 18L148 92L244 126Q150 122 112 144Q62 152 8 178Z',
          'coldCloth',
          1,
          dark('M20 174L146 96L236 124', 12, 0.6, 5) + lit('M30 142L104 32', 7),
        ) +
        cord('M8 178L148 94M108 18L148 94L244 126', 9, 'steel', 1) +
        form('M8 178L104 20L108 10L118 34L34 164Z', 'steel', 1) +
        form('M118 84L158 78L166 108L134 122Z', 'darkIron', 2) +
        slit('M124 98L154 92L154 100L127 107Z') +
        carve('M62 112L96 122M84 74L122 84', 4),
      [110, 100],
    ),
  // 똑같은 틀로 찍은 병사 셋. 네모난 투구와 어깨, 나란한 창
  'enemy.castGuard': () => {
    const guard = (x: number, y: number, scale: number) =>
      move(
        cord('M108 196V244M150 196V244', 28, 'darkIron', 1) +
          form('M50 98H98V146H50ZM158 98H206V146H158Z', 'iron', 2) +
          solid('M84 102H172V204H84Z', 'iron', 2, lit('M92 112V190', 6)) +
          carve('M128 112V198M92 156H164', 5) +
          solid('M92 34H164V98H92Z', 'steel', 2, dark('M156 42V92', 12, 0.6, 5)) +
          form('M84 26H172V44H84Z', 'darkIron', 1) +
          slit('M100 62H156V71H100Z') +
          rivets('brass', 6, [62, 110], [194, 110], [94, 192], [162, 192]) +
          cord('M206 252V22', 10, 'wood', 1) +
          form('M206 -26L224 20L206 36L188 20Z', 'steel', 1) +
          form('M190 150H222V178H190Z', 'darkIron', 1),
        { x: x - 128, y: y - 128, scale },
      )
    return scene(
      '#1a140e',
      '#84694a',
      halo([128, 60], 130, 'ember', 0.6) +
        floor(224) +
        guard(54, 122, 0.62) +
        guard(196, 122, 0.62) +
        guard(120, 146, 0.86),
      [128, 90],
    )
  },
  // 커다란 몸과 땅에 끌리는 큰 메
  'enemy.sledger': () =>
    scene(
      ...SOOT,
      halo([54, 200], 100, 'ember', 0.7) +
        floor(224) +
        cord('M134 186L124 238M194 186L206 238', 38, 'darkIron', 2) +
        solid(
          'M84 78Q150 22 226 70Q256 124 220 200H112Q74 140 84 78Z',
          'iron',
          2,
          dark('M232 92Q240 150 208 194', 20, 0.6, 8) + lit('M100 84Q130 56 168 52', 8),
        ) +
        form('M88 70Q80 34 122 34Q160 36 158 78Z', 'copper', 2) +
        form('M76 78Q92 58 124 70L128 106L98 116L76 104Z', 'darkIron', 2) +
        slit('M78 88L114 80L114 89L81 97Z') +
        cord('M194 82Q176 140 142 142', 34, 'iron', 2) +
        cord('M110 118Q90 132 102 150', 30, 'iron', 2) +
        cord('M170 108L62 184', 14, 'wood', 1) +
        solid('M4 160L58 132L98 204L42 234Z', 'darkIron', 2, lit('M14 162L56 140', 6)) +
        form('M-2 162L14 154L54 230L38 240ZM48 136L62 130L104 202L90 210Z', 'brass', 1) +
        burn(crack([46, 160], 60, 60, 10, 4), 'ember') +
        seams(176, 100, 60, 7),
      [130, 110],
    ),
  // 재 자락을 끄는 세모
  'boss.charMother': () =>
    scene(
      ...ASH,
      halo([128, 96], 120, 'ember', 0.5) +
        smoke('M10 230Q60 120 128 60T246 230Z', '#8a8078', 0.7) +
        solid(
          'M128 40Q160 60 170 116Q196 176 244 240L196 226L172 248L138 230L110 250L84 226L48 246L12 236Q66 170 88 112Q98 58 128 40Z',
          'ashCloth',
          2,
          dark('M128 70L120 230M150 100L188 226M106 104L64 232', 12, 0.6, 5),
        ) +
        form('M100 24Q128 -4 156 24L152 76Q128 92 104 76Z', 'coal', 2) +
        slit('M108 44L148 44L144 53H112Z') +
        cord('M96 112Q50 128 38 176M160 112Q206 128 218 176', 12, 'coal', 1) +
        seams(124, 100, 70, 4) +
        sparks([128, 130], 116, 20, 'ember', 12),
      [128, 100],
    ),
  // 등에 멘 큰 솥
  'boss.cauldronKeeper': () =>
    scene(
      '#2a1a0c',
      '#a8722c',
      halo([140, 64], 120, 'straw', 0.9) +
        floor(222) +
        cord('M96 190L84 240M172 190L190 240', 34, 'darkIron', 2) +
        solid(
          'M34 66H246Q250 146 196 178H84Q30 146 34 66Z',
          'darkIron',
          2,
          dark('M236 84Q232 150 182 176', 20, 0.6, 7) + lit('M48 88Q52 126 80 156', 8),
        ) +
        form('M24 52H256V78H24Z', 'brass', 2) +
        burn('M46 48Q90 32 140 46T236 46L232 54H50Z', 'straw') +
        form('M66 150Q108 118 152 150L160 208H62Z', 'iron', 2) +
        form('M62 126Q92 104 116 128V164H64Z', 'darkIron', 2) +
        slit('M62 142L100 138L99 147L64 151Z') +
        cord('M70 176L28 196L16 236', 18, 'iron', 1) +
        form('M0 222H40Q38 250 20 252Q2 250 0 222Z', 'steel', 1) +
        smoke('M100 40Q120 0 160 16T210 0L200 42Z', '#d8c08a', 0.5),
      [140, 90],
    ),
  // 주름진 풀무와 앞으로 뻗은 주둥이
  'boss.greatBellows': () =>
    scene(
      ...NIGHT,
      halo([60, 150], 110, 'frost', 0.7) +
        floor(222) +
        cord('M150 190L140 238M210 190L222 238', 26, 'darkIron', 2) +
        solid('M112 120L236 26V214Z', 'leather', 2, dark('M224 60V200', 20, 0.6, 7)) +
        [0, 1, 2, 3]
          .map((i) =>
            form(
              `M${130 + i * 26} ${106 - i * 20}L${142 + i * 26} ${98 - i * 20}V${150 + i * 14}L${130 + i * 26} ${144 + i * 14}Z`,
              'hide',
              1,
            ),
          )
          .join('') +
        form('M230 14L250 20V226L230 220Z', 'wood', 2) +
        form('M116 96V152L20 144V118Z', 'iron', 2) +
        form('M28 108L8 100V160L28 152Z', 'brass', 2) +
        beam('M4 118Q-20 110 -30 96M6 130H-30M4 144Q-14 152 -30 166', 8, 'frost') +
        slit('M124 116L142 110L142 119L126 124Z') +
        burn('M160 96L164 96L166 150L162 150ZM188 78L192 78L194 162L190 162Z', 'ember'),
      [120, 120],
    ),
  // 긴 자루 끝의 추와 그 위의 상체
  'boss.bellTongue': () =>
    scene(
      '#1c160d',
      '#8e6f3a',
      halo([128, 196], 110, 'ember', 0.8) +
        chain([128, -10], [128, 40], 2, 16, 'iron') +
        form('M114 26H142L148 150H108Z', 'steel', 2) +
        cord('M104 96Q60 120 64 180M152 96Q196 120 192 180', 18, 'iron', 1) +
        solid('M92 84Q128 62 164 84L158 150H98Z', 'iron', 2) +
        form('M106 40Q128 20 150 40V80H106Z', 'darkIron', 2) +
        slit('M110 56H146V64H110Z') +
        solid(
          circ(128, 192, 56),
          'brass',
          2,
          dark('M174 206A52 52 0 0 1 104 240', 16, 0.6, 7) + lit('M86 176A48 48 0 0 1 116 146', 7),
        ) +
        carve('M76 184Q128 204 180 184', 5) +
        burn(crack([128, 172], 80, 66, 10, 5), 'ember') +
        ripple([128, 192], 84, 5, 'ember') +
        ripple([128, 192], 106, 4, 'ember'),
      [128, 170],
    ),
  // 갈라진 모루를 진 네 발의 큰 몸
  'boss.anvilBack': () =>
    scene(
      ...FIRE,
      halo([150, 70], 120, 'ember', 0.8) +
        floor(214) +
        cord('M96 156L78 234M136 170L130 238M192 160L206 236M222 146L244 220', 34, 'darkIron', 2) +
        solid(
          'M46 126Q90 90 170 96Q240 100 246 146Q230 190 140 192Q70 190 46 126Z',
          'iron',
          2,
          dark('M70 164Q150 200 234 160', 18, 0.6, 7),
        ) +
        move(anvil('darkIron'), { x: 20, y: -62, scale: 0.86 }) +
        burn(crack([150, 22], 96, 92, 16, 5) + crack([154, 60], 30, 50, 9, 8), 'ember') +
        solid('M8 140Q18 96 66 100Q92 118 88 156Q58 186 20 174Z', 'darkIron', 2) +
        slit('M22 138L60 128L61 138L26 148Z') +
        form('M10 158L-4 186L28 176ZM60 104L62 70L84 108Z', 'steel', 1) +
        sparks([150, 60], 100, 22, 'ember', 7),
      [140, 90],
    ),
  // 일어선 물방아 바퀴. 살 사이로 불똥이 튄다
  'boss.millWheel': () =>
    scene(
      '#15222a',
      '#577f8c',
      halo([128, 122], 130, 'ember', 0.7) +
        floor(222) +
        Array.from({ length: 12 }, (_, i) =>
          move(form('M112 2H144L148 32H108Z', 'wood', 1), { turn: i * 30, y: -4, scale: 0.94 }),
        ).join('') +
        form(`${circ(128, 124, 100)}${circ(128, 124, 74)}`, 'wood', 2) +
        cord('M128 40V208M44 124H212M69 65L187 183M187 65L69 183', 14, 'wood', 1) +
        form(`${circ(128, 124, 104)}${circ(128, 124, 97)}`, 'iron', 0) +
        form(`${circ(128, 124, 78)}${circ(128, 124, 71)}`, 'iron', 0) +
        form(circ(128, 124, 34), 'darkIron', 2) +
        slit('M106 116L150 114L148 124L108 127Z') +
        burn('M94 74L108 90L100 94ZM162 74L156 94L148 90ZM94 176L100 154L108 158Z', 'white') +
        beam('M14 60Q0 124 22 190M242 60Q256 124 234 190', 7, 'ember') +
        sparks([128, 124], 128, 40, 'ember', 11),
      [128, 124],
    ),
}
