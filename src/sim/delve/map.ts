// 굴을 잇는다. 시드와 끝 방의 종류만으로 정해지는 순수한 함수다. 길은 동쪽이나 북쪽으로만 나아가 방이 겹치지 않는다.

import { DELVE } from '../../data/delve.ts'
import {
  DELVE_DOOR,
  DELVE_HALL,
  DELVE_PIECE_IDS,
  DELVE_PIECES,
  type DelveDoorDef,
  type DelveFloor,
  type DelveMap,
  type DelvePassage,
  type DelvePieceId,
  type DelveRoom,
} from '../../data/world/delvePieces.ts'
import { moduleAt, type Structure } from '../../data/world/structures.ts'
import type { DelveEnd } from '../../shared/delve.ts'
import { hash } from '../../shared/hash.ts'
import { createRng, nextInt, type RngState } from '../../shared/rng.ts'

/** 월드의 가운데. 굴의 네모가 여기에 놓인다 */
const CENTER = 512
/** 벽 모듈의 길이와, 벽과 난간벽의 반두께 */
const MODULE = 4
const WALL = 0.4
const CURB = 0.35
const LOOKS = ['panel', 'brick', 'mold', 'pipe'] as const

/** 끝 방으로 드는 문의 id. 싸우는 동안 뒤에서 닫힌다 */
export const LAST_DOOR = 'delve.door.last'
/** 들어온 입구. 늘 닫혀 있다 */
export const FRONT_DOOR = 'delve.door.front'
export const doorId = (room: number): string => `delve.door.${room}`

const last = (end: DelveEnd): DelvePieceId =>
  end === 'boss.anvilBack' ? 'piece.basin' : 'piece.hall'

/** 방마다의 조각과 그 방에서 나가는 쪽 */
function pickRooms(rng: RngState, end: DelveEnd, fixed?: number) {
  const [least, most] = DELVE.rooms
  const count = fixed ?? least + nextInt(rng, most - least + 1)
  const first = nextInt(rng, 2) === 0 ? 'e' : 'n'
  const ways: ('e' | 'n')[] = []
  for (let i = 0; i < count; i++) {
    const [a, b] = [ways[i - 1], ways[i - 2]]
    const next = nextInt(rng, 2) === 0 ? 'e' : 'n'
    // 같은 쪽으로 세 번 잇달아 가지 않는다
    ways.push(a && a === b ? (a === 'e' ? 'n' : 'e') : next)
  }
  const pieces: DelvePieceId[] = []
  for (let i = 0; i < count; i++) {
    const from = i === 0 ? first : ways[i - 1]
    const fits = DELVE_PIECE_IDS.filter((id) => {
      const { doors, last: ends } = DELVE_PIECES[id]
      if (ends || pieces.includes(id)) return false
      // 첫 방은 너르다. 다리로 시작하지 않는다
      if (doors.length < 4) return i > 0 && from === ways[i] && doors.includes(ways[i])
      return true
    })
    pieces.push(fits[nextInt(rng, fits.length)])
  }
  return { first, ways, pieces: [...pieces, last(end)] }
}

const opposite: Readonly<Record<string, 'w' | 's'>> = { e: 'w', n: 's' }

/** `fixed`는 끝 방 앞의 방 수다. 없으면 시드가 정한다 */
export function buildDelveMap(seed: number, end: DelveEnd, fixed?: number): DelveMap {
  const rng = createRng(hash(seed, 'delve.map'))
  const { first, ways, pieces } = pickRooms(rng, end, fixed)
  const rooms: DelveRoom[] = []
  const passages: DelvePassage[] = []
  let x = 0
  let z = 0
  pieces.forEach((piece, i) => {
    const { floor } = DELVE_PIECES[piece]
    if (i > 0) {
      const { floor: before } = DELVE_PIECES[pieces[i - 1]]
      const half = { halfX: DELVE_HALL / 2, halfZ: DELVE_DOOR / 2 }
      if (ways[i - 1] === 'e') {
        passages.push({ x: x + before.halfX + DELVE_HALL / 2, z, axis: 'x', ...half })
        x += before.halfX + DELVE_HALL + floor.halfX
      } else {
        const across = { halfX: half.halfZ, halfZ: half.halfX }
        passages.push({ x, z: z - before.halfZ - DELVE_HALL / 2, axis: 'z', ...across })
        z -= before.halfZ + DELVE_HALL + floor.halfZ
      }
    }
    const enter = opposite[i === 0 ? first : ways[i - 1]]
    rooms.push({ piece, floor, x, z, enter, leave: ways[i] ?? null })
  })

  // 바닥의 네모를 월드의 가운데로 옮긴다. 방의 가운데는 정수라 1 m 칸과 어긋나지 않는다
  const low = { x: Math.min(...rooms.map((r) => r.x - r.floor.halfX)), z: 0 }
  low.z = Math.min(...rooms.map((r) => r.z - r.floor.halfZ))
  const high = { x: Math.max(...rooms.map((r) => r.x + r.floor.halfX)), z: 0 }
  high.z = Math.max(...rooms.map((r) => r.z + r.floor.halfZ))
  const moveX = CENTER - Math.round((low.x + high.x) / 2)
  const moveZ = CENTER - Math.round((low.z + high.z) / 2)
  for (const each of [...rooms, ...passages]) {
    each.x += moveX
    each.z += moveZ
  }

  const doors: DelveDoorDef[] = rooms.flatMap(({ leave }, i) =>
    leave ? [{ id: doorId(i), ...openingOf(rooms[i], leave) }] : [],
  )
  const end0 = rooms[rooms.length - 1]
  doors.push({ id: LAST_DOOR, ...openingOf(end0, end0.enter) })

  const [start] = rooms
  const inward = start.enter === 'w' ? { x: 1, z: 0 } : { x: 0, z: -1 }
  const structures = [
    ...rooms.flatMap((room) => wallsOf(room, LOOKS[nextInt(rng, LOOKS.length)])),
    ...rooms.flatMap(insideOf),
    ...passages.flatMap(passageWalls),
    ...doors.map(({ id, x: atX, z: atZ, facing }) => shutter(id, atX, atZ, facing)),
    shutterOf(start),
  ]
  return {
    id: hash(seed, end),
    area: {
      x: (low.x + high.x) / 2 + moveX,
      z: (low.z + high.z) / 2 + moveZ,
      halfX: (high.x - low.x) / 2,
      halfZ: (high.z - low.z) / 2,
    },
    start: {
      x: start.x - inward.x * (start.floor.halfX - 2.5),
      z: start.z - inward.z * (start.floor.halfZ - 2.5),
      facing: start.enter === 'w' ? 0 : -Math.PI / 2,
    },
    ...{ rooms, passages, doors, structures },
  }
}

const shutter = (key: string, x: number, z: number, facing: number): Structure => ({
  ...moduleAt('castShutter', { x, z }, facing),
  key,
})
function shutterOf(room: DelveRoom): Structure {
  const { x, z, facing } = openingOf(room, room.enter)
  return shutter(FRONT_DOOR, x, z, facing)
}

type Side = 'e' | 'n' | 'w' | 's'
/** 변의 벽이 선 줄의 가운데와 폭 방향. 앞면은 방 안을 본다 */
function openingOf({ x, z, floor }: DelveRoom, side: Side) {
  switch (side) {
    case 'n':
      return { x, z: z - floor.halfZ - WALL, facing: 0 }
    case 'e':
      return { x: x + floor.halfX + WALL, z, facing: Math.PI / 2 }
    case 's':
      return { x, z: z + floor.halfZ + CURB, facing: Math.PI }
    case 'w':
      return { x: x - floor.halfX - CURB, z, facing: -Math.PI / 2 }
  }
}

const SIDES = ['n', 'e', 's', 'w'] as const
const isHigh = (side: Side) => side === 'n' || side === 'e'

const wall = (
  kind: Parameters<typeof moduleAt>[0],
  x: number,
  z: number,
  facing: number,
  state?: string,
) => ({
  ...moduleAt(kind, { x, z }, facing),
  ...(state && { state }),
})

function wallsOf(room: DelveRoom, look: string): Structure[] {
  const { floor, enter, leave } = room
  const walls: Structure[] = []
  for (const side of SIDES) {
    const line = openingOf(room, side)
    const along = { x: Math.cos(line.facing), z: Math.sin(line.facing) }
    const half = (side === 'n' || side === 's' ? floor.halfX : floor.halfZ) - floor.cut
    const count = Math.round((half * 2) / MODULE)
    for (let i = 0; i < count; i++) {
      const away = (i - (count - 1) / 2) * MODULE
      const at = [line.x + along.x * away, line.z + along.z * away, line.facing] as const
      if (away === 0 && (side === enter || side === leave)) {
        walls.push(wall('castDoorway', ...at))
      } else if (isHigh(side)) {
        // 셋에 하나는 다른 벽이다
        walls.push(wall('castWall', ...at, i % 3 === 1 ? LOOKS[(i + count) % 4] : look))
      } else walls.push(wall('castCurb', ...at))
    }
  }
  if (floor.cut === 0) {
    const [x, z] = [floor.halfX + 0.4, floor.halfZ + 0.4]
    for (const [px, pz] of [
      [-x, -z],
      [x, -z],
      [x, z],
    ])
      walls.push(wall('castPillar', room.x + px, room.z + pz, 0))
    return walls
  }
  return [...walls, ...slantsOf(room, floor, look)]
}

/** 여덟모의 빗변. 북동쪽만 높다 */
function slantsOf(room: DelveRoom, { halfX, halfZ, cut }: DelveFloor, look: string): Structure[] {
  const count = Math.round((cut * Math.SQRT2) / MODULE)
  return [
    { x: 1, z: -1, facing: Math.PI / 4, high: true },
    { x: 1, z: 1, facing: (3 * Math.PI) / 4, high: false },
    { x: -1, z: 1, facing: (-3 * Math.PI) / 4, high: false },
    { x: -1, z: -1, facing: -Math.PI / 4, high: false },
  ].flatMap(({ x, z, facing, high }) => {
    const out = (high ? WALL : CURB) * Math.SQRT1_2
    const midX = room.x + x * (halfX - cut / 2 + out)
    const midZ = room.z + z * (halfZ - cut / 2 + out)
    return Array.from({ length: count }, (_, i) => {
      const away = (i - (count - 1) / 2) * MODULE
      const at = [midX + Math.cos(facing) * away, midZ + Math.sin(facing) * away, facing] as const
      return high ? wall('castWall', ...at, look) : wall('castCurb', ...at)
    })
  })
}

const insideOf = ({ piece, x, z }: DelveRoom): Structure[] =>
  DELVE_PIECES[piece].inside.map((each) => ({ ...each, x: each.x + x, z: each.z + z }))

function passageWalls({ x, z, axis }: DelvePassage): Structure[] {
  const side = DELVE_DOOR / 2
  return [-MODULE / 2, MODULE / 2].flatMap((away) =>
    axis === 'x'
      ? [
          wall('castWall', x + away, z - side - WALL, 0, 'pipe'),
          wall('castCurb', x + away, z + side + CURB, Math.PI),
        ]
      : [
          wall('castWall', x + side + WALL, z + away, Math.PI / 2, 'pipe'),
          wall('castCurb', x - side - CURB, z + away, -Math.PI / 2),
        ],
  )
}

/** 방의 바닥 안에서 가장자리까지의 거리(m). 밖이면 음수다 */
export function insideRoom({ x, z, floor }: DelveRoom, at: { x: number; z: number }): number {
  const dx = Math.abs(at.x - x)
  const dz = Math.abs(at.z - z)
  const box = Math.min(floor.halfX - dx, floor.halfZ - dz)
  if (floor.cut === 0) return box
  return Math.min(box, (floor.halfX + floor.halfZ - floor.cut - dx - dz) * Math.SQRT1_2)
}
