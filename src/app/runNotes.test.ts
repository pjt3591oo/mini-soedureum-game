import { expect, test } from 'vitest'
import { FOREMAN } from '../data/bosses.ts'
import type { RenderView } from '../render/types.ts'
import { meet, nextScar } from './pondGame.ts'
import { loadRunNotes, orderOf, RUN_NOTES_KEY, saveRunNotes } from './runNotes.ts'
import { createMemoryStore } from './storage.ts'

test('적은 것은 같은 회차에서만 읽고, 깨졌거나 모르는 이름은 버린다', () => {
  const store = createMemoryStore()
  const notes = {
    order: ['boss.greatBellows'],
    cleared: true,
    hints: ['hint.oil'],
    foes: [],
  } as const
  saveRunNotes(store, 5, notes)
  expect(loadRunNotes(store, 5)).toEqual(notes)
  expect(loadRunNotes(store, 6).order).toEqual([])
  const order = ['boss.greatBellows', 'boss.none', 3, 'boss.greatBellows']
  store.setItem(RUN_NOTES_KEY, JSON.stringify({ seed: 5, order, cleared: 1 }))
  expect(loadRunNotes(store, 5)).toEqual({
    ...{ order: ['boss.greatBellows'], cleared: false, hints: [], foes: [] },
  })
  store.setItem(RUN_NOTES_KEY, '{')
  expect(loadRunNotes(store, 5).order).toEqual([])
})

test('하나라도 모르면 차례라고 하지 않는다', () => {
  const beaten = ['boss.charMother', 'boss.greatBellows'] as const
  const known = ['boss.greatBellows', 'boss.charMother'] as const
  expect(orderOf(known, beaten)).toEqual({ bosses: known, ordered: true })
  expect(orderOf(['boss.greatBellows'], beaten)).toEqual({ bosses: beaten, ordered: false })
})

test('쓰러지는 화면의 상처는 이번 쓰러짐까지 센 것이고 끝이 있다', () => {
  const { after, step, most } = FOREMAN.scar
  const scar = (falls: number) => nextScar({ yardFalls: falls }, 'boss.charMother')
  expect(scar(after - 2)).toBe(0)
  expect(scar(after - 1)).toBe(step * 100)
  expect(scar(50)).toBe(most * 100)
  expect(nextScar({ yardFalls: 9 }, 'boss.greatBellows')).toBe(0)
  expect(nextScar({ yardFalls: 9 }, 'boss.anvilBack')).toBe(0)
})

test('나를 알아챈 적과 싸우는 보스만 만난 것으로 적고, 옛 기록에는 빈 줄로 읽는다', () => {
  const foe = (id: string, aware = true, alive = true) => ({ id, aware, alive })
  const enemies = [foe('enemy.sparker'), foe('enemy.sparker'), foe('enemy.lump', false)]
  const view = { enemies, boss: { id: 'boss.millWheel' } } as unknown as RenderView
  expect(meet(view, [])).toEqual(['enemy.sparker', 'boss.millWheel'])
  expect(meet(view, ['enemy.sparker'])).toEqual(['boss.millWheel'])
  const store = createMemoryStore()
  store.setItem(RUN_NOTES_KEY, JSON.stringify({ seed: 5, order: [], cleared: false, hints: [] }))
  expect(loadRunNotes(store, 5).foes).toEqual([])
})
