// 들판의 사건 셋(02의 8.6절)의 시작과 끝. 싸움은 시험용 명령으로 줄인다.
import { describe, expect, test } from 'vitest'
import { FIELD_EVENT, SIEGE, SURGE } from '../../src/data/fieldEvents.ts'
import { STAGE_MAPS } from '../../src/data/world/stages/index.ts'
import { distance } from '../../src/shared/math.ts'
import type { SimEvent } from '../../src/shared/types.ts'
import { playReplay } from '../../src/sim/replay.ts'
import { goTo, HEAL, KILL, type Play, play, reload, storySave } from './deepPlay.ts'
import { saveAt } from './questWalk.ts'
import { createStageWorld } from './stageWorld.ts'

const world = createStageWorld('stage.charWood')
/** 숯막 숲의 길 위. 마을과 터에서 멀다 */
const FIELD = { x: 172, z: 640 }

/** 가마터의 종을 울리고 그 앞에 선 저장 */
const woodSave = () => {
  const save = saveAt(storySave(), 'stage.charWood')
  const rung = [...save.bells.rung, 'poi.kilnTownBell' as const].sort()
  return reload({
    ...{ ...save, bells: { rung, lastTouched: 'poi.kilnTownBell' } },
    world: { ...save.world, found: rung, done: rung },
  })
}

const start = (event: 'event.thief' | 'event.siege' | 'event.surge'): Play => {
  const played = play(world, woodSave())
  played.step([goTo(FIELD)], 2)
  played.step([KILL, HEAL], 2)
  played.step([{ type: 'debug', op: 'fieldEvent', event }], 1)
  expect(played.run.fieldEvent?.id).toBe(event)
  return played
}
const ended = (events: readonly SimEvent[]) =>
  events.find((event) => event.type === 'fieldEventEnded')
const scrapNow = ({ run }: Play) => run.scrap

describe('쇳조각 도둑', () => {
  test('달아나고, 맞으면 흘리고, 잡으면 쏟는다', () => {
    const played = start('event.thief')
    const { run, step, sim, events } = played
    const thief = () => sim.view.enemies[run.fieldEvent?.thief?.index ?? -1]
    const from = { x: thief().x, z: thief().z }
    step([HEAL], 120)
    expect(distance(thief(), from)).toBeGreaterThan(3)
    const scrap = scrapNow(played)
    played.state().enemies.items[run.fieldEvent?.thief?.index ?? -1].health *= 0.6
    step([], 1)
    expect(events.some(({ type }) => type === 'thiefSpilled')).toBe(true)
    const spilled = scrapNow(played)
    expect(spilled).toBeGreaterThan(scrap)
    step([KILL], 30)
    expect(ended(events)).toMatchObject({ event: 'event.thief', outcome: 'won' })
    expect(scrapNow(played)).toBeGreaterThan(spilled)
    step([HEAL], FIELD_EVENT.shown + 5)
    expect(run.fieldEvent).toBeNull()
    expect(played.broken).toEqual([])
  })

  test('놓치면 사라지고 아무것도 없다', () => {
    const played = start('event.thief')
    for (let i = 0; i < 60 && !ended(played.events); i++) played.step([HEAL], 30)
    expect(ended(played.events)).toMatchObject({ outcome: 'lost', grade: 0 })
    expect(played.broken).toEqual([])
  })
})

describe('습격받는 수레', () => {
  test('적이 서 있는 자리에는 놓이지 않는다', () => {
    const { x, z } = start('event.siege').run.fieldEvent ?? FIELD
    const again = play(world, woodSave())
    again.step([goTo(FIELD)], 2)
    const foe = again.state().enemies.items.find(({ alive }) => alive)
    if (!foe) throw new Error('적이 없다')
    again.step([KILL, HEAL], 2)
    // 앞의 판이 고른 바로 그 자리에 하나를 세운다
    Object.assign(foe, { alive: true, health: foe.healthMax, x, z, px: x, pz: z })
    again.step([{ type: 'debug', op: 'fieldEvent', event: 'event.siege' }], 1)
    expect(again.run.fieldEvent?.id).toBe('event.siege')
    expect(distance(again.run.fieldEvent ?? { x, z }, { x, z })).toBeGreaterThan(4)
  })

  test('세 물결을 치우면 상자와 덤을 주고, 덤은 저장에 남아 상점에서 받는다', () => {
    const played = start('event.siege')
    const { step, sim, events } = played
    for (let i = 0; i < 60 && !ended(events); i++) step([HEAL, KILL], 20)
    expect(ended(events)).toMatchObject({ outcome: 'won', grade: 3 })
    expect(events.filter(({ type }) => type === 'fieldEventWave')).toHaveLength(SIEGE.waves.length)
    const save = reload(sim.exportSave())
    expect(save.gifts).toBe(1)
    expect(played.broken).toEqual([])
    const again = play(world, save)
    const { folk } = STAGE_MAPS['stage.charWood'].village
    const grocer = folk.find(({ id }) => id === 'npc.kilnGrocer')
    if (!grocer) throw new Error('가게가 없다')
    again.step([goTo({ x: grocer.x - 0.9, z: grocer.z + 0.9 })], 2)
    again.step([{ type: 'use' }], 2)
    expect(again.events.some(({ type }) => type === 'giftTaken')).toBe(true)
    expect(again.sim.exportSave().gifts).toBeUndefined()
  })

  test('버려두면 부서지고 벌은 없다', () => {
    const played = start('event.siege')
    const { step, events, run } = played
    for (let i = 0; i < 200 && !ended(events); i++) step([HEAL], 30)
    expect(ended(events)).toMatchObject({ outcome: 'lost' })
    expect(events.some(({ type }) => type === 'cartStruck')).toBe(true)
    expect(run.fieldEvent?.health01).toBe(0)
    expect(played.broken).toEqual([])
  })
})

describe('쏟아지는 떼', () => {
  test('처치 수로 등급이 오르고, 다시 틀어도 같다', () => {
    const played = start('event.surge')
    const { step, events, run, sim } = played
    for (let i = 0; i < 80 && !ended(events); i++) step([HEAL, KILL], 60)
    const end = ended(events)
    expect(end).toMatchObject({ event: 'event.surge', outcome: 'won' })
    expect(end?.kills).toBeGreaterThanOrEqual(SURGE.marks[0])
    expect(run.fieldEvent?.stage ?? 'done').toBe('done')
    expect(played.broken).toEqual([])
    const again = playReplay(JSON.parse(JSON.stringify(played.exportReplay())), world)
    expect(again.finalHash).toBe(sim.hash())
  })
})

test('걷고 있으면 저절로 나고, 마을에서는 나지 않는다', () => {
  const home = play(world, woodSave())
  home.step([], FIELD_EVENT.first[1] + 200)
  expect(home.events.some(({ type }) => type === 'fieldEventStarted')).toBe(false)
  const out = play(world, woodSave())
  out.step([goTo(FIELD)], 2)
  for (let i = 0; i < 180 && !out.run.fieldEvent; i++) out.step([HEAL, KILL], 60)
  expect(out.run.fieldEvent).not.toBeNull()
  expect(out.broken).toEqual([])
})
