// 모루등과 굴림바퀴의 규칙(02의 10.6·10.7절)과 직업마다의 짧은 한 판. 승률의 분포는 재지 않는다.
import { describe, expect, test } from 'vitest'
import { ANVIL_BACK } from '../../src/data/anvilBack.ts'
import { bossAttackOf } from '../../src/data/bosses.ts'
import { MILL_WHEEL } from '../../src/data/millWheel.ts'
import type { DeepBossId } from '../../src/shared/ids.ts'
import { JOB_IDS } from '../../src/shared/jobs.ts'
import { distance } from '../../src/shared/math.ts'
import type { SimEvent } from '../../src/shared/types.ts'
import { resetForeman } from '../../src/sim/ai/foreman.ts'
import { takenFactor } from '../../src/sim/combat/damage.ts'
import { deepSave, openDeep, runDeep } from './deepRun.ts'
import { createDeepWorld, DEEP_YARD } from './deepWorld.ts'

const worlds = {
  'boss.anvilBack': createDeepWorld('boss.anvilBack'),
  'boss.millWheel': createDeepWorld('boss.millWheel'),
}
type Of<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>

function fight(boss: DeepBossId) {
  const it = openDeep(worlds[boss])
  const enemy = it.raise(boss)
  // 끝까지 보려고 틱마다 채운다
  const step = () => {
    it.player.health = it.player.healthMax
    return it.step()
  }
  const until = <T extends SimEvent['type']>(type: T, most = 1_800): Of<T> => {
    for (let i = 0; i < most; i++) {
      const found = step().find((event) => event.type === type)
      if (found) return found as Of<T>
    }
    throw new Error(`${most}틱 안에 ${type}이 나오지 않았다`)
  }
  return { ...it, enemy, step, until }
}

describe('굴의 보스', () => {
  test.each(['boss.anvilBack', 'boss.millWheel'] as const)('%s: 꺾으면 쐐기 없이 끝난다', (id) => {
    const it = fight(id)
    expect(it.state.boss?.fighting).toBe(true)
    const beaten = [...(it.state.land?.beaten ?? [])]
    it.step()
    it.enemy.health = 0
    const events = it.step()
    expect(events.some(({ type }) => type === 'bossSlain')).toBe(true)
    expect(events.some(({ type }) => type === 'wedgeTaken')).toBe(false)
    expect(it.state.boss).toBeNull()
    expect(events.some(({ type }) => type === 'stageCleared')).toBe(false)
    expect(it.state.land?.beaten).toEqual(beaten)
    it.step()
    expect(it.problems).toEqual([])
  })

  test('이야기에서는 들판의 터에 서지 않는다', () => {
    const it = openDeep(worlds['boss.anvilBack'])
    it.player.x = DEEP_YARD.center.x
    it.player.z = DEEP_YARD.center.z + 10
    for (let i = 0; i < 30; i++) it.step()
    expect(it.state.boss ?? null).toBeNull()
  })

  test('끝 보스가 아닌 땅에서는 되울림 2단계부터 들판의 터에 서고 1단계에는 서지 않는다', () => {
    for (const tier of [1, 2]) {
      const it = openDeep(worlds['boss.millWheel'], {
        ...deepSave('job.quencher', 10),
        echo: { tier, open: tier, beaten: [], sites: [], named: [], ticks: 0, kills: 0 },
      })
      it.player.x = DEEP_YARD.center.x
      it.player.z = DEEP_YARD.center.z + 10
      for (let i = 0; i < 30; i++) it.step()
      expect(it.state.boss?.boss ?? null).toBe(tier === 2 ? 'boss.millWheel' : null)
    }
  })
})

describe('못골의 끝 보스', () => {
  /** 터로 걸어 들어가 싸움을 연다 */
  const enter = (save = deepSave('job.quencher', 3, 'stage.pond')) => {
    const it = openDeep(worlds['boss.millWheel'], save)
    it.player.x = DEEP_YARD.center.x
    it.player.z = DEEP_YARD.center.z + 10
    for (let i = 0; i < 30; i++) it.step()
    return it
  }

  test('이야기의 못골에서는 3레벨로 서고, 꺾으면 쐐기 없이 못골을 깨고 다시 서지 않는다', () => {
    const it = enter()
    const { boss } = it.state
    expect(boss).toMatchObject({ boss: 'boss.millWheel', level: 3, fighting: true })
    const enemy = boss && it.state.enemies.get(boss.target)
    if (!enemy) throw new Error('몸이 없다')
    enemy.health = 0
    const events = it.step()
    expect(events.some(({ type }) => type === 'wedgeTaken')).toBe(false)
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'stageCleared',
        stage: 'stage.pond',
        next: 'stage.charWood',
      }),
    )
    expect(it.state.land?.beaten).toEqual([])
    for (let i = 0; i < 60; i++) it.step()
    expect(it.state.boss ?? null).toBeNull()
    const save = it.sim.exportSave()
    expect(save.stage?.cleared).toEqual(['stage.pond'])
    expect(enter(save).state.boss ?? null).toBeNull()
    expect(it.problems).toEqual([])
  })

  test('되울림의 못골에서는 1단계에도 선다', () => {
    const it = enter({
      ...deepSave('job.quencher', 10, 'stage.pond'),
      echo: { tier: 1, open: 1, beaten: [], sites: [], named: [], ticks: 0, kills: 0 },
    })
    expect(it.state.boss?.boss).toBe('boss.millWheel')
  })
})

describe('모루등', () => {
  test('그림자가 다 차는 틱에 그 자리에 닿고, 등이 드러난다', () => {
    const it = fight('boss.anvilBack')
    let shadow = it.until('telegraphStarted')
    while (shadow.attack !== 'attack.anvilLeap') shadow = it.until('telegraphStarted')
    expect(shadow.ticks).toBe(72)
    let up = 0
    for (let i = 0; i < 71; i++) {
      it.step()
      up = Math.max(up, it.enemy.aloft01 ?? 0)
    }
    expect(up).toBeGreaterThan(0.9)
    const opened = it.until('bossOpened', 3)
    expect(distance(it.enemy, shadow)).toBeLessThan(0.5)
    expect(opened.ticks).toBe(146)
    expect(it.enemy.aloft01).toBeUndefined()
    // 앞뒤 어디서나 크게 맞는다
    expect(takenFactor(it.player, it.enemy)).toBeCloseTo(
      ANVIL_BACK.openMul * plain(it.enemy.plates),
    )
    expect(it.problems).toEqual([])
  })

  /** 달궈지지 않은 판의 몫 */
  const plain = (plates: number) => {
    const it = fight('boss.anvilBack')
    it.enemy.plates = plates
    it.enemy.open = 10
    return takenFactor(it.player, it.enemy) / ANVIL_BACK.openMul
  }

  test('평소에는 앞에서 때리면 모루에 막힌다', () => {
    const it = fight('boss.anvilBack')
    it.enemy.facing = Math.PI / 2
    const front = takenFactor(it.player, it.enemy)
    it.enemy.facing = -Math.PI / 2
    expect(front / takenFactor(it.player, it.enemy)).toBeCloseTo(ANVIL_BACK.guard.mul)
  })

  test.each([
    ['몸에 붙으면 둘 다 비킨다', 2, 0],
    ['첫 고리의 자리', 5, 1],
    ['둘째 고리의 자리', 9, 1],
  ] as const)('고리: %s', (_, away, times) => {
    const it = fight('boss.anvilBack')
    it.until('bossOpened')
    let hits = 0
    for (let i = 0; i < 85; i++) {
      it.player.x = it.enemy.x
      it.player.z = it.enemy.z + away
      for (const event of it.step()) {
        if (event.type === 'attackStruck' && event.attack === 'attack.anvilRing' && event.hit) {
          expect(event.inner).toBeGreaterThan(0)
          hits += 1
        }
      }
    }
    expect(hits).toBe(times)
  })

  test('2막: 부싯돌이를 털고, 모루를 뽑은 자리에 불을 남기고, 그만두면 다 거둔다', () => {
    const it = fight('boss.anvilBack')
    it.enemy.health = it.enemy.healthMax * 0.45
    const shed = it.until('bossShed')
    expect(shed).toMatchObject({ piece: 'enemy.sparker', count: ANVIL_BACK.shake.count })
    it.until('bossOpened')
    const fires = () =>
      it.state.fields.items.filter((each) => each.alive && each.owner === 'enemy').length
    for (let i = 0; i < 150; i++) it.step()
    expect(fires()).toBe(1)
    resetForeman(it.ctx)
    expect(fires()).toBe(0)
    expect(it.state.enemies.items.filter(({ alive }) => alive)).toEqual([])
    expect(it.problems).toEqual([])
  })
})

describe('굴림바퀴', () => {
  test('띠를 다 보이고 구르고, 벽마다 튕기고, 셋째 벽에서 넘어진다', () => {
    const it = fight('boss.millWheel')
    const { bounces } = MILL_WHEEL.roll
    let lanes = 0
    let walls = 0
    let laneAt = -1
    let rolling = false
    for (let i = 0; i < 1_800 && walls < bounces; i++) {
      for (const event of it.step()) {
        if (event.type === 'telegraphStarted' && event.attack === 'attack.wheelRoll') {
          lanes += 1
          laneAt = i
        }
        if (event.type === 'wheelBounced') {
          walls += 1
          expect(event.left).toBe(bounces - walls)
          expect(distance(event, DEEP_YARD.center)).toBeLessThan(MILL_WHEEL.yardRadius)
        }
      }
      const now = it.enemy.motion === 'attack.wheelRoll.strike'
      // 띠를 본 지 1초가 지나야 구르기 시작한다
      if (now && !rolling) expect(i - laneAt).toBeGreaterThanOrEqual(55)
      rolling = now
    }
    expect([lanes, walls]).toEqual([bounces, bounces])
    expect(it.enemy.open).toBeGreaterThan(bossAttackOf('attack.wheelRoll').recoverTicks - 2)
    expect(it.state.hazards.items.some(({ alive }) => alive)).toBe(false)
    expect(it.problems).toEqual([])
  })

  test('지나가는 몸은 한 번 구를 때 한 번만 친다', () => {
    const it = fight('boss.millWheel')
    const hits: number[] = [0]
    for (let i = 0; i < 1_800 && it.enemy.open === undefined; i++) {
      // 구르는 몸을 줄곧 따라다닌다
      it.player.x = it.enemy.x + 1.5
      it.player.z = it.enemy.z
      for (const event of it.step()) {
        if (event.type === 'wheelBounced') hits.push(0)
        if (event.type === 'attackStruck' && event.attack === 'attack.wheelRoll') {
          hits[hits.length - 1] += 1
        }
      }
    }
    expect(Math.max(...hits)).toBe(1)
  })

  test('2막: 작은 바퀴 둘이 한 번 갈라져 나오고 함께 거둬진다', () => {
    const it = fight('boss.millWheel')
    it.enemy.health = it.enemy.healthMax * 0.45
    expect(it.until('bossShed')).toMatchObject({ piece: 'enemy.wheelet', count: 2 })
    for (let i = 0; i < 1_200; i++) {
      expect(it.step().some(({ type }) => type === 'bossShed')).toBe(false)
    }
    resetForeman(it.ctx)
    expect(it.state.enemies.items.filter(({ alive }) => alive)).toEqual([])
    expect(it.problems).toEqual([])
  })
})

/** 능숙한 손의 한 판. 직업마다 꺾을 수 있다는 것만 본다 */
describe.each(['boss.anvilBack', 'boss.millWheel'] as const)('%s', (boss) => {
  test.each(JOB_IDS)('%s로 꺾는다', (job) => {
    let won = false
    for (let seed = 1; seed <= 3 && !won; seed++) {
      const run = runDeep({ world: worlds[boss], boss, job, seed })
      expect(run.problems).toEqual([])
      won = run.won
    }
    expect(won).toBe(true)
  })
})
