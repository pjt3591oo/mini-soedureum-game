// 스킬의 그림. 칸을 가득 채운 한 순간이다. 아래의 연장과 선은 문양, 패시브, 능력치, 상태의 그림도 함께 쓴다.
import {
  beam,
  burn,
  carve,
  cord,
  flame,
  form,
  type HeatId,
  halo,
  type Icons,
  move,
  type SkinId,
  scene,
  sparks,
} from '../paint.ts'

type Point = readonly [number, number]
const n = (value: number) => Math.round(value * 10) / 10
/** `seed`로 정해지는 0~1 */
export const roll = (seed: number) => {
  const v = Math.sin(seed * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
}

// ── 바탕색. 계열마다 다르다 ──
export const FORGE = ['#3a1207', '#c4521a'] as const
export const QUENCH = ['#08283a', '#2f86a0'] as const
export const TEMPER = ['#241c33', '#75648f'] as const
export const STEEL = ['#1c242e', '#6d8094'] as const
export const SOUND = ['#0f2c28', '#4f9a86'] as const

// ── 선 ──
/** 양 끝이 가는 호. 각은 오른쪽이 0이고 시계 방향이다 */
export function arc(
  [x, y]: Point,
  radius: number,
  from: number,
  to: number,
  wide: number,
  squash = 1,
) {
  const outer: string[] = []
  const inner: string[] = []
  for (let i = 0; i <= 28; i++) {
    const t = i / 28
    const angle = ((from + (to - from) * t) * Math.PI) / 180
    const half = (wide / 2) * Math.sin(Math.PI * t) ** 0.6
    const at = (r: number) => `${n(x + Math.cos(angle) * r)} ${n(y + Math.sin(angle) * r * squash)}`
    outer.push(at(radius + half))
    inner.unshift(at(radius - half))
  }
  return `M${outer.join('L')}L${inner.join('L')}Z`
}
/** 꼬리가 가늘고 머리가 둥근 자국 */
export function streak([x1, y1]: Point, [x2, y2]: Point, wide: number) {
  const long = Math.hypot(x2 - x1, y2 - y1)
  const [ux, uy] = [(x2 - x1) / long, (y2 - y1) / long]
  const at = (along: number, side: number) =>
    `${n(x2 + ux * along - uy * side)} ${n(y2 + uy * along + ux * side)}`
  const half = wide / 2
  return `M${n(x1)} ${n(y1)}L${at(-half, -half)}C${at(half * 0.6, -half)} ${at(half, -half * 0.5)} ${at(half, 0)}C${at(half, half * 0.5)} ${at(half * 0.6, half)} ${at(-half, half)}Z`
}
/** 꺾이며 가늘어지는 금 */
export function crack([x, y]: Point, turn: number, long: number, wide: number, seed: number) {
  const steps = 5
  const left: string[] = []
  const right: string[] = []
  const angle = (turn * Math.PI) / 180
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)]
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const bend = i === 0 ? 0 : (roll(seed + i) - 0.5) * long * 0.3
    const half = (wide / 2) * (1 - t)
    const at = (side: number) =>
      `${n(x + ux * long * t - uy * (bend + side))} ${n(y + uy * long * t + ux * (bend + side))}`
    left.push(at(-half))
    right.unshift(at(half))
  }
  return `M${left.join('L')}L${right.join('L')}Z`
}
/** 밑변 가운데가 (x, y)인 불길. 혀가 `count` 갈래다 */
export function blaze([x, y]: Point, wide: number, high: number, count: number, seed: number) {
  let path = `M${n(x - wide / 2)} ${y}`
  let [px, py] = [x - wide / 2, y]
  for (let i = 0; i < count; i++) {
    const mid = (i + 0.5) / count
    const lift = high * (0.45 + 0.55 * Math.sin(Math.PI * mid)) * (0.75 + 0.35 * roll(seed + i))
    const tipX = x + (mid - 0.5) * wide * 0.8 + (roll(seed + i * 3) - 0.3) * 18
    const tipY = y - lift
    const endX = x - wide / 2 + (wide * (i + 1)) / count
    const endY = i === count - 1 ? y : y - lift * 0.42
    path += `C${n(px - wide * 0.08)} ${n(py - lift * 0.45)} ${n(tipX - wide * 0.1)} ${n(tipY + lift * 0.4)} ${n(tipX)} ${n(tipY)}`
    path += `C${n(tipX + 2)} ${n(tipY + lift * 0.35)} ${n(endX + wide * 0.09)} ${n(endY - lift * 0.18)} ${n(endX)} ${n(endY)}`
    ;[px, py] = [endX, endY]
  }
  return `${path}C${n(x + wide * 0.35)} ${n(y + high * 0.14)} ${n(x - wide * 0.35)} ${n(y + high * 0.14)} ${n(x - wide / 2)} ${y}Z`
}
export const disc = ([x, y]: Point, rx: number, ry = rx) =>
  `M${n(x - rx)} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`
export const drop = ([x, y]: Point, r: number) =>
  `M${x} ${n(y - r * 2)}C${n(x + r * 0.3)} ${n(y - r)} ${n(x + r)} ${n(y - r * 0.5)} ${n(x + r)} ${y}A${r} ${r} 0 1 1 ${n(x - r)} ${y}C${n(x - r)} ${n(y - r * 0.5)} ${n(x - r * 0.3)} ${n(y - r)} ${x} ${n(y - r * 2)}Z`
/** 색이 겹쳐 짙어지는 빛의 너울 */
export const veil = (path: string, color: string, power = 0.5) =>
  `<path d="${path}" fill="${color}" opacity="${power}"/>`
/** 사방으로 튀는 빛살 */
export const rays = (
  [x, y]: Point,
  from: number,
  to: number,
  count: number,
  wide: number,
  seed = 1,
) =>
  Array.from({ length: count }, (_, i) => {
    const angle = ((i + 0.6 * roll(seed + i)) / count) * Math.PI * 2
    const far = to * (0.6 + 0.4 * roll(seed * 5 + i))
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    return `M${n(x + cos * from - sin * wide)} ${n(y + sin * from + cos * wide)}L${n(x + cos * far)} ${n(y + sin * far)}L${n(x + cos * from + sin * wide)} ${n(y + sin * from - cos * wide)}Z`
  }).join('')

// ── 연장. 가운데(128, 128)에 바로 세워 그리고 `move`로 놓는다 ──
export const rivet = (at: Point, r: number, id: SkinId = 'brass') => form(disc(at, r), id, 0)
/** 머리가 위인 종메 */
export const hammer = (hot = false, head: SkinId = 'iron') =>
  form(
    'M118 100L139 100C137 140 140 180 143 232L136 246H122L114 232C119 180 120 140 118 100Z',
    'wood',
    1,
  ) +
  form(
    'M112 176L145 170V184L112 190ZM112 194L146 188V202L112 208ZM112 212L146 206V220L113 226Z',
    'darkLeather',
    0,
  ) +
  form('M60 46L78 34H178L196 46V104L178 118H78L60 104Z', head, 1) +
  form('M42 38L62 32V120L42 114C36 92 36 60 42 38Z', hot ? 'copper' : 'steel', 0) +
  form('M214 38L194 32V120L214 114C220 92 220 60 214 38Z', 'steel', 0) +
  (hot
    ? halo([44, 76], 74, 'ember', 0.9) + burn('M42 40L58 35V117L42 112C37 92 37 60 42 40Z', 'ember')
    : '') +
  form('M104 26L152 26L156 34V118L150 126H106L100 118V34Z', 'brass', 0) +
  carve('M112 38V114M144 38V114M128 50L138 76L128 102L118 76Z', 3) +
  carve('M80 48V104M176 48V104', 3)

export const anvil = (id: SkinId = 'iron') =>
  form(
    'M74 178C92 176 102 168 104 152L100 136H172L168 152C170 168 184 176 202 178L210 206H64Z',
    id,
    1,
  ) +
  form(
    'M22 92C48 88 66 84 82 76H224L228 108C206 112 184 124 176 142H98C88 126 52 124 22 92Z',
    id,
    1,
  ) +
  form('M84 70H226V86H84Z', 'steel', 0) +
  carve('M92 104H212M80 194H194', 3)

/** 두 점을 잇는 사슬 */
export function chain(
  [x1, y1]: Point,
  [x2, y2]: Point,
  count: number,
  size: number,
  id: SkinId = 'iron',
) {
  const turn = Math.atan2(y2 - y1, x2 - x1)
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const step = Math.hypot(x2 - x1, y2 - y1) / count
  let flat = ''
  let side = ''
  for (let i = 0; i < count; i++) {
    const [x, y] = [x1 + cos * step * (i + 0.5), y1 + sin * step * (i + 0.5)]
    const half = step * 0.66
    const at = (a: number, b: number) => `${n(x + cos * a - sin * b)} ${n(y + sin * a + cos * b)}`
    if (i % 2) side += `M${at(-half, 0)}L${at(half, 0)}`
    else
      flat += `M${at(-half * 0.5, -size)}L${at(half * 0.5, -size)}Q${at(half * 1.2, 0)} ${at(half * 0.5, size)}L${at(-half * 0.5, size)}Q${at(-half * 1.2, 0)} ${at(-half * 0.5, -size)}Z`
  }
  return cord(flat, size * 0.62, id) + cord(side, size * 0.9, id)
}
/** 갈라진 돌바닥. 윗변이 `top`이다 */
export const floor = (top: number, id: SkinId = 'stone') =>
  form(
    `M-14 ${top + 8}L30 ${top}L74 ${top + 7}L120 ${top - 3}L170 ${top + 6}L216 ${top - 1}L270 ${top + 9}V270H-14Z`,
    id,
    1,
  )
/** 바닥에 누운 고리 */
export const ripple = (at: Point, radius: number, wide: number, id: HeatId, gap = 0) =>
  burn(
    arc(at, radius, 200 + gap, 340 - gap, wide * 0.7, 0.36) +
      arc(at, radius, 10 + gap, 170 - gap, wide, 0.36),
    id,
  )

const SPRAY: Point[] = [
  [82, 44],
  [168, 22],
  [166, 100],
  [230, 128],
  [176, 200],
]

export const icons: Icons = {
  // 바닥을 친 메와 번지는 울림
  'skill.ringIron': () =>
    scene(
      ...SOUND,
      halo([128, 186], 130, 'spirit', 0.8) +
        floor(150) +
        ripple([128, 192], 118, 13, 'spirit') +
        ripple([128, 192], 82, 13, 'spirit') +
        halo([128, 188], 80, 'white', 0.9) +
        burn(arc([128, 192], 46, 0, 360, 9, 0.36), 'white') +
        carve(crack([128, 192], 20, 90, 6, 3) + crack([128, 192], 155, 90, 6, 8), 3) +
        move(hammer(), { turn: 158, x: 6, y: -42, scale: 0.98 }) +
        burn(rays([124, 192], 12, 66, 11, 4, 4), 'white') +
        sparks([126, 178], 108, 16, 'spirit', 3),
      [128, 170],
    ),
  // 풀무가 내뿜는 불바람
  'skill.bellowsBreath': () =>
    scene(
      ...FORGE,
      halo([176, 92], 150, 'ember', 0.8) +
        flame(
          'M92 150C110 120 116 84 150 62C146 84 156 90 168 74C176 54 200 40 232 -14C226 24 236 40 270 24V210C250 190 236 196 222 214C222 190 206 180 190 192C180 200 170 206 158 204C164 190 156 178 140 178C124 178 106 170 92 150Z',
          'ember',
        ) +
        flame(
          'M96 146C130 128 140 100 166 98C164 110 176 112 190 96C204 78 224 84 262 60V160C240 150 226 166 206 160C190 154 180 170 162 164C140 156 118 158 96 146Z',
          'white',
        ) +
        burn(
          streak([256, 10], [128, 116], 9) +
            streak([262, 112], [142, 136], 9) +
            streak([250, 206], [136, 160], 9),
          'white',
        ) +
        form(
          'M-30 128L20 78C44 74 62 86 76 102L96 128C102 142 100 152 90 160L60 190C46 204 26 214 6 212L-30 250Z',
          'leather',
          2,
        ) +
        carve(
          'M-2 98C16 124 24 160 14 208M24 78C46 104 54 140 42 200M54 86C72 108 78 134 70 180',
          7,
        ) +
        form(
          'M-30 104L18 58C46 50 74 70 92 96L112 124L98 134L74 104C60 86 40 76 24 82L-30 134Z',
          'wood',
          1,
        ) +
        form(
          'M-30 262L10 230C34 226 58 206 76 184L112 148L100 136L66 168C46 190 24 204 4 208L-30 232Z',
          'wood',
          1,
        ) +
        form('M88 122L108 108L142 124L146 148L110 160L90 152Z', 'brass', 1) +
        form('M136 118L150 120L154 148L142 154Z', 'copper', 0) +
        rivet([34, 66], 6) +
        rivet([78, 92], 6) +
        rivet([40, 208], 6) +
        rivet([80, 174], 6) +
        sparks([190, 100], 84, 18, 'ember', 6),
      [180, 100],
    ),
  // 메 끝에서 부채로 튀는 쇳불똥 다섯
  'skill.sparkCast': () =>
    scene(
      '#260d08',
      '#8a3512',
      halo([44, 212], 160, 'ember') +
        SPRAY.map(([x, y]) => flame(streak([44, 212], [x, y], 30), 'ember', 0.7)).join('') +
        SPRAY.map(([x, y]) => burn(streak([44, 212], [x, y], 12), 'ember')).join('') +
        SPRAY.map(([x, y], i) =>
          move(
            halo([128, 128], 44, 'ember') +
              form('M178 122L146 104L104 112L66 130L104 144L148 152Z', 'coal', 0) +
              burn('M176 122L146 110L108 118L74 130L106 138L146 144Z', 'white'),
            {
              x: x - 128,
              y: y - 128,
              turn: (Math.atan2(y - 212, x - 44) * 180) / Math.PI,
              scale: 0.62 + 0.14 * (i % 2),
            },
          ),
        ).join('') +
        burn(rays([44, 212], 14, 90, 13, 6, 2), 'white') +
        move(hammer(true), { x: -104, y: 104, turn: 52, scale: 0.8 }) +
        sparks([140, 130], 124, 28, 'ember', 9),
      [60, 200],
    ),
  // 모루가 받아 되돌린 한 대
  'skill.anvilStance': () =>
    scene(
      ...STEEL,
      halo([128, 92], 140, 'white', 0.75) +
        burn(arc([128, 150], 104, 190, 350, 13), 'frost') +
        burn(arc([128, 150], 126, 200, 340, 7), 'frost') +
        flame(streak([12, 8], [122, 88], 34), 'ember', 0.9) +
        burn(streak([20, 14], [122, 88], 13), 'white') +
        burn(streak([128, 90], [226, 6], 22), 'white') +
        move(anvil('iron'), { y: 34, scale: 1.08 }) +
        halo([128, 92], 70, 'white') +
        burn(rays([128, 92], 14, 70, 13, 6, 7), 'white') +
        sparks([128, 86], 100, 18, 'ember', 4),
      [128, 90],
    ),
  // 날아가 거는 갈고리
  'skill.runnerHook': () =>
    scene(
      ...STEEL,
      halo([176, 88], 120, 'white', 0.45) +
        flame(
          streak([-30, 236], [150, 66], 30) + streak([30, 280], [196, 122], 30),
          'ember',
          0.85,
        ) +
        burn(streak([-10, 220], [146, 70], 8) + streak([40, 266], [196, 120], 8), 'white') +
        chain([-16, 272], [92, 164], 6, 14, 'iron') +
        move(
          form(
            'M110 30H146V126C146 156 160 172 180 172C200 172 210 158 208 138L188 146L222 74L252 138L236 136C240 186 216 212 180 212C136 212 110 178 110 130Z',
            'steel',
            2,
          ) +
            carve('M128 62V130C128 168 150 192 180 192C208 192 224 172 222 134', 4) +
            form('M100 14L118 2H140L156 14V46L142 58H114L100 46Z', 'brass', 1) +
            form(disc([128, 30], 10), 'darkIron', 0),
          { turn: -135, x: 28, y: 4, scale: 1.02 },
        ) +
        sparks([190, 90], 90, 14, 'ember', 5),
      [180, 90],
    ),
  // 선 말뚝과 둘레를 때리는 울림
  'skill.echoStake': () =>
    scene(
      ...SOUND,
      halo([128, 110], 140, 'spirit', 0.9) +
        burn(
          arc([128, 104], 58, 125, 235, 13) +
            arc([128, 104], 58, -55, 55, 13) +
            arc([128, 104], 88, 130, 230, 12) +
            arc([128, 104], 88, -50, 50, 12) +
            arc([128, 104], 116, 136, 224, 9) +
            arc([128, 104], 116, -44, 44, 9),
          'spirit',
        ) +
        floor(196) +
        ripple([128, 218], 78, 10, 'spirit') +
        form('M100 44L112 34H148L158 44L150 190L130 236L108 190Z', 'darkIron', 1) +
        form('M88 14L102 4H154L168 14V42L156 54H100L88 42Z', 'brass', 1) +
        form('M102 86H156L154 104H104Z', 'copper', 0) +
        beam('M128 116V176M118 130L128 120L138 130M118 154L128 144L138 154', 5, 'spirit') +
        form('M84 214L104 198L112 212L130 206L150 214L158 198L178 216L160 230H100Z', 'stone', 0) +
        sparks([128, 100], 120, 14, 'spirit', 8),
    ),
  // 불고랑을 끌며 내닫는 메
  'skill.hammerRush': () =>
    scene(
      '#2c120b',
      '#a2451c',
      halo([170, 120], 130, 'ember') +
        flame(
          'M-20 50C40 66 60 44 100 60C130 64 150 56 170 60V200C150 204 130 192 100 200C70 212 40 190 -20 208Z',
          'ember',
          0.95,
        ) +
        burn(
          streak([-20, 78], [130, 74], 10) +
            streak([-20, 184], [130, 184], 10) +
            streak([-20, 104], [70, 104], 7) +
            streak([-20, 156], [70, 156], 7),
          'white',
        ) +
        move(hammer(false), { turn: 90, x: 8, y: 0, scale: 1.12 }) +
        burn(arc([112, 128], 122, -56, 56, 16), 'white') +
        burn(arc([128, 128], 124, -36, 36, 7), 'ember') +
        sparks([190, 128], 110, 18, 'ember', 12) +
        flame(blaze([80, 268], 220, 60, 6, 3), 'ember'),
      [180, 128],
    ),
  // 쇠판을 뚫고 박히는 못
  'skill.pinNail': () =>
    scene(
      ...STEEL,
      halo([128, 178], 120, 'white', 0.6) +
        form('M-14 168L98 160L124 190L160 158L270 170V270H-14Z', 'iron', 1) +
        burn(
          crack([128, 186], 12, 124, 15, 2) +
            crack([128, 186], 170, 124, 15, 5) +
            crack([128, 186], 52, 92, 13, 9) +
            crack([128, 186], 124, 92, 13, 13),
          'ember',
        ) +
        burn(streak([60, -10], [78, 120], 7) + streak([200, -10], [184, 116], 7), 'frost') +
        form('M104 46H152L146 150L128 204L110 150Z', 'steel', 1) +
        form('M72 12L88 2H168L186 12V36L170 50H86L72 36Z', 'steel', 1) +
        carve('M128 58V172M88 26H168', 4) +
        halo([128, 190], 64, 'ember') +
        burn(rays([128, 188], 14, 58, 9, 5, 5), 'white') +
        rivet([26, 220], 9, 'brass') +
        rivet([230, 222], 9, 'brass') +
        sparks([128, 160], 100, 16, 'ember', 2),
      [128, 130],
    ),
  // 바가지에서 뿌린 쇳물
  'skill.slagThrow': () =>
    scene(
      ...FORGE,
      halo([170, 200], 120, 'ember') +
        floor(196, 'coal') +
        flame(blaze([172, 220], 170, 60, 6, 8), 'ember') +
        burn(disc([172, 222], 88, 24), 'ember') +
        burn(disc([176, 222], 58, 13), 'white') +
        burn(
          'M92 78C150 34 222 66 222 150C222 184 208 212 190 222L156 220C178 200 186 172 178 146C168 112 130 100 96 116Z',
          'ember',
        ) +
        burn(
          'M100 88C150 56 206 84 206 150C206 176 196 200 184 212C192 180 194 158 184 134C170 104 136 90 104 104Z',
          'white',
        ) +
        cord('M-6 28L44 70', 18, 'wood', 1) +
        form(
          'M24 78L88 38C116 50 126 82 112 110C96 142 52 142 34 118C26 106 22 92 24 78Z',
          'darkIron',
          2,
        ) +
        form('M20 74L86 32L98 44L30 90Z', 'copper', 0) +
        rivet([48, 112], 6) +
        rivet([74, 120], 6) +
        move(burn(drop([128, 128], 11), 'white'), { x: 102, y: -74, turn: -40 }) +
        move(burn(drop([128, 128], 8), 'white'), { x: 74, y: -92, turn: -60 }) +
        sparks([190, 170], 90, 18, 'ember', 4),
      [170, 160],
    ),
  // 사방으로 끼얹은 물
  'skill.quenchSplash': () =>
    scene(
      ...QUENCH,
      halo([128, 140], 150, 'frost', 0.8) +
        ripple([128, 214], 126, 14, 'frost') +
        form(
          'M10 226C-6 140 26 52 118 22C168 8 218 26 236 66C240 84 226 92 216 80C204 62 182 58 160 66C176 70 186 82 180 94C172 104 160 92 146 92C104 96 84 132 88 176C92 208 112 226 140 234C96 252 32 250 10 226Z',
          'water',
          2,
        ) +
        form(
          'M250 218C262 178 250 136 212 122C188 114 164 124 158 144C156 156 168 160 176 152C186 142 202 148 206 164C210 188 188 210 150 214C120 216 96 208 80 194C88 232 128 250 176 246C210 244 240 236 250 218Z',
          'water',
          1,
        ) +
        burn('M30 204C22 138 50 74 116 46C74 84 58 134 66 196C62 214 38 220 30 204Z', 'frost') +
        `<path d="M44 160C48 112 74 70 122 46M180 226C212 224 232 210 238 184" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".85"/>` +
        [
          [236, 34, 11],
          [206, 18, 7],
          [26, 40, 10],
          [58, 22, 6],
          [122, 146, 9],
          [238, 104, 8],
          [146, 126, 6],
        ]
          .map(([x, y, r]) => form(drop([x, y], r), 'water', 0))
          .join('') +
        sparks([128, 100], 128, 22, 'frost', 7),
      [128, 150],
    ),
  // 몸을 감고 도는 불씨
  'skill.emberCloak': () =>
    scene(
      '#2b0d0a',
      '#9a3a14',
      halo([128, 130], 160, 'ember') +
        // 뒤로 도는 불띠, 등을 보인 대장장이, 앞으로 도는 불띠의 차례다
        flame(arc([128, 118], 122, 176, 364, 60, 0.4), 'red') +
        burn(arc([128, 118], 122, 180, 360, 15, 0.4), 'ember') +
        form(
          'M52 112C34 132 26 176 30 222L36 262H74L78 190L88 130ZM204 112C222 132 230 176 226 222L220 262H182L178 190L168 130Z',
          'leather',
          2,
        ) +
        form(
          'M108 66H148L154 86C184 90 204 100 208 122L188 176L178 262H78L68 176L48 122C52 100 72 90 102 86Z',
          'darkLeather',
          2,
        ) +
        form(
          'M128 12C150 12 160 28 158 48C156 68 144 80 128 80C112 80 100 68 98 48C96 28 106 12 128 12Z',
          'leather',
          2,
        ) +
        form('M97 44L159 44L158 56L98 56Z', 'brass', 0) +
        form(
          'M38 128C38 102 60 86 90 90L82 124L50 146ZM218 128C218 102 196 86 166 90L174 124L206 146Z',
          'iron',
          1,
        ) +
        carve('M128 96V150', 4) +
        move(hammer(false, 'steel'), { turn: 38, x: 0, y: 26, scale: 0.72 }) +
        flame(arc([128, 172], 128, 2, 178, 66, 0.38), 'ember') +
        burn(arc([128, 170], 126, 4, 176, 22, 0.38), 'white') +
        flame(blaze([128, 280], 270, 70, 8, 3), 'ember') +
        sparks([128, 130], 128, 30, 'ember', 14),
    ),
  // 식어 가는 쇠에 뜨임색을 한 겹 더 두른다
  'skill.addedTemper': () =>
    scene(
      ...TEMPER,
      halo([118, 128], 140, 'violet') +
        burn(arc([124, 128], 112, 130, 330, 14), 'violet') +
        move(
          form('M92 34L164 34L178 50V206L164 222H92L78 206V50Z', 'blueSteel', 2) +
            carve('M96 58V198', 4),
          { turn: 28, x: -10 },
        ) +
        move(
          burn('M74 70C100 58 150 84 182 66V92C150 108 104 84 74 96Z', 'straw') +
            burn('M74 114C100 102 150 128 182 110V136C150 152 104 128 74 140Z', 'violet') +
            burn('M74 158C100 146 150 172 182 154V180C150 196 104 172 74 184Z', 'frost'),
          { turn: 28, x: -10 },
        ) +
        burn(arc([124, 128], 112, -20, 110, 16), 'straw') +
        burn('M228 74L250 112L206 112Z', 'straw') +
        form('M176 14H204V38H228V66H204V90H176V66H152V38H176Z', 'brass', 1) +
        burn('M185 24H195V47H218V57H195V80H185V57H162V47H185Z', 'white') +
        sparks([128, 128], 116, 14, 'violet', 5),
    ),
}
