// 저장의 선택 칸 `delve`와 `gifts`를 검사해 고친다. 무엇도 던지지 않는다. 틀이 깨졌으면 그 칸만 버린다.
import { EVENT_REWARD } from '../../data/fieldEvents.ts'
import { DELVE_GATE_IDS, type DelveSave } from '../../shared/delve.ts'

type Raw = Readonly<Record<string, unknown>>
type Repair = (path: string) => void

const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const own = (raw: Raw, key: string): unknown => (Object.hasOwn(raw, key) ? raw[key] : undefined)

function whole(value: unknown, high: number, path: string, repair: Repair): number {
  const fixed =
    typeof value === 'number' && !Number.isNaN(value)
      ? Math.min(Math.max(Math.floor(value), 0), high) + 0
      : 0
  if (!Object.is(fixed, value)) repair(path)
  return fixed
}

export function inspectDelve(root: Raw, repair: Repair): DelveSave | null {
  if (!Object.hasOwn(root, 'delve')) return null
  const raw = root.delve
  if (!isObject(raw)) {
    repair('delve')
    return null
  }
  const entered = whole(own(raw, 'entered'), Number.MAX_SAFE_INTEGER, 'delve.entered', repair)
  const won = whole(own(raw, 'won'), entered, 'delve.won', repair)
  const at = own(raw, 'at')
  const gate = DELVE_GATE_IDS.find((id) => id === at)
  if (at !== undefined && !gate) repair('delve.at')
  return { entered, won, ...(gate && { at: gate }) }
}

/** 상점의 덤. 없거나 0이면 칸을 두지 않는다 */
export function inspectGifts(root: Raw, repair: Repair): number {
  if (!Object.hasOwn(root, 'gifts')) return 0
  const count = whole(root.gifts, EVENT_REWARD.giftsMost, 'gifts', repair)
  if (count === 0) repair('gifts')
  return count
}
