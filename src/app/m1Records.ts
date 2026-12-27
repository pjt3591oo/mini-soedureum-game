// M1이 브라우저에 남긴 기록을 M2로 옮긴다. 소리 설정은 키와 형식이 같아 settings.ts가 그대로 읽는다.
// 원래 기록은 지우지 않는다. 옮긴 뒤에도 M1의 판이 그대로 열린다.
import type { Loadout } from '../data/loadout.ts'
import { createNewSave, type SaveData } from '../sim/save/schema.ts'
import { loadLoadout } from './loadout.ts'
import type { Store } from './storage.ts'

const LOADOUT_KEY = 'soedureum.loadout'

/** M1에서 고른 메머리와 방울. 고른 적이 없으면 null이다. 깨진 값은 M1과 똑같이 기본 조합으로 읽는다 */
export function readM1Loadout(store: Store): Loadout | null {
  try {
    if (store.getItem(LOADOUT_KEY) === null) return null
  } catch {
    return null
  }
  return loadLoadout(store)
}

/** 고른 메머리를 들고 방울을 단 새 회차. 저장한 회차가 이미 있으면 부르지 않는다 */
export function newSaveWithLoadout(runSeed: number, { head, rattle }: Loadout): SaveData {
  const save = createNewSave(runSeed)
  save.equipped['slot.head'].head = head
  save.rattles.owned.push(rattle)
  save.rattles.worn[0] = rattle
  return save
}
