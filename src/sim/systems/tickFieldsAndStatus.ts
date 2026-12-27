import { tickBranches } from '../combat/branches.ts'
import { tickFields } from '../combat/fields.ts'
import { tickJobFields } from '../combat/jobSkills/resolve.ts'
import { ageCrack } from '../combat/marks.ts'
import { tickStake } from '../combat/stake.ts'
import { ageStatuses } from '../combat/status.ts'
import type { SimContext } from '../context.ts'

/** 11단계(세계 틱). 장판의 효과를 먼저 걸고 상태 이상의 남은 시간을 줄인다 */
export function tickFieldsAndStatus(ctx: SimContext): void {
  tickFields(ctx)
  tickJobFields(ctx)
  tickBranches(ctx)
  for (const enemy of ctx.state.enemies.items) {
    if (!enemy.isTarget) continue
    ageStatuses(enemy)
    ageCrack(enemy)
  }
  tickStake(ctx)
}
