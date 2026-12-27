// 그을음나방 떼와 숯어미의 규칙(02의 9.3·10.1절), 그리고 `verify`의 축소 표본. 분포는 `node tools/bots/yard.ts`가 잰다.
import { describe, expect, test } from 'vitest'
import { enemyDamage } from '../../src/data/balance.ts'
import { BOSSES, CHAR_MOTHER, FOREMAN } from '../../src/data/bosses.ts'
import { salvageOf } from '../../src/data/items.ts'
import { scrapOf, XP_TO_NEXT, xpOf } from '../../src/data/levels.ts'
import { QUENCH } from '../../src/data/player.ts'
import { AIM_STEPS_PER_METER } from '../../src/shared/constants.ts'
import { distance } from '../../src/shared/math.ts'
import type { Command, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { createArenaWorld } from '../../src/sim/arena/world.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { playReplay } from '../../src/sim/replay.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { SimState } from '../../src/sim/state.ts'
import { runYard, yardSave } from './yardRun.ts'
import { createYardWorld, YARD } from './yardWorld.ts'

const world = createYardWorld()
const { center, entrance } = YARD
const aimAt = ({ x, z }: Vec2): Command => ({
  type: 'aim',
  x: Math.round(x * AIM_STEPS_PER_METER),
  z: Math.round(z * AIM_STEPS_PER_METER),
})
const debug = (command: object) => ({ type: 'debug', ...command }) as Command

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
  /** `count`틱을 돌리고 그동안의 이벤트를 모은다. `each`는 틱마다 먼저 부른다 */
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
  /** 싸움을 열고 보스를 묶어 둔다. 공격하지 않아 재바람의 시계만 볼 수 있다 */
  const start = (away = 6) => {
    run(2, [goTo(entrance.x + 2, entrance.z - 4)])
    return run(1, [goTo(center.x + away, center.z)])
  }
  const mother = () => {
    const found = now.enemies.items.find(({ alive, id }) => alive && id === 'boss.charMother')
    if (!found) throw new Error('숯어미가 없다')
    return found
  }
  const calm = () => {
    if (now.boss) mother().restLeft = 99
    now.player.health = now.player.healthMax
  }
  return { sim, state: now, run, start, mother, calm, goTo, problems }
}
/** `from`에서 `to` 레벨까지 드는 경험치 */
const xpToReach = (from: number, to: number) =>
  XP_TO_NEXT.slice(from - 1, to - 1).reduce((sum, each) => sum + each, 0)
const of = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type)

describe('숯어미', () => {
  test('터에 들어서면 레벨 5로 싸움이 열리고 벗어나면 처음으로 돌아간다', () => {
    const { sim, run, start, mother, goTo, problems } = enter()
    expect(sim.view.boss).toBeNull()
    const [began] = of(start(), 'bossFightStarted')
    expect(began).toMatchObject({ boss: 'boss.charMother', poi: YARD.poi, level: 5 })
    // 03의 11절: 레벨 5의 숯어미는 4,603
    expect(Math.round(mother().healthMax)).toBe(4603)
    expect(sim.view.boss).toMatchObject({ phase: 0, health01: 1, plates: 3, wind01: 0 })
    mother().health /= 2
    mother().plates = 1
    const left = run(3, [goTo(entrance.x, entrance.z)])
    expect(of(left, 'bossReset')).toHaveLength(1)
    expect(sim.view.boss).toBeNull()
    run(1, [goTo(center.x + 6, center.z)])
    expect(sim.view.boss).toMatchObject({ health01: 1, plates: 3 })
    expect(problems).toEqual([])
  })

  test('재바람은 600틱에 처음 불고 480틱마다 불며, 끓음을 헛김 없이 끝낸다', () => {
    const { run, start, calm, problems } = enter()
    const [began] = of(start(), 'bossFightStarted')
    const events = run(1_700, [], calm)
    const at = (type: 'ashWindRising' | 'ashWindBlown') =>
      of(events, type).map(({ tick }) => tick - began.tick + 1)
    expect(at('ashWindRising')).toEqual([540, 1020, 1500])
    expect(at('ashWindBlown')).toEqual([600, 1080, 1560])
    expect(problems).toEqual([])
  })

  test('재바람이 열기를 0으로 만들고 창을 닫는다. 경직은 없다', () => {
    const { sim, run, start, calm } = enter()
    start()
    run(596, [], calm)
    run(1, [debug({ op: 'heat', value: 1_000 })])
    expect(sim.view.player.boil.state).toBe('running')
    const events = run(6, [], calm)
    expect(of(events, 'boilEnded')).toMatchObject([{ reason: 'ashWind' }])
    expect(of(events, 'heatBlownOut')).toMatchObject([{ heat: 1_000 }])
    expect(sim.view.player).toMatchObject({ heat: 0, motion: 'idle' })
  })

  test('담금을 들어 올리는 동안 분 재바람은 꽂은 뒤에 듣는다', () => {
    const { sim, state, run, start, calm, mother, problems } = enter()
    start(2)
    run(590, [], calm)
    const { x, z } = mother()
    const aim = aimAt({ x, z })
    run(1, [debug({ op: 'heat', value: 800 })], calm)
    const events = run(QUENCH.totalTicks, [aim, { type: 'use' }], calm)
    const [blown] = of(events, 'ashWindBlown')
    const [quenched] = of(events, 'quenched')
    const [out] = of(events, 'heatBlownOut')
    expect(blown.deferred).toBe(true)
    expect(quenched).toMatchObject({ heat: 799, stage: 3, platesBroken: 3 })
    expect(blown.tick).toBeLessThan(quenched.tick)
    expect(out.tick).toBe(quenched.tick)
    expect(sim.view.player.heat).toBe(0)
    expect(state.boss?.windPending).toBe(false)
    expect(problems).toEqual([])
  })

  test('외피판은 여러 담금에 나눠 깨고, 다 깨지면 300틱 그로기 뒤에 다시 덮인다. 처형되지 않는다', () => {
    const { sim, run, start, calm, mother, problems } = enter()
    start(2)
    const quench = (heat: number) => {
      const { x, z } = mother()
      const aim = aimAt({ x, z })
      return run(50, [debug({ op: 'heat', value: heat }), aim, { type: 'use' }], calm)
    }
    expect(of(quench(300), 'quenched')).toMatchObject([{ platesBroken: 1 }])
    expect(sim.view.boss?.plates).toBe(2)
    mother().health = mother().healthMax * 0.55
    const broken = quench(600)
    expect(of(broken, 'quenched')).toMatchObject([{ platesBroken: 2, executed: false }])
    const [last] = of(broken, 'quenched')
    expect(of(broken, 'bossGroggy')).toMatchObject([{ tick: last.tick + 1 }])
    expect(mother().motion).toBe('groggy')
    mother().health = mother().healthMax * 0.05
    run(1, [debug({ op: 'heat', value: 1_000 })])
    expect(mother().executable).toBe(false)
    mother().health = mother().healthMax
    const back = of(run(320), 'bossPlatesRestored')
    expect(back).toMatchObject([{ plates: 3 }])
    expect(back[0].tick - last.tick).toBe(300)
    expect(problems).toEqual([])
  })

  test('2막은 숯덩이 다섯과 두 번 잇는 쓸기다. 둘째는 36틱 뒤 반대쪽이다', () => {
    const { run, start, mother, state, problems } = enter()
    start(3)
    const heal = () => {
      state.player.health = state.player.healthMax
    }
    const tosses = (events: SimEvent[]) => {
      const count = new Map<number, number>()
      for (const { attack, tick } of of(events, 'telegraphStarted')) {
        if (attack === 'attack.coalToss') count.set(tick, (count.get(tick) ?? 0) + 1)
      }
      return [...count.values()]
    }
    const first = tosses(run(1_600, [], heal))
    expect(first.length).toBeGreaterThan(0)
    expect(new Set(first)).toEqual(new Set([3]))
    mother().health = mother().healthMax * 0.5
    const changed = run(400, [], heal)
    expect(of(changed, 'bossPhase')).toMatchObject([{ phase: 1 }])
    const events = run(4_000, [], heal)
    expect(new Set(tosses(events))).toEqual(new Set([5]))
    const sweeps = of(events, 'attackStruck').filter(({ attack }) => attack === 'attack.skirtSweep')
    expect(sweeps.length).toBeGreaterThan(3)
    let pairs = 0
    for (let i = 1; i < sweeps.length; i++) {
      if (sweeps[i].tick - sweeps[i - 1].tick !== CHAR_MOTHER.secondSweep.after) continue
      pairs += 1
      expect(Math.cos(sweeps[i].facing - sweeps[i - 1].facing)).toBeCloseTo(-1, 9)
    }
    expect(pairs).toBeGreaterThan(1)
    expect(problems).toEqual([])
  })

  test('재바람 30틱 뒤 떼가 들어온다. 첫 떼는 다섯, 산 떼는 둘까지다', () => {
    const { sim, state, run, start, calm, problems } = enter()
    const { player } = state
    start()
    let most = 0
    const sizes: number[] = []
    let sent = 0
    run(2_600, [], () => {
      calm()
      // 떼가 닿지 못하게 멀리 옮겨 살려 둔다
      for (const each of state.enemies.items) {
        if (!each.alive || each.id !== 'enemy.sootMoths') continue
        each.x = center.x - 18
        each.z = center.z
      }
      for (const moth of state.moths?.items ?? []) {
        if (!moth.alive) continue
        moth.x = center.x - 18
        moth.z = center.z
      }
      const now = state.boss?.swarmsSent ?? 0
      if (now > sent) {
        sent = now
        const [last] = state.boss?.swarms.slice(-1) ?? []
        sizes.push(state.enemies.items[last.index].healthMax)
      }
      most = Math.max(
        most,
        state.enemies.items.filter(({ alive, id }) => alive && id === 'enemy.sootMoths').length,
      )
    })
    expect(player.health).toBeGreaterThan(0)
    expect(sizes).toEqual([5, 8])
    expect(most).toBe(2)
    expect(sim.view.moths.filter(({ alive }) => alive)).toHaveLength(13)
    expect(problems).toEqual([])
  })

  test('싸우다 쓰러지면 어귀에서 일어나고 숯어미는 처음부터다', () => {
    const { sim, run, start, mother, problems } = enter()
    start()
    mother().health /= 3
    run(1, [debug({ op: 'health', value: 0 })])
    expect(sim.view.player.motion).toBe('dead')
    const events = run(1, [{ type: 'revive' }])
    expect(of(events, 'bossReset')).toHaveLength(1)
    expect(distance(sim.view.player, entrance)).toBeLessThan(4)
    expect(distance(sim.view.player, center)).toBeGreaterThan(CHAR_MOTHER.yardRadius + 4)
    run(2)
    expect(sim.view.boss).toBeNull()
    expect(mother().health01).toBe(1)
    expect(problems).toEqual([])
  })

  test('꺾으면 쐐기를 바로 들고, 저장하고 불러와도 다시 나오지 않는다', () => {
    const { sim, run, start, mother, problems } = enter()
    start()
    run(700)
    mother().health = 1
    const events = run(1, [debug({ op: 'kill' })])
    expect(of(events, 'bossSlain')).toHaveLength(1)
    expect(of(events, 'wedgeTaken')).toMatchObject([{ boss: 'boss.charMother' }])
    expect(of(events, 'poiDone')).toMatchObject([{ poi: YARD.poi }])
    // 장비 여섯과 이름쇠와 방울은 바닥을 거치지 않고, 넣은 뒤에 저장한다
    expect(of(events, 'lootDropped')).toEqual([])
    expect(of(events, 'lootTaken')).toHaveLength(7)
    expect(of(events, 'rattleGained')).toMatchObject([{ id: 'rattle.ashWindPouch' }])
    expect(events.at(-1)).toMatchObject({ type: 'saveRequested', reason: 'foreman' })
    expect(sim.exportSave().rattles.owned).toContain('rattle.ashWindPouch')
    expect(of(events, 'saveRequested').map(({ reason }) => reason)).toContain('foreman')
    run(120)
    expect(sim.view.boss).toBeNull()
    expect(sim.view.enemies.some(({ alive }) => alive)).toBe(false)
    expect(sim.view.moths.some(({ alive }) => alive)).toBe(false)
    const save = sim.exportSave()
    expect(save.foremen).toEqual({ beaten: ['boss.charMother'], wedgesDriven: 0 })
    const again = enter(save)
    again.start()
    again.run(60)
    expect(again.sim.view.enemies.some(({ alive }) => alive)).toBe(false)
    expect([...problems, ...again.problems]).toEqual([])
  })

  test('쓸기는 1.6D, 숯덩이는 1.4D다', () => {
    const { run, start, state, mother } = enter()
    start(3)
    const seen = new Map<string, number>()
    run(3_000, [], () => {
      state.player.health = state.player.healthMax
      mother().health = mother().healthMax
      for (const { alive, attack, damage } of state.hazards.items)
        if (alive) seen.set(attack, damage)
    })
    expect(seen.get('attack.skirtSweep')).toBeCloseTo(1.6 * enemyDamage(5), 9)
    expect(seen.get('attack.coalToss')).toBeCloseTo(1.4 * enemyDamage(5), 9)
    expect(seen.get('attack.ashWind')).toBe(0)
  })

  test('들이쉬는 동안에는 쓸기와 숯덩이의 예고가 없다', () => {
    const { run, start, state, mother, sim } = enter()
    start(3)
    let rising = 0
    let other = 0
    const look = (half: boolean) => () => {
      state.player.health = state.player.healthMax
      mother().health = mother().healthMax * (half ? 0.45 : 1)
      if ((sim.view.boss?.wind01 ?? 0) === 0) return
      rising += 1
      other += state.hazards.items.filter(
        ({ alive, attack }) =>
          alive && (attack === 'attack.skirtSweep' || attack === 'attack.coalToss'),
      ).length
    }
    run(4_000, [], look(false))
    run(4_000, [], look(true))
    expect(rising).toBeGreaterThan(600)
    expect(other).toBe(0)
  })

  test('재바람은 갚아 가던 열기까지 비우고, 쓰러진 뒤에는 불지 않는다', () => {
    const { run, start, calm, state } = enter()
    start()
    const burn = () => {
      calm()
      state.player.heat = 900
      state.player.heatDebt = 50
    }
    run(595, [], burn)
    let out = 0
    for (let i = 0; i < 10 && out === 0; i++) out = of(run(1, [], burn), 'heatBlownOut').length
    expect(out).toBe(1)
    expect(state.player).toMatchObject({ heat: 0, heatDebt: 0 })
    run(1, [debug({ op: 'health', value: 0 })])
    const after = run(1_000)
    expect(of(after, 'ashWindRising')).toEqual([])
    expect(of(after, 'ashWindBlown')).toEqual([])
  })

  test('쓰러진 채로 옮겨져도 싸움이 열리지 않는다', () => {
    const { run, goTo, sim } = enter()
    run(2, [goTo(entrance.x + 2, entrance.z - 4)])
    run(1, [debug({ op: 'health', value: 0 })])
    const events = run(5, [goTo(center.x + 6, center.z)])
    expect(of(events, 'bossFightStarted')).toEqual([])
    expect(sim.view.boss).toBeNull()
  })

  const swarms = (it: ReturnType<typeof enter>) =>
    it.state.enemies.items.filter(({ alive, id }) => alive && id === 'enemy.sootMoths')

  test('싸움이 풀리거나 숯어미를 꺾으면 땔감 떼를 거둔다', () => {
    for (const ending of ['leave', 'win'] as const) {
      const it = enter()
      it.start()
      it.run(640, [], it.calm)
      expect(swarms(it)).toHaveLength(1)
      const away = it.goTo(entrance.x, entrance.z)
      if (ending === 'leave') it.run(1, [away])
      else {
        // 떼는 건드리지 않고 숯어미만 쓰러뜨린다
        const { x, z } = it.mother()
        it.mother().health = 1
        it.run(1, [it.goTo(x + 2, z)])
        for (let i = 0; i < 60 && it.state.boss; i++) {
          it.run(1, [aimAt({ x, z }), { type: 'light', down: true }], it.calm)
        }
        expect(it.state.boss).toBeNull()
      }
      expect(swarms(it)).toEqual([])
      expect(it.problems).toEqual([])
    }
  })

  test('꺾으면 비틀쇠 20마리분의 경험치를 받고, 몸과 못물병이 가득 찬다', () => {
    const { run, start, state } = enter()
    start()
    expect(FOREMAN.xpGrade).toBe(20)
    const before = { level: state.player.level, xp: state.run?.xp ?? 0 }
    state.player.health = 1
    state.player.flask.charges = 0
    const events = run(1, [debug({ op: 'kill' })])
    const need = xpToReach(before.level, state.player.level)
    expect((state.run?.xp ?? 0) + need - before.xp).toBe(xpOf(5, 20))
    expect(state.player.health).toBe(state.player.healthMax)
    expect(state.player.flask.charges).toBe(state.player.flask.max)
    expect(of(events, 'bossSlain')).toHaveLength(1)
  })

  test('가방이 가득이면 장비를 바닥에 두지 않고 쇳조각으로 바꾼다. 이름쇠는 보관함에 든다', () => {
    const save = yardSave(1, 'head.pick', 4)
    save.bag = save.bag.map(() => ({
      ...{ slot: 'slot.apron', tier: 'blackIron', itemLevel: 1, affixes: [] },
    }))
    const { run, start, state } = enter(save)
    start()
    const scrap = state.run?.scrap ?? 0
    const events = run(1, [debug({ op: 'kill' })])
    expect(of(events, 'lootDropped')).toEqual([])
    expect(of(events, 'lootTaken')).toMatchObject([{ item: { unique: 'unique.motherVeil' } }])
    expect(state.run?.growth.stash[0]?.unique).toBe('unique.motherVeil')
    expect(of(events, 'bagFull')).toHaveLength(1)
    const gained = (state.run?.scrap ?? 0) - scrap - scrapOf(5, FOREMAN.xpGrade)
    expect(gained).toBeGreaterThanOrEqual(3 * salvageOf('redCopper', 5))
    expect(gained).toBeLessThanOrEqual(3 * salvageOf('quenchSteel', 5))
  })

  test('쓰러진 횟수는 저장해 이어지고, 꺾으면 사라진다', () => {
    const { run, start, sim } = enter()
    for (let i = 0; i < 3; i++) {
      start()
      run(1, [debug({ op: 'health', value: 0 })])
      run(2, [{ type: 'revive' }])
    }
    const save = sim.exportSave()
    expect(save.yardFalls).toBe(3)
    const again = enter(save)
    again.start()
    expect(again.sim.view.boss?.health01).toBeCloseTo(0.8, 6)
    again.run(1, [debug({ op: 'kill' })])
    expect(again.sim.exportSave()).not.toHaveProperty('yardFalls')
  })

  test('사이에 다른 sim이 돌아도 숯어미는 똑같이 움직인다', () => {
    const fight = () => {
      const { sim, run, start, state } = enter()
      start(3)
      const hashes: number[] = []
      for (let i = 0; i < 600; i++) {
        const turn = i / 40
        const aim = aimAt({ x: center.x + 9 * Math.cos(turn), z: center.z + 9 * Math.sin(turn) })
        run(1, [aim, { type: 'move', dir: 1 + (Math.floor(i / 60) % 8) }] as Command[], () => {
          state.player.health = state.player.healthMax
        })
        hashes.push(sim.hash())
      }
      return hashes
    }
    const first = fight()
    // 플레이어 둘레에 적을 세워 둘레의 자리를 채운다
    const arena = createSim({ runSeed: 9, world: createArenaWorld({}) })
    arena.step(
      [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
        debug({
          ...{ op: 'spawn', enemy: 'enemy.shambler' },
          x: arena.view.player.x + 4 * Math.cos(i * 0.4),
          z: arena.view.player.z + 4 * Math.sin(i * 0.4),
        }),
      ),
    )
    for (let i = 0; i < 120; i++) arena.step([])
    expect(fight()).toEqual(first)
  })

  test('기절과 강제 이동에 면역이고 표의 값이 02와 같다', () => {
    expect(BOSSES['boss.charMother'].immune).toEqual([
      'status.stun',
      'status.displaced',
      'status.lured',
    ])
    expect(BOSSES['boss.charMother'].plates).toBe(3)
  })
})

describe('그을음나방', () => {
  /** 싸움을 열지 않고 빈 땅에 떼 하나를 둔다 */
  const swarm = (heat: number, away = 4) => {
    const made = enter()
    const { run, goTo, state } = made
    const at = { x: entrance.x + 4, z: entrance.z - 8 }
    run(1, [goTo(at.x, at.z), debug({ op: 'heat', value: heat })])
    run(1, [debug({ op: 'spawn', enemy: 'enemy.sootMoths', x: at.x + away, z: at.z })])
    const slot = state.enemies.items.find(({ alive, id }) => alive && id === 'enemy.sootMoths')
    if (!slot) throw new Error('떼가 깨지 않았다')
    return { ...made, at, slot }
  }

  test('떼 하나는 여덟 마리이고 한 칸만 쓴다', () => {
    const { sim, slot } = swarm(0, 12)
    expect(sim.view.moths.filter(({ alive }) => alive)).toHaveLength(8)
    expect(slot).toMatchObject({ health: 8, token: null, isTarget: false })
  })

  test('닿으면 한 마리에 3을 잃고 흩어진다. 죽인 것이 아니다', () => {
    const { sim, run, slot, problems } = swarm(900)
    const events = run(240)
    const touched = of(events, 'mothTouched')
    expect(touched).toHaveLength(8)
    expect(of(events, 'mothKilled')).toHaveLength(0)
    // 시간 감쇠를 뺀 것보다 적어도 24가 더 줄었다
    expect(sim.view.player.heat).toBeLessThanOrEqual(900 - 8 * 30)
    expect(slot.alive).toBe(false)
    expect(sim.view.run?.xp).toBe(0)
    expect(problems).toEqual([])
  })

  test('열색이 뜨거울수록 멀리서 끌린다', () => {
    const drawn = (heat: number, away: number) => {
      const { run, slot, state } = swarm(heat, away)
      run(10, [], () => {
        state.player.heat = heat
      })
      return slot.aware
    }
    expect([drawn(0, 5), drawn(0, 8)]).toEqual([true, false])
    expect([drawn(300, 9), drawn(300, 12)]).toEqual([true, false])
    expect([drawn(600, 13), drawn(600, 16)]).toEqual([true, false])
    expect([drawn(900, 17), drawn(900, 20)]).toEqual([true, false])
  })

  test('약공격으로 쓸면 한 마리에 2를 얻고, 떼가 끝날 때 죽인 만큼 보상한다', () => {
    const { sim, run, at, problems } = swarm(0, 2)
    const aim = aimAt({ x: at.x + 2, z: at.z })
    const events = run(120, [aim, { type: 'light', down: true }])
    const killed = of(events, 'mothKilled')
    const touched = of(events, 'mothTouched')
    expect(killed.length).toBeGreaterThan(2)
    expect(killed.length + touched.length).toBe(8)
    expect(killed.every(({ source }) => source === 'light')).toBe(true)
    expect(sim.view.run?.xp).toBe(killed.length)
    expect(problems).toEqual([])
  })

  test('구르기는 접촉을 지나치지만 완벽 회피가 되지 않는다', () => {
    const { run, slot, state } = swarm(900, 1)
    const events = run(12, [{ type: 'roll' }], () => {
      slot.x = state.player.x
      slot.z = state.player.z
    })
    expect(of(events, 'mothTouched')).toHaveLength(0)
    expect(of(events, 'perfectDodge')).toHaveLength(0)
  })

  test('땔감 떼는 쓸어도 경험치도 쇳조각도 주지 않는다', () => {
    const { run, start, calm, state } = enter()
    start()
    run(640, [], calm)
    const slot = state.enemies.items.find(({ alive, id }) => alive && id === 'enemy.sootMoths')
    if (!slot) throw new Error('땔감 떼가 없다')
    const { xp, scrap } = state.run ?? { xp: -1, scrap: -1 }
    const killed = of(
      run(240, [{ type: 'light', down: true }], () => {
        calm()
        const { x, z, facing } = state.player
        for (const moth of state.moths?.items ?? []) {
          if (!moth.alive) continue
          moth.x = x + 1.6 * Math.cos(facing)
          moth.z = z + 1.6 * Math.sin(facing)
        }
      }),
      'mothKilled',
    )
    expect(killed.length).toBeGreaterThan(0)
    expect(state.run).toMatchObject({ xp, scrap })
  })
})

describe('축소 표본', () => {
  const runs = [
    { hand: 'standard', head: 'head.broad', plan: 'long' },
    { hand: 'casual', head: 'head.pick', plan: 'often' },
    { hand: 'beginner', head: 'head.twin', plan: 'long' },
  ] as const
  test.each(runs)('$hand · $head · $plan: 끝나고 불변식과 재생이 맞다', (each) => {
    const result = runYard({ world, seed: 1, ...each })
    expect(result.problems).toEqual([])
    expect(result.won || result.counts.playerDied === 1).toBe(true)
    if (each.hand === 'standard') expect(result.won).toBe(true)
    const again = playReplay(JSON.parse(JSON.stringify(result.replay)), world)
    expect(again.finalHash).toBe(result.finalHash)
    expect(again.intervalHashes).toEqual(result.intervalHashes)
  })
})
