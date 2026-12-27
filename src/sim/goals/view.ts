import { GOALS } from '../../data/goals.ts'
import { GOAL_IDS, type GoalData, type GoalsData } from '../../shared/goals.ts'
import type { SimContext } from '../context.ts'
import type { RunState } from '../pond/run.ts'
import { remember } from '../pond/view.ts'
import { glowsOf, placeOf, statOf, titlesOf } from './stats.ts'

const TOTAL = GOAL_IDS.reduce((sum, id) => sum + GOALS[id].steps.length, 0)

export function createGoalsView(place: Pick<SimContext, 'state'>, run: RunState): () => GoalsData {
  const listOf = (): GoalData[] => {
    const at = placeOf(place)
    return GOAL_IDS.map((id) => {
      const { group, stat, steps, hidden, title, glow } = GOALS[id]
      const step = run.goals?.done?.[id] ?? 0
      return {
        ...{ id, group, step, steps: [...steps], now: statOf(run, stat, at) },
        veiled: !!hidden && step === 0,
        ...(title && { title }),
        ...(glow && { glow }),
      }
    })
  }
  return remember(
    () => [run.goals?.done, run.goals?.title, run.goals?.glow, run.goals?.records] as const,
    () => ({
      get list() {
        return listOf()
      },
      done: Object.values(run.goals?.done ?? {}).reduce((sum, step) => sum + step, 0),
      total: TOTAL,
      titles: titlesOf(run),
      title: run.goals?.title ?? null,
      glows: glowsOf(run),
      glow: run.goals?.glow ?? null,
      records: run.goals?.records ?? {},
    }),
  )
}
