// 솥지기의 규칙(02의 10.2절)과 `verify`의 축소 표본. 분포는 `node tools/bots/keeper.ts`가 잰다.
import { describe, expect, test } from 'vitest'
import { enemyDamage } from '../../src/data/balance.ts'
import { BOSSES, CAULDRON_KEEPER, FOREMAN, OIL } from '../../src/data/bosses.ts'
import { XP_TO_NEXT, xpOf } from '../../src/data/levels.ts'
import { AIM_STEPS_PER_METER } from '../../src/shared/constants.ts'
import { distance } from '../../src/shared/math.ts'
import type { Command, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { createArenaWorld } from '../../src/sim/arena/world.ts'
import { playerPower } from '../../src/sim/combat/damage.ts'
import { spillOil } from '../../src/sim/combat/oil.ts'
import { parry } from '../../src/sim/combat/parry.ts'
import { statusLeft } from '../../src/sim/combat/status.ts'
import { createContext } from '../../src/sim/context.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { playReplay } from '../../src/sim/replay.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { SimState } from '../../src/sim/state.ts'
import { runKeeper } from './keeperRun.ts'
import { createKeeperWorld, KEEPER_YARD } from './keeperWorld.ts'
import { yardSave } from './yardRun.ts'

const world = createKeeperWorld()
const { center, entrance, poi } = KEEPER_YARD
const KEEPER = 'boss.cauldronKeeper'
const aimAt = ({ x, z }: Vec2): Command => ({
  type: 'aim',
  x: Math.round(x * AIM_STEPS_PER_METER),
  z: Math.round(z * AIM_STEPS_PER_METER),
})
const debug = (command: object) => ({ type: 'debug', ...command }) as Command
const of = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type)

function enter(save: SaveData = yardSave(1, 'head.pick', 4)) {
  let state: SimState | undefined
  const sim = createSim({
    ...{ runSeed: 1, world, save },
    trace: (now) => {
      state = now as SimState
    },
  })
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
  run(1)
  if (!state) throw new Error('상태를 받지 못했다')
  const now: SimState = state
  const goTo = (x: number, z: number) => debug({ op: 'teleport', x, z })
  const start = (away = 6) => {
    run(2, [goTo(entrance.x - 2, entrance.z + 4)])
    return run(1, [goTo(center.x + away, center.z)])
  }
  const keeper = () => {
    const found = now.enemies.items.find(({ alive, id }) => alive && id === KEEPER)
    if (!found) throw new Error('솥지기가 없다')
    return found
  }
  /** 살려 두고, 공격하지 않게 묶는다 */
  const calm = () => {
    if (now.boss) keeper().restLeft = 99
    now.player.health = now.player.healthMax
  }
  const heal = () => {
    now.player.health = now.player.healthMax
  }
  /** 시험이 놓는 기름. 이벤트는 버린다 */
  const spill = (at: Vec2, most = 6) =>
    spillOil(
      createContext(now, world, () => {}),
      at,
      most,
    )
  const oils = () => now.fields.items.filter(({ alive, kind }) => alive && kind === 'oilPatch')
  const fires = () =>
    now.fields.items.filter(
      ({ alive, kind, owner }) => alive && kind === 'firePool' && owner === 'enemy',
    )
  return { sim, state: now, run, start, keeper, calm, heal, goTo, spill, oils, fires, problems }
}

describe('싸움의 드나듦', () => {
  test('레벨 5, 생명 416W로 열리고 벗어나면 기름까지 거두고 처음으로 돌아간다', () => {
    const { sim, run, start, keeper, goTo, spill, oils, problems } = enter()
    const [began] = of(start(), 'bossFightStarted')
    expect(began).toMatchObject({ boss: KEEPER, poi, level: 5 })
    // 03의 11절
    expect(Math.round(keeper().healthMax)).toBe(5984)
    expect(sim.view.boss).toMatchObject({ id: KEEPER, phase: 0, health01: 1, plates: 3, wind01: 0 })
    spill(center)
    keeper().health /= 2
    const left = run(1, [goTo(entrance.x - 4, entrance.z + 4)])
    expect(of(left, 'bossReset')).toHaveLength(1)
    expect(of(left, 'fieldEnded')).toMatchObject([{ kind: 'oilPatch', owner: 'enemy' }])
    expect(oils()).toEqual([])
    expect(sim.view.boss).toBeNull()
    run(2)
    run(1, [goTo(center.x + 6, center.z)])
    expect(sim.view.boss).toMatchObject({ health01: 1, plates: 3 })
    expect(problems).toEqual([])
  })

  test('쓰러지면 어귀에서 일어나고, 거듭 쓰러지면 깎인 채로 열린다', () => {
    const { sim, run, start, problems } = enter()
    const at: number[] = []
    for (let i = 0; i < 4; i++) {
      start()
      at.push(sim.view.boss?.health01 ?? 0)
      run(1, [debug({ op: 'health', value: 0 })])
      run(2, [{ type: 'revive' }])
      expect(distance(sim.view.player, entrance)).toBeLessThan(4)
    }
    expect(at.map((each) => Number(each.toFixed(6)))).toEqual([1, 1, 0.9, 0.8])
    expect(sim.exportSave()).toMatchObject({ otherFalls: { 'boss.cauldronKeeper': 4 } })
    expect(sim.exportSave()).not.toHaveProperty('yardFalls')
    expect(problems).toEqual([])
  })

  test('헛김의 폭발에 다해도 꺾은 것이다', () => {
    const { state, run, start, keeper, goTo, problems } = enter()
    start()
    const { x, z } = keeper()
    run(1, [goTo(x + 2.5, z)])
    keeper().health = 1
    const { player } = state
    player.wornRattles = ['rattle.boilingLug']
    player.heat = 1_000
    player.boil = { state: 'running', left01: 0.1 }
    player.boilLeft = 1
    expect(of(run(1), 'bossSlain')).toMatchObject([{ boss: KEEPER }])
    expect(state.boss).toBeNull()
    expect(problems).toEqual([])
  })

  test('꺾으면 기름과 불이 사라지고 쐐기와 장비 여섯과 이름쇠, 비틀쇠 20마리분, 끓는 솥귀를 받는다', () => {
    const { sim, state, run, start, spill, fires, problems } = enter()
    start()
    spill({ x: center.x, z: center.z + 8 })
    spill({ x: center.x, z: center.z - 8 })
    state.fields.items[0].litLeft = 1
    run(1)
    expect(fires()).toHaveLength(1)
    const xp = state.run?.xp ?? 0
    const events = run(1, [debug({ op: 'kill' })])
    expect(of(events, 'bossSlain')).toMatchObject([{ boss: KEEPER, poi }])
    expect(of(events, 'wedgeTaken')).toHaveLength(1)
    expect(of(events, 'lootTaken')).toHaveLength(7)
    expect(of(events, 'rattleGained')).toMatchObject([{ id: 'rattle.boilingLug' }])
    expect(of(events, 'fieldEnded')).toHaveLength(2)
    expect((state.run?.xp ?? 0) + (state.player.level > 4 ? XP_TO_NEXT[3] : 0) - xp).toBe(
      xpOf(5, FOREMAN.xpGrade),
    )
    expect(state.player.wedgeInHand).toBe(true)
    run(120)
    expect(sim.view.enemies.some(({ alive }) => alive)).toBe(false)
    expect(sim.exportSave().foremen.beaten).toEqual([KEEPER])
    expect(problems).toEqual([])
  })
})

describe('공격', () => {
  test('피해는 1.8D·0.5D·2.2D이고 들이받기는 2막에만 있다. 쏟기는 420틱에 한 번이다', () => {
    const { state, run, start, keeper, heal, problems } = enter()
    start(3)
    const seen = new Map<string, number>()
    const look = (half: boolean) => () => {
      heal()
      keeper().health = keeper().healthMax * (half ? 0.45 : 1)
      for (const { alive, attack, damage } of state.hazards.items)
        if (alive) seen.set(attack, damage)
    }
    const first = run(3_000, [], look(false))
    expect([...seen.keys()].sort()).toEqual(['attack.ladleSlam', 'attack.oilPour'])
    const pours = new Set(
      of(first, 'telegraphStarted')
        .filter(({ attack }) => attack === 'attack.oilPour')
        .map(({ tick }) => tick),
    )
    const at = [...pours]
    expect(at.length).toBeGreaterThan(3)
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(420)
    // 한 번에 두 곳이고 자리마다 기름이 남는다
    const poured = of(first, 'attackStruck').filter(({ attack }) => attack === 'attack.oilPour')
    expect(poured.length % 2).toBe(0)
    expect(of(first, 'fieldStarted').filter(({ kind }) => kind === 'oilPatch')).toHaveLength(
      poured.length,
    )
    const second = run(5_000, [], look(true))
    expect(of(second, 'bossPhase')).toMatchObject([{ boss: KEEPER, phase: 1 }])
    const D = enemyDamage(5)
    expect(seen.get('attack.ladleSlam')).toBeCloseTo(1.8 * D, 9)
    expect(seen.get('attack.oilPour')).toBeCloseTo(0.5 * D, 9)
    expect(seen.get('attack.potCharge')).toBeCloseTo(2.2 * D, 9)
    expect(problems).toEqual([])
  })

  /** 2막으로 넘기고 들이받을 때까지 돌린다 */
  function untilCharge(it: ReturnType<typeof enter>, away: number) {
    it.start(away)
    it.keeper().health = it.keeper().healthMax * 0.45
    if (it.state.boss) it.state.boss.pourAt = 99_999
    for (let i = 0; i < 900; i++) {
      const events = it.run(1, [], it.heal)
      const [found] = of(events, 'telegraphStarted').filter(
        ({ attack }) => attack === 'attack.potCharge',
      )
      if (found) return found
    }
    throw new Error('들이받지 않았다')
  }

  test('들이받기는 띠를 따라 나가고 지난 길에 기름 둘을 남긴다', () => {
    const it = enter()
    const from = untilCharge(it, 9)
    expect(from.shape).toEqual({ kind: 'lane', length: 12, width: 2.8 })
    it.run(100, [], it.heal)
    const gone = distance(it.keeper(), from)
    expect(gone).toBeGreaterThan(9)
    expect(gone).toBeLessThan(12)
    expect(it.oils()).toHaveLength(2)
    for (const oil of it.oils()) expect(distance(oil, from)).toBeLessThan(gone)
    expect(it.problems).toEqual([])
  })

  test('벽에 닿으면 90틱 멈추고, 터를 벗어나지 않는다', () => {
    const it = enter()
    it.start(9)
    it.keeper().x = center.x + 14
    it.keeper().z = center.z
    const events: SimEvent[] = []
    it.keeper().health = it.keeper().healthMax * 0.45
    if (it.state.boss) it.state.boss.pourAt = 99_999
    let ticks = 0
    for (let i = 0; i < 1_200 && ticks === 0; i++) {
      // 솥지기와 담 사이에 서 있는다
      it.state.player.x = center.x + 20
      it.state.player.z = center.z
      events.push(...it.run(1, [], it.heal))
      const { motion, motionTicks } = it.keeper()
      if (motion === 'attack.potCharge.recover') ticks = motionTicks
    }
    // 02의 10.2절
    expect(ticks).toBe(90)
    expect(distance(it.keeper(), center)).toBeLessThan(CAULDRON_KEEPER.yardRadius)
    expect(it.problems).toEqual([])
  })

  test('국자 내려찍기는 8틱 치고 60틱 거둔다', () => {
    const it = enter()
    it.start(2.6)
    const ticks = new Map<string, number>()
    it.run(1_200, [], () => {
      it.heal()
      ticks.set(it.keeper().motion, it.keeper().motionTicks)
    })
    expect(ticks.get('attack.ladleSlam.strike')).toBe(8)
    expect(ticks.get('attack.ladleSlam.recover')).toBe(60)
    expect(it.problems).toEqual([])
  })

  test('외피판이 없을 때 받아쳐도 솥지기는 굳지 않는다', () => {
    const it = enter({
      ...yardSave(1, 'head.pick', 4),
      skills: { owned: ['skill.anvilStance'], slots: ['skill.anvilStance', null, null] },
    })
    it.start(2.6)
    const slam = () =>
      it.state.hazards.items.some(
        ({ alive, attack, total, elapsed }) =>
          alive && attack === 'attack.ladleSlam' && total - elapsed === 12,
      )
    for (let i = 0; i < 600 && !slam(); i++) it.run(1, [], it.heal)
    expect(slam()).toBe(true)
    it.keeper().plates = 0
    const events: SimEvent[] = []
    for (let i = 0; i < 30 && of(events, 'parried').length === 0; i++) {
      events.push(...it.run(1, i === 0 ? [{ type: 'skill', slot: 0 }] : [], it.heal))
    }
    expect(of(events, 'parried')).toHaveLength(1)
    expect(of(events, 'hitLanded')).toHaveLength(1)
    expect(statusLeft(it.keeper(), 'status.stagger')).toBe(0)
  })

  test('판이 다 깨지면 하던 공격을 버리고 300틱 뒤에 다시 덮인다', () => {
    const { run, start, keeper, calm, problems } = enter()
    start(2.6)
    keeper().restLeft = 0
    let cancelled = 0
    for (let i = 0; i < 400 && keeper().mode !== 'windup'; i++) run(1)
    const { x, z } = keeper()
    const events = run(
      50,
      [debug({ op: 'heat', value: 1_000 }), aimAt({ x, z }), { type: 'use' }],
      calm,
    )
    cancelled += of(events, 'telegraphCancelled').length
    expect(of(events, 'bossGroggy')).toMatchObject([{ boss: KEEPER, ticks: 299 }])
    expect(cancelled).toBeGreaterThan(0)
    expect(of(run(320, [], calm), 'bossPlatesRestored')).toMatchObject([{ plates: 3 }])
    expect(problems).toEqual([])
  })
})

test('다시 덮인 뒤 300틱 동안은 마지막 판이 깨지지 않고, 그 뒤에는 다시 주저앉는다', () => {
  const { sim, state, run, start, keeper, calm, problems } = enter()
  start(2.6)
  const quench = () => {
    const { x, z } = keeper()
    const use = [debug({ op: 'heat', value: 1_000 }), aimAt({ x, z }), { type: 'use' }] as Command[]
    return run(50, use, calm)
  }
  // 처음 덮인 판은 버티지 않는다
  expect(sim.view.boss?.guard01).toBe(0)
  expect(of(quench(), 'bossGroggy')).toHaveLength(1)
  for (let i = 0; i < 400 && state.boss?.guardUntil === undefined; i++) run(1, [], calm)
  expect(sim.view.boss?.guard01).toBeGreaterThan(0.98)
  const held = quench()
  expect(of(held, 'quenched')).toMatchObject([{ perfect: true, platesBroken: 2 }])
  expect(of(held, 'bossGroggy')).toEqual([])
  expect(of(quench(), 'quenched')).toMatchObject([{ platesBroken: 0 }])
  expect(sim.view.boss).toMatchObject({ plates: 1, groggy01: 0 })
  run(300, [], calm)
  expect(sim.view.boss?.guard01).toBe(0)
  const again = quench()
  expect(of(again, 'quenched')).toMatchObject([{ platesBroken: 1 }])
  expect(of(again, 'bossGroggy')).toHaveLength(1)
  expect(problems).toEqual([])
})

describe('기름과 불', () => {
  test('막마다 4곳과 6곳까지이고 넘으면 가장 오래된 것이 마른다', () => {
    const { state, run, start, calm, spill, oils } = enter()
    start()
    for (let i = 0; i < 5; i++) {
      spill({ x: center.x + i, z: center.z }, CAULDRON_KEEPER.pour.most[0])
      run(2, [], calm)
    }
    expect(
      oils()
        .map(({ x }) => x - center.x)
        .sort(),
    ).toEqual([1, 2, 3, 4])
    expect(state.fields.items.filter(({ alive }) => alive)).toHaveLength(4)
    expect(CAULDRON_KEEPER.pour.most).toEqual([4, 6])
  })

  test('놓아두면 900틱에 마르고 그동안 해가 없다', () => {
    const { state, run, start, calm, spill, oils, goTo } = enter()
    start()
    spill({ x: center.x + 10, z: center.z })
    run(1, [goTo(center.x + 10, center.z)], calm)
    const events = run(898, [], calm)
    expect(oils()).toHaveLength(1)
    run(2, [], calm)
    expect(oils()).toEqual([])
    expect(of(events, 'playerHurt')).toEqual([])
    expect(state.player.health).toBe(state.player.healthMax)
  })

  /** 솥지기에게서 먼 곳의 기름 옆에 서서 울림쇠를 쓴다 */
  function strikeOil(heat: number, away = 4) {
    const it = enter()
    it.start()
    const at = { x: center.x, z: center.z + 14 }
    it.run(1, [it.goTo(at.x, at.z)], it.calm)
    it.spill({ x: at.x, z: at.z + away })
    it.run(2, [], it.calm)
    const events = it.run(
      60,
      [debug({ op: 'heat', value: heat }), { type: 'skill', slot: 0 }],
      it.calm,
    )
    return { ...it, at, events }
  }

  test('달군 형만 붙인다. 닿고 15틱 뒤에 그 자리 전체가 240틱 탄다', () => {
    const cold = strikeOil(0)
    expect(of(cold.events, 'skillStruck').length).toBeGreaterThan(0)
    expect(of(cold.events, 'oilLit')).toEqual([])
    expect(cold.oils()).toHaveLength(1)
    const { events, run, calm, fires, oils, problems } = strikeOil(800)
    const [lit] = of(events, 'oilLit')
    expect(lit).toMatchObject({ radius: OIL.radius, ticks: 15 })
    const [fire] = of(events, 'fieldStarted').filter(({ kind }) => kind === 'firePool')
    // 붙은 틱의 10단계부터 센다
    expect(fire).toMatchObject({ owner: 'enemy', x: lit.x, z: lit.z })
    expect(fire.tick - lit.tick).toBeGreaterThanOrEqual(14)
    expect(fire.tick - lit.tick).toBeLessThanOrEqual(15)
    expect(oils()).toEqual([])
    expect(fires()).toHaveLength(1)
    const [out] = of(run(240, [], calm), 'fieldEnded').filter(({ kind }) => kind === 'firePool')
    expect(out.tick - fire.tick).toBe(240)
    expect(problems).toEqual([])
  })

  test('뒤따르는 고리가 닿은 기름에도 붙는다', () => {
    // 5 m의 첫 원과 7 m의 고리는 반경 2.5 m의 기름 끝에 닿지 않고 9 m의 고리만 닿는다
    const { events } = strikeOil(800, 10.8)
    const [used] = of(events, 'skillStruck')
    const [lit] = of(events, 'oilLit')
    expect(lit.tick - used.tick).toBe(16)
    expect(of(strikeOil(800, 12).events, 'oilLit')).toEqual([])
  })

  test('달군 모루 서기의 고리도 기름에 불을 붙이고, 달구지 않으면 붙이지 않는다', () => {
    for (const heat of [800, 0]) {
      const it = enter()
      it.start()
      it.run(1, [it.goTo(center.x, center.z + 14)], it.calm)
      const { player } = it.state
      it.spill({ x: player.x, z: player.z + 6 })
      it.spill({ x: player.x, z: player.z - 8 })
      const events: SimEvent[] = []
      const ctx = createContext(it.state, world, (event) => events.push(event))
      player.motion = 'skill'
      player.motionTick = 10
      player.cast = {
        skill: 'skill.anvilStance',
        slot: 0,
        heated: heat > 0,
        facing: 0,
        hitTick: 27,
      }
      expect(parry(ctx, null, 0)).toBe(true)
      const lit = of(events, 'oilLit')
      expect(lit.map(({ z }) => z)).toEqual(heat > 0 ? [player.z + 6] : [])
    }
  })

  test('불고랑도 붙이고, 담금의 폭발과 불웅덩이는 붙이지 않는다', () => {
    const it = enter()
    it.start(3)
    const { x, z } = it.keeper()
    it.spill({ x: x + 2, z })
    it.run(2, [], it.calm)
    const quenched = it.run(
      90,
      [debug({ op: 'heat', value: 900 }), aimAt({ x, z }), { type: 'use' }],
      it.calm,
    )
    expect(of(quenched, 'quenched')).toHaveLength(1)
    expect(of(quenched, 'fieldStarted').map(({ owner }) => owner)).toEqual(['player'])
    expect(of(quenched, 'oilLit')).toEqual([])
    expect(it.oils()).toHaveLength(1)
    it.run(1, [debug({ op: 'heat', value: 800 }), { type: 'heavy', phase: 'press' }], it.calm)
    it.run(60, [], it.calm)
    const swung = it.run(60, [{ type: 'heavy', phase: 'release' }], it.calm)
    expect(of(swung, 'fieldStarted').map(({ kind }) => kind)).toContain('fireFurrow')
    expect(of(swung, 'oilLit').length).toBe(1)
    expect(it.problems).toEqual([])
  })

  test('겹친 기름으로 30틱 뒤에 옮고, 떨어진 것에는 옮지 않는다', () => {
    const { state, run, start, calm, spill, oils, fires, problems } = enter()
    start()
    for (const dx of [0, 4, 12]) spill({ x: center.x + dx, z: center.z + 14 })
    run(1, [], calm)
    state.fields.items[0].litLeft = 1
    const events = run(40, [], calm)
    const started = of(events, 'fieldStarted').filter(({ kind }) => kind === 'firePool')
    expect(started.map(({ x }) => x - center.x)).toEqual([0, 4])
    expect(started[1].tick - started[0].tick).toBe(31)
    expect(fires()).toHaveLength(2)
    expect(oils()).toHaveLength(1)
    expect(problems).toEqual([])
  })

  test('솥지기는 30틱마다 0.35W를 받고 외피판이 절반을 막는다', () => {
    for (const plates of [3, 0]) {
      const { state, run, start, calm, keeper, spill } = enter()
      start()
      const { x, z } = keeper()
      run(1, [], calm)
      spill({ x, z })
      state.fields.items[0].litLeft = 1
      keeper().plates = plates
      const burned = of(
        run(125, [], () => {
          calm()
          keeper().x = x
          keeper().z = z
        }),
        'hitLanded',
      )
      expect(burned.length).toBeGreaterThanOrEqual(3)
      for (const { source, damage } of burned) {
        expect(source).toBe('field')
        expect(damage).toBeCloseTo(0.35 * playerPower(state.player) * (plates > 0 ? 0.5 : 1), 9)
      }
      expect(burned[1].tick - burned[0].tick).toBe(30)
    }
  })

  test('나는 30틱마다 타고, 경직도 완벽 회피도 없다. 구르는 동안은 타지 않는다', () => {
    const { state, run, start, calm, spill, goTo } = enter()
    start()
    const at = { x: center.x + 12, z: center.z }
    run(1, [goTo(at.x, at.z)], calm)
    spill(at)
    state.fields.items[0].litLeft = 1
    const burned = of(run(125, [], calm), 'playerHurt')
    expect(burned.length).toBeGreaterThanOrEqual(3)
    expect(burned.every(({ staggered }) => !staggered)).toBe(true)
    expect(burned[1].tick - burned[0].tick).toBe(30)
    // 방어를 뺀 0.4D다
    expect(burned[0].damage).toBeLessThan(0.4 * enemyDamage(5))
    expect(burned[0].damage).toBeGreaterThan(0.4 * enemyDamage(5) * 0.6)
    const rolled = run(27, [{ type: 'roll' }], () => {
      calm()
      state.player.x = at.x
      state.player.z = at.z
      state.player.motionTick = Math.min(state.player.motionTick, 5)
    })
    expect(of(rolled, 'perfectDodge')).toEqual([])
  })
})

test('기절과 강제 이동에 면역이고 표의 값이 02와 같다', () => {
  expect(BOSSES[KEEPER]).toMatchObject({ plates: 3, healthMul: 104, radius: 1.4 })
  expect(BOSSES[KEEPER].immune).toEqual(['status.stun', 'status.displaced', 'status.lured'])
})

test('사이에 다른 sim이 돌아도 솥지기는 똑같이 움직인다', () => {
  const fight = () => {
    const { sim, run, start, state, keeper } = enter()
    start(3)
    keeper().health *= 0.45
    const hashes: number[] = []
    for (let i = 0; i < 1_500; i++) {
      const turn = i / 40
      const aim = aimAt({ x: center.x + 9 * Math.cos(turn), z: center.z + 9 * Math.sin(turn) })
      const dir = (1 + (Math.floor(i / 60) % 8)) as 1
      run(1, [aim, { type: 'move', dir }, { type: 'light', down: i % 200 < 100 }], () => {
        state.player.health = state.player.healthMax
      })
      hashes.push(sim.hash())
    }
    return hashes
  }
  const first = fight()
  const arena = createSim({ runSeed: 9, world: createArenaWorld({}) })
  arena.step(
    (['enemy.shambler', 'enemy.needler', 'enemy.lump'] as const).map((enemy, i) =>
      debug({
        ...{ op: 'spawn', enemy, x: arena.view.player.x + 6 * Math.cos(i) },
        z: arena.view.player.z + 6 * Math.sin(i),
      }),
    ),
  )
  for (let i = 0; i < 200; i++) arena.step([])
  expect(fight()).toEqual(first)
})

describe('축소 표본', () => {
  const runs = [
    { hand: 'standard', head: 'head.broad', plan: 'long' },
    { hand: 'casual', head: 'head.pick', plan: 'often' },
    { hand: 'beginner', head: 'head.twin', plan: 'long' },
  ] as const
  test.each(runs)('$hand · $head · $plan: 끝나고 불변식과 재생이 맞다', (each) => {
    const result = runKeeper({ world, seed: 1, ...each })
    expect(result.problems).toEqual([])
    expect(result.won || result.counts.playerDied === 1).toBe(true)
    if (each.hand === 'standard') expect(result.won).toBe(true)
    const again = playReplay(JSON.parse(JSON.stringify(result.replay)), world)
    expect(again.finalHash).toBe(result.finalHash)
    expect(again.intervalHashes).toEqual(result.intervalHashes)
  })
})
