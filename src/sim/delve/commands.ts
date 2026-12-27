// 굴에 들고 나는 명령. 거절하면 상태는 그대로다.
import type { DelveCommand, DelveGateId } from '../../shared/delve.ts'
import type { RejectReason } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import type { RunState } from '../pond/run.ts'
import { delveLock, mostDepth, PICKS, picksOf } from './offer.ts'
import { enterDelve, gateHere, leaveDelve } from './run.ts'

const TYPES: readonly string[] = ['enterDelve', 'leaveDelve'] satisfies DelveCommand['type'][]
export const isDelveCommand = (command: { type: string }): command is DelveCommand =>
  TYPES.includes(command.type)

export function applyDelve(
  ctx: SimContext,
  run: RunState,
  command: DelveCommand,
): RejectReason | null {
  const { player } = ctx.state
  if (command.type === 'leaveDelve') {
    if (!run.delve || player.health <= 0) return 'unavailable'
    leaveDelve(ctx, run)
    return null
  }
  const gate = gateHere(ctx.state)
  if (!gate || player.health <= 0) return 'unavailable'
  const lock = delveLock(ctx.state, run)
  if (lock) return lock === 'shut' ? 'unavailable' : lock
  return enterAt(ctx, run, gate, command.pick, command.depth)
}

/** 값을 보고 들어간다. 디버그 명령도 이것을 부른다 */
export function enterAt(
  ctx: SimContext,
  run: RunState,
  gate: DelveGateId,
  pick: number,
  depth: number,
): RejectReason | null {
  if (!Number.isInteger(pick) || pick < 0 || pick >= PICKS) return 'invalid'
  const most = mostDepth(run)
  if (!Number.isInteger(depth) || depth < Math.min(most, 1) || depth > most) return 'invalid'
  if (run.delve || ctx.state.player.health <= 0) return 'unavailable'
  enterDelve(ctx, run, gate, picksOf(run)[pick + 0], depth + 0)
  return null
}
