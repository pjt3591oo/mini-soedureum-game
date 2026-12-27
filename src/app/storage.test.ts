import { describe, expect, test, vi } from 'vitest'
import { createRng, nextInt } from '../shared/rng.ts'
import { decodeSave, encodeSave } from '../sim/save/codec.ts'
import { randomSave } from '../sim/save/randomSave.ts'
import { createNewSave } from '../sim/save/schema.ts'
import {
  BROKEN_KEY,
  createMemoryStore,
  createSaveSlot,
  isQuotaError,
  openBrowserStore,
  PREV_KEY,
  SAVE_KEY,
  type Store,
} from './storage.ts'

const [a, b, c] = [1, 2, 3].map((seed) => randomSave(seed))
const [textA, textB, textC] = [a, b, c].map((save) => encodeSave(save).text)
const SAVED = { status: 'saved', repairs: [] }
const NEWER = '{"version":99}'
/** 값 하나를 고쳐야 읽히는 저장 */
const REPAIRABLE = JSON.stringify({ ...a, level: 99 })

const contents = (store: Store) => [SAVE_KEY, PREV_KEY, BROKEN_KEY].map((key) => store.getItem(key))

describe('불러오기', () => {
  test('없으면 비었다', () => {
    expect(createSaveSlot(createMemoryStore()).load()).toEqual({ status: 'empty' })
  })

  test('현재 저장이 먼저다', () => {
    const slot = createSaveSlot(createMemoryStore({ [SAVE_KEY]: textA, [PREV_KEY]: textB }))
    expect(slot.load()).toMatchObject({ status: 'ok', from: 'current', save: a, repairs: [] })
  })

  test.each(['', '{', textA.slice(0, -1), '{"version":1}'])(
    '현재 것이 깨졌으면 이전 저장으로 돌아가고 원문을 남긴다 (%#)',
    (broken) => {
      const store = createMemoryStore({ [SAVE_KEY]: broken, [PREV_KEY]: textB })
      expect(createSaveSlot(store).load()).toMatchObject({ status: 'ok', from: 'prev', save: b })
      expect(contents(store)).toEqual([broken, textB, broken])
    },
  )

  test('현재 것이 사라졌어도 이전 저장을 읽는다', () => {
    const slot = createSaveSlot(createMemoryStore({ [PREV_KEY]: textB }))
    expect(slot.load()).toMatchObject({ status: 'ok', from: 'prev', save: b })
  })

  test('둘 다 깨졌으면 원문을 남기고 새로 시작할 수 있다', () => {
    const store = createMemoryStore({ [SAVE_KEY]: '{', [PREV_KEY]: '[' })
    const slot = createSaveSlot(store)
    expect(slot.load()).toEqual({ status: 'broken' })
    expect(store.getItem(BROKEN_KEY)).toBe('{')
    expect(slot.write(c)).toEqual(SAVED)
    expect(slot.load()).toMatchObject({ status: 'ok', from: 'current', save: c })
    expect(store.getItem(BROKEN_KEY)).toBe('{')
  })

  test('원문을 남길 자리가 없어도 이전 저장을 읽는다', () => {
    const full = SAVE_KEY.length + 1 + PREV_KEY.length + textB.length
    const store = createMemoryStore({ [SAVE_KEY]: '{', [PREV_KEY]: textB }, full)
    expect(createSaveSlot(store).load()).toMatchObject({ status: 'ok', from: 'prev' })
  })

  test.each<Record<string, string>>([
    { [SAVE_KEY]: NEWER, [PREV_KEY]: textB },
    { [SAVE_KEY]: '{', [PREV_KEY]: NEWER },
    { [PREV_KEY]: NEWER },
  ])('새 판이 쓴 저장은 불러오지도 덮어쓰지도 않는다 (%#)', (first) => {
    const store = createMemoryStore(first)
    const before = contents(store)
    const slot = createSaveSlot(store)
    expect(slot.load()).toEqual({ status: 'newer' })
    expect(slot.write(a)).toEqual({ status: 'newer' })
    expect(slot.write(a, { periodic: true })).toEqual({ status: 'newer' })
    expect(contents(store)).toEqual(before)
  })
})

describe('쓰기', () => {
  test('쓰기 전에 현재 저장을 옮긴다. 주기 저장은 옮기지 않는다', () => {
    const store = createMemoryStore()
    const slot = createSaveSlot(store)
    slot.write(a)
    expect(contents(store)).toEqual([textA, null, null])
    slot.write(b, { periodic: true })
    expect(contents(store)).toEqual([textB, null, null])
    slot.write(c)
    expect(contents(store)).toEqual([textC, textB, null])
  })

  test('깨진 현재 저장을 멀쩡한 이전 저장 위에 옮기지 않는다', () => {
    const store = createMemoryStore({ [SAVE_KEY]: '{', [PREV_KEY]: textB })
    expect(createSaveSlot(store).write(c)).toEqual(SAVED)
    expect(contents(store)).toEqual([textC, textB, '{'])
  })

  test.each(['{"version":"2"}', '{"version":2.5}', textA.slice(0, -5)])(
    '불러온 뒤에 깨진 저장도 원문을 남기고 덮어쓴다 (%#)',
    (broken) => {
      const store = createMemoryStore({ [SAVE_KEY]: textA })
      const slot = createSaveSlot(store)
      slot.load()
      store.setItem(SAVE_KEY, broken)
      expect(slot.write(b, { periodic: true })).toEqual(SAVED)
      expect(contents(store)).toEqual([textB, null, broken])
    },
  )

  test('고쳐야 쓸 수 있는 상태는 개발에서 던지고, 배포에서는 직전 저장을 남기고 알린다', () => {
    const lossy = { ...b, scrap: Number.POSITIVE_INFINITY }
    const store = createMemoryStore({ [SAVE_KEY]: textA })
    expect(() => createSaveSlot(store).write(lossy)).toThrow('scrap')
    expect(contents(store)).toEqual([textA, null, null])
    const slot = createSaveSlot(store, { strict: false })
    expect(slot.write(lossy, { periodic: true })).toEqual({ status: 'saved', repairs: ['scrap'] })
    expect(store.getItem(PREV_KEY)).toBe(textA)
  })

  test('다른 탭이 쓴 저장을 옛 상태로 덮지 않는다. 다시 불러오면 쓴다', () => {
    const store = createMemoryStore({ [SAVE_KEY]: textA })
    const [one, other] = [createSaveSlot(store), createSaveSlot(store)]
    one.load()
    other.load()
    expect(one.write(b)).toEqual(SAVED)
    expect(other.write(c)).toEqual({ status: 'conflict' })
    expect(other.write(c, { periodic: true })).toEqual({ status: 'conflict' })
    expect(contents(store)).toEqual([textB, textA, null])
    other.load()
    expect(other.write(c)).toEqual(SAVED)
  })

  test('고쳐서 읽은 원본은 주기 저장이라도 남긴다', () => {
    const store = createMemoryStore({ [SAVE_KEY]: REPAIRABLE })
    createSaveSlot(store).write(b, { periodic: true })
    expect(contents(store)).toEqual([textB, REPAIRABLE, null])
  })

  test('틀린 상태를 넘기면 저장소를 건드리지 않는다', () => {
    const store = createMemoryStore({ [SAVE_KEY]: textA })
    const wrong = { ...b, foremen: { beaten: [], wedgesDriven: 3 as const } }
    expect(createSaveSlot(store).write(wrong)).toEqual({ status: 'failed', reason: 'invalid' })
    expect(contents(store)).toEqual([textA, null, null])
  })

  test('공간이 모자라면 알리고, 있던 저장은 그대로다', () => {
    // 저장 하나는 들어가고 둘은 들어가지 않는다
    const store = createMemoryStore({}, textA.length + 1000)
    const slot = createSaveSlot(store)
    expect(slot.write(a)).toEqual(SAVED)
    expect(slot.write(b)).toEqual({ status: 'failed', reason: 'quota' })
    expect(slot.load()).toMatchObject({ status: 'ok', from: 'current', save: a })
  })

  test('막힌 저장소에서는 읽기도 쓰기도 던지지 않는다', () => {
    const slot = createSaveSlot(
      openBrowserStore(() => {
        throw new DOMException('막혔다', 'SecurityError')
      }),
    )
    expect(slot.load()).toEqual({ status: 'unavailable' })
    expect(slot.write(a)).toEqual({ status: 'failed', reason: 'denied' })
  })

  test('쓴 것을 조용히 버리는 저장소를 알아챈다', () => {
    const slot = createSaveSlot({ getItem: () => null, setItem: () => {} })
    expect(slot.write(a)).toEqual({ status: 'failed', reason: 'denied' })
  })

  test('Firefox의 옛 이름도 공간 부족으로 본다', () => {
    expect(isQuotaError(new DOMException('', 'NS_ERROR_DOM_QUOTA_REACHED'))).toBe(true)
    expect(isQuotaError(new DOMException('', 'SecurityError'))).toBe(false)
  })
})

/** 쓰기가 아무 때나 실패해도 마지막으로 성공한 저장을 읽고, 그것이 깨지면 이전 저장으로 내려간다 */
test('무작위 실패 뒤에도 쓴 적이 있는 저장을 읽는다', { timeout: 30_000 }, () => {
  let fellBack = 0
  for (let seed = 0; seed < 400; seed++) {
    const rng = createRng(seed)
    const store = createMemoryStore()
    let failing = false
    const flaky: Store = {
      getItem: (key) => store.getItem(key),
      setItem(key, value) {
        if (failing && nextInt(rng, 2) === 0) throw new DOMException('', 'QuotaExceededError')
        store.setItem(key, value)
      },
    }
    /** 마지막으로 성공한 저장의 `playTicks` */
    let lastSaved = -1
    const slot = createSaveSlot(flaky)
    for (let tick = 0; tick < 12; tick++) {
      failing = tick > 0 && nextInt(rng, 2) === 0
      const result = slot.write(
        { ...createNewSave(seed), playTicks: tick },
        { periodic: nextInt(rng, 2) === 0 },
      )
      if (result.status === 'saved') lastSaved = tick
      const loaded = createSaveSlot(store).load()
      if (loaded.status !== 'ok') throw new Error(`${seed}/${tick}: ${loaded.status}`)
      expect(loaded.from).toBe('current')
      expect(loaded.save.playTicks).toBe(lastSaved)
    }
    // 현재 저장이 깨지면 그 앞의 저장으로 돌아간다
    if (store.getItem(PREV_KEY) === null) continue
    store.setItem(SAVE_KEY, (store.getItem(SAVE_KEY) ?? '').slice(0, 100))
    const loaded = createSaveSlot(store).load()
    expect(loaded).toMatchObject({ status: 'ok', from: 'prev', repairs: [] })
    if (loaded.status === 'ok') expect(loaded.save.playTicks).toBeLessThanOrEqual(lastSaved)
    fellBack++
  }
  expect(fellBack).toBeGreaterThan(300)
})

test('두 쓰기 사이에 탭이 죽어도 현재 저장은 온전하다', () => {
  const store = createMemoryStore({ [SAVE_KEY]: textA, [PREV_KEY]: textB })
  const setItem = vi.fn((key: string, value: string) => {
    if (setItem.mock.calls.length > 1) throw new Error('여기서 멈춘다')
    store.setItem(key, value)
  })
  createSaveSlot({ getItem: store.getItem, setItem }).write(c)
  expect(setItem.mock.calls.map(([key]) => key)).toEqual([PREV_KEY, SAVE_KEY])
  expect(contents(store)).toEqual([textA, textA, null])
  expect(decodeSave(store.getItem(SAVE_KEY) ?? '').status).toBe('ok')
})
