// 날아가는 몸과 무게(01의 8.10절): 누가 날고, 얼마나 가고, 무엇을 치고, 떨어진 자리에서 무엇이 나는가.
import { describe, expect, test } from 'vitest'
import { ENEMIES, enemyOf, type ReadyEnemyId, WAKE_TICKS } from '../../data/enemies.ts'
import { FLING, WEIGHT } from '../../data/fling.ts'
import { WORLD_DEF } from '../../data/world/worldDef.ts'
import { distance } from '../../shared/math.ts'
import type { HitSource, SimEvent } from '../../shared/types.ts'
import { type SpawnOptions, spawnEnemy } from '../ai/spawn.ts'
import { createContext } from '../context.ts'
import { createState } from '../state.ts'
import { resolveEnemyHits } from '../systems/resolveEnemyHits.ts'
import { settleDeaths } from '../systems/settleDeaths.ts'
import { castWalls } from '../world/collide.ts'
import { type Collider, createSimWorld, type SimWorld } from '../world/world.ts'
import { damageEnemy, playerPower } from './damage.ts'
import { urnsAloft } from './fling.ts'
import { hasStatus, shove } from './status.ts'

const AREA = { x: 290, z: 890, size: 100 }
const openWorld = createSimWorld({ def: WORLD_DEF, area: AREA })
type Of<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>

function stage(world: SimWorld = openWorld) {
  const state = createState(3, world)
  let events: SimEvent[] = []
  const ctx = createContext(state, world, (event) => events.push(event))
  const { player } = state
  player.health = 1e9
  const step = (): SimEvent[] => {
    ctx.bodies.rebuild()
    resolveEnemyHits(ctx)
    settleDeaths(ctx)
    const out = events
    events = []
    return out
  }
  return {
    ...{ ctx, state, player, step },
    foe(id: ReadyEnemyId, dx: number, dz = 0, more: Partial<SpawnOptions> = { minor: true }) {
      const index = spawnEnemy(ctx, {
        ...{ id, x: player.x + dx, z: player.z + dz, medium: 'water', level: 1 },
        ...{ aware: false, passive: true, ...more },
      })
      const enemy = state.enemies.items[index]
      enemy.modeTicks = WAKE_TICKS
      return { index, enemy }
    },
    kill(index: number, source: HitSource = 'heavy', facing = 0, fling?: number) {
      const more = fling === undefined ? {} : { fling }
      damageEnemy(ctx, index, { amount: 1e7, source, step: 0, critical: false, facing, ...more })
    },
    run: (ticks: number): SimEvent[] => Array.from({ length: ticks }, step).flat(),
  }
}
const of = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((each): each is Of<T> => each.type === type)

/** 벽 없이 6 m 넘게 트인 쪽 */
function openWay({ player }: ReturnType<typeof stage>, from: number): number {
  for (let i = 0; i < 16; i++) {
    const facing = (i * Math.PI) / 8
    const [cos, sin] = [Math.cos(facing), Math.sin(facing)]
    const [x, z] = [player.x + from * cos, player.z + from * sin]
    if (castWalls(openWorld, x, z, 7 * cos, 7 * sin, 0.8) === 1) return facing
  }
  throw new Error('트인 쪽이 없다')
}

describe('누가 나는가', () => {
  test.each([
    ['heavy', true],
    ['quench', true],
    ['execute', true],
    ['light', false],
    ['skill', false],
    ['field', false],
    ['burning', false],
  ] as const)('%s에 죽은 졸개: %s', (source, flies) => {
    const it = stage()
    it.kill(it.foe('enemy.shambler', 2).index, source)
    const events = it.step()
    expect(of(events, 'enemyDied')).toHaveLength(1)
    expect(of(events, 'bodyFlung')).toHaveLength(flies ? 1 : 0)
    expect(of(events, 'enemyDied')[0].flung).toBe(flies ? true : undefined)
  })

  test('온전한 적과 정예는 제자리에 쓰러지고, 재항아리는 난다', () => {
    const it = stage()
    it.kill(it.foe('enemy.shambler', 2, 0, {}).index)
    it.kill(it.foe('enemy.shambler', 3, 0, { minor: true, elite: 'elite.plated' }).index)
    expect(of(it.step(), 'bodyFlung')).toHaveLength(0)
    it.kill(it.foe('enemy.ashUrn', 2, 0, {}).index)
    expect(of(it.step(), 'bodyFlung')).toHaveLength(1)
  })

  test('함께 나는 수에 상한이 있고 넘치면 그 자리에 쓰러진다', () => {
    const it = stage()
    const many = Array.from({ length: FLING.most + 5 }, () => it.foe('enemy.shambler', 2).index)
    for (const index of many) it.kill(index)
    const events = it.step()
    expect(of(events, 'enemyDied')).toHaveLength(FLING.most + 5)
    expect(of(events, 'bodyFlung')).toHaveLength(FLING.most)
  })
})

describe('나는 길', () => {
  test.each(['enemy.mudHopper', 'enemy.shambler', 'enemy.slagCrab'] as const)(
    '%s는 맞은 쪽으로 3~5 m를 곧게 가서 알린 자리에 떨어진다',
    (id) => {
      const it = stage()
      const facing = openWay(it, 1)
      it.kill(it.foe(id, Math.cos(facing), Math.sin(facing)).index, 'heavy', facing)
      const [flung] = of(it.step(), 'bodyFlung')
      const away = distance(flung, { x: flung.toX, z: flung.toZ })
      expect(away).toBeGreaterThanOrEqual(3 - 1e-6)
      expect(away).toBeLessThanOrEqual(5 + 1e-6)
      expect(flung.wall).toBe(false)
      expect(of(it.run(flung.ticks - 1), 'bodyLanded')).toHaveLength(0)
      const [landed] = of(it.step(), 'bodyLanded')
      expect(landed.target).toEqual(flung.target)
      expect(distance(landed, { x: flung.toX, z: flung.toZ })).toBeLessThan(1e-6)
      expect(it.state.flights).toHaveLength(0)
    },
  )

  test('벽에 부딪히면 그 자리에서 끝난다', () => {
    const { x, z } = createState(3, openWorld).player
    const facing = openWay(stage(), 1)
    const at = (away: number) => [away * Math.cos(facing), away * Math.sin(facing)] as const
    const [bx, bz] = at(5)
    const wall: Collider = {
      ...{ kind: 'box', x: x + bx, z: z + bz, halfX: 0.5, halfZ: 6, facing },
      ...{ bottom: -50, top: 100, gate: null },
    }
    const it = stage(createSimWorld({ def: WORLD_DEF, area: AREA, colliders: [wall] }))
    it.kill(it.foe('enemy.shambler', ...at(2)).index, 'heavy', facing)
    const [flung] = of(it.step(), 'bodyFlung')
    expect(flung.wall).toBe(true)
    expect(distance(flung, { x: flung.toX, z: flung.toZ })).toBeLessThan(3)
    expect(of(it.run(flung.ticks), 'bodyLanded')[0].wall).toBe(true)
  })
})

describe('부딪힘', () => {
  function lineUp(count: number, health?: number) {
    const it = stage()
    const facing = openWay(it, 1)
    const at = (away: number) => [away * Math.cos(facing), away * Math.sin(facing)] as const
    const body = it.foe('enemy.shambler', ...at(1))
    const others = Array.from({ length: count }, (_, i) =>
      it.foe('enemy.shambler', ...at(1.9 + 0.5 * i), { minor: true }),
    )
    for (const { enemy } of others) enemy.health = health ?? 1e6
    it.kill(body.index, 'heavy', facing)
    return { it, others, events: [...it.step(), ...it.run(40)] }
  }

  test('셋까지 0.5W로 치고 비틀거리게 한다', () => {
    const { it, others, events } = lineUp(5)
    const hits = of(events, 'hitLanded').filter(({ byBody }) => byBody)
    expect(hits).toHaveLength(FLING.hits)
    expect(new Set(hits.map(({ target }) => target.index)).size).toBe(FLING.hits)
    for (const { source } of hits) expect(source).toBe('field')
    const hurt = others.filter(({ enemy }) => enemy.health < 1e6)
    expect(hurt).toHaveLength(FLING.hits)
    for (const { enemy } of hurt) {
      expect(1e6 - enemy.health).toBeCloseTo(FLING.power * playerPower(it.player), 3)
      expect(hasStatus(enemy, 'status.stagger') || hasStatus(enemy, 'status.displaced')).toBe(true)
    }
    expect(of(events, 'bodyLanded')[0].hits).toBe(FLING.hits)
  })

  test('날아온 몸에 죽은 것은 한 번만 더 날고, 보상과 죽음은 한 번씩이다', () => {
    const { events } = lineUp(8, 0.001)
    const flung = of(events, 'bodyFlung')
    const died = of(events, 'enemyDied')
    expect(flung.filter(({ chain }) => chain === 1)).toHaveLength(1)
    expect(flung.some(({ chain }) => chain === 2)).toBe(true)
    expect(Math.max(...flung.map(({ chain }) => chain))).toBe(FLING.chain)
    const names = died.map(({ target }) => `${target.index}:${target.gen}`)
    expect(new Set(names).size).toBe(names.length)
    expect(of(events, 'bodyLanded')).toHaveLength(flung.length)
  })

  test('같은 자리에서 두 번 돌리면 같다', () => {
    expect(lineUp(6, 0.001).events).toEqual(lineUp(6, 0.001).events)
  })
})

describe('떨어진 자리', () => {
  test.each([
    ['enemy.sparker', 'sparkPopped'],
    ['enemy.slagCrab', 'telegraphStarted'],
    ['enemy.ashUrn', 'urnBroken'],
  ] as const)('%s의 %s는 떨어진 자리에서 한 번 난다', (id, type) => {
    const it = stage()
    const facing = openWay(it, 1)
    const more = id === 'enemy.ashUrn' ? {} : { minor: true as const }
    it.kill(it.foe(id, Math.cos(facing), Math.sin(facing), more).index, 'heavy', facing)
    const first = it.step()
    expect(of(first, type)).toHaveLength(0)
    const [flung] = of(first, 'bodyFlung')
    expect(urnsAloft(it.state)).toBe(id === 'enemy.ashUrn' ? 1 : 0)
    const made = of(it.run(flung.ticks + 2), type)
    expect(made).toHaveLength(1)
    expect(distance(made[0], { x: flung.toX, z: flung.toZ })).toBeLessThan(1e-6)
    expect(urnsAloft(it.state)).toBe(0)
  })
})

describe('무게', () => {
  test('가벼운 몸은 더, 무거운 몸은 덜 밀린다', () => {
    const it = stage()
    const gone = (id: ReadyEnemyId) => {
      const { enemy } = it.foe(id, 3)
      shove(enemy, 0, 1, 1)
      return Math.hypot(enemy.push.x, enemy.push.z)
    }
    const normal = gone('enemy.shambler')
    expect(gone('enemy.charHound') / normal).toBeCloseTo(WEIGHT.light)
    expect(gone('enemy.sledger') / normal).toBeCloseTo(WEIGHT.heavy)
  })

  test('셋이 모두 쓰인다', () => {
    const ids = Object.keys(ENEMIES) as ReadyEnemyId[]
    const used = new Set(ids.map((id) => enemyOf(id).weight ?? 'normal'))
    expect([...used].sort()).toEqual(['heavy', 'light', 'normal'])
  })
})
