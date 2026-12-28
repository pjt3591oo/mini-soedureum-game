// 길섶의 나무(02의 2.4절). 걷는 땅에 서서 진짜로 막으므로 싸우고 쓰고 지나는 자리를 비웠는지 본다.
import { beforeAll, describe, expect, test } from 'vitest'
import { BOUNTIES } from '../../src/data/quests.ts'
import { VALLEY_LAYOUT } from '../../src/data/world/valleyLayout.ts'
import { WAY_TREES } from '../../src/data/world/wayTrees.ts'
import { distance } from '../../src/shared/math.ts'
import type { Vec2 } from '../../src/shared/types.ts'
import { createNewSave } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { distanceToLine } from '../../src/sim/world/geometry.ts'
import { ROAD_MARGIN } from '../../src/sim/world/place.ts'
import { createPondWorld } from './pondWorld.ts'

const layout = VALLEY_LAYOUT
let world: GeneratedWorld
beforeAll(() => {
  world = createPondWorld()
})

/** 나무마다 `spots`에서 `keep`(m) 안에 든 것 */
const tooNear = (spots: readonly Readonly<Vec2>[], keep: number) =>
  WAY_TREES.flatMap(({ x, z }) =>
    spots.filter((each) => distance({ x, z }, each) < keep).map((each) => [x, z, each.x, each.z]),
  )

describe('길섶의 나무', () => {
  test('길의 양옆을 비운다', () => {
    const onRoad = WAY_TREES.filter(({ x, z, width }) =>
      layout.roads.some(
        (road) =>
          distanceToLine(x, z, road.points, road.closed) < road.width / 2 + ROAD_MARGIN + width / 2,
      ),
    )
    expect(onRoad).toEqual([])
  })

  test('시작 자리, 시설, 문, 무리, 의뢰의 자리와 보스의 터를 비운다', () => {
    expect(tooNear([layout.start], 5)).toEqual([])
    expect(tooNear(layout.usables ?? [], 4)).toEqual([])
    expect(tooNear(world.spawns, 5)).toEqual([])
    const packs = [...(layout.handPacks ?? []), ...Object.values(BOUNTIES)].map(({ at }) => at)
    expect(tooNear(packs, 8)).toEqual([])
    for (const { at, width } of layout.gates) expect(tooNear([at], width)).toEqual([])
    for (const { at, boss, template } of layout.pois) {
      expect(tooNear([at], boss ? 30 : layout.templates[template].radius + 1)).toEqual([])
    }
    // 지형이 반경 17 m쯤 비어 있는 터다
    expect(
      tooNear(
        (layout.deepYards ?? []).map(({ at }) => at),
        20,
      ),
    ).toEqual([])
  })

  test('첫 장면을 감싸는 셋이 화면 안에 선다', () => {
    const inFrame = WAY_TREES.filter(({ x, z }) => {
      const [dx, dz] = [x - layout.start.x, z - layout.start.z]
      const [right, up] = [(dx + dz) * Math.SQRT1_2, (dx - dz) * Math.SQRT1_2]
      return Math.abs(right) < 8.6 + 0.3 * up && up > -4 && up < 8
    })
    expect(inFrame.length).toBeGreaterThanOrEqual(3)
  })

  test('옛 저장은 줄기 밖에서 열리고, 줄기 안으로 옮겨져도 밀려난다', () => {
    const body = 0.4
    // 저장은 자리를 적지 않는다. 마지막으로 닿은 종 앞에서 연다
    const bells = (layout.usables ?? []).flatMap(({ kind, poi }) => (kind === 'bell' ? [poi] : []))
    for (const poi of bells) {
      const save = createNewSave(7)
      save.bells = { rung: [poi], lastTouched: poi }
      const { player } = createSim({ runSeed: 7, world, save }).view
      for (const { x, z, width } of WAY_TREES) {
        expect(distance(player, { x, z })).toBeGreaterThan(width / 2 + body)
      }
    }
    const sim = createSim({ runSeed: 7, world })
    for (const { x, z, width } of WAY_TREES) {
      for (const away of [0, 0.1]) {
        sim.step([{ type: 'debug', op: 'teleport', x: x + away, z }])
        for (let tick = 0; tick < 3; tick++) sim.step([{ type: 'debug', op: 'kill' }])
        sim.drainEvents()
        expect(distance(sim.view.player, { x, z })).toBeGreaterThan(width / 2 + body - 0.02)
      }
    }
  }, 60_000)
})
