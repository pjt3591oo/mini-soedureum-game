// 몰아치기와 생명 방울, 처치 열기의 상한(01의 5.1, 8.9절). 무리를 지운 시험용 월드에서 본다.
import { describe, expect, test } from 'vitest'
import { HEADS } from '../../src/data/heads.ts'
import { ORBS, SPREE } from '../../src/data/spree.ts'
import type { WorldLayout } from '../../src/data/world/worldDef.ts'
import type { Command, DeepReadonly, SimEvent } from '../../src/shared/types.ts'
import type { EnemyState } from '../../src/sim/ai/enemyState.ts'
import { createArenaWorld } from '../../src/sim/arena/world.ts'
import { gainSkillKill } from '../../src/sim/combat/heat.ts'
import { startSkill } from '../../src/sim/combat/skills.ts'
import { lightTicks } from '../../src/sim/combat/swing.ts'
import { createContext } from '../../src/sim/context.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import type { PlayerState } from '../../src/sim/player/playerState.ts'
import { dropOrbs } from '../../src/sim/pond/orbs.ts'
import type { RunState } from '../../src/sim/pond/run.ts'
import { spreeOf } from '../../src/sim/pond/spree.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { SimState } from '../../src/sim/state.ts'
import { generateWorld } from '../../src/sim/world/generate.ts'
import { createFixture, FIXTURE_TERRAINS } from './worldFixture.ts'

const generated = generateWorld(createFixture() as WorldLayout, { terrains: FIXTURE_TERRAINS })
const world = {
  ...generated,
  land: { ...generated.land, spawns: [], spawnsByChunk: generated.spawnsByChunk.map(() => []) },
}
const KILL: Command = { type: 'debug', op: 'kill' }

function open() {
  let now: DeepReadonly<SimState> | null = null
  const recorded = createRecordedSim({
    ...{ build: 'test', runSeed: 3, world },
    trace: (state) => {
      now = state
    },
  })
  const { sim } = recorded
  const { player } = sim.view
  const invariants = createInvariants(world)
  const problems: string[] = []
  const step = (...commands: Command[]): SimEvent[] => {
    sim.step(commands)
    const events = [...sim.drainEvents()]
    const forced = commands.some((each) => each.type === 'debug' && each.op === 'heat')
    if (now) {
      const found = invariants(now, events)
      problems.push(...found.filter((each) => !forced || !each.includes('까닭 없이')))
    }
    return events
  }
  const wait = (ticks: number) => Array.from({ length: ticks }, () => step()).flat()
  step()
  const state = () => now as unknown as SimState
  const run = () => state().run as RunState
  /** 플레이어에게서 `away`에 `count`마리를 세운다 */
  const herd = (count: number, away = 12) =>
    step(
      ...Array.from({ length: count }, (_, i): Command => {
        const at = { x: player.x + away + (i % 5) * 0.2, z: player.z + Math.floor(i / 5) * 0.2 }
        const kind = { enemy: 'enemy.shambler', medium: 'water', passive: true } as const
        return { type: 'debug', op: 'spawn', ...kind, ...at }
      }),
    )
  /** 한 틱에 `count`마리를 죽인다 */
  const kill = (count: number, away?: number) => {
    herd(count, away)
    return step(KILL)
  }
  return { recorded, sim, player, problems, step, wait, state, run, herd, kill }
}
const of = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type)

describe('몰아치기', () => {
  test('처치 수의 단마다 한 번 알리고, 이동과 공격 속도가 는다', () => {
    const it = open()
    for (const [index, { from, move }] of SPREE.steps.entries()) {
      if (index === 0) continue
      it.kill(from - 1 - it.run().spree.count)
      expect(it.run().spree.step).toBe(index - 1)
      const raised = of(it.kill(1), 'spreeRaised')
      expect(raised).toMatchObject([{ step: index, count: from }])
      expect(it.sim.view.run?.spree).toMatchObject({ count: from, step: index })
      expect(spreeOf(it.run()).move).toBe(move)
    }
    expect(it.problems).toEqual([])
  })

  test('마지막 처치 뒤 240틱에 끊긴다. 그 안에 죽이면 다시 센다. 기록은 남는다', () => {
    const it = open()
    it.kill(12)
    expect(of(it.wait(SPREE.keepTicks - 3), 'spreeEnded')).toEqual([])
    it.kill(1)
    expect(it.run().spree.count).toBe(13)
    expect(of(it.wait(SPREE.keepTicks), 'spreeEnded')).toMatchObject([{ count: 13 }])
    expect(it.run().spree).toMatchObject({ count: 0, step: 0, best: 13 })
    // 10 아래에서 끊긴 것은 알리지 않는다
    it.kill(9)
    expect(of(it.wait(SPREE.keepTicks), 'spreeEnded')).toEqual([])
    expect(it.run().spree).toMatchObject({ count: 0, best: 13 })
    expect(it.problems).toEqual([])
  })

  test('쓰러지면 끊긴다', () => {
    const it = open()
    it.kill(10)
    const events = [...it.step({ type: 'debug', op: 'health', value: 0 }), ...it.wait(2)]
    expect(of(events, 'spreeEnded')).toMatchObject([{ count: 10 }])
    expect(it.run().spree.count).toBe(0)
  })

  test('25가 찬 다음 틱에 쇳울림이 7 m를 친다. 죽인 것도 세고, 열기는 주지 않는다', () => {
    const it = open()
    it.kill(24)
    expect(of(it.kill(1), 'spreeBurst')).toEqual([])
    const stand = (away: number) => {
      const { enemies } = it.state()
      const slot = enemies.items.findIndex(({ alive }) => !alive)
      const at = { x: it.player.x + away, z: it.player.z }
      const kind = { enemy: 'enemy.shambler', medium: 'water', passive: true } as const
      it.sim.applyPaused([{ type: 'debug', op: 'spawn', ...kind, ...at }])
      enemies.items[slot].health = 1
      return enemies.items[slot]
    }
    const [near, far] = [stand(5), stand(9)]
    const { heat } = it.player
    const events = it.step()
    expect(of(events, 'spreeBurst')).toMatchObject([{ count: 25, radius: SPREE.burst.radius }])
    expect(of(events, 'enemyDied')).toHaveLength(1)
    expect(near.health).toBeLessThanOrEqual(0)
    expect(far.health).toBe(1)
    expect(it.run().spree).toMatchObject({ count: 26, burst: 0 })
    expect(it.player.heat).toBeLessThanOrEqual(heat)
    expect(of(it.wait(30), 'spreeBurst')).toEqual([])
    expect(it.problems).toEqual([])
  })

  test('한 틱에 60마리를 죽여도 쇳울림은 한 번이다', () => {
    const it = open()
    const events = [...it.kill(60), ...it.wait(30)]
    expect(of(events, 'spreeBurst')).toMatchObject([{ count: 50 }])
    expect(of(events, 'spreeRaised').map(({ step }) => step)).toEqual([1, 2, 3])
    expect(it.problems).toEqual([])
  })

  test('공격 속도가 가장 빨라도 판정 틱은 주기 안에 있다', () => {
    const most = 0.3 + 0.2 + SPREE.steps[4].attack
    for (const head of Object.values(HEADS)) {
      const { hit, total } = lightTicks(head, most)
      expect(hit).toBe(head.windup + head.strike)
      expect(total).toBeGreaterThan(hit)
    }
  })

  test('회차가 없는 전투 방에서는 세지 않고 깨지지도 않는다', () => {
    const arena = createArenaWorld()
    const sim = createSim({ runSeed: 1, world: arena })
    const { x, z } = arena.def.start
    const spawn = { enemy: 'enemy.shambler', medium: 'water', passive: true } as const
    for (let i = 0; i < 30; i++) {
      sim.step([{ type: 'debug', op: 'spawn', ...spawn, x: x + 5, z }])
      sim.step([KILL])
    }
    expect(sim.drainEvents().some(({ type }) => type.startsWith('spree'))).toBe(false)
    expect(sim.view.run).toBeNull()
    expect(spreeOf(null)).toBe(SPREE.steps[0])
  })
})

describe('생명 방울', () => {
  /** 방울을 `count`개 떨어뜨린다. 정예는 셋씩이다 */
  const drop = (it: ReturnType<typeof open>, away: number, elite: 'elite.swift' | null) => {
    const ctx = createContext(it.state(), world, () => {})
    const { x, z } = it.player
    dropOrbs(ctx, it.run(), { id: 'enemy.shambler', elite, x: x + away, z } as EnemyState)
  }
  const living = (it: ReturnType<typeof open>) => it.run().orbs.items.filter(({ alive }) => alive)

  test('정예는 늘 셋, 그 밖은 표의 확률이다', () => {
    const it = open()
    drop(it, 20, 'elite.swift')
    expect(living(it)).toHaveLength(ORBS.elite)
    let dropped = 0
    for (let i = 0; i < 4_000; i++) {
      it.run().orbs.items.forEach((each) => {
        each.alive = false
      })
      drop(it, 20, null)
      dropped += living(it).length
    }
    expect(Math.abs(dropped / 40 - ORBS.chance)).toBeLessThan(1.5)
  })

  test('4.5 m 안이면 끌려와 생명을 8%씩 채우고, 멀면 그대로 있다가 사라진다', () => {
    const it = open()
    const { player } = it
    it.step({ type: 'debug', op: 'health', value: 0.5 })
    const before = player.health
    drop(it, 3, 'elite.swift')
    const taken = of(it.wait(90), 'orbTaken')
    expect(taken).toHaveLength(3)
    for (const { heal } of taken) expect(heal).toBeCloseTo(ORBS.heal * player.healthMax, 9)
    expect(player.health - before).toBeCloseTo(3 * ORBS.heal * player.healthMax, 9)

    drop(it, 12, 'elite.swift')
    it.wait(ORBS.lifeTicks - 1)
    expect(living(it)).toHaveLength(3)
    it.wait(2)
    expect(living(it)).toHaveLength(0)
    expect(it.problems).toEqual([])
  })

  test('생명이 가득해도 줍고, 최대를 넘지 않는다', () => {
    const it = open()
    drop(it, 2, 'elite.swift')
    const taken = of(it.wait(90), 'orbTaken')
    expect(taken.map(({ heal }) => heal)).toEqual([0, 0, 0])
    expect(it.player.health).toBe(it.player.healthMax)
  })

  test('풀이 가득 차면 가장 오래된 것을 지운다', () => {
    const it = open()
    drop(it, 20, 'elite.swift')
    it.step()
    for (let i = 0; i < ORBS.max / ORBS.elite; i++) drop(it, 20, 'elite.swift')
    expect(living(it)).toHaveLength(ORBS.max)
    expect(living(it).every(({ age }) => age === 0)).toBe(true)
  })
})

test('한 번 쓴 스킬의 처치 열기는 온전한 처치 하나의 몫을 넘지 않는다', () => {
  const it = open()
  const ctx = createContext(it.state(), world, () => {})
  const player = ctx.state.player as PlayerState
  const { killHeat } = player.rules
  const whole = { minor: false } as unknown as EnemyState
  const minor = { minor: true } as unknown as EnemyState
  startSkill(ctx, 0)
  player.killsLeft = 1
  gainSkillKill(ctx, whole)
  expect(player.heat).toBe(killHeat / 2)
  gainSkillKill(ctx, minor)
  expect(player.heat).toBe(killHeat / 2 + killHeat / 8)
  for (let i = 0; i < 30; i++) gainSkillKill(ctx, whole)
  expect(player.heat).toBe(killHeat)
  // 달군 비용보다 적어 스킬만으로 끓음까지 돌지 못한다
  expect(killHeat).toBeLessThan(player.rules.heatedCost)
})

test('몰아치기와 방울이 든 회차도 재생이 같다', () => {
  const it = open()
  for (let i = 0; i < 6; i++) {
    it.kill(18, 3)
    it.step({ type: 'move', dir: ((i % 8) + 1) as 1 })
    it.wait(70)
  }
  expect(it.run().spree.count).toBeGreaterThan(100)
  const again = playReplay(JSON.parse(JSON.stringify(it.recorded.exportReplay())), world)
  expect(again.finalHash).toBe(it.sim.hash())
})
