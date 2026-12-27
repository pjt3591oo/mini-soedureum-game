// 틱마다의 의뢰. 첫 곁종을 울리면 판이 열린다.
import type { SimContext } from '../context.ts'
import type { RunState } from '../pond/run.ts'
import { fillBoard } from './board.ts'
import { tickBounties } from './bounty.ts'
import { emptyQuests } from './state.ts'
import { tickTasks } from './tasks.ts'

/** 14단계 */
export function tickQuests(ctx: SimContext, run: RunState): void {
  if (!run.quests) {
    if (!ctx.state.land?.rung.length) return
    run.quests = emptyQuests()
  }
  const { quests } = run
  fillBoard(ctx, run, quests)
  tickTasks(ctx, run, quests)
  tickBounties(ctx, run, quests)
}
