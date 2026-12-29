// 다른 스테이지로 건너가며 페이지를 다시 열 때, 칸에 쓰지 못한 저장을 넘겨준다. 탭이 닫히면 사라진다.
import { decodeSave, encodeSave } from '../sim/save/codec.ts'
import type { SaveData } from '../sim/save/schema.ts'
import type { OpenedSave } from './autosave.ts'
import type { Store } from './storage.ts'

const PASS_KEY = 'soedureum.pass'

/** `stopped`면 다른 탭이 칸을 쓰고 있다. 건너간 뒤에도 쓰지 않는다 */
export function handOver(store: Store, { save, stopped }: { save: SaveData; stopped: boolean }) {
  try {
    store.setItem(PASS_KEY, JSON.stringify({ text: encodeSave(save).text, stopped }))
  } catch {
    // 여기에도 적지 못하면 마지막으로 저장된 데서 이어진다
  }
}

/** 넘겨받은 것이 있으면 그것으로 잇고, 한 번 읽으면 지운다 */
export function takeOver(store: Store, opened: OpenedSave): OpenedSave {
  try {
    const raw: unknown = JSON.parse(store.getItem(PASS_KEY) ?? 'null')
    if (typeof raw !== 'object' || raw === null) return opened
    store.setItem(PASS_KEY, 'null')
    const { text, stopped } = raw as { text?: unknown; stopped?: unknown }
    const found = decodeSave(String(text))
    if (found.status !== 'ok') return opened
    return { ...opened, save: found.save, slot: stopped === true ? null : opened.slot }
  } catch {
    return opened
  }
}
