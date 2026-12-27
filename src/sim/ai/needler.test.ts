// 쇠침꾼과 덩이쇠(02의 9.2·9.3절, 06의 10.4·10.5절). 전투 방의 파도를 멈추고 하나씩 세워 본다.
import { describe, expect, test } from 'vitest'
import { enemyDamage } from '../../data/balance.ts'
import { ATTACKS, ENEMIES } from '../../data/enemies.ts'
import { REWARD_GRADES, xpOf } from '../../data/levels.ts'
import { ALTAR_WAVES } from '../../data/waves.ts'
import { ARENA_CENTER } from '../../data/world/arena.ts'
import { AIM_STEPS_PER_METER } from '../../shared/constants.ts'
import type { EnemyId } from '../../shared/ids.ts'
import { distance } from '../../shared/math.ts'
import { createRng } from '../../shared/rng.ts'
import type { Command, SimEvent, Vec2 } from '../../shared/types.ts'
import { createArenaWorld } from '../arena/world.ts'
import { rewardKill } from '../growth/loot.ts'
import { createInvariants } from '../invariants.ts'
import { createRecordedSim, playReplay } from '../replay.ts'
import type { SimState } from '../state.ts'

const world = createArenaWorld()
const debug = (command: object) => ({ type: 'debug', ...command }) as Command
const of = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type)

function room(seed = 3) {
  let state: SimState | undefined
  const recorded = createRecordedSim({
    ...{ build: 'test', runSeed: seed, world },
    trace: (now) => {
      state = now as SimState
    },
  })
  const { sim } = recorded
  const invariants = createInvariants(world)
  const problems: string[] = []
  const run = (count: number, commands: Command[] = [], each?: () => void): SimEvent[] => {
    const events: SimEvent[] = []
    for (let i = 0; i < count; i++) {
      each?.()
      sim.step(i === 0 ? commands : [])
      const now = [...sim.drainEvents()]
      if (state) problems.push(...invariants(state, now))
      events.push(...now)
    }
    return events
  }
  run(1, [debug({ op: 'waves', on: false })])
  if (!state) throw new Error('상태를 받지 못했다')
  const now: SimState = state
  const heal = () => {
    now.player.health = now.player.healthMax
  }
  const foe = (enemy: EnemyId, dx: number, dz: number, more: object = {}) => {
    const { x, z } = now.player
    run(1, [debug({ op: 'spawn', enemy, x: x + dx, z: z + dz, ...more })])
    const found = now.enemies.items.findLast(({ alive, id }) => alive && id === enemy)
    if (!found) throw new Error('적이 서지 않았다')
    found.aware = true
    return found
  }
  const until = <T extends SimEvent['type']>(type: T, most = 900) => {
    for (let i = 0; i < most; i++) {
      const [found] = of(run(1, [], heal), type)
      if (found) return found
    }
    throw new Error(`${most}틱 안에 ${type}이 없다`)
  }
  return { ...recorded, sim, state: now, run, heal, foe, until, problems }
}

const aimAt = ({ x, z }: Vec2): Command => ({
  type: 'aim',
  x: Math.round(x * AIM_STEPS_PER_METER),
  z: Math.round(z * AIM_STEPS_PER_METER),
})

describe('쇠침꾼', () => {
  test('예고 42틱 뒤에 첫 침이 나고 12틱 간격으로 셋이 같은 띠를 난다', () => {
    const { state, run, heal, foe, until, problems } = room()
    foe('enemy.needler', 7, -7)
    const ready = until('shotReady')
    expect(ready).toMatchObject({ attack: 'attack.needleVolley', ticks: 42 })
    expect(state.tokens).toEqual({ melee: 0, shoot: 1 })
    const events = run(80, [], heal)
    const fired = of(events, 'projectileFired')
    expect(fired.map(({ tick }) => tick - ready.tick + 1)).toEqual([42, 54, 66])
    expect(new Set(fired.map(({ x, z }) => `${x},${z}`)).size).toBe(1)
    // 사격은 휘두른 판정을 내지 않는다
    expect(of(events, 'attackStruck')).toEqual([])
    const shot = state.projectiles.items[0]
    expect(ATTACKS['attack.needleVolley'].shape).toMatchObject({ length: 14, width: 0.4 })
    expect(shot.damage).toBeCloseTo(0.7 * enemyDamage(1), 9)
    expect(problems).toEqual([])
  })

  test('침은 초속 14 m로 14 m까지 날고, 벽이 막는다', () => {
    const { state, run, heal, foe, until } = room()
    const enemy = foe('enemy.needler', 6, -6)
    until('shotReady')
    // 띠에서 비켜 선다
    state.player.x -= 6
    state.player.z -= 6
    const from = { x: enemy.x, z: enemy.z }
    const first = until('projectileFired')
    const [shot] = state.projectiles.items
    run(1, [], heal)
    expect(distance(shot, from)).toBeCloseTo(14 / 60, 9)
    const ended = until('projectileEnded')
    expect(ended.projectile).toEqual(first.projectile)
    expect(ended.tick - first.tick).toBeLessThanOrEqual(60)
    expect(distance(ended, from)).toBeLessThanOrEqual(14 + 1e-6)
  })

  test('첫 침에 경직되고 둘째는 지나간다. 셋째는 다치게만 한다', () => {
    const { run, heal, foe, until } = room()
    foe('enemy.needler', 5, -5)
    until('shotReady')
    const events = run(120, [], heal)
    const hurt = of(events, 'playerHurt')
    expect(hurt.map(({ staggered }) => staggered)).toEqual([true, false])
    expect(hurt[1].tick - hurt[0].tick).toBeGreaterThanOrEqual(23)
  })

  test('침을 구르며 지나치면 완벽 회피다', () => {
    const { run, heal, foe, until, state } = room()
    const enemy = foe('enemy.needler', 5, -5)
    until('projectileFired')
    run(1, [aimAt(enemy)], heal)
    for (let i = 0; i < 60; i++) {
      const [shot] = state.projectiles.items
      if (distance(shot, state.player) < 1.3) break
      run(1, [], heal)
    }
    const events = run(20, [{ type: 'roll' }], heal)
    expect(of(events, 'perfectDodge')).toHaveLength(1)
    expect(of(events, 'playerHurt')).toEqual([])
  })

  test('쏘다 끊기면 남은 침을 쏘지 않고, 이미 난 침은 끝까지 난다', () => {
    const { run, heal, foe, until, state } = room()
    const enemy = foe('enemy.needler', 7, -7)
    until('projectileFired')
    enemy.statuses[0].left = 60
    const events = run(50, [], heal)
    expect(of(events, 'projectileFired')).toEqual([])
    expect(of(events, 'projectileEnded')).toHaveLength(1)
    expect(state.tokens.shoot).toBe(0)
  })

  test('화면 밖에서는 시작하지 않고, 시작한 뒤에 나가면 그대로 쏜다', () => {
    const { run, heal, foe, until, state } = room()
    // 화면 아래쪽 10 m는 직사각형 밖이다
    const enemy = foe('enemy.needler', -7.2, 7.2)
    const pin = { x: enemy.x, z: enemy.z }
    const held = run(400, [], () => {
      heal()
      Object.assign(enemy, pin)
    })
    expect(of(held, 'shotReady')).toEqual([])
    run(1, [debug({ op: 'kill' })])
    foe('enemy.needler', 7, -7)
    until('shotReady')
    state.player.x -= 6
    state.player.z += 6
    expect(of(run(60, [], heal), 'projectileFired').length).toBeGreaterThan(0)
  })

  test('다가가면 물러나며 쏘지 않고, 붙으면 뿌리쳐 1.5 m 민다', () => {
    const { run, heal, foe, state, until } = room()
    const enemy = foe('enemy.needler', 3, -3)
    const before = distance(enemy, state.player)
    for (let i = 0; i < 200; i++) {
      if (of(run(1, [], heal), 'shotReady').length > 0) break
      expect(enemy.attack).toBeNull()
    }
    expect(distance(enemy, state.player)).toBeGreaterThan(before)
    expect(distance(enemy, state.player) - enemy.radius).toBeGreaterThanOrEqual(5)
    run(1, [debug({ op: 'kill' })])
    const close = foe('enemy.needler', 1, -1)
    const pin = { x: close.x, z: close.z }
    const at = { x: state.player.x, z: state.player.z }
    for (let i = 0; i < 200 && !close.attack; i++) {
      run(1, [], () => {
        heal()
        Object.assign(close, pin)
      })
    }
    expect(close.attack).toBe('attack.needlerShove')
    expect(until('playerHurt').staggered).toBe(false)
    run(14, [], heal)
    expect(distance(at, state.player)).toBeCloseTo(1.5, 1)
  })

  test('좇아가도 나온 자리에서 8 m 남짓까지만 물러난다', () => {
    const { run, heal, foe, state } = room()
    state.player.x -= 9
    state.player.z += 9
    const enemy = foe('enemy.needler', 2, -2)
    const home = { x: enemy.homeX, z: enemy.homeZ }
    let far = 0
    run(900, [], () => {
      heal()
      // 늘 화면 아래쪽 2 m에서 좇는다
      state.player.x = enemy.x - 1.6
      state.player.z = enemy.z + 1.6
      far = Math.max(far, distance(enemy, home))
    })
    expect(far).toBeGreaterThan(5)
    expect(far).toBeLessThan(10)
  })

  test('떨어져 있으면 8~11 m를 지킨다', () => {
    const { run, heal, foe, state, problems } = room()
    const enemy = foe('enemy.needler', 11, -4)
    run(300, [], heal)
    const gaps: number[] = []
    for (let i = 0; i < 1_200; i++) {
      run(1, [], heal)
      gaps.push(distance(enemy, state.player) - enemy.radius)
    }
    expect(Math.min(...gaps)).toBeGreaterThan(6.5)
    expect(Math.max(...gaps)).toBeLessThan(12)
    expect(problems).toEqual([])
  })

  test('셋이 있어도 둘만 쏜다', () => {
    const { run, heal, foe, state, problems } = room()
    for (const [dx, dz] of [
      [8, -4],
      [6, -7],
      [3, -9],
    ])
      foe('enemy.needler', dx, dz)
    let most = 0
    let shots = 0
    run(1_800, [], () => {
      heal()
      most = Math.max(most, state.tokens.shoot)
      shots = Math.max(shots, state.projectiles.items.filter(({ alive }) => alive).length)
    })
    expect(most).toBe(2)
    expect(shots).toBeGreaterThan(1)
    expect(problems).toEqual([])
  })
})

describe('덩이쇠', () => {
  test('판이 남은 동안 굳지 않고, 다 깨지면 240틱 굳은 뒤 처형할 수 있다', () => {
    const { run, heal, foe, state, problems } = room()
    const lump = foe('enemy.lump', 1.6, -1.6, { passive: true })
    expect(lump).toMatchObject({ plates: 3, platesMax: 3, elite: null })
    const quench = (heat: number) =>
      run(50, [debug({ op: 'heat', value: heat }), aimAt(lump), { type: 'use' }], heal)
    expect(of(quench(400), 'quenched')).toMatchObject([{ platesBroken: 1, executed: false }])
    expect(lump.statuses[0].left).toBe(0)
    run(1, [debug({ op: 'heat', value: 0 })])
    const [last] = of(quench(800), 'quenched')
    expect(last).toMatchObject({ platesBroken: 2, executed: false })
    expect(lump.plates).toBe(0)
    expect(lump.statuses[0].left).toBeGreaterThan(190)
    run(240, [], heal)
    expect(lump.statuses[0].left).toBe(0)
    // 정예의 문턱은 절반이다. 800이면 48%가 24%가 된다
    lump.health = lump.healthMax * 0.3
    run(1, [debug({ op: 'heat', value: 800 })])
    expect(lump.executable).toBe(false)
    lump.health = lump.healthMax * 0.2
    run(1, [debug({ op: 'heat', value: 800 })])
    expect(lump.executable).toBe(true)
    expect(state.tokens).toEqual({ melee: 0, shoot: 0 })
    expect(problems).toEqual([])
  })

  test('두 공격을 고르고 피해는 2.5D와 1.8D다. 정예 배율을 곱하지 않는다', () => {
    const { run, foe, state, heal, problems } = room()
    const lump = foe('enemy.lump', 3, -3)
    expect(lump.healthMax).toBe(200)
    const seen = new Map<string, number>()
    run(3_000, [], () => {
      heal()
      for (const { alive, attack, damage } of state.hazards.items)
        if (alive) seen.set(attack, damage)
    })
    expect(seen.get('attack.lumpSlam')).toBeCloseTo(2.5 * enemyDamage(1), 9)
    expect(seen.get('attack.lumpSweep')).toBeCloseTo(1.8 * enemyDamage(1), 9)
    expect(problems).toEqual([])
  })

  test('보상은 비틀쇠 여섯이고 정예의 표로 장비를 준다', () => {
    const kill = { id: 'enemy.lump', level: 4, elite: true } as const
    const { xp, items } = rewardKill(createRng(1), kill, 0)
    expect(REWARD_GRADES['enemy.lump']).toBe(6)
    expect(xp).toBe(xpOf(4, 6))
    expect(items).toHaveLength(3)
    expect(ENEMIES['enemy.lump'].immune).toContain('status.displaced')
  })

  test.each(['attack.lumpSlam', 'attack.lumpSweep'])(
    '%s는 재바람 주머니에 끊기지 않는다',
    (attack) => {
      const { run, foe, state, heal } = room()
      const lump = foe('enemy.lump', 1.8, -1.8)
      state.player.wornRattles = ['rattle.ashWindPouch']
      for (let i = 0; i < 6_000 && !(lump.mode === 'windup' && lump.attack === attack); i++) {
        run(1, [], heal)
      }
      expect(lump).toMatchObject({ mode: 'windup', attack })
      const events = run(2, [debug({ op: 'heat', value: 700 }), { type: 'roll' }], heal)
      expect(of(events, 'attackCut')).toEqual([])
      expect(lump.mode).toBe('windup')
    },
  )
})

test('찌끼와 바람막이 제단의 파도가 02의 8.3절과 같다', () => {
  const NAMES: Partial<Record<EnemyId, string>> = {
    'enemy.shambler': '비',
    'enemy.lidbearer': '뚜',
    'enemy.lunger': '튐',
    'enemy.needler': '침',
  }
  const text = (wave: string) =>
    ALTAR_WAVES[wave].stages.map((stage) => {
      const names = stage.map((id) => NAMES[id] ?? id)
      return [...new Set(names)]
        .map((name) => `${name}${names.filter((each) => each === name).length}`)
        .join(' ')
    })
  expect(text('wave.slagAltar')).toEqual(['비3 침1', '비2 뚜2 침1', '비4 뚜2 침2'])
  expect(text('wave.ridgeAltar')).toEqual(['비2 튐2', '비3 튐2', '비3 뚜2 튐3'])
})

test('쇠침꾼과 덩이쇠가 섞인 싸움을 재생해도 같다', () => {
  const { sim, run, exportReplay, problems, state } = room(8)
  const { x, z } = state.player
  // 상태를 직접 고치지 않고 명령만으로 싸운다
  const foe = (enemy: EnemyId, dx: number, dz: number) =>
    run(1, [debug({ op: 'spawn', enemy, x: x + dx, z: z + dz })])
  foe('enemy.needler', 8, -5)
  foe('enemy.needler', 5, -9)
  foe('enemy.lump', 5, 0)
  run(1, [{ type: 'light', down: true }, aimAtCenter()])
  for (let i = 0; i < 20; i++) run(40, [{ type: 'move', dir: ((i % 8) + 1) as 1 }])
  expect(problems).toEqual([])
  const replay = JSON.parse(JSON.stringify(exportReplay()))
  expect(playReplay(replay, world).finalHash).toBe(sim.hash())
  expect(playReplay(replay, world).finalHash).toBe(sim.hash())
})
const aimAtCenter = (): Command => ({
  type: 'aim',
  x: ARENA_CENTER.x * AIM_STEPS_PER_METER,
  z: ARENA_CENTER.z * AIM_STEPS_PER_METER,
})
