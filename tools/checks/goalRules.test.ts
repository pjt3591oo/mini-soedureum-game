// 공적, 칭호, 벼림빛, 기록판의 규칙(02의 18절): 표, 셈, 옛 저장을 채우기, 보상, 저장.
import { describe, expect, test } from 'vitest'
import { GOAL, GOALS } from '../../src/data/goals.ts'
import { GLOW_IDS, GOAL_GROUPS, GOAL_IDS, TITLE_IDS } from '../../src/shared/goals.ts'
import type { SimEventBody } from '../../src/shared/types.ts'
import { noteGoal } from '../../src/sim/goals/note.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import { createNewSave, type SaveData } from '../../src/sim/save/schema.ts'
import { delveSave } from '../bots/delveRun.ts'
import { HEAL, KILL, type Play, play, reload, storySave } from './deepPlay.ts'
import { endedAt } from './stageSaves.ts'
import { createStageWorld } from './stageWorld.ts'

const world = createStageWorld('stage.pond')
const tell = (it: Play, ...events: SimEventBody[]) => {
  const { run } = it.state()
  if (!run) throw new Error('회차가 없다')
  for (const event of events) noteGoal(it.state(), run, event)
}

describe('표', () => {
  test('예순 안팎이고 묶음마다 있으며, 단계가 오르고, 숨은 것은 여섯까지다', () => {
    expect(GOAL_IDS.length).toBeGreaterThanOrEqual(55)
    expect(GOAL_IDS.length).toBeLessThanOrEqual(70)
    const defs = GOAL_IDS.map((id) => GOALS[id])
    for (const group of GOAL_GROUPS) expect(defs.some((each) => each.group === group)).toBe(true)
    for (const { steps } of defs) {
      expect(steps.length).toBeGreaterThan(0)
      expect([...steps]).toEqual([...new Set(steps)].sort((a, b) => a - b))
    }
    expect(defs.filter(({ hidden }) => hidden).length).toBeLessThanOrEqual(6)
  })
  test('칭호와 벼림빛은 저마다 꼭 한 공적에서 나온다', () => {
    const from = <K extends 'title' | 'glow'>(key: K) =>
      GOAL_IDS.flatMap((id) => GOALS[id][key] ?? []).sort()
    expect(from('title')).toEqual([...TITLE_IDS].sort())
    expect(from('glow')).toEqual([...GLOW_IDS].sort())
  })
})

describe('옛 저장', () => {
  test('처음 열면 가진 기록으로 채우고 한 번만 알린다', () => {
    const save = endedAt(delveSave({ depth: 1 }) as SaveData, 'stage.pond')
    save.tally = { kills: 6000, items: 300 }
    const it = play(world, save)
    const filled = it.events.filter(({ type }) => type === 'goalsFilled')
    expect(filled).toHaveLength(1)
    expect(it.events.some(({ type }) => type === 'goalDone')).toBe(false)
    const goals = it.run.goals
    const stepOf = (id: string) => goals?.list.find((each) => each.id === id)?.step
    expect(stepOf('goal.kills')).toBe(2)
    expect(stepOf('goal.ending')).toBe(1)
    expect(goals?.titles).toContain('title.dawnBreaker')
    expect(it.run.quests?.tickets).toBeGreaterThan(0)
    expect(it.run.quests?.tickets).toBeLessThanOrEqual(GOAL.fillMost)

    const again = play(world, reload(it.sim.exportSave()))
    again.step([], 90)
    expect(again.events.some(({ type }) => type === 'goalsFilled')).toBe(false)
    expect(again.run.quests?.tickets).toBe(it.run.quests?.tickets)
    expect(it.broken).toEqual([])
  })

  test('새 회차의 저장에는 칸이 없다', () => {
    const it = play(world, createNewSave(3))
    it.step([], 60)
    expect(it.sim.exportSave().goals).toBeUndefined()
    expect(it.run.goals).toMatchObject({ done: 0, titles: [], title: null, glow: null })
  })
})

describe('셈과 보상', () => {
  test('사건을 듣고 이루면 한 번 알리고 의뢰 표를 준다. 여러 단계를 넘으면 하나로 알린다', () => {
    const it = play(world, storySave())
    it.step([], 60)
    const before = it.run.quests?.tickets ?? 0
    const at = { x: 0, z: 0 }
    tell(it, ...Array.from({ length: 1000 }, () => ({ type: 'perfectDodge', ...at }) as const))
    const events = it.step([], GOAL.everyTicks * 2)
    const done = events.filter((each) => each.type === 'goalDone')
    expect(done).toHaveLength(1)
    expect(done[0]).toMatchObject({
      ...{ goal: 'goal.dodges', step: 3, last: true, tickets: 4, title: 'title.untouched' },
    })
    expect(it.run.quests?.tickets).toBe(before + 4)
  })

  test('얻은 칭호와 벼림빛만 달고, 저장에 남는다', () => {
    const it = play(world, storySave())
    const refused = it.menu({ type: 'wearGlow', glow: 'glow.moonSilver' })
    expect(refused[0]).toMatchObject({ type: 'commandRejected', reason: 'unavailable' })
    const plunge = {
      type: 'quenched',
      ...({ target: { index: 0, gen: 0 }, heat: 1000, stage: 3, perfect: true } as const),
      ...{ executed: false, platesBroken: 0, radius: 5, x: 0, z: 0 },
      medium: 'water',
    } as const
    tell(it, ...Array.from({ length: 300 }, () => plunge))
    it.step([], GOAL.everyTicks * 2)
    it.menu(
      { type: 'wearGlow', glow: 'glow.moonSilver' },
      { type: 'wearTitle', title: 'title.coldHand' },
    )
    expect(it.run.goals).toMatchObject({ glow: 'glow.moonSilver', title: 'title.coldHand' })
    const save = reload(it.sim.exportSave())
    expect(save.goals).toMatchObject({ glow: 'glow.moonSilver', title: 'title.coldHand' })
    it.menu({ type: 'wearGlow', glow: null })
    expect(it.run.goals?.glow).toBeNull()
    expect(it.sim.exportSave().goals?.glow).toBeUndefined()
  })

  test('처치를 직업과 수단으로 나누어 세고, 디버그로 죽인 것은 세지 않는다', () => {
    const it = play(world, storySave())
    const { x, z } = it.player
    const spawn = {
      type: 'debug',
      ...({ op: 'spawn', enemy: 'enemy.shambler', passive: true, level: 1 } as const),
      ...{ x: x + 1.8, z },
    } as const
    it.menu(spawn)
    it.step([KILL], 2)
    expect(it.sim.exportSave().goals?.counts?.quencherKills).toBeUndefined()
    it.menu(spawn)
    it.step([{ type: 'aim', x: Math.round((x + 2) * 32), z: Math.round(z * 32) }, HEAL])
    for (let i = 0; i < 12; i++) {
      it.step([{ type: 'light', down: true }], 4)
      it.step([{ type: 'light', down: false }], 30)
    }
    expect(it.sim.exportSave().goals?.counts?.quencherKills).toBe(1)
    expect(it.broken).toEqual([])
  })

  test('셈이 있어도 재생이 같다', () => {
    const it = play(world, storySave())
    it.step([{ type: 'roll' }], 100)
    const replay = JSON.parse(JSON.stringify(it.exportReplay()))
    expect(playReplay(replay, world).finalHash).toBe(it.sim.hash())
  })
})

describe('기록판', () => {
  test('더 나은 것만 남고 알린다', () => {
    const it = play(world, endedAt(delveSave({ depth: 2 }) as SaveData, 'stage.pond'))
    const cleared = (tier: number, ticks: number) =>
      ({
        type: 'echoCleared',
        ...{ tier, ticks, opened: null, kills: 1, named: [], x: 0, z: 0 },
      }) as const
    tell(it, cleared(2, 9000), cleared(1, 8000), cleared(2, 12_000))
    const events = it.step([], GOAL.everyTicks * 2)
    expect(events.filter(({ type }) => type === 'recordSet')).toHaveLength(1)
    const echo = [
      { tier: 1, ticks: 8000 },
      { tier: 2, ticks: 9000 },
    ]
    expect(it.run.goals?.records.echo).toEqual(echo)
    expect(reload(it.sim.exportSave()).goals?.records?.echo).toEqual(echo)
  })

  test('연속 처치는 끊긴 뒤에 적는다', () => {
    const it = play(world, storySave())
    const { run } = it.state()
    if (!run) throw new Error('회차가 없다')
    Object.assign(run.spree, { count: 90, best: 90, left: 10_000, step: 3 })
    it.step([], 60)
    expect(it.run.goals?.records.spree).toBeUndefined()
    Object.assign(run.spree, { count: 0, left: 0, step: 0 })
    it.step([], 60)
    expect(it.run.goals?.records.spree).toBe(90)
  })
})

describe('깨진 저장', () => {
  const read = (goals: unknown): SaveData & { repairs: string[] } => {
    const { text } = encodeSave(storySave())
    const box = JSON.parse(text)
    const root = box.save ?? box.data ?? box
    root.goals = goals
    const out = decodeSave(JSON.stringify(box))
    if (out.status !== 'ok') throw new Error(out.status)
    return { ...out.save, repairs: [...out.repairs] }
  }
  test('모르는 것과 얻지 못한 것만 버린다', () => {
    const { goals, repairs } = read({
      counts: { dodges: 12.7, nope: 3, parries: -1 },
      done: { 'goal.ending': 9, 'goal.none': 1 },
      title: 'title.dawnBreaker',
      glow: 'glow.ink',
      records: { echo: [{ tier: 99, ticks: 5 }, 3], spree: 40, delve: null },
    })
    expect(repairs.length).toBeGreaterThan(0)
    expect(goals).toEqual({
      ...{ counts: { dodges: 12 }, done: { 'goal.ending': 1 }, title: 'title.dawnBreaker' },
      records: { echo: [{ tier: 10, ticks: 5 }], spree: 40 },
    })
    for (const bad of [null, 3, 'x', [], {}]) expect(read(bad).goals).toBeUndefined()
  })
})
