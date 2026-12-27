// 굴의 월드. 상태의 시드에서 다시 만들고 상태 밖에 둔다. 땅이 없어(`land`가 null) 바닥은 높이 0이고 골짜기의 규칙이 쉰다.
import { ENDLESS } from '../../data/endless.ts'
import type { DelveMap } from '../../data/world/delvePieces.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { cartCollider } from '../events/siege.ts'
import type { FieldEventState } from '../events/state.ts'
import type { SimState } from '../state.ts'
import { streetWorld } from '../street/world.ts'
import { collidersOf, distanceToCollider } from '../world/collide.ts'
import { type Cover, coverOf, limitAt, openWorld } from '../world/land.ts'
import { eachSolidCell } from '../world/walkGrid.ts'
import { type Collider, createSimWorld, type SimWorld } from '../world/world.ts'
import { buildDelveMap, FRONT_DOOR } from './map.ts'
import type { DelveState } from './state.ts'

type State = DeepReadonly<DelveState>

const maps = new WeakMap<object, DelveMap>()
/** 이 판의 굴. 같은 판이면 같은 객체다 */
export function delveMapOf(delve: State): DelveMap {
  let map = maps.get(delve)
  if (!map) {
    map = buildDelveMap(delve.seed, delve.end, delve.endless ? ENDLESS.rooms : undefined)
    maps.set(delve, map)
  }
  return map
}

const SIZE = 1024
/** 닫힌 문이 막는 반두께(m). 구르는 몸이 뚫지 못한다 */
const DOOR_HALF = 0.35

function build(delve: State): SimWorld {
  const map = delveMapOf(delve)
  const { area, doors, structures, start } = map
  const gates: Collider[] = structures
    .filter(({ kind }) => kind === 'castShutter')
    .map(({ key = FRONT_DOOR, x, z, facing, height }) => ({
      ...{ kind: 'box', x, z, facing, halfX: 2, halfZ: DOOR_HALF },
      ...{ bottom: 0, top: height, gate: key },
    }))
  const solids = structures.flatMap(collidersOf)
  const side = Math.ceil(2 * Math.max(area.halfX, area.halfZ)) + 8
  const def = {
    def: { size: SIZE, edgeBand: 30, start: { x: start.x, z: start.z } },
    area: { x: Math.floor(area.x - side / 2), z: Math.floor(area.z - side / 2), size: side },
  }
  const base = createSimWorld({ ...def, colliders: [...solids, ...gates] })
  const { colliders } = base
  // 걷는 칸은 문짝 없이 재고, 닫힌 문만 아래에서 덮는다. 함께 재면 열린 문도 적의 길 찾기를 막는다
  const { walk } = createSimWorld({ ...def, colliders: solids })
  const covers = gates.map(({ gate }, i): Cover & { door: number } => {
    const cells = new Set<number>()
    eachSolidCell({ x: 0, z: 0, size: SIZE }, [gates[i]], (cell) => cells.add(cell))
    return { ...coverOf([...cells], SIZE), door: doors.findIndex(({ id }) => id === gate) }
  })
  const isShut = (door: number) => door < 0 || !delve.doors[door]
  const shutOf = new Map(covers.map(({ door }, i) => [solids.length + i, door]))
  return {
    ...base,
    walk: {
      ...{ x: walk.x, z: walk.z, size: walk.size },
      clearanceAt(x, z) {
        let least = walk.clearanceAt(x, z)
        if (least === 0) return 0
        for (const cover of covers) {
          if (isShut(cover.door)) least = Math.min(least, limitAt(cover, x, z))
        }
        return least
      },
    },
    queryColliders(x, z, r, out) {
      const count = base.queryColliders(x, z, r, out)
      let kept = 0
      for (let i = 0; i < count; i++) {
        const index = out[i]
        if (colliders[index].gate === null || isShut(shutOf.get(index) ?? -1)) out[kept++] = index
      }
      if (kept !== count) out.length = kept
      return kept
    },
  }
}

const worlds = new WeakMap<object, SimWorld>()
export function delveWorldOf(delve: State): SimWorld {
  let world = worlds.get(delve)
  if (!world) {
    world = build(delve)
    worlds.set(delve, world)
  }
  return world
}

const carts = new WeakMap<object, { field: SimWorld; world: SimWorld }>()
/** 습격받는 수레를 더한 골짜기. 수레의 충돌체는 맨 뒤의 번호다 */
function withCart(field: SimWorld, event: DeepReadonly<FieldEventState>): SimWorld {
  const known = carts.get(event)
  if (known?.field === field) return known.world
  const cart = cartCollider(event)
  const index = field.colliders.length
  const cells = new Set<number>()
  eachSolidCell({ x: 0, z: 0, size: SIZE }, [cart], (cell) => cells.add(cell))
  const cover = coverOf([...cells], SIZE)
  const { walk } = field
  const world: SimWorld = {
    ...field,
    colliders: [...field.colliders, cart],
    walk: {
      ...{ x: walk.x, z: walk.z, size: walk.size },
      clearanceAt: (x, z) => Math.min(walk.clearanceAt(x, z), limitAt(cover, x, z)),
    },
    queryColliders(x, z, r, out) {
      const count = field.queryColliders(x, z, r, out)
      if (distanceToCollider({ x, z }, cart) > r) return count
      out.length = count
      out.push(index)
      return count + 1
    },
  }
  carts.set(event, { field, world })
  return world
}

/**
 * 규칙이 읽는 월드. 골짜기에서는 지금의 문과 둑을 덮은 것이고, 굴이나 거리에 있는 동안은 그곳의 것이다.
 * 부를 때마다 고르므로 들어가고 나온 틱에 곧바로 바뀐다
 */
export function liveWorld(base: SimWorld, state: DeepReadonly<SimState>): SimWorld {
  const field = openWorld(base, state.land)
  const { run } = state
  if (!run) return field
  const now = (): SimWorld => {
    if (run.delve) return delveWorldOf(run.delve)
    if (run.street?.inside) return streetWorld()
    const event = run.fieldEvent
    return event?.id === 'event.siege' && event.stage !== 'gone' ? withCart(field, event) : field
  }
  return {
    get def() {
      return now().def
    },
    get colliders() {
      return now().colliders
    },
    queryColliders: (x, z, r, out) => now().queryColliders(x, z, r, out),
    get walk() {
      return now().walk
    },
    get arena() {
      return now().arena
    },
    get land() {
      return now().land
    },
  }
}
