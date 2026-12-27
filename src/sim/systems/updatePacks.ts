import { watchYards } from '../ai/foreman.ts'
import { followChunk, respawnDue, sleepFar, wakeNear } from '../ai/wake.ts'
import type { SimContext } from '../context.ts'
import { landHere } from '../world/land.ts'

/** 3단계. 활성 청크, 무리의 재생성, 재우기, 깨우기(06의 9.4·10.6절). 재운 칸을 같은 틱에 다시 쓴다 */
export function updatePacks(ctx: SimContext): void {
  const { land } = ctx.world
  const now = landHere(ctx.state)
  if (!land || !now) return
  followChunk(ctx, land, now)
  sleepFar(ctx, land, now)
  respawnDue(ctx, land, now)
  // 도편수가 새 무리보다 먼저 칸을 받는다
  watchYards(ctx)
  wakeNear(ctx, land, now)
}
