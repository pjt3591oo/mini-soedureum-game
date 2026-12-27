// 새 직업 셋의 무기. 계열 셋과 등급 넷이고 heads.ts의 메와 같은 규칙이다. 달군 끝이 위에 오게 바로 세워 그린다.
import { circ, dark, type Grade, graded, lit, rivets, scratch, solid } from '../itemBrush.ts'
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
  thing,
} from '../paint.ts'
import { chain } from './skills.ts'

export type HeadKind = 'broad' | 'pick' | 'twin'
type Parts = Pick<Grade, 'main' | 'trim' | 'strap' | 'wood'>
export const PLAIN: Parts = { main: 'iron', trim: 'brass', strap: 'leather', wood: 'wood' }

/** 등급마다 다른 새김. 황동은 불씨, 담금강은 서리다 */
const heatOf = (at: number) => (at === 3 ? 'frost' : 'ember')

// ── 불대: 쇠 대롱과 가죽 손잡이, 끝의 주둥이. 주둥이는 위다 ──
function nozzle(kind: HeadKind, main: SkinId, trim: SkinId, hot: 'ember' | 'frost' | null) {
  if (kind === 'broad') {
    const fan = 'M112 100L68 34Q128 8 188 34L144 100Z'
    return (
      solid(fan, main, 1, dark('M112 100L68 34', 12, 0.5, 5) + lit('M84 36L118 92', 6, 0.5)) +
      carve('M100 44L120 92M128 38V92M156 44L136 92', 4) +
      form('M60 40Q128 10 196 40L190 22Q128 -8 66 22Z', trim, 1) +
      (hot
        ? halo([128, 14], 74, hot, 0.8) + burn('M72 22Q128 -4 184 22L180 12Q128 -12 76 12Z', hot)
        : '')
    )
  }
  if (kind === 'pick') {
    return (
      solid('M116 112L121 26H135L140 112Z', main, 1, lit('M124 34L121 104', 4, 0.6)) +
      form('M112 34L104 4H152L144 34Z', trim, 1) +
      form('M114 66H142V76H114Z', trim, 0) +
      (hot
        ? halo([128, 4], 56, hot, 0.85) + burn('M106 6Q128 -4 150 6L148 -4Q128 -12 108 -4Z', hot)
        : '')
    )
  }
  const one = (x: number, side: 1 | -1) =>
    cord(`M128 112Q${x - side * 4} 98 ${x} 70V40`, 15, main, 1) +
    form(`M${x - 13} 46L${x - 20} 12H${x + 20}L${x + 13} 46Z`, trim, 1) +
    (hot
      ? halo([x, 10], 44, hot, 0.75) +
        burn(`M${x - 19} 14Q${x} 4 ${x + 19} 14L${x + 17} 4Q${x} -6 ${x - 17} 4Z`, hot)
      : '')
  return one(84, -1) + one(172, 1) + form('M104 98H152L146 122H110Z', trim, 1)
}
export function lance(
  kind: HeadKind,
  { main, trim, strap }: Parts = PLAIN,
  hot: 'ember' | 'frost' | null = 'ember',
  end = 246,
): string {
  let winds = ''
  for (let y = 176; y < 222; y += 12) winds += `M117 ${y + 5}L139 ${y - 4}`
  return (
    cord(`M128 100V${end}`, 15, main, 1) +
    scratch('M124 116V160', 0.4) +
    cord('M128 172V222', 22, strap, 1) +
    carve(winds, 3) +
    form('M114 104H142V118H114ZM116 158H140V168H116ZM116 226H140V236H116Z', trim, 0) +
    // 옆에 단 바람 여닫이
    cord('M136 140H152', 8, trim, 0) +
    form(circ(156, 140, 8), trim, 0) +
    nozzle(kind, main, trim, hot)
  )
}

// ── 사슬추 ──
/** 고리가 위인 추 하나. 가운데는 (128, 140)쯤이다 */
export function weight(
  kind: HeadKind,
  { main, trim }: Pick<Parts, 'main' | 'trim'> = PLAIN,
  at = 0,
  hot: 'ember' | 'frost' | null = 'ember',
): string {
  const eye = `${form(`${circ(128, 58, 17)}${circ(128, 58, 8)}`, trim, 1)}${form('M110 72H146L150 92H106Z', trim, 1)}`
  if (kind === 'broad') {
    const slab = 'M40 104L58 90H198L216 104V164L198 180H58L40 164Z'
    return (
      eye +
      solid(slab, main, 2, dark('M44 168H212', 22, 0.55, 7) + lit('M58 98H196', 7, 0.6, 3)) +
      form('M78 88H96V182H78ZM160 88H178V182H160Z', trim, 0) +
      (at >= 2 ? carve('M128 104L146 135L128 166L110 135Z', 5) : carve('M112 135H144', 5)) +
      (at === 3 ? beam('M128 108L144 135L128 162L112 135Z', 4, 'frost') : '') +
      (hot ? halo([128, 180], 84, hot, 0.6) + burn('M60 170H196L190 186H66Z', hot) : '')
    )
  }
  if (kind === 'pick') {
    const spike = 'M96 92H160L170 118L128 246L86 118Z'
    return (
      eye +
      solid(
        spike,
        main,
        1,
        dark('M160 96L168 118L130 240', 18, 0.6, 6) + lit('M100 100L124 220', 6, 0.7),
      ) +
      carve('M128 100V226', 3) +
      form('M84 104H172V120H84Z', trim, 0) +
      (at === 3 ? beam('M128 130V212M116 146L128 158L140 146', 4, 'frost') : '') +
      (hot ? halo([128, 226], 52, hot, 0.8) + burn('M108 184L128 246L148 184L128 200Z', hot) : '')
    )
  }
  return (
    eye +
    solid(
      'M88 104L108 88H148L168 104V148L148 166H108L88 148Z',
      main,
      2,
      dark('M92 152L110 164H148L166 148', 14, 0.55, 5) + lit('M96 104L112 94H146', 6, 0.6),
    ) +
    form('M84 118H172V132H84Z', trim, 0) +
    (at === 3 ? beam('M100 125H156', 4, 'frost') : '') +
    (hot ? halo([128, 160], 48, hot, 0.6) + burn('M108 154H148L142 168H114Z', hot) : '')
  )
}
const chained = (kind: HeadKind) => (grade: Grade) => {
  const hot = grade.at >= 2 ? heatOf(grade.at) : null
  const link = grade.main === 'darkIron' ? 'iron' : grade.main
  const grip = (x: number, y: number, turn: number) =>
    move(
      cord('M128 92V164', 20, grade.strap, 1) +
        carve('M118 108L138 100M118 124L138 116M118 140L138 132M118 156L138 148', 3) +
        form('M114 84H142V96H114ZM114 160H142V172H114Z', grade.trim, 0) +
        form(`${circ(128, 182, 13)}${circ(128, 182, 6)}`, grade.trim, 0),
      { x: x - 128, y: y - 128, turn },
    )
  if (kind === 'twin') {
    return thing(
      chain([196, 66], [92, 96], 5, 9, link) +
        chain([204, 84], [176, 176], 5, 9, link) +
        grip(212, 44, 40) +
        move(weight(kind, grade, grade.at, hot), { x: -58, y: 8, turn: 24, scale: 0.72 }) +
        move(weight(kind, grade, grade.at, hot), { x: 38, y: 76, turn: -12, scale: 0.72 }),
    )
  }
  const size = kind === 'broad' ? 0.76 : 0.78
  return thing(
    move(
      chain([206, 72], [214, 140], 4, 10, link) +
        chain([210, 146], [120, 104], 5, 10, link) +
        grip(200, 34, -14) +
        move(weight(kind, grade, grade.at, hot), {
          ...(kind === 'broad' ? { x: -40, y: 44, turn: 34 } : { x: -44, y: 34, turn: 42 }),
          scale: size,
        }),
      { y: 14, x: -4, scale: 0.92 },
    ),
  )
}

// ── 끌날: 날이 위다 ──
export function blade(
  kind: HeadKind,
  { main, trim, strap }: Parts = PLAIN,
  at = 0,
  hot: 'ember' | 'frost' | null = 'ember',
): string {
  const grip = (top: number, end: number) => {
    let winds = ''
    for (let y = top + 10; y < end - 4; y += 11) winds += `M118 ${y + 4}L138 ${y - 4}`
    return cord(`M128 ${top}V${end}`, 19, strap, 1) + carve(winds, 3)
  }
  if (kind === 'broad') {
    const edge = 'M94 152V58L162 18V152L146 166H110Z'
    return (
      grip(170, 232) +
      form('M116 230H140L144 246H112Z', trim, 1) +
      solid(edge, main, 1, dark('M156 40V156', 18, 0.5, 6) + lit('M100 64V146', 6, 0.7)) +
      form('M94 82V58L162 18V42Z', 'steel', 0) +
      carve('M128 74V146', 5) +
      form('M98 158H158L150 178H106Z', trim, 1) +
      (at === 3 ? beam('M128 72V148M116 92L128 104L140 92', 4, 'frost') : '') +
      (hot ? halo([128, 36], 62, hot, 0.7) + burn('M94 62L162 21V31L94 73Z', hot) : '')
    )
  }
  if (kind === 'pick') {
    return (
      grip(170, 234) +
      form('M116 232H140L144 248H112Z', trim, 1) +
      solid(
        'M110 166L128 2L146 166Z',
        main,
        1,
        dark('M132 20L146 166', 12, 0.55, 4) + lit('M124 40L114 160', 5, 0.8),
      ) +
      carve('M128 40V160', 3) +
      form('M96 160H160L150 178H106Z', trim, 1) +
      (at === 3 ? beam('M128 60V150', 4, 'frost') : '') +
      (hot ? halo([128, 24], 46, hot, 0.8) + burn('M120 74L128 2L136 74L128 62Z', hot) : '')
    )
  }
  const half = (flip: boolean) =>
    move(
      solid(
        'M110 100V44L146 14V100Z',
        main,
        1,
        dark('M142 30V100', 11, 0.5, 4) + lit('M114 48V94', 5, 0.7),
      ) +
        form('M110 64V44L146 14V34Z', 'steel', 0) +
        form('M104 94H152L146 108H110Z', trim, 0) +
        (at === 3 ? beam('M128 48V90', 4, 'frost') : '') +
        (hot ? halo([128, 30], 40, hot, 0.7) + burn('M110 48L146 17V26L110 58Z', hot) : ''),
      flip ? { turn: 180 } : {},
    )
  return grip(104, 152) + half(false) + half(true)
}
const crossed = (kind: HeadKind) => (grade: Grade) => {
  const hot = grade.at >= 2 ? heatOf(grade.at) : null
  const turn = kind === 'broad' ? 32 : kind === 'pick' ? 38 : 34
  const scale = kind === 'twin' ? 0.94 : 0.9
  return thing(
    move(blade(kind, grade, grade.at, hot), { turn: -turn, x: -14, y: 4, scale }) +
      `<g style="filter:blur(5px)" opacity=".6"><path d="M84 214L186 62" stroke="#000" stroke-width="24"/></g>` +
      move(blade(kind, grade, grade.at, hot), { turn, x: 14, y: 4, scale }),
  )
}
const lanced = (kind: HeadKind) => (grade: Grade) =>
  thing(
    move(lance(kind, grade, grade.at >= 2 ? heatOf(grade.at) : null), {
      ...{ turn: 42, x: -6, y: 4 },
      scale: kind === 'pick' ? 0.96 : 0.88,
    }),
  )

const KINDS: readonly HeadKind[] = ['broad', 'pick', 'twin']
export const icons: Icons = Object.assign(
  {},
  ...KINDS.flatMap((kind) => [
    graded(`job.bellows.head.${kind}`, lanced(kind)),
    graded(`job.chain.head.${kind}`, chained(kind)),
    graded(`job.edge.head.${kind}`, crossed(kind)),
  ]),
  // 문양 탭의 자루에 얹는 끝(menu.ts의 `menu.hammerHead`와 같은 자리). 자루는 오른쪽으로 뻗는다
  {
    'menu.job.bellows': () =>
      move(nozzle('broad', 'iron', 'brass', 'ember'), { turn: -90, x: 14, y: -40, scale: 0.94 }) +
      form('M112 66H172V110H112Z', 'copper', 1) +
      rivets('brass', 6, [126, 88], [158, 88]),
    'menu.job.chain': () =>
      move(weight('broad', PLAIN, 2, 'ember'), { turn: 90, x: -14, y: -40, scale: 0.92 }) +
      chain([92, 88], [178, 88], 4, 12, 'iron'),
    'menu.job.edge': () =>
      move(blade('broad', PLAIN, 0, 'ember'), { turn: -90, x: 4, y: -40, scale: 1.04 }),
  },
)
