// 못골의 자동 저장(06의 12.4절). 칸을 잡고 불러오는 일과, 사건을 보고 프레임에 한 번 쓰는 일을 맡는다.
import type { SimEvent } from '../shared/types.ts'
import type { SaveData } from '../sim/save/schema.ts'
import { createSaveSlot, openBrowserStore, type SaveSlot, type Store } from './storage.ts'

const LOCK = 'soedureum.save'
/** 새로 고치면 앞 페이지가 잠금을 놓기까지 잠깐 걸린다. 두 번째 탭으로 잘못 보지 않게 다시 묻는다 */
const LOCK_TRIES = 4
const LOCK_WAIT_MS = 250

/** 제목에서 알릴 일. prev: 이전 저장으로 돌아갔다. 나머지 넷에서는 이 탭이 저장하지 않거나 이을 것이 없다 */
export type SaveTrouble = 'secondTab' | 'broken' | 'newer' | 'unavailable' | 'prev'

export interface OpenedSave {
  /** 이어 할 회차 */
  save: SaveData | null
  trouble: SaveTrouble | null
  /** 이 탭이 쓸 칸. null이면 저장하지 않는다 */
  slot: SaveSlot | null
}

export type Locks = Pick<LockManager, 'request'>

/** 탭이 닫힐 때까지 쥔다. 다른 탭이 쥐고 있으면 false다 */
async function holdLock(locks: Locks, wait: (ms: number) => Promise<void>): Promise<boolean> {
  for (let tries = 1; ; tries++) {
    const held = await new Promise<boolean>((resolve, reject) => {
      locks
        .request(LOCK, { ifAvailable: true }, (lock) => {
          resolve(lock !== null)
          return lock ? new Promise<never>(() => {}) : undefined
        })
        .catch(reject)
    })
    if (held || tries === LOCK_TRIES) return held
    await wait(LOCK_WAIT_MS)
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** 잠금이 없는 브라우저에서는 그냥 열고, 겹쳐 쓰게 될 때 칸이 `conflict`로 막는다 */
export async function openSave(
  store: Store = openBrowserStore(),
  // 안전하지 않은 주소와 옛 브라우저에는 없다
  locks: Locks | undefined = navigator.locks,
  wait = sleep,
): Promise<OpenedSave> {
  const alone = locks ? await holdLock(locks, wait).catch(() => true) : true
  const slot = createSaveSlot(store)
  const found = slot.load()
  if (found.status === 'unavailable') return { save: null, trouble: 'unavailable', slot: null }
  if (found.status === 'newer') return { save: null, trouble: 'newer', slot: null }
  const save = found.status === 'ok' ? found.save : null
  if (!alone) return { save, trouble: 'secondTab', slot: null }
  if (found.status === 'broken') return { save: null, trouble: 'broken', slot }
  return { save, trouble: found.status === 'ok' && found.from === 'prev' ? 'prev' : null, slot }
}

/** saved: 썼다. failed: 쓰지 못했다. stopped: 다른 탭이나 새 판이 써서 더 쓰지 않는다 */
export type SaveOutcome = 'saved' | 'failed' | 'stopped'

export interface Autosave {
  /** 프레임마다 한 번. 저장할 일이 있었으면 어떻게 되었는지 준다 */
  consume(events: readonly SimEvent[]): SaveOutcome | null
}

/**
 * `isNew`는 이 칸의 저장을 잇지 않는 회차다. 첫 저장이 주기 저장이어도 옛 저장을 `prev`에 남긴다
 */
export function createAutosave(
  slot: SaveSlot,
  exportSave: () => SaveData,
  { isNew }: { isNew: boolean },
): Autosave {
  let keepOld = isNew
  let stopped = false
  return {
    consume(events) {
      if (stopped) return null
      const asked = events.filter((event) => event.type === 'saveRequested')
      if (asked.length === 0) return null
      const periodic = !keepOld && asked.every(({ reason }) => reason === 'periodic')
      const { status } = slot.write(exportSave(), { periodic })
      if (status === 'saved') {
        keepOld = false
        return 'saved'
      }
      if (status === 'failed') return 'failed'
      stopped = true
      return 'stopped'
    },
  }
}
