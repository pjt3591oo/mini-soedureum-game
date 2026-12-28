// 닫힌 안쪽 둘레길, 찌끼벌, 식은 능선의 배치(02의 2.4·4.3·4.4·9.6절). 전체 규칙은 `pond.test.ts`의 월드 검증기가 함께 본다.
import { beforeAll, describe, expect, test } from 'vitest'
import { FOREST_PACKS } from '../../src/data/world/forestPacks.ts'
import { PIT_RADIUS, PITS, type PitName } from '../../src/data/world/outerTerrain.ts'
import { POND_PACKS } from '../../src/data/world/pondPacks.ts'
import { RIDGE_PACKS } from '../../src/data/world/ridgePacks.ts'
import {
  BELLOWS_ANVILS,
  BELLOWS_BODY,
  BELLOWS_YARD_GATE,
  BELLOWS_YARD_MOUTH,
  RIDGE_POIS,
  RIDGE_USABLES,
  RIDGE_WAVE_SPOTS,
} from '../../src/data/world/ridgePlaces.ts'
import { BELLOWS_YARD, TERRACE } from '../../src/data/world/ridgeTerrain.ts'
import { SLAG_PACKS } from '../../src/data/world/slagPacks.ts'
import {
  KEEPER_YARD_GATE,
  KEEPER_YARD_MOUTH,
  SLAG_POIS,
  SLAG_USABLES,
  SLAG_WAVE_SPOTS,
} from '../../src/data/world/slagPlaces.ts'
import { KEEPER_YARD, SLAG_MIRE_LEVEL } from '../../src/data/world/slagTerrain.ts'
import { VALLEY_LAYOUT } from '../../src/data/world/valleyLayout.ts'
import type { HandPackDef, HandPackMember } from '../../src/data/world/worldDef.ts'
import { TICKS_PER_SEC } from '../../src/shared/constants.ts'
import { hash } from '../../src/shared/hash.ts'
import type { EnemyId, Medium } from '../../src/shared/ids.ts'
import { angleDelta, distance, toRadians } from '../../src/shared/math.ts'
import type { MoveDir, Vec2 } from '../../src/shared/types.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { sampleLine } from '../../src/sim/world/geometry.ts'
import { BLOCK } from '../../src/sim/world/ground.ts'
import { SPAWN_CLEARANCE } from '../../src/sim/world/packs.ts'
import { flood, UNREACHED } from '../../src/sim/world/reach.ts'
import { createPondWorld } from './pondWorld.ts'
import { withoutMinors } from './worldFixture.ts'
import { findLeak } from './worldLeaks.ts'
import { reachWith } from './worldRules.ts'

const layout = VALLEY_LAYOUT
const { size, start } = layout
const cellOf = ({ x, z }: Readonly<Vec2>) => Math.floor(z) * size + Math.floor(x)
const middleOf = (cell: number) => ({ x: (cell % size) + 0.5, z: Math.floor(cell / size) + 0.5 })
const COURTYARD = { x: 512, z: 595 }

/** 숲을 끝낸 저장이 아는 숲(M3a)의 해시. 숲을 일부러 고쳤을 때만 바꾼다 */
const FOREST_AS_MADE = {
  // 서쪽 고개, 숯막 비문, 재 덮인 굴을 더했다
  heights: 1010646846,
  // 길가에 나무를 세웠다(wayTrees.ts). 땅과 무리는 그대로다
  walkable: 2170900993,
  structures: 3190921699,
  spawns: 2787789673,
}

let world: GeneratedWorld
let steps: Int32Array
beforeAll(() => {
  world = createPondWorld()
  steps = reachWith(world, { slain: [], holding: false, coldGateOpen: true })
}, 120_000)

const near = (list: Int32Array, at: Readonly<Vec2>, reach: number) => {
  for (let j = -reach; j <= reach; j++) {
    for (let i = -reach; i <= reach; i++) {
      if (Math.hypot(i, j) > reach) continue
      if (list[cellOf({ x: at.x + i, z: at.z + j })] !== UNREACHED) return true
    }
  }
  return false
}
const regionOf = (cell: number) => layout.regions[world.region[cell]].id
/** 걷는 땅의 칸. 벌, 능선, 둘레길의 새로 연 토막 */
const isSlag = (cell: number) => regionOf(cell) === 'region.slagFlat'
const isRidge = (cell: number) => regionOf(cell) === 'region.coldRidge'
const isRing = (cell: number) => {
  const { x, z } = middleOf(cell)
  return regionOf(cell) === 'region.greatFoundry' && (z < 480 || (x > 560 && z < 640))
}

test('숲의 땅과 구조물, 먼저 놓은 무리의 순번과 저장 번호가 그대로다', () => {
  const cells = [...world.region.keys()].filter((cell) => world.region[cell] === 1)
  const top = (cell: number) => world.heights[Math.floor(cell / size) * (size + 1) + (cell % size)]
  const older = POND_PACKS.length + FOREST_PACKS.length
  expect({
    heights: hash(cells.map((cell) => top(cell).toFixed(5)).join()),
    walkable: hash(cells.map((cell) => (world.blocked[cell] === 0 ? 1 : 0)).join('')),
    structures: hash(
      JSON.stringify(world.structures.filter((each) => world.region[cellOf(each)] === 1)),
    ),
    spawns: hash(JSON.stringify(withoutMinors(world.spawns.slice(0, older)))),
  }).toEqual(FOREST_AS_MADE)
  // 뒤에 더한 무리가 앞의 번호를 다시 쓰지 않는다
  expect(new Set(world.spawns.map(({ id }) => id)).size).toBe(world.spawns.length)
})

describe('못골을 지난 뒤의 순서', () => {
  const YARDS = [
    { boss: 'boss.charMother', poi: 'poi.charYard' },
    { boss: 'boss.cauldronKeeper', poi: 'poi.keeperYard' },
    { boss: 'boss.greatBellows', poi: 'poi.bellowsYard' },
  ] as const
  const yardOf = ({ boss }: (typeof YARDS)[number]) => {
    const found = layout.pois.find((each) => each.boss === boss)
    if (!found) throw new Error(`터가 없다: ${boss}`)
    return found
  }
  const SETS = Array.from({ length: 8 }, (_, bits) => YARDS.filter((_, i) => (bits >> i) & 1))
  const STATES = SETS.flatMap((slain) =>
    (slain.length > 0 ? [false, true] : [false]).map((holding) => ({
      name: `꺾음 [${slain.map(({ boss }) => boss.slice(5)).join(', ')}]${holding ? ', 쐐기를 듦' : ''}`,
      ...{ slain: slain.map(({ boss }) => boss), holding },
    })),
  )

  test.each(STATES)('$name', ({ slain, holding }) => {
    const list = reachWith(world, { slain, holding, coldGateOpen: true })
    for (const yard of YARDS) {
      const { at } = yardOf(yard)
      // 쐐기를 든 동안에는 아직 꺾지 않은 터가 닫힌다
      const isOpen = !holding || slain.includes(yard.boss)
      expect(near(list, at, 3), yard.boss).toBe(isOpen)
    }
    // 안뜰은 셋을 다 박아야 열린다. 먼동종은 몸이 가운데를 막아 그 옆까지 본다
    const yardOpen = slain.length === 3 && !holding
    const driven = slain.length - (holding ? 1 : 0)
    for (const { id, kind, at, behind } of layout.pois) {
      if (kind === 'foremanYard') continue
      const bank = layout.banks.find((each) => each.id === behind)
      const isOpen = !bank || (behind === 'bank.courtyard' ? yardOpen : driven >= 3 - bank.clearsAt)
      // 굴은 가운데가 흙벽이라 끝 칸을 본다
      const spot = kind === 'moldPit' ? PITS[id.slice(4) as PitName].rooms.slice(-1)[0] : at
      expect(near(list, spot, kind === 'greatBell' ? 7 : 3), id).toBe(isOpen)
    }
    // 쐐기문의 받침 앞에는 늘 설 수 있다
    for (const x of [490, 498, 522]) expect(near(list, { x, z: 617 }, 3)).toBe(true)
    expect(near(list, COURTYARD, 1)).toBe(yardOpen)
  })

  test('둘레길이 닫힌 고리다', () => {
    // 어느 한쪽이 막혀도 반대로 돌아 어귀에 닿는다
    for (const [x, z] of [
      [405, 565],
      [418, 435],
      [607, 435],
      [607, 590],
    ]) {
      const cut = world.blocked.slice()
      for (let j = -40; j <= 40; j++) {
        for (let i = -40; i <= 40; i++) if (Math.hypot(i, j) < 34) cut[(z + j) * size + x + i] = 1
      }
      const list = flood(cut, size, start)
      for (const at of [
        { x: 512, z: 380 },
        { x: 650, z: 514 },
        { x: 370, z: 512 },
      ]) {
        expect(near(list, at, 2), `(${x}, ${z})를 막고 (${at.x}, ${at.z})`).toBe(true)
      }
    }
  })
})

describe.each([
  ['솥지기', KEEPER_YARD_GATE, KEEPER_YARD, KEEPER_YARD_MOUTH],
  ['큰풀무', BELLOWS_YARD_GATE, BELLOWS_YARD, BELLOWS_YARD_MOUTH],
] as const)('%s의 터', (_, gate, yard, mouth) => {
  /** 터의 가운데에는 모루가 설 수 있어 그 옆을 본다 */
  const inner = { x: yard.x, z: yard.z + 6 }

  test('들어가는 곳이 문 하나뿐이고 새는 틈이 없다', () => {
    const gateCells = new Uint8Array(world.blocked.length)
    for (const cell of world.gateCells[gate.id]) gateCells[cell] = 1
    const inside = flood(world.blocked, size, start, gateCells)
    expect(inside[cellOf(inner)]).toBe(UNREACHED)
    expect(inside[cellOf(mouth)]).not.toBe(UNREACHED)
    const closed = { gates: new Set([gate.id]), gateCells }
    expect(findLeak(world, closed, inside, flood(world.blocked, size, start))).toBeNull()
  })

  test('반경 19 m가 비었고 어귀는 싸움이 풀리는 거리에 있다', () => {
    const solid = gate === BELLOWS_YARD_GATE ? BELLOWS_ANVILS : []
    for (let j = -19; j <= 19; j++) {
      for (let i = -19; i <= 19; i++) {
        const at = { x: yard.x + i, z: yard.z + j }
        // 큰풀무의 북쪽은 풀무가 박힌 벽이다
        if (Math.hypot(i, j) > 19 || (solid.length > 0 && at.z < 73)) continue
        if (solid.some((each) => distance(each, at) < 2.2)) continue
        expect(steps[cellOf(at)], `${i}, ${j}`).not.toBe(UNREACHED)
      }
    }
    expect(distance(mouth, yard)).toBeGreaterThan(yard.radius + 3)
    expect(distance(mouth, gate.at)).toBeCloseTo(3.4, 0)
  })
})

test('큰풀무의 몸통은 벽에 붙어 뒤로 돌아가지 못한다', () => {
  const RADIUS = 1.6
  expect(steps[cellOf({ x: BELLOWS_BODY.x, z: BELLOWS_BODY.z - RADIUS - 0.7 })]).toBe(UNREACHED)
  expect(steps[cellOf({ x: BELLOWS_BODY.x, z: BELLOWS_BODY.z + RADIUS + 0.7 })]).not.toBe(UNREACHED)
})

describe('막힌 까닭', () => {
  const AROUND = Array.from({ length: 8 }, (_, i) => [
    Math.cos((i * Math.PI) / 4),
    Math.sin((i * Math.PI) / 4),
  ])

  test('걷는 땅의 가장자리마다 수렁이나 골이 파였거나, 둔덕이 솟았거나, 구조물이 서 있다', () => {
    const { blocked, heightAt, structures } = world
    steps.forEach((step, cell) => {
      if (step === UNREACHED || !(isSlag(cell) || isRidge(cell) || isRing(cell))) return
      const at = middleOf(cell)
      for (const [dx, dz] of [
        ...([[-1, 0] as const, [1, 0] as const] as const),
        ...([[0, -1] as const, [0, 1] as const] as const),
      ]) {
        const foot = { x: at.x + dx, z: at.z + dz }
        const bits = blocked[cellOf(foot)]
        if (bits === 0 || (bits & (BLOCK.solid | BLOCK.barrier)) !== 0) continue
        const change = Math.max(
          ...AROUND.flatMap(([c, s]) =>
            [2, 4].map((far) =>
              Math.abs(heightAt(foot.x + far * c, foot.z + far * s) - heightAt(at.x, at.z)),
            ),
          ),
        )
        // 비탈의 옆은 단의 허리라 반 단쯤에서 갈린다
        const isMarked = change > TERRACE / 3 || structures.some((each) => distance(each, foot) < 4)
        expect(isMarked, `(${at.x}, ${at.z}) → (${dx}, ${dz}), ${change.toFixed(2)} m`).toBe(true)
      }
    })
  })

  test('굴의 둑은 제 단까지 막히고, 둑 앞까지는 간다', () => {
    const all = ['boss.charMother', 'boss.cauldronKeeper', 'boss.greatBellows'] as const
    for (const [id, front, need] of [
      ['slagPit', { x: 884, z: 768 }, 1],
      ['ridgePit', { x: 340, z: 125 }, 2],
    ] as const) {
      const { center } = PITS[id]
      for (const count of [0, 1, 2, 3]) {
        const state = { slain: all.slice(0, count), holding: false, coldGateOpen: true }
        const list = reachWith(world, state)
        expect(near(list, front, 3), id).toBe(true)
        const inside = list.some(
          (step, cell) => step !== UNREACHED && distance(middleOf(cell), center) < PIT_RADIUS,
        )
        expect(inside, `${id} ${count}`).toBe(count >= need)
      }
    }
  })
})

describe('지형', () => {
  test('벌의 높이차는 3 m 안이고 걷는 땅은 수렁의 겉면보다 높다', () => {
    const heights: number[] = []
    steps.forEach((step, cell) => {
      if (step === UNREACHED || !isSlag(cell) || world.clearance[cell] < 2) return
      const { x, z } = middleOf(cell)
      heights.push(world.heightAt(x, z))
    })
    const low = heights.reduce((a, b) => Math.min(a, b))
    const high = heights.reduce((a, b) => Math.max(a, b))
    expect(high - low).toBeLessThan(3)
    expect(low).toBeGreaterThan(SLAG_MIRE_LEVEL + 0.1)
    // 언덕이 있다고 할 만큼은 오르내린다
    expect(high - low).toBeGreaterThan(1)
  })

  test('능선은 다섯 단이고, 단마다 오르는 곳이 둘 이상이다', () => {
    const tier = (cell: number) => {
      const { x, z } = middleOf(cell)
      return (world.heightAt(x, z) - 0.4) / TERRACE
    }
    const land = [...steps.keys()].filter(
      (cell) =>
        steps[cell] !== UNREACHED && (isRidge(cell) || (isRing(cell) && middleOf(cell).z < 385)),
    )
    for (let low = 0; low < 4; low++) {
      const isMid = (cell: number) => tier(cell) > low + 0.3 && tier(cell) < low + 0.7
      const middle = new Set(land.filter(isMid))
      let ramps = 0
      // 단의 허리에서 이어진 칸을 한 묶음으로 센다. 아래와 위로 모두 나가야 오르는 곳이다
      while (middle.size > 0) {
        const [first] = middle
        middle.delete(first)
        const queue = [first]
        let [down, up] = [false, false]
        for (const cell of queue) {
          for (const next of [cell - 1, cell + 1, cell - size, cell + size]) {
            if (middle.delete(next)) queue.push(next)
            else if (steps[next] !== UNREACHED && !isMid(next)) {
              if (tier(next) <= low + 0.3) down = true
              else up = true
            }
          }
        }
        if (down && up) ramps += 1
      }
      expect(ramps, `${low}단에서 ${low + 1}단`).toBeGreaterThanOrEqual(2)
    }
  })
})

describe('무리', () => {
  const total = (list: readonly HandPackDef[]) => list.flatMap(({ members }) => members)
  const share = (list: readonly HandPackMember[], pick: Partial<HandPackMember>) =>
    list.filter(
      ({ enemy, medium }) => enemy === (pick.enemy ?? enemy) && medium === (pick.medium ?? medium),
    ).length / list.length
  /** 02의 4절 표에서 7%포인트 안 */
  const nearTable = (list: readonly HandPackMember[], table: readonly [EnemyId, number][]) => {
    for (const [enemy, middle] of table) {
      const actual = share(list, { enemy })
      expect(Math.abs(actual - middle), `${enemy} ${actual.toFixed(2)}`).toBeLessThan(0.07)
    }
  }
  const inRegion = (list: readonly HandPackDef[], id: string) =>
    list.filter(({ at }) => regionOf(cellOf(at)) === id)

  test('설 수 있는 자리에 서고 둘레에 싸울 자리가 있다', () => {
    for (const { id, at, members } of [...SLAG_PACKS, ...RIDGE_PACKS]) {
      for (const { enemy, dx, dz } of members) {
        const cell = cellOf({ x: at.x + dx, z: at.z + dz })
        // 덩이쇠는 반경 0.8 m가 넘어 한 칸 폭의 틈에 끼인다
        const wanted = enemy === 'enemy.lump' ? 3 : SPAWN_CLEARANCE
        expect(world.clearance[cell], `${id} ${enemy} ${dx}, ${dz}`).toBeGreaterThanOrEqual(wanted)
        expect(steps[cell], id).not.toBe(UNREACHED)
      }
      let cells = 0
      for (let j = -12; j <= 12; j++) {
        for (let i = -12; i <= 12; i++) {
          if (Math.hypot(i, j) > 12) continue
          if (steps[cellOf({ x: at.x + i, z: at.z + j })] !== UNREACHED) cells += 1
        }
      }
      // 반경 12 m 원(441칸)의 6할
      expect(cells, id).toBeGreaterThan(265)
    }
  })

  test('쇠침꾼은 언덕 위의 하나로 처음 만난다', () => {
    const onWay = SLAG_PACKS.findIndex(({ members }) =>
      members.some(({ enemy }) => enemy === 'enemy.needler'),
    )
    const { id, at, members } = SLAG_PACKS[onWay]
    expect(id).toBe('pack.firstNeedler')
    const needlers = members.filter(({ enemy }) => enemy === 'enemy.needler')
    expect(needlers).toHaveLength(1)
    const [{ dx, dz }] = needlers
    const above = world.heightAt(at.x + dx, at.z + dz) - world.heightAt(at.x, at.z + 6)
    expect(above).toBeGreaterThan(1.2)
  })

  test('벌의 구성은 02의 규칙을 지킨다', () => {
    const packs = inRegion(SLAG_PACKS, 'region.slagFlat')
    const all = total(SLAG_PACKS)
    // 기름 65, 재 35. 비틀 45, 뚜껑 25, 튐쇠 10, 쇠침 20
    expect(share(all, { medium: 'oil' })).toBeGreaterThan(0.6)
    expect(share(all, { medium: 'oil' })).toBeLessThan(0.7)
    expect(all.every(({ medium }) => medium !== 'water')).toBe(true)
    nearTable(all, [
      ['enemy.shambler', 0.45],
      ['enemy.lidbearer', 0.25],
      ['enemy.lunger', 0.1],
      ['enemy.needler', 0.2],
    ])
    const elites = total(packs).filter(({ elite }) => elite)
    expect(elites).toHaveLength(5)
    expect(elites.filter(({ enemy }) => enemy === 'enemy.lump')).toHaveLength(2)
    expect(packs.filter(({ poi }) => !poi).length).toBeGreaterThanOrEqual(10)
  })

  test('능선의 구성은 02의 규칙을 지킨다', () => {
    const packs = inRegion(RIDGE_PACKS, 'region.coldRidge')
    const all = total(RIDGE_PACKS)
    // 물 40, 기름 40, 재 20. 비틀 35, 뚜껑 20, 튐쇠 20, 쇠침 25
    const medium = (name: Medium) => share(all, { medium: name })
    expect(Math.abs(medium('water') - 0.4)).toBeLessThan(0.05)
    expect(Math.abs(medium('oil') - 0.4)).toBeLessThan(0.05)
    expect(Math.abs(medium('ash') - 0.2)).toBeLessThan(0.05)
    nearTable(all, [
      ['enemy.shambler', 0.35],
      ['enemy.lidbearer', 0.2],
      ['enemy.lunger', 0.2],
      ['enemy.needler', 0.25],
    ])
    const elites = total(packs).filter(({ elite }) => elite)
    expect(elites).toHaveLength(5)
    expect(elites.filter(({ enemy }) => enemy === 'enemy.lump')).toHaveLength(1)
    expect(total(inRegion(RIDGE_PACKS, 'region.greatFoundry')).filter((m) => m.elite)).toHaveLength(
      2,
    )
    // 식힘 정예는 아직 어디에도 없다. 바람 구간에는 앞으로도 두지 않는다
    expect(all.every(({ elite }) => elite === undefined || elite === 'elite.echoing')).toBe(true)
  })

  test('보스의 어귀는 무리에서 떨어져 있다', () => {
    for (const mouth of [KEEPER_YARD_MOUTH, BELLOWS_YARD_MOUTH]) {
      for (const { id, at } of [...SLAG_PACKS, ...RIDGE_PACKS]) {
        expect(distance(at, mouth), id).toBeGreaterThan(28)
      }
    }
  })

  test('파도와 물건의 자리에 닿는다', () => {
    for (const at of [...SLAG_WAVE_SPOTS, ...RIDGE_WAVE_SPOTS]) {
      expect(world.clearance[cellOf(at)], `(${at.x}, ${at.z})`).toBeGreaterThanOrEqual(2)
      expect(steps[cellOf(at)]).not.toBe(UNREACHED)
    }
    const kinds = ['altar', 'bell', 'bell', 'chest', 'chest', 'vat']
    expect(SLAG_USABLES.map(({ kind }) => kind).sort()).toEqual(kinds)
    expect(RIDGE_USABLES.map(({ kind }) => kind).sort()).toEqual(kinds)
    for (const { poi, x, z } of [...SLAG_USABLES, ...RIDGE_USABLES]) {
      expect(near(steps, { x, z }, 2), poi).toBe(true)
    }
    expect([...SLAG_POIS, ...RIDGE_POIS]).toHaveLength(14)
  })
})

describe('걸어 보기', () => {
  const DIRECTIONS = Array.from({ length: 8 }, (_, i) => toRadians(315 + 45 * i))
  /** 길의 점을 차례로 밟는 데 걸린 초. 길만 재므로 깨어난 무리는 바로 치운다. 막히면 null */
  function walk(points: readonly Vec2[], limitSeconds = 260): number | null {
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
  const [ring, eastern, slagPath, northern, ridgePath, outer] = layout.roads.slice(7)
  const GATE_BELL = { x: 528.5, z: 628 }
  const WEDGE_SPOT = { x: 512, z: 613.5 }
  const eastHalf = ring.points.slice(ring.points.findIndex(({ x }) => x === 637)).toReversed()
  const westHalf = ring.points.slice(0, ring.points.findIndex(({ z }) => z === 387) + 1)
  const toSlag = [GATE_BELL, ...eastHalf, ...eastern.points.slice(1)]
  const toRidge = [
    GATE_BELL,
    ...layout.roads[2].points.slice(1),
    ...westHalf.slice(1),
    ...northern.points.slice(1),
  ]

  test('쐐기문 종에서 솥지기의 어귀까지 갔다가 받침으로 되돌아온다', () => {
    const there = walk(toSlag) ?? Number.NaN
    const back = walk([...toSlag.toReversed(), WEDGE_SPOT]) ?? Number.NaN
    // 길은 790 m쯤이다. 6.8 m/s로 116초 남짓이고 여덟 방향으로 걸어 조금 더 걸린다
    for (const seconds of [there, back]) {
      expect(seconds).toBeGreaterThan(101)
      expect(seconds).toBeLessThan(150)
    }
  })

  test('쐐기문 종에서 큰풀무의 어귀까지 갔다가 받침으로 되돌아온다', () => {
    const there = walk(toRidge) ?? Number.NaN
    const back = walk([...toRidge.toReversed(), WEDGE_SPOT]) ?? Number.NaN
    for (const seconds of [there, back]) {
      expect(seconds).toBeGreaterThan(132)
      expect(seconds).toBeLessThan(190)
    }
  })

  test('쐐기문 종에서 굴뚝 종까지 한 분, 돌층 종까지 한 분 반 안이다', () => {
    const slag = [...toSlag.slice(0, eastHalf.length + 2), { x: 724, z: 508 }]
    const ridge = [...toRidge.slice(0, toRidge.findIndex(({ z }) => z === 312) + 1)]
    expect(walk([...slag]) ?? 99).toBeLessThan(60)
    expect(walk([...ridge, { x: 516, z: 304 }]) ?? 99).toBeLessThan(90)
  })

  test('샛길과 바깥 둘레길의 끝까지 닿는다', () => {
    expect(walk([...slagPath.points, { x: 879, z: 711 }])).not.toBeNull()
    expect(walk([...ridgePath.points, { x: 306, z: 160 }])).not.toBeNull()
    expect(walk(outer.points)).not.toBeNull()
  })

  test.each([
    ['boss.cauldronKeeper', KEEPER_YARD_MOUTH, { x: 899, z: 233 }],
    ['boss.greatBellows', BELLOWS_YARD_MOUTH, { x: 733, z: 97 }],
  ] as const)('어귀에서 터로 들어서면 %s가 선다', (boss, mouth, inside) => {
    const sim = createSim({ runSeed: 1, world })
    sim.step([{ type: 'debug', op: 'teleport', ...mouth }])
    expect(sim.view.boss).toBeNull()
    sim.step([{ type: 'debug', op: 'teleport', ...inside }])
    for (let i = 0; i < 30; i++) sim.step([])
    expect(sim.view.boss?.id).toBe(boss)
  })
})
