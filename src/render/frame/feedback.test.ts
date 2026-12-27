import { expect, test, vi } from 'vitest'
import type { SimEvent } from '../../shared/types.ts'
import type { RenderView } from '../types.ts'
import { createFeedback } from './feedback.ts'

const enemy = (index: number) => ({ index, gen: 1 })
const base = { tick: 100, x: 1, z: 0, facing: 0 }
const hit = (index: number, x: number, over: object = {}) =>
  ({
    ...base,
    type: 'hitLanded',
    x,
    target: enemy(index),
    id: 'enemy.shambler',
    source: 'light',
    step: 0,
    damage: 10,
    critical: false,
    lethal: false,
    ...over,
  }) as SimEvent

function setup(hitFlash = 1) {
  const player = { swing: vi.fn(), cast: vi.fn(), land: vi.fn(), flinch: vi.fn() }
  const actors = {
    player,
    hammer: { low: new Float32Array(3), high: new Float32Array(3) },
    flinch: vi.fn(),
    shatter: vi.fn(),
    land: vi.fn(),
    breakShield: vi.fn(),
    ghost: vi.fn(),
  }
  const particles = {
    burst: vi.fn(),
    strike: vi.fn(),
    clang: vi.fn(),
    quench: vi.fn(),
    gust: vi.fn(),
  }
  const hits = {
    land: vi.fn(() => true),
    isBright: vi.fn(() => true),
    claim: vi.fn(() => true),
    quench: vi.fn(() => true),
  }
  const kick = { add: vi.fn() }
  const smooth = { quench: vi.fn() }
  const ripples = Array.from({ length: 2 }, () => ({ set: vi.fn() }))
  const dropTelegraph = vi.fn()
  const spendQuenchRing = vi.fn()
  const feedback = createFeedback({
    actors,
    particles,
    hits,
    kick,
    smooth,
    uniforms: { uRipple: { value: ripples } },
    settings: { hitFlash },
    heightAt: () => 0,
    dropTelegraph,
    spendQuenchRing,
  } as never)
  const view = {
    time: { tick: 100 },
    player: { x: 0, z: 0, facing: 0, alive: true, motion: 'light1', boil: { state: 'off' } },
  } as unknown as RenderView
  const send = (...events: SimEvent[]) => {
    feedback.consume(events)
    feedback.play(view)
  }
  const drops = { dropTelegraph, spendQuenchRing }
  return { actors, player, particles, hits, kick, smooth, ripples, ...drops, feedback, send }
}

test('휘두름은 판정까지의 틱을 알리고, 여럿을 맞혀도 파문은 한 줄이다', () => {
  const { player, particles, hits, ripples, send } = setup()
  send({
    ...base,
    type: 'swingStarted',
    kind: 'light',
    step: 0,
    head: 'head.broad',
    hitTicks: 15,
  })
  expect(player.swing).toHaveBeenCalledWith(16, 6)
  send(hit(0, 1), hit(1, 1.5))
  expect(particles.strike).toHaveBeenCalledTimes(2)
  expect(hits.land).toHaveBeenCalledTimes(2)
  expect(player.land).toHaveBeenCalled()
  expect(ripples.reduce((sum, each) => sum + each.set.mock.calls.length, 0)).toBe(1)
})

test.each([
  ['heavy', '둘', [1, 2]],
  ['light', '하나', [1]],
] as const)(
  '%s로 여섯을 한꺼번에 때리면 핵은 가까운 %s에만, 번짐은 하나에만 뜬다',
  (source, _, cores) => {
    const { particles, send } = setup()
    send(...[3, 1, 6, 2, 5, 4].map((x, i) => hit(i, x, { source })))
    const withCore = particles.strike.mock.calls.filter((call) => call[4]).map(([at]) => at.x)
    expect(withCore.sort()).toEqual(cores)
    const withHalo = particles.strike.mock.calls.filter((call) => call[4] && call[5])
    expect(withHalo.map(([at]) => at.x)).toEqual([1])
    expect(particles.strike).toHaveBeenCalledTimes(6)
  },
)

test('섬광 시계가 허락하지 않은 약공격은 핵 없이 조각만 튀고 화면을 덜 민다', () => {
  const { hits, kick, particles, send } = setup()
  hits.land.mockReturnValue(false)
  send(hit(0, 1), hit(1, 2))
  expect(particles.strike.mock.calls.map((call) => call[4])).toEqual([false, false])
  expect(kick.add.mock.calls.map((call) => call[3])).toEqual([0.01, 0.01])
})

test('때린 무게를 불꽃에 알린다', () => {
  const { particles, send } = setup()
  send(hit(0, 1), hit(1, 1, { critical: true }), hit(2, 1, { source: 'heavy', critical: true }))
  expect(particles.strike.mock.calls.map((call) => call[3])).toEqual(['light', 'critical', 'heavy'])
})

test('장판과 화상은 섬광과 밀림을 주지 않는다', () => {
  const { hits, kick, particles, send } = setup()
  send(hit(0, 1, { source: 'field' }), hit(0, 1, { source: 'burning' }))
  expect(hits.land).not.toHaveBeenCalled()
  expect(kick.add).not.toHaveBeenCalled()
  expect(particles.strike).not.toHaveBeenCalled()
})

test('강공격에 죽은 적은 히트스톱 5틱이 끝난 뒤 부서진다', () => {
  const { actors, send } = setup()
  send({
    ...base,
    type: 'enemyDied',
    target: enemy(2),
    id: 'enemy.shambler',
    medium: 'ash',
    source: 'heavy',
  })
  expect(actors.shatter).toHaveBeenCalledWith(enemy(2), 1.45, 0, 105, 0.36, 0.4)
})

test('한 타격에 많이 맞힐수록 화면을 한 번 더 크게 밀고, 끝이 있다', () => {
  const pushOf = (count: number) => {
    const { kick, send } = setup()
    send(...Array.from({ length: count }, (_, i) => hit(i, 1 + i, { source: 'heavy' })))
    expect(kick.add).toHaveBeenCalledOnce()
    return kick.add.mock.calls[0][3]
  }
  expect(pushOf(1)).toBeCloseTo(0.1)
  expect(pushOf(4)).toBeGreaterThan(pushOf(2))
  expect(pushOf(16)).toBeGreaterThan(pushOf(4))
  expect(pushOf(40)).toBe(pushOf(16))
  expect(pushOf(40)).toBeLessThanOrEqual(0.4)
})

test('날아가는 몸은 떨어진 자리에서 부서지고, 그 몸에 맞은 적은 화면을 밀지 않는다', () => {
  const { actors, kick, particles, send } = setup()
  const body = { ...base, target: enemy(2), id: 'enemy.mudHopper' } as const
  const fly = { type: 'bodyFlung', toX: 5, toZ: 0, ticks: 17, wall: false, chain: 1 } as const
  send(
    { ...body, type: 'enemyDied', medium: 'water', source: 'heavy', flung: true },
    { ...body, ...fly },
    hit(3, 2, { source: 'field', byBody: true }),
  )
  expect(actors.shatter.mock.calls[0][6]).toMatchObject({ toX: 5, ticks: 17 })
  const kinds = () => particles.burst.mock.calls.map(([burst]) => burst.kind)
  expect(kinds()).not.toContain('mudClod')
  expect(kick.add).not.toHaveBeenCalled()
  send({ ...body, type: 'bodyLanded', tick: 122, x: 5, wall: true, hits: 1 })
  expect(actors.land).toHaveBeenCalledWith(enemy(2), 122)
  // 재료와, 담겼던 매질이 함께 쏟아진다
  expect(kinds()).toEqual(expect.arrayContaining(['mudClod', 'steam']))
})

test('섬광 시계가 허락하지 않은 처치는 깨진 속이 타오르지 않고, 담금의 처치는 타오른다', () => {
  const { actors, hits, send } = setup()
  hits.isBright.mockReturnValue(false)
  const died = (index: number, source: 'light' | 'quench'): SimEvent => ({
    ...base,
    type: 'enemyDied',
    target: enemy(index),
    id: 'enemy.shambler',
    medium: 'ash',
    source,
  })
  send(died(1, 'light'), died(2, 'quench'))
  expect(actors.shatter.mock.calls.map((call) => call[5])).toEqual([0, 0.4])
})

const quenched: SimEvent = {
  ...base,
  type: 'quenched',
  target: enemy(0),
  heat: 800,
  stage: 2,
  perfect: false,
  executed: false,
  platesBroken: 0,
  radius: 5,
  medium: 'water',
}

test('담금은 고리를 거두고 언제나 핵을 켠다. 번짐은 섬광 시계에 몫이 남았을 때만이다', () => {
  const { particles, hits, spendQuenchRing, send } = setup()
  send(quenched)
  expect(spendQuenchRing).toHaveBeenCalledOnce()
  expect(particles.strike.mock.lastCall?.slice(3)).toEqual(['heavy', true, true])
  hits.quench.mockReturnValue(false)
  send(quenched)
  expect(particles.strike.mock.lastCall?.slice(3)).toEqual(['heavy', true, false])
})

test('스킬의 바람은 같은 틱의 적중 뒤에 몫을 청하고, 없으면 옅게 나온다', () => {
  const { particles, hits, kick, send } = setup()
  const struck = {
    ...base,
    type: 'skillStruck',
    skill: 'skill.anvilRing',
    shape: { kind: 'circle', radius: 4 },
  } as unknown as SimEvent
  send(struck, hit(0, 1, { source: 'skill' }))
  expect(hits.land.mock.invocationCallOrder[0]).toBeLessThan(hits.claim.mock.invocationCallOrder[0])
  expect(particles.gust.mock.lastCall?.at(-1)).toBe(true)
  hits.claim.mockReturnValue(false)
  send(struck)
  expect(particles.gust.mock.lastCall?.at(-1)).toBe(false)
  expect(kick.add.mock.lastCall?.at(-1)).toBe(0.01)
})

test('담금은 빛을 켜고, 타격 섬광 세기가 0이면 켜지 않는다', () => {
  const lit = setup()
  lit.send(quenched)
  const out: unknown[] = []
  lit.feedback.lights(104, out as never)
  expect(out).toHaveLength(1)
  expect(lit.smooth.quench).toHaveBeenCalledWith(100 / 60, 0.15)
  lit.feedback.lights(160, out as never)
  expect(out).toHaveLength(1)

  const dark = setup(0)
  dark.send(quenched)
  dark.feedback.lights(104, out as never)
  expect(out).toHaveLength(1)
  expect(dark.smooth.quench).toHaveBeenCalledWith(100 / 60, 0.3)
})

test('취소된 예고를 알린다', () => {
  const { dropTelegraph, send } = setup()
  send({
    ...base,
    type: 'telegraphCancelled',
    hazard: { index: 3, gen: 7 },
    attack: 'attack.lidSlam',
  })
  expect(dropTelegraph).toHaveBeenCalledWith(3, 7, 100)
})

test('쇳울림에 맞은 떼는 희게 켜지지 않고 몸만 밀린다', () => {
  const { actors, hits, particles, send } = setup()
  send(
    { ...base, type: 'spreeBurst', count: 25, radius: 7 },
    ...Array.from({ length: 20 }, (_, i) => hit(i, 1 + 0.2 * i, { source: 'skill' })),
  )
  expect(hits.land).not.toHaveBeenCalled()
  expect(particles.strike).not.toHaveBeenCalled()
  expect(actors.flinch).toHaveBeenCalledTimes(20)
})
