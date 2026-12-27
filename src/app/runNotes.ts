// 저장의 모양에 칸이 없는 것을 저장 곁에 적는다. 식힌 차례(저장은 이름순으로 정렬한다), 마무리 화면을 보았는가, 새 안내.
// 잃어도 놀이에는 지장이 없다. 저장에 칸이 생기면 옮기고 지운다.
import { JOURNEY } from '../data/journey.ts'
import type { ForemanId } from '../shared/ids.ts'
import type { Store } from './storage.ts'

export const RUN_NOTES_KEY = 'soedureum.run'

export interface RunNotes {
  /** 쐐기를 박은 차례의 도편수 */
  order: readonly ForemanId[]
  /** 마무리 화면을 보았다 */
  cleared: boolean
  hints: readonly string[]
  /** 만난 적과 도편수. 적 도감이 읽는다 */
  foes: readonly string[]
}
const EMPTY: RunNotes = { order: [], cleared: false, hints: [], foes: [] }

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((each) => typeof each === 'string') : []

/** 다른 회차의 것이거나 깨졌으면 빈 것이다 */
export function loadRunNotes(store: Store, seed: number): RunNotes {
  try {
    const raw: unknown = JSON.parse(store.getItem(RUN_NOTES_KEY) ?? 'null')
    if (typeof raw !== 'object' || raw === null) return EMPTY
    const saved = raw as Partial<Record<keyof RunNotes | 'seed', unknown>>
    if (saved.seed !== seed) return EMPTY
    const order = strings(saved.order)
    return {
      order: [...new Set(order)].flatMap((id) => {
        const found = JOURNEY.find(({ boss }) => boss === id)
        return found ? [found.boss] : []
      }),
      cleared: saved.cleared === true,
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
    // 적지 못하면 차례 없이 이름만 보인다
  }
}

/** 차례를 다 알면 그대로, 하나라도 모르면 이름만 준다 */
export function orderOf(
  known: readonly ForemanId[],
  beaten: readonly ForemanId[],
): { bosses: readonly ForemanId[]; ordered: boolean } {
  const kept = known.filter((id) => beaten.includes(id))
  return kept.length === beaten.length
    ? { bosses: kept, ordered: true }
    : { bosses: beaten, ordered: false }
}
