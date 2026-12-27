// 안쪽 둘레길과 숯막 숲의 배치(02의 2.4·4.2·9.6절). 전체 규칙은 `pond.test.ts`의 월드 검증기가 함께 본다.
import { beforeAll, describe, expect, test } from 'vitest'
import { FOREST_PACKS } from '../../src/data/world/forestPacks.ts'
import {
  CHAR_WAVE_SPOTS,
  CHAR_YARD_BOSS,
  CHAR_YARD_GATE,
  CHAR_YARD_MOTHS,
  CHAR_YARD_MOUTH,
  FOREST_POIS,
  FOREST_USABLES,
} from '../../src/data/world/forestPlaces.ts'
import { CHAR_YARD } from '../../src/data/world/forestTerrain.ts'
import { PIT_RADIUS } from '../../src/data/world/outerTerrain.ts'
import { VALLEY_LAYOUT } from '../../src/data/world/valleyLayout.ts'
import { TICKS_PER_SEC } from '../../src/shared/constants.ts'
import { angleDelta, distance, toRadians } from '../../src/shared/math.ts'
import type { MoveDir, Vec2 } from '../../src/shared/types.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { sampleLine } from '../../src/sim/world/geometry.ts'
import { BLOCK } from '../../src/sim/world/ground.ts'
import { SPAWN_CLEARANCE } from '../../src/sim/world/packs.ts'
import type { Progress } from '../../src/sim/world/progress.ts'
import { flood, UNREACHED } from '../../src/sim/world/reach.ts'
import { createPondWorld } from './pondWorld.ts'
import { findLeak } from './worldLeaks.ts'
import { reachWith } from './worldRules.ts'

const layout = VALLEY_LAYOUT
const { size, start } = layout
const cellOf = ({ x, z }: Readonly<Vec2>) => Math.floor(z) * size + Math.floor(x)
const middleOf = (cell: number) => ({ x: (cell % size) + 0.5, z: Math.floor(cell / size) + 0.5 })

const BOSS = 'boss.charMother'
const STATES = {
  before: { slain: [], holding: false, coldGateOpen: true },
  carrying: { slain: [BOSS], holding: true, coldGateOpen: true },
  driven: { slain: [BOSS], holding: false, coldGateOpen: true },
} as const satisfies Record<string, Progress>
/** 쐐기문 앞에서 쐐기를 끼우는 자리와 안뜰의 안쪽 */
const WEDGE_SPOT = { x: 512, z: 613.5 }
const COURTYARD = { x: 512, z: 595 }

let world: GeneratedWorld
let steps: Record<keyof typeof STATES, Int32Array>
beforeAll(() => {
  world = createPondWorld()
  steps = {
    before: reachWith(world, STATES.before),
    carrying: reachWith(world, STATES.carrying),
    driven: reachWith(world, STATES.driven),
  }
})
const near = (list: Int32Array, at: Readonly<Vec2>, reach: number) => {
  for (let j = -reach; j <= reach; j++) {
    for (let i = -reach; i <= reach; i++) {
      if (Math.hypot(i, j) > reach) continue
      if (list[cellOf({ x: at.x + i, z: at.z + j })] !== UNREACHED) return true
    }
  }
  return false
}

describe('진행 상태마다 닿는 곳', () => {
  test.each(['before', 'carrying', 'driven'] as const)(
    '%s: 숲의 POI, 터, 쐐기 자리에 모두 닿는다',
    (state) => {
      for (const { id, at } of FOREST_POIS) expect(near(steps[state], at, 3), id).toBe(true)
      expect(steps[state][cellOf(CHAR_YARD_BOSS)]).not.toBe(UNREACHED)
      expect(near(steps[state], WEDGE_SPOT, 1)).toBe(true)
    },
  )

  test('안뜰은 쐐기를 셋 박아야 열려, 하나를 박은 뒤에는 닫혀 있다', () => {
    for (const list of Object.values(steps)) expect(list[cellOf(COURTYARD)]).toBe(UNREACHED)
  })

  test('다른 도편수의 쐐기를 들고 있으면 숯어미의 터가 닫힌다', () => {
    const list = reachWith(world, {
      slain: ['boss.cauldronKeeper'],
      holding: true,
      coldGateOpen: true,
    })
    expect(list[cellOf(CHAR_YARD_BOSS)]).toBe(UNREACHED)
    for (const { id, kind, at } of FOREST_POIS) {
      if (kind !== 'foremanYard') expect(near(list, at, 3), id).toBe(true)
    }
  })
})

describe('숯어미의 터', () => {
  test('들어가는 곳이 문 하나뿐이고 새는 틈이 없다', () => {
    const gateCells = new Uint8Array(world.blocked.length)
    for (const cell of world.gateCells[CHAR_YARD_GATE.id]) gateCells[cell] = 1
    const inside = flood(world.blocked, size, start, gateCells)
    expect(inside[cellOf(CHAR_YARD_BOSS)]).toBe(UNREACHED)
    expect(inside[cellOf(CHAR_YARD_MOUTH)]).not.toBe(UNREACHED)
    const closed = { gates: new Set([CHAR_YARD_GATE.id]), gateCells }
    expect(findLeak(world, closed, inside, flood(world.blocked, size, start))).toBeNull()
  })

  test('반경 19 m가 걸리는 것 없이 비었고 나방 떼의 자리가 그 안이다', () => {
    for (let j = -19; j <= 19; j++) {
      for (let i = -19; i <= 19; i++) {
        if (Math.hypot(i, j) > 19) continue
        const cell = cellOf({ x: CHAR_YARD.x + i, z: CHAR_YARD.z + j })
        expect(steps.before[cell], `${i}, ${j}`).not.toBe(UNREACHED)
      }
    }
    for (const at of CHAR_YARD_MOTHS) expect(distance(at, CHAR_YARD)).toBeLessThan(19)
    expect(distance(CHAR_YARD_MOUTH, CHAR_YARD)).toBeGreaterThan(CHAR_YARD.radius + 5)
  })
})

describe('막힌 까닭', () => {
  const AROUND = Array.from({ length: 8 }, (_, i) => [
    Math.cos((i * Math.PI) / 4),
    Math.sin((i * Math.PI) / 4),
  ])
  const forest = (cell: number) =>
    layout.regions[world.region[cell]].id === 'region.charWood' ||
    (layout.regions[world.region[cell]].id === 'region.greatFoundry' && cell % size < 474)

  test('걷는 땅의 가장자리마다 둔덕이 솟거나 구조물이 서 있다', () => {
    const { blocked, heightAt, structures } = world
    steps.before.forEach((step, cell) => {
      if (step === UNREACHED || !forest(cell)) return
      const at = middleOf(cell)
      for (const [dx, dz] of [
        ...([[-1, 0] as const, [1, 0] as const] as const),
        ...([[0, -1] as const, [0, 1] as const] as const),
      ]) {
        const bits = blocked[cellOf({ x: at.x + dx, z: at.z + dz })]
        if (bits === 0 || (bits & (BLOCK.solid | BLOCK.barrier)) !== 0) continue
        // 막은 칸은 둔덕의 발치다. 둘레 4 m 안에 솟은 데가 보인다
        const foot = { x: at.x + dx, z: at.z + dz }
        const rise = Math.max(
          ...AROUND.flatMap(([c, s]) =>
            [2, 4].map(
              (far) => heightAt(foot.x + far * c, foot.z + far * s) - heightAt(at.x, at.z),
            ),
          ),
        )
        const isMarked = rise > 0.9 || structures.some((each) => distance(each, foot) < 4)
        expect(isMarked, `(${at.x}, ${at.z}) → (${dx}, ${dz}), ${rise.toFixed(2)} m`).toBe(true)
      }
    })
  })

  test('재 덮인 굴의 둑 안에는 쐐기를 박기 전에 들지 못한다', () => {
    steps.before.forEach((step, cell) => {
      if (step === UNREACHED) return
      expect(distance(middleOf(cell), { x: 108, z: 220 })).toBeGreaterThan(PIT_RADIUS + 6)
    })
  })

  test('재 둔덕의 오르내림은 1.5 m 안이다', () => {
    let [low, high] = [99, -99]
    steps.before.forEach((step, cell) => {
      if (step === UNREACHED || !forest(cell) || world.clearance[cell] < 2) return
      const { x, z } = middleOf(cell)
      low = Math.min(low, world.heightAt(x, z))
      high = Math.max(high, world.heightAt(x, z))
    })
    expect(high - low).toBeLessThan(1.5)
  })
})

describe('싸울 자리', () => {
  test('손으로 놓은 무리가 설 수 있는 자리에 서고 둘레가 비었다', () => {
    for (const { id, at, members } of FOREST_PACKS) {
      for (const { dx, dz } of members) {
        const cell = cellOf({ x: at.x + dx, z: at.z + dz })
        expect(world.clearance[cell], `${id} ${dx}, ${dz}`).toBeGreaterThanOrEqual(SPAWN_CLEARANCE)
        expect(steps.before[cell], id).not.toBe(UNREACHED)
      }
      let cells = 0
      for (let j = -12; j <= 12; j++) {
        for (let i = -12; i <= 12; i++) {
          if (Math.hypot(i, j) > 12) continue
          if (steps.before[cellOf({ x: at.x + i, z: at.z + j })] !== UNREACHED) cells += 1
        }
      }
      expect(cells, id).toBeGreaterThan(265)
    }
  })

  test('숲 안의 고사목은 줄기의 가운데가 2.5 m 넘게 떨어졌다', () => {
    const inside = world.structures.filter(
      (each) => each.kind === 'deadTree' && near(steps.before, each, 1),
    )
    expect(inside.length).toBeGreaterThan(150)
    // 막힌 둔덕에 늘어선 줄기는 사이로 지날 일이 없다
    const open = inside.filter(
      ({ x, z }) => (world.blocked[cellOf({ x, z })] & (BLOCK.ground | BLOCK.slope)) === 0,
    )
    open.forEach((a, i) => {
      for (const b of open.slice(i + 1)) {
        expect(distance(a, b), `(${a.x}, ${a.z})`).toBeGreaterThan(2.5)
      }
    })
  })

  test('파도와 물건의 자리에 닿는다', () => {
    for (const at of CHAR_WAVE_SPOTS) {
      expect(world.clearance[cellOf(at)]).toBeGreaterThanOrEqual(SPAWN_CLEARANCE)
      expect(steps.before[cellOf(at)]).not.toBe(UNREACHED)
    }
    expect(FOREST_USABLES.map(({ kind }) => kind).sort()).toEqual([
      ...['altar', 'bell', 'bell', 'chest', 'chest', 'vat'],
    ])
    for (const { poi, x, z } of FOREST_USABLES)
      expect(near(steps.before, { x, z }, 2), poi).toBe(true)
  })
})

test('무리의 구성은 02의 규칙을 지킨다', () => {
  const all = FOREST_PACKS.flatMap(({ members }) => members)
  const metal = all.filter(({ enemy }) => enemy !== 'enemy.sootMoths')
  const ash = metal.filter(({ medium }) => medium === 'ash').length / metal.length
  // 재 65, 물 35
  expect(ash).toBeGreaterThan(0.6)
  expect(ash).toBeLessThan(0.7)
  expect(metal.every(({ medium }) => medium !== 'oil')).toBe(true)
  expect(all.filter(({ elite }) => elite)).toHaveLength(5)
  // 숯가마 야영지부터 둘에 하나꼴이고, 떼 하나가 구성원 하나다
  const after = FOREST_PACKS.slice(FOREST_PACKS.findIndex(({ id }) => id === 'pack.kilnYard'))
  const swarms = after.map(
    ({ members }) => members.length - members.filter((m) => m.enemy !== 'enemy.sootMoths').length,
  )
  expect(Math.max(...swarms)).toBe(1)
  const share = swarms.filter((each) => each > 0).length / after.length
  expect(share).toBeGreaterThan(0.45)
  expect(share).toBeLessThan(0.65)
})

describe('걸어 보기', () => {
  const DIRECTIONS = Array.from({ length: 8 }, (_, i) => toRadians(315 + 45 * i))
  /** 길의 점을 차례로 밟는 데 걸린 초. 길만 재므로 깨어난 무리는 바로 치운다. 막히면 null */
  function walk(points: readonly Vec2[], limitSeconds = 200): number | null {
    const sim = createSim({ runSeed: 1, world })
    sim.step([{ type: 'debug', op: 'teleport', ...points[0] }])
    const route = sampleLine(points, false, 3)
    let next = 0
    let last: MoveDir = 0
    for (let tick = 1; tick <= limitSeconds * TICKS_PER_SEC; tick++) {
      const { x, z } = sim.view.player
      while (next < route.length && distance({ x, z }, route[next]) < 1.5) next += 1
      if (next === route.length) return tick / TICKS_PER_SEC
      const angle = Math.atan2(route[next].z - z, route[next].x - x)
      const turns = DIRECTIONS.map((each) => Math.abs(angleDelta(each, angle)))
      const dir = (turns.indexOf(Math.min(...turns)) + 1) as MoveDir
      sim.step([
        ...(tick % 10 === 1 ? [{ type: 'debug', op: 'kill' } as const] : []),
        ...(dir === last ? [] : [{ type: 'move', dir } as const]),
      ])
      last = dir
    }
    return null
  }
  const [, , ring, , western, path, outer] = layout.roads
  const GATE_BELL = { x: 528.5, z: 628 }
  const way = [GATE_BELL, ...ring.points.slice(1), ...western.points.slice(1)]

  test('쐐기문 종에서 둘레길과 서쪽 탕도를 따라 숯어미에게 가고 되돌아온다', () => {
    const there = walk([...way, CHAR_YARD_BOSS]) ?? Number.NaN
    const back = walk([CHAR_YARD_BOSS, ...way.toReversed(), WEDGE_SPOT]) ?? Number.NaN
    // 길은 830 m다. 6.8 m/s로 122초이고 여덟 방향으로 걸어 조금 더 걸린다
    for (const seconds of [there, back]) {
      expect(seconds).toBeGreaterThan(119)
      expect(seconds).toBeLessThan(150)
    }
  })

  test('숲의 아궁이 종까지 한 분을 넘지 않는다', () => {
    const turn = way.findIndex(({ x }) => x === 318)
    expect(walk([...way.slice(0, turn + 1), { x: 304, z: 500 }]) ?? 99).toBeLessThan(60)
  })

  test('샛길로 잿골 종에, 바깥 둘레길로 끝까지 닿는다', () => {
    expect(walk([...path.points, { x: 276, z: 740 }])).not.toBeNull()
    expect(walk(outer.points)).not.toBeNull()
  })
})
