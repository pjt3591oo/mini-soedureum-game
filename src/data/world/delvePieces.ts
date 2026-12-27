// 굴 "깊은 거푸집"의 방 조각. 규칙(sim/delve/map.ts)이 시드로 골라 잇고, 그리는 쪽은 이 조각과 뷰의 `run.delve.map`을 읽는다.
//
// 카메라가 남서에서 북동을 보므로 길은 늘 동쪽이나 북쪽으로 나아간다. 방은 돌리지 않는다. 서쪽이나 남쪽 문으로 들어와
// 동쪽이나 북쪽 문으로 나간다. 문은 그 변의 가운데이고 폭은 4 m다. 쓰지 않는 문은 벽 한 장으로 막는다.
import type { Vec2 } from '../../shared/types.ts'
import { moduleAt, type Structure, type StructureKind } from './structures.ts'

export type DelveSide = 'w' | 's' | 'e' | 'n'

export const DELVE_PIECE_IDS = [
  'piece.square',
  'piece.pillars',
  'piece.round',
  'piece.bridgeEast',
  'piece.bridgeNorth',
  'piece.fork',
  'piece.runners',
  'piece.moldYard',
  'piece.crossing',
  'piece.hoists',
  'piece.hall',
  'piece.basin',
] as const
export type DelvePieceId = (typeof DELVE_PIECE_IDS)[number]

/** 방의 바닥. `box`는 반폭, `cut`은 모서리를 45도로 잘라 낸 길이(m)다. 네모면 0이다 */
export interface DelveFloor {
  halfX: number
  halfZ: number
  cut: number
}

export interface DelvePieceDef {
  floor: DelveFloor
  /** 있는 문. 다리는 마주 보는 둘뿐이다 */
  doors: readonly DelveSide[]
  /** 방 안의 것. 가운데가 (0, 0)이고 x는 동쪽, z는 남쪽이다 */
  inside: readonly Structure[]
  /** 끝 방으로만 쓴다 */
  last?: true
}

/** 문과 이음 길의 폭, 이음 길의 길이(m). 이음 길은 방의 가장자리에서 가장자리까지다 */
export const DELVE_DOOR = 4
export const DELVE_HALL = 8

const put = (
  kind: StructureKindOf,
  x: number,
  z: number,
  facing = 0,
  state?: string,
): Structure => ({
  ...moduleAt(kind, { x, z }, facing),
  ...(state && { state }),
})
type StructureKindOf = Extract<
  StructureKind,
  'castPillar' | 'meltRun' | 'crucible' | 'moldRow' | 'chainHoist' | 'meltVat'
>
const box = (halfX: number, halfZ = halfX): DelveFloor => ({ halfX, halfZ, cut: 0 })
/** 벽 모듈(4 m) `side`장의 변과 `slant`장의 빗변으로 된 여덟모 */
const eight = (side: number, slant: number): DelveFloor => {
  const cut = slant * 4 * Math.SQRT1_2
  return { halfX: side * 2 + cut, halfZ: side * 2 + cut, cut }
}
const ALL = ['w', 's', 'e', 'n'] as const
const SOUTH = Math.PI / 2
const four = (kind: StructureKindOf, x: number, z: number): Structure[] => [
  ...[put(kind, -x, -z), put(kind, x, -z), put(kind, -x, z), put(kind, x, z)],
]

export const DELVE_PIECES: Readonly<Record<DelvePieceId, DelvePieceDef>> = {
  /** 네모 방 */
  'piece.square': {
    floor: box(14),
    doors: ALL,
    inside: [put('castPillar', -9, -9), put('castPillar', 9, 9), put('crucible', 10, -10)],
  },
  /** 기둥 방 */
  'piece.pillars': {
    floor: box(14),
    doors: ALL,
    inside: [...four('castPillar', 5, 5), ...four('castPillar', 11, 11)],
  },
  /** 둥근 마당. 가운데에 쇳물 웅덩이 */
  'piece.round': { floor: eight(5, 3), doors: ALL, inside: [put('meltVat', 0, 0)] },
  /** 다리 */
  'piece.bridgeEast': { floor: box(18, 6), doors: ['w', 'e'], inside: [] },
  'piece.bridgeNorth': { floor: box(6, 18), doors: ['s', 'n'], inside: [] },
  /** 갈림길. 거푸집 줄이 방을 두 길로 가른다 */
  'piece.fork': {
    floor: box(18, 14),
    doors: ALL,
    inside: [-6, -3, 3, 6].flatMap((x) => [put('moldRow', x, -5), put('moldRow', x, 5)]),
  },
  /** 쇳물 도랑의 방. 도랑은 밟고 지난다 */
  'piece.runners': {
    floor: box(14, 18),
    doors: ALL,
    inside: [
      ...[-12, -8, -4, 0, 4, 8, 12].flatMap((x) => [
        put('meltRun', x, -9, 0),
        put('meltRun', x, 9, 0),
      ]),
      ...[put('crucible', -10, -13), put('crucible', 10, 13)],
    ],
  },
  /** 거푸집 마당 */
  'piece.moldYard': {
    floor: box(18),
    doors: ALL,
    inside: [-10, 10].flatMap((x) =>
      [-11, -5.5, 5.5, 11].map((z) => put('moldRow', x, z, z < 0 ? 0 : 0)),
    ),
  },
  /** 네거리 */
  'piece.crossing': {
    floor: box(14),
    doors: ALL,
    inside: [
      ...four('crucible', 9, 9),
      ...[put('meltRun', -6, 0), put('meltRun', 6, 0)],
      ...[put('meltRun', 0, -6, SOUTH), put('meltRun', 0, 6, SOUTH)],
    ],
  },
  /** 사슬 들보의 방 */
  'piece.hoists': {
    floor: box(18, 14),
    doors: ALL,
    inside: [
      ...[put('chainHoist', -9, -7), put('chainHoist', 9, -7), put('chainHoist', 0, 7)],
      ...[put('moldRow', -12, 9), put('moldRow', 12, 9)],
    ],
  },
  /** 끝 방: 너른 네모. 굴림바퀴와 정예 떼 */
  'piece.hall': { floor: box(18), doors: ['w', 's'], inside: [], last: true },
  /** 끝 방: 너른 여덟모. 모루등 */
  'piece.basin': { floor: eight(5, 4), doors: ['w', 's'], inside: [], last: true },
}

// ── 이은 굴. 월드 좌표다 ──

export interface DelveRoom extends Vec2 {
  piece: DelvePieceId
  floor: DelveFloor
  /** 들어온 쪽과 나가는 쪽. 끝 방에는 나가는 문이 없다 */
  enter: 'w' | 's'
  leave: 'e' | 'n' | null
}
/** 이음 길의 바닥. 네모다 */
export interface DelvePassage extends Vec2 {
  axis: 'x' | 'z'
  halfX: number
  halfZ: number
}
/** 방에서 나가는 문. `rooms[i]`를 치우면 `doors[i]`가 열린다 */
export interface DelveDoorDef extends Vec2 {
  id: string
  /** 문짝의 폭이 뻗는 방향 */
  facing: number
}

/** 한 판의 굴. 들어갈 때 정해지고 판 동안 같은 객체다 */
export interface DelveMap {
  /** 판마다 다르다. 이것이 바뀌면 다시 짓는다 */
  id: number
  /** 바닥이 모두 드는 네모 */
  area: { x: number; z: number; halfX: number; halfZ: number }
  /** 들어서는 자리(첫 방의 문 안쪽)와 보는 쪽 */
  start: Vec2 & { facing: number }
  rooms: readonly DelveRoom[]
  passages: readonly DelvePassage[]
  doors: readonly DelveDoorDef[]
  /** 벽, 기둥, 문틀, 문짝(`castShutter`, `key`가 문의 id)까지 모두. 바닥의 높이는 0이다. 막는 자리도 여기서 나온다 */
  structures: readonly Structure[]
}
