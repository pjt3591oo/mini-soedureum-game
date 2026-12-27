import { describe, expect, test } from 'vitest'
import { POND_WATER_LEVEL } from '../data/world/pondTerrain.ts'
import { SLAG_MIRE_LEVEL } from '../data/world/slagTerrain.ts'
import { moduleAt } from '../data/world/structures.ts'
import { VALLEY_LAYOUT } from '../data/world/valleyLayout.ts'
import { VALLEY_TERRAINS } from '../data/world/valleyTerrain.ts'
import { depthInLand, landShare } from '../render/build/farLands.ts'
import { POND_KINDS, POND_MODELS } from '../render/build/pondMesh.ts'
import { ashDepth } from '../render/build/terrainMap.ts'
import type { PropStates, StatefulWorld } from '../render/world/propStates.ts'
import { TICKS_PER_SEC } from '../shared/constants.ts'
import { createNewSave } from '../sim/save/schema.ts'
import { collidersOf } from '../sim/world/collide.ts'
import { generateWorld } from '../sim/world/generate.ts'
import { BLOCK } from '../sim/world/ground.ts'
import { charStubble, outerWoods } from './forestDress.ts'
import { createPondStage, type PondStageOptions } from './pondStage.ts'
import { farLands, farRibs, paveFar, ridgeShelves, slagEdge, trims } from './slagRidgeDress.ts'

const open = (options?: PondStageOptions) => createPondStage(1, 'high', options)
const propsOf = ({ world }: ReturnType<typeof open>): PropStates => {
  const states = (world as StatefulWorld).readProps?.()
  if (!states) throw new Error('시설의 상태가 없다')
  return states
}

describe('못골의 무대', () => {
  test('시작 못에서 열리고 구역은 모두 꺼져 있다', () => {
    const { sim, world } = open()
    expect(sim.view.player).toMatchObject({ x: 334, z: 944 })
    expect(Object.values(sim.view.world.districts)).toEqual(Array(9).fill(null))
    expect(world.districts.map(({ id }) => id)).toEqual([
      ...['district.sluice', 'district.jetty', 'district.gate'],
      ...['district.stoke', 'district.ash', 'district.stack', 'district.mire'],
      ...['district.step', 'district.leeward'],
    ])
  })

  test('저장으로 열면 마지막 종 앞에서 시작하고 그 구역은 오래전에 켜져 있다', () => {
    const save = createNewSave(7)
    save.bells = { rung: ['poi.sluiceBell'], lastTouched: 'poi.sluiceBell' }
    save.world.coldGateOpen = true
    save.level = 2
    const stage = open({ save })
    const { player, run, world } = stage.sim.view
    const [{ bell }] = stage.world.districts
    expect(Math.hypot(player.x - bell.x, player.z - bell.z)).toBeLessThan(6)
    expect(run).toMatchObject({ runSeed: 7, level: 2, coldGateOpen: true })
    expect(world.districts['district.sluice']).toBeLessThan(-60 * TICKS_PER_SEC)
    expect(world.districts['district.jetty']).toBeNull()
    expect(stage.exportSave?.()).toMatchObject({ runSeed: 7, level: 2, bells: save.bells })
  })

  test('쓰는 물건마다 상태의 이름이 하나씩 있다', () => {
    const keys = (open().world.structures ?? []).flatMap(({ key }) => (key ? [key] : []))
    expect([...new Set(keys)].sort()).toEqual([
      ...['bellPlate:0', 'bellPlate:1', 'bellPlate:2', 'bellPlate:3', 'bellPlate:4', 'bellPlate:5'],
      ...['chest:poi.buttressCamp', 'chest:poi.charPit', 'chest:poi.frameCamp'],
      ...['chest:poi.kilnCamp', 'chest:poi.ladleCamp', 'chest:poi.logCamp', 'chest:poi.millCamp'],
      ...['chest:poi.nearPit', 'chest:poi.pipeCamp', 'chest:poi.ribCamp', 'chest:poi.ridgePit'],
      'chest:poi.slagPit',
      ...['gate.cauldronKeeper', 'gate.charMother', 'gate.cold', 'gate.greatBellows', 'gate.wedge'],
      ...['quenchVat:poi.bellVat', 'quenchVat:poi.cinderVat', 'quenchVat:poi.eavesVat'],
      ...['quenchVat:poi.oilVat', 'quenchVat:poi.rainVat'],
      ...['rattleRack:poi.charPit', 'rattleRack:poi.nearPit', 'rattleRack:poi.pondAltar'],
      ...['rattleRack:poi.ridgePit', 'rattleRack:poi.slagPit', 'streetMouth'],
      ...['wedge:0', 'wedge:1', 'wedge:2'],
    ])
  })

  test('시설의 상태가 그 모델에 있는 상태로 옮겨진다', () => {
    const { states } = propsOf(
      open({
        shown: {
          ...{ gateHeat: { 'gate.cold': 2 }, chestsOpen: { 'poi.millCamp': true } },
          ...{ rattlesLeft: { 'poi.pondAltar': 1 }, vatsEmpty: { 'poi.oilVat': true } },
          wedges: ['driven', 'hot', 'socket'],
        },
      }),
    )
    expect(states).toEqual({
      ...{ 'gate.cold': 'hot', 'chest:poi.millCamp': 'open', 'quenchVat:poi.oilVat': 'empty' },
      ...{ 'rattleRack:poi.pondAltar': 'one', 'wedge:0': 'driven', 'wedge:1': 'hot' },
      ...{ 'wedge:2': 'socket', 'gate.wedge': 'one', streetMouth: 'shut' },
    })
    const known = (kind: keyof typeof POND_MODELS): readonly string[] => POND_MODELS[kind].states
    expect(known('coldGate')).toContain('hot')
    expect(known('chest')).toContain('open')
    expect(known('quenchVat')).toContain('empty')
    expect(known('rattleRack')).toContain('one')
    expect(known('wedgeLeaf')).toContain('one')
    expect(known('wedge')).toEqual(expect.arrayContaining(['driven', 'hot', 'socket']))
  })

  test('문은 sim의 상태를 그대로 읽고, 설주를 더해도 열린 문을 걸어 지난다', () => {
    const cross = (opened: boolean) => {
      const stage = open({ opened })
      const { sim } = stage
      expect(propsOf(stage).gates['gate.cold']).toBe(opened)
      sim.applyPaused([
        { type: 'debug', op: 'kill' },
        { type: 'debug', op: 'teleport', x: 409, z: 915 },
      ])
      // 키 하나로 문을 곧게 지난다. 방향 1은 북동쪽이다
      for (let i = 0; i < 90; i++) sim.step([{ type: 'move', dir: 1 }])
      return sim.view.player.x - sim.view.player.z
    }
    const gate = 412 - 912
    expect(cross(false)).toBeLessThan(gate)
    expect(cross(true)).toBeGreaterThan(gate + 5)
  })

  test('물은 못골에만, 기름 수렁은 벌에만 있고 땅이 그 겉면보다 낮은 칸이다', () => {
    const { terrain } = open().world
    if (!terrain?.liquid) throw new Error('물의 칸이 없다')
    const { size, liquid, level, heights } = terrain
    expect(level).toBe(POND_WATER_LEVEL)
    const at = (x: number, z: number) => liquid[z * size + x]
    // 시작 못의 발목 물, 북쪽의 깊은 물, 앞마당
    expect([at(336, 960), at(450, 840), at(512, 640)]).toEqual([1, 1, 0])
    // 수렁 종 앞의 수렁과 그 앞의 걷는 땅, 능선의 골
    expect([at(864, 642), at(856, 660), at(628, 190)]).toEqual([2, 0, 0])
    expect(terrain.oilLevel).toBe(SLAG_MIRE_LEVEL)
    expect(heights[642 * (size + 1) + 864]).toBeLessThan(SLAG_MIRE_LEVEL)
    expect(heights[960 * (size + 1) + 336]).toBeLessThan(POND_WATER_LEVEL)
  })
})

test('새 보스의 터에 흩어진 조각은 그림뿐이라 충돌체가 늘지 않는다', () => {
  const { structures, colliders } = open().world
  const shards = structures.filter(({ kind }) => /^(anvil|wheel)Shard$/.test(kind))
  expect(shards.length).toBeGreaterThan(20)
  for (const { x, z } of shards) {
    expect(colliders.some((each) => Math.hypot(each.x - x, each.z - z) < 0.01)).toBe(false)
  }
})

describe('숯막 숲의 땅', () => {
  test('재는 숲에만 쌓이고 불이 남은 가마는 야영지의 셋이다', () => {
    const { terrain, structures } = open().world
    if (!terrain?.ash) throw new Error('재의 땅이 없다')
    const ash = ashDepth(terrain.ash)
    // 숯가마 야영지와 숯어미의 터, 못골과 쐐기문 앞마당
    expect([ash(222, 424), ash(124, 800)]).toEqual([1, 1])
    expect([ash(400, 940), ash(512, 640)]).toEqual([0, 0])
    const kilns = structures.filter(({ kind }) => kind === 'charKiln')
    expect(kilns.filter(({ state }) => state === 'lit')).toHaveLength(3)
    expect(kilns.length).toBeGreaterThan(3)
  })

  test('그림으로만 더한 줄기는 걷는 땅에 서지 않고 덤불은 길과 숯어미의 터를 비운다', () => {
    const made = generateWorld(VALLEY_LAYOUT, { terrains: VALLEY_TERRAINS })
    const { def, blocked, heightAt } = made
    const cell = ({ x, z }: { x: number; z: number }) =>
      blocked[Math.floor(z) * def.size + Math.floor(x)]
    const woods = outerWoods(def, blocked, heightAt)
    expect(woods.length).toBeGreaterThan(1000)
    expect(woods.every((each) => (cell(each) & ~BLOCK.solid) !== 0)).toBe(true)
    const stubs = charStubble(def, blocked, heightAt)
    expect(stubs.length).toBeGreaterThan(500)
    expect(stubs.every((each) => cell(each) === 0)).toBe(true)
    expect(stubs.every(({ x, z }) => Math.hypot(x - 124, z - 800) > 20)).toBe(true)
  })
})

describe('찌끼벌과 식은 능선의 땅', () => {
  const made = generateWorld(VALLEY_LAYOUT, { terrains: VALLEY_TERRAINS })
  const { def, blocked, heightAt } = made
  const lands = farLands(def)
  const terrain = { size: def.size, blocked, heightAt }
  const cell = ({ x, z }: { x: number; z: number }) =>
    blocked[Math.floor(z) * def.size + Math.floor(x)]

  test('두 땅은 서로 겹치지 않고 대주조당, 못골, 숲에는 닿지 않는다', () => {
    const { slag, ridge } = lands
    if (!slag || !ridge) throw new Error('지역이 없다')
    const share = (x: number, z: number) => [landShare(slag, x, z), landShare(ridge, x, z)]
    expect([share(806, 592), share(900, 232)]).toEqual([
      [1, 0],
      [1, 0],
    ])
    expect([share(396, 247), share(734, 98)]).toEqual([
      [0, 1],
      [0, 1],
    ])
    for (const [x, z] of [
      ...[
        [512, 512],
        [512, 640],
        [334, 944],
      ],
      ...[
        [630, 512],
        [222, 424],
        [146, 251],
      ],
    ])
      expect(share(x, z)).toEqual([0, 0])
  })

  test('꾸미는 쪽과 그리는 쪽이 땅을 같은 자리에서 가른다', () => {
    for (const land of [lands.slag, lands.ridge]) {
      if (!land) throw new Error('지역이 없다')
      const only = land === lands.slag ? { slag: land } : { ridge: land }
      for (let z = 4; z < def.size; z += 37) {
        for (let x = 4; x < def.size; x += 37) {
          const kept = paveFar(only, [{ id: 'a', points: [{ x, z }] } as never]).length === 1
          expect(kept).toBe(depthInLand(land, x, z) <= 0)
        }
      }
    }
  })

  test('벌의 굴뚝은 모두 불이 붙었고 그 밑이 밝다', () => {
    const { structures, terrain: land } = open().world
    const stacks = structures.filter(({ kind, x }) => kind === 'chimney' && x > 700)
    expect(stacks.length).toBeGreaterThanOrEqual(9)
    expect(stacks.every(({ state }) => state === 'lit')).toBe(true)
    for (const { x, z } of stacks) {
      expect(land?.fires.some((each) => each.x === x && each.z === z)).toBe(true)
    }
  })

  test('딱지와 선반과 갈비는 막힌 땅에만 놓인다', () => {
    const edges = [slagEdge, ridgeShelves, farRibs].map((dress) => dress(lands, terrain))
    for (const list of edges) {
      expect(list.length).toBeGreaterThan(30)
      expect(list.every((each) => (cell(each) & ~BLOCK.solid) !== 0)).toBe(true)
    }
  })

  test('발치의 흔적은 정강이보다 낮고 시설에서 멀지 않다', () => {
    const bell = made.structures.filter(({ kind }) => kind === 'sideBellFrame')
    const [slagBell, ridgeBell] = [724, 518].map((x) => bell.findIndex((each) => each.x === x))
    for (const at of [slagBell, ridgeBell]) {
      const trimmed = trims(lands, terrain)(bell[at], at)
      expect(trimmed.length).toBeGreaterThan(1)
      for (const { x, z, height } of trimmed) {
        expect(height).toBeLessThan(0.4)
        expect(Math.hypot(x - bell[at].x, z - bell[at].z)).toBeLessThan(1.6)
      }
    }
  })
})

describe('배치의 크기와 막는 모양은 모델과 같다', () => {
  /** 문은 틀과 문짝과 창살로 나눠 놓고, 창살은 닫힌 동안 문의 충돌체가 함께 막는다 */
  // 갈라진 땅과 들림판, 터에 흩어진 조각은 배치에 없다. render가 놓고 막지 않는다
  const APART = new Set([
    'coldGate',
    'wedgeGate',
    'gateGrille',
    'rift',
    'questItem',
    'plugShard',
    'delveLift',
    'anvilShard',
    'wheelShard',
  ])
  test.each(POND_KINDS.filter((kind) => !APART.has(kind)))('%s', (kind) => {
    const { size, solid } = POND_MODELS[kind]
    const placed = moduleAt(kind as Parameters<typeof moduleAt>[0], { x: 0, z: 0 }, 0)
    expect([placed.width, placed.height, placed.depth]).toEqual([...size])
    const colliders = collidersOf(placed)
    if (solid === 'none') expect(colliders).toHaveLength(0)
    else if (solid === 'posts') expect(colliders).toHaveLength(2)
    else expect(colliders.map((each) => each.kind)).toEqual([solid])
  })
})
