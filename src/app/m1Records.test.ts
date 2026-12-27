import { expect, test } from 'vitest'
import { DEFAULT_LOADOUT, LOADOUT_HEADS, LOADOUT_RATTLES } from '../data/loadout.ts'
import { createNewSave } from '../sim/save/schema.ts'
import { saveLoadout } from './loadout.ts'
import { newSaveWithLoadout, readM1Loadout } from './m1Records.ts'
import { createMemoryStore, createSaveSlot } from './storage.ts'

test('M1에서 고를 수 있던 조합이 모두 저장까지 옮겨진다', () => {
  for (const head of LOADOUT_HEADS) {
    for (const rattle of LOADOUT_RATTLES) {
      const store = createMemoryStore()
      saveLoadout(store, { head, rattle })
      const record = store.getItem('soedureum.loadout')
      const loadout = readM1Loadout(store)
      expect(loadout).toEqual({ head, rattle })
      if (!loadout) continue

      const slot = createSaveSlot(store)
      expect(slot.write(newSaveWithLoadout(5, loadout))).toEqual({ status: 'saved', repairs: [] })
      const loaded = slot.load()
      if (loaded.status !== 'ok') throw new Error(loaded.status)
      expect(loaded.repairs).toEqual([])
      expect(loaded.save.equipped['slot.head'].head).toBe(head)
      expect(loaded.save.rattles).toEqual({ owned: [rattle], worn: [rattle, null, null] })
      // 나머지는 새 회차 그대로다
      const { equipped, rattles } = createNewSave(5)
      expect({ ...loaded.save, equipped, rattles }).toEqual(createNewSave(5))
      expect(store.getItem('soedureum.loadout')).toBe(record)
    }
  }
})

test('고른 적이 없으면 null이고, 깨졌으면 M1처럼 기본 조합이다', () => {
  expect(readM1Loadout(createMemoryStore())).toBeNull()
  for (const text of ['', '{', 'null', '[]', '{"head":"head.axe"}']) {
    expect(readM1Loadout(createMemoryStore({ 'soedureum.loadout': text }))).toEqual(DEFAULT_LOADOUT)
  }
  const refuse = () => {
    throw new Error('막혔다')
  }
  expect(readM1Loadout({ getItem: refuse, setItem: refuse })).toBeNull()
})
