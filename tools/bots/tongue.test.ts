// 종의 혀의 규칙(02의 10.4절)과 엔딩의 sim(01의 15.2절). 봇은 한 판만 돈다. 더 돌리려면 `node tools/bots/tongue.ts`를 쓴다.
import { describe, expect, test } from 'vitest'
import { enemyDamage } from '../../src/data/balance.ts'
import { BELL_TONGUE, ENDING_TICKS } from '../../src/data/bellTongue.ts'
import { STATUS_IDS } from '../../src/shared/ids.ts'
import { angleDelta, distance } from '../../src/shared/math.ts'
import { STAGE_IDS } from '../../src/shared/stages.ts'
import type { Command, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { withEnding } from '../../src/sim/save/ending.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { SimState } from '../../src/sim/state.ts'
import { runTongue, tongueSave } from './tongueRun.ts'
import { createTongueWorld, TONGUE_YARD } from './tongueWorld.ts'

const world = createTongueWorld()
const { center, entrance, plates, bell } = TONGUE_YARD
const debug = (command: object) => ({ type: 'debug', ...command }) as Command
const of = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type)
/** 띠에도 종판에도 닿지 않는, 전장의 남동쪽 */
const ASIDE = { x: center.x + 34, z: center.z + 6 }

function enter(save: SaveData = tongueSave(1)) {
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
  const goTo = ({ x, z }: Vec2) => debug({ op: 'teleport', x, z })
  const heal = () => {
    now.player.health = now.player.healthMax
  }
  const start = (at: Vec2 = ASIDE) => {
    run(2, [goTo(entrance)])
    return run(1, [goTo(at)])
  }
  const body = () => {
    const found = now.enemies.items.find(({ alive, id }) => alive && id === 'boss.bellTongue')
    if (!found) throw new Error('종의 혀가 없다')
    return found
  }
  const tongue = () => {
    if (!now.boss?.tongue) throw new Error('종의 혀의 상태가 없다')
    return now.boss.tongue
  }
  const foes = () => now.enemies.items.filter(({ alive, id }) => alive && id !== 'boss.bellTongue')
  /** 1막을 끝낸다 */
  const toBell = (at?: Vec2) => {
    start(at)
    return run(1, [debug({ op: 'kill' })])
  }
  return { sim, state: now, run, start, body, tongue, foes, heal, goTo, toBell, problems }
}

describe('1막의 진자', () => {
  test('레벨 11에 생명 408W로 열리고, 예고 72틱 뒤 60틱에 쓸고 150틱 멎었다가 되돌아온다', () => {
    const { sim, run, start, body, heal, problems } = enter()
    expect(of(start(), 'bossFightStarted')).toMatchObject([{ boss: 'boss.bellTongue', level: 11 }])
    // 03의 11절
    expect(Math.round(body().healthMax)).toBe(9139)
    expect(sim.view.boss).toMatchObject({ phase: 0, plates: 3, bellHeat01: 0 })
    expect(sim.view.boss?.tongue).toMatchObject({ stage: 'still', out: 0, hidden: false })
    const events = run(900, [], heal)
    const shown = of(events, 'telegraphStarted')
    const swung = of(events, 'pendulumSwung')
    const ended = of(events, 'attackStruck')
    expect(shown.slice(0, 2).map(({ attack }) => attack)).toEqual([
      'attack.pendulum',
      'attack.pendulumReturn',
    ])
    expect(swung.slice(0, 2).map(({ back }) => back)).toEqual([false, true])
    // 예고는 놓은 다음 틱부터 찬다
    expect(swung[0].tick - shown[0].tick).toBe(72)
    expect(ended[0].tick - swung[0].tick).toBe(60)
    expect(shown[1].tick - ended[0].tick).toBe(BELL_TONGUE.stopTicks)
    expect(swung[1].tick - shown[1].tick).toBe(60)
    expect(problems).toEqual([])
  })

  test('띠 안에 서 있으면 추가 지날 때 한 번 2.5D로 맞고, 비켜 서면 맞지 않는다', () => {
    const { state, run, start, tongue, heal, goTo, problems } = enter()
    start()
    const raw: number[] = []
    for (let i = 0; i < 200 && tongue().stage !== 'windup'; i++) run(1)
    const { hang, lane } = tongue()
    const on = { x: hang.x + 20 * Math.cos(lane), z: hang.z + 20 * Math.sin(lane) }
    for (const { alive, damage } of state.hazards.items) if (alive) raw.push(damage)
    expect(raw).toHaveLength(1)
    expect(raw[0]).toBeCloseTo(2.5 * enemyDamage(11), 9)
    heal()
    const events = run(140, [goTo(on)])
    const [hurt] = of(events, 'playerHurt')
    const [swung] = of(events, 'pendulumSwung')
    expect(of(events, 'playerHurt')).toHaveLength(1)
    expect(hurt.staggered).toBe(true)
    expect(hurt.tick - swung.tick).toBeGreaterThan(25)
    expect(hurt.tick - swung.tick).toBeLessThan(45)
    expect(of(events, 'attackStruck')).toMatchObject([{ hit: true }])
    heal()
    expect(of(run(600, [goTo(ASIDE)]), 'playerHurt')).toEqual([])
    expect(problems).toEqual([])
  })

  test('생명이 절반이면 다른 두 방향을 잇되 둘째 예고는 첫 진자가 멎은 뒤다', () => {
    const { run, start, body, heal, problems } = enter()
    start()
    body().health = body().healthMax * 0.45
    const events = run(540, [], heal)
    const [first, second, third] = of(events, 'telegraphStarted')
    const [ended] = of(events, 'attackStruck')
    expect([first.attack, second.attack, third.attack]).toEqual([
      ...(['attack.pendulum', 'attack.pendulum', 'attack.pendulumReturn'] as const),
    ])
    expect(Math.abs(angleDelta(first.facing, second.facing))).toBeGreaterThan(0.4)
    expect(second.tick).toBeGreaterThan(ended.tick)
    expect(problems).toEqual([])
  })

  test('멎은 추 곁에 있으면 90틱째에 한 번 찍는다', () => {
    const { run, start, tongue, body, heal, goTo, problems } = enter()
    start()
    const events: SimEvent[] = []
    for (let i = 0; i < 400 && !(tongue().stage === 'still' && tongue().out > 0); i++) {
      events.push(...run(1, [], heal))
    }
    const stopped = of(events, 'attackStruck')[0].tick
    const { x, z } = body()
    const after = run(140, [goTo({ x: x + 2.5, z })], heal)
    const slams = of(after, 'attackStruck')
    expect(slams).toMatchObject([{ attack: 'attack.tongueSlam', hit: true }])
    expect(slams[0].tick - stopped).toBe(90)
    expect(problems).toEqual([])
  })

  test('외피판이 다 깨지면 그 자리에 누웠다가 되돌아가고, 처형되지 않는다', () => {
    const { run, start, tongue, body, heal, goTo, problems } = enter()
    start()
    for (let i = 0; i < 400 && !(tongue().stage === 'still' && tongue().out > 0); i++) run(1)
    const { x, z } = body()
    body().health = 100
    const events = run(40, [
      ...[goTo({ x: x + 2, z }), debug({ op: 'heat', value: 1_000 })],
      { type: 'use' },
    ])
    expect(of(events, 'bossGroggy').length + of(events, 'bossPhase').length).toBeGreaterThan(0)
    expect(of(events, 'enemyDied')).toEqual([])
    run(400, [], heal)
    expect(problems).toEqual([])
  })
})

describe('1막의 마지막 일격', () => {
  type It = ReturnType<typeof enter>
  /** 플레이어의 주먹이 아니라 뒤따르거나 남아서 때리는 것들. 단계마다 하나 이상이다 */
  const ways: Record<string, (it: It) => void> = {
    '끓는 솥귀의 헛김(12단계)': ({ state: { player, run } }) => {
      if (run) run.rattles = [...run.rattles, 'rattle.boilingLug' as const].sort()
      player.wornRattles = ['rattle.boilingLug']
      player.heat = 1_000
      player.boil = { state: 'running', left01: 0.1 }
      player.boilLeft = 1
    },
    '불붙음(11단계)': ({ body }) => {
      const burning = body().statuses[STATUS_IDS.indexOf('status.burning')]
      burning.left = 61
      burning.power = 50
    },
    '장판(11단계)': ({ state, body }) => {
      const field = state.fields.items[state.fields.acquire()]
      const { x, z } = body()
      Object.assign(field, { kind: 'fireFurrow', owner: 'player', x, z, facing: 0 })
      Object.assign(field, { shape: { kind: 'circle', radius: 3 }, startedAt: state.tick - 1 })
      Object.assign(field, { left: 100, total: 100, damage: 50, everyTicks: 1 })
    },
    '쌍메아리의 되울림(8단계)': ({ state }) => {
      if (!state.boss) throw new Error('터가 비었다')
      state.player.echoes = [{ left: 1, facing: 0, targets: [{ ...state.boss.target }] }]
    },
    '숯불 두루마기(8단계)': ({ state }) => {
      state.run?.growth.effects.push({
        ...{ id: 'boon.emberCloak', left: 271, total: 300, stacks: 1, amount: 0 },
      })
    },
    '13단계가 지난 뒤에 다한 생명': ({ body }) => {
      body().health = 0
    },
  }
  test.each(Object.keys(ways))('%s에 다해도 죽지 않고 2막이 열린다', (name) => {
    const it = enter()
    it.start()
    it.body().health = 1
    const { x, z } = it.body()
    it.run(1, [it.goTo({ x: x + 2.5, z: z + 1 })])
    expect(it.sim.view.boss?.phase).toBe(0)
    ways[name](it)
    const events = it.run(4, [], it.heal)
    expect(of(events, 'bossPhase')).toMatchObject([{ phase: 1 }])
    expect(of(events, 'enemyDied')).toEqual([])
    const later = it.run(1_000, [], it.heal)
    expect(of(later, 'pendulumSwung').length).toBeGreaterThan(0)
    expect(of(later, 'bellWaveCalled').length).toBeGreaterThan(0)
    expect(it.problems).toEqual([])
  })
})

describe('2막의 종판', () => {
  test('생명이 다하면 죽지 않고 종 안으로 물러나고, 종판 하나가 20까지 저절로 달궈진다', () => {
    const { sim, state, run, body, toBell, tongue, problems } = enter()
    const events = toBell()
    expect(of(events, 'bossPhase')).toMatchObject([{ phase: 1 }])
    for (const type of ['enemyDied', 'bossSlain', 'wedgeTaken'] as const) {
      expect(of(events, type)).toEqual([])
    }
    expect(body().isTarget).toBe(false)
    run(320)
    // 때릴 것이 곁에 없어도 싸우는 중이라 짐을 고칠 수 없다
    expect(state.safe).toBe(false)
    expect(tongue().out).toBe(0)
    expect([...tongue().plates].sort((a, b) => b - a)).toEqual([200, 0, 0, 0, 0, 0])
    expect(sim.view.boss?.bellHeat01).toBeCloseTo(200 / 6_000, 9)
    expect(sim.view.world.facilities?.bellPlates).toHaveLength(6)
    expect(state.land?.beaten).toHaveLength(3)
    expect(problems).toEqual([])
  })

  test('쐐기 셋을 다 박기 전에는 서지 않는다', () => {
    const save = tongueSave(1)
    const { sim, start } = enter({
      ...save,
      foremen: { beaten: ['boss.cauldronKeeper', 'boss.charMother'], wedgesDriven: 2 },
    })
    expect(of(start(), 'bossFightStarted')).toEqual([])
    expect(sim.view.boss).toBeNull()
  })

  test('싸움이 열리기 전에는 쓰러뜨릴 수 없다', () => {
    const { run, body, goTo, problems } = enter()
    run(2, [goTo({ x: entrance.x, z: entrance.z + 4 })])
    expect(of(run(5, [debug({ op: 'kill' })]), 'enemyDied')).toEqual([])
    expect(body().health01).toBe(1)
    expect(problems).toEqual([])
  })

  test('두드린 만큼 오르고, 다 차면 굳는다', () => {
    const it = enter()
    it.toBell()
    const [, , , at] = plates
    it.tongue().waveAt = 99_999
    it.tongue().swingAt = 99_999
    const down: Command[] = [
      it.goTo({ x: at.x, z: at.z + 1.2 }),
      { type: 'aim', x: Math.round(at.x * 16), z: Math.round((at.z - 1) * 16) },
      { type: 'light', down: true },
    ]
    const events = it.run(900, down)
    const struck = of(events, 'bellPlateStruck')
    expect(struck.length).toBeGreaterThan(3)
    expect(new Set(struck.map(({ index }) => index))).toEqual(new Set([3]))
    expect(struck[1].heat - struck[0].heat).toBeGreaterThanOrEqual(40)
    expect(of(events, 'bellPlateFilled')).toMatchObject([{ index: 3, left: 5 }])
    expect(it.tongue().plates[3]).toBe(1_000)
    expect(it.problems).toEqual([])
  })

  test('파도는 900틱마다 여섯이고 열여덟을 넘지 않는다. 닿은 적은 한 번 −10이고 다 찬 종판은 식지 않는다', () => {
    const { run, toBell, tongue, foes, heal, problems } = enter()
    toBell()
    tongue().plates = [1_000, 600, 0, 0, 0, 0]
    tongue().hint = null
    const events: SimEvent[] = []
    let most = 0
    for (let i = 0; i < 4_000; i++) {
      events.push(...run(1, [], heal))
      most = Math.max(most, foes().filter(({ id }) => id !== 'enemy.sootMoths').length)
    }
    const waves = of(events, 'bellWaveCalled')
    expect(waves.map(({ count }) => count)).toEqual([6, 6, 6, 0, 0])
    expect(waves.map(({ moths }) => moths)).toEqual([false, true, false, true, false])
    expect(waves[1].tick - waves[0].tick).toBe(900)
    expect(most).toBe(18)
    const cooled = of(events, 'bellPlateCooled')
    expect(cooled.length).toBeGreaterThan(5)
    expect(cooled.every(({ index }) => index !== 0)).toBe(true)
    const walkers = cooled
      .filter(({ by }) => by !== null)
      .map(({ by }) => `${by?.index}:${by?.gen}`)
    expect(new Set(walkers).size).toBe(walkers.length)
    expect(cooled[0]).toMatchObject({ index: 1, heat: 500 })
    expect(tongue().plates[0]).toBe(1_000)
    expect(problems).toEqual([])
  })

  test('쓰러지면 2막부터, 걸어 나가거나 이어 하면 1막부터다', () => {
    const { sim, run, toBell, start, tongue, goTo, problems } = enter()
    toBell()
    tongue().plates = [900, 900, 0, 0, 0, 0]
    run(1, [debug({ op: 'health', value: 0 })])
    run(2, [{ type: 'revive' }])
    expect(distance(sim.view.player, entrance)).toBeLessThan(4)
    expect(of(start(), 'bossPhase')).toMatchObject([{ phase: 1 }])
    expect(sim.view.boss?.phase).toBe(1)
    expect(Math.max(...tongue().plates)).toBeLessThan(200)
    const again = enter(sim.exportSave())
    again.start()
    expect(again.sim.view.boss?.phase).toBe(0)
    run(1, [goTo({ x: center.x, z: center.z + 60 })])
    expect(sim.view.boss).toBeNull()
    start()
    expect(sim.view.boss?.phase).toBe(0)
    expect(problems).toEqual([])
  })

  test.each([
    ['걸어서', false],
    ['되살아난 틱에 한 번에', true],
  ])('2막에서 쓰러진 뒤 %s 떠났다 오면 1막부터다', (_, atOnce) => {
    const { sim, state, run, toBell, start, goTo, problems } = enter()
    toBell()
    run(1, [debug({ op: 'health', value: 0 })])
    const far = goTo({ x: center.x - 60, z: center.z + 85 })
    if (atOnce) run(2, [{ type: 'revive' }, far])
    else {
      run(2, [{ type: 'revive' }])
      expect(state.run?.tongueAct).toBe(true)
      run(2, [far])
    }
    expect(state.run?.tongueAct).toBeUndefined()
    start()
    expect(sim.view.boss).toMatchObject({ phase: 0, health01: 1 })
    expect(problems).toEqual([])
  })

  test('싸움이 열리기 직전에 한 번 저장하고, 거듭 쓰러진 수와 상처가 그 저장에 이어진다', () => {
    const { sim, run, start, goTo, problems } = enter()
    const at: number[] = []
    for (let i = 0; i < 4; i++) {
      const events = start()
      expect(of(events, 'saveRequested')).toMatchObject([{ reason: 'bossFight' }])
      expect(events.findIndex(({ type }) => type === 'saveRequested')).toBeLessThan(
        events.findIndex(({ type }) => type === 'bossFightStarted'),
      )
      at.push(sim.view.boss?.health01 ?? 0)
      expect(of(run(30), 'saveRequested')).toEqual([])
      run(1, [debug({ op: 'health', value: 0 })])
      run(2, [{ type: 'revive' }])
    }
    expect(at.map((each) => Number(each.toFixed(6)))).toEqual([1, 1, 0.9, 0.8])
    const again = enter(sim.exportSave())
    again.start()
    expect(again.sim.view.boss?.health01).toBeCloseTo(0.7, 6)
    run(1, [goTo(entrance)])
    expect(problems).toEqual([])
  })
})

describe('엔딩', () => {
  /** 종을 백열로 만든다. 그 틱에 시간이 멈춘다 */
  function toEnding(save?: SaveData) {
    const it = enter(save)
    it.toBell()
    // 파도가 들어와 있는 채로 멈춘다
    it.run(400, [], it.heal)
    const events = it.run(1, [
      debug({ op: 'heat', value: 800 }),
      debug({ op: 'bell', heat: 1_000 }),
    ])
    return { ...it, events }
  }

  test('정해진 순서의 입력만 듣고, 기다리는 동안 아무도 움직이지 않는다', () => {
    const { sim, state, run, foes, events, problems } = toEnding()
    expect(of(events, 'endingStep')).toMatchObject([{ step: 'quench', bells: 1, ...bell }])
    expect(foes().length).toBeGreaterThan(0)
    const { x, z } = foes()[0]
    const waits = run(600, [
      { type: 'endingInput', step: 'strike' },
      { type: 'move', dir: 1 },
      { type: 'revive' },
      { type: 'light', down: true },
    ])
    expect(waits).toEqual([])
    expect(sim.view.ending).toMatchObject({ step: 'quench', step01: 0, bells: 1, best: 1 })
    expect(foes()[0]).toMatchObject({ x, z })
    const quenching = run(ENDING_TICKS.quenching, [{ type: 'endingInput', step: 'quench' }])
    expect(of(quenching, 'endingStep').map(({ step }) => step)).toEqual(['quenching', 'strike'])
    expect(state.player.heat).toBe(0)
    run(300)
    const struck = run(ENDING_TICKS.striking + ENDING_TICKS.cracking, [
      { type: 'endingInput', step: 'strike' },
    ])
    expect(of(struck, 'endingStep').map(({ step }) => step)).toEqual([
      ...(['striking', 'cracking', 'done'] as const),
    ])
    expect([...waits, ...quenching, ...struck].some(({ type }) => type === 'saveRequested')).toBe(
      false,
    )
    expect(sim.exportSave()).toMatchObject({
      ending: { seen: true, bestBells: 1 },
      foremen: { wedgesDriven: 3 },
    })
    expect(problems).toEqual([])
  })

  test('열기는 한 틱에 튀지 않고 천천히 빠진다', () => {
    const { state, run } = toEnding()
    const heats: number[] = []
    run(ENDING_TICKS.quenching, [{ type: 'endingInput', step: 'quench' }], () => {
      heats.push(state.player.heat)
    })
    for (let i = 1; i < heats.length; i++) {
      expect(heats[i - 1] - heats[i]).toBeGreaterThanOrEqual(0)
      expect(heats[i - 1] - heats[i]).toBeLessThan(10)
    }
  })

  test('저장에는 본 것과 최고 등급, 깬 스테이지만 더 적힌다. 버전은 1이고 옛 저장도 그대로 읽힌다', () => {
    const before = { ...tongueSave(1), otherFalls: { 'boss.bellTongue': 2 } } as SaveData
    const after = withEnding(before, 4)
    // 칸에 남은 저장은 싸움 직전이라 마지막 스테이지를 깬 것도 여기서 적는다
    expect(after).toEqual({
      ...before,
      ending: { seen: true, bestBells: 4 },
      stage: { ...before.stage, cleared: [...STAGE_IDS] },
    })
    expect(after.version).toBe(1)
    expect(withEnding(after, 2).ending).toEqual({ seen: true, bestBells: 4 })
    const read = decodeSave(encodeSave(after).text)
    expect(read).toMatchObject({
      save: { ending: { seen: true, bestBells: 4 }, otherFalls: { 'boss.bellTongue': 2 } },
    })
  })
})

test('능숙한 손으로 한 판을 끝까지 하고, 기록을 재생하면 해시가 같다', {
  timeout: 60_000,
}, () => {
  const run = runTongue({ world, seed: 1, hand: 'standard', head: 'head.pick', plan: 'long' })
  expect(run.problems).toEqual([])
  expect(run.won).toBe(true)
  const again = playReplay(run.replay, world)
  expect(again.intervalHashes).toEqual(run.intervalHashes)
  expect(again.finalHash).toBe(run.finalHash)
})
