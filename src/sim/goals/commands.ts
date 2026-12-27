// 칭호와 벼림빛을 고르고 바닥 없는 거푸집을 내려가는 명령. 거절하면 상태는 그대로다.
import { GLOW_IDS, type GoalsCommand, TITLE_IDS } from '../../shared/goals.ts'
import type { RejectReason } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { askEndless, takeBlessing } from '../endless/run.ts'
import type { RunState } from '../pond/run.ts'
import { glowsOf, titlesOf } from './stats.ts'

const TYPES: readonly string[] = [
  ...(['wearTitle', 'wearGlow', 'enterEndless', 'takeBlessing'] as const),
] satisfies GoalsCommand['type'][]
export const isGoalsCommand = (command: { type: string }): command is GoalsCommand =>
  TYPES.includes(command.type)

export function applyGoals(
  ctx: SimContext,
  run: RunState,
  command: GoalsCommand,
): RejectReason | null {
  switch (command.type) {
    case 'wearTitle': {
      const { title } = command
      if (title !== null && !TITLE_IDS.includes(title)) return 'invalid'
      if (title !== null && !titlesOf(run).includes(title)) return 'unavailable'
      const { title: _, ...rest } = run.goals ?? {}
      if (title) run.goals = { ...rest, title }
      else if (run.goals) run.goals = rest
      return null
    }
    case 'wearGlow': {
      const { glow } = command
      if (glow !== null && !GLOW_IDS.includes(glow)) return 'invalid'
      if (glow !== null && !glowsOf(run).includes(glow)) return 'unavailable'
      const { glow: _, ...rest } = run.goals ?? {}
      if (glow) run.goals = { ...rest, glow }
      else if (run.goals) run.goals = rest
      return null
    }
    case 'enterEndless':
      return askEndless(ctx, run)
    case 'takeBlessing':
      return takeBlessing(ctx, run, command.index)
  }
}
