// 저장의 선택 칸 `goals`를 검사해 고친다. 무엇도 던지지 않는다. 모르는 칸과 뜻이 없는 값만 버린다.
import { GOALS } from '../../data/goals.ts'
import { ECHO_TIERS } from '../../shared/echo.ts'
import {
  GLOW_IDS,
  GOAL_COUNT_IDS,
  GOAL_IDS,
  type GoalRecords,
  type GoalsSave,
  TITLE_IDS,
} from '../../shared/goals.ts'
import { JOB_IDS } from '../../shared/jobs.ts'

type Raw = Readonly<Record<string, unknown>>
type Repair = (path: string) => void

const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const own = (raw: Raw, key: string): unknown => (Object.hasOwn(raw, key) ? raw[key] : undefined)
const MOST = Number.MAX_SAFE_INTEGER
const has = (box: object): boolean => Object.keys(box).length > 0

/** 1부터 `high`까지의 정수. 아니면 고치고, 고쳐도 0이면 null이다 */
function count(value: unknown, high: number, path: string, repair: Repair): number | null {
  const fixed =
    typeof value === 'number' && !Number.isNaN(value) ? Math.min(Math.floor(value), high) : 0
  if (fixed !== value || fixed < 1) repair(path)
  return fixed >= 1 ? fixed : null
}

/** 아는 칸만 센다. 빈 것은 없는 것과 같다 */
function counts<K extends string>(
  raw: unknown,
  ids: readonly K[],
  high: (id: K) => number,
  path: string,
  repair: Repair,
): Partial<Record<K, number>> | null {
  if (raw === undefined) return null
  if (!isObject(raw)) {
    repair(path)
    return null
  }
  const found: Partial<Record<K, number>> = {}
  for (const id of ids) {
    const value = own(raw, id)
    if (value === undefined) continue
    const fixed = count(value, high(id), `${path}.${id}`, repair)
    if (fixed) found[id] = fixed
  }
  if (Object.keys(raw).some((key) => !ids.some((id) => id === key))) repair(path)
  if (has(found)) return found
  repair(path)
  return null
}

function inspectRecords(raw: unknown, repair: Repair): GoalRecords | null {
  if (raw === undefined) return null
  const path = 'goals.records'
  if (!isObject(raw)) {
    repair(path)
    return null
  }
  const records: GoalRecords = {}
  const floors = counts(own(raw, 'floors'), JOB_IDS, () => MOST, `${path}.floors`, repair)
  if (floors) records.floors = floors
  const echo = own(raw, 'echo')
  if (echo !== undefined) {
    const list = Array.isArray(echo) ? echo : []
    const kept = list.flatMap((each: unknown) => {
      if (!isObject(each)) return []
      const tier = count(own(each, 'tier'), ECHO_TIERS, `${path}.echo`, repair)
      const ticks = count(own(each, 'ticks'), MOST, `${path}.echo`, repair)
      return tier && ticks ? [{ tier, ticks }] : []
    })
    const sorted = kept
      .filter(({ tier }, i) => kept.findIndex((each) => each.tier === tier) === i)
      .sort((a, b) => a.tier - b.tier)
    if (sorted.length !== list.length || sorted.some((each, i) => each.tier !== kept[i].tier)) {
      repair(`${path}.echo`)
    }
    if (sorted.length > 0) records.echo = sorted
    else repair(`${path}.echo`)
  }
  if (own(raw, 'spree') !== undefined) {
    const spree = count(own(raw, 'spree'), MOST, `${path}.spree`, repair)
    if (spree) records.spree = spree
  }
  const delve = own(raw, 'delve')
  if (delve !== undefined) {
    const from: Raw = isObject(delve) ? delve : {}
    const ticks = count(own(from, 'ticks'), MOST, `${path}.delve`, repair)
    const given = own(from, 'depth')
    const depth = given === 0 ? 0 : (count(given, ECHO_TIERS, `${path}.delve`, repair) ?? 0)
    if (ticks) records.delve = { ticks, depth }
  }
  if (has(records)) return records
  repair(path)
  return null
}

export function inspectGoals(root: Raw, repair: Repair): GoalsSave | null {
  if (!Object.hasOwn(root, 'goals')) return null
  const raw = root.goals
  if (!isObject(raw)) {
    repair('goals')
    return null
  }
  const goals: GoalsSave = {}
  const counted = counts(own(raw, 'counts'), GOAL_COUNT_IDS, () => MOST, 'goals.counts', repair)
  if (counted) goals.counts = counted
  const steps = (id: (typeof GOAL_IDS)[number]) => GOALS[id].steps.length
  const done = counts(own(raw, 'done'), GOAL_IDS, steps, 'goals.done', repair)
  if (done) goals.done = done
  // 얻지 못한 것은 달 수 없다
  const earned = GOAL_IDS.filter((id) => done?.[id] === steps(id)).map((id) => GOALS[id])
  const title = TITLE_IDS.find((id) => id === own(raw, 'title'))
  if (title && earned.some((each) => each.title === title)) goals.title = title
  else if (own(raw, 'title') !== undefined) repair('goals.title')
  const glow = GLOW_IDS.find((id) => id === own(raw, 'glow'))
  if (glow && earned.some((each) => each.glow === glow)) goals.glow = glow
  else if (own(raw, 'glow') !== undefined) repair('goals.glow')
  const records = inspectRecords(own(raw, 'records'), repair)
  if (records) goals.records = records
  if (has(goals)) return goals
  repair('goals')
  return null
}
