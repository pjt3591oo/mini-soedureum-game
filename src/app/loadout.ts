// 마지막에 고른 메머리와 방울을 브라우저에 남긴다. 제목으로 돌아가면 페이지를 다시 열기 때문이다.
import { DEFAULT_LOADOUT, LOADOUT_HEADS, LOADOUT_RATTLES, type Loadout } from '../data/loadout.ts'
import type { MenuCommand } from '../shared/types.ts'

const KEY = 'soedureum.loadout'
type Store = Pick<Storage, 'getItem' | 'setItem'>

/** 없거나 깨졌으면 기본 조합이다 */
export function loadLoadout(store: Store): Loadout {
  let saved: Partial<Record<keyof Loadout, unknown>> = {}
  try {
    saved = JSON.parse(store.getItem(KEY) ?? '{}') ?? {}
  } catch {
    // 깨진 값은 버린다
  }
  return {
    head: LOADOUT_HEADS.find((id) => id === saved.head) ?? DEFAULT_LOADOUT.head,
    rattle: LOADOUT_RATTLES.find((id) => id === saved.rattle) ?? DEFAULT_LOADOUT.rattle,
  }
}

export function saveLoadout(store: Store, loadout: Loadout): void {
  try {
    store.setItem(KEY, JSON.stringify({ version: 1, ...loadout }))
  } catch {
    // 저장할 수 없어도 이번 판은 고른 대로 한다
  }
}

/** 멈춘 동안 넣는 명령. 기록에 남아 그대로 재생된다 */
export const loadoutCommands = ({ head, rattle }: Loadout): MenuCommand[] => [
  { type: 'chooseHead', head },
  { type: 'wearRattle', ring: 0, rattle },
]
