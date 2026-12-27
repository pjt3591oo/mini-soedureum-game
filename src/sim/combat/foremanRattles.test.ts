// 끓는 솥귀와 풀무 허파(02의 13절). 전투 방에서 방울 하나만 달고 본다.
import { describe, expect, test } from 'vitest'
import { BOIL, HEAT } from '../../data/player.ts'
import type { EnemyId, RattleId } from '../../shared/ids.ts'
import type { Command, SimEvent } from '../../shared/types.ts'
import { createArenaWorld } from '../arena/world.ts'
import { createContext } from '../context.ts'
import { wearRattle } from '../player/build.ts'
import { hitPlayer } from '../player/hurt.ts'
import type { PlayerState } from '../player/playerState.ts'
import { createSim } from '../sim.ts'
import { createState } from '../state.ts'
import { playerPower } from './damage.ts'
import { heavyTicks } from './swing.ts'

const world = createArenaWorld()
const { start } = world.def

function open(...rattles: RattleId[]) {
  const sim = createSim({ runSeed: 1, world })
  const events: SimEvent[] = []
  const step = (...commands: Command[]) => {
    sim.step(commands)
    events.push(...sim.drainEvents())
  }
  const run = (ticks: number) => {
    for (let i = 0; i < ticks; i++) step()
  }
  const foe = (enemy: EnemyId, dx: number, dz = 0, level = 9) =>
    sim.applyPaused([
      { type: 'debug', op: 'spawn', enemy, level, passive: true, x: start.x + dx, z: start.z + dz },
    ])
  const heat = (value: number) => sim.applyPaused([{ type: 'debug', op: 'heat', value }])
  const of = <T extends SimEvent['type']>(type: T) =>
    events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type)
  sim.applyPaused([
    { type: 'debug', op: 'waves', on: false },
    ...rattles.map(
      (rattle, ring) => ({ type: 'wearRattle', ring, rattle }) as Command & { type: 'wearRattle' },
    ),
  ])
  step({ type: 'aim', x: (start.x + 10) * 32, z: start.z * 32 })
  return { sim, player: sim.view.player, enemies: sim.view.enemies, step, run, foe, heat, of }
}

describe('끓는 솥귀', () => {
  /** 창이 다 흐를 때까지 둔다 */
  const fizzle = (...rattles: RattleId[]) => {
    const it = open(...rattles)
    it.foe('enemy.lump', 3)
    it.foe('enemy.lump', 9)
    it.step()
    it.heat(HEAT.max)
    for (let i = 0; i < 2_000 && it.of('boilEnded').length === 0; i++) it.step()
    expect(it.of('boilEnded')).toMatchObject([{ reason: 'fizzle' }])
    return it
  }

  test('헛김을 내면 굳는 대신 4 m가 터지고 열기는 0이다', () => {
    const it = fizzle('rattle.boilingLug')
    expect(it.of('fizzleBurst')).toMatchObject([{ radius: 4 }])
    expect(it.of('hitLanded')).toHaveLength(1)
    expect(it.player).toMatchObject({ heat: 0, motion: 'idle', health: it.player.healthMax })
  })

  test('터지는 피해는 3W다', () => {
    const it = open('rattle.boilingLug')
    it.sim.applyPaused([
      {
        ...{ type: 'debug', op: 'spawn', enemy: 'enemy.lump', medium: 'ash', level: 30 },
        ...{ passive: true, x: start.x + 3, z: start.z },
      },
    ])
    it.step()
    it.heat(HEAT.max)
    let power = 0
    for (let i = 0; i < 2_000 && it.of('boilEnded').length === 0; i++) {
      power = playerPower(it.player as PlayerState)
      it.step()
    }
    const [hit] = it.of('hitLanded')
    expect(hit.damage / (hit.critical ? 1.5 : 1) / power).toBeCloseTo(3, 6)
  })

  test('달지 않으면 굳기만 한다', () => {
    const it = fizzle()
    expect(it.of('fizzleBurst')).toEqual([])
    expect(it.of('hitLanded')).toEqual([])
    expect(it.player).toMatchObject({ heat: 0, motion: 'stagger' })
    it.run(BOIL.fizzleStaggerTicks + 1)
    expect(it.player.motion).toBe('idle')
  })

  /** 끓는 채로 세 번 친다 */
  const swings = (heat: number, ...rattles: RattleId[]) => {
    const it = open(...rattles)
    it.foe('enemy.lump', 1.8)
    it.step()
    it.heat(heat)
    it.step({ type: 'light', down: true })
    for (let i = 0; i < 400 && it.of('swingStarted').length < 4; i++) it.step()
    return it.of('fieldStarted').filter(({ kind }) => kind === 'fireFurrow').length
  }

  test('끓는 동안 약공격마다 불고랑을 남기고, 센박의 3타에도 하나만 남긴다', () => {
    expect(swings(HEAT.max, 'rattle.boilingLug')).toBe(3)
    expect(swings(HEAT.max, 'rattle.boilingLug', 'rattle.downbeat')).toBe(3)
    expect(swings(HEAT.max)).toBe(0)
    expect(swings(500, 'rattle.boilingLug')).toBe(0)
  })
})

describe('풀무 허파', () => {
  const strike = (...rattles: RattleId[]) => {
    const it = open(...rattles)
    it.foe('enemy.shambler', 2.4)
    it.step()
    it.heat(0)
    it.step({ type: 'heavy', phase: 'press' })
    for (let i = 0; i < 90 && it.player.charge01 < 1; i++) it.step()
    const gap = it.enemies[0].x - it.player.x
    it.step({ type: 'heavy', phase: 'release' })
    for (let i = 0; i < 30 && it.of('hitLanded').length === 0; i++) it.step()
    expect(it.of('hitLanded')).toHaveLength(1)
    return { gap, heat: it.player.heat }
  }

  test('모으는 동안 곁의 적이 끌려 오고, 모아 친 강공격이 열기를 10 더 준다', () => {
    const plain = strike()
    const lung = strike('rattle.bellowsLung')
    expect(plain.gap).toBeCloseTo(2.4, 1)
    expect(lung.gap).toBeLessThan(plain.gap - 0.5)
    expect(lung.heat - plain.heat).toBe(100)
  })

  test('끌리지 않는 적과 먼 적은 그대로다', () => {
    const it = open('rattle.bellowsLung')
    it.foe('enemy.lump', 2.4)
    it.foe('enemy.shambler', 5)
    it.step({ type: 'heavy', phase: 'press' })
    it.run(60)
    expect(it.enemies[0].x).toBeCloseTo(start.x + 2.4, 5)
    expect(it.enemies[1].x).toBeCloseTo(start.x + 5, 5)
  })

  test('공격 속도가 올라도 모으기는 0.5초다', () => {
    const it = open('rattle.bellowsLung')
    it.heat(900)
    it.step({ type: 'heavy', phase: 'press' })
    expect(it.player.motionTicks).toBe(heavyTicks(0).charge)
    const plain = open()
    plain.heat(900)
    plain.step({ type: 'heavy', phase: 'press' })
    expect(plain.player.motionTicks).toBeLessThan(heavyTicks(0).charge)
  })

  test('모으는 동안에만 25% 더 아프다', () => {
    const hurt = (motion: 'idle' | 'charge', worn: boolean) => {
      const ctx = createContext(createState(1, world), world, () => {})
      const { player } = ctx.state
      if (worn) wearRattle(player, 0, 'rattle.bellowsLung')
      player.motion = motion
      const before = player.health
      expect(hitPlayer(ctx, { damage: 10, level: 1, facing: 0, ground: false })).toBe('hit')
      return before - player.health
    }
    const base = hurt('idle', false)
    expect(hurt('charge', false)).toBeCloseTo(base, 9)
    expect(hurt('idle', true)).toBeCloseTo(base, 9)
    expect(hurt('charge', true)).toBeCloseTo(base * 1.25, 9)
  })
})
