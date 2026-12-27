// 저장소 입출력(06의 12.4절). 게임을 멈추지 않도록 여기서 부르는 함수는 저장소가 어떻게 실패해도 던지지 않는다.
import { type DecodeResult, decodeSave, type EncodedSave, encodeSave } from '../sim/save/codec.ts'
import type { SaveData } from '../sim/save/schema.ts'

export const SAVE_KEY = 'soedureum.save'
export const PREV_KEY = 'soedureum.save.prev'
export const BROKEN_KEY = 'soedureum.save.broken'

/** localStorage에서 쓰는 부분. 어느 함수든 던질 수 있다 */
export type Store = Pick<Storage, 'getItem' | 'setItem'>

/** 브라우저가 저장소를 막으면 `localStorage`를 읽는 것만으로 던진다. 그때는 쓸 때마다 실패하는 것을 준다 */
export function openBrowserStore(open: () => Store = () => localStorage): Store {
  try {
    return open()
  } catch (error) {
    const refuse = (): never => {
      throw error
    }
    return { getItem: refuse, setItem: refuse }
  }
}

/** 메모리에만 남는 저장소. `quota`는 키와 값을 합친 글자 수의 상한이다 */
export function createMemoryStore(
  first: Readonly<Record<string, string>> = {},
  quota = Number.POSITIVE_INFINITY,
): Store {
  const items = new Map(Object.entries(first))
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem(key, value) {
      let size = key.length + value.length
      for (const [other, text] of items) if (other !== key) size += other.length + text.length
      if (size > quota) throw new DOMException('저장 공간이 모자란다', 'QuotaExceededError')
      items.set(key, value)
    },
  }
}

export type LoadResult =
  | { status: 'empty' }
  | {
      status: 'ok'
      save: SaveData
      /** `prev`면 현재 저장을 읽지 못해 이전 저장으로 돌아갔다. 플레이어에게 알린다 */
      from: 'current' | 'prev'
      repairs: string[]
      migratedFrom: number | null
    }
  /** 둘 다 읽을 수 없다. 새로 시작만 연다 */
  | { status: 'broken' }
  /** 새 판이 쓴 저장이 있다. 이 판은 불러오지도 쓰지도 않는다 */
  | { status: 'newer' }
  /** 저장소를 읽을 수 없다 */
  | { status: 'unavailable' }

export type WriteResult =
  /** `repairs`가 비지 않았으면 넘겨받은 상태의 그 항목을 버리거나 바꿔 썼다. 게임의 결함이다 */
  | { status: 'saved'; repairs: string[] }
  /** quota: 공간이 모자라다. denied: 막혔거나 쓴 것이 남지 않았다. invalid: 넘겨받은 상태가 틀렸다 */
  | { status: 'failed'; reason: 'quota' | 'denied' | 'invalid' }
  | { status: 'newer' }
  /** 이 칸이 마지막으로 보고 난 뒤 다른 탭이 썼다. 덮어쓰지 않았다. 다시 불러와야 쓸 수 있다 */
  | { status: 'conflict' }

export interface SaveSlot {
  load(): LoadResult
  /** `periodic`은 60초 주기 저장이다. 직전 저장을 `prev`로 옮기지 않는다 */
  write(save: SaveData, options?: { periodic?: boolean }): WriteResult
}

/**
 * `strict`면 고쳐야 쓸 수 있는 상태를 받았을 때 던진다. 자료가 조용히 사라지는 결함을 시험과 개발에서 잡는다.
 * 배포 빌드는 직전 저장을 남기고 쓴 뒤에 고친 경로를 알린다
 */
export function createSaveSlot(
  store: Store,
  { strict = import.meta.env.DEV || import.meta.env.MODE === 'verify' } = {},
): SaveSlot {
  /** 이 칸이 마지막으로 읽거나 쓴 글. 아직 보지 않았으면 undefined */
  let known: string | null | undefined
  /** 저장이 없으면 null */
  const read = (key: string): { text: string; result: DecodeResult } | null => {
    const text = store.getItem(key)
    return text === null ? null : { text, result: decodeSave(text) }
  }

  return {
    load() {
      try {
        const current = read(SAVE_KEY)
        const prev = read(PREV_KEY)
        known = current?.text ?? null
        if (current?.result.status === 'newer' || prev?.result.status === 'newer') {
          return { status: 'newer' }
        }
        if (current?.result.status === 'ok') return { ...current.result, from: 'current' }

        const lost = current ?? prev
        if (!lost) return { status: 'empty' }
        // 이전 저장으로 돌아가도 원문을 남긴다. 다음 저장이 그 자리를 덮어쓰기 때문이다
        if (lost.result.status === 'broken') keepBroken(store, lost.text)
        return prev?.result.status === 'ok'
          ? { ...prev.result, from: 'prev' }
          : { status: 'broken' }
      } catch {
        return { status: 'unavailable' }
      }
    },

    write(save, { periodic = false } = {}) {
      let encoded: EncodedSave
      try {
        encoded = encodeSave(save)
      } catch {
        return { status: 'failed', reason: 'invalid' }
      }
      const { text, repairs } = encoded
      if (strict && repairs.length > 0) {
        throw new Error(`고쳐야 쓸 수 있는 상태다: ${repairs.join(', ')}`)
      }
      try {
        const current = read(SAVE_KEY)
        const prev = read(PREV_KEY)
        if (current?.result.status === 'newer' || prev?.result.status === 'newer') {
          return { status: 'newer' }
        }
        // 깨진 저장은 옮기지 않는다. 옮기면 멀쩡한 이전 저장이 지워진다
        if (current?.result.status === 'ok') {
          if (known !== undefined && known !== current.text) return { status: 'conflict' }
          const { migratedFrom, repairs: mended } = current.result
          // 올리거나 고쳐서 읽은 원본과 자료를 잃기 전의 저장은 주기 저장이라도 남긴다. 남기지 못하면 덮어쓰지 않는다
          if (!periodic || migratedFrom !== null || mended.length > 0 || repairs.length > 0) {
            store.setItem(PREV_KEY, current.text)
          }
        } else if (current) keepBroken(store, current.text)
        store.setItem(SAVE_KEY, text)
        // 던지지 않고 버리는 저장소가 있을 수 있어 다시 읽어 본다
        if (store.getItem(SAVE_KEY) !== text) return { status: 'failed', reason: 'denied' }
        known = text
        return { status: 'saved', repairs }
      } catch (error) {
        return { status: 'failed', reason: isQuotaError(error) ? 'quota' : 'denied' }
      }
    },
  }
}

function keepBroken(store: Store, text: string): void {
  try {
    store.setItem(BROKEN_KEY, text)
  } catch {
    // 남기지 못해도 이어 하는 데는 지장이 없다
  }
}

/** Firefox의 옛 이름까지 본다 */
export const isQuotaError = (error: unknown): boolean =>
  error instanceof Error &&
  (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')
