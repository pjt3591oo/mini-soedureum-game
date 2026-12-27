import { describe, expect, test } from 'vitest'
import { ARENA_CENTER, ARENA_STRUCTURES } from '../../data/world/arena.ts'
import { createRng, nextInt } from '../../shared/rng.ts'
import type { Command, MoveDir } from '../../shared/types.ts'
import { createRecordedSim, playReplay } from '../replay.ts'
import { createSim, type Sim } from '../sim.ts'
import { collidersOf, distanceToCollider, moveBody } from '../world/collide.ts'
import { createArenaWorld } from './world.ts'

const world = createArenaWorld()
const living = (sim: Sim) => sim.view.enemies.filter(({ alive }) => alive)

describe('전투 방', () => {
  test('막는 자리는 모두 그리는 구조물에서 나온다', () => {
    expect(world.colliders).toEqual(ARENA_STRUCTURES.flatMap(collidersOf))
  })

  test('어느 쪽으로 걸어도 방을 나가지 못한다', () => {
    for (let i = 0; i < 720; i++) {
      const angle = (i / 720) * 2 * Math.PI
      const body = { ...ARENA_CENTER }
      for (let step = 0; step < 300; step++) {
        moveBody(world, body, 0.3 * Math.cos(angle), 0.3 * Math.sin(angle), 0.4)
      }
      expect(Math.abs(body.x - ARENA_CENTER.x)).toBeLessThan(20)
      expect(Math.abs(body.z - ARENA_CENTER.z)).toBeLessThan(20)
    }
  })

  test('가운데 8 m는 비어 있고, 카메라 앞쪽(남서)에는 키를 넘는 것이 없다', () => {
    for (const each of world.colliders) {
      expect(distanceToCollider(ARENA_CENTER, each)).toBeGreaterThan(6)
    }
    for (const { x, z, height } of ARENA_STRUCTURES) {
      const up = (x - ARENA_CENTER.x - (z - ARENA_CENTER.z)) * Math.SQRT1_2
      if (up < -6) expect(height).toBeLessThan(2)
    }
  })
})

describe('파도', () => {
  test('소·중·대가 차례로 되풀이되고 다 죽어야 다음 판이 온다', () => {
    const sim = createSim({ runSeed: 4, world })
    const counts: number[] = []
    for (let n = 0; n < 6; n++) {
      while (living(sim).length === 0) sim.step([])
      counts.push(living(sim).length)
      const { x, z } = sim.view.player
      for (const enemy of living(sim)) {
        expect(Math.hypot(enemy.x - x, enemy.z - z)).toBeGreaterThan(10)
        for (const each of world.colliders) {
          expect(distanceToCollider(enemy, each)).toBeGreaterThan(0.4)
        }
      }
      sim.applyPaused([{ type: 'debug', op: 'kill' }])
      sim.step([])
      expect(living(sim)).toEqual([])
      expect(sim.view.wave).toMatchObject({ phase: 'rest', number: n + 1, restLeft: 360 })
    }
    for (const n of [0, 3]) {
      expect(counts[n]).toBeGreaterThanOrEqual(3)
      expect(counts[n]).toBeLessThanOrEqual(5)
      expect(counts[n + 1]).toBeGreaterThanOrEqual(6)
      expect(counts[n + 1]).toBeLessThanOrEqual(9)
      expect(counts[n + 2]).toBeGreaterThanOrEqual(12)
      expect(counts[n + 2]).toBeLessThanOrEqual(18)
    }
    const types = sim.drainEvents().map(({ type }) => type)
    expect(types.filter((type) => type === 'waveCleared')).toHaveLength(6)
    expect(types.filter((type) => type === 'enemyDied')).toHaveLength(
      counts.reduce((sum, count) => sum + count, 0),
    )
  })

  test('foes를 주면 그 수만 되풀이한다', () => {
    const sim = createSim({ runSeed: 4, world: createArenaWorld({ foes: 11 }) })
    for (let i = 0; i < 150; i++) sim.step([])
    expect(living(sim)).toHaveLength(11)
  })

  test('죽었다 일어나면 적을 치우고 첫 판부터 다시 연다', () => {
    const sim = createSim({ runSeed: 4, world })
    for (let i = 0; i < 160; i++) sim.step([])
    sim.applyPaused([{ type: 'debug', op: 'health', value: 0 }])
    sim.step([])
    expect(living(sim).length).toBeGreaterThan(0)
    sim.applyPaused([{ type: 'revive' }])
    expect(living(sim)).toEqual([])
    expect(sim.view.wave).toMatchObject({ number: 0, phase: 'rest', restLeft: 150 })
  })
})

test('모든 명령을 섞은 회차를 재생하면 해시가 같다', () => {
  const recorded = createRecordedSim({ build: 'test', runSeed: 21, world })
  const script = createRng(8)
  const { sim } = recorded
  sim.applyPaused([{ type: 'chooseHead', head: 'head.twin' }])
  sim.applyPaused([{ type: 'wearRattle', ring: 0, rattle: 'rattle.twiceQuench' }])
  const pick = (): Command => {
    switch (nextInt(script, 9)) {
      case 0:
        return { type: 'light', down: nextInt(script, 2) === 0 }
      case 1:
        return { type: 'heavy', phase: nextInt(script, 2) === 0 ? 'press' : 'release' }
      case 2:
        return { type: 'roll' }
      case 3:
        return { type: 'use' }
      case 4:
        return { type: 'flask' }
      case 5:
        return { type: 'skill', slot: nextInt(script, 3) as 0 | 1 | 2 }
      case 6:
        return { type: 'heavyCancel' }
      case 7: {
        const [x, z] = [336 * 32 + nextInt(script, 1024), 912 * 32 + nextInt(script, 1024)]
        return { type: 'aim', x, z }
      }
      default:
        return { type: 'move', dir: nextInt(script, 9) as MoveDir }
    }
  }
  const seen = new Set<string>()
  for (let tick = 0; tick < 6_000; tick++) {
    if (tick % 900 === 899) sim.applyPaused([{ type: 'debug', op: 'kill' }])
    if (sim.view.player.motion === 'dead') sim.applyPaused([{ type: 'revive' }])
    sim.step(tick % 7 === 0 ? [pick(), pick()] : [])
    for (const { type } of sim.drainEvents()) seen.add(type)
  }
  expect(seen).toContain('rolled')
  expect(seen).toContain('waveStarted')
  expect(seen).toContain('enemyDied')
  const replayed = playReplay(JSON.parse(JSON.stringify(recorded.exportReplay())), world)
  expect(replayed.finalHash).toBe(sim.hash())
})

test('준비되지 않은 적과 잘못된 값은 거절한다', () => {
  const sim = createSim({ runSeed: 1, world })
  const before = sim.hash()
  sim.applyPaused([
    { type: 'debug', op: 'spawn', enemy: 'enemy.none' as 'enemy.lump', x: 352, z: 928 },
    { type: 'debug', op: 'spawn', enemy: 'enemy.lunger', x: Number.NaN, z: 928 },
    {
      type: 'debug',
      op: 'spawn',
      enemy: 'enemy.lunger',
      x: 352,
      z: 928,
      elite: 'elite.none' as 'elite.plated',
    },
    { type: 'debug', op: 'spawn', enemy: 'enemy.sootMoths', x: 352, z: 928, elite: 'elite.plated' },
    { type: 'debug', op: 'heat', value: 1001 },
    { type: 'wearRattle', ring: 0, rattle: 'rattle.none' as 'rattle.farChain' },
    { type: 'wearRattle', ring: 3, rattle: null },
    { type: 'chooseHead', head: 'toString' as 'head.pick' },
  ])
  expect(sim.hash()).toBe(before)
  expect(sim.drainEvents().map((each) => 'reason' in each && each.reason)).toEqual([
    'unavailable',
    'invalid',
    'invalid',
    'unavailable',
    'invalid',
    'unavailable',
    'invalid',
    'invalid',
  ])
})

test('디버그 명령으로 정예 넷을 세운다', () => {
  const kinds = ['elite.chilling', 'elite.echoing', 'elite.plated', 'elite.pulling'] as const
  const sim = createSim({ runSeed: 1, world })
  const spawn = { type: 'debug', op: 'spawn', enemy: 'enemy.lunger', z: 928 } as const
  sim.applyPaused(kinds.map((elite, i) => ({ ...spawn, elite, x: 352 + 2 * i })))
  const stood = sim.view.enemies.filter(({ alive, elite }) => alive && elite)
  expect(stood.map(({ elite }) => elite)).toEqual(kinds)
})
