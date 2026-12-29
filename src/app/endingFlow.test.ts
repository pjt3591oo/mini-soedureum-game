// 종의 혀 앞에서 엔딩을 지나 저장과 결과까지 가는지 본다. sim은 진짜이고 저장소와 탭 잠금만 가짜다.
import { signal } from '@preact/signals'
import { beforeAll, expect, test } from 'vitest'
import { tongueSave } from '../../tools/bots/tongueRun.ts'
import { createStageWorld } from '../../tools/checks/stageWorld.ts'
import { enterStage } from '../data/world/stages/index.ts'
import { STAGE_IDS } from '../shared/stages.ts'
import type { Command, SimEvent } from '../shared/types.ts'
import { decodeSave } from '../sim/save/codec.ts'
import type { SaveData } from '../sim/save/schema.ts'
import { createSim } from '../sim/sim.ts'
import type { GeneratedWorld } from '../sim/world/generate.ts'
import type { Screen } from '../ui/gameUi.tsx'
import { openSave } from './autosave.ts'
import { endingCommands } from './endingFlow.ts'
import { createPondGame } from './pondGame.ts'
import { saveRunNotes } from './runNotes.ts'
import type { Stage } from './session.ts'
import { createMemoryStore, SAVE_KEY } from './storage.ts'

let world: GeneratedWorld
beforeAll(() => {
  enterStage('stage.greatFoundry')
  world = createStageWorld('stage.greatFoundry')
})

const locks = {
  request: (_name: string, _options: LockOptions, held: (lock: Lock | null) => unknown) =>
    Promise.resolve(held({ name: 'save', mode: 'exclusive' })),
} as unknown as LockManager
const stored = (store: ReturnType<typeof createMemoryStore>) => read(store.getItem(SAVE_KEY) ?? '')
const read = (text: string): SaveData => {
  const found = decodeSave(text)
  if (found.status !== 'ok') throw new Error(found.status)
  return found.save
}

async function open(store: ReturnType<typeof createMemoryStore>) {
  const opened = await openSave(store, locks)
  const sim = createSim({ runSeed: 1, world, save: opened.save ?? undefined })
  const { run } = sim.view
  if (!run) throw new Error('회차가 없다')
  const screen = signal<Screen>('none')
  const game = createPondGame({
    ...{ stage: { sim, exportSave: sim.exportSave } as unknown as Stage, run, opened },
    ...{ isNew: false, screen, knownHints: () => [], notes: store },
    show: (next) => {
      screen.value = next
    },
    ...{ onBagOpened() {}, onSkillWorn() {}, onNew() {}, onPractice() {} },
  })
  const step = (...commands: Command[]) => {
    sim.step(endingCommands(sim.view.ending?.step, commands))
    const events: SimEvent[] = [...sim.drainEvents()]
    game.present(sim.view as Parameters<typeof game.present>[0], events)
  }
  const wait = (ticks: number, ...held: Command[]) => {
    for (let i = 0; i < ticks; i++) step(...held)
  }
  /** 쓰러뜨리는 데만 디버그 명령을 쓴다 */
  const reachActTwo = () => {
    step({ type: 'debug', op: 'teleport', x: 512, z: 520 })
    wait(4)
    for (let i = 0; i < 400 && sim.view.boss?.phase !== 1; i++) {
      step({ type: 'debug', op: 'kill' })
    }
    expect(sim.view.boss?.phase).toBe(1)
  }
  return { sim, run, screen, game, step, wait, reachActTwo }
}

const save = () => tongueSave(1)
const storeOf = (data: SaveData) => {
  const store = createMemoryStore({ [SAVE_KEY]: JSON.stringify(data) })
  saveRunNotes(store, data.runSeed, { hints: [], foes: [] })
  return store
}

test('담금과 치기만 듣고, 끝나면 저장 칸에 엔딩만 더 적고 도면을 연다', async () => {
  const first = save()
  const store = storeOf(first)
  const it = await open(store)
  const { hud, ending, result, drawing } = it.game.ui
  it.reachActTwo()
  expect(hud.boss.value).toBe('boss.bellTongue')
  expect(hud.bellHeat.value).toBeLessThan(0.2)
  it.step({ type: 'debug', op: 'bell', heat: 500 })
  expect(hud.bellHeat.value).toBeCloseTo(0.5, 1)
  const before = stored(store)
  it.step({ type: 'debug', op: 'bell', heat: 1000 })
  it.wait(3)
  expect(ending.value).toBe('quench')

  // 다른 순서의 입력과 다른 키는 듣지 않고, 기다려도 넘어가지 않는다
  it.wait(200, { type: 'light', down: true }, { type: 'roll' })
  expect(ending.value).toBe('quench')
  it.step({ type: 'use' })
  expect(ending.value).toBe('quenching')
  it.wait(200, { type: 'use' })
  expect(ending.value).toBe('strike')
  it.step({ type: 'light', down: false })
  expect(ending.value).toBe('strike')
  it.step({ type: 'light', down: true })
  it.wait(340)

  expect([ending.value, it.screen.value]).toEqual(['done', 'ending'])
  expect(result.value).toMatchObject({ bells: 1, best: 1, record: 'saved' })
  expect(drawing.value).toMatchObject({ kind: 'ending', rung: ['poi.stepBell'] })
  expect(drawing.value?.banksBefore['bank.courtyard']).toBe(false)
  const after = stored(store)
  expect(after).toEqual({
    ...{ ...before, ending: { seen: true, bestBells: 1 } },
    stage: { ...before.stage, cleared: STAGE_IDS },
  })

  const again = await open(store)
  expect(again.game.ui.save?.ending).toBe(1)
  expect(again.sim.view.boss?.phase ?? 0).toBe(0)
})

test('저장하지 않는 회차에서도 결과는 보이고, 그렇다고 알린다', async () => {
  const store = storeOf(save())
  const it = await open(store)
  it.reachActTwo()
  // 다른 회차가 칸을 차지했으면 그 저장에 적지 않는다
  const other = JSON.stringify({ ...save(), runSeed: 77 })
  store.setItem(SAVE_KEY, other)
  it.step({ type: 'debug', op: 'bell', heat: 1000 })
  it.wait(3)
  it.step({ type: 'use' })
  it.wait(185)
  it.step({ type: 'light', down: true })
  it.wait(340)
  expect(it.game.ui.result.value?.record).toBe('failed')
  expect(store.getItem(SAVE_KEY)).toBe(other)
})

test('싸움이 열리기 직전에 저장하고, 다른 탭 때문에 멈춘 저장은 그렇다고 알린다', async () => {
  const store = storeOf(save())
  const it = await open(store)
  // 이어 연 뒤에 다른 탭이 같은 회차를 더 나아가 저장했다
  const other = JSON.stringify({ ...save(), saveId: 9, scrap: 77 })
  store.setItem(SAVE_KEY, other)
  it.reachActTwo()
  expect(it.game.ui.hud.save.value).toBe('stopped')
  it.screen.value = 'pause'
  it.wait(1)
  expect(it.game.ui.saveNote.value).toBe('stopped')
  it.screen.value = 'none'
  it.step({ type: 'debug', op: 'bell', heat: 1000 })
  it.wait(3)
  it.step({ type: 'use' })
  it.wait(185)
  it.step({ type: 'light', down: true })
  it.wait(340)
  expect(it.game.ui.result.value?.record).toBe('stopped')
  expect(store.getItem(SAVE_KEY)).toBe(other)
})

test('종의 혀에게 쓰러지면 종이 아니라 그 터의 어귀에서, 싸우던 막부터 다시 한다고 알린다', async () => {
  const it = await open(storeOf(save()))
  it.reachActTwo()
  it.step({ type: 'debug', op: 'health', value: 0 })
  it.wait(1)
  expect(it.game.ui.fallen.value).toMatchObject({
    ...{ boss: 'boss.bellTongue', second: true, scar: 0 },
  })
})
