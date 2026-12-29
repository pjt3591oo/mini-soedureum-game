import { expect, test } from 'vitest'
import { FOREMAN } from '../data/bosses.ts'
import type { RenderView } from '../render/types.ts'
import { meet, nextScar } from './pondGame.ts'
import { loadRunNotes, RUN_NOTES_KEY, saveRunNotes } from './runNotes.ts'
import { createMemoryStore } from './storage.ts'

test('적은 것은 같은 회차에서만 읽고, 깨진 것은 버린다', () => {
  const store = createMemoryStore()
  const notes = { hints: ['hint.oil'], foes: ['enemy.lump'] }
  saveRunNotes(store, 5, notes)
  expect(loadRunNotes(store, 5)).toEqual(notes)
  expect(loadRunNotes(store, 6).hints).toEqual([])
  store.setItem(RUN_NOTES_KEY, JSON.stringify({ seed: 5, order: ['boss.none'], hints: ['a', 3] }))
  expect(loadRunNotes(store, 5)).toEqual({ hints: ['a'], foes: [] })
  store.setItem(RUN_NOTES_KEY, '{')
  expect(loadRunNotes(store, 5).hints).toEqual([])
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
  store.setItem(RUN_NOTES_KEY, JSON.stringify({ seed: 5, hints: [] }))
  expect(loadRunNotes(store, 5).foes).toEqual([])
})
