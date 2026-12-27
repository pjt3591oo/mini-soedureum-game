import { expect, test } from 'vitest'
import { PHASE_GAP, PHASES, phaseStart } from '../../tools/browser/flash.ts'
import { FLASH_PHASES, type FlashPhase, phaseAt } from './battle.ts'
import { createScenario } from './scenarios.ts'
import { parseUrlParams } from './urlParams.ts'

function open(search: string) {
  const params = parseUrlParams(search)
  if (params.scenario !== 'flash' && params.scenario !== 'horde') throw new Error('다른 장면이다')
  return createScenario(params).sim
}

test('섬광 검사가 아는 구간과 같다', () => {
  expect(PHASES.map(({ id, ticks }) => ({ id, ticks }))).toEqual(FLASH_PHASES)
  for (const { id } of PHASES) {
    expect(phaseAt(phaseStart(id))).toEqual({ id, at: 0 })
    expect(phaseAt(phaseStart(id) - PHASE_GAP)).toBeNull()
  }
})

test('섬광 장면은 쉬지 않고 때리고, 다섯 번 완전 담금하고, 맞으며 싸운다', () => {
  const sim = open('?scenario=flash&seed=1')
  const seen = Object.fromEntries(
    FLASH_PHASES.map(({ id }) => [id, new Map<string, number[]>()]),
  ) as Record<FlashPhase, Map<string, number[]>>
  let coldTicks = 0
  let boiled = 0
  let died = false
  const total = phaseStart('melee') + 3600
  for (let tick = 0; tick < total; tick++) {
    const phase = phaseAt(sim.view.time.tick)
    sim.step([])
    if (!phase) {
      sim.drainEvents()
      continue
    }
    if (phase.id === 'chain' && phase.at > 30) {
      if (sim.view.player.heat < 900) coldTicks += 1
      if (sim.view.player.boil.state !== 'none') boiled += 1
    }
    if (sim.view.player.health <= 0) died = true
    for (const { type } of sim.drainEvents()) {
      const ticks = seen[phase.id].get(type) ?? []
      ticks.push(phase.at)
      seen[phase.id].set(type, ticks)
    }
  }
  const count = (id: FlashPhase, type: string) => seen[id].get(type)?.length ?? 0
  const longestRest = (id: FlashPhase) => {
    const hits = seen[id].get('hitLanded') ?? []
    return Math.max(...hits.slice(1).map((tick, i) => tick - hits[i]))
  }
  expect([coldTicks, boiled, died]).toEqual([0, 0, false])
  // 쌍메 14틱 + 히트스톱, 뾰족메 21틱. 적을 새로 세울 때만 더 벌어진다
  expect(longestRest('chain')).toBeLessThan(60)
  expect(count('chain', 'swingStarted')).toBeGreaterThan(200)
  // 한 번에 셋 넘게 맞는다
  expect(count('chain', 'hitLanded')).toBeGreaterThan(3 * count('chain', 'swingStarted'))
  expect(count('pick', 'swingStarted')).toBeGreaterThan(55)
  expect(count('quench', 'quenched')).toBe(5)
  expect(count('quench', 'enemyDied')).toBe(25)
  expect(count('melee', 'playerHurt')).toBeGreaterThan(50)
  expect(count('melee', 'quenched')).toBeGreaterThan(5)
  expect(count('melee', 'enemyDied')).toBeGreaterThan(100)
})

// 완전 담금 한 번에 거의 다 쓰러져 잠깐 비지만 열 틱이면 다시 찬다
test('부하 장면은 적 40체를 채워 두고 맞붙는다', () => {
  const sim = open('?scenario=horde&seed=1')
  let sum = 0
  let struck = 0
  for (let tick = 0; tick < 3900; tick++) {
    sim.step([])
    for (const { type } of sim.drainEvents()) if (type === 'attackStruck') struck += 1
    const alive = sim.view.enemies.filter((enemy) => enemy.alive).length
    if (tick >= 300) sum += alive
  }
  expect(sum / 3600).toBeGreaterThan(39)
  expect(struck).toBeGreaterThan(50)
})
