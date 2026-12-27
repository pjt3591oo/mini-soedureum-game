// 공적의 셈. 모양은 저장(`GoalsSave`)과 같고, 셀 것이 처음 생길 때 만든다.
import type { GoalCountId, GoalRecords } from '../../shared/goals.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import type { RunState } from '../pond/run.ts'

export const COUNT_MOST = Number.MAX_SAFE_INTEGER

const countsOf = (run: RunState) => {
  run.goals ??= {}
  run.goals.counts ??= {}
  return run.goals.counts
}

export function addCount(run: RunState, id: GoalCountId, more = 1): void {
  const counts = countsOf(run)
  counts[id] = Math.min((counts[id] ?? 0) + more, COUNT_MOST)
}
/** 한 번에 이룬 가장 큰 수를 적는 칸 */
export function raiseCount(run: RunState, id: GoalCountId, value: number): void {
  if (value > (run.goals?.counts?.[id] ?? 0)) countsOf(run)[id] = value
}
export function clearCount(run: RunState, id: GoalCountId): void {
  if (run.goals?.counts) delete run.goals.counts[id]
}

export const bestFloor = ({ goals, job }: DeepReadonly<RunState>): number =>
  goals?.records?.floors?.[job] ?? 0

/** 화면이 같은 객체인지로 다시 그릴지 정하므로 늘 새 객체로 바꾼다 */
export function setRecord(run: RunState, change: Partial<GoalRecords>): void {
  run.goals = { ...run.goals, records: { ...run.goals?.records, ...change } }
}
