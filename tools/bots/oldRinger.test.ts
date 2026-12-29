// 옛 종지기의 규칙(02의 10.8절)과 직업마다의 짧은 한 판, 거리의 적 가운데 숨는 둘. 승률의 분포는 재지 않는다.
import { describe, expect, test } from 'vitest'
import { bossAttackOf } from '../../src/data/bosses.ts'
import { LEVEL_MAX } from '../../src/data/levels.ts'
import { OLD_RINGER } from '../../src/data/oldRinger.ts'
import { STREET_GATE } from '../../src/data/street.ts'
import { DROP, HAND } from '../../src/data/streetFoes.ts'
import { STREET_LAYOUT } from '../../src/data/world/streetLayout.ts'
import type { EnemyId } from '../../src/shared/ids.ts'
import { JOB_IDS } from '../../src/shared/jobs.ts'
import { distance } from '../../src/shared/math.ts'
import type { SimEvent } from '../../src/shared/types.ts'
import { spawnEnemy } from '../../src/sim/ai/spawn.ts'
import { takenFactor } from '../../src/sim/combat/damage.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { withEnding } from '../../src/sim/save/ending.ts'
import { moveSave } from '../../src/sim/stage/stage.ts'
import { goTo, HEAL, play, reload } from '../checks/deepPlay.ts'
import { HANDS } from './bot.ts'
import { courtyardSave } from './courtyardSave.ts'
import { deepSave, openDeep } from './deepRun.ts'
import { createDeepWorld, DEEP_YARD } from './deepWorld.ts'
import { createKeeperBot } from './keeperBot.ts'
import { withLearned } from './learned.ts'
import { runRinger } from './ringerRun.ts'
import { stageSave } from './stageSave.ts'
import { openStage } from './storyRun.ts'

const world = createDeepWorld('boss.oldRinger')
type Of<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>
const { center } = DEEP_YARD

/** 마당에 들어서 싸움을 연다. 끝까지 보려고 틱마다 채운다 */
function fight() {
  const it = openDeep(world, deepSave('job.quencher', 8, 'stage.sunkenStreet'))
  it.player.x = center.x
  it.player.z = center.z + 12
  const step = () => {
    it.player.health = it.player.healthMax
    return it.step()
  }
  const until = <T extends SimEvent['type']>(type: T, most = 1_800): Of<T> => {
    for (let i = 0; i < most; i++) {
      const found = step().find((event) => event.type === type)
      if (found) return found as Of<T>
    }
    throw new Error(`${most}틱 안에 ${type}이 나오지 않았다`)
  }
  until('bossFightStarted', 10)
  const { boss } = it.state
  const enemy = boss && it.state.enemies.get(boss.target)
  if (!boss?.ringer || !enemy) throw new Error('싸움이 열리지 않았다')
  return { ...it, enemy, boss, ringer: boss.ringer, step, until }
}

/** 종의 곁에 서서 그 열기로 한 번 친다 */
function strikeBell(it: ReturnType<typeof fight>, index: number, heat: number) {
  const bell = it.ringer.bells[index]
  it.player.x = bell.x + 1.6
  it.player.z = bell.z
  it.player.heat = heat
  const step = () => {
    it.player.health = it.player.healthMax
    it.player.heat = heat
    return it.sim.step([{ type: 'light', down: true }])
  }
  for (let i = 0; i < 60; i++) {
    it.player.aim = { x: bell.x, z: bell.z }
    step()
    const found = it.sim.drainEvents().find(({ type }) => type === 'ringerBellStruck')
    if (!found) continue
    it.sim.step([{ type: 'light', down: false }])
    return found as Of<'ringerBellStruck'>
  }
  throw new Error('종에 닿지 않았다')
}

describe('옛 종지기', () => {
  test('박자: 고리가 정한 차례와 간격으로 하나씩 판정한다. 둘, 셋, 넷 박이 돈다', () => {
    const it = fight()
    for (const { order, gap } of OLD_RINGER.tolls) {
      const toll = it.until('tollStarted')
      expect(toll).toMatchObject({ order: [...order], gap })
      const struck: { at: number; inner: number }[] = []
      for (let tick = 1; struck.length < order.length && tick < 400; tick++) {
        for (const event of it.step()) {
          if (event.type !== 'attackStruck' || event.attack !== 'attack.tollRing') continue
          struck.push({ at: tick, inner: event.inner ?? 0 })
        }
      }
      expect(struck.map(({ inner }) => inner)).toEqual(order.map((i) => OLD_RINGER.bands[i][0]))
      struck.slice(1).forEach(({ at }, i) => {
        expect(at - struck[i].at).toBe(gap)
      })
    }
    expect(it.problems).toEqual([])
  })

  test('적열로 친 종은 보스를 흔들고 하던 공격을 끊는다. 쉬는 동안은 다시 울지 않는다', () => {
    const it = fight()
    expect(strikeBell(it, 0, 200)).toMatchObject({ rang: false })
    it.until('tollStarted')
    const rang = strikeBell(it, 0, 600)
    expect(rang.rang).toBe(true)
    const opened = it.until('bossOpened', rang.ticks + 2)
    expect(opened.ticks).toBe(OLD_RINGER.bells.openTicks)
    expect(it.boss.attack).toBeNull()
    const waiting = it.state.hazards.items.filter(({ alive }) => alive)
    expect(waiting).toHaveLength(0)
    const open = takenFactor(it.player, it.enemy)
    expect(strikeBell(it, 0, 600)).toMatchObject({ rang: false })
    for (let i = 0; i < OLD_RINGER.bells.openTicks; i++) it.step()
    expect(open / takenFactor(it.player, it.enemy)).toBeCloseTo(OLD_RINGER.openMul)
    it.until('ringerBellReady')
    expect(it.problems).toEqual([])
  })

  test('2막: 종 셋이 떨어지고 쥐떼가 온다. 떨어진 종도 울린다', () => {
    const it = fight()
    it.enemy.health = 0.49 * it.enemy.healthMax
    it.until('bossPhase')
    const fell = [1, 2, 3].map(() => 0)
    let rats = 0
    let most = 0
    for (let i = 0; i < 1_500; i++) {
      for (const event of it.step()) {
        if (event.type === 'ringerBellFell') fell[event.index] += 1
        if (event.type === 'bossShed') rats += event.count
      }
      const { swarms } = it.boss
      most = Math.max(most, swarms.filter((each) => it.state.enemies.get(each)).length)
    }
    expect(fell).toEqual([1, 1, 1])
    expect(rats).toBeGreaterThanOrEqual(OLD_RINGER.rats.first)
    expect(most).toBeLessThanOrEqual(OLD_RINGER.rats.most)
    expect(it.sim.view.boss?.ringer?.bells.every(({ fallen }) => fallen)).toBe(true)
    expect(strikeBell(it, 1, 600).rang).toBe(true)
    expect(it.problems).toEqual([])
  })

  test('꺾으면 쐐기 없이 정해진 이름쇠를 주고 거리를 깨며, 다시 서지 않고, 저장에 남는다', () => {
    const it = fight()
    it.enemy.health = 0
    const events = it.step()
    expect(events.some(({ type }) => type === 'bossSlain')).toBe(true)
    expect(events.some(({ type }) => type === 'wedgeTaken')).toBe(false)
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'ticketsGained', count: OLD_RINGER.first.tickets }),
    )
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'stageCleared', stage: 'stage.sunkenStreet' }),
    )
    expect(it.state.land?.beaten).not.toContain('boss.oldRinger')
    const save = it.sim.exportSave()
    expect(JSON.stringify(save)).toContain(OLD_RINGER.first.unique)
    expect(save.ringerDown).toBe(true)
    expect(decodeSave(encodeSave(save).text)).toMatchObject({
      save: { ringerDown: true },
      repairs: [],
    })
    for (let i = 0; i < 60; i++) it.step()
    expect(it.state.boss ?? null).toBeNull()
    expect(deepSave('job.quencher', 8)).not.toHaveProperty('ringerDown')
    expect(it.problems).toEqual([])
  })

  test('종이 떨어지는 예고는 표의 길이다', () => {
    expect(bossAttackOf('attack.bellFall').windupTicks).toBeGreaterThanOrEqual(60)
  })
})

describe('숨는 적', () => {
  function hide(id: EnemyId, away: number) {
    const it = openDeep(world, { ...deepSave('job.quencher', 8), ringerDown: true })
    it.player.x = center.x - 6
    it.player.z = center.z
    const index = spawnEnemy(it.ctx, {
      ...{ id: id as 'enemy.wallHand', x: it.player.x + away, z: center.z, medium: 'water' },
      ...{ level: 1, aware: false, passive: false },
    })
    const enemy = it.state.enemies.items[index]
    const step = () => {
      it.player.health = it.player.healthMax
      return it.step()
    }
    return { ...it, enemy, step }
  }

  test('벽손: 다가가면 솟고, 자리를 옮기지 않으며, 오래 멀어지면 도로 든다', () => {
    const it = hide('enemy.wallHand', HAND.rise + 3)
    for (let i = 0; i < 60; i++) it.step()
    expect(it.enemy).toMatchObject({ hidden: true, isTarget: false, aware: false })
    const { x, z } = it.enemy
    it.player.x += 6
    const events = Array.from({ length: 400 }, () => [...it.step()]).flat()
    const names = events.map(({ type }) => type)
    expect(names.filter((type) => type === 'handRisen')).toHaveLength(1)
    const marks = events.flatMap((each) => (each.type === 'telegraphStarted' ? [each.attack] : []))
    expect(marks.slice(0, 2)).toEqual(['attack.handGrab', 'attack.handSlam'])
    expect(it.enemy).toMatchObject({ x, z })
    it.player.x -= 18
    const later = Array.from({ length: HAND.sinkTicks + 80 }, () => [...it.step()]).flat()
    expect(later.some(({ type }) => type === 'handSunk')).toBe(true)
    expect(it.enemy.hidden).toBe(true)
    expect(it.problems).toEqual([])
  })

  test('그을음꾼: 다가가면 플레이어 곁에 떨어져 그을음을 남긴다', () => {
    const it = hide('enemy.sootSweep', DROP.wake + 2)
    for (let i = 0; i < 30; i++) it.step()
    expect(it.enemy.hidden).toBe(true)
    it.player.x += 4
    const all: SimEvent[] = []
    let peak = 0
    for (let i = 0; i < 90; i++) {
      all.push(...it.step())
      peak = Math.max(peak, it.enemy.aloft01 ?? 0)
    }
    expect(all.some(({ type }) => type === 'sweepLoosed')).toBe(true)
    expect(peak).toBeGreaterThan(0.9)
    expect(it.enemy.aloft01).toBeUndefined()
    const soot = it.sim.view.foeFields?.find(({ alive, kind }) => alive && kind === 'soot')
    if (!soot) throw new Error('그을음이 남지 않았다')
    it.player.x = soot.x
    it.player.z = soot.z
    it.player.heat = 600
    it.step()
    expect(it.player.drain).toBe('soot')
    expect(distance(it.player, soot)).toBeLessThan(1)
    expect(it.problems).toEqual([])
  })
})

/** 능숙한 손의 한 판. 직업마다 꺾을 수 있다는 것만 본다 */
test.each(JOB_IDS)('%s로 옛 종지기를 꺾는다', (job) => {
  let won = false
  for (let seed = 1; seed <= 3 && !won; seed++) {
    const run = runRinger({ world, job, seed })
    expect(run.problems).toEqual([])
    won = run.won
  }
  expect(won).toBe(true)
})

/** 숫자는 재지 않는다. 진짜 마당에서 열리고, 끝나고, 다시 서지 않는지만 본다 */
test.each(['이야기', '되울림'])(
  '거리의 마당에서 한 판: %s',
  (mode) => {
    const yard = STREET_LAYOUT.pois.find(({ boss }) => boss === 'boss.oldRinger')
    if (!yard) throw new Error('마당이 없다')
    const isEcho = mode === '되울림'
    const save = isEcho
      ? moveSave(
          withEnding({ ...courtyardSave(), level: LEVEL_MAX, xp: 0 }, 5),
          'stage.sunkenStreet',
        )
      : stageSave('stage.sunkenStreet', { did: 'all' })
    const game = play(openStage('stage.sunkenStreet'), reload(save))
    game.step([goTo(STREET_GATE)], 2)
    game.step([{ type: 'enterStreet' }])
    if (isEcho) game.menu({ type: 'startEcho', tier: 1 })
    game.step([HEAL, goTo({ x: yard.at.x, z: yard.at.z + 14 })], 2)
    expect(game.state().boss?.ringer?.bells).toHaveLength(3)
    const bot = withLearned(
      createKeeperBot({
        ...{ hand: HANDS.standard, plan: 'often', seed: 1 },
        ...{ center: yard.at, boss: 'boss.oldRinger' },
      }),
    )
    let isWon = false
    for (let i = 0; i < 18_000 && !isWon && game.player.health > 0; i++) {
      isWon = game.step([...bot(game.sim.view)]).some(({ type }) => type === 'bossSlain')
    }
    expect(isWon).toBe(true)
    game.step([HEAL], 60)
    expect(game.state().boss).toBeNull()
    // 되울림에 든 저장은 이야기에서 이미 꺾었다. 단계의 처치는 되울림의 칸에 따로 적는다
    const run = game.state().run
    expect(run?.ringerDown).toBe(true)
    expect(run?.echo?.beaten ?? []).toEqual(isEcho ? ['boss.oldRinger'] : [])
    expect(game.broken).toEqual([])
  },
  30_000,
)
