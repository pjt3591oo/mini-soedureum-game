// 대주조당 안뜰의 배치(02의 2.3·2.5·4.5·9.6절, 01의 14절). 열리고 닫히는 순서는 `slagRidge.test.ts`가, 전체 규칙은
// `pond.test.ts`의 월드 검증기가 함께 본다.
import { beforeAll, describe, expect, test } from 'vitest'
import { BELL_TONGUE } from '../../src/data/bellTongue.ts'
import {
  BELL_PLATES,
  BELL_YARD,
  BELL_YARD_MOUTH,
  CASTING_RUN,
  GREAT_BELL,
} from '../../src/data/world/courtyardTerrain.ts'
import { MORE_PACKS } from '../../src/data/world/morePacks.ts'
import { OUTER_PACKS } from '../../src/data/world/outerPacks.ts'
import { VALLEY_LAYOUT } from '../../src/data/world/valleyLayout.ts'
import { hash } from '../../src/shared/hash.ts'
import { distance } from '../../src/shared/math.ts'
import type { Vec2 } from '../../src/shared/types.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { sampleLine } from '../../src/sim/world/geometry.ts'
import type { PackSpawn } from '../../src/sim/world/packs.ts'
import { levelsAt, siteLevels } from '../../src/sim/world/progress.ts'
import { UNREACHED } from '../../src/sim/world/reach.ts'
import { createPondWorld } from './pondWorld.ts'
import { withoutMinors } from './worldFixture.ts'
import { reachWith } from './worldRules.ts'

const layout = VALLEY_LAYOUT
const { size } = layout
const CENTER = { x: 512, z: 512 }
const cellOf = ({ x, z }: Readonly<Vec2>) => Math.floor(z) * size + Math.floor(x)
/** 열기 100일 때의 감지 거리(01의 9.2절) */
const FARTHEST_NOTICE = 18

let world: GeneratedWorld
let steps: Int32Array
let packs: readonly PackSpawn[]
beforeAll(() => {
  world = createPondWorld()
  steps = reachWith(world, {
    ...{ slain: ['boss.charMother', 'boss.cauldronKeeper', 'boss.greatBellows'], holding: false },
    coldGateOpen: true,
  })
  // 뒤에 더한 채움 무리는 세지 않는다
  const more = new Set<string>(MORE_PACKS.map(({ id }) => id))
  packs = world.spawns.filter((each) => distance(each, CENTER) < 100 && !more.has(each.pack))
}, 120_000)

/** 안뜰을 끝낸 저장이 아는 배치의 해시. 일부러 고쳤을 때만 바꾼다 */
const COURTYARD_AS_MADE = { structures: 2575848136, spawns: 1542001195 }

test('배치가 그대로다', () => {
  const structures = world.structures.filter((each) => distance(each, CENTER) < 96)
  expect({
    structures: hash(JSON.stringify(structures)),
    spawns: hash(JSON.stringify(withoutMinors(packs))),
  }).toEqual(COURTYARD_AS_MADE)
})

describe('무리', () => {
  test('열다섯이고, 먼저 만든 무리의 뒤에 놓인다', () => {
    expect(packs).toHaveLength(15)
    // 선택 자리의 무리와 채움 무리가 그 뒤에 온다
    const end = world.spawns.length - OUTER_PACKS.length - MORE_PACKS.length
    expect(world.spawns.slice(end - 15, end)).toEqual(packs)
    expect(new Set(world.spawns.map(({ id }) => id)).size).toBe(world.spawns.length)
  })

  test('정예는 넷이다. 야영지에 겹껍질 덩이쇠, 나머지에 다른 수식이 하나씩이다', () => {
    const elites = packs.flatMap(({ place, members }) =>
      members.flatMap(({ enemy, elite }) => (elite ? [{ place, enemy, elite }] : [])),
    )
    expect(elites.map(({ elite }) => elite).sort()).toEqual([
      ...['elite.chilling', 'elite.echoing', 'elite.plated', 'elite.pulling'],
    ])
    expect(elites.filter(({ place }) => place === 'poi.frameCamp')).toEqual([
      { place: 'poi.frameCamp', enemy: 'enemy.lump', elite: 'elite.plated' },
    ])
  })

  test('구성비와 매질이 4.5절에서 5%p 안이고, 셋에 하나는 나방 떼가 붙는다', () => {
    // 졸개는 구성비 밖에서 더한 것이다
    const all = withoutMinors(packs).flatMap(({ members }) => members)
    const common = all.filter(({ enemy, elite }) => !elite && enemy !== 'enemy.sootMoths')
    const share = (test: (each: (typeof common)[number]) => boolean) =>
      (100 * common.filter(test).length) / common.length
    const kinds = { shambler: 35, lidbearer: 20, lunger: 20, needler: 25 }
    for (const [id, want] of Object.entries(kinds)) {
      expect(Math.abs(share(({ enemy }) => enemy === `enemy.${id}`) - want), id).toBeLessThan(5)
    }
    for (const [id, want] of Object.entries({ water: 20, oil: 40, ash: 40 })) {
      expect(Math.abs(share(({ medium }) => medium === id) - want), id).toBeLessThan(5)
    }
    const withMoths = packs.filter((each) =>
      each.members.some(({ enemy }) => enemy === 'enemy.sootMoths'),
    )
    expect(withMoths).toHaveLength(5)
  })

  test('종의 혀와 싸우는 동안 어느 무리도 터 안을 감지하지 못한다', () => {
    for (const { pack, members } of packs) {
      const gap = Math.min(...members.map((each) => distance(each, BELL_YARD))) - BELL_YARD.radius
      expect(gap, pack).toBeGreaterThan(FARTHEST_NOTICE)
    }
  })

  test('레벨은 꺾은 수와 플레이어에 상관없이 9~11, 정예와 상자는 10이다', () => {
    for (const each of packs) {
      for (const level of [9, 12]) {
        expect(levelsAt(layout, each, 3, level)).toEqual({ common: [9, 11], elite: 10 })
      }
    }
    expect(siteLevels(layout, 'poi.frameCamp', 3, 12).chest).toBe(10)
  })
})

describe('종의 혀 터', () => {
  test('가운데와 어귀가 싸움의 값과 같다', () => {
    const { ahead, mouth, yardRadius } = BELL_TONGUE
    expect(BELL_YARD).toEqual({ x: GREAT_BELL.x, z: GREAT_BELL.z + ahead, radius: yardRadius })
    expect(BELL_YARD_MOUTH).toEqual({ x: GREAT_BELL.x, z: GREAT_BELL.z + mouth })
    const poi = layout.pois.find(({ id }) => id === 'poi.greatBell')
    expect(poi).toMatchObject({ at: { x: 512, z: 460 }, boss: 'boss.bellTongue' })
    expect(poi?.facing).toBeCloseTo(Math.PI / 2)
  })

  test('종판 여섯이 배치의 순서대로 서고, 터 안에 사람을 가리는 다른 것이 없다', () => {
    const plates = world.structures.filter(({ kind }) => kind === 'bellPlate')
    expect(plates.map(({ key }) => key)).toEqual(BELL_PLATES.map((_, i) => `bellPlate:${i}`))
    plates.forEach((each, i) => {
      expect(distance(each, BELL_PLATES[i])).toBeLessThan(1e-6)
    })
    const heatables = layout.heatables.filter(({ kind }) => kind === 'bellPlate')
    expect(heatables.map(({ at }) => at)).toEqual(BELL_PLATES)
    const others = world.structures.filter(
      ({ kind, x, z }) =>
        !['bellPlate', 'greatBell', 'bellCradle', 'ashDrift'].includes(kind) &&
        distance({ x, z }, BELL_YARD) < BELL_YARD.radius,
    )
    expect(others.filter(({ height }) => height > 1.2)).toEqual([])
  })

  test('쐐기문에서 어귀까지, 어귀에서 터의 가운데까지 곧게 걷는다', () => {
    for (const at of sampleLine([{ x: 512, z: 608 }, BELL_YARD_MOUTH, BELL_YARD], false, 1)) {
      expect(steps[cellOf(at)], `(${at.x}, ${at.z})`).not.toBe(UNREACHED)
    }
  })

  test('바닥의 쇳물 줄기는 0.2 m를 넘지 않고, 어느 줄기도 걸음을 막지 않는다', () => {
    expect(CASTING_RUN.height).toBe(0.2)
    // 1.6 m에 걸친 가장 가파른 곳. 보행 한계보다 훨씬 눕는다
    expect((Math.PI * CASTING_RUN.height) / (2 * CASTING_RUN.half)).toBeLessThan(0.2)
  })
})
