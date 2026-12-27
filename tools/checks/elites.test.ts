// 정예 수식의 규칙(02의 9.5절): 겹껍질, 식힘, 끄는. 되울림은 `pondRules.test.ts`가 본다. 시험용 월드에 하나씩 세운다.
import { expect, test } from 'vitest'
import { CHILLING, PULL_TO } from '../../src/data/enemies.ts'
import type { EliteId, EnemyId } from '../../src/shared/ids.ts'
import { distance } from '../../src/shared/math.ts'
import type { Command, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import type { SimState } from '../../src/sim/state.ts'
import { castWalls } from '../../src/sim/world/collide.ts'
import { generateWorld } from '../../src/sim/world/generate.ts'
import { chunkAt, type PackSpawn, SPAWNS_PER_CHUNK } from '../../src/sim/world/packs.ts'
import type { SimWorld } from '../../src/sim/world/world.ts'
import { createPackFixture, FIXTURE_TERRAINS } from './worldFixture.ts'

const base = generateWorld(createPackFixture(), { terrains: FIXTURE_TERRAINS })
const here = base.def.start

/** `away` m 떨어진 트인 자리에 정예 하나만 있는 월드 */
function withElite(enemy: EnemyId, elite: EliteId, away: number): [SimWorld, Vec2] {
  const spots = Array.from({ length: 72 }, (_, i) => ({
    x: here.x + away * Math.cos((i * Math.PI) / 36),
    z: here.z + away * Math.sin((i * Math.PI) / 36),
  }))
  const at = spots.find(
    ({ x, z }) =>
      base.walk.clearanceAt(x, z) >= 2 &&
      castWalls(base, here.x, here.z, x - here.x, z - here.z, 1) === 1,
  )
  if (!at) throw new Error('트인 자리가 없다')
  const chunk = chunkAt(base.def, at)
  const spawn: PackSpawn = {
    ...base.land.spawns[0],
    ...{ id: chunk * SPAWNS_PER_CHUNK, chunk, ...at, region: 0, minWedges: 0, fallback: null },
    members: [{ enemy, medium: 'water', elite, ...at }],
  }
  const spawnsByChunk: number[][] = base.spawnsByChunk.map(() => [])
  spawnsByChunk[chunk].push(0)
  return [{ ...base, land: { ...base.land, spawns: [spawn], spawnsByChunk } }, at]
}

function play(world: SimWorld) {
  let seen: SimState | null = null
  const recorded = createRecordedSim({
    ...{ build: 'test', runSeed: 5, world },
    trace: (now) => {
      seen = now as SimState
    },
  })
  const invariants = createInvariants(world)
  const broken: string[] = []
  const step = (...commands: Command[]): SimEvent[] => {
    recorded.sim.step(commands)
    const events = [...recorded.sim.drainEvents()]
    if (seen) broken.push(...invariants(seen, events))
    return events
  }
  step({ type: 'debug', op: 'teleport', ...here })
  const state = () => {
    if (!seen) throw new Error('첫 틱이 없다')
    return seen
  }
  const foe = () => {
    const found = state().enemies.items.find(({ alive }) => alive)
    if (!found) throw new Error('정예가 깨어나지 않았다')
    return found
  }
  return { ...recorded, step, state, foe, broken }
}

test('겹껍질은 덩이쇠의 판을 넷으로 늘린다', () => {
  const [world] = withElite('enemy.lump', 'elite.plated', 14)
  const { foe, broken } = play(world)
  expect(foe()).toMatchObject({ plates: 4, platesMax: 4 })
  expect(broken).toEqual([])
})

test('식힘 정예의 8 m 안에서 초당 3씩 식고, 죽으면 바로 멎는다', () => {
  const [world, at] = withElite('enemy.shambler', 'elite.chilling', 6)
  const { step, state, foe, broken } = play(world)
  // 서성이지도 공격하지도 않게 묶어 둔다
  foe().passive = true
  step({ type: 'debug', op: 'heat', value: 400 })
  expect(state().player.drain).toBe('elite')
  const before = state().player.heat
  for (let i = 0; i < 60; i++) {
    // 방금 때린 것으로 두어 시간 감쇠의 유예 안에 둔다
    state().player.hitAt = state().tick
    step()
  }
  expect(before - state().player.heat).toBeGreaterThanOrEqual(CHILLING.coolPerSec - 1)
  expect(before - state().player.heat).toBeLessThanOrEqual(CHILLING.coolPerSec + 1)
  // 8 m 밖에서는 식지 않는다
  const share = (CHILLING.radius + 1.5) / 6
  const out = { x: at.x + (here.x - at.x) * share, z: at.z + (here.z - at.z) * share }
  step({ type: 'debug', op: 'teleport', ...out })
  expect(state().player.drain ?? null).toBe(null)
  step({ type: 'debug', op: 'teleport', ...here })
  expect(state().player.drain).toBe('elite')
  step({ type: 'debug', op: 'kill' })
  step()
  expect(state().player.drain ?? null).toBe(null)
  expect(broken.filter((each) => !each.includes('까닭 없이'))).toEqual([])
})

test.each(['enemy.shambler', 'enemy.lidbearer'] as const)(
  '끄는 %s는 예고 48틱 뒤에 앞 2 m까지 끌어온다',
  (enemy) => {
    const [world] = withElite(enemy, 'elite.pulling', 8)
    const { step, state, foe, broken, exportReplay, sim } = play(world)
    let began = -1
    let struck: Extract<SimEvent, { type: 'attackStruck' }> | null = null
    let far = 0
    for (let tick = 0; tick < 600 && !struck; tick++) {
      for (const each of step()) {
        if (each.type === 'telegraphStarted' && each.attack === 'attack.chainPull') began = tick
        if (each.type === 'attackStruck' && each.attack === 'attack.chainPull') {
          struck = each
          // 예고가 선 틱이 첫 틱이다
          expect(tick - began).toBe(47)
          far = distance(state().player, foe())
        }
      }
    }
    expect(struck).toMatchObject({ hit: true, ground: true })
    expect(far).toBeGreaterThan(3)
    for (let i = 0; i < 14; i++) step()
    expect(distance(state().player, foe())).toBeCloseTo(PULL_TO, 0)
    expect(broken).toEqual([])
    const again = playReplay(JSON.parse(JSON.stringify(exportReplay())), world)
    expect(again.finalHash).toBe(sim.hash())
  },
)
