// 적의 금 감(spec/growth.md의 4.3절). `STATUS_IDS`에 넣으면 연습장의 해시가 바뀌어 따로 둔다. 시간은 세계 틱이다.
import { CRACK } from '../../data/effects.ts'
import { enemyOf } from '../../data/enemies.ts'
import { BIND } from '../../data/jobSkills.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import type { SimContext } from '../context.ts'

/** 겹을 더하고 시간을 새로 한다. 더 길게 남은 것은 줄이지 않는다 */
export function crackEnemy(
  ctx: SimContext,
  index: number,
  stacks: number,
  ticks: number = CRACK.ticks,
): void {
  const enemy = ctx.state.enemies.items[index]
  if (!ctx.state.run || !enemy.isTarget) return
  const before = enemy.cracked ?? { stacks: 0, left: 0 }
  enemy.cracked = {
    stacks: Math.min(before.stacks + stacks, CRACK.stacks),
    left: Math.max(before.left, ticks),
  }
  const { gen, x, z, cracked } = enemy
  ctx.emit({
    ...{ type: 'foeMarked', target: { index, gen }, id: 'mark.cracked' },
    ...{ stacks: cracked.stacks, x, z },
  })
}

/** 금 감이 더하는 받는 피해. 젖음과 같은 항에 더한다 */
export const crackedMore = ({ id, cracked }: EnemyState): number =>
  cracked ? cracked.stacks * (enemyOf(id).boss ? CRACK.bossMore : CRACK.more) : 0

/** 쇠그물에 걸린 적이 더 받는 피해 */
export const boundMore = ({ id, bound }: EnemyState): number =>
  bound ? (enemyOf(id).boss ? BIND.bossMore : BIND.more) : 0

/** 11단계. 상태 이상과 함께 준다 */
export function ageCrack(enemy: EnemyState): void {
  if (enemy.bound && --enemy.bound <= 0) delete enemy.bound
  if (enemy.thinCrack && --enemy.thinCrack <= 0) delete enemy.thinCrack
  if (enemy.cracked && --enemy.cracked.left <= 0) delete enemy.cracked
}
