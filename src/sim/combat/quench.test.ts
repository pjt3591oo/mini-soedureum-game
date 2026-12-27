// 담금, 뜨임, 못물병, 끓음. 이름의 #번호는 01의 5.8절 경계 조건 표의 줄이다.
// #9~11(재바람, 달굼 사물), #18~21(식힘 효과), #7의 나방, #31·33·34(M3의 방울)는 대상이 아직 없다. #36은 swing.test.ts에 있다.
import { describe, expect, test } from 'vitest'
import { MEDIUMS } from '../../data/mediums.ts'
import { WORLD_DEF } from '../../data/world/worldDef.ts'
import type { AttackId, EnemyId, Medium } from '../../shared/ids.ts'
import { createRng, nextFloat, nextInt } from '../../shared/rng.ts'
import type { Command, MoveDir, SimEvent } from '../../shared/types.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { startHazard } from '../ai/hazards.ts'
import { spawnEnemy } from '../ai/spawn.ts'
import { createArenaWorld } from '../arena/world.ts'
import { createContext } from '../context.ts'
import { hitPlayer } from '../player/hurt.ts'
import type { PlayerState } from '../player/playerState.ts'
import { createSim } from '../sim.ts'
import { createState } from '../state.ts'
import { resolveEnemyHits } from '../systems/resolveEnemyHits.ts'
import { resolvePlayerHits } from '../systems/resolvePlayerHits.ts'
import type { PlayerMotion } from '../view.ts'
import { createSimWorld } from '../world/world.ts'
import { canQuench } from './boil.ts'
import { addStatus, hasStatus, statusLeft } from './status.ts'
import { gainTemper, tickTempers } from './tempers.ts'

const arena = createArenaWorld()
const F: Command = { type: 'use' }
const C: Command = { type: 'flask' }
const ROLL: Command = { type: 'roll' }
/** 접수한 틱을 1로 세어 16틱째에 꽂는다 */
const TO_PLUNGE = 15

interface FoeOptions {
  enemy?: EnemyId
  medium?: Medium
  health?: number
}

/** 파도를 멈춘 방에서 동쪽을 겨눈 플레이어. 적은 움직이지 않는 과녁이다 */
function open(world = arena) {
  const { start } = world.def
  const sim = createSim({ runSeed: 1, world })
  // 시험만 상태를 직접 고친다. 뷰는 상태의 객체를 그대로 비춘다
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
  const foe = (dx: number, dz = 0, { enemy, medium = 'ash', health }: FoeOptions = {}) => {
    const slot = enemies.findIndex((each) => !each.alive)
    const at = { x: start.x + dx, z: start.z + dz }
    const id = enemy ?? 'enemy.shambler'
    sim.applyPaused([
      { type: 'debug', op: 'spawn', enemy: id, ...at, medium, level: 1, passive: true },
    ])
    const spawned = enemies[slot]
    if (health !== undefined) spawned.health = spawned.healthMax * health
    return spawned
  }
  /** 막 때린 것으로 쳐서 유예 안에 둔다 */
  const heat = (value: number) => {
    player.hitAt = sim.view.time.tick
    sim.applyPaused([{ type: 'debug', op: 'heat', value }])
    events.push(...sim.drainEvents())
  }
  const of = <T extends SimEvent['type']>(type: T) =>
    events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type)
  if (world.arena) sim.applyPaused([{ type: 'debug', op: 'waves', on: false }])
  step({ type: 'aim', x: (start.x + 10) * 32, z: start.z * 32 })
  return { sim, start, player, enemies, events, step, run, foe, heat, of }
}

/** 시스템 하나만 부르는 시험 */
function context() {
  const events: SimEvent[] = []
  const ctx = createContext(createState(1, arena), arena, (event) => events.push(event))
  return { ctx, events, player: ctx.state.player, items: ctx.state.enemies.items }
}

describe('대상과 접수', () => {
  test('#1 열기 24.9의 F는 담기지 않고 열기 부족을 알린다', () => {
    const { player, step, foe, heat, of } = open()
    foe(1.5)
    heat(249)
    step(F)
    expect(player).toMatchObject({ motion: 'idle', heat: 249, quenchTarget: null })
    expect(of('useDenied')).toMatchObject([{ intent: 'use', reason: 'lowHeat' }])
  })

  test('대상이 없으면 열기가 있어도 아무 일이 없다', () => {
    const { player, step, foe, heat, of } = open()
    // 몸 가장자리까지 3.31 m
    foe(3.76)
    heat(800)
    step(F)
    expect(player.motion).toBe('idle')
    expect(of('useDenied')).toEqual([])
  })

  test('사거리는 몸 가장자리까지 3.3 m다', () => {
    const { player, step, foe, heat } = open()
    foe(3.74)
    heat(800)
    step(F)
    expect(player.motion).toBe('quench')
  })

  test('여럿이면 커서에 가장 가까운 적을 고르고, 뷰도 같은 적을 가리킨다', () => {
    const { start, player, enemies, step, foe, heat, of } = open()
    foe(1, 0)
    const wanted = foe(0, 2)
    heat(500)
    step({ type: 'aim', x: start.x * 32, z: (start.z + 9) * 32 })
    const index = enemies.indexOf(wanted)
    expect(player.quenchTarget).toEqual({ index, gen: wanted.gen })
    step(F)
    expect(of('quenchStarted')).toMatchObject([{ target: { index }, heat: 500, perfect: false }])
  })

  test('약공격 중에 누른 F는 판정이 지나고 히트스톱이 풀리는 틱에 회수를 끊고 나간다', () => {
    const { player, step, run, foe, heat } = open()
    foe(2.2)
    heat(500)
    step({ type: 'light', down: true }, { type: 'light', down: false })
    step(F)
    run(10)
    expect(player).toMatchObject({ motion: 'light1', motionTick: 12 })
    run(3)
    expect(player).toMatchObject({ motion: 'light1', motionTick: 12 })
    run(1)
    expect(player.motion).toBe('quench')
  })

  test('약공격을 누른 채 어느 틱에 눌러도 담금, 못물병, 구르기, 강공격, 스킬이 빠지지 않는다', () => {
    const cases: [Command, PlayerMotion][] = [
      [F, 'quench'],
      [C, 'flask'],
      [ROLL, 'roll'],
      [{ type: 'heavy', phase: 'press' }, 'charge'],
      [{ type: 'skill', slot: 0 }, 'skill'],
    ]
    for (const [command, motion] of cases) {
      // 세 타를 모두 지나는 90틱의 모든 자리
      for (let wait = 1; wait <= 90; wait++) {
        const { player, step, run, foe, heat } = open()
        foe(1.9, 0, { enemy: 'enemy.lunger' }).health = 1e9
        heat(300)
        step({ type: 'light', down: true })
        run(wait)
        step(command)
        let waited = 0
        while (player.motion !== motion && waited < 60) {
          run(1)
          waited += 1
        }
        expect(waited, `${motion} ${wait}틱`).toBeLessThan(32)
      }
    }
  }, 20_000)
})

describe('꽂기', () => {
  test('16틱째에 꽂고 대상의 몸 0.5 m 앞에 선다. 27틱까지 끊지 못하고 28틱부터 구른다', () => {
    const { start, player, step, run, foe, heat, of } = open()
    foe(2.5)
    heat(500)
    step(F)
    run(TO_PLUNGE - 1)
    expect(player).toMatchObject({ heat: 500, motionTick: 15 })
    expect(of('quenched')).toEqual([])
    run(1)
    expect(player).toMatchObject({ heat: 0, motionTick: 16 })
    expect(of('quenched')).toMatchObject([{ heat: 500, stage: 2, radius: 4, medium: 'ash' }])
    expect(player.x).toBeCloseTo(start.x + 2.5 - 0.45 - 0.5, 9)
    run(2)
    step(ROLL)
    run(8)
    expect(player).toMatchObject({ motion: 'quench', motionTick: 27 })
    step(ROLL)
    expect(player).toMatchObject({ motion: 'roll', motionTick: 1 })
  })

  test('45틱에 끝나고 그동안 무적이다', () => {
    const { player, step, run, foe, heat } = open()
    foe(1.5)
    heat(500)
    step(F)
    for (let tick = 1; tick <= 45; tick++) {
      expect(player).toMatchObject({ motion: 'quench', motionTick: tick, invulnerable: true })
      run(1)
    }
    expect(player).toMatchObject({ motion: 'idle', invulnerable: false })
  })

  test.each([
    [250, 1, 3, 2.25],
    [499, 1, 3.996, 3.495],
    [500, 2, 4, 3.5],
    [750, 3, 5, 4.75],
    [999, 3, 5.996, 5.995],
  ])('담근 열기 %i: %i단계, 반경 %f m, %fW', (value, stage, radius, power) => {
    const { step, run, foe, heat, of } = open()
    const target = foe(1.5)
    target.health = 1_000
    target.healthMax = 1_000
    heat(value)
    step(F)
    run(TO_PLUNGE)
    const [quenched] = of('quenched')
    expect(quenched).toMatchObject({ stage, perfect: false, executed: false })
    expect(quenched.radius).toBeCloseTo(radius, 9)
    expect(of('hitLanded')).toHaveLength(1)
    expect(of('hitLanded')[0]).toMatchObject({ source: 'quench', critical: false })
    expect(of('hitLanded')[0].damage).toBeCloseTo(10 * power, 9)
  })

  test('폭발은 몸이 원에 걸친 적까지 닿고, 방패를 무시하고 깨지 않는다', () => {
    const { step, run, foe, heat } = open()
    foe(1.5)
    const inside = foe(1.5 + 4.44)
    const outside = foe(1.5 - 4.46)
    const guard = foe(3, 0, { enemy: 'enemy.lidbearer' })
    heat(500)
    step(F)
    run(TO_PLUNGE)
    expect(inside.health).toBeCloseTo(5, 9)
    expect(outside.health).toBe(40)
    expect(guard.health).toBeCloseTo(25, 9)
    expect(guard.shield).toBe(true)
  })

  test('젖은 적은 1.2배로 맞는다', () => {
    const { step, run, foe, heat, of } = open()
    const target = foe(1.5)
    heat(500)
    addStatus(target, 'status.wet', 600, 0.2)
    step(F)
    run(TO_PLUNGE)
    expect(of('hitLanded')[0].damage).toBeCloseTo(42, 9)
  })

  test('처치 열기도, 감쇠 유예의 갱신도 없다', () => {
    const { player, step, run, foe, heat, of } = open()
    foe(1.5, 0, { health: 0.1 })
    heat(500)
    const { hitAt } = player
    step(F)
    run(TO_PLUNGE)
    expect(of('enemyDied')).toMatchObject([{ source: 'execute' }])
    expect(player).toMatchObject({ heat: 0, hitAt })
  })

  test('맞은 적은 11틱 멈춘다. 플레이어의 몫은 45틱 동작 안에 있다', () => {
    const { player, step, run, foe, heat } = open()
    const target = foe(1.5)
    target.healthMax = 1_000
    target.health = 1_000
    heat(500)
    step(F)
    run(TO_PLUNGE)
    for (let i = 0; i < 11; i++) {
      run(1)
      expect(target.frozen).toBe(true)
      expect(player.frozen).toBe(false)
    }
    run(1)
    expect(target.frozen).toBe(false)
  })
})

describe('처형', () => {
  test.each([
    [250, 0.15],
    [500, 0.3],
    [1000, 0.6],
  ])('열기 %i의 문턱은 남은 생명 %f이고 표식도 같은 기준이다', (value, limit) => {
    for (const [health, executed] of [
      [limit, true],
      [limit + 0.001, false],
    ] as const) {
      const { step, run, foe, heat, of } = open()
      const target = foe(1.5, 0, { health })
      heat(value)
      step()
      expect(target.executable).toBe(executed)
      step(F)
      run(TO_PLUNGE)
      expect(of('quenched')).toMatchObject([{ executed }])
    }
  })

  test('정예의 문턱은 절반이다', () => {
    const { step, foe, heat } = open()
    const target = foe(1.5, 0, { health: 0.16 })
    // 식힘은 열기를 문턱 아래로 식힌다
    target.elite = 'elite.pulling'
    heat(500)
    step()
    expect(target.executable).toBe(false)
    target.health = target.healthMax * 0.15
    step()
    expect(target.executable).toBe(true)
  })

  test('처형된 대상도 폭발의 중심이고 뜨임을 준다', () => {
    const { player, step, run, foe, heat, of } = open()
    foe(1.5, 0, { health: 0.1 })
    const other = foe(3, 1)
    heat(500)
    step(F)
    run(TO_PLUNGE)
    expect(other.health).toBeCloseTo(5, 9)
    expect(player.tempers).toMatchObject([{ kind: 'keen', stage: 2 }])
    expect(of('enemyDied')).toHaveLength(1)
  })
})

describe('들어 올리는 동안', () => {
  test('#2 담근 열기는 접수 때의 값이고 그동안 식지 않는다', () => {
    const { player, step, run, foe, heat, of } = open()
    foe(1.5)
    heat(250)
    // 유예가 끝나 바로 식을 때다
    player.hitAt = -100_000
    step(F)
    run(TO_PLUNGE - 1)
    expect(player.heat).toBe(250)
    run(1)
    expect(of('quenched')).toMatchObject([{ heat: 250, stage: 1 }])
  })

  test('#3 대상이 죽으면 취소되고 열기가 남고 무적도 끝난다. 옆의 적으로 옮기지 않는다', () => {
    const { player, step, run, foe, heat, of } = open()
    const target = foe(1.5)
    const other = foe(1.5, 1)
    heat(600)
    step(F)
    run(5)
    target.health = 0
    run(1)
    expect(player).toMatchObject({ motion: 'idle', invulnerable: false, heat: 600 })
    expect(of('quenchCancelled')).toHaveLength(1)
    run(40)
    expect(of('quenched')).toEqual([])
    expect(other.health).toBe(40)
  })

  test('대상이 사거리 밖으로 밀려나도 꽂힌다', () => {
    const { start, step, run, foe, heat, of } = open()
    const target = foe(1.5)
    heat(500)
    step(F)
    target.x = start.x + 6
    run(TO_PLUNGE)
    expect(of('quenched')).toMatchObject([{ x: start.x + 6 }])
  })

  test('치명적인 공격도 맞지 않는다. 완벽 회피로 치지도 않는다', () => {
    const { ctx, events, player } = context()
    player.motion = 'quench'
    player.motionTick = 16
    player.motionTicks = 45
    expect(hitPlayer(ctx, { damage: 9_999, level: 1, facing: 0, ground: true })).toBe('ignored')
    expect(player.health).toBe(player.healthMax)
    expect(events).toEqual([])
  })
})

describe('매질', () => {
  test('물: 폭발에 맞은 적을 바깥으로 4 m 밀고 굳셈을 준다', () => {
    const { start, player, step, run, foe, heat } = open()
    const target = foe(1.5, 0, { medium: 'water' })
    const beside = foe(1.5, 1.5, { medium: 'ash' })
    for (const each of [target, beside]) each.health = each.healthMax = 1_000
    heat(500)
    step(F)
    run(TO_PLUNGE + 11 + 13)
    expect(target.x).toBeCloseTo(start.x + 5.5, 6)
    expect(target.z).toBeCloseTo(start.z, 6)
    expect(beside.x).toBeCloseTo(start.x + 1.5, 6)
    expect(beside.z).toBeCloseTo(start.z + 5.5, 6)
    expect(player.tempers).toMatchObject([{ kind: 'hard', stage: 2 }])
  })

  test.each([
    ['oil', 'firePool', 'tough'],
    ['ash', 'ashCloud', 'keen'],
  ] as const)('%s: 대상의 자리에 %s를 240틱 남기고 %s을 준다', (medium, kind, temper) => {
    const { start, player, step, run, foe, heat, of } = open()
    foe(1.5, 0, { medium })
    heat(500)
    step(F)
    run(TO_PLUNGE)
    const [field] = of('fieldStarted')
    expect(field).toMatchObject({ kind, x: start.x + 1.5, z: start.z })
    expect(player.tempers).toMatchObject([{ kind: temper, stage: 2, left: 1_200 }])
    run(240)
    expect(of('fieldEnded')).toMatchObject([{ kind, tick: field.tick + 240 }])
  })

  test('재구름은 안의 적을 늦추고 불웅덩이는 30틱마다 0.35W로 태운다', () => {
    const cloud = open()
    const slowed = cloud.foe(1.5, 0, { medium: 'ash' })
    cloud.heat(250)
    cloud.step(F)
    cloud.run(TO_PLUNGE + 1)
    expect(hasStatus(slowed, 'status.slow')).toBe(true)

    const pool = open()
    const burnt = pool.foe(1.5, 0, { medium: 'oil' })
    pool.heat(250)
    pool.step(F)
    pool.run(TO_PLUNGE + 30)
    expect(burnt.health).toBeCloseTo(40 - 22.5 - 3.5, 9)
  })
})

describe('뜨임', () => {
  test('#13 칸이 차면 마지막으로 얻은 지 가장 오래된 것이 빠진다. 겹뜨임이면 셋이 남는다', () => {
    const { ctx, events, player } = context()
    gainTemper(ctx, 'hard', 1)
    gainTemper(ctx, 'tough', 1)
    gainTemper(ctx, 'hard', 1)
    gainTemper(ctx, 'keen', 2)
    expect(player.tempers.map(({ kind }) => kind)).toEqual(['hard', 'keen'])
    expect(events.at(-2)).toMatchObject({ type: 'temperEnded', kind: 'tough' })
    player.rules.temperSlots = 3
    gainTemper(ctx, 'tough', 1)
    expect(player.tempers).toHaveLength(3)
  })

  test('#14 낮은 단계로 다시 얻으면 단계는 남고 시간만 새로 센다', () => {
    const { ctx, player } = context()
    gainTemper(ctx, 'keen', 3)
    for (let i = 0; i < 500; i++) tickTempers(ctx)
    expect(player.tempers[0].left).toBe(700)
    gainTemper(ctx, 'keen', 1)
    expect(player.tempers).toMatchObject([{ stage: 3, left: 1_200, left01: 1 }])
  })

  test('1,200틱에 끝난다. 질김 3단계는 초당 2%를 채우고 최대를 넘지 않는다', () => {
    const { ctx, events, player } = context()
    player.health = 10
    gainTemper(ctx, 'tough', 3)
    for (let i = 0; i < 60; i++) tickTempers(ctx)
    expect(player.health).toBeCloseTo(10 + 0.02 * player.healthMax, 9)
    player.health = player.healthMax - 0.001
    for (let i = 0; i < 1_139; i++) tickTempers(ctx)
    expect(player.health).toBe(player.healthMax)
    expect(player.tempers).toHaveLength(1)
    tickTempers(ctx)
    expect(player.tempers).toEqual([])
    expect(events.at(-1)).toMatchObject({ type: 'temperEnded', kind: 'tough' })
  })

  test('굳셈은 받는 피해와 경직을 줄이고, 죽으면 뜨임이 사라진다', () => {
    const { ctx, events, player } = context()
    const blow = { damage: 10, level: 1, facing: 0, ground: true }
    hitPlayer(ctx, blow)
    const plain = player.healthMax - player.health
    player.motion = 'idle'
    player.steadyLeft = 0
    player.health = player.healthMax
    gainTemper(ctx, 'hard', 3)
    hitPlayer(ctx, blow)
    expect(player.healthMax - player.health).toBeCloseTo(plain * 0.8, 9)
    expect(events.at(-1)).toMatchObject({ type: 'playerHurt', staggered: false })

    const dying = open()
    dying.player.tempers = [{ kind: 'hard', stage: 1, left: 900, total: 1_200, left01: 0.75 }]
    dying.player.health = 0
    dying.run(1)
    expect(dying.player).toMatchObject({ motion: 'dead', tempers: [] })
  })
})

describe('외피판', () => {
  /** 판을 두른 적은 M3에 생긴다. 규칙만 본다 */
  const plated = (plates: number, value: number, health = 1) => {
    const opened = open()
    const target = opened.foe(1.5, 0, { health })
    target.plates = plates
    target.platesMax = plates
    opened.heat(value)
    opened.step()
    return { ...opened, target }
  }

  test('#15 2장에 3단계로 담그면 다 깨지고 240틱 경직되지만 처형되지 않는다', () => {
    const { target, step, run, of } = plated(2, 750)
    target.healthMax = 1_000
    target.health = 100
    step(F)
    run(TO_PLUNGE)
    expect(of('quenched')).toMatchObject([{ platesBroken: 2, executed: false }])
    expect(target.plates).toBe(0)
    // 꽂은 틱의 11단계에서 1이 줄었다
    expect(statusLeft(target, 'status.stagger')).toBe(239)
    expect(target.health).toBeCloseTo(100 - 47.5, 9)
  })

  test('#16 판이 남으면 문턱 아래여도 표식이 없고, 폭발로 죽으면 보통의 죽음이다', () => {
    const { target, step, run, of } = plated(3, 500, 0.1)
    expect(target.executable).toBe(false)
    step(F)
    run(TO_PLUNGE)
    expect(of('quenched')).toMatchObject([{ platesBroken: 2, executed: false }])
    expect(of('enemyDied')).toMatchObject([{ source: 'quench' }])
  })

  test('#17 4장에 3단계로 담그면 1장이 남고 경직되지 않는다. 옆 적의 판은 그대로다', () => {
    const { target, foe, step, run } = plated(4, 750)
    const beside = foe(1.5, 1.5)
    beside.plates = 3
    for (const each of [target, beside]) each.health = each.healthMax = 1_000
    step(F)
    run(TO_PLUNGE)
    expect(target.plates).toBe(1)
    expect(hasStatus(target, 'status.stagger')).toBe(false)
    expect(beside.plates).toBe(3)
    // 폭발은 판의 감소를 무시한다
    expect(beside.health).toBeCloseTo(1_000 - 47.5, 9)
  })
})

describe('첫 끓음', () => {
  const guided = createArenaWorld({ guided: true })

  test('회차의 첫 창만 480틱 멈춰 있다가 흐른다', () => {
    const { player, step, run, foe, heat } = open(guided)
    foe(1.5)
    heat(1000)
    run(480)
    expect(player).toMatchObject({ heat: 1000, boil: { state: 'running', left01: 1 } })
    run(359)
    expect(player.boil.state).toBe('running')
    run(1)
    expect(player).toMatchObject({ heat: 0, boil: { state: 'none' } })
    run(80)
    heat(1000)
    step()
    expect(player.boilLeft).toBe(359)
  })

  test('기다리는 동안 담가도 완전 담금이고 다음 창은 바로 흐른다', () => {
    const { player, step, run, foe, heat, of } = open(guided)
    foe(1.5)
    foe(10)
    heat(1000)
    run(20)
    step(F)
    run(50)
    expect(of('quenched')).toMatchObject([{ perfect: true }])
    heat(1000)
    run(1)
    expect(player.boilLeft).toBe(359)
  })
})

test('마지막 적을 죽이며 연 창은 다음 판이 올 때까지 멈춰 있는다', () => {
  const sim = createSim({ runSeed: 1, world: arena })
  const { player } = sim.view
  while (sim.view.wave?.phase !== 'fight') sim.step([])
  sim.applyPaused([{ type: 'debug', op: 'kill' }])
  sim.step([])
  sim.applyPaused([{ type: 'debug', op: 'heat', value: 1000 }])
  for (let i = 0; i < 350; i++) sim.step([])
  expect(player).toMatchObject({ heat: 1000, boil: { state: 'held', left01: 1 } })
  while (player.boil.state === 'held') sim.step([])
  expect(sim.view.wave?.phase).toBe('fight')
})

describe('못물병', () => {
  test('누른 틱에 35%를 채우고 열기 25를 깎는다. 30틱 동안 걷되 공격하지 못한다', () => {
    const { player, step, run, heat, of } = open()
    heat(600)
    player.health = 20
    step(C, { type: 'move', dir: 1 })
    const max = player.healthMax
    expect(player).toMatchObject({ motion: 'flask', heat: 350, flask: { charges: 2 } })
    expect(player.health).toBeCloseTo(20 + 0.35 * max, 9)
    expect(of('flaskUsed')).toMatchObject([{ left: 2 }])
    const { x } = player
    step({ type: 'light', down: true }, { type: 'light', down: false })
    expect(player.motion).toBe('flask')
    expect(player.x).toBeGreaterThan(x)
    run(28)
    expect(player.motion).toBe('flask')
    run(1)
    expect(player.motion).toBe('run')
  })

  test('열기는 0 아래로, 생명은 최대 위로 가지 않는다. 비면 빈 병을 알린다', () => {
    const { player, step, run, heat, of } = open()
    heat(100)
    for (let i = 0; i < 3; i++) {
      step(C)
      run(30)
    }
    expect(player).toMatchObject({ heat: 0, health: player.healthMax, flask: { charges: 0 } })
    step(C)
    expect(player.motion).toBe('idle')
    expect(of('useDenied')).toMatchObject([{ intent: 'flask', reason: 'empty' }])
  })

  test('#8 끓음 중에 마시면 헛김 없이 끝나고 75가 된다. 생명이 가득해도 마신다', () => {
    const { player, step, run, foe, heat, of } = open()
    foe(5)
    heat(1_000)
    run(10)
    step(C)
    expect(player).toMatchObject({ heat: 750, band: 'white', boil: { state: 'none' } })
    expect(of('boilEnded')).toMatchObject([{ reason: 'flask' }])
    run(400)
    expect(of('boilEnded')).toHaveLength(1)
  })

  test('완전 담금이 1회분을 채우고 1,800틱 잠근다', () => {
    const { player, step, run, foe, heat, of } = open()
    player.flask.charges = 0
    const quench = () => {
      foe(player.x - arena.def.start.x + 1.5)
      heat(1_000)
      step(F)
      run(50)
    }
    quench()
    expect(player.flask.charges).toBe(1)
    expect(player.flaskLock).toBe(1_800 - 35)
    quench()
    expect(player.flask.charges).toBe(1)
    run(1_700)
    quench()
    expect(player.flask.charges).toBe(2)
    expect(of('flaskCharged')).toMatchObject([{ left: 1 }, { left: 2 }])
  })

  test('#27 가득이면 채우지도 잠그지도 않는다', () => {
    const { player, step, run, foe, heat, of } = open()
    foe(1.5)
    heat(1_000)
    step(F)
    run(TO_PLUNGE)
    expect(player).toMatchObject({ flaskLock: 0, flask: { charges: 3 } })
    expect(of('flaskCharged')).toEqual([])
  })
})

describe('끓음', () => {
  test('12 m 안에 적이 있으면 360틱 흐르고, 넘기면 열기 0과 60틱 경직이다', () => {
    const { player, run, foe, heat, of } = open()
    foe(11.9)
    heat(1_000)
    expect(of('boilOpened')).toHaveLength(1)
    run(359)
    expect(player).toMatchObject({ heat: 1_000, boilLeft: 1, boil: { state: 'running' } })
    run(1)
    expect(player).toMatchObject({ heat: 0, motion: 'stagger', boil: { state: 'none', left01: 0 } })
    expect(of('boilEnded')).toMatchObject([{ reason: 'fizzle' }])
    run(60)
    expect(player.motion).toBe('stagger')
    run(1)
    expect(player.motion).toBe('idle')
  })

  test('완전 담금: 9W, 반경 6 m, 3단계', () => {
    const { player, step, run, foe, heat, of } = open()
    const target = foe(1.5)
    target.health = target.healthMax = 1_000
    heat(1_000)
    run(100)
    step(F)
    expect(player.boil.state).toBe('quenching')
    run(TO_PLUNGE)
    expect(of('quenched')).toMatchObject([{ perfect: true, stage: 3, radius: 6 }])
    expect(of('hitLanded')[0].damage).toBeCloseTo(90, 9)
    expect(player).toMatchObject({ heat: 0, boil: { state: 'none' } })
    expect(of('boilEnded')).toMatchObject([{ reason: 'quench' }])
  })

  test('#4 창의 마지막 틱에 누른 F가 이기고 완전 담금이다', () => {
    const { player, step, run, foe, heat, of } = open()
    foe(1.5)
    heat(1_000)
    run(359)
    expect(player.boilLeft).toBe(1)
    step(F)
    expect(player).toMatchObject({ motion: 'quench', boilLeft: 1, heat: 1_000 })
    run(TO_PLUNGE)
    expect(of('quenched')).toMatchObject([{ perfect: true }])
    expect(of('boilEnded')).toMatchObject([{ reason: 'quench' }])
  })

  test('#5 취소되면 남은 시간부터 다시 흐른다', () => {
    const { player, step, run, foe, heat, of } = open()
    const target = foe(1.5)
    foe(6)
    heat(1_000)
    run(100)
    step(F)
    run(8)
    expect(player.boilLeft).toBe(260)
    target.health = 0
    run(1)
    expect(player).toMatchObject({ heat: 1_000, boil: { state: 'running' }, boilLeft: 259 })
    run(259)
    expect(of('boilEnded')).toMatchObject([{ reason: 'fizzle' }])
  })

  test('#6 적이 없어지면 창이 멈추고 120틱 뒤 식기 시작해 99.9에서 헛김 없이 끝난다', () => {
    const { player, run, foe, heat, of } = open()
    const target = foe(5)
    heat(1_000)
    run(100)
    target.health = 0
    run(1)
    expect(player).toMatchObject({ boil: { state: 'held' }, boilLeft: 260 })
    expect(of('boilHeld')).toHaveLength(1)
    run(120)
    expect(player).toMatchObject({ heat: 1_000, boil: { state: 'held' } })
    run(1)
    expect(player).toMatchObject({ heat: 999, motion: 'idle', boil: { state: 'none' } })
    expect(of('boilEnded')).toMatchObject([{ reason: 'cooled' }])
  })

  test('멈춘 사이 직접 적중이 있으면 유예를 새로 센다', () => {
    const { sim, player, run, heat } = open()
    heat(1_000)
    run(100)
    player.hitAt = sim.view.time.tick
    run(120)
    expect(player.heat).toBe(1_000)
    run(1)
    expect(player.heat).toBe(999)
  })

  test('멈춘 채 열리고, 적이 들어오면 남은 시간부터 흐르고 다시 고정된다', () => {
    const { player, run, foe, heat, of } = open()
    foe(12.1)
    heat(1_000)
    expect(of('boilOpened')).toHaveLength(1)
    expect(player.boil.state).toBe('held')
    run(60)
    expect(player.boilLeft).toBe(360)
    foe(5)
    run(1)
    expect(player).toMatchObject({ boil: { state: 'running' }, boilLeft: 359 })
    expect(of('boilResumed')).toHaveLength(1)
    run(300)
    expect(player.heat).toBe(1_000)
  })

  test('#12 곁종을 울리기 전에는 99에서 멈추고 끓지 않는다. 3단계지만 완전 담금은 아니다', () => {
    const { player, step, run, foe, heat, of } = open(createSimWorld({ def: WORLD_DEF }))
    foe(1.5)
    heat(1_000)
    expect(player).toMatchObject({ heat: 990, band: 'white', boil: { state: 'none' } })
    step(F)
    run(TO_PLUNGE)
    expect(of('quenched')).toMatchObject([{ heat: 990, stage: 3, perfect: false }])
  })

  test('#22 히트스톱 중에도 끓음, 뜨임, 재사용은 흐른다', () => {
    const { player, run, foe, heat } = open()
    foe(5)
    heat(1_000)
    player.tempers = [{ kind: 'keen', stage: 1, left: 1_200, total: 1_200, left01: 1 }]
    player.skills[0].cooldownLeft = 100
    player.freezeTicks = 11
    run(11)
    expect(player.frozen).toBe(true)
    expect(player.boilLeft).toBe(349)
    expect(player.tempers[0].left).toBe(1_189)
    expect(player.skills[0].cooldownLeft).toBe(89)
  })

  test('#23·24 슬로모 중 장판은 3틱에 1틱, 끓음 창은 매 틱 흐른다', () => {
    const { sim, player, step, run, foe, heat } = open()
    foe(1.5, 0, { medium: 'ash' })
    foe(5)
    // 구르는 자리에 막 닿을 예고를 가진 적
    const biter = foe(-1.2)
    biter.passive = false
    biter.aware = true
    heat(500)
    step(F)
    run(TO_PLUNGE)
    heat(1_000)
    const field = () => (sim.view.fields.find(({ alive }) => alive)?.left01 ?? 0) * 240
    const biting = () => {
      const hazard = sim.view.hazards.find(({ alive }) => alive)
      return hazard ? hazard.total - hazard.elapsed : 99
    }
    // 곁의 적이 때리기 직전에 제자리로 구른다
    for (let i = 0; biting() > 3; i++) {
      if (i > 200) throw new Error('공격하지 않는다')
      run(1)
    }
    step(ROLL)
    while (sim.view.time.worldTickSpan === 1) {
      if (player.motion !== 'roll') throw new Error('완벽 회피가 나지 않았다')
      run(1)
    }
    const before = { left: player.boilLeft, field: field() }
    run(23)
    expect(sim.view.time.worldTickSpan).toBe(3)
    expect(before.left - player.boilLeft).toBe(23)
    expect(before.field - field()).toBeCloseTo(7, 6)
  })

  test('#25 구르는 중의 헛김은 열기를 바로 0으로 하고 구르기가 끝난 뒤 60틱 굳는다', () => {
    const { player, step, run, foe, heat } = open()
    foe(5)
    heat(1_000)
    run(354)
    step(ROLL)
    run(5)
    expect(player).toMatchObject({ motion: 'roll', motionTick: 6, heat: 0, staggerLater: 60 })
    run(9)
    expect(player).toMatchObject({ motion: 'roll', motionTick: 15 })
    run(1)
    expect(player).toMatchObject({ motion: 'stagger', motionTick: 1, motionTicks: 60 })
  })

  test('#25 모으던 강공격은 헛김에 그 자리에서 끊긴다', () => {
    const { player, step, run, foe, heat } = open()
    foe(5)
    heat(1_000)
    run(350)
    step({ type: 'heavy', phase: 'press' })
    expect(player.motion).toBe('charge')
    run(9)
    expect(player.motion).toBe('stagger')
  })

  test('#26 굳셈이 있어도 헛김에는 굳는다', () => {
    const { player, run, foe, heat } = open()
    foe(5)
    heat(1_000)
    player.tempers = [{ kind: 'hard', stage: 3, left: 1_200, total: 1_200, left01: 1 }]
    run(360)
    expect(player.motion).toBe('stagger')
  })

  test('100 아래로 내려갔다가 다시 닿으면 새 창이 열린다', () => {
    const { player, step, run, foe, heat, of } = open()
    foe(5)
    heat(1_000)
    run(200)
    step(C)
    heat(1_000)
    expect(of('boilOpened')).toHaveLength(2)
    expect(player.boilLeft).toBe(360)
  })

  test('#35 창의 길이가 540틱이면 남은 비율도 그 길이로 센다', () => {
    const { player, run, foe, heat, of } = open()
    foe(5)
    player.rules.boilTicks = 540
    heat(1_000)
    run(270)
    expect(player.boil.left01).toBeCloseTo(0.5, 9)
    run(269)
    expect(of('boilEnded')).toEqual([])
    run(1)
    expect(of('boilEnded')).toMatchObject([{ reason: 'fizzle' }])
  })

  test('죽으면 창이 닫힌다', () => {
    const { player, run, foe, heat, of } = open()
    foe(5)
    heat(1_000)
    player.health = 0
    run(1)
    expect(player.boil.state).toBe('none')
    expect(of('boilEnded')).toMatchObject([{ reason: 'death' }])
  })
})

describe('방울이 바꾸는 규칙', () => {
  test('#29 두벌 담금쇠로 끓음에 담그면 6.3W이고 50이 남고 끓음은 끝난다', () => {
    const { sim, player, step, run, foe, heat, of } = open()
    sim.applyPaused([{ type: 'wearRattle', ring: 0, rattle: 'rattle.twiceQuench' }])
    const target = foe(1.5)
    target.health = target.healthMax = 1_000
    heat(1_000)
    step(F)
    run(TO_PLUNGE)
    expect(of('hitLanded')[0].damage).toBeCloseTo(63, 9)
    expect(player).toMatchObject({ heat: 500, boil: { state: 'none' } })
    heat(1_000)
    expect(of('boilOpened')).toHaveLength(2)
  })

  test('#30 절반이 나누어떨어지지 않으면 0.1 단위에서 버린다', () => {
    const { sim, player, step, run, foe, heat } = open()
    sim.applyPaused([{ type: 'wearRattle', ring: 0, rattle: 'rattle.twiceQuench' }])
    foe(1.5)
    heat(255)
    step(F)
    run(TO_PLUNGE)
    expect(player.heat).toBe(127)
  })

  test('#28 감쇠의 바닥은 시간 감쇠에만 듣는다', () => {
    const { player, step, run, foe, heat } = open()
    player.rules.decayFloor = 250
    heat(260)
    run(400)
    expect(player.heat).toBe(250)
    step(C)
    expect(player.heat).toBe(0)
    run(40)
    foe(1.5)
    heat(260)
    step(F)
    run(TO_PLUNGE)
    expect(player.heat).toBe(0)
  })

  test('#32 사거리와 처형 문턱의 배수가 바뀐다', () => {
    const { player, step, foe, heat } = open()
    player.rules.quenchRange = 7
    player.rules.executeMul = 0.8
    const target = foe(7, 0, { health: 0.25 })
    heat(500)
    step()
    expect(player.quenchTarget).not.toBeNull()
    expect(target.executable).toBe(false)
    target.health = target.healthMax * 0.24
    step()
    expect(target.executable).toBe(true)
  })
})

describe('같은 틱에 겹친 일(06의 6.4절)', () => {
  test('내 타격으로 죽은 적의 다 찬 예고는 나가지 않는다', () => {
    const { ctx, events, player, items } = context()
    const { start } = arena.def
    const index = spawnEnemy(ctx, {
      ...{ id: 'enemy.shambler', x: start.x + 1.2, z: start.z, level: 1 },
      ...{ medium: 'ash', aware: true, passive: false },
    })
    const enemy = items[index]
    enemy.health = 1
    enemy.hazard = startHazard(ctx, index, 'attack.shamblerSwipe' as AttackId)
    const hazard = enemy.hazard && ctx.state.hazards.get(enemy.hazard)
    if (!hazard) throw new Error('예고가 없다')
    hazard.elapsed = hazard.total - 1
    ctx.bodies.rebuild()
    player.motion = 'light1'
    player.motionTick = 12
    player.motionTicks = 24
    player.swing = {
      ...{ kind: 'light', step: 0, head: 'head.pick' },
      ...{ facing: 0, hitTick: 12, heavyRules: false },
    }
    resolvePlayerHits(ctx)
    resolveEnemyHits(ctx)
    expect(enemy.health).toBeLessThanOrEqual(0)
    expect(player.health).toBe(player.healthMax)
    const types = events.map(({ type }) => type)
    expect(types).toContain('telegraphCancelled')
    expect(types).not.toContain('attackStruck')
  })

  test('약공격으로 100에 닿은 틱부터 감소를 무시한다', () => {
    const { player, step, run, foe, heat, of } = open()
    foe(1.8, 0, { enemy: 'enemy.lunger' })
    heat(980)
    player.hitAt = -100_000
    step({ type: 'light', down: true }, { type: 'light', down: false })
    run(11)
    expect(of('hitLanded')).toHaveLength(1)
    expect(player).toMatchObject({ heat: 1_000, boilLeft: 359 })
  })

  test('완벽 회피로 100에 닿아도 창이 열린다', () => {
    const { ctx, events, player } = context()
    player.heat = 950
    player.motion = 'roll'
    player.motionTick = 9
    hitPlayer(ctx, { damage: 1, level: 1, facing: 0, ground: false })
    expect(player.heat).toBe(1_000)
    expect(events.map(({ type }) => type)).toContain('boilOpened')
  })
})

test('담글 수 있는 적은 살아 있는 적뿐이다', () => {
  const { foe } = open()
  const target = foe(3)
  expect(canQuench(target)).toBe(true)
  target.health = 0
  expect(canQuench(target)).toBe(false)
})

test.each([1, 2, 3])(
  '무작위 1만 틱에서 불변식이 지켜진다(시드 %i)',
  { timeout: 20_000 },
  (seed) => {
    const world = createArenaWorld()
    const sim = createSim({ runSeed: seed, world })
    const player = sim.view.player as PlayerState
    const enemies = sim.view.enemies as readonly EnemyState[]
    const script = createRng(seed * 77)
    let quenched = 0
    let taken = -1
    for (let tick = 0; tick < 10_000; tick++) {
      const commands: Command[] = []
      const foe = enemies.find(({ isTarget }) => isTarget)
      if (tick % 15 === 0) {
        commands.push({ type: 'move', dir: nextInt(script, 9) as MoveDir })
        if (foe)
          commands.push({ type: 'aim', x: Math.round(foe.x * 32), z: Math.round(foe.z * 32) })
        commands.push({ type: 'light', down: nextFloat(script) < 0.8 })
      }
      if (nextFloat(script) < 0.02) commands.push(F)
      if (nextFloat(script) < 0.01) commands.push(ROLL)
      if (nextFloat(script) < 0.003) commands.push(C)
      if (nextFloat(script) < 0.004) commands.push({ type: 'debug', op: 'heat', value: 1_000 })
      if (player.motion === 'dead') commands.push({ type: 'revive' })
      sim.step(commands)

      const { heat, boil, tempers, quench } = player
      const events = sim.drainEvents()
      expect(Number.isInteger(heat) && heat >= 0 && heat <= 1_000).toBe(true)
      expect(Number.isFinite(player.x + player.z + player.health)).toBe(true)
      expect(tempers.length).toBeLessThanOrEqual(2)
      expect(new Set(tempers.map(({ kind }) => kind)).size).toBe(tempers.length)
      if (boil.state === 'running') {
        expect(heat).toBe(1_000)
        const near = enemies.some(
          (each) => each.isTarget && Math.hypot(each.x - player.x, each.z - player.z) <= 12,
        )
        expect(near).toBe(true)
      }
      if (boil.state === 'held') expect(heat).toBe(1_000)
      if (boil.state === 'quenching') expect(quench).not.toBeNull()
      for (const event of events) {
        if (event.type === 'quenchStarted') taken = event.heat
        if (event.type !== 'quenched') continue
        quenched += 1
        expect(heat).toBe(0)
        expect(event.heat).toBe(taken)
        expect(player.tempers.at(-1)?.kind).toBe(MEDIUMS[event.medium].temper)
      }
    }
    expect(quenched).toBeGreaterThan(5)
  },
)
