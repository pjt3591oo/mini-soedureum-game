import { settleForeman } from '../ai/foreman.ts'
import { tickBoil } from '../combat/boil.ts'
import { decayHeat } from '../combat/heat.ts'
import type { SimContext } from '../context.ts'

/** 12단계. 재바람, 시간 감쇠와 끓음 창의 시간 */
export function updateHeat(ctx: SimContext): void {
  settleForeman(ctx)
  decayHeat(ctx)
  tickBoil(ctx)
}
