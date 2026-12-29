// 저장의 모양에 칸이 없는 것을 저장 곁에 적는다. 새 안내와 만난 적.
// 잃어도 놀이에는 지장이 없다. 저장에 칸이 생기면 옮기고 지운다.
import type { Store } from './storage.ts'

export const RUN_NOTES_KEY = 'soedureum.run'

export interface RunNotes {
  hints: readonly string[]
  /** 만난 적과 도편수. 적 도감이 읽는다 */
  foes: readonly string[]
}
const EMPTY: RunNotes = { hints: [], foes: [] }

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((each) => typeof each === 'string') : []

/** 다른 회차의 것이거나 깨졌으면 빈 것이다 */
export function loadRunNotes(store: Store, seed: number): RunNotes {
  try {
    const raw: unknown = JSON.parse(store.getItem(RUN_NOTES_KEY) ?? 'null')
    if (typeof raw !== 'object' || raw === null) return EMPTY
    const saved = raw as Partial<Record<keyof RunNotes | 'seed', unknown>>
    if (saved.seed !== seed) return EMPTY
    return {
      hints: strings(saved.hints),
      foes: strings(saved.foes),
    }
  } catch {
    return EMPTY
  }
}

export function saveRunNotes(store: Store, seed: number, notes: RunNotes): void {
  try {
    store.setItem(RUN_NOTES_KEY, JSON.stringify({ version: 1, seed, ...notes }))
  } catch {
    // 적지 못하면 안내를 다시 본다
  }
}
