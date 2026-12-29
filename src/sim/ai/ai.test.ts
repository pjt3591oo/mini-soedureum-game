import { describe, expect, test } from 'vitest'
import { ATTACKS, attackOf, type ReadyEnemyId, TOKENS, WAKE_TICKS } from '../../data/enemies.ts'
import { WORLD_DEF } from '../../data/world/worldDef.ts'
import { angleDelta, distance } from '../../shared/math.ts'
import { createRng, nextFloat, nextInt } from '../../shared/rng.ts'
import type { MoveDir, SimEvent } from '../../shared/types.ts'
import { createArenaWorld } from '../arena/world.ts'
import { damageEnemy } from '../combat/damage.ts'
import { addStatus, displace } from '../combat/status.ts'
import { createContext } from '../context.ts'
import { pressIntent } from '../player/intent.ts'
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
import { distanceToCollider } from '../world/collide.ts'
import { type Collider, createSimWorld, type SimWorld } from '../world/world.ts'
import { insideFrame } from './attacks.ts'
import type { EnemyState } from './enemyState.ts'
import { spawnEnemy } from './spawn.ts'

const { start } = WORLD_DEF
const area = { x: 290, z: 890, size: 100 }
const openWorld = createSimWorld({ def: WORLD_DEF, area })
type Of<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>

/** sim.ts와 같은 순서로 돌리되, 플레이어의 타격이 들어갈 8단계에 `strike`를 끼운다 */
function stage(world: SimWorld = openWorld, runSeed = 3) {
  const state = createState(runSeed, world)
  let events: SimEvent[] = []
  const ctx = createContext(state, world, (event) => events.push(event))
  const { player } = state
  player.health = 1e9
  return {
    ctx,
    state,
    player,
    enemies: state.enemies.items,
    /** 플레이어에게서 (dx, dz)만큼 떨어진 곳에 깨어 있는 적을 세운다 */
    foe(id: ReadyEnemyId, dx: number, dz = 0, awake = true) {
      const at = { x: player.x + dx, z: player.z + dz }
      const index = spawnEnemy(ctx, {
        ...{ id, ...at, medium: 'water', level: 1, aware: true, passive: false },
      })
      if (awake) state.enemies.items[index].modeTicks = WAKE_TICKS
      return state.enemies.items[index]
    },
    step(strike?: () => void): SimEvent[] {
      events = []
      advanceClocks(state)
      ctx.bodies.rebuild()
      updateFlowField(ctx)
      if (state.worldTicks) thinkEnemies(ctx)
      actPlayer(ctx)
      moveAll(ctx)
      strike?.()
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
type Stage = ReturnType<typeof stage>

/** `type`이 나올 때까지 돌리고 그 이벤트를 돌려준다 */
function until<T extends SimEvent['type']>({ step }: Stage, type: T, most = 1_200): Of<T> {
  for (let i = 0; i < most; i++) {
    const found = step().find((event) => event.type === type)
    if (found) return found as Of<T>
  }
  throw new Error(`${most}틱 안에 ${type}이 나오지 않았다`)
}

describe('공격의 시간표', () => {
  test.each<[ReadyEnemyId, number]>([
    ['enemy.shambler', 1.7],
    ['enemy.lidbearer', 1.7],
    ['enemy.lunger', 6],
  ])('%s: 예고가 다 찬 틱에 한 번 판정하고 회수와 쉼을 지킨다', (id, away) => {
    const it = stage()
    const enemy = it.foe(id, away)
    for (let n = 0; n < 6; n++) {
      const { attack, tick, ticks, ground } = until(it, 'telegraphStarted')
      const def = attackOf(attack as Parameters<typeof attackOf>[0])
      expect(ticks).toBe(def.windupTicks)
      expect(ground).toBe(def.groundTelegraph)
      if (ground) expect(ticks).toBeGreaterThanOrEqual(36)
      expect(enemy).toMatchObject({ mode: 'windup', motion: `${attack}.windup`, motionTick: 1 })
      expect(it.state.tokens.melee).toBe(1)

      const struck = until(it, 'attackStruck')
      expect(struck).toMatchObject({ attack, hit: true })
      // 시작한 틱을 1로 세어 예고 틱째다
      expect(struck.tick - tick + 1).toBe(def.windupTicks)
      expect(it.player.hurtAt).toBe(struck.tick)
      expect(it.player.motion).toBe(ground ? 'stagger' : 'idle')

      it.step()
      expect(enemy).toMatchObject({ mode: 'strike', motionTick: 1, motionTicks: def.strikeTicks })
      for (let i = 0; i < def.strikeTicks; i++) it.step()
      expect(enemy).toMatchObject({ mode: 'recover', motionTicks: def.recoverTicks })
      for (let i = 0; i < def.recoverTicks - 1; i++) it.step()
      expect(enemy.mode).toBe('recover')
      expect(it.state.tokens.melee).toBe(1)
      it.step()
      expect(it.state.tokens.melee).toBe(0)
      expect(enemy.restLeft).toBe(def.restTicks)
    }
  })

  test('비틀쇠는 넷에 하나꼴로 내려친다', () => {
    const it = stage()
    it.foe('enemy.shambler', 1.7)
    let slams = 0
    for (let n = 0; n < 400; n++) {
      if (until(it, 'telegraphStarted').attack === 'attack.shamblerSlam') slams += 1
    }
    expect(slams / 400).toBeGreaterThan(0.19)
    expect(slams / 400).toBeLessThan(0.31)
  })

  test('나타난 뒤 40틱은 움직이지도 때리지도 않는다', () => {
    const it = stage()
    const enemy = it.foe('enemy.shambler', 1.7, 0, false)
    const { x, z } = enemy
    for (let i = 1; i < WAKE_TICKS; i++) expect(it.step()).toEqual([])
    expect([enemy.x, enemy.z]).toEqual([x, z])
    until(it, 'telegraphStarted', 5)
  })

  test('예고의 도형은 시작할 때 고정되어, 걸어서 비키면 맞지 않는다', () => {
    const it = stage()
    const enemy = it.foe('enemy.lunger', 6)
    until(it, 'telegraphStarted')
    const { facing } = enemy
    it.player.moveDir = 3
    const struck = until(it, 'attackStruck')
    expect(struck).toMatchObject({ hit: false, facing })
    expect(it.player.health).toBe(1e9)
  })
})

describe('튐쇠의 돌진', () => {
  test('예고가 차기 7틱 전에 뛰어 12틱에 7 m를 가고, 빗나가면 60틱 멈춘다', () => {
    const it = stage()
    const enemy = it.foe('enemy.lunger', 6)
    until(it, 'telegraphStarted')
    it.player.moveDir = 3
    const from = { x: enemy.x, z: enemy.z }
    const gone = () => Math.hypot(enemy.x - from.x, enemy.z - from.z)
    for (let i = 0; i < 28; i++) it.step()
    expect(gone()).toBe(0)
    until(it, 'attackStruck', 7)
    expect(gone()).toBeCloseTo((7 * 7) / 12, 6)
    for (let i = 0; i < 12; i++) it.step()
    expect(gone()).toBeCloseTo(7, 6)
    it.step()
    expect(enemy).toMatchObject({ mode: 'recover', motionTicks: 60 })
  })

  test.each([1.5, 3, 4, 5, 6.4])(
    '%f m 앞의 플레이어는 몸이 닿는 때와 3틱 넘게 어긋나지 않게 맞는다',
    (away) => {
      const it = stage()
      // 할퀴기를 고르면 다시 세운다
      let contact = -1
      let struck = -1
      const enemy = it.foe('enemy.lunger', away)
      for (let i = 0; i < 4_000 && struck < 0; i++) {
        if (enemy.mode !== 'windup') {
          contact = -1
          Object.assign(enemy, { x: it.player.x + away, z: it.player.z })
        }
        const events = it.step()
        const dashing = enemy.attack === 'attack.lungerDash'
        const touching = distance(enemy, it.player) <= enemy.radius + 0.4 + 1e-9
        if (dashing && touching && contact < 0) contact = it.state.tick
        const hit = events.find((each) => each.type === 'attackStruck')
        if (hit && dashing) struck = hit.tick
      }
      for (let i = 0; i < 8 && contact < 0; i++) {
        it.step()
        if (distance(enemy, it.player) <= enemy.radius + 0.4 + 1e-9) contact = it.state.tick
      }
      expect(struck).toBeGreaterThan(0)
      expect(contact).toBeGreaterThan(0)
      if (away >= 3) expect(Math.abs(contact - struck)).toBeLessThanOrEqual(4)
      else expect(contact).toBeLessThanOrEqual(struck)
    },
  )

  test('벽 뒤의 플레이어는 맞지 않고 돌진은 벽에서 선다', () => {
    const wall: Collider = {
      ...{ kind: 'box', x: start.x + 1.5, z: start.z, halfX: 0.3, halfZ: 0.6, facing: 0 },
      ...{ bottom: 0, top: 4, gate: null },
    }
    const it = stage(createSimWorld({ def: WORLD_DEF, area, colliders: [wall] }))
    it.player.z += 3
    const enemy = it.foe('enemy.lunger', 5, 0)
    until(it, 'telegraphStarted')
    // 예고 중에 플레이어가 벽 뒤로 들어간 것으로 친다
    it.player.x = start.x
    it.player.z = start.z
    const hazard = it.state.hazards.items.find(({ alive }) => alive)
    if (!hazard) throw new Error('예고가 없다')
    Object.assign(enemy, { x: start.x + 5, z: start.z, facing: Math.PI })
    Object.assign(hazard, { x: start.x + 5, z: start.z, facing: Math.PI })
    expect(until(it, 'attackStruck').hit).toBe(false)
    for (let i = 0; i < 13; i++) it.step()
    expect(enemy.x).toBeGreaterThan(start.x + 2.2)
  })

  test('판정 직전 9틱 안에 구르면 완벽 회피다. 24틱 동안 적과 예고가 3틱에 1틱 흐른다', () => {
    const it = stage()
    it.foe('enemy.lunger', 6)
    const other = it.foe('enemy.lidbearer', -9)
    until(it, 'telegraphStarted')
    for (let i = 0; i < 28; i++) it.step()
    pressIntent(it.player, 'roll')
    it.player.moveDir = 3
    until(it, 'perfectDodge', 9)
    expect(it.player.health).toBe(1e9)
    expect(it.player.heat).toBe(100)
    const { modeTicks } = other
    for (let i = 0; i < 24; i++) it.step()
    expect(other.modeTicks - modeTicks).toBe(8)
    for (let i = 0; i < 6; i++) it.step()
    expect(other.modeTicks - modeTicks).toBeGreaterThanOrEqual(13)
  })
})

describe('끊김', () => {
  test.each([
    ['경직', (it: Stage) => addStatus(it.enemies[0], 'status.stagger', 14)],
    ['넉백', (it: Stage) => displace(it.enemies[0], 4, 0, 12)],
  ])('%s은 같은 틱에 다 찬 예고도 지우고 토큰을 돌려준다', (_, strike) => {
    const it = stage()
    const enemy = it.foe('enemy.shambler', 1.7)
    const { ticks } = until(it, 'telegraphStarted')
    for (let i = 0; i < ticks - 2; i++) it.step()
    const types = it
      .step(() => {
        strike(it)
        enemy.freezeTicks = 5
      })
      .map(({ type }) => type)
    expect(types).toContain('telegraphCancelled')
    expect(types).not.toContain('attackStruck')
    // 히트스톱이 풀리기를 기다리지 않는다
    it.step()
    expect(enemy).toMatchObject({ mode: 'disabled', motion: 'stagger', hazard: null, token: null })
    expect(it.state.tokens.melee).toBe(0)
    until(it, 'telegraphStarted')
  })

  test('경직이 겹치면 움찔이 처음부터 다시 나온다', () => {
    const it = stage()
    const enemy = it.foe('enemy.shambler', 1.7)
    it.step(() => addStatus(enemy, 'status.stagger', 14))
    for (let i = 0; i < 8; i++) it.step()
    expect(enemy.motionTick).toBe(8)
    it.step(() => addStatus(enemy, 'status.stagger', 14))
    it.step()
    expect(enemy).toMatchObject({ motion: 'stagger', motionTick: 1 })
  })

  test('주인이 히트스톱으로 멈추면 예고도 그만큼 멈춘다', () => {
    const it = stage()
    const enemy = it.foe('enemy.lidbearer', 1.7)
    const { tick, ticks } = until(it, 'telegraphStarted')
    it.step(() => {
      enemy.freezeTicks = 5
    })
    expect(until(it, 'attackStruck').tick - tick + 1).toBe(ticks + 5)
  })

  test('돌진하다 경직되면 그 자리에 선다', () => {
    const it = stage()
    const enemy = it.foe('enemy.lunger', 6)
    until(it, 'attackStruck')
    for (let i = 0; i < 4; i++) it.step()
    it.step(() => addStatus(enemy, 'status.stagger', 20))
    const { x } = enemy
    for (let i = 0; i < 10; i++) it.step()
    // 플레이어와 겹친 몸을 떼는 만큼은 움직일 수 있다
    expect(Math.abs(enemy.x - x)).toBeLessThan(1)
    expect(it.state.tokens.melee).toBe(0)
  })
})

describe('감지와 화면 밖', () => {
  test('열기 0이면 10 m, 맞으면 거리와 무관하게 감지한다', () => {
    const it = stage()
    const near = it.foe('enemy.shambler', 9.5)
    const far = it.foe('enemy.shambler', -14)
    const hit = it.foe('enemy.shambler', 0, 18)
    for (const enemy of [near, far, hit]) enemy.aware = false
    it.step(() => {
      damageEnemy(it.ctx, 2, { amount: 1, source: 'light', step: 0, critical: false, facing: 0 })
    })
    for (let i = 0; i < 30; i++) it.step()
    expect([near.aware, far.aware, hit.aware]).toEqual([true, false, true])
    expect(far.mode).toBe('idle')
    it.player.heat = 1_000
    it.step()
    expect(far.aware).toBe(true)
  })

  test('나타난 자리에서 45 m를 벗어나면 돌아가 생명을 채운다', () => {
    const it = stage()
    const enemy = it.foe('enemy.lunger', 12)
    enemy.health = 1
    enemy.homeX = enemy.x + 36
    enemy.x -= 10
    it.step()
    expect(enemy).toMatchObject({ mode: 'return', aware: false })
    for (let i = 0; i < 700; i++) it.step()
    expect(enemy).toMatchObject({ mode: 'idle', aware: false, health: enemy.healthMax })
  })

  test('화면 안쪽 직사각형은 01의 4.6절 예와 같다', () => {
    const origin = { x: 0, z: 0 }
    expect(insideFrame(origin, { x: 14, z: 0 })).toBe(true)
    expect(insideFrame(origin, { x: 15, z: 0 })).toBe(false)
    expect(insideFrame(origin, { x: -7 * Math.SQRT1_2, z: 7 * Math.SQRT1_2 })).toBe(false)
  })

  test('화면 아래쪽에서 다 닿지 않아 다가와야 하는 근접 공격은 멀리 뻗는 것뿐이다', () => {
    // 쏘는 공격과 사슬은 멀리서 고르므로 직사각형이 따로 거른다(ai/needler.test.ts)
    const melee = Object.values(ATTACKS).filter(
      ({ id, token }) => token === 'melee' && id !== 'attack.chainPull',
    )
    /** 어느 방향에서나 화면 안쪽인가 */
    const isAlwaysSeen = (reach: number) =>
      Array.from({ length: 360 }, (_, i) => (i * Math.PI) / 180).every((angle) =>
        insideFrame({ x: 0, z: 0 }, { x: reach * Math.cos(angle), z: reach * Math.sin(angle) }),
      )
    const far = melee.filter(({ pick }) => !isAlwaysSeen(pick.max + 0.8)).map(({ id }) => id)
    expect(far).toEqual([
      ...['attack.lungerDash', 'attack.cartCharge', 'attack.wheeletDash', 'attack.kiteSwoop'],
      ...['attack.hornCharge', 'attack.handGrab', 'attack.sweepDrop'],
    ])
  })
})

describe('둘러싸기', () => {
  test('15체가 가만히 선 플레이어를 에워싸되 넷까지만, 서로 9틱 이상 벌려 때린다', () => {
    const it = stage(createArenaWorld({ foes: 15 }))
    const strikes: number[] = []
    let most = 0
    let widest = 0
    for (let tick = 0; tick < 3_600; tick++) {
      for (const event of it.step()) if (event.type === 'attackStruck') strikes.push(event.tick)
      most = Math.max(most, it.state.tokens.melee)
      if (tick < 900) continue
      const angles = it.enemies
        .filter(({ alive }) => alive)
        .map(({ x, z }) => Math.atan2(z - it.player.z, x - it.player.x))
      const hole = Math.max(
        ...angles.map((a) =>
          Math.min(
            ...angles
              .filter((b) => b !== a)
              .map((b) => (angleDelta(a, b) + 2 * Math.PI) % (2 * Math.PI)),
          ),
        ),
      )
      widest = Math.max(widest, hole)
    }
    expect(most).toBe(TOKENS.melee)
    expect(strikes.length).toBeGreaterThan(60)
    for (let i = 1; i < strikes.length; i++) {
      expect(strikes[i] - strikes[i - 1]).toBeGreaterThanOrEqual(9)
    }
    // 가장 넓은 빈틈도 90°가 안 된다
    expect(widest).toBeLessThan(Math.PI / 2)
  })
})

describe('1만 틱', () => {
  test.each([1, 2, 3])(
    '무작위로 때리고 구르고 죽여도 끼임, 새는 토큰, 남는 예고가 없다 (시드 %i)',
    (seed) => {
      const world = createArenaWorld({ foes: 8 + 10 * (seed - 1) })
      const it = stage(world, seed)
      const { state, player, enemies } = it
      const script = createRng(seed * 77)
      const pick = (count: number) => nextInt(script, count)
      /** 적마다 마지막으로 1 m 넘게 움직였거나 플레이어 곁에 있던 자리와 틱 */
      const seen = enemies.map(() => ({ gen: -1, x: 0, z: 0, tick: 0 }))
      const counts: Partial<Record<SimEvent['type'], number>> = {}
      let longest = 0

      /** 플레이어에게 더 가까운 동료와 몸이 거의 닿아 있다 */
      const queued = (enemy: EnemyState) =>
        enemies.some(
          (other) =>
            other !== enemy &&
            other.isTarget &&
            distance(other, enemy) < other.radius + enemy.radius + 0.35 &&
            distance(other, player) < distance(enemy, player),
        )

      const chaos = () => {
        const living = enemies.flatMap(({ isTarget }, i) => (isTarget ? [i] : []))
        if (living.length === 0) return
        const index = living[pick(living.length)]
        const enemy = enemies[index]
        const angle = nextFloat(script) * 2 * Math.PI
        switch (pick(16)) {
          case 0:
            enemy.freezeTicks = Math.max(enemy.freezeTicks, 11)
            displace(enemy, 4 * Math.cos(angle), 4 * Math.sin(angle), 12)
            break
          case 1:
            addStatus(enemy, 'status.stun', 60)
            break
          case 2:
            addStatus(enemy, 'status.slow', 120, 0.4)
            break
          case 3:
            damageEnemy(it.ctx, index, {
              ...{ amount: enemy.health, source: 'light', step: 0, critical: false, facing: angle },
            })
            break
          default:
            enemy.freezeTicks = Math.max(enemy.freezeTicks, 3)
            addStatus(enemy, 'status.stagger', 14)
        }
      }

      for (let tick = 1; tick <= 10_000; tick++) {
        // 가만히 서기, 달리기, 구르기가 섞인 구간을 번갈아 만든다
        if (tick % 45 === 0) player.moveDir = tick % 1_200 < 700 ? 0 : (pick(9) as MoveDir)
        if (pick(90) === 0) pressIntent(player, 'roll')
        const events = it.step(pick(15) === 0 ? chaos : undefined)
        for (const { type } of events) counts[type] = (counts[type] ?? 0) + 1

        let held = 0
        enemies.forEach((enemy, index) => {
          if (!enemy.alive) return
          if (enemy.token) held += 1
          const attacking = ['windup', 'strike', 'recover'].includes(enemy.mode)
          // 토큰과 공격은 함께 있고 함께 없다. 이 틱에 끊긴 적만 다음 5단계까지 쥔다
          if (enemy.mode !== 'disabled') expect(attacking).toBe(enemy.token !== null)
          else expect(enemy.token).toBeNull()
          if (enemy.hazard) expect(state.hazards.get(enemy.hazard)).not.toBeNull()
          for (const value of [enemy.x, enemy.z, enemy.facing, enemy.moveX, enemy.health]) {
            expect(Number.isFinite(value)).toBe(true)
          }
          // 끼임: 다가가려는데 플레이어에게서 멀리 떨어진 채 제자리다. 앞선 동료의 몸에 막혀 줄을 선 것은 뺀다
          const mark = seen[index]
          const near = Math.hypot(enemy.x - player.x, enemy.z - player.z) < 5
          const free = enemy.mode === 'chase' || enemy.mode === 'circle'
          const moved = Math.hypot(enemy.x - mark.x, enemy.z - mark.z) > 1
          if (mark.gen !== enemy.gen || near || moved || !free || queued(enemy)) {
            Object.assign(mark, { gen: enemy.gen, x: enemy.x, z: enemy.z, tick })
          }
          longest = Math.max(longest, tick - mark.tick)
        })
        expect(state.tokens.melee).toBe(held)
        expect(held).toBeLessThanOrEqual(TOKENS.melee)

        for (const hazard of state.hazards.items) {
          if (!hazard.alive) continue
          const owner = hazard.owner && state.enemies.get(hazard.owner)
          expect(owner?.isTarget && owner.mode === 'windup').toBe(true)
          // 예고와 주인의 동작은 같은 시계로 간다
          expect(hazard.elapsed).toBe(owner?.motionTick)
          expect(owner?.motion).toBe(`${hazard.attack}.windup`)
        }
        if (tick % 50 === 0) {
          for (const enemy of enemies) {
            if (!enemy.alive) continue
            for (const each of world.colliders) {
              expect(distanceToCollider(enemy, each)).toBeGreaterThan(0.3)
            }
          }
        }
      }
      expect(longest).toBeLessThan(120)
      // 헛돌지 않았는지 본다
      for (const type of [
        'attackStruck',
        'telegraphCancelled',
        'enemyDied',
        'playerHurt',
      ] as const) {
        expect(counts[type] ?? 0).toBeGreaterThan(20)
      }
      expect(counts.telegraphStarted).toBe(
        (counts.attackStruck ?? 0) +
          (counts.telegraphCancelled ?? 0) +
          state.hazards.items.filter(({ alive }) => alive).length,
      )
    },
  )
})
