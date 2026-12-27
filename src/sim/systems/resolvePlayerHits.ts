import { followBody } from '../combat/jobSkills/jobFields.ts'
import { flyJobShots } from '../combat/jobSkills/resolve.ts'
import { resolveSkill } from '../combat/skills.ts'
import { flySparks } from '../combat/sparks.ts'
import { burstSpree } from '../combat/spreeBurst.ts'
import { resolveSwing } from '../combat/swing.ts'
import type { SimContext } from '../context.ts'
import { tickBlessings } from '../endless/blessings.ts'

/** 8단계. 스킬의 비용과 판정, 휘두름의 판정. 열기를 여기서 바로 더한다 */
export function resolvePlayerHits(ctx: SimContext): void {
  if (ctx.state.worldTicks) {
    flySparks(ctx)
    flyJobShots(ctx)
  }
  burstSpree(ctx)
  tickBlessings(ctx)
  resolveSkill(ctx)
  resolveSwing(ctx)
  followBody(ctx)
}
