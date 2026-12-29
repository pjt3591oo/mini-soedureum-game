// 여섯 스테이지의 땅을 몸으로 본다(02의 2절, 06의 18.5절): 닫힌 문의 틈, 막힌 까닭, 싸울 자리, 큰길, 선 나무.
// 지점과 마을과 무리가 갖춰졌는지는 `stages.test.ts`가 본다.
import { describe, expect, test } from 'vitest'
import { PLAYER_RADIUS } from '../../src/data/player.ts'
import { BOUNTIES } from '../../src/data/quests.ts'
import { STAGES } from '../../src/data/stages.ts'
import { STREET_GATE } from '../../src/data/street.ts'
import { ALTAR_WAVES } from '../../src/data/waves.ts'
import { POND_WATER_LEVEL } from '../../src/data/world/pondTerrain.ts'
import { BELLOWS_BODY } from '../../src/data/world/ridgePlaces.ts'
import { TERRACE } from '../../src/data/world/ridgeTerrain.ts'
import { SLAG_MIRE_LEVEL } from '../../src/data/world/slagTerrain.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { TICKS_PER_SEC } from '../../src/shared/constants.ts'
import { angleDelta, distance, toRadians } from '../../src/shared/math.ts'
import { STAGE_IDS, type StageId } from '../../src/shared/stages.ts'
import type { MoveDir, Vec2 } from '../../src/shared/types.ts'
import { createSim, type Sim } from '../../src/sim/sim.ts'
import { distanceToCollider } from '../../src/sim/world/collide.ts'
import { type GeneratedWorld, generateWorld } from '../../src/sim/world/generate.ts'
import { distanceToLine, sampleLine } from '../../src/sim/world/geometry.ts'
import { BLOCK } from '../../src/sim/world/ground.ts'
import { SPAWN_CLEARANCE } from '../../src/sim/world/packs.ts'
import { standOf } from '../../src/sim/world/place.ts'
import { flood, UNREACHED } from '../../src/sim/world/reach.ts'
import { stageSave } from '../bots/stageSave.ts'
import { openStage } from '../bots/storyRun.ts'
import { findLeak } from './worldLeaks.ts'
import { checkReferences, hashWorld } from './worldRules.ts'

const SIZE = 1024
const cellOf = ({ x, z }: Readonly<Vec2>) => Math.floor(z) * SIZE + Math.floor(x)
const middleOf = (cell: number) => ({ x: (cell % SIZE) + 0.5, z: Math.floor(cell / SIZE) + 0.5 })
const AROUND = Array.from({ length: 8 }, (_, i) => [
  Math.cos((i * Math.PI) / 4),
  Math.sin((i * Math.PI) / 4),
])

const DIRECTIONS = Array.from({ length: 8 }, (_, i) => toRadians(315 + 45 * i))
/** 벽에서 `off`칸 떨어진 칸으로만 가는 가장 짧은 길. 끝에서 `reach`(m) 안까지다 */
function routeTo(
  { blocked, clearance, colliders, def }: GeneratedWorld,
  from: Readonly<Vec2>,
  to: Readonly<Vec2>,
  { reach, off }: { reach: number; off: number },
): Vec2[] {
  const wide = blocked.map((bits, cell) => (bits !== 0 || clearance[cell] < off ? 1 : 0))
  // 문설주는 격자에 없다
  for (const { at } of def.gates) {
    const posts = colliders.filter(({ gate }) => gate === null)
    for (let j = -8; j <= 8; j++) {
      for (let i = -8; i <= 8; i++) {
        const cell = cellOf({ x: at.x + i, z: at.z + j })
        if (posts.some((each) => distanceToCollider(middleOf(cell), each) < 1)) wide[cell] = 1
      }
    }
  }
  const steps = flood(wide, SIZE, from)
  const near = [...steps.keys()].filter(
    (cell) => steps[cell] !== UNREACHED && distance(middleOf(cell), to) < reach,
  )
  if (near.length === 0) throw new Error(`(${to.x}, ${to.z})까지 가는 길이 없다`)
  let cell = near.reduce((a, b) => (steps[b] < steps[a] ? b : a))
  const route = [middleOf(cell)]
  while (steps[cell] > 0) {
    const around = [-1, 0, 1].flatMap((j) => [-1, 0, 1].map((i) => cell + j * SIZE + i))
    const open = around.filter((each) => steps[each] !== UNREACHED)
    const next = open.reduce((a, b) => (steps[b] < steps[a] ? b : a), cell)
    if (next === cell) break
    cell = next
    route.push(middleOf(cell))
  }
  return route.toReversed()
}
/** 길의 점을 차례로 밟는 데 걸린 초. 길만 재므로 깨어난 무리는 바로 치운다. 막히면 null */
function walk(sim: Sim, route: readonly Vec2[]): number | null {
  let next = 0
  let last: MoveDir = 0
  for (let tick = 1; tick <= 300 * TICKS_PER_SEC; tick++) {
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
    sim.drainEvents()
    last = dir
  }
  return null
}

/** 문을 모두 연 채움 */
const opens = new Map<StageId, Int32Array>()
function openOf(id: StageId): Int32Array {
  const open = opens.get(id) ?? flood(openStage(id).blocked, SIZE, STAGE_MAPS[id].layout.start)
  opens.set(id, open)
  return open
}

describe.each(STAGE_IDS)('%s', (id) => {
  const { layout, terrains, village } = STAGE_MAPS[id]
  const { gates, handPacks = [], trees = [], usables = [] } = layout

  test('가리키는 것이 모두 있고, 두 번 만들면 같다', () => {
    // 무리를 모두 손으로 놓은 땅에는 뽑을 표가 없어도 된다
    const missing = checkReferences(layout, { terrains }).filter((each) => !each.includes('비중'))
    expect(missing).toEqual([])
    const [a, b] = [0, 1].map(() => hashWorld(generateWorld(layout, { terrains })))
    expect(a).toBe(b)
  }, 60_000)

  test('무리의 번호가 겹치지 않는다. 저장이 이 번호로 정예를 적는다', () => {
    const { spawns } = openStage(id)
    expect(new Set(spawns.map((each) => each.id)).size).toBe(spawns.length)
  })

  test.each(gates.map((gate) => [gate.id, gate] as const))(
    '%s가 닫히면 새는 틈이 없다',
    (_, gate) => {
      const world = openStage(id)
      const gateCells = new Uint8Array(world.blocked.length)
      for (const cell of world.gateCells[gate.id]) gateCells[cell] = 1
      const inside = flood(world.blocked, SIZE, layout.start, gateCells)
      const beyond = [...inside.keys()].filter(
        (cell) => inside[cell] === UNREACHED && openOf(id)[cell] !== UNREACHED,
      )
      expect(beyond.length).toBeGreaterThan(10)
      // 터의 문이면 그 터가 닫힌다. 가운데에는 모루가 설 수 있어 그 옆을 본다
      const yard = layout.pois.find((each) => each.id === gate.yard)?.at
      if (yard) expect(inside[cellOf({ x: yard.x, z: yard.z + 6 })]).toBe(UNREACHED)
      expect(
        findLeak(world, { gates: new Set([gate.id]), gateCells }, inside, openOf(id)),
      ).toBeNull()
    },
  )

  test('까닭 없이 막힌 자리가 길게 이어지지 않는다', () => {
    const { blocked, heightAt, structures } = openStage(id)
    const bare = new Set<number>()
    openOf(id).forEach((step, cell) => {
      if (step === UNREACHED) return
      const at = middleOf(cell)
      for (const next of [cell - 1, cell + 1, cell - SIZE, cell + SIZE]) {
        const foot = middleOf(next)
        const bits = blocked[next]
        if (bits === 0 || (bits & (BLOCK.solid | BLOCK.barrier)) !== 0) continue
        // 솟은 둔덕, 파인 골, 곁에 선 구조물 가운데 하나는 보여야 한다
        const change = Math.max(
          ...AROUND.flatMap(([c, s]) =>
            [2, 4].map((far) =>
              Math.abs(heightAt(foot.x + far * c, foot.z + far * s) - heightAt(at.x, at.z)),
            ),
          ),
        )
        if (change > 0.5 || structures.some((each) => distance(each, foot) < 4)) continue
        bare.add(next)
      }
    })
    const walls: string[] = []
    while (bare.size > 0) {
      const [first] = bare
      bare.delete(first)
      const line = [first]
      for (const cell of line)
        for (let j = -3; j <= 3; j++)
          for (let i = -3; i <= 3; i++)
            if (bare.delete(cell + j * SIZE + i)) line.push(cell + j * SIZE + i)
      const { x, z } = middleOf(first)
      if (line.length > 12) walls.push(`(${x}, ${z})부터 ${line.length}칸`)
    }
    expect(walls).toEqual([])
  }, 60_000)

  test('무리 둘레에 싸울 자리가 있다', () => {
    const open = openOf(id)
    const tight = handPacks.flatMap(({ id: pack, at }) => {
      let cells = 0
      for (let j = -12; j <= 12; j++) {
        for (let i = -12; i <= 12; i++) {
          if (Math.hypot(i, j) <= 12 && open[cellOf({ x: at.x + i, z: at.z + j })] !== UNREACHED)
            cells += 1
        }
      }
      // 반경 12 m 원은 441칸이다. 굴의 방이 가장 좁다
      return cells > 150 ? [] : [`${pack} ${cells}칸`]
    })
    expect(tight).toEqual([])
  })

  test('길의 가운데에 선 것은 9 m 안에서 돌아간다', () => {
    const cuts = layout.roads.flatMap(({ points, closed, kind }, index) => {
      const found: string[] = []
      let run = 0
      for (const at of sampleLine(points, closed ?? false, 0.5)) {
        run = openOf(id)[cellOf(at)] === UNREACHED ? run + 1 : 0
        if (run === 18)
          found.push(`${index}번 길(${kind}) (${at.x.toFixed(0)}, ${at.z.toFixed(0)})`)
      }
      return found
    })
    expect(cuts).toEqual([])
  })

  test('선 나무와 집이 길과 시설과 무리와 보스의 터를 비운다', () => {
    // 갈대는 몸을 막지 않는다
    const stems = trees.filter(({ kind }) => kind !== 'waterReed')
    const near = (spots: readonly Readonly<Vec2>[], keep: number) =>
      stems.flatMap(({ x, z, kind }) =>
        spots
          .filter((each) => distance({ x, z }, each) < keep)
          .map((each) => `${kind} (${x}, ${z}) ← (${each.x}, ${each.z})`),
      )
    const onRoad = stems.filter(({ x, z, width }) =>
      layout.roads.some(
        (road) => distanceToLine(x, z, road.points, road.closed) < (road.width + width) / 2,
      ),
    )
    expect(onRoad).toEqual([])
    expect(near([layout.start], 5)).toEqual([])
    expect(near(usables, 3)).toEqual([])
    expect(near(village.folk, 2)).toEqual([])
    const packs = handPacks.map(({ at }) => at)
    expect(near(packs, 5)).toEqual([])
    const wanted = Object.values(BOUNTIES).filter(({ region }) => region === STAGES[id].region)
    const papers = wanted.map(({ at }) => at)
    expect(near(papers, 8)).toEqual([])
    for (const { at, width } of gates) expect(near([at], width / 2)).toEqual([])
    const yards = layout.pois.flatMap(({ at, boss }) => (boss ? [at] : []))
    expect(near(yards, 24)).toEqual([])
  })
})

test.each([
  // 굴림바퀴의 터는 반경 17 m의 둥근 담이다
  ['stage.pond', 'poi.wheelYard', 16],
  ['stage.charWood', 'poi.charMotherYard', 19],
  ['stage.slagFlat', 'poi.keeperYard', 19],
  ['stage.coldRidge', 'poi.bellowsYard', 19],
] as const)('%s: 끝 보스의 터 %s는 반경 %i m가 비었다', (id, yard, radius) => {
  const { pois, heatables } = STAGE_MAPS[id].layout
  const at = pois.find((each) => each.id === yard)?.at
  if (!at) throw new Error(yard)
  const anvils = heatables.flatMap((each) => (each.kind === 'bellowsAnvil' ? [each.at] : []))
  const shut: string[] = []
  for (let j = -radius; j <= radius; j++) {
    for (let i = -radius; i <= radius; i++) {
      const spot = { x: at.x + i, z: at.z + j }
      // 큰풀무의 북쪽은 풀무가 박힌 벽이다
      if (Math.hypot(i, j) > radius || (anvils.length > 0 && spot.z < 73)) continue
      if (anvils.some((each) => distance(each, spot) < 2.2)) continue
      if (openOf(id)[cellOf(spot)] === UNREACHED) shut.push(`${i}, ${j}`)
    }
  }
  expect(shut).toEqual([])
})

test('제단의 파도가 서는 자리가 비어 있다', () => {
  let altars = 0
  for (const id of STAGE_IDS) {
    for (const { wave, kind } of STAGE_MAPS[id].layout.pois) {
      // 파도는 제단만 부른다. 거푸집 굴에 남은 `wave`는 읽는 곳이 없다
      if (!wave || kind === 'moldPit') continue
      altars += 1
      for (const at of ALTAR_WAVES[wave].spots) {
        const spot = `${wave} (${at.x}, ${at.z})`
        expect(openStage(id).clearance[cellOf(at)], spot).toBeGreaterThanOrEqual(SPAWN_CLEARANCE)
        expect(openOf(id)[cellOf(at)], spot).not.toBe(UNREACHED)
      }
    }
  }
  expect(altars).toBe(Object.keys(ALTAR_WAVES).length)
})

test('큰풀무의 몸통은 벽에 붙어 뒤로 돌아가지 못한다', () => {
  const RADIUS = 1.6
  const open = openOf('stage.coldRidge')
  const { x, z } = BELLOWS_BODY
  expect(open[cellOf({ x, z: z - RADIUS - 0.7 })]).toBe(UNREACHED)
  expect(open[cellOf({ x, z: z + RADIUS + 0.7 })]).not.toBe(UNREACHED)
})

describe('높이', () => {
  /** 몸이 서는 칸의 높이. 벽에 붙은 칸은 뺀다 */
  const heightsOf = (id: StageId): number[] => {
    const { clearance, heightAt } = openStage(id)
    return [...openOf(id).keys()]
      .filter((cell) => openOf(id)[cell] !== UNREACHED && clearance[cell] >= 2)
      .map((cell) => heightAt(middleOf(cell).x, middleOf(cell).z))
  }

  test('못골은 낮고 평평하며 발목 물을 걷는다', () => {
    const heights = heightsOf('stage.pond')
    expect(heights.reduce((a, b) => Math.max(a, b))).toBeLessThan(0.6)
    const wet = heights.filter((each) => each < POND_WATER_LEVEL).length / heights.length
    expect(wet).toBeGreaterThan(0.05)
    expect(wet).toBeLessThan(0.35)
  })

  test('찌끼벌의 걷는 땅은 수렁의 겉면보다 높다', () => {
    const low = heightsOf('stage.slagFlat').reduce((a, b) => Math.min(a, b))
    expect(low).toBeGreaterThan(SLAG_MIRE_LEVEL + 0.1)
  })

  test('식은 능선은 열 단이고 단마다 오르는 곳이 있다', () => {
    const open = openOf('stage.coldRidge')
    const { heightAt } = openStage('stage.coldRidge')
    const tier = (cell: number) => {
      const { x, z } = middleOf(cell)
      return (heightAt(x, z) - 0.4) / TERRACE
    }
    const land = [...open.keys()].filter((cell) => open[cell] !== UNREACHED)
    const tiers = new Map(land.map((cell) => [cell, tier(cell)]))
    const ramps = Array.from({ length: 10 }, (_, low) => {
      const middle = new Set(
        land.filter((cell) => {
          const at = tiers.get(cell) ?? 0
          return at > low + 0.3 && at < low + 0.7
        }),
      )
      let count = 0
      // 단의 허리에서 이어진 칸을 한 묶음으로 센다. 아래와 위로 모두 나가야 오르는 곳이다
      while (middle.size > 0) {
        const [first] = middle
        middle.delete(first)
        const queue = [first]
        let [down, up] = [false, false]
        for (const cell of queue) {
          for (const next of [cell - 1, cell + 1, cell - SIZE, cell + SIZE]) {
            if (middle.delete(next)) queue.push(next)
            const at = tiers.get(next)
            if (at === undefined) continue
            if (at <= low + 0.3) down = true
            else if (at >= low + 0.7) up = true
          }
        }
        if (down && up) count += 1
      }
      return count
    })
    expect(Math.min(...ramps)).toBeGreaterThanOrEqual(1)
  })
})

test('첫 장면을 감싸는 셋이 화면 안에 선다', () => {
  const { start, trees = [] } = STAGE_MAPS['stage.pond'].layout
  const inFrame = trees.filter(({ x, z }) => {
    const [dx, dz] = [x - start.x, z - start.z]
    const [right, up] = [(dx + dz) * Math.SQRT1_2, (dx - dz) * Math.SQRT1_2]
    return Math.abs(right) < 8.6 + 0.3 * up && up > -4 && up < 8
  })
  expect(inFrame.length).toBeGreaterThanOrEqual(3)
})

describe.each(STAGE_IDS)('%s의 몸', (id) => {
  const { layout } = STAGE_MAPS[id]

  test('어느 종에서 열어도 구조물 밖에 선다', () => {
    const world = openStage(id)
    for (const { kind, poi } of layout.usables ?? []) {
      if (kind !== 'bell') continue
      const { player } = createSim({ runSeed: 7, world, save: stageSave(id, { did: [poi] }) }).view
      expect(
        distance(player, layout.pois.find((each) => each.id === poi)?.at ?? layout.start),
      ).toBeLessThan(9)
      for (const each of world.colliders) {
        expect(distanceToCollider(player, each), poi).toBeGreaterThan(PLAYER_RADIUS - 0.02)
      }
    }
  })

  test('나무 안으로 옮겨져도 밀려난다', () => {
    const world = openStage(id)
    const stems = (layout.trees ?? []).filter(({ kind }) => kind !== 'waterReed')
    const sim = createSim({ runSeed: 7, world, save: stageSave(id) })
    const stuck: string[] = []
    for (const { x, z, kind } of stems.filter((_, i) => i % 12 === 0)) {
      sim.step([{ type: 'debug', op: 'teleport', x: x + 0.1, z }])
      for (let tick = 0; tick < 3; tick++) sim.step([{ type: 'debug', op: 'kill' }])
      sim.drainEvents()
      const { player } = sim.view
      if (world.colliders.some((each) => distanceToCollider(player, each) < PLAYER_RADIUS - 0.03))
        stuck.push(`${kind} (${x}, ${z})`)
    }
    expect(stuck).toEqual([])
  })

  test('어귀에서 끝 보스의 앞까지 걸어서 간다', () => {
    const world = openStage(id)
    const boss = layout.pois.find((each) => each.id === STAGES[id].yard)
    const save = stageSave(id)
    save.world.coldGateOpen = true
    const sim = createSim({ runSeed: 1, world, save })
    // 옛 종지기는 계단 아래에 있다. 길에 선 아치의 사이가 좁아 벽에 붙어 지난다
    const route = boss
      ? routeTo(world, sim.view.player, standOf(layout, boss), { reach: 4, off: 2 })
      : routeTo(world, sim.view.player, STREET_GATE, { reach: 10, off: 1 })
    const seconds = walk(sim, route)
    expect(seconds).not.toBeNull()
    // 한 땅을 가로지르는 데 1분에서 5분이다
    expect(seconds).toBeGreaterThan(50)
    expect(seconds).toBeLessThan(300)
  }, 60_000)
})
