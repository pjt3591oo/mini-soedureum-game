import { describe, expect, test } from 'vitest'
import { WORLD_DEF } from '../../data/world/worldDef.ts'
import type { Command, SimEvent } from '../../shared/types.ts'
import { createContext, type SimContext } from '../context.ts'
import { createSim } from '../sim.ts'
import { createState } from '../state.ts'
import { actPlayer } from '../systems/actPlayer.ts'
import { type Collider, createSimWorld } from '../world/world.ts'
import { hitPlayer, staggerPlayer } from './hurt.ts'
import { ageBuffer, pressIntent, takeIntent } from './intent.ts'
import { advanceMotion, canStart, startMotion } from './motion.ts'

const { start } = WORLD_DEF
const area = { x: 300, z: 910, size: 70 }
const world = createSimWorld({ def: WORLD_DEF, area })
const ROLL: Command = { type: 'roll' }

function open(colliders: Collider[] = []) {
  const sim = createSim({ runSeed: 1, world: createSimWorld({ def: WORLD_DEF, colliders, area }) })
  const run = (ticks: number) => {
    for (let i = 0; i < ticks; i++) sim.step([])
  }
  return { sim, run, player: sim.view.player }
}

function context(): { ctx: SimContext; events: SimEvent[] } {
  const events: SimEvent[] = []
  const ctx = createContext(createState(1, world), world, (event) => events.push(event))
  return { ctx, events }
}

describe('구르기', () => {
  test('15틱 동안 4.5 m를 가고 그동안만 무적이다', () => {
    const { sim, run, player } = open()
    sim.step([{ type: 'move', dir: 2 }, ROLL])
    expect(player).toMatchObject({ motion: 'roll', motionTick: 1, invulnerable: true })
    run(14)
    expect(player.x - start.x).toBeCloseTo(4.5, 9)
    expect(player.invulnerable).toBe(true)
    run(1)
    expect(player.invulnerable).toBe(false)
    // 이동을 누르고 있으면 일어나는 구간을 걷기로 끊는다
    expect(player.motion).toBe('run')
  })

  test('이동 입력이 없으면 커서 쪽으로 구르고 제자리에서 일어난다', () => {
    const { sim, run, player } = open()
    sim.step([{ type: 'aim', x: start.x * 32, z: (start.z - 9) * 32 }, ROLL])
    run(18)
    expect(player.x).toBeCloseTo(start.x, 9)
    expect(player.z).toBeCloseTo(start.z - 4.5, 9)
    expect(player).toMatchObject({ motion: 'roll', motionTick: 19 })
    run(2)
    expect(player).toMatchObject({ motion: 'idle', motionTick: 0 })
  })

  test('충전 두 번을 쓰면 거절하고, 150틱마다 하나씩 찬다', () => {
    const { sim, run, player } = open()
    sim.step([ROLL])
    run(20)
    sim.step([ROLL])
    expect(player.roll.charges).toBe(0)
    run(20)
    sim.drainEvents()
    sim.step([ROLL])
    expect(sim.drainEvents()).toEqual([
      { type: 'useDenied', tick: 43, intent: 'roll', reason: 'empty', blocker: null },
    ])
    // 첫 구르기는 1틱에 시작했다
    run(151 - 43 - 1)
    expect(player.roll.charges).toBe(0)
    run(1)
    expect(player.roll.charges).toBe(1)
    run(149)
    expect(player.roll.charges).toBe(1)
    run(1)
    expect(player.roll).toEqual({ charges: 2, max: 2, next01: 1 })
  })

  test('벽을 지나지 못한다', () => {
    const wall: Collider = {
      ...{ kind: 'box', x: start.x + 2, z: start.z, halfX: 0.3, halfZ: 4 },
      ...{ facing: 0, bottom: 0, top: 5, gate: null },
    }
    const { sim, run, player } = open([wall])
    sim.step([{ type: 'move', dir: 2 }, ROLL])
    run(30)
    expect(player.x).toBeCloseTo(start.x + 2 - 0.3 - 0.4, 9)
  })

  test('적의 몸은 지나가고, 걸어서는 막힌다', () => {
    const { sim, run, player } = open()
    const at = { x: start.x + 2, z: start.z }
    sim.applyPaused([
      { type: 'debug', op: 'spawn', enemy: 'enemy.lidbearer', ...at, passive: true },
    ])
    sim.step([{ type: 'move', dir: 2 }])
    run(60)
    expect(player.x).toBeCloseTo(start.x + 2 - 0.9, 6)
    expect(sim.view.enemies[0]).toMatchObject(at)
    sim.step([ROLL])
    run(30)
    expect(player.x).toBeGreaterThan(start.x + 4)
    expect(sim.view.enemies[0]).toMatchObject(at)
  })
})

describe('선입력', () => {
  test('누른 틱과 그 뒤 9틱까지 기다린다', () => {
    const { player } = context().ctx.state
    startMotion(player, 'stagger', 100)
    pressIntent(player, 'roll')
    for (let i = 0; i < 9; i++) {
      expect(takeIntent(player)).toBeNull()
      ageBuffer(player)
    }
    expect(player.buffer).not.toBeNull()
    ageBuffer(player)
    expect(player.buffer).toBeNull()
  })

  test('휘두르는 동안 누른 것은 그 동작이 받아 줄 때까지 늙지 않는다. 약공격만 9틱이다', () => {
    const { player } = context().ctx.state
    startMotion(player, 'light1', 40)
    pressIntent(player, 'heavy')
    for (let i = 0; i < 30; i++) ageBuffer(player)
    expect(player.buffer?.intent).toBe('heavy')
    pressIntent(player, 'light')
    for (let i = 0; i < 10; i++) ageBuffer(player)
    expect(player.buffer).toBeNull()
  })

  test('누르고 있는 오른쪽 버튼은 할 수 있게 되는 틱에 모으기를 시작한다. 연타보다 먼저다', () => {
    const { player } = context().ctx.state
    startMotion(player, 'stagger', 18)
    player.lightHeld = true
    player.heavyHeld = true
    expect(takeIntent(player)).toBeNull()
    for (let i = 0; i < 18; i++) advanceMotion(player)
    expect(takeIntent(player)?.intent).toBe('heavy')
  })

  test('나중에 누른 것이 앞의 것을 덮고, 할 수 있는 첫 틱에 한 번만 나온다', () => {
    const { player } = context().ctx.state
    startMotion(player, 'skill', 3)
    pressIntent(player, 'flask')
    pressIntent(player, 'skill', 1)
    advanceMotion(player)
    advanceMotion(player)
    expect(takeIntent(player)).toBeNull()
    advanceMotion(player)
    expect(takeIntent(player)).toMatchObject({ intent: 'skill', slot: 1 })
    expect(takeIntent(player)).toBeNull()
  })

  test('누르고 있는 약공격은 이어지고, 떼거나 heavyCancel이면 멈춘다', () => {
    const { sim } = open()
    const { ctx } = context()
    ctx.state.player.lightHeld = true
    expect(takeIntent(ctx.state.player)).toMatchObject({ intent: 'light' })
    sim.step([{ type: 'light', down: true }, { type: 'heavyCancel' }])
    expect(sim.view.player).toMatchObject({ lightHeld: false, heavyHeld: false, buffer: null })
  })

  test('구르는 중에 누른 구르기가 옮겨 간 다음 틱에 이어진다', () => {
    const { sim, run, player } = open()
    sim.step([ROLL])
    run(9)
    sim.step([ROLL])
    run(4)
    expect(player.motionTick).toBe(15)
    run(1)
    expect(player).toMatchObject({ motion: 'roll', motionTick: 1, roll: { charges: 0 } })
  })
})

describe('동작의 틀', () => {
  test('n틱짜리 동작은 정확히 n틱 이어진다', () => {
    const { sim, run, player } = open()
    sim.step([{ type: 'move', dir: 2 }, ROLL])
    run(15)
    const { ctx } = context()
    startMotion(ctx.state.player, 'skill', 30)
    let ticks = 1
    for (; ctx.state.player.motion === 'skill'; ticks++) advanceMotion(ctx.state.player)
    expect(ticks - 1).toBe(30)
    expect(player.motionTick).toBe(0)
  })

  test('약공격은 판정이 지난 뒤에만, 모으기는 언제든 구르기로 끊는다', () => {
    const { player } = context().ctx.state
    startMotion(player, 'light1', 24)
    player.swing = {
      ...{ kind: 'light', step: 0, head: 'head.pick', facing: 0, hitTick: 12, heavyRules: false },
    }
    player.motionTick = 12
    expect(canStart(player, 'roll')).toBe(false)
    player.motionTick = 13
    expect(canStart(player, 'roll')).toBe(true)
    expect(canStart(player, 'use')).toBe(true)
    expect(canStart(player, 'flask')).toBe(true)
    expect(canStart(player, 'light')).toBe(false)
    expect(canStart(player, 'heavy')).toBe(false)
    startMotion(player, 'charge', 30)
    expect(canStart(player, 'roll')).toBe(true)
  })

  test('다 모은 강공격은 놓을 때까지 기다린다', () => {
    const { player } = context().ctx.state
    startMotion(player, 'charge', 30)
    for (let i = 0; i < 100; i++) advanceMotion(player)
    expect(player).toMatchObject({ motion: 'charge', charge01: 1 })
  })

  test('약공격 뒤 20틱 안에만 타수가 이어지고 다른 동작은 1타로 되돌린다', () => {
    const { player } = context().ctx.state
    const swing = () => {
      startMotion(player, 'light1', 2)
      player.combo.next = 1
      advanceMotion(player)
      advanceMotion(player)
    }
    swing()
    for (let i = 0; i < 19; i++) advanceMotion(player)
    expect(player.combo.next).toBe(1)
    advanceMotion(player)
    expect(player.combo.next).toBe(0)
    swing()
    startMotion(player, 'roll', 20)
    expect(player.combo.next).toBe(0)
  })

  test('못물병은 타수를 잇되 마시는 동안에도 20틱을 센다', () => {
    const { player } = context().ctx.state
    startMotion(player, 'light1', 24)
    player.combo.next = 1
    startMotion(player, 'flask', 30)
    for (let i = 0; i < 19; i++) advanceMotion(player)
    expect(player.combo.next).toBe(1)
    advanceMotion(player)
    expect(player.combo.next).toBe(0)
  })
})

describe('맞기', () => {
  const blow = { damage: 13, level: 1, facing: 0, ground: true }

  test('방어를 빼고 다치며, 지면 예고가 있으면 18틱 경직된다', () => {
    const { ctx, events } = context()
    const { player } = ctx.state
    expect(hitPlayer(ctx, blow)).toBe('hit')
    expect(player.health).toBeCloseTo(109 - 13 * (60 / 72), 9)
    expect(player).toMatchObject({ motion: 'stagger', motionTicks: 18 })
    expect(events).toMatchObject([{ type: 'playerHurt', staggered: true }])
  })

  test('구르기 9틱까지는 완벽 회피, 15틱까지는 피하기만 한다. 한 번 구르면 한 번이다', () => {
    for (const [tick, perfect] of [
      [1, 1],
      [9, 1],
      [10, 0],
      [15, 0],
    ] as const) {
      const { ctx, events } = context()
      const { player } = ctx.state
      startMotion(player, 'roll', 20)
      player.motionTick = tick
      expect(hitPlayer(ctx, blow)).toBe('dodged')
      expect(hitPlayer(ctx, blow)).toBe('dodged')
      expect(events.filter(({ type }) => type === 'perfectDodge')).toHaveLength(perfect)
      expect(player).toMatchObject({ health: 109, heat: 100 * perfect })
      expect(ctx.state.slowmoLeft).toBe(24 * perfect)
    }
    const { ctx } = context()
    startMotion(ctx.state.player, 'roll', 20)
    ctx.state.player.motionTick = 16
    expect(hitPlayer(ctx, blow)).toBe('hit')
  })

  test('경직된 18틱 동안은 다치지 않고, 풀린 뒤 18틱 동안은 다치기만 한다', () => {
    const { ctx } = context()
    const { player } = ctx.state
    const results: string[] = []
    hitPlayer(ctx, blow)
    for (let tick = 1; tick <= 37; tick++) {
      actPlayer(ctx)
      const { motion } = player
      results.push(`${motion === 'stagger'} ${hitPlayer(ctx, blow)} ${player.motion}`)
      player.health = player.healthMax
    }
    expect(results.slice(0, 18)).toEqual(Array(18).fill('true ignored stagger'))
    expect(results.slice(18, 35)).toEqual(Array(17).fill('false hit idle'))
    expect(results[35]).toBe('false hit stagger')
  })

  test('굳셈은 피해를 줄이고 경직을 막는다', () => {
    const { ctx } = context()
    const { player } = ctx.state
    player.tempers = [{ kind: 'hard', stage: 3, left: 100, total: 1200, left01: 0.1 }]
    hitPlayer(ctx, blow)
    expect(player.health).toBeCloseTo(109 - 13 * (60 / 72) * 0.8, 9)
    expect(player.motion).toBe('idle')
  })

  test('구르는 중의 경직은 구르기가 끝난 뒤에 시작한다', () => {
    const { ctx } = context()
    const { player } = ctx.state
    startMotion(player, 'roll', 20)
    staggerPlayer(ctx, 60)
    expect(player).toMatchObject({ motion: 'roll', staggerLater: 60 })
  })

  test('죽으면 멈추고, revive로 가득 찬 채 시작한 자리에서 일어난다', () => {
    const { sim, run, player } = open()
    sim.step([{ type: 'move', dir: 2 }])
    run(30)
    sim.applyPaused([{ type: 'revive' }])
    expect(sim.drainEvents()).toMatchObject([{ type: 'commandRejected', reason: 'unavailable' }])
    sim.applyPaused([{ type: 'debug', op: 'health', value: 0 }])
    run(1)
    const { x } = player
    run(30)
    expect(player).toMatchObject({ motion: 'dead', health: 0, x })
    sim.applyPaused([{ type: 'revive' }])
    expect(player).toMatchObject({ motion: 'idle', health: 109, ...start })
    expect(sim.drainEvents().map(({ type }) => type)).toEqual(['playerDied', 'revived'])
  })
})
