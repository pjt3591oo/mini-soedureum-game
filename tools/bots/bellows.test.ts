// 큰풀무와 모루, 식히는 자리, 제단 스킬 둘의 규칙(01의 5.4절, 02의 4.4·10.3·11절), 그리고 `verify`의 축소 표본.
// 승률과 시간의 분포는 `node tools/bots/bellows.ts`가 잰다.
import { describe, expect, test } from 'vitest'
import { enemyDamage } from '../../src/data/balance.ts'
import { GREAT_BELLOWS } from '../../src/data/greatBellows.ts'
import type { WorldLayout } from '../../src/data/world/worldDef.ts'
import { AIM_STEPS_PER_METER } from '../../src/shared/constants.ts'
import type { SkillId } from '../../src/shared/ids.ts'
import { distance, toRadians } from '../../src/shared/math.ts'
import type { Command, SimEvent, Vec2 } from '../../src/shared/types.ts'
import { statusLeft } from '../../src/sim/combat/status.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { SimState } from '../../src/sim/state.ts'
import { runBellows } from './bellowsRun.ts'
import { BELLOWS_YARD, createBellowsWorld } from './bellowsWorld.ts'
import { stageSave } from './stageSave.ts'
import { openStage } from './storyRun.ts'
import { yardSave } from './yardRun.ts'

const plain = createBellowsWorld()
const { center, entrance, anvils } = BELLOWS_YARD
const aimAt = ({ x, z }: Vec2): Command => ({
  type: 'aim',
  x: Math.round(x * AIM_STEPS_PER_METER),
  z: Math.round(z * AIM_STEPS_PER_METER),
})
const debug = (command: object) => ({ type: 'debug', ...command }) as Command
const heat = (value: number) => debug({ op: 'heat', value })
const of = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type)

const withSkills = (...slots: SkillId[]): SaveData => ({
  ...yardSave(1, 'head.pick', 4),
  skills: { owned: slots, slots: [slots[0] ?? null, slots[1] ?? null, slots[2] ?? null] },
})

function enter(save: SaveData = yardSave(1, 'head.pick', 4), world = plain) {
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
  /** 터의 가운데에서 잰 자리로 옮긴다 */
  const goTo = (x: number, z: number) => debug({ op: 'teleport', x: center.x + x, z: center.z + z })
  const start = () => run(1, [goTo(-11, 13)])
  const calm = () => {
    now.player.health = now.player.healthMax
  }
  const body = () => {
    const found = now.enemies.items.find(({ alive, id }) => alive && id === 'boss.greatBellows')
    if (!found) throw new Error('큰풀무가 없다')
    return found
  }
  /** `stage`의 첫 틱까지 돌린다 */
  const until = (stage: 'blow' | 'still') => {
    for (let i = 0; i < 1_000 && sim.view.boss?.bellows?.stage !== stage; i++) run(1, [], calm)
    expect(sim.view.boss?.bellows?.stage).toBe(stage)
  }
  const spawn = (x: number, z: number, id = 'enemy.shambler', passive = true) => {
    run(1, [debug({ op: 'spawn', enemy: id, x: center.x + x, z: center.z + z, passive })])
    const found = now.enemies.items.findLast(({ alive, id: each }) => alive && each === id)
    if (!found) throw new Error('적을 세우지 못했다')
    return found
  }
  return { sim, state: now, run, start, goTo, calm, body, until, spawn, problems }
}

describe('바람과 멎음의 순환', () => {
  test('레벨 5로 열리고, 첫 바람은 180틱, 바람 480틱과 멎음 240틱이 되풀이된다', () => {
    const { sim, run, start, calm, body, problems } = enter()
    const [began] = of(start(), 'bossFightStarted')
    expect(began).toMatchObject({ boss: 'boss.greatBellows', level: 5 })
    // 03의 11절
    expect(Math.round(body().healthMax)).toBe(3567)
    expect(sim.view.boss).toMatchObject({ phase: 0, plates: 3, bellows: { stage: 'lead' } })
    const events = run(1_800, [], calm)
    const at = (type: 'coldBlastStarted' | 'coldBlastEnded') =>
      of(events, type).map(({ tick }) => tick - began.tick)
    const [first] = at('coldBlastStarted')
    expect(Math.abs(first - 180)).toBeLessThanOrEqual(1)
    expect(at('coldBlastStarted')).toEqual([first, first + 720, first + 1_440])
    expect(at('coldBlastEnded')).toEqual([first + 480, first + 1_200])
    const struck = of(events, 'attackStruck').map(({ attack, tick }) => [
      attack,
      tick - began.tick - first,
    ])
    expect(struck.slice(0, 2)).toEqual([
      ['attack.gust', 479],
      ['attack.bellowsPress', 660],
    ])
    expect(problems).toEqual([])
  })

  test('주둥이는 1막에 초당 20도, 2막에 28도로 좇고 옆까지만 돈다', () => {
    for (const [share, degrees] of [
      [1, 20],
      [0.4, 28],
    ] as const) {
      const { state, run, start, goTo, body, until, calm } = enter()
      start()
      body().health = share * body().healthMax
      until('blow')
      const before = state.boss?.bellows?.facing ?? 0
      run(1, [goTo(18, -14)], calm)
      run(29, [], calm)
      const turned = Math.abs((state.boss?.bellows?.facing ?? 0) - before)
      expect(turned).toBeCloseTo(toRadians(degrees / 2), 1)
      run(400, [], calm)
      const off = Math.abs((state.boss?.bellows?.facing ?? 0) - body().facing)
      expect(off).toBeLessThanOrEqual(toRadians(GREAT_BELLOWS.swingDegrees) + 1e-9)
    }
  })

  test('바람이 부는 동안 몸통은 막히고 담글 수 없고, 멎으면 드러난다', () => {
    const { sim, run, start, goTo, body, until, calm, problems } = enter()
    start()
    until('blow')
    expect(sim.view.boss?.bellows?.covered).toBe(true)
    run(1, [goTo(-2.6, -16), aimAt(body())], calm)
    const blocked = run(60, [{ type: 'light', down: true }], calm)
    expect(of(blocked, 'hitBlocked').length).toBeGreaterThan(0)
    expect(body().health).toBe(body().healthMax)
    run(30, [{ type: 'light', down: false }], calm)
    expect(of(run(5, [heat(800), { type: 'use' }], calm), 'quenchStarted')).toHaveLength(0)
    until('still')
    expect(sim.view.boss?.bellows?.covered).toBe(false)
    const events = run(60, [heat(800), aimAt(body()), { type: 'use' }], calm)
    expect(of(events, 'quenched')).toMatchObject([{ platesBroken: 3 }])
    expect(of(events, 'bossGroggy')).toHaveLength(1)
    // 그로기 300틱 동안 순환이 선다. 그 뒤 다시 덮이고 바람으로 돌아간다
    const after = run(500, [], calm)
    const [back] = of(after, 'bossPlatesRestored')
    const [wind] = of(after, 'coldBlastStarted')
    expect(wind.tick - back.tick).toBeGreaterThan(100)
    expect(wind.tick - back.tick).toBeLessThanOrEqual(GREAT_BELLOWS.againTicks)
    expect(problems).toEqual([])
  })

  test('2막은 바람 두 번에 한 번 비틀쇠 셋을 부르고 여섯을 넘지 않는다. 보상은 없고 꺾으면 사라진다', () => {
    const { state, run, start, body, until, calm, problems } = enter()
    start()
    body().health = 0.45 * body().healthMax
    until('blow')
    const shamblers = () =>
      state.enemies.items.filter(({ alive, id }) => alive && id === 'enemy.shambler')
    expect(shamblers()).toHaveLength(3)
    for (const each of shamblers()) {
      expect(distance(each, entrance)).toBeLessThan(6)
    }
    const xp = state.run?.xp
    shamblers()[0].health = 0
    const died = run(2, [], calm)
    expect(of(died, 'enemyDied')).toHaveLength(1)
    expect(state.run?.xp).toBe(xp)
    expect(of(died, 'scrapGained')).toHaveLength(0)
    // 바람은 720틱마다다. 둘째 바람에는 오지 않고, 셋째에 셋, 다섯째에는 여섯까지만 온다
    run(1_000, [], calm)
    expect(shamblers()).toHaveLength(2)
    run(720, [], calm)
    expect(shamblers()).toHaveLength(5)
    run(1_440, [], calm)
    expect(shamblers()).toHaveLength(6)
    expect(body()).toMatchObject({ x: center.x, z: center.z - 16 })
    body().health = 0
    expect(of(run(2, [], calm), 'wedgeTaken')).toHaveLength(1)
    expect(shamblers()).toHaveLength(0)
    expect(state.boss).toBeNull()
    expect(problems).toEqual([])
  })

  test('터를 벗어나면 순환과 모루까지 처음으로 돌아간다', () => {
    const { state, sim, run, start, goTo, body, until, calm } = enter()
    start()
    body().health = 0.45 * body().healthMax
    until('blow')
    expect(of(run(2, [goTo(-24, 26)], calm), 'bossReset')).toHaveLength(1)
    expect(state.enemies.items.filter(({ alive }) => alive).length).toBeLessThanOrEqual(1)
    start()
    expect(sim.view.boss).toMatchObject({ health01: 1, plates: 3, bellows: { stage: 'lead' } })
  })
})

describe('모루와 바람 그늘', () => {
  test('어귀에서 가장 가까운 모루가 붉게 시작한다', () => {
    const { sim, start } = enter()
    start()
    expect(sim.view.world.facilities?.anvils).toEqual([2, 0, 0])
  })

  test('모루를 때리면 적을 때린 만큼 열기를 얻고, 담글 수는 없다', () => {
    const { sim, run, start, goTo, calm, problems } = enter()
    start()
    run(1, [goTo(0, 3.6), aimAt(anvils[2])], calm)
    const events = run(60, [{ type: 'light', down: true }], calm)
    const struck = of(events, 'anvilStruck')
    expect(struck.length).toBeGreaterThanOrEqual(2)
    expect(struck[0]).toMatchObject({ index: 2, heavy: false })
    expect(sim.view.player.heat).toBeGreaterThan(0)
    expect(sim.view.world.facilities?.anvils?.[2]).toBeGreaterThan(0)
    run(30, [{ type: 'light', down: false }], calm)
    expect(of(run(5, [heat(800), { type: 'use' }], calm), 'quenchStarted')).toHaveLength(0)
    expect(problems).toEqual([])
  })

  test('그늘에서는 식지 않고, 벗어나면 초당 18이 식으며 열기를 얻지 못한다', () => {
    const { sim, state, run, start, goTo, until, calm, problems } = enter()
    start()
    run(1, [goTo(0, 4)], calm)
    until('blow')
    run(1, [heat(700)], calm)
    const kept = sim.view.player.heat
    run(30, [], () => {
      calm()
      state.player.hitAt = state.tick
    })
    expect(state.player.drain ?? null).toBeNull()
    expect(sim.view.player.heat).toBe(kept)
    const events = run(1, [goTo(0, 8)], calm)
    expect(of(events, 'coolDrainStarted')).toMatchObject([{ cause: 'coldBlast' }])
    expect(sim.view.player.drain).toBe('coldBlast')
    const from = sim.view.player.heat
    run(60, [], calm)
    expect(from - sim.view.player.heat).toBe(180)
    // 달군 모루 옆이라도 찬바람 안에서는 얻지 못한다
    run(1, [goTo(0, 0.4), aimAt(anvils[2])], calm)
    const before = sim.view.player.heat
    const struck = run(60, [{ type: 'light', down: true }], calm)
    expect(of(struck, 'anvilStruck').length).toBeGreaterThan(0)
    expect(sim.view.player.heat).toBeLessThan(before)
    expect(problems).toEqual([])
  })

  test('바람이 멎기 직전의 돌풍은 그늘의 손도 친다', () => {
    const { run, start, goTo, until, calm } = enter()
    start()
    run(1, [goTo(0, 4)], calm)
    until('blow')
    const events = run(481, [], calm)
    expect(of(events, 'attackStruck')).toMatchObject([{ attack: 'attack.gust', hit: true }])
    expect(of(events, 'playerHurt')).toHaveLength(1)
  })
})

describe('돌풍과 주름 찍기', () => {
  test('돌풍은 1.2D, 주름 찍기는 2.2D이고 찬바람은 다치게 하지 않는다', () => {
    const { state, run, start, calm } = enter()
    start()
    const seen = new Map<string, number>()
    run(1_000, [], () => {
      calm()
      for (const { alive, attack, damage } of state.hazards.items)
        if (alive) seen.set(attack, damage)
    })
    const D = enemyDamage(5)
    expect(seen.get('attack.gust')).toBeCloseTo(1.2 * D, 9)
    expect(seen.get('attack.bellowsPress')).toBeCloseTo(2.2 * D, 9)
    expect(seen.get('attack.coldBlast')).toBe(0)
  })

  test('돌풍에 맞으면 불어온 쪽으로 3 m 밀린다', () => {
    const { state, run, start, goTo, until, calm } = enter()
    start()
    run(1, [goTo(0, 6)], calm)
    until('blow')
    let struck = false
    for (let i = 0; i < 500 && !struck; i++) {
      const before = { x: state.player.x, z: state.player.z }
      struck = of(run(1, [], calm), 'attackStruck').some(({ hit }) => hit)
      if (!struck) continue
      run(40, [], calm)
      const pushed = distance(state.player, before)
      expect(pushed).toBeGreaterThan(2.8)
      expect(pushed).toBeLessThan(3.2)
      expect(state.player.z).toBeGreaterThan(before.z + 2.5)
    }
    expect(struck).toBe(true)
  })

  test('쓰러지면 바람의 순환이 그 자리에 선다', () => {
    const { sim, run, start, until, calm } = enter()
    start()
    until('blow')
    run(100, [], calm)
    run(1, [debug({ op: 'health', value: 0 })])
    const at = sim.view.boss?.bellows?.stage01
    const events = run(900)
    expect(of(events, 'coldBlastEnded')).toEqual([])
    expect(of(events, 'telegraphStarted')).toEqual([])
    expect(sim.view.boss?.bellows).toMatchObject({ stage: 'blow', stage01: at })
  })

  /** 순환마다 돌풍이 왔는가. `dodge`인 순환에는 옆으로 비킨다 */
  const cycles = (count: number, dodge: (index: number) => boolean) => {
    const kit = enter()
    kit.start()
    let gusts = ''
    for (let i = 0; i < count; i++) {
      kit.until('blow')
      kit.run(1, [kit.goTo(0, 6)], kit.calm)
      kit.run(470, [], kit.calm)
      const [from] = kit.state.hazards.items.filter(
        ({ alive, attack }) => alive && attack === 'attack.gust',
      )
      if (from && dodge(i)) {
        const side = from.facing + Math.PI / 2
        kit.run(1, [kit.goTo(5 * Math.cos(side), 6 + 5 * Math.sin(side))], kit.calm)
      }
      const [struck] = of(kit.run(30, [], kit.calm), 'attackStruck')
      gusts += struck ? (struck.hit ? 'H' : '.') : '-'
    }
    expect(kit.problems).toEqual([])
    return gusts
  }

  test('돌풍을 네 번 잇달아 맞으면 스물네 번을 쉬고, 그 뒤에 또 맞으면 다시 쉰다', () => {
    expect(cycles(31, () => false)).toBe(`HHHH${'-'.repeat(24)}H--`)
  }, 30_000)

  test('한 번 비키면 처음부터 센다', () => {
    expect(cycles(9, (index) => index === 3 || index === 4)).toBe('HHH..HHHH')
  })
})

describe('식히는 자리가 겹칠 때', () => {
  const square = (x0: number, z0: number, size: number): Vec2[] => [
    { x: x0, z: z0 },
    { x: x0 + size, z: z0 },
    { x: x0 + size, z: z0 + size },
    { x: x0, z: z0 + size },
  ]
  // 구간은 터의 남쪽 절반을 덮는다. 둑은 그 안의 동남쪽이다
  const zone = square(center.x - 30, center.z + 5, 60)
  const bank: WorldLayout['banks'][number] = {
    ...{ id: 'bank.coldRidge' as const, clearsAt: 0 as const },
    polygon: square(center.x + 4, center.z + 9, 16),
  }
  const cold = createBellowsWorld({ windZones: [zone], banks: [bank] })
  /** 60틱에 식은 열기 */
  const lost = (
    x: number,
    z: number,
    value: number,
    {
      grace = true,
      blow = false,
      floor = 0,
    }: { grace?: boolean; blow?: boolean; floor?: number } = {},
  ) => {
    const kit = enter(yardSave(1, 'head.pick', 4), cold)
    kit.start()
    if (blow) {
      kit.run(1, [kit.goTo(x, z)], kit.calm)
      kit.until('blow')
    }
    kit.run(1, [kit.goTo(x, z), heat(value)], kit.calm)
    if (blow) kit.run(30, [], kit.calm)
    kit.run(1, [heat(value)])
    const now = kit.sim.view.player.heat
    const { state } = kit
    state.player.rules.decayFloor = floor
    kit.run(60, [], () => {
      kit.calm()
      if (grace) state.player.hitAt = state.tick
      else state.player.hitAt = -1_000
    })
    expect(kit.problems).toEqual([])
    return now - kit.sim.view.player.heat
  }

  test('바람 구간은 유예 없이 초당 3이고, 감쇠가 시작되면 더 큰 감쇠 6만 듣는다', () => {
    expect(lost(-8, 12, 600)).toBe(30)
    expect(lost(-8, 12, 600, { grace: false })).toBe(60)
  })

  test('감쇠가 멎는 자리(잔열의 25) 아래로도 식는다', () => {
    expect(lost(-8, 12, 200, { grace: false, floor: 250 })).toBe(30)
    // 구간 밖에서는 멎는다
    expect(lost(0, 0, 200, { grace: false, floor: 250 })).toBe(0)
  })

  test('둑과 겹치면 둑의 20만, 찬바람과 겹치면 찬바람의 18만 듣는다', () => {
    expect(lost(12, 17, 600)).toBe(200)
    expect(lost(-4, 14, 600, { blow: true })).toBe(180)
  })

  test('찬바람과 둑이 겹치면 둑이 이긴다. 더하지 않는다', () => {
    expect(lost(7, 13, 600, { blow: true })).toBe(200)
  })

  test('담금을 들어 올리는 동안은 식지 않고, 흐르는 창은 1,000에 고정된다', () => {
    const { sim, run, start, goTo, spawn, calm, problems } = enter(
      yardSave(1, 'head.pick', 4),
      cold,
    )
    start()
    run(1, [goTo(-8, 12)], calm)
    const target = spawn(-6.4, 12)
    const [done] = of(run(50, [heat(600), aimAt(target), { type: 'use' }], calm), 'quenched')
    expect(done.heat).toBeGreaterThanOrEqual(599)
    spawn(-6, 14)
    run(1, [heat(1_000)], calm)
    expect(sim.view.player.boil.state).toBe('running')
    run(60, [], calm)
    expect(sim.view.player).toMatchObject({ heat: 1_000, drain: 'windZone' })
    expect(problems).toEqual([])
  })

  test('멈춘 창은 바람에 식어 헛김 없이 닫힌다', () => {
    const { sim, run, start, goTo, calm } = enter(yardSave(1, 'head.pick', 4), cold)
    start()
    run(1, [goTo(-11, 13), heat(1_000)], calm)
    const events = run(40, [], calm)
    expect(of(events, 'boilEnded')).toMatchObject([{ reason: 'cooled' }])
    expect(sim.view.player.heat).toBeLessThan(1_000)
    expect(sim.view.player.motion).toBe('idle')
  })
})

describe('불똥 뿌리기', () => {
  const cast = (value: number, away: number) => {
    const kit = enter(withSkills('skill.sparkCast'))
    kit.run(1, [kit.goTo(-11, 13)])
    const target = kit.spawn(-11 + away, 13)
    target.healthMax = 1e6
    target.health = 1e6
    const events = kit.run(60, [heat(value), aimAt(target), { type: 'skill', slot: 0 }], kit.calm)
    return { ...kit, target, events }
  }

  test('16틱째에 다섯이 나가고 재사용은 180틱이다. 한 적은 둘까지만 맞는다', () => {
    const { sim, events, problems } = cast(0, 2)
    const [used] = of(events, 'skillUsed')
    const fired = of(events, 'projectileFired')
    expect(fired).toHaveLength(5)
    expect(fired.map(({ tick }) => tick - used.tick)).toEqual([15, 15, 15, 15, 15])
    expect(of(events, 'hitLanded')).toHaveLength(2)
    expect(of(events, 'projectileEnded')).toHaveLength(5)
    expect(sim.view.player.skills[0].cooldownLeft).toBe(180 - 59)
    expect(of(events, 'fieldStarted')).toHaveLength(0)
    expect(problems).toEqual([])
  })

  test('첫 적에서 멈춰 뒤의 적은 가운데 불똥을 맞지 않고, 10 m에서 끝난다', () => {
    const kit = enter(withSkills('skill.sparkCast'))
    kit.run(1, [kit.goTo(-11, 5)])
    const front = kit.spawn(-9, 5)
    const back = kit.spawn(-5, 5)
    const events = kit.run(60, [aimAt(front), { type: 'skill', slot: 0 }], kit.calm)
    expect(front.health).toBeLessThan(front.healthMax)
    expect(back.health).toBe(back.healthMax)
    const from = { x: center.x - 11, z: center.z + 5 }
    for (const each of of(events, 'projectileEnded')) {
      expect(distance(each, from)).toBeLessThan(10.3)
    }
  })

  test('벽(모루)에서 멈춘다', () => {
    const kit = enter(withSkills('skill.sparkCast'))
    kit.run(1, [kit.goTo(0, 6)])
    const behind = kit.spawn(0, -1)
    const events = kit.run(60, [aimAt(behind), { type: 'skill', slot: 0 }], kit.calm)
    expect(behind.health).toBe(behind.healthMax)
    const nearest = Math.min(
      ...of(events, 'projectileEnded').map((each) => distance(each, anvils[2])),
    )
    expect(nearest).toBeLessThan(0.6)
  })

  test('달군 형은 멈춘 자리마다 1.5 m의 불고랑을 남긴다', () => {
    const kit = enter(withSkills('skill.sparkCast'))
    kit.run(1, [kit.goTo(-11, 13)])
    const target = kit.spawn(-8, 13)
    target.healthMax = 1e6
    target.health = 1e6
    const events = kit.run(
      60,
      [
        heat(800),
        aimAt(target),
        { type: 'heatedReady', on: true } as unknown as Command,
        { type: 'skill', slot: 0 },
      ],
      kit.calm,
    )
    expect(of(events, 'skillUsed')).toMatchObject([{ heated: true }])
    const lanes = kit.state.fields.items.filter(({ alive, kind }) => alive && kind === 'fireFurrow')
    expect(lanes).toHaveLength(5)
    expect(lanes[0].shape).toMatchObject({ kind: 'lane', length: 1.5 })
    expect(kit.problems).toEqual([])
  })
})

describe('모루 서기', () => {
  /** 비틀쇠가 때리는 틱에 맞춰 자세를 취한다 */
  const stand = (before: number, value = 0) => {
    const kit = enter(withSkills('skill.anvilStance'))
    kit.run(1, [kit.goTo(-11, 13)])
    const foe = kit.spawn(-9.6, 13, 'enemy.shambler', false)
    foe.healthMax = 1e6
    foe.health = 1e6
    const swing = () =>
      kit.state.hazards.items.find(
        ({ alive, total, elapsed }) => alive && total - elapsed === before,
      )
    const events: SimEvent[] = []
    for (let i = 0; i < 400 && !swing(); i++) events.push(...kit.run(1, [], kit.calm))
    expect(swing()).toBeDefined()
    const commands: Command[] = [heat(value)]
    commands.push({ type: 'skill', slot: 0 })
    events.push(...kit.run(before + 6, commands, kit.calm))
    return { ...kit, foe, events }
  }

  test('타격 구간에 받으면 다치지 않고 2.0W로 되치며 열기 25를 얻고 자세가 끝난다', () => {
    const { sim, foe, events, problems } = stand(10)
    expect(of(events, 'parried')).toMatchObject([{ heated: false }])
    expect(of(events, 'playerHurt')).toHaveLength(0)
    expect(of(events, 'hitLanded')).toHaveLength(1)
    expect(foe.health).toBeLessThan(foe.healthMax)
    expect(statusLeft(foe, 'status.stagger')).toBeGreaterThan(0)
    expect(sim.view.player).toMatchObject({ heat: 250, motion: 'idle' })
    expect(problems).toEqual([])
  })

  test('자세를 드는 3틱과 거두는 18틱에는 맞는다', () => {
    expect(of(stand(2).events, 'playerHurt')).toHaveLength(1)
    expect(of(stand(32).events, 'playerHurt')).toHaveLength(1)
  })

  test('받는 구간은 24틱이다', () => {
    const caught = Array.from({ length: 34 }, (_, i) => i + 1).filter(
      (before) => of(stand(before).events, 'parried').length > 0,
    )
    expect(caught).toHaveLength(24)
    expect(caught[23] - caught[0]).toBe(23)
  })

  test('달군 형은 받아친 자리에서 5 m의 고리를 터뜨린다', () => {
    const { sim, events, problems } = stand(10, 800)
    expect(of(events, 'parried')).toMatchObject([{ heated: true }])
    expect(of(events, 'skillStruck')).toMatchObject([{ shape: { kind: 'circle', radius: 5 } }])
    expect(of(events, 'hitLanded')).toHaveLength(2)
    // 800 − 100 + 250에서 받을 때까지 유예 없이 식은 몫을 뺀다
    expect(sim.view.player.heat).toBeGreaterThan(935)
    expect(sim.view.player.heat).toBeLessThanOrEqual(950)
    expect(problems).toEqual([])
  })

  test('돌풍도 받아친다. 가린 몸도 되맞지만 보스는 굳지 않는다', () => {
    const { state, run, start, goTo, until, calm, body, problems } = enter(
      withSkills('skill.anvilStance'),
    )
    start()
    run(1, [goTo(0, 4)], calm)
    until('blow')
    run(464, [], calm)
    const events = run(20, [{ type: 'skill', slot: 0 }], calm)
    expect(of(events, 'parried')).toHaveLength(1)
    expect(of(events, 'playerHurt')).toHaveLength(0)
    expect(body().health).toBeLessThan(body().healthMax)
    expect(statusLeft(body(), 'status.stagger')).toBe(0)
    expect(state.boss?.bellows?.stage).toBe('still')
    expect(problems).toEqual([])
  })

  test('찬바람은 받지 못한다', () => {
    const { sim, run, start, goTo, until, calm } = enter(withSkills('skill.anvilStance'))
    start()
    run(1, [goTo(0, 8)], calm)
    until('blow')
    run(1, [heat(700)], calm)
    const events = run(27, [{ type: 'skill', slot: 0 }], calm)
    expect(of(events, 'parried')).toHaveLength(0)
    expect(sim.view.player.heat).toBeLessThan(640)
  })
})

describe('저장과 실제 배치', () => {
  test('꺾은 뒤의 저장을 풀어 이으면 큰풀무가 서지 않고 모루는 달궈지지 않는다', () => {
    const { sim, run, start, body, calm } = enter(
      withSkills('skill.sparkCast', 'skill.anvilStance'),
    )
    start()
    body().health = 0
    run(3, [], calm)
    const { text } = encodeSave(sim.exportSave())
    const read = decodeSave(text)
    if (read.status !== 'ok') throw new Error('저장을 풀지 못했다')
    expect([...read.save.skills.owned].sort()).toEqual(['skill.anvilStance', 'skill.sparkCast'])
    expect(read.save.foremen.beaten).toContain('boss.greatBellows')
    expect(read.save.skills.slots).toEqual(['skill.sparkCast', 'skill.anvilStance', null])
    const again = enter(read.save)
    again.start()
    expect(again.sim.view.boss).toBeNull()
    again.run(1, [again.goTo(0, 3.6), aimAt(anvils[2])])
    const events = again.run(60, [{ type: 'light', down: true }])
    expect(of(events, 'anvilStruck')).toHaveLength(0)
    expect([...(again.sim.view.world.facilities?.anvils ?? [])]).toEqual([0, 0, 0])
  })

  test('스테이지의 터에서도 몸은 북쪽 벽에 남쪽을 보고 서고 모루 셋이 바람을 막는다', () => {
    const { sim, run, body, problems } = enter(
      stageSave('stage.coldRidge', { body: yardSave(1, 'head.pick', 4) }),
      openStage('stage.coldRidge'),
    )
    const go = (x: number, z: number) => debug({ op: 'teleport', x, z })
    run(2, [go(723, 104)])
    expect(sim.view.boss).toMatchObject({ id: 'boss.greatBellows', plates: 3 })
    // 도편수 둘을 꺾고 온 네 번째 스테이지라 9레벨이다
    expect(body()).toMatchObject({ x: 736, z: 74, level: 9 })
    expect(body().facing).toBeCloseTo(Math.PI / 2, 6)
    expect([...(sim.view.world.facilities?.anvils ?? [])]).toEqual([2, 0, 0])
    run(1, [go(736, 94)])
    run(220)
    expect(sim.view.boss?.bellows?.stage).toBe('blow')
    expect(sim.view.player.drain ?? null).toBeNull()
    run(2, [go(736, 98)])
    expect(sim.view.player.drain).toBe('coldBlast')
    expect(problems).toEqual([])
  })
})

describe('봇의 한 판', () => {
  const play = () =>
    runBellows({ world: plain, seed: 1, hand: 'standard', head: 'head.pick', plan: 'long' })

  test('능숙한 손이 불변식을 지키며 이기고, 기록을 다시 돌리면 같다', () => {
    const { won, problems, replay, finalHash, intervalHashes } = play()
    expect(won).toBe(true)
    expect(problems).toEqual([])
    const again = playReplay(JSON.parse(JSON.stringify(replay)), plain)
    expect(again.finalHash).toBe(finalHash)
    expect(again.intervalHashes).toEqual(intervalHashes)
  })

  test('사이에 다른 판을 한 틱씩 끼워도 해시가 같다', () => {
    const alone = enter()
    const mixed = enter()
    const other = enter(withSkills('skill.sparkCast'))
    for (const each of [alone, mixed, other]) each.start()
    alone.run(900, [], alone.calm)
    for (let i = 0; i < 900; i++) {
      mixed.run(1, [], mixed.calm)
      other.run(1, i % 40 === 0 ? [{ type: 'skill', slot: 0 }] : [], other.calm)
    }
    expect(mixed.sim.hash()).toBe(alone.sim.hash())
  })
})
