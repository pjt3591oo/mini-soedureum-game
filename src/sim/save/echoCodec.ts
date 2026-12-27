// 저장의 선택 칸 `echo`와 `growth.mastery`를 검사해 고친다. 무엇도 던지지 않는다. 틀이 깨졌으면 그 칸만 버린다.
import { MASTERY_CAPS, MASTERY_MOST, masteryXp } from '../../data/echo.ts'
import { LEVEL_MAX } from '../../data/levels.ts'
import { UNIQUES } from '../../data/uniques.ts'
import { ECHO_TIERS, type EchoSave, MASTERY_IDS, type MasterySave } from '../../shared/echo.ts'
import type { UniqueId } from '../../shared/growthIds.ts'
import type { BossId, PoiId } from '../../shared/ids.ts'
import { masteryLeft, noMastery } from '../echo/mastery.ts'
import { isCleared, isTongueOpen, NAMED_MOST } from '../echo/tier.ts'
import { FOREMAN_IDS, POI_IDS } from './catalog.ts'

type Raw = Readonly<Record<string, unknown>>
type Repair = (path: string) => void

const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const own = (raw: Raw, key: string): unknown => (Object.hasOwn(raw, key) ? raw[key] : undefined)

const BOSS_IDS: readonly BossId[] = [
  ...['boss.bellTongue' as const, ...FOREMAN_IDS],
  // 2단계부터 들판의 터에 서는 둘
  ...(['boss.anvilBack', 'boss.millWheel'] as const),
  // 거리의 끝에 서는 이
  'boss.oldRinger',
]
const isUnique = (value: unknown): value is UniqueId =>
  typeof value === 'string' && Object.hasOwn(UNIQUES, value)

/** 범위 안의 정수로 맞춘다. 수가 아니면 `low`다 */
function whole(raw: Raw, key: string, low: number, high: number, path: string, repair: Repair) {
  const value = own(raw, key)
  if (typeof value !== 'number' || Number.isNaN(value)) {
    repair(path)
    return low
  }
  const fixed = Math.min(Math.max(Math.floor(value), low), high)
  if (fixed !== value) repair(path)
  return fixed + 0
}

/** 되울림. 엔딩을 보고 쐐기 셋을 박은 저장에만 뜻이 있다. 다른 칸의 틀은 codec.ts가 따로 본다 */
export function inspectEcho(root: Raw, repair: Repair): EchoSave | null {
  if (!Object.hasOwn(root, 'echo')) return null
  const raw = root.echo
  const { ending, foremen } = root
  const seen = isObject(ending) && (ending.seen === true || typeof ending.bestBells === 'number')
  const driven = isObject(foremen) && foremen.wedgesDriven === FOREMAN_IDS.length
  if (!isObject(raw) || !seen || !driven) {
    repair('echo')
    return null
  }
  const count = (key: string, low: number, high = Number.MAX_SAFE_INTEGER) =>
    whole(raw, key, low, high, `echo.${key}`, repair)
  /** 정렬하고 겹친 것을 없앤다. 모르는 것은 버린다 */
  const setOf = <T extends string>(key: string, known: readonly T[]): T[] => {
    const value = own(raw, key)
    const list = Array.isArray(value) ? value : []
    const kept = known.filter((id) => list.includes(id)).sort()
    if (!Array.isArray(value) || kept.length !== list.length) repair(`echo.${key}`)
    return kept
  }
  const open = count('open', 1, ECHO_TIERS)
  const rawNamed = own(raw, 'named')
  const names: readonly unknown[] = Array.isArray(rawNamed) ? rawNamed : []
  const named = names.filter(isUnique).slice(0, NAMED_MOST)
  if (!Array.isArray(rawNamed) || named.length !== names.length) repair('echo.named')
  const echo: EchoSave = {
    ...{ tier: count('tier', 1, open), open },
    beaten: setOf<BossId>('beaten', BOSS_IDS),
    sites: setOf<PoiId>('sites', POI_IDS as readonly PoiId[]),
    ...{ named, ticks: count('ticks', 0), kills: count('kills', 0) },
  }
  // 종의 혀는 셋을 꺾은 뒤에만 서고, 꺾으면 다음 단계가 열린다. 모자란 것을 지어내지 않는다
  const next = Math.min(echo.tier + 1, ECHO_TIERS)
  if (isCleared(echo) && (!isTongueOpen(echo) || open < next)) {
    repair('echo.beaten')
    echo.beaten = echo.beaten.filter((id) => id !== 'boss.bellTongue')
  }
  return echo
}

/** 벼린 단. 엔딩을 본 최고 레벨의 저장에만 뜻이 있다 */
export function inspectMastery(
  growth: Raw,
  level: number,
  seen: boolean,
  repair: Repair,
): MasterySave | null {
  if (!Object.hasOwn(growth, 'mastery')) return null
  const path = 'growth.mastery'
  const raw = growth.mastery
  if (!isObject(raw) || !seen || level < LEVEL_MAX) {
    repair(path)
    return null
  }
  const rank = whole(raw, 'rank', 0, MASTERY_MOST, `${path}.rank`, repair)
  const xp = whole(raw, 'xp', 0, masteryXp(rank) - 1, `${path}.xp`, repair)
  const points = noMastery()
  const rawPoints = own(raw, 'points')
  if (isObject(rawPoints)) {
    for (const id of MASTERY_IDS) {
      points[id] = whole(rawPoints, id, 0, MASTERY_CAPS[id], `${path}.points`, repair)
    }
    const known: readonly string[] = MASTERY_IDS
    if (Object.keys(rawPoints).some((id) => !known.includes(id))) repair(`${path}.points`)
  } else repair(`${path}.points`)
  const mastery = { rank, xp, points }
  if (masteryLeft(mastery) < 0) {
    // 무엇을 나눴는지 짐작하지 않고 모두 되돌린다
    repair(`${path}.points`)
    mastery.points = noMastery()
  }
  if (rank === 0 && xp === 0) {
    repair(path)
    return null
  }
  return mastery
}
