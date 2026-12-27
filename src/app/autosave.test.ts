import { describe, expect, test } from 'vitest'
import type { SimEvent } from '../shared/types.ts'
import { decodeSave, encodeSave } from '../sim/save/codec.ts'
import { createNewSave } from '../sim/save/schema.ts'
import { createAutosave, type Locks, openSave } from './autosave.ts'
import { createMemoryStore, createSaveSlot, PREV_KEY, SAVE_KEY } from './storage.ts'

const [old, now] = [createNewSave(1), createNewSave(2)]
const textOf = (save: typeof old) => encodeSave(save).text
const wants = (...reasons: string[]) =>
  reasons.map((reason) => ({ type: 'saveRequested', reason })) as unknown as SimEvent[]
const noWait = async () => {}

/** 잠금 하나를 나눠 쓰는 탭들 */
function fakeLocks(busyFor = 0): Locks & { asked: number } {
  let held = false
  const locks = {
    asked: 0,
    async request(_: string, __: unknown, use: (lock: object | null) => unknown) {
      locks.asked += 1
      if (held || locks.asked <= busyFor) return use(null)
      held = true
      return use({})
    },
  }
  return locks as unknown as Locks & { asked: number }
}

describe('저장을 연다', () => {
  test('첫 탭은 이어 하고, 두 번째 탭은 읽기만 한다', async () => {
    const store = createMemoryStore({ [SAVE_KEY]: textOf(old) })
    const locks = fakeLocks()
    const first = await openSave(store, locks, noWait)
    expect(first).toMatchObject({ save: old, trouble: null })
    expect(first.slot).not.toBeNull()
    expect(await openSave(store, locks, noWait)).toEqual({
      ...{ save: old, trouble: 'secondTab', slot: null },
    })
  })

  test('새로 고친 직후 앞 페이지가 아직 쥐고 있으면 다시 묻는다', async () => {
    const locks = fakeLocks(2)
    expect(await openSave(createMemoryStore(), locks, noWait)).toMatchObject({ trouble: null })
    expect(locks.asked).toBe(3)
  })

  test('잠금이 없는 브라우저에서도 연다', async () => {
    const opened = await openSave(createMemoryStore(), null as never, noWait)
    expect(opened).toMatchObject({ save: null, trouble: null })
    expect(opened.slot).not.toBeNull()
  })

  test('깨졌거나 새 판이 썼거나 막혔으면 까닭을 준다', async () => {
    const open = (items: Record<string, string>) =>
      openSave(createMemoryStore(items), fakeLocks(), noWait)
    expect(await open({ [SAVE_KEY]: '{' })).toMatchObject({ save: null, trouble: 'broken' })
    expect(await open({ [SAVE_KEY]: '{', [PREV_KEY]: textOf(old) })).toMatchObject({
      ...{ save: old, trouble: 'prev' },
    })
    expect(await open({ [SAVE_KEY]: '{"version":99}' })).toEqual({
      ...{ save: null, trouble: 'newer', slot: null },
    })
    const refuse = () => {
      throw new Error('막혔다')
    }
    expect(await openSave({ getItem: refuse, setItem: refuse }, fakeLocks(), noWait)).toEqual({
      ...{ save: null, trouble: 'unavailable', slot: null },
    })
  })
})

describe('자동 저장', () => {
  const setup = (quota?: number) => {
    const store = createMemoryStore({ [SAVE_KEY]: textOf(old) }, quota)
    const slot = createSaveSlot(store)
    slot.load()
    return { store, slot }
  }

  test('한 프레임에 여러 번 부탁해도 한 번만 쓰고, 부탁이 없으면 쓰지 않는다', () => {
    const { store, slot } = setup()
    let exported = 0
    const auto = createAutosave(slot, () => ({ ...now, scrap: ++exported }), { isNew: false })
    expect(auto.consume([])).toBeNull()
    expect(auto.consume(wants('gear', 'level', 'periodic'))).toBe('saved')
    expect(exported).toBe(1)
    expect(decodeSave(store.getItem(SAVE_KEY) ?? '')).toMatchObject({ save: { scrap: 1 } })
  })

  test('새 회차의 첫 저장은 주기 저장이어도 옛 저장을 남긴다', () => {
    const { store, slot } = setup()
    const auto = createAutosave(slot, () => now, { isNew: true })
    auto.consume(wants('periodic'))
    expect(store.getItem(PREV_KEY)).toBe(textOf(old))
    auto.consume(wants('periodic'))
    expect(store.getItem(PREV_KEY)).toBe(textOf(old))
  })

  test('다른 탭이 쓴 뒤에는 덮지 않고 멈춘다', () => {
    const { store, slot } = setup()
    const auto = createAutosave(slot, () => now, { isNew: false })
    const other = textOf(createNewSave(9))
    store.setItem(SAVE_KEY, other)
    expect(auto.consume(wants('bell'))).toBe('stopped')
    expect(auto.consume(wants('bell'))).toBeNull()
    expect(store.getItem(SAVE_KEY)).toBe(other)
  })

  test('쓰지 못하면 알리고 다음에 다시 쓴다', () => {
    const { slot } = setup(textOf(old).length + SAVE_KEY.length + 10)
    const auto = createAutosave(slot, () => now, { isNew: false })
    expect(auto.consume(wants('bell'))).toBe('failed')
    expect(auto.consume(wants('bell'))).toBe('failed')
  })
})
