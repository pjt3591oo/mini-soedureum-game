// 지역마다의 적 스무 종(02의 9.8절): 다가오는 모양, 잠복, 예고, 함께 찌르기, 잇는 내리침, 웅덩이, 그물, 돌진, 구르는 덩이.
import { describe, expect, test } from 'vitest'
import { AILMENT_FROM_LEVEL, AILMENT_OF } from '../../data/effects.ts'
import { ATTACKS, type ReadyEnemyId, WAKE_TICKS } from '../../data/enemies.ts'
import {
  HOP,
  LOG_FLIGHT_TICKS,
  LURK,
  NET_FLIGHT_TICKS,
  RANKS,
  REGION_ENEMIES,
  SLAG_PUDDLE,
  SLICK_SLOW,
} from '../../data/regionFoes.ts'
import { FOE_FIELDS } from '../../data/streetFoes.ts'
import { WORLD_DEF } from '../../data/world/worldDef.ts'
import { distance } from '../../shared/math.ts'
import type { SimEvent } from '../../shared/types.ts'
import { damageEnemy } from '../combat/damage.ts'
import { createContext } from '../context.ts'
import { createState } from '../state.ts'
import { actPlayer } from '../systems/actPlayer.ts'
import { advanceClocks } from '../systems/advanceClocks.ts'
import { moveAll } from '../systems/moveAll.ts'
import { resolveEnemyHits } from '../systems/resolveEnemyHits.ts'
import { settleDeaths } from '../systems/settleDeaths.ts'
import { thinkEnemies } from '../systems/thinkEnemies.ts'
import { tickFieldsAndStatus } from '../systems/tickFieldsAndStatus.ts'
import { updateFlowField } from '../systems/updateFlowField.ts'
import { updateWorld } from '../systems/updateWorld.ts'
import { createSimWorld, type SimWorld } from '../world/world.ts'
import { onSlick } from './foeFields.ts'
import { spawnEnemy } from './spawn.ts'
import { hideAtHome } from './streetFoes.ts'

const openWorld = createSimWorld({ def: WORLD_DEF, area: { x: 290, z: 890, size: 100 } })
type Of<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>

function stage(world: SimWorld = openWorld) {
  const state = createState(3, world)
  let events: SimEvent[] = []
  const ctx = createContext(state, world, (event) => events.push(event))
  const { player } = state
  player.health = 1e9
  return {
    ...{ ctx, state, player },
    foe(id: ReadyEnemyId, dx: number, dz = 0, passive = false) {
      const index = spawnEnemy(ctx, {
        ...{ id, x: player.x + dx, z: player.z + dz, medium: 'water', level: 1 },
        ...{ aware: !passive, passive },
      })
      const enemy = state.enemies.items[index]
      enemy.modeTicks = WAKE_TICKS
      return enemy
    },
    step(): SimEvent[] {
      events = []
      advanceClocks(state)
      ctx.bodies.rebuild()
      updateFlowField(ctx)
      if (state.worldTicks) thinkEnemies(ctx)
      actPlayer(ctx)
      moveAll(ctx)
      if (state.worldTicks) {
        resolveEnemyHits(ctx)
        tickFieldsAndStatus(ctx)
      }
      settleDeaths(ctx)
      updateWorld(ctx)
      return events
    },
  }
}
const of = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((each): each is Of<T> => each.type === type)
function run(it: ReturnType<typeof stage>, ticks: number): SimEvent[][] {
  return Array.from({ length: ticks }, () => [...it.step()])
}

const IDS = Object.keys(REGION_ENEMIES) as (keyof typeof REGION_ENEMIES)[]

test.each(IDS)('%s: 다가와 예고를 다 보이고 플레이어를 친다', (id) => {
  const it = stage()
  it.foe(id, 7, 1)
  const ticks = run(it, 600)
  const from = ticks.findIndex((each) => of(each, 'telegraphStarted').length > 0)
  // 쏘는 적은 날아간 줄기가 판정한다
  const shoots = id === 'enemy.icicleBack' || id === 'enemy.slagRoller'
  const to = ticks.findIndex(
    (each) => of(each, shoots ? 'projectileFired' : 'attackStruck').length > 0,
  )
  const [mark] = of(ticks[from] ?? [], 'telegraphStarted')
  expect(mark).toMatchObject({ ground: true })
  expect(to - from).toBeGreaterThanOrEqual(mark.ticks - 1)
  const hits = shoots
    ? of(ticks.flat(), 'playerHurt').length
    : of(ticks.flat(), 'attackStruck').filter(({ hit }) => hit).length
  expect(hits).toBeGreaterThan(0)
})

test.each(IDS)('%s: 플레이어와 똑같은 자리에 겹쳐 서도 자리가 수로 남는다', (id) => {
  const it = stage()
  const pack = [it.foe(id, 0), it.foe(id, 0), it.foe(id, 0)]
  for (const each of pack) Object.assign(each, { x: it.player.x, z: it.player.z })
  run(it, 200)
  for (const { x, z, facing } of pack) expect(Number.isFinite(x + z + facing)).toBe(true)
})

test('진흙뜀이: 뛰는 동안만 나아가고, 내려찍는 자리는 예고의 가운데다', () => {
  const it = stage()
  const hopper = it.foe('enemy.mudHopper', 9)
  let peak = 0
  for (let i = 0; i < 90; i++) {
    const { x, z } = hopper
    it.step()
    if (hopper.mode === 'windup') break
    const moved = distance(hopper, { x, z })
    if (hopper.aloft01 === undefined) expect(moved).toBeLessThan(0.02)
    peak = Math.max(peak, hopper.aloft01 ?? 0)
  }
  expect(peak).toBeGreaterThan(0.9 * HOP.height)
  for (let i = 0; i < 400; i++) {
    const [struck] = of(it.step(), 'attackStruck')
    if (!struck) continue
    expect(distance(hopper, struck)).toBeLessThan(0.7)
    return
  }
  throw new Error('내려찍지 않았다')
})

test('숯개: 물고 나면 빠져나간다', () => {
  const it = stage()
  const hound = it.foe('enemy.charHound', 6)
  for (let i = 0; i < 400 && hound.restLeft === 0; i++) it.step()
  run(it, 70)
  expect(distance(hound, it.player)).toBeGreaterThan(3.5)
})

test('장작꾼: 예고를 놓은 때의 플레이어 자리에 던지고, 비켜서면 맞지 않는다', () => {
  const it = stage()
  it.foe('enemy.logThrower', 7.5)
  const { x, z } = it.player
  let thrown = 0
  for (let i = 0; i < 400; i++) {
    const events = it.step()
    const [mark] = of(events, 'telegraphStarted')
    if (mark) {
      expect(distance(mark, { x, z })).toBeLessThan(0.1)
      it.player.x -= 3
    }
    const [log] = of(events, 'logThrown')
    if (log) {
      thrown = i
      expect(distance({ x: log.toX, z: log.toZ }, { x, z })).toBeLessThan(0.1)
    }
    const [struck] = of(events, 'attackStruck')
    if (!struck) continue
    expect(struck.hit).toBe(false)
    expect(Math.abs(i - thrown - LOG_FLIGHT_TICKS)).toBeLessThanOrEqual(1)
    return
  }
  throw new Error('던지지 않았다')
})

describe('찌끼게', () => {
  test('쓰러진 자리에 웅덩이가 끓고, 함께 놓이는 수에 끝이 있다', () => {
    const it = stage()
    const pack = Array.from({ length: SLAG_PUDDLE.most + 3 }, (_, i) =>
      it.foe('enemy.slagCrab', 8 + i * 1.5, 0, true),
    )
    it.step()
    Object.assign(it.player, { x: pack[0].x, z: pack[0].z })
    for (const each of pack) {
      each.health = 0
      each.lastHit.source = 'light'
    }
    const marks = of(it.step(), 'telegraphStarted')
    expect(marks).toHaveLength(SLAG_PUDDLE.most)
    expect(marks[0].attack).toBe('foe.slagPuddle')
    const struck = of(run(it, SLAG_PUDDLE.ticks + 1).flat(), 'attackStruck')
    expect(struck).toHaveLength(SLAG_PUDDLE.most)
    expect(struck.some(({ hit }) => hit)).toBe(true)
    expect(it.state.hazards.items.some(({ alive }) => alive)).toBe(false)
  })
})

test('서리방울: 고리의 빈 안쪽은 맞지 않고, 고리에 맞으면 열기가 식는다', () => {
  const ringAt = (away: number) => {
    const it = stage()
    const bell = it.foe('enemy.frostBell', 2.2)
    for (let i = 0; i < 300 && bell.mode !== 'windup'; i++) it.step()
    it.player.x = bell.x - away
    it.player.z = bell.z
    it.player.heat = 600
    const [struck] = of(run(it, 70).flat(), 'attackStruck')
    expect(struck.inner).toBe(ATTACKS['attack.frostRing'].inner)
    return { hit: struck.hit, heat: it.player.heat }
  }
  expect(ringAt(1.1).hit).toBe(false)
  const hurt = ringAt(2.4)
  expect(hurt.hit).toBe(true)
  expect(hurt.heat).toBeLessThanOrEqual(600 - ATTACKS['attack.frostRing'].chill)
})

test('바람연: 플레이어를 지나 반대쪽으로 빠져나간다', () => {
  const it = stage()
  const kite = it.foe('enemy.galeKite', 6)
  for (let i = 0; i < 400 && kite.mode !== 'windup'; i++) it.step()
  const from = { x: kite.x, z: kite.z }
  run(it, 80)
  expect(distance(kite, from)).toBeGreaterThan(5)
})

test('거푸집 병사: 줄을 지어 서고 여럿이 같은 틱에 내지른다', () => {
  const it = stage()
  const pack = Array.from({ length: 5 }, (_, i) => it.foe('enemy.castGuard', 9 + i, (i % 3) - 1))
  let together = 0
  for (let i = 0; i < 500; i++) {
    together = Math.max(together, of(it.step(), 'telegraphStarted').length)
  }
  expect(together).toBeGreaterThan(1)
  expect(together).toBeLessThanOrEqual(RANKS.joins + 1)
  for (const each of pack) expect(distance(each, it.player)).toBeLessThan(5)
})

test('큰메꾼: 두 번 내리치고 둘째가 더 넓다. 쓰러지면 이어지지 않는다', () => {
  const it = stage()
  it.foe('enemy.sledger', 3)
  const struck = of(run(it, 260).flat(), 'attackStruck')
  expect(struck.slice(0, 2).map(({ attack }) => attack)).toEqual([
    'attack.sledgeFirst',
    'attack.sledgeSecond',
  ])
  const [first, second] = struck.map(({ shape }) => (shape.kind === 'circle' ? shape.radius : 0))
  expect(second).toBeGreaterThan(first)
  expect(it.state.tokens.melee).toBeLessThanOrEqual(1)
})

/** 무리의 자리에서 깨어난 것처럼 숨긴다. 전투 방에는 땅이 없다 */
function lurk(it: ReturnType<typeof stage>, id: keyof typeof LURK, away: number) {
  const foe = it.foe(id, away)
  Object.assign(foe, { aware: false, mode: 'idle' })
  hideAtHome(foe)
  return foe
}

test('물밑이: 잠긴 동안 때릴 수 없고 알림을 듣지 않는다. 다가가면 솟아 후린다', () => {
  const it = stage()
  const { wake, ticks } = LURK['enemy.mireLurker']
  const foe = lurk(it, 'enemy.mireLurker', wake + 2)
  foe.aware = true
  run(it, 60)
  expect(foe).toMatchObject({ hidden: true, isTarget: false, aware: false, motion: 'sunk' })
  it.player.x += 3
  const [risen] = of(it.step(), 'handRisen')
  expect(risen).toMatchObject({ by: 'enemy.mireLurker', ticks })
  expect(foe).toMatchObject({ hidden: false, isTarget: true, motion: 'rise' })
  const from = { x: foe.x, z: foe.z }
  expect(of(run(it, ticks - 2).flat(), 'telegraphStarted')).toHaveLength(0)
  expect(foe).toMatchObject(from)
  expect(of(run(it, 400).flat(), 'attackStruck').some(({ hit }) => hit)).toBe(true)
})

test('그루터기: 드러난 채 서 있고, 멀리서 맞아도 깬다', () => {
  const it = stage()
  const { wake } = LURK['enemy.stumpling']
  const foe = lurk(it, 'enemy.stumpling', wake + 3)
  const { x, z } = foe
  foe.aware = true
  run(it, 60)
  expect(foe).toMatchObject({ dormant: true, isTarget: true, aware: false, motion: 'sunk', x, z })
  const index = it.state.enemies.items.indexOf(foe)
  const blow = { amount: 0.01, source: 'light', step: 0, critical: false, facing: 0 } as const
  damageEnemy(it.ctx, index, blow)
  expect(of(it.step(), 'handRisen')).toHaveLength(1)
  expect(foe.dormant).toBeUndefined()
  run(it, 120)
  expect(distance(foe, { x, z })).toBeGreaterThan(0.5)
})

test('돌아가 플레이어를 잊은 물밑이는 다시 잠긴다', () => {
  const it = stage()
  const foe = lurk(it, 'enemy.mireLurker', 5)
  it.step()
  expect(foe.hidden).toBe(false)
  it.player.x -= 40
  Object.assign(foe, { aware: false, mode: 'idle', motion: 'idle' })
  it.step()
  expect(foe).toMatchObject({ hidden: true, motion: 'sunk' })
})

test('기름거머리: 쓰러진 자리에 기름이 남고 수에 끝이 있으며 시간이 지나면 마른다', () => {
  const it = stage()
  const { most, ticks } = FOE_FIELDS.oilSlick
  const pack = Array.from({ length: most + 4 }, (_, i) =>
    it.foe('enemy.oilLeech', 6 + i * 0.9, 0, true),
  )
  it.step()
  for (const each of pack) {
    each.health = 0
    each.lastHit.source = 'light'
  }
  it.step()
  const slicks = () => it.state.foeFields?.items.filter(({ alive }) => alive) ?? []
  expect(slicks()).toHaveLength(most)
  expect(slicks().every(({ kind }) => kind === 'oilSlick')).toBe(true)
  expect(onSlick(it.state)).toBe(false)
  const { health } = it.player
  Object.assign(it.player, { x: slicks()[0].x, z: slicks()[0].z })
  expect(onSlick(it.state)).toBe(true)
  expect(SLICK_SLOW).toBeGreaterThan(0)
  run(it, ticks + 1)
  expect(slicks()).toHaveLength(0)
  expect(it.player.health).toBe(health)
})

test('고드름등: 세 줄기가 벌어져 함께 날고, 예고의 부채꼴 안에 든다', () => {
  const it = stage()
  const foe = it.foe('enemy.icicleBack', 5.5)
  for (let i = 0; i < 400; i++) {
    const shots = of(it.step(), 'projectileFired')
    expect(it.state.tokens.melee).toBe(0)
    if (shots.length === 0) continue
    expect(shots).toHaveLength(3)
    expect(it.state.tokens.shoot).toBe(1)
    const { shape, projectile } = ATTACKS['attack.icicleFan']
    const { count, degrees } = projectile.fan
    expect((count - 1) * degrees).toBeLessThan(shape.degrees)
    const facings = it.state.projectiles.items
      .filter(({ alive }) => alive)
      .map(({ facing }) => facing - foe.facing)
    expect(new Set(facings.map((each) => each.toFixed(3))).size).toBe(3)
    return
  }
  throw new Error('쏘지 않았다')
})

test('기중쇠: 떠올랐다가 예고의 가운데에 떨어지고, 맞은 플레이어를 온 쪽으로 끈다', () => {
  const it = stage()
  const hook = it.foe('enemy.craneHook', 5)
  let peak = 0
  let before = it.player.x
  for (let i = 0; i < 400; i++) {
    before = it.player.x
    const [struck] = of(it.step(), 'attackStruck')
    peak = Math.max(peak, hook.aloft01 ?? 0)
    if (!struck) continue
    expect(peak).toBeGreaterThan(0.9)
    expect(struck.hit).toBe(true)
    expect(distance(hook, struck)).toBeLessThan(0.7)
    run(it, 12)
    expect(hook.aloft01).toBeUndefined()
    expect(it.player.x - before).toBeGreaterThan(1)
    expect(it.player.x - before).toBeLessThan(2)
    return
  }
  throw new Error('떨어지지 않았다')
})

test('그물꾼: 예고를 놓은 때의 플레이어 자리에 그물이 덮이고, 비켜서면 걸리지 않는다', () => {
  const throwAt = (step: number) => {
    const it = stage()
    const foe = it.foe('enemy.netCaster', 6.5)
    const { x, z } = it.player
    let thrown = 0
    for (let i = 0; i < 400; i++) {
      const events = it.step()
      const [mark] = of(events, 'telegraphStarted')
      if (mark) {
        expect(distance(mark, { x, z })).toBeLessThan(0.1)
        expect(distance(foe, it.player)).toBeGreaterThan(3)
        it.player.x -= step
      }
      const [net] = of(events, 'logThrown')
      if (net) {
        thrown = i
        expect(net).toMatchObject({ attack: 'attack.netThrow', ticks: NET_FLIGHT_TICKS })
        expect(distance({ x: net.toX, z: net.toZ }, { x, z })).toBeLessThan(0.1)
      }
      const [struck] = of(events, 'attackStruck')
      if (!struck) continue
      expect(Math.abs(i - thrown - NET_FLIGHT_TICKS)).toBeLessThanOrEqual(1)
      return struck.hit
    }
    throw new Error('던지지 않았다')
  }
  expect(throwAt(0)).toBe(true)
  expect(throwAt(3)).toBe(false)
  // 못골의 레벨에서는 다른 상태처럼 걸리지 않는다
  expect(AILMENT_OF['attack.netThrow']?.id).toBe('ailment.slow')
  expect(AILMENT_FROM_LEVEL).toBeGreaterThan(2)
})

test('가지뿔이: 곧게 들이받고, 빗나가면 훨씬 오래 멈춘다', () => {
  const charge = (dodge: boolean) => {
    const it = stage()
    const horn = it.foe('enemy.branchHorn', 6)
    for (let i = 0; i < 400 && horn.mode !== 'windup'; i++) it.step()
    const from = { x: horn.x, z: horn.z }
    if (dodge) it.player.z += 4
    let hit = false
    let still = 0
    for (let i = 0; i < 300 && horn.attack; i++) {
      hit ||= of(it.step(), 'attackStruck').some((each) => each.hit)
      if (horn.mode === 'recover') still += 1
    }
    return { hit, still, far: distance(horn, from) }
  }
  const [met, missed] = [charge(false), charge(true)]
  expect(met.hit).toBe(true)
  expect(missed.hit).toBe(false)
  expect(missed.far).toBeGreaterThan(7)
  expect(missed.still).toBeGreaterThan(1.8 * met.still)
})

test('찌끼굴림이: 덩이가 띠를 따라 느리게 나아가며 치고, 옆으로 비키면 지나간다', () => {
  const roll = (dodge: boolean) => {
    const it = stage()
    const foe = it.foe('enemy.slagRoller', 6.5)
    for (let i = 0; i < 400 && it.state.projectiles.items.every(({ alive }) => !alive); i++) {
      it.step()
    }
    const [ball] = it.state.projectiles.items.filter(({ alive }) => alive)
    expect(ball.id).toBe('attack.ballRoll')
    if (dodge) it.player.z += 2.5
    const away = distance(foe, it.player)
    const { speed } = ATTACKS['attack.ballRoll'].projectile
    let hurtAt = 0
    let far = 0
    for (let i = 1; i <= 90 && ball.alive; i++) {
      const { x, z } = ball
      const events = it.step()
      if (of(events, 'playerHurt').length > 0) hurtAt = i
      if (!ball.alive) break
      expect(distance(ball, { x, z })).toBeCloseTo(speed / 60, 3)
      far = distance(ball, foe)
    }
    return { hurtAt, far, away }
  }
  const { hurtAt, away } = roll(false)
  // 판정은 덩이가 닿을 때다. 쏜 틱이 아니다
  expect(hurtAt).toBeGreaterThan(((away - 1.4) / 9) * 60)
  const passed = roll(true)
  expect(passed.hurtAt).toBe(0)
  expect(passed.far).toBeGreaterThan(9)
})

test('성에다리: 앞의 좁은 띠를 찍고, 맞으면 열기가 식는다', () => {
  const stab = (aside: number) => {
    const it = stage()
    const foe = it.foe('enemy.rimeStilt', 3)
    for (let i = 0; i < 300 && foe.mode !== 'windup'; i++) it.step()
    it.player.z += aside
    it.player.heat = 600
    const [struck] = of(run(it, 60).flat(), 'attackStruck')
    return { hit: struck.hit, heat: it.player.heat }
  }
  const hurt = stab(0)
  expect(hurt.hit).toBe(true)
  expect(hurt.heat).toBeLessThanOrEqual(600 - ATTACKS['attack.stiltStab'].chill)
  expect(stab(1.4).hit).toBe(false)
})

test('입거푸집: 뛰는 동안만 나아가고, 덥석 문 자리는 몸의 앞이다', () => {
  const it = stage()
  const maw = it.foe('enemy.moldMaw', 9)
  let peak = 0
  for (let i = 0; i < 500; i++) {
    const { x, z } = maw
    const [struck] = of(it.step(), 'attackStruck')
    if (maw.mode === 'chase' && maw.aloft01 === undefined) {
      expect(distance(maw, { x, z })).toBeLessThan(0.02)
    }
    peak = Math.max(peak, maw.aloft01 ?? 0)
    if (!struck) continue
    expect(peak).toBeGreaterThan(0.9 * HOP.height)
    expect(maw.aloft01).toBeUndefined()
    expect(distance(maw, struck)).toBeCloseTo(ATTACKS['attack.moldSnap'].forward, 2)
    expect(struck.hit).toBe(true)
    return
  }
  throw new Error('물지 않았다')
})
