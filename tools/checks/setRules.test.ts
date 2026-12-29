// 장비 줍는 재미의 규칙(01의 12.8절, 02의 12.7절): 벌 여섯과 뽑기, 걸러 보기, 한 번에 분해, 모음집.
// 벌은 진짜 월드에서 끼고 써 본다.
import { beforeAll, describe, expect, test } from 'vitest'
import { DELVE_REWARD } from '../../src/data/delve.ts'
import { isExtraSlot } from '../../src/data/gearExtra.ts'
import { hauntsOf } from '../../src/data/haunts.ts'
import { SET, SET_IDS, SET_PIECES, SETS, setChance } from '../../src/data/sets.ts'
import { UNIQUE_IDS } from '../../src/data/uniques.ts'
import type { GearTier, SetId, SetPieceId, SkillBranch } from '../../src/shared/growthIds.ts'
import type { EnemyId, SkillId } from '../../src/shared/ids.ts'
import { DEFAULT_JOB, JOB_IDS, type JobId } from '../../src/shared/jobs.ts'
import { createRng } from '../../src/shared/rng.ts'
import { STAGE_IDS } from '../../src/shared/stages.ts'
import type { Command, Item, MenuCommand, SimEvent } from '../../src/shared/types.ts'
import type { EnemyState } from '../../src/sim/ai/enemyState.ts'
import { effectOf } from '../../src/sim/combat/effects.ts'
import { addStatus, statusLeft } from '../../src/sim/combat/status.ts'
import { createContext } from '../../src/sim/context.ts'
import { echoRoster } from '../../src/sim/echo/roster.ts'
import { salvageOne } from '../../src/sim/growth/bagWork.ts'
import { raiseCost, raiseTier } from '../../src/sim/growth/forge.ts'
import { rollNamed } from '../../src/sim/growth/loot.ts'
import { rollPiece, rollSet, setSuits } from '../../src/sim/growth/setPool.ts'
import { noAttributes } from '../../src/sim/growth/state.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { burnPlayer } from '../../src/sim/player/hurt.ts'
import { dropItems, tickDrops } from '../../src/sim/pond/rewards.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import type { SimState } from '../../src/sim/state.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { openStage } from '../bots/storyRun.ts'
import { createStageWorld } from './stageWorld.ts'

let world: GeneratedWorld
beforeAll(() => {
  world = openStage('stage.pond')
})

const Q: Command = { type: 'skill', slot: 0 }
const E: Command = { type: 'skill', slot: 1 }

interface Setup {
  job?: JobId
  skills?: SkillId[]
  branch?: SkillBranch
  set?: SetId
  pieces?: number
  more?: (save: SaveData) => void
}

/** 그 벌의 부위 하나 */
function pieceItem(set: SetId, slot: Item['slot'], itemLevel = 1): Item {
  const others = SET_PIECES.filter((each) => each.set !== set || each.slot !== slot)
  const owned = others.map(({ id }) => id)
  return rollPiece(createRng(1), { job: DEFAULT_JOB, tier: 1, beaten: 3, owned, slot }, itemLevel)
}

const readBack = (save: SaveData) => {
  const { text, repairs } = encodeSave(save)
  expect(repairs).toEqual([])
  const read = decodeSave(text)
  if (read.status !== 'ok') throw new Error(read.status)
  expect(read.repairs).toEqual([])
  return read.save
}

function saveOf({ job, skills = [], branch, set, pieces = 4, more }: Setup): SaveData {
  const save = createNewSave(7, job ?? (set && SETS[set].job) ?? DEFAULT_JOB)
  save.level = 12
  save.bells = { rung: ['poi.sluiceBell'], lastTouched: 'poi.sluiceBell' }
  save.world.found = ['poi.sluiceBell']
  save.world.done = ['poi.sluiceBell']
  save.world.coldGateOpen = true
  save.stage = { now: 'stage.pond', cleared: ['stage.pond'], away: {} }
  save.tutorial.boilUnlocked = true
  save.skills.owned = [...new Set([...save.skills.owned, ...skills])].sort()
  save.skills.slots = [skills[0] ?? null, skills[1] ?? null, null]
  save.growth = {
    ...{ attributes: noAttributes(), passives: {}, worn: {}, goods: {}, slot3: null, marks: [] },
    ranks: branch ? { [skills[0]]: 3 } : {},
    branches: branch ? { [skills[0]]: branch } : {},
    ...{ stash: new Array(48).fill(null), quick: [null, null, null, null] },
  }
  for (const slot of set ? SETS[set].slots.slice(0, pieces) : []) {
    const item = pieceItem(set as SetId, slot)
    if (isExtraSlot(slot)) save.growth.worn[slot] = item
    else save.equipped[slot] = item
  }
  more?.(save)
  return readBack(save)
}

function open(setup: Setup = {}) {
  let last: SimState | null = null
  const recorded = createRecordedSim({
    ...{ build: 'test', runSeed: 7, world, save: saveOf(setup) },
    trace: (now) => {
      last = now as SimState
    },
  })
  const { sim } = recorded
  const invariants = createInvariants(world)
  const problems: string[] = []
  const events: SimEvent[] = []
  const step = (...commands: Command[]) => {
    sim.step(commands)
    const fresh = [...sim.drainEvents()]
    for (const each of last ? invariants(last, fresh) : []) {
      const [, what] = each.split('틱: ')
      if (!what.includes('까닭 없이') && !problems.includes(what)) problems.push(what)
    }
    events.push(...fresh)
  }
  const wait = (ticks: number) => {
    for (let i = 0; i < ticks; i++) step()
  }
  step()
  const state = last as unknown as SimState
  const { player, enemies, run } = state
  if (!run) throw new Error('회차가 없다')
  const it = {
    ...{ sim, state, player, run, recorded, problems, events, step, wait },
    of: <T extends SimEvent['type']>(type: T) =>
      events.filter((each): each is Extract<SimEvent, { type: T }> => each.type === type),
    fired: (set: SetId, pieces: 2 | 4) =>
      it.of('setFired').filter((each) => each.set === set && each.pieces === pieces),
    foe(dx: number, dz = 0, id: EnemyId = 'enemy.shambler', health = 1e6): EnemyState {
      const slot = enemies.items.findIndex((each) => !each.alive)
      const spawn = { x: player.x + dx, z: player.z + dz, medium: 'ash', level: 1 } as const
      sim.applyPaused([{ type: 'debug', op: 'spawn', enemy: id, ...spawn, passive: true }])
      const enemy = enemies.items[slot]
      enemy.healthMax = health
      enemy.health = health
      return enemy
    },
    heat(value: number) {
      player.hitAt = state.tick
      sim.applyPaused([{ type: 'debug', op: 'heat', value }])
    },
    hits: (enemy: EnemyState) =>
      it.of('hitLanded').filter(({ target }) => target.index === enemies.items.indexOf(enemy)),
    aim: (dx: number, dz = 0) =>
      step({
        type: 'aim',
        x: Math.round((player.x + dx) * 32),
        z: Math.round((player.z + dz) * 32),
      }),
  }
  // 사방 13 m가 트인 자리다
  step({ type: 'debug', op: 'teleport', x: 369, z: 934 })
  // 근처의 무리를 치우고 시작한다
  wait(5)
  step({ type: 'debug', op: 'kill' })
  wait(90)
  events.length = 0
  it.aim(5)
  return it
}
type Open = ReturnType<typeof open>
const cast = (it: Open, ticks: number, key = Q) => {
  it.step(key)
  it.wait(ticks)
}
const heavy = (it: Open, ticks = 30) => {
  it.step({ type: 'heavy', phase: 'press' })
  it.wait(45)
  it.step({ type: 'heavy', phase: 'release' })
  it.wait(ticks)
}
const quench = (it: Open) => {
  it.heat(600)
  it.step({ type: 'use' })
  it.wait(60)
}

/** 틀림이 없고, 기록을 다시 돌려도 같다 */
function closes(it: Open): void {
  expect(it.problems).toEqual([])
}

describe('벌 여섯', () => {
  test('부위마다 셋이고, 갖춘 수와 직업이 맞아야 듣는다', () => {
    expect([SET_IDS.length, SET_PIECES.length]).toEqual([6, 24])
    const slots = SET_PIECES.map(({ slot }) => slot)
    for (const slot of new Set(slots)) {
      expect(slots.filter((each) => each === slot)).toHaveLength(3)
    }
    for (const job of JOB_IDS) expect(SET_IDS.filter((id) => setSuits(id, job))).toHaveLength(3)
    const active = (pieces: number, job?: JobId) =>
      open({ set: 'set.twiceQuenched', pieces, ...(job && { job }) }).sim.view.run?.growth?.sets
    expect(active(1)).toMatchObject([{ count: 1, active: 0 }])
    expect(active(3)).toMatchObject([{ count: 3, active: 2 }])
    expect(active(4)).toMatchObject([{ count: 4, active: 4 }])
    expect(active(4, 'job.edge')).toMatchObject([{ count: 4, active: 0 }])
  })

  test('두 번 담근 벌: 담금 자리의 웅덩이와, 고유 스킬마다 하나씩 터지는 식힌 힘', () => {
    const it = open({ set: 'set.twiceQuenched', skills: ['skill.leapSlam'], branch: 'c' })
    it.foe(2)
    it.aim(2)
    quench(it)
    expect(it.of('quenched')).toHaveLength(1)
    expect(it.sim.view.run?.growth?.setStores).toEqual([
      { set: 'set.twiceQuenched', now: 3, most: 3 },
    ])
    it.wait(200)
    expect(it.fired('set.twiceQuenched', 2)).toHaveLength(6)
    // 세 번 뛰기에 셋을 다 쓰고, 그 뒤로는 터지지 않는다
    for (let i = 0; i < 3; i++) cast(it, 45)
    expect(it.fired('set.twiceQuenched', 4)).toHaveLength(3)
    it.wait(300)
    cast(it, 45)
    expect(it.fired('set.twiceQuenched', 4)).toHaveLength(3)
    closes(it)
    const two = open({ set: 'set.twiceQuenched', pieces: 2, skills: ['skill.leapSlam'] })
    two.foe(2)
    two.aim(2)
    quench(two)
    cast(two, 45)
    expect(two.fired('set.twiceQuenched', 4)).toHaveLength(0)
  })

  test('산 불씨의 벌: 불이 옮아 붙고, 불덩이가 불담을 통째로 터뜨린다', () => {
    const it = open({ set: 'set.liveEmber', skills: ['skill.fireWall', 'skill.fireball'] })
    const [near, far] = [it.foe(6), it.foe(6, 3)]
    it.aim(6)
    cast(it, 20)
    expect(it.fired('set.liveEmber', 4)).toHaveLength(0)
    cast(it, 40, E)
    const [burst] = it.fired('set.liveEmber', 4)
    expect(burst.shape).toMatchObject({ kind: 'lane', width: SET.liveEmber.kindle.width })
    expect(it.fired('set.liveEmber', 4)).toHaveLength(1)
    const other = open({ set: 'set.liveEmber', pieces: 2 })
    const [first, second] = [other.foe(6), other.foe(6, 3)]
    addStatus(first, 'status.burning', 100)
    first.health = 0
    other.wait(3)
    expect(statusLeft(second, 'status.burning')).toBeGreaterThan(100)
    expect(other.fired('set.liveEmber', 2)).toHaveLength(1)
    expect([near.alive, far.alive]).toEqual([true, true])
    closes(it)
  })

  test('긴 사슬의 벌: 묶임이 이어지고, 추 끌기 뒤에 빈 사슬이 여섯 번 돈다', () => {
    const it = open({ set: 'set.longChain', skills: ['skill.weightPull'] })
    it.foe(5)
    it.aim(5)
    cast(it, 100)
    expect(it.fired('set.longChain', 4)).toHaveLength(SET.longChain.ghost.count)
    const [first, second] = [it.foe(-8), it.foe(-8, 3)]
    first.bound = 60
    first.health = 0
    it.wait(3)
    expect(second.bound).toBeGreaterThan(0)
    expect(it.fired('set.longChain', 2)).toHaveLength(1)
    closes(it)
  })

  test('지나온 날의 벌: 세 걸음의 길 셋이 끌날 뿌리기에 다시 벤다', () => {
    const it = open({
      ...{ set: 'set.pastEdge', branch: 'c' },
      skills: ['skill.edgeDash', 'skill.bladeFan'],
    })
    it.aim(8)
    for (let i = 0; i < 3; i++) {
      it.aim(i % 2 === 0 ? 8 : -8)
      cast(it, 24)
    }
    expect(it.sim.view.run?.growth?.setStores).toEqual([{ set: 'set.pastEdge', now: 3, most: 3 }])
    cast(it, 60, E)
    const cuts = it.fired('set.pastEdge', 4)
    expect(cuts).toHaveLength(3)
    expect(cuts.every(({ shape }) => shape?.kind === 'lane')).toBe(true)
    // 치명타로 죽이면 날이 튄다
    for (let i = 0; i < 12; i++) it.foe(4, i / 4, 'enemy.shambler', 1)
    const far = it.foe(9, 1)
    for (let i = 0; i < 300 && it.fired('set.pastEdge', 2).length === 0; i++) {
      it.player.tempers = []
      if (i % 40 === 0) {
        it.aim(4)
        for (const enemy of it.state.enemies.items)
          if (enemy.alive && enemy !== far) enemy.health = 1
        it.foe(2, 0, 'enemy.shambler', 1)
        it.step({ type: 'light', down: true })
        it.step({ type: 'light', down: false })
      } else it.step()
    }
    expect(it.fired('set.pastEdge', 2).length).toBeGreaterThan(0)
    closes(it)
  })

  test('백 번 울린 벌: 처치 열다섯마다 튀고, 넷이면 고유 스킬에도 튀며 한 번 더 튄다', () => {
    const { kills, count } = SET.hundredRings.sparks
    const run = (pieces: number) => {
      const it = open({ set: 'set.hundredRings', pieces, skills: ['skill.leapSlam'] })
      // 여는 동안 치운 무리는 세지 않는다
      delete it.player.uniqueWork
      const foes = Array.from({ length: 8 }, (_, i) => it.foe(5, i - 4))
      const slay = (many: number) => {
        for (let i = 0; i < many; i++) it.foe(-6, (i % 8) - 4, 'enemy.shambler', 0)
        it.wait(1)
      }
      slay(kills - 1)
      it.wait(20)
      expect(it.fired('set.hundredRings', 2)).toHaveLength(0)
      slay(1)
      it.wait(20)
      expect(it.fired('set.hundredRings', 2)).toHaveLength(count)
      expect(foes.every(({ alive }) => alive)).toBe(true)
      cast(it, 60)
      closes(it)
      return [it.fired('set.hundredRings', 2).length, it.fired('set.hundredRings', 4).length]
    }
    expect(run(2)).toEqual([count, 0])
    expect(run(4)).toEqual([2 * count, 2 * count])
  })

  test('버티는 모루의 벌: 크게 맞으면 밀쳐 내고, 방벽이 있는 동안 강공격이 둘레를 울린다', () => {
    const it = open({ set: 'set.standingAnvil', skills: ['skill.steamBurst'] })
    const ctx = createContext(it.state, world, () => {})
    const foe = it.foe(3)
    burnPlayer(ctx, 1, 1)
    it.wait(2)
    expect(it.fired('set.standingAnvil', 2)).toHaveLength(0)
    const hurt = () => {
      it.player.health = it.player.healthMax
      burnPlayer(ctx, it.player.healthMax, 1)
      it.wait(2)
    }
    hurt()
    expect(it.fired('set.standingAnvil', 2)).toHaveLength(1)
    expect(effectOf(it.run, 'boon.barrier')?.amount).toBeGreaterThan(0)
    const before = foe.x
    it.wait(20)
    expect(foe.x).toBeGreaterThan(before)
    it.foe(2)
    it.aim(2)
    heavy(it)
    expect(it.fired('set.standingAnvil', 4)).toHaveLength(1)
    // 쉬는 동안에는 크게 맞아도 밀쳐 내지 않는다
    hurt()
    expect(it.fired('set.standingAnvil', 2)).toHaveLength(1)
    // 방벽이 다한 뒤에는 울리지 않고, 고유 스킬이 다시 세운다
    it.wait(320)
    expect(effectOf(it.run, 'boon.barrier')).toBeUndefined()
    heavy(it)
    expect(it.fired('set.standingAnvil', 4)).toHaveLength(1)
    cast(it, 30)
    expect(effectOf(it.run, 'boon.barrier')).toBeDefined()
    closes(it)
  })

  test('재생이 같고, 쓰러지면 터질 것이 남지 않는다', () => {
    const it = open({ set: 'set.hundredRings', skills: ['skill.leapSlam'] })
    // 생명을 손으로 바꾸면 기록에 남지 않는다. 명령만으로 세운다
    for (let i = 0; i < 6; i++) {
      const at = { x: it.player.x + 3, z: it.player.z + i - 3, medium: 'ash', level: 1 } as const
      it.step({ type: 'debug', op: 'spawn', enemy: 'enemy.shambler', ...at, passive: true })
    }
    it.aim(3)
    cast(it, 90)
    expect(it.fired('set.hundredRings', 4).length).toBeGreaterThan(0)
    const replay = JSON.parse(JSON.stringify(it.recorded.exportReplay()))
    expect(playReplay(replay, world).finalHash).toBe(it.sim.hash())
    it.player.health = 1
    burnPlayer(
      createContext(it.state, world, () => {}),
      1e6,
      1,
    )
    it.wait(30)
    expect(it.player.uniqueWork?.sets?.wait ?? []).toEqual([])
  })

  test('끼어서 둘이나 넷이 되면 알린다', () => {
    const it = open({
      ...{ set: 'set.standingAnvil', pieces: 3 },
      more: (save) => {
        save.bag[0] = pieceItem('set.standingAnvil', 'slot.nameTag')
      },
    })
    it.sim.applyPaused([{ type: 'equip', index: 0 }])
    it.step()
    expect(it.of('setCompleted')).toMatchObject([{ set: 'set.standingAnvil', pieces: 4 }])
  })
})

describe('벌의 뽑기', () => {
  const roll = { job: DEFAULT_JOB, tier: 0, beaten: 2, owned: [] as SetPieceId[] }

  test('도편수 둘을 꺾기 전에는 난수도 쓰지 않고 나오지 않는다', () => {
    const rng = createRng(3)
    for (const source of ['elite', 'chest', 'foreman', 'delve'] as const) {
      expect(rollSet(rng, source, 9, { ...roll, beaten: 1 })).toBeNull()
    }
    expect(rng).toEqual(createRng(3))
  })

  test('잠긴 담금강이고 접사 셋이며, 갖지 않은 것부터 준다', () => {
    const rng = createRng(4)
    const owned: SetPieceId[] = []
    let own = 0
    for (let i = 0; i < 24; i++) {
      const item = rollPiece(rng, { ...roll, owned }, 9)
      expect(item).toMatchObject({ tier: 'quenchSteel', locked: true, itemLevel: 9 })
      expect(item.affixes).toHaveLength(3)
      const id = `${item.set as SetId}/${item.slot}` as const
      expect(owned).not.toContain(id)
      owned.push(id)
      if (i < 12 && setSuits(item.set as SetId, DEFAULT_JOB)) own += 1
    }
    expect(new Set(owned).size).toBe(24)
    expect(own).toBeGreaterThanOrEqual(6)
  })

  /** 그 확률로 정예와 상자와 도편수를 다 잡았을 때의 벌 */
  const got = (tier: number, elites: number, chests: number, foremen: number) =>
    (elites * setChance('elite', tier) +
      chests * setChance('chest', tier) +
      foremen * setChance('foreman', tier)) /
    1000

  test('굴은 되울림에서 더 자주 주고 이름쇠의 덤은 하나가 안 된다', () => {
    for (const tier of [1, 5, 10])
      expect(setChance('delve', tier)).toBeGreaterThan(setChance('delve', 0))
    expect(DELVE_REWARD.named.extra).toBeLessThan(1)
  })

  test('되울림 한 단계를 다 돌면 셋에서 다섯쯤이다', () => {
    const lands = STAGE_IDS.map((id) => createStageWorld(id).land)
    const chests = lands.flatMap(({ layout }) =>
      (layout.usables ?? []).filter(({ kind }) => kind === 'chest'),
    )
    for (const tier of [1, 5, 10]) {
      const elites = lands
        .flatMap(({ spawns }) => spawns)
        .flatMap((spawn) => echoRoster(spawn, spawn.members, tier))
        .filter(({ elite }) => elite)
      const all = got(tier, elites.length, chests.length, 4)
      expect(all, `${tier}단계`).toBeGreaterThan(3)
      expect(all, `${tier}단계`).toBeLessThan(5)
    }
  }, 60_000)

  // 벌은 도편수 둘을 꺾은 뒤부터 나온다. 남은 땅은 식은 능선, 가라앉은 거리, 대주조당이다
  test('이야기 한 판에 하나에서 셋이다', () => {
    const lands = STAGE_IDS.slice(3).map((id) => createStageWorld(id).land)
    const elites = lands.flatMap(({ spawns }) =>
      spawns.flatMap(({ members }) => members.filter(({ elite }) => elite)),
    )
    const chests = lands.flatMap(({ layout }) =>
      (layout.usables ?? []).filter(({ kind }) => kind === 'chest'),
    )
    const story = got(0, elites.length, chests.length, 1)
    expect(story).toBeGreaterThan(1)
    expect(story).toBeLessThan(3)
  }, 60_000)
})

const AFFIXES = ['affix.health', 'affix.armor', 'affix.moveSpeed'] as const
const COUNTS: Readonly<Record<GearTier, number>> = {
  ...{ blackIron: 0, redCopper: 1, brass: 2, quenchSteel: 3, named: 3 },
}
const make = (tier: GearTier, itemLevel: number): Item => ({
  ...{ slot: 'slot.apron', tier, itemLevel },
  affixes: AFFIXES.slice(0, COUNTS[tier]).map((id) => ({ id, value: 5 })),
})
/** 황동 5레벨을 낀다. 어림값은 9다 */
const bench = (more: (save: SaveData) => void = () => {}) =>
  open({
    more: (save) => {
      save.equipped['slot.apron'] = make('brass', 5)
      more(save)
    },
  })

describe('걸러 보기와 한 번에 분해', () => {
  const send = (it: Open, command: MenuCommand) => {
    const from = it.events.length
    it.sim.applyPaused([command])
    it.step()
    return it.events.slice(from)
  }

  test('낮은 등급은 숨고, 나은 것과 벌과 이름쇠는 걸리지 않는다', () => {
    const it = bench()
    const events: SimEvent[] = []
    const ctx = createContext(it.state, world, (event) => events.push(event))
    it.step({ type: 'setLootFilter', show: 'high' })
    expect(it.of('lootFilterSet')).toMatchObject([{ show: 'high' }])
    const items = [
      ...[make('blackIron', 3), make('brass', 3), make('blackIron', 11), make('quenchSteel', 1)],
      ...[pieceItem('set.standingAnvil', 'slot.apron')],
      rollNamed(createRng(1), 'unique.sootApron', 1),
    ]
    dropItems(ctx, it.run, items, { x: it.player.x + 9, z: it.player.z })
    const dropped = events.flatMap((each) => (each.type === 'lootDropped' ? [each] : []))
    expect(dropped.map(({ hidden = false }) => hidden)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
    ])
    expect(dropped.map(({ better = false }) => better)).toEqual([
      false,
      false,
      true,
      false,
      false,
      false,
    ])
    expect(dropped[4].set).toBe('set.standingAnvil')
    it.step({ type: 'setLootFilter', show: 'next' })
    tickDrops(ctx, it.run)
    expect(it.sim.view.run?.growth?.lootFilter).toBe('all')
    expect(it.run.drops.items.some(({ hidden }) => hidden)).toBe(false)
    expect(it.run.growth).not.toHaveProperty('lootFilter')
  })

  test('틀린 값은 거절하고, 고른 것은 저장을 건너 이어진다', () => {
    const it = bench()
    for (const show of ['silver', null, 3]) {
      expect(send(it, { type: 'setLootFilter', show } as never)).toMatchObject([
        { type: 'commandRejected', reason: 'invalid' },
      ])
    }
    send(it, { type: 'setLootFilter', show: 'brass' })
    expect(readBack(it.sim.exportSave()).growth?.lootFilter).toBe('brass')
  })

  test('한 번에 분해는 잠근 것, 벌, 이름쇠, 나은 것을 남긴다', () => {
    const it = bench((save) => {
      save.bag.splice(0, 7, make('blackIron', 1), make('brass', 1), make('quenchSteel', 1))
      save.bag[3] = { ...make('blackIron', 1), locked: true }
      save.bag[4] = make('redCopper', 12)
      const { locked: _, ...piece } = pieceItem('set.standingAnvil', 'slot.apron')
      save.bag[5] = piece
      const { locked: __, ...named } = rollNamed(createRng(1), 'unique.sootApron', 1)
      save.bag[6] = named
      while (save.bag.length < 24) save.bag.push(null)
    })
    expect(it.sim.view.run?.growth?.bulk).toMatchObject([
      { upTo: 'blackIron', count: 1, scrap: 5, scales: 0 },
      { upTo: 'redCopper', count: 1 },
      { upTo: 'brass', count: 2, scrap: 29, scales: 1 },
      { upTo: 'quenchSteel', count: 3, scrap: 89, scales: 3 },
    ])
    const scrap = it.run.scrap
    send(it, { type: 'salvageTiers', upTo: 'quenchSteel' })
    expect(it.run.scrap - scrap).toBe(89)
    expect(it.run.bag.flatMap((item, i) => (item ? [i] : []))).toEqual([3, 4, 5, 6])
    expect(send(it, { type: 'salvageTiers', upTo: 'brass' })).toMatchObject([
      { type: 'commandRejected', reason: 'locked' },
    ])
  })

  test('가득 차 막히면 줍자마자 분해를 권하고, 켜면 그 자리에서 풀린다', () => {
    const it = bench((save) => save.bag.fill({ ...make('blackIron', 1), locked: true }))
    const ctx = createContext(it.state, world, () => {})
    expect(it.sim.view.run?.growth?.offerAuto).toBe(false)
    dropItems(ctx, it.run, [make('blackIron', 1)], it.player)
    it.wait(60)
    expect(it.sim.view.run?.growth?.offerAuto).toBe(true)
    it.step({ type: 'setAutoSalvage', upTo: 'redCopper' })
    it.wait(3)
    expect(it.run.drops.items.some(({ alive, full }) => alive && full)).toBe(false)
    expect(it.sim.view.run?.growth?.offerAuto).toBe(false)
  })
})

describe('모음집과 벌의 살림', () => {
  test('옛 저장은 고침 없이 열리고 지금 가진 것으로 채워진다', () => {
    const old = saveOf({
      more: (save) => {
        save.bag[0] = rollNamed(createRng(1), 'unique.sootApron', 1)
        if (save.growth) save.growth.stash[2] = rollNamed(createRng(1), 'unique.oldName', 1)
      },
    })
    expect(old.growth).not.toHaveProperty('found')
    const it = open({ more: (save) => Object.assign(save, old) })
    const codex = it.sim.view.run?.growth?.codex
    expect(codex?.uniques).toHaveLength(37)
    expect(codex?.uniques.flatMap(({ id, found }) => (found ? [id] : []))).toEqual([
      ...(['unique.sootApron', 'unique.oldName'] as const),
    ])
    expect(codex?.sets.flatMap(({ pieces }) => pieces)).toHaveLength(24)
    // 녹여도 남는다
    it.sim.applyPaused([
      { type: 'lockItem', at: { in: 'bag', index: 0 }, locked: false },
      { type: 'salvage', index: 0 },
    ])
    const next = readBack(it.sim.exportSave())
    expect(next.bag.some((item) => item?.unique)).toBe(false)
    expect(next.growth?.found?.uniques).toEqual(['unique.sootApron', 'unique.oldName'])
  })

  test('처음 얻은 것만 알리고, 아무것도 없는 저장에는 칸을 만들지 않는다', () => {
    const it = open()
    expect(it.sim.exportSave().growth ?? {}).not.toHaveProperty('found')
    const piece = pieceItem('set.pastEdge', 'slot.boots')
    const events: SimEvent[] = []
    const ctx = createContext(it.state, world, (event) => events.push(event))
    dropItems(ctx, it.run, [piece, piece], it.player)
    for (let i = 0; i < 90; i++) tickDrops(ctx, it.run)
    expect(events.filter(({ type }) => type === 'foundFirst')).toMatchObject([
      { piece: 'set.pastEdge/slot.boots' },
    ])
    expect(readBack(it.sim.exportSave()).growth?.found).toEqual({
      ...{ uniques: [], pieces: ['set.pastEdge/slot.boots'] },
    })
  })

  test('나오는 곳은 이름쇠 서른일곱과 벌 여섯에 모두 있다', () => {
    for (const id of [...UNIQUE_IDS, ...SET_IDS]) expect(hauntsOf(id).length).toBeGreaterThan(2)
  })

  test('벌은 되벼리고 분해할 수 있고, 등급은 오르지 않는다', () => {
    const piece = pieceItem('set.twiceQuenched', 'slot.belt', 3)
    const goods = { 'material.foremanCore': 1 } as const
    expect(raiseCost(piece, 12, goods)).toEqual(
      raiseCost(rollNamed(createRng(1), 'unique.sevenPouches', 3), 12, goods),
    )
    const { set: _, ...plain } = piece
    expect(raiseCost(plain, 12, goods)).toBeNull()
    const it = open({
      more: (save) => {
        const { locked: _, ...open } = piece
        save.bag[0] = open
        save.scrap = 1000
        if (save.growth) save.growth.goods = { 'material.foremanCore': 1 }
      },
    })
    const bell = world.land.layout.usables?.find(
      ({ poi, kind }) => poi === 'poi.sluiceBell' && kind === 'bell',
    )
    if (!bell) throw new Error('곁종이 없다')
    it.step({ type: 'debug', op: 'teleport', x: bell.x, z: bell.z + bell.radius + 1 })
    it.step({ type: 'debug', op: 'kill' })
    it.wait(90)
    const ctx = createContext(it.state, world, () => {})
    raiseTier(ctx, it.run, { bag: 0 })
    expect(it.run.bag[0]).toMatchObject({ set: 'set.twiceQuenched', itemLevel: 12 })
    expect(salvageOne(ctx, it.run, 0)).toBeNull()
    expect(it.run.bag[0]).toBeNull()
  })

  test('어긋난 벌은 보통 장비가 된다', () => {
    const save = saveOf({})
    const piece = pieceItem('set.twiceQuenched', 'slot.belt')
    const read = (item: unknown) => {
      const text = JSON.stringify({ ...save, bag: [item, ...save.bag.slice(1)] })
      const result = decodeSave(text)
      if (result.status !== 'ok') throw new Error(result.status)
      return [result.save.bag[0], result.repairs] as const
    }
    expect(read(piece)).toEqual([piece, []])
    for (const wrong of [
      { ...piece, set: 'set.liveEmber' },
      { ...piece, set: 'set.nothing' },
      { ...piece, tier: 'brass', affixes: piece.affixes.slice(0, 2) },
    ]) {
      const [item, repairs] = read(wrong)
      expect(item).not.toHaveProperty('set')
      expect(repairs).toEqual(['bag.0'])
    }
  })
})
