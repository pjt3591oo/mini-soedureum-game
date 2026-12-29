// 떼에 맞춘 전리품의 규칙을 진짜 월드에서 본다(01의 11.1·12.3·12.4절): 줍자마자 분해, 떨어지는 수, 바닥 풀, 몰아치기의 경험치.
// 적을 치우고 자리를 옮기는 데만 디버그 명령을 쓴다.
import { beforeAll, describe, expect, test } from 'vitest'
import { FOREMAN_DROPS } from '../../src/data/drops.ts'
import { PACE, paceMul } from '../../src/data/levels.ts'
import { DROP } from '../../src/data/places.ts'
import { SPREE } from '../../src/data/spree.ts'
import type { AutoSalvage } from '../../src/shared/growth.ts'
import type { GearSlotId, GearTier } from '../../src/shared/growthIds.ts'
import { BAG_SLOTS } from '../../src/shared/growthLimits.ts'
import type { Command, DeepReadonly, Item, MenuCommand, SimEvent } from '../../src/shared/types.ts'
import { createContext, type SimContext } from '../../src/sim/context.ts'
import { createInvariants } from '../../src/sim/invariants.ts'
import { dropItems, payKill, stowItems, tickDrops } from '../../src/sim/pond/rewards.ts'
import { exportRun, type RunState } from '../../src/sim/pond/run.ts'
import { createRecordedSim, playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import { createState, type SimState } from '../../src/sim/state.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { openStage } from '../bots/storyRun.ts'

let world: GeneratedWorld
beforeAll(() => {
  world = openStage('stage.pond')
})

const AFFIXES = ['affix.health', 'affix.armor', 'affix.moveSpeed'] as const
const COUNTS: Readonly<Record<GearTier, number>> = {
  ...{ blackIron: 0, redCopper: 1, brass: 2, quenchSteel: 3, named: 3 },
}
const make = (tier: GearTier, itemLevel: number, slot: GearSlotId = 'slot.apron'): Item => ({
  ...{ slot, tier, itemLevel },
  affixes: AFFIXES.slice(0, COUNTS[tier]).map((id) => ({ id, value: 5 })),
})
/** 황동 레벨 5. 어림값은 9다 */
const WORN = make('brass', 5)

function begun(more: (save: SaveData) => void = () => {}): SaveData {
  const save = createNewSave(7)
  save.level = 5
  save.equipped['slot.apron'] = WORN
  save.world.coldGateOpen = true
  save.stage = { now: 'stage.pond', cleared: [], away: {} }
  more(save)
  return save
}

/** 상태를 바로 만지는 자리. 뽑기를 거치지 않고 정한 장비를 놓는다 */
function bench(save = begun()) {
  const events: SimEvent[] = []
  const state = createState(7, world, save)
  const { run } = state
  if (!run) throw new Error('회차가 없다')
  const ctx: SimContext = createContext(state, world, (event) => events.push(event))
  const types = () => events.splice(0).map(({ type }) => type)
  return { ctx, run, state, events, types }
}
const held = ({ bag }: DeepReadonly<RunState>) => bag.filter((item) => item !== null)
const lying = ({ drops }: RunState) => drops.items.filter(({ alive }) => alive)

describe('줍자마자 분해', () => {
  const pick = (upTo: AutoSalvage, item: Item, from = begun()) => {
    const it = bench(from)
    it.run.growth.autoSalvage = upTo
    const { x, z } = it.state.player
    dropItems(it.ctx, it.run, [item], { x, z })
    it.types()
    for (let i = 0; i <= DROP.settleTicks; i++) tickDrops(it.ctx, it.run)
    expect(lying(it.run)).toHaveLength(0)
    expect(it.run.itemsTaken).toBe(1)
    return { kept: held(it.run).length === 1, scrap: it.run.scrap, types: it.types(), it }
  }

  test('처음에는 꺼져 있어 모두 가방에 든다', () => {
    expect(bench().run.growth.autoSalvage).toBeNull()
    expect(pick(null, make('blackIron', 1))).toMatchObject({ kept: true, scrap: 0 })
  })

  test('고른 등급까지만 녹고 쇳조각과 쇠비늘은 분해와 같다', () => {
    const rows: [AutoSalvage, GearTier, boolean][] = [
      ['blackIron', 'blackIron', false],
      ['blackIron', 'redCopper', true],
      ['redCopper', 'redCopper', false],
      ['redCopper', 'brass', true],
      ['brass', 'brass', false],
      ['brass', 'quenchSteel', true],
    ]
    for (const [upTo, tier, kept] of rows) {
      expect(pick(upTo, make(tier, 1)).kept, `${upTo} ${tier}`).toBe(kept)
    }
    const { scrap, types, it } = pick('brass', make('brass', 1))
    expect([scrap, it.run.growth.goods['material.ironScale']]).toEqual([24, 1])
    expect(types).toEqual(['lootTaken', 'scrapGained', 'goodGained'])
  })

  test('낀 것보다 센 장비, 빈 부위의 장비, 잠근 것, 이름쇠는 남는다', () => {
    // 낀 황동 레벨 5는 접사 둘을 네 레벨로 쳐 9다. 같으면 녹는다
    expect(pick('brass', make('blackIron', 9)).kept).toBe(false)
    expect(pick('brass', make('blackIron', 10)).kept).toBe(true)
    expect(pick('brass', make('redCopper', 7)).kept).toBe(false)
    expect(pick('brass', make('redCopper', 8)).kept).toBe(true)
    expect(pick('brass', make('blackIron', 1, 'slot.boots')).kept).toBe(true)
    expect(pick('brass', { ...make('blackIron', 1), locked: true }).kept).toBe(true)
    const named: Item = { ...make('named', 1, 'slot.belt'), unique: 'unique.sevenPouches' }
    expect(pick('brass', named).kept).toBe(true)
  })

  test('가방이 가득 차도 녹일 것은 줍고, 남길 것은 바닥에 둔다', () => {
    const it = bench(begun((save) => save.bag.fill(make('quenchSteel', 5))))
    it.run.growth.autoSalvage = 'redCopper'
    const { x, z } = it.state.player
    dropItems(it.ctx, it.run, [make('blackIron', 2), make('brass', 9)], { x, z })
    for (let i = 0; i <= DROP.settleTicks; i++) tickDrops(it.ctx, it.run)
    expect(lying(it.run).map(({ tier, full }) => [tier, full])).toEqual([['brass', true]])
    expect(it.run.scrap).toBe(6)
  })

  test('상자처럼 곧바로 주는 장비도 녹고, 여럿이면 쇳조각을 한 번에 알린다', () => {
    const it = bench()
    it.run.growth.autoSalvage = 'blackIron'
    const items = [make('blackIron', 1), make('blackIron', 1), make('brass', 1)]
    expect(stowItems(it.ctx, it.run, items, it.state.player)).toEqual([])
    expect([held(it.run).length, it.run.scrap, it.run.itemsTaken]).toEqual([1, 10, 3])
    expect(it.types()).toEqual(['lootTaken', 'lootTaken', 'lootTaken', 'scrapGained'])
  })

  test('명령은 셋과 끄기만 받고, 저장을 건너 이어지며, 재생이 같다', () => {
    const save = begun()
    const recorded = createRecordedSim({ build: 'test', runSeed: 7, world, save })
    const { sim } = recorded
    const send = (upTo: unknown) => {
      sim.applyPaused([{ type: 'setAutoSalvage', upTo } as MenuCommand])
      return [...sim.drainEvents()].map(({ type }) => type)
    }
    sim.step([])
    sim.drainEvents()
    for (const upTo of ['quenchSteel', 'named', 'silver', undefined, 3]) {
      expect(send(upTo)).toEqual(['commandRejected'])
    }
    expect(send('redCopper')).toEqual([])
    expect(sim.view.run?.growth?.autoSalvage).toBe('redCopper')
    const { text, repairs } = encodeSave(sim.exportSave())
    const read = decodeSave(text)
    if (read.status !== 'ok') throw new Error(read.status)
    expect([repairs, read.repairs, read.save.growth?.autoSalvage]).toEqual([[], [], 'redCopper'])
    const next = createSim({ runSeed: 7, world, save: read.save })
    expect(next.view.run?.growth?.autoSalvage).toBe('redCopper')
    expect(send(null)).toEqual([])
    expect(sim.exportSave().growth).toBeUndefined()
    send('brass')
    for (let i = 0; i < 700; i++) sim.step([])
    const replay = recorded.exportReplay()
    const again = playReplay(JSON.parse(JSON.stringify(replay)), world)
    expect(again.finalHash).toBe(sim.hash())
  })

  test('칸이 없는 옛 저장은 고침 없이 열리고, 모르는 값은 버린다', () => {
    const old = begun((save) => {
      const { growth } = bench().run
      const { attributes, stash, quick } = growth
      save.growth = {
        ...{ attributes: { ...attributes, 'attribute.might': 1 }, ranks: {}, branches: {} },
        ...{ passives: {}, worn: {}, stash: [...stash] as null[], goods: {} },
        ...{ quick: [...quick], slot3: null, marks: [] },
      }
    })
    const { text } = encodeSave(old)
    expect(text).not.toContain('autoSalvage')
    const read = decodeSave(text)
    if (read.status !== 'ok') throw new Error(read.status)
    expect(read.repairs).toEqual([])
    expect(bench(read.save).run.growth.autoSalvage).toBeNull()
    const raw = JSON.parse(text)
    raw.growth.autoSalvage = 'quenchSteel'
    const broken = decodeSave(JSON.stringify(raw))
    if (broken.status !== 'ok') throw new Error(broken.status)
    expect(broken.repairs).toEqual(['growth.autoSalvage'])
    expect(broken.save.growth).not.toHaveProperty('autoSalvage')
  })
})

describe('바닥의 장비', () => {
  const at = { x: 640, z: 845 }

  test(`${DROP.pool}개를 넘으면 가장 낮은 등급의 가장 오래된 것부터 사라진다`, () => {
    const it = bench()
    const put = (tier: GearTier, count: number) => {
      for (let i = 0; i < count; i++) dropItems(it.ctx, it.run, [make(tier, 1 + (i % 12))], at)
    }
    const count = (tier: GearTier) => lying(it.run).filter((each) => each.tier === tier).length
    put('blackIron', 1)
    it.run.drops.items[0].age = 50
    const { gen } = it.run.drops.items[0]
    put('blackIron', 9)
    put('brass', DROP.pool - 11)
    put('named', 1)
    expect(lying(it.run)).toHaveLength(DROP.pool)
    put('redCopper', 1)
    expect([count('blackIron'), count('redCopper')]).toEqual([9, 1])
    expect(it.run.drops.items[0]).toMatchObject({ alive: true, tier: 'redCopper' })
    expect(it.run.drops.items[0].gen).not.toBe(gen)
    put('brass', 10)
    expect([count('blackIron'), count('redCopper'), count('named')]).toEqual([0, 0, 1])
    // 바닥에 더 낮은 것이 없으면 새것을 놓지 않는다. 있던 황동이 흑철에 밀리지 않는다
    it.types()
    put('blackIron', 5)
    expect([count('blackIron'), count('brass'), count('named')]).toEqual([0, DROP.pool - 1, 1])
    expect(it.types()).toEqual([])
  })

  test('저장에는 남길 것이 먼저 들고, 녹일 것은 남은 칸에만 든다', () => {
    const fill = BAG_SLOTS - 2
    const it = bench(begun((save) => save.bag.fill(make('quenchSteel', 5), 0, fill)))
    it.run.growth.autoSalvage = 'blackIron'
    dropItems(it.ctx, it.run, [make('blackIron', 1), make('blackIron', 2), make('brass', 9)], at)
    const { bag, growth } = exportRun(it.state)
    expect(bag.slice(fill).map((item) => item?.tier)).toEqual(['brass', 'blackIron'])
    expect(growth?.autoSalvage).toBe('blackIron')
  })
})

describe('처치의 보상', () => {
  /** 비틀쇠 하나를 잡는다. 경험치와 쇳조각은 뽑기를 타지 않는다 */
  const slay = (it: ReturnType<typeof bench>, elite = false) => {
    const enemy = it.state.enemies.items[0]
    Object.assign(enemy, { id: 'enemy.shambler', level: 5, x: 640, z: 845 })
    enemy.elite = elite ? 'elite.echoing' : null
    payKill(it.ctx, it.run, enemy, false)
  }

  test('정예는 셋, 도편수는 여섯을 떨어뜨린다', () => {
    const it = bench()
    slay(it, true)
    expect(lying(it.run).filter(({ tier }) => tier !== 'named')).toHaveLength(3)
    expect(FOREMAN_DROPS.count).toBe(6)
  })

  test('몰아치기의 단만큼 경험치만 는다', () => {
    const plain = bench()
    slay(plain)
    expect([plain.run.xp, plain.run.scrap]).toEqual([22, 3])
    const last = SPREE.steps[SPREE.steps.length - 1]
    const fast = bench()
    Object.assign(fast.run.spree, { count: last.from, step: SPREE.steps.length - 1, left: 100 })
    slay(fast)
    expect([fast.run.xp, fast.run.scrap]).toEqual([33, 3])
  })

  test('이야기보다 앞선 레벨마다 처치의 경험치가 반으로 준다', () => {
    expect(PACE).toEqual({ from: 5, perForeman: 2, mul: 0.5 })
    expect([1, 5, 6, 7].map((level) => paceMul(level, 0))).toEqual([1, 1, 0.5, 0.25])
    expect([7, 8, 12].map((level) => paceMul(level, 1))).toEqual([1, 0.5, 1 / 32])
    expect([11, 12].map((level) => paceMul(level, 3))).toEqual([1, 0.5])
    const it = bench(
      begun((save) => {
        save.level = 7
      }),
    )
    slay(it)
    expect([it.run.xp, it.run.scrap]).toEqual([6, 3])
  })
})

/** 명령을 거치는 처치도 불변식을 지킨다 */
test('떼를 치우고 줍는 동안 상태가 규칙을 지킨다', () => {
  const problems: string[] = []
  const invariants = createInvariants(world)
  let state: DeepReadonly<SimState> | null = null
  const save = begun()
  const { sim } = createRecordedSim({
    ...{ build: 'test', runSeed: 7, world, save },
    trace: (now) => {
      state = now
    },
  })
  const step = (...commands: Command[]) => {
    sim.step(commands)
    const events = [...sim.drainEvents()]
    if (state) problems.push(...invariants(state, events))
  }
  sim.applyPaused([{ type: 'setAutoSalvage', upTo: 'brass' }])
  for (const [x, z] of [
    [390, 930],
    [478, 888],
    [640, 845],
    [606, 864],
  ]) {
    step({ type: 'debug', op: 'teleport', x, z })
    step()
    step({ type: 'debug', op: 'kill' })
    for (let i = 0; i < DROP.settleTicks + 5; i++) step()
  }
  expect(sim.view.run?.scrap).toBeGreaterThan(0)
  expect(problems).toEqual([])
})
