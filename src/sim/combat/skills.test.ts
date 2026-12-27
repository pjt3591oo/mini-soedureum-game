// 스킬 2종과 옮겨붙는 뜨임(01의 10절, 02의 11·13절)
import { describe, expect, test } from 'vitest'
import type { EnemyId, Medium } from '../../shared/ids.ts'
import type { Command, SimEvent } from '../../shared/types.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { createArenaWorld } from '../arena/world.ts'
import type { PlayerState } from '../player/playerState.ts'
import { createSim } from '../sim.ts'
import { playerPower } from './damage.ts'
import { hasStatus } from './status.ts'

const world = createArenaWorld()
const { start } = world.def
const Q: Command = { type: 'skill', slot: 0 }
const E: Command = { type: 'skill', slot: 1 }

/** 파도를 멈춘 방에서 동쪽을 겨눈다 */
function open() {
  const sim = createSim({ runSeed: 1, world })
  const player = sim.view.player as PlayerState
  const enemies = sim.view.enemies as readonly EnemyState[]
  const events: SimEvent[] = []
  const step = (...commands: Command[]) => {
    sim.step(commands)
    events.push(...sim.drainEvents())
  }
  const run = (ticks: number) => {
    for (let i = 0; i < ticks; i++) step()
  }
  const foe = (
    dx: number,
    dz = 0,
    enemy: EnemyId = 'enemy.shambler',
    medium: Medium = 'ash',
  ): EnemyState => {
    const slot = enemies.findIndex((each) => !each.alive)
    const at = { x: start.x + dx, z: start.z + dz }
    sim.applyPaused([{ type: 'debug', op: 'spawn', enemy, ...at, medium, level: 1, passive: true }])
    enemies[slot].healthMax = 1e6
    enemies[slot].health = 1e6
    return enemies[slot]
  }
  const heat = (value: number) => {
    player.hitAt = sim.view.time.tick
    sim.applyPaused([{ type: 'debug', op: 'heat', value }])
  }
  const of = <T extends SimEvent['type']>(type: T) =>
    events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type)
  /** 치명타를 뺀 피해의 합(W) */
  const taken = (enemy: EnemyState) => {
    const index = enemies.indexOf(enemy)
    let sum = 0
    for (const { target, damage, critical } of of('hitLanded')) {
      if (target.index === index) sum += damage / (critical ? 1.5 : 1)
    }
    return sum / playerPower(player)
  }
  sim.applyPaused([{ type: 'debug', op: 'waves', on: false }])
  step({ type: 'aim', x: (start.x + 10) * 32, z: start.z * 32 })
  return { sim, player, enemies, events, step, run, foe, heat, of, taken }
}

describe('울림쇠', () => {
  test('15틱째에 둘레 5 m를 2W로 치고 30틱에 끝난다. 재사용은 쓴 틱부터 150틱이다', () => {
    const { player, step, run, foe, of, taken } = open()
    const near = foe(-3)
    const far = foe(0, 6)
    step(Q)
    expect(player).toMatchObject({ motion: 'skill', motionTick: 1 })
    expect(player.skills[0]).toMatchObject({ cooldownLeft: 150, cooldownTicks: 150 })
    run(13)
    expect(of('skillStruck')).toEqual([])
    run(1)
    expect(of('skillStruck')).toMatchObject([{ shape: { kind: 'circle', radius: 5 } }])
    expect(taken(near)).toBeCloseTo(2, 9)
    expect(taken(far)).toBe(0)
    run(15)
    expect(player.motion).toBe('skill')
    run(1)
    expect(player.motion).toBe('idle')
    run(118)
    step(Q)
    expect(player.motion).toBe('idle')
    expect(of('useDenied')).toMatchObject([{ intent: 'skill', reason: 'cooldown' }])
    step(Q)
    expect(player.motion).toBe('skill')
  })

  test('달군 형은 열기 10을 먼저 태우고 8틱 간격으로 7 m, 9 m 고리가 뒤따른다. 모두 4W다', () => {
    const { player, step, run, foe, heat, of, taken } = open()
    const near = foe(-3)
    const middle = foe(0, 6.5)
    const far = foe(0, 9)
    heat(600)
    step(Q)
    expect(player.heat).toBe(500)
    expect(of('skillUsed')).toMatchObject([{ heated: true }])
    run(40)
    const struck = of('skillStruck')
    expect(struck.map(({ tick }) => tick - struck[0].tick)).toEqual([0, 8, 16])
    expect([taken(near), taken(middle), taken(far)].map((w) => Math.round(w * 1e6) / 1e6)).toEqual([
      4, 2, 1,
    ])
    expect(player.pulses).toEqual([])
  })

  test('열기 50 아래에서는 기본 형이고 열기를 쓰지 않는다', () => {
    const { player, step, run, heat, of } = open()
    heat(499)
    step(Q)
    run(40)
    expect(player.heat).toBe(499)
    expect(of('skillStruck')).toHaveLength(1)
  })
})

describe('풀무 숨', () => {
  test('앞 100° 6.25 m의 적을 4 m 밀고, 비켜난 적은 그대로다', () => {
    const { step, run, foe, of } = open()
    const front = foe(2)
    const back = foe(-2)
    const { x } = front
    step(E)
    run(14)
    expect(of('hitLanded')).toHaveLength(1)
    run(20)
    expect(front.x - x).toBeCloseTo(4, 1)
    expect(back.x).toBe(start.x - 2)
    expect(hasStatus(front, 'status.burning')).toBe(false)
  })

  test('비용을 먼저 빼고 30을 더한다. 빗나가도 얻는다', () => {
    for (const [from, to] of [
      [0, 300],
      [600, 800],
      [690, 890],
    ] as const) {
      const { player, step, run, heat, of } = open()
      heat(from)
      step(E)
      run(14)
      expect(player.heat).toBe(to)
      expect(of('boilOpened')).toEqual([])
    }
  })

  test('달군 형은 밀친 적을 180틱 태운다', () => {
    const { step, run, foe, heat, of, player } = open()
    const front = foe(2)
    heat(600)
    step(E)
    run(14)
    expect(hasStatus(front, 'status.burning')).toBe(true)
    run(200)
    expect(hasStatus(front, 'status.burning')).toBe(false)
    const burns = of('hitLanded').filter(({ source }) => source === 'burning')
    expect(burns).toHaveLength(6)
    expect(burns[0].damage).toBeCloseTo(0.25 * playerPower(player), 9)
  })

  test('끓음 중에는 달군 형이 열기를 쓰지 않는다', () => {
    const { player, step, run, foe, heat } = open()
    foe(6)
    heat(1000)
    step(E)
    run(20)
    expect(player).toMatchObject({ heat: 1000, boil: { state: 'running' } })
  })
})

test('정면의 방패는 막고 깨지지 않는다. 막히면 밀리지도 않는다', () => {
  const { step, run, foe, of } = open()
  const lid = foe(2, 0, 'enemy.lidbearer')
  lid.facing = Math.PI
  const { x } = lid
  step(E)
  run(30)
  expect(of('hitBlocked')).toHaveLength(1)
  expect(lid).toMatchObject({ shield: true, x })
})

test('스킬로 죽이면 처치 열기를 절반 얻고, 죽거나 일어나면 남은 고리가 사라진다', () => {
  const { sim, player, step, run, foe, heat, of } = open()
  foe(2).health = 1
  heat(600)
  step(Q)
  run(14)
  expect(of('enemyDied')).toHaveLength(1)
  expect(player.heat).toBe(500 + 40)
  expect(player.pulses).toHaveLength(2)
  sim.applyPaused([{ type: 'debug', op: 'health', value: 0 }])
  step()
  expect(player.pulses).toEqual([])
})

describe('옮겨붙는 뜨임', () => {
  test.each([
    ['water', 'wetPatch'],
    ['oil', 'firePool'],
    ['ash', 'ashCloud'],
  ] as const)('뜨임 중에 죽은 %s의 적이 %s을 남긴다', (medium, kind) => {
    for (const [worn, tempered, count] of [
      [true, true, 1],
      [false, true, 0],
      [true, false, 0],
    ] as const) {
      const { sim, player, step, foe, of } = open()
      if (worn) {
        sim.applyPaused([{ type: 'wearRattle', ring: 0, rattle: 'rattle.spreadingTemper' }])
      }
      if (tempered) {
        player.tempers = [{ kind: 'hard', stage: 1, left: 900, total: 1_200, left01: 0.75 }]
      }
      foe(3, 0, 'enemy.shambler', medium)
      sim.applyPaused([{ type: 'debug', op: 'kill' }])
      step()
      expect(of('fieldStarted').filter((each) => each.kind === kind)).toHaveLength(count)
    }
  })
})
