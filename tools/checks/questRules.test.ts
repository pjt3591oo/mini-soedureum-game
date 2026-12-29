// 마을 의뢰와 부탁의 규칙(01의 12.9절, 02의 3.3절). 싸움은 시험용 명령으로 줄인다. 기대하는 수는 03의 10.2절에서 옮겨 적었다.
import { describe, expect, test } from 'vitest'
import { ENEMIES } from '../../src/data/enemies.ts'
import {
  BOUNTIES,
  FAVORS,
  favorOf,
  HUNTS,
  QUEST_BOARD,
  QUEST_REGIONS,
} from '../../src/data/quests.ts'
import { STAGES, stageOfRegion } from '../../src/data/stages.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { POND_FOLK } from '../../src/data/world/villageFolk.ts'
import type { NpcId } from '../../src/shared/ids.ts'
import { distance } from '../../src/shared/math.ts'
import {
  BOUNTY_IDS,
  FAVOR_NPCS,
  type QuestCell,
  type QuestCommand,
  type QuestSave,
} from '../../src/shared/quests.ts'
import { STAGE_IDS } from '../../src/shared/stages.ts'
import type { Item, SimEvent } from '../../src/shared/types.ts'
import { helped as forgeCost } from '../../src/sim/growth/forge.ts'
import { giveItems } from '../../src/sim/pond/rewards.ts'
import type { RunState } from '../../src/sim/pond/run.ts'
import { drawPaper } from '../../src/sim/quests/board.ts'
import { supplyOf } from '../../src/sim/quests/supply.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { decodeSave } from '../../src/sim/save/codec.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import { canGo } from '../../src/sim/world/collide.ts'
import { goTo, HEAL, KILL, type Play, play, reload, storySave } from './deepPlay.ts'
import { saveAt } from './questWalk.ts'
import { worldOf } from './stageSaves.ts'

const world = worldOf('stage.pond')
/** 의뢰판의 앞 */
const FRONT = { x: QUEST_BOARD.x - 1.2, z: QUEST_BOARD.z + 1.2 }
const besideNpc = (npc: NpcId) => {
  const { x, z } = POND_FOLK.find(({ id }) => id === npc) ?? QUEST_BOARD
  return { x: x - 0.9, z: z + 0.9 }
}

const HUNT: QuestCell = {
  ...{ no: 0, kind: 'hunt', region: 'region.pondVillage', enemy: 'enemy.shambler' },
  ...{ need: 3, have: 0 },
}
const GATHER: QuestCell = {
  ...{ no: 1, kind: 'gather', region: 'region.pondVillage', item: 'questItem.floatTag' },
  ...{ need: 2, have: 0 },
}
const BOUNTY: QuestCell = {
  ...{ no: 2, kind: 'bounty', region: 'region.pondVillage', bounty: 'bounty.mudJaw' },
  ...{ need: 1, have: 0 },
}
const EVENT: QuestCell = { no: 3, kind: 'event', region: null, need: 1, have: 0 }
const DELVE: QuestCell = {
  ...{ no: 3, kind: 'delve', region: 'region.pondVillage', gate: 'delve.village' },
  ...{ need: 1, have: 0 },
}
const taken = (cell: QuestCell, have = 0): QuestCell => ({ ...cell, have, taken: true })

function saveWith(quests: Partial<QuestSave> = {}, more: Partial<SaveData> = {}): SaveData {
  return reload({
    ...storySave(),
    ...more,
    quests: {
      ...{ next: 9, cells: [HUNT, GATHER, BOUNTY, EVENT], tickets: 0, spent: 0, finished: 0 },
      ...{ caught: [], favors: {}, ...quests },
    },
  })
}
const open = (quests?: Partial<QuestSave>, more?: Partial<SaveData>): Play => {
  const played = play(world, saveWith(quests, more))
  played.step([goTo(FRONT)], 2)
  return played
}
const view = ({ run }: Play) => {
  if (!run.quests) throw new Error('의뢰가 없다')
  return run.quests
}
const cell = (played: Play, no: number) => view(played).cells.find((each) => each.no === no)
const why = (events: readonly SimEvent[]) =>
  events.flatMap((each) => (each.type === 'commandRejected' ? each.reason : []))
const ask = (played: Play, command: QuestCommand) => why(played.menu(command))
const kindsOf = (events: readonly SimEvent[]) => events.map(({ type }) => type)

/** 지금 자리 앞에 약한 적을 세우고 없앤다 */
function slay(
  played: Play,
  count: number,
  enemy: 'enemy.shambler' | 'enemy.gaffer' = 'enemy.shambler',
) {
  const { x, z } = played.player
  const spawn = { enemy, x: x + 5, z, medium: 'ash', level: 1, passive: true } as const
  for (let i = 0; i < count; i++) played.menu({ type: 'debug', op: 'spawn', ...spawn })
  return played.step([KILL, HEAL], 3)
}

describe('의뢰판', () => {
  test('첫 곁종을 울리면 열리고 넷이 붙는다. 갈 수 없는 곳의 의뢰는 붙지 않는다', () => {
    const played = play(world, createNewSave(3))
    expect(played.run.quests).toBeNull()
    played.step([{ type: 'debug', op: 'ring', bell: 'poi.sluiceBell' }], 2)
    const { cells, limit } = view(played)
    expect(cells).toHaveLength(4)
    expect(limit).toBe(3)
    for (const { region, kind } of cells) {
      expect(region).toBe('region.pondVillage')
      expect(['hunt', 'bounty', 'gather']).toContain(kind)
    }
    // 손대지 않은 판은 저장에 없다
    expect(played.sim.exportSave()).not.toHaveProperty('quests')
    expect(played.broken).toEqual([])
  })

  test('마을의 판에는 그 스테이지의 일만 붙는다. 사건과 굴은 첫 스테이지를 깬 뒤에 섞인다', () => {
    for (const id of STAGE_IDS) {
      const { board } = STAGE_MAPS[id].village
      const save = saveAt({ ...createNewSave(3), level: 6, scrap: 1e6 }, id)
      const { village } = STAGES[id]
      const rung = [...new Set(['poi.sluiceBell', village])].sort() as typeof save.bells.rung
      const world = { ...save.world, coldGateOpen: true, found: rung, done: rung }
      const bells = { rung, lastTouched: village }
      const { tutorial } = storySave()
      const played = play(worldOf(id), reload({ ...save, bells, world, tutorial } as SaveData))
      played.step([goTo({ x: board.x - 1.2, z: board.z + 1.2 })], 2)
      const regions = new Set<string>()
      const kinds = new Set<string>()
      for (let i = 0; i < 40; i++) {
        for (const { region, kind, bounty } of view(played).cells) {
          kinds.add(kind)
          if (region) regions.add(region)
          if (bounty) expect(BOUNTIES[bounty].region).toBe(region)
        }
        expect(ask(played, { type: 'redrawBoard' }), id).toEqual([])
        played.step()
      }
      expect([...regions]).toEqual([STAGES[id].region])
      expect(kinds.has('event'), id).toBe(id !== 'stage.pond')
    }
  })

  test('셋까지 맡고, 놓으면 처음부터이고, 판을 떠나서는 맡지 못한다', () => {
    const played = open({ cells: [HUNT, GATHER, BOUNTY, EVENT] })
    for (const no of [0, 1, 2]) expect(ask(played, { type: 'takeQuest', no })).toEqual([])
    expect(ask(played, { type: 'takeQuest', no: 3 })).toEqual(['full'])
    expect(ask(played, { type: 'takeQuest', no: 0 })).toEqual(['unavailable'])
    slay(played, 1)
    expect(cell(played, 0)?.have).toBe(1)
    expect(ask(played, { type: 'dropQuest', no: 0 })).toEqual([])
    expect(cell(played, 0)).toMatchObject({ have: 0, stage: 'offer' })
    played.step([goTo({ x: 369, z: 934 })], 2)
    expect(ask(played, { type: 'takeQuest', no: 3 })).toEqual(['unavailable'])
    expect(played.broken).toEqual([])
  })

  test('판 바꾸기는 맡지 않은 종이만 바꾸고 쇳조각을 낸다', () => {
    const played = open({ cells: [taken(HUNT, 1), GATHER, BOUNTY, EVENT] }, { scrap: 5000 })
    const { redrawPrice } = view(played)
    const before = played.run.scrap
    expect(ask(played, { type: 'redrawBoard' })).toEqual([])
    expect(played.run.scrap).toBe(before - redrawPrice)
    expect(cell(played, 0)?.have).toBe(1)
    expect(view(played).cells.map(({ no }) => no)).toEqual([0, 9, 10, 11])
    const poor = open()
    expect(ask(poor, { type: 'redrawBoard' })).toEqual(['materials'])
  })
})

describe('할 일', () => {
  test('사냥: 그 지역의 그 적만 세고, 다 하면 그 자리에서 셋 가운데 하나와 표를 받는다', () => {
    const played = open({ cells: [taken({ ...HUNT, need: 40 }), GATHER, BOUNTY, EVENT] })
    played.step([goTo({ x: 369, z: 934 }), KILL], 60)
    // 근처의 무리를 모두 치운 뒤에 센다
    played.step([HEAL], 5)
    played.step([KILL, HEAL], 5)
    const had = cell(played, 0)?.have ?? 0
    slay(played, 1, 'enemy.gaffer')
    expect(cell(played, 0)?.have).toBe(had)
    slay(played, 2)
    expect(cell(played, 0)).toMatchObject({ have: had + 2, stage: 'taken' })
    const events = slay(played, 40)
    expect(kindsOf(events)).toContain('questReady')
    const { pay } = cell(played, 0) ?? {}
    const { scrap } = played.run
    const { tickets, finished } = view(played)
    expect(ask(played, { type: 'claimQuest', no: 1, reward: 'scrap' })).toEqual(['invalid'])
    expect(ask(played, { type: 'claimQuest', no: 0, reward: 'scrap' })).toEqual([])
    expect(played.run.scrap - scrap).toBe(pay?.scrap.scrap)
    expect(view(played)).toMatchObject({ tickets: tickets + 1, finished: finished + 1 })
    expect(cell(played, 0)).toBeUndefined()
    expect(view(played).cells).toHaveLength(4)
    expect(played.broken).toEqual([])
  })

  test('되찾기: 정예는 늘 흘리고, 걸어가 줍는다', () => {
    const played = open({ cells: [taken({ ...GATHER, need: 6 }), HUNT, BOUNTY, EVENT] })
    played.step([goTo({ x: 369, z: 934 }), KILL], 30)
    for (let i = 0; i < 12 && view(played).items.length === 0; i++) slay(played, 6)
    const [first] = view(played).items
    expect(first?.item).toBe('questItem.floatTag')
    const have = cell(played, 1)?.have ?? 0
    played.step([goTo(first)], 30)
    expect(cell(played, 1)?.have).toBeGreaterThan(have)
    expect(kindsOf(played.events)).toContain('questItemTaken')
    expect(played.broken).toEqual([])
  })

  test('현상범: 자리에 떼와 함께 서고, 떠나도 남고, 잡으면 끝난다', () => {
    const played = open({ cells: [taken(BOUNTY), HUNT, GATHER, EVENT] })
    const { at, crowd } = BOUNTIES['bounty.mudJaw']
    const wanted = () => played.sim.view.enemies.filter(({ alive, bounty }) => alive && bounty)
    expect(wanted()).toHaveLength(0)
    const near = { x: at.x - 10, z: at.z }
    const events = played.step([goTo(near)], 3)
    expect(kindsOf(events)).toContain('bountyStood')
    expect(wanted()).toHaveLength(1)
    expect(wanted()[0]).toMatchObject({ elite: 'elite.pulling', elite2: 'elite.echoing' })
    const loose = () => played.state().enemies.items.filter(({ alive, loose }) => alive && loose)
    const size = crowd.reduce((sum, { count }) => sum + count, 1)
    expect(loose().length).toBeGreaterThan(size * 0.8)
    // 못 잡고 떠나면 거두어지고, 돌아오면 다시 선다
    played.step([goTo(FRONT), HEAL], 120)
    expect(loose()).toHaveLength(0)
    played.step([goTo(near), HEAL], 3)
    expect(wanted()).toHaveLength(1)
    const slain = played.step([KILL, HEAL], 5)
    expect(kindsOf(slain)).toContain('bountySlain')
    expect(cell(played, 2)?.stage).toBe('ready')
    expect(view(played).caught).toEqual(['bounty.mudJaw'])
    played.step([HEAL], 60)
    expect(wanted()).toHaveLength(0)
    const { tickets } = view(played)
    expect(ask(played, { type: 'claimQuest', no: 2, reward: 'gear' })).toEqual([])
    expect(view(played).tickets).toBe(tickets + 2)
    expect(played.broken).toEqual([])
  })

  test('다른 스테이지의 현상범은 그 땅에 가야 서고, 다른 땅에서는 가리킬 데가 없다', () => {
    const lamp: QuestCell = {
      ...{ no: 4, kind: 'bounty', region: 'region.sunkenStreet', bounty: 'bounty.marketLamp' },
      ...{ need: 1, have: 0 },
    }
    const { at } = BOUNTIES['bounty.marketLamp']
    const near = { x: at.x + 9, z: at.z }
    const stood = (each: Play) => each.events.some(({ type }) => type === 'bountyStood')
    const here = open({ cells: [taken(lamp), HUNT, GATHER, EVENT] })
    here.step([HEAL], 70)
    expect(cell(here, 4)?.mark).toBeNull()
    here.step([goTo(near), HEAL], 5)
    expect(stood(here)).toBe(false)

    const id = 'stage.sunkenStreet'
    const save = saveAt(saveWith({ cells: [taken(lamp), HUNT, GATHER, EVENT] }), id)
    const { board } = STAGE_MAPS[id].village
    const there = play(worldOf(id), save)
    there.step([HEAL], 70)
    expect(cell(there, 4)?.mark).toMatchObject(at)
    there.step([goTo(near), HEAL], 5)
    expect(stood(there)).toBe(true)
    there.step([KILL, HEAL], 5)
    expect(cell(there, 4)?.stage).toBe('ready')
    there.step([goTo({ x: board.x - 1.2, z: board.z + 1.2 }), HEAL], 2)
    there.step([KILL, HEAL], 30)
    expect(ask(there, { type: 'claimQuest', no: 4, reward: 'goods' })).toEqual([])
    expect(there.broken).toEqual([])
  })

  test('사건과 굴: 이긴 것을 한 번만 센다', () => {
    const played = open({ cells: [taken({ ...EVENT, need: 2 }), HUNT, GATHER, BOUNTY] })
    played.step([goTo({ x: 172, z: 640 })], 2)
    played.step([KILL, HEAL], 2)
    played.step([{ type: 'debug', op: 'fieldEvent', event: 'event.siege' }], 1)
    const isOver = () => played.events.some(({ type }) => type === 'fieldEventEnded')
    for (let i = 0; i < 60 && !isOver(); i++) played.step([HEAL, KILL], 20)
    played.step([HEAL], 30)
    expect(cell(played, 3)?.have).toBe(1)

    const deep = open({ cells: [taken(DELVE), HUNT, GATHER, BOUNTY] })
    const enter = { gate: 'delve.village', pick: 0, depth: 0 } as const
    deep.step([{ type: 'debug', op: 'delve', ...enter }], 5)
    const { delve } = deep.state().run ?? {}
    if (!delve) throw new Error('굴이 없다')
    delve.won = true
    deep.step([HEAL], 5)
    expect(cell(deep, 3)?.stage).toBe('ready')
    expect(played.broken).toEqual([])
  })
})

describe('의뢰 표', () => {
  test('고른 부위의 이름쇠를 준다. 벌은 도편수 뒤에 열린다', () => {
    const played = open({ tickets: 20 })
    const { prices, namedSlots, tickets } = view(played)
    expect(prices.named).toBe(6)
    expect(namedSlots.length).toBeGreaterThan(0)
    const slot = namedSlots[0]
    expect(ask(played, { type: 'spendTickets', prize: 'named', slot })).toEqual([])
    expect(view(played).tickets).toBe(tickets - 6)
    const got = played.run.bag.filter((each) => each?.unique)
    expect(got).toHaveLength(1)
    expect(got[0]?.slot).toBe(slot)
    if (prices.set === null) {
      expect(ask(played, { type: 'spendTickets', prize: 'set', slot })).toEqual(['unavailable'])
    }
    const poor = open({ tickets: 2 })
    expect(ask(poor, { type: 'spendTickets', prize: 'named', slot })).toEqual(['materials'])
  })
})

describe('마을 사람의 부탁', () => {
  test('차례로 셋을 마치면 보탬이 남는다', () => {
    const npc = 'npc.guide'
    // 셋째는 서리 능선의 일이라 거기 갈 수 있어야 열린다
    const shut = open({ favors: { [npc]: { done: 2 } } })
    expect(view(shut).favors.find((each) => each.npc === npc)?.stage).toBe('shut')
    const played = open(
      {},
      { stage: { now: 'stage.pond', cleared: STAGE_IDS.slice(0, 3), away: {} } },
    )
    const favor = () => view(played).favors.find((each) => each.npc === npc)
    expect(ask(played, { type: 'takeFavor', npc })).toEqual(['unavailable'])
    for (let step = 0; step < 3; step++) {
      played.step([goTo(besideNpc(npc)), KILL, HEAL], 2)
      expect(favor()).toMatchObject({ stage: 'offer', favor: favorOf(npc, step), done: step })
      expect(ask(played, { type: 'takeFavor', npc })).toEqual([])
      expect(ask(played, { type: 'finishFavor', npc })).toEqual(['unavailable'])
      const { poi, need } = FAVORS[favorOf(npc, step)]
      const at = world.land?.layout.pois.find(({ id }) => id === poi)?.at
      if (at) {
        played.step([goTo(at), HEAL], 3)
      } else {
        const { quests } = played.state().run ?? {}
        if (quests) quests.favors = { ...quests.favors, [npc]: { done: step, have: need } }
      }
      played.step([goTo(besideNpc(npc)), HEAL], 2)
      expect(favor()?.stage).toBe('ready')
      expect(ask(played, { type: 'finishFavor', npc })).toEqual([])
    }
    expect(favor()?.stage).toBe('over')
    expect(view(played).helps).toEqual([npc])
    expect(played.player.flask.max).toBe(4)
    played.step([HEAL], 2)
    expect(played.broken).toEqual([])
    // 다시 열어도 남는다
    const again = play(world, reload(played.sim.exportSave() as SaveData))
    expect(again.player.flask.max).toBe(4)
  })

  test('가져오는 부탁은 재료를 내고, 다른 보탬도 값에 듣는다', () => {
    const all = Object.fromEntries(FAVOR_NPCS.map((id) => [id, { done: 3 }]))
    const plain = open({ favors: { 'npc.smith': { done: 0, have: 0 } } })
    const helped = open({ favors: all })
    expect(view(helped).limit).toBe(4)
    expect(view(helped).helps).toHaveLength(6)
    const goods = plain.state().run?.growth
    plain.step([goTo(besideNpc('npc.smith'))], 2)
    expect(ask(plain, { type: 'finishFavor', npc: 'npc.smith' })).toEqual(['materials'])
    if (goods) goods.goods = { ...goods.goods, 'material.ironScale': 12 }
    plain.step()
    expect(ask(plain, { type: 'finishFavor', npc: 'npc.smith' })).toEqual([])
    expect(plain.run.growth?.goods['material.ironScale']).toBe(2)
  })
})

test('보탬: 가방이 넘치면 보관함으로, 꾸러미와 벼림은 싸게', () => {
  const start = open({}, { scrap: 100_000 })
  const item = { ...start.run.equipped['slot.apron'] } as Item
  const bag = start.run.bag.map(() => ({ ...item, itemLevel: 1 }))
  const all = Object.fromEntries(FAVOR_NPCS.map((id) => [id, { done: 3 }]))
  const plain = open({}, { scrap: 100_000, bag })
  const helped = open({ favors: all }, { scrap: 100_000, bag })
  const priceOf = ({ run }: Play) => run.trade?.bundlePrice ?? 0
  expect(priceOf(helped)).toBe(Math.round(priceOf(plain) * 0.75))
  const cost = { scrap: 151, goods: [] }
  const [cheap, full] = [helped, plain].map((each) => {
    const run = each.state().run
    return run && forgeCost(run, cost)
  })
  expect(full).toEqual(cost)
  expect(cheap).toEqual({ ...cost, scrap: 121 })
  for (const each of [plain, helped]) {
    const { run } = each.state()
    if (run)
      giveItems({ state: each.state(), world, emit: () => {} } as never, run, [item], each.player)
    each.step([HEAL], 90)
  }
  const stashed = ({ run }: Play) => run.growth?.stash.filter(Boolean).length
  expect(stashed(plain)).toBe(0)
  expect(stashed(helped)).toBe(1)
  expect(helped.broken).toEqual([])
})

describe('자리와 표', () => {
  const state = open().state()
  test('현상범의 자리는 걸을 수 있고 사냥감은 있는 적이다', () => {
    for (const id of BOUNTY_IDS) {
      const { at, marks, region } = BOUNTIES[id]
      const ground = worldOf(stageOfRegion(region))
      expect(ground.walk.clearanceAt(at.x, at.z), id).toBeGreaterThanOrEqual(2)
      expect(canGo(ground, at.x, at.z, 1.5, 0, 0.6) || canGo(ground, at.x, at.z, 0, 1.5, 0.6)).toBe(
        true,
      )
      expect(marks[0]).not.toBe(marks[1])
      expect(QUEST_REGIONS).toContain(region)
    }
    expect(
      new Set(BOUNTY_IDS.map((id) => BOUNTIES[id].marks.join() + BOUNTIES[id].lead)).size,
    ).toBe(BOUNTY_IDS.length)
    // 되울림의 단계가 올라 무리에 다른 적이 섞여도, 붙는 사냥은 한 번에 서는 수로 마친다
    for (const tier of [0, 1, 2, 4, 7, 10]) {
      const echo = tier > 0 ? { tier } : null
      const run = { ...state.run, echo, quests: null } as unknown as RunState
      const drawn = Array.from({ length: 150 }, (_, no) =>
        drawPaper({ state, world }, run, no, []),
      ).filter((each) => each?.kind === 'hunt') as QuestCell[]
      expect(drawn.length).toBeGreaterThan(20)
      for (const { region, enemy, need } of drawn) {
        const has = region && enemy ? supplyOf(world, region, enemy, tier) : 0
        expect(need, `${tier} ${region} ${enemy}`).toBeLessThanOrEqual(has * 0.75)
        expect(need).toBeGreaterThanOrEqual(20)
        expect(need).toBeLessThanOrEqual(120)
      }
    }
    for (const rows of Object.values(HUNTS)) {
      for (const { enemy, need } of rows ?? []) {
        expect(ENEMIES[enemy]).toBeDefined()
        expect(need).toBeGreaterThanOrEqual(40)
        expect(need).toBeLessThanOrEqual(120)
      }
    }
  })

  test('의뢰판과 여섯 사람 앞에 설 수 있다', () => {
    for (const at of [FRONT, ...FAVOR_NPCS.map(besideNpc)]) {
      const played = open()
      played.step([goTo(at)], 3)
      expect(distance(played.player, at)).toBeLessThan(0.8)
    }
    expect(open().run.use?.kind).toBe('board')
  })
})

describe('저장과 재생', () => {
  const quests: QuestSave = {
    ...{ next: 9, cells: [taken(HUNT, 2), GATHER, taken(BOUNTY), EVENT], tickets: 4, spent: 6 },
    ...{ finished: 5, caught: ['bounty.mudJaw'], favors: { 'npc.elder': { done: 1, have: 0 } } },
  }
  test('왕복해도 같고, 엉뚱한 값은 버리거나 고친다', () => {
    const save = saveWith(quests)
    expect(save.quests).toEqual(quests)
    // 옛 저장을 채운 공적이 표를 더할 수 있다
    const { tickets: _, ...kept } = quests
    expect(play(world, save).sim.exportSave()).toMatchObject({ quests: kept })
    const read = (value: unknown) => {
      const result = decodeSave(JSON.stringify({ ...storySave(), quests: value }))
      if (result.status !== 'ok') throw new Error(result.status)
      return result
    }
    for (const bad of [1, [], 'x', null]) expect(read(bad).save).not.toHaveProperty('quests')
    const fixed = read({
      ...quests,
      cells: [taken(HUNT, 99), { ...BOUNTY, bounty: 'bounty.none' }, { ...EVENT, no: 40 }, 3],
      ...{ tickets: 1e9, favors: { 'npc.elder': { done: 9 }, 'npc.x': { done: 1 } } },
    })
    expect(fixed.save.quests?.cells).toEqual([taken(HUNT, 3)])
    expect(fixed.save.quests).toMatchObject({ tickets: 999, favors: { 'npc.elder': { done: 3 } } })
    expect(fixed.repairs.length).toBeGreaterThan(3)
    expect(view(play(world, fixed.save)).cells).toHaveLength(4)
  })

  test('기록을 다시 돌리면 같다', () => {
    const played = open({ cells: [taken(HUNT), GATHER, taken(BOUNTY), EVENT] })
    slay(played, 4)
    played.menu({ type: 'claimQuest', no: 0, reward: 'gear' })
    played.step([goTo(BOUNTIES['bounty.mudJaw'].at), HEAL], 200)
    const again = playReplay(JSON.parse(JSON.stringify(played.exportReplay())), world)
    expect(again.finalHash).toBe(played.sim.hash())
  })
})
