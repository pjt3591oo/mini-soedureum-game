// 거푸골의 실제 배치(02의 2·4.1절)를 월드 검증기와 sim으로 본다. 여기서는 전체 규칙과 못골,
// 쐐기문 앞마당을 본다. 숯막 숲은 `forest.test.ts`, 찌끼벌과 식은 능선은 `slagRidge.test.ts`가 본다.
import { beforeAll, describe, expect, test } from 'vitest'
import { POND_PACKS } from '../../src/data/world/pondPacks.ts'
import { POND_PROPS, POND_WAVE_SPOTS } from '../../src/data/world/pondPlaces.ts'
import { POND_WATER_LEVEL } from '../../src/data/world/pondTerrain.ts'
import { VALLEY_LAYOUT } from '../../src/data/world/valleyLayout.ts'
import { VALLEY_TERRAINS } from '../../src/data/world/valleyTerrain.ts'
import { TICKS_PER_SEC } from '../../src/shared/constants.ts'
import { hash } from '../../src/shared/hash.ts'
import { angleDelta, distance, toRadians } from '../../src/shared/math.ts'
import type { MoveDir, Vec2 } from '../../src/shared/types.ts'
import { createSim } from '../../src/sim/sim.ts'
import { type GeneratedWorld, generateWorld } from '../../src/sim/world/generate.ts'
import { sampleLine } from '../../src/sim/world/geometry.ts'
import { BLOCK } from '../../src/sim/world/ground.ts'
import { SPAWN_CLEARANCE, START_CLEAR } from '../../src/sim/world/packs.ts'
import { flood, UNREACHED } from '../../src/sim/world/reach.ts'
import { withoutMinors } from './worldFixture.ts'
import { findLeak } from './worldLeaks.ts'
import { checkReferences, checkWorld, hashWorld } from './worldRules.ts'

const layout = VALLEY_LAYOUT
const terrains = VALLEY_TERRAINS
/**
 * 꺾은 수와 쐐기를 들었는지마다 닿는 POI(01의 14절). 못골 다섯, 쐐기문 종, 세 지역이 일곱씩, 비문 넷, 고개 제단 둘,
 * 둘레길 굴이다. 쐐기를 들면 아직 꺾지 않은 도편수의 터가 닫힌다. 하나를 박으면 재 덮인 굴과 찌끼 굴이, 둘이면
 * 얼음 굴이, 셋이면 안뜰의 셋이 더 열린다
 */
const reach = {
  ...{ '0-': 34, '1+': 32, '1-': 36 },
  ...{ '2+': 35, '2-': 37, '3+': 37, '3-': 40 },
}
const { size, start } = layout

const cellOf = ({ x, z }: Readonly<Vec2>) => Math.floor(z) * size + Math.floor(x)
const cover = (made: GeneratedWorld, ids: readonly string[]) => {
  const closed = new Uint8Array(made.blocked.length)
  for (const id of ids) for (const cell of made.gateCells[id]) closed[cell] = 1
  return closed
}

/** 쐐기문 앞마당. 경사만으로 막힌다 */
const isForecourt = (cell: number) => {
  const [x, z] = [cell % size, Math.floor(cell / size)]
  return (
    layout.regions[world.region[cell]].id === 'region.greatFoundry' &&
    x >= 474 &&
    x <= 556 &&
    z >= 600
  )
}

/** 숯막 숲을 더하기 전에 만든 못골(M2)의 해시. 못골을 일부러 고쳤을 때만 바꾼다 */
const POND_AS_MADE = {
  // 빨래터 비문으로 가는 둑길을 더했다
  heights: 82365316,
  // 물목 마을의 가게가 서고, 종 둘레에 큰 살림 아홉을 더 놓았다. 북쪽 언덕 밑에 깊은 거푸집의 입구 하나를 더했다
  // 빈터의 북쪽에 의뢰판을 세웠다(02의 3.3절)
  // 길가에 나무를 세웠다(wayTrees.ts). 땅과 무리는 그대로다
  walkable: 3635213506,
  structures: 2430617864,
  spawns: 2345339584,
}

let world: GeneratedWorld
/** 문을 모두 연 채움과, 이번 판처럼 쐐기문만 닫은 채움 */
let open: Int32Array
let played: Int32Array
beforeAll(() => {
  world = generateWorld(layout, { terrains })
  open = flood(world.blocked, size, start)
  played = flood(world.blocked, size, start, cover(world, ['gate.wedge']))
})

describe('월드 검증기', () => {
  test('가리키는 것이 모두 있다', () => {
    expect(checkReferences(layout, { terrains })).toEqual([])
  })

  test('두 번 만들면 같다', () => {
    expect(hashWorld(generateWorld(layout, { terrains }))).toBe(hashWorld(world))
  })

  test('손으로 놓은 무리로 규칙을 모두 지킨다', () => {
    expect(checkWorld(world, { reach })).toEqual([])
  })

  test('손으로 놓은 무리를 빼고 생성기가 뽑아도 지킨다', () => {
    const { handPacks: _, ...drawn } = layout
    expect(checkWorld(generateWorld(drawn, { terrains }), { reach })).toEqual([])
  })

  test('지역을 더해도 못골의 땅, 구조물, 무리의 번호가 그대로다', () => {
    // 무리의 번호는 저장에 들어가고 순번은 재생성을 가른다
    const mine = <T extends Vec2>(list: readonly T[]) =>
      list.filter((each) => world.region[cellOf(each)] === 0)
    const cells = [...world.region.keys()].filter((cell) => world.region[cell] === 0)
    const top = (cell: number) =>
      world.heights[Math.floor(cell / size) * (size + 1) + (cell % size)]
    expect({
      heights: hash(cells.map((cell) => top(cell).toFixed(5)).join()),
      walkable: hash(cells.map((cell) => (world.blocked[cell] === 0 ? 1 : 0)).join('')),
      structures: hash(JSON.stringify(mine(world.structures))),
      spawns: hash(JSON.stringify(withoutMinors(world.spawns.slice(0, POND_PACKS.length)))),
    }).toEqual(POND_AS_MADE)
  })
})

describe('문과 둘레', () => {
  test('식은 쇠문이 닫혀 있으면 시작 못을 나가지 못한다', () => {
    const inside = flood(world.blocked, size, start, cover(world, ['gate.cold', 'gate.wedge']))
    const cells = inside.reduce((sum, each) => sum + (each === UNREACHED ? 0 : 1), 0)
    expect(cells).toBeGreaterThan(3000)
    inside.forEach((step, cell) => {
      if (step === UNREACHED) return
      const [x, z] = [cell % size, Math.floor(cell / size)]
      if (x < 296 || x > 422 || z < 900 || z > 975) throw new Error(`(${x}, ${z})로 나간다`)
    })
    const gateCells = cover(world, ['gate.cold', 'gate.wedge'])
    const gates = new Set(['gate.cold', 'gate.wedge'])
    expect(findLeak(world, { gates, gateCells }, inside, open)).toBeNull()
  })

  test('쐐기문이 닫혀 있으면 안뜰에 들지 못한다', () => {
    const gateCells = cover(world, ['gate.wedge'])
    expect(findLeak(world, { gates: new Set(['gate.wedge']), gateCells }, played, open)).toBeNull()
    played.forEach((step, cell) => {
      if (step === UNREACHED) return
      const [x, z] = [(cell % size) + 0.5, Math.floor(cell / size) + 0.5]
      expect(Math.hypot(x - 512, z - 512)).toBeGreaterThan(97)
    })
  })

  test('쐐기문이 닫혀 있어도 다섯 지역의 땅에 모두 닿는다', () => {
    const cells = new Map<string, number>()
    played.forEach((step, cell) => {
      if (step === UNREACHED) return
      const { id } = layout.regions[world.region[cell]]
      cells.set(id, (cells.get(id) ?? 0) + 1)
    })
    for (const { id } of layout.regions) expect(cells.get(id) ?? 0, id).toBeGreaterThan(9000)
  })

  test('쐐기문까지 오르는 길의 양옆 둔덕에 올라설 수 없다', () => {
    played.forEach((step, cell) => {
      if (step === UNREACHED || layout.regions[world.region[cell]].id !== 'region.greatFoundry')
        return
      // 둘레길은 이웃한 지역의 단과 언덕에 이어진다. 앞마당만 본다
      if (!isForecourt(cell)) return
      const height = world.heightAt((cell % size) + 0.5, Math.floor(cell / size) + 0.5)
      expect(height).toBeLessThan(1.5)
    })
  })

  test('못골과 앞마당에서 걷는 땅의 가장자리는 물, 가파른 둔덕, 담장이고 까닭 없이 막힌 칸이 없다', () => {
    const { blocked, region } = world
    played.forEach((step, cell) => {
      if (step === UNREACHED) return
      for (const next of [cell - 1, cell + 1, cell - size, cell + size]) {
        const bits = blocked[next]
        if (bits === 0 || (bits & (BLOCK.solid | BLOCK.slope | BLOCK.barrier)) !== 0) continue
        expect(bits & BLOCK.ground).toBe(BLOCK.ground)
        // 둘레길과 다른 지역의 가장자리는 `forest.test.ts`와 `slagRidge.test.ts`가 본다
        const { id } = layout.regions[region[next]]
        if (id !== 'region.pondVillage' && !isForecourt(next)) continue
        // 남은 것은 깊은 물뿐이고, 물은 못골에만 있다
        expect(id).toBe('region.pondVillage')
      }
    })
  })
})

test('못골의 출구는 하나이고 폭이 14 m다', () => {
  for (let z = 709; z <= 716; z++) {
    let cells = 0
    for (let x = 460; x < 565; x++) if (played[z * size + x] !== UNREACHED) cells += 1
    // 14 m에 걸리는 칸. 칸의 가운데로 세어 하나쯤 다르다
    expect(cells, `z ${z}`).toBeGreaterThanOrEqual(13)
    expect(cells, `z ${z}`).toBeLessThanOrEqual(15)
  }
})

describe('땅', () => {
  const pondCells = () =>
    [...played.keys()].filter((cell) => played[cell] !== UNREACHED && world.region[cell] === 0)
  const middleHeight = (cell: number) =>
    world.heightAt((cell % size) + 0.5, Math.floor(cell / size) + 0.5)

  test('못골은 0.5 m가 넘는 단이 없고, 발목 물은 걸을 수 있다', () => {
    const heights = pondCells().map(middleHeight)
    expect(Math.max(...heights)).toBeLessThan(0.6)
    expect(Math.min(...heights)).toBeGreaterThan(-0.45)
    const wet = heights.filter((each) => each < POND_WATER_LEVEL).length / heights.length
    expect(wet).toBeGreaterThan(0.08)
    expect(wet).toBeLessThan(0.35)
  })

  test('모든 무리 둘레에 싸울 자리가 있다', () => {
    for (const { id, at } of POND_PACKS) {
      let cells = 0
      for (let j = -12; j <= 12; j++) {
        for (let i = -12; i <= 12; i++) {
          if (Math.hypot(i, j) > 12) continue
          if (played[cellOf({ x: at.x + i, z: at.z + j })] !== UNREACHED) cells += 1
        }
      }
      // 반경 12 m 원(441칸)의 6할
      expect(cells, id).toBeGreaterThan(265)
    }
  })
})

describe('손으로 놓은 무리', () => {
  test('설 수 있는 자리에 서고 서로 떨어져 있다', () => {
    for (const { id, at, members } of POND_PACKS) {
      expect(distance(at, start), id).toBeGreaterThanOrEqual(START_CLEAR)
      for (const { dx, dz } of members) {
        const cell = cellOf({ x: at.x + dx, z: at.z + dz })
        expect(world.clearance[cell], id).toBeGreaterThanOrEqual(SPAWN_CLEARANCE)
        expect(played[cell], id).not.toBe(UNREACHED)
      }
    }
  })

  test('동선표의 수와 차례를 지킨다', () => {
    const count = (id: string) => POND_PACKS.find((each) => each.id === id)?.members.length
    expect([count('pack.pondFirst'), count('pack.pondSecond'), count('pack.pondGate')]).toEqual([
      ...[2, 3, 4],
    ])
    // 03의 P1: 길 위 36(샛길의 두 무리는 빼고), 야영지 7과 정예 1
    const total = (list: typeof POND_PACKS) => list.flatMap(({ members }) => members).length
    const onRunner = POND_PACKS.filter(({ id, poi }) => !poi && !id.startsWith('pack.pondPath'))
    expect([onRunner.length, total(onRunner)]).toEqual([9, 36])
    expect(total(POND_PACKS.filter(({ poi }) => poi === 'poi.millCamp'))).toBe(8)
    const first = POND_PACKS[0].members
    expect(first.every(({ medium }) => medium === 'water')).toBe(true)
    // 식은 쇠문 앞까지는 비틀쇠만, 튐쇠는 수차 야영지부터 나온다
    const inOrder = POND_PACKS.map(({ members }) => new Set(members.map(({ enemy }) => enemy)))
    expect(inOrder.slice(0, 4).every((each) => each.size === 1)).toBe(true)
    expect(inOrder.findIndex((each) => each.has('enemy.lidbearer'))).toBe(4)
    expect(inOrder.findIndex((each) => each.has('enemy.lunger'))).toBe(7)
    expect(POND_PACKS.flatMap(({ members }) => members).filter(({ elite }) => elite)).toHaveLength(
      1,
    )
  })
})

test('파도와 물건의 자리가 비어 있다', () => {
  for (const at of POND_WAVE_SPOTS) {
    expect(world.clearance[cellOf(at)]).toBeGreaterThanOrEqual(SPAWN_CLEARANCE)
    expect(played[cellOf(at)]).not.toBe(UNREACHED)
  }
  // 상자와 시렁은 2 m 안에 설 자리가 있어야 쓴다
  for (const { prop, x, z } of POND_PROPS) {
    if (prop !== 'chest' && prop !== 'rattleRack' && prop !== 'quenchVat') continue
    const spots = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
      x: x + 1.7 * Math.cos((i * Math.PI) / 4),
      z: z + 1.7 * Math.sin((i * Math.PI) / 4),
    }))
    expect(
      spots.some((at) => played[cellOf(at)] !== UNREACHED),
      prop,
    ).toBe(true)
  }
})

describe('걸어 보기', () => {
  const DIRECTIONS = Array.from({ length: 8 }, (_, i) => toRadians(315 + 45 * i))

  /** 길의 점을 차례로 밟는다. 길만 재므로 깨어난 무리는 바로 치운다. 닿으면 걸린 틱, 막혀서 `limit`를 넘기면 null */
  function walk(points: readonly Vec2[], opened: boolean, limit: number): number | null {
    const sim = createSim({ runSeed: 1, world })
    const kill = { type: 'debug', op: 'kill' } as const
    if (opened) sim.step([{ type: 'debug', op: 'gate', id: 'gate.cold', open: true }])
    const route = sampleLine(points, false, 3)
    let next = 0
    let last: MoveDir = 0
    for (let tick = 1; tick <= limit; tick++) {
      const { x, z } = sim.view.player
      while (next < route.length && distance({ x, z }, route[next]) < 1.5) next += 1
      if (next === route.length) return tick
      const angle = Math.atan2(route[next].z - z, route[next].x - x)
      const turns = DIRECTIONS.map((each) => Math.abs(angleDelta(each, angle)))
      const dir = (turns.indexOf(Math.min(...turns)) + 1) as MoveDir
      sim.step([
        ...(tick % 10 === 1 ? [kill] : []),
        ...(dir === last ? [] : [{ type: 'move', dir } as const]),
      ])
      last = dir
    }
    return null
  }
  const [runner, path] = layout.roads
  const home = runner.points.toReversed()
  const bell = { x: 528.5, z: 628 }

  test('시작 지점에서 탕도를 따라 쐐기문 종에 닿는다', () => {
    const ticks = walk([...home, bell], true, 200 * TICKS_PER_SEC)
    expect(ticks).not.toBeNull()
    // 628 m를 6.8 m/s로 걸으면 92초다. 여덟 방향으로 걸어 조금 더 걸린다
    expect((ticks ?? 0) / TICKS_PER_SEC).toBeGreaterThan(88)
    expect((ticks ?? 0) / TICKS_PER_SEC).toBeLessThan(110)
  })

  test('식은 쇠문이 닫혀 있으면 막힌다', () => {
    expect(walk([...home, bell], false, 60 * TICKS_PER_SEC)).toBeNull()
  })

  test('샛길로 잔교 종에 닿는다', () => {
    const turn = home.findIndex(({ x, z }) => x === path.points[0].x && z === path.points[0].z)
    const route = [...home.slice(0, turn), ...path.points, { x: 743, z: 901.5 }]
    expect(walk(route, true, 200 * TICKS_PER_SEC)).not.toBeNull()
  })
})
