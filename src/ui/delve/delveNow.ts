// 굴의 계기와 지도가 함께 읽는 셈. 뷰에서 화면에 쓸 것만 고른다. DOM을 모른다.
import { ENDLESS } from '../../data/endless.ts'
import { TICKS_PER_SEC } from '../../shared/constants.ts'
import type { DelveEnd, DelveHardId, DelveHelpId } from '../../shared/delve.ts'
import type { BlessingId } from '../../shared/goals.ts'
import type { Vec2 } from '../../shared/types.ts'
import type { DelveView } from '../../sim/view.ts'
import { CAMERA } from '../bridge.ts'
import type { PondKey } from '../pondStrings.ko.ts'

/** 할 일 한 줄 */
export type DelveTask = 'fight' | 'toRoom' | 'toDoor' | 'toLast' | 'toChest' | 'toPick' | 'toExit'

/** 계기에 쓰는 값. 초마다 바뀐다 */
export interface DelveNow {
  level: number
  depth: number
  hard: DelveHardId
  help: DelveHelpId
  end: DelveEnd
  rooms: readonly DelveView['rooms'][number][]
  room: number
  task: DelveTask
  left: number
  /** 들어선 뒤의 초와 덤 상자의 제한 시간(초) */
  seconds: number
  par: number
  won: boolean
  /** 바닥 없는 거푸집이면 있다 */
  endless?: {
    floor: number
    best: number
    /** 보스 층까지 남은 층. 이 층이면 0이다 */
    bossIn: number
    blessings: readonly { id: BlessingId; stack: number }[]
  }
}

/** 다음에 들어설 방의 순번. 다 치웠거나 싸우는 중이면 null이다 */
const nextRoom = ({ rooms }: Pick<DelveView, 'rooms'>): number | null => {
  if (rooms.includes('fight')) return null
  const at = rooms.findIndex((state) => state !== 'done')
  return at < 0 ? null : at
}

export function taskOf(delve: Pick<DelveView, 'rooms' | 'won' | 'chests' | 'endless'>): DelveTask {
  if (delve.won) {
    if (delve.chests.some(({ open }) => !open)) return 'toChest'
    return delve.endless?.offer ? 'toPick' : 'toExit'
  }
  const next = nextRoom(delve)
  if (next === null) return 'fight'
  if (next === 0) return 'toRoom'
  return next === delve.rooms.length - 1 ? 'toLast' : 'toDoor'
}

const nearest = (spots: readonly Readonly<Vec2>[], from: Readonly<Vec2>) =>
  spots.toSorted(
    (a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z),
  )[0] ?? null

/** 지금 갈 자리. 싸우는 동안에는 없다 */
export function delveSpot(delve: DelveView, from: Readonly<Vec2>): Readonly<Vec2> | null {
  const task = taskOf(delve)
  if (task === 'fight' || task === 'toPick') return null
  if (task === 'toChest') {
    return nearest(
      delve.chests.filter(({ open }) => !open),
      from,
    )
  }
  if (task === 'toExit') return nearest(delve.exits, from)
  const next = nextRoom(delve) ?? 0
  return next === 0 ? delve.map.rooms[0] : (delve.map.doors[next - 1] ?? delve.map.rooms[next])
}

export function delveNow(delve: DelveView): DelveNow {
  const { level, depth, pick, end, rooms, room, left, ticks, parTicks, won, endless } = delve
  return {
    ...{ level, depth, end, room, left, won },
    ...{ hard: pick.hard, help: pick.help, rooms: [...rooms], task: taskOf(delve) },
    seconds: Math.floor(ticks / TICKS_PER_SEC),
    par: Math.round(parTicks / TICKS_PER_SEC),
    ...(endless && {
      endless: {
        ...{ floor: endless.floor, best: endless.best },
        bossIn: (ENDLESS.bossEvery - (endless.floor % ENDLESS.bossEvery)) % ENDLESS.bossEvery,
        blessings: endless.blessings.map(({ id, stack }) => ({ id, stack })),
      },
    }),
  }
}

/** 화면에서 그쪽을 가리키는 각도와 거리 `각도:거리`. 길을 찾지 않고 곧게 잰다. 가까우면 빈 글이다 */
export function straightWay(at: Readonly<Vec2> | null, from: Readonly<Vec2>): string {
  if (!at) return ''
  const [dx, dz] = [at.x - from.x, at.z - from.z]
  const far = Math.hypot(dx, dz)
  if (far < 6) return ''
  const angle = Math.atan2((dz - dx) * Math.sin(CAMERA.pitch), dx + dz)
  return `${Math.round((angle * 12) / Math.PI) * 15}:${Math.round(far / 5) * 5}`
}

export const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

export const endName = (end: DelveEnd): PondKey | 'boss.anvilBack' | 'boss.millWheel' =>
  end === 'elites' ? 'delve.end.elites' : end
