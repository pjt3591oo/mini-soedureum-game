// 못골의 사건이 저장과 화면으로 이어지는지 본다. sim은 진짜이고 저장소와 탭 잠금만 가짜다.
import { signal } from '@preact/signals'
import { beforeAll, expect, test, vi } from 'vitest'
import { POND_SAVE_V1 } from '../../tools/checks/pondSaveV1.ts'
import { createPondWorld } from '../../tools/checks/pondWorld.ts'
import { WEDGE_SOCKETS } from '../data/journey.ts'
import { NPCS } from '../data/village.ts'
import { CHAR_YARD_MOUTH } from '../data/world/forestPlaces.ts'
import { VALLEY_LAYOUT } from '../data/world/valleyLayout.ts'
import type { Command, SimEvent, Vec2 } from '../shared/types.ts'
import { createNewSave, type SaveData } from '../sim/save/schema.ts'
import { createSim } from '../sim/sim.ts'
import type { GeneratedWorld } from '../sim/world/generate.ts'
import type { Screen } from '../ui/gameUi.tsx'
import { openSave } from './autosave.ts'
import { createPondGame } from './pondGame.ts'
import { loadRunNotes, saveRunNotes } from './runNotes.ts'
import type { Stage } from './session.ts'
import { createMemoryStore, SAVE_KEY } from './storage.ts'

let world: GeneratedWorld
beforeAll(() => {
  world = createPondWorld()
})

type Store = ReturnType<typeof createMemoryStore>
const locks = {
  request: (_name: string, _options: LockOptions, held: (lock: Lock | null) => unknown) =>
    Promise.resolve(held({ name: 'save', mode: 'exclusive' })),
} as unknown as LockManager

const RACK = { x: 508, z: 753.5 }
const GATE_BELL = { x: 530, z: 627.6 }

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
  const sim = createSim({ runSeed: 5, world, save: opened.save ?? undefined })
  const { run } = sim.view
  if (!run) throw new Error('회차가 없다')
  const screen = signal<Screen>('none')
  const shown: Screen[] = []
  const game = createPondGame({
    ...{ stage: { sim, exportSave: sim.exportSave } as unknown as Stage, run, opened },
    ...{ isNew: false, screen, knownHints: () => known, notes },
    show: (next) => {
      shown.push(next)
      // 의식의 도면은 저절로 닫힌다
      if (next !== 'ritual') screen.value = next
    },
    ...{ onBagOpened() {}, onSkillWorn() {}, onNew() {}, onPractice() {} },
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
    ...{ game, run, screen, shown, step, present, view: sim.view },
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
  first.go({ x: 374, z: 881.6 })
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
  const smith = NPCS.find(({ id }) => id === 'npc.smith')
  if (!smith) throw new Error('대장장이가 없다')
  go({ x: smith.x - 0.9, z: smith.z + 0.9 })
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
  first.go(RACK)
  first.step({ type: 'use' })
  expect(first.screen.value).toBe('choice')
  expect(first.game.ui.offer.value).toHaveLength(3)
  first.screen.value = 'none'
  first.wait(5)

  const again = await open(store)
  again.go(RACK)
  again.step({ type: 'use' })
  expect(again.screen.value).toBe('choice')
  const [rattle] = again.game.ui.offer.value
  again.game.ui.onTake(rattle)
  again.present()
  expect(again.screen.value).toBe('none')
  expect(stored(store)?.rattles.owned).toEqual([rattle])
  expect(again.run.rackTaken).toBe(true)
})

test('쐐기문 종을 울려도 멈추지 않고, 한 줄을 띄운 채 세 지역이 열린다', async () => {
  const store = begun()
  const it = await open(store)
  it.go(GATE_BELL)
  it.step({ type: 'use' })
  expect(stored(store)?.bells.rung).toContain('poi.gateBell')
  expect(it.game.ui.hud.passage.value).toBe('pond')
  expect(it.game.ui.hud.regions.value.map(({ state }) => state)).toEqual(['open', 'open', 'open'])
  it.wait(400)
  expect(it.screen.value).toBe('none')
  expect(it.game.ui.hud.passage.value).toBe(null)
  // 쐐기를 박기 전에는 종에 다시 F를 써도 결과가 열리지 않는다
  it.step({ type: 'use' })
  it.wait(5)
  expect(it.screen.value).toBe('none')
})

test('못골만 있던 때의 저장은 세 지역을 고르는 데서 이어진다', async () => {
  const it = await open(createMemoryStore({ [SAVE_KEY]: POND_SAVE_V1 }))
  it.wait(1)
  expect(it.game.ui.save).toMatchObject({ bell: 'poi.gateBell', level: 3 })
  expect(it.run.wedge).toBe('none')
  expect(it.game.ui.hud.regions.value.map(({ state }) => state)).toEqual(['open', 'open', 'open'])
})

/** 숯어미를 꺾은 저장 */
const slain = (save: SaveData) => {
  save.bells.rung = ['poi.ashBell', 'poi.gateBell', 'poi.sluiceBell', 'poi.stokeBell']
  save.bells.lastTouched = 'poi.ashBell'
  save.foremen.beaten = ['boss.charMother']
  for (const list of [save.world.found, save.world.done]) {
    list.push('poi.gateBell', 'poi.stokeBell', 'poi.ashBell', 'poi.charMotherYard')
    list.sort()
  }
}

test('숯어미와 싸우다 쓰러지면 터의 어귀에서 일어난다고 알리고, 막대를 거둔다', async () => {
  const it = await open(
    begun((save) => {
      slain(save)
      save.foremen.beaten = []
      save.world.done = save.world.done.filter((id) => id !== 'poi.charMotherYard')
    }),
  )
  it.wait(1)
  const { hud, fallen } = it.game.ui
  expect(hud.goal.value).toBe('charMotherYard')
  // go()는 둘레를 비우므로 서 있는 숯어미까지 쓰러뜨린다
  it.step({ type: 'debug', op: 'teleport', ...CHAR_YARD_MOUTH })
  it.wait(3)
  expect(hud.boss.value).toBe(null)
  it.step({ type: 'debug', op: 'teleport', x: 124, z: 812 })
  it.wait(3)
  expect([hud.boss.value, hud.bossPlatesMax.value, hud.goalWay.value]).toEqual([
    ...['boss.charMother', 3, ''],
  ])
  for (let i = 0; i < 6000 && it.view.player.motion !== 'dead'; i++) it.step()
  expect(it.view.player.motion).toBe('dead')
  expect(fallen.value).toMatchObject({ bell: 'poi.ashBell', boss: 'boss.charMother', scar: 0 })
  it.revive()
  it.wait(2)
  expect(Math.hypot(it.view.player.x - 137.6, it.view.player.z - 775)).toBeLessThan(2)
  expect([hud.boss.value, fallen.value.boss]).toEqual([null, null])
})

/** 끼운 쐐기를 두드려 달군 뒤 백열에서 모아 친다 */
function drive(it: Awaited<ReturnType<typeof open>>, { x, z }: Vec2 = { x: 490, z: 615 }) {
  it.step({ type: 'aim', x: x * 32, z: z * 32 }, { type: 'light', down: true })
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
  held.go({ x: 490, z: 616.4 })
  expect(held.game.ui.hud.use.value).toBe('wedge')
  held.step({ type: 'use' })
  held.wait(1)
  expect([held.run.wedge, held.game.ui.hud.goal.value]).toEqual(['seated', 'driveWedge'])

  // 끼우면 쐐기문 종에 닿은 것이라, 창을 닫아도 온 길을 다시 걷지 않는다
  const again = await open(store)
  again.wait(1)
  expect(again.game.ui.save).toMatchObject({ bell: 'poi.gateBell' })
  expect(Math.hypot(again.view.player.x - 490, again.view.player.z - 615)).toBeLessThan(50)
  expect([again.run.wedge, again.game.ui.hud.goal.value]).toEqual(['held', 'seatWedge'])

  drive(held)
  expect(held.run.wedgesDriven).toBe(1)
  // 첫 쐐기는 줄 하나로 알리고 놀이를 끊지 않는다. 다음 지역이 바로 열려 있다
  const { hud } = held.game.ui
  expect([hud.passage.value, hud.passageValues.value]).toEqual(['driven', ['숯막 숲', 2]])
  expect(hud.regions.value.map(({ state }) => state)).toEqual(['done', 'open', 'open'])
  expect(hud.goal.value).not.toBe(null)
  expect(stored(store)?.foremen.wedgesDriven).toBe(1)
  held.wait(600)
  expect(held.screen.value).toBe('none')
  held.go(GATE_BELL)
  held.step({ type: 'use' })
  held.wait(5)
  expect(held.screen.value).toBe('none')
})

/** 쐐기 둘을 박고 셋째를 든 저장. 식힌 차례는 능선, 숲, 벌이다 */
const last = (save: SaveData) => {
  slain(save)
  save.foremen.beaten = ['boss.cauldronKeeper', 'boss.charMother', 'boss.greatBellows']
  save.foremen.wedgesDriven = 2
  save.wedgeFrom = 'boss.cauldronKeeper'
  save.world.done.push('poi.bellowsYard', 'poi.keeperYard')
  save.world.done.sort()
  save.world.found.push('poi.bellowsYard', 'poi.keeperYard')
  save.world.found.sort()
}

test('셋째 쐐기를 박으면 마무리 화면을 한 번 열고, 그 뒤에는 종에서 다시 본다', async () => {
  const store = begun(last)
  const order = ['boss.greatBellows', 'boss.charMother'] as const
  saveRunNotes(store, 5, { order, cleared: false, hints: [], foes: [] })
  const it = await open(store)
  it.wait(1)
  expect([it.run.wedge, it.run.wedgesDriven]).toEqual(['held', 2])
  it.go({ x: WEDGE_SOCKETS[2].x, z: WEDGE_SOCKETS[2].z + 1.4 })
  it.step({ type: 'use' })
  expect(it.run.wedge).toBe('seated')
  drive(it, WEDGE_SOCKETS[2])
  expect(it.run.wedgesDriven).toBe(3)
  expect(it.game.ui.hud.passage.value).toBe('last')

  // 둘레의 떼에 쫓기는 동안에는 도면도 마무리도 열지 않는다
  it.wait(400)
  expect([it.run.safe, it.screen.value]).toEqual([false, 'none'])
  it.step({ type: 'debug', op: 'kill' })
  // 박자마자 쓰러졌으면 일어난 뒤에 연다
  it.step({ type: 'debug', op: 'health', value: 0 })
  it.wait(480)
  expect(it.screen.value).toBe('none')
  it.revive()
  it.wait(2)
  expect(it.screen.value).toBe('clear')
  // 그 앞에 도면으로 물러나 둑이 걷히는 것을 보인다
  expect(it.shown.filter((each) => each !== 'none')).toEqual(['ritual', 'clear'])
  expect(it.game.ui.drawing.value).toMatchObject({
    ...{ kind: 'ritual', banksBefore: { 'bank.courtyard': false } },
    land: { banksOpen: { 'bank.courtyard': true } },
  })
  expect(it.game.ui.summary.value).toMatchObject({
    ...{ bells: 4, ordered: true },
    bosses: ['boss.greatBellows', 'boss.charMother', 'boss.cauldronKeeper'],
  })

  // 닫으면 이어서 돌아다닌다. 다시 열리지 않는다
  it.screen.value = 'none'
  it.wait(600)
  expect([it.screen.value, it.game.ui.hud.goal.value]).toEqual(['none', 'frameCamp'])
  it.go(GATE_BELL)
  expect(it.game.ui.hud.use.value).toBe('bellRecord')
  it.step({ type: 'use' })
  expect(it.screen.value).toBe('clear')

  const again = await open(store)
  expect(again.game.ui.save).toMatchObject({ wedges: 3 })
  again.wait(600)
  expect(again.screen.value).toBe('none')
})

test('마무리 화면을 보기 전에 닫은 회차는 이으면 연다. 차례를 모르면 이름만 적는다', async () => {
  const store = begun((save) => {
    last(save)
    save.foremen.wedgesDriven = 3
    delete save.wedgeFrom
  })
  const it = await open(store)
  it.wait(100)
  expect(it.screen.value).toBe('none')
  it.wait(30)
  expect(it.screen.value).toBe('clear')
  expect(it.game.ui.summary.value?.ordered).toBe(false)
  expect(it.game.ui.summary.value?.bosses).toHaveLength(3)
})

test('거듭 쓰러지면 다음 싸움에서 깎일 생명을 미리 알리고, 그만큼 깎여 시작한다', async () => {
  const store = begun((save) => {
    slain(save)
    save.foremen.beaten = []
    save.world.done = save.world.done.filter((id) => id !== 'poi.charMotherYard')
    save.yardFalls = 1
  })
  const it = await open(store)
  const { hud, fallen } = it.game.ui
  const enter = () => {
    it.step({ type: 'debug', op: 'teleport', x: 124, z: 812 })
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
  it.go(GATE_BELL)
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
    save.world.done = save.world.done.filter((id) => id !== 'poi.charMotherYard')
    // 익힐 점수를 남기고 셋째 칸을 비운다
    save.level = 8
    save.skills = { owned: ['skill.bellowsBreath', 'skill.ringIron'], slots: [...SLOTS] }
  })
  const it = await open(store)
  it.step({ type: 'debug', op: 'teleport', x: 124, z: 812 })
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
    save.world.done = save.world.done.filter((id) => id !== 'poi.charMotherYard')
  })
  const it = await open(store, ['hint.ashWind', 'hint.moths'])
  it.step({ type: 'debug', op: 'teleport', x: 124, z: 812 })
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
  it.go({ x: 411, z: 913 })
  it.step({ type: 'aim', x: 412 * 32, z: 912 * 32 }, { type: 'light', down: true })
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
  const grocer = NPCS.find(({ id }) => id === 'npc.grocer')
  if (!grocer) throw new Error('잡화상이 없다')
  go({ x: grocer.x - 0.9, z: grocer.z + 0.9 })
  step({ type: 'use' })
  expect(screen.value).toBe('npc')
  expect(game.ui.gift.value).toContainEqual({ good: 'material.ironScale', amount: 8 })
  screen.value = 'none'
  step({ type: 'use' })
  expect(game.ui.gift.value).toEqual([])
})

test('굴은 다 덮은 뒤에 들어가고, 덮는 사이 화면을 닫으면 들어가지 않는다', async () => {
  const store = begun((save) => {
    save.world.done = ['poi.sluiceBell', 'poi.gateBell']
    save.bells.rung = ['poi.sluiceBell', 'poi.gateBell']
  })
  const { game, go, step, screen, run } = await open(store)
  const gate = VALLEY_LAYOUT.usables?.find(
    (each) => each.kind === 'delve' && each.poi === 'poi.sluiceBell',
  )
  if (!gate) throw new Error('입구가 없다')
  go(gate)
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
