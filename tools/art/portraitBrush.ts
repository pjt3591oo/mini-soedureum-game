// 다섯 마을 사람의 초상(icons/npcKilnHeap.ts, npcLee.ts, npcLampGate.ts)이 함께 쓰는 붓.
// 얼굴은 뼈대부터 사람마다 다르다. 이마와 광대와 턱의 폭, 코, 눈매, 나이, 보는 쪽, 빛이 드는 쪽을 따로 받는다.
import { circ, dark, fold, lit, rivets, soft, solid, wash, within } from './itemBrush.ts'
import { burn, carve, cord, form, type HeatId, halo, move, type SkinId } from './paint.ts'

export type From = 'left' | 'right' | 'below'
type Point = readonly [number, number]

/** 자리마다 늘 같은 0~1의 수 */
const roll = (i: number, seed: number) => {
  const v = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453
  return v - Math.floor(v)
}

export interface Head {
  skin: SkinId
  /** 관자놀이, 광대, 턱 모서리, 턱 끝의 반폭 */
  temple?: number
  cheek?: number
  jaw?: number
  tip?: number
  /** 턱 모서리와 턱 끝의 높이 */
  jawAt?: number
  chin?: number
  /** 보는 쪽. 오른쪽이 +이고 1이면 살짝 돌린 얼굴이다 */
  look?: number
  from?: From
  /** 드는 빛의 색과 세기 */
  glow?: string
  power?: number
  /** 눈의 반폭과 뜬 높이. 두 눈이 다르면 둘을 적는다 */
  eye?: number
  open?: number | readonly [number, number]
  /** 감은 눈. 웃어서 감으면 위로, 귀를 기울여 감으면 아래로 휜다 */
  shut?: 'smile' | 'rest'
  iris?: string
  /** 눈길이 옆으로 간 만큼 */
  gaze?: number
  brow: string
  thick?: number
  frown?: number
  /** 눈썹이 솟은 만큼 */
  arch?: number
  /** 코의 길이, 콧방울의 반폭, 콧등이 휜 만큼 */
  nose?: readonly [long: number, wide: number, hook: number]
  /** 입의 반폭, 입꼬리, 입술의 두께 */
  mouth?: readonly [wide: number, smile: number, lip: number]
  lip?: string
  /** 벌린 입의 이 */
  teeth?: boolean
  blush?: number
  /** 주름 0~3 */
  age?: number
  /** 볼이 꺼진 만큼 0~1 */
  gaunt?: number
  /** 까슬한 수염 자국 0~1 */
  stubble?: number
  ears?: number
  /** 흉터, 그을음, 주근깨 */
  marks?: string
}

/** 얼굴 하나. 가운데는 (128, 102)이고 눈의 높이는 100이다 */
export function head({
  skin,
  temple = 43,
  cheek = 43,
  jaw = 30,
  tip = 14,
  jawAt = 140,
  chin = 160,
  look = 0,
  from = 'left',
  glow = '#fff0d8',
  power = 0.3,
  eye = 9,
  open = 4,
  shut,
  iris = '#2a1a10',
  gaze = 0,
  brow,
  thick = 6,
  frown = 2,
  arch = 7,
  nose: [long, wide, hook] = [122, 13, 0],
  mouth: [mouthWide, smile, lipThick] = [16, 0, 4],
  lip = '#8c4434',
  teeth = false,
  blush = 0.25,
  age = 0,
  gaunt = 0,
  stubble = 0,
  ears = 1,
  marks = '',
}: Head): string {
  const outline = `M${128 - temple} 86C${128 - temple - 1} 54 ${128 - 28} 42 128 42C${128 + 28} 42 ${128 + temple + 1} 54 ${128 + temple} 86L${128 + cheek} 112C${128 + cheek} 126 ${128 + jaw + 5} ${jawAt - 9} ${128 + jaw} ${jawAt}C${128 + jaw - 5} ${chin - 5} ${128 + tip} ${chin} 128 ${chin}C${128 - tip} ${chin} ${128 - jaw + 5} ${chin - 5} ${128 - jaw} ${jawAt}C${128 - jaw - 5} ${jawAt - 9} ${128 - cheek} 126 ${128 - cheek} 112Z`
  const middle = 128 + look * 7
  const spread = temple * 0.49
  const opens = typeof open === 'number' ? [open, open] : open
  /** 빛의 반대쪽. 콧날과 볼의 그늘이 이쪽에 진다 */
  const shade = from === 'right' ? -1 : 1
  const oneEye = (side: 1 | -1) => {
    // 돌린 얼굴에서는 먼 눈이 좁다
    const half = eye * (1 - Math.max(0, side * look) * 0.16)
    const x = middle + side * spread * (1 - Math.max(0, side * look) * 0.12)
    const tall = opens[side < 0 ? 0 : 1]
    const socket = wash(circ(x, 98, half + 8, 12), '#2c0f08', 0.5, 5)
    if (shut) {
      const bend = shut === 'smile' ? -7 : 5
      return (
        socket +
        soft(
          `M${x - half - 1} ${101 - bend / 3}Q${x} ${101 + bend} ${x + half + 1} ${101 - bend / 3}`,
          3.6,
          '#1a0805',
          0.95,
          0.6,
        ) +
        soft(`M${x - half + 1} 95Q${x} 91 ${x + half - 1} 95`, 2.4, '#fff0d8', 0.3, 1.2)
      )
    }
    const white = `M${x - half} 100.5Q${x} ${100 - tall * 1.8} ${x + half} 100Q${x} ${100 + tall * 1.25} ${x - half} 100.5Z`
    const pupil = x + gaze * 3 + look * 1.6
    return (
      socket +
      `<path d="${white}" fill="#ddd0bd"/>` +
      within(
        white,
        `<path d="${circ(pupil, 99, 4.7)}" fill="${iris}"/><path d="${circ(pupil, 99, 2.2)}" fill="#050303"/>` +
          wash(`M${x - half} 90H${x + half}V97H${x - half}Z`, '#0c0403', 0.65, 1.6),
      ) +
      `<path d="${circ(pupil - shade * 1.7, 97.6, 1.2)}" fill="#fff"/>` +
      soft(
        `M${x - half - 1.5} ${101.4 + side * -0.8}Q${x} ${99 - tall * 1.9} ${x + half + 1.5} ${101.4 + side * 0.8}`,
        3.3,
        '#160805',
        0.95,
        0.5,
      ) +
      soft(
        `M${x - half + 1} ${103 + tall}Q${x} ${106 + tall * 1.3} ${x + half - 1} ${102.6 + tall}`,
        2.2,
        '#4a1f12',
        0.55,
        1,
      )
    )
  }
  const oneBrow = (side: 1 | -1) => {
    const x = middle + side * spread
    return soft(
      `M${x - side * 11} ${88 + frown}Q${x + side * 1} ${88 - arch - frown * 0.3} ${x + side * 14} ${88 - frown * 0.5}`,
      thick,
      brow,
      1,
      0.8,
    )
  }
  const nose = middle + look * 5
  const ear = (side: 1 | -1) =>
    side * look > 0.5
      ? ''
      : solid(
          `M${128 + side * (temple - 2)} 90Q${128 + side * (temple + 13 * ears)} ${88 - 4 * ears} ${128 + side * (temple + 9 * ears)} 108Q${128 + side * (temple + 6)} ${118 + 6 * ears} ${128 + side * (temple - 4)} 120Z`,
          skin,
          0,
          dark(
            `M${128 + side * (temple + 6 * ears)} 94Q${128 + side * (temple + 5 * ears)} 104 ${128 + side * (temple + 1)} 112`,
            3,
            0.45,
            1.2,
          ),
        )
  const crescent = move(
    wash(
      'M146 38Q190 50 182 98L172 140Q154 170 122 170Q152 136 148 104Q152 72 146 38Z',
      '#1c0806',
      0.6,
      9,
    ),
    { flip: shade < 0 },
  )
  const beam =
    from === 'below'
      ? wash(`M84 124H172V168H84Z`, glow, power, 9) +
        wash('M80 40H176V76Q128 88 80 76Z', '#0c0406', 0.55, 9)
      : crescent +
        move(wash('M82 60Q74 110 98 150Q104 126 100 100Q98 74 112 50Z', glow, power, 7), {
          flip: shade < 0,
        })
  const lines =
    age <= 0
      ? ''
      : dark(
          `M${middle - wide - 3} ${long + 2}Q${middle - mouthWide - 9} ${long + 9} ${middle - mouthWide - 6} ${long + 24}M${middle + wide + 3} ${long + 2}Q${middle + mouthWide + 9} ${long + 9} ${middle + mouthWide + 6} ${long + 24}`,
          2.4,
          0.22 + age * 0.13,
          1,
        ) +
        (age >= 2
          ? dark(
              `M${middle - 28} 66Q${middle} 60 ${middle + 28} 67M${middle - 24} 75Q${middle} 69 ${middle + 24} 75M${middle - spread - eye - 3} 98L${middle - spread - eye - 10} 94M${middle - spread - eye - 3} 102L${middle - spread - eye - 10} 105M${middle + spread + eye + 3} 98L${middle + spread + eye + 10} 94M${middle + spread + eye + 3} 102L${middle + spread + eye + 10} 105`,
              2,
              0.5,
              0.8,
            )
          : '') +
        (age >= 3
          ? dark(
              `M${middle - spread - 9} 112Q${middle - spread} 118 ${middle - spread + 9} 112M${middle + spread - 9} 112Q${middle + spread} 118 ${middle + spread + 9} 112M${middle - 5} 82V90M${middle + 5} 82V90M${middle - 9} ${long + 9}V${long + 14}M${middle} ${long + 9}V${long + 14}M${middle + 9} ${long + 9}V${long + 14}`,
              2,
              0.5,
              0.9,
            )
          : '')
  const lipAt = long + 19
  const mouth = teeth
    ? `<path d="M${middle - mouthWide} ${lipAt - smile * 0.5}Q${middle} ${lipAt + 1} ${middle + mouthWide} ${lipAt - smile * 0.5}Q${middle} ${lipAt + 13} ${middle - mouthWide} ${lipAt - smile * 0.5}Z" fill="#1d0705"/>` +
      soft(
        `M${middle - mouthWide + 5} ${lipAt + 0.6}Q${middle} ${lipAt + 4} ${middle + mouthWide - 5} ${lipAt + 0.6}`,
        3.2,
        '#d9ccb2',
        0.9,
        0.5,
      )
    : soft(
        `M${middle - mouthWide + 4} ${lipAt + 2 - smile * 0.4}Q${middle} ${lipAt + 4 + smile * 0.4} ${middle + mouthWide - 4} ${lipAt + 2 - smile * 0.4}`,
        lipThick * 1.7,
        lip,
        0.6,
        1.3,
      ) +
      soft(
        `M${middle - mouthWide} ${lipAt - smile}Q${middle} ${lipAt + smile * 0.8} ${middle + mouthWide} ${lipAt - smile}`,
        3,
        '#230805',
        0.92,
        0.7,
      )
  return (
    (ears ? ear(-1) + ear(1) : '') +
    solid(
      outline,
      skin,
      1,
      (stubble
        ? wash(
            `M${128 - cheek} 118Q${middle - 20} 130 ${middle} 128Q${middle + 20} 130 ${128 + cheek} 118V166H${128 - cheek}Z`,
            '#1a1210',
            stubble,
            5,
          )
        : '') +
        wash(
          `${circ(middle - spread - 6, 118, 12, 8)}${circ(middle + spread + 6, 118, 12, 8)}`,
          '#c23a1e',
          blush,
          6,
        ) +
        (gaunt
          ? wash(
              `M${128 - cheek} 112Q${128 - cheek + 16} 122 ${middle - 17} 142L${128 - jaw - 4} ${jawAt}ZM${128 + cheek} 112Q${128 + cheek - 16} 122 ${middle + 17} 142L${128 + jaw + 4} ${jawAt}Z`,
              '#1c0806',
              gaunt,
              4,
            )
          : '') +
        beam +
        // 콧날. 빛의 반대쪽이 어둡다
        soft(
          `M${nose + shade * 7} 92Q${nose + shade * (7 + hook)} 106 ${nose + shade * wide} ${long - 4}Q${nose + shade * (wide + 1)} ${long + 3} ${nose + shade * 5} ${long + 3}`,
          4.4,
          '#3b140b',
          0.62,
          1.7,
        ) +
        soft(
          `M${nose - shade * 2} 92Q${nose - shade * (2 - hook * 0.6)} 106 ${nose - shade} ${long - 5}`,
          4.4,
          '#fff0d8',
          0.5,
          1.8,
        ) +
        wash(circ(nose - shade * 2, long - 3, wide * 0.42, 4), '#fff0d8', 0.4, 2) +
        soft(
          `M${nose - wide} ${long - 3}Q${nose - wide - 1} ${long + 4} ${nose - 4} ${long + 3}M${nose + 4} ${long + 3}Q${nose + wide + 1} ${long + 4} ${nose + wide} ${long - 3}`,
          2.7,
          '#2a0c07',
          0.82,
          0.9,
        ) +
        oneEye(-1) +
        oneEye(1) +
        lines +
        mouth +
        soft(
          `M${middle - 8} ${lipAt + 10}Q${middle} ${lipAt + 13} ${middle + 8} ${lipAt + 10}`,
          3,
          '#2a0c07',
          0.4,
          1.6,
        ) +
        marks,
    ) +
    oneBrow(-1) +
    oneBrow(1)
  )
}

export const neck = (skin: SkinId, wide = 24) =>
  solid(
    `M${128 - wide} 136V196H${128 + wide}V136Z`,
    skin,
    1,
    wash(`M${128 - wide} 142Q128 182 ${128 + wide} 142V172H${128 - wide}Z`, '#1c0805', 0.65, 5),
  )
/** 어깨. `wide`는 반폭, `top`은 어깨선의 높이 */
export const shoulders = (wide: number, top = 190) =>
  `M${128 - wide} 296Q${128 - wide + 2} ${top + 16} ${128 - wide * 0.55} ${top}L${128 - 24} ${top - 14}Q128 ${top + 8} ${128 + 24} ${top - 14}L${128 + wide * 0.55} ${top}Q${128 + wide - 2} ${top + 16} ${128 + wide} 296Z`
/** 어깨에 두른 천. 가운데가 처진다 */
export const cape = (wide: number, low: number, id: SkinId, inner = '') =>
  solid(
    `M${128 - wide} ${low}Q${128 - wide * 0.8} 186 96 166Q128 190 160 166Q${128 + wide * 0.8} 186 ${128 + wide} ${low}Q128 ${low + 26} ${128 - wide} ${low}Z`,
    id,
    2,
    fold(
      `M88 180Q${128 - wide * 0.6} 200 ${128 - wide * 0.62} ${low + 12}M112 186Q104 210 106 ${low + 18}M146 186Q154 210 152 ${low + 18}M168 180Q${128 + wide * 0.6} 200 ${128 + wide * 0.62} ${low + 12}`,
      8,
    ) + inner,
  )

/** 털. 점을 시계 방향으로 이은 둘레에 한쪽으로 누운 털끝을 세우고 안을 짧은 결로 채운다 */
export function fur(points: readonly Point[], id: SkinId, long = 7, seed = 1): string {
  let path = `M${points[0][0]} ${points[0][1]}`
  let count = 0
  points.forEach(([x, y], n) => {
    const [nextX, nextY] = points[(n + 1) % points.length]
    const far = Math.hypot(nextX - x, nextY - y)
    const steps = Math.max(1, Math.round(far / 6))
    const [dx, dy] = [(nextX - x) / far, (nextY - y) / far]
    for (let i = 0; i < steps; i++) {
      count += 1
      const reach = long * (0.35 + roll(count, seed) * 0.6)
      const spot = (along: number, out: number) =>
        `${(x + dx * along + dy * out).toFixed(1)} ${(y + dy * along - dx * out).toFixed(1)}`
      const end = ((i + 1) / steps) * far
      const peak = ((i + 1.1) / steps) * far
      path += `Q${spot((i / steps) * far, reach * 0.9)} ${spot(peak, reach)}L${spot(end, 0)}`
    }
  })
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  const [left, top] = [Math.min(...xs), Math.min(...ys)]
  const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - top]
  const [middle, center] = [left + wide / 2, top + high / 2]
  let deep = ''
  let pale = ''
  for (let i = 0; i < (wide * high) / 75; i++) {
    const [x, y] = [left + roll(i, seed + 3) * wide, top + roll(i, seed + 5) * high]
    // 결은 가운데에서 밖으로 눕고 아래로 처진다
    const lean = ((x - middle) / wide) * 9 + (roll(i, seed + 7) - 0.5) * 5
    const fall = 5 + ((y - center) / high) * 5 + roll(i, seed + 9) * 4
    const stroke = `M${x.toFixed(1)} ${y.toFixed(1)}q${(lean * 0.2).toFixed(1)} ${(fall * 0.7).toFixed(1)} ${lean.toFixed(1)} ${fall.toFixed(1)}`
    if (i % 5 < 3) deep += stroke
    else pale += stroke
  }
  return solid(`${path}Z`, id, 1, dark(deep, 2.6, 0.5, 0.7) + lit(pale, 2, 0.5, 0.5))
}
/** 타원을 도는 점. 털의 둘레를 짤 때 쓴다 */
export const ring = (x: number, y: number, rx: number, ry: number, a = 0, b = 360): Point[] =>
  Array.from({ length: 13 }, (_, i) => {
    const angle = ((a + ((b - a) * i) / (b - a === 360 ? 13 : 12)) * Math.PI) / 180
    return [x + rx * Math.cos(angle), y + ry * Math.sin(angle)] as const
  })

/** 땋아 내린 머리. 매듭을 아래로 잇는다 */
export const braid = (from: Point, to: Point, wide: number, id: SkinId, tie: SkinId): string => {
  const far = Math.hypot(to[0] - from[0], to[1] - from[1])
  const count = Math.round(far / (wide * 0.72))
  let out = ''
  for (let i = count - 1; i >= 0; i--) {
    const t = i / (count - 1)
    const [x, y] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
    const half = (wide / 2) * (1 - t * 0.25)
    out += solid(
      `M${x - half} ${y - half * 0.7}Q${x} ${y + half * 0.3} ${x + half} ${y - half * 0.7}Q${x + half * 1.1} ${y + half * 0.7} ${x} ${y + half * 1.2}Q${x - half * 1.1} ${y + half * 0.7} ${x - half} ${y - half * 0.7}Z`,
      id,
      0,
      dark(`M${x} ${y}V${y + half}`, 2, 0.5, 0.8),
    )
  }
  return out + cord(`M${to[0] - wide * 0.32} ${to[1] + 3}H${to[0] + wide * 0.32}`, 6, tie)
}

/** 어깨에 겹친 쇠판. 왼쪽을 그린다. `more`는 맨 위 판의 얼룩이다 */
export const plates = (id: SkinId, rim: SkinId, more = ''): string =>
  [2, 1, 0]
    .map((i) => {
      const [x, y] = [-4 - i * 3, i * 22]
      return (
        solid(
          `M${20 + x} ${222 + y}Q${22 + x} ${186 + y} ${66 + x * 0.5} ${178 + y}Q${92 + x * 0.4} ${182 + y} ${98 + x * 0.6} ${204 + y}Q${58 + x} ${204 + y} ${20 + x} ${222 + y}Z`,
          id,
          1,
          lit(`M${30 + x} ${206 + y}Q${44 + x} ${188 + y} ${72 + x} ${184 + y}`, 4, 0.45, 2) +
            (i === 0 ? more : ''),
        ) + rivets(rim, 3.6, [34 + x, 207 + y], [84 + x * 0.6, 194 + y])
      )
    })
    .join('')
/** 녹 얼룩 */
export const rusty = (...at: readonly (readonly [number, number, number])[]) =>
  at.map(([x, y, r]) => wash(circ(x, y, r, r * 0.7), '#8a3c18', 0.7, 3)).join('')

/** 덩어리를 덮은 사슬 고리 */
export function mail(path: string, [x0, y0, x1, y1]: readonly [number, number, number, number]) {
  let rings = ''
  for (let y = y0, row = 0; y < y1; y += 6, row++) {
    for (let x = x0 + (row % 2) * 4.5; x < x1; x += 9) rings += `M${x} ${y}a4.5 4.5 0 0 0 9 0`
  }
  return solid(
    path,
    'iron',
    2,
    `<path d="${path}" fill="#0b0d11" opacity=".5"/><path d="${rings}" fill="none" stroke="#0a0b0e" stroke-width="3"/><path d="${rings}" fill="none" stroke="#a9b2bf" stroke-width="1.5" transform="translate(-.6 -.9)"/>`,
  )
}

/** 자루가 오른쪽 어깨 뒤로 넘어간 메. `flip`이면 왼쪽이다 */
export const maul = (haft: SkinId, iron: SkinId, flip = false): string => {
  const drawn =
    cord('M252 236L184 66', 13, haft, 1) +
    move(
      solid(
        'M92 104H164L172 112V146L164 154H92L84 146V112Z',
        iron,
        2,
        dark('M88 148H168', 11, 0.5, 5) + lit('M92 111H162', 5, 0.55),
      ) + carve('M104 107V151M152 107V151', 4),
      { x: 56, y: -76, turn: -22, scale: 0.84 },
    )
  return flip ? move(drawn, { flip: true }) : drawn
}
/** 매단 등. 가운데가 (x, y)다 */
export const lantern = (x: number, y: number, s = 1, heat: HeatId = 'ember'): string => {
  const at = (path: string) =>
    path.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, a, b) => `${x + Number(a) * s} ${y + Number(b) * s}`)
  return (
    halo([x, y], 54 * s, heat, 0.9) +
    cord(at('M0,-36L0,-22'), 4 * s, 'darkIron') +
    burn(at('M-15,-14L15,-14L13,18L-13,18Z'), heat) +
    burn(at('M0,-8Q8,6 0,14Q-8,6 0,-8Z'), 'white') +
    cord(at('M-15,-14L-13,18M15,-14L13,18M0,-14L0,18'), 3.2 * s, 'darkIron') +
    form(at('M-8,-26L8,-26L20,-13L-20,-13Z'), 'darkIron', 0) +
    form(at('M-17,17L17,17L14,25L-14,25Z'), 'darkIron', 0)
  )
}
/** 고리에 꿴 열쇠 */
export const keys = (x: number, y: number, s = 1): string => {
  const one = (turn: number, id: SkinId) =>
    move(
      form(`${circ(128, 150, 11)}${circ(128, 150, 5)}`, id, 0) +
        cord('M128 162V198', 7, id) +
        cord('M128 186H139M128 197H141', 6, id),
      { turn, y: -12 },
    )
  return move(
    cord(circ(128, 122, 20), 6, 'iron') + one(24, 'iron') + one(-24, 'darkIron') + one(0, 'brass'),
    { x: x - 128, y: y - 128, scale: s },
  )
}
/** 세워 쥔 주먹 */
export const fist = (x: number, y: number, id: SkinId, s = 1): string =>
  move(
    solid(
      'M108 110Q126 100 146 110Q154 128 146 148Q128 156 108 148Q101 130 108 110Z',
      id,
      1,
      dark('M110 120H148M110 130H150M110 140H148', 2.6, 0.55, 1),
    ),
    { x: x - 128, y: y - 128, scale: s },
  )
/** 수염과 머리의 결. 덩어리와 골을 함께 그린다 */
export const hair = (path: string, id: SkinId, grain: string, depth: 0 | 1 | 2 = 1, more = '') =>
  solid(path, id, depth, fold(grain, 4.5, 0.42) + more)
/** 등 뒤의 어두운 물건. 인물보다 앞서지 않게 누른다 */
export const behind = (body: string, power = 0.7) =>
  `<g style="filter:brightness(${power}) saturate(.8)">${body}</g>`
/** 재질의 색을 그 자리에서 바꾼다 */
export const tinted = (body: string, how: string) => `<g style="filter:${how}">${body}</g>`
/** 머리칼의 색. 결은 darkHair의 것을 그대로 쓴다 */
const DYES = {
  red: 'sepia(1) saturate(2.5) hue-rotate(-22deg) brightness(.7)',
  straw: 'sepia(.8) saturate(1.25) hue-rotate(-4deg) brightness(1.4)',
  black: 'brightness(.66)',
} as const
export const dyed = (body: string, dye: keyof typeof DYES) => tinted(body, DYES[dye])
