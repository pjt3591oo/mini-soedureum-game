// 못골의 사건이 저장과 화면으로 이어지는지 본다. sim은 진짜이고 저장소와 탭 잠금만 가짜다.
import { signal } from '@preact/signals'
import { expect, test, vi } from 'vitest'
import { POND_SAVE_V1 } from '../../tools/checks/pondSaveV1.ts'
import { createStageWorld } from '../../tools/checks/stageWorld.ts'
import { journeyOf } from '../data/journey.ts'
import { STAGES } from '../data/stages.ts'
import { enterStage, findPoi, folkHere, STAGE_MAPS, stageHere } from '../data/world/stages/index.ts'
import type { NpcId, PoiId } from '../shared/ids.ts'
import type { StageId } from '../shared/stages.ts'
import type { Command, SimEvent, Vec2 } from '../shared/types.ts'
import { createNewSave, type SaveData } from '../sim/save/schema.ts'
import { stageSaveOf } from '../sim/save/stageCodec.ts'
import { createSim } from '../sim/sim.ts'
import type { GeneratedWorld } from '../sim/world/generate.ts'
import type { Screen } from '../ui/gameUi.tsx'
import { openSave } from './autosave.ts'
import { handOver, takeOver } from './passing.ts'
import { createPondGame } from './pondGame.ts'
import { loadRunNotes } from './runNotes.ts'
import type { Stage } from './session.ts'
import { createMemoryStore, SAVE_KEY } from './storage.ts'

const worlds = new Map<StageId, GeneratedWorld>()
/** 무대처럼 그 스테이지에 들어선다 */
function worldOf(id: StageId): GeneratedWorld {
  enterStage(id)
  const world = worlds.get(id) ?? createStageWorld(id)
  worlds.set(id, world)
  return world
}
/** 지금 스테이지에서 F로 쓰는 것의 자리 */
function useOf(kind: string, poi?: PoiId): Vec2 {
  const { usables = [] } = stageHere().layout
  const found = usables.find((each) => each.kind === kind && (!poi || each.poi === poi))
  if (!found) throw new Error(`${kind} ${poi}가 없다`)
  return { x: found.x, z: found.z }
}
const besideFolk = (id: NpcId): Vec2 => {
  const found = folkHere(id)
  if (!found) throw new Error(id)
  return { x: found.x - 0.9, z: found.z + 0.9 }
}
const { village: KILN_TOWN, yard: CHAR_YARD } = STAGES['stage.charWood']
const YARD_AT = findPoi(CHAR_YARD)?.poi.at as Vec2
/** 숯어미의 터 안. 들어서면 싸움이 열린다 */
const IN_YARD = { x: YARD_AT.x, z: YARD_AT.z + 7 }
const SOCKET = journeyOf(STAGE_MAPS['stage.charWood']).socket as Vec2

type Store = ReturnType<typeof createMemoryStore>
const locks = {
  request: (_name: string, _options: LockOptions, held: (lock: Lock | null) => unknown) =>
    Promise.resolve(held({ name: 'save', mode: 'exclusive' })),
} as unknown as LockManager

/** 물목 종까지 온 저장 */
function begun(change: (save: SaveData) => void = () => {}): Store {
  const save = createNewSave(5)
  save.world.coldGateOpen = true
  save.bells = { rung: ['poi.sluiceBell'], lastTouched: 'poi.sluiceBell' }
  save.world.found = ['poi.sluiceBell']
  save.world.done = ['poi.sluiceBell']
  change(save)
  return createMemoryStore({ [SAVE_KEY]: JSON.stringify(save) })
}
const stored = (store: Store): SaveData | null =>
  JSON.parse(store.getItem(SAVE_KEY) ?? 'null') as SaveData | null

async function open(store: Store, known: readonly string[] = [], notes = store) {
  const opened = await openSave(store, locks)
  const now = opened.save ? stageSaveOf(opened.save).now : 'stage.pond'
  const sim = createSim({ runSeed: 5, world: worldOf(now), save: opened.save ?? undefined })
  const { run } = sim.view
  if (!run) throw new Error('회차가 없다')
  const screen = signal<Screen>('none')
  const shown: Screen[] = []
  const moved: unknown[] = []
  const game = createPondGame({
    ...{ stage: { sim, exportSave: sim.exportSave } as unknown as Stage, run, opened },
    ...{ isNew: false, screen, knownHints: () => known, notes },
    show: (next) => {
      shown.push(next)
      // 의식의 도면은 저절로 닫힌다
      if (next !== 'ritual') screen.value = next
    },
    ...{ onBagOpened() {}, onSkillWorn() {}, onNew() {}, onPractice() {} },
    onStage: (held) => moved.push(held),
  })
  const present = () => {
    const events: SimEvent[] = [...sim.drainEvents()]
    game.present(sim.view as Parameters<typeof game.present>[0], events)
  }
  const step = (...commands: Command[]) => {
    sim.step(commands)
    present()
  }
  return {
    ...{ game, run, screen, shown, moved, step, present, view: sim.view },
    revive() {
      sim.applyPaused([{ type: 'revive' }])
      present()
    },
    /** 옮기고, 둘레를 비우고, 안전해질 때까지 기다린다 */
    go(at: Vec2) {
      step({ type: 'debug', op: 'teleport', ...at })
      for (let i = 0; i < 600 && (i === 0 || !run.safe); i++) step({ type: 'debug', op: 'kill' })
    },
    wait(ticks: number) {
      for (let i = 0; i < ticks; i++) step()
    },
  }
}

test('종을 울리면 저장하고, 다시 열면 그 뒤에서 잇는다', async () => {
  const store = createMemoryStore()
  const first = await open(store)
  first.step({ type: 'debug', op: 'gate', id: 'gate.cold', open: true })
  first.go(useOf('bell', 'poi.sluiceBell'))
  expect(stored(store)?.bells.rung ?? []).toEqual([])
  first.step({ type: 'use' })
  expect(stored(store)?.bells.rung).toEqual(['poi.sluiceBell'])
  expect(first.game.ui.hud.save.value).toBe('saved')

  const again = await open(store)
  expect(again.run.bells).toEqual(['poi.sluiceBell'])
  expect(again.game.ui.save).toMatchObject({ bell: 'poi.sluiceBell', level: 1 })
})

test('마을 사람에게 F를 쓰면 그 사람의 화면이 열리고, 산 것이 저장된다. 벼림과 보관함은 정비 화면으로 간다', async () => {
  const store = begun((save) => {
    save.scrap = 1000
  })
  const { game, go, step, present, screen, run } = await open(store)
  go(besideFolk('npc.smith'))
  step({ type: 'use' })
  expect(screen.value).toBe('npc')
  expect(game.ui.npc.value).toBe('npc.smith')
  const before = game.ui.tidy.value
  expect(before?.run.trade?.gear).toHaveLength(6)
  before?.send({ type: 'buyGear', index: 0 })
  present()
  expect(run.bag[0]).not.toBeNull()
  // 뷰가 같은 객체라 번호를 바꿔 다시 그리게 한다
  expect(game.ui.tidy.value?.revision).not.toBe(before?.revision)
  expect(stored(store)?.trade?.soldOut).toEqual([0])
  game.ui.onGear()
  expect(screen.value).toBe('inventory')
})

test('시렁은 고르지 않고 닫아도, 다시 열어도 또 열린다. 고르면 저장하고 닫는다', async () => {
  const store = begun((save) => {
    save.world.done = ['poi.pondAltar', 'poi.sluiceBell']
    save.skills.owned = ['skill.ringIron']
  })
  const first = await open(store)
  first.go(useOf('rack'))
  first.step({ type: 'use' })
  expect(first.screen.value).toBe('choice')
  expect(first.game.ui.offer.value).toHaveLength(3)
  first.screen.value = 'none'
  first.wait(5)

  const again = await open(store)
  again.go(useOf('rack'))
  again.step({ type: 'use' })
  expect(again.screen.value).toBe('choice')
  const [rattle] = again.game.ui.offer.value
  again.game.ui.onTake(rattle)
  again.present()
  expect(again.screen.value).toBe('none')
  expect(stored(store)?.rattles.owned).toEqual([rattle])
  expect(again.run.rackTaken).toBe(true)
})

test('끝 보스를 꺾으면 한 줄로 알리고, 떨어진 것이 보인 뒤에 마무리 화면을 연다', async () => {
  const store = begun()
  const it = await open(store)
  const at = findPoi(STAGES['stage.pond'].yard)?.poi.at as Vec2
  it.step({ type: 'debug', op: 'teleport', x: at.x - 4, z: at.z + 6 })
  for (let i = 0; i < 600 && !it.run.stage?.cleared.length; i++) {
    it.step(...(it.view.boss ? [{ type: 'debug', op: 'kill' } as const] : []))
  }
  expect(it.run.stage?.open).toEqual(['stage.pond', 'stage.charWood'])
  expect(stored(store)?.stage?.cleared).toEqual(['stage.pond'])
  expect(it.game.ui.hud.passage.value).toBe('pond')
  expect(it.game.ui.hud.goal.value).toBe('stageExit')
  it.wait(470)
  expect(it.screen.value).toBe('none')
  it.wait(20)
  expect(it.screen.value).toBe('clear')

  // 닫으면 그 땅에 남고, 단추를 누르면 다음 땅에 선 저장으로 다시 연다
  it.screen.value = 'none'
  it.go(it.view.player)
  it.wait(600)
  expect(it.screen.value).toBe('none')
  it.step({ type: 'goStage', to: 'stage.charWood' })
  expect(it.moved).toEqual([null])
  expect(it.game.covering).toBe(true)
  expect(stored(store)?.stage).toMatchObject({ now: 'stage.charWood', cleared: ['stage.pond'] })
  const next = await open(store)
  expect(next.run.stage?.now).toBe('stage.charWood')
})

test('저장하지 못한 채 건너가면 저장을 손에 들려 보낸다', async () => {
  const store = begun((save) => {
    save.stage = { now: 'stage.pond', cleared: ['stage.pond'], away: {} }
  })
  const it = await open(store)
  // 다른 탭이 같은 회차를 더 나아가 저장했다
  store.setItem(SAVE_KEY, JSON.stringify({ ...stored(store), saveId: 99 }))
  it.go(it.view.player)
  it.step({ type: 'goStage', to: 'stage.charWood' })
  expect(it.moved).toMatchObject([{ stopped: true, save: { stage: { now: 'stage.charWood' } } }])
  const passed = createMemoryStore()
  handOver(passed, it.moved[0] as Parameters<typeof handOver>[1])
  const none = { save: null, trouble: null, slot: null }
  expect(takeOver(passed, none).save?.stage?.now).toBe('stage.charWood')
  expect(takeOver(passed, none).save).toBeNull()
})

test('못골만 있던 때의 저장은 못골을 깬 것으로 치고 숲에서 이어진다', async () => {
  const it = await open(createMemoryStore({ [SAVE_KEY]: POND_SAVE_V1 }))
  it.wait(1)
  expect(it.game.ui.save).toMatchObject({ level: 3 })
  expect(it.run.wedge).toBe('none')
  expect(it.run.stage).toMatchObject({ now: 'stage.charWood', cleared: ['stage.pond'] })
})

/** 숯어미를 꺾은 저장 */
const slain = (save: SaveData) => {
  save.stage = { now: 'stage.charWood', cleared: ['stage.pond'], away: {} }
  save.bells.rung = [KILN_TOWN, 'poi.sluiceBell']
  save.bells.lastTouched = KILN_TOWN
  save.foremen.beaten = ['boss.charMother']
  for (const list of [save.world.found, save.world.done]) {
    list.push(KILN_TOWN, CHAR_YARD)
    list.sort()
  }
}

test('숯어미와 싸우다 쓰러지면 터의 어귀에서 일어난다고 알리고, 막대를 거둔다', async () => {
  const it = await open(
    begun((save) => {
      slain(save)
      save.foremen.beaten = []
      save.world.done = save.world.done.filter((id) => id !== CHAR_YARD)
    }),
  )
  it.wait(1)
  const { hud, fallen } = it.game.ui
  expect(hud.boss.value).toBe(null)
  it.step({ type: 'debug', op: 'teleport', ...IN_YARD })
  it.wait(3)
  expect([hud.boss.value, hud.bossPlatesMax.value, hud.goalWay.value]).toEqual([
    ...['boss.charMother', 3, ''],
  ])
  for (let i = 0; i < 6000 && it.view.player.motion !== 'dead'; i++) it.step()
  expect(it.view.player.motion).toBe('dead')
  expect(fallen.value).toMatchObject({ bell: KILN_TOWN, boss: 'boss.charMother', scar: 0 })
  it.revive()
  it.wait(2)
  const far = Math.hypot(it.view.player.x - YARD_AT.x, it.view.player.z - YARD_AT.z)
  expect(far).toBeGreaterThan(20)
  expect(far).toBeLessThan(50)
  expect([hud.boss.value, fallen.value.boss]).toEqual([null, null])
})

/** 끼운 쐐기를 두드려 달군 뒤 백열에서 모아 친다 */
function drive(it: Awaited<ReturnType<typeof open>>, { x, z }: Vec2 = SOCKET) {
  const aim = { type: 'aim', x: Math.round(x * 32), z: Math.round(z * 32) } as const
  it.step(aim, { type: 'light', down: true })
  for (let i = 0; i < 1800 && it.view.player.heat < 800; i++) it.step()
  it.step({ type: 'light', down: false }, { type: 'heavy', phase: 'press' })
  for (let i = 0; i < 120 && it.view.player.charge01 < 1; i++) it.step()
  it.step({ type: 'heavy', phase: 'release' })
  it.wait(60)
}

test('쐐기를 들거나 끼운 저장은 다시 손에 든 채로, 박은 저장은 박힌 채로 이어진다', async () => {
  const store = begun(slain)
  const held = await open(store)
  held.wait(1)
  expect([held.run.wedge, held.game.ui.hud.goal.value]).toEqual(['held', 'seatWedge'])
  held.go({ x: SOCKET.x, z: SOCKET.z + 1.4 })
  expect(held.game.ui.hud.use.value).toBe('wedge')
  held.step({ type: 'use' })
  held.wait(1)
  expect([held.run.wedge, held.game.ui.hud.goal.value]).toEqual(['seated', 'driveWedge'])

  const again = await open(store)
  again.wait(1)
  expect([again.run.wedge, again.game.ui.hud.goal.value]).toEqual(['held', 'seatWedge'])

  drive(held)
  expect(held.run.wedgesDriven).toBe(1)
  const { hud } = held.game.ui
  expect([hud.passage.value, hud.passageValues.value]).toEqual(['driven', ['숯막 숲']])
  expect(hud.goal.value).toBe('stageExit')
  expect(stored(store)).toMatchObject({
    foremen: { wedgesDriven: 1 },
    stage: { cleared: ['stage.pond', 'stage.charWood'] },
  })

  // 박자마자 쓰러졌으면 일어난 뒤에 연다. 마무리 앞에 도면으로 물러난다
  held.step({ type: 'debug', op: 'kill' })
  held.step({ type: 'debug', op: 'health', value: 0 })
  held.wait(500)
  expect(held.screen.value).toBe('none')
  held.revive()
  for (let i = 0; i < 600 && held.screen.value === 'none'; i++) {
    held.step({ type: 'debug', op: 'kill' })
  }
  expect(held.screen.value).toBe('clear')
  expect(held.shown.filter((each) => each !== 'none')).toEqual(['ritual', 'clear'])
  expect(held.game.ui.summary.value).toMatchObject({
    ...{ stage: 'stage.charWood', next: 'stage.slagFlat', boss: 'boss.charMother' },
  })
})

test('거듭 쓰러지면 다음 싸움에서 깎일 생명을 미리 알리고, 그만큼 깎여 시작한다', async () => {
  const store = begun((save) => {
    slain(save)
    save.foremen.beaten = []
    save.world.done = save.world.done.filter((id) => id !== CHAR_YARD)
    save.yardFalls = 1
  })
  const it = await open(store)
  const { hud, fallen } = it.game.ui
  const enter = () => {
    it.step({ type: 'debug', op: 'teleport', ...IN_YARD })
    it.wait(3)
  }
  enter()
  expect(hud.bossScar.value).toBe(0)
  it.step({ type: 'debug', op: 'health', value: 0 })
  it.wait(1)
  const { scar } = fallen.value
  expect(scar).toBeGreaterThan(0)
  it.revive()
  it.wait(2)
  enter()
  expect(hud.bossScar.value).toBe(scar)
})

test('정비 화면에서 스킬을 바꿔 들면 두 칸이 바뀌고 저장된다', async () => {
  const store = begun((save) => {
    save.skills = { owned: ['skill.bellowsBreath', 'skill.ringIron'], slots: [...SLOTS] }
  })
  const it = await open(store)
  it.go(useOf('bell', 'poi.sluiceBell'))
  it.game.openTidy('skills')
  const worn = () => it.game.ui.tidy.value?.player.skills.map(({ id }) => id)
  expect(it.game.ui.tidy.value?.tab).toBe('skills')
  expect(worn()).toEqual(SLOTS)
  it.game.ui.tidy.value?.send({ type: 'equipSkill', slot: 1, skill: 'skill.ringIron' })
  it.present()
  expect(worn()).toEqual(['skill.bellowsBreath', 'skill.ringIron', null])
  expect(stored(store)?.skills.slots).toEqual(['skill.bellowsBreath', 'skill.ringIron', null])
})
const SLOTS = ['skill.ringIron', 'skill.bellowsBreath', null] as const

test('도편수와 싸우는 동안에는 멀리 떨어져도 스킬을 바꾸지 못하고 까닭을 알린다', async () => {
  const store = begun((save) => {
    slain(save)
    save.foremen.beaten = []
    save.world.done = save.world.done.filter((id) => id !== CHAR_YARD)
    // 익힐 점수를 남기고 셋째 칸을 비운다
    save.level = 8
    save.skills = { owned: ['skill.bellowsBreath', 'skill.ringIron'], slots: [...SLOTS] }
  })
  const it = await open(store)
  it.step({ type: 'debug', op: 'teleport', ...IN_YARD })
  it.wait(3)
  expect(it.view.boss).not.toBeNull()
  const foe = it.view.enemies.find(({ id }) => id === 'boss.charMother')
  if (!foe) throw new Error('도편수가 없다')
  it.step({ type: 'debug', op: 'teleport', x: foe.x, z: foe.z + 15 })
  expect(it.view.boss).not.toBeNull()
  // 12 m 밖이라 장비는 바꿀 수 있는 자리다
  expect(it.run.threatened).toBe(false)
  expect(it.run.skillLock).toBe('boss')
  it.game.openTidy('skills')
  const { tidy } = it.game.ui
  const worn = () => tidy.value?.player.skills.map(({ id }) => id)
  for (const command of [
    { type: 'equipSkill', slot: 1, skill: 'skill.ringIron' },
    { type: 'unequipSkill', slot: 0 },
  ] as const) {
    tidy.value?.send(command)
    it.present()
    expect(tidy.value?.rejected).toBe('싸우는 동안에는 스킬을 바꾸지 못한다')
    expect(worn()).toEqual(SLOTS)
  }
  // 바로 곁에서도 까닭은 같다
  it.step({ type: 'debug', op: 'teleport', x: foe.x, z: foe.z + 5 })
  expect(it.run.threatened).toBe(true)
  for (const command of [
    { type: 'equipSkill', slot: 1, skill: 'skill.ringIron' },
    { type: 'unequipSkill', slot: 0 },
  ] as const) {
    tidy.value?.send(command)
    it.present()
    expect(tidy.value?.rejected).toBe('싸우는 동안에는 스킬을 바꾸지 못한다')
    expect(worn()).toEqual(SLOTS)
  }
  it.step({ type: 'debug', op: 'teleport', x: foe.x, z: foe.z + 15 })
  // 익힐 수는 있지만 빈 칸에 들지는 않는다
  tidy.value?.send({ type: 'rankSkill', skill: 'skill.pinNail' })
  it.present()
  expect(it.run.skills).toContain('skill.pinNail')
  expect(worn()).toEqual(SLOTS)

  it.step({ type: 'debug', op: 'kill' })
  it.wait(5)
  expect(it.run.skillLock).toBeNull()
  tidy.value?.send({ type: 'equipSkill', slot: 1, skill: 'skill.ringIron' })
  it.present()
  expect(worn()).toEqual(['skill.bellowsBreath', 'skill.ringIron', null])
})

test('저장의 표에 없는 안내는 저장 곁에 적는다', async () => {
  const store = begun()
  const it = await open(store, ['hint.move', 'hint.oil'])
  it.wait(1)
  expect(loadRunNotes(store, 5).hints).toEqual(['hint.oil'])
  expect(loadRunNotes(store, 6).hints).toEqual([])
})

test('숯어미를 꺾으면 쐐기를 얻었다고 알리고, 본 안내는 저장해 이어진다', async () => {
  const store = begun((save) => {
    slain(save)
    save.foremen.beaten = []
    save.world.done = save.world.done.filter((id) => id !== CHAR_YARD)
  })
  const it = await open(store, ['hint.ashWind', 'hint.moths'])
  it.step({ type: 'debug', op: 'teleport', ...IN_YARD })
  it.wait(3)
  it.step({ type: 'debug', op: 'kill' })
  expect(it.game.ui.hud.passage.value).toBe('taken')
  expect(it.game.ui.hud.goal.value).toBe('seatWedge')
  expect(stored(store)?.foremen.beaten).toEqual(['boss.charMother'])
  const { save } = await openSave(store, locks)
  expect(save?.tutorial.seen).toEqual(expect.arrayContaining(['hint.ashWind', 'hint.moths']))
})

test('막 때린 참이어도 적이 없으면 가방에서 갈아 끼울 수 있고, 저장한다', async () => {
  const store = begun((save) => {
    Object.assign(save.world, { coldGateOpen: false, found: [], done: [] })
    save.bells = { rung: [], lastTouched: null }
    save.bag[0] = { slot: 'slot.tongGloves', tier: 'blackIron', itemLevel: 2, affixes: [] }
  })
  const it = await open(store)
  const gate = journeyOf(stageHere()).steps[0].at
  it.go({ x: gate.x, z: gate.z + 1.4 })
  it.step(
    { type: 'aim', x: Math.round(gate.x * 32), z: Math.round(gate.z * 32) },
    { type: 'light', down: true },
  )
  for (let i = 0; i < 60 && it.run.safe; i++) it.step()
  expect(it.run.safe).toBe(false)
  it.game.openTidy(null)
  expect(it.screen.value).toBe('inventory')
  expect(it.game.ui.tidy.value?.run.threatened).toBe(false)
  it.game.ui.tidy.value?.send({ type: 'equip', index: 0 })
  it.present()
  expect(it.run.equipped['slot.tongGloves'].itemLevel).toBe(2)
  expect(stored(store)?.equipped['slot.tongGloves'].itemLevel).toBe(2)
})

test('지킨 수레의 덤은 잡화상에게 말을 걸 때 화면에 한 번 적힌다', async () => {
  const store = begun((save) => {
    save.gifts = 2
  })
  const { game, go, step, screen } = await open(store)
  go(besideFolk('npc.grocer'))
  step({ type: 'use' })
  expect(screen.value).toBe('npc')
  expect(game.ui.gift.value).toContainEqual({ good: 'material.ironScale', amount: 8 })
  screen.value = 'none'
  step({ type: 'use' })
  expect(game.ui.gift.value).toEqual([])
})

test('굴은 다 덮은 뒤에 들어가고, 덮는 사이 화면을 닫으면 들어가지 않는다', async () => {
  const store = begun((save) => {
    save.stage = { now: 'stage.pond', cleared: ['stage.pond'], away: {} }
  })
  const { game, go, step, screen, run } = await open(store)
  go(useOf('delve'))
  step({ type: 'use' })
  expect(screen.value).toBe('delve')

  vi.useFakeTimers()
  try {
    game.ui.onDelve(0, 0)
    expect(game.covering).toBe(true)
    expect(run.delve ?? null).toBeNull()
    screen.value = 'none'
    vi.advanceTimersByTime(1000)
    expect(run.delve ?? null).toBeNull()
    expect(game.covering).toBe(false)

    screen.value = 'delve'
    game.ui.onDelve(0, 0)
    vi.advanceTimersByTime(1000)
    expect(run.delve).toBeTruthy()
    expect(game.covering).toBe(true)
    expect(screen.value).toBe('none')
  } finally {
    vi.useRealTimers()
  }
})
