import { describe, expect, test } from 'vitest'
import { HEADS } from '../../data/heads.ts'
import { BAND_SPEED, bandOf, HIT_STOP } from '../../data/player.ts'
import type { EnemyId, HeadId } from '../../shared/ids.ts'
import type { Command, SimEvent } from '../../shared/types.ts'
import { spawnEnemy } from '../ai/spawn.ts'
import { createArenaWorld } from '../arena/world.ts'
import { createContext } from '../context.ts'
import { atMotionTick, startMotion } from '../player/motion.ts'
import { createSim } from '../sim.ts'
import { createState } from '../state.ts'
import { tickFieldsAndStatus } from '../systems/tickFieldsAndStatus.ts'
import { startField, tickFields } from './fields.ts'
import { decayHeat } from './heat.ts'
import { addStatus, hasStatus, statusPower } from './status.ts'
import { strikeEnemy } from './strike.ts'
import { heavyTicks, lightTicks } from './swing.ts'

// 곁종을 울린 상태라 열기가 1,000까지 오른다. 파도는 멈춰 둔다
const world = createArenaWorld()
const { start } = world.def
const LIGHT: Command = { type: 'light', down: true }
const LIFT: Command = { type: 'light', down: false }
const HEAVY: Command = { type: 'heavy', phase: 'press' }
const RELEASE: Command = { type: 'heavy', phase: 'release' }

/** 시작한 자리에서 동쪽을 보는 플레이어 */
function open(head: HeadId = 'head.pick') {
  const sim = createSim({ runSeed: 1, world })
  const { player, enemies } = sim.view
  const events: SimEvent[] = []
  const step = (...commands: Command[]) => {
    sim.step(commands)
    events.push(...sim.drainEvents())
  }
  const run = (ticks: number) => {
    for (let i = 0; i < ticks; i++) step()
  }
  /** 조건이 맞을 때까지 진행한다 */
  const until = (done: () => boolean) => {
    for (let i = 0; !done(); i++) {
      if (i > 2_000) throw new Error('끝나지 않는다')
      step()
    }
  }
  /** 플레이어에게서 (dx, dz)에 움직이지 않는 적을 세운다. 플레이어를 바라본다 */
  const foe = (enemy: EnemyId, dx: number, dz = 0, level = 1) =>
    sim.applyPaused([
      ...[{ type: 'debug', op: 'spawn', enemy, level, passive: true } as const].map((each) => ({
        ...each,
        x: start.x + dx,
        z: start.z + dz,
      })),
    ])
  const heat = (value: number) => sim.applyPaused([{ type: 'debug', op: 'heat', value }])
  const of = <T extends SimEvent['type']>(type: T) =>
    events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type)
  sim.applyPaused([
    { type: 'chooseHead', head },
    { type: 'debug', op: 'waves', on: false },
  ])
  step({ type: 'aim', x: (start.x + 10) * 32, z: start.z * 32 })
  return { sim, player, enemies, events, step, run, until, foe, heat, of }
}

/** 시스템 하나만 부르는 시험 */
function context() {
  const events: SimEvent[] = []
  const ctx = createContext(createState(1, world), world, (event) => events.push(event))
  const foe = (id: 'enemy.shambler' | 'enemy.lidbearer' | 'enemy.lunger', dx: number, level = 1) =>
    spawnEnemy(ctx, {
      ...{ id, x: start.x + dx, z: start.z, level },
      ...{ medium: 'water', aware: false, passive: true },
    })
  return { ctx, events, foe, player: ctx.state.player, items: ctx.state.enemies.items }
}

describe('틱 표', () => {
  test('약공격은 회수부터 줄고 판정 틱은 그대로다', () => {
    const ticks = (head: HeadId) =>
      [0, 0.1, 0.2, 0.3, 0.45].map((bonus) => lightTicks(HEADS[head], bonus))
    expect(ticks('head.broad')).toEqual([33, 30, 28, 25, 23].map((total) => ({ hit: 16, total })))
    expect(ticks('head.pick')).toEqual([24, 22, 20, 18, 17].map((total) => ({ hit: 12, total })))
    expect(ticks('head.twin')).toEqual([18, 16, 15, 14, 12].map((total) => ({ hit: 9, total })))
  })

  test('강공격은 모으기·타격·회수가 30·6·18이고 +45%면 21·4·12다', () => {
    expect(heavyTicks(0)).toEqual({ charge: 30, strike: 6, recover: 18 })
    expect(heavyTicks(0.3)).toEqual({ charge: 23, strike: 5, recover: 14 })
    expect(heavyTicks(0.45)).toEqual({ charge: 21, strike: 4, recover: 12 })
    expect(heavyTicks(0.45, true)).toEqual({ charge: 30, strike: 4, recover: 12 })
  })
})

describe('약공격', () => {
  test.each([
    ['head.pick', 12, 24, 10],
    ['head.broad', 16, 33, 13.75],
    ['head.twin', 9, 18, 7.5],
  ] as const)('%s: 누른 틱에 시작해 %i틱째에 치고 %i틱에 끝난다', (head, hit, total, damage) => {
    const { player, step, run, foe, of } = open(head)
    foe('enemy.lunger', 1.8)
    step(LIGHT, LIFT)
    expect(player).toMatchObject({ motion: 'light1', motionTick: 1, motionTicks: total })
    expect(of('swingStarted')).toMatchObject([{ tick: 2, step: 0, hitTicks: hit - 1, facing: 0 }])
    run(hit - 2)
    expect(of('hitLanded')).toEqual([])
    run(1)
    expect(of('hitLanded')).toHaveLength(1)
    const [landed] = of('hitLanded')
    expect(landed.tick).toBe(1 + hit)
    expect(landed.damage).toBeCloseTo(damage * (landed.critical ? 1.5 : 1), 9)
    expect(landed.x).toBeCloseTo(start.x + 1.8 - 0.5, 9)
    // 히트스톱 3틱 뒤에 회수가 이어진다
    run(3 + total - hit)
    expect(player).toMatchObject({ motion: `light1`, motionTick: total })
    run(1)
    expect(player.motion).toBe('idle')
  })

  test('빗나가면 멈춤도 열기도 없지만 타수는 오른다', () => {
    const { player, step, run, of } = open()
    step(LIGHT)
    run(24)
    expect(player).toMatchObject({ motion: 'light2', motionTick: 1, heat: 0 })
    run(24)
    expect(player).toMatchObject({ motion: 'light3', motionTick: 1 })
    run(24)
    expect(player).toMatchObject({ motion: 'light1', motionTick: 1 })
    expect(of('hitLanded')).toEqual([])
  })

  test('뾰족메의 3타는 3.7 m까지, 1타는 3.1 m까지 닿는다. 몸 가장자리로 잰다', () => {
    for (const [gap, hits] of [
      [3.09, [0, 2]],
      [3.11, [2]],
      [3.69, [2]],
      [3.71, []],
    ] as const) {
      const { step, run, foe, of } = open()
      foe('enemy.lunger', gap + 0.5, 0, 50)
      step(LIGHT)
      run(12)
      const first = of('hitLanded').map((each) => each.step)
      run(60)
      const all = new Set([...first, ...of('hitLanded').map((each) => each.step)])
      all.delete(1)
      expect([...all]).toEqual(hits)
    }
  })

  test('여럿을 맞혀도 열기는 한 번이고 히트스톱도 한 번이다. 맞은 적도 함께 멈춘다', () => {
    const { player, enemies, step, run, foe, of } = open('head.broad')
    foe('enemy.lunger', 1.7, -0.6)
    foe('enemy.lunger', 1.7, 0.6)
    step(LIGHT, LIFT)
    run(15)
    expect(of('hitLanded')).toHaveLength(2)
    expect(player.heat).toBe(65)
    for (let i = 0; i < 3; i++) {
      run(1)
      expect([player.frozen, enemies[0].frozen, enemies[1].frozen]).toEqual([true, true, true])
      expect(player.motionTick).toBe(16)
    }
    run(1)
    expect([player.frozen, enemies[0].frozen]).toEqual([false, false])
    expect(player.motionTick).toBe(17)
  })

  test('열색이 오르면 다음 휘두름부터 주기가 준다', () => {
    const { player, step, heat } = open()
    heat(750)
    step(LIGHT)
    expect(player.motionTicks).toBe(18)
  })

  test('처치하면 죽인 적마다 열기 80을 더 얻는다', () => {
    const { player, enemies, step, until, foe, of } = open()
    foe('enemy.shambler', 1.5)
    step(LIGHT)
    until(() => of('enemyDied').length > 0)
    const swings = of('hitLanded').length
    expect(swings).toBeLessThanOrEqual(4)
    expect(player.heat).toBe(50 * swings + 80)
    expect(enemies[0].alive).toBe(false)
    expect(of('hitLanded').at(-1)).toMatchObject({ lethal: true, source: 'light' })
  })

  test('타격 뒤에는 히트스톱이 풀리는 틱부터 구르기로 끊긴다. 그 전에 누른 것도 기억한다', () => {
    const { player, step, run, foe } = open()
    foe('enemy.lunger', 1.8)
    step(LIGHT, LIFT)
    run(9)
    step({ type: 'roll' })
    run(1)
    expect(player).toMatchObject({ motion: 'light1', motionTick: 12 })
    run(3)
    expect(player).toMatchObject({ motion: 'light1', frozen: true })
    run(1)
    expect(player).toMatchObject({ motion: 'roll', motionTick: 1 })
  })
})

describe('조준 보정', () => {
  const facingFor = (degrees: number, gap: number) => {
    const { player, step, foe } = open()
    const angle = (degrees * Math.PI) / 180
    foe('enemy.lunger', (gap + 0.5) * Math.cos(angle), (gap + 0.5) * Math.sin(angle))
    step(LIGHT)
    return (player.facing * 180) / Math.PI
  }
  test('15° 안, 2 m 안의 적 쪽으로만 돌린다', () => {
    expect(facingFor(14.9, 1.9)).toBeCloseTo(14.9, 6)
    expect(facingFor(-14.9, 1.9)).toBeCloseTo(-14.9, 6)
    expect(facingFor(15.1, 1.9)).toBe(0)
    expect(facingFor(10, 2.01)).toBe(0)
  })

  test('여럿이면 가장 가까운 적이다', () => {
    const { player, step, foe } = open()
    foe('enemy.lunger', 2.3, 0.3)
    foe('enemy.lunger', 1.2, -0.2)
    step(LIGHT)
    expect(player.facing).toBeCloseTo(Math.atan2(-0.2, 1.2), 9)
  })
})

describe('강공격', () => {
  test('30틱 모으고 놓으면 6틱째에 2.2W로 친다. 히트스톱은 5틱이다', () => {
    const { player, step, run, foe, of } = open()
    foe('enemy.lunger', 3)
    step(HEAVY)
    expect(player).toMatchObject({ motion: 'charge', motionTick: 1 })
    run(29)
    expect(player.charge01).toBe(1)
    run(40)
    expect(player.motion).toBe('charge')
    step(RELEASE)
    expect(player).toMatchObject({ motion: 'heavy', motionTick: 1, motionTicks: 24 })
    run(5)
    const [landed] = of('hitLanded')
    expect(landed.source).toBe('heavy')
    expect(landed.damage).toBeCloseTo(22 * (landed.critical ? 1.5 : 1), 9)
    expect(player.heat).toBe(120 + (landed.lethal ? 80 : 0))
    run(5)
    expect(player).toMatchObject({ frozen: true, motionTick: 6 })
    run(1)
    expect(player).toMatchObject({ frozen: false, motionTick: 7 })
    run(18)
    expect(player.motion).toBe('idle')
  })

  test('다 모으기 전에 놓으면 취소되고, 모으는 중에는 구르기가 듣는다', () => {
    const { player, step, run, of } = open()
    step(HEAVY)
    run(27)
    step(RELEASE)
    expect(player).toMatchObject({ motion: 'idle', charge01: 0 })
    step(HEAVY)
    run(5)
    step({ type: 'roll' })
    expect(player.motion).toBe('roll')
    expect(of('swingStarted')).toEqual([])
  })

  test('띠는 앞으로 4.2 m, 폭 2.6 m다', () => {
    for (const [dx, dz, count] of [
      [4.69, 0, 1],
      [4.71, 0, 0],
      [2, 1.79, 1],
      [2, 1.81, 0],
    ] as const) {
      const { step, run, foe, of } = open()
      foe('enemy.lunger', dx, dz)
      step(HEAVY)
      run(30)
      step(RELEASE)
      run(5)
      expect(of('hitLanded')).toHaveLength(count)
    }
  })

  test('황열 이상이면 빗나가도 불고랑을 남긴다. 그 타격의 열기로 황열이 되면 남기지 않는다', () => {
    for (const [before, count] of [
      [499, 0],
      [500, 1],
    ] as const) {
      const { heat, step, run, foe, of, player } = open()
      if (count === 0) foe('enemy.lunger', 2, 0, 50)
      step(HEAVY)
      run(30)
      step(RELEASE)
      run(4)
      heat(before)
      run(1)
      expect(of('fieldStarted')).toHaveLength(count)
      if (count === 0) expect(player.heat).toBe(619)
    }
  })
})

describe('방패', () => {
  test('정면의 약공격은 막히고, 열기와 유예를 주지 않는다', () => {
    const { player, enemies, step, run, foe, of } = open()
    foe('enemy.lidbearer', 1.5)
    step(LIGHT, LIFT)
    run(11)
    expect(of('hitBlocked')).toHaveLength(1)
    expect(of('hitLanded')).toEqual([])
    expect(enemies[0]).toMatchObject({ health01: 1, shield: true })
    expect(player.heat).toBe(0)
  })

  test('정면의 강공격은 피해와 열기 없이 방패를 깨고 60틱 경직시킨다', () => {
    const { player, enemies, step, run, foe, of } = open()
    foe('enemy.lidbearer', 1.5)
    step(HEAVY)
    run(30)
    step(RELEASE)
    run(5)
    expect(of('shieldBroken')).toHaveLength(1)
    expect(enemies[0]).toMatchObject({ health01: 1, shield: false, statusMask: 1 })
    expect(player.heat).toBe(0)
    run(59)
    expect(enemies[0].statusMask).toBe(0)
  })

  test('정면은 좌우 60°까지다', () => {
    for (const [degrees, result] of [
      [59.9, 'blocked'],
      [60.1, 'hit'],
      [-60.1, 'hit'],
    ] as const) {
      const { ctx, foe, items } = context()
      const index = foe('enemy.lidbearer', 1.5)
      items[index].facing = Math.PI + (degrees * Math.PI) / 180
      expect(strikeEnemy(ctx, index, { power: 0.1, source: 'light', step: 0 })).toBe(result)
    }
  })

  test('정면 밖에서는 정상 피해이고 세 번째 적중에 깨진다', () => {
    const { ctx, events, foe, items } = context()
    const index = foe('enemy.lidbearer', 1.5)
    items[index].facing = 0
    for (let n = 1; n <= 3; n++) {
      strikeEnemy(ctx, index, { power: 1, source: 'light', step: 0 })
      expect(items[index]).toMatchObject({ shieldWear: 2 * n, shield: n < 3 })
    }
    expect(items[index].health).toBeLessThanOrEqual(30)
    expect(events.filter(({ type }) => type === 'shieldBroken')).toHaveLength(1)
  })

  test('막힌 약공격은 여섯 번이면 방패를 깬다. 정면 밖의 한 번은 막힌 두 번과 같다', () => {
    const { ctx, events, foe, items } = context()
    const index = foe('enemy.lidbearer', 1.5)
    const hit = () => strikeEnemy(ctx, index, { power: 0.1, source: 'light', step: 0 })
    for (let n = 1; n <= 4; n++) {
      expect(hit()).toBe('blocked')
      expect(items[index]).toMatchObject({
        shieldWear: n,
        shield: true,
        health: items[index].healthMax,
      })
    }
    const front = items[index].facing
    items[index].facing = 0
    expect(hit()).toBe('hit')
    items[index].facing = front
    expect(items[index].shield).toBe(false)
    expect(events.filter(({ type }) => type === 'shieldBroken')).toHaveLength(1)
  })

  test('백열은 정면에서도 때리고 방패를 깨지 않는다', () => {
    const { ctx, foe, items, player } = context()
    player.heat = 750
    const index = foe('enemy.lidbearer', 1.5, 50)
    for (let n = 0; n < 4; n++) {
      expect(strikeEnemy(ctx, index, { power: 1, source: 'heavy', step: 0 })).toBe('hit')
    }
    expect(items[index]).toMatchObject({ shield: true, shieldWear: 0 })
  })

  test('스킬의 정면 적중은 막히고 깨지지 않는다', () => {
    const { ctx, foe, items } = context()
    const index = foe('enemy.lidbearer', 1.5)
    expect(strikeEnemy(ctx, index, { power: 2, source: 'skill', step: 0 })).toBe('blocked')
    expect(items[index]).toMatchObject({ shield: true, shieldWear: 0 })
  })
})

describe('피해와 경직', () => {
  test('젖음과 외피판은 더해서 0.7배이고, 백열이면 젖음만 남는다', () => {
    const { ctx, events, foe, items, player } = context()
    const index = foe('enemy.lunger', 1.5, 50)
    items[index].plates = 1
    addStatus(items[index], 'status.wet', 10, 0.2)
    for (const [heat, taken] of [
      [0, 0.7],
      [750, 1.2],
    ]) {
      player.heat = heat
      strikeEnemy(ctx, index, { power: 1, source: 'light', step: 0 })
      const last = events.at(-1)
      if (last?.type !== 'hitLanded') throw new Error('맞지 않았다')
      expect(last.damage).toBeCloseTo(10 * taken * (last.critical ? 1.5 : 1), 9)
    }
  })

  test('치명타는 뾰족메 10%, 다른 계열 5%, 날섬 3단계면 25%p를 더한다', () => {
    const rate = (head: HeadId, keen: boolean) => {
      const { ctx, events, foe, items, player } = context()
      const index = foe('enemy.lunger', 1.5)
      player.head = head
      if (keen) player.tempers = [{ kind: 'keen', stage: 3, left: 9, total: 9, left01: 1 }]
      for (let i = 0; i < 20_000; i++) {
        items[index].health = 1_000
        strikeEnemy(ctx, index, { power: 1, source: 'light', step: 0 })
      }
      return events.filter((each) => each.type === 'hitLanded' && each.critical).length / 20_000
    }
    expect(rate('head.pick', false)).toBeCloseTo(0.1, 1.9)
    expect(rate('head.twin', false)).toBeCloseTo(0.05, 1.9)
    expect(rate('head.broad', true)).toBeCloseTo(0.3, 1.9)
  })

  test('비틀쇠는 매 타 14틱, 튐쇠와 뚜껑지기는 강공격에만 20틱 경직되고 조금 밀린다', () => {
    for (const [id, source, ticks] of [
      ['enemy.shambler', 'light', 14],
      ['enemy.lunger', 'light', 0],
      ['enemy.lunger', 'heavy', 20],
      ['enemy.lidbearer', 'light', 0],
      ['enemy.lidbearer', 'heavy', 20],
    ] as const) {
      const { ctx, foe, items } = context()
      const index = foe(id, 1.5, 50)
      items[index].facing = 0
      strikeEnemy(ctx, index, { power: 1, source, step: 0 })
      expect(items[index].statuses[0].left).toBe(ticks)
      expect(hasStatus(items[index], 'status.displaced')).toBe(ticks > 0)
    }
    const { enemies, step, run, foe } = open()
    foe('enemy.shambler', 1.5)
    step(LIGHT, LIFT)
    run(11 + 3 + 5)
    expect(enemies[0].x).toBeCloseTo(start.x + 1.7, 9)
    expect(enemies[0].statusMask).toBe(1)
    run(6)
    expect(enemies[0].statusMask).toBe(0)
  })
})

describe('시간 감쇠와 달구는 박자', () => {
  test('마지막 적중 뒤 120틱이 지나면 초당 60씩 식는다', () => {
    const { player, step, run, foe } = open()
    foe('enemy.lunger', 1.8)
    step(LIGHT, LIFT)
    run(11)
    expect(player.heat).toBe(50)
    run(120)
    expect(player.heat).toBe(50)
    run(1)
    expect(player.heat).toBe(49)
    run(29)
    expect(player.heat).toBe(20)
    run(60)
    expect(player.heat).toBe(0)
  })

  test('decayFloor 아래로는 식지 않는다', () => {
    const { ctx, player } = context()
    player.rules.decayFloor = 250
    player.heat = 260
    for (let i = 0; i < 100; i++) decayHeat(ctx)
    expect(player.heat).toBe(250)
  })

  test('끓음 창이 흐르면 식지 않고, held에 들어온 뒤 120틱을 새로 센다', () => {
    const { ctx, player } = context()
    ctx.state.wave = null
    player.heat = 1000
    player.boil.state = 'running'
    ctx.state.tick = 5_000
    decayHeat(ctx)
    player.boil.state = 'held'
    player.boilHeldAt = 5_000
    ctx.state.tick = 5_120
    decayHeat(ctx)
    expect(player.heat).toBe(1000)
    ctx.state.tick = 5_121
    decayHeat(ctx)
    expect(player.heat).toBe(999)
  })

  // 타수는 03의 H1(처치 없음)과 같다. 걸리는 틱은 표보다 최대 0.17초 길다. 표는 열색이 바뀐 타격의
  // 회수부터 빨라진다고 셈했고, 규칙(06의 11.7절)은 주기를 시작할 때 정해 다음 휘두름부터 빨라진다
  test.each([
    ['head.broad', [4, 8, 12, 16]],
    ['head.pick', [5, 10, 15, 20]],
    ['head.twin', [6, 11, 16, 21]],
  ] as const)('%s가 적열, 황열, 백열, 끓음에 닿는 타수와 틱', (head, swings) => {
    const { player, step, until, foe, of } = open(head)
    foe('enemy.lunger', 1.3, 0, 99)
    step(LIGHT)
    const def = HEADS[head]
    for (const [i, heat] of [250, 500, 750, 1000].entries()) {
      until(() => player.heat >= heat)
      const hits = of('hitLanded').map(({ tick }) => tick)
      expect(hits).toHaveLength(swings[i])
      // n번째 휘두름은 그 앞의 타격까지 얻은 열기로 주기를 정한다
      let ticks = 0
      for (let n = 0; n < swings[i] - 1; n++) {
        const bonus = BAND_SPEED[bandOf(n * def.lightHeat)]
        ticks += lightTicks(def, bonus).total + HIT_STOP.light
      }
      expect(hits[hits.length - 1] - hits[0]).toBe(ticks)
    }
  })
})

describe('불고랑', () => {
  test('다음 틱부터 180틱 있고 30틱마다 0.3W를 준다. 열기와 유예는 주지 않는다', () => {
    const { ctx, events, foe, items, player } = context()
    const index = foe('enemy.lunger', 2)
    startField(ctx, 'fireFurrow', start.x, start.z, 0)
    const at: number[] = []
    for (let tick = 0; tick <= 200; tick++) {
      ctx.state.tick = tick
      const before = items[index].health
      tickFields(ctx)
      if (items[index].health < before) {
        expect(before - items[index].health).toBeCloseTo(3, 9)
        at.push(tick)
      }
      if (tick === 179) expect(events.some(({ type }) => type === 'fieldEnded')).toBe(false)
      if (tick === 180) expect(events.at(-1)).toMatchObject({ type: 'fieldEnded' })
    }
    expect(at).toEqual([30, 60, 90, 120, 150, 180])
    expect(player.heat).toBe(0)
    expect(player.hitAt).toBeLessThan(0)
  })

  test('겹쳐도 피해는 한 번이고, 띠 밖은 다치지 않는다', () => {
    const { ctx, foe, items } = context()
    const inside = foe('enemy.lunger', 2)
    const outside = foe('enemy.lunger', 3.6)
    startField(ctx, 'fireFurrow', start.x, start.z, 0)
    for (let tick = 0; tick <= 60; tick++) {
      ctx.state.tick = tick
      if (tick === 10) startField(ctx, 'fireFurrow', start.x, start.z, 0)
      tickFields(ctx)
    }
    expect(items[inside].health).toBeCloseTo(30 - 6, 9)
    expect(items[outside].health).toBe(30)
  })

  test('칸이 가득 차면 가장 오래된 불고랑을 끝내고 놓는다', () => {
    const { ctx, events } = context()
    const { fields } = ctx.state
    startField(ctx, 'ashCloud', 0, 0, 0)
    for (let n = 1; n < fields.items.length; n++) {
      ctx.state.tick = n
      startField(ctx, 'fireFurrow', n, 0, 0)
    }
    startField(ctx, 'firePool', 0, 0, 0)
    expect(events.filter(({ type }) => type === 'fieldEnded')).toMatchObject([{ x: 1 }])
    expect(fields.items.filter(({ kind }) => kind === 'firePool')).toHaveLength(1)
  })

  test('재구름과 젖은 자리는 안에 있는 동안만 듣고, 불붙음은 30틱마다 듣는다', () => {
    const { ctx, foe, items } = context()
    const index = foe('enemy.lunger', 2, 50)
    const enemy = items[index]
    const inside = () => {
      ctx.state.tick += 1
      tickFieldsAndStatus(ctx)
      return [statusPower(enemy, 'status.slow'), statusPower(enemy, 'status.wet')]
    }
    startField(ctx, 'ashCloud', enemy.x, enemy.z, 0)
    startField(ctx, 'wetPatch', enemy.x, enemy.z, 0)
    for (let i = 0; i < 5; i++) expect(inside()).toEqual([0.4, 0.2])
    enemy.x += 10
    expect(inside()).toEqual([0, 0])
    const full = items[index].health
    addStatus(enemy, 'status.burning', 180, 2.5)
    for (let i = 0; i < 200; i++) inside()
    expect(full - enemy.health).toBeCloseTo(6 * 2.5, 9)
  })
})

describe('센박 방울', () => {
  test('3타는 1.2배 피해에 강공격의 열기, 불고랑, 히트스톱을 따른다. 도형과 주기는 약공격이다', () => {
    const { sim, player, step, run, until, foe, of, heat } = open()
    sim.applyPaused([{ type: 'wearRattle', ring: 0, rattle: 'rattle.downbeat' }])
    foe('enemy.lunger', 1.8, 0, 50)
    heat(500)
    step(LIGHT)
    until(() => player.motion === 'light3')
    step(LIFT)
    expect(player.motionTicks).toBe(20)
    const before = player.heat
    run(10)
    const last = of('hitLanded').at(-1)
    expect(last).toMatchObject({ source: 'heavy', step: 2 })
    expect(last?.damage).toBeCloseTo(12 * (last?.critical ? 1.5 : 1), 9)
    expect(player.heat - before).toBe(120)
    expect(of('fieldStarted')).toHaveLength(1)
    run(5)
    expect(player.frozen).toBe(true)
    run(1)
    expect(player.frozen).toBe(false)
  })
})

test('멈춘 틱에는 판정하지 않는다', () => {
  const { player } = context()
  startMotion(player, 'light1', 24)
  player.motionTick = 12
  player.frozen = true
  expect(atMotionTick(player, 'light1', 12)).toBe(false)
})
