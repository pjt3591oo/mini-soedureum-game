// 공적과 바닥 없는 거푸집이 주는 의뢰 표가 지나는 한 곳.
import type { SimContext } from '../context.ts'
import type { RunState } from '../pond/run.ts'
import { gainTickets } from '../quests/commands.ts'

export function payTickets(ctx: SimContext, run: RunState, count: number): void {
  if (count > 0) gainTickets(ctx, run, count)
}
