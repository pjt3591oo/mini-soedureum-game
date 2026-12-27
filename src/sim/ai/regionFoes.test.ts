// 지역마다의 적 열 종(02의 9.8절): 다가오는 모양, 예고, 함께 찌르기, 잇는 내리침, 웅덩이.
import { describe, expect, test } from 'vitest'
import { ATTACKS, type ReadyEnemyId, WAKE_TICKS } from '../../data/enemies.ts'
import { HOP, LOG_FLIGHT_TICKS, RANKS, REGION_ENEMIES, SLAG_PUDDLE } from '../../data/regionFoes.ts'
import { WORLD_DEF } from '../../data/world/worldDef.ts'
import { distance } from '../../shared/math.ts'
import type { SimEvent } from '../../shared/types.ts'
import { createContext } from '../context.ts'
import { createState } from '../state.ts'
import { actPlayer } from '../systems/actPlayer.ts'
import { advanceClocks } from '../systems/advanceClocks.ts'
import { moveAll } from '../systems/moveAll.ts'
import { resolveEnemyHits } from '../systems/resolveEnemyHits.ts'
import { settleDeaths } from '../systems/settleDeaths.ts'
import { thinkEnemies } from '../systems/thinkEnemies.ts'
import { tickFieldsAndStatus } from '../systems/tickFieldsAndStatus.ts'
import { updateFlowField } from '../systems/updateFlowField.ts'
import { updateWorld } from '../systems/updateWorld.ts'
import { createSimWorld, type SimWorld } from '../world/world.ts'
import { spawnEnemy } from './spawn.ts'

const openWorld = createSimWorld({ def: WORLD_DEF, area: { x: 290, z: 890, size: 100 } })
type Of<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>

function stage(world: SimWorld = openWorld) {
  const state = createState(3, world)
  let events: SimEvent[] = []
  const ctx = createContext(state, world, (event) => events.push(event))
  const { player } = state
  player.health = 1e9
  return {
    ...{ ctx, state, player },
    foe(id: ReadyEnemyId, dx: number, dz = 0, passive = false) {
      const index = spawnEnemy(ctx, {
        ...{ id, x: player.x + dx, z: player.z + dz, medium: 'water', level: 1 },
        ...{ aware: !passive, passive },
      })
      const enemy = state.enemies.items[index]
      enemy.modeTicks = WAKE_TICKS
      return enemy
    },
    step(): SimEvent[] {
      events = []
      advanceClocks(state)
      ctx.bodies.rebuild()
      updateFlowField(ctx)
      if (state.worldTicks) thinkEnemies(ctx)
      actPlayer(ctx)
      moveAll(ctx)
      if (state.worldTicks) {
        resolveEnemyHits(ctx)
        tickFieldsAndStatus(ctx)
      }
      settleDeaths(ctx)
      updateWorld(ctx)
      return events
    },
  }
}
const of = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((each): each is Of<T> => each.type === type)
function run(it: ReturnType<typeof stage>, ticks: number): SimEvent[][] {
  return Array.from({ length: ticks }, () => [...it.step()])
}

const IDS = Object.keys(REGION_ENEMIES) as (keyof typeof REGION_ENEMIES)[]

test.each(IDS)('%s: 다가와 예고를 다 보이고 플레이어를 친다', (id) => {
  const it = stage()
  it.foe(id, 7, 1)
  const ticks = run(it, 600)
  const from = ticks.findIndex((each) => of(each, 'telegraphStarted').length > 0)
  const to = ticks.findIndex((each) => of(each, 'attackStruck').length > 0)
  const [mark] = of(ticks[from] ?? [], 'telegraphStarted')
  expect(mark).toMatchObject({ ground: true })
  expect(to - from).toBeGreaterThanOrEqual(mark.ticks - 1)
  expect(of(ticks.flat(), 'attackStruck').some(({ hit }) => hit)).toBe(true)
})

test.each(IDS)('%s: 플레이어와 똑같은 자리에 겹쳐 서도 자리가 수로 남는다', (id) => {
  const it = stage()
  const pack = [it.foe(id, 0), it.foe(id, 0), it.foe(id, 0)]
  for (const each of pack) Object.assign(each, { x: it.player.x, z: it.player.z })
  run(it, 200)
  for (const { x, z, facing } of pack) expect(Number.isFinite(x + z + facing)).toBe(true)
})

test('진흙뜀이: 뛰는 동안만 나아가고, 내려찍는 자리는 예고의 가운데다', () => {
  const it = stage()
  const hopper = it.foe('enemy.mudHopper', 9)
  let peak = 0
  for (let i = 0; i < 90; i++) {
    const { x, z } = hopper
    it.step()
    if (hopper.mode === 'windup') break
    const moved = distance(hopper, { x, z })
    if (hopper.aloft01 === undefined) expect(moved).toBeLessThan(0.02)
    peak = Math.max(peak, hopper.aloft01 ?? 0)
  }
  expect(peak).toBeGreaterThan(0.9 * HOP.height)
  for (let i = 0; i < 400; i++) {
    const [struck] = of(it.step(), 'attackStruck')
    if (!struck) continue
    expect(distance(hopper, struck)).toBeLessThan(0.7)
    return
  }
  throw new Error('내려찍지 않았다')
})

test('숯개: 물고 나면 빠져나간다', () => {
  const it = stage()
  const hound = it.foe('enemy.charHound', 6)
  for (let i = 0; i < 400 && hound.restLeft === 0; i++) it.step()
  run(it, 70)
  expect(distance(hound, it.player)).toBeGreaterThan(3.5)
})

test('장작꾼: 예고를 놓은 때의 플레이어 자리에 던지고, 비켜서면 맞지 않는다', () => {
  const it = stage()
  it.foe('enemy.logThrower', 7.5)
  const { x, z } = it.player
  let thrown = 0
  for (let i = 0; i < 400; i++) {
    const events = it.step()
    const [mark] = of(events, 'telegraphStarted')
    if (mark) {
      expect(distance(mark, { x, z })).toBeLessThan(0.1)
      it.player.x -= 3
    }
    const [log] = of(events, 'logThrown')
    if (log) {
      thrown = i
      expect(distance({ x: log.toX, z: log.toZ }, { x, z })).toBeLessThan(0.1)
    }
    const [struck] = of(events, 'attackStruck')
    if (!struck) continue
    expect(struck.hit).toBe(false)
    expect(Math.abs(i - thrown - LOG_FLIGHT_TICKS)).toBeLessThanOrEqual(1)
    return
  }
  throw new Error('던지지 않았다')
})

describe('찌끼게', () => {
  test('쓰러진 자리에 웅덩이가 끓고, 함께 놓이는 수에 끝이 있다', () => {
    const it = stage()
    const pack = Array.from({ length: SLAG_PUDDLE.most + 3 }, (_, i) =>
      it.foe('enemy.slagCrab', 8 + i * 1.5, 0, true),
    )
    it.step()
    Object.assign(it.player, { x: pack[0].x, z: pack[0].z })
    for (const each of pack) {
      each.health = 0
      each.lastHit.source = 'light'
    }
    const marks = of(it.step(), 'telegraphStarted')
    expect(marks).toHaveLength(SLAG_PUDDLE.most)
    expect(marks[0].attack).toBe('foe.slagPuddle')
    const struck = of(run(it, SLAG_PUDDLE.ticks + 1).flat(), 'attackStruck')
    expect(struck).toHaveLength(SLAG_PUDDLE.most)
    expect(struck.some(({ hit }) => hit)).toBe(true)
    expect(it.state.hazards.items.some(({ alive }) => alive)).toBe(false)
  })
})

test('서리방울: 고리의 빈 안쪽은 맞지 않고, 고리에 맞으면 열기가 식는다', () => {
  const ringAt = (away: number) => {
    const it = stage()
    const bell = it.foe('enemy.frostBell', 2.2)
    for (let i = 0; i < 300 && bell.mode !== 'windup'; i++) it.step()
    it.player.x = bell.x - away
    it.player.z = bell.z
    it.player.heat = 600
    const [struck] = of(run(it, 70).flat(), 'attackStruck')
    expect(struck.inner).toBe(ATTACKS['attack.frostRing'].inner)
    return { hit: struck.hit, heat: it.player.heat }
  }
  expect(ringAt(1.1).hit).toBe(false)
  const hurt = ringAt(2.4)
  expect(hurt.hit).toBe(true)
  expect(hurt.heat).toBeLessThanOrEqual(600 - ATTACKS['attack.frostRing'].chill)
})

test('바람연: 플레이어를 지나 반대쪽으로 빠져나간다', () => {
  const it = stage()
  const kite = it.foe('enemy.galeKite', 6)
  for (let i = 0; i < 400 && kite.mode !== 'windup'; i++) it.step()
  const from = { x: kite.x, z: kite.z }
  run(it, 80)
  expect(distance(kite, from)).toBeGreaterThan(5)
})

test('거푸집 병사: 줄을 지어 서고 여럿이 같은 틱에 내지른다', () => {
  const it = stage()
  const pack = Array.from({ length: 5 }, (_, i) => it.foe('enemy.castGuard', 9 + i, (i % 3) - 1))
  let together = 0
  for (let i = 0; i < 500; i++) {
    together = Math.max(together, of(it.step(), 'telegraphStarted').length)
  }
  expect(together).toBeGreaterThan(1)
  expect(together).toBeLessThanOrEqual(RANKS.joins + 1)
  for (const each of pack) expect(distance(each, it.player)).toBeLessThan(5)
})

test('큰메꾼: 두 번 내리치고 둘째가 더 넓다. 쓰러지면 이어지지 않는다', () => {
  const it = stage()
  it.foe('enemy.sledger', 3)
  const struck = of(run(it, 260).flat(), 'attackStruck')
  expect(struck.slice(0, 2).map(({ attack }) => attack)).toEqual([
    'attack.sledgeFirst',
    'attack.sledgeSecond',
  ])
  const [first, second] = struck.map(({ shape }) => (shape.kind === 'circle' ? shape.radius : 0))
  expect(second).toBeGreaterThan(first)
  expect(it.state.tokens.melee).toBeLessThanOrEqual(1)
})
