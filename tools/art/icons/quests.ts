// 의뢰판의 그림(01의 의뢰). 종류마다 쪽지에 못으로 박은 물건 하나다. 멀리서도 물건의 덩어리로 갈린다.
import { circ, dark, fold, hole, lit, rivets, solid, stitch } from '../itemBrush.ts'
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
  sparks,
  thing,
} from '../paint.ts'
import { arc, blaze, crack, hammer, rays, streak } from './skills.ts'

const WALL = ['#1d150e', '#6d4c2c'] as const
const RED = ['#260c08', '#8f3a1c'] as const
const COLD = ['#101b2a', '#4f7da0'] as const

/** 판에 붙은 쪽지. 모서리가 말리고 가운데 위를 못이 누른다 */
const sheet = (turn = 0) =>
  move(
    solid(
      'M36 22L96 28L160 20L222 26L218 92L226 160L216 236L150 228L92 238L30 230L38 150L30 88Z',
      'linen',
      1,
      dark('M214 60V220L60 232', 20, 0.45, 9) + fold('M44 150Q130 166 214 146', 5, 0.35),
    ),
    { turn, scale: 1.04 },
  )
const nail = (x: number, y: number) =>
  form(circ(x, y, 13), 'darkIron', 2) + form(circ(x - 2, y - 2, 6), 'steel', 0)
const pinned = (body: string, turn = 0, tone: readonly [string, string] = WALL) =>
  scene(...tone, sheet(turn) + body + nail(128, 32), [128, 120])

export const icons: Icons = {
  // 사냥. 엇갈린 창과 도끼, 아래에 넘어진 쇠 머리
  'quest.hunt': () =>
    pinned(
      cord('M58 222L186 62M200 222L74 66', 14, 'wood', 1) +
        form('M172 78L212 34L200 94Z', 'steel', 1) +
        form('M88 84L40 84Q34 46 66 34L96 62Z', 'steel', 1) +
        solid('M82 160Q86 118 128 116Q172 118 176 160L166 208H92Z', 'iron', 2) +
        hole('M94 160H164V172H94Z') +
        burn('M94 162H164V170H94Z', 'ember'),
      -3,
    ),
  // 현상범. 굵은 쇠못 둘에 꿰인 벌건 가면
  'quest.bounty': () =>
    pinned(
      halo([128, 134], 100, 'red', 0.7) +
        form('M70 104L42 52L98 82ZM186 104L214 52L158 82Z', 'brass', 1) +
        solid(
          'M66 116Q72 74 128 70Q184 74 190 116Q190 176 156 212L128 226L100 212Q66 176 66 116Z',
          'darkIron',
          2,
          dark('M180 110Q180 170 140 214', 18, 0.6, 8),
        ) +
        carve('M128 78V120M96 186L112 196M160 186L144 196', 4) +
        burn('M82 126L120 138L116 152L88 146ZM174 126L136 138L140 152L168 146Z', 'red') +
        burn(crack([150, 84], 110, 60, 8, 5), 'ember'),
      2,
      RED,
    ),
  // 되찾기. 끈이 풀린 자루에서 쏟아진 표식들
  'quest.gather': () =>
    pinned(
      solid(
        'M86 92Q44 146 66 208Q128 232 190 208Q212 146 170 92Z',
        'leather',
        2,
        fold('M108 110Q92 160 104 214', 7) + fold('M150 108Q168 160 154 212', 7),
      ) +
        form('M78 74Q128 56 178 74L166 100Q128 90 90 100Z', 'leather', 1) +
        cord('M84 98Q128 112 172 98', 10, 'brass') +
        form(circ(94, 196, 24), 'copper', 1) +
        form(circ(94, 196, 12), 'brass', 0) +
        form(circ(150, 206, 26), 'brass', 1) +
        carve('M150 190V222M134 206H166', 5) +
        form('M188 172L214 184L206 214L178 204Z', 'steel', 1),
      -2,
    ),
  // 굴. 깊은 거푸집의 아가리와 내려가는 단
  'quest.delve': () =>
    pinned(
      form('M50 218V128Q56 62 128 58Q200 62 206 128V218Z', 'stone', 2) +
        hole('M78 218V136Q84 90 128 86Q172 90 178 136V218Z', '#0a0504') +
        halo([128, 190], 70, 'ember') +
        form(
          'M86 200H170L178 220H78ZM96 180H160L166 196H90ZM106 162H150L156 176H100Z',
          'stone',
          0,
        ) +
        burn(blaze([128, 164], 34, 40, 3, 4), 'ember') +
        carve('M52 150L76 152M180 152L204 150M96 76L104 98M160 76L152 98M128 60V86', 5),
      3,
    ),
  // 사건. 기운 수레와 치솟는 불
  'quest.event': () =>
    pinned(
      halo([150, 110], 90, 'ember') +
        flame(blaze([156, 154], 110, 112, 4, 3), 'ember') +
        move(
          form('M52 130H206L190 182H70Z', 'wood', 2) +
            carve('M58 148H200M90 134L96 180M130 134V180M168 134L164 180', 4) +
            form('M44 120H214V136H44Z', 'iron', 1),
          { turn: -7 },
        ) +
        form(`${circ(94, 196, 32)}${circ(94, 196, 20)}`, 'iron', 1) +
        cord('M94 170V222M68 196H120', 7, 'wood') +
        form(circ(94, 196, 8), 'brass', 0) +
        sparks([158, 90], 70, 14, 'ember', 6),
      -2,
    ),
  // 가 보기. 발자국이 이어진 길과 박힌 깃대
  'quest.visit': () =>
    pinned(
      beam('M58 214Q104 206 98 176T152 146', 7, 'ember') +
        cord('M166 204V70', 12, 'wood', 1) +
        solid('M170 72L222 88L204 104L222 124L170 132Z', 'madder', 1, fold('M190 78V128', 5)) +
        form(circ(166, 64, 10), 'brass', 1) +
        form('M136 206Q166 188 198 206L190 220H144Z', 'stone', 1),
      2,
    ),
  // 가져오기. 두 손 대신 쇠집게가 문 꾸러미
  'quest.bring': () =>
    pinned(
      solid(
        'M70 118L128 96L188 118V200L128 222L70 200Z',
        'hide',
        2,
        dark('M178 124V196', 14, 0.5),
      ) +
        carve('M70 118L128 140L188 118M128 140V220', 4) +
        cord('M98 106V210M158 106V210', 9, 'rust') +
        form('M112 92Q90 62 116 58Q128 66 128 90Q130 64 144 58Q168 64 144 92Z', 'rust', 1),
      -3,
    ),
  // 마을 사람의 부탁. 봉한 편지
  'quest.favor': () =>
    thing(
      move(
        solid('M22 70H234V198H22Z', 'linen', 2, dark('M224 84V190H34', 16, 0.5, 7)) +
          carve('M26 74L128 146L230 74', 5) +
          form(circ(128, 142, 34), 'madder', 2) +
          carve('M128 122V162M112 134L144 150M144 134L112 150', 5) +
          stitch('M38 186H92M164 186H218', '#8b6a3c'),
        { turn: -7 },
      ),
    ),
  // 의뢰 표. 모루를 찍은 놋쇠 표, 끈이 달렸다
  'quest.ticket': () =>
    thing(
      cord('M128 62Q104 12 134 14Q168 20 132 62', 9, 'rust') +
        move(
          solid(
            'M58 60L78 40H178L198 60V214L178 232H78L58 214Z',
            'brass',
            2,
            lit('M70 66V206', 7, 0.6) + dark('M188 70V210', 12, 0.5),
          ) +
            hole(circ(128, 66, 13)) +
            form(`${circ(128, 66, 21)}${circ(128, 66, 13)}`, 'steel', 0) +
            carve('M76 96H180V210H76Z', 4) +
            form(
              'M88 128H176Q168 146 148 150V166H166V182H90V166H108V150Q92 146 88 128Z',
              'iron',
              1,
            ) +
            carve('M92 196H164', 5),
          { turn: 8 },
        ),
    ),
  // 의뢰판
  'quest.board': () =>
    thing(
      cord('M44 80V240M212 80V240', 20, 'wood', 1) +
        solid('M20 66H236V196H20Z', 'wood', 2, dark('M24 128H232', 8, 0.5)) +
        form('M8 66L128 16L248 66L240 82L128 38L16 82Z', 'darkIron', 1) +
        move(sheet(-6), { x: -58, y: -2, scale: 0.34 }) +
        move(sheet(5), { x: 6, y: 8, scale: 0.36 }) +
        move(sheet(-3), { x: 64, y: -4, scale: 0.32 }) +
        rivets('steel', 6, [70, 92], [134, 98], [192, 92]),
    ),
  // 보상 셋
  'quest.pay': () =>
    thing(
      form('M36 206Q28 160 84 154Q90 116 134 122Q160 88 194 130Q236 140 226 206Z', 'iron', 2) +
        form('M60 190L88 160L118 184L98 212Z', 'steel', 1) +
        form('M126 186L152 150L186 176L166 208Z', 'copper', 1) +
        form('M108 148L132 126L156 144L138 166Z', 'brass', 1) +
        beam('M196 118V52M172 76L196 48L220 76', 10, 'straw'),
    ),
  'quest.gear': () =>
    thing(
      move(hammer(), { turn: 38, scale: 0.86, x: 26 }) +
        solid('M34 90L98 66L156 90V152Q144 204 96 230Q44 204 34 152Z', 'steel', 2) +
        carve('M96 84V212M46 138H146', 4) +
        form(circ(96, 140, 20), 'brass', 1),
    ),
  'quest.supply': () =>
    thing(
      form('M84 60H132V90L150 122V218H66V122L84 90Z', 'glass', 1) +
        form('M72 142H144V212H72Z', 'slime', 1) +
        form('M80 40H136V64H80Z', 'wood', 1) +
        form('M168 116L204 92L232 126L222 186L190 214L158 176Z', 'resin', 1) +
        form('M136 196L170 180L196 208L172 236L138 228Z', 'coal', 1),
    ),
  // ── 되찾을 물건 다섯. 손때 묻은 마을의 살림이다 ──
  'questItem.floatTag': () =>
    thing(
      cord('M150 66Q210 30 226 84', 6, 'linen') +
        move(
          solid(
            'M44 92Q48 72 72 70H190Q212 74 214 96V164Q210 186 188 188H70Q46 184 44 162Z',
            'wood',
            2,
          ) +
            hole(circ(186, 104, 13)) +
            carve('M66 100H146M66 128H176M66 156H128', 7),
          { turn: -12 },
        ) +
        form(circ(216, 116, 22, 30), 'madder', 2) +
        form('M212 80H222V94H212ZM212 142H220V170H212Z', 'wood', 0),
    ),
  'questItem.kilnPlate': () =>
    thing(
      move(
        solid('M36 72H220V184H36Z', 'copper', 2, dark('M44 178Q120 130 214 176', 34, 0.7, 10)) +
          carve('M54 90H202V166H54Z', 4) +
          form('M128 98Q160 124 146 150H110Q96 124 128 98Z', 'darkIron', 1) +
          rivets('steel', 7, [48, 84], [208, 84], [48, 172], [208, 172]),
        { turn: 8 },
      ),
    ),
  'questItem.potHandle': () =>
    thing(
      move(
        cord('M58 170Q40 60 128 56Q216 60 198 170', 26, 'iron', 2) +
          form('M92 40H164V74H92Z', 'leather', 1) +
          carve('M104 42V72M118 42V72M132 42V72M146 42V72', 4) +
          form('M36 162H82V206H36ZM174 162H220V206H174Z', 'iron', 1) +
          rivets('brass', 8, [59, 184], [197, 184]),
        { turn: -10 },
      ),
    ),
  'questItem.valveKey': () =>
    thing(
      move(
        form(`${circ(128, 64, 44)}${circ(128, 64, 24)}`, 'brass', 2) +
          cord('M128 106V214', 20, 'brass', 1) +
          form('M136 164H184V184H136ZM136 196H172V216H136Z', 'brass', 1) +
          form('M112 104H144V120H112Z', 'steel', 0),
        { turn: 34 },
      ),
    ),
  'questItem.moldPin': () =>
    thing(
      move(
        form('M104 84H152L146 200L128 232L110 200Z', 'steel', 2) +
          form('M76 40H180L192 58V84H64V58Z', 'iron', 2) +
          carve('M112 104H146M112 124H145M112 144H144', 4) +
          form(`${circ(128, 178, 13)}${circ(128, 178, 7)}`, 'brass', 0),
        { turn: -28 },
      ),
    ),
  // ── 여섯 사람의 보탬. 그 사람의 물건에 녹청빛 고리가 돈다 ──
  ...favor('npc.smith', () => move(hammer(true), { scale: 0.8, turn: 24 })),
  ...favor('npc.grocer', () =>
    move(
      form('M66 104Q46 178 78 218H178Q210 178 190 104Z', 'copper', 2) +
        form(circ(128, 104, 64, 22), 'hide', 1) +
        cord('M72 122Q128 142 184 122', 8, 'linen'),
      { scale: 0.88 },
    ),
  ),
  ...favor('npc.peddler', () =>
    move(
      solid('M52 122Q60 84 128 80Q196 84 204 122L210 214H46Z', 'ochre', 2, fold('M96 96V210', 8)) +
        cord('M84 82Q128 34 172 82', 12, 'darkLeather', 1) +
        form('M108 124H148V160H108Z', 'brass', 1),
      { scale: 0.9 },
    ),
  ),
  ...favor('npc.keeper', () =>
    move(
      form('M36 120Q40 68 128 64Q216 68 220 120V210H36Z', 'wood', 2) +
        form('M34 118H222V138H34ZM64 72H86V210H64ZM170 72H192V210H170Z', 'iron', 1) +
        form('M108 122H148V168H108Z', 'brass', 2) +
        hole(circ(128, 140, 7)),
      { scale: 0.86 },
    ),
  ),
  ...favor(
    'npc.elder',
    () =>
      move(sheet(-6), { scale: 0.62, x: -16 }) +
      move(sheet(7), { scale: 0.62, x: 18, y: 8 }) +
      cord('M176 60L112 196', 12, 'wood', 1) +
      form('M112 196L100 222L124 204Z', 'darkIron', 0),
  ),
  ...favor('npc.guide', () =>
    move(
      form(
        'M106 34H150V72Q206 96 200 160Q194 220 128 224Q62 220 56 160Q50 96 106 72Z',
        'glass',
        1,
      ) +
        form('M64 140Q128 158 192 140Q200 214 128 216Q56 214 64 140Z', 'water', 1) +
        form('M100 22H156V46H100Z', 'wood', 1),
      { scale: 0.88 },
    ),
  ),
  // 되울림에서 붙는 어려운 의뢰의 바탕. 쪽지의 가장자리가 탄다
  'quest.hard': () =>
    pinned(
      burn(rays([128, 134], 26, 88, 11, 6, 3), 'red') +
        form(circ(128, 134, 42), 'darkIron', 2) +
        burn(crack([128, 100], 90, 70, 12, 2) + streak([104, 150], [148, 116], 6), 'ember'),
      0,
      COLD,
    ),
}

function favor(npc: string, draw: () => string): Icons {
  return {
    [`favor.${npc.slice(4)}`]: () =>
      thing(
        halo([128, 128], 126, 'spirit', 0.5) +
          form(`${circ(128, 128, 118)}${circ(128, 128, 104)}`, 'brass', 1) +
          form(circ(128, 128, 103), 'coal', 0) +
          burn(arc([128, 128], 110, 200, 340, 5) + arc([128, 128], 110, 20, 160, 5), 'spirit') +
          move(draw(), { scale: 0.74 }),
      ),
  }
}
