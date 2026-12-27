// 굴의 뷰. 화면은 같은 객체인지로 다시 그릴지 정하므로, 보이는 값이 바뀔 때만 새로 만든다.
import { ENDLESS } from '../../data/endless.ts'
import type { EndlessData } from '../../shared/goals.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { canEcho } from '../echo/tier.ts'
import { isBossFloor } from '../endless/build.ts'
import type { EndlessState } from '../endless/state.ts'
import { bestFloor } from '../goals/counts.ts'
import type { RunState } from '../pond/run.ts'
import { remember } from '../pond/view.ts'
import type { SimState } from '../state.ts'
import type { DelveData, DelveOfferData } from '../view.ts'
import { delveLock, levelAt, mostDepth, picksOf } from './offer.ts'
import { exitsOf, gateHere, leftIn } from './run.ts'
import type { DelveState } from './state.ts'
import { delveMapOf } from './world.ts'

export function createOfferView(state: SimState, run: RunState): () => DelveOfferData | null {
  return remember(
    () => {
      const gate = gateHere(state)
      const { entered, won } = run.delveLog ?? {}
      const depth = gate && mostDepth(run)
      return [
        ...[gate, entered, won, depth, gate && delveLock(state, run)],
        gate && levelAt(state, 0),
        gate && canEcho(run),
        bestFloor(run),
      ] as const
    },
    () => {
      const gate = gateHere(state)
      if (!gate) return null
      const most = mostDepth(run)
      const { entered = 0, won = 0 } = run.delveLog ?? {}
      return {
        ...{ gate, picks: picksOf(run), most, lock: delveLock(state, run), entered, won },
        levels: Array.from({ length: most + 1 }, (_, depth) => levelAt(state, depth)),
        endless: canEcho(run) ? { best: bestFloor(run), level: ENDLESS.level(1) } : null,
      }
    },
  )
}

export function createDelveView(
  state: DeepReadonly<SimState>,
  run: RunState,
): () => DelveData | null {
  return remember(
    () => {
      const { delve } = run
      if (!delve) return [null] as const
      return [
        ...[delve, delve.room, delve.rooms.join(), delve.doors.join(), delve.won],
        delve.endless?.offer,
        ...[leftIn(state, delve), delve.total, delve.chests.map(({ open }) => open).join()],
      ] as const
    },
    () => {
      const { delve } = run
      if (!delve) return null
      const { gate, depth, level, pick, end, room, rooms, doors, total, parTicks, won } = delve
      const map = delveMapOf(delve)
      return {
        ...{ gate, depth, level, pick, end, map, room, total, parTicks, won },
        rooms: [...rooms],
        left: leftIn(state, delve),
        doors: Object.fromEntries(map.doors.map(({ id }, i) => [id, doors[i]])),
        chests: delve.chests.map((each) => ({ ...each })),
        exits: exitsOf(delve),
        ...(delve.endless && { endless: endlessData(run, delve, delve.endless) }),
        // 틱마다 바뀌는 둘은 볼 때 읽는다
        get ticks() {
          return delve.ticks
        },
        get kills() {
          return run.kills - delve.from.kills
        },
      }
    },
  )
}

function endlessData(run: RunState, delve: DelveState, endless: EndlessState): EndlessData {
  const { floor, blessings, offer } = endless
  const copy = (list: readonly EndlessData['blessings'][number][]) =>
    list.map((each) => ({ ...each }))
  return {
    ...{ floor, bossFloor: isBossFloor(floor), best: bestFloor(run) },
    ...{ blessings: copy(blessings), offer: offer && copy(offer) },
    get kills() {
      return run.kills - endless.from.kills
    },
    get ticks() {
      return endless.ticks + delve.ticks
    },
  }
}
