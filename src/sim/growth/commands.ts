// 넓힌 성장의 명령을 두 갈래로 보낸다. 받아들이지 않으면 까닭을 주고 상태는 그대로다(spec/growth.md의 9.1절).
import type { GrowthCommand } from '../../shared/growth.ts'
import type { RejectReason } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import type { RunState } from '../pond/run.ts'
import { applyGrow } from './growCommands.ts'
import { applyItem, type ItemCommand, isItemCommand } from './itemCommands.ts'

export type GrowCommand = Exclude<GrowthCommand, ItemCommand>

const GROW_TYPES: readonly string[] = [
  ...(['spendAttribute', 'spendSuggested', 'resetAttributes'] as const),
  ...(['rankSkill', 'chooseBranch', 'rankPassive', 'resetSkills', 'unequipSkill'] as const),
  ...(['engrave', 'travel', 'placeMark', 'removeMark', 'changeJob'] as const),
] satisfies GrowCommand['type'][]

/** 불러온 기록에는 모르는 이름이 있을 수 있다 */
export const isGrowthCommand = (command: { type: string }): command is GrowthCommand =>
  GROW_TYPES.includes(command.type) || isItemCommand(command as GrowthCommand)

export const applyGrowth = (
  ctx: SimContext,
  run: RunState,
  command: GrowthCommand,
): RejectReason | null =>
  isItemCommand(command) ? applyItem(ctx, run, command) : applyGrow(ctx, run, command)
