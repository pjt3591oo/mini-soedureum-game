// 이룬 공적을 알리고 의뢰 표를 준다. 기록판의 새 기록도 여기서 알린다.
import { GOAL, GOALS } from '../../data/goals.ts'
import { SPREE } from '../../data/spree.ts'
import { GOAL_IDS } from '../../shared/goals.ts'
import type { SimContext } from '../context.ts'
import type { RunState } from '../pond/run.ts'
import { setRecord } from './counts.ts'
import { placeOf, statOf, stepOf, ticketsFor } from './stats.ts'
import { payTickets } from './tickets.ts'

/** 14단계. 대부분의 틱에는 아무것도 하지 않는다 */
export function tickGoals(ctx: SimContext, run: RunState): void {
  const { state } = ctx
  const { x, z } = state.player
  if (run.goalsFilled) {
    const { count, tickets } = run.goalsFilled
    delete run.goalsFilled
    payTickets(ctx, run, tickets)
    ctx.emit({ type: 'goalsFilled', count, tickets, x, z })
  }
  if (state.tick % GOAL.everyTicks !== 0) return
  const { best, count } = run.spree
  if (count === 0 && best >= SPREE.steps[1].from && best > (run.goals?.records?.spree ?? 0)) {
    setRecord(run, { spree: best })
    ctx.emit({ type: 'recordSet', record: 'spree', value: best, x, z })
  }
  if (run.goalNews) {
    const news = run.goalNews
    delete run.goalNews
    for (const each of news) ctx.emit({ type: 'recordSet', ...each, x, z })
  }
  const place = placeOf(ctx)
  for (const id of GOAL_IDS) {
    const def = GOALS[id]
    const before = run.goals?.done?.[id] ?? 0
    if (before >= def.steps.length) continue
    const step = stepOf(id, statOf(run, def.stat, place))
    if (step <= before) continue
    run.goals = { ...run.goals, done: { ...run.goals?.done, [id]: step } }
    const last = step === def.steps.length
    const tickets = ticketsFor(id, before, step)
    payTickets(ctx, run, tickets)
    ctx.emit({
      ...{ type: 'goalDone', goal: id, step, last, tickets, x, z },
      ...(last && def.title && { title: def.title }),
      ...(last && def.glow && { glow: def.glow }),
    })
  }
}
