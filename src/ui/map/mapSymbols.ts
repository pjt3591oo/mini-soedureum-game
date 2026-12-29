// 지도의 기호(04의 14.5절). 모두 직접 그린 단색 선이다. 가운데가 (0, 0)이고 크기 1이 한 변이다.
import { isDeepBoss } from '../../data/bosses.ts'
import { type NpcService, serviceOf } from '../../data/village.ts'
import { isDeepHere } from '../../data/world/stages/here.ts'
import { perStage } from '../../data/world/stages/index.ts'
import type { PoiDef, PoiKind } from '../../data/world/worldDef.ts'
import type { MapMarkKind } from '../../shared/growthIds.ts'
import type { NpcId, PoiId } from '../../shared/ids.ts'
import type { StageId } from '../../shared/stages.ts'

type Point = readonly [x: number, y: number]
interface Shape {
  /** 닫힌 윤곽. 끝낸 곳이면 채운다 */
  outline: readonly Point[]
  /** 채워도 그대로 남는 선 */
  lines?: readonly (readonly Point[])[]
  /** 윤곽 안의 홈. 채웠으면 바탕색으로 긋는다 */
  grooves?: readonly (readonly Point[])[]
  open?: true
}

const around = (count: number, radius: number, turn = 0): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = turn + (2 * Math.PI * i) / count
    return [radius * Math.cos(angle), radius * Math.sin(angle)]
  })

const BELL: Shape = {
  outline: [
    ...([
      [-0.13, -0.44],
      [0.13, -0.44],
      [0.27, -0.2],
      [0.31, 0.12],
      [0.44, 0.3],
    ] as const),
    ...([
      [-0.44, 0.3],
      [-0.31, 0.12],
      [-0.27, -0.2],
    ] as const),
  ],
  lines: [
    [
      [-0.1, 0.44],
      [0.1, 0.44],
    ],
  ],
}
const POIS: Readonly<Record<PoiKind, Shape>> = {
  sideBell: BELL,
  greatBell: BELL,
  // 겹친 세모 둘
  camp: {
    outline: [
      [-0.46, 0.36],
      [-0.14, -0.38],
      [0.18, 0.36],
    ],
    lines: [
      [
        [0.02, -0.02],
        [0.18, -0.3],
        [0.46, 0.36],
        [0.18, 0.36],
      ],
    ],
  },
  // 한쪽이 뾰족한 모루
  anvilAltar: {
    outline: [
      ...([
        [-0.46, -0.28],
        [0.4, -0.28],
        [0.4, -0.06],
        [0.14, 0.02],
        [0.14, 0.18],
      ] as const),
      ...([
        [0.34, 0.36],
        [-0.34, 0.36],
        [-0.14, 0.18],
        [-0.14, 0.02],
      ] as const),
    ],
  },
  quenchVat: {
    outline: around(8, 0.42, Math.PI / 8),
    grooves: [
      [
        [-0.24, 0.02],
        [-0.08, -0.08],
        [0.08, 0.06],
        [0.24, -0.04],
      ],
    ],
  },
  // 아래가 열린 네모
  moldPit: {
    outline: [
      [-0.36, 0.4],
      [-0.36, -0.34],
      [0.36, -0.34],
      [0.36, 0.4],
    ],
    open: true,
    grooves: [
      [
        [-0.14, 0.4],
        [-0.14, -0.06],
        [0.14, -0.06],
        [0.14, 0.4],
      ],
    ],
  },
  // 가로 홈이 있는 첨두 판
  inscription: {
    outline: [
      [-0.28, 0.42],
      [-0.28, -0.16],
      [0, -0.46],
      [0.28, -0.16],
      [0.28, 0.42],
    ],
    grooves: [
      [
        [-0.14, -0.02],
        [0.14, -0.02],
      ],
      [
        [-0.14, 0.18],
        [0.14, 0.18],
      ],
    ],
  },
  // 쐐기를 품은 원
  foremanYard: {
    outline: around(20, 0.44),
    grooves: [
      [
        [-0.17, -0.24],
        [0.17, -0.24],
        [0, 0.3],
        [-0.17, -0.24],
      ],
    ],
  },
}

const CHEST_OPEN: Shape = {
  outline: [
    [-0.34, 0],
    [0.34, 0],
    [0.34, 0.38],
    [-0.34, 0.38],
  ],
  lines: [
    [
      [-0.34, 0],
      [-0.22, -0.34],
      [0.44, -0.34],
      [0.34, 0],
    ],
  ],
}

const MARKS: Readonly<Record<MapMarkKind, Shape>> = {
  cross: {
    outline: [
      ...([
        [-0.4, -0.24],
        [-0.24, -0.4],
        [0, -0.16],
        [0.24, -0.4],
        [0.4, -0.24],
        [0.16, 0],
      ] as const),
      ...([
        [0.4, 0.24],
        [0.24, 0.4],
        [0, 0.16],
        [-0.24, 0.4],
        [-0.4, 0.24],
        [-0.16, 0],
      ] as const),
    ],
  },
  ring: { outline: around(20, 0.4), grooves: [around(20, 0.18).concat([[0.18, 0]])] },
  square: {
    outline: [
      [-0.34, -0.34],
      [0.34, -0.34],
      [0.34, 0.34],
      [-0.34, 0.34],
    ],
  },
  wedge: {
    outline: [
      [-0.32, -0.42],
      [0.32, -0.42],
      [0.08, 0.44],
      [-0.08, 0.44],
    ],
  },
  star: {
    outline: around(8, 1).map(([x, y], i) => {
      const reach = i % 2 === 0 ? 0.48 : 0.18
      return [x * reach, y * reach]
    }),
  },
  flag: {
    outline: [
      [-0.24, -0.44],
      [0.4, -0.22],
      [-0.24, 0.02],
    ],
    lines: [
      [
        [-0.24, -0.44],
        [-0.24, 0.46],
      ],
    ],
  },
}

/** 마을 사람. 맡은 일마다 손에 든 것이다. 어느 마을에서나 같다 */
const FOLK: Readonly<Record<NpcService | 'guide', Shape>> = {
  // 등
  guide: {
    outline: [
      [-0.26, -0.18],
      [0.26, -0.18],
      [0.34, 0.42],
      [-0.34, 0.42],
    ],
    lines: [
      [
        [-0.16, -0.18],
        [0, -0.46],
        [0.16, -0.18],
      ],
    ],
    grooves: [
      [
        [0, 0],
        [0, 0.26],
      ],
    ],
  },
  // 끝이 굽은 지팡이
  talk: {
    outline: [
      ...([
        [-0.1, 0.46],
        [-0.1, -0.2],
        [-0.02, -0.44],
        [0.24, -0.44],
        [0.38, -0.2],
      ] as const),
      ...([
        [0.22, -0.06],
        [0.16, -0.24],
        [0.08, -0.2],
        [0.08, 0.46],
      ] as const),
    ],
  },
  // 세운 메
  smith: {
    outline: [
      ...([
        [-0.42, -0.4],
        [0.34, -0.4],
        [0.44, -0.2],
        [0.34, 0],
        [0.09, 0],
      ] as const),
      ...([
        [0.09, 0.46],
        [-0.09, 0.46],
        [-0.09, 0],
        [-0.42, 0],
      ] as const),
    ],
  },
  // 뚜껑을 맨 단지
  grocer: {
    outline: [
      ...([
        [-0.24, -0.4],
        [0.24, -0.4],
        [0.18, -0.2],
        [0.4, 0.08],
      ] as const),
      ...([
        [0.26, 0.44],
        [-0.26, 0.44],
        [-0.4, 0.08],
        [-0.18, -0.2],
      ] as const),
    ],
    grooves: [
      [
        [-0.18, -0.2],
        [0.18, -0.2],
      ],
    ],
  },
  // 귀를 묶은 보따리
  peddler: {
    outline: [
      ...([
        [0, -0.18],
        [0.3, -0.46],
        [0.22, -0.12],
        [0.44, 0.16],
      ] as const),
      ...([
        [0.28, 0.44],
        [-0.28, 0.44],
        [-0.44, 0.16],
        [-0.22, -0.12],
        [-0.3, -0.46],
      ] as const),
    ],
  },
  // 열쇠
  keeper: {
    outline: around(10, 0.22).map(([x, y]) => [x, y - 0.24]),
    lines: [
      [
        [0, -0.02],
        [0, 0.46],
        [0.22, 0.46],
      ],
      [
        [0, 0.24],
        [0.2, 0.24],
      ],
    ],
  },
}
const folkShape = (id: NpcId): Shape => FOLK[id === 'npc.guide' ? 'guide' : serviceOf(id)]

export const GROUND_INK = '#060605'
const WARM_INK = '#b59b6c'
const TEXT_INK = '#ebe2cf'

interface DrawOptions {
  size: number
  filled: boolean
  ink: string
  /** 선 굵기(px) */
  weight?: number
}

const trace = (ink: CanvasRenderingContext2D, points: readonly Point[], size: number) => {
  points.forEach(([x, y], i) => {
    if (i === 0) ink.moveTo(x * size, y * size)
    else ink.lineTo(x * size, y * size)
  })
}

/** 어느 바탕에서도 읽히게 남흑을 두른 뒤 그린다 */
function drawShape(
  ink: CanvasRenderingContext2D,
  { outline, lines = [], grooves = [], open }: Shape,
  x: number,
  y: number,
  { size, filled, ink: color, weight = 1.6 }: DrawOptions,
): void {
  ink.save()
  ink.translate(x, y)
  ink.lineJoin = 'round'
  ink.lineCap = 'round'
  ink.beginPath()
  trace(ink, outline, size)
  if (!open || filled) ink.closePath()
  for (const each of lines) trace(ink, each, size)
  ink.strokeStyle = GROUND_INK
  ink.lineWidth = weight + 3
  ink.stroke()
  ink.beginPath()
  trace(ink, outline, size)
  if (!open || filled) ink.closePath()
  ink.fillStyle = filled ? color : GROUND_INK
  ink.fill()
  for (const each of lines) trace(ink, each, size)
  ink.strokeStyle = color
  ink.lineWidth = weight
  ink.stroke()
  if (grooves.length > 0) {
    ink.beginPath()
    for (const each of grooves) trace(ink, each, size)
    ink.strokeStyle = filled ? GROUND_INK : color
    ink.stroke()
  }
  ink.restore()
}

export interface PoiLook {
  kind: PoiKind
  done: boolean
  /** 울린 곁종. 바깥 고리를 두른다 */
  rung: boolean
  /** 상자를 연 야영지나 굴 */
  opened: boolean
}

export function drawPoi(
  ink: CanvasRenderingContext2D,
  { kind, done, rung, opened }: PoiLook,
  x: number,
  y: number,
  size: number,
): void {
  const color = rung ? WARM_INK : done ? '#6f9e92' : '#6f9e92'
  const full = kind === 'greatBell' ? size * 1.6 : size
  if (rung) {
    ink.beginPath()
    ink.arc(x, y, full * 0.72, 0, 2 * Math.PI)
    ink.strokeStyle = WARM_INK
    ink.lineWidth = Math.max(size / 14, 1)
    ink.stroke()
  }
  const weight = Math.max(size / 12, 1.1)
  drawShape(ink, POIS[kind], x, y, { size: full, filled: done || rung, ink: color, weight })
  if (opened) {
    const small = size * 0.55
    drawShape(ink, CHEST_OPEN, x + size * 0.55, y + size * 0.45, {
      ...{ size: small, filled: false, ink: color, weight: 1 },
    })
  }
}

export const drawMark = (
  ink: CanvasRenderingContext2D,
  kind: MapMarkKind,
  x: number,
  y: number,
  size: number,
): void => drawShape(ink, MARKS[kind], x, y, { size, filled: true, ink: TEXT_INK, weight: 1 })

/** 굴의 입구. 아치 안으로 계단이 내려간다. 열려 있으면 채운다 */
const GATE: Shape = {
  outline: [
    [-0.42, 0.42],
    [-0.42, -0.1],
    [-0.27, -0.38],
    [0, -0.48],
    [0.27, -0.38],
    [0.42, -0.1],
    [0.42, 0.42],
  ],
  grooves: [
    [
      [-0.2, 0.42],
      [-0.2, 0.2],
      [0, 0.2],
      [0, -0.02],
      [0.2, -0.02],
    ],
  ],
}
const GATE_INK = '#c8743a'
export const drawGate = (
  ink: CanvasRenderingContext2D,
  open: boolean,
  x: number,
  y: number,
  size: number,
): void =>
  drawShape(ink, GATE, x, y, {
    size,
    filled: open,
    ink: GATE_INK,
    weight: Math.max(size / 12, 1.1),
  })

/** 맡은 일. 현상범은 눈이 뚫린 가면, 의뢰는 못 박은 종이, 부탁은 말풍선이다 */
const QUESTS: Readonly<Record<'bounty' | 'quest' | 'favor', Shape>> = {
  bounty: {
    outline: [
      [-0.42, -0.36],
      [0, -0.46],
      [0.42, -0.36],
      [0.36, 0.14],
      [0, 0.48],
      [-0.36, 0.14],
    ],
    grooves: [
      [
        [-0.26, -0.12],
        [-0.08, -0.02],
      ],
      [
        [0.26, -0.12],
        [0.08, -0.02],
      ],
    ],
  },
  quest: {
    outline: [
      [-0.34, -0.42],
      [0.34, -0.42],
      [0.34, 0.24],
      [0.14, 0.44],
      [-0.34, 0.44],
    ],
    grooves: [
      [
        [-0.16, -0.16],
        [0.16, -0.16],
      ],
      [
        [-0.16, 0.08],
        [0.08, 0.08],
      ],
    ],
  },
  favor: {
    outline: [
      [-0.44, -0.4],
      [0.44, -0.4],
      [0.44, 0.16],
      [0.02, 0.16],
      [-0.2, 0.44],
      [-0.2, 0.16],
      [-0.44, 0.16],
    ],
  },
}
const QUEST_INK = { bounty: '#c8743a', quest: '#cdb78a', favor: '#a5c4b6' } as const
/** `radius`(px)가 있으면 그 둘레를 점선으로 두른다 */
export function drawQuest(
  ink: CanvasRenderingContext2D,
  kind: 'bounty' | 'quest' | 'favor',
  x: number,
  y: number,
  size: number,
  radius = 0,
): void {
  const color = QUEST_INK[kind]
  if (radius > size * 0.6) {
    ink.save()
    ink.beginPath()
    ink.arc(x, y, radius, 0, 2 * Math.PI)
    ink.fillStyle = 'rgb(255 122 92 / 14%)'
    ink.fill()
    ink.setLineDash([5, 4])
    ink.strokeStyle = color
    ink.lineWidth = 1.5
    ink.stroke()
    ink.restore()
  }
  drawShape(ink, QUESTS[kind], x, y, { size, filled: true, ink: color, weight: 1.2 })
}

/** 마을 사람. 종과 갈리게 늘 채우고 밝은 황동색이다 */
const FOLK_INK = '#cdb78a'
export const drawFolk = (
  ink: CanvasRenderingContext2D,
  id: NpcId,
  x: number,
  y: number,
  size: number,
): void =>
  drawShape(ink, folkShape(id), x, y, {
    ...{ size, filled: true, ink: FOLK_INK, weight: serviceOf(id) === 'keeper' ? size / 7 : 1 },
  })

/** 지금 할 일. 속이 빈 마름모에 점. 길 위에서도 눈에 띄게 달빛색이다 */
export function drawGoal(ink: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const shape: Shape = { outline: around(4, 0.5) }
  drawShape(ink, shape, x, y, { size, filled: false, ink: '#c3cad0', weight: 2 })
  drawShape(ink, shape, x, y, { size: size * 0.36, filled: true, ink: '#c3cad0', weight: 1 })
}

/** 나, 또는 화면 밖의 할 일이 있는 쪽. 뾰족한 쪽이 `angle`(0이 위, 시계 방향)이다 */
export function drawArrow(
  ink: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  color = TEXT_INK,
): void {
  ink.save()
  ink.translate(x, y)
  ink.rotate(angle)
  ink.beginPath()
  ink.moveTo(0, -size * 0.6)
  ink.lineTo(size * 0.42, size * 0.45)
  ink.lineTo(0, size * 0.22)
  ink.lineTo(-size * 0.42, size * 0.45)
  ink.closePath()
  ink.lineJoin = 'round'
  ink.strokeStyle = GROUND_INK
  ink.lineWidth = 4
  ink.stroke()
  ink.fillStyle = color
  ink.fill()
  ink.restore()
}

/** 내가 보는 쪽의 부채꼴. 화살표 아래에 깔아 어디를 보는지 멀리서도 읽힌다 */
export function drawSight(
  ink: CanvasRenderingContext2D,
  x: number,
  y: number,
  far: number,
  angle: number,
): void {
  ink.save()
  ink.translate(x, y)
  ink.rotate(angle - Math.PI / 2)
  const light = ink.createRadialGradient(0, 0, 4, 0, 0, far)
  light.addColorStop(0, 'rgb(235 226 207 / 30%)')
  light.addColorStop(1, 'rgb(235 226 207 / 0%)')
  ink.fillStyle = light
  ink.beginPath()
  ink.moveTo(0, 0)
  ink.arc(0, 0, far, -0.55, 0.55)
  ink.closePath()
  ink.fill()
  ink.restore()
}

const toPath = (points: readonly Point[], closed: boolean) =>
  `${points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${(x * 40 + 24).toFixed(1)} ${(y * 40 + 24).toFixed(1)}`).join(' ')}${closed ? ' Z' : ''}`

/** 같은 기호를 단추와 범례에 쓴다. 48칸의 SVG 길이다 */
export type SymbolId = PoiKind | MapMarkKind | NpcId | 'delve' | 'bounty' | 'quest' | 'favor'
export function symbolPaths(id: SymbolId): {
  outline: string
  lines: string
  grooves: string
} {
  const shape =
    id === 'delve'
      ? GATE
      : id in QUESTS
        ? QUESTS[id as keyof typeof QUESTS]
        : id.startsWith('npc.')
          ? folkShape(id as NpcId)
          : id in POIS
            ? POIS[id as PoiKind]
            : MARKS[id as MapMarkKind]
  return {
    outline: toPath(shape.outline, !shape.open),
    lines: (shape.lines ?? []).map((each) => toPath(each, false)).join(' '),
    grooves: (shape.grooves ?? []).map((each) => toPath(each, false)).join(' '),
  }
}

/** 지금 스테이지의 지도에 찍힐 수 있는 지점. 되울림의 새 보스의 터는 이야기의 셈에 들지 않아 따로 적혀 있다 */
export const mapPois = perStage(({ layout }): readonly PoiDef[] => [
  ...layout.pois,
  ...(layout.deepYards ?? []),
])
/** 되울림의 새 보스가 서기 시작하는 단계. 규칙은 sim의 foreman.ts와 같다 */
export const DEEP_FROM_TIER = 2
interface OnMap {
  found: readonly PoiId[]
  echo?: { tier: number } | null
}
/** 지도에 찍을 지점. 찾은 것과, 새 보스가 서는 단계라면 그 터다. 이야기에서 만나는 끝 보스의 터는 찾으면 늘 남는다 */
export const isOnMap = (
  { id, boss }: Pick<PoiDef, 'id' | 'boss'>,
  { found, echo }: OnMap,
): boolean => {
  if (boss && isDeepBoss(boss) && (echo?.tier ?? 0) >= DEEP_FROM_TIER) return true
  return !isDeepHere(boss) && found.includes(id)
}

/** 굴이 열렸는가. 못골을 지나면 어느 스테이지의 굴이나 열린다. 규칙은 sim의 delve/offer.ts와 같다 */
export const isDelveOpen = ({
  stage,
  echo,
}: {
  stage?: { cleared: readonly StageId[] }
  echo?: object | null
}): boolean => Boolean(echo) || (stage?.cleared.includes('stage.pond') ?? false)

/** 떨어진 장비. 이름쇠는 마름모, 벌은 네 토막 고리, 담금강은 점이다 */
export function drawDrop(
  ink: CanvasRenderingContext2D,
  look: 'named' | 'set' | 'quenchSteel',
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  if (look === 'named') {
    drawShape(ink, { outline: around(4, 0.5) }, x, y, { size, filled: true, ink: color, weight: 1 })
    return
  }
  ink.save()
  ink.lineCap = 'butt'
  if (look === 'quenchSteel') {
    ink.beginPath()
    ink.arc(x, y, size / 2, 0, 2 * Math.PI)
    ink.fillStyle = color
    ink.strokeStyle = GROUND_INK
    ink.lineWidth = 2
    ink.stroke()
    ink.fill()
  } else {
    for (const [style, width] of [
      [GROUND_INK, 6],
      [color, 3],
    ] as const) {
      ink.strokeStyle = style
      ink.lineWidth = width
      for (let i = 0; i < 4; i++) {
        const from = (i * Math.PI) / 2 + 0.2
        ink.beginPath()
        ink.arc(x, y, size * 0.4, from, from + Math.PI / 2 - 0.4)
        ink.stroke()
      }
    }
  }
  ink.restore()
}
