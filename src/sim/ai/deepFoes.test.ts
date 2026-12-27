// 새 적의 규칙(02의 9.7절): 터짐과 사슬, 달굼, 항아리의 조각, 수레의 박힘.
import { describe, expect, test } from 'vitest'
import { CART, KINDLE, SPARK, URN } from '../../data/deepFoes.ts'
import { type ReadyEnemyId, WAKE_TICKS } from '../../data/enemies.ts'
import { WORLD_DEF } from '../../data/world/worldDef.ts'
import type { SimEvent } from '../../shared/types.ts'
import { takenFactor } from '../combat/damage.ts'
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
import { type Collider, createSimWorld, type SimWorld } from '../world/world.ts'
import { raiseDeepBoss } from './foreman.ts'
import { strengthOf } from './hazards.ts'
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

describe('부싯돌이', () => {
  test('가까이 와서 0.7초를 보이고 터져 플레이어를 친다. 보상 없이 사라진다', () => {
    const it = stage()
    it.foe('enemy.sparker', 5)
    const ticks = run(it, 240)
    const from = ticks.findIndex((each) => of(each, 'telegraphStarted').length > 0)
    const to = ticks.findIndex((each) => of(each, 'attackStruck').length > 0)
    expect(to - from).toBeGreaterThanOrEqual(41)
    const all = ticks.flat()
    expect(of(all, 'attackStruck')).toHaveLength(1)
    expect(of(all, 'attackStruck')[0].hit).toBe(true)
    expect(of(all, 'sparkPopped')).toHaveLength(1)
    expect(it.state.enemies.items.some(({ alive }) => alive)).toBe(false)
  })

  test('죽이면 사슬로 터지되 한 틱에 정한 수까지만 터진다', () => {
    const it = stage()
    const pack = Array.from({ length: 12 }, (_, i) =>
      it.foe('enemy.sparker', 8 + (i % 4) * 1.1, Math.floor(i / 4) * 1.1, true),
    )
    it.step()
    // 플레이어 곁의 터짐도 플레이어를 다치게 하지 않는다
    const { health } = it.player
    pack[0].health = 0
    pack[0].lastHit.source = 'light'
    const ticks = run(it, 300)
    const pops = ticks.map((each) => of(each, 'sparkPopped').length)
    expect(pops.reduce((sum, each) => sum + each, 0)).toBe(12)
    expect(Math.max(...pops)).toBeLessThanOrEqual(SPARK.perTick)
    expect(Math.max(...of(ticks.flat(), 'sparkPopped').map(({ chain }) => chain))).toBeGreaterThan(
      2,
    )
    expect(it.player.health).toBe(health)
    expect(it.state.pops).toEqual([])
  })

  test('한꺼번에 죽어도 나누어 터진다', () => {
    const it = stage()
    const pack = Array.from({ length: 10 }, (_, i) => it.foe('enemy.sparker', 10 + i, 0, true))
    it.step()
    for (const each of pack) {
      each.health = 0
      each.lastHit.source = 'light'
    }
    const pops = run(it, 60).map((each) => of(each, 'sparkPopped').length)
    expect(pops.reduce((sum, each) => sum + each, 0)).toBe(10)
    expect(Math.max(...pops)).toBe(SPARK.perTick)
  })
})

describe('불돋이', () => {
  test('둘레를 달구고, 쓰러지면 바로 식는다', () => {
    const it = stage()
    const kindler = it.foe('enemy.kindler', 9)
    const near = it.foe('enemy.shambler', 7, 2)
    const far = it.foe('enemy.shambler', -12)
    const cold = strengthOf(near)
    it.step()
    expect([near.kindled, far.kindled, kindler.kindled]).toEqual([true, undefined, undefined])
    expect(strengthOf(near)).toBeCloseTo(cold * KINDLE.damage)
    kindler.health = 0
    it.step()
    it.step()
    expect(near.kindled).toBeUndefined()
    expect(strengthOf(near)).toBeCloseTo(cold)
  })

  test('앞으로 나서지 않고 뒤에 선다', () => {
    const it = stage()
    const kindler = it.foe('enemy.kindler', 12)
    run(it, 300)
    const away = Math.hypot(kindler.x - it.player.x, kindler.z - it.player.z)
    expect(away).toBeGreaterThan(5)
    expect(away).toBeLessThan(10)
  })
})

/** 플레이어가 늘 같은 자리에 겹쳐 서도 방향과 자리가 수로 남는다. 나누는 거리가 0이 되는 때다 */
test.each<ReadyEnemyId>([
  ...(['enemy.sparker', 'enemy.kindler', 'enemy.ashUrn', 'enemy.ironCart'] as const),
  ...(['enemy.scrapThief', 'enemy.wheelet'] as const),
])('%s: 같은 자리에 겹쳐 서도 값이 깨지지 않는다', (id) => {
  const it = stage()
  const enemy = it.foe(id, 0)
  const small = it.foe('enemy.shambler', 0)
  for (let i = 0; i < 400 && enemy.alive; i++) {
    it.player.x = enemy.x
    it.player.z = enemy.z
    small.x = enemy.x
    small.z = enemy.z
    it.step()
    for (const { x, z, facing, moveX, moveZ, push } of [enemy, small]) {
      expect([x, z, facing, moveX, moveZ, push.x, push.z].every(Number.isFinite)).toBe(true)
    }
  }
})

test.each(['boss.anvilBack', 'boss.millWheel'] as const)(
  '%s: 두 막 내내 겹쳐 서도 값이 깨지지 않는다',
  (id) => {
    const it = stage()
    const { x, z } = it.player
    expect(raiseDeepBoss(it.ctx, id, { x, z, poi: 'poi.delve', level: 1 })).toBe(true)
    const target = it.state.boss?.target
    const enemy = target && it.state.enemies.get(target)
    if (!enemy) throw new Error('몸이 없다')
    const motions = new Set<string>()
    for (let i = 0; i < 1_800; i++) {
      if (i === 900) enemy.health = enemy.healthMax * 0.45
      it.player.x = enemy.x
      it.player.z = enemy.z
      it.step()
      motions.add(enemy.motion)
      const { facing, moveX, moveZ, push } = enemy
      const all = [enemy.x, enemy.z, facing, moveX, moveZ, push.x, push.z]
      expect(all.every(Number.isFinite)).toBe(true)
    }
    // 큰 기술과 2막까지 지났다
    const big = id === 'boss.anvilBack' ? 'attack.anvilLeap.recover' : 'attack.wheelRoll.recover'
    expect(motions.has(big)).toBe(true)
    expect(it.state.boss?.phase).toBe(1)
  },
)

test('재항아리: 깨지면 졸개 넷이 나오고, 멀어지면 남은 조각이 사라진다', () => {
  const it = stage()
  const urn = it.foe('enemy.ashUrn', 8, 0, true)
  it.step()
  urn.health = 0
  const [broken] = of(it.step(), 'urnBroken')
  expect(broken.pieces).toHaveLength(URN.pieces)
  const alive = () => it.state.enemies.items.filter((each) => each.alive)
  expect(alive().every(({ minor, id }) => minor && id === broken.piece)).toBe(true)
  for (const each of alive()) each.x += 80
  it.step()
  expect(alive()).toEqual([])
})

describe('무쇠 수레', () => {
  /** 플레이어에게서 (dx, 0)만큼 떨어진 벽 */
  const walled = (dx: number): SimWorld => {
    const { x, z } = openWorld.def.start
    const wall: Collider = {
      ...{ kind: 'box', x: x + dx, z, facing: 0, halfX: 0.5, halfZ: 4 },
      ...{ bottom: 0, top: 4, gate: null },
    }
    return createSimWorld({
      ...{ def: WORLD_DEF, area: { x: 290, z: 890, size: 100 }, colliders: [wall] },
    })
  }
  const untilRam = (it: ReturnType<typeof stage>, most = 600) => {
    const seen: SimEvent[] = []
    for (let i = 0; i < most; i++) {
      seen.push(...it.step())
      if (of(seen, 'cartCrashed').length > 0) break
    }
    return seen
  }

  test('벽에 박으면 묶여 두 배로 맞고, 풀리면 돌아온다', () => {
    const it = stage(walled(-4))
    const cart = it.foe('enemy.ironCart', 6)
    const plain = takenFactor(it.player, cart)
    const [crash] = of(untilRam(it), 'cartCrashed')
    expect(crash.ticks).toBe(CART.crashTicks)
    expect(cart.motion).toBe('attack.cartCharge.crash')
    expect(takenFactor(it.player, cart)).toBeCloseTo(plain * CART.openMul)
    const { x } = cart
    run(it, CART.crashTicks - 5)
    expect(cart.x).toBeCloseTo(x)
    run(it, 10)
    expect(cart.open).toBeUndefined()
    expect(takenFactor(it.player, cart)).toBeCloseTo(plain)
  })

  test('길에 선 작은 적도 한 번씩 치인다', () => {
    const it = stage()
    it.foe('enemy.ironCart', 9)
    const small = it.foe('enemy.shambler', 5, 0, true)
    const { health } = small
    const seen = untilRam(it, 400)
    expect(of(seen, 'cartRammed').length).toBeGreaterThan(0)
    expect(small.health).toBeLessThan(health)
  })
})
