// 선택 자리의 땅(02의 2.4·8.1절): 바깥 둘레길의 고개 둘, 비문 넷으로 가는 오솔길, 거푸집 굴 넷.
// 지역마다의 지형이 이것을 함께 읽어 경계에서 어긋나지 않는다. 높이는 지역이 정하고 여기에는 모양만 있다.
import { clamp } from '../../shared/math.ts'
import type { Vec2 } from '../../shared/types.ts'
import { chain, depthIn, disc, FAR, type Strip, strip } from './landStrips.ts'

// ── 고개 ──

/** 숲에서 능선으로 넘는 서쪽 고개와 제단의 자리. 파도가 끊기는 24 m 안이 모두 걷는 땅이다 */
export const WEST_PASS: readonly Strip[] = [
  ...chain(9, [188, 290], [212, 252], [262, 212], [330, 214], [404, 196]),
  disc(228, 228, 26),
]
/** 능선에서 벌로 넘는 동쪽 고개 */
export const EAST_PASS: readonly Strip[] = [
  ...chain(9, [730, 240], [770, 256], [804, 300], [816, 340]),
  disc(784, 238, 26),
]

/**
 * 능선의 단에서 이웃한 지역의 바닥까지 고개가 내려앉는 정도(0~1). 제단의 터는 모두 1이라 평평하다.
 * 고개에서 떨어진 땅은 0이라 앞서 만든 단이 그대로다
 */
export function passFall(x: number, z: number): number {
  const west = clamp((345 - x) / 85, 0, 1) * clamp((z - 182) / 8, 0, 1)
  const east = clamp((x - 740) / 18, 0, 1) * clamp((z - 186) / 10, 0, 1)
  return Math.max(west, east)
}

// ── 비문으로 가는 오솔길 ──

/** 숯막 비문. 굴 앞의 등성이와 갈라져 서쪽으로 든다 */
export const LEDGER_WAY: readonly Strip[] = [
  ...chain(5, [184, 304], [150, 316], [118, 310]),
  disc(118, 310, 10),
]
/** 검수장 비문. 바가지 야영지의 남쪽으로 뻗은 둑길이다 */
export const INSPECT_WAY: readonly Strip[] = [
  ...chain(5, [794, 604], [768, 654], [752, 704]),
  disc(752, 704, 10),
]
/** 풀무지기 비문. 바깥 둘레길에서 남쪽으로 내민 턱이다 */
export const WATCH_WAY: readonly Strip[] = [strip([612, 262], [628, 296], 5), disc(628, 296, 10)]

// ── 거푸집 굴 ──

export interface PitShape {
  center: Vec2
  /** 들어가는 차례대로 놓인 칸의 가운데. 끝 칸에 시렁과 상자가 있다 */
  rooms: readonly Vec2[]
  /** 이웃한 칸 사이의 통로 가운데와 그 자리의 각도(라디안) */
  necks: readonly (Vec2 & { angle: number })[]
  ground: readonly Strip[]
}

/** 칸의 반경과 통로 폭의 절반(m). 벽의 밑이 먹어 들어 걷는 폭은 02의 8.1절의 14 m와 5 m쯤이다 */
export const PIT_ROOM = 7
/** 벽의 밑이 칸 하나만큼 먹어 드는 몫(m) */
const PIT_FOOT = 0.7
const PIT_NECK = 2.9
/** 굴 하나가 차지하는 반경(m) */
export const PIT_RADIUS = 24

/** 칸이 가운데의 흙벽을 끼고 고리처럼 돈다. `first`도에서 시작해 `step`도씩 돌고, 입구는 첫 칸에 닿는다 */
function pit(
  center: Vec2,
  ring: number,
  [first, step, count]: readonly [first: number, step: number, count: number],
  mouth: readonly Strip[],
): PitShape {
  const spot = (degrees: number) => {
    const angle = (degrees * Math.PI) / 180
    return { x: center.x + ring * Math.cos(angle), z: center.z + ring * Math.sin(angle), angle }
  }
  const rooms = Array.from({ length: count }, (_, i) => spot(first + step * i))
  const necks = rooms.slice(1).map((_, i) => spot(first + step * (i + 0.5)))
  // 통로는 고리를 따라 휜다. 곧게 이으면 가운데의 벽이 얇아진다
  const bends = rooms
    .slice(1)
    .flatMap((_, i) =>
      [0, 1, 2, 3].map((n) => [n / 4, (n + 1) / 4].map((t) => first + step * (i + t))),
    )
    .map(([a, b]) => strip([spot(a).x, spot(a).z], [spot(b).x, spot(b).z], PIT_NECK))
  const halls = rooms.map(({ x, z }) => disc(x, z, PIT_ROOM + PIT_FOOT))
  return {
    center,
    rooms: rooms.map(({ x, z }) => ({ x, z })),
    necks,
    ground: [...halls, ...bends, ...mouth],
  }
}

export const PITS = {
  /** 둘레길 굴 */
  nearPit: pit({ x: 366, z: 596 }, 15, [-29, 120, 3], [strip([404, 575], [382, 587], PIT_NECK)]),
  /** 재 덮인 굴 */
  charPit: pit({ x: 108, z: 220 }, 16, [45, 88, 4], [strip([150, 258], [122, 233], PIT_NECK)]),
  /** 찌끼 굴 */
  slagPit: pit({ x: 884, z: 818 }, 16, [-90, -88, 4], [strip([884, 768], [884, 800], PIT_NECK)]),
  /** 얼음 굴 */
  ridgePit: pit({ x: 340, z: 76 }, 17, [90, 70, 5], [strip([340, 126], [340, 95], PIT_NECK)]),
} as const satisfies Record<string, PitShape>
export type PitName = keyof typeof PITS

const ALL_PITS: readonly PitShape[] = Object.values(PITS)
/** 이 밖은 굴이 땅의 높이에 끼어들지 않는다(m) */
const PIT_REACH = 34

const awayFrom = ({ center }: PitShape, x: number, z: number) =>
  Math.hypot(x - center.x, z - center.z)
const near = (x: number, z: number): PitShape | null =>
  ALL_PITS.find((each) => awayFrom(each, x, z) < 60) ?? null

/** 굴의 칸, 통로, 입구까지. 가장자리를 흔들지 않는다 */
export function pitLand(x: number, z: number, least = -FAR): number {
  const here = near(x, z)
  return here ? depthIn(x, z, here.ground, least) : least
}

/** 굴의 벽이 땅을 대신하는 정도(0~1) */
export function pitShare(x: number, z: number): number {
  const here = near(x, z)
  return here ? clamp((PIT_REACH - awayFrom(here, x, z)) / 7, 0, 1) : 0
}

/** 바닥이 비탈 입구를 지나 가라앉은 정도(0~1) */
export function pitSink(x: number, z: number): number {
  const here = near(x, z)
  return here ? clamp((33 - awayFrom(here, x, z)) / 8, 0, 1) : 0
}

/** 구덩이 벽의 높이. 2.5 m이고 화면 아래쪽은 1.2 m라 안에 선 사람을 가리지 않는다 */
export const pitWall = (away: number, lean: number): number =>
  Math.min(away * 1.8, 2.5 - 1.3 * clamp(lean, 0, 1))

/** 고개의 걷는 땅까지 */
export const passLand = (x: number, z: number): number =>
  Math.max(depthIn(x, z, WEST_PASS), depthIn(x, z, EAST_PASS))
