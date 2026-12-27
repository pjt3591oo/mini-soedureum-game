// 몰아치기의 쇳울림(01의 8.9절). 세는 것은 pond/spree.ts가 한다.
import { SPREE } from '../../data/spree.ts'
import { strikeMoths } from '../ai/moths.ts'
import type { SimContext } from '../context.ts'
import { strikeEnemy } from './strike.ts'

/** 질의 결과. 틱마다 다시 쓴다 */
const hits: number[] = []

/** 8단계. 앞 틱에 찬 쇳울림을 터뜨린다. 방패와 외피판은 스킬처럼 막고, 열기는 주지 않는다. 죽은 것은 이 틱의 13단계가 센다 */
export function burstSpree(ctx: SimContext): void {
  const { run, player } = ctx.state
  if (!run || run.spree.burst === 0) return
  const count = run.spree.burst
  run.spree.burst = 0
  if (player.health <= 0) return
  const { radius, power } = SPREE.burst
  const { x, z } = player
  ctx.emit({ type: 'spreeBurst', count, radius, x, z })
  strikeMoths(ctx, { kind: 'circle', radius }, x, z, 0, 'skill')
  ctx.bodies.queryCircle(x, z, radius, hits)
  for (const index of hits)
    strikeEnemy(ctx, index, { power, source: 'skill', step: 0, quiet: true })
}
