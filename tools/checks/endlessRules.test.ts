// 바닥 없는 거푸집의 규칙(02의 8.7절): 드는 조건, 층의 이어짐, 덕, 확정 보상, 쓰러짐과 나옴, 저장, 재생. 싸움은 적의 생명을 없애 줄인다.
import { describe, expect, test } from 'vitest'
import { DELVE_GATES, frontOf } from '../../src/data/delve.ts'
import { itemLevelMost } from '../../src/data/echo.ts'
import { BLESSING, ENDLESS, mostOf } from '../../src/data/endless.ts'
import { BLESSING_IDS, type BlessingId } from '../../src/shared/goals.ts'
import { insideRoom } from '../../src/sim/delve/map.ts'
import { blessingsFor, floorEnd, TURNING } from '../../src/sim/endless/build.ts'
import type { EndlessState } from '../../src/sim/endless/state.ts'
import { playReplay } from '../../src/sim/replay.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { delveSave } from '../bots/delveRun.ts'
import { goTo, HEAL, KILL, type Play, play, reload, storySave } from './deepPlay.ts'
import { endedAt } from './stageSaves.ts'
import { createStageWorld } from './stageWorld.ts'

const world = createStageWorld('stage.pond')
const front = frontOf(DELVE_GATES[0])
const endSave = (): SaveData => ({
  ...endedAt(delveSave({ depth: 1 }) as SaveData, 'stage.pond'),
  runSeed: 5,
})

const open = (save = endSave()) => {
  const it = play(world, save)
  it.step([goTo(front)])
  return it
}
/** 방마다 가운데에 서서 다 죽인다. 층을 깰 때까지다 */
function clear(it: Play): void {
  for (let i = 0; i < 400 && !it.run.delve?.won; i++) {
    const { delve } = it.run
    if (!delve) throw new Error('굴 밖이다')
    const room = delve.map.rooms[delve.rooms.findIndex((each) => each !== 'done')]
    it.step([goTo(room), HEAL])
    it.step([], 3)
    it.step([KILL], 3)
  }
  expect(it.run.delve?.won).toBe(true)
}
const endlessOf = (it: Play): EndlessState => {
  const endless = it.state().run?.delve?.endless
  if (!endless) throw new Error('바닥 없는 거푸집이 아니다')
  return endless
}
/** 시험에서만 덕을 쥐여 준다 */
const give = (it: Play, id: BlessingId, stack = 1) => {
  endlessOf(it).blessings = [{ id, stack }]
}

describe('드는 조건', () => {
  test('엔딩을 보기 전에는 내놓지 않고 들지도 못한다', () => {
    const it = open(storySave())
    expect(it.run.delveOffer?.endless).toBeNull()
    const [event] = it.menu({ type: 'enterEndless' })
    expect(event).toMatchObject({ type: 'commandRejected', reason: 'unavailable' })
    expect(it.run.delve).toBeNull()
  })

  test('들면 첫 층이고, 도전 굴의 들어간 횟수와 카드는 그대로다', () => {
    const it = open()
    const picks = it.run.delveOffer?.picks
    expect(it.run.delveOffer?.endless).toEqual({ best: 0, level: ENDLESS.level(1) })
    const events = it.menu({ type: 'enterEndless' })
    const types = events.map(({ type }) => type)
    expect(types).toContain('delveEntered')
    expect(types).toContain('floorEntered')
    expect(it.run.delve?.map.rooms.length).toBe(ENDLESS.rooms + 1)
    expect(it.run.delve?.endless).toMatchObject({ floor: 1, bossFloor: false, offer: null })
    it.menu({ type: 'leaveDelve' })
    expect(it.run.delve).toBeNull()
    it.step([goTo(front)])
    expect(it.run.delveOffer?.picks).toEqual(picks)
    expect(it.broken).toEqual([])
  })
})

describe('층', () => {
  test('다섯 층을 내려가면 보스를 만나고 상자가 서며, 쓰러지면 결과를 알리고 덕이 사라진다', () => {
    const it = open()
    it.menu({ type: 'enterEndless' })
    const maps = new Set<object>()
    for (let floor = 1; floor <= 5; floor++) {
      const { delve } = it.run
      if (!delve?.endless) throw new Error('층이 없다')
      maps.add(delve.map)
      expect(delve.endless.floor).toBe(floor)
      expect(delve.level).toBe(ENDLESS.level(floor))
      expect(delve.end === 'elites').toBe(floor < 5)
      expect(it.menu({ type: 'takeBlessing', index: 0 })[0].type).toBe('commandRejected')
      clear(it)
      expect(it.run.delve?.endless?.offer).toHaveLength(3)
      expect(it.run.goals?.records.floors).toEqual({ 'job.quencher': floor })
      if (floor < 5) it.menu({ type: 'takeBlessing', index: floor % 3 })
    }
    expect(maps.size).toBe(5)
    expect(it.run.delve?.chests).toHaveLength(1)
    const tickets = it.run.quests?.tickets ?? 0
    // 상자를 두고 내려가도 확정 보상은 받는다
    const events = it.menu({ type: 'takeBlessing', index: 0 })
    expect(events.some(({ type }) => type === 'delveChestOpened')).toBe(true)
    expect(it.run.quests?.tickets).toBeGreaterThanOrEqual(tickets + ENDLESS.chest.tickets)
    const count = it.run.delve?.endless?.blessings.reduce((sum, { stack }) => sum + stack, 0)
    expect(count).toBe(5)

    const healthy = it.player.healthMax
    it.step([{ type: 'debug', op: 'health', value: 0 }], 5)
    const out = it.menu({ type: 'revive' })
    const left = out.find((each) => each.type === 'delveLeft')
    expect(left?.type === 'delveLeft' && left.result).toMatchObject({
      outcome: 'fell',
      endless: { floor: 5, isBest: true },
    })
    expect(it.run.delve).toBeNull()
    expect(it.player.healthMax).toBeLessThanOrEqual(healthy)
    expect(it.broken).toEqual([])
    reload(it.sim.exportSave())
  }, 60_000)

  test('첫 세 층만 낮고 그 뒤는 층마다 한 레벨씩 오른다', () => {
    const floors = [1, 2, 3, 4, 5, 6]
    expect(floors.map(ENDLESS.level)).toEqual([8, 10, 12, 14, 15, 16])
    expect(floors.map(ENDLESS.tier)).toEqual([0, 0, 1, 2, 3, 3])
  })

  test('끝 방의 문이 닫힐 때 문간과 문 밖의 적이 안으로 들어온다', () => {
    const it = open()
    it.menu({ type: 'enterEndless' })
    const delve = it.state().run?.delve
    const map = it.run.delve?.map
    if (!delve || !map) throw new Error('굴 밖이다')
    for (let i = 0; i < 400 && delve.rooms[1] !== 'done'; i++) {
      const at = map.rooms[delve.rooms.findIndex((each) => each !== 'done')]
      it.step(i % 2 ? [KILL] : [goTo(at), HEAL])
    }
    const { doors, rooms } = map
    const [door, last] = [doors[doors.length - 1], rooms[rooms.length - 1]]
    it.step([], 2)
    const foes = it.state().enemies.items.filter(({ alive }) => alive)
    Object.assign(foes[0], { x: door.x, z: door.z })
    Object.assign(foes[1], { x: rooms[0].x, z: rooms[0].z })
    const events = it.step([goTo(last), HEAL])
    expect(events.some(({ type }) => type === 'delveDoorShut')).toBe(true)
    for (const foe of foes.slice(0, 2)) expect(insideRoom(last, foe)).toBeGreaterThan(0)
    expect(it.broken).toEqual([])
  })

  test('같은 명령이면 같은 판이고, 두 번째 판은 다른 굴이다', () => {
    const it = open()
    it.menu({ type: 'enterEndless' })
    const first = it.run.delve?.map.id
    clear(it)
    it.menu({ type: 'takeBlessing', index: 1 })
    it.step([], 60)
    it.menu({ type: 'leaveDelve' })
    it.step([goTo(front)])
    it.menu({ type: 'enterEndless' })
    expect(it.run.delve?.map.id).not.toBe(first)
    it.step([], 10)
    const replay = JSON.parse(JSON.stringify(it.exportReplay()))
    expect(playReplay(replay, world).finalHash).toBe(it.sim.hash())
  }, 30_000)

  test('깊은 층에서도 장비의 레벨은 연 되울림을 넘지 않아 저장이 그대로 열린다', () => {
    const it = open()
    it.menu({ type: 'debug', op: 'endless', gate: 'delve.village', floor: 40 })
    expect(it.run.delve?.level).toBe(ENDLESS.level(40))
    clear(it)
    it.menu({ type: 'leaveDelve' })
    const save = reload(it.sim.exportSave())
    const levels = save.bag.flatMap((item) => (item ? [item.itemLevel] : []))
    expect(Math.max(...levels)).toBeLessThanOrEqual(itemLevelMost(1))
    expect(it.broken).toEqual([])
  }, 30_000)

  test('굴에 든 적 없는 저장이라도 안에서 저장하고 닫으면 그 입구에서 연다', () => {
    const { delve: _, ...save } = endSave()
    const it = open(save as SaveData)
    it.menu({ type: 'enterEndless' })
    expect(reload(it.sim.exportSave()).delve?.at).toBe('delve.village')
  })

  test('보스는 다섯 층마다 번갈아 선다', () => {
    const run = { runSeed: 3 } as Parameters<typeof floorEnd>[0]
    const ends = [5, 10, 15, 20].map((floor) => floorEnd(run, { descent: 0, floor }))
    expect(ends[0]).not.toBe(ends[1])
    expect(ends[0]).toBe(ends[2])
    expect(ends).not.toContain('elites')
    expect(floorEnd(run, { descent: 0, floor: 6 })).toBe('elites')
  })
})

describe('덕', () => {
  test('열여섯이 넘고 반 넘게 싸움을 바꾼다. 카드는 서로 다르고 다 찬 것은 나오지 않는다', () => {
    expect(BLESSING_IDS.length).toBeGreaterThanOrEqual(16)
    expect(TURNING.length).toBeGreaterThan(BLESSING_IDS.length / 2)
    const full = { id: 'blessing.lastCoal', stack: mostOf('blessing.lastCoal') } as const
    const endless = { blessings: [full] } as unknown as EndlessState
    const seen = new Set<string>()
    for (let seed = 0; seed < 200; seed++) {
      const cards = blessingsFor(seed, endless)
      expect(new Set(cards.map(({ id }) => id)).size).toBe(3)
      for (const { id } of cards) seen.add(id)
    }
    expect(seen.size).toBe(BLESSING_IDS.length - 1)
    expect(seen.has(full.id)).toBe(false)
    const all = BLESSING_IDS.map((id) => ({ id, stack: mostOf(id) }))
    expect(blessingsFor(1, { blessings: all } as unknown as EndlessState)).toHaveLength(1)
  })

  /** 첫 방에 서서 물러선 적 하나를 앞에 둔다 */
  const arena = (id: BlessingId, stack = 1, foes = 1) => {
    const it = open()
    it.menu({ type: 'enterEndless' })
    it.step([KILL], 2)
    give(it, id, stack)
    const { x, z } = it.player
    for (let i = 0; i < foes; i++) {
      it.menu({
        ...{ type: 'debug', op: 'spawn', enemy: 'enemy.lidbearer', level: 40, passive: true },
        ...{ x: x + 2.2, z: z + (i - (foes - 1) / 2) * 1.5 },
      })
    }
    it.step([HEAL])
    const wait = (ticks: number, ...commands: Parameters<Play['step']>[0] & object) => {
      const events = it.step([...commands], 1).concat(it.step([], ticks))
      return events.filter((each) => each.type === 'blessingFired' && each.blessing === id)
    }
    return { it, wait }
  }

  test('구르기, 못물병, 스킬이 저마다의 덕을 부른다', () => {
    const roll = arena('blessing.hotStep')
    expect(roll.wait(BLESSING.hotStep.delay + 3, { type: 'roll' })).toHaveLength(1)
    const flask = arena('blessing.boilingFlask')
    expect(flask.wait(5, { type: 'flask' })).toHaveLength(1)
    const skill = arena('blessing.skillEcho')
    const ticks = BLESSING.skillEcho.delay + 3
    expect(skill.wait(ticks, { type: 'skill', slot: 0 })).toHaveLength(1)
  })

  test('도는 쇳조각은 쉬는 시간마다 한 번이고, 제 타격이 다른 덕을 부르지 않는다', () => {
    const { it, wait } = arena('blessing.orbitShards', 1, 3)
    const { every } = BLESSING.orbitShards
    endlessOf(it).blessings.push({ id: 'blessing.corpseBlast', stack: 1 })
    const fired = wait(every * 3)
    expect(fired.length).toBeGreaterThanOrEqual(3)
    expect(fired.length).toBeLessThanOrEqual(4)
    // 덕이 죽인 적은 셈에 들지 않는다
    for (const enemy of it.state().enemies.items) if (enemy.alive) enemy.health = 0.01
    const events = it.step([], every + 2)
    expect(events.some((each) => each.type === 'enemyDied' && each.source === 'field')).toBe(true)
    expect(endlessOf(it).work.corpses).toBe(0)
  })

  test('마지막 숯은 겹친 만큼만 버틴다', () => {
    const { it } = arena('blessing.lastCoal', 1, 0)
    it.state().player.health = 0
    const events = it.step()
    expect(events.some(({ type }) => type === 'playerDied')).toBe(false)
    expect(it.player.health).toBeCloseTo(BLESSING.lastCoal.health * it.player.healthMax)
    it.state().player.health = 0
    expect(it.step().some(({ type }) => type === 'playerDied')).toBe(true)
  })

  test('찬 숨은 가까운 적을 굳힌다', () => {
    const { it, wait } = arena('blessing.coldBreath', 1, 2)
    // 적이 서자마자 한 번, 그 뒤로는 쉰다
    expect(wait(4)).toHaveLength(0)
    expect(it.events.filter(({ type }) => type === 'blessingFired')).toHaveLength(1)
    expect(
      it
        .state()
        .enemies.items.some((each) => each.alive && each.statuses.some(({ left }) => left > 30)),
    ).toBe(true)
    expect(it.broken).toEqual([])
  })
})
