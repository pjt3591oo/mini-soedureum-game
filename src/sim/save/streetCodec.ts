// 저장의 선택 칸 `street`를 검사해 고친다. 무엇도 던지지 않는다. 틀이 깨졌으면 그 칸만 버린다.
import { STREET_LAYOUT } from '../../data/world/streetLayout.ts'
import type { StreetSave } from '../../shared/street.ts'
import { chunkAt, SPAWNS_PER_CHUNK } from '../world/packs.ts'

type Raw = Readonly<Record<string, unknown>>
type Repair = (path: string) => void

const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** 거리의 정예가 선 생성점의 번호. `sim/street/world.ts`와 같은 차례로 센다 */
export const STREET_ELITES: readonly number[] = (() => {
  const counts = new Map<number, number>()
  const ids: number[] = []
  for (const { at, members } of STREET_LAYOUT.handPacks ?? []) {
    const chunk = chunkAt(STREET_LAYOUT, at)
    const within = counts.get(chunk) ?? 0
    counts.set(chunk, within + 1)
    // 되울림에서는 정예가 없던 무리에도 정예가 선다
    if (members.length > 0) ids.push(chunk * SPAWNS_PER_CHUNK + within)
  }
  return ids.sort((a, b) => a - b)
})()
export const STREET_CHESTS = (STREET_LAYOUT.usables ?? []).filter(
  ({ kind }) => kind === 'chest',
).length

/** 아는 번호만 남겨 차례대로 늘어놓는다. 비면 칸을 두지 않는다 */
function numbers(raw: Raw, key: string, known: readonly number[], repair: Repair): number[] {
  if (!Object.hasOwn(raw, key)) return []
  const value = raw[key]
  const list = Array.isArray(value) ? (value as unknown[]) : []
  const kept = known.filter((each) => list.includes(each))
  if (kept.length === 0 || kept.length !== list.length || kept.some((each, i) => each !== list[i]))
    repair(`street.${key}`)
  return kept
}

export function inspectStreet(root: Raw, inDelve: boolean, repair: Repair): StreetSave | null {
  if (!Object.hasOwn(root, 'street')) return null
  const raw = root.street
  if (!isObject(raw)) {
    repair('street')
    return null
  }
  const flag = (key: 'rung' | 'read' | 'inside'): boolean => {
    if (!Object.hasOwn(raw, key)) return false
    if (raw[key] !== true) repair(`street.${key}`)
    return raw[key] === true
  }
  const value = Object.hasOwn(raw, 'entered') ? raw.entered : undefined
  const isWhole = Number.isSafeInteger(value) && Number(value) >= 1
  if (!isWhole) repair('street.entered')
  const chests = numbers(raw, 'chests', [...Array(STREET_CHESTS).keys()], repair)
  const elites = numbers(raw, 'elites', STREET_ELITES, repair)
  const inside = flag('inside')
  // 두 곳에 함께 있을 수는 없다
  if (inside && inDelve) repair('street.inside')
  return {
    entered: isWhole ? Number(value) : 1,
    ...(flag('rung') && { rung: true }),
    ...(flag('read') && { read: true }),
    ...(chests.length > 0 && { chests }),
    ...(elites.length > 0 && { elites }),
    ...(inside && !inDelve && { inside: true }),
  }
}
