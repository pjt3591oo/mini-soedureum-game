// 공적의 단계를 매긴다. 셈은 note.ts가 하고, 처치 수처럼 이미 있는 것은 회차에서 읽는다. 회차를 여는 pond/run.ts가 부르므로 규칙을 들이지 않는다.
import { GOAL, GOALS, type GoalReadId, type GoalStatId } from '../../data/goals.ts'
import { LEVEL_MAX } from '../../data/levels.ts'
import { pieceOf, SET_IDS, SETS } from '../../data/sets.ts'
import { type GlowId, GOAL_IDS, type GoalId, type TitleId } from '../../shared/goals.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { isCleared } from '../echo/tier.ts'
import type { RunState } from '../pond/run.ts'

/** 회차 밖에 있는 것 */
export interface GoalPlace {
  level: number
  rung: number
  beaten: number
}
type Runs = DeepReadonly<RunState>

const fullSets = ({ growth }: Runs): number => {
  const pieces = growth.found?.pieces ?? []
  return SET_IDS.filter((id) => SETS[id].slots.every((slot) => pieces.includes(pieceOf(id, slot))))
    .length
}

/** 끝낸 가장 높은 단계. 끝내야 다음이 열린다 */
const echoesDone = ({ echo, goals }: Runs): number =>
  Math.max(
    echo ? echo.open - 1 : 0,
    echo && isCleared(echo) ? echo.tier : 0,
    ...(goals?.records?.echo ?? []).map(({ tier }) => tier),
  )

const READS: Readonly<Record<GoalReadId, (run: Runs, place: GoalPlace) => number>> = {
  kills: (run) => run.kills,
  items: (run) => run.itemsTaken,
  spree: (run) => Math.max(run.goals?.records?.spree ?? 0, run.spree.best),
  uniques: (run) => run.growth.found?.uniques.length ?? 0,
  setPieces: (run) => run.growth.found?.pieces.length ?? 0,
  fullSets,
  rattles: (run) => run.rattles.length,
  delves: (run) => run.delveLog?.won ?? 0,
  floors: (run) => Math.max(0, ...Object.values(run.goals?.records?.floors ?? {})),
  echoes: echoesDone,
  mastery: (run) => run.growth.mastery?.rank ?? 0,
  level: (_, { level }) => Math.min(level, LEVEL_MAX),
  bells: (_, { rung }) => rung,
  foremen: (_, { beaten }) => beaten,
  ending: (run) => (run.ending.seen ? 1 : 0),
  places: (run) => run.done.length,
  falls: (run) => run.falls ?? 0,
  quests: (run) => run.quests?.finished ?? 0,
  bounties: (run) => run.quests?.caught.length ?? 0,
  favors: (run) =>
    Object.values(run.quests?.favors ?? {}).reduce((sum, favor) => sum + (favor?.done ?? 0), 0),
}
const isRead = (id: GoalStatId): id is GoalReadId => Object.hasOwn(READS, id)

export const statOf = (run: Runs, id: GoalStatId, place: GoalPlace): number =>
  isRead(id) ? READS[id](run, place) : (run.goals?.counts?.[id] ?? 0)

/** 이룬 단계의 수 */
export const stepOf = (id: GoalId, now: number): number =>
  GOALS[id].steps.filter((need) => now >= need).length

const isDone = (run: Runs, id: GoalId): boolean =>
  (run.goals?.done?.[id] ?? 0) >= GOALS[id].steps.length

export const titlesOf = (run: Runs): TitleId[] =>
  GOAL_IDS.flatMap((id) => (isDone(run, id) ? (GOALS[id].title ?? []) : []))
export const glowsOf = (run: Runs): GlowId[] =>
  GOAL_IDS.flatMap((id) => (isDone(run, id) ? (GOALS[id].glow ?? []) : []))

export const ticketsFor = (id: GoalId, from: number, to: number): number =>
  (to - from) * GOAL.tickets.step + (to === GOALS[id].steps.length ? GOAL.tickets.last : 0)

export const placeOf = ({ state }: Pick<SimContext, 'state'>): GoalPlace => ({
  level: state.player.level,
  rung: state.land?.rung.length ?? 0,
  beaten: state.land?.beaten.length ?? 0,
})

/** 회차를 열 때. 공적의 칸이 없는 저장은 가진 기록으로 채운다. 알리고 표를 주는 것은 첫 틱이다 */
export function fillGoals(run: RunState, place: GoalPlace): void {
  if (run.goals) return
  const done: Partial<Record<GoalId, number>> = {}
  let count = 0
  let tickets = 0
  for (const id of GOAL_IDS) {
    const step = stepOf(id, statOf(run, GOALS[id].stat, place))
    if (step === 0) continue
    done[id] = step
    count += step
    tickets += ticketsFor(id, 0, step)
  }
  // 이미 울리던 단계에서 쓰러졌는지는 알 수 없다. 쓰러진 적이 있으면 있었던 것으로 친다
  const fell = !!run.echo && run.echo.ticks > 0 && (run.falls ?? 0) > 0
  if (count === 0 && !fell) return
  run.goals = { ...(fell && { counts: { echoFalls: 1 } }), ...(count > 0 && { done }) }
  if (count > 0) run.goalsFilled = { count, tickets: Math.min(tickets, GOAL.fillMost) }
}
